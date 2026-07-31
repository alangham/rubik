const { Cube, invert, DIR_VEC, FACE_ORDER } = require('../src/cube-core.js');

const UE = { UF: [0, 1, 1], UR: [1, 1, 0], UB: [0, 1, -1], UL: [-1, 1, 0] };
const UC = { UFR: [1, 1, 1], UFL: [-1, 1, 1], UBR: [1, 1, -1], UBL: [-1, 1, -1] };

/* Faces of each top corner in clockwise order seen from outside the corner.
   Derived from the handedness of the corner's own axis triple. */
const CW = { UFR: ['U', 'R', 'F'], UFL: ['U', 'F', 'L'], UBL: ['U', 'L', 'B'], UBR: ['U', 'B', 'R'] };
/* Slot-based: is yellow facing up in this top slot? */
const yellowUp = (c, slot) => c.stickerAt(UE[slot] || UC[slot], 'U') === 'Y';
/* Slot-based corner twist: 0 = yellow up, 1 = one clockwise step, 2 = two */
const twistAt = (c, slot) => CW[slot].findIndex(f => c.stickerAt(UC[slot], f) === 'Y');

/* edge flip: 0 if yellow is on top, 1 if yellow is on the side */
function edgeFlip(c, home) {
  const q = c.cubies.find(x => x.home.join() === home.join());
  return c.stickerAt(q.pos, 'U') === 'Y' ? 0 : 1;
}
const cornerTwist = (c, home) => {
  const q = c.cubies.find(x => x.home.join() === home.join());
  const slot = Object.keys(UC).find(k => UC[k].join() === q.pos.join());
  return twistAt(c, slot);
};
const homeSlot = (c, home) => {
  const q = c.cubies.find(x => x.home.join() === home.join());
  return q.pos.join() === home.join();
};

/* the visual shape on the yellow face: which SLOTS show yellow on top */
function edgePattern(c) { return Object.keys(UE).map(k => (yellowUp(c, k) ? 0 : 1)).join(''); }
function cornerSlotPattern(c) { return Object.keys(UC).map(k => twistAt(c, k)).join(''); }
function edgePerm(c) {
  return Object.keys(UE).map(k => {
    const q = c.cubies.find(x => x.home.join() === UE[k].join());
    return Object.keys(UE).find(n => UE[n].join() === q.pos.join()) || '?';
  }).join(' ');
}
function cornerPattern(c) { return cornerSlotPattern(c); }
function cornersHome(c) { return Object.keys(UC).every(k => homeSlot(c, UC[k])); }

const ADJ = ['', 'U', 'U2', "U'"];
const j = (...p) => p.filter(Boolean).join(' ');

console.log('--- STAGE 4: find a dot case (all four U edges flipped) ---');
const CR = "F R U R' U' F'";
for (const a of ADJ) for (const b of ADJ) for (const c2 of ADJ) {
  const alg = j(CR, a, CR, b, CR, c2);
  const st = new Cube().apply(invert(alg));
  if (edgePattern(st) === '1111') { console.log('  DOT:', alg); break; }
}

console.log('\n--- STAGE 4: confirm line / L patterns (U order: UF UR UB UL) ---');
for (const [n, alg] of [['once', CR], ['twice', j(CR, CR)]]) {
  const st = new Cube().apply(invert(alg));
  console.log(' ', n.padEnd(6), 'flip pattern', edgePattern(st),
    '-> yellow shows on top at:', Object.keys(UE).filter(k => yellowUp(st, k)).join(','));
}

console.log('\n--- STAGE 5: edge-permutation cases ---');
const EP = "R U R' U R U2 R' U";
for (const a of ADJ) {
  const alg = j(EP, a, EP);
  const st = new Cube().apply(invert(alg));
  const misplaced = Object.keys(UE).filter(k => !homeSlot(st, UE[k]));
  console.log('  adj', (a || '-').padEnd(3), 'flips', edgePattern(st),
    '| misplaced:', misplaced.join(',') || 'none', '| map:', edgePerm(st));
}

console.log('\n--- STAGE 7: corner-twist cases (need total U turns = 0 mod 4) ---');
const TW = "R' D' R D";
const twist2 = TW + ' ' + TW, twist4 = twist2 + ' ' + twist2;
const trials = [
  ['two corners, opposite twists', j(twist2, 'U2', twist4, 'U2')],
  ['two corners (x2 + x2)', j(twist2, 'U2', twist2, 'U2')],
  ['two adjacent corners', j(twist2, 'U', twist4, "U'")],
  ['three corners same twist', j(twist2, 'U', twist2, 'U', twist2, 'U2')],
  ['four corners', j(twist2, 'U', twist2, 'U', twist4, 'U', twist4, 'U')],
];
for (const [name, alg] of trials) {
  const st = new Cube().apply(invert(alg));
  const solved = new Cube().apply(invert(alg)).apply(alg).isSolved();
  console.log('  ' + name.padEnd(30), 'twists(UFR,UFL,UBR,UBL)=' + cornerPattern(st),
    '| all corners in place:', cornersHome(st), '| alg solves:', solved);
}

module.exports = { edgeFlip, cornerTwist, edgePattern, cornerPattern };
