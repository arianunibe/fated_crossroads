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
  const RECENT = 4; // "Aktuelles Geschehen" = the last 4 sessions up to the slider position
  const NOTES = {
    open: 'Rot umrandet: Einträge mit offenen ⚠️-Fragen – je grösser der Ring, desto mehr Fragen.',
    recent: `Leuchtend: kam in den letzten ${RECENT} Sessions (bis zum Stand des Reglers) vor.`,
    bridges: 'Weiss umrandet: Einträge, die besonders viele Gruppen miteinander verbinden (hängt vom Modus ab).',
    quests: 'Orange: aktive Quests · Grün: abgeschlossene Quests.',
  };

  const $ = (id) => document.getElementById(id);
  const wrap = $('mapWrap');
  if (!wrap) return;
  const canvas = $('mapCanvas'), ctx = canvas.getContext('2d');
  const tip = $('mapTip'), info = $('mapInfo'), legend = $('mapLegend');
  const minDegSel = $('mapMinDeg'), find = $('mapFind'), names = $('mapNames');
  const sess = $('mapSess'), sessVal = $('mapSessVal'), overlaySel = $('mapOverlay'), overlayNote = $('mapOverlayNote');

  let G = null, adj = [];
  let mode = MODES[location.hash.slice(1)] ? location.hash.slice(1) : 'characters';
  let minDeg = 2, sessMax = 0, overlay = '';
  const hidden = new Set();
  let vis = [], visSet = new Set(), anchors = new Set(), owner = new Map();
  let emph = new Set(), path = [], pathSet = new Set(), pathNote = '';
  let alpha = 0, running = false;
  let view = { x: 0, y: 0, k: 1 };
  let hover = -1, selected = -1, drag = null;
  let W = 0, H = 0, DPR = 1;
  document.querySelectorAll('#mapModes button').forEach((x) => x.classList.toggle('active', x.dataset.mode === mode));

  // ---------- data ----------
  fetch('graph.json').then((r) => r.json()).then((data) => {
    G = data;
    adj = G.nodes.map(() => new Set());
    for (const [a, b] of G.links) { adj[a].add(b); adj[b].add(a); }
    G.nodes.forEach((n) => { n.x = (Math.random() - 0.5) * 600; n.y = (Math.random() - 0.5) * 600; n.vx = 0; n.vy = 0; });
    names.innerHTML = G.nodes.map((n) => `<option value="${esc(n.t)}">`).join('');
    sessMax = G.last;
    // shareable views: ?session=20&hervorheben=open&von=Vasili&nach=Jaya
    const qs = new URLSearchParams(location.search);
    if (+qs.get('session') >= 1 && +qs.get('session') <= G.last) { sessMax = +qs.get('session'); sess.value = sessMax; sessVal.textContent = sessMax; }
    if (NOTES[qs.get('hervorheben')]) { overlay = qs.get('hervorheben'); overlaySel.value = overlay; }
    buildLegend();
    rebuild(true);
    if (qs.get('von') && qs.get('nach')) {
      $('mapPathA').value = qs.get('von'); $('mapPathB').value = qs.get('nach'); $('mapPath').open = true;
      $('mapPathGo').click();
    }
  });

  function buildLegend() {
    legend.innerHTML = G.cats.map(([c, l]) =>
      `<button data-cat="${c}" class="${hidden.has(c) ? 'off' : ''}"><i style="background:${COLORS[c]}"></i>${l}</button>`).join('');
  }

  // an entry "exists" at the slider position if it appeared in a session up to then;
  // entries without any session (background knowledge) always exist
  const appeared = (i) => !G.nodes[i].ss || G.nodes[i].ss[0] <= sessMax;
  const lastSeen = (i) => { const ss = G.nodes[i].ss; if (!ss) return 0; let l = 0; for (const s of ss) if (s <= sessMax) l = s; return l; };
  const questState = (n) => !n.st ? '' : /^abgeschlossen/i.test(n.st) ? 'done' : /^aktiv/i.test(n.st) ? 'active' : 'other';

  // ---------- which nodes, which anchors, which cluster ----------
  function rebuild(first) {
    const M = MODES[mode];
    const idxs = G.nodes.map((_, i) => i).filter((i) => !hidden.has(G.nodes[i].c) && appeared(i));
    const always = idxs.filter((i) => M.always.includes(G.nodes[i].c));
    const pool = idxs.filter((i) => M.pool.includes(G.nodes[i].c)).sort((a, b) => G.nodes[b].d - G.nodes[a].d);
    anchors = new Set([...always, ...pool.slice(0, M.top)]);
    vis = idxs.filter((i) => anchors.has(i) || G.nodes[i].d >= minDeg);
    for (const i of pathSet) if (!vis.includes(i)) vis.push(i);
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

    const list = [...anchors];
    const R = 220 + list.length * 22;
    list.forEach((a, k) => {
      const ang = (k / list.length) * Math.PI * 2;
      if (first || !G.nodes[a].placed) { G.nodes[a].x = Math.cos(ang) * R; G.nodes[a].y = Math.sin(ang) * R; }
    });
    for (const i of vis) {
      const n = G.nodes[i];
      if (anchors.has(i)) { n.placed = true; continue; }
      if (!first && n.placed) continue; // keep entries that were already on the map where they are
      const o = owner.get(i);
      const base = o !== undefined ? G.nodes[o] : { x: 0, y: 0 };
      n.x = base.x + (Math.random() - 0.5) * 80;
      n.y = base.y + (Math.random() - 0.5) * 80;
      n.vx = n.vy = 0; n.placed = true;
    }
    if (selected >= 0 && !visSet.has(selected)) select(-1);
    computeOverlay();
    for (let t = 0; t < (first ? 120 : 40); t++) tick(1 - t / 160);
    if (first) fit();
    reheat(first ? 0.6 : 0.35);
  }

  // ---------- optional highlights ----------
  function computeOverlay() {
    emph = new Set();
    overlayNote.textContent = NOTES[overlay] || '';
    if (overlay === 'open') vis.forEach((i) => { if (G.nodes[i].q) emph.add(i); });
    if (overlay === 'recent') vis.forEach((i) => { const l = lastSeen(i); if (l && l > sessMax - RECENT) emph.add(i); });
    if (overlay === 'quests') vis.forEach((i) => { if (G.nodes[i].c === 'quests') emph.add(i); });
    if (overlay === 'bridges') {
      // how many different clusters does an entry's neighbourhood touch?
      const score = [];
      for (const i of vis) {
        if (anchors.has(i)) continue;
        const cl = new Set();
        for (const n of adj[i]) if (visSet.has(n)) cl.add(anchors.has(n) ? n : owner.get(n));
        cl.delete(undefined);
        score.push([i, cl.size]);
      }
      score.sort((a, b) => b[1] - a[1]);
      score.filter(([, s]) => s >= 3).slice(0, 15).forEach(([i]) => emph.add(i));
    }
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
  const scaleR = (i) => radius(i) * Math.max(0.6, Math.min(view.k, 2.2));
  const toScreen = (n) => [(n.x - view.x) * view.k + W / 2, (n.y - view.y) * view.k + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / view.k + view.x, (sy - H / 2) / view.k + view.y];

  function draw() {
    if (!G) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const focus = hover >= 0 ? hover : selected;
    // what is in the spotlight: hover/selection > path > optional highlight
    let lit = null;
    if (focus >= 0) lit = new Set([focus, ...adj[focus]]);
    else if (path.length) lit = pathSet;
    else if (overlay && emph.size) lit = emph;
    const pathEdge = new Set();
    for (let k = 0; k + 1 < path.length; k++) pathEdge.add(`${path[k]}-${path[k + 1]}`).add(`${path[k + 1]}-${path[k]}`);

    for (const [a, b] of G.links) {
      if (!visSet.has(a) || !visSet.has(b)) continue;
      let al, gold = false, w = 1;
      if (focus >= 0) { gold = a === focus || b === focus; al = gold ? 0.75 : 0.025; w = gold ? 1.6 : 1; }
      else if (path.length) { gold = pathEdge.has(`${a}-${b}`); al = gold ? 0.95 : 0.025; w = gold ? 3 : 1; }
      else {
        al = owner.get(a) === b || owner.get(b) === a ? 0.16 : anchors.has(a) && anchors.has(b) ? 0.22 : 0.045;
        if (lit && !(lit.has(a) && lit.has(b))) al *= 0.35;
      }
      const [x1, y1] = toScreen(G.nodes[a]), [x2, y2] = toScreen(G.nodes[b]);
      ctx.strokeStyle = gold ? `rgba(226,187,85,${al})` : `rgba(236,226,200,${al})`;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    const order = vis.slice().sort((a, b) => (anchors.has(a) - anchors.has(b)) || ((lit && lit.has(a)) - (lit && lit.has(b))));
    for (const i of order) {
      const n = G.nodes[i], [x, y] = toScreen(n), r = scaleR(i);
      const dim = lit && !lit.has(i);
      ctx.globalAlpha = dim ? 0.15 : 1;
      if (!dim && overlay === 'recent' && emph.has(i) && focus < 0 && !path.length) { ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 18; }
      ctx.fillStyle = COLORS[n.c] || '#ccc';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (anchors.has(i) || i === selected) {
        ctx.strokeStyle = i === selected ? '#fff6dc' : 'rgba(20,16,10,.9)';
        ctx.lineWidth = i === selected ? 3 : 2;
        ctx.stroke();
      }
      if (!dim && focus < 0 && !path.length) ring(i, x, y, r);
      if (pathSet.has(i) && focus < 0) { ctx.strokeStyle = '#e2bb55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;

    // labels in screen space, most important first; a label that would overlap one already
    // drawn is skipped (it shows on hover or when zoomed in further)
    const cands = [];
    for (const i of order) {
      const n = G.nodes[i], isA = anchors.has(i), isLit = lit && lit.has(i);
      if (!(isA || isLit || view.k > 1.7)) continue;
      if (lit && !isLit && !isA) continue;
      const must = i === focus || i === selected || (path.length && pathSet.has(i) && focus < 0);
      const prio = must ? 1e6 : isA ? 1e5 + n.d : isLit ? 1e4 + (n.q || 0) * 50 + n.d : n.d;
      cands.push([i, prio, must]);
    }
    cands.sort((a, b) => b[1] - a[1]);
    const placed = [];
    ctx.textAlign = 'center';
    for (const [i, , must] of cands) {
      const n = G.nodes[i], isA = anchors.has(i), isLit = lit && lit.has(i);
      const [x, y] = toScreen(n), r = scaleR(i);
      let label = n.t;
      if (overlay === 'open' && n.q && isLit && focus < 0 && !path.length) label += ` (${n.q})`;
      if (path.length && pathSet.has(i) && focus < 0) label = `${path.indexOf(i) + 1}. ${n.t}`;
      ctx.font = `${isA || isLit ? 'bold ' : ''}${isA ? 14 : 12}px "Palatino Linotype", Palatino, Georgia, serif`;
      const w = ctx.measureText(label).width, ly = y + r + 14;
      const box = [x - w / 2 - 3, ly - 12, x + w / 2 + 3, ly + 4];
      if (!must && placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
      placed.push(box);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(16,13,9,.92)';
      ctx.globalAlpha = lit && !isLit ? 0.35 : 1;
      ctx.strokeText(label, x, ly);
      ctx.fillStyle = isA ? '#f4ecd8' : '#d9ccad';
      ctx.fillText(label, x, ly);
    }
    ctx.globalAlpha = 1;
  }

  // ring for the optional highlights
  function ring(i, x, y, r) {
    if (!overlay || !emph.has(i)) return;
    const n = G.nodes[i];
    let color = null, extra = 4, width = 2.5;
    if (overlay === 'open') { color = '#ff5a4e'; extra = 4 + Math.sqrt(n.q) * 3; width = 2 + Math.min(n.q, 4) * 0.6; }
    if (overlay === 'bridges') color = '#fff6dc';
    if (overlay === 'quests') color = questState(n) === 'active' ? '#ff8a3d' : questState(n) === 'done' ? '#7fbf6a' : '#cdbfa0';
    if (!color) return;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.arc(x, y, r + extra, 0, Math.PI * 2); ctx.stroke();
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
      const r = scaleR(i) + 4;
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
      const extra = [n.q ? `${n.q} offene Fragen` : '', n.st ? `Status: ${n.st.split(' – ')[0]}` : ''].filter(Boolean).join(' · ');
      tip.innerHTML = `<b>${esc(n.t)}</b><span>${esc(n.s)} · ${n.d} Verbindungen</span>${extra ? `<span>${esc(extra)}</span>` : ''}`;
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
    // zoom proportional to the scroll distance: trackpads send many tiny events, mouse wheels few big ones;
    // ctrlKey is set for trackpad pinch gestures, which send very small deltas
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    const speed = e.ctrlKey ? 0.006 : 0.0012;
    const factor = Math.exp(-Math.max(-150, Math.min(150, dy)) * speed);
    view.k = Math.max(0.15, Math.min(5, view.k * factor));
    view.x = wx - (sx - W / 2) / view.k; view.y = wy - (sy - H / 2) / view.k;
    draw();
  }, { passive: false });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { select(-1); } });

  function select(i) {
    selected = i;
    if (i < 0) { if (path.length) showPath(); else info.hidden = true; draw(); return; }
    const n = G.nodes[i];
    const neigh = [...adj[i]].sort((a, b) => G.nodes[b].d - G.nodes[a].d);
    const facts = [
      n.ss ? `<div class="mi-fact">Sessions: ${n.ss.join(', ')}</div>` : '<div class="mi-fact">Hintergrundwissen (keiner Session zugeordnet)</div>',
      n.q ? `<div class="mi-fact mi-open-q">${n.q} offene Frage${n.q > 1 ? 'n' : ''} (⚠️)</div>` : '',
      n.st ? `<div class="mi-fact">Status: ${esc(n.st)}</div>` : '',
    ].join('');
    info.innerHTML = `
      <button class="map-close" title="Schliessen">&times;</button>
      <div class="mi-cat" style="color:${COLORS[n.c]}">${esc(n.s)}</div>
      <h3><a href="${n.h}">${esc(n.t)}</a></h3>
      <a class="mi-open" href="${n.h}">Eintrag öffnen &rarr;</a>
      ${facts}
      <div class="mi-sub">${n.d} Verbindungen</div>
      <ul>${neigh.map((j) => `<li><a href="#" data-node="${j}"><i style="background:${COLORS[G.nodes[j].c]}"></i>${esc(G.nodes[j].t)}</a>${visSet.has(j) ? '' : ' <small>(ausgeblendet)</small>'}</li>`).join('')}</ul>`;
    info.hidden = false;
    draw();
  }
  info.addEventListener('click', (e) => {
    if (e.target.closest('.map-close')) { selected = -1; if (path.length) clearPath(); info.hidden = true; draw(); return; }
    const a = e.target.closest('[data-node]');
    if (!a) return;
    e.preventDefault();
    focusNode(+a.dataset.node);
  });

  function makeVisible(i) {
    const n = G.nodes[i];
    let changed = false;
    if (hidden.has(n.c)) { hidden.delete(n.c); buildLegend(); changed = true; }
    if (!appeared(i)) { sessMax = n.ss[0]; sess.value = sessMax; sessVal.textContent = sessMax; changed = true; }
    if (n.d < minDeg) { minDeg = 1; minDegSel.value = '1'; changed = true; }
    return changed;
  }
  function focusNode(i) {
    if (!visSet.has(i) && makeVisible(i)) rebuild(false);
    const n = G.nodes[i];
    view.x = n.x; view.y = n.y; view.k = Math.max(view.k, 1.2);
    select(i);
  }

  // ---------- path finder ----------
  function findIndex(q) {
    q = q.trim().toLowerCase();
    if (!q) return -1;
    let i = G.nodes.findIndex((n) => n.t.toLowerCase() === q);
    if (i < 0) i = G.nodes.findIndex((n) => n.t.toLowerCase().includes(q));
    return i;
  }
  // avoidPCs: do not route through player characters (they link to almost everything)
  function shortestPath(a, b, avoidPCs) {
    const prev = new Map([[a, -1]]), queue = [a];
    while (queue.length) {
      const x = queue.shift();
      if (x === b) break;
      for (const y of adj[x]) {
        if (prev.has(y)) continue;
        if (avoidPCs && y !== b && G.nodes[y].c === 'characters') continue;
        prev.set(y, x); queue.push(y);
      }
    }
    if (!prev.has(b)) return [];
    const out = [];
    for (let x = b; x !== -1; x = prev.get(x)) out.unshift(x);
    return out;
  }
  function showPath() {
    info.innerHTML = `
      <button class="map-close" title="Schliessen">&times;</button>
      <div class="mi-cat">Verbindung</div>
      <h3>${path.length - 1} Schritt${path.length > 2 ? 'e' : ''}</h3>
      <ol class="mi-path">${path.map((j) => `<li><a href="#" data-node="${j}"><i style="background:${COLORS[G.nodes[j].c]}"></i>${esc(G.nodes[j].t)}</a></li>`).join('')}</ol>
      ${pathNote ? `<div class="mi-fact mi-open-q">${pathNote}</div>` : ''}
      <div class="mi-fact">Kürzeste Kette von Verlinkungen zwischen den beiden Einträgen. Klick auf einen Namen zeigt ihn im Netz.</div>`;
    info.hidden = false;
  }
  function clearPath() { path = []; pathSet = new Set(); rebuild(false); }
  $('mapPathGo').addEventListener('click', () => {
    if (!G) return;
    const a = findIndex($('mapPathA').value), b = findIndex($('mapPathB').value);
    if (a < 0 || b < 0 || a === b) { overlayNote.textContent = 'Bitte zwei verschiedene Einträge aus der Liste wählen.'; return; }
    let p = shortestPath(a, b, $('mapPathAvoid').checked);
    pathNote = '';
    if (!p.length && $('mapPathAvoid').checked) { p = shortestPath(a, b, false); pathNote = 'Ohne Spielercharaktere gibt es keine Verbindung – diese führt über einen.'; }
    if (!p.length) { overlayNote.textContent = 'Keine Verbindung gefunden.'; return; }
    path = p; pathSet = new Set(p);
    selected = -1;
    rebuild(false);
    // zoom to the whole path
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const i of p) { const n = G.nodes[i]; minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); }
    view.x = (minX + maxX) / 2; view.y = (minY + maxY) / 2;
    view.k = Math.max(0.3, Math.min(W / (maxX - minX + 400), H / (maxY - minY + 300), 1.6));
    showPath(); draw();
  });
  $('mapPathClear').addEventListener('click', () => { $('mapPathA').value = ''; $('mapPathB').value = ''; info.hidden = true; clearPath(); });

  // ---------- controls ----------
  $('mapModes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (!b || !G) return;
    mode = b.dataset.mode;
    history.replaceState(null, '', '#' + mode);
    document.querySelectorAll('#mapModes button').forEach((x) => x.classList.toggle('active', x === b));
    G.nodes.forEach((n) => { n.placed = false; });
    rebuild(true);
  });
  minDegSel.addEventListener('change', () => { minDeg = +minDegSel.value; rebuild(false); });
  overlaySel.addEventListener('change', () => { overlay = overlaySel.value; computeOverlay(); draw(); });
  let sessTimer = null;
  sess.addEventListener('input', () => {
    sessMax = +sess.value; sessVal.textContent = sessMax;
    clearTimeout(sessTimer);
    sessTimer = setTimeout(() => rebuild(false), 60);
  });
  legend.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    const c = b.dataset.cat;
    hidden.has(c) ? hidden.delete(c) : hidden.add(c);
    buildLegend(); rebuild(false);
  });
  find.addEventListener('change', () => {
    if (!G) return;
    const i = findIndex(find.value);
    if (i >= 0) { focusNode(i); find.value = ''; find.blur(); }
  });

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
})();
