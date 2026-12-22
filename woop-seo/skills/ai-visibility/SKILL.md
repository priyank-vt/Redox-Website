---
name: ai-visibility
description: "Measures whether ChatGPT, Claude and other AI assistants name or cite a brand for buyer questions, shows which rival they name instead and which sources they used, and turns that into fixes. Use for 'AI visibility', 'GEO', 'AEO', 'do we show up in ChatGPT', 'why does AI recommend our competitor'."
---

# AI visibility

**Result:** a measured count of answers naming you, and one to three moves aimed at the sources behind the answers.
**Needs:** buyer questions in the profile. A Claude or OpenAI key in the dashboard to collect answers automatically.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `ai-visibility`.
2. `visibility_check` with the run id. If no key is connected, collect answers from a tracker the person already uses, or ask them to paste answers, and save each with `visibility_record`. Do not answer the questions yourself: you already know the brand.
3. `visibility_results` with `full_answers`. Sort every question: named, cited only, rival named, nobody named.
4. Take the sources that recur where the brand is missing. Open the top five with `page_check` and label each: list article, review site, forum thread, rival's page, reference page.
5. For the two best gaps, `page_check` your own page that should have been the source. Compare it with the cited one: answer in the opening lines? real numbers? a table? text in the server HTML?
6. If you have not audited the site in the last week, check that answer crawlers are allowed: see `site-audit`.
7. `finding_add` one to three moves.
8. `run_finish` with the count and its total, such as "named in 3 of 10".

## Decide
| Cited source is | Move |
| --- | --- |
| A list or review page that leaves you out | Get added. Log for `citation-outreach` |
| A rival's comparison page | Publish your own fair one. Log for `comparison-page` |
| A guide that answers better than yours | Improve your page. Log for `answer-page` |
| A forum thread | A person answers it, openly, as the maker. Log for `citation-outreach` |
| Your own page, but the brand is not named | Say plainly on that page what the product is and who it is for |

A pattern across several questions beats one bad answer.

## Finish
Use an `answer` check with the exact question.

## Do not
Turn mentions into traffic or revenue. Call one answer a trend. Present API answers as what every ChatGPT user sees. Sell llms.txt as a ranking factor.
