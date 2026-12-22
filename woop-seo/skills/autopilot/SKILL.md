---
name: autopilot
description: "Runs SEO by itself: proves earlier fixes on the live site, then does the recurring jobs that are due and proposes or commits the changes. Use for 'run my SEO', 'do the weekly SEO', 'what should I do next for SEO', or on a schedule."
---

# Autopilot

**Result:** old fixes proved or reopened, up to three due jobs done, one short report.
**Needs:** a site profile. If `project_get` returns none, run the `start` skill instead.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `project_get`, then `run_start` with skill `autopilot`.
2. `fix_verify` with no id. A fix that fails goes back to work before anything new starts.
3. `jobs_due`. Take jobs that are due and not blocked, in this order, three at most:
   `site-audit`, `quick-wins`, `ai-visibility`, `competitor-gap`, `new-terms`, `internal-links`, `keyword-map`, `citation-outreach`, `ads-overlap`.
4. For each job, follow that skill in full, with its own `run_start` and `run_finish`.
5. Then ship one thing. Take the open finding with the highest severity and smallest effort. If it needs a page written, follow `answer-page` or `comparison-page`. Otherwise use `fix_propose`.
6. `run_finish` on the autopilot run with: proved, found, changed, waiting for you.

## Decide
| If | Then |
| --- | --- |
| A critical finding is open | Work on that only. New pages do not matter on a site nobody can read |
| A job is blocked | Name the missing data once, in the summary |
| Nothing is due | Do step 5 only |
| Mode is review | Leave changes waiting for approval and say how many |

## Do not
Push, deploy, post or email. Run a job early to look busy. Finish without shipping or proposing something, unless nothing is open.
