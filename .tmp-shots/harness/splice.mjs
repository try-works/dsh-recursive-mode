/* Throwaway: splice the rewritten overview into the generator between fixed markers. */
import { readFileSync, writeFileSync } from 'node:fs'
const gen = 'scripts/gen-workflow-map.mjs'
const lines = readFileSync(gen, 'utf8').split('\n')
const start = lines.findIndex((l) => l.startsWith('/* ---- CHART 1: the overview'))
const endMark = lines.findIndex((l, i) => i > start && l.startsWith('/* ---- ORDERING THE LANES'))
if (start < 0 || endMark < 0) throw new Error('markers not found: ' + start + ' ' + endMark)
const body = readFileSync('.tmp-shots/harness/new-overview.txt', 'utf8').replace(/\n+$/, '').split('\n')
const out = lines.slice(0, start).concat(body, [''], lines.slice(endMark))
writeFileSync(gen, out.join('\n'))
console.log('replaced lines ' + (start + 1) + '..' + endMark + ' with ' + body.length + ' lines; file now ' + out.length + ' lines')
