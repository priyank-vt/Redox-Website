// Fetching, HTML checks, robots.txt, sitemap and crawl. No dependencies.
import dns from 'node:dns/promises'
import net from 'node:net'
import zlib from 'node:zlib'

const UA = 'WoopSEO/1.0 (+https://woop1.com)'
const allowLocal = () => process.env.WOOP_ALLOW_LOCAL === '1'
export function privateIp(ip) {
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase()
    const m = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (m) return privateIp(m[1])
    return l === '::1' || l === '::' || /^(fc|fd|fe[89ab]|ff|::ffff:|64:ff9b:)/.test(l)
  }
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 100 && b >= 64 && b < 128) || (a === 198 && (b === 18 || b === 19))
}
async function guard(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error('Only http and https pages can be read.')
  if (allowLocal()) return
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (net.isIP(host)) { if (privateIp(host)) throw new Error('Private network addresses are blocked.'); return }
  if (/^localhost$|\.(localhost|local|internal)$/i.test(host)) throw new Error('Private network addresses are blocked.')
  // Behind an HTTP proxy the machine may have no DNS of its own; the proxy resolves then.
  const ips = await dns.lookup(host, { all: true }).catch(() => [])
  if (ips.some((i) => privateIp(i.address))) throw new Error('Private network addresses are blocked.')
}
export async function get(url, { max = 3e6, timeout = 20000, headers = {}, hops = 5 } = {}) {
  let u = new URL(url)
  const chain = []
  const t0 = Date.now()
  for (;;) {
    await guard(u)
    const res = await fetch(u, { redirect: 'manual', headers: { 'user-agent': UA, accept: '*/*', ...headers }, signal: AbortSignal.timeout(timeout) })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel()
      chain.push({ url: u.href, status: res.status })
      if (chain.length > hops) throw new Error('Too many redirects')
      u = new URL(res.headers.get('location'), u)
      continue
    }
    const parts = []
    let n = 0
    if (res.body) for await (const c of res.body) { parts.push(c); n += c.length; if (n > max) break }
    let buf = Buffer.concat(parts)
    let cs = (res.headers.get('content-type') || '').match(/charset="?([\w-]+)/i)?.[1] || buf.subarray(0, 2048).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] || 'utf-8'
    if (/\.gz$/i.test(u.pathname) && buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf, { maxOutputLength: 6e7 })
    return { url: u.href, status: res.status, headers: res.headers, text: toText(buf, cs), bytes: n, ms: Date.now() - t0, chain }
  }
}

const toText = (buf, cs) => { try { return new TextDecoder(cs).decode(buf) } catch { return buf.toString('utf8') } }
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
export const decode = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (ENT[e]) return ENT[e]
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : e[0] === '#' ? parseInt(e.slice(1), 10) : NaN
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m
})
const text = (h) => decode(h.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
const attrs = (tag) => { const o = {}; for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) o[m[1].toLowerCase()] = decode(m[3] ?? m[4] ?? m[5]); return o }
export const norm = (href, base) => { try { const u = new URL(href, base); if (!/^https?:$/.test(u.protocol)) return null; u.hash = ''; u.search = ''; if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, ''); return u.href } catch { return null } }
export const bare = (h) => String(h || '').toLowerCase().replace(/^www\./, '')

export function parse(html, url) {
  const noCom = html.replace(/<!--[\s\S]*?-->/g, '')
  const ld = [...noCom.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => { try { const j = JSON.parse(m[1]); const xs = Array.isArray(j) ? j : j['@graph'] || [j]; return { ok: true, types: xs.map((x) => x['@type']).flat().filter(Boolean) } } catch { return { ok: false, types: [] } } })
  const h = noCom.replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ')
  const metas = [...h.matchAll(/<meta\b[^>]*>/gi)].map((m) => attrs(m[0]))
  const meta = (n) => metas.find((m) => (m.name || m.property || '').toLowerCase() === n)?.content?.trim() || ''
  const links = [...h.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]))
  const heads = [...h.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ l: +m[1], t: text(m[2]) }))
  const bodyRaw = (h.match(/<body\b[^>]*>([\s\S]*)/i) || [0, h])[1]
  const main = (bodyRaw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) || [0, bodyRaw.replace(/<(nav|header|footer)\b[\s\S]*?<\/\1>/gi, ' ')])[1]
  const body = text(bodyRaw)
  const grab = (part) => [...part.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: norm(attrs('<a ' + m[1] + '>').href, url), t: text(m[2]).slice(0, 90) })).filter((l) => l.href)
  const imgs = [...h.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0])
  return {
    title: text((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''),
    description: meta('description'), robots: meta('robots').toLowerCase(), viewport: meta('viewport'), ogImage: meta('og:image'),
    canonical: links.find((l) => (l.rel || '').toLowerCase() === 'canonical')?.href || '',
    lang: attrs((h.match(/<html\b[^>]*>/i) || [''])[0]).lang || '',
    h1: heads.filter((x) => x.l === 1).map((x) => x.t), h2: heads.filter((x) => x.l === 2).map((x) => x.t),
    words: body ? body.split(' ').length : 0, lead: text(main).slice(0, 700), text: text(main),
    tables: (main.match(/<table\b/gi) || []).length, ld,
    imgs: imgs.length, noAlt: imgs.filter((i) => !/\balt\s*=/i.test(i)).length,
    links: grab(bodyRaw), mainLinks: grab(main),
  }
}

// Every rule is a yes or no question a second fetch can answer, so a fix can be proved.
export const RULES = {
  status: ['critical', 'Page loads with status 200'],
  indexable: ['critical', 'Google is allowed to index the page'],
  server_text: ['critical', 'Main text is in the HTML the server sends'],
  canonical: ['high', 'Canonical points to the page itself'],
  redirects: ['medium', 'Reached in one redirect or fewer'],
  title: ['high', 'Title is present and 15 to 65 characters'],
  one_h1: ['high', 'Exactly one H1'],
  description: ['medium', 'Meta description is 50 to 170 characters'],
  schema_valid: ['medium', 'Structured data parses'],
  subheads: ['medium', 'Long pages have at least three H2s'],
  viewport: ['medium', 'Mobile viewport is set'],
  lang: ['low', 'Page language is declared'],
  img_alt: ['low', 'Images carry an alt attribute'],
  og_image: ['low', 'Has a share image'],
}
export function check(r, p) {
  const xr = (r.headers?.get?.('x-robots-tag') || '').toLowerCase()
  const c = p.canonical && norm(p.canonical, r.url)
  const out = {
    status: [r.status === 200, 'Status ' + r.status],
    indexable: [!/noindex|\bnone\b/.test(p.robots + ' ' + xr), p.robots || xr ? 'robots: ' + (p.robots || xr) : 'No noindex found'],
    // A short page is fine if it has a heading and some text. An empty shell is not.
    server_text: [p.words >= 120 || (p.words >= 40 && p.h1.length > 0), p.words + ' words in the server HTML'],
    canonical: [!!c && c === norm(r.url, r.url), c ? 'Canonical: ' + c : 'No canonical tag'],
    redirects: [(r.chain?.length || 0) <= 1, (r.chain?.length || 0) + ' redirects'],
    title: [p.title.length >= 15 && p.title.length <= 65, p.title ? `${p.title.length} characters: ${p.title}` : 'No title'],
    one_h1: [p.h1.length === 1, p.h1.length ? p.h1.length + ' H1: ' + p.h1.slice(0, 3).join(' / ') : 'No H1'],
    description: [p.description.length >= 50 && p.description.length <= 170, p.description ? p.description.length + ' characters' : 'No description'],
    schema_valid: [p.ld.every((x) => x.ok), p.ld.length ? p.ld.length + ' blocks: ' + p.ld.flatMap((x) => x.types).join(', ') : 'None on page'],
    subheads: [p.words < 700 || p.h2.length >= 3, p.h2.length + ' H2s, ' + p.words + ' words'],
    viewport: [!!p.viewport, p.viewport || 'Missing'],
    lang: [!!p.lang, p.lang || 'Missing'],
    img_alt: [p.noAlt === 0, `${p.noAlt} of ${p.imgs} images have no alt attribute`],
    og_image: [!!p.ogImage, p.ogImage || 'Missing'],
  }
  // An error page says nothing about the real page's title or text.
  const only = r.status === 200 ? Object.keys(RULES) : ['status', 'redirects']
  return only.map((k) => ({ rule: k, severity: RULES[k][0], label: RULES[k][1], pass: out[k][0], detail: String(out[k][1]).slice(0, 220) }))
}
export async function pageCheck(url) {
  const r = await get(url)
  const type = r.headers.get('content-type') || ''
  if (r.status === 200 && type && !/html/i.test(type)) throw new Error('That address returns ' + type + ', not a web page.')
  const p = parse(r.text, r.url)
  return { url: r.url, asked: url, status: r.status, ms: r.ms, checks: check(r, p), page: p }
}

export const BOTS = [
  ['Googlebot', 'search', 'Google Search and AI Overviews'], ['Bingbot', 'search', 'Bing and Copilot'],
  ['OAI-SearchBot', 'search', 'ChatGPT search'], ['Claude-SearchBot', 'search', 'Claude search'], ['PerplexityBot', 'search', 'Perplexity'],
  ['ChatGPT-User', 'user', 'ChatGPT opening a page for a user'], ['Claude-User', 'user', 'Claude opening a page for a user'], ['Perplexity-User', 'user', 'Perplexity opening a page for a user'],
  ['GPTBot', 'training', 'OpenAI model training'], ['ClaudeBot', 'training', 'Anthropic model training'], ['Google-Extended', 'training', 'Gemini training and grounding'], ['CCBot', 'training', 'Common Crawl'],
]
export function robotsAllows(txt, bot, pathname) {
  const groups = []
  let cur = null, inAgents = false
  for (const line of String(txt).split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i)
    if (!m) continue
    const k = m[1].toLowerCase()
    if (k === 'user-agent') { if (!inAgents) groups.push((cur = { a: [], r: [] })); cur.a.push(m[2].toLowerCase()); inAgents = true } else if (k === 'allow' || k === 'disallow') { inAgents = false; if (cur && m[2]) cur.r.push([k === 'allow', m[2]]) }
  }
  const b = bot.toLowerCase()
  let mine = groups.filter((g) => g.a.includes(b))
  if (!mine.length) mine = groups.filter((g) => g.a.includes('*'))
  let best = [-1, true]
  for (const [ok, pat] of mine.flatMap((g) => g.r)) {
    const re = new RegExp('^' + pat.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\$(?!$)/g, '\\$'))
    if (re.test(pathname) && (pat.length > best[0] || (pat.length === best[0] && ok))) best = [pat.length, ok]
  }
  return best[1]
}
export async function robots(origin) {
  const r = await get(new URL('/robots.txt', origin).href, { max: 5e5 }).catch((e) => ({ status: 0, text: '', err: e.message }))
  const real = r.status === 200 && !/^\s*</.test(r.text)
  const txt = real ? r.text : ''
  return { found: real, status: r.status, text: txt, sitemaps: [...txt.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]), bots: BOTS.map(([bot, kind, what]) => ({ bot, kind, what, allowed: robotsAllows(txt, bot, '/') })) }
}
export async function sitemap(origin, hints = [], cap = 5000) {
  const queue = hints.length ? [...hints] : [new URL('/sitemap.xml', origin).href]
  const seen = new Set(), urls = new Map(), errors = []
  while (queue.length && seen.size < 30 && urls.size < cap) {
    const s = queue.shift()
    if (seen.has(s)) continue
    seen.add(s)
    try {
      const r = await get(s, { max: 5e7 })
      if (r.status !== 200 || !/<(urlset|sitemapindex)\b/i.test(r.text)) { errors.push(`${s}: status ${r.status}${r.status === 200 ? ', not a sitemap' : ''}`); continue }
      const isIndex = /<sitemapindex\b/i.test(r.text)
      for (const m of r.text.matchAll(/<(?:url|sitemap)\b[^>]*>([\s\S]*?)<\/(?:url|sitemap)>/gi)) {
        const loc = decode((m[1].match(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/i) || [])[1] || '').trim()
        if (!loc) continue
        if (isIndex) queue.push(loc)
        else urls.set(loc, (m[1].match(/<lastmod>\s*([^<]+)/i) || [])[1]?.trim() || null)
      }
    } catch (e) { errors.push(s + ': ' + e.message) }
  }
  return { urls: [...urls].map(([url, lastmod]) => ({ url, lastmod })), files: [...seen], errors }
}

// "Prove you are human" pages come back with status 200 and almost no text.
export const challenged = (p) => p.words < 120 && /^(client challenge|just a moment|attention required|access denied|verif(y|ying) you are|are you a robot|security check|pardon our interruption|robot check)|^please wait\W*$/i.test(p.title)

// Large sites: take pages from every section, not the first ones in the alphabet.
function spread(urls, n) {
  if (urls.length <= n) return urls
  const by = new Map()
  for (const u of urls) { const k = new URL(u).pathname.split('/')[1]; (by.get(k) || by.set(k, []).get(k)).push(u) }
  const out = []
  for (let i = 0; out.length < n; i++) for (const l of by.values()) { if (out.length >= n) break; const step = Math.max(1, Math.floor(l.length / Math.ceil(n / by.size))); if (l[i * step]) out.push(l[i * step]); else if (step === 1 && l[i]) out.push(l[i]) ; if (i > n * 2) return out }
  return out
}
export async function crawl(site, { limit = 60, first = [], onPage } = {}) {
  let origin = new URL(site).origin
  const home = await get(origin + '/')
  if (bare(new URL(home.url).host) === bare(new URL(origin).host)) origin = new URL(home.url).origin
  const host = bare(new URL(origin).host)
  const rb = await robots(origin)
  const sm = await sitemap(origin, rb.sitemaps)
  const ghost = await get(origin + '/woop-check-' + Math.random().toString(36).slice(2, 10)).catch(() => null)
  const mine = (u) => u && bare(new URL(u).host) === host && !/\.(png|jpe?g|webp|avif|gif|svg|ico|pdf|zip|css|js|mjs|json|xml|txt|mp4|webm|woff2?)$/i.test(new URL(u).pathname)
  const canonHost = (u) => { const x = new URL(u); const o = new URL(origin); x.host = o.host; x.protocol = o.protocol; return norm(x.href, origin) }
  const listed = [...new Set(sm.urls.map((u) => norm(u.url, origin)).filter(mine).map(canonHost))]
  const queue = [origin + '/', ...first.map((f) => norm(f, origin))].filter(mine).map(canonHost)
  const fromMap = spread(listed, limit)
  let turn = 0
  const seen = new Set(), pages = [], blocked = [], refused = []
  const visit = async (u) => {
    try {
      let r = await pageCheck(u)
      if (r.status === 429 || r.status === 503) { await new Promise((f) => setTimeout(f, 4000)); r = await pageCheck(u) }
      // A site turning this reader away says nothing about how it treats Google.
      if ([401, 403, 429, 503].includes(r.status) || challenged(r.page)) return refused.push({ url: u, status: r.status })
      const { text: _t, links, mainLinks, ...page } = r.page
      const uniq = (xs) => [...new Map(xs.filter((l) => mine(l.href)).map((l) => [canonHost(l.href), { href: canonHost(l.href), t: l.t }])).values()]
      const L = uniq(links)
      pages.push({ url: norm(r.url, origin), asked: u, status: r.status, ms: r.ms, checks: r.checks, page, links: L.map((l) => l.href), mainLinks: uniq(mainLinks) })
      for (const l of L) if (!seen.has(l.href)) queue.push(l.href)
    } catch (e) {
      if (!/not a web page/.test(e.message)) pages.push({ url: u, asked: u, status: 0, error: e.message, checks: [{ rule: 'status', severity: 'critical', label: RULES.status[1], pass: false, detail: e.message }], page: {}, links: [], mainLinks: [] })
    }
    onPage?.(pages.length, u)
  }
  const going = new Set()
  for (;;) {
    // Take turns: pages the site links to, then pages from its sitemap. The home page always goes first.
    while (going.size < (pages.length ? 4 : 1) && (queue.length || (pages.length && fromMap.length)) && seen.size < limit) {
      const u = !queue.length || (pages.length && fromMap.length && turn++ % 2) ? fromMap.shift() : queue.shift()
      if (seen.has(u)) continue
      if (!robotsAllows(rb.text, 'WoopSEO', new URL(u).pathname)) { if (!blocked.includes(u)) blocked.push(u); continue }
      seen.add(u)
      const t = visit(u).finally(() => going.delete(t))
      going.add(t)
    }
    if (!going.size) { if (!pages.length && fromMap.length && seen.size < limit) { queue.push(fromMap.shift()); continue } break }
    await Promise.race(going)
  }
  const ok = pages.filter((p) => p.status === 200)
  const inbound = {}
  for (const p of pages) for (const l of new Set(p.links)) if (l !== p.url) (inbound[l] ??= []).push(p.url)
  const bodyIn = {}
  for (const p of pages) for (const l of p.mainLinks) if (l.href !== p.url) (bodyIn[l.href] ??= []).push({ from: p.url, anchor: l.t })
  const titles = {}
  for (const p of ok) if (p.page.title) (titles[p.page.title.toLowerCase()] ??= []).push(p.url)
  const smSet = new Set(sm.urls.map((u) => norm(u.url, origin)).filter(mine).map(canonHost))
  const complete = ![...queue, ...listed].some((u) => !seen.has(u) && !blocked.includes(u))
  const site_checks = [
    { rule: 'robots', severity: 'medium', label: 'robots.txt exists', pass: rb.found, detail: rb.found ? 'Found' : 'Not found. Crawlers may read everything.' },
    { rule: 'ai_search_bots', severity: 'critical', label: 'Search and AI answer crawlers are allowed', pass: rb.bots.filter((b) => b.kind !== 'training').every((b) => b.allowed), detail: rb.bots.filter((b) => b.kind !== 'training' && !b.allowed).map((b) => b.bot).join(', ') || 'All allowed' },
    { rule: 'sitemap', severity: 'high', label: 'Sitemap loads and lists pages', pass: sm.urls.length > 0, detail: sm.urls.length + ' pages listed' + (sm.errors.length ? '. ' + sm.errors.slice(0, 2).join('; ') : '') },
    ...(ghost ? [{ rule: 'missing_pages', severity: 'high', label: 'Addresses that do not exist return 404', pass: ghost.status === 404 || ghost.status === 410, detail: 'A made-up address returned status ' + ghost.status }] : []),
  ]
  return {
    at: new Date().toISOString(), origin, complete, limit, robots: { found: rb.found, bots: rb.bots }, sitemap: { count: sm.urls.length, errors: sm.errors.slice(0, 5) }, site_checks, blocked: blocked.slice(0, 50), refused: refused.slice(0, 50), pages, inbound, bodyIn,
    duplicates: Object.entries(titles).filter(([, u]) => u.length > 1).map(([title, urls]) => ({ title, urls })),
    broken: pages.filter((p) => p.status >= 400 || p.status === 0).map((p) => ({ url: p.asked, status: p.status, from: (inbound[p.asked] || []).slice(0, 5) })),
    orphans: ok.filter((p) => !inbound[p.url] && !inbound[p.asked] && p.url !== norm(origin + '/', origin)).map((p) => p.url),
    notInSitemap: sm.urls.length ? ok.map((p) => p.url).filter((u) => !smSet.has(u)) : [],
  }
}

// Any address a person types: follow it home, or say plainly why it cannot be read.
export async function resolveSite(input) {
  const raw = String(input || '').trim()
  if (!raw) throw new Error('Type a website address first.')
  let u
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw) } catch { throw new Error('That is not a website address: ' + raw) }
  if (!u.hostname.includes('.') && !allowLocal()) throw new Error('That is not a website address: ' + raw)
  const tries = [u.origin + '/', ...(/^https:/.test(raw) || u.protocol === 'http:' ? [] : ['http://' + u.host + '/'])]
  let last
  for (const t of tries) {
    try {
      const r = await get(t)
      const origin = new URL(r.url).origin
      if ([401, 403, 429, 503].includes(r.status)) throw new Error(`${u.host} turned Woop's reader away (status ${r.status}). Allow the user agent "WoopSEO" on the site, or try another one.`)
      if (r.status >= 400) throw new Error(`${u.host} answered with status ${r.status}.`)
      return { site: origin, moved: bare(new URL(origin).host) !== bare(u.host) ? new URL(origin).host : null }
    } catch (e) { last = e; if (/turned Woop|answered with|blocked/.test(e.message)) break }
  }
  throw /fetch failed|ENOTFOUND|timeout|aborted/i.test(last.message) ? new Error(`Could not reach ${u.host}. Check the spelling, or that the site is up.`) : last
}
