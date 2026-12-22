---
name: comparison-page
description: "Builds a fair 'you versus rival' or 'rival alternatives' page where every claim has a source and date, including where the rival is better. Use for 'comparison page', 'vs page', 'alternatives page', 'why us over X'."
---

# Comparison page

**Result:** one page a buyer would trust and an AI assistant can quote.
**Needs:** one rival. Your own confirmed prices and limits.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `comparison-page`. Look for an existing page on the same rival first: improve it instead of adding a second.
2. Choose the type from how people search. "You vs Rival" is for someone deciding. "Rival alternative" is for someone leaving.
3. `page_check` the rival's pricing, limits and docs pages. Write at least five specific facts, each with its address and today's date.
4. Find why people switch, from public reviews and forum threads. Describe the pattern. Do not present one complaint as common.
5. Work out the price for three team sizes, with the sums shown.
6. Write:
   1. **Verdict in two sentences:** who should pick each
   2. **Table:** price, limits and the four differences that decide it
   3. **Choose them if:** three honest reasons
   4. **Choose us if:** three reasons, each with proof
   5. **How to move:** what transfers, what does not, how long it takes
   6. **Checked on** date and sources
7. `finding_add`, then `fix_propose` the page plus links from the footer or comparison index and one related post.
8. `run_finish`. List every claim about the rival so a person can check it before publishing.

## Decide
| If | Then |
| --- | --- |
| You lose on every point buyers care about | Do not publish. Report why |
| A rival's price is hidden | Write "not public" |
| A claim is older than 90 days | Check it again or remove it |

## Finish
Use a `text` check with the verdict.

## Do not
Use the rival's logo or screenshots without permission. Tick every box for yourself. Quote a review you have not opened.
