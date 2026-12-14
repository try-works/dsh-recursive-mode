import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/gen-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const rep = (a, b) => {
  for (const av of [a, a.split('\n').join('\r\n')]) {
    if (c.includes(av)) { c = c.replace(av, av.includes('\r\n') ? b.split('\n').join('\r\n') : b); return }
  }
  throw new Error('NOT FOUND: ' + a.slice(0, 70))
}
rep(`  putLabel('reopen → back to DRAFT, downstream receipts invalidated', round(RO_TOP + 4), round(GUTTER + 2), round(RO_DOWN - 8), true)`,
`  /* The reopen arc's own name, placed just LEFT of its drop — the same rule the REVISE loop's
     label follows. Searching from the gutter put it at the far left of the frame, 800 units from
     the violet stroke it names, which is a label that has to be traced rather than read. */
  const roLabel = 'reopen → back to DRAFT, downstream receipts invalidated'
  putLabel(roLabel, round(RO_TOP + 4), round(RO_DOWN - 8 - tw(roLabel, FS[CLS.s])), round(RO_DOWN - 8), true)`)
writeFileSync(f, c)
console.log('reopen label moved')
