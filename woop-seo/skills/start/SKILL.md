---
name: start
description: "Sets up a website in Woop SEO: reads the site, drafts what it sells, who buys, rivals, pages that sell and ten buyer questions, then opens the live dashboard. Use first for any new site, or when asked to 'set up SEO', 'connect my site' or 'open the Woop dashboard'."
---

# Set up a site

**Result:** a confirmed profile every other skill reads, so nobody is asked twice.
**Needs:** a site address. Everything else is optional.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `project_get`. If a profile exists, show it in five lines, ask what changed, and go to step 6.
2. `project_set` with `site`. Then `run_start` with skill `start`.
3. `page_check` with `with_text` on the home, pricing and main product pages. Draft `brand`, `sells`, `buyer`, `conversion` and `money_pages` from what the pages say. Put prices, limits and plan names in `facts`, each with its address.
4. Draft rivals. Search the web for the category plus "alternative" and "best". Keep direct products only, three to six, each with its domain.
5. Draft ten buyer questions a person would type into ChatGPT:
   - four choosing ("best X for Y"), three comparing rivals, three about the problem before they know the category
   - never include the brand name: it makes the answer useless as a measurement
6. Show the draft in one message. Ask the person to correct it. One round only.
7. `project_set` with the confirmed answers. If you are working inside the site's code, set `repo` to that folder.
8. `dashboard_open`, and give the person the address.
9. `run_finish`. Offer one next step: `site-audit`.

## Decide
| If | Then |
| --- | --- |
| The page text and the person disagree | Save the person's version |
| The home page has almost no text in its HTML | Say so now. It is likely the first audit finding |
| Nobody is there to confirm | Save only what the site states, and list the guesses in the summary |

## Do not
Ask for data access before showing something useful. Save a guess as a fact.
