---
name: ads-overlap
description: "Compares paid search terms with organic rankings to find ad spend on searches a site already wins, spend that never converts, and paid winners that deserve their own page. Use for 'SEO vs ads', 'wasted ad spend', 'brand bidding', 'am I paying for clicks I'd get free'."
---

# Ads overlap

**Result:** money you could test moving, and pages that ads have already proved.
**Needs:** a paid search terms export and Search Console data. With only one, do the half you can and name the other.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `ads-overlap`.
2. `ads_overlap`. Check that both exports cover the same dates. If they do not, say so and use the result for direction only.
3. **Already in the top three.** Look at each costly term. Search it. Are rivals advertising above you?
4. **Converts with no ranking.** These are the safest pages to build: buyers have paid to prove them. Log the best three for `answer-page` or `comparison-page`.
5. **Spend with no conversion.** Look for a wrong meaning, such as job seekers or students. Suggest exact terms to exclude.
6. `finding_add` with spend from the export as evidence.
7. `run_finish`: the amount to test, the pages to build, the terms to exclude.

## Decide
| If | Then |
| --- | --- |
| You rank first and nobody bids on the term | Test pausing it for two weeks in one region. Compare total clicks, paid and organic together |
| You rank first and rivals bid | Keep it. Say why |
| Under ten conversions | Not enough to judge. Say so |

## Do not
Call the whole overlap "savings": some of those clicks would be lost. Change a campaign. This skill recommends, and a person decides.
