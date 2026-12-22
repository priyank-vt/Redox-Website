# Woop SEO

Thirteen SEO and AI visibility skills for Claude Code and Codex, one shared set of tools, and a live dashboard. Each skill finds a problem, proposes the exact change, and goes back to the live page to prove it worked.

## Analyse any website on your Claude plan

You need [Node.js 20 or newer](https://nodejs.org) and [Claude Code](https://claude.com/claude-code), signed in once with your Claude plan:

```
claude auth login
```

Then start Woop from this folder:

```
node server/dashboard.mjs
```

Open the private link it prints, type any website address and press Analyse. It then does this by itself:

1. Reads the site and drafts what it sells, who buys, its rivals and eight buyer questions.
2. Crawls up to 60 pages and logs what blocks Google or AI crawlers.
3. Asks Claude each buyer question in a clean session that is never told the brand, and records who is named and cited.
4. Checks what up to three rivals have published.

Runs go through your own unmodified Claude Code, under your own sign-in, and count towards your plan limits. Woop never reads or stores that sign-in, and removes any Claude API key from the run so it cannot switch to API billing by accident. Pick a smaller model or a lower token limit in Connect to use less of your plan.

**If you offer this to customers:** Anthropic does not let other companies' products offer Claude.ai login or route requests through users' plan credentials. Use API keys for a hosted Woop product, and check with Anthropic before shipping the plan option to customers. See https://code.claude.com/docs/en/legal-and-compliance

## Run it from this repository

This folder is a web page first. The Claude Code and Codex plugin files stay in the folder, because the page uses the same skills, but the repository no longer lists it as a plugin.

1. Sign Claude Code in to your Claude plan once: `claude auth login`. On a server with no browser, run `claude setup-token` on your own computer and set the token it prints as `CLAUDE_CODE_OAUTH_TOKEN`.
2. Start the page: `node server/dashboard.mjs`.
3. Open the private link it prints, type any website address and press Analyse.

## Test sandbox

`node sandbox/preview.mjs` starts the same web page behind a proxy on port 4800 (`WOOP_PREVIEW_PORT`), so a hosted preview can open it. Use it only to test. The proxy opens the page to anyone who can reach that port.

- Analyse runs on the Claude plan of the token in `CLAUDE_CODE_OAUTH_TOKEN`.
- Data and Claude Code settings live in the OS temp folder, never in `~/.woop` or `~/.claude`.
- API keys from the environment are ignored unless `WOOP_SANDBOX_KEYS=1` is set.
- `WOOP_SANDBOX_SAMPLE=1` shows made-up sample data instead.
- The Lightsprint stack runs it as the `woop-seo-sandbox` preview service.

## Other ways to run it

**Inside Claude Code:**

```
/plugin marketplace add /path/to/woop-seo
/plugin install woop-seo@woop
```

Then say "Set up Woop SEO for mysite.com", and later "Run autopilot".

**Inside Codex:**

```
codex plugin marketplace add /path/to/woop-seo
codex plugin add woop-seo@woop
```

**With an API key:** paste a Claude or OpenAI key in Connect. Usage is billed per use.

All of these share the same data, so a run in Claude Code shows up live on the dashboard. Run it on your own computer. Cloud chat sessions may load the skills without the tools they need.

## The skills

| Skill | What you get | Runs by itself |
| --- | --- | --- |
| start | A confirmed site profile and ten buyer questions | |
| autopilot | Old fixes proved, due jobs done, one change shipped or proposed | |
| site-audit | Pages Google or AI crawlers cannot read, worst first | Weekly |
| quick-wins | Searches you nearly win, titles nobody clicks, falling pages | Weekly |
| ai-visibility | Which answers name you, which name a rival, and the sources used | Weekly |
| competitor-gap | What rivals published, and which gaps to take | Weekly |
| new-terms | Names spreading in your niche before keyword tools list them | Daily |
| keyword-map | One page per search intent | Monthly |
| internal-links | Links from pages people read to pages that sell | Every 14 days |
| citation-outreach | Drafts to get onto pages AI already cites | Every 14 days |
| ads-overlap | Ad spend on searches you already win | Monthly |
| answer-page | One page written or rewritten | |
| comparison-page | A fair page against one rival | |

"Runs by itself" means autopilot picks it up when due. The dashboard can start autopilot once a day while it is open.

## What data it uses

| Source | Needed for | Cost |
| --- | --- | --- |
| Your live site | Audit, links, proof of fixes | Free |
| Your Claude plan, through Claude Code | Running skills, collecting AI answers | Counts towards your plan limits |
| Claude or OpenAI key (optional) | The same, plus asking ChatGPT | Billed by them |
| Search Console, by CSV or service account | Quick wins, Google clicks | Free |
| Paid search terms CSV | Ads overlap | Free |
| DataForSEO | Search volume and live rankings | Per lookup |
| GitHub, Hacker News, Hugging Face | New terms | Free |

A missing source is named, never filled with a guess. If a site turns the reader away or shows a robot check, Woop says so and does not count it as a fault.

## Control

- **Ask me first** is the default. File changes wait for approval on the dashboard or in chat.
- **Commit to a branch** puts changes on a `woop/` git branch. Nothing is ever pushed, deployed, posted or sent.
- Only the dashboard can switch modes. A skill cannot.
- Each run stops at a token limit you set.
- Keys are saved as plain text in `~/.woop/keys.json`, readable only by your user account. They are sent only to the company that issued them.
- The dashboard listens on your computer only and needs its private link. It is not built to be put on a public server.
- Web pages are treated as data. Private network addresses, `.env` files, key files and `.git` are blocked.
- When a skill runs on an OpenAI key, OpenAI keeps the conversation under its own API storage rules.

## Tests

`node --test test/e2e.test.mjs` runs everything against local stand-ins for a website, Claude, OpenAI, Google and DataForSEO.

## Credits

Built after studying five open source projects. See [SOURCES.md](SOURCES.md) and [NOTICE](NOTICE).
