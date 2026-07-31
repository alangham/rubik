/* Inspect what an algorithm does, and what state its inverse-setup produces.
   Used to write accurate, verified case descriptions for the tutorial. */
const C = require('../src/cube-core.js');
const { Cube, invert, kind, FACE_COLOR, COLOR_NAME, DIR_VEC, FACE_ORDER } = C;

const slotName = pos => FACE_ORDER.filter(f => {
  const v = DIR_VEC[f];
  return (v[0] && pos[0] === v[0]) || (v[1] && pos[1] === v[1]) || (v[2] && pos[2] === v[2]);
}).join('');

const pieceName = home => FACE_ORDER.filter(f => {
  const v = DIR_VEC[f];
  return (v[0] && home[0] === v[0]) || (v[1] && home[1] === v[1]) || (v[2] && home[2] === v[2]);
}).map(f => COLOR_NAME[FACE_COLOR[f]]).join('-');

function describePiece(cube, home) {
  const q = cube.cubies.find(c => c.home.join() === home.join());
  const facing = [];
  for (const f of FACE_ORDER) {
    const v = DIR_VEC[f];
    const onSurface = (v[0] && q.pos[0] === v[0]) || (v[1] && q.pos[1] === v[1]) || (v[2] && q.pos[2] === v[2]);
    if (!onSurface) continue;
    const col = cube.stickerAt(q.pos, f);
    if (col) facing.push(COLOR_NAME[col] + ' on ' + f);
  }
  return { piece: pieceName(home), slot: slotName(q.pos), facing, solved: cube.pieceSolved(home) };
}

function changed(alg) {
  const c = new Cube().apply(alg);
  const out = [];
  for (const q of c.cubies) {
    if (kind(q.home) === 'center') continue;
    if (!c.pieceSolved(q.home)) {
      out.push(`${kind(q.home)} ${pieceName(q.home)} : ${slotName(q.home)} -> ${slotName(q.pos)}` +
        (q.pos.join() === q.home.join() ? ' (in place, twisted/flipped)' : ''));
    }
  }
  return out;
}

function report(label, alg, focusHomes, setupOverride) {
  const setup = setupOverride != null ? setupOverride : invert(alg);
  const before = new Cube().apply(setup);
  const after = before.clone().apply(alg);
  console.log('\n=== ' + label + ' ===');
  console.log('  alg   :', alg);
  console.log('  setup :', setup);
  console.log('  START:');
  for (const h of focusHomes) {
    const d = describePiece(before, h);
    console.log(`    ${d.piece.padEnd(20)} in ${d.slot.padEnd(3)}  [${d.facing.join(', ')}]${d.solved ? '  <solved>' : ''}`);
  }
  const bad = focusHomes.filter(h => !after.pieceSolved(h));
  console.log('  RESULT: focus solved =', bad.length === 0, bad.length ? '  UNSOLVED: ' + bad.map(pieceName) : '',
    ' | whole cube solved =', after.isSolved());
  return after;
}

module.exports = { report, changed, describePiece, slotName, pieceName };

if (require.main === module) {
  const [, , alg] = process.argv;
  if (alg) { console.log('alg:', alg); console.log(changed(alg).join('\n') || '  (identity)'); }
}
