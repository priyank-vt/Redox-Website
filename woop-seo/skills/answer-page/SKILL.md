---
name: answer-page
description: "Writes or rewrites one web page so it ranks on Google and gives AI assistants a passage they can quote, using only confirmed facts. Use for 'write a page about', 'content brief', 'refresh this post', 'optimise this page', 'make this citable by ChatGPT', 'improve this article'."
---

# Answer page

**Result:** one finished page in the site's own format, ready to review.
**Needs:** the question the page answers. A code folder to write into, or deliver the text in chat.
Tools in `code style` come from the Woop server. `run_start` returns the rules that apply to every skill.

## Steps
1. `run_start` with skill `answer-page`. State the one question and who asks it.
2. Rewriting? `page_check` with `with_text`. Check `search_data` for what already brings visitors, and protect those sections.
3. Read the three best current answers. List what all three cover, what none cover, and where they are vague.
4. Collect proof before writing. Use profile `facts`, the product's code or docs, and real usage. You need at least two things a rival could not write: a tested number, a price, a limit, a screenshot, a failure case. If you do not have them, ask for them.
5. Write in this order:
   1. **Title and H1:** the question's own words
   2. **First 40 to 60 words:** the full answer, able to stand alone
   3. **H2s as the follow-up questions**, each answered in its first sentence
   4. **One real table** when the reader is comparing or looking up
   5. **Limits:** who this is not for
   6. **One next step** towards the conversion
6. Edit. Cut any sentence that would be equally true on a rival's site. Cut filler, hype and repeated points. Every number has a source.
7. Match an existing page in the code folder for layout, metadata and sitemap. Then `finding_add` and `fix_propose`.
8. Add two or three links to it from related pages, also with `fix_propose`.
9. `run_finish`.

## Decide
| If | Then |
| --- | --- |
| An existing page has the same intent | Improve it. Keep its address |
| The top results are tools or templates | Stop. An article will not win. Say what would |
| The page is already good | Say so and stop. Small wording changes do nothing |
| A fact is missing | Leave the claim out, or ask |

## Finish
Use a `text` check with the opening sentence.

## Do not
Change the publish date without changing the content. Pad to a word count. Invent a customer, quote, test or statistic.
