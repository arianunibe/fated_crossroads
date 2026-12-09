/* Network map for the start page. Data comes from graph.json, written by _source/build.mjs. */
(function () {
  const COLORS = {
    characters: '#e2bb55', npcs: '#d98a5f', factions: '#c06a98', places: '#5fb0a8',
    geography: '#86a85e', deities: '#a08ee0', creatures: '#d0574f', items: '#cdb57e',
    lore: '#6f95d6', quests: '#e8913f', sources: '#aaa292', calendar: '#8d8371',
  };
  // which entries become the big anchor nodes in each mode
  const MODES = {
    characters: { always: ['characters'], pool: ['npcs'], top: 8 },
    places: { always: [], pool: ['places', 'geography'], top: 12 },
    concepts: { always: [], pool: ['deities', 'factions', 'lore'], top: 12 },
  };

  const wrap = document.getElementById('mapWrap');
  if (!wrap) return;
  const canvas = document.getElementById('mapCanvas');
  const ctx = canvas.getContext('2d');
  const tip = document.getElementById('mapTip');
  const info = document.getElementById('mapInfo');
  const legend = document.getElementById('mapLegend');
  const minDegSel = document.getElementById('mapMinDeg');
  const find = document.getElementById('mapFind');
  const names = document.getElementById('mapNames');

  let G = null, adj = [];
  let mode = MODES[location.hash.slice(1)] ? location.hash.slice(1) : 'characters', minDeg = 2;
  document.querySelectorAll('#mapModes button').forEach((x) => x.classList.toggle('active', x.dataset.mode === mode));
  const hidden = new Set();
  let vis = [], visSet = new Set(), anchors = new Set(), owner = new Map();
  let alpha = 0, running = false;
  let view = { x: 0, y: 0, k: 1 };
  let hover = -1, selected = -1, drag = null;
  let W = 0, H = 0, DPR = 1;

  // ---------- data ----------
  fetch('graph.json').then((r) => r.json()).then((data) => {
    G = data;
    adj = G.nodes.map(() => new Set());
    for (const [a, b] of G.links) { adj[a].add(b); adj[b].add(a); }
    G.nodes.forEach((n) => { n.x = (Math.random() - 0.5) * 600; n.y = (Math.random() - 0.5) * 600; n.vx = 0; n.vy = 0; });
    names.innerHTML = G.nodes.map((n) => `<option value="${n.t.replace(/"/g, '&quot;')}">`).join('');
    buildLegend();
    rebuild(true);
  });

  function buildLegend() {
    legend.innerHTML = G.cats.map(([c, l]) =>
      `<button data-cat="${c}" class="${hidden.has(c) ? 'off' : ''}"><i style="background:${COLORS[c]}"></i>${l}</button>`).join('');
  }

  // ---------- which nodes, which anchors, which cluster ----------
  function rebuild(first) {
    const M = MODES[mode];
    const idxs = G.nodes.map((_, i) => i).filter((i) => !hidden.has(G.nodes[i].c));
    const always = idxs.filter((i) => M.always.includes(G.nodes[i].c));
    const pool = idxs.filter((i) => M.pool.includes(G.nodes[i].c)).sort((a, b) => G.nodes[b].d - G.nodes[a].d);
    anchors = new Set([...always, ...pool.slice(0, M.top)]);
    vis = idxs.filter((i) => anchors.has(i) || G.nodes[i].d >= minDeg);
    visSet = new Set(vis);

    // each entry joins its most *specific* anchor: a direct link to a less connected anchor
    // beats a link to a hub like Vasili, otherwise shared neighbours decide
    owner = new Map();
    for (const i of vis) {
      if (anchors.has(i)) continue;
      let best = -1, bestScore = 0;
      for (const a of anchors) {
        const dA = Math.max(1, G.nodes[a].d);
        let common = 0;
        for (const n of adj[i]) if (adj[a].has(n)) common++;
        const s = (adj[i].has(a) ? 1000 : 0) / Math.sqrt(dA) + common / dA;
        if (s > bestScore) { best = a; bestScore = s; }
      }
      if (best >= 0) owner.set(i, best);
    }

    // anchors on a circle, members start next to their anchor
    const list = [...anchors];
    const R = 220 + list.length * 22;
    list.forEach((a, k) => {
      const ang = (k / list.length) * Math.PI * 2;
      if (first || !G.nodes[a].placed) { G.nodes[a].x = Math.cos(ang) * R; G.nodes[a].y = Math.sin(ang) * R; }
    });
    for (const i of vis) {
      const n = G.nodes[i];
      if (anchors.has(i)) { n.placed = true; continue; }
      const o = owner.get(i);
      const base = o !== undefined ? G.nodes[o] : { x: 0, y: 0 };
      n.x = base.x + (Math.random() - 0.5) * 80;
      n.y = base.y + (Math.random() - 0.5) * 80;
      n.vx = n.vy = 0;
    }
    if (selected >= 0 && !visSet.has(selected)) select(-1);
    for (let t = 0; t < 120; t++) tick(1 - t / 160);
    if (first) fit();
    reheat(0.6);
  }

  // ---------- physics ----------
  function tick(a) {
    const N = vis.length;
    const clusterSize = new Map();
    for (const [, o] of owner) clusterSize.set(o, (clusterSize.get(o) || 0) + 1);
    for (let p = 0; p < N; p++) {
      const i = vis[p], ni = G.nodes[i], ai = anchors.has(i);
      const g = ai ? 0.004 : 0.0015;
      ni.vx -= ni.x * g * a; ni.vy -= ni.y * g * a;
      for (let q = p + 1; q < N; q++) {
        const j = vis[q], nj = G.nodes[j], aj = anchors.has(j);
        let dx = nj.x - ni.x, dy = nj.y - ni.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        if (!(ai || aj) && d2 > 160000) continue;
        const s = (ai && aj ? 90000 : ai || aj ? 2600 : 700) / d2;
        const d = Math.sqrt(d2), fx = (dx / d) * s * a, fy = (dy / d) * s * a;
        ni.vx -= fx; ni.vy -= fy; nj.vx += fx; nj.vy += fy;
      }
    }
    for (const [i, o] of owner) spring(i, o, 40 + 6 * Math.sqrt(clusterSize.get(o) || 1), 0.09, a);
    for (const [x, y] of G.links) {
      if (!visSet.has(x) || !visSet.has(y)) continue;
      const both = anchors.has(x) && anchors.has(y);
      if (owner.get(x) === y || owner.get(y) === x) continue;
      const sameCluster = owner.get(x) !== undefined && owner.get(x) === owner.get(y);
      spring(x, y, both ? 300 : 70, both ? 0.004 : sameCluster ? 0.004 : 0.0006, a);
    }
    for (const i of vis) {
      const n = G.nodes[i];
      if (drag && drag.node === i) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.62; n.vy *= 0.62;
      n.x += n.vx; n.y += n.vy;
    }
  }
  function spring(i, j, len, k, a) {
    const ni = G.nodes[i], nj = G.nodes[j];
    const dx = nj.x - ni.x, dy = nj.y - ni.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const f = (d - len) * k * a, fx = (dx / d) * f, fy = (dy / d) * f;
    const wi = anchors.has(i) ? 0.15 : 1, wj = anchors.has(j) ? 0.15 : 1;
    ni.vx += fx * wi; ni.vy += fy * wi; nj.vx -= fx * wj; nj.vy -= fy * wj;
  }
  function reheat(a) {
    alpha = Math.max(alpha, a);
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function loop() {
    if (alpha > 0.02) { tick(alpha); alpha *= 0.975; }
    draw();
    if (alpha > 0.02 || drag) requestAnimationFrame(loop); else running = false;
  }

  // ---------- drawing ----------
  const radius = (i) => anchors.has(i) ? 11 + Math.sqrt(G.nodes[i].d) * 1.9 : 3 + Math.sqrt(G.nodes[i].d) * 1.15;
  const toScreen = (n) => [(n.x - view.x) * view.k + W / 2, (n.y - view.y) * view.k + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / view.k + view.x, (sy - H / 2) / view.k + view.y];

  function draw() {
    if (!G) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const focus = hover >= 0 ? hover : selected;
    const near = focus >= 0 ? new Set([focus, ...adj[focus]]) : null;

    ctx.lineWidth = 1;
    for (const [a, b] of G.links) {
      if (!visSet.has(a) || !visSet.has(b)) continue;
      let al;
      if (focus >= 0) al = a === focus || b === focus ? 0.75 : 0.025;
      else al = owner.get(a) === b || owner.get(b) === a ? 0.16 : anchors.has(a) && anchors.has(b) ? 0.22 : 0.045;
      const [x1, y1] = toScreen(G.nodes[a]), [x2, y2] = toScreen(G.nodes[b]);
      ctx.strokeStyle = focus >= 0 && al > 0.5 ? `rgba(226,187,85,${al})` : `rgba(236,226,200,${al})`;
      ctx.lineWidth = focus >= 0 && al > 0.5 ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    const order = vis.slice().sort((a, b) => (anchors.has(a) - anchors.has(b)));
    for (const i of order) {
      const n = G.nodes[i], [x, y] = toScreen(n), r = radius(i) * Math.max(0.6, Math.min(view.k, 2.2));
      ctx.globalAlpha = near && !near.has(i) ? 0.18 : 1;
      ctx.fillStyle = COLORS[n.c] || '#ccc';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (anchors.has(i) || i === selected) {
        ctx.strokeStyle = i === selected ? '#fff6dc' : 'rgba(20,16,10,.9)';
        ctx.lineWidth = i === selected ? 3 : 2;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // labels in screen space
    for (const i of order) {
      const n = G.nodes[i], isA = anchors.has(i);
      const show = isA || i === focus || (near && near.has(i)) || view.k > 1.7;
      if (!show) continue;
      if (near && !near.has(i) && !isA) continue;
      const [x, y] = toScreen(n), r = radius(i) * Math.max(0.6, Math.min(view.k, 2.2));
      ctx.font = `${isA ? 'bold 14px' : '12px'} "Palatino Linotype", Palatino, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,13,9,.92)';
      ctx.globalAlpha = near && !near.has(i) ? 0.35 : 1;
      ctx.strokeText(n.t, x, y + r + 14);
      ctx.fillStyle = isA ? '#f4ecd8' : '#d9ccad';
      ctx.fillText(n.t, x, y + r + 14);
    }
    ctx.globalAlpha = 1;
  }

  function fit() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const i of vis) { const n = G.nodes[i]; minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); }
    view.x = (minX + maxX) / 2; view.y = (minY + maxY) / 2;
    view.k = Math.min(W / (maxX - minX + 160), H / (maxY - minY + 160), 1.4);
  }

  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = wrap.clientWidth; H = wrap.clientHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    draw();
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- interaction ----------
  function nodeAt(sx, sy) {
    let best = -1, bestD = Infinity;
    for (const i of vis) {
      const [x, y] = toScreen(G.nodes[i]);
      const r = radius(i) * Math.max(0.6, Math.min(view.k, 2.2)) + 4;
      const d = (x - sx) ** 2 + (y - sy) ** 2;
      if (d < r * r && d < bestD) { best = i; bestD = d; }
    }
    return best;
  }
  const pos = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  canvas.addEventListener('mousedown', (e) => {
    if (!G) return;
    const [sx, sy] = pos(e), i = nodeAt(sx, sy);
    drag = { node: i, sx, sy, vx: view.x, vy: view.y, moved: false };
    canvas.classList.add('grabbing');
    if (i >= 0) reheat(0.25);
  });
  window.addEventListener('mousemove', (e) => {
    if (!G) return;
    const [sx, sy] = pos(e);
    if (drag) {
      if (Math.abs(sx - drag.sx) + Math.abs(sy - drag.sy) > 4) drag.moved = true;
      if (drag.node >= 0) {
        const [wx, wy] = toWorld(sx, sy);
        G.nodes[drag.node].x = wx; G.nodes[drag.node].y = wy;
        reheat(0.15);
      } else {
        view.x = drag.vx - (sx - drag.sx) / view.k;
        view.y = drag.vy - (sy - drag.sy) / view.k;
        draw();
      }
      return;
    }
    if (e.target !== canvas) return;
    const i = nodeAt(sx, sy);
    if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : ''; draw(); }
    if (i >= 0) {
      const n = G.nodes[i];
      tip.innerHTML = `<b>${esc(n.t)}</b><span>${esc(n.s)} · ${n.d} Verbindungen</span>`;
      tip.style.left = sx + 14 + 'px'; tip.style.top = sy + 14 + 'px';
      tip.classList.add('show');
    } else tip.classList.remove('show');
  });
  window.addEventListener('mouseup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    canvas.classList.remove('grabbing');
    if (!d.moved) select(d.node);
  });
  canvas.addEventListener('mouseleave', () => { hover = -1; tip.classList.remove('show'); draw(); });
  canvas.addEventListener('dblclick', (e) => {
    const i = nodeAt(...pos(e));
    if (i >= 0) location.href = G.nodes[i].h;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [sx, sy] = pos(e), [wx, wy] = toWorld(sx, sy);
    view.k = Math.max(0.15, Math.min(5, view.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    view.x = wx - (sx - W / 2) / view.k; view.y = wy - (sy - H / 2) / view.k;
    draw();
  }, { passive: false });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') select(-1); });

  function select(i) {
    selected = i;
    if (i < 0) { info.hidden = true; draw(); return; }
    const n = G.nodes[i];
    const neigh = [...adj[i]].sort((a, b) => G.nodes[b].d - G.nodes[a].d);
    info.innerHTML = `
      <button class="map-close" title="Schliessen">&times;</button>
      <div class="mi-cat" style="color:${COLORS[n.c]}">${esc(n.s)}</div>
      <h3><a href="${n.h}">${esc(n.t)}</a></h3>
      <a class="mi-open" href="${n.h}">Eintrag öffnen &rarr;</a>
      <div class="mi-sub">${n.d} Verbindungen</div>
      <ul>${neigh.map((j) => `<li><a href="#" data-node="${j}"><i style="background:${COLORS[G.nodes[j].c]}"></i>${esc(G.nodes[j].t)}</a>${visSet.has(j) ? '' : ' <small>(ausgeblendet)</small>'}</li>`).join('')}</ul>`;
    info.hidden = false;
    draw();
  }
  info.addEventListener('click', (e) => {
    if (e.target.closest('.map-close')) { select(-1); return; }
    const a = e.target.closest('[data-node]');
    if (!a) return;
    e.preventDefault();
    focusNode(+a.dataset.node);
  });

  function focusNode(i) {
    const n = G.nodes[i];
    if (!visSet.has(i)) {
      hidden.delete(n.c);
      if (n.d < minDeg) { minDeg = Math.max(1, n.d); minDegSel.value = [1, 2, 3, 5, 8].filter((v) => v <= minDeg).pop(); minDeg = +minDegSel.value; }
      buildLegend(); rebuild(false);
    }
    view.x = n.x; view.y = n.y; view.k = Math.max(view.k, 1.2);
    select(i);
  }

  document.getElementById('mapModes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (!b || !G) return;
    mode = b.dataset.mode;
    history.replaceState(null, '', '#' + mode);
    document.querySelectorAll('#mapModes button').forEach((x) => x.classList.toggle('active', x === b));
    G.nodes.forEach((n) => { n.placed = false; });
    rebuild(true);
  });
  minDegSel.addEventListener('change', () => { minDeg = +minDegSel.value; rebuild(false); });
  legend.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    const c = b.dataset.cat;
    hidden.has(c) ? hidden.delete(c) : hidden.add(c);
    buildLegend(); rebuild(false);
  });
  find.addEventListener('change', () => {
    const q = find.value.trim().toLowerCase();
    if (!q || !G) return;
    let i = G.nodes.findIndex((n) => n.t.toLowerCase() === q);
    if (i < 0) i = G.nodes.findIndex((n) => n.t.toLowerCase().includes(q));
    if (i >= 0) { focusNode(i); find.value = ''; find.blur(); }
  });

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
})();
