// Session start: one line of context, only inside a code folder already set up in Woop.
import fs from 'node:fs'
import * as S from './store.mjs'
import { dueJobs } from './tools.mjs'
try {
  const cwd = fs.realpathSync(process.cwd())
  for (const slug of S.listProjects()) {
    const st = S.state(slug)
    if (!st.project.repo || !fs.existsSync(st.project.repo)) continue
    const root = fs.realpathSync(st.project.repo)
    if (cwd !== root && !cwd.startsWith(root + '/')) continue
    if (S.active() !== slug) S.setActive(slug)
    const due = dueJobs(st).filter((j) => j.due && !j.blocked_by).map((j) => j.skill)
    const n = (s) => st.findings.filter((f) => f.status === s).length
    console.log(`Woop SEO is set up for this folder (${slug}). Open findings: ${n('open')}. Shipped, not yet proved: ${n('shipped')}. Recurring jobs due: ${due.join(', ') || 'none'}. For SEO requests use the Woop skills. Do not start a job unless asked.`)
    break
  }
} catch { /* never get in the way of a session */ }
