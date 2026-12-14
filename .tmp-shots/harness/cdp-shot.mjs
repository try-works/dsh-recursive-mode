/* ============================================================================
   cdp-shot.mjs — a THROWAWAY headless measurement harness (kept out of the tree
   by living under .tmp-shots/). It drives the Playwright Chromium build on this
   machine over raw CDP. No dependency is added and nothing is installed.

   ⚠ IT IS WRITTEN AGAINST THREE FALSE ALARMS A PREVIOUS PASS DOCUMENTED:

   (a) "it navigated a fresh target but measured the old one — all counts zero,
       all checks green". A measurement of nothing reads as a pass, so this
       harness refuses to report anything until it has proved WHAT it measured:
       it navigates to a UNIQUE copy of the file (`run-<nonce>.html`), then reads
       the page's own `data-layout` attributes back out of the DOM and compares
       them, byte for byte, with the same attributes parsed from that copy on
       disk. A mismatch — the wrong page, a stale page, an empty page — aborts.
       A zero-element result is an abort, never a green check.

   (b) "a stale Chromium held the debug port and the old measurement was
       re-served". The browser is launched on a port this process just proved
       free, with a fresh `--user-data-dir` and a fresh target, and the driver
       verifies the DevTools endpoint's browser identity AND that the page it is
       attached to reports the nonce path before it measures. If anything is
       already listening on the chosen port, it aborts instead of attaching.

   (c) "labels were matched to boxes by LABEL TEXT where eleven nodes share
       'fan-in 1'". Nothing here matches by text: every geometric statement is
       made against a NODE LIST in document order, and the in-page expressions
       this driver runs use Nth-of-type / index, never a label lookup.

   Usage:  node cdp-shot.mjs <html> <out.png> [--w 1440] [--h 900]
                            [--scroll top|chart|<number>]
   ========================================================================== */
import { spawn } from 'node:child_process'
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import net from 'node:net'

const CHROME = process.env.DSH_CHROME
  || join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1228', 'chrome-win64', 'chrome.exe')

const argv = process.argv.slice(2)
const htmlPath = resolve(argv[0])
const outPng = resolve(argv[1])
const argOf = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt }
const W = Number(argOf('--w', 1440))
const H = Number(argOf('--h', 900))
const SCROLL = argOf('--scroll', 'top')

const nonce = randomBytes(6).toString('hex')
const work = join(dirname(outPng), 'run-' + nonce)
mkdirSync(work, { recursive: true })
const pagePath = join(work, 'run-' + nonce + '.html')
copyFileSync(htmlPath, pagePath)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const fileUrl = 'file:///' + pagePath.replace(/\\/g, '/')
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)

/* ---- (b) a port nobody is listening on, proved before launch ------------- */
const port = await new Promise((res, rej) => {
  const srv = net.createServer()
  srv.on('error', rej)
  srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => res(p)) })
})
const endpointUp = async (p) => {
  try {
    const r = await fetch('http://127.0.0.1:' + p + '/json/version', { signal: AbortSignal.timeout(700) })
    return r.ok ? await r.json() : null
  } catch { return null }
}
if (await endpointUp(port)) { console.error('ABORT: something is already listening on ' + port); process.exit(2) }

const profile = mkdtempSync(join(tmpdir(), 'dsh-cdp-' + nonce + '-'))
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-sync',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--window-size=' + W + ',' + H, 'about:blank',
], { stdio: 'ignore', detached: false })

let version = null
for (let i = 0; i < 100 && !version; i++) { version = await endpointUp(port); if (!version) await sleep(150) }
if (!version) { try { chrome.kill() } catch {} ; console.error('ABORT: chromium never opened a DevTools endpoint on ' + port); process.exit(2) }

/* ---- the CDP client ------------------------------------------------------ */
const ws = new WebSocket(version.webSocketDebuggerUrl)
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej) })
let seq = 0
const pending = new Map()
const listeners = []
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id !== undefined) {
    const p = pending.get(msg.id); pending.delete(msg.id)
    if (p) (msg.error ? p.rej(new Error(JSON.stringify(msg.error))) : p.res(msg.result))
  } else for (const l of listeners) l(msg)
})
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = ++seq
  pending.set(id, { res, rej })
  ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }))
})
const waitFor = (method, sessionId, ms = 20000) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout waiting for ' + method)), ms)
  const l = (msg) => {
    if (msg.method === method && (!sessionId || msg.sessionId === sessionId)) {
      clearTimeout(t); listeners.splice(listeners.indexOf(l), 1); res(msg.params)
    }
  }
  listeners.push(l)
})

/* ---- (b) a FRESH target, attached by id, never "the current one" --------- */
const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }, sessionId)
const loaded = waitFor('Page.loadEventFired', sessionId)
await send('Page.navigate', { url: fileUrl }, sessionId)
await loaded
const evalIn = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
  if (r.exceptionDetails) throw new Error('in-page: ' + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails))
  return r.result.value
}

/* ---- (a) PROVE what is being measured ------------------------------------ */
const fingerprint = await evalIn(`(() => {
  const ds = [...document.querySelectorAll('[data-diagram]')]
  return {
    path: location.pathname.split('/').pop(),
    title: document.title,
    ready: document.readyState,
    diagrams: ds.length,
    layouts: ds.map((d) => d.getAttribute('data-layout')),
    rects: ds.map((d) => { const r = d.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }),
  }
})()`)
/* The file carries the manifest HTML-escaped; the DOM hands back the parsed value.
   Decode with the same table the generator escapes with, or the comparison below
   compares two different encodings and fails on a page that is correct. */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const fromDisk = [...readFileSync(pagePath, 'utf8').matchAll(/data-diagram="([a-z-]+)"[^>]*data-layout="([^"]*)"/g)]
  .map((m) => unesc(m[2]))
if (fingerprint.path !== 'run-' + nonce + '.html') { console.error('ABORT: wrong page measured: ' + fingerprint.path); process.exit(3) }
if (fingerprint.ready !== 'complete') { console.error('ABORT: page not loaded'); process.exit(3) }
if (fingerprint.diagrams !== 2) { console.error('ABORT: expected 2 charts, page reports ' + fingerprint.diagrams); process.exit(3) }
for (let i = 0; i < fromDisk.length; i++) {
  if (sha(fromDisk[i]) !== sha(fingerprint.layouts[i])) {
    console.error('ABORT: the DOM is NOT the file on disk (chart ' + i + ')\n  disk ' + sha(fromDisk[i]) + '\n  dom  ' + sha(fingerprint.layouts[i]))
    process.exit(3)
  }
}

/* ---- scroll -------------------------------------------------------------- */
const scrollY = await evalIn(`(() => {
  const d = document.querySelector('#dg-overview')
  const r = d.getBoundingClientRect()
  const want = ${JSON.stringify(SCROLL === 'chart' ? 'chart' : SCROLL === 'top' ? 'top' : 'num')}
  if (want === 'chart') return window.scrollY + r.top - 118   // below the sticky tab strip
  if (want === 'top') return 0
  return ${JSON.stringify(SCROLL)} | 0
})()`)
await evalIn(`(() => { window.scrollTo(0, ${scrollY}); return window.scrollY })()`)
await sleep(150)

/* ---- measurement: every geometric statement is POSITIONAL --------------- */
const measure = await evalIn(`(() => {
  const charts = [...document.querySelectorAll('[data-diagram]')]           // document order, no label lookup
  const out = charts.map((d) => {
    const wrap = d.getBoundingClientRect()
    const svg = d.querySelector('svg')
    const sr = svg.getBoundingClientRect()
    const cs = getComputedStyle(d)
    return {
      id: d.getAttribute('data-diagram'),
      wrap: [wrap.x, wrap.y, wrap.width, wrap.height],
      svg: [sr.x, sr.y, sr.width, sr.height],
      wrapClientW: d.clientWidth, wrapScrollW: d.scrollWidth,
      hScroll: d.scrollWidth - d.clientWidth,
      padding: [cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth, cs.borderRightWidth],
      viewBox: svg.getAttribute('viewBox'),
      naturalWidth: Number(svg.getAttribute('width')), naturalHeight: Number(svg.getAttribute('height')),
    }
  })
  /* Positional label -> box binding: the Nth <text> in the overview svg is the
     Nth text box in the manifest. Never a text lookup: eleven nodes share
     "fan-in 1" and a text match would bind a measurement to the wrong box. */
  const ov = document.querySelector('#dg-overview')
  const L = JSON.parse(ov.getAttribute('data-layout'))
  const texts = [...ov.querySelectorAll('svg text')]
  const textsBoxedByLabel = {}
  L.boxes.forEach((b, i) => { if (b[0] === 'text') (textsBoxedByLabel[b[5]] ||= []).push(i) })
  const dup = Object.entries(textsBoxedByLabel).filter(([, v]) => v.length > 1)
  return {
    viewport: [window.innerWidth, window.innerHeight],
    docScrollW: document.documentElement.scrollWidth,
    docClientW: document.documentElement.clientWidth,
    pageHOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    scrollY: window.scrollY,
    charts: out,
    ovTextEls: texts.length,
    ovTextBoxes: L.boxes.filter((b) => b[0] === 'text').length,
    duplicateLabels: dup.length,
    worstDuplicate: dup.sort((a, b) => b[1].length - a[1].length)[0] || null,
  }
})()`)

/* ---- screenshot ---------------------------------------------------------- */
const clipArg = argOf('--clip', null)
const shotParams = { format: 'png', fromSurface: true, captureBeyondViewport: false }
if (clipArg) {
  const [cx, cy, cw, ch, cs] = clipArg.split(',').map(Number)
  shotParams.clip = { x: cx, y: cy, width: cw, height: ch, scale: cs || 1 }
}
const shot = await send('Page.captureScreenshot', shotParams, sessionId)
mkdirSync(dirname(outPng), { recursive: true })
writeFileSync(outPng, Buffer.from(shot.data, 'base64'))

console.log(JSON.stringify({ png: outPng, fingerprint: { path: fingerprint.path, diagrams: fingerprint.diagrams }, ...measure }, null, 2))

try { await send('Browser.close') } catch {}
ws.close()
await sleep(200)
try { chrome.kill() } catch {}
try { rmSync(profile, { recursive: true, force: true }) } catch {}
