// The two places a user's own key is used: running skills and asking buyer questions.
import { secret, settings } from './store.mjs'
import { bare } from './web.mjs'
import * as Plan from './plan.mjs'

const BASE = { anthropic: () => process.env.WOOP_ANTHROPIC_BASE || 'https://api.anthropic.com', openai: () => process.env.WOOP_OPENAI_BASE || 'https://api.openai.com' }
export const NAME = { anthropic: 'Claude', openai: 'ChatGPT', plan: 'Claude' }
export const LABEL = { anthropic: 'Claude API', openai: 'ChatGPT API', plan: 'Claude (your plan)' }
const headers = (p, key) => (p === 'anthropic' ? { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' } : { authorization: 'Bearer ' + key, 'content-type': 'application/json' })

export async function api(p, path, body, key = secret(p), tries = 4) {
  if (!key) throw new Error(NAME[p] + ' is not connected.')
  for (let i = 1; ; i++) {
    let r
    try { r = await fetch(BASE[p]() + path, { method: body ? 'POST' : 'GET', headers: headers(p, key), body: body && JSON.stringify(body), signal: AbortSignal.timeout(600000) }) } catch (e) { if (i >= tries) throw new Error(`Could not reach ${NAME[p]}: ${e.message}`); await new Promise((f) => setTimeout(f, 1000 * 2 ** i)); continue }
    const j = await r.json().catch(() => ({}))
    if (r.ok) return j
    if ((r.status === 429 || r.status >= 500) && i < tries && j.error?.code !== 'insufficient_quota') { await new Promise((f) => setTimeout(f, Math.min(60, Number(r.headers.get('retry-after')) || 2 ** i) * 1000)); continue }
    if (r.status === 401) throw new Error(`${NAME[p]} rejected this key. Check it was copied in full.`)
    throw new Error(`${NAME[p]} API ${r.status}: ${j.error?.message || 'unknown error'}`)
  }
}
export async function models(p, key) {
  const j = await api(p, p === 'anthropic' ? '/v1/models?limit=100' : '/v1/models', null, key, 1)
  let l = (j.data || []).map((m) => ({ id: m.id, name: m.display_name || m.id, t: m.created_at ? Date.parse(m.created_at) : (m.created || 0) * 1000 }))
  if (p === 'openai') l = l.filter((m) => /^gpt-[5-9]/.test(m.id) && !/audio|image|realtime|search|transcribe|tts|chat|embed|\d{4}-\d{2}-\d{2}/.test(m.id))
  return l.sort((a, b) => b.t - a.t)
}
export const defaultModel = (p, l) => (p === 'anthropic' ? l.find((m) => /sonnet/.test(m.id)) : l.find((m) => !/mini|nano|pro|codex/.test(m.id)))?.id || l[0]?.id
export const modelFor = (p) => { const m = settings().models[p]; if (!m) throw new Error('Pick a model for ' + NAME[p] + ' in Connect.'); return m }

// One buyer question, asked cold: the model is never told which brand is being measured.
export async function ask(p, prompt, model = p === 'plan' ? settings().models.plan : modelFor(p)) {
  if (p === 'plan') return Plan.ask(prompt, model)
  if (p === 'anthropic') {
    const messages = [{ role: 'user', content: prompt }]
    const all = []
    let tokens = 0, stop
    for (let i = 0; i < 4; i++) {
      const j = await api(p, '/v1/messages', { model, max_tokens: 2500, messages, tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 4 }] })
      all.push(...j.content); tokens += (j.usage?.input_tokens || 0) + (j.usage?.output_tokens || 0)
      stop = j.stop_reason
      if (stop !== 'pause_turn') break
      messages.push({ role: 'assistant', content: j.content })
    }
    if (stop === 'refusal') throw new Error('Claude declined to answer this question.')
    return { model, tokens, text: all.filter((c) => c.type === 'text').map((c) => c.text).join(''), citations: all.flatMap((c) => c.citations || []).map((c) => ({ url: c.url, title: c.title })) }
  }
  const j = await api(p, '/v1/responses', { model, input: prompt, max_output_tokens: 6000, tools: [{ type: 'web_search' }] })
  const parts = (j.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || [])
  return { model, tokens: j.usage?.total_tokens || 0, text: parts.map((c) => c.text || '').join(''), citations: parts.flatMap((c) => c.annotations || []).filter((a) => a.type === 'url_citation').map((a) => ({ url: a.url, title: a.title })) }
}

const says = (text, name) => !!name && new RegExp('(^|[^\\p{L}\\p{N}])' + name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '(?![\\p{L}\\p{N}])', 'iu').test(text)
export function score(ans, project) {
  const text = ans.text || ''
  const host = bare(new URL(project.site).host)
  const cites = [...new Map((ans.citations || []).filter((c) => { try { return new URL(c.url) } catch { return false } }).map((c) => { const u = new URL(c.url); u.searchParams.delete('utm_source'); return [u.href, { url: u.href, title: c.title || '', host: bare(u.host) }] })).values()]
  return {
    mentioned: [project.brand, host].some((n) => says(text, n)),
    cited: cites.some((c) => c.host === host || c.host.endsWith('.' + host)),
    competitors: (project.competitors || []).map((c) => c.name || c).filter((n) => says(text, n)),
    citations: cites.slice(0, 20), excerpt: text.slice(0, 1200),
  }
}
