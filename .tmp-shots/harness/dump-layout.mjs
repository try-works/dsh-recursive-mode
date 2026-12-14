/* Throwaway: dump every chart's viewBox + box stats from a generated page. */
import { readFileSync } from 'node:fs'
const file = process.argv[2] || 'workflow-map/recursive-mode-workflow.html'
const s = readFileSync(file, 'utf8')
const re = /data-diagram="([a-z0-9-]+)"[^>]*data-layout="([^"]*)"/g
let m
while ((m = re.exec(s)) !== null) {
  const L = JSON.parse(m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
  const [ox, oy, w, h] = L.viewBox
  const boxes = L.boxes.map(([kind, x, y, bw, bh, label]) => ({ kind, x, y, w: bw, h: bh, label }))
  // bounding box of drawn content
  const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y))
  const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h))
  const rows = new Map()
  for (const b of boxes) {
    const k = Math.round(b.y)
    const r = rows.get(k) || { y: k, n: 0, top: b.y, bot: b.y + b.h, kinds: new Set() }
    r.n++; r.top = Math.min(r.top, b.y); r.bot = Math.max(r.bot, b.y + b.h); r.kinds.add(b.kind)
    rows.set(k, r)
  }
  const sorted = [...rows.values()].sort((a, b) => a.top - b.top)
  // occupancy: which y-slabs hold ink
  const slabH = 10
  const nSlab = Math.ceil(h / slabH)
  const occ = new Array(nSlab).fill(0)
  for (const b of boxes) {
    const a = Math.max(0, Math.floor((b.y - oy) / slabH)), z = Math.min(nSlab - 1, Math.floor((b.y + b.h - oy) / slabH))
    for (let i = a; i <= z; i++) occ[i]++
  }
  let empty = 0
  const runs = []
  for (let i = 0; i < nSlab; i++) {
    if (occ[i] === 0) { empty++; if (runs.length && runs[runs.length - 1].end === i) runs[runs.length - 1].end = i + 1; else runs.push({ start: i, end: i + 1 }) }
  }
  console.log('=== chart ' + m[1] + ' viewBox=' + JSON.stringify(L.viewBox))
  console.log('  content bbox: x ' + x0 + '..' + x1 + '  y ' + y0 + '..' + y1 + '  (' + (x1 - x0) + ' x ' + (y1 - y0) + ')')
  console.log('  frame w/h: ' + w + ' x ' + h + '   boxes: ' + boxes.length)
  console.log('  empty vertical slabs of ' + slabH + 'u: ' + empty + '/' + nSlab + ' (' + (100 * empty / nSlab).toFixed(1) + '%)')
  console.log('  gaps: ' + runs.filter((r) => r.end - r.start >= 2).map((r) => (oy + r.start * slabH) + '..' + (oy + r.end * slabH) + ' (' + ((r.end - r.start) * slabH) + 'u)').join('  |  '))
  console.log('  top rows:')
  for (const r of sorted.slice(0, 6)) console.log('     y=' + r.top + '..' + r.bot + '  n=' + r.n + '  ' + [...r.kinds].join(','))
}
