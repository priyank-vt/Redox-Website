# Where each skill came from

Read on 22 December 2026, at the commits listed.

| Project | Commit | Product skills | Its strongest idea | Its weak spot for Woop |
| --- | --- | --- | --- | --- |
| OpenSEO | 0c8af8d | 12 | Shared project context, few recommendations, every claim checked live | Tied to its own paid data server. Reports, but does not change the site |
| Ryze Open SEO MCP | 8a41725 | 8 | Short skills. Uses first-party data. SEO against ads | Every skill starts by asking the person to connect Ryze |
| Illyism SEO Skills | 2a9cbc6 | 32 | Ends in a code change. Clear thresholds and decision trees | Overlapping skills, several that promote the author's paid products |
| new-term-radar | 370ef41 | 3 | Finds names before keyword tools do | AI niche only. Needs extra paid keys |
| EveryInfra SEO Skills | c839522 | 1 suite, about 100 scripts | Scripts gather facts, the model interprets. User rules persist | One very large skill, mostly in Chinese |

## Merged into

| Woop skill | Built from |
| --- | --- |
| start | OpenSEO seo-project-setup, seo-coach. EveryInfra onboarding |
| autopilot | Illyism seo-autopilot. EveryInfra weekly agenda |
| site-audit | OpenSEO seo-audit. Illyism seo-roast, on-page. EveryInfra site_audit, robots_posture |
| quick-wins | Ryze seo-audit, rank-tracking. Illyism google-search-console, seo-title-optimization |
| ai-visibility | OpenSEO ai-visibility-audit, ai-prompt-research. Ryze ai-visibility. Illyism ai-seo-report |
| keyword-map | OpenSEO keyword-research, keyword-clustering. Illyism dataforseo-serp. Ryze keyword-research |
| competitor-gap | OpenSEO competitor-analysis, competitive-landscape. Ryze competitor-gap |
| new-terms | new-term-radar, all three skills |
| answer-page | Illyism blog-refresher, unslop-seo, proof-kb, on-page. Ryze content-brief |
| comparison-page | Illyism vs-and-alternatives |
| internal-links | Illyism internal-linking |
| citation-outreach | OpenSEO link-prospecting. Illyism reddit-serp, honest-link-outreach, content-coverage |
| ads-overlap | Ryze seo-vs-ads. EveryInfra seo_vs_ads |

## Left out on purpose

- **Local SEO:** Woop's buyers sell software, not from shopfronts.
- **Domain migration, blocking scrapers, video, images, press releases, directory submissions:** useful once, not worth running every week.
- **Skills that promote a paid product** (linkdr, aiseotracker, awesome-tools).
- **llms.txt and FAQ markup as growth tactics.** Google stopped showing FAQ rich results on 7 May 2026.
- **Maintainer skills** in the OpenSEO repository, such as release notes and code review.

## What changed in the rewrite

1. One shape for every skill: Result, Needs, Steps, Decide, Do not.
2. Rules live in one place. `run_start` hands them to the agent, so 13 files do not repeat them.
3. Arithmetic and page checks are code. The model decides, it does not count.
4. A finding carries its own test, and stays open until the live site passes it.
