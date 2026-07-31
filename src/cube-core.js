/* ------------------------------------------------------------------
   cube-core.js  —  logical 3x3x3 Rubik's cube model
   Runs unchanged in Node (for the verifier) and in the browser.

   Orientation used by this tutorial:
       D = white   (the layer we build first, "row 1")
       U = yellow
       F = green   B = blue
       R = orange  L = red
   (white-bottom + green-front forces orange-right / red-left; it is the
   same physical cube as the usual white-top scheme, just held upside down)
------------------------------------------------------------------- */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.CubeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FACE_ORDER = ['U', 'D', 'F', 'B', 'R', 'L'];

  const DIR_VEC = {
    U: [0, 1, 0], D: [0, -1, 0],
    F: [0, 0, 1], B: [0, 0, -1],
    R: [1, 0, 0], L: [-1, 0, 0],
  };

  // face -> colour letter
  const FACE_COLOR = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };

  const COLOR_HEX = {
    W: '#f2f2f2', Y: '#ffd400', G: '#00a352',
    B: '#0a5ad4', O: '#ff6a13', R: '#d01a3c',
  };
  const COLOR_NAME = {
    W: 'white', Y: 'yellow', G: 'green', B: 'blue', O: 'orange', R: 'red',
  };

  function vecToDir(v) {
    for (const k of FACE_ORDER) {
      const d = DIR_VEC[k];
      if (d[0] === v[0] && d[1] === v[1] && d[2] === v[2]) return k;
    }
    return null;
  }

  /* rotate a lattice vector 90deg about an axis.
     dir = +1 means clockwise when looking from the positive end of the axis
     toward the origin (i.e. the normal face-turn direction). */
  function rot90(v, axis, dir) {
    const x = v[0], y = v[1], z = v[2];
    if (axis === 'x') return dir > 0 ? [x, z, -y] : [x, -z, y];
    if (axis === 'y') return dir > 0 ? [-z, y, x] : [z, y, -x];
    return dir > 0 ? [y, -x, z] : [-y, x, z];
  }

  /* Every legal turn: which axis, which direction, and which cubies move. */
  const MOVES = {
    U: { axis: 'y', dir: 1, sel: p => p[1] === 1 },
    D: { axis: 'y', dir: -1, sel: p => p[1] === -1 },
    R: { axis: 'x', dir: 1, sel: p => p[0] === 1 },
    L: { axis: 'x', dir: -1, sel: p => p[0] === -1 },
    F: { axis: 'z', dir: 1, sel: p => p[2] === 1 },
    B: { axis: 'z', dir: -1, sel: p => p[2] === -1 },
    M: { axis: 'x', dir: -1, sel: p => p[0] === 0 },
    E: { axis: 'y', dir: -1, sel: p => p[1] === 0 },
    S: { axis: 'z', dir: 1, sel: p => p[2] === 0 },
    x: { axis: 'x', dir: 1, sel: () => true },
    y: { axis: 'y', dir: 1, sel: () => true },
    z: { axis: 'z', dir: 1, sel: () => true },
    r: { axis: 'x', dir: 1, sel: p => p[0] >= 0 },
    l: { axis: 'x', dir: -1, sel: p => p[0] <= 0 },
    u: { axis: 'y', dir: 1, sel: p => p[1] >= 0 },
    d: { axis: 'y', dir: -1, sel: p => p[1] <= 0 },
    f: { axis: 'z', dir: 1, sel: p => p[2] >= 0 },
    b: { axis: 'z', dir: -1, sel: p => p[2] <= 0 },
  };

  const WIDE_ALIAS = { Rw: 'r', Lw: 'l', Uw: 'u', Dw: 'd', Fw: 'f', Bw: 'b' };

  /* "R U R' U2" -> [{face:'R',turns:1,token:'R'}, ...]
     turns is 1 (cw), -1 (ccw) or 2 (half). */
  function parse(seq) {
    if (Array.isArray(seq)) seq = seq.join(' ');
    const out = [];
    for (const raw of String(seq).trim().split(/\s+/)) {
      if (!raw) continue;
      const m = /^([A-Za-z])(w?)(2?)('?)(2?)$/.exec(raw);
      if (!m) throw new Error('bad move token: ' + raw);
      let face = m[1];
      if (m[2] === 'w') face = WIDE_ALIAS[face + 'w'] || face.toLowerCase();
      if (!MOVES[face]) throw new Error('unknown face: ' + raw);
      const half = m[3] === '2' || m[5] === '2';
      const prime = m[4] === "'";
      out.push({ face, turns: half ? 2 : prime ? -1 : 1, token: raw });
    }
    return out;
  }

  function invert(seq) {
    return parse(seq).slice().reverse().map(mv => {
      const base = mv.token.replace(/['2]/g, '');
      if (mv.turns === 2) return base + '2';
      return mv.turns === 1 ? base + "'" : base;
    }).join(' ');
  }

  /* ---------------- the cube ---------------- */

  class Cube {
    constructor() { this.reset(); }

    reset() {
      this.cubies = [];
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) {
            if (x === 0 && y === 0 && z === 0) continue;
            this.cubies.push({
              home: [x, y, z],
              pos: [x, y, z],
              // orientation matrix, stored as the images of the home x/y/z axes
              m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
            });
          }
      return this;
    }

    clone() {
      const c = new Cube();
      c.cubies = this.cubies.map(q => ({
        home: q.home.slice(), pos: q.pos.slice(), m: q.m.map(v => v.slice()),
      }));
      return c;
    }

    /* apply one quarter turn */
    turn(face, dirSign) {
      const def = MOVES[face];
      for (const q of this.cubies) {
        if (!def.sel(q.pos)) continue;
        q.pos = rot90(q.pos, def.axis, def.dir * dirSign);
        q.m = q.m.map(col => rot90(col, def.axis, def.dir * dirSign));
      }
      return this;
    }

    apply(seq) {
      for (const mv of parse(seq)) {
        const n = mv.turns === 2 ? 2 : 1;
        const s = mv.turns === -1 ? -1 : 1;
        for (let i = 0; i < n; i++) this.turn(mv.face, s);
      }
      return this;
    }

    at(pos) {
      return this.cubies.find(q =>
        q.pos[0] === pos[0] && q.pos[1] === pos[1] && q.pos[2] === pos[2]);
    }

    /* which home-face does the sticker facing world direction `dir` come from */
    homeFaceOf(cubie, dir) {
      const w = DIR_VEC[dir];
      const local = [
        cubie.m[0][0] * w[0] + cubie.m[0][1] * w[1] + cubie.m[0][2] * w[2],
        cubie.m[1][0] * w[0] + cubie.m[1][1] * w[1] + cubie.m[1][2] * w[2],
        cubie.m[2][0] * w[0] + cubie.m[2][1] * w[1] + cubie.m[2][2] * w[2],
      ];
      return vecToDir(local);
    }

    /* colour letter showing at world position `pos` on world face `dir` */
    stickerAt(pos, dir) {
      const q = this.at(pos);
      if (!q) return null;
      const hf = this.homeFaceOf(q, dir);
      const hv = DIR_VEC[hf];
      // only an outer face of the home position carries a sticker
      const exposed = (hv[0] !== 0 && q.home[0] === hv[0]) ||
        (hv[1] !== 0 && q.home[1] === hv[1]) ||
        (hv[2] !== 0 && q.home[2] === hv[2]);
      return exposed ? FACE_COLOR[hf] : null;
    }

    isSolved() {
      return this.cubies.every(q => cubieSolved(q));
    }

    /* is this individual piece home and correctly oriented */
    pieceSolved(home) {
      const q = this.cubies.find(c =>
        c.home[0] === home[0] && c.home[1] === home[1] && c.home[2] === home[2]);
      return cubieSolved(q);
    }

    /* 9 colour letters for a face, in reading order of the standard unfolded net */
    faceStickers(face) {
      const out = [];
      const push = (p) => out.push(this.stickerAt(p, face));
      if (face === 'U') for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) push([x, 1, z]);
      if (face === 'D') for (let z = 1; z >= -1; z--) for (let x = -1; x <= 1; x++) push([x, -1, z]);
      if (face === 'F') for (let y = 1; y >= -1; y--) for (let x = -1; x <= 1; x++) push([x, y, 1]);
      if (face === 'B') for (let y = 1; y >= -1; y--) for (let x = 1; x >= -1; x--) push([x, y, -1]);
      if (face === 'L') for (let y = 1; y >= -1; y--) for (let z = -1; z <= 1; z++) push([-1, y, z]);
      if (face === 'R') for (let y = 1; y >= -1; y--) for (let z = 1; z >= -1; z--) push([1, y, z]);
      return out;
    }

    facelets() {
      return FACE_ORDER.map(f => this.faceStickers(f).join('')).join('');
    }
  }

  /* A centre's spin is invisible on a real cube, so it never counts as unsolved. */
  function cubieSolved(q) {
    if (q.pos[0] !== q.home[0] || q.pos[1] !== q.home[1] || q.pos[2] !== q.home[2]) return false;
    if (kind(q.home) === 'center') return true;
    return q.m[0][0] === 1 && q.m[1][1] === 1 && q.m[2][2] === 1;
  }

  const kind = home => {
    const n = Math.abs(home[0]) + Math.abs(home[1]) + Math.abs(home[2]);
    return n === 1 ? 'center' : n === 2 ? 'edge' : 'corner';
  };

  return {
    FACE_ORDER, DIR_VEC, FACE_COLOR, COLOR_HEX, COLOR_NAME, MOVES,
    parse, invert, rot90, vecToDir, kind, Cube,
  };
});
