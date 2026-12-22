#!/usr/bin/env node
// Test sandbox for Woop SEO. Not for production.
// Starts the sample dashboard (made-up data, isolated in the OS temp folder, never ~/.woop)
// and puts a small proxy in front of it, so a remote preview (for example a Lightsprint
// sandbox) can open it. The dashboard itself only answers on 127.0.0.1 with a private link.
// The proxy supplies that link's cookie and the local Host and Origin headers.
//
// Usage: node sandbox/preview.mjs
// Env:   WOOP_PREVIEW_PORT (default 4800)  port the proxy listens on, on all interfaces
//        WOOP_PORT         (default 4790)  port of the local dashboard
//        WOOP_SANDBOX_KEYS=1               let the dashboard use API keys from this
//                                          environment. Off by default, so a preview
//                                          visitor cannot spend the host's keys.
import http from 'node:http'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = +process.env.WOOP_PREVIEW_PORT || 4800
const env = { ...process.env, WOOP_PORT: process.env.WOOP_PORT || '4790' }
if (process.env.WOOP_SANDBOX_KEYS !== '1') for (const k of ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD', 'GOOGLE_APPLICATION_CREDENTIALS']) delete env[k]
const child = spawn(process.execPath, [path.join(ROOT, 'scripts', 'sample.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] })
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { child.kill(); process.exit(0) })
child.on('exit', (code) => { console.error('Sample dashboard stopped with code ' + code); process.exit(1) })

const target = await new Promise((ok, no) => {
  let out = ''
  const t = setTimeout(() => no(new Error('The sample dashboard did not start in 30 seconds.')), 30000)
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
