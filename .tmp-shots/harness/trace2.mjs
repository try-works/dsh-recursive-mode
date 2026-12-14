/* Prototype v2 of the TRACEABILITY invariant. For each derived edge, FLOOD FILL from the
   source node box through the strokes that belong to that edge (by label), joining on the
   reserved boxes the way the engine reserves them (touch within one stroke width), and report:
     pieces   — is the chain ONE connected piece from the source?
     reaches  — does it reach the target node box?
     head     — is the stroke that lands on the target an ARROWHEAD?
   Writes nothing. */
import { readFileSync } from 'node:fs'

const file = process.argv[2] || 'workflow-map/recursive-mode-workflow.html'
const html = readFileSync(file, 'utf8')
const dec = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")
const at = html.indexOf('data-diagram="overview"')
const open = html.indexOf('data-layout="', at)
const raw = html.slice(open + 'data-layout="'.length, html.indexOf('"', open + 'data-layout="'.length))
const L = JSON.parse(dec(raw))
const boxes = L.boxes.map((b, i) => ({ i, kind: b[0], x: b[1], y: b[2], w: b[3], h: b[4], label: String(b[5]) }))
const TOL = 5
const gap = (a, b) => {
  const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0)
  const dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0)
  return { dx, dy, meets: dx <= TOL && dy <= TOL }
}
const nodeOf = (f) => boxes.find((b) => b.label === 'node ' + f)
const RAIL = boxes.find((b) => b.label === 'the wildcard input rail')
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* The strokes that can belong to one edge, by label. */
const membersOf = (from, to, kind) => {
  const i = NODES.findIndex((n) => n[0] === from), j = NODES.findIndex((n) => n[0] === to)
  if (kind === 'wildcard') return boxes.filter((b) => b.label === 'wildcard stub ' + to || b.label === 'wildcard head ' + to || b.label === 'the wildcard input rail')
  if (from === '03.5-code-review.md' && to === '02-to-be-plan.md') return boxes.filter((b) => /^reopen (out|riser|shelf|drop|head)/.test(b.label))
  if (from === '04-test-summary.md' && to === '03.5-code-review.md') return boxes.filter((b) => /^revise (drop|shelf|riser|head)/.test(b.label))
  const word = j - i === 1 ? 'spine' : 'lane'
  const pats = [new RegExp('^' + word + ' ' + esc(from) + ' -> ' + esc(to) + '$'),
    new RegExp('^stub (out|cross out) ' + esc(from) + '$'),
    new RegExp('^stub (in|cross in) ' + esc(to) + '$'),
    new RegExp('^' + word + ' (arrow|head) ' + esc(to) + '$')]
  return boxes.filter((b) => pats.some((p) => p.test(b.label)))
}

const NODES = L.boxes.filter((b) => /^node /.test(b[5])).map((b) => [b[5].slice(5), b[1], b[2], b[3], b[4]])
const EDGES = [
  ['00-requirements.md', '00-worktree.md', 'required'], ['00-requirements.md', '01-as-is.md', 'required'],
  ['00-requirements.md', '02-to-be-plan.md', 'required'], ['01-as-is.md', '01.5-root-cause.md', 'required'],
  ['01-as-is.md', '02-to-be-plan.md', 'required'], ['01.5-root-cause.md', '02-to-be-plan.md', 'conditional'],
  ['02-to-be-plan.md', '03-implementation-summary.md', 'required'], ['02-to-be-plan.md', '03.5-code-review.md', 'required'],
  ['02-to-be-plan.md', '04-test-summary.md', 'required'], ['02-to-be-plan.md', '05-manual-qa.md', 'required'],
  ['03-implementation-summary.md', '03.5-code-review.md', 'required'], ['03-implementation-summary.md', '04-test-summary.md', 'required'],
  ['03.5-code-review.md', '04-test-summary.md', 'conditional'], ['06-decisions-update.md', '07-state-update.md', 'required'],
  ['EVERY PRESENT ARTIFACT', '06-decisions-update.md', 'wildcard'], ['EVERY PRESENT ARTIFACT', '08-memory-impact.md', 'wildcard'],
]

let bad = 0
console.log('edge'.padEnd(50) + 'strokes  joined  reachesTarget  headAtTarget')
for (const [from, to, kind] of EDGES) {
  const start = from === 'EVERY PRESENT ARTIFACT' ? RAIL : nodeOf(from)
  const target = nodeOf(to)
  const members = membersOf(from, to, kind)
  const inChain = new Set()
  const frontier = [start]
  let grew = true
  while (grew) {
    grew = false
    for (const c of [...frontier, ...inChain]) {
      for (const m of members) {
        if (inChain.has(m.i)) continue
        if (gap(c, m).meets) { inChain.add(m.i); frontier.push(m); grew = true }
      }
    }
  }
  const chain = members.filter((m) => inChain.has(m.i))
  /* Is the chain one piece? Count components over the chain, joining on box contact. */
  const parent = [...chain.keys()]
  const find = (k) => (parent[k] === k ? k : (parent[k] = find(parent[k])))
  for (let a = 0; a < chain.length; a++) for (let b = a + 1; b < chain.length; b++) if (gap(chain[a], chain[b]).meets) parent[find(a)] = find(b)
  const pieces = new Set(chain.map((_, k) => find(k))).size
  const reaches = chain.some((m) => gap(m, target).meets)
  const headAt = chain.filter((m) => m.kind === 'ink' && gap(m, target).meets).length
  const stray = members.filter((m) => !inChain.has(m.i))
  const ok = pieces === 1 && reaches && headAt >= 1 && stray.length === 0
  if (!ok) bad++
  console.log(((from + ' -> ' + to).padEnd(50) + String(members.length).padStart(6) + String(chain.length).padStart(8)
    + '  ' + String(reaches).padEnd(14) + String(headAt)).padEnd(90)
    + (ok ? '' : '  <-- BROKEN  ' + (stray.length ? 'orphan strokes: ' + stray.map((s) => s.label + ' @x' + s.x + ',y' + s.y).join(' | ') : '')))
}
console.log('\n' + bad + ' of ' + EDGES.length + ' edges do NOT trace as one continuous source-to-target line')
