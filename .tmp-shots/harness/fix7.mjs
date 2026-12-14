import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/gen-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const rep = (a, b) => {
  for (const av of [a, a.split('\n').join('\r\n')]) {
    if (c.includes(av)) { c = c.replace(av, av.includes('\r\n') ? b.split('\n').join('\r\n') : b); return }
  }
  throw new Error('NOT FOUND: ' + a.slice(0, 90))
}

/* 1. the callout that still told the reader the chart scrolls sideways */
rep(`    <br><br><b>The chart is wider than the reading column, and it scrolls — deliberately.</b> Twelve artifact names cannot be abbreviated without losing the names the rest of this page cites, so the chart keeps its own coordinate system and scrolls sideways in one strip rather than squeezing its labels. Every arrow in it is also a row in the table below, and the table is the complete form.`,
`    <br><br><b>The twelve phases are on TWO rows, and the whole graph is on screen at once.</b> Row 1 reads left to right and row 2 right to left, joined at the boundary by a thick <b>spine</b> arrow — the same 03-implementation-summary → 03.5-code-review edge the linter declares, drawn as the one stroke that fits in a single column. The chart is 1128 units wide, so it does not scroll sideways at any window from 1280px up; below that the wrapper still scrolls in one strip rather than squeezing twelve artifact names, which cannot be abbreviated without losing the names the rest of this page cites. Every arrow in it is also a row in the table below, and the table is the complete form.`)

/* 2. the "measured elsewhere" list, which described the old 2854-unit chart */
rep(`<b>0 text-on-text overlaps</b> in both charts and across the whole page at every width (text-NODE rects via a DOM Range, so a <code>&lt;code&gt;</code> inside a paragraph is not miscounted as an overlap with its own parent), <b>0</b> labels crossing a card they do not belong to, every chart rendering at <b>scale 1.0000</b> (never rescaled by its box, despite being 2.1x wider than the reading column), and <b>no horizontal page overflow at any width</b> (the page measures 15 px NARROWER than the viewport, from the scrollbar).`,
`<b>0 text-on-text overlaps</b> in both charts and across the whole page at every width (text-NODE rects via a DOM Range, so a <code>&lt;code&gt;</code> inside a paragraph is not miscounted as an overlap with its own parent), <b>0</b> labels crossing a card they do not belong to, every chart rendering at <b>scale 1.0000</b> (never rescaled by its box), and <b>no horizontal page overflow at any width</b> (the page measures 15 px NARROWER than the viewport, from the scrollbar). ⚠ THAT PASS MEASURED THE ONE-ROW CHART, WHICH WAS 2854 UNITS WIDE AND SCROLLED SIDEWAYS. The two-row chart was re-measured the same way at 1280x900 and 1440x900: the overview renders at its own 1128 units, <b>its wrapper reports scrollWidth === clientWidth at both widths</b> (it no longer scrolls sideways at all above 1280), the page still has no horizontal overflow, and the overview's manifest carries <b>0 text-on-text overlaps</b> — a relation the generator now REFUSES to emit rather than one this pass had to look for, because two lane labels were once laid on the same point while every invariant stayed green.`)

/* 3. the arrowhead note, which named the old canvas width */
rep(`That is a fact about the size of an arrowhead on a 2854-unit canvas, not a defect, and it is written down here rather than discovered by the owner.`,
`That is a fact about the size of an arrowhead on a 1128-unit canvas, not a defect, and it is written down here rather than discovered by the owner.`)

writeFileSync(f, c)
console.log('three stale claims corrected')
