# Spec — Scientific Calculator, rendered with three.js

Status: DRAFT v0.1 · Owner: TBD · Created: 2026-10-13

A browser-based scientific calculator whose instrument face (keypad, display panel,
indicators) is rendered with three.js/WebGL, and whose arithmetic is a pure,
independently testable TypeScript core with no rendering dependency.

---

## 1. Purpose

Deliver a scientific calculator that is:

1. **Correct** — evaluable against published reference values, with a stated number
   model and a stated error bound, not "it looks right".
2. **Accessible** — fully operable by keyboard and screen reader, WCAG 2.2 AA.
3. **Honest about 3D** — three.js is used because it buys a physical instrument
   face (depth, lighting, key travel, an emissive display panel), not as decoration
   bolted onto a text field.
4. **Degradable** — a complete, usable calculator exists when WebGL is absent, lost,
   or reduced to a static image.

### Non-goals (v1)

- Symbolic algebra, CAS, equation solving, calculus (∫/Σ are v2 candidates).
- Graphs/plotting (a separate surface; different renderer budget).
- RPN entry mode (see §12 open questions — this is the user's call, not assumed).
- Unit conversion, physical-constant library, matrix/vector arithmetic.
- Native/mobile app packaging; arbitrary-precision decimal arithmetic as the
  compute model.
- Persistence beyond `localStorage`.

---

## 2. The central architectural decision

> **One keypad definition, two consumers. The math core knows nothing about three.js,
> the DOM, or the browser.**

```
keypad/definitions.ts ──┬──> ui/DomKeypad  (real <button>s, ARIA grid)   ← accessibility + input truth
                        └──> render/Keypad3D (three.js meshes)           ← visual truth

core/ (pure)  <──  input/ (state machine)  <──  platform/action-bus  <── either consumer
```

Rationale: every hard requirement here (precision, accessibility, testability,
fallback) is easier to satisfy when arithmetic and editing are pure functions and
the renderer is a viewer of their state. The alternative — logic living in event
handlers that manipulate meshes — makes all four requirements untestable.

**Invariant I1 (the fallback invariant):** with the canvas element removed from the
DOM, every function remains reachable and every result remains correct. A test
enforces this by running the full function sweep with `render/` stubbed out.

**Invariant I2 (single source of layout):** the DOM keypad and the 3D keypad are
generated from the same `KeypadDefinition`. A test asserts that the number and
order of focusable DOM keys equals the number and order of rendered key meshes.

---

## 3. Repository layout

```
.
├─ src/
│  ├─ core/                    # pure, zero-dependency, zero-DOM
│  │  ├─ number.ts             # number model, formatting rules, base conversion
│  │  ├─ lexer.ts              # string -> Token[]
│  │  ├─ parser.ts             # Token[] -> Expr (Pratt / precedence climbing)
│  │  ├─ evaluator.ts          # Expr + EvalContext -> Result
│  │  ├─ functions.ts          # trig/log/exp/factorial/combinatorics, angle modes
│  │  ├─ errors.ts             # CalcError taxonomy (§7)
│  │  └─ format.ts             # Result -> display string per DisplayMode
│  ├─ input/
│  │  ├─ editor.ts             # token list + caret state machine (§6)
│  │  ├─ actions.ts            # KeyAction union
│  │  └─ session.ts            # binds editor + core + history + memory
│  ├─ keypad/
│  │  ├─ definitions.ts        # the KeypadDefinition (rows/cols/spans/layers)
│  │  └─ layout.ts             # definition -> {x,y,w,h} rect table (hits and DOM)
│  ├─ render/
│  │  ├─ scene.ts              # renderer, camera, lights, resize, disposal
│  │  ├─ keypad3d.ts           # key meshes + press/travel animation
│  │  ├─ display3d.ts          # emissive display panel, SDF text
│  │  ├─ raycaster-input.ts    # optional opt-in input path (§8.3)
│  │  ├─ animate.ts            # on-demand render loop, tween engine (§8.4)
│  │  └─ resources.ts          # geometry/material/texture registry + dispose
│  ├─ ui/
│  │  ├─ DomKeypad.tsx         # ARIA grid of buttons over the canvas
│  │  ├─ Announcer.tsx         # aria-live regions (expression / errors)
│  │  ├─ settings.tsx          # angle mode, digits, theme, reduced motion
│  │  └─ fallback.css          # makes the DOM keypad a complete 2D calculator
│  ├─ platform/
│  │  ├─ action-bus.ts         # KeyAction -> session, the only write path
│  │  ├─ capability.ts         # WebGL detect, context loss/restore
│  │  └─ storage.ts            # versioned localStorage schema
│  ├─ app.tsx                  # composition root
│  └─ main.tsx
├─ shared/
│  └─ fixtures/                # committed golden vectors (§10.2)
├─ tools/
│  └─ gen-golden.py            # mpmath oracle that regenerates shared/fixtures
├─ tests/
│  ├─ unit/                    # core, input, keypad (vitest)
│  └─ e2e/                     # Playwright: a11y, keyboard, visual, fallback
└─ docs/
```

Stack: Vite + TypeScript (`strict`, `noUncheckedIndexedAccess`) + Vitest +
Playwright. No React required — recommended only if the app shell grows; the DOM
keypad is plain DOM-friendly either way. Decide at M0 (see §12).

---

## 4. Number model (decided, with rationale)

**Decision: IEEE-754 `float64` compute model + decimal-aware display formatting.**

| Aspect | Rule |
|---|---|
| Integer exactness | Exact for integers and integer results in ±2^53 |
| `+ − × ÷` | Correctly rounded (hardware) |
| `√` | Correctly rounded |
| Transcendentals (`sin cos tan ln log eˣ xʸ`) | ≤ 2 ULP from the correctly-rounded result, verified against golden vectors |
| `1/0`, `0/0`, `√−1` | `Math Error` / `Domain Error` — **never** `Infinity`/`NaN` in the display (matches physical instruments) |
| Display rounding | Result is rounded to the `DIGITS` setting (default 10 significant digits) before display |
| `0.1 + 0.2` | Displays `0.3` — a consequence of display rounding, and a required test case |
| Number of internal digits | Full float64 internally; `DIGITS` affects display and history records, never intermediate math |

Alternatives considered:

- **`decimal.js` everywhere** — rejected: 10–100× slower per operation, breaks
  `Math`-based transcendental accuracy guarantees unless every function is
  reimplemented, and contradicts the "instant keystroke" latency budget. Retained
  as the *test oracle*, not the runtime.
- **BigInt rationals** — rejected: cannot represent π, e, or any transcendental;
  would fragment the evaluator into two numeric types.
- **BCD emulation of a physical calculator (10–15 digits)** — rejected: strictly
  worse accuracy than float64 while costing a bespoke arithmetic layer.

The one honesty obligation this creates: the spec must publish the accuracy claim
(above) and the golden-vector suite must actually hold it. §10.2 does.

### Display modes

`NORM1`, `NORM2`, `FIX n` (n = 0..9), `SCI n`. Notation per mode is standard
(exponent form when |x| ≥ 10^10 or 0 < |x| < 10^-9 in `NORM`). `ENG` notation
(exponent forced to a multiple of 3) and `×10ⁿ` display style are included.

### Base modes

`DEC`, `HEX`, `OCT`, `BIN` with a **32-bit signed** word size (configurable
constant, default 32). Operators `AND OR XOR NOT XNOR`, shifts `<< >>`, and
two's-complement negatives. This word size is a decision, not an implementation
detail — it determines every visible result in base mode and must be documented in
the UI help.

### Angle modes

`DEG`, `RAD`, `GRA` (gradians) affect trigonometric functions and their inverses
only, never their inputs' parsing. Rounding at quadrant boundaries
(`sin 180° = 0`, not `1.2e-16`) is required: implement the standard fixup
documented in `core/functions.ts` and cover it with golden vectors.

---

## 5. Grammar

Operators, highest precedence first. `␣` marks implicit forms.

| # | Form | Associativity | Notes |
|---|---|---|---|
| 1 | `( )`, function application `sin(...)` | — | Unmatched `(` in a submitted expression is auto-closed per §6.4 |
| 2 | postfix `!`, `%`, `°` | left | `50%` = `0.5`; `200 × 10%` = `20` (percentage semantics stated in help) |
| 3 | `^`, `xʸ`, `␣π` superscript | right | Binds tighter than unary minus: `−2² = −4` |
| 4 | implicit multiply `2π`, `3(4+5)`, `2sin30` | left, **same precedence as `×`** | Documented: `1/2π = π/2`, **not** `1/(2π)` |
| 5 | unary `−`, `+` | right | Lower than `^`, higher than `× ÷` |
| 6 | `×`, `÷`, `mod`, `␣` | left | |
| 7 | `+`, `−` | left | |
| 8 | `nPr`, `nCr`, `and`, `or`, `xor` | left | Lowest; also `STO`/`=` store |

Rejected alternatives: **shunting-yard → RPN** (loses source spans needed for
caret placement and error underlining; the AST is required by §9's pretty
display), **`eval`/`new Function`** (unsafe, no implicit multiplication, no error
taxonomy), **a grammar generator** (PEG/ANTLR — build-time weight for a
60-token grammar).

Guards: expression length ≤ 512 tokens, nesting depth ≤ 64, `!` operand ≤ 170
(beyond that, `Math Error` rather than `Infinity`).

---

## 6. Input model

### 6.1 Editor state

```ts
type Editor = {
  tokens: readonly Token[];   // structured, never a raw string
  caret: number;              // insertion index: caret === n means "before tokens[n]"
  layer: 'primary' | 'second' | 'hyp' | 'second+hyp';
  history: readonly HistoryEntry[];
  memory: { m: number; ans: number };
};
```

**Decision: the editor stores tokens, not a string.** Rationale: every editing
rule below (backspace over a function name, inserting inside a fraction, caret
movement that skips a whole function name) is a token operation, and a string
model forces re-lexing on every keystroke and makes caret math error-prone.

### 6.2 Required behaviours

- Digits/operators insert at the caret; caret advances by one.
- `DEL` removes the token **before** the caret; `DEL` on a function token removes
  the whole token (one action = one visible change).
- `CLEAR` clears all; there is no ambiguous "AC vs C" — one key, documented.
- `◀ ▶` move the caret; `▲ ▼` recall history (with the current edit pushed to a
  redo stack so `▼` past the end restores it).
- Caret position is rendered (a blinking block on the 3D display panel and a
  `::before`-free text node in the DOM mirror).
- Undo/redo: a bounded (100) stack of `{tokens, caret}` snapshots taken per
  user action, not per render.
- `2nd`/`HYP` layers change what a key *dispatches*, never what it *is*. Layer
  auto-cancels after one key (setting: sticky or single-shot).

### 6.3 Insertion rules (the subtleties, stated so they can be tested)

| Situation | Rule |
|---|---|
| Digit typed after `)` or after a constant | Insert implicit multiply first |
| `)` typed | Insert, then move caret past all closing parens? **No** — caret stays adjacent; auto-close happens only on `=` |
| `sqrt` typed with no paren | Insert `√(` and place caret inside |
| `sin` typed when `hyp` layer active | Inserts `sinh(` |
| Binary operator typed at caret after another operator | Replace the previous operator |

### 6.4 Evaluation trigger

`=` parses and evaluates the token list. Unterminated `(` are closed implicitly
for evaluation; unterminated function arguments are a `Syntax Error`. On success
the result is pushed to history, `Ans` is set, and a short "=" animation plays
(the expression slides up into history).

---

## 7. Error taxonomy

| Code | Trigger | Display | Announced |
|---|---|---|---|
| `SyntaxError` | Bad token sequence, unmatched `)`, empty argument | `Syntax ERROR` | assertive |
| `DomainError` | `√−1`, `log(0)`, `asin(2)`, `!` of a negative non-integer | `Math ERROR` | assertive |
| `DivisionByZero` | `/0` | `Math ERROR` | assertive |
| `Overflow` | Result exceeds float64, or `!` beyond guard | `Math ERROR` | assertive |
| `TooComplex` | Token count / nesting / evaluation step cap exceeded | `Expression too long` | assertive |
| `BadBase` | Digit invalid in current base | `Math ERROR` at the offending token | assertive |
| `FormatError` | Result not representable in the current display mode | `Math ERROR` | assertive |

Errors never throw into the render layer. `Result = { ok: true; value: number; display: string } | { ok: false; error: CalcError }`.

---

## 8. Rendering (three.js)

### 8.1 Scene

- **Orthographic camera.** A calculator is a flat legible instrument; perspective
  distortion costs label legibility and makes DOM/canvas rect alignment
  projective rather than affine. A subtle ≤6° ambient tilt provides depth cues
  without distortion. (A `?mode=orbit` perspective showcase is optional and
  code-split; it is not the product.)
- **Layout:** orthographic frustum sized to a fixed design resolution
  (e.g. 900 × 1400 units), letterboxed to the viewport via a `fit` function; the
  DOM overlay uses the identical transform, so rects match by construction.
- **Lighting:** one key directional light + ambient/hemisphere fill, no shadows in
  v1 (shadow maps on a flat instrument buy nothing and cost a render pass).
  Decision revisited only if the instrument gains real elevation.
- **Materials:** `MeshStandardMaterial` for key bodies; the display panel uses an
  emissive material so it reads as a lit LCD. **Text is not geometry.**
- **Text:** `troika-three-text` (SDF) for key labels, expression line, and result.
  Rationale: crisp at any zoom, no atlas management, and the result string changes
  on every keystroke — a per-label `CanvasTexture` would churn GPU uploads.
  Alternative considered: a hand-rolled MSDF atlas (rejected: large maintenance
  cost for a fixed glyph set already solved upstream).

### 8.2 Keys

- One shared rounded-box geometry; one mesh per key (**~50 draw calls** — within
  budget at this scale). Instancing is the documented escalation if profiling
  says otherwise; it is *not* premature-optimised into v1 because per-key press
  animation and per-key labels complicate instanced color/text updates.
- Key face colour, legend text, and layer (primary/secondary labels) come from
  `KeypadDefinition`. Secondary legends are dimmer and become primary when the
  layer is active.
- Press animation: key translates toward the panel ~2.5 units and back over
  ~120 ms with a critically damped easing. No bounce on a precision instrument.
- Hover (pointer) and focus (keyboard) produce a lighter key face plus a DOM
  focus ring drawn by CSS over the canvas.

### 8.3 Input paths

**Primary: the DOM keypad.** Real `<button>` elements, positioned exactly over the
rendered keys (opacity 0, still hit-testable and still in the accessibility tree),
inside a `role="grid"`. This yields free accessibility, focus management, hover,
pointer/pen/touch, and correct hit-testing.

**Secondary: raycasting** (`?input=raycast` and the no-DOM fallback path). Implemented
as an invisible pick plane at the keypad's z, tested against a flat rect table
from `keypad/layout.ts` — **not** against key meshes, so it stays correct while
keys animate and costs O(1) per event.

Both paths dispatch the same `KeyAction` through `platform/action-bus.ts`. The
renderer never mutates app state directly.

### 8.4 Render loop

- `renderer.setAnimationLoop` with **on-demand rendering**: a frame is drawn only
  when an animation is active or state changed (`invalidate()`). Idle cost must be
  zero frames — asserted by a render counter in tests.
- No allocation inside the frame callback (no `new Vector3`, no array literals, no
  closure creation). A dev-mode allocation guard fails the test suite on violation.
- `devicePixelRatio` capped at 2. Resize via `ResizeObserver`, debounced to one
  update per animation frame.

### 8.5 Performance budget

| Metric | Budget |
|---|---|
| Key-press → visible change (p95, mid-tier laptop) | ≤ 8 ms main-thread |
| Steady-state CPU per rendered frame | ≤ 2 ms |
| Idle rendered frames | 0 |
| Draw calls / triangles / textures | ≤ 120 / ≤ 60k / ≤ 8 |
| GPU memory | ≤ 32 MB |
| Initial JS (gzip), calculator only | ≤ 300 KB (three.js ≈ 160 KB of this) |
| First interaction on "Slow 4G" profile | ≤ 2.5 s |
| Lighthouse performance (desktop) | ≥ 90 |

---

## 9. The display panel

Content, top to bottom, on the emissive panel:

1. **Expression line** — token run with a visible caret, horizontally scrolled to
   keep the caret in view.
2. **Pretty form** — the parsed AST re-typeset in 2D convention (fraction bars,
   raised exponents, `√` with an overbar). Optional toggle; if the expression does
   not parse, this strip shows the error position instead.
3. **Result** — right-aligned, largest type on the panel.
4. **Indicators** — `DEG RAD GRA`, `HEX OCT BIN`, `M`, `2nd`, `HYP`, `FIX/SCI`,
   and a low-battery-free status area reserved for future use.

Text content of the panel is mirrored 1:1 into the DOM announcer (§11).

---

## 10. Verification

### 10.1 Layers

| Layer | Tool | What it proves |
|---|---|---|
| `core/` | Vitest + fast-check | Arithmetic correctness, parse/eval robustness, error taxonomy |
| `input/` | Vitest, table-driven | Keystroke sequences → `{tokens, caret}`; every rule in §6.3 |
| `keypad/` | Vitest | Layout rects: no overlap, within bounds, DOM order == render order (I2) |
| `render/` | Vitest + Playwright | Resource disposal, no per-frame allocation, on-demand frames, context-loss recovery |
| `ui/` | Playwright + axe-core | I1 (fallback), keyboard-only completion, ARIA names, live regions, forced colours, reduced motion |
| Visual | Playwright screenshots | Regression of the instrument face; pinned Chrome, software GL, toleranced diff |

### 10.2 Golden vectors (the accuracy contract)

`tools/gen-golden.py` uses an arbitrary-precision oracle (`mpmath` + `decimal`) to
produce `shared/fixtures/golden.json`: ~300 records of
`{ expression, angleMode, base, digits, expectedDisplay, ulpTolerance }`.

- The generator is committed and rerunnable; the fixture is reviewed when it changes.
- The suite asserts displayed strings exactly, and the underlying float within the
  stated ULP bound.
- Mandatory cases include: `sin 180°`, `0.1 + 0.2`, `1/3 × 3`, `2^53 + 1`,
  `−2²`, `1/2π`, `170!`, `100!`, `ln(e)`, `log(1000)`, `√2²`, `tan 90°` (→ Math
  Error), base conversions at the 32-bit boundaries, and `%` semantics.

### 10.3 Definition of Done (global)

- `pnpm typecheck && pnpm test && pnpm e2e` green on a clean clone, unattended.
- Zero `any` in `src/`; `core/` imports nothing from `render/`, `ui/`, or `three`.
  (Enforced by a dependency-cruiser rule, not by convention.)
- I1 and I2 have tests that fail if the invariant is broken.
- The accuracy table in §4 is reproduced by the committed fixture, not asserted in prose only.

---

## 11. Accessibility (WCAG 2.2 AA — acceptance criteria)

| # | Criterion | Test |
|---|---|---|
| A1 | Every function reachable by keyboard alone; no focus trap | Playwright: complete the §10.2 sweep with keyboard only |
| A2 | Canvas is `aria-hidden="true"`; all semantics live in DOM | axe-core: no canvas-derived violations |
| A3 | Each key button's accessible name equals its visible label (+ layer label when shifted) | Asserted per key against `KeypadDefinition` |
| A4 | Expression changes announce via `aria-live="polite"`; errors via `aria-live="assertive"`; announcements are debounced and never repeat the same string twice in a row | Playwright + DOM assertions |
| A5 | Keyboard focus is always visible against the WebGL background | Forced-colours and default runs; focus-ring contrast measured |
| A6 | Contrast of rendered key legend vs key face ≥ 4.5:1, measured **from a screenshot** (web content is not inspectable by axe) | Pixel sampling at label bounding boxes |
| A7 | `prefers-reduced-motion: reduce` removes ambient sway, spring travel, and the "=" transition; state changes become instantaneous | Emulated media, screenshot equality across a key press |
| A8 | No information conveyed by colour alone (indicators carry text glyphs) | Manual checklist + axe |
| A9 | Hit targets ≥ 44 × 44 CSS px at the default viewport | Layout rect assertions |
| A10 | Works at 200% browser zoom and with the OS text-size increase | Playwright at 2× device scale + 200% zoom |

---

## 12. Risks and open questions

### Risks

| Risk | Mitigation |
|---|---|
| Headless CI WebGL is flaky | Software GL (`--use-gl=swiftshader`/ANGLE) + toleranced visual diffs; the *behavioural* suite never needs GL (I1) |
| SDF text dependency churn | Pin the version; isolate behind `render/text.ts` so a swap is one file |
| Scope creep into a CAS | v1 grammar is closed (§5); new functions require a spec amendment + golden vectors |
| `DIGITS`/rounding disagreements with physical calculators | Golden vectors define the behaviour; the help panel states the model |
| Bundle size from three.js | Code-split the orbit showcase; tree-shake via named imports; budget asserted in CI |

### Open questions — need the user's decision before M0

1. **Lineage / layout:** TI-30X-style, Casio `fx-991`-style (natural display,
   more keys), or a custom 5×8 grid? This determines the total key count and
   therefore whether the 8.2 draw-call budget holds.
2. **RPN:** in scope as an entry mode, or explicitly out? (Spec currently says out.)
3. **Number model:** accept float64 + display rounding, or is arbitrary precision a
   requirement? This is the single most expensive decision to reverse later.
4. **Framework:** plain DOM vs React for the shell. Recommendation: plain DOM for
   v1 (smaller surface, no reconciler in the input path).
5. **Target:** browser-only, or must it also run offline/PWA and on touch-first mobile?
6. **Sound:** tactile click on key press (with a mute default)? Affects the
   reduced-motion/announcement matrix.
7. **Persisted state:** should history, memory, and settings survive reload?
   (Spec assumes yes, versioned schema.)

---

## 13. Milestones

| # | Deliverable | Demo | Exit criteria |
|---|---|---|---|
| **M0** | Repo skeleton, toolchain, §12 decisions closed, `three`/text versions pinned | `pnpm dev` renders an empty calibrated scene + DOM grid | Typecheck + lint + one smoke test green; layout rects match DOM and render |
| **M1** | `core/` complete: lexer, parser, evaluator, functions, errors, formatting | `pnpm test` green | 100% branch coverage on `core/`; golden vectors (§10.2) passing within ULP bounds |
| **M2** | `input/` editor + session, DOM keypad, announcer | Keyboard-only full function sweep | I1 test green; A1–A4 green; every §6.3 insertion rule has a test |
| **M3** | 3D keypad, display panel, press animation, on-demand loop | Visual demo of the instrument | §8.5 budgets measured and met; no per-frame allocations; disposal test green |
| **M4** | Polish: pretty display, settings, history UI, base modes, reduced motion, fallback styling | Side-by-side with a physical calculator | A5–A10 green; accuracy table reproduced; visual regression baseline accepted |
| **M5** | Hardening: context loss, storage schema, error telemetry-free diagnostics, docs | — | Clean-clone unattended run green; §10.3 satisfied |

---

## 14. Appendix — core interfaces

```ts
// core/errors.ts
export type CalcErrorCode =
  | 'SyntaxError' | 'DomainError' | 'DivisionByZero' | 'Overflow'
  | 'TooComplex' | 'BadBase' | 'FormatError';
export type CalcError = { code: CalcErrorCode; message: string; span?: [number, number] };
export type Result =
  | { ok: true;  value: number; display: string }
  | { ok: false; error: CalcError };

// core/parser.ts
export type Expr =
  | { kind: 'number';   value: number }
  | { kind: 'constant'; name: 'pi' | 'e' | 'ans' | 'm' }
  | { kind: 'unary';    op: '+' | '-'; operand: Expr }
  | { kind: 'binary';   op: BinaryOp; left: Expr; right: Expr }
  | { kind: 'postfix';  op: '!' | '%' | 'deg'; operand: Expr }
  | { kind: 'call';     fn: string; args: Expr[]; span: [number, number] };
export function parse(tokens: readonly Token[]): { ok: true; expr: Expr } | { ok: false; error: CalcError };

// core/evaluator.ts
export type EvalContext = {
  angleMode: 'DEG' | 'RAD' | 'GRA';
  base: 'DEC' | 'HEX' | 'OCT' | 'BIN';
  wordSize: 32 | 64;
  display: { mode: 'NORM1' | 'NORM2' | 'ENG' | 'FIX' | 'SCI'; digits: number };
  ans: number; m: number;
};
export function evaluate(expr: Expr, ctx: EvalContext): Result;

// keypad/definitions.ts
export type KeyDef = {
  id: string; row: number; col: number; rowSpan?: number; colSpan?: number;
  legend: string; secondLegend?: string;
  action: KeyAction;              // primary
  secondAction?: KeyAction;       // dispatched when the 2nd layer is active
  aria?: string;                  // overrides legend for the accessible name
  kind: 'digit' | 'operator' | 'function' | 'control' | 'memory';
};
export type KeypadDefinition = { cols: number; rows: number; keys: readonly KeyDef[] };

// input/actions.ts
export type KeyAction =
  | { type: 'insert'; token: Token }
  | { type: 'delete' }
  | { type: 'clear' }
  | { type: 'move'; by: number }
  | { type: 'history'; direction: -1 | 1 }
  | { type: 'layer'; layer: 'second' | 'hyp'; on: boolean }
  | { type: 'evaluate' }
  | { type: 'memory'; op: 'M+' | 'M-' | 'MR' | 'MC' }
  | { type: 'store'; name: 'm' | 'ans' }
  | { type: 'mode'; angleMode?: 'DEG' | 'RAD' | 'GRA'; base?: 'DEC' | 'HEX' | 'OCT' | 'BIN' }
  | { type: 'undo' } | { type: 'redo' };
```

**Dependency rule (enforced in CI):**

```
core      -> (nothing)
input     -> core
keypad    -> (nothing)
render    -> keypad, three
ui        -> keypad, input
platform  -> input, core
app       -> everything
```
