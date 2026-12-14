import { readFileSync } from 'node:fs'
const html = readFileSync(process.argv[2] || 'workflow-map/recursive-mode-workflow.html', 'utf8')
const dec = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")
const L = JSON.parse(dec(/data-diagram="overview"[^>]*data-layout="([^"]*)"/.exec(html)[1]))
const T = L.boxes.filter((b) => b[0] === 'text')
console.log('text boxes: ' + T.length)
let hits = 0
for (let i = 0; i < T.length; i++) {
  for (let j = i + 1; j < T.length; j++) {
    const A = T[i], B = T[j]
    const ix = Math.min(A[1] + A[3], B[1] + B[3]) - Math.max(A[1], B[1])
    const iy = Math.min(A[2] + A[4], B[2] + B[4]) - Math.max(A[2], B[2])
    if (ix > 0.05 && iy > 0.05) {
      hits++
      console.log('  TEXT×TEXT ' + JSON.stringify(A[5]) + ' ' + JSON.stringify([A[1], A[2], A[3], A[4]])
        + '  ×  ' + JSON.stringify(B[5]) + ' ' + JSON.stringify([B[1], B[2], B[3], B[4]]) + '  by ' + ix.toFixed(2) + 'x' + iy.toFixed(2))
    }
  }
}
console.log('text×text overlaps: ' + hits)
console.log('--- the four cross-row lane labels ---')
for (const b of T.filter((b2) => /02-to-be-plan|03-implementation-summary/.test(String(b2[5])))) {
  console.log('  ' + JSON.stringify(b[5]) + ' x=' + b[1] + ' y=' + b[2] + ' w=' + b[3].toFixed(1))
}
