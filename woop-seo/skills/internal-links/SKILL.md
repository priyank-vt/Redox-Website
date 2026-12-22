---
name: internal-links
description: "Adds links from pages people already read to the pages that sell, and finds money pages nothing links to. Use for 'internal linking', 'orphan pages', 'our blog gets traffic but no signups', 'link juice'."
---

# Internal links

**Result:** edited pages, and a before count for every money page.
**Needs:** a crawl. A code folder to make the edits. Search Console to know which pages earn traffic.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `internal-links`.
2. `site_crawl` if the last one is over a week old, then `link_map`.
3. Pick targets: money pages with fewer than three links from body text. Menu and footer links do not count: they appear everywhere and say nothing about the page.
4. Pick sources: pages with the most Google clicks whose subject already touches the target. With no click data, use the pages with the most links in.
5. Read the source with `code_read`, or open the file. Find the sentence where a reader would want the target.
6. Write the link into that sentence:
   - three to seven words that say what the target is
   - in the first half of the page
   - one link per target per page, three new links per page at most
   - different words each time across the site
7. `finding_add` one finding per target, with its before count, then one `fix_propose` per edit.
8. `run_finish`: target, links before, links after.

## Decide
| If | Then |
| --- | --- |
| No natural sentence exists | Add one useful sentence, or skip the page |
| The target is weak or out of date | Fix the target first, with `answer-page` |
| The crawl was partial | Say "in the pages read". Do not call anything an orphan |

## Finish
Use a `link` check: `url` is the source page, `to` is the target.

## Do not
Use "click here" or "learn more". Repeat the same exact phrase on every link. Link pages with unrelated subjects.
