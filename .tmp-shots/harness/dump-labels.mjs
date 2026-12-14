import { readFileSync } from 'node:fs'
const s = readFileSync(process.argv[2] || 'workflow-map/recursive-mode-workflow.html', 'utf8')
const raw = /data-diagram="overview"[^>]*data-layout="([^"]*)"/.exec(s)[1]
const L = JSON.parse(raw.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'"))
const labs = L.boxes.map((b) => String(b[5]))
const pats = [/^reopen (shelf|riser|drop)/, /^revise (shelf|riser|drop)/, /^(reopen|revise) head /, /^lane .+ -> .+$/,
  /^sequence link /, /^spine .+ -> .+$/, /^wildcard stub /, /^node /, /^human decision marker /, /^refusal band /,
  /^cross-run card: /, /^cross-run return/, /^decision diamond /, /^fan-in|^no upstream|^reads every/, /^lane arrow /, /^spine head /]
for (const p of pats) console.log(String(labs.filter((l) => p.test(l)).length).padStart(3) + '  ' + p.source)
console.log('--- labels matching reopen|revise|cross-run|wildcard|human|decision|refusal|sequence ---')
console.log(labs.filter((l) => /^(reopen|revise|cross-run|wildcard|human|decision|refusal|sequence)/.test(l)).join('\n'))
