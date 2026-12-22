---
name: keyword-map
description: "Turns a topic, product or list of keywords into a page plan, with one page per search intent, no two pages competing, and an honest note on demand and difficulty. Use for 'keyword research', 'what should I write about', 'topic clusters', 'content plan' or 'which keywords should we target'."
---

# Keyword map

**Result:** a table of pages to build or improve, in order, each owning one intent.
**Needs:** the site profile. DataForSEO or Search Console makes the numbers real.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `keyword-map`.
2. List 10 to 20 phrases from the buyer's side: their problem, the category, rivals plus "alternative" and "vs", integrations, use cases, price questions.
3. Widen each with `suggestions`. Add real searches from `search_data`.
4. `search_volume` for the list if DataForSEO is connected. State the cost it returns. If it is not, write "volume unknown" and rank on fit.
5. For the best 10, `google_results`, or web search and record the top 10 by hand.
6. Group by results, not by wording: phrases that share **four or more** of the top 10 pages are one intent and need one page.
7. Match each group to an existing page with `site_crawl` data. No match means a new page.
8. `finding_add` the top three pages. Put the full table in `why` of the first, or in the chat.
9. `run_finish`.

## Decide
| If | Then |
| --- | --- |
| Three or more of the top five are tools | Build a small tool, not an article |
| The top five are all giant brands | Pick a narrower phrase with a use case or audience in it |
| High click price, low volume | Keep it. Buyers are expensive for a reason |
| High volume, click price near zero | Drop it unless it leads straight to the product |
| Two of your pages fit one group | Keep one. Merge the other |

**Order:** fit with what is sold, then how beatable page one looks, then demand.

## Do not
Show volume without its source. Plan more than ten pages at once. Group by similar words.
