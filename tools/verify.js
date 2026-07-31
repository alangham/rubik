/* Verifies every tutorial case: chunk arithmetic, that the start position is
   what the case says it is, that playing it does what it claims, and that the
   layers the learner has supposedly already finished stay finished.

   Three kinds of case:
     default    playing it solves the focus pieces (and the whole cube).
     leadsTo    playing it lands EXACTLY on another case's start position —
                this is what lets a case be a general step instead of a
                bespoke long algorithm.
     frees      playing it lifts the focus piece out of its slot into the top
                layer, leaving the finished layers intact. */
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

const cubieAt = (cube, home) => cube.cubies.find(c => c.home.join() === home.join());

function describe(cube, home) {
  const q = cubieAt(cube, home);
  const faces = FACE_ORDER.filter(f => {
    const v = DIR_VEC[f];
    return (v[0] && q.pos[0] === v[0]) || (v[1] && q.pos[1] === v[1]) || (v[2] && q.pos[2] === v[2]);
  });
  return `${pieceCols(home)} @ ${slot(q.pos)} [` +
    faces.map(f => COLOR_NAME[cube.stickerAt(q.pos, f)] + '/' + f).join(' ') + ']';
}

const startOf = cs => new Cube().apply(invert(Content.setupOf(cs)));

console.log('================ TUTORIAL VERIFICATION ================');
let nCases = 0, nChained = 0;

for (const row of Content.rows) {
  console.log('\n## ' + row.name);
  for (const st of row.stages) {
    console.log('\n  Stage ' + st.n + ': ' + st.name);
    for (const cs of st.cases) {
      nCases++;
      const toks = parse(cs.alg);
      const start = startOf(cs);
      const end = start.clone().apply(cs.alg);
      const focus = cs.focus || st.focus;
      const ref = `${st.id}/${cs.id}`;

      const chunkTotal = cs.chunks.reduce((a, c) => a + c.n, 0);
      if (chunkTotal !== toks.length)
        fail(`${ref}: chunks sum to ${chunkTotal} but the algorithm has ${toks.length} moves`);

      // pieces from EARLIER stages must already be correct in the start position
      const focusKeys = new Set(focus.map(h => h.join()));
      const brokenStart = st.context
        .filter(h => !focusKeys.has(h.join()))
        .filter(h => Content.pieceStage(h) < st.n)
        .filter(h => !start.pieceSolved(h));
      if (brokenStart.length)
        fail(`${ref}: earlier-stage pieces broken at start: ${brokenStart.map(pieceCols).join(', ')}`);

      let outcome;
      if (cs.leadsTo) {
        nChained++;
        const target = Content.findCase(cs.leadsTo);
        if (!target) { fail(`${ref}: leadsTo "${cs.leadsTo}" names no case`); continue; }
        const want = startOf(target.cs);
        if (end.facelets() !== want.facelets())
          fail(`${ref}: does not land on ${cs.leadsTo}'s start position`);
        if (cs.leadsTo === ref) fail(`${ref}: leadsTo points at itself`);
        outcome = '-> ' + cs.leadsTo + ' (' + target.cs.title + ')';
      } else if (cs.goal === 'frees') {
        for (const h of focus) {
          const q = cubieAt(end, h);
          if (q.pos[1] !== 1) fail(`${ref}: ${pieceCols(h)} is not in the top layer afterwards (at ${slot(q.pos)})`);
        }
        // freeing a slot must not disturb anything already finished
        const brokenEnd = st.context
          .filter(h => !focusKeys.has(h.join()))
          .filter(h => Content.pieceStage(h) < st.n)
          .filter(h => !end.pieceSolved(h));
        if (brokenEnd.length)
          fail(`${ref}: freeing the slot broke: ${brokenEnd.map(pieceCols).join(', ')}`);
        outcome = '-> piece freed into the top layer';
      } else {
        const unsolved = focus.filter(h => !end.pieceSolved(h));
        if (unsolved.length) fail(`${ref}: focus pieces not solved: ${unsolved.map(pieceCols)}`);
        if (!end.isSolved()) fail(`${ref}: cube not fully solved at the end`);
        outcome = '-> solved';
      }

      console.log(`    ${cs.id} ${cs.title.padEnd(28)} ${String(toks.length).padStart(2)} mv  ${outcome}`);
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

/* A chain must terminate: following leadsTo from any case has to reach a case
   that actually finishes the job, without going round in circles. */
for (const row of Content.rows)
  for (const st of row.stages)
    for (const cs of st.cases) {
      const seen = new Set();
      let cur = cs, ref = `${st.id}/${cs.id}`;
      while (cur && cur.leadsTo) {
        if (seen.has(ref)) { fail(`${st.id}/${cs.id}: leadsTo chain loops`); break; }
        seen.add(ref);
        ref = cur.leadsTo;
        const nxt = Content.findCase(ref);
        cur = nxt && nxt.cs;
      }
    }

console.log('\n======================================================');
console.log(nCases + ' cases checked (' + nChained + ' hand on to another case), ' + fails + ' problem(s)');
process.exit(fails ? 1 : 0);
