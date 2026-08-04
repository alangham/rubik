/* Exhaustive audit of the top layer (stages 4-7).
   verify.js only checks the 20 authored cases. This asks the harder question:
   do those cases COVER every state a real solver reaches, and are the claims
   in the tips actually true? */
const CC = require('../src/cube-core.js');
const { Cube, invert } = CC;

const CROSS = "F R U R' U' F'";
const EDGE_CYCLE = "R U R' U R U2 R' U";
const CORNER_CYCLE = "U R U' L' U R' U' L";
const TWIST = "R' D' R D";

const ES = { UF: [0, 1, 1], UR: [1, 1, 0], UB: [0, 1, -1], UL: [-1, 1, 0] };
const CS = { UFR: [1, 1, 1], UFL: [-1, 1, 1], UBR: [1, 1, -1], UBL: [-1, 1, -1] };
const CW = { UFR: ['U', 'R', 'F'], UFL: ['U', 'F', 'L'], UBL: ['U', 'L', 'B'], UBR: ['U', 'B', 'R'] };
const ESLOTS = Object.keys(ES), CSLOTS = Object.keys(CS);

let problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); return ok; };

/* ---------- stage 4: which shapes does the cross algorithm produce? ---------- */
console.log('=== STAGE 4  yellow cross: shape transitions ===');

const shapeOf = c => ESLOTS.filter(s => c.stickerAt(ES[s], 'U') === 'Y').join('+') || 'DOT';
const nameShape = s => {
  if (s === 'DOT') return 'dot';
  if (s === 'UF+UR+UB+UL') return 'CROSS';
  const parts = s.split('+');
  if (parts.length !== 2) return s;
  const opposite = (parts[0] === 'UF' && parts[1] === 'UB') || (parts[0] === 'UR' && parts[1] === 'UL');
  return (opposite ? 'line ' : 'L ') + parts.join('/');
};

// BFS over {U, CROSS} from solved to find one real cube per shape
const seen = new Map();
{
  const q = [new Cube()];
  seen.set(shapeOf(q[0]), q[0]);
  let guard = 0;
  while (q.length && guard++ < 4000) {
    const cur = q.shift();
    for (const mv of ['U', CROSS]) {
      const nxt = cur.clone().apply(mv);
      const s = shapeOf(nxt);
      if (!seen.has(s)) { seen.set(s, nxt); q.push(nxt); }
    }
  }
}
check(seen.size === 8, `expected 8 legal top-edge shapes, found ${seen.size}`);

for (const [s, cube] of [...seen.entries()].sort()) {
  const after = shapeOf(cube.clone().apply(CROSS));
  console.log('  ' + nameShape(s).padEnd(16) + ' --CROSS-> ' + nameShape(after));
}

const trans = s => shapeOf(seen.get(s).clone().apply(CROSS));
console.log('\n  claims:');
const c1 = trans('UR+UL') === 'UF+UR+UB+UL';
console.log('   horizontal line (UR/UL) -> cross          : ' + c1);
check(c1, 'stage 4 c1: a horizontal line does not become the cross');
const c2 = nameShape(trans('UB+UL')).startsWith('line');
console.log('   L at back-left (UB/UL)  -> a line          : ' + c2 + '  (' + nameShape(trans('UB+UL')) + ')');
check(c2, 'stage 4 c2: the back-left L does not become a line');
const c3 = trans('DOT');
console.log('   dot                     -> ' + nameShape(c3).padEnd(14) + ' : ' + (nameShape(c3).startsWith('L ')));
check(nameShape(c3).startsWith('L '), 'stage 4 c3: a dot does not become an L');
const vert = trans('UF+UB');
console.log('   vertical line (UF/UB)   -> ' + nameShape(vert) + '   <- tip says this "undoes your work"');
const badL = ['UF+UR', 'UR+UB', 'UF+UL'].map(s => s + ' -> ' + nameShape(trans(s)));
console.log('   the other three L holds : ' + badL.join(' | '));
console.log('   tip claims a wrongly-held L gives a DOT: ' +
  ['UF+UR', 'UR+UB', 'UF+UL'].every(s => trans(s) === 'DOT'));

/* ---------- stages 5 and 6: does one algorithm cover every permutation? ---------- */
function permAudit(label, algEffect, nSlots, slots, tipText) {
  console.log('\n=== ' + label + ' ===');
  // state = array: state[i] = which piece (home index) sits in slot i
  const ident = [...Array(nSlots).keys()];
  const key = a => a.join('');
  const rot = a => { const r = a.slice(); const t = r.pop(); r.unshift(t); return r; };  // a U turn
  const apply = a => algEffect(a.slice());

  // BFS from solved over {U turn, algorithm}, counting ALGORITHM applications
  const cost = new Map([[key(ident), 0]]);
  let frontier = [ident];
  while (frontier.length) {
    const next = [];
    for (const st of frontier) {
      const c = cost.get(key(st));
      // U turns are free - they cost no algorithm
      let r = st, guard = 0;
      const ring = [];
      do { ring.push(r); r = rot(r); } while (key(r) !== key(st) && guard++ < 8);
      for (const v of ring) {
        if (!cost.has(key(v))) { cost.set(key(v), c); next.push(v); }
        const w = apply(v);
        if (!cost.has(key(w))) { cost.set(key(w), c + 1); next.push(w); }
      }
    }
    frontier = next;
  }
  const total = [1, 2, 6, 24][nSlots - 1];
  check(cost.size === total, `${label}: reached ${cost.size} of ${total} permutations`);
  const hist = {};
  for (const v of cost.values()) hist[v] = (hist[v] || 0) + 1;
  console.log('  permutations reached: ' + cost.size + ' of ' + total);
  console.log('  algorithm applications needed: ' +
    Object.keys(hist).sort().map(k => k + ' -> ' + hist[k] + ' states').join(',  '));
  console.log('  worst case: ' + Math.max(...cost.values()) + ' applications');
  console.log('  tip under test: ' + tipText);
  return cost;
}

// stage 5: the algorithm swaps the pieces sitting at UF and UL
const edgeCost = permAudit(
  'STAGE 5  top edges (algorithm swaps front and left)',
  a => { const t = a[0]; a[0] = a[3]; a[3] = t; return a; },
  4, ESLOTS,
  '"run the sequence from anywhere and you land in the one-swap case every time"');

// stage 6: the algorithm 3-cycles UFL -> UBL -> UBR -> UFL, leaving UFR alone
const cornerCost = permAudit(
  'STAGE 6  top corners (algorithm 3-cycles three of them)',
  a => { const [fr, fl, br, bl] = a; return [fr, br, bl, fl]; },
  4, CSLOTS,
  '"if no corner is in the right place, one pass will always put one there"');

/* ---------- stage 7: is the counting rule right? ---------- */
console.log('\n=== STAGE 7  corner twist counting rule ===');
const twistAt = (c, slot) => CW[slot].findIndex(f => c.stickerAt(CS[slot], f) === 'Y');
for (const rounds of [1, 2, 3, 4, 5, 6]) {
  const c = new Cube().apply(Array(rounds).fill(TWIST).join(' '));
  console.log('  (R\' D\' R D) x' + rounds + '  -> UFR twist becomes ' + twistAt(c, 'UFR') +
    ',  bottom layer intact: ' + [[1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1], [0, -1, 1], [1, -1, 0], [0, -1, -1], [-1, -1, 0]]
      .every(h => c.pieceSolved(h)));
}
// A corner showing twist t needs however many rounds return it to 0.
for (const t of [1, 2]) {
  let need = null;
  for (const rounds of [2, 4]) {
    const c = new Cube();
    // put UFR at twist t by running the trigger the other way, then fix it
    const back = t === 1 ? 4 : 2;
    c.apply(Array(back).fill(TWIST).join(' '));
    if (twistAt(c, 'UFR') !== t) continue;
    const fixed = c.clone().apply(Array(rounds).fill(TWIST).join(' '));
    if (twistAt(fixed, 'UFR') === 0) { need = rounds; break; }
  }
  const face = CW.UFR[t];
  console.log('  yellow on the ' + face + ' face (twist ' + t + ') needs ' + need + ' rounds');
  check(need !== null, 'stage 7: no round count fixes twist ' + t);
  if (t === 1) check(need === 2, 'stage 7 tip: yellow on the RIGHT should need 2 rounds, needs ' + need);
  if (t === 2) check(need === 4, 'stage 7 tip: yellow on the FRONT should need 4 rounds, needs ' + need);
}

/* ---------- stage prerequisites: does each stage start where the last ended? ---------- */
console.log('\n=== STAGE HAND-OFFS (what each stage assumes is already done) ===');
const Content = require('../src/content.js');
const startOf = cs => new Cube().apply(invert(Content.setupOf(cs)));
for (const row of Content.rows)
  for (const st of row.stages) {
    for (const cs of st.cases) {
      const s = startOf(cs);
      const ref = st.id + '/' + cs.id;
      if (st.n >= 5) {
        const crossMade = ESLOTS.every(k => s.stickerAt(ES[k], 'U') === 'Y');
        check(crossMade, `${ref}: stage ${st.n} starts without a finished yellow cross`);
      }
      if (st.n >= 6) {
        const edgesHome = ESLOTS.every(k => s.pieceSolved(ES[k]));
        check(edgesHome, `${ref}: stage ${st.n} starts with the top edges not yet lined up`);
      }
      if (st.n >= 7) {
        const cornersPositioned = CSLOTS.every(k => {
          const q = s.cubies.find(x => x.home.join() === CS[k].join());
          return q.pos.join() === q.home.join();
        });
        check(cornersPositioned, `${ref}: stage ${st.n} starts with corners not yet in position`);
      }
    }
  }
console.log('  every stage-5/6/7 case starts from a state its predecessor could have produced: ' +
  !problems.some(p => p.includes('starts')));

console.log('\n======================================================');
if (problems.length) { console.log('PROBLEMS:'); problems.forEach(p => console.log('  !! ' + p)); }
else console.log('no contradictions found');
process.exit(problems.length ? 1 : 0);
