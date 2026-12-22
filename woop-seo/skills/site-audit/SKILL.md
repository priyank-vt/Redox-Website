---
name: site-audit
description: "Finds what stops Google and AI assistants from reading, indexing or trusting a website, ranks it by damage, and proposes the fixes. Use for 'audit my site', 'SEO audit', 'technical SEO', 'why don't we rank', 'check my page', robots.txt, sitemap, canonical, noindex or broken link questions."
---

# Site audit

**Result:** at most five findings, worst first, each provable by reading the live page again.
**Needs:** a site address. A code folder lets it propose the actual change.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `site-audit`.
2. `site_crawl` with the run id. Use limit 60, or 200 for a large site.
3. Sort each failure into one tier:
   - **Blocks everything:** wrong status, noindex, no text in the server HTML, search or AI answer crawlers disallowed
   - **Costs money now:** a money page with a missing or duplicate title, no H1 or a canonical pointing elsewhere; broken links to it
   - **Slows growth:** pages nothing links to, pages missing from the sitemap, thin pages
   - **Cosmetic:** alt text, share images, language tags
4. Confirm by hand. `page_check` one failing page per rule, and one page that passes. A rule failing on every page is usually one template: log it once.
5. Read the money pages with `with_text`. Ask: what question brought this visitor, and does the page answer it in the first screen with a real number, price or example?
6. `finding_add` for the top tier first. Move down a tier only when the one above is empty. Five at most.
7. With a code folder, find the template or file that causes each finding and `fix_propose` the smallest change that cures it.
8. `run_finish`. Open with the one sentence that matters most, not a score.

## Decide
| If | Then |
| --- | --- |
| The server HTML is nearly empty but the browser shows a full page | Critical. The site renders only in JavaScript, and most AI crawlers do not run it. Fix: server rendering or prerendering for public pages |
| Many pages share the home page's title and canonical | Critical. The server sends the home page for every address, so Google sees copies, not pages. Fix: prerender each public page |
| A made-up address returns status 200 | High. The server never says a page is missing. Return a real 404 |
| Only training crawlers are blocked (GPTBot, ClaudeBot, Google-Extended, CCBot) | Not a fault. It is a choice, and search is unaffected |
| `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Bingbot` or `Googlebot` is blocked | Critical |
| The crawl did not read the whole site | Say how many pages were read. Never call a page an orphan |
| A fetch failed once | Try again before logging it |

## Finish
Use a `page` check with the exact rule name. For redirects or new text use a `text` check.

## Do not
Log cosmetic issues while anything above them is open. Say a page is penalised or not indexed: only Search Console can show that. Add FAQ markup for rich results, which Google no longer shows.
