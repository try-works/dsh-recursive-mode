/* Throwaway: what text must a node box hold? Longest strings per role. */
import { readFileSync } from 'node:fs'
const s = readFileSync(process.argv[2] || 'workflow-map/recursive-mode-workflow.html', 'utf8')
const m = /data-diagram="overview"[^>]*data-layout="([^"]*)"/.exec(s)
const L = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'"))
const T = L.boxes.filter((b) => b[0] === 'text')
const byLen = (a, b) => String(b[5]).length - String(a[5]).length
console.log('longest text boxes in the whole chart:')
for (const b of [...T].sort(byLen).slice(0, 14)) console.log('  ' + String(String(b[5]).length).padStart(3) + ' ch  w=' + b[3].toFixed(1) + '  ' + JSON.stringify(b[5]))
console.log('\nphase rows and fan-in rows inside the nodes:')
for (const b of T.filter((x) => /^phase \d+ — |^fan-in |^no upstream artifact|^reads every present/.test(String(x[5]))).sort(byLen)) {
  console.log('  ' + String(String(b[5]).length).padStart(3) + ' ch  w=' + b[3].toFixed(1) + '  ' + JSON.stringify(b[5]))
}
