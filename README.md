# Rubik's Cube — row by row

An interactive 3D tutorial that teaches the beginner layer-by-layer method, one row at a time.
Built for people who would rather scrub, step and loop than watch a video.

**Open [`index.html`](index.html) in any browser.** One file, no server,
no internet, no install — Three.js is inlined.

## What it teaches

Seven stages, grouped into the three rows you build:

| Row | Stage | Algorithms |
|---|---|---|
| **1 — bottom (white)** | 1. White cross | `F2`, `U' R' F R` |
| | 2. White corners | `R U R'`, `F' U' F`, `R U2 R' U' R U R'` |
| **2 — middle** | 3. Middle edges | right-hand insert `U R U' R' U' F' U F`, and its mirror |
| **3 — top (yellow)** | 4. Yellow cross | `F R U R' U' F'` |
| | 5. Line up the top edges | `R U R' U R U2 R' U` |
| | 6. Place the top corners | `U R U' L' U R' U' L` |
| | 7. Twist the top corners | `R' D' R D` |

Twenty cases in total. Each one is a drill: the cube starts in exactly the position the case
describes, and pressing play does what the case says.

Cases hand on to each other rather than each solving the whole cube. Two reasons:

- A piece stuck in its slot the wrong way round does not need its own long algorithm. It needs one
  general "get it out" step, after which you are in an ordinary case you already know.
- A stage should show exactly what it achieves and no more. Making the yellow cross does not line
  the edges up, place the corners or turn them upright — so the yellow-cross demo must not end on
  a solved cube, or it teaches the wrong lesson.

So nine of the twenty cases end by handing you on, with a **continue with →** link. The whole top
layer is one clickable chain: dot → L → line → one swap → one corner home → twist → solved. The
verifier checks each hand-off lands *exactly* on the next case's start position, comparing all 54
facelets, so the chain is real rather than approximate.

The cube is held **white on the bottom, yellow on top, green facing you** throughout — there is
no confusing mid-solve flip.

## Features

- **Pick any row, stage and case** from the left, and replay it as many times as you like.
- **Speed control**, 0.25× to 3×.
- **Rewinds itself.** When a case finishes it holds on the solved cube for a beat, then returns
  to the start, so Play is always ready to go again. Touch anything during that beat and it stays
  put.
- **The camera returns to the reading angle** whenever you press Play or go back to the start.
  You can spin the cube freely to look around, but a spun cube makes the notation lie — an `F`
  turn looks exactly like an `R` once the front face is on the right — so playback always starts
  from the angle the instructions are written for.
- **Step through move by move** with `←` / `→`, or click any move in the timeline to jump there.
- **Moves are grouped into chunks** with a label and a plain-English "why" for each — the
  narration under the cube changes as you go.
- **A–B loop** — set two points and repeat just that trigger until it sticks.
- **Highlighting** greys out every piece that does not matter yet. The pieces you are actually
  solving are full colour and glow.
- **Flat map** — an unfolded 2D net beside the cube, showing all six faces at once, kept in sync
  and greyed out the same way.
- **Free camera** — drag to orbit, scroll or pinch to zoom, plus one-click views (3/4 top,
  3/4 bottom, top, bottom, front). Row 1 starts underneath so you can watch the white face fill in.
- **Notation legend** (show/hide) with a small cube that loops the move you click.
- **Cheat sheet** — all seven stages on one page.
- **Auto-advance** plays straight through every case in order, hands-free.

Keys: `space` play/pause · `←` `→` step · `R` restart · `J`/`K` previous/next case ·
`1` `2` `3` pick a row · `M` highlight · `N` notation.

## On a phone

The layout reflows at 620px and works down to 320px wide:

- The row tabs, the toggles and the case list become **horizontal scrolling strips**, so picking
  a case never means scrolling past the cube.
- The instruction moves **above** the cube, so instruction → cube → controls sit together as one
  block that fits on screen at once.
- **Pinch to zoom, drag to spin.**
- The move timeline **wraps onto several lines** instead of scrolling sideways, so a 27-move
  sequence is visible all at once. (On desktop, where there is room, it still scrolls.)
- The redundant controls (move counter, previous/next case buttons) are dropped — the case strip
  and the highlighted move chip already say where you are — which keeps the controls to two rows.

`tools/mobile-preview.html` shows the built page side by side at 375px and 320px.

## How the content is generated

Every case is defined by its **algorithm**. The starting position is computed by running a
sequence backwards from a solved cube, so what you see is always a real, reachable position
rather than something hand-typed.

Two fields control that. `alg` is what plays; `setupFrom` is the sequence whose inverse produces
the start, and defaults to `alg` — which is what makes an ordinary case solve itself. They differ
for the chained cases, where `alg` is a prefix of `setupFrom`: playing the prefix necessarily
lands on the start position of the case built from the remaining suffix. That is why the chain
can be checked by comparing facelets rather than trusted.

The top-layer cases carry the work still outstanding after them in `setupFrom` for exactly this
reason. Derive every start from a solved cube and every stage ends solved, so stage 4 would
demonstrate the yellow cross on a cube that also had its edges lined up and its corners placed
and upright — three later stages' work, presented as if making the cross had done it.

Chunk labels say what a group of moves *does* ("empty the slot", "right-hand insert") rather than
repeating the notation, which the move tiles underneath already show.

The written descriptions were then read off the generated states with the tools below, not
written from memory — including which face each twisted corner shows its yellow on, and which
move in an eight-move insert is the one that actually places the piece.

## Repo layout

```
src/cube-core.js    logical 3x3x3 model (runs in node and the browser)
src/content.js      the tutorial: rows, stages, cases, narration, notation
src/app.js          Three.js viewer, playback engine, UI
src/styles.css      styling
src/index.html      template with injection markers
lib/three.min.js    Three.js r149 UMD build, inlined at build time
build.js            bundles the above into index.html
tools/smoke.js      cube-engine tests (group relations, move geometry)
tools/verify.js     checks all 20 cases: chunk arithmetic, solvability, layer integrity
tools/analyze.js    inspects what an algorithm does
tools/search.js     searches for algorithm variants matching a given case
tools/cases.js      per-case report used while writing the descriptions
tools/audit-top.js  exhaustive top-layer audit: shape transitions, permutation
                    groups, twist counting, stage hand-offs
tools/mobile-preview.html   the built page side by side at 375px and 320px
tools/serve.js      static server for previewing (node tools/serve.js, then localhost:5177)
```

## Rebuilding

```bash
node tools/smoke.js && node tools/verify.js && node tools/audit-top.js && node build.js
```

`verify.js` fails the build if any case's chunk lengths do not add up to its move count, if
playing a case does not solve its target pieces, if a chained case does not land exactly on the
start position it claims to (or the chain loops), if freeing a piece disturbs a finished layer,
or if a case's starting position quietly breaks a layer the user is supposed to have already
finished.

`audit-top.js` asks the harder question `verify.js` cannot: not "is each case self-consistent"
but "do the cases cover reality, and are the claims in the tips true?" It walks all eight legal
yellow-edge shapes and both 24-element permutation groups exhaustively, checks the corner-twist
counting rule against the cube rather than against memory, and asserts that each top-layer stage
starts from a state its predecessor could actually have produced. It caught a tip that was flatly
false, and the fact that a wrongly-held cross algorithm cycles dot → L → line → dot forever
without ever reaching a cross.

## Known scope of v1

Basic techniques only, as asked. It teaches the method, not your particular cube: there is no
colour scanner and no solver for an arbitrary scramble — each case is a self-contained drill.
Stage 1 (the white cross) is the one step that still needs judgement rather than an algorithm,
and the four cases cover the situations you will actually hit.

## License

Application code is licensed under the **GNU General Public License v3.0 or later** (`GPL-3.0-or-later`). See [LICENSE](LICENSE) for the full text.

`lib/three.min.js` (Three.js r149) is bundled under the MIT License (`Copyright 2010-2023 Three.js Authors`).
