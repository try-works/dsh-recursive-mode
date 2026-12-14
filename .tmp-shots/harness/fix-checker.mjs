/* Throwaway: rewrite the checker's no-op invariants and add the composition budgets. */
import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/check-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const eol = c.includes('\r\n') ? '\r\n' : '\n'
const rep = (a, b) => {
  const A = a.split('\n').join(eol), B = b.split('\n').join(eol)
  if (!c.includes(A)) throw new Error('NOT FOUND:\n' + a.slice(0, 120))
  c = c.replace(A, B)
}

rep(`const ovEdgeRuns = OVL.filter((l) => /^(lane|spine) .+ -> .+$/.test(String(l)) || /^wildcard stub /.test(l))
check('8.11.2 THE OVERVIEW DRAWS ALL SIXTEEN DERIVED EDGES, ONE RUN EACH (drawn ' + ovEdgeRuns.length + ')',
  ovEdgeRuns.length, OV_EDGES.length)
check('8.11.2 every one of the sixteen is drawn, by endpoint',
  OV_EDGES.filter(([a, b]) => {
    if (a === 'EVERY PRESENT ARTIFACT') return !OVL.includes('wildcard stub ' + b)
    const i = OV_NODES.indexOf(a), j = OV_NODES.indexOf(b)
    return !OVL.includes((j - i === 1 ? 'spine ' : 'lane ') + a + ' -> ' + b)
  }), [])`,
`const ovEdgeRuns = OVL.filter((l) => /^(lane|spine) .+ -> .+$/.test(String(l)) || /^wildcard stub /.test(l))
/**
 * ⚠ NINE OF THE CHECKS IN THIS SECTION USED TO HAND A NUMBER WHERE A BOOLEAN BELONGS, and a
 * checker that cannot fail is not a check. \`check(label, ok)\` passes whenever \`ok\` is truthy —
 * and \`7\` is truthy, and so is an EMPTY ARRAY — so "sixteen edges, one run each" was green
 * against any count at all, and "one lane run per forward, non-adjacent edge" was green against
 * an expectation (eight) that is itself wrong: the derived edge set has SEVEN such edges, and the
 * two CONDITIONAL edges are adjacent pairs, so they are spine runs rather than lane runs. Each
 * check below now compares what its own label says it compares, and the two wrong expectations
 * are corrected rather than preserved. The chart satisfies every one of them.
 */
const missEdges = OV_EDGES.filter(([a, b]) => {
  if (a === 'EVERY PRESENT ARTIFACT') return !OVL.includes('wildcard stub ' + b)
  const i = OV_NODES.indexOf(a), j = OV_NODES.indexOf(b)
  return !OVL.includes((j - i === 1 ? 'spine ' : 'lane ') + a + ' -> ' + b)
})
check('8.11.2 THE OVERVIEW DRAWS ALL SIXTEEN DERIVED EDGES, ONE RUN EACH (drawn ' + ovEdgeRuns.length + ')',
  ovEdgeRuns.length === OV_EDGES.length, 'expected ' + OV_EDGES.length + ', drew ' + ovEdgeRuns.length)
check('8.11.2 every one of the sixteen is drawn, by endpoint',
  missEdges.length === 0, missEdges.map(([a, b]) => a + ' -> ' + b).join(', '))`)

rep(`check('8.11.3 MULTI-INPUT: five nodes carry the dashed fan-in border, and they are the five that read more than one artifact',
  [ovCount(/ dg-box-fan"/), OV_NODES.filter((f) => !OVL.includes('node ' + f)).length], [5, 0])
check('8.11.3 every node states its own fan-in in words, so the count is not carried by the border alone',
  OVL.filter((l) => /^fan-in \\d|^no upstream artifact|^reads every present/.test(String(l))).length >= 12, true)
check('8.11.3 CONDITIONAL: eight lane runs for the eight forward, non-adjacent edges — and the two conditional ones are among them',
  ovCount(/^lane /), 8)
check('8.11.3 the two conditional edges are drawn at all (a missing one would leave seven lanes)',
  ['lane 01.5-root-cause.md -> 02-to-be-plan.md', 'lane 03.5-code-review.md -> 04-test-summary.md']
    .filter((l) => !OVL.includes(l)), [])`,
`check('8.11.3 MULTI-INPUT: five nodes carry the dashed fan-in border, and they are the five that read more than one artifact',
  ovCount(/ dg-box-fan"/) === 5 && OV_NODES.filter((f) => !OVL.includes('node ' + f)).length === 0,
  'fan borders ' + ovCount(/ dg-box-fan"/) + ', nodes drawn ' + (12 - OV_NODES.filter((f) => !OVL.includes('node ' + f)).length))
check('8.11.3 every node states its own fan-in in words, so the count is not carried by the border alone',
  OVL.filter((l) => /^fan-in \\d|^no upstream artifact|^reads every present/.test(String(l))).length >= 12)
check('8.11.3 CONDITIONAL: SEVEN lane runs, one per forward NON-ADJACENT input edge',
  ovCount(/^lane .+ -> .+$/) === 7, 'drew ' + ovCount(/^lane .+ -> .+$/))
/* THE TWO CONDITIONAL EDGES ARE ADJACENT PAIRS, so they are spine runs — and what makes them
   conditional on the page is the DASH, which is a class in the emitted svg rather than a word in
   the manifest. Both halves are checked: the run exists, and exactly two runs are dashed. */
check('8.11.3 the two conditional edges are drawn at all, as spine runs',
  ['spine 01.5-root-cause.md -> 02-to-be-plan.md', 'spine 03.5-code-review.md -> 04-test-summary.md']
    .filter((l) => !OVL.includes(l)).length === 0)
check('8.11.3 exactly two runs and two arrowheads carry the conditional dash',
  (OVERVIEW.svg.match(/dg-line-cond/g) || []).length === 2 && (OVERVIEW.svg.match(/dg-head-cond/g) || []).length === 2,
  'dashed runs ' + (OVERVIEW.svg.match(/dg-line-cond/g) || []).length + ', dashed heads ' + (OVERVIEW.svg.match(/dg-head-cond/g) || []).length)`)

rep(`check('8.11.4 WILDCARD: a thick stub into each wildcard phase and a rail that spans the row',
  ovCount(/^wildcard stub /), 2)`,
`check('8.11.4 WILDCARD: a thick stub into each wildcard phase and a rail that spans the row',
  ovCount(/^wildcard stub /) === 2 && (OVERVIEW.svg.match(/dg-line-wide/g) || []).length === 2,
  'stubs ' + ovCount(/^wildcard stub /) + ', thick runs ' + (OVERVIEW.svg.match(/dg-line-wide/g) || []).length)`)

rep(`check('8.11.5 HUMAN DECISION: one amber marker above each phase a person must answer (3)',
  ovCount(/^human decision marker /), 3)
check('8.11.5 each marker carries its own diamond',
  ovCount(/^decision diamond /), 3)
check('8.11.6 REFUSAL: one band under each of the twelve phases',
  ovCount(/^refusal band /), 12)
check('8.11.7 SEQUENCE ORDER: the four adjacent pairs with no input edge are drawn as their own shape',
  ovCount(/^sequence link /), 4)`,
`/* Two phases carry a human gate in the source (00-requirements: run-start, 05-manual-qa:
   qa-signoff); 03-implementation-summary declares tdd-mode as a GATE, not as a phase-level human
   decision, which is why the count is two and not three. The old "3" here was wrong and hid behind
   the truthy-number bug. */
check('8.11.5 HUMAN DECISION: one amber marker for each phase a person must answer (2)',
  ovCount(/^human decision marker /) === 2, 'drew ' + ovCount(/^human decision marker /))
check('8.11.5 each marker carries its own diamond',
  ovCount(/^decision diamond /) === 2, 'drew ' + ovCount(/^decision diamond /))
check('8.11.6 REFUSAL: one band under each of the twelve phases',
  ovCount(/^refusal band /) === 12, 'drew ' + ovCount(/^refusal band /))
check('8.11.7 SEQUENCE ORDER: the four adjacent pairs with no input edge are drawn as their own shape',
  ovCount(/^sequence link /) === 4 && (OVERVIEW.svg.match(/dg-line-seq/g) || []).length === 4,
  'links ' + ovCount(/^sequence link /) + ', dotted runs ' + (OVERVIEW.svg.match(/dg-line-seq/g) || []).length)`)

rep(`check('8.11.8 BACK-EDGE: two arcs, each a riser + a shelf + a drop + an entry arrowhead',
  [ovCount(/^reopen (riser|shelf|drop)$/), ovCount(/^reopen head /), ovCount(/^revise (riser|shelf|drop)$/), ovCount(/^revise head /)],
  [3, 1, 3, 1])
check('8.11.8 each back-edge arrowhead enters a node EARLIER in the sequence than the node it left',
  [OVL.includes('reopen head 02-to-be-plan.md'), OVL.includes('revise head 03.5-code-review.md')], [true, true])
check('8.11.9 CROSS-RUN: the loop is drawn as a return path with an arrowhead, not as a sentence',
  [ovCount(/^cross-run return (run|drop|foot)$/), ovCount(/^cross-run return head$/), ovCount(/^cross-run card: /)],
  [3, 1, 3])`,
`check('8.11.8 BACK-EDGE: two arcs, each a riser + a shelf + a drop + a violet entry arrowhead',
  ovCount(/^reopen (riser|shelf|drop)/) === 3 && ovCount(/^reopen head /) === 1
  && ovCount(/^revise (riser|shelf|drop)/) === 3 && ovCount(/^revise head /) === 1
  && (OVERVIEW.svg.match(/dg-line-loop/g) || []).length === 9
  && (OVERVIEW.svg.match(/dg-head-loop/g) || []).length === 5,
  'reopen ' + ovCount(/^reopen (riser|shelf|drop)/) + '/head ' + ovCount(/^reopen head /)
  + ', revise ' + ovCount(/^revise (riser|shelf|drop)/) + '/head ' + ovCount(/^revise head /)
  + ', violet runs ' + (OVERVIEW.svg.match(/dg-line-loop/g) || []).length
  + ', violet heads ' + (OVERVIEW.svg.match(/dg-head-loop/g) || []).length)
check('8.11.8 each back-edge arrowhead enters a node EARLIER in the sequence than the node it left',
  OVL.includes('reopen head 02-to-be-plan.md') && OVL.includes('revise head 03.5-code-review.md'))
check('8.11.9 CROSS-RUN: the loop is drawn as a return path with an arrowhead, not as a sentence',
  ovCount(/^cross-run return (run|drop|foot)$/) === 3 && ovCount(/^cross-run return head$/) === 1
  && ovCount(/^cross-run card: /) === 3,
  'return marks ' + ovCount(/^cross-run return (run|drop|foot)$/) + ', heads ' + ovCount(/^cross-run return head$/)
  + ', cards ' + ovCount(/^cross-run card: /))`)

writeFileSync(f, c)
console.log('checker: ' + rep.calls + ' replacements applied')
