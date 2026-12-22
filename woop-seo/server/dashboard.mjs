#!/usr/bin/env node
// Local dashboard. Listens on this computer only and needs the private link to open.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as S from './store.mjs'
import * as E from './engines.mjs'
import { applyFix, call, dueJobs, gscView, importCsv, saveGsc } from './tools.mjs'
import * as G from './gsc.mjs'
import * as R from './runner.mjs'
import * as Plan from './plan.mjs'
import { CATALOG, ROOT, skillBody } from './catalog.mjs'

const UI = path.join(ROOT, 'ui')
const FILES = { '/app.js': 'text/javascript', '/app.css': 'text/css', '/geist.woff2': 'font/woff2', '/geist-mono.woff2': 'font/woff2' }
let auto = false
const free = () => { if (auto || R.running().length) throw new Error('A run is in progress. Wait for it or stop it first.') }

function payload() {
  const st = S.state(), set = S.settings()
  const base = { projects: S.listProjects(), settings: set, connections: Object.fromEntries(['anthropic', 'openai', 'gsc', 'dataforseo'].map((k) => [k, S.secretInfo(k)]).concat([['plan', Plan.statusNow()]])), planModels: Plan.PLAN_MODELS, catalog: CATALOG, running: R.running(), autopilot: auto, sample: process.env.WOOP_SAMPLE === '1' }
  if (!st) return base
  const c = S.loadFile(st.slug, 'crawl.json')
  const all = c ? [...c.site_checks, ...c.pages.flatMap((p) => p.checks)] : []
  return { ...base, ...st, runs: st.runs.slice(0, 30).map((r) => ({ ...r, steps: r.steps.slice(-60) })), answers: st.answers.slice(-1500).map((a) => ({ ...a, excerpt: a.excerpt?.slice(0, 600) })), jobs: dueJobs(st), search: gscView(st.slug), ads: !!S.loadFile(st.slug, 'ads.json'), crawl: c && { at: c.at, pages: c.pages.length, complete: c.complete, passed: all.filter((x) => x.pass).length, total: all.length, bots: c.robots.bots, sitemap: c.sitemap.count, broken: c.broken.length, orphans: c.orphans.length } }
}
const project = () => S.need()
const POST = {
  async connect({ name, value }) {
    if (name === 'anthropic' || name === 'openai') {
      const key = String(value || '').trim()
      if (name === 'openai' && key.startsWith('sk-ant-')) throw new Error('That is a Claude key. Paste it in the Claude box.')
      if (name === 'anthropic' && !key.startsWith('sk-ant-') && !process.env.WOOP_ANTHROPIC_BASE) throw new Error('Claude keys start with sk-ant-. Make one at platform.claude.com.')
      const l = await E.models(name, key) // proves the key works before it is saved
      if (!l.length) throw new Error('This key works but has no usable models.')
      S.setSecret(name, key)
      const s = S.settings()
      S.saveSettings({ provider: s.provider || name, models: { ...s.models, [name]: s.models[name] || E.defaultModel(name, l) } })
      return { models: l }
    }
    if (name === 'gsc') {
      let sa
      try { sa = JSON.parse(value) } catch { throw new Error('Paste the whole JSON key file.') }
      if (sa.type !== 'service_account' || !sa.private_key || !sa.client_email) throw new Error('This is not a Google service account key file.')
      S.setSecret('gsc', { client_email: sa.client_email, private_key: sa.private_key })
      return { email: sa.client_email }
    }
    if (name === 'dataforseo') { if (!value?.login || !value?.password) throw new Error('Enter both the API login and password.'); S.setSecret(name, { login: value.login, password: value.password }); return {} }
    throw new Error('Unknown connection')
  },
  disconnect({ name }) { S.setSecret(name, null); const s = S.settings(); if (s.provider === name) S.saveSettings({ provider: ['anthropic', 'openai'].find((p) => p !== name && S.secret(p)) || null }); return {} },
  async models({ name }) { const l = await E.models(name); const s = S.settings(); if (!s.models[name]) S.saveSettings({ provider: s.provider || name, models: { ...s.models, [name]: E.defaultModel(name, l) } }); return { models: l } },
  settings(b) {
    const p = {}
    if (['plan', 'anthropic', 'openai'].includes(b.provider)) p.provider = b.provider
    if (b.models) p.models = { ...S.settings().models, ...b.models }
    if (['off', 'daily'].includes(b.autorun)) p.autorun = b.autorun
    if (b.tokenCap) p.tokenCap = Math.max(20000, Math.min(5e6, +b.tokenCap || 0))
    S.saveSettings(p)
    return {}
  },
  async plan() { const p = await Plan.status(true); if (p.connected && !S.settings().provider) S.saveSettings({ provider: 'plan' }); if (!p.connected) throw new Error(p.why); return {} },
  async analyze({ url }) {
    free()
    auto = true
    try { const r = await R.analyze(url); r.done.catch((e) => console.error('Analysis: ' + e.message)).finally(() => { auto = false }); return { slug: r.slug, moved: r.moved } } catch (e) { auto = false; throw e }
  },
  project: (b) => { if (b.site) free(); return call('project_set', b) },
  mode({ mode }) { if (!['review', 'auto'].includes(mode)) throw new Error('Unknown mode'); if (mode === 'auto' && !S.state().project.repo) throw new Error('Add the code folder first.'); S.append(project(), 'project', { patch: { mode } }); return {} },
  select({ slug }) { free(); S.setActive(slug); return {} },
  async run({ skill, note, provider }) {
    if (skill === 'autopilot') { if (auto || R.running().length) throw new Error('Something is already running.'); runAuto(); return {} }
    const r = await R.start(project(), skill, { note, ...(provider && { provider }) })
    return { run: r.run }
  },
  stop({ run }) { return { stopped: R.stop(run) } },
  fix({ id, approve }) {
    if (approve) return applyFix(project(), id, 'person')
    S.append(project(), 'fix.update', { id, patch: { status: 'rejected' } })
    return {}
  },
  finding: (b) => call('finding_update', b),
  verify: (b) => call('fix_verify', b),
  crawl: () => call('site_crawl', {}),
  import: ({ text, kind }) => importCsv(project(), String(text), kind),
  async sync() { saveGsc(project(), await G.sync(S.state().project.site)); return {} },
  skill: ({ id }) => ({ text: skillBody(id) }),
}
function runAuto() {
  auto = true
  const slug = project()
  S.append(slug, 'autopilot', {})
  R.autopilot(slug).catch((e) => console.error('Autopilot: ' + e.message)).finally(() => { auto = false })
}

export function serve({ port = +process.env.WOOP_PORT || 4747 } = {}) {
  // Use the person's Claude plan by default when Claude Code is signed in to one.
  Plan.status().then((p) => { if (p.connected && !S.settings().provider) S.saveSettings({ provider: 'plan' }); push(true) }).catch(() => {})
  const token = crypto.randomBytes(18).toString('base64url')
  let actual = port
  const streams = new Set()
  const okHost = (h) => h === `127.0.0.1:${actual}` || h === `localhost:${actual}`
  const same = (a) => typeof a === 'string' && a.length === token.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(token))
  const server = http.createServer(async (req, res) => {
    const json = (c, o) => { res.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)) }
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('referrer-policy', 'no-referrer')
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    if (!okHost(req.headers.host)) return json(403, { error: 'Blocked' })
    const u = new URL(req.url, 'http://x')
    const cookie = (req.headers.cookie || '').match(new RegExp(`(?:^|; )woop${actual}=([^;]+)`))?.[1]
    if (u.pathname === '/' && u.searchParams.has('k')) {
      if (!same(u.searchParams.get('k'))) return json(403, { error: 'This link has expired. Start the dashboard again for a new one.' })
      res.writeHead(302, { location: '/', 'set-cookie': `woop${actual}=${token}; HttpOnly; SameSite=Strict; Path=/` })
      return res.end()
    }
    if (FILES[u.pathname]) { res.writeHead(200, { 'content-type': FILES[u.pathname] }); return res.end(fs.readFileSync(path.join(UI, u.pathname))) }
    if (!same(cookie)) { res.writeHead(403, { 'content-type': 'text/plain' }); return res.end('Open the dashboard with the private link that was printed when it started.') }
    if (u.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(fs.readFileSync(path.join(UI, 'index.html'))) }
    if (u.pathname === '/api/stream') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write('data: ' + JSON.stringify(payload()) + '\n\n'); streams.add(res); req.on('close', () => streams.delete(res)); return }
    const fn = req.method === 'POST' && u.pathname.startsWith('/api/') && Object.hasOwn(POST, u.pathname.slice(5)) && POST[u.pathname.slice(5)]
    if (!fn) return json(404, { error: 'Not found' })
    if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json/.test(req.headers['content-type'] || '')) return json(403, { error: 'Blocked' })
    try {
      let body = '', n = 0
      for await (const c of req.setEncoding('utf8')) { body += c; if ((n += c.length) > 6e7) throw new Error('That file is too large (60 MB limit).') }
      json(200, { ok: true, ...(await fn(JSON.parse(body || '{}'))) })
    } catch (e) { json(400, { error: e.message }) }
    push(true)
  })
  let last = ''
  const push = (force) => {
    if (!streams.size) return
    const s = S.active()
    let sig = ''
    try { sig = s + fs.statSync(S.logFile(s)).size } catch { sig = String(s) }
    for (const f of ['settings.json', 'keys.json', 'active.json']) try { sig += fs.statSync(path.join(S.HOME, f)).mtimeMs } catch { sig += '-' }
    sig += R.running().join() + auto
    if (!force && sig === last) return
    last = sig
    const d = 'data: ' + JSON.stringify(payload()) + '\n\n'
    for (const r of streams) r.write(d)
  }
  setInterval(push, 700).unref()
  setInterval(() => { for (const r of streams) r.write(': keep\n\n') }, 25000).unref()
  setInterval(() => {
    try {
      const st = S.state()
      if (S.settings().autorun !== 'daily' || !st || auto || R.running().length || !S.settings().provider) return
      const lastAuto = S.events(st.slug).filter((e) => e.type === 'autopilot').at(-1)
      if (!lastAuto || Date.now() - Date.parse(lastAuto.ts) > 23.5 * 36e5) runAuto()
    } catch (e) { console.error(e.message) }
  }, 60000).unref()
  return new Promise((ok, no) => {
    server.on('error', (e) => { if (e.code === 'EADDRINUSE' && actual < port + 20) server.listen(++actual, '127.0.0.1'); else no(e) })
    server.on('listening', () => ok({ url: `http://127.0.0.1:${actual}/?k=${token}`, server }))
    server.listen(actual, '127.0.0.1')
  })
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve()
  console.log('\n  Woop SEO is running. Open this private link:\n\n  ' + url + '\n\n  Keep this window open. Press Ctrl+C to stop.\n')
}
