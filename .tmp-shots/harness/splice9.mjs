/* Throwaway: swap section 9 (the four cross-row lanes) for the rewritten one. */
import { readFileSync, writeFileSync } from 'node:fs'
const gen = 'scripts/gen-workflow-map.mjs'
const lines = readFileSync(gen, 'utf8').split('\n')
const start = lines.findIndex((l) => l.startsWith('  /* ======================= 9. THE FOUR CROSS-ROW LANES'))
const end = lines.findIndex((l, i) => i > start && l.startsWith('  /* ======================= 10. THE IN-ROW MARKS'))
if (start < 0 || end < 0) throw new Error('markers not found: ' + start + ' ' + end)
const body = readFileSync('.tmp-shots/harness/section9.txt', 'utf8').replace(/\n+$/, '').split('\n')
const out = lines.slice(0, start).concat(body, [''], lines.slice(end))
writeFileSync(gen, out.join('\n'))
console.log('section 9: replaced lines ' + (start + 1) + '..' + end + ' with ' + body.length + ' lines')
