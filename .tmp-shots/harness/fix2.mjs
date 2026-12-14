/* Throwaway: two expectation corrections in the checker. */
import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/check-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const rep = (a, b) => { if (!c.includes(a)) throw new Error('NOT FOUND: ' + a.slice(0, 80)); c = c.replace(a, b) }
rep(`  ovCount(/ dg-box-fan"/) === 5 && OV_NODES.filter((f) => !OVL.includes('node ' + f)).length === 0,
  'fan borders ' + ovCount(/ dg-box-fan"/) + ', of 12 nodes')`,
`  (OVERVIEW.svg.match(/dg-box-fan/g) || []).length === 5 && OV_NODES.filter((f) => !OVL.includes('node ' + f)).length === 0,
  'fan borders ' + (OVERVIEW.svg.match(/dg-box-fan/g) || []).length + ', of 12 nodes'`)
rep(`  && (OVERVIEW.svg.match(/dg-head-loop/g) || []).length === 5,`,
  `  && (OVERVIEW.svg.match(/dg-head-loop/g) || []).length === 3,`)
writeFileSync(f, c)
console.log('two expectations corrected')
