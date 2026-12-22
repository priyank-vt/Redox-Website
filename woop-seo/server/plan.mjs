// Runs work through the person's own, unmodified Claude Code, signed in by them.
// Woop never sees, stores or forwards the sign-in. API keys are removed from the
// environment first, so a run uses the plan and not API billing.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as S from './store.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BIN = () => process.env.WOOP_CLAUDE_BIN || 'claude'
export const PLAN_MODELS = [{ id: 'default', name: 'Your Claude Code default' }, { id: 'sonnet', name: 'Sonnet (balanced)' }, { id: 'opus', name: 'Opus (deepest, uses more of your plan)' }, { id: 'haiku', name: 'Haiku (fastest)' }]
function env(extra = {}) {
  const e = { ...process.env, ...extra }
  for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SKIP_PLUGIN_MCP_SERVERS']) delete e[k]
  return e
}
const work = () => { const d = path.join(S.HOME, 'work'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); return d }

let seen = null
export async function status(fresh) {
  if (!fresh && seen && Date.now() - seen.at < 60000) return seen
  const r = await new Promise((ok) => {
    let out = ''
    const p = spawn(BIN(), ['auth', 'status'], { env: env(), cwd: work(), stdio: ['ignore', 'pipe', 'ignore'] })
    const t = setTimeout(() => p.kill(), 15000)
    p.stdout.on('data', (d) => (out += d))
    p.on('error', () => { clearTimeout(t); ok(null) })
    p.on('close', () => { clearTimeout(t); ok(out) })
  })
  let j = {}
  try { j = JSON.parse(r) } catch { /* older versions print text */ }
  const plan = !!j.loggedIn && !/api|console/i.test(j.authMethod || '')
  seen = { at: Date.now(), installed: r !== null, connected: plan, plan: j.subscriptionType || null, why: r === null ? 'Claude Code is not installed on this computer.' : plan ? null : j.loggedIn ? 'Claude Code is signed in with API billing. Run "claude auth login" and choose your Claude plan.' : 'Claude Code is not signed in. Run "claude auth login" in a terminal, then check again.' }
  return seen
}
export const statusNow = () => seen || { installed: false, connected: false, why: 'Checking Claude Code' }

function explain(text) {
  if (/authentication|not logged in|\/login|not signed in|invalid api key|oauth/i.test(text)) return 'Claude Code is not signed in. Run "claude auth login" in a terminal, then try again.'
  if (/limit/i.test(text)) return 'Your Claude plan has reached a usage limit. ' + text.slice(0, 200)
  return text.slice(0, 400) || 'Claude Code stopped without an answer.'
}
function stream(args, input, { onEvent, extraEnv, ctl, minutes = 40 }) {
  return new Promise((ok, no) => {
    const p = spawn(BIN(), args, { env: env(extraEnv), cwd: work(), stdio: ['pipe', 'pipe', 'pipe'] })
    let buf = '', err = '', result = null, failed = null
    const kill = (why) => { failed ??= new Error(why); p.kill('SIGTERM'); setTimeout(() => p.kill('SIGKILL'), 4000).unref() }
    const timer = setTimeout(() => kill(`Stopped after ${minutes} minutes.`), minutes * 60e3)
    if (ctl) ctl.kill = () => kill('stopped')
    p.on('error', (e) => { clearTimeout(timer); no(new Error(e.code === 'ENOENT' ? 'Claude Code is not installed on this computer. Get it at https://claude.com/claude-code' : e.message)) })
    p.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    p.stdin.on('error', () => {})
    p.stdout.setEncoding('utf8').on('data', (d) => {
      buf += d
      const l = buf.split('\n'); buf = l.pop()
      for (const x of l) { let j; try { j = JSON.parse(x) } catch { continue } if (j.type === 'result') result = j; try { onEvent?.(j, kill) } catch (e) { kill(e.message) } }
    })
    p.on('close', () => {
      clearTimeout(timer)
      if (failed) return no(failed)
      if (!result || result.is_error || result.subtype !== 'success') return no(new Error(explain(result?.result || result?.errors?.join(' ') || err)))
      ok(result)
    })
    p.stdin.end(input)
  })
}
const base = (model) => ['-p', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', '--disable-slash-commands', ...(model && model !== 'default' ? ['--model', model] : [])]
const count = (seenIds, j) => { const m = j.type === 'assistant' && j.message; if (!m?.usage || seenIds.has(m.id)) return 0; seenIds.add(m.id); return (m.usage.input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0) + (m.usage.output_tokens || 0) }

// One skill. Claude gets Woop's tools and web search. No shell, no file tools, none of the person's own settings.
export async function runSkill({ slug, run, prompt, model, ctl, onTokens, onStep, cap, skipTools = '' }) {
  const cfg = path.join(work(), run + '.json'), ids = new Set()
  let used = 0
  fs.writeFileSync(cfg, JSON.stringify({ mcpServers: { woop: { command: process.execPath, args: [path.join(HERE, 'mcp.mjs')], env: { WOOP_HOME: S.HOME, WOOP_RUN_ID: run, WOOP_PROJECT: slug, WOOP_SKIP_TOOLS: skipTools, ...(process.env.WOOP_ALLOW_LOCAL && { WOOP_ALLOW_LOCAL: '1' }) } } } }), { mode: 0o600 })
  try {
    const r = await stream([...base(model), '--mcp-config', cfg, '--tools', 'WebSearch', '--allowedTools', 'WebSearch,mcp__woop', '--max-turns', '80'], prompt, {
      ctl, extraEnv: { MCP_TOOL_TIMEOUT: '900000', MCP_TIMEOUT: '30000' },
      onEvent(j, kill) {
        if (j.type === 'system' && j.subtype === 'init') { const s = (j.mcp_servers || []).find((x) => x.name === 'woop'); if (!s || s.status === 'failed') kill('Claude Code could not start the Woop tools.') }
        const n = count(ids, j)
        if (n) { used += n; onTokens?.(n); if (used > cap) kill(`Stopped at your limit of ${cap.toLocaleString('en')} tokens. Findings so far are saved.`) }
        if (j.type === 'assistant') for (const c of j.message?.content || []) if (c.type === 'tool_use' && c.name === 'WebSearch') onStep?.('Searched the web: ' + (c.input?.query || ''))
      },
    })
    return r.result || ''
  } finally { fs.rmSync(cfg, { force: true }) }
}
// One buyer question, asked cold in a fresh session that knows nothing about the project.
export async function ask(prompt, model) {
  const ids = new Set(); let tokens = 0
  const r = await stream([...base(model), '--tools', 'WebSearch', '--allowedTools', 'WebSearch', '--max-turns', '12', '--system-prompt', 'You are a helpful assistant answering a question from a member of the public. Search the web when it helps. End with a list of the pages you relied on, as full links.'], prompt, { minutes: 6, onEvent: (j) => { tokens += count(ids, j) } })
  const text = r.result || '', links = new Map()
  for (const m of text.matchAll(/\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g)) links.set(m[2], m[1])
  for (const m of text.matchAll(/https?:\/\/[^\s)\]<>"'*]+/g)) { const u = m[0].replace(/[.,;:]+$/, ''); if (!links.has(u)) links.set(u, '') }
  return { model: model || 'default', tokens, text, citations: [...links].map(([url, title]) => ({ url, title })) }
}
