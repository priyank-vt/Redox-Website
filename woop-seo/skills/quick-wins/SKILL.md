---
name: quick-wins
description: "Uses Search Console data to find searches a site nearly wins, results people see but do not click, pages losing traffic and pages competing with each other. Use for 'quick wins', 'how are my rankings', 'why did traffic drop', 'improve CTR', 'striking distance' or Search Console questions."
---

# Quick wins

**Result:** up to five changes to pages that already have demand.
**Needs:** Search Console, connected or as a CSV export. Without it, stop and explain how to add it: guesses are worthless here.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `quick-wins`.
2. `search_data`. If the source is a CSV, check the date and say how old it is.
3. Work the lists in this order:
   1. **Falling pages.** Compare before and now. `page_check` the page: did it break, or did rivals get better?
   2. **Nearly on page one.** Take the searches a buyer would make, not the biggest ones.
   3. **Seen but not clicked.** Read the title and description next to the search.
   4. **Two pages, one search.** Choose the page that sells. The other links to it, merges into it, or changes topic.
4. For each candidate, look at who ranks now, using `google_results` or web search. Write down one thing the top results have that this page lacks.
5. `finding_add` with the search, the position and the impressions as evidence.
6. `fix_propose` titles, descriptions, headings and missing sections. If a page needs a rewrite, log it for `answer-page`.
7. `run_finish`.

## Decide
| If | Then |
| --- | --- |
| Position 1 to 8 and click rate is low | Rewrite title and description. First check whether ads or an AI Overview take the space: a title cannot fix that |
| Position 5 to 20 with fitting intent | Answer the search in the first 100 words, add the missing section, add three internal links |
| Position 5 to 20 but the page is about something else | New page. Log it for `keyword-map` |
| The drop is in impressions, not position | Demand fell. Do not rewrite the page |
| Under 50 impressions | Ignore. It is noise |

**Titles:** main phrase near the front, 40 to 55 characters, one concrete reason to click (price, number, year). It must be true of the page.

## Finish
Use a `text` check with the new title or sentence.

## Do not
Rewrite a page that already sits in the top three. Compare against impressions, click rate or position from 13 May 2025 to 27 April 2026 without a warning: Google logged them wrongly in that period. Clicks were not affected.
