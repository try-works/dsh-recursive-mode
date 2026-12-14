/* Throwaway: list every edge as drawn (spine/lane/wildcard/seq) from the overview manifest. */
import { readFileSync } from 'node:fs'
const file = process.argv[2] || 'workflow-map/recursive-mode-workflow.html'
const s = readFileSync(file, 'utf8')
const m = /data-diagram="overview"[^>]*data-layout="([^"]*)"/.exec(s)
const L = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
const boxes = L.boxes
const lane = boxes.filter((b) => b[5].startsWith('lane '))
console.log('edge runs drawn:')
for (const b of lane) console.log('   ' + b[5].padEnd(52) + ' y=' + b[2] + ' x=' + b[1] + '..' + (b[1] + b[3]).toFixed(1))
console.log('spine runs:')
for (const b of boxes.filter((x) => x[5].startsWith('spine ') && x[0] === 'rule')) console.log('   ' + b[5].padEnd(52) + ' y=' + b[2])
console.log('seq links:')
for (const b of boxes.filter((x) => x[5].startsWith('sequence link'))) console.log('   ' + b[5].padEnd(52) + ' y=' + b[2])
console.log('wildcard stubs:')
for (const b of boxes.filter((x) => x[5].startsWith('wildcard stub'))) console.log('   ' + b[5].padEnd(52) + ' x=' + b[1])
console.log('nodes:')
for (const b of boxes.filter((x) => x[5].startsWith('node '))) console.log('   ' + b[5].padEnd(34) + ' x=' + b[1] + '..' + (b[1] + b[3]).toFixed(0) + ' y=' + b[2] + '..' + (b[2] + b[4]).toFixed(0))
console.log('human markers:')
for (const b of boxes.filter((x) => x[5].startsWith('human decision'))) console.log('   ' + b[5].padEnd(40) + ' x=' + b[1] + ' y=' + b[2])
console.log('refusal bands:')
for (const b of boxes.filter((x) => x[5].startsWith('refusal band'))) console.log('   ' + b[5].padEnd(40) + ' x=' + b[1] + ' y=' + b[2])
