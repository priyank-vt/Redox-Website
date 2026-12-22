// State is one append-only event log per project, so Claude Code, Codex and the
// dashboard can all write at once and the dashboard can stream what happens.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'

export const HOME = process.env.WOOP_HOME || path.join(os.homedir(), '.woop')
const P = (...a) => path.join(HOME, ...a)
export const id = (p) => p + '_' + crypto.randomBytes(5).toString('hex')
const ensure = (d) => fs.mkdirSync(d, { recursive: true, mode: 0o700 })
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const writeJson = (f, v) => {
  ensure(path.dirname(f))
  const tmp = f + '.' + process.pid + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(v), { mode: 0o600 })
  fs.renameSync(tmp, f)
}

export const slugOf = (site) => {
  const raw = String(site || '').trim()
  let u
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw) } catch { throw new Error('That is not a valid site address: ' + raw) }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https sites are supported.')
  return u.host.toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9.-]/g, '_')
}
export const listProjects = () => { try { return fs.readdirSync(P('projects')).filter((d) => fs.existsSync(P('projects', d, 'events.jsonl'))) } catch { return [] } }
export const active = () => {
  if (process.env.WOOP_PROJECT) return process.env.WOOP_PROJECT
  const a = readJson(P('active.json'), {}).slug
  const all = listProjects()
  return all.includes(a) ? a : all[0] || null
}
export const setActive = (slug) => { if (!listProjects().includes(slug)) throw new Error('No project called ' + slug); writeJson(P('active.json'), { slug }) }
export const need = (slug = active()) => { if (!slug) throw new Error('No project yet. Call project_set with the site address first.'); return slug }
export const dir = (slug) => P('projects', need(slug))
export const logFile = (slug) => path.join(dir(slug), 'events.jsonl')

export function append(slug, type, data = {}) {
  const ev = { ts: new Date().toISOString(), type, ...data }
  ensure(P('projects', slug))
  fs.appendFileSync(P('projects', slug, 'events.jsonl'), JSON.stringify(ev) + '\n', { mode: 0o600 })
  return ev
}
export const saveFile = (slug, name, v) => writeJson(path.join(dir(slug), name), v)
export const loadFile = (slug, name, d = null) => readJson(path.join(dir(slug), name), d)

export function createProject(patch) {
  const slug = slugOf(patch.site)
  const site = new URL(/^https?:\/\//i.test(patch.site) ? patch.site : 'https://' + patch.site).origin
  append(slug, 'project', { patch: { ...patch, site } })
  writeJson(P('active.json'), { slug })
  return slug
}

const cache = new Map()
export function events(slug) {
  let text = ''
  try { text = fs.readFileSync(logFile(slug), 'utf8') } catch { return [] }
  const c = cache.get(slug)
  if (c && c.len === text.length) return c.evs
  const evs = []
  for (const l of text.split('\n')) if (l) try { evs.push(JSON.parse(l)) } catch { /* a line still being written */ }
  cache.set(slug, { len: text.length, evs })
  return evs
}

export function state(slug = active()) {
  if (!slug) return null
  const s = { slug, project: { mode: 'review' }, runs: [], findings: [], fixes: [], answers: [], metrics: [] }
  const run = new Map(), fin = new Map(), fix = new Map()
  for (const e of events(slug)) {
    if (e.type === 'project') Object.assign(s.project, e.patch)
    else if (e.type === 'run.start') run.set(e.run, { id: e.run, skill: e.skill, host: e.host, model: e.model, started: e.ts, status: 'running', steps: [], tokens: 0, last: e.ts })
    else if (e.type === 'run.step') { const r = run.get(e.run); if (r) { r.steps.push({ ts: e.ts, text: e.text, kind: e.kind }); r.last = e.ts } }
    else if (e.type === 'run.usage') { const r = run.get(e.run); if (r) { r.tokens += e.tokens; r.last = e.ts } }
    else if (e.type === 'run.end') { const r = run.get(e.run); if (r) Object.assign(r, { status: e.status, ended: e.ts, summary: e.summary }) }
    else if (e.type === 'finding') fin.set(e.finding.id, { ...e.finding, status: 'open', created: e.ts, updated: e.ts })
    else if (e.type === 'finding.update') { const f = fin.get(e.id); if (f) Object.assign(f, e.patch, { updated: e.ts }) }
    else if (e.type === 'fix') fix.set(e.fix.id, { ...e.fix, status: 'proposed', created: e.ts })
    else if (e.type === 'fix.update') { const f = fix.get(e.id); if (f) Object.assign(f, e.patch) }
    else if (e.type === 'answer') s.answers.push({ ts: e.ts, ...e.answer })
    else if (e.type === 'metric') s.metrics.push({ ts: e.ts, name: e.name, value: e.value, of: e.of })
  }
  // A run whose process died stops being "live" after 20 quiet minutes.
  for (const r of run.values()) if (r.status === 'running' && Date.now() - Date.parse(r.last) > 20 * 60e3) r.status = 'stopped'
  s.runs = [...run.values()].reverse()
  s.findings = [...fin.values()]
  s.fixes = [...fix.values()]
  return s
}

// ---- settings and keys. Keys never leave this file except to call their own provider.
export const settings = () => ({ provider: null, models: {}, autorun: 'off', tokenCap: 400000, ...readJson(P('settings.json'), {}) })
export const saveSettings = (patch) => { const v = { ...settings(), ...patch }; writeJson(P('settings.json'), v); return v }
const ENV = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY' }
export const secret = (name) => readJson(P('keys.json'), {})[name] || (ENV[name] && process.env[ENV[name]]) || null
export const setSecret = (name, value) => { const k = readJson(P('keys.json'), {}); if (value) k[name] = value; else delete k[name]; writeJson(P('keys.json'), k) }
export const secretInfo = (name) => {
  const saved = readJson(P('keys.json'), {})[name]
  const v = secret(name)
  if (!v) return { connected: false }
  return { connected: true, from: saved ? 'saved' : 'environment', hint: typeof v === 'string' ? '…' + v.slice(-4) : v.client_email || v.login || 'saved' }
}
