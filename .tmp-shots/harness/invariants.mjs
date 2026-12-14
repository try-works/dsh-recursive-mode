/* Measure the five candidate READABILITY invariants against a generated page, so the
   thresholds can be chosen from evidence rather than guessed. Writes nothing. */
import { readFileSync } from 'node:fs'

const file = process.argv[2] || 'workflow-map/recursive-mode-workflow.html'
const html = readFileSync(file, 'utf8')
const dec = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")
const at = html.indexOf('data-diagram="overview"')
const open = html.indexOf('data-layout="', at)
const raw = html.slice(open + 'data-layout="'.length, html.indexOf('"', open + 'data-layout="'.length))
const L = JSON.parse(dec(raw))
const B = L.boxes.map((b, i) => ({ i, kind: b[0], x: b[1], y: b[2], w: b[3], h: b[4], label: String(b[5]) }))
const NODES = B.filter((b) => /^node /.test(b.label)).map((b) => ({ f: b.label.slice(5), x: b.x, y: b.y, w: b.w, h: b.h }))
const edgeStroke = (b) => /^(lane|spine|stub|wildcard|bundle|reopen|revise|cross-run)/.test(b.label)
const R = (n) => (Math.round(n * 100) / 100)
const g2 = (a, b) => ({
  dx: Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0),
  dy: Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0),
})
const dist = (a, b) => { const g = g2(a, b); return R(Math.hypot(g.dx, g.dy)) }
const near = (a, b, tol = 5) => { const g = g2(a, b); return g.dx <= tol && g.dy <= tol }

/* ---- 1. PROXIMITY: an edge stroke vs a node box it does not attach to ---- */
console.log('=== P1 PROXIMITY: closest approach of an edge stroke to a FOREIGN node box ===')
const prox = []
for (const s of B.filter(edgeStroke)) {
  for (const n of NODES) {
    const nb = { x: n.x, y: n.y, w: n.w, h: n.h }
    if (near(s, nb, 5)) continue          // attaches to this node
    prox.push({ d: dist(s, nb), s: s.label, n: n.f })
  }
}
prox.sort((a, b) => a.d - b.d)
for (const p of prox.slice(0, 8)) console.log('   ' + String(p.d).padStart(8) + '  ' + p.s.padEnd(48) + ' vs node ' + p.n)
console.log('   minimum = ' + (prox[0] ? prox[0].d : 'n/a'))

/* ---- 2. LANDING MARGIN: a head on a node's TOP edge, distance to the corners ---- */
console.log('\n=== P2 LANDING MARGIN: every arrowhead that lands on a node TOP edge ===')
const land = []
for (const h of B.filter((b) => b.kind === 'ink')) {
  for (const n of NODES) {
    const tipY = h.y + h.h, tipX = h.x + h.w / 2
    if (Math.abs(tipY - n.y) > 5) continue
    if (tipX < n.x - 5 || tipX > n.x + n.w + 5) continue
    land.push({ label: h.label, node: n.f, x: R(tipX), left: R(tipX - n.x), right: R(n.x + n.w - tipX) })
  }
}
for (const l of land) console.log('   ' + l.label.padEnd(42) + ' onto ' + l.node.padEnd(34) + ' x=' + String(l.x).padStart(7) + '  ' + String(l.left).padStart(6) + ' from L, ' + String(l.right).padStart(7) + ' from R  ' + (Math.min(l.left, l.right) < 16 ? '<-- FAILS 16' : ''))
console.log('   heads landing on a top edge: ' + land.length)

/* ---- 3. LABEL UNIQUENESS + NEARNESS ---- */
console.log('\n=== P3 LABELS: repeated run labels, and distance to the stroke each names ===')
const runRe = /^(lane|spine) (.+) -> (.+)$/
const runs = B.filter((b) => runRe.test(b.label))
const texts = B.filter((b) => b.kind === 'text')
const counts = {}
for (const t of texts) counts[t.label] = (counts[t.label] || 0) + 1
const dupes = Object.entries(counts).filter(([, n]) => n > 1)
console.log('   rendered texts: ' + texts.length + ' distinct: ' + Object.keys(counts).length)
console.log('   repeated texts: ' + dupes.map(([t, n]) => JSON.stringify(t) + 'x' + n).join(', '))
for (const t of texts.filter((t) => /to-be-plan|implementation-summary/.test(t.label))) {
  const d = runs.map((r) => ({ l: r.label, d: dist(t, r) })).sort((a, b) => a.d - b.d)
  console.log('   ' + JSON.stringify(t.label).padEnd(30) + ' at (' + t.x + ',' + t.y + ')  nearest run: ' + (d[0] ? d[0].d + '  ' + d[0].l : 'none'))
}

/* ---- 4. CHANNEL SEPARATION: parallel strokes of DIFFERENT edges ---- */
console.log('\n=== P4 CHANNEL SEPARATION: parallel strokes belonging to different runs ===')
const ownerOf = (l) => (runRe.test(l) ? l.replace(runRe, '$2 -> $3') : null)
const verts = B.filter((b) => edgeStroke(b) && b.h > b.w * 2).map((b) => ({ b, own: ownerOf(b.label) }))
const pairs = []
for (let i = 0; i < verts.length; i++) {
  for (let j = i + 1; j < verts.length; j++) {
    const A = verts[i].b, C = verts[j].b
    const ovl = Math.min(A.y + A.h, C.y + C.h) - Math.max(A.y, C.y)
    if (ovl <= 0) continue
    const gap = Math.max(A.x - (C.x + C.w), C.x - (A.x + A.w))
    if (gap < 0) continue
    pairs.push({ gap: R(gap), a: A.label, b: C.label, y: R(Math.max(A.y, C.y)) })
  }
}
pairs.sort((a, b) => a.gap - b.gap)
for (const p of pairs.slice(0, 10)) console.log('   gap ' + String(p.gap).padStart(6) + '  ' + p.a.padEnd(44) + ' | ' + p.b)

/* ---- 5. TRACE: is every edge one connected polyline from source to target? ---- */
console.log('\n=== P5 TRACE: per edge, strokes joined from the source box to the target box ===')
const TOL = 5
const joinedPair = (a, b) => { const g = g2(a, b); return g.dx <= TOL && g.dy <= TOL }
const membersOf = (from, to) => {
  if (from === 'EVERY PRESENT ARTIFACT') return B.filter((b) => b.label === 'wildcard stub ' + to || b.label === 'wildcard head ' + to)
  const i = NODES.findIndex((n) => n.f === from), j = NODES.findIndex((n) => n.f === to)
  if (from === '03.5-code-review.md' && to === '02-to-be-plan.md') return B.filter((b) => /^reopen (out|riser|shelf|drop|head)/.test(b.label))
  if (from === '04-test-summary.md' && to === '03.5-code-review.md') return B.filter((b) => /^revise (drop|shelf|riser|head)/.test(b.label))
  const word = j - i === 1 ? 'spine' : 'lane'
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return B.filter((b) => new RegExp('^' + word + ' ' + esc(from) + ' -> ' + esc(to) + '$').test(b.label)
    || new RegExp('^stub (out|cross out) ' + esc(from) + '$').test(b.label)
    || new RegExp('^stub (in|cross in) ' + esc(to) + '$').test(b.label)
    || new RegExp('^' + word + ' (arrow|head) ' + esc(to) + '$').test(b.label))
}
const EDGES = [
  ['00-requirements.md', '00-worktree.md'], ['00-requirements.md', '01-as-is.md'],
  ['00-requirements.md', '02-to-be-plan.md'], ['01-as-is.md', '01.5-root-cause.md'],
  ['01-as-is.md', '02-to-be-plan.md'], ['01.5-root-cause.md', '02-to-be-plan.md'],
  ['02-to-be-plan.md', '03-implementation-summary.md'], ['02-to-be-plan.md', '03.5-code-review.md'],
  ['02-to-be-plan.md', '04-test-summary.md'], ['02-to-be-plan.md', '05-manual-qa.md'],
  ['03-implementation-summary.md', '03.5-code-review.md'], ['03-implementation-summary.md', '04-test-summary.md'],
  ['03.5-code-review.md', '04-test-summary.md'], ['06-decisions-update.md', '07-state-update.md'],
  ['EVERY PRESENT ARTIFACT', '06-decisions-update.md'], ['EVERY PRESENT ARTIFACT', '08-memory-impact.md'],
]
let broken = 0
for (const [from, to] of EDGES) {
  const src = from === 'EVERY PRESENT ARTIFACT' ? B.find((b) => b.label === 'the wildcard input rail') : NODES.find((n) => n.f === from)
  const sbox = NODES.find((n) => n.f === from)
  const tbox = NODES.find((n) => n.f === to)
  const members = membersOf(from, to)
  const seen = new Set()
  const queue = []
  for (const m of members) if (joinedPair(src, m)) { seen.add(m.i); queue.push(m) }
  while (queue.length) {
    const c = queue.pop()
    for (const m of members) if (!seen.has(m.i) && joinedPair(c, m)) { seen.add(m.i); queue.push(m) }
  }
  const chain = members.filter((m) => seen.has(m.i))
  const reaches = tbox && chain.some((m) => joinedPair(m, tbox))
  const head = tbox && chain.some((m) => m.kind === 'ink' && joinedPair(m, tbox))
  const ok = chain.length > 0 && reaches && head
  if (!ok) { broken++; console.log('   BROKEN  ' + (from + ' -> ' + to).padEnd(48) + ' chain ' + chain.length + '/' + members.length + ' reaches=' + reaches + ' head=' + head) }
}
console.log('   ' + broken + ' of ' + EDGES.length + ' edges do not trace from source to target')
