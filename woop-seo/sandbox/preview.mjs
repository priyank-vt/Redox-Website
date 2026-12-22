#!/usr/bin/env node
// Test sandbox for the Woop SEO web page. Not for production.
// Starts the dashboard and puts a small proxy in front of it, so a remote preview
// (for example a Lightsprint sandbox) can open it. The dashboard itself only answers
// on 127.0.0.1 with a private link. The proxy supplies that link's cookie and the
// local Host and Origin headers.
//
// Default: the real web page. Type any website address and press Analyse. Runs use
// the Claude plan of the token in CLAUDE_CODE_OAUTH_TOKEN (make one with
// "claude setup-token"), through the Claude Code CLI on this machine.
//
// Usage: node sandbox/preview.mjs
// Env:   CLAUDE_CODE_OAUTH_TOKEN           Claude plan token for the runs
//        WOOP_PREVIEW_PORT (default 4800)  port the proxy listens on, on all interfaces
//        WOOP_PORT         (default 4790)  port of the local dashboard
//        WOOP_SANDBOX_SAMPLE=1             show made-up sample data instead
//        WOOP_SANDBOX_KEYS=1               also pass API keys from this environment.
//                                          Off by default, so a preview visitor cannot
//                                          spend the host's keys.
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = +process.env.WOOP_PREVIEW_PORT || 4800
const SAMPLE = process.env.WOOP_SANDBOX_SAMPLE === '1'

// Pass only what the dashboard needs. The host's own Claude Code settings, sessions and
// keys stay out. Claude Code gets its own empty config folder and home in the temp folder.
const box = path.join(os.tmpdir(), 'woop-sandbox')
fs.mkdirSync(path.join(box, 'claude'), { recursive: true, mode: 0o700 })
const KEEP = ['PATH', 'LANG', 'LC_ALL', 'TZ', 'TMPDIR', 'CLAUDE_CODE_OAUTH_TOKEN', 'WOOP_CLAUDE_BIN', 'WOOP_ALLOW_LOCAL']
if (process.env.WOOP_SANDBOX_KEYS === '1') KEEP.push('ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD', 'GOOGLE_APPLICATION_CREDENTIALS')
const env = Object.fromEntries(KEEP.filter((k) => process.env[k]).map((k) => [k, process.env[k]]))
Object.assign(env, { HOME: box, CLAUDE_CONFIG_DIR: path.join(box, 'claude'), WOOP_HOME: path.join(box, 'data'), WOOP_PORT: process.env.WOOP_PORT || '4790' })
if (!env.CLAUDE_CODE_OAUTH_TOKEN && !SAMPLE) console.error('  CLAUDE_CODE_OAUTH_TOKEN is not set. The page opens, but Analyse needs a Claude plan token.')

const script = SAMPLE ? path.join(ROOT, 'scripts', 'sample.mjs') : path.join(ROOT, 'server', 'dashboard.mjs')
const child = spawn(process.execPath, [script], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'inherit'] })
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { child.kill(); process.exit(0) })
child.on('exit', (code) => { console.error('Dashboard stopped with code ' + code); process.exit(1) })

const target = await new Promise((ok, no) => {
  let out = ''
  const t = setTimeout(() => no(new Error('The dashboard did not start in 30 seconds.')), 30000)
  child.stdout.on('data', (c) => {
    process.stdout.write(c)
    out += c
    const m = out.match(/http:\/\/127\.0\.0\.1:(\d+)\/\?k=([A-Za-z0-9_-]+)/)
    if (m) { clearTimeout(t); ok({ port: +m[1], token: m[2] }) }
  })
})

const local = `127.0.0.1:${target.port}`
const cookie = `woop${target.port}=${target.token}`
// The dashboard serves only these paths. Any other page address (for example one kept
// from another preview) shows the dashboard home instead of a 404. No redirect is used,
// because a redirect can break the sign-in step of a hosted preview.
const KNOWN = new Set(['/', '/app.js', '/app.css', '/geist.woff2', '/geist-mono.woff2'])
http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://x').pathname
  const upPath = req.method === 'GET' && !KNOWN.has(pathname) && !pathname.startsWith('/api/') ? '/' : req.url
  const headers = { ...req.headers, host: local, cookie: req.headers.cookie ? `${req.headers.cookie}; ${cookie}` : cookie }
  if (headers.origin) headers.origin = `http://${local}`
  delete headers.referer
  const up = http.request({ host: '127.0.0.1', port: target.port, method: req.method, path: upPath, headers }, (r) => {
    const h = { ...r.headers }
    delete h['set-cookie']
    res.writeHead(r.statusCode, h)
    r.pipe(res)
  })
  up.on('error', (e) => { if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' }); res.end('Dashboard unreachable: ' + e.message) })
  req.pipe(up)
}).listen(PORT, '0.0.0.0', () => console.log(`\n  Woop SEO test sandbox: http://0.0.0.0:${PORT}/ (proxy to ${local})\n`))
