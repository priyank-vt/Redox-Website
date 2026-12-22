#!/usr/bin/env node
// MCP over stdio for Claude Code and Codex. Newline-delimited JSON-RPC, no dependencies.
import readline from 'node:readline'
import { TOOLS, call } from './tools.mjs'
import { serve } from './dashboard.mjs'
import * as S from './store.mjs'
import { say } from './say.mjs'

let host = 'agent', dash = null
const DASH = { name: 'dashboard_open', description: 'Start the live Woop dashboard on this computer and return its private address. Give the address to the person.', inputSchema: { type: 'object', properties: {} } }
// Started by the dashboard for one run: same limits as its own runner, so a skill cannot approve its own change.
const RUN = process.env.WOOP_RUN_ID, SKIP = new Set((process.env.WOOP_SKIP_TOOLS || '').split(','))
const offered = Object.values(TOOLS).filter((t) => (RUN ? !t.host && !SKIP.has(t.name) : !t.runner))
const tools = [...offered.map((t) => ({ name: t.name, description: t.description, inputSchema: t.schema })), ...(RUN ? [] : [DASH])]
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
const QUIET = new Set(['project_get', 'run_start', 'run_note', 'run_finish', 'jobs_due', 'visibility_check', 'site_crawl'])
readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let m
  try { m = JSON.parse(line) } catch { return }
  if (m.id == null) return
  try {
    if (m.method === 'initialize') {
      host = /codex/i.test(m.params?.clientInfo?.name || '') ? 'Codex' : /claude/i.test(m.params?.clientInfo?.name || '') ? 'Claude' : m.params?.clientInfo?.name || 'agent'
      return send({ id: m.id, result: { protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'woop', version: '1.1.0' }, instructions: 'Woop SEO tools. For any SEO, Google ranking or AI visibility work, use the matching Woop skill. Each skill begins with run_start and ends with run_finish, which keeps the live dashboard right.' } })
    }
    if (m.method === 'ping') return send({ id: m.id, result: {} })
    if (m.method === 'tools/list') return send({ id: m.id, result: { tools } })
    if (m.method === 'tools/call') {
      const { name, arguments: a = {} } = m.params
      try {
        if (!tools.some((t) => t.name === name)) throw new Error('Unknown tool: ' + name)
        if (RUN && TOOLS[name].schema.properties.run) a.run = RUN
        // A page it reads must not be able to point a run at another site or folder.
        if (RUN && name === 'project_set') { delete a.site; delete a.repo }
        let out
        if (name === 'dashboard_open') { dash ??= await serve(); out = { open: dash.url, note: 'Runs while this session is open. Private to this computer.' } } else {
          out = await call(name, a, { host })
          const st = !QUIET.has(name) && S.active() && S.state()
          const live = st && st.runs.find((r) => r.status === 'running' && (RUN ? r.id === RUN : r.host === host))
          if (live) S.append(st.slug, 'run.step', { run: live.id, kind: 'tool', text: say(name, a) })
        }
        send({ id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(out) }] } })
      } catch (e) { send({ id: m.id, result: { isError: true, content: [{ type: 'text', text: e.message }] } }) }
      return
    }
    send({ id: m.id, error: { code: -32601, message: 'Method not found' } })
  } catch (e) { send({ id: m.id, error: { code: -32603, message: e.message } }) }
}).on('close', () => process.exit(0))
