// Fills a separate folder with made-up data so the dashboard can be shown without a real site.
// Usage: node scripts/sample.mjs   (never touches ~/.woop)
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
process.env.WOOP_HOME = path.join(os.tmpdir(), 'woop-sample'); process.env.WOOP_SAMPLE = '1'
fs.rmSync(process.env.WOOP_HOME, { recursive: true, force: true })
const S = await import('../server/store.mjs'), T = await import('../server/tools.mjs')
const repo = path.join(process.env.WOOP_HOME, 'site'); fs.mkdirSync(repo + '/app/pricing', { recursive: true })
fs.writeFileSync(repo + '/app/pricing/page.tsx', "export const metadata = { title: 'Pricing' }\n")
const site = 'https://acme-invoices.example'
const slug = S.createProject({ site, brand: 'Acme Invoices', sells: 'Invoicing for small agencies', buyer: 'Agency owners', repo, competitors: [{ name: 'Rivalry' }, { name: 'Billable' }], prompts: ['What is the best invoicing tool for a small agency?', 'How do agencies chase late invoices without annoying clients?', 'Rivalry or Billable for a 10 person agency?', 'What is a cheaper alternative to Rivalry?', 'Which invoicing tools support retainers?'] })
const P = S.state().project.prompts
let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
const lines = []; const at = (d, h = 9) => new Date(Date.now() - d * 864e5 + (h - 9) * 6e4).toISOString()
const put = (ts, type, o) => lines.push({ ts, type, ...o })
for (let d = 27; d >= 0; d -= 3) for (const [e, base] of [['Claude API', 0.25], ['ChatGPT API', 0.1]]) { let named = 0; P.forEach((prompt, i) => { const m = rnd() < base + (27 - d) / 60 + (i === 4 ? 0.3 : 0); named += m; put(at(d), 'answer', { answer: { engine: e, prompt, mentioned: m, cited: m && rnd() < 0.5, competitors: rnd() < 0.7 ? ['Rivalry'] : ['Billable'], citations: [['listhub.example', 'Best invoicing tools'], ['forum.example', 'Agency owners thread'], ['rivalry.example', 'Rivalry pricing']].filter(() => rnd() < 0.6).map(([host, title]) => ({ host, title, url: `https://${host}/invoicing` })), excerpt: '' } }) }); if (d === 0) put(at(d), 'metric', { name: 'ai_named', value: named, of: P.length }) }
const f = (id, d, o, st, x = {}) => { put(at(d), 'finding', { finding: { id, run: 'run_a', ...o } }); if (st) put(at(d - 1), 'finding.update', { id, patch: { status: st, ...x } }) }
f('f1', 2, { skill: 'site-audit', title: 'Put the features page text in the server HTML', severity: 'critical', why: 'AI crawlers see an empty page, so they cannot quote it.', evidence: '34 words in the server HTML. The browser shows about 900.', do: 'Prerender /features.', url: site + '/features', effort: 'hours', check: { type: 'page', url: site + '/features', rule: 'server_text' } })
f('f2', 2, { skill: 'quick-wins', title: 'Give the pricing page a title people click', severity: 'high', why: 'It ranks fourth and few people choose it.', evidence: '“agency invoicing pricing”: position 4.1, 2,140 impressions, 0.9% click rate.', do: 'Use “Agency invoicing pricing: flat fee, no seats”.', url: site + '/pricing', check: { type: 'text', url: site + '/pricing', text: 'Agency invoicing pricing' } })
put(at(2), 'fix', { fix: { id: 'x2', finding: 'f2', file: 'app/pricing/page.tsx', find: "title: 'Pricing'", replace: "title: 'Agency invoicing pricing: flat fee, no seats'", why: 'Says what the page is and why it is different' } })
f('f3', 3, { skill: 'ai-visibility', title: 'Get listed in the roundup both engines cite', severity: 'high', why: 'It is cited in most answers that leave you out.', evidence: 'listhub.example is cited in 6 of 10 latest answers. It lists nine tools, not yours.', do: 'Send the drafted note to the author.', check: { type: 'answer', prompt: P[0] } })
f('f4', 8, { skill: 'internal-links', title: 'Link three guides to the retainers page', severity: 'medium', why: 'Nothing in body text links to it.', evidence: '0 body links before.', do: 'Three links added.', check: { type: 'link', url: site + '/blog/retainers', to: site + '/retainers' } }, 'shipped', { last_check: { ts: at(0), result: 'fail', detail: 'The link is not on the live page yet' } })
f('f5', 14, { skill: 'site-audit', title: 'Let ChatGPT search read the site', severity: 'critical', evidence: 'robots.txt blocked OAI-SearchBot.', do: 'Remove the rule.', check: { type: 'text', url: site + '/robots.txt', text: 'Allow' } }, 'verified')
f('f6', 14, { skill: 'site-audit', title: 'Point canonicals at the live domain', severity: 'high', evidence: '18 pages pointed to the staging domain.', do: 'Fix the template.', check: { type: 'page', url: site, rule: 'canonical' } }, 'verified')
for (const [k, d] of [['site-audit', 2], ['quick-wins', 2], ['competitor-gap', 9]]) { put(at(d), 'run.start', { run: 'r_' + k, skill: k, host: 'Codex' }); put(at(d, 12), 'run.end', { run: 'r_' + k, status: 'done', summary: 'Done.' }) }
put(new Date(Date.now() - 75000).toISOString(), 'run.start', { run: 'live', skill: 'ai-visibility', host: 'Claude' })
;['Reading the site profile', 'Claude: names Rivalry for “What is the best invoicing tool for a small agency?”', 'ChatGPT: names Rivalry for “What is the best invoicing tool for a small agency?”', 'Claude: names you for “Which invoicing tools support retainers?”', 'Read saved AI answers', 'Checked https://listhub.example/invoicing', 'The same roundup sits behind most answers that leave you out'].forEach((text, i) => put(new Date(Date.now() - (7 - i) * 9000).toISOString(), 'run.step', { run: 'live', text, kind: i === 6 ? 'note' : 'tool' }))
lines.sort((a, b) => a.ts.localeCompare(b.ts)); fs.appendFileSync(S.logFile(slug), lines.map((l) => JSON.stringify(l)).join('\n') + '\n')
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
const q = (query, page, clicks, impressions, position) => ({ query, page: site + page, clicks, impressions, position })
const rows = [q('agency invoicing pricing', '/pricing', 19, 2140, 4.1), q('invoice software for agencies', '/', 44, 1810, 8.3), q('retainer invoice template', '/blog/retainers', 61, 1490, 6.2), q('chase late invoices', '/blog/late', 38, 1220, 11.4), q('late invoice email', '/blog/late', 9, 400, 9), q('late invoice email', '/blog/email', 7, 380, 12), q('agency billing tool', '/', 12, 690, 14.8)]
T.saveGsc(slug, { source: 'api', at: at(0), window: [day(30), day(3)], rows, prev: [q('chase late invoices', '/blog/late', 118, 1900, 5), ...rows.slice(0, 3).map((x) => ({ ...x, clicks: x.clicks - 6 }))], daily: [...Array(56)].map((_, i) => ({ date: day(58 - i), clicks: Math.round(18 + i * 0.35 + rnd() * 9 - ([5, 6].includes(i % 7) ? 11 : 0)) })) })
const ck = (n, p) => [...Array(n)].map((_, i) => ({ pass: i < p }))
S.saveFile(slug, 'crawl.json', { at: at(2), complete: true, site_checks: ck(3, 3), pages: [...Array(24)].map((_, i) => ({ url: site + '/' + i, checks: ck(14, i % 4 ? 14 : 12) })), robots: { bots: [] }, sitemap: { count: 24 }, broken: [], orphans: [], bodyIn: {}, inbound: {} })
const { serve } = await import('../server/dashboard.mjs')
const { url } = await serve({ port: +process.env.WOOP_PORT || 4790 })
console.log('\n  Sample dashboard (made-up data):\n\n  ' + url + '\n')
