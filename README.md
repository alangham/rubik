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

Most cases finish the job. Six of them deliberately do not — a piece stuck in its slot the wrong
way round does not need its own long algorithm, it needs one general "get it out" step, after
which you are in an ordinary case you already know. Those cases play the general step and then
hand you on, with a **continue with →** link. The verifier checks that they land *exactly* on
that other case's start position, so the chain is real rather than approximate.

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
only for the six chained cases, where `alg` is a prefix of `setupFrom`: playing the prefix
necessarily lands on the start position of the case built from the remaining suffix. That is why
the chain can be checked by comparing facelets rather than trusted.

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
tools/mobile-preview.html   the built page side by side at 375px and 320px
tools/serve.js      static server for previewing (node tools/serve.js, then localhost:5177)
```

## Rebuilding

```bash
node tools/smoke.js && node tools/verify.js && node build.js
```

`verify.js` fails the build if any case's chunk lengths do not add up to its move count, if
playing a case does not solve its target pieces, if a chained case does not land exactly on the
start position it claims to (or the chain loops), if freeing a piece disturbs a finished layer,
or if a case's starting position quietly breaks a layer the user is supposed to have already
finished.

## Known scope of v1

Basic techniques only, as asked. It teaches the method, not your particular cube: there is no
colour scanner and no solver for an arbitrary scramble — each case is a self-contained drill.
Stage 1 (the white cross) is the one step that still needs judgement rather than an algorithm,
and the four cases cover the situations you will actually hit.
