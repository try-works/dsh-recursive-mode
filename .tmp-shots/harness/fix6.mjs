import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/gen-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const rep = (a, b) => {
  for (const av of [a, a.split('\n').join('\r\n')]) {
    if (c.includes(av)) { c = c.replace(av, av.includes('\r\n') ? b.split('\n').join('\r\n') : b); return }
  }
  throw new Error('NOT FOUND: ' + a.slice(0, 90))
}
rep(`The chart scrolls sideways; its own legend is at the bottom of the picture.`,
  `The whole graph is on this screen — twelve phases on two rows, every edge drawn between them, and the picture's own legend at the bottom.`)
writeFileSync(f, c)
console.log('lede updated')
