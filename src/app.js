/* ------------------------------------------------------------------
   app.js  —  3D viewer, playback engine and UI
------------------------------------------------------------------- */
(function () {
  'use strict';

  const CC = window.CubeCore;
  const Content = window.Content;
  const T = window.THREE;

  if (T.ColorManagement) T.ColorManagement.enabled = true;

  const GREY = '#39404d';
  const BODY = '#0b0e14';
  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const FACE_OF_HOME = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };

  /* positions of a face's nine stickers, in the same order as Cube#faceStickers */
  function facePositions(face) {
    const out = [];
    if (face === 'U') for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) out.push([x, 1, z]);
    if (face === 'D') for (let z = 1; z >= -1; z--) for (let x = -1; x <= 1; x++) out.push([x, -1, z]);
    if (face === 'F') for (let y = 1; y >= -1; y--) for (let x = -1; x <= 1; x++) out.push([x, y, 1]);
    if (face === 'B') for (let y = 1; y >= -1; y--) for (let x = 1; x >= -1; x--) out.push([x, y, -1]);
    if (face === 'L') for (let y = 1; y >= -1; y--) for (let z = -1; z <= 1; z++) out.push([-1, y, z]);
    if (face === 'R') for (let y = 1; y >= -1; y--) for (let z = 1; z >= -1; z--) out.push([1, y, z]);
    return out;
  }

  /* ================= 3D view ================= */

  /* azimuth is positive so the camera sits front-RIGHT: every algorithm in
     this method works on the front and right faces, so those must be visible */
  const VIEWS = {
    high: { az: 0.62, pol: 0.98 },
    low: { az: 0.62, pol: 2.06 },
    top: { az: 0.62, pol: 0.16 },
    bottom: { az: 0.62, pol: 2.98 },
    front: { az: 0, pol: Math.PI / 2 },
  };

  function roundedSquare(w, r) {
    const s = new T.Shape(), h = w / 2;
    s.moveTo(-h + r, -h);
    s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
    s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
    s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
    s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
    return new T.ShapeGeometry(s, 6);
  }

  class CubeView {
    constructor(canvas, opts) {
      opts = opts || {};
      this.canvas = canvas;
      this.interactive = opts.interactive !== false;
      this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      if ('outputEncoding' in this.renderer) this.renderer.outputEncoding = T.sRGBEncoding;

      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(opts.fov || 36, 1, 0.1, 100);
      this.root = new T.Group();
      this.scene.add(this.root);

      this.scene.add(new T.AmbientLight(0xffffff, 0.86));
      const key = new T.DirectionalLight(0xffffff, 0.42); key.position.set(4, 7, 6);
      const fill = new T.DirectionalLight(0xffffff, 0.22); fill.position.set(-5, -4, -5);
      this.scene.add(key, fill);

      this.sph = { r: opts.dist || 7.6, az: VIEWS.high.az, pol: VIEWS.high.pol };
      this.target = { az: this.sph.az, pol: this.sph.pol };
      this.anim = null;
      this.pulse = true;
      this._mat4 = new T.Matrix4();

      this.build();
      if (this.interactive) this.bindPointer();
      this.resize();
      new ResizeObserver(() => this.resize()).observe(canvas);
    }

    build() {
      const bodyGeo = new T.BoxGeometry(0.94, 0.94, 0.94);
      const bodyMat = new T.MeshLambertMaterial({ color: BODY });
      const stickerGeo = roundedSquare(0.80, 0.13);
      this.groups = [];
      this.stickers = [];

      const ref = new CC.Cube();
      ref.cubies.forEach((q, i) => {
        const g = new T.Group();
        g.add(new T.Mesh(bodyGeo, bodyMat));
        for (const f of CC.FACE_ORDER) {
          const v = FACE_OF_HOME[f];
          const on = (v[0] && q.home[0] === v[0]) || (v[1] && q.home[1] === v[1]) || (v[2] && q.home[2] === v[2]);
          if (!on) continue;
          const hex = CC.COLOR_HEX[CC.FACE_COLOR[f]];
          const mat = new T.MeshLambertMaterial({ color: hex, emissive: 0x000000 });
          const mesh = new T.Mesh(stickerGeo, mat);
          const o = 0.474;
          if (f === 'U') { mesh.rotation.x = -Math.PI / 2; mesh.position.y = o; }
          if (f === 'D') { mesh.rotation.x = Math.PI / 2; mesh.position.y = -o; }
          if (f === 'F') { mesh.position.z = o; }
          if (f === 'B') { mesh.rotation.y = Math.PI; mesh.position.z = -o; }
          if (f === 'R') { mesh.rotation.y = Math.PI / 2; mesh.position.x = o; }
          if (f === 'L') { mesh.rotation.y = -Math.PI / 2; mesh.position.x = -o; }
          g.add(mesh);
          const c = new T.Color(hex);
          this.stickers.push({ mesh, mat, hex, r: c.r, g: c.g, b: c.b, homeKey: q.home.join(), focus: false });
        }
        g.position.set(q.home[0], q.home[1], q.home[2]);
        this.root.add(g);
        this.groups[i] = g;
      });
    }

    setState(cube) {
      cube.cubies.forEach((q, i) => {
        const g = this.groups[i];
        g.position.set(q.pos[0], q.pos[1], q.pos[2]);
        const m = q.m;
        this._mat4.set(
          m[0][0], m[1][0], m[2][0], 0,
          m[0][1], m[1][1], m[2][1], 0,
          m[0][2], m[1][2], m[2][2], 0,
          0, 0, 0, 1);
        g.quaternion.setFromRotationMatrix(this._mat4);
      });
    }

    setMask(kindOf) {
      for (const s of this.stickers) {
        const k = kindOf ? kindOf(s.homeKey) : 'context';
        if (k === 'ignore') {
          s.mat.color.set(GREY);
          s.mat.emissive.setRGB(0, 0, 0);
          s.mesh.scale.setScalar(1);
          s.focus = false;
        } else {
          s.mat.color.set(s.hex);
          s.mesh.scale.setScalar(k === 'focus' ? 1.06 : 1);
          s.focus = k === 'focus';
          if (!s.focus) s.mat.emissive.setRGB(0, 0, 0);
        }
      }
    }

    animateMove(token, cube, ms) {
      return new Promise(resolve => {
        const mv = CC.parse(token)[0];
        const def = CC.MOVES[mv.face];
        const n = mv.turns === 2 ? 2 : 1;
        const sign = mv.turns === -1 ? -1 : 1;
        const idx = [];
        cube.cubies.forEach((q, i) => { if (def.sel(q.pos)) idx.push(i); });
        const pivot = new T.Group();
        this.root.add(pivot);
        idx.forEach(i => pivot.attach(this.groups[i]));
        this.anim = {
          pivot, idx, axis: def.axis,
          target: -(def.dir * sign) * (Math.PI / 2) * n,
          t0: performance.now(), ms: Math.max(60, ms), resolve,
        };
      });
    }

    finishAnim() {
      const a = this.anim;
      if (!a) return;
      a.pivot.rotation[a.axis] = a.target;
      a.idx.forEach(i => this.root.attach(this.groups[i]));
      this.root.remove(a.pivot);
      this.anim = null;
      a.resolve();
    }

    lookAtPreset(name) {
      const v = VIEWS[name] || VIEWS.high;
      this.target.az = v.az;
      this.target.pol = v.pol;
    }

    zoom(r) { this.sph.r = clamp(r, 5.2, 13); }

    bindPointer() {
      const c = this.canvas;
      const pts = new Map();          // every finger / pointer currently down
      let last = null, pinch = null;

      const spread = () => {
        const [a, b] = [...pts.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
      };

      c.addEventListener('pointerdown', e => {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        c.setPointerCapture(e.pointerId);
        if (pts.size === 2) { pinch = spread(); last = null; }
        else if (pts.size === 1) last = { x: e.clientX, y: e.clientY };
      });

      c.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pts.size >= 2) {                       // two fingers: pinch to zoom
          const d = spread();
          if (pinch && d > 0) this.zoom(this.sph.r * (pinch / d));
          pinch = d;
          return;
        }
        if (!last) return;                         // one finger: orbit
        this.target.az = this.sph.az - (e.clientX - last.x) * 0.0085;
        this.target.pol = clamp(this.sph.pol - (e.clientY - last.y) * 0.0085, 0.06, Math.PI - 0.06);
        this.sph.az = this.target.az;
        this.sph.pol = this.target.pol;
        last = { x: e.clientX, y: e.clientY };
      });

      const stop = e => {
        pts.delete(e.pointerId);
        if (pts.size < 2) pinch = null;
        // if one finger is still down, carry on orbiting from where it is
        last = pts.size === 1 ? { ...[...pts.values()][0] } : null;
      };
      c.addEventListener('pointerup', stop);
      c.addEventListener('pointercancel', stop);

      c.addEventListener('wheel', e => {
        e.preventDefault();
        this.zoom(this.sph.r + Math.sign(e.deltaY) * 0.45);
      }, { passive: false });
    }

    resize() {
      /* measure the canvas itself, not its parent — the mini cube lives inside
         a card that is much taller than the canvas is */
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);   // false: leave the CSS size alone
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    render(t) {
      // ease the camera towards its target angles
      this.sph.az += (this.target.az - this.sph.az) * 0.14;
      this.sph.pol += (this.target.pol - this.sph.pol) * 0.14;
      const { r, az, pol } = this.sph;
      this.camera.position.set(
        r * Math.sin(pol) * Math.sin(az),
        r * Math.cos(pol),
        r * Math.sin(pol) * Math.cos(az));
      this.camera.lookAt(0, 0, 0);

      if (this.anim) {
        const a = this.anim;
        const p = Math.min(1, (t - a.t0) / a.ms);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        a.pivot.rotation[a.axis] = a.target * e;
        if (p >= 1) this.finishAnim();
      }

      if (this.pulse) {
        const k = 0.17 + 0.17 * Math.sin(t * 0.0042);
        for (const s of this.stickers) if (s.focus) s.mat.emissive.setRGB(s.r * k, s.g * k, s.b * k);
      }
      this.renderer.render(this.scene, this.camera);
    }
  }

  /* ================= flat net ================= */

  class Net {
    constructor(host) {
      this.host = host;
      this.cells = [];
      const grid = el('div', 'net');
      const at = { U: [1, 4], L: [4, 1], F: [4, 4], R: [4, 7], B: [4, 10], D: [7, 4] };
      for (const f of ['U', 'L', 'F', 'R', 'B', 'D']) {
        const pos = facePositions(f);
        pos.forEach((p, i) => {
          const cell = el('i');
          cell.style.gridRow = at[f][0] + Math.floor(i / 3);
          cell.style.gridColumn = at[f][1] + (i % 3);
          grid.appendChild(cell);
          this.cells.push({ node: cell, pos, p, face: f, homeKeyPos: p });
        });
      }
      host.appendChild(grid);
      const labels = el('div', 'netlabels');
      labels.appendChild(el('span', null, 'left · front · right · back'));
      labels.appendChild(el('span', null, 'top above, bottom below'));
      host.appendChild(labels);
    }
    update(cube, kindOf) {
      for (const c of this.cells) {
        const q = cube.at(c.p);
        const key = q.home.join();
        const kind = kindOf ? kindOf(key) : 'context';
        const col = cube.stickerAt(c.p, c.face);
        c.node.style.background = kind === 'ignore' ? GREY : CC.COLOR_HEX[col];
        c.node.classList.toggle('focus', kind === 'focus');
      }
    }
  }

  /* ================= state ================= */

  const S = {
    rowIx: 0, stageIx: 0, caseIx: 0,
    moves: [], chunks: [], idx: 0,
    base: null, cube: null, mask: null,
    playing: false, speed: 1, gen: 0,
    loop: false, loopA: null, loopB: null,
    highlight: true, autoNext: false,
  };

  const row = () => Content.rows[S.rowIx];
  const stage = () => row().stages[S.stageIx];
  const kase = () => stage().cases[S.caseIx];

  function buildMask(st, cs, base) {
    const focusSet = new Set((cs.focus || st.focus).map(h => h.join()));
    const ctx = new Set();
    for (const q of base.cubies) {
      const key = q.home.join();
      if (focusSet.has(key)) continue;
      const ps = Content.pieceStage(q.home);
      if (ps === 0 || (ps <= st.n && base.pieceSolved(q.home))) ctx.add(key);
    }
    return key => focusSet.has(key) ? 'focus' : ctx.has(key) ? 'context' : 'ignore';
  }

  const maskFn = () => S.highlight ? S.mask : (() => 'context');

  /* ================= view + net instances ================= */

  let view, net, mini, miniCube;

  /* What to say when the case finishes. Most cases end solved; the ones that
     are a single general step end by handing you to another case. */
  function doneInfo(cs) {
    if (cs.leadsTo) {
      const t = Content.findCase(cs.leadsTo);
      return { text: 'now it\'s: ' + t.cs.title + '  →', go: cs.leadsTo };
    }
    if (cs.doneText) return { text: cs.doneText + ' ✓', go: null };
    return { text: stage().n <= 3 ? 'piece is home ✓' : 'stage complete ✓', go: null };
  }

  function goToRef(ref) {
    const t = Content.findCase(ref);
    if (!t) return;
    S.rowIx = Content.rows.indexOf(t.row);
    S.stageIx = t.row.stages.indexOf(t.stage);
    S.caseIx = t.stage.cases.indexOf(t.cs);
    loadCase();
  }

  function loadCase(keepView) {
    S.gen++;
    S.playing = false;
    const st = stage(), cs = kase();
    S.moves = CC.parse(cs.alg).map(m => m.token);
    S.chunks = [];
    let at = 0;
    for (const ch of cs.chunks) { S.chunks.push({ ...ch, from: at, to: at + ch.n }); at += ch.n; }
    /* the start position comes from setupFrom, which is longer than `alg` for
       cases that deliberately stop partway and hand you to another case */
    S.base = new CC.Cube().apply(CC.invert(Content.setupOf(cs)));
    S.cube = S.base.clone();
    S.idx = 0;
    S.loopA = null; S.loopB = null;
    S.done = doneInfo(cs);
    S.mask = buildMask(st, cs, S.base);
    view.setMask(maskFn());
    view.setState(S.cube);
    if (!keepView) view.lookAtPreset(row().view);
    renderAll();
  }

  function seek(i) {
    S.gen++;
    S.idx = clamp(i, 0, S.moves.length);
    if (view.anim) view.finishAnim();
    S.cube = S.base.clone();
    for (let k = 0; k < S.idx; k++) S.cube.apply(S.moves[k]);
    view.setState(S.cube);
    renderPlayback();
  }

  async function stepForward() {
    if (S.idx >= S.moves.length) return false;
    const token = S.moves[S.idx];
    const ms = 400 / S.speed;
    await view.animateMove(token, S.cube, ms);
    S.cube.apply(token);
    S.idx++;
    view.setState(S.cube);
    renderPlayback();
    return true;
  }

  function stepBack() {
    if (S.idx <= 0) return;
    seek(S.idx - 1);
  }

  /* Point the camera back at the angle the case is meant to be read from.
     Without this, a cube the user has spun round makes the notation lie: an
     F turn looks exactly like an R if the front face is now on the right.
     Zoom is left alone — that is a deliberate choice the user made. */
  function resetView() { view.lookAtPreset(row().view); }

  async function play() {
    if (S.playing) return;
    if (S.idx >= S.moves.length) seek(0);   // finished: replay rather than stall
    resetView();
    S.playing = true;
    const gen = ++S.gen;
    renderPlayback();
    while (S.playing && gen === S.gen) {
      const a = S.loop && S.loopA != null ? S.loopA : 0;
      const b = S.loop && S.loopB != null ? S.loopB : S.moves.length;
      if (S.idx >= b) {
        if (S.loop) { await sleep(420 / S.speed); if (gen !== S.gen) return; seek(a); S.gen = gen; continue; }
        S.playing = false;
        renderPlayback();
        if (S.autoNext) { await sleep(1300); if (gen === S.gen) gotoNextCase(); return; }
        // hold on the finished cube long enough to register, then rewind so
        // Play is immediately ready to go again. Any click meanwhile bumps
        // S.gen and cancels the rewind.
        await sleep(1200);
        if (gen === S.gen) { resetView(); seek(0); }
        return;
      }
      const ok = await stepForward();
      if (!ok || gen !== S.gen) return;
      await sleep(70 / S.speed);
    }
  }

  function pause() { S.playing = false; S.gen++; renderPlayback(); }
  function toggle() { S.playing ? pause() : play(); }

  function gotoNextCase() {
    const r = row(), st = stage();
    if (S.caseIx + 1 < st.cases.length) S.caseIx++;
    else if (S.stageIx + 1 < r.stages.length) { S.stageIx++; S.caseIx = 0; }
    else if (S.rowIx + 1 < Content.rows.length) { S.rowIx++; S.stageIx = 0; S.caseIx = 0; }
    else return;
    loadCase();
    if (S.autoNext) play();
  }

  function gotoPrevCase() {
    const r = row();
    if (S.caseIx > 0) S.caseIx--;
    else if (S.stageIx > 0) { S.stageIx--; S.caseIx = r.stages[S.stageIx].cases.length - 1; }
    else if (S.rowIx > 0) {
      S.rowIx--;
      S.stageIx = row().stages.length - 1;
      S.caseIx = stage().cases.length - 1;
    } else return;
    loadCase();
  }

  /* ================= rendering ================= */

  function renderRowTabs() {
    const host = $('#rowtabs');
    host.innerHTML = '';
    Content.rows.forEach((r, i) => {
      const b = el('button', 'rowtab');
      b.setAttribute('aria-selected', i === S.rowIx);
      const d = el('span', 'dot'); d.style.background = r.colour;
      b.appendChild(d);
      b.appendChild(el('span', null, r.name));
      b.onclick = () => { S.rowIx = i; S.stageIx = 0; S.caseIx = 0; loadCase(); };
      host.appendChild(b);
    });
  }

  function renderSidebar() {
    const host = $('#sidebar');
    host.innerHTML = '';
    const r = row();
    host.appendChild(el('div', 'rowblurb', r.blurb));
    r.stages.forEach((st, si) => {
      const box = el('div', 'stage');
      const h = el('h3');
      h.appendChild(el('span', 'num', String(st.n)));
      h.appendChild(el('span', null, st.name));
      box.appendChild(h);
      const list = el('div', 'caselist');
      st.cases.forEach((cs, ci) => {
        const b = el('button', 'case');
        b.setAttribute('aria-current', si === S.stageIx && ci === S.caseIx);
        b.appendChild(el('span', null, cs.title));
        b.appendChild(el('span', 'len', CC.parse(cs.alg).length + ' mv'));
        b.onclick = () => { S.stageIx = si; S.caseIx = ci; loadCase(); };
        list.appendChild(b);
      });
      box.appendChild(list);
      host.appendChild(box);
    });
  }

  function renderCaseHead() {
    const st = stage(), cs = kase();
    $('#casetitle').textContent = 'Stage ' + st.n + ' · ' + st.name + ' — ' + cs.title;
    $('#casewhen').textContent = cs.when;
  }

  function renderTimeline() {
    const host = $('#timeline');
    host.innerHTML = '';
    const a = S.loopA, b = S.loopB;
    S.chunks.forEach((ch, ci) => {
      const box = el('div', 'chunk');
      const active = S.idx >= ch.from && S.idx < ch.to;
      const activeEnd = S.idx === S.moves.length && ci === S.chunks.length - 1;
      if (active || activeEnd) box.classList.add('active');
      box.appendChild(el('div', 'clab', ch.label));
      const mvs = el('div', 'cmoves');
      for (let i = ch.from; i < ch.to; i++) {
        const m = el('button', 'mv', S.moves[i]);
        if (i < S.idx) m.classList.add('done');
        if (i === S.idx) m.classList.add('current');
        if (a != null && b != null && i >= a && i < b) m.classList.add('inloop');
        m.title = 'Jump to just before this move';
        m.onclick = () => { pause(); seek(i); };
        mvs.appendChild(m);
      }
      box.appendChild(mvs);
      host.appendChild(box);
    });
  }

  function renderNarration() {
    const lab = $('#chunklabel'), txt = $('#chunktext');
    if (S.idx >= S.moves.length) {
      lab.textContent = 'done';
      txt.className = 'chunktext tip';
      txt.textContent = 'Tip — ' + kase().tip;
      return;
    }
    const ch = S.chunks.find(c => S.idx >= c.from && S.idx < c.to) || S.chunks[0];
    lab.textContent = ch.label + '   ·   move ' + (S.idx + 1 - ch.from) + ' of ' + ch.n;
    txt.className = 'chunktext';
    txt.textContent = ch.text;
  }

  function renderPlayback() {
    renderTimeline();
    renderNarration();
    $('#playbtn').textContent = S.playing ? '❙❙  Pause' : '▶  Play';
    $('#counter').textContent = S.idx + ' / ' + S.moves.length + ' moves';
    $('#prevmove').disabled = S.idx === 0;
    $('#nextmove').disabled = S.idx === S.moves.length;
    const flag = $('#solvedflag');
    flag.textContent = S.done.text;
    flag.classList.toggle('on', S.idx === S.moves.length);
    flag.classList.toggle('chain', !!S.done.go);
    flag.onclick = S.done.go ? () => goToRef(S.done.go) : null;
    flag.title = S.done.go ? 'Go to that case' : '';
    net.update(S.cube, maskFn());
  }

  function renderInfo() {
    const st = stage(), cs = kase();
    const host = $('#stagecard');
    host.innerHTML = '';
    host.appendChild(Object.assign(el('p'), { innerHTML: '<b>Goal.</b> ' + st.goal }));
    host.appendChild(Object.assign(el('p'), { innerHTML: '<b>The idea.</b> ' + st.idea }));
    host.appendChild(el('div', 'algline', cs.alg));
    /* a permanent way through the chain — the flag over the cube says the same
       thing, but only for as long as the finished position is on screen */
    if (S.done.go) {
      const t = Content.findCase(S.done.go);
      const b = el('button', 'chainbtn');
      b.innerHTML = '<span>continue with</span>' + t.cs.title + ' &rarr;';
      b.onclick = () => goToRef(S.done.go);
      host.appendChild(b);
    }
  }

  function renderAll() {
    renderRowTabs();
    renderSidebar();
    renderCaseHead();
    renderInfo();
    renderPlayback();
  }

  /* ================= legend ================= */

  function buildLegend() {
    const grid = $('#legendgrid');
    Content.NOTATION.forEach((n, i) => {
      const b = el('button', 'nbtn', n.m);
      b.onclick = () => selectNotation(i);
      grid.appendChild(b);
    });
    selectNotation(0);
  }

  let miniGen = 0, notationIx = 0;
  /* the demo only advances while the mini canvas is actually being rendered,
     so the loop is cancelled whenever the legend is closed and restarted on open */
  function stopNotationDemo() { miniGen++; }

  async function selectNotation(i) {
    notationIx = i;
    const n = Content.NOTATION[i];
    [...$('#legendgrid').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('#legendtext').innerHTML = '<b>' + n.label + '.</b> ' + n.text;
    if (!$('#legend').classList.contains('on')) return;
    const gen = ++miniGen;
    while (gen === miniGen) {
      miniCube.reset();
      mini.setState(miniCube);
      await sleep(520);
      if (gen !== miniGen) return;
      await mini.animateMove(n.m, miniCube, 780);
      if (gen !== miniGen) return;
      miniCube.apply(n.m);
      mini.setState(miniCube);
      await sleep(900);
    }
  }

  /* ================= cheat sheet ================= */

  function buildCheatSheet() {
    const host = $('#sheetbody');
    for (const r of Content.rows) {
      for (const st of r.stages) {
        const line = el('div', 'sheetrow');
        line.appendChild(el('div', 'n', String(st.n)));
        const t = el('div', 't');
        t.appendChild(document.createTextNode(st.name));
        t.appendChild(el('small', null, st.goal));
        line.appendChild(t);
        const uniq = [...new Set(st.cases.map(c => c.alg.replace(/\s+/g, ' ')))];
        const shortest = uniq.sort((a, b) => a.length - b.length).slice(0, 2);
        line.appendChild(el('div', 'a', shortest.join('\n')));
        host.appendChild(line);
      }
    }
  }

  /* ================= wiring ================= */

  function init() {
    view = new CubeView($('#view'), { dist: 7.6 });
    net = new Net($('#net'));
    mini = new CubeView($('#minicanvas'), { interactive: false, dist: 8.4, fov: 34 });
    mini.pulse = false;
    miniCube = new CC.Cube();
    mini.setState(miniCube);
    mini.lookAtPreset('high');

    $('#playbtn').onclick = toggle;
    $('#nextmove').onclick = () => { pause(); stepForward(); };
    $('#prevmove').onclick = () => { pause(); stepBack(); };
    $('#restart').onclick = () => { pause(); resetView(); seek(0); };
    $('#toend').onclick = () => { pause(); seek(S.moves.length); };
    $('#nextcase').onclick = () => gotoNextCase();
    $('#prevcase').onclick = () => gotoPrevCase();

    const speed = $('#speed');
    const applySpeed = () => {
      S.speed = parseFloat(speed.value);
      $('#speedval').textContent = S.speed.toFixed(2).replace(/\.?0+$/, '') + '×';
    };
    speed.oninput = applySpeed;
    applySpeed();

    $('#loopbtn').onclick = e => {
      S.loop = !S.loop;
      e.currentTarget.setAttribute('aria-pressed', S.loop);
      renderPlayback();
    };
    $('#setA').onclick = () => { S.loopA = S.idx; if (S.loopB != null && S.loopB <= S.loopA) S.loopB = null; renderTimeline(); };
    $('#setB').onclick = () => { S.loopB = S.idx; if (S.loopA != null && S.loopA >= S.loopB) S.loopA = null; renderTimeline(); };
    $('#clearAB').onclick = () => { S.loopA = S.loopB = null; renderTimeline(); };

    $('#hlbtn').onclick = e => {
      S.highlight = !S.highlight;
      e.currentTarget.setAttribute('aria-pressed', S.highlight);
      view.setMask(maskFn());
      net.update(S.cube, maskFn());
    };
    $('#autobtn').onclick = e => {
      S.autoNext = !S.autoNext;
      e.currentTarget.setAttribute('aria-pressed', S.autoNext);
    };
    $('#legendbtn').onclick = e => {
      const on = $('#legend').classList.toggle('on');
      e.currentTarget.setAttribute('aria-pressed', on);
      if (on) { mini.resize(); selectNotation(notationIx); }
      else stopNotationDemo();
    };
    $('#cheatbtn').onclick = () => $('#cheat').classList.add('on');
    $('#cheatclose').onclick = () => $('#cheat').classList.remove('on');
    $('#cheat').onclick = e => { if (e.target.id === 'cheat') $('#cheat').classList.remove('on'); };

    for (const b of document.querySelectorAll('.viewbtns button')) {
      b.onclick = () => view.lookAtPreset(b.dataset.view);
    }

    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (e.key === ' ') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); pause(); stepForward(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); pause(); stepBack(); }
      else if (k === 'r') { pause(); resetView(); seek(0); }
      else if (k === 'm') $('#hlbtn').click();
      else if (k === 'n') $('#legendbtn').click();
      else if (k === 'j') gotoPrevCase();
      else if (k === 'k') gotoNextCase();
      else if (k === '1' || k === '2' || k === '3') {
        S.rowIx = +k - 1; S.stageIx = 0; S.caseIx = 0; loadCase();
      } else if (k === 'escape') $('#cheat').classList.remove('on');
    });

    if (matchMedia('(pointer: coarse)').matches) {
      $('.viewhint').textContent = 'drag to spin · pinch to zoom';
    }

    buildLegend();
    buildCheatSheet();
    loadCase();

    (function frame(t) {
      view.render(t);
      if ($('#legend').classList.contains('on')) mini.render(t);
      requestAnimationFrame(frame);
    })(0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
