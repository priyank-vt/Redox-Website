---
name: citation-outreach
description: "Finds the third-party lists, reviews and forum threads AI assistants and Google already cite for buyer questions, and drafts honest messages to get included. Drafts only, never sends. Use for 'backlinks', 'link building', 'get mentioned', 'Reddit SEO', 'outreach for listings'."
---

# Citation outreach

**Result:** up to ten qualified places and a ready draft for each. A person sends them.
**Needs:** saved AI answers from `ai-visibility`.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `citation-outreach`.
2. `visibility_results`. Take sources cited where the brand is missing. Leave out rivals' own sites.
3. Open each page. Keep it only if every answer is yes:
   - is it about what you sell?
   - can it still change? (updated within 18 months, or an open thread)
   - are you truly a fit for its reader?
4. Find who can change it: author line, contact page, submission form. Record the address where you found the contact. Never guess an email.
5. Draft each message, under 120 words:
   - name the exact page and section
   - ask in the first two sentences
   - give the reader's reason to include you, with one checkable fact
   - offer something useful: corrected data, a trial, a screenshot
6. For forum threads, read the community rules first. The draft says "I make this" in its first line, answers the question, and names one other good option.
7. `finding_add` one finding per place, with the full draft in `do` and an `answer` check.
8. `run_finish`: which three to send first, and why.

## Decide
| If | Then |
| --- | --- |
| The site asks for money for a link | Tell the person. Paid links must be marked as sponsored |
| The rules ban promotion | Drop it |
| The list is thin or spammy | Drop it, even if it is cited |

## Do not
Send or post anything. Pretend to be a customer. Offer link swaps. Send ten copies of one message.
