# Woop SEO

Thirteen SEO and AI visibility skills for Claude Code and Codex, one shared set of tools, and a live dashboard. Each skill finds a problem, proposes the exact change, and goes back to the live page to prove it worked.

## Two ways to run it

**With a Claude or ChatGPT plan: install the plugin. No key needed.**

Claude Code:

```
/plugin marketplace add /path/to/woop-seo
/plugin install woop-seo@woop
```

Codex:

```
codex plugin marketplace add /path/to/woop-seo
codex plugin add woop-seo@woop
```

Run it in Claude Code or Codex on your own computer. Cloud chat sessions may load the skills without the tools they need.

Then say: "Set up Woop SEO for mysite.com", and later "Run autopilot".

**With an API key: run the dashboard by itself.**

```
node server/dashboard.mjs
```

Open the private link it prints, go to Connect, paste a Claude or OpenAI key, add your site and press Run.

Both ways share the same data, so a run in Claude Code shows up live on the dashboard. You need Node.js 20 or newer. Nothing else is installed.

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
| Claude or OpenAI key | Running skills from the dashboard, collecting AI answers | Billed by them |
| Search Console, by CSV or service account | Quick wins, Google clicks | Free |
| Paid search terms CSV | Ads overlap | Free |
| DataForSEO | Search volume and live rankings | Per lookup |
| GitHub, Hacker News, Hugging Face | New terms | Free |

A missing source is named, never filled with a guess.

## Control

- **Ask me first** is the default. File changes wait for approval on the dashboard or in chat.
- **Commit to a branch** puts changes on a `woop/` git branch. Nothing is ever pushed, deployed, posted or sent.
- Only the dashboard can switch modes. A skill cannot.
- Each run stops at a token limit you set.
- Keys are saved as plain text in `~/.woop/keys.json`, readable only by your user account. They are sent only to the company that issued them.
- The dashboard listens on your computer only and needs its private link. It is not built to be put on a public server.
- Web pages are treated as data. Private network addresses, `.env` files, key files and `.git` are blocked.
- When a skill runs on an OpenAI key, OpenAI keeps the conversation under its own API storage rules.

## Install from this repository

The repository root has a marketplace file that points to this folder.

```
/plugin marketplace add priyank-vt/Redox-Website
/plugin install woop-seo@woop
```

## Test sandbox

`node sandbox/preview.mjs` starts the dashboard with made-up sample data and a proxy on port 4800 (`WOOP_PREVIEW_PORT`). Use it only to test. The proxy opens the dashboard to anyone who can reach that port.

- Data lives in the OS temp folder, never in `~/.woop`.
- Keys from the environment are ignored unless `WOOP_SANDBOX_KEYS=1` is set.
- The Lightsprint stack runs it as the `woop-seo-sandbox` preview service.

## Tests

`node --test test/e2e.test.mjs` runs everything against local stand-ins for a website, Claude, OpenAI, Google and DataForSEO.

## Credits

Built after studying five open source projects. See [SOURCES.md](SOURCES.md) and [NOTICE](NOTICE).
