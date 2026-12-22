// Google Search Console: CSV export or a read-only service account.
import crypto from 'node:crypto'
import { secret } from './store.mjs'

export function csv(t) {
  const rows = []; let row = [], f = '', q = false
  t = t.replace(/^\uFEFF/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c } else if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' } else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = '' } else f += c
  }
  if (f || row.length) { row.push(f); rows.push(row) }
  return rows.filter((r) => r.some(Boolean))
}
export function fromCsv(t) {
  const [head, ...rows] = csv(t)
  if (!head) throw new Error('The file is empty.')
  const H = head.map((h) => h.trim().toLowerCase())
  const col = (re) => H.findIndex((h) => re.test(h))
  const c = { q: col(/quer|keyword/), p: col(/page|url/), d: col(/^date/), cl: col(/^clicks?$/), im: col(/^impressions?$/), pos: col(/position/) }
  if (c.cl < 0 || c.im < 0 || (c.q < 0 && c.p < 0 && c.d < 0)) throw new Error('Expected columns: Query, Page or Date, plus Clicks, Impressions and Position. Found: ' + head.join(', '))
  const n = (v) => parseFloat(String(v ?? '').replace(/[%,\s]/g, '')) || 0
  return rows.map((r) => ({ ...(c.q >= 0 && { query: r[c.q] }), ...(c.p >= 0 && { page: r[c.p] }), ...(c.d >= 0 && { date: r[c.d] }), clicks: n(r[c.cl]), impressions: n(r[c.im]), position: c.pos >= 0 ? n(r[c.pos]) : null }))
}

const GOOGLE = () => process.env.WOOP_GOOGLE_BASE || ''
async function token(sa) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const aud = 'https://oauth2.googleapis.com/token'
  const body = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud, iat: now, exp: now + 3600 })
  const assertion = body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), sa.private_key).toString('base64url')
  const r = await fetch(GOOGLE() ? GOOGLE() + '/token' : aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(20000) })
  const j = await r.json()
  if (!r.ok) throw new Error('Google refused the service account: ' + (j.error_description || j.error))
  return j.access_token
}
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)
export async function sync(site) {
  const sa = secret('gsc')
  if (!sa) throw new Error('Search Console is not connected.')
  const base = (GOOGLE() || 'https://www.googleapis.com') + '/webmasters/v3'
  const auth = { authorization: 'Bearer ' + (await token(sa)) }
  const call = async (path, body) => {
    const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { ...auth, 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) })
    const j = await r.json()
    if (!r.ok) throw new Error('Search Console: ' + (j.error?.message || r.status))
    return j
  }
  const host = new URL(site).host.replace(/^www\./, '')
  const props = (await call('/sites')).siteEntry || []
  const p = props.find((x) => x.siteUrl === 'sc-domain:' + host) || props.find((x) => { try { return new URL(x.siteUrl).host.replace(/^www\./, '') === host } catch { return false } })
  if (!p) throw new Error(`Add ${sa.client_email} as a user on ${host} in Search Console, then sync again.`)
  const pull = async (startDate, endDate, dimensions) => {
    const out = []
    for (let startRow = 0; startRow < 100000; startRow += 25000) {
      const rows = (await call(`/sites/${encodeURIComponent(p.siteUrl)}/searchAnalytics/query`, { startDate, endDate, dimensions, rowLimit: 25000, startRow })).rows || []
      for (const r of rows) out.push({ ...Object.fromEntries(dimensions.map((d, i) => [d, r.keys[i]])), clicks: r.clicks, impressions: r.impressions, position: r.position })
      if (rows.length < 25000) break
    }
    return out
  }
  // Google reports two to three days late, so both windows end three days ago.
  const [rows, prev, daily] = await Promise.all([pull(day(30), day(3), ['query', 'page']), pull(day(58), day(31), ['query', 'page']), pull(day(58), day(3), ['date'])])
  return { source: 'api', property: p.siteUrl, at: new Date().toISOString(), window: [day(30), day(3)], rows, prev, daily }
}

const FLOOR = [[1.5, 0.14], [2.5, 0.07], [3.5, 0.045], [5.5, 0.025], [8, 0.012]]
export function opportunities(g, brand = '') {
  const isBrand = (q) => brand && q.toLowerCase().replace(/\s/g, '').includes(brand.toLowerCase().replace(/\s/g, ''))
  const group = (rows, key) => {
    const m = new Map()
    for (const r of rows) if (r[key]) { const o = m.get(r[key]) || { [key]: r[key], clicks: 0, impressions: 0, w: 0, pages: new Map() }; o.clicks += r.clicks; o.impressions += r.impressions; o.w += (r.position || 0) * r.impressions; if (r.page) o.pages.set(r.page, (o.pages.get(r.page) || 0) + r.impressions); m.set(r[key], o) }
    return [...m.values()].map((o) => ({ ...o, position: o.impressions ? +(o.w / o.impressions).toFixed(1) : 0, ctr: o.impressions ? o.clicks / o.impressions : 0 }))
  }
  const rows = g.rows || []
  const pick = (o) => ({ query: o.query, page: [...o.pages].sort((a, b) => b[1] - a[1])[0]?.[0] || null, clicks: o.clicks, impressions: o.impressions, position: o.position, ctr: +(o.ctr * 100).toFixed(1) })
  const Q = group(rows, 'query').filter((q) => !isBrand(q.query))
  const by = (a, b) => b.impressions - a.impressions
  const pageNow = group(rows, 'page'), pageOld = new Map(group(g.prev || [], 'page').map((p) => [p.page, p]))
  const qOld = new Map(group(g.prev || [], 'query').map((q) => [q.query, q]))
  return {
    window: g.window || null, source: g.source, compared: !!g.prev?.length,
    totals: { clicks: (g.daily?.length ? g.daily.slice(-28) : rows).reduce((a, r) => a + r.clicks, 0), queries: Q.length },
    striking: Q.filter((q) => q.position >= 5 && q.position <= 20 && q.impressions >= 50).sort(by).slice(0, 25).map(pick),
    low_ctr: Q.filter((q) => q.impressions >= 200 && q.position <= 8 && q.ctr < (FLOOR.find(([p]) => q.position <= p) || [0, 0])[1]).sort(by).slice(0, 25).map(pick),
    split: Q.filter((q) => q.impressions >= 100 && [...q.pages.values()].filter((v) => v / q.impressions >= 0.15).length > 1).sort(by).slice(0, 15).map((q) => ({ query: q.query, impressions: q.impressions, pages: [...q.pages].filter(([, v]) => v / q.impressions >= 0.15).map(([page, impressions]) => ({ page, impressions })) })),
    falling: [...pageOld.values()].map((o) => ({ page: o.page, before: o.clicks, now: pageNow.find((p) => p.page === o.page)?.clicks || 0 })).filter((p) => p.before >= 10 && p.now < p.before * 0.7).sort((a, b) => b.before - b.now - (a.before - a.now)).slice(0, 15),
    new_queries: g.prev?.length ? Q.filter((q) => !qOld.has(q.query) && q.impressions >= 50).sort(by).slice(0, 20).map(pick) : [],
  }
}
