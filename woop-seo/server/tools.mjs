// One set of tools, used by Claude Code, Codex (over MCP) and the dashboard's own runner.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import * as S from './store.mjs'
import * as W from './web.mjs'
import * as G from './gsc.mjs'
import * as E from './engines.mjs'
import { CATALOG, RULES_TEXT } from './catalog.mjs'

const str = { type: 'string' }, num = { type: 'number' }, bool = { type: 'boolean' }, strs = { type: 'array', items: str }
const obj = (properties, required = []) => ({ type: 'object', properties, required })
const sev = { type: 'string', enum: ['critical', 'high', 'medium', 'low'] }
const cut = (a, n) => (a || []).slice(0, n)
const today = () => new Date().toISOString().slice(0, 10)

// ---- repository access: only the project's own folder, never secrets or .git
const DENY = /(^|\/)(\.git|node_modules|\.next|\.svn|\.ssh|\.aws)(\/|$)|(^|\/)\.env|\.(pem|key|p12|pfx)$|(^|\/)(id_rsa|id_ed25519|credentials|secrets?)(\.|$)/i
export function repoPath(st, file, forWrite) {
  const root = st.project.repo
  if (!root) throw new Error('No code folder is connected to this project. Log the change as a finding instead, with the exact text to use.')
  const base = fs.realpathSync(root)
  const full = path.resolve(base, file || '.')
  let probe = full
  while (!fs.existsSync(probe)) probe = path.dirname(probe)
  const real = path.join(fs.realpathSync(probe), path.relative(probe, full))
  const rel = path.relative(base, real).split(path.sep).join('/')
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('That path is outside the project folder.')
  if (DENY.test(rel) || (forWrite && /(^|\/)(\.github|\.husky|package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock)(\/|$)/i.test(rel))) throw new Error('That file is off limits.')
  return { full: real, rel, base }
}
const git = (cwd, ...a) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
function plan(st, fx) {
  const { full, rel, base } = repoPath(st, fx.file, true)
  if (fx.find === '' || fx.find == null) { if (fs.existsSync(full)) throw new Error(`${rel} already exists. Pass the exact text to replace in "find".`); return { full, rel, base, next: fx.replace } }
  if (!fs.existsSync(full)) throw new Error(rel + ' does not exist. Leave "find" empty to create it.')
  const cur = fs.readFileSync(full, 'utf8')
  const n = cur.split(fx.find).length - 1
  if (n !== 1) throw new Error(n ? `"find" matches ${n} places in ${rel}. Include more surrounding text.` : `"find" was not found in ${rel}. Read the file again and copy the text exactly.`)
  return { full, rel, base, next: cur.replace(fx.find, () => fx.replace) }
}
export function applyFix(slug, fixId, by = 'person') {
  const st = S.state(slug)
  const fx = st.fixes.find((f) => f.id === fixId)
  if (!fx) throw new Error('No fix with that id.')
  if (fx.status !== 'proposed') throw new Error('This fix is already ' + fx.status + '.')
  const p = plan(st, fx)
  let branch = null
  if (by === 'autopilot') {
    try { branch = git(p.base, 'rev-parse', '--abbrev-ref', 'HEAD') } catch { throw new Error('Automatic mode needs the code folder to be a git repository. The fix is waiting for approval.') }
    if (!branch.startsWith('woop/')) {
      if (git(p.base, 'status', '--porcelain')) throw new Error('The code folder has unsaved git changes. The fix is waiting for approval.')
      const name = 'woop/' + today()
      try { git(p.base, 'checkout', '-b', name) } catch { git(p.base, 'checkout', name) }
      branch = name
      Object.assign(p, plan(st, fx))
    }
  }
  fs.mkdirSync(path.dirname(p.full), { recursive: true })
  fs.writeFileSync(p.full, p.next)
  if (by === 'autopilot') { git(p.base, 'add', '--', p.rel); git(p.base, 'commit', '-m', 'SEO: ' + fx.why.replace(/\s+/g, ' ').slice(0, 68), '--', p.rel) }
  S.append(slug, 'fix.update', { id: fixId, patch: { status: 'applied', by, branch, applied: new Date().toISOString() } })
  const left = S.state(slug).fixes.some((f) => f.finding === fx.finding && f.status === 'proposed')
  if (fx.finding && !left) S.append(slug, 'finding.update', { id: fx.finding, patch: { status: 'shipped', shipped_at: new Date().toISOString() } })
  return { file: p.rel, branch, next: 'Deploy the site, then run fix_verify. The finding stays open until the live page proves it.' }
}

export function dueJobs(st) {
  const g = S.loadFile(st.slug, 'gsc.json')
  const have = { gsc: !!g || S.secretInfo('gsc').connected, answers: st.answers.length > 0, ads: !!S.loadFile(st.slug, 'ads.json') }
  return CATALOG.filter((c) => c.every).map((c) => {
    const last = st.runs.find((r) => r.skill === c.id && r.status === 'done')
    const age = last ? (Date.now() - Date.parse(last.ended)) / 864e5 : null
    return { skill: c.id, last: last?.ended || null, due: age == null || age >= c.every - 0.1, blocked_by: c.needs && !have[c.needs] ? { gsc: 'Search Console data', answers: 'an AI visibility run', ads: 'a paid search terms export' }[c.needs] : null }
  })
}
async function verify(st, f) {
  const c = f.check
  if (!c) return { id: f.id, title: f.title, result: 'manual', detail: 'No automatic check. A person has to confirm this one.' }
  if (c.type === 'page') {
    const r = await W.pageCheck(c.url)
    const k = r.checks.find((x) => x.rule === c.rule)
    if (!k) return { id: f.id, title: f.title, result: 'unknown', detail: `Page returned status ${r.status}, so ${c.rule} could not be checked.` }
    return { id: f.id, title: f.title, result: k.pass ? 'pass' : 'fail', detail: k.detail }
  }
  if (c.type === 'text') { const r = await W.get(c.url); const ok = r.status === 200 && W.decode(r.text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').includes(c.text.replace(/\s+/g, ' ')); return { id: f.id, title: f.title, result: ok ? 'pass' : 'fail', detail: ok ? 'The new text is live' : 'The new text is not on the live page yet' } }
  if (c.type === 'link') { const r = await W.pageCheck(c.url); const to = W.norm(c.to, r.url); const ok = r.page.links.some((l) => l.href === to); return { id: f.id, title: f.title, result: ok ? 'pass' : 'fail', detail: ok ? 'The link is live' : 'The link is not on the live page yet' } }
  if (c.type === 'answer') {
    const later = st.answers.filter((a) => a.prompt === c.prompt && (!c.engine || a.engine === c.engine) && a.ts > (f.shipped_at || f.updated))
    if (!later.length) return { id: f.id, title: f.title, result: 'unknown', detail: 'No answer collected since this shipped. Run visibility_check.' }
    const ok = later.at(-1)[c.want || 'mentioned']
    return { id: f.id, title: f.title, result: ok ? 'pass' : 'fail', detail: `${later.at(-1).engine} ${ok ? 'now' : 'still does not'} ${c.want === 'cited' ? 'cite you' : 'name you'}` }
  }
  return { id: f.id, title: f.title, result: 'unknown', detail: 'Unknown check type' }
}
const metric = (slug, name, value, of) => S.append(slug, 'metric', { name, value, of })
const slim = (f) => ({ id: f.id, skill: f.skill, title: f.title, severity: f.severity, status: f.status, url: f.url })

export function saveGsc(slug, g) {
  S.saveFile(slug, 'gsc.json', g)
  const o = G.opportunities(g, S.state(slug).project.brand)
  metric(slug, 'google_clicks', o.totals.clicks)
  return o
}
export function importCsv(slug, text, kind) {
  if (kind === 'ads') {
    const [h, ...rows] = G.csv(text).filter((r) => r.length > 2)
    const H = (h || []).map((x) => x.trim().toLowerCase())
    const c = (re) => H.findIndex((x) => re.test(x))
    const [t, cost, clicks, conv] = [c(/search term|query|keyword/), c(/^cost|spend/), c(/^clicks/), c(/^conversions?$/)]
    if (t < 0 || cost < 0) throw new Error('Expected at least the columns Search term and Cost.')
    const n = (v) => parseFloat(String(v ?? '').replace(/[^\d.-]/g, '')) || 0
    const out = rows.map((r) => ({ term: r[t], cost: n(r[cost]), clicks: clicks < 0 ? null : n(r[clicks]), conversions: conv < 0 ? null : n(r[conv]) })).filter((r) => r.term && !/^total/i.test(r.term))
    S.saveFile(slug, 'ads.json', { at: new Date().toISOString(), rows: out })
    return { rows: out.length }
  }
  const rows = G.fromCsv(text)
  const old = S.loadFile(slug, 'gsc.json')
  const g = old?.source === 'csv' ? old : { source: 'csv', rows: [], daily: [] }
  g.at = new Date().toISOString()
  if (rows[0]?.date && !rows[0]?.query) g.daily = rows.sort((a, b) => a.date.localeCompare(b.date))
  else if (rows[0]?.query) g.rows = [...g.rows.filter((r) => !r.query), ...rows]
  else g.rows = [...g.rows.filter((r) => r.query), ...rows]
  // Query and page exports hold the same clicks twice, so totals use whichever has queries.
  const o = G.opportunities({ ...g, rows: g.rows.some((r) => r.query) ? g.rows.filter((r) => r.query) : g.rows }, S.state(slug).project.brand)
  S.saveFile(slug, 'gsc.json', g)
  metric(slug, 'google_clicks', o.totals.clicks)
  return { rows: rows.length }
}
export function gscView(slug) {
  const g = S.loadFile(slug, 'gsc.json')
  if (!g) return null
  const rows = g.rows.some((r) => r.query) ? g.rows.filter((r) => r.query) : g.rows
  return { ...G.opportunities({ ...g, rows }, S.state(slug).project.brand), daily: g.daily || [], at: g.at }
}

const T = {}
const tool = (name, description, schema, run, opts = {}) => { T[name] = { name, description, schema, run, ...opts } }

tool('project_get', 'Read the current site profile, connected data, open findings and which jobs are due. Call this first.', obj({}), () => {
  const st = S.state()
  if (!st) return { project: null, next: 'Run the start skill, or call project_set with the site address.' }
  return { project: st.project, connected: { claude: S.settings().provider === 'plan' || S.secretInfo('anthropic').connected, chatgpt: S.secretInfo('openai').connected, search_console: !!S.loadFile(st.slug, 'gsc.json') || S.secretInfo('gsc').connected, dataforseo: S.secretInfo('dataforseo').connected, paid_terms: !!S.loadFile(st.slug, 'ads.json'), code_folder: !!st.project.repo }, last_crawl: S.loadFile(st.slug, 'crawl.json')?.at || null, open_findings: st.findings.filter((f) => f.status === 'open' || f.status === 'shipped').map(slim), jobs: dueJobs(st) }
})
tool('project_set', 'Create a site or update its profile. Only save facts the person confirmed or the site states.', obj({ site: { ...str, description: 'Site address. Needed the first time or to switch site.' }, brand: { ...str, description: 'The name people use for the product' }, sells: { ...str, description: 'One sentence: what it does' }, buyer: { ...str, description: 'Who pays for it' }, conversion: { ...str, description: 'The action that counts, such as trial started' }, market: { ...str, description: 'Country and language' }, competitors: { type: 'array', items: obj({ name: str, domain: str }, ['name']) }, money_pages: { ...strs, description: 'Addresses of pages that sell' }, prompts: { ...strs, description: 'Questions a buyer would ask an AI assistant. Never include the brand name.' }, repo: { ...str, description: 'Full path of the site code folder on this computer' }, facts: { ...strs, description: 'Confirmed product facts with their source address' } }), (a) => {
  const { mode: _m, ...patch } = a
  if (patch.repo) { patch.repo = path.resolve(patch.repo); if (!fs.existsSync(patch.repo) || !fs.statSync(patch.repo).isDirectory()) throw new Error('That folder does not exist: ' + patch.repo) }
  let slug
  if (patch.site) { slug = S.slugOf(patch.site); if (S.listProjects().includes(slug)) { S.setActive(slug); delete patch.site } else return { created: S.createProject({ brand: slug.split('.')[0], ...patch }), project: S.state().project } }
  slug ??= S.need()
  if (Object.keys(patch).length) S.append(slug, 'project', { patch })
  return { project: S.state(slug).project }
})
tool('run_start', 'Start a Woop skill run. Returns the run id, the rules every skill follows and what is already known. Call before any other step of a skill.', obj({ skill: { ...str, enum: CATALOG.map((c) => c.id) }, host: { ...str, description: 'claude-code, codex or other' } }, ['skill']), (a, ctx) => {
  const slug = S.need(), run = S.id('run')
  S.append(slug, 'run.start', { run, skill: a.skill, host: ctx.host || a.host || 'agent', model: ctx.model })
  const st = S.state(slug)
  return { run, rules: RULES_TEXT, mode: st.project.mode, project: st.project, already_logged: st.findings.filter((f) => f.status !== 'dismissed').map(slim), dismissed: st.findings.filter((f) => f.status === 'dismissed').map((f) => f.title) }
}, { host: true })
tool('run_note', 'Show one short progress line on the live dashboard.', obj({ run: str, text: str }, ['run', 'text']), (a) => { S.append(S.need(), 'run.step', { run: a.run, text: String(a.text).slice(0, 240), kind: 'note' }); return { ok: true } })
tool('run_finish', 'End a run with a plain summary under 80 words.', obj({ run: str, summary: str, status: { ...str, enum: ['done', 'failed'] } }, ['run', 'summary']), (a) => { S.append(S.need(), 'run.end', { run: a.run, status: a.status || 'done', summary: String(a.summary).slice(0, 1500) }); return { ok: true } }, { host: true })
tool('jobs_due', 'List recurring jobs with their last run, whether each is due, and what blocks it.', obj({}), () => dueJobs(S.state(S.need())))

tool('page_check', 'Fetch one live page and run 14 pass or fail checks on the HTML the server sends. Also returns title, headings, opening text and body text.', obj({ url: str, with_text: { ...bool, description: 'Include up to 12,000 characters of body text' } }, ['url']), async (a) => {
  const r = await W.pageCheck(a.url)
  const p = r.page
  return { url: r.url, status: r.status, ms: r.ms, failed: r.checks.filter((c) => !c.pass), passed: r.checks.filter((c) => c.pass).length, title: p.title, description: p.description, h1: p.h1, h2: cut(p.h2, 40), words: p.words, tables: p.tables, schema: p.ld.flatMap((x) => x.types), opening: p.lead, ...(a.with_text && { text: p.text.slice(0, 12000) }) }
})
tool('site_crawl', 'Crawl the project site: page checks, robots.txt, AI crawler access, sitemap, broken links, orphans and duplicate titles. Updates the dashboard.', obj({ limit: { ...num, description: 'Pages to read, 1 to 300. Default 60.' }, run: str }), async (a) => {
  const slug = S.need(), st = S.state(slug)
  let n = 0
  const c = await W.crawl(st.project.site, { limit: Math.max(1, Math.min(300, a.limit || 60)), first: st.project.money_pages || [], onPage: (k, u) => { if (a.run && k - n >= 10) { n = k; S.append(slug, 'run.step', { run: a.run, text: `Read ${k} pages, now ${new URL(u).pathname}`, kind: 'tool' }) } } })
  S.saveFile(slug, 'crawl.json', c)
  const all = [...c.site_checks, ...c.pages.flatMap((p) => p.checks)]
  metric(slug, 'checks_passed', all.filter((x) => x.pass).length, all.length)
  const by = {}
  for (const p of c.pages) for (const k of p.checks) if (!k.pass) (by[k.rule] ??= { rule: k.rule, severity: k.severity, label: k.label, pages: [] }).pages.push({ url: p.url, detail: k.detail })
  const order = ['critical', 'high', 'medium', 'low']
  return { pages: c.pages.length, whole_site: c.complete, checks: `${all.filter((x) => x.pass).length} of ${all.length} passed`, site: c.site_checks, ai_crawlers_blocked: c.robots.bots.filter((b) => !b.allowed), failures: Object.values(by).sort((x, y) => order.indexOf(x.severity) - order.indexOf(y.severity) || y.pages.length - x.pages.length).map((f) => ({ ...f, count: f.pages.length, pages: cut(f.pages, 8) })), broken_links: cut(c.broken, 20), turned_us_away: cut(c.refused, 20), no_links_in: cut(c.orphans, 20), duplicate_titles: cut(c.duplicates, 10), not_in_sitemap: cut(c.notInSitemap, 20) }
})
tool('link_map', 'From the last crawl: how many body links each money page gets, and the best pages to link from.', obj({}), () => {
  const slug = S.need(), c = S.loadFile(slug, 'crawl.json')
  if (!c) throw new Error('Run site_crawl first.')
  const st = S.state(slug), g = gscView(slug) && S.loadFile(slug, 'gsc.json')
  const clicks = {}
  for (const r of g?.rows || []) if (r.page) { const k = W.norm(r.page, c.origin); clicks[k] = (clicks[k] || 0) + r.clicks }
  const money = (st.project.money_pages?.length ? st.project.money_pages.map((u) => W.norm(u, c.origin)) : c.pages.map((p) => p.url).filter((u) => /\/(pricing|features?|use-cases?|vs|compare|alternatives?|tools?|integrations?|product|solutions?)(\/|$)|-alternative/i.test(new URL(u).pathname)))
  return { crawled: c.at, money_pages: money.map((u) => ({ url: u, body_links: (c.bodyIn[u] || []).length, any_links: (c.inbound[u] || []).length, from: cut(c.bodyIn[u], 8) })).sort((a, b) => a.body_links - b.body_links), sources: c.pages.filter((p) => p.status === 200 && !money.includes(p.url) && p.page.words > 100).map((p) => ({ url: p.url, title: p.page.title, h2: cut(p.page.h2, 8), google_clicks: g ? clicks[p.url] || 0 : null, links_to_money: p.mainLinks.filter((l) => money.includes(l.href)).map((l) => l.href) })).sort((a, b) => (b.google_clicks || 0) - (a.google_clicks || 0)).slice(0, 25) }
})
tool('sitemap_changes', "Read any site's sitemap, compare it with the last snapshot and list pages added since. The first call saves the baseline and returns the most recently updated pages.", obj({ domain: str }, ['domain']), async (a) => {
  const slug = S.need(), host = S.slugOf(a.domain), origin = new URL(/^https?:/.test(a.domain) ? a.domain : 'https://' + a.domain).origin
  const rb = await W.robots(origin), sm = await W.sitemap(origin, rb.sitemaps)
  if (!sm.urls.length) return { domain: host, pages: 0, error: 'No readable sitemap. ' + sm.errors.slice(0, 2).join('; ') }
  const name = `sitemaps/${host}.json`, old = S.loadFile(slug, name), had = new Set(old?.urls)
  S.saveFile(slug, name, { at: new Date().toISOString(), urls: sm.urls.map((u) => u.url) })
  const sections = {}
  for (const u of sm.urls) { const s = '/' + (new URL(u.url, origin).pathname.split('/')[1] || ''); sections[s] = (sections[s] || 0) + 1 }
  const recent = sm.urls.filter((u) => u.lastmod).sort((x, y) => y.lastmod.localeCompare(x.lastmod))
  return { domain: host, pages: sm.urls.length, capped: sm.urls.length >= 5000, sections: Object.entries(sections).sort((x, y) => y[1] - x[1]).slice(0, 15), since: old?.at || null, added: old ? cut(sm.urls.filter((u) => !had.has(u.url)), 60) : null, recently_updated: cut(recent, 25) }
})

tool('search_data', 'Search Console findings: near-wins (positions 5 to 20), low click rates, queries split across pages, falling pages and new queries. Syncs first when connected.', obj({ refresh: bool }), async (a) => {
  const slug = S.need(), old = S.loadFile(slug, 'gsc.json')
  if (S.secretInfo('gsc').connected && (a.refresh || !old || old.source === 'csv' || Date.now() - Date.parse(old.at) > 12 * 36e5)) saveGsc(slug, await G.sync(S.state(slug).project.site))
  const v = gscView(slug)
  if (!v) return { connected: false, how: 'Open the dashboard, Connect tab: upload the Queries and Pages CSV export, or add a Google service account.' }
  const { daily: _d, ...rest } = v
  return rest
})
tool('search_import', 'Import a CSV export from a file on this computer: Search Console, or a paid search terms report.', obj({ file: str, kind: { ...str, enum: ['gsc', 'ads'] } }, ['file']), (a) => { if (!/\.csv$/i.test(a.file)) throw new Error('Only .csv files can be imported.'); return importCsv(S.need(), fs.readFileSync(a.file, 'utf8'), a.kind || 'gsc') }, { host: true })
tool('ads_overlap', 'Join paid search terms with organic positions and total the spend in each group.', obj({}), () => {
  const slug = S.need(), ads = S.loadFile(slug, 'ads.json'), g = S.loadFile(slug, 'gsc.json')
  if (!ads) throw new Error('No paid search terms yet. Upload the export in the dashboard, Connect tab.')
  const org = new Map()
  for (const r of g?.rows || []) if (r.query) { const k = r.query.toLowerCase(), o = org.get(k); if (!o || r.position < o.position) org.set(k, r) }
  const rows = ads.rows.map((r) => ({ ...r, position: org.get(r.term.toLowerCase())?.position ?? null, page: org.get(r.term.toLowerCase())?.page ?? null })).sort((a, b) => b.cost - a.cost)
  const sum = (x) => +x.reduce((t, r) => t + r.cost, 0).toFixed(2)
  const both = rows.filter((r) => r.position != null && r.position <= 3.5), paidOnly = rows.filter((r) => r.position == null || r.position > 20), waste = rows.filter((r) => r.conversions === 0 && r.cost > 0)
  return { organic_data: !!g, spend: sum(rows), already_top_three: { spend: sum(both), terms: cut(both, 25) }, converts_with_no_ranking: g ? cut(paidOnly.filter((r) => r.conversions > 0), 25) : null, spent_with_no_conversion: { spend: sum(waste), terms: cut(waste, 25) } }
})

tool('visibility_check', "Ask the project's buyer questions to Claude or ChatGPT with web search on, using the person's own Claude plan or API key, and record who is named and cited. The brand is never mentioned to the model.", obj({ engine: { ...str, enum: ['plan', 'anthropic', 'openai'] }, prompts: { ...strs, description: 'Default: all saved buyer questions' }, run: str }), async (a) => {
  const slug = S.need(), st = S.state(slug)
  const engines = (a.engine ? [a.engine] : ['plan', 'anthropic', 'openai']).filter((e) => (e === 'plan' ? S.settings().provider === 'plan' : !(e === 'anthropic' && !a.engine && S.settings().provider === 'plan') && S.secretInfo(e).connected && S.settings().models[e]))
  if (!engines.length) return { connected: false, how: 'Add a Claude or OpenAI key in the dashboard, Connect tab. Or collect answers another way and save them with visibility_record.' }
  const prompts = cut(a.prompts?.length ? a.prompts : st.project.prompts, 25)
  if (!prompts.length) throw new Error('No buyer questions saved. Add 10 with project_set.')
  const jobs = engines.flatMap((e) => prompts.map((p) => [e, p])), out = [], failed = []
  const work = async () => {
    for (let j; (j = jobs.shift()); ) {
      const [e, prompt] = j
      try {
        const r = await E.ask(e, prompt)
        const s = { engine: E.LABEL[e], model: r.model, prompt, ...E.score(r, st.project) }
        S.append(slug, 'answer', { answer: s })
        if (a.run) { S.append(slug, 'run.step', { run: a.run, kind: 'tool', text: `${E.NAME[e]}: ${s.mentioned ? 'names you' : s.competitors.length ? 'names ' + s.competitors[0] : 'names neither'} for “${prompt}”` }); S.append(slug, 'run.usage', { run: a.run, tokens: r.tokens }) }
        out.push(s)
      } catch (err) { failed.push({ engine: e, prompt, error: err.message }) }
    }
  }
  await Promise.all([work(), work(), work()])
  if (!out.length) throw new Error('No question was answered. ' + (failed[0]?.error || ''))
  if (out.length) { metric(slug, 'ai_named', out.filter((o) => o.mentioned).length, out.length); metric(slug, 'ai_cited', out.filter((o) => o.cited).length, out.length) }
  return { ...visSummary(out), failed, note: 'One answer per question. Answers vary, and the consumer apps can differ.' }
})
const visSummary = (out) => {
  const src = {}
  for (const o of out) for (const h of new Set((o.citations || []).map((c) => c.host))) { const s = (src[h] ??= { host: h, answers: 0, when_you_are_missing: 0, urls: new Set() }); s.answers++; if (!o.mentioned) s.when_you_are_missing++; o.citations.filter((c) => c.host === h).forEach((c) => s.urls.add(c.url)) }
  return { answers: out.length, named: out.filter((o) => o.mentioned).length, cited: out.filter((o) => o.cited).length, by_question: out.map((o) => ({ engine: o.engine, prompt: o.prompt, named: o.mentioned, cited: o.cited, rivals: o.competitors })), sources: Object.values(src).sort((a, b) => b.when_you_are_missing - a.when_you_are_missing || b.answers - a.answers).slice(0, 20).map((s) => ({ ...s, urls: cut([...s.urls], 4) })) }
}
tool('visibility_results', 'Read the latest saved AI answer per question and engine, with the sources that recur when the brand is missing.', obj({ full_answers: bool }), (a) => {
  const st = S.state(S.need()), m = new Map()
  for (const x of st.answers) m.set(x.engine + '|' + x.prompt, x)
  const l = [...m.values()]
  return { ...visSummary(l), ...(a.full_answers && { full: l.map((x) => ({ engine: x.engine, prompt: x.prompt, answer: x.excerpt })) }) }
})
tool('visibility_record', 'Save an AI answer observed somewhere else, such as another tool or the consumer app. Only for real observed answers.', obj({ engine: { ...str, description: 'Such as Perplexity or Google AI Overview' }, prompt: str, answer: str, citations: strs }, ['engine', 'prompt', 'answer']), (a) => {
  const slug = S.need(), s = { engine: a.engine, prompt: a.prompt, ...E.score({ text: a.answer, citations: (a.citations || []).map((url) => ({ url })) }, S.state(slug).project), observed: true }
  S.append(slug, 'answer', { answer: s })
  return { named: s.mentioned, cited: s.cited, rivals: s.competitors }
})

const jget = async (u) => { const r = await W.get(u, { headers: { accept: 'application/json' } }); if (r.status !== 200) throw new Error('status ' + r.status); return JSON.parse(r.text) }
tool('new_terms', 'Find names that started spreading in the last few days on GitHub, Hacker News and Hugging Face for a niche. Free, no key.', obj({ topics: { ...strs, description: 'One to four short niche words, such as "ai agent"' }, days: { ...num, description: 'Default 14' } }, ['topics']), async (a) => {
  const slug = S.need(), days = Math.max(2, Math.min(60, a.days || 14)), since = new Date(Date.now() - days * 864e5), gaps = []
  const old = S.loadFile(slug, 'terms.json', {}), topics = cut(a.topics, 4)
  const part = async (label, fn) => { try { return await fn() } catch (e) { gaps.push(`${label}: ${e.message}`); return [] } }
  const repos = (await Promise.all(topics.map((t) => part('GitHub ' + t, async () => (await jget(`https://api.github.com/search/repositories?q=${encodeURIComponent(`${t} created:>=${since.toISOString().slice(0, 10)}`)}&sort=stars&order=desc&per_page=15`)).items.map((r) => ({ name: r.name, repo: r.full_name, url: r.html_url, about: (r.description || '').slice(0, 160), stars: r.stargazers_count, stars_a_day: Math.round(r.stargazers_count / Math.max(1, (Date.now() - Date.parse(r.created_at)) / 864e5)), gained: old[r.full_name] != null ? r.stargazers_count - old[r.full_name] : null })))))).flat()
  const hn = (await Promise.all(topics.map((t) => part('Hacker News ' + t, async () => (await jget(`https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=10&query=${encodeURIComponent(t)}&numericFilters=${encodeURIComponent('created_at_i>' + Math.floor(since / 1000) + ',points>20')}`)).hits.map((h) => ({ title: h.title, points: h.points, comments: h.num_comments, url: h.url || 'https://news.ycombinator.com/item?id=' + h.objectID })))))).flat()
  const hf = await part('Hugging Face', async () => (await jget('https://huggingface.co/api/models?sort=trendingScore&limit=20')).map((m) => ({ name: m.id, likes: m.likes, kind: m.pipeline_tag, new: Date.parse(m.createdAt) > +since })))
  S.saveFile(slug, 'terms.json', { ...old, ...Object.fromEntries(repos.map((r) => [r.repo, r.stars])) })
  const uniq = (l, k) => [...new Map(l.map((x) => [x[k], x])).values()]
  return { days, github: uniq(repos, 'repo').sort((x, y) => y.stars_a_day - x.stars_a_day).slice(0, 25), hacker_news: uniq(hn, 'url').sort((x, y) => y.points - x.points).slice(0, 15), hugging_face: hf, could_not_read: gaps, note: 'Early attention, not search demand. Check demand before building a page.' }
})
tool('suggestions', "Google's own autocomplete for a phrase. Shows wording people use. It is not search volume.", obj({ phrase: str, country: { ...str, description: 'Two letters, default us' } }, ['phrase']), async (a) => {
  const gl = /^[a-z]{2}$/i.test(a.country || '') ? a.country : 'us', out = new Set()
  for (const q of [a.phrase, a.phrase + ' vs', 'best ' + a.phrase, 'how ' + a.phrase, a.phrase + ' for']) for (const s of (await jget(`https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=${gl}&q=${encodeURIComponent(q)}`))[1] || []) out.add(s)
  return { phrase: a.phrase, suggestions: [...out] }
})
async function dfs(p, body) {
  const c = S.secret('dataforseo')
  if (!c) return null
  const r = await fetch((process.env.WOOP_DFS_BASE || 'https://api.dataforseo.com') + '/v3/' + p, { method: 'POST', headers: { authorization: 'Basic ' + Buffer.from(c.login + ':' + c.password).toString('base64'), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) })
  const j = await r.json().catch(() => ({})), t = j.tasks?.[0]
  // The outer call can succeed while the task inside fails.
  if (j.status_code !== 20000 || t?.status_code !== 20000) throw new Error('DataForSEO: ' + (t?.status_message || j.status_message || r.status))
  return { cost_usd: t.cost, result: t.result }
}
const NO_DFS = { connected: false, how: 'DataForSEO is not connected. Use web search for a spot check of up to 10 searches and say volume is unknown.' }
tool('search_volume', "Google Ads monthly searches and click price for up to 200 phrases. Paid: uses the person's DataForSEO balance.", obj({ phrases: strs, location: { ...num, description: 'DataForSEO location code, default 2840 (US)' } }, ['phrases']), async (a) => { const r = await dfs('keywords_data/google_ads/search_volume/live', [{ keywords: cut(a.phrases, 200), location_code: a.location || 2840, language_code: 'en' }]); return r ? { cost_usd: r.cost_usd, rows: (r.result || []).map((x) => ({ phrase: x.keyword, monthly: x.search_volume, cpc: x.cpc })) } : NO_DFS })
tool('google_results', "Live top 10 for up to 10 searches. Paid: uses the person's DataForSEO balance.", obj({ phrases: strs, location: num }, ['phrases']), async (a) => {
  const out = []; let cost = 0
  for (const keyword of cut(a.phrases, 10)) { const r = await dfs('serp/google/organic/live/advanced', [{ keyword, location_code: a.location || 2840, language_code: 'en', device: 'desktop', depth: 10 }]); if (!r) return NO_DFS; cost += r.cost_usd || 0; const it = r.result?.[0]?.items || []; out.push({ phrase: keyword, features: [...new Set(it.map((i) => i.type))], top: it.filter((i) => i.type === 'organic').slice(0, 10).map((i) => ({ rank: i.rank_group, url: i.url, title: i.title })) }) }
  return { cost_usd: cost, results: out }
})

tool('finding_add', 'Log one proven problem or opportunity. Give it a check whenever a page or answer can prove the fix later.', obj({ run: str, title: { ...str, description: 'The action, in plain words, under 80 characters' }, severity: sev, why: { ...str, description: 'What it costs the business, one or two sentences' }, evidence: { ...str, description: 'What you saw, where, with numbers' }, do: { ...str, description: 'Exactly what to change' }, url: str, effort: { ...str, enum: ['minutes', 'hours', 'days'] }, check: { type: 'object', description: 'page: url + rule from page_check. text: url + text that must appear. link: url + to. answer: prompt + want (mentioned or cited).', properties: { type: { ...str, enum: ['page', 'text', 'link', 'answer'] }, url: str, rule: { ...str, enum: Object.keys(W.RULES) }, text: str, to: str, prompt: str, engine: str, want: { ...str, enum: ['mentioned', 'cited'] } } } }, ['run', 'title', 'severity', 'evidence', 'do']), (a) => {
  const slug = S.need(), st = S.state(slug), r = st.runs.find((x) => x.id === a.run)
  if (!r) throw new Error('Unknown run. Call run_start first.')
  const same = st.findings.find((f) => f.status !== 'verified' && ((f.title.toLowerCase() === a.title.toLowerCase() && f.url === a.url) || (a.check?.type === 'page' && f.check?.rule === a.check.rule && f.check?.url === a.check.url)))
  if (same) return { id: same.id, already_logged: true, status: same.status }
  const c = a.check
  if (c && !({ page: c.url && c.rule, text: c.url && c.text, link: c.url && c.to, answer: c.prompt }[c.type])) throw new Error('The check is missing a field: page needs url and rule, text needs url and text, link needs url and to, answer needs prompt.')
  const { run, ...f } = a, fid = S.id('fnd')
  S.append(slug, 'finding', { finding: { ...f, id: fid, run, skill: r.skill } })
  return { id: fid }
})
tool('finding_update', 'Mark a finding shipped after a change made outside fix_propose, or dismissed when the person says no.', obj({ id: str, status: { ...str, enum: ['open', 'shipped', 'dismissed'] } }, ['id', 'status']), (a) => { const slug = S.need(); if (!S.state(slug).findings.some((f) => f.id === a.id)) throw new Error('No finding with that id.'); S.append(slug, 'finding.update', { id: a.id, patch: { status: a.status, ...(a.status === 'shipped' && { shipped_at: new Date().toISOString() }) } }); return { ok: true } })
tool('fix_propose', 'Propose one exact file change for a finding. In review mode it waits for approval on the dashboard. In automatic mode it is committed to a woop/ git branch.', obj({ finding: str, file: { ...str, description: 'Path inside the code folder' }, find: { ...str, description: 'Exact existing text, must match once. Empty to create a new file.' }, replace: str, why: { ...str, description: 'One line' } }, ['finding', 'file', 'replace', 'why']), (a) => {
  const slug = S.need(), st = S.state(slug)
  if (!st.findings.some((f) => f.id === a.finding)) throw new Error('No finding with that id. Log the finding first.')
  if (/\[NEEDS FACT/i.test(a.replace)) throw new Error('This still has a [NEEDS FACT] gap. Get the fact, or leave that claim out.')
  const p = plan(st, a), fid = S.id('fix')
  S.append(slug, 'fix', { fix: { id: fid, finding: a.finding, file: p.rel, find: a.find || '', replace: a.replace, why: a.why } })
  if (st.project.mode !== 'auto') return { id: fid, status: 'waiting for approval', where: 'Dashboard, Actions tab' }
  try { return { id: fid, status: 'applied', ...applyFix(slug, fid, 'autopilot') } } catch (e) { return { id: fid, status: 'waiting for approval', reason: e.message } }
})
tool('fix_apply', 'Write an approved change to the code folder. Only call after the person said yes to this exact change in chat.', obj({ id: str }, ['id']), (a) => applyFix(S.need(), a.id, 'person'), { host: true })
tool('fix_verify', 'Check the live site for every shipped finding, or one. Passing findings become verified.', obj({ id: str }), async (a) => {
  const slug = S.need(), st = S.state(slug), out = []
  for (const f of st.findings.filter((x) => (a.id ? x.id === a.id : x.status === 'shipped'))) {
    const r = await verify(st, f).catch((e) => ({ id: f.id, title: f.title, result: 'unknown', detail: e.message }))
    S.append(slug, 'finding.update', { id: f.id, patch: { last_check: { ts: new Date().toISOString(), result: r.result, detail: r.detail }, ...(r.result === 'pass' && { status: 'verified', verified_at: new Date().toISOString() }), ...(r.result === 'fail' && f.status === 'verified' && { status: 'open' }) } })
    out.push(r)
  }
  return { checked: out.length, results: out }
})
tool('code_list', 'List files in the code folder.', obj({ folder: str, match: { ...str, description: 'Only paths containing this text' } }), (a) => {
  const { full, base } = repoPath(S.state(S.need()), a.folder), out = []
  const walk = (d, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name), rel = path.relative(base, p).split(path.sep).join('/'); if (out.length >= 400 || DENY.test(rel) || /(^|\/)(dist|build|out|coverage)$/.test(rel)) continue; if (e.isDirectory()) { if (depth < 9) walk(p, depth + 1) } else if (e.isFile() && (!a.match || rel.includes(a.match))) out.push(rel) } }
  walk(full, 0)
  return { files: out, more: out.length >= 400 }
}, { runner: true })
tool('code_read', 'Read a file in the code folder.', obj({ file: str, from_line: num }, ['file']), (a) => { const { full, rel } = repoPath(S.state(S.need()), a.file); const l = fs.readFileSync(full, 'utf8').split('\n'), s = Math.max(0, (a.from_line || 1) - 1); let t = l.slice(s, s + 500).join('\n'); return { file: rel, lines: l.length, text: t.slice(0, 40000) } }, { runner: true })

export const TOOLS = T
export async function call(name, args = {}, ctx = {}) {
  const t = T[name]
  if (!t) throw new Error('Unknown tool: ' + name)
  for (const k of t.schema.required) if (args[k] == null) throw new Error(`Missing "${k}".`)
  return t.run(args, ctx)
}
