/* Throwaway: prove the two new --verify budgets can fail, by tightening them below what the
   chart measures. Restores the file afterwards. */
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const f = 'scripts/gen-workflow-map.mjs'
const orig = readFileSync(f, 'utf8')
const tryIt = (from, to, what) => {
  if (!orig.includes(from)) throw new Error('anchor not found: ' + what)
  writeFileSync(f, orig.replace(from, to))
  let out = ''
  try {
    out = execFileSync(process.execPath, ['scripts/gen-workflow-map.mjs', '--verify'], { encoding: 'utf8' })
  } catch (e) { out = (e.stdout || '') + (e.stderr || '') }
  const line = out.split('\n').find((l) => /FITS THE COLUMN|EMPTY BAND/.test(l))
  const summary = out.split('\n').filter((l) => /checks passed|check\(s\) FAILED/.test(l)).join(' ')
  console.log('with ' + what + ': ' + (line || '(no line)').trim() + '  >>> ' + summary.trim())
}
tryIt('WIDTH_BUDGET: 1130', 'WIDTH_BUDGET: 1120', 'WIDTH_BUDGET lowered to 1120')
tryIt('MAX_EMPTY_BAND: 48', 'MAX_EMPTY_BAND: 10', 'MAX_EMPTY_BAND lowered to 10')
writeFileSync(f, orig)
console.log('restored')
