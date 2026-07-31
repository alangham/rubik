const C = require('../src/cube-core.js');
const { Cube, invert } = C;
let fails = 0;
const ok = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++; };

ok('fresh cube solved', new Cube().isSolved());
ok('R x4 = identity', new Cube().apply('R R R R').isSolved());
ok('U x4 = identity', new Cube().apply('U U U U').isSolved());
ok('sexy x6 = identity', new Cube().apply(Array(6).fill("R U R' U'").join(' ')).isSolved());
ok('R D R\' D\' x6 = identity', new Cube().apply(Array(6).fill("R D R' D'").join(' ')).isSolved());
ok('R R\' = identity', new Cube().apply("R R'").isSolved());
ok('R2 R2 = identity', new Cube().apply('R2 R2').isSolved());
ok('x x x x = identity', new Cube().apply('x x x x').isSolved());
ok('M M M M = identity', new Cube().apply('M M M M').isSolved());
ok('Rw = R + M\'', (() => {
  const a = new Cube().apply('Rw'); const b = new Cube().apply("R M'");
  return a.facelets() === b.facelets();
})());
ok('T-perm x2 = identity',
  new Cube().apply(Array(2).fill("R U R' U' R' F R2 U' R' U' R U R' F'").join(' ')).isSolved());
ok('Sune x6 = identity', new Cube().apply(Array(6).fill("R U R' U R U2 R'").join(' ')).isSolved());

const seqs = ["R U R' U'", "F R U R' U' F'", "R' D' R D", "U R U' L' U R' U' L",
  "R U R' U R U2 R' U", "U R U' R' U' F' U F", "F2", "R U2 R' U' R U R'"];
for (const s of seqs) {
  ok('invert(' + s + ')', new Cube().apply(s).apply(invert(s)).isSolved());
}

// geometry: after F, the top-front row of U should be the L-face colour (red)
const c = new Cube().apply('F');
console.log('  after F -> U face:', c.faceStickers('U').join(''));
console.log('  after F -> F face:', c.faceStickers('F').join(''));
console.log('  after F -> R face:', c.faceStickers('R').join(''));
console.log('  after F -> D face:', c.faceStickers('D').join(''));
ok('F sends L colour to U bottom row', c.faceStickers('U').slice(6).join('') === 'RRR');
ok('F sends U colour to R left column',
  [c.faceStickers('R')[0], c.faceStickers('R')[3], c.faceStickers('R')[6]].join('') === 'YYY');

// after U, the front top row should show the L-face colour (red) -> U takes L to F? check
const cu = new Cube().apply('U');
console.log('  after U -> F face:', cu.faceStickers('F').join(''));
ok('U sends R colour to F top row', cu.faceStickers('F').slice(0, 3).join('') === 'OOO');

process.exit(fails ? 1 : 0);
