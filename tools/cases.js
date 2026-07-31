const { report } = require('./analyze.js');
const { Cube, invert } = require('../src/cube-core.js');

const DF = [0, -1, 1], DFR = [1, -1, 1], FR = [1, 0, 1], FL = [-1, 0, 1];
const UE = [[0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0]];
const UC = [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1]];

console.log('############ STAGE 1  white cross ############');
report('1.1 drop straight in', 'F2', [DF]);
report('1.2 flipped in top layer', "U' R' F R", [DF]);
report('1.3 stuck in middle layer', "R U R' F2", [DF]);
report('1.4 wrong way round in the slot', "F2 U' R' F R", [DF]);

console.log('\n############ STAGE 2  white corners ############');
report('2.1 white on the right face', "R U R'", [DFR]);
report('2.2 white on the front face', "F' U' F", [DFR]);
report('2.3 white on top', "R U2 R' U' R U R'", [DFR]);
report('2.4 stuck in the bottom slot', "R U R' U' R U R'", [DFR]);

console.log('\n############ STAGE 3  middle edges ############');
report('3.1 right-hand insert', "U R U' R' U' F' U F", [FR]);
report('3.2 left-hand insert', "U' L' U L U F U' F'", [FL]);
report('3.3 stuck / flipped in the slot',
  "U R U' R' U' F' U F U2 U R U' R' U' F' U F", [FR]);

console.log('\n############ STAGE 4  yellow cross ############');
report('4.1 line', "F R U R' U' F'", UE);
report('4.2 L shape', "F R U R' U' F' F R U R' U' F'", UE);
report('4.3 dot', "F R U R' U' F' F R U R' U' F' F R U R' U' F'", UE);

console.log('\n############ STAGE 5  yellow edges ############');
report('5.1 one swap', "R U R' U R U2 R' U", UE);
report('5.2 two swaps', "R U R' U R U2 R' U U R U R' U R U2 R' U", UE);

console.log('\n############ STAGE 6  yellow corners position ############');
report('6.1 one cycle', "U R U' L' U R' U' L", UC);
report('6.2 two cycles', "U R U' L' U R' U' L U R U' L' U R' U' L", UC);

console.log('\n############ STAGE 7  yellow corners twist ############');
report('7.1 two corners', "R' D' R D R' D' R D U2 R' D' R D R' D' R D U2", UC);
report('7.2 four corners',
  "R' D' R D R' D' R D U R' D' R D R' D' R D U2 R' D' R D R' D' R D U R' D' R D R' D' R D U2", UC);

console.log('\n############ orientation sanity ############');
const c = new Cube().apply(invert("R U R' U R U2 R' U"));
console.log('after stage-5 setup, yellow still on top for all 4 U edges:',
  UE.every(h => {
    const q = c.cubies.find(x => x.home.join() === h.join());
    return c.stickerAt(q.pos, 'U') === 'Y';
  }));
