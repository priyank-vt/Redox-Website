let D = null, view = location.hash.slice(1) || 'overview', busy = new Set(), modelList = {}, opened = {}
const $ = (s, r = document) => r.querySelector(s)
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const n = (x) => Number(x || 0).toLocaleString('en')
const link = (u, t) => (/^https?:\/\//.test(u || '') ? `<a href="${h(u)}" target="_blank" rel="noopener noreferrer">${h(t || short(u))}</a>` : h(t || u))
const short = (u) => { try { const x = new URL(u); return (D?.project?.site && x.origin === D.project.site ? '' : x.host) + (x.pathname === '/' && D?.project?.site !== x.origin ? '' : x.pathname) } catch { return u } }
const ago = (t) => { if (!t) return 'never'; const m = (Date.now() - Date.parse(t)) / 6e4; return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago' }
const clock = (t) => new Date(t).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const cat = (id) => D.catalog.find((c) => c.id === id) || { name: id }
const SEV = { critical: ['Critical', 'bad'], high: ['High', 'warn'], medium: ['Medium', ''], low: ['Low', ''] }
const ORDER = Object.keys(SEV)
const sev = (s) => `<span class="tag ${SEV[s]?.[1] || ''}">${SEV[s]?.[0] || h(s)}</span>`
const metric = (name) => (D.metrics || []).filter((m) => m.name === name)
const plural = (x, w) => `${n(x)} ${w}${x === 1 ? '' : 's'}`
const keyed = () => !!D.settings.provider && !!D.connections[D.settings.provider]?.connected
const isRunning = () => D.running.length || D.autopilot || (D.runs || []).some((r) => r.status === 'running')
function toast(t, bad) { const e = $('#toast'); e.textContent = t; e.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => (e.className = ''), bad ? 8000 : 3500) }
async function post(path, body = {}, done) {
  const key = path + (body.id || body.skill || body.name || '')
  if (busy.has(key)) return
  busy.add(key); document.body.style.cursor = 'progress'
  try { const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); if (done) toast(done); return j } catch (e) { toast(e.message === 'Failed to fetch' ? 'The dashboard has stopped. Start it again and open the new link.' : e.message, true) } finally { busy.delete(key); document.body.style.cursor = '' }
}

const TABS = [['overview', 'Overview'], ['actions', 'Actions'], ['answers', 'AI answers'], ['search', 'Google'], ['skills', 'Skills'], ['connect', 'Connect']]
const LOGO = '<svg class="logo" viewBox="0 0 44 44" role="img" aria-label="Woop"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f07a45"/><stop offset="1" stop-color="#dc4a16"/></linearGradient></defs><circle cx="22" cy="22" r="22" fill="url(#lg)"/><circle cx="22" cy="22" r="10.5" fill="none" stroke="#fff" stroke-width="2.7"/><circle cx="22" cy="22" r="4" fill="#fff"/></svg>'
function nav() { $('#nav').innerHTML = `<nav class="pill" aria-label="Main">${LOGO}${TABS.map(([id, t]) => `<button data-go="${id}" ${view === id ? 'aria-current="page"' : ''}>${t}</button>`).join('')}<button class="go" data-run="autopilot" ${!D.project || !keyed() || isRunning() ? 'disabled' : ''}>${isRunning() ? 'Working' : 'Run autopilot'}</button></nav>` }

const V = {}
const engineName = () => (!keyed() ? '' : D.settings.provider === 'plan' ? 'your Claude plan' : D.settings.provider === 'openai' ? 'your OpenAI key' : 'your Claude API key')
V.new = () => `${D.sample ? head('', '') : ''}<section class="hero"><h1>Analyse any website</h1><p>Type an address. Claude reads the real site, works out who it sells to, finds what holds it back and checks who AI recommends.</p>
  <form data-analyze class="bar"><input name="url" id="url" aria-label="Website address" placeholder="example.com" autocomplete="url" autocapitalize="off" spellcheck="false" required ${isRunning() ? 'disabled' : ''}><button class="btn main" ${isRunning() || !keyed() ? 'disabled' : ''}>${isRunning() ? 'Working' : 'Analyse'}</button></form>
  ${keyed() ? `<p class="sub">Runs on ${engineName()}. <button class="linky" data-go="connect">Change</button></p>` : `<div class="card" style="text-align:left;margin-top:22px"><h2>First, choose what runs it</h2><p style="margin:6px 0 14px">${h(D.connections.plan.why || 'Use your Claude plan through Claude Code, or an API key.')}</p><div class="line"><button class="btn main" data-act="plan">Check Claude Code again</button><button class="btn" data-go="connect">Use an API key</button></div></div>`}
  ${D.projects.length ? `<div class="recent"><h2>Your sites</h2><div class="line">${D.projects.map((p) => `<button class="btn sm" data-pick="${h(p)}" ${isRunning() ? 'disabled' : ''}>${h(p)}</button>`).join('')}</div></div>` : ''}</section>`
V.overview = () => {
  if (!D.project) return V.new()
  const live = D.runs.find((r) => r.status === 'running'), run = live || D.runs[0]
  const named = metric('ai_named').at(-1), clicks = metric('google_clicks'), c = D.crawl
  const act = D.findings.filter((f) => f.status === 'open').sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity))
  const wait = D.fixes.filter((f) => f.status === 'proposed')
  const proved = D.findings.filter((f) => f.status === 'verified').length
  // Files uploaded together are one reading, so compare only with one from an earlier day.
  const was = clicks.filter((m) => Date.parse(clicks.at(-1).ts) - Date.parse(m.ts) > 432e5).at(-1)
  const cd = was?.value ? (clicks.at(-1).value / was.value - 1) * 100 : null
  return head(h(D.project.brand || D.slug), `${link(D.project.site, D.slug)}${D.project.sells ? '. ' + h(D.project.sells) : ''}`, `${isRunning() ? '' : '<button class="btn" data-go="new">Analyse another site</button>'}<button class="btn" data-act="verify">Check shipped fixes</button>`) + `
  <div class="grid g2 sec"><section class="card dark" aria-label="Live activity"><div class="k ${live ? 'on' : ''}">${live ? '<span class="dot"></span>Running now' : 'Last run'}${run ? ' · ' + h(run.host) : ''}</div>
    <h2>${run ? h(cat(run.skill).name) : 'Nothing has run yet'}</h2>${run ? `${run.summary ? `<p style="margin-bottom:14px">${h(run.summary)}</p>` : ''}<ul class="feed" id="feed">${run.steps.map((s) => `<li class="${s.kind === 'note' ? 'note' : ''}"><time>${clock(s.ts)}</time><span>${h(s.text)}</span></li>`).join('') || '<li><time></time><span>Reading the site profile</span></li>'}</ul><div class="line" style="margin-top:12px;justify-content:space-between"><span class="k">${ago(run.started)}${run.tokens ? ' · ' + n(run.tokens) + ' tokens' : ''}${run.status === 'failed' || run.status === 'stopped' ? ' · ' + run.status : ''}</span>${live && D.running.includes(live.id) ? `<button class="btn sm" data-stop="${live.id}">Stop</button>` : ''}</div>` : '<p>Runs from this dashboard, Claude Code and Codex all appear here as they happen.</p>'}</section>
   <div class="stack">
    <section class="card"><div class="k">AI answers naming you</div><div class="num">${named ? `${named.value} <small>of ${named.of}</small>` : '–'}</div><p class="sub">${named ? 'Last check ' + ago(named.ts) : 'Run AI visibility to measure this'}</p></section>
    <section class="card"><div class="k">Google clicks · 28 days</div><div class="num">${clicks.length ? n(clicks.at(-1).value) : '–'} ${cd != null && Math.abs(cd) >= 1 ? `<span class="tag ${cd > 0 ? 'good' : 'bad'}">${cd > 0 ? '▲' : '▼'} ${Math.abs(cd).toFixed(0)}% since last sync</span>` : ''}</div><p class="sub">${clicks.length ? (D.search?.source === 'csv' ? 'From your export, ' : 'Synced ') + ago(clicks.at(-1).ts) : 'Connect Search Console to see this'}</p></section>
    <section class="card"><div class="k">Page checks passed</div><div class="num">${c ? `${n(c.passed)} <small>of ${n(c.total)}</small>` : '–'}</div><p class="sub">${c ? `${plural(c.pages, 'page')} read ${ago(c.at)}${c.complete ? '' : ', more remain'}` : 'Run a site audit to measure this'}</p></section></div></div>
  <div class="grid g2 sec"><div class="stack"><section class="card"><div class="line" style="justify-content:space-between;margin-bottom:12px"><h2>Do next</h2><button class="btn sm" data-go="actions">${wait.length ? plural(wait.length, 'change') + ' to approve' : 'See all'}</button></div>${act.length ? `<ul class="rows">${act.slice(0, 5).map((f) => `<li><div class="grow"><h3>${h(f.title)}</h3><p>${h(f.why || f.evidence)}</p></div>${sev(f.severity)}</li>`).join('')}</ul>` : `<div class="empty"><p>${D.findings.length ? 'Nothing open.' : 'Findings appear here once a skill has run.'}</p></div>`}${proved ? `<p class="sub" style="margin-top:14px">${plural(proved, 'fix').replace('fixs', 'fixes')} proved on the live site.</p>` : ''}</section><section class="card">${calendar()}</section></div>
   <section class="card"><h2 style="margin-bottom:12px">Recurring jobs</h2><ul class="rows">${D.jobs.map((j) => `<li><div class="grow"><h3>${h(cat(j.skill).name)}</h3><p class="sub">${j.blocked_by ? 'Needs ' + h(j.blocked_by) : j.last ? 'Last run ' + ago(j.last) : 'Not run yet'}</p></div><span class="tag ${j.blocked_by ? '' : j.due ? 'brand' : 'good'}">${j.blocked_by ? 'Blocked' : j.due ? 'Due' : 'Up to date'}</span></li>`).join('')}</ul></section></div>`
}
const head = (t, p, b = '') => `${D.sample ? '<div class="sample">Sample data. Nothing here is a real measurement.</div>' : ''}<div class="top"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="line">${b}</div></div>`
function calendar() {
  const eng = [...new Set((D.answers || []).map((a) => a.engine))]
  const days = [...Array(30)].map((_, i) => new Date(Date.now() - (29 - i) * 864e5).toLocaleDateString('en-CA'))
  const local = (t) => new Date(t).toLocaleDateString('en-CA')
  return `<div class="line" style="justify-content:space-between;margin-bottom:14px"><h2>AI answers, last 30 days</h2><span class="k">Share of answers naming you</span></div>` + (eng.length ? `<div class="cal">${eng.map((e) => { const mine = D.answers.filter((a) => a.engine === e); const t = mine.filter((a) => days.includes(local(a.ts))); return `<div class="r"><span>${h(e)}</span><div class="cells">${days.map((d) => { const x = t.filter((a) => local(a.ts) === d), y = x.filter((a) => a.mentioned).length; return `<i class="${!x.length ? '' : y / x.length >= 0.5 ? 'hi' : y ? 'mid' : 'lo'}" title="${d}: ${x.length ? `named in ${y} of ${x.length}` : 'no check'}"></i>` }).join('')}</div><b>${t.length ? Math.round((t.filter((a) => a.mentioned).length / t.length) * 100) + '%' : '–'}</b></div>` }).join('')}</div><div class="legend"><span><i style="background:#1f7a45"></i>Half or more</span><span><i style="background:#86bd9b"></i>Some</span><span><i style="background:#f3b9a3"></i>None</span><span><i style="background:#e4e0d7"></i>No check</span></div>` : '<div class="empty"><p>No answers collected yet. AI visibility asks your buyer questions and records who gets named.</p><button class="btn sm" data-run="ai-visibility">Run AI visibility</button></div>')
}
V.actions = () => {
  if (!D.project) return V.overview()
  const fx = (id) => D.fixes.filter((f) => f.finding === id)
  const cols = [['Open', (f) => f.status === 'open' && !fx(f.id).some((x) => x.status === 'proposed')], ['To approve', (f) => fx(f.id).some((x) => x.status === 'proposed')], ['Shipped', (f) => f.status === 'shipped' && !fx(f.id).some((x) => x.status === 'proposed')], ['Verified', (f) => f.status === 'verified' && !fx(f.id).some((x) => x.status === 'proposed')]]
  const hint = ['Nothing open.', 'Proposed file changes wait here for your yes.', 'Changes you made, waiting for proof on the live site.', 'Proved by checking the live page or answer again.']
  const card = (f) => `<article class="item"><div class="foot">${sev(f.severity)}<span class="sub">${h(cat(f.skill).name)}</span></div><h3>${h(f.title)}</h3>${f.last_check && f.status === 'shipped' ? `<span class="sub">${ago(f.last_check.ts)}: ${h(f.last_check.detail)}</span>` : ''}
    <details data-k="${f.id}" ${opened[f.id] ? 'open' : ''}><summary>Evidence and fix</summary><dl>${f.why ? `<div><dt>Why it matters</dt><dd>${h(f.why)}</dd></div>` : ''}<div><dt>What was seen</dt><dd>${h(f.evidence)}</dd></div><div><dt>What to do</dt><dd>${h(f.do)}</dd></div>${f.url ? `<div><dt>Page</dt><dd>${link(f.url)}</dd></div>` : ''}<div><dt>How it is proved</dt><dd>${f.check ? { page: 'Re-reads the live page', text: 'Looks for the new text on the live page', link: 'Looks for the link on the live page', answer: 'Asks the AI engine again' }[f.check.type] : 'You confirm it'}</dd></div></dl></details>
    ${fx(f.id).filter((x) => x.status === 'proposed').map((x) => `<details data-k="${x.id}" ${opened[x.id] !== false ? 'open' : ''}><summary>${h(x.file)}</summary><p class="sub" style="margin-bottom:6px">${h(x.why)}</p>${x.find ? `<pre class="del">${h(x.find)}</pre>` : ''}<pre class="add">${h(x.replace)}</pre><div class="foot" style="margin-top:8px"><button class="btn main sm" data-fix="${x.id}">Approve</button><button class="btn sm" data-reject="${x.id}">Reject</button></div></details>`).join('')}
    <div class="foot">${f.status === 'open' && !fx(f.id).some((x) => x.status === 'proposed') ? `<button class="btn sm" data-set="shipped" data-id="${f.id}">I shipped this</button><button class="btn sm" data-set="dismissed" data-id="${f.id}">Dismiss</button>` : f.status === 'shipped' ? `<button class="btn sm" data-check="${f.id}">Check live site</button>${f.check ? '' : `<button class="btn sm" data-set="dismissed" data-id="${f.id}">Close</button>`}` : ''}</div></article>`
  return head('Actions', 'Every finding stays open until a second look at the live site proves the fix.', '<button class="btn" data-act="verify">Check shipped fixes</button>') + `<div class="board">${cols.map(([t, fn], i) => { const l = D.findings.filter(fn).sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity)); return `<section class="col"><h2 class="k"><span>${t}</span><span>${l.length}</span></h2>${l.map(card).join('') || `<p class="sub" style="padding:4px">${hint[i]}</p>`}</section>` }).join('')}</div>`
}
V.answers = () => {
  if (!D.project) return V.overview()
  const m = new Map(); for (const a of D.answers) m.set(a.engine + '|' + a.prompt, a)
  const eng = [...new Set(D.answers.map((a) => a.engine))], ps = [...new Set([...(D.project.prompts || []), ...D.answers.map((a) => a.prompt)])]
  const src = {}; for (const a of m.values()) for (const c of new Map(a.citations.map((c) => [c.host, c])).values()) { const s = (src[c.host] ??= { h: c.host, all: 0, miss: 0, url: c.url, title: c.title }); s.all++; if (!a.mentioned) s.miss++ }
  const top = Object.values(src).sort((a, b) => b.miss - a.miss || b.all - a.all).slice(0, 15)
  return head('AI answers', 'Each question is asked without mentioning your brand. Answers can differ from what people see in the ChatGPT and Claude apps.', `<button class="btn main" data-run="ai-visibility" ${isRunning() ? 'disabled' : ''}>Run AI visibility</button>`) + `<section class="card">${calendar()}</section>
  ${ps.length ? `<section class="card sec"><h2 style="margin-bottom:12px">Buyer questions</h2><div class="tw"><table><thead><tr><th>Question</th>${eng.map((e) => `<th>${h(e)}</th>`).join('')}<th>Rivals named</th></tr></thead><tbody>${ps.map((p) => { const as = eng.map((e) => m.get(e + '|' + p)); return `<tr><td class="q">${h(p)}</td>${as.map((a) => `<td>${!a ? '<span class="tag">Not asked</span>' : a.mentioned ? `<span class="tag good">${a.cited ? 'Named and cited' : 'Named'}</span>` : a.cited ? '<span class="tag warn">Cited only</span>' : '<span class="tag bad">Missing</span>'}</td>`).join('')}<td>${h([...new Set(as.flatMap((a) => a?.competitors || []))].join(', ')) || '–'}</td></tr>` }).join('')}</tbody></table></div></section>` : ''}
  ${top.length ? `<section class="card sec"><h2>Sources AI cites</h2><p class="sub" style="margin:4px 0 14px">Sites near the top are cited when you are missing. Getting onto them is what Citation outreach works on.</p><div class="tw"><table><thead><tr><th>Site</th><th>Example page</th><th class="n">Answers citing it</th><th class="n">While you are missing</th></tr></thead><tbody>${top.map((s) => `<tr><td class="q">${h(s.h)}</td><td>${link(s.url, s.title || short(s.url))}</td><td class="n">${s.all}</td><td class="n">${s.miss}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`
}
const qt = (t, d, rows, cols) => (rows?.length ? `<section class="card sec"><h2>${t}</h2><p class="sub" style="margin:4px 0 14px">${d}</p><div class="tw"><table><thead><tr>${cols.map((c) => `<th class="${c[2] || ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td class="${c[2] || ''}">${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>` : '')
V.search = () => {
  if (!D.project) return V.overview()
  const s = D.search
  if (!s) return head('Google', '') + `<section class="card"><div class="empty"><h2>Search Console is not connected</h2><p>Upload the CSV export, or add a service account so this page updates by itself.</p><button class="btn main" data-go="connect">Connect Search Console</button></div></section>`
  const q = ['Search', (r) => h(r.query), 'q'], pg = ['Page', (r) => (r.page ? link(r.page) : '–')], im = ['Impressions', (r) => n(r.impressions), 'n'], pos = ['Position', (r) => r.position, 'n'], ctr = ['Click rate', (r) => r.ctr + '%', 'n']
  return head('Google', `${plural(s.totals.queries, 'non-brand search').replace('searchs', 'searches')}${s.window ? ', ' + s.window.join(' to ') : ''}.`, `${D.connections.gsc.connected ? '<button class="btn" data-act="sync">Sync now</button>' : ''}<button class="btn main" data-run="quick-wins" ${isRunning() ? 'disabled' : ''}>Run quick wins</button>`) + (s.daily.length > 1 ? `<section class="card"><h2 style="margin-bottom:14px">Clicks a day</h2>${chart(s.daily)}</section>` : '') +
    qt('Nearly on page one', 'Positions 5 to 20. A better page or a few internal links can move these.', s.striking, [q, pg, im, pos]) + qt('Seen but not clicked', 'You rank well and people pass. The title or description is the usual cause.', s.low_ctr, [q, pg, im, pos, ctr]) +
    qt('Pages losing clicks', 'Down 30% or more on the 28 days before.', s.falling, [['Page', (r) => link(r.page), 'q'], ['Before', (r) => n(r.before), 'n'], ['Now', (r) => n(r.now), 'n']]) + qt('Two pages, one search', 'Google splits attention between these pages. Keep one.', s.split, [q, ['Pages', (r) => r.pages.map((p) => link(p.page) + ' (' + n(p.impressions) + ')').join('<br>')], im]) + qt('New searches', 'Appeared in the last 28 days.', s.new_queries, [q, pg, im, pos])
}
function chart(d) {
  const W = 1000, H = 170, B = 22, max = Math.max(4, ...d.map((x) => x.clicks)), X = (i) => (i / (d.length - 1)) * W, Y = (v) => H - B - (v / max) * (H - B - 12)
  const f = (t) => new Date(t + 'T12:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })
  return `<div class="chart" data-chart><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Clicks a day from ${f(d[0].date)} to ${f(d.at(-1).date)}, highest ${n(max)}">${[0, 0.5, 1].map((g) => `<line x1="0" x2="${W}" y1="${Y(max * g)}" y2="${Y(max * g)}" stroke="#e4e0d7" vector-effect="non-scaling-stroke"/>`).join('')}<polyline fill="none" stroke="#e85621" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="${d.map((x, i) => X(i).toFixed(1) + ',' + Y(x.clicks).toFixed(1)).join(' ')}"/></svg><div class="tip"></div></div><div class="line sub" style="justify-content:space-between"><span>${f(d[0].date)}</span><span>High: ${n(max)}</span><span>${f(d.at(-1).date)}</span></div>`
}
V.skills = () => head('Skills', `${D.catalog.length} skills. Run one here, or ask for it by name in Claude Code or Codex.`) + ['Control', 'Find problems', 'Choose pages', 'Ship changes'].map((g) => `<section class="sec"><h2 style="margin:22px 0 12px">${g}</h2><div class="grid g3">${D.catalog.filter((c) => c.group === g).map((c) => { const j = D.jobs?.find((x) => x.skill === c.id); return `<article class="card job"><h3>${h(c.name)}</h3><p>${h(c.gives)}.</p><div class="foot"><span class="sub">${j?.blocked_by ? 'Needs ' + h(j.blocked_by) : c.every ? (c.every === 1 ? 'Daily' : `Every ${c.every} days`) : 'On request'}</span><span class="line"><button class="btn sm" data-read="${c.id}">Read</button><button class="btn main sm" data-run="${c.id}" aria-label="Run ${h(c.name)}" ${!D.project || !keyed() || isRunning() ? 'disabled' : ''}>Run</button></span></div><div class="md" id="md-${c.id}" ${opened['md' + c.id] ? '' : 'hidden'}>${h(opened['md' + c.id] || '')}</div></article>` }).join('')}</div></section>`).join('')
V.connect = () => {
  const c = D.connections, s = D.settings, p = D.project || {}
  const key = (id, name, ph, url) => `<div class="card"><div class="line" style="justify-content:space-between"><h3>${name}</h3>${c[id].connected ? `<span class="tag good">Connected ${h(c[id].hint)}</span>` : '<span class="tag">Not connected</span>'}</div>${c[id].connected ? `<div class="form" style="margin-top:14px"><div><label for="m-${id}">Model</label><select class="f" id="m-${id}" data-model="${id}">${(modelList[id] || [{ id: s.models[id], name: s.models[id] || 'Loading' }]).map((m) => `<option value="${h(m.id)}" ${m.id === s.models[id] ? 'selected' : ''}>${h(m.name)}</option>`).join('')}</select></div><div class="line"><button class="btn sm" data-provider="${id}" ${s.provider === id ? 'disabled' : ''}>${s.provider === id ? 'Runs your skills' : 'Use this to run skills'}</button>${c[id].from === 'saved' ? `<button class="btn sm" data-off="${id}">Remove key</button>` : '<span class="sub">From your environment</span>'}</div></div>` : `<form data-key="${id}" style="margin-top:14px"><div><label for="k-${id}">API key</label><input class="f" id="k-${id}" name="value" type="password" autocomplete="off" placeholder="${ph}" required></div><div class="line"><button class="btn main sm">Connect</button><a class="sub" href="${url}" target="_blank" rel="noopener noreferrer">Get a key</a></div></form>`}</div>`
  const pl = c.plan
  return head('Connect', 'Choose what runs your skills, then add data if you have it.') + `
  <section class="card" style="margin-bottom:14px"><div class="line" style="justify-content:space-between"><h2>Your Claude plan</h2><span class="tag ${pl.connected ? 'good' : ''}">${pl.connected ? 'Signed in' + (pl.plan ? ': ' + h(pl.plan) : '') : 'Not ready'}</span></div><p style="margin:6px 0 14px">${pl.connected ? 'Runs go through Claude Code on this computer, under your own sign-in, and count towards your plan limits. They never use a Claude API key.' : h(pl.why)}</p><div class="line">${pl.connected ? `<button class="btn sm" data-provider="plan" ${s.provider === 'plan' ? 'disabled' : ''}>${s.provider === 'plan' ? 'Runs your skills' : 'Use this to run skills'}</button><label for="m-plan" style="margin:0">Model</label><select class="f" id="m-plan" data-model="plan" style="flex:none;min-width:220px">${D.planModels.map((m) => `<option value="${m.id}" ${m.id === (s.models.plan || 'default') ? 'selected' : ''}>${h(m.name)}</option>`).join('')}</select>` : '<button class="btn sm" data-act="plan">Check again</button>'}</div></section>
  <h2 style="margin:22px 0 4px">Or an API key</h2><p class="sub" style="margin-bottom:12px">Billed per use, separate from your plan. An OpenAI key also lets AI visibility ask ChatGPT. Keys stay in a private file on this computer and go only to the company that issued them.</p>
  <div class="grid half">${key('anthropic', 'Claude', 'sk-ant-…', 'https://platform.claude.com/settings/keys')}${key('openai', 'OpenAI (Codex, ChatGPT)', 'sk-…', 'https://platform.openai.com/api-keys')}</div>
  <section class="card sec"><div class="line" style="justify-content:space-between;margin-bottom:14px"><h2>Site</h2>${D.projects.length > 1 ? `<select class="f" style="flex:none;min-width:200px" aria-label="Switch site" data-select>${D.projects.map((x) => `<option ${x === D.slug ? 'selected' : ''}>${h(x)}</option>`).join('')}</select>` : ''}</div><form data-project><div class="grid half">
   ${[['site', 'Site address', 'https://example.com'], ['brand', 'Brand name', 'What people call it'], ['sells', 'What it does', 'One sentence'], ['buyer', 'Who buys it', 'Role and company type'], ['conversion', 'The action that counts', 'Trial started'], ['repo', 'Code folder on this computer (optional)', '/Users/you/site']].map(([k, l, ph]) => `<div><label for="p-${k}">${l}</label><input class="f" id="p-${k}" name="${k}" value="${h(p[k])}" placeholder="${ph}" ${k === 'site' ? 'required' : ''}></div>`).join('')}
   ${[['competitors', 'Rivals, one per line', 'Name, domain.com'], ['money_pages', 'Pages that sell, one address per line', 'https://example.com/pricing'], ['prompts', 'Buyer questions, one per line, without your brand', 'What is the best tool for…']].map(([k, l, ph]) => `<div><label for="p-${k}">${l}</label><textarea class="f" id="p-${k}" name="${k}" placeholder="${ph}">${h((p[k] || []).map((x) => (typeof x === 'string' ? x : [x.name, x.domain].filter(Boolean).join(', '))).join('\n'))}</textarea></div>`).join('')}</div><div><button class="btn main">${D.project ? 'Save site' : 'Add site'}</button></div></form></section>
  ${D.project ? `<div class="grid half sec"><section class="card"><h2>When a skill wants to change a file</h2>${[['review', 'Ask me first', 'Changes wait in Actions until you approve them.'], ['auto', 'Commit to a branch', 'Changes are committed to a woop/ git branch. Nothing is pushed or deployed.']].map(([v, t, d]) => `<div class="opt"><input type="radio" name="mode" id="mode-${v}" value="${v}" ${p.mode === v ? 'checked' : ''}><label for="mode-${v}">${t}<br><span class="sub">${d}</span></label></div>`).join('')}</section>
  <section class="card"><h2>Automatic runs</h2><div class="opt"><input type="checkbox" id="autorun" ${s.autorun === 'daily' ? 'checked' : ''}><label for="autorun">Run autopilot once a day<br><span class="sub">Works while this dashboard is open. Runs on ${engineName() || 'your chosen engine'}.</span></label></div><form data-cap class="line"><label for="cap" style="margin:0">Stop a run after</label><input class="f" id="cap" name="cap" inputmode="numeric" value="${s.tokenCap}" style="max-width:120px;min-width:0"><span class="sub">tokens</span><button class="btn sm">Save</button></form></section></div>
  <div class="grid half sec"><section class="card"><div class="line" style="justify-content:space-between"><h2>Google Search Console</h2><span class="tag ${c.gsc.connected || D.search ? 'good' : ''}">${c.gsc.connected ? 'Syncing' : D.search ? 'From export' : 'Not connected'}</span></div><div class="form" style="margin-top:14px"><div><label for="csv">Upload exports: Queries.csv, Pages.csv, Dates.csv</label><input id="csv" class="f" type="file" accept=".csv" multiple data-csv="gsc"></div>${c.gsc.connected ? `<p class="sub">Service account ${h(c.gsc.hint)}. It must be a user on your property.</p><div class="line"><button class="btn sm" data-act="sync">Sync now</button><button class="btn sm" data-off="gsc">Disconnect</button></div>` : `<details data-k="sa" ${opened.sa ? 'open' : ''}><summary>Update by itself with a service account</summary><form data-key="gsc"><p class="sub">In Google Cloud, turn on the Search Console API, create a service account and download its JSON key. Then add its email as a user in Search Console.</p><div><label for="sa">JSON key</label><textarea class="f" id="sa" name="value" required></textarea></div><div><button class="btn sm">Connect</button></div></form></details>`}</div></section>
  <section class="card"><h2>Optional data</h2><div class="form" style="margin-top:14px"><div><label for="ads">Paid search terms report (CSV) ${D.ads ? '· loaded' : ''}</label><input id="ads" class="f" type="file" accept=".csv" data-csv="ads"></div>${c.dataforseo.connected ? `<div class="line"><span class="tag good">DataForSEO connected</span><button class="btn sm" data-off="dataforseo">Disconnect</button></div>` : `<details data-k="dfs" ${opened.dfs ? 'open' : ''}><summary>Search volume and live rankings with DataForSEO</summary><form data-dfs><p class="sub">Paid by you, per lookup.</p><div class="line"><input class="f" name="login" aria-label="API login" placeholder="API login" required autocomplete="off"><input class="f" name="password" type="password" aria-label="API password" placeholder="API password" required autocomplete="off"></div><div><button class="btn sm">Connect</button></div></form></details>`}</div></section></div>` : ''}`
}

let pending = false
function render(force) {
  if (!D) return
  const a = document.activeElement
  // Do not redraw a form while someone is typing in it.
  if (!force && a && $('#app').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { pending = true; return nav() }
  pending = false
  const y = scrollY
  nav()
  $('#app').innerHTML = (Object.hasOwn(V, view) ? V[view] : V.overview)()
  const f = $('#feed'); if (f) f.scrollTop = f.scrollHeight
  scrollTo(0, y)
}
document.addEventListener('focusout', () => setTimeout(() => pending && render(), 50))
const go = (v) => { view = v; history.replaceState(0, '', '#' + v); render(true); scrollTo(0, 0); $('#app').focus({ preventScroll: true }); if (v === 'connect') loadModels() }
async function loadModels() { for (const k of ['anthropic', 'openai']) if (D?.connections[k].connected && !modelList[k]) { const r = await post('models', { name: k }); if (r) { modelList[k] = r.models; render() } } }
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.k; if (k) opened[k] = e.target.open }, true)
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return
  const d = b.dataset
  if (d.go) go(d.go)
  else if (d.run) { if (await post('run', { skill: d.run }, d.run === 'autopilot' ? 'Autopilot started' : cat(d.run).name + ' started')) go('overview') }
  else if (d.stop) post('stop', { run: d.stop }, 'Stopping after this step')
  else if (d.fix) post('fix', { id: d.fix, approve: true }, 'Change written to your code. Deploy it, then check the live site.')
  else if (d.reject) post('fix', { id: d.reject, approve: false }, 'Change rejected')
  else if (d.set) post('finding', { id: d.id, status: d.set }, d.set === 'shipped' ? 'Moved to Shipped' : 'Dismissed')
  else if (d.check) { const r = await post('verify', { id: d.check }); if (r) toast(r.results[0]?.detail || 'Checked', r.results[0]?.result === 'fail') }
  else if (d.pick) { if (await post('select', { slug: d.pick })) go('overview') }
  else if (d.act === 'plan') post('plan', {}, 'Claude Code is ready')
  else if (d.act === 'verify') { const r = await post('verify'); if (r) toast(r.checked ? `${plural(r.checked, 'fix').replace('fixs', 'fixes')} checked, ${r.results.filter((x) => x.result === 'pass').length} proved` : 'No shipped fixes to check yet') }
  else if (d.act === 'sync') post('sync', {}, 'Search Console synced')
  else if (d.off) { delete modelList[d.off]; post('disconnect', { name: d.off }, 'Disconnected') }
  else if (d.provider) post('settings', { provider: d.provider }, 'Saved')
  else if (d.read) { const k = 'md' + d.read; if (opened[k]) opened[k] = ''; else { const r = await post('skill', { id: d.read }); opened[k] = r?.text.trim() || '' } render(true) }
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = e.target, v = Object.fromEntries(new FormData(f)), lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean)
  let r
  if ('analyze' in f.dataset) { r = await post('analyze', { url: v.url }); if (r) { document.activeElement?.blur(); if (r.moved) toast('That address leads to ' + r.moved + ', so that is the site being read.'); return go('overview') } return }
  if (f.dataset.key) { r = await post('connect', { name: f.dataset.key, value: v.value }, 'Connected'); if (r?.models) modelList[f.dataset.key] = r.models }
  else if ('dfs' in f.dataset) r = await post('connect', { name: 'dataforseo', value: v }, 'Connected')
  else if ('cap' in f.dataset) r = await post('settings', { tokenCap: +v.cap.replace(/\D/g, '') }, 'Saved')
  else if ('project' in f.dataset) { const b = { ...v, competitors: lines(v.competitors).map((l) => { const [name, domain] = l.split(',').map((x) => x.trim()); return { name, ...(domain && { domain }) } }), money_pages: lines(v.money_pages), prompts: lines(v.prompts) }; for (const k in b) if (b[k] === '') delete b[k]; r = await post('project', b, 'Site saved') }
  if (r) { document.activeElement?.blur(); render(true) }
})
document.addEventListener('change', async (e) => {
  const t = e.target
  if (t.dataset.model) post('settings', { models: { [t.dataset.model]: t.value } }, 'Saved')
  else if (t.name === 'mode') { if (!(await post('mode', { mode: t.value }, 'Saved'))) render(true) }
  else if (t.id === 'autorun') post('settings', { autorun: t.checked ? 'daily' : 'off' }, 'Saved')
  else if ('select' in t.dataset) { t.blur(); post('select', { slug: t.value }) }
  else if (t.dataset.csv) { for (const f of t.files) { const r = await post('import', { text: await f.text(), kind: t.dataset.csv, name: f.name }); if (r) toast(`${n(r.rows)} rows read from ${f.name}`) } t.value = '' }
})
document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('[data-chart]'); document.querySelectorAll('.tip').forEach((t) => (t.style.display = 'none')); if (!c) return
  const r = c.getBoundingClientRect(), d = D.search.daily, i = Math.max(0, Math.min(d.length - 1, Math.round(((e.clientX - r.left) / r.width) * (d.length - 1)))), t = $('.tip', c), max = Math.max(4, ...d.map((x) => x.clicks))
  t.textContent = `${d[i].date}: ${plural(d[i].clicks, 'click')}`; t.style.display = 'block'; t.style.left = Math.max(60, Math.min(r.width - 60, (i / (d.length - 1)) * r.width)) + 'px'; t.style.top = 148 - (d[i].clicks / max) * 136 + 'px'
})
let first = true
const es = new EventSource('/api/stream')
es.onmessage = (m) => { D = JSON.parse(m.data); render(); if (first) { first = false; if (view === 'connect') loadModels() } }
es.onerror = () => { if (es.readyState === 2) toast('The dashboard has stopped. Start it again and open the new link.', true) }
