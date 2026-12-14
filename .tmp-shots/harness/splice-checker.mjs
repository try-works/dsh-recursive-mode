/* Throwaway: splice the rewritten 8.11 + the new 8.12 into check-workflow-map.mjs. */
import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/check-workflow-map.mjs'
const lines = readFileSync(f, 'utf8').split('\n')
const start = lines.findIndex((l) => l.startsWith('const ovEdgeRuns = OVL.filter'))
const end = lines.findIndex((l, i) => i > start && l.startsWith('/* AND THE PROSE IS GONE'))
if (start < 0 || end < 0) throw new Error('markers not found: ' + start + ' ' + end)
const body = readFileSync('.tmp-shots/harness/checker-811.txt', 'utf8').replace(/\n+$/, '').split('\n')
const out = lines.slice(0, start).concat(body, [''], lines.slice(end))
writeFileSync(f, out.join('\n'))
console.log('checker: replaced lines ' + (start + 1) + '..' + end + ' with ' + body.length + ' lines')
