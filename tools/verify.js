/* Verifies every tutorial case: chunk arithmetic, that the generated start
   position really solves when you press play, and that the layers the user
   has supposedly already finished are actually intact at the start. */
const CC = require('../src/cube-core.js');
const { Cube, invert, parse, DIR_VEC, FACE_ORDER, COLOR_NAME } = CC;
const Content = require('../src/content.js');

let fails = 0;
const fail = m => { console.log('   !! ' + m); fails++; };

const UEs = { UF: [0, 1, 1], UR: [1, 1, 0], UB: [0, 1, -1], UL: [-1, 1, 0] };
const UCs = { UFR: [1, 1, 1], UFL: [-1, 1, 1], UBR: [1, 1, -1], UBL: [-1, 1, -1] };
const CW = { UFR: ['U', 'R', 'F'], UFL: ['U', 'F', 'L'], UBL: ['U', 'L', 'B'], UBR: ['U', 'B', 'R'] };

const slot = pos => FACE_ORDER.filter(f => {
  const v = DIR_VEC[f];
  return (v[0] && pos[0] === v[0]) || (v[1] && pos[1] === v[1]) || (v[2] && pos[2] === v[2]);
}).join('');
const pieceCols = home => FACE_ORDER.filter(f => {
  const v = DIR_VEC[f];
  return (v[0] && home[0] === v[0]) || (v[1] && home[1] === v[1]) || (v[2] && home[2] === v[2]);
}).map(f => COLOR_NAME[CC.FACE_COLOR[f]]).join('-');

function describe(cube, home) {
  const q = cube.cubies.find(c => c.home.join() === home.join());
  const faces = FACE_ORDER.filter(f => {
    const v = DIR_VEC[f];
    return (v[0] && q.pos[0] === v[0]) || (v[1] && q.pos[1] === v[1]) || (v[2] && q.pos[2] === v[2]);
  });
  return `${pieceCols(home)} @ ${slot(q.pos)} [` +
    faces.map(f => COLOR_NAME[cube.stickerAt(q.pos, f)] + '/' + f).join(' ') + ']';
}

console.log('================ TUTORIAL VERIFICATION ================');
let nCases = 0;

for (const row of Content.rows) {
  console.log('\n## ' + row.name);
  for (const st of row.stages) {
    console.log('\n  Stage ' + st.n + ': ' + st.name);
    for (const cs of st.cases) {
      nCases++;
      const toks = parse(cs.alg);
      const setup = invert(cs.alg);
      const start = new Cube().apply(setup);
      const end = start.clone().apply(cs.alg);

      const chunkTotal = cs.chunks.reduce((a, c) => a + c.n, 0);
      if (chunkTotal !== toks.length)
        fail(`${st.id}/${cs.id}: chunks sum to ${chunkTotal} but the algorithm has ${toks.length} moves`);

      const focus = cs.focus || st.focus;
      const unsolvedFocus = focus.filter(h => !end.pieceSolved(h));
      if (unsolvedFocus.length) fail(`${st.id}/${cs.id}: focus pieces not solved: ${unsolvedFocus.map(pieceCols)}`);
      if (!end.isSolved()) fail(`${st.id}/${cs.id}: cube not fully solved at the end`);

      // pieces from EARLIER stages must already be correct in the start position
      const focusKeys = new Set(focus.map(h => h.join()));
      const brokenContext = st.context
        .filter(h => !focusKeys.has(h.join()))
        .filter(h => Content.pieceStage(h) < st.n)
        .filter(h => !start.pieceSolved(h));
      if (brokenContext.length)
        fail(`${st.id}/${cs.id}: earlier-stage pieces broken at start: ${brokenContext.map(pieceCols).join(', ')}`);

      console.log(`    ${cs.id} ${cs.title.padEnd(30)} ${String(toks.length).padStart(2)} moves  ok`);
      for (const h of focus.slice(0, 4)) console.log('        start: ' + describe(start, h));
      if (st.n === 4) {
        console.log('        yellow on top at: ' +
          (Object.keys(UEs).filter(k => start.stickerAt(UEs[k], 'U') === 'Y').join(',') || 'nothing (dot)'));
      }
      if (st.n === 7) {
        console.log('        twists: ' + Object.keys(UCs).map(k =>
          k + '=' + CW[k].findIndex(f => start.stickerAt(UCs[k], f) === 'Y')).join(' '));
      }
    }
  }
}

console.log('\n======================================================');
console.log(nCases + ' cases checked, ' + fails + ' problem(s)');
process.exit(fails ? 1 : 0);
