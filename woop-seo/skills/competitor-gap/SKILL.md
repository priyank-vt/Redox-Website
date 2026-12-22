---
name: competitor-gap
description: "Watches rival sites, lists the pages they added since last time, and finds the gaps worth taking and the ones to ignore. Use for 'competitor analysis', 'what does X rank for', 'keyword gap', 'what did our competitors publish', 'why do they outrank us'."
---

# Competitor gap

**Result:** what changed at each rival, and up to three openings you can win.
**Needs:** at least one rival with a domain in the profile.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `competitor-gap`.
2. `sitemap_changes` for each rival. The first run saves a baseline: use recently updated pages instead.
3. Sort new pages into: comparison, use case, integration, tool, template, guide, product. A burst in one section is their bet.
4. `page_check` the three pages closest to what you sell. Record what question each answers, and what it leaves out: price, limits, proof, a step.
5. Check demand. Use `google_results`, `search_volume` or web search. A rival publishing a page does not prove anyone searches for it.
6. Look at your own site for a page that answers the same question.
7. `finding_add` only where all three hold: a buyer asks it, you can say something truer or more useful, and you have no strong page.
8. `run_finish`: name their bet in one sentence, then your move.

## Decide
| If | Then |
| --- | --- |
| Hundreds of near-identical pages appeared | Do not copy. Note it, and see in a month if they rank |
| They wrote a comparison with you in it | Check every claim. Log wrong ones first |
| They have a page you lack, but it is off your product | Ignore |
| Their sitemap cannot be read | Say so. Read their blog index instead |

## Do not
Copy structure or wording. Treat every rival page as a gap. Claim their traffic without a data source.
