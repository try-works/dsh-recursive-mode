/* Throwaway: re-derive the four composition budgets from a generated page, exactly as the
   generator's --verify and check-workflow-map.mjs are about to. */
import { readFileSync } from 'node:fs'
const LIMITS = { MIN_VIEWPORT_W: 1280, WIDTH_BUDGET: 1130, HEIGHT_BUDGET: 780, MAX_EMPTY_BAND: 48 }
const file = process.argv[2]
const html = readFileSync(file, 'utf8')
const dec = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'")
const raw = /data-diagram="overview"[^>]*data-layout="([^"]*)"/.exec(html)[1]
const L = JSON.parse(dec(raw))
const [ox, oy, w, h] = L.viewBox
const spans = L.boxes.map((b) => [Math.max(oy, b[2]), Math.min(oy + h, b[2] + b[4])]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])
let worst = 0, reach = oy, at = null
for (const [a, b] of spans) {
  if (a > reach && a - reach > worst) { worst = a - reach; at = [reach, a] }
  reach = Math.max(reach, b)
}
if (oy + h - reach > worst) { worst = oy + h - reach; at = [reach, oy + h] }
worst = Math.round(worst * 100) / 100
console.log(file)
console.log('  viewBox        ' + JSON.stringify(L.viewBox))
console.log('  width          ' + w + '   budget ' + LIMITS.WIDTH_BUDGET + ' at a ' + LIMITS.MIN_VIEWPORT_W + 'px viewport   ' + (w <= LIMITS.WIDTH_BUDGET ? 'PASS' : 'FAIL by ' + Math.round((w - LIMITS.WIDTH_BUDGET) * 100) / 100))
console.log('  height         ' + h + '   budget ' + LIMITS.HEIGHT_BUDGET + '   ' + (h <= LIMITS.HEIGHT_BUDGET ? 'PASS' : 'FAIL by ' + Math.round((h - LIMITS.HEIGHT_BUDGET) * 100) / 100))
console.log('  empty band     ' + worst + '   budget ' + LIMITS.MAX_EMPTY_BAND + '   ' + (worst <= LIMITS.MAX_EMPTY_BAND ? 'PASS' : 'FAIL by ' + Math.round((worst - LIMITS.MAX_EMPTY_BAND) * 100) / 100) + (at ? '   at y ' + at[0] + '..' + at[1] : ''))
const slabH = 10
const n = Math.ceil(h / slabH)
const occ = new Array(n).fill(0)
for (const [a, b] of spans) {
  const i0 = Math.max(0, Math.floor((a - oy) / slabH)), i1 = Math.min(n - 1, Math.floor((b - oy) / slabH))
  for (let i = i0; i <= i1; i++) occ[i]++
}
const empty = occ.filter((c) => c === 0).length
console.log('  empty slabs of ' + slabH + 'u  ' + empty + '/' + n + ' (' + (100 * empty / n).toFixed(1) + '%)')
