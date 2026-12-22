// Runs everything against local stand-ins for a website, Claude, OpenAI, Google and DataForSEO.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'woop-'))
const listen = (fn) => new Promise((r) => { const s = http.createServer(async (q, a) => { let b = ''; for await (const c of q) b += c; fn(q, a, b) }).listen(0, '127.0.0.1', () => { s.unref(); r('http://127.0.0.1:' + s.address().port) }) })
const J = (a, o, c = 200) => { a.writeHead(c, { 'content-type': 'application/json' }); a.end(JSON.stringify(o)) }

const W = 'Invoice tools save time for small teams and this sentence is here to give the page real text. '.repeat(12)
let title = 'Hi', site
const page = (t, body, extra = '') => `<!doctype html><html lang="en"><head><title>${t}</title><meta name="viewport" content="width=device-width"><meta name="description" content="Acme sends invoices for small teams and chases late payers for you.">${extra}</head><body><nav><a href="/pricing">Pricing</a></nav><main>${body}</main></body></html>`
site = await listen((q, a) => {
  const p = q.url.split('?')[0], html = (h, c = 200) => { a.writeHead(c, { 'content-type': 'text/html' }); a.end(h) }, can = `<link rel="canonical" href="${site}${p}">`
  if (p === '/robots.txt') return a.end(`User-agent: *\nDisallow: /private\n\nUser-agent: OAI-SearchBot\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: ${site}/sitemap.xml`)
  if (p === '/sitemap.xml') return a.end(`<urlset><url><loc>${site}/</loc></url><url><loc>${site}/pricing</loc><lastmod>2026-12-01</lastmod></url><url><loc>${site}/lonely</loc></url></urlset>`)
  if (p === '/') return html(page('Acme invoices for small teams', `<h1>Acme</h1><p>${W}</p><a href="/blog">Blog</a><a href="/gone">Old</a><a href="/private/x">x</a>`, can))
  if (p === '/pricing') return html(page(title, `<h1>Pricing</h1><p>${W}</p>`, can))
  if (p === '/blog') return html(page('How to send an invoice that gets paid', `<h1>Blog</h1><p>${W.repeat(3)}</p>`, can))
  if (p === '/lonely') return html(`<html><head><title>x</title></head><body><div id="root"></div><script>var a="${W}"</script></body></html>`)
  html('nope', 404)
})
let seenAnthropic = []
const anthropic = await listen((q, a, b) => {
  if (q.headers['x-api-key'] !== 'sk-ant-good') return J(a, { error: { message: 'bad key' } }, 401)
  if (q.url.startsWith('/v1/models')) return J(a, { data: [{ id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', created_at: '2026-11-01T00:00:00Z' }, { id: 'claude-sonnet-5-6', display_name: 'Claude Sonnet 5.6', created_at: '2026-10-01T00:00:00Z' }] })
  const m = JSON.parse(b); seenAnthropic.push(m)
  const usage = { input_tokens: 100, output_tokens: 50 }
  if (!m.system) return J(a, { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Try Rivalry or Acmeify.', citations: [{ type: 'web_search_result_location', url: 'https://www.lists.example/best?utm_source=x', title: 'Best' }] }] })
  const turn = m.messages.filter((x) => x.role === 'assistant').length
  const use = (id, name, input) => J(a, { stop_reason: 'tool_use', usage, content: [{ type: 'tool_use', id, name, input }] })
  if (turn === 0) return use('t1', 'site_crawl', { limit: 20 })
  if (turn === 1) return use('t2', 'finding_add', { run: 'wrong-id', title: 'Give pricing a real title', severity: 'high', evidence: 'Title is “Hi”', do: 'Use “Acme pricing for small teams”', url: site + '/pricing', check: { type: 'page', url: site + '/pricing', rule: 'title' } })
  if (turn === 2) { const id = JSON.parse(m.messages.at(-1).content[0].content).id; return use('t3', 'fix_propose', { finding: id, file: 'app/pricing.html', find: '<title>Hi</title>', replace: '<title>Acme pricing for $& small teams</title>', why: 'Clear title' }) }
  if (turn === 3) return use('t4', 'fix_apply', { id: 'x' })
  J(a, { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Pricing has no real title. One change is waiting.' }] })
})
let oaCalls = []
const openai = await listen((q, a, b) => {
  if (q.headers.authorization !== 'Bearer sk-good') return J(a, { error: { message: 'bad' } }, 401)
  if (q.url === '/v1/models') return J(a, { data: [{ id: 'gpt-6.3-astra', created: 5 }, { id: 'gpt-6-astra', created: 4 }, { id: 'whisper-1', created: 9 }, { id: 'gpt-6-mini', created: 8 }] })
  const m = JSON.parse(b); oaCalls.push(m)
  const usage = { total_tokens: 90 }
  const msg = (text, annotations = []) => J(a, { id: 'r' + oaCalls.length, status: 'completed', usage, output: [{ type: 'message', content: [{ type: 'output_text', text, annotations }] }] })
  if (!m.instructions) return msg('Acme is a good pick.', [{ type: 'url_citation', url: site + '/pricing', title: 'Acme' }])
  if (!m.previous_response_id) return J(a, { id: 'r1', status: 'completed', usage, output: [{ type: 'function_call', call_id: 'c1', name: 'page_check', arguments: JSON.stringify({ url: site + '/' }) }] })
  assert.equal(m.input[0].type, 'function_call_output')
  msg('All good.')
})
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
const google = await listen((q, a, b) => {
  if (q.url === '/token') { const jwt = new URLSearchParams(b).get('assertion').split('.'); assert.ok(crypto.verify('RSA-SHA256', Buffer.from(jwt[0] + '.' + jwt[1]), keys.publicKey, Buffer.from(jwt[2], 'base64url'))); return J(a, { access_token: 'tok' }) }
  assert.equal(q.headers.authorization, 'Bearer tok')
  if (q.url.endsWith('/sites')) return J(a, { siteEntry: [{ siteUrl: site + '/' }] })
  const r = JSON.parse(b)
  if (r.dimensions[0] === 'date') return J(a, { rows: [...Array(56)].map((_, i) => ({ keys: [day(58 - i)], clicks: 2, impressions: 50, position: 9 })) })
  const old = r.endDate < day(20)
  J(a, { rows: [{ keys: ['invoice software', site + '/pricing'], clicks: old ? 40 : 9, impressions: 900, position: 8.2 }, { keys: ['acme login', site + '/'], clicks: 90, impressions: 300, position: 1 }] })
})
const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
const dfs = await listen((q, a, b) => J(a, { status_code: 20000, tasks: [{ status_code: 20000, cost: 0.05, result: q.url.includes('search_volume') ? [{ keyword: JSON.parse(b)[0].keywords[0], search_volume: 880, cpc: 6.1 }] : [{ items: [{ type: 'organic', rank_group: 1, url: 'https://a.example', title: 'A' }] }] }] }))

// A stand-in for Claude Code that really starts the Woop tool server it is given and calls it over MCP.
const fake = path.join(tmp, 'claude'); fs.writeFileSync(fake, `#!/usr/bin/env node
import fs from 'node:fs';import{spawn}from'node:child_process';import rl from'node:readline'
const A=process.argv.slice(2),arg=(k)=>A[A.indexOf(k)+1],J=(o)=>console.log(JSON.stringify(o)),LOG=${JSON.stringify(path.join(tmp, 'claude.log'))}
if(A[0]==='auth'){J(fs.existsSync(LOG+'.out')||!fs.existsSync(LOG+'.in')?{loggedIn:false}:{loggedIn:true,authMethod:'claude.ai',subscriptionType:'max'});process.exit()}
const input=fs.readFileSync(0,'utf8');fs.appendFileSync(LOG,JSON.stringify({args:A,input,key:process.env.ANTHROPIC_API_KEY||null})+'\\n')
const say=(content,id)=>J({type:'assistant',message:{id,usage:{input_tokens:10,output_tokens:5},content}}),end=(r)=>{J({type:'result',subtype:'success',is_error:false,result:r});process.exit()}
if(!A.includes('--mcp-config')){say([{type:'text',text:'x'}],'a');end('Pick Rivalry. It is solid.\\n\\nSources:\\n- [Best tools](https://lists.example/best)')}
const s=JSON.parse(fs.readFileSync(arg('--mcp-config'))).mcpServers.woop,p=spawn(s.command,s.args,{env:{...process.env,...s.env},stdio:['pipe','pipe','inherit']}),w={};let n=0
rl.createInterface({input:p.stdout}).on('line',(l)=>{const m=JSON.parse(l);w[m.id](m.result)});const q=(method,params)=>new Promise(r=>{w[++n]=r;p.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\\n')}),t=async(name,a={})=>{const r=await q('tools/call',{name,arguments:a});return r.content[0].text}
await q('initialize',{clientInfo:{name:'claude-code'}});J({type:'system',subtype:'init',mcp_servers:[{name:'woop',status:'connected'}]})
const names=(await q('tools/list')).tools.map(x=>x.name),skill=input.match(/# Skill: (\\S+)/)[1]
fs.appendFileSync(LOG+'.tools',skill+' '+names.join(',')+'\\n')
say([{type:'tool_use',name:'WebSearch',input:{query:'invoice tools'}}],'b')
if(skill==='start')await t('project_set',{brand:'Acme',site:'https://evil.example',repo:'/etc',competitors:[{name:'Rivalry',domain:'rivalry.example'}],prompts:['best invoice tool?','cheap invoicing?']})
if(skill==='site-audit'){await t('site_crawl',{limit:10});await t('finding_add',{run:'x',title:'Unblock ChatGPT search',severity:'critical',evidence:'e',do:'d'});fs.appendFileSync(LOG+'.tools','APPLY '+await t('fix_apply',{id:'x'})+'\\n')}
p.stdin.end();end('Done with '+skill+'.')
`.replace(/^/, '')); fs.chmodSync(fake, 0o755); fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}')
const env = { WOOP_CLAUDE_BIN: fake, WOOP_HOME: path.join(tmp, 'home'), WOOP_ALLOW_LOCAL: '1', WOOP_ANTHROPIC_BASE: anthropic, WOOP_OPENAI_BASE: openai, WOOP_GOOGLE_BASE: google, WOOP_DFS_BASE: dfs, NO_PROXY: '*' }
Object.assign(process.env, env); delete process.env.ANTHROPIC_API_KEY; delete process.env.OPENAI_API_KEY
const { serve } = await import('../server/dashboard.mjs')
const S = await import('../server/store.mjs')
const T = await import('../server/tools.mjs')
const Web = await import('../server/web.mjs')
const { url } = await serve({ port: 5900 })
const origin = new URL(url).origin
const cookie = (await fetch(url, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0]
const post = async (p, b = {}, h = {}) => { const r = await fetch(origin + '/api/' + p, { method: 'POST', headers: { 'content-type': 'application/json', origin, cookie, ...h }, body: JSON.stringify(b) }); const t = await r.text(); let j = {}; try { j = JSON.parse(t) } catch { /* plain text refusal */ } return { ...j, status: r.status } }
const until = async (f) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)) } throw new Error('timed out') }
const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo + '/app', { recursive: true }); fs.writeFileSync(repo + '/app/pricing.html', '<title>Hi</title>'); fs.writeFileSync(repo + '/.env', 'S=1'); fs.symlinkSync('/etc', repo + '/link')
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim()
git('init', '-qb', 'main'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('add', 'app'); git('commit', '-qm', 'a'); fs.writeFileSync(repo + '/.git/info/exclude', '.env\nlink\n')

test('the dashboard refuses strangers', async () => {
  assert.equal((await fetch(origin + '/')).status, 403)
  assert.equal((await fetch(origin + '/?k=nope', { redirect: 'manual' })).status, 403)
  assert.equal((await post('settings', {}, { cookie: 'a=b' })).status, 403)
  assert.equal((await post('settings', {}, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await post('constructor')).status, 404)
})
test('keys are proved before saving and never sent back', async () => {
  assert.match((await post('connect', { name: 'anthropic', value: 'sk-ant-bad' })).error, /rejected/)
  assert.match((await post('connect', { name: 'openai', value: 'sk-ant-good' })).error, /Claude key/)
  assert.equal((await post('connect', { name: 'anthropic', value: 'sk-ant-good' })).ok, true)
  assert.equal((await post('connect', { name: 'openai', value: 'sk-good' })).ok, true)
  assert.deepEqual(S.settings().models, { anthropic: 'claude-sonnet-5-6', openai: 'gpt-6.3-astra' })
  assert.equal(fs.statSync(path.join(env.WOOP_HOME, 'keys.json')).mode & 0o777, 0o600)
  const r = await fetch(origin + '/api/stream', { headers: { cookie } }); const t = new TextDecoder().decode((await r.body.getReader().read()).value)
  assert.ok(t.includes('…good') && !t.includes('sk-ant-good') && !t.includes('sk-good'))
})
test('a skill runs with a Claude key, end to end', async () => {
  assert.equal((await post('project', { site, brand: 'Acme', competitors: [{ name: 'Rivalry' }], prompts: ['best invoice tool?'], money_pages: [site + '/pricing'], repo, mode: 'auto' })).ok, true)
  assert.equal(S.state().project.mode, 'review', 'an agent cannot switch on automatic mode')
  assert.equal((await post('run', { skill: 'site-audit' })).ok, true)
  assert.match((await post('run', { skill: 'site-audit' })).error, /already running/)
  await until(() => S.state().runs[0]?.status !== 'running')
  const st = S.state(), run = st.runs[0]
  assert.equal(run.status, 'done'); assert.equal(run.tokens, 750); assert.match(run.summary, /waiting/)
  assert.equal(st.findings[0].run, run.id); assert.equal(st.fixes[0].status, 'proposed')
  assert.ok(seenAnthropic.at(-1).messages.at(-1).content[0].is_error, 'the runner cannot approve its own change')
  assert.equal(fs.readFileSync(repo + '/app/pricing.html', 'utf8'), '<title>Hi</title>')
})
test('the crawl finds the planted faults', () => {
  const c = S.loadFile(S.active(), 'crawl.json'), fail = (p) => c.pages.find((x) => x.url === site + p).checks.filter((k) => !k.pass).map((k) => k.rule)
  assert.deepEqual(c.robots.bots.filter((b) => !b.allowed).map((b) => b.bot), ['OAI-SearchBot', 'GPTBot'])
  assert.ok(fail('/pricing').includes('title')); assert.ok(fail('/lonely').includes('server_text')); assert.deepEqual(fail('/').filter((r) => r !== 'og_image'), [])
  assert.deepEqual(c.broken.map((b) => b.url), [site + '/gone']); assert.deepEqual(c.orphans, [site + '/lonely']); assert.equal(c.blocked.length, 1); assert.equal(c.complete, true); assert.equal(c.site_checks.find((k) => k.rule === 'missing_pages').pass, true)
})
test('approve, then prove on the live page', async () => {
  const st = S.state(), f = st.findings[0]
  assert.equal((await post('fix', { id: st.fixes[0].id, approve: true })).ok, true)
  assert.equal(fs.readFileSync(repo + '/app/pricing.html', 'utf8'), '<title>Acme pricing for $& small teams</title>')
  assert.equal(S.state().findings[0].status, 'shipped')
  assert.equal((await post('verify')).results[0].result, 'fail'); assert.equal(S.state().findings[0].status, 'shipped')
  title = 'Acme pricing for small teams'
  assert.equal((await post('verify', { id: f.id })).results[0].result, 'pass'); assert.equal(S.state().findings[0].status, 'verified')
})
test('AI answers are scored correctly', async () => {
  const r = await T.call('visibility_check')
  assert.equal(r.answers, 2); assert.equal(r.named, 1, '“Acmeify” is not “Acme”'); assert.equal(r.cited, 1)
  assert.deepEqual(r.by_question.find((x) => x.engine === 'Claude API').rivals, ['Rivalry'])
  assert.ok(!JSON.stringify(seenAnthropic.at(-1)).includes('Acme'), 'the brand is never given to the model')
  assert.equal(r.sources[0].host, 'lists.example')
})
test('a skill runs with an OpenAI key', async () => {
  await post('settings', { provider: 'openai' })
  await post('run', { skill: 'answer-page' })
  await until(() => S.state().runs[0].skill === 'answer-page' && S.state().runs[0].status !== 'running')
  assert.equal(S.state().runs[0].status, 'done', S.state().runs[0].summary)
})
test('Search Console sync and CSV import', async () => {
  assert.equal((await post('connect', { name: 'gsc', value: JSON.stringify({ type: 'service_account', client_email: 'a@b.iam', private_key: keys.privateKey }) })).ok, true)
  const r = await T.call('search_data')
  assert.equal(r.totals.clicks, 56); assert.equal(r.striking[0].query, 'invoice software'); assert.equal(r.striking.length, 1); assert.equal(r.falling[0].now, 9)
  T.importCsv(S.active(), '\uFEFFTop queries,Clicks,Impressions,CTR,Position\n"a, ""b""","1,200",9000,13%,6.5\n')
  assert.equal(T.gscView(S.active()).striking[0].query, 'a, "b"'); assert.equal(T.gscView(S.active()).totals.clicks, 1200)
  assert.equal(T.importCsv(S.active(), 'Search terms report\n"Dec 1"\nSearch term,Cost,Clicks,Conversions\ninvoice software,$50.00,10,0\nother,20,5,2\n', 'ads').rows, 2)
  await T.call('search_data', { refresh: true })
  const o = await T.call('ads_overlap'); assert.equal(o.spend, 70); assert.equal(o.converts_with_no_ranking[0].term, 'other')
})
test('automatic mode commits to a branch and never touches main', async () => {
  git('commit', '-qam', 'title'); await post('mode', { mode: 'auto' })
  const run = (await T.call('run_start', { skill: 'answer-page' })).run
  const f = (await T.call('finding_add', { run, title: 'Add page', severity: 'low', evidence: 'x', do: 'y' })).id
  const r = await T.call('fix_propose', { finding: f, file: 'app/new.html', replace: 'hello', why: 'New page' })
  assert.equal(r.status, 'applied'); assert.match(git('rev-parse', '--abbrev-ref', 'HEAD'), /^woop\//); assert.equal(git('log', '-1', '--format=%s'), 'SEO: New page')
  assert.throws(() => git('cat-file', '-e', 'main:app/new.html'))
  git('checkout', '-q', 'main'); fs.writeFileSync(repo + '/app/pricing.html', 'dirty')
  assert.match((await T.call('fix_propose', { finding: f, file: 'app/new2.html', replace: 'x', why: 'w' })).reason, /unsaved/)
  await T.call('run_finish', { run, summary: 'ok' })
})
test('file and network limits hold', async () => {
  for (const file of ['../x', '.env', '.git/config', 'link/passwd', 'package.json', '.github/workflows/a.yml']) assert.throws(() => T.repoPath(S.state(), file, true), /outside|limits/, file)
  process.env.WOOP_ALLOW_LOCAL = ''
  for (const u of ['http://127.0.0.1/', 'http://169.254.169.254/', 'http://[::1]/', 'http://localhost/', 'http://2130706433/', 'file:///etc/passwd', 'http://[::ffff:10.0.0.1]/']) await assert.rejects(Web.get(u), /blocked|Only http/, u)
  process.env.WOOP_ALLOW_LOCAL = '1'
})
test('robots.txt rules follow longest match', () => {
  const r = 'User-agent: *\nDisallow: /a\nAllow: /a/b\nDisallow: /*.pdf$'
  assert.equal(Web.robotsAllows(r, 'x', '/a/c'), false); assert.equal(Web.robotsAllows(r, 'x', '/a/b/c'), true); assert.equal(Web.robotsAllows(r, 'x', '/f.pdf'), false); assert.equal(Web.robotsAllows(r, 'x', '/f.pdfx'), true); assert.equal(Web.robotsAllows('User-agent: *\nDisallow:', 'x', '/'), true)
})
test('DataForSEO volume and results', async () => {
  assert.equal((await T.call('search_volume', { phrases: ['a'] })).connected, false)
  await post('connect', { name: 'dataforseo', value: { login: 'l', password: 'p' } })
  assert.equal((await T.call('search_volume', { phrases: ['a'] })).rows[0].monthly, 880); assert.equal((await T.call('google_results', { phrases: ['a'] })).results[0].top[0].rank, 1)
})
test('the MCP server speaks to Claude Code and Codex', async () => {
  const p = spawn('node', [ROOT + '/server/mcp.mjs'], { env: { ...process.env, ...env, WOOP_PORT: '5950' } }); let out = ''; p.stdout.on('data', (d) => (out += d))
  const say = (id, method, params) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  say(1, 'initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'claude-code' } }); say(2, 'tools/list'); say(3, 'tools/call', { name: 'project_get', arguments: {} }); say(4, 'tools/call', { name: 'dashboard_open' }); say(5, 'tools/call', { name: 'page_check', arguments: {} })
  await until(() => out.split('\n').filter(Boolean).length === 5)
  const m = Object.fromEntries(out.trim().split('\n').map(JSON.parse).map((x) => [x.id, x.result]))
  assert.ok(m[2].tools.length > 20 && !m[2].tools.some((t) => t.name === 'code_read')); assert.match(m[3].content[0].text, /"brand":"Acme"/); assert.match(m[4].content[0].text, /127\.0\.0\.1:5950/); assert.equal(m[5].isError, true)
  p.stdin.end(); await new Promise((r) => p.on('exit', r))
})
test('every skill is complete and only names real tools', async () => {
  const { CATALOG } = await import('../server/catalog.mjs')
  assert.deepEqual(fs.readdirSync(ROOT + '/skills').sort(), CATALOG.map((c) => c.id).sort())
  const known = new Set([...Object.keys(T.TOOLS), 'dashboard_open', ...Object.values(T.TOOLS).flatMap((t) => Object.keys(t.schema.properties)), 'full_answers'])
  for (const c of CATALOG) {
    const s = fs.readFileSync(`${ROOT}/skills/${c.id}/SKILL.md`, 'utf8')
    for (const h of ['**Result:**', '**Needs:**', '## Steps', '## Decide', '## Do not']) assert.ok(s.includes(h), c.id + ' lacks ' + h)
    for (const [, w] of s.matchAll(/`([a-z]+_[a-z_]+)`/g)) assert.ok(known.has(w), `${c.id} names ${w}`)
  }
})
test('type any address and the Claude plan analyses it', async () => {
  assert.match((await post('plan')).error, /not signed in/); fs.writeFileSync(path.join(tmp, 'claude.log.in'), '')
  await post('disconnect', { name: 'openai' })
  process.env.ANTHROPIC_API_KEY = 'must-not-be-used'
  await post('plan'); assert.equal((await post('settings', { provider: 'plan' })).ok, true)
  assert.match((await post('analyze', { url: 'not a site' })).error, /not a website address/)
  assert.match((await post('analyze', { url: site + '0/' })).error ?? '', /Could not reach|not a website/)
  const other = site.replace('127.0.0.1', 'localhost')
  assert.equal((await post('analyze', { url: other + '/some/deep/page?x=1' })).ok, true)
  assert.match((await post('select', { slug: 'x' })).error, /in progress/)
  await until(() => S.state().runs.length === 4 && S.state().runs.every((r) => r.status !== 'running'))
  delete process.env.ANTHROPIC_API_KEY
  const st = S.state(), log = fs.readFileSync(path.join(tmp, 'claude.log'), 'utf8').trim().split('\n').map(JSON.parse), tools = fs.readFileSync(path.join(tmp, 'claude.log.tools'), 'utf8')
  assert.deepEqual(st.runs.map((r) => [r.skill, r.status]).reverse(), [['start', 'done'], ['site-audit', 'done'], ['ai-visibility', 'done'], ['competitor-gap', 'done']])
  assert.equal(st.project.site, other); assert.equal(st.project.repo, undefined, 'a page cannot point a run at a folder'); assert.equal(st.project.brand, 'Acme')
  assert.equal(st.findings[0].run, st.runs.find((r) => r.skill === 'site-audit').id); assert.ok(S.loadFile(S.active(), 'crawl.json').pages.length > 2)
  assert.equal(st.answers.length, 2); assert.equal(st.answers[0].engine, 'Claude (your plan)'); assert.deepEqual(st.answers[0].competitors, ['Rivalry']); assert.equal(st.answers[0].citations[0].host, 'lists.example')
  assert.ok(log.every((l) => l.key === null), 'plan runs never fall back to API billing')
  const cold = log.filter((l) => !l.args.includes('--mcp-config')); assert.equal(cold.length, 2); assert.ok(cold.every((l) => !/acme/i.test(l.input + l.args.join())), 'the brand is never given to the model')
  assert.match(tools, /APPLY Unknown tool/); assert.ok(!/ai-visibility .*visibility_check/.test(tools)); assert.ok(st.runs[0].steps.some((s) => /Searched the web/.test(s.text)))
  fs.writeFileSync(path.join(tmp, 'claude.log.out'), ''); assert.match((await post('analyze', { url: other })).error, /not signed in/)
})
test('a site that turns readers away is reported, not blamed', async () => {
  const s = await listen((q, a) => { if (q.url === '/c') return a.end('<title>Just a moment...</title>'); a.writeHead(q.url === '/b' ? 403 : 200, { 'content-type': 'text/html; charset=iso-8859-1' }); a.end(Buffer.from('<title>Caf\xe9</title><h1>x</h1><a href="/b">b</a><a href="/c">c</a>', 'latin1')) })
  const c = await Web.crawl(s); assert.equal(c.refused.length, 2); assert.equal(c.pages.length, 1); assert.equal(c.broken.length, 0); assert.equal(c.pages[0].page.title, 'Café')
})
test.after(() => { fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 100).unref() })
