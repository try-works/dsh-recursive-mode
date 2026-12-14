/* VACUITY PROOF. For each check accused of being vacuous, mutate the PRE-CHANGE generator
   (regenerated here from `git show HEAD:scripts/gen-workflow-map.mjs`, so this script is
   reproducible from a clean tree) to introduce the defect that check's own label promises to
   catch, render the page, and ask three questions:

     1. does the pre-change `--verify` still pass?          (green = the assertion cannot see it)
     2. does the pre-change checker still pass?             (green = the assertion cannot see it)
     3. does the NEW checker fail, and on what?             (the check that would have caught it)

   Writes only under .tmp-shots/, and removes its own mutation files when it is done.
   `git show` is READ-ONLY: this never touches the index, the working tree's tracked files, or HEAD. */
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const ROOT = 'D:/DEV/dsh-recursive-mode'
const run = (args) => {
  try { return { code: 0, out: execFileSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) } }
  catch (e) { return { code: e.status === undefined ? -1 : e.status, out: (e.stdout || '') + (e.stderr || '') } }
}
/* Regenerate the pre-change sources from HEAD (read-only plumbing). */
for (const [src, dst] of [['scripts/gen-workflow-map.mjs', '.tmp-shots/gen-before.mjs'],
  ['scripts/check-workflow-map.mjs', '.tmp-shots/check-before.mjs']]) {
  if (!existsSync(ROOT + '/' + dst)) {
    writeFileSync(ROOT + '/' + dst, execFileSync('git', ['show', 'HEAD:' + src], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }))
  }
}
const before = readFileSync(ROOT + '/.tmp-shots/gen-before.mjs', 'utf8')

const MUTATIONS = [
  { id: 'M1', defect: 'the two CONDITIONAL edges drawn SOLID and two required ones dashed instead',
    check: 'gen: "CONDITIONAL edges are dashed: one lane run per FORWARD, NON-ADJACENT input edge" (counted lane runs; never read a dash)',
    expect: /8\.11\.3 CONDITIONAL/,
    from: "const dash = edge && edge.kind === 'conditional'", to: "const dash = edge && edge.kind !== 'conditional'" },
  { id: 'M1b', defect: 'a chart with exactly TWO dashed runs and TWO dashed heads — on the two required adjacent edges, with both conditional edges drawn solid',
    check: 'checker 8.11.3 "exactly two runs and two arrowheads carry the conditional dash" (counted dashes, never tied them to the conditional edges)',
    expect: /8\.11\.3 CONDITIONAL/,
    from: "const dash = edge && edge.kind === 'conditional'", to: "const dash = edge && (i === 4 || i === 9)" },
  { id: 'M2', defect: 'every multi-input node drawn with a SOLID border (no dg-box-fan anywhere)',
    check: 'gen: "MULTI-INPUT is a shape" (compared two derived counts with each other)',
    expect: /8\.11\.3 MULTI-INPUT/,
    from: "multi ? 'dg-box dg-box-fan' : 'dg-box'", to: "'dg-box'" },
  { id: 'M2b', defect: 'exactly FIVE dashed fan-in borders, on the WRONG five nodes',
    check: 'checker 8.11.3 MULTI-INPUT (compared the count of dg-box-fan with the literal 5, never which nodes)',
    expect: /8\.11\.3 MULTI-INPUT/,
    from: 'const multi = sourcesOf(p.file) > 1', to: 'const multi = i < 5' },
  { id: 'M3', defect: 'the reopen arc landing 3 units inside its target — the corner, where the owner read it as pointing at the neighbouring phase',
    check: 'checker 8.11.8 "each back-edge arrowhead enters a node EARLIER in the sequence" (looked for the label text)',
    expect: /8\.13\.3 LANDING MARGIN/,
    from: 'const RO_DOWN = round(nodeX(reopenTo) + 148)', to: 'const RO_DOWN = round(nodeX(reopenTo) + 156)' },
  { id: 'M4', defect: 'a LANE RUN STOPPING 60 UNITS SHORT of its own arrival stub — a broken line, in the shape the owner reported',
    check: 'gen: "THE OVERVIEW DRAWS EXACTLY ONE RUN PER DERIVED EDGE"; checker 8.11.2 (both counted named boxes)',
    expect: /8\.13\.1 TRACE|8\.13\.2 NO ORPHAN/,
    from: 'const run = ruleH(xs, yy, round(runEnd - xs), line', to: 'const run = ruleH(xs, yy, round(runEnd - xs - 60), line' },
  { id: 'M5', defect: 'the human-decision markers drawn with the plain node class instead of the amber one',
    check: 'gen + checker: "HUMAN DECISION is a shape: one amber marker box per phase" (both counted marker boxes)',
    expect: /8\.11\.5 HUMAN/,
    from: "const m = card(mx, mTop, w, MARK_H, 'dg-box-human'", to: "const m = card(mx, mTop, w, MARK_H, 'dg-box'" },
  { id: 'M6', defect: 'the reopen riser drawn 3.5 units from the right edge of a node it does not attach to (it was 6.5 before this round)',
    check: 'nothing in the pre-change checks measured a run against a node it does not attach to',
    expect: /8\.13\.4 PROXIMITY/,
    from: 'const RISER_X = round(GRID_R + 9)', to: 'const RISER_X = round(GRID_R + 6)' },
]

console.log('VACUITY PROOF — pre-change assertions against a chart with the defect in it\n')
for (const m of MUTATIONS) {
  if (!before.includes(m.from)) { console.log(m.id + '  SKIP: anchor not found'); continue }
  const src = before.replace(m.from, m.to)
  writeFileSync(ROOT + '/.tmp-shots/mut-' + m.id + '.mjs', src)
  const gen = run(['.tmp-shots/mut-' + m.id + '.mjs', '--out', '.tmp-shots/mut-' + m.id + '.html'])
  const verified = /(\d+) \/ \1 checks passed/.test(gen.out)
  const oldCheck = verified ? run(['.tmp-shots/check-before.mjs', '.tmp-shots/mut-' + m.id + '.html']) : { code: -9, out: 'page not written' }
  const oldFails = (oldCheck.out.match(/^\s+FAIL\s+(.+)$/gm) || []).map((l) => l.trim().replace(/^FAIL\s+/, '').slice(0, 78))
  const newCheck = verified ? run(['scripts/check-workflow-map.mjs', '.tmp-shots/mut-' + m.id + '.html']) : { code: -9, out: '' }
  const newFails = (newCheck.out.match(/^\s+FAIL\s+(.+)$/gm) || []).map((l) => l.trim().replace(/^FAIL\s+/, '').slice(0, 78))
  console.log(m.id + '  ' + m.defect)
  console.log('     accused : ' + m.check)
  console.log('     pre-change --verify : ' + (verified ? 'GREEN  (cannot see the defect)' : 'red (the page did not even render)'))
  console.log('     pre-change checker  : ' + (oldFails.length === 0 ? 'GREEN  (cannot see the defect)' : 'red on: ' + oldFails.join(' ; ')))
  const caught = newFails.filter((f) => m.expect.test(f))
  console.log('     NEW checker         : ' + (caught.length > 0 ? 'FAILS, as designed — ' + caught[0] : 'no targeted failure (' + newFails.length + ' other failures)'))
  for (const f of caught.slice(0, 1)) {
    const full = (newCheck.out.match(new RegExp('^\\s+FAIL\\s+' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.*$', 'm')) || [''])[0]
    console.log('        ' + full.trim().slice(0, 400).replace(/\s+/g, ' '))
  }
  console.log('')
}
/* Leave nothing behind: the mutations are regenerated on every run. */
for (const m of MUTATIONS) {
  for (const f of ['/.tmp-shots/mut-' + m.id + '.mjs', '/.tmp-shots/mut-' + m.id + '.html']) {
    if (existsSync(ROOT + f)) rmSync(ROOT + f)
  }
}
console.log('(mutation files removed; re-run this script to reproduce every row above)')

