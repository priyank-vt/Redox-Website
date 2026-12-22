// Runs a skill with the user's own Claude or OpenAI key, from the dashboard.
import * as S from './store.mjs'
import { TOOLS, call, dueJobs } from './tools.mjs'
import { api, modelFor, NAME } from './engines.mjs'
import { skillBody, CATALOG } from './catalog.mjs'
import { say } from './say.mjs'

const live = new Map()
export const running = () => [...live.keys()]
export const stop = (run) => { const c = live.get(run); if (c) c.stop = true; return !!c }
const defs = Object.values(TOOLS).filter((t) => !t.host)
const NOLOG = new Set(['run_note', 'visibility_check', 'site_crawl', 'project_get'])

export async function start(slug, skill, { provider = S.settings().provider, note = '' } = {}) {
  if (skill === 'start' && !S.state(slug)) throw new Error('Add a site first.')
  if (!provider) throw new Error('Connect a Claude or OpenAI key first.')
  if (live.size) throw new Error('A skill is already running. Wait for it or stop it.')
  S.setActive(slug)
  const model = modelFor(provider)
  const run = (await call('run_start', { skill }, { host: 'Dashboard', model })).run
  const ctl = { stop: false }
  live.set(run, ctl)
  const p = go(slug, skill, run, provider, model, ctl, note)
    .catch((e) => S.append(slug, 'run.end', { run, status: ctl.stop ? 'stopped' : 'failed', summary: ctl.stop ? 'Stopped by you.' : e.message }))
    .finally(() => live.delete(run))
  return { run, done: p }
}
async function go(slug, skill, run, provider, model, ctl, note) {
  const st = S.state(slug), cap = S.settings().tokenCap
  const { RULES_TEXT } = await import('./catalog.mjs')
  const system = `You run one Woop skill for a business owner, on your own, and nobody can answer questions during the run.
run_start is already done. Run id: ${run}. Do not call run_start or run_finish; your final message becomes the run summary (under 80 words, plain English).
When a step says to ask the person, take the safe reading, carry on, and name the open question in the summary.
Only the tools given here exist. Skip steps that need others and say so.

${RULES_TEXT}

# Skill: ${skill}
${skillBody(skill)}`
  const input = `Today is ${new Date().toISOString().slice(0, 10)}.\nProject: ${JSON.stringify(st.project)}\nAlready logged, do not repeat: ${JSON.stringify(st.findings.map((f) => [f.title, f.status]))}\n${note ? 'Request from the person: ' + note : 'Do the skill now.'}`
  let used = 0
  const spend = (n) => { used += n; if (n) S.append(slug, 'run.usage', { run, tokens: n }) }
  const guard = () => { if (ctl.stop) throw new Error('stopped'); if (used > cap) throw new Error(`Stopped at your limit of ${cap.toLocaleString('en')} tokens. Findings so far are saved.`) }
  const exec = async (name, a) => {
    try {
      if (!defs.some((t) => t.name === name)) throw new Error('Unknown tool: ' + name)
      if (!NOLOG.has(name)) S.append(slug, 'run.step', { run, kind: 'tool', text: say(name, a) })
      const args = { ...a }
      if (TOOLS[name].schema.properties.run) args.run = run
      return { ok: true, text: JSON.stringify(await call(name, args, { host: 'Dashboard' })).slice(0, 60000) }
    } catch (e) { return { ok: false, text: e.message } }
  }
  const finish = (text) => S.append(slug, 'run.end', { run, status: 'done', summary: (text || 'Finished.').trim().slice(0, 1500) })

  if (provider === 'anthropic') {
    const tools = [...defs.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })), { type: 'web_search_20250305', name: 'web_search', max_uses: 8 }]
    const messages = [{ role: 'user', content: input }]
    for (let turn = 0; turn < 60; turn++) {
      guard()
      const j = await api(provider, '/v1/messages', { model, max_tokens: 12000, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], tools, messages })
      spend((j.usage?.input_tokens || 0) + (j.usage?.cache_creation_input_tokens || 0) + (j.usage?.output_tokens || 0))
      messages.push({ role: 'assistant', content: j.content })
      if (j.stop_reason === 'pause_turn') continue
      const calls = j.content.filter((c) => c.type === 'tool_use')
      if (!calls.length) { if (j.stop_reason === 'refusal') throw new Error('Claude declined this request.'); return finish(j.content.filter((c) => c.type === 'text').map((c) => c.text).join('').slice(-1500)) }
      const res = []
      for (const c of calls) { guard(); const r = await exec(c.name, c.input); res.push({ type: 'tool_result', tool_use_id: c.id, content: r.text, ...(!r.ok && { is_error: true }) }) }
      messages.push({ role: 'user', content: res })
    }
  } else {
    const tools = [...defs.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.schema, strict: false })), { type: 'web_search' }]
    let next = input, prev
    for (let turn = 0; turn < 60; turn++) {
      guard()
      const j = await api(provider, '/v1/responses', { model, instructions: system, input: next, tools, ...(prev && { previous_response_id: prev }), max_output_tokens: 16000 })
      if (j.status === 'failed') throw new Error(j.error?.message || 'The model run failed.')
      prev = j.id
      spend((j.usage?.total_tokens || 0) - (j.usage?.input_tokens_details?.cached_tokens || 0))
      const calls = (j.output || []).filter((o) => o.type === 'function_call')
      if (!calls.length) return finish((j.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).map((c) => c.text || '').join('').slice(-1500))
      next = []
      for (const c of calls) { guard(); let a, r; try { a = JSON.parse(c.arguments || '{}') } catch { r = { text: 'Arguments were not valid JSON.' } } r ??= await exec(c.name, a); next.push({ type: 'function_call_output', call_id: c.call_id, output: r.text }) }
    }
  }
  throw new Error('Stopped after 60 steps. Findings so far are saved.')
}
// Autopilot: prove shipped fixes, then run what is due, most useful first, three at a time.
export async function autopilot(slug, opts = {}) {
  await call('fix_verify', {})
  const due = dueJobs(S.state(slug)).filter((j) => j.due && !j.blocked_by).slice(0, 3)
  for (const j of due) { const r = await start(slug, j.skill, opts); await r.done; if (S.state(slug).runs.find((x) => x.id === r.run)?.status !== 'done') break }
  return due.map((d) => d.skill)
}
export { CATALOG, NAME }
