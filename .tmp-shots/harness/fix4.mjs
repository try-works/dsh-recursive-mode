import { readFileSync, writeFileSync } from 'node:fs'
const f = 'scripts/gen-workflow-map.mjs'
let c = readFileSync(f, 'utf8')
const crlf = (c.match(/\r\n/g) || []).length, lf = (c.match(/\n/g) || []).length
console.log('EOL: CRLF ' + crlf + ' / LF ' + lf)
const variants = (s) => [s, s.split('\n').join('\r\n'), s.split('\r\n').join('\n')]
const rep = (a, b) => {
  for (const av of variants(a)) {
    if (c.includes(av)) {
      const bv = av.includes('\r\n') ? b.split('\n').join('\r\n') : b
      c = c.replace(av, bv)
      return
    }
  }
  throw new Error('NOT FOUND: ' + a.slice(0, 70))
}

rep(`  /** Is this candidate box free of everything reserved so far? A contained box is free by definition. */
  const fitsHere = (box) => api.boxes.every((o) => {
    const ix = Math.min(box.x + box.w, o.x + o.w) - Math.max(box.x, o.x)
    const iy = Math.min(box.y + box.h, o.y + o.h) - Math.max(box.y, o.y)
    if (ix <= 0.05 || iy <= 0.05) return true
    return box.x >= o.x && box.x + box.w <= o.x + o.w && box.y >= o.y && box.y + box.h <= o.y + o.h
  })`,
`  /**
   * Is this candidate box free of everything reserved so far? ⚠ NO CONTAINMENT EXEMPTION HERE,
   * and that is deliberately stricter than the engine's rule. The engine allows a box inside a box
   * — that is how a card holds its label — but a LABEL inside another LABEL is not a structure, it
   * is one name printed through another. A search that treated containment as free laid two lane
   * labels at the same point and every invariant stayed green, so the search is stricter than the
   * gate: a candidate must not touch anything at all.
   */
  const fitsHere = (box) => api.boxes.every((o) => {
    const ix = Math.min(box.x + box.w, o.x + o.w) - Math.max(box.x, o.x)
    const iy = Math.min(box.y + box.h, o.y + o.h) - Math.max(box.y, o.y)
    return ix <= 0.05 || iy <= 0.05
  })`)

rep(`  pending.push([short(L47.from), round(midY(0) + LINE_PAD + 1), round(X47 + 10)])`,
`  /* ⚠ THE STRAIGHT-DOWN LANE'S LABEL GOES ON THE LEVEL-1 ROW, not on level 0 with the other two.
     Three of these four edges leave 02-to-be-plan, so three of the four labels carry the same
     name; the level-0 row has room for one of them beside the level-2 lane's arrival stub and the
     level-1 row has room for the other. That is arithmetic on this canvas, not a preference. */
  pending.push([short(L47.from), round(midY(1) + LINE_PAD + 1), round(X47 + 10)])`)

writeFileSync(f, c)
console.log('two edits applied')
