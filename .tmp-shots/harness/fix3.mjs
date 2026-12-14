import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/check-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const bad = "  'fan borders ' + (OVERVIEW.svg.match(/dg-box-fan/g) || []).length + ', of 12 nodes'\n"
const good = "  'fan borders ' + (OVERVIEW.svg.match(/dg-box-fan/g) || []).length + ', of 12 nodes')\n"
if (!c.includes(bad)) throw new Error('line not found')
c = c.replace(bad, good)
writeFileSync(f, c)
console.log('paren restored')
