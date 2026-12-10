// Builds the website from the Markdown wiki in _source/wiki.
// Usage:  node _source/build.mjs            (writes into the repository root)
//         node _source/build.mjs <outDir>   (writes somewhere else, e.g. for comparing)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WIKI = path.join(HERE, 'wiki');
const ROOT = path.resolve(HERE, '..');
const OUT = path.resolve(process.argv[2] || ROOT);

// Order here = order in the sidebar and on the home page.
const CATS = [
  ['characters', 'Charaktere', 'Die Spielergruppe'],
  ['npcs', 'NPCs', 'Nicht-Spieler-Charaktere'],
  ['factions', 'Fraktionen', 'Gruppen, Familien, Organisationen'],
  ['places', 'Orte', 'Städte, Regionen, Gebäude'],
  ['geography', 'Geografie', 'Flüsse, Gebirge, Landschaften'],
  ['deities', 'Gottheiten', 'Götter & übernatürliche Mächte'],
  ['creatures', 'Kreaturen', 'Monster & Wesen'],
  ['items', 'Gegenstände', 'Ausrüstung & besondere Objekte'],
  ['lore', 'Hintergrundwissen', 'Mythologie, Geschichte, Rätsel'],
  ['quests', 'Quests', 'Aufträge, aktiv & abgeschlossen'],
  ['sources', 'Quellen', 'In-World-Autoren & Zitate'],
  ['calendar', 'Kalender', 'Zeitrechnung, Feste'],
  ['timeline', 'Zeitleiste', 'Session für Session'],
];
const CAT_LABEL = Object.fromEntries(CATS.map(([f, l]) => [f, l]));

const warnings = [];

// ---------- helpers ----------
const escText = (s) => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

function parseFrontmatter(src, file) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) throw new Error(`${file}: missing frontmatter`);
  const meta = {};
  const unquote = (s) => s.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
  // a [list] may continue on indented following lines
  const lines = m[1].split(/\r?\n/).reduce((acc, l) => {
    if (/^\s+\S/.test(l) && acc.length) acc[acc.length - 1] += ' ' + l.trim();
    else acc.push(l);
    return acc;
  }, []);
  for (const line of lines) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      v = v.slice(1, -1).trim();
      v = v ? v.split(',').map((x) => unquote(x.trim())).filter(Boolean) : [];
    } else v = unquote(v);
    meta[kv[1]] = v;
  }
  return { meta, body: src.slice(m[0].length) };
}

// ---------- load entries ----------
const entries = [];
for (const [folder] of CATS) {
  const dir = path.join(WIKI, folder);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const file = path.join(dir, f);
    const { meta, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'), file);
    entries.push({
      folder,
      slug: f.slice(0, -3),
      title: meta.name || f.slice(0, -3),
      aliases: Array.isArray(meta.aliases) ? meta.aliases : [],
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      category: meta.category || CAT_LABEL[folder],
      status: typeof meta.status === 'string' ? meta.status : '',
      body: body.replace(/\r\n/g, '\n'),
    });
  }
}
const backlinks = new Map(); // target entry -> Set of "folder/slug" that link to it
const byPath = new Map(entries.map((e) => [`${e.folder}/${e.slug}`, e]));
const bySlug = new Map();
for (const e of entries) {
  if (bySlug.has(e.slug)) warnings.push(`duplicate file name "${e.slug}" in ${bySlug.get(e.slug).folder} and ${e.folder}`);
  bySlug.set(e.slug, e);
}

// ---------- inline markdown ----------
function inline(text, ctx) {
  const links = [];
  // [[target|label]] or [[target]]; may span a line break
  text = text.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (_, target, label) => {
    const slug = target.trim().split('/').pop();
    const e = bySlug.get(slug);
    label = (label ?? (e ? e.title : slug)).trim();
    let html;
    if (e) {
      html = `<a class="wikilink" href="../${e.folder}/${e.slug}.html" data-cat="${e.folder}">${escAttr(label)}</a>`;
      if (ctx !== `${e.folder}/${e.slug}`) (backlinks.get(e) || backlinks.set(e, new Set()).get(e)).add(ctx);
    }
    else {
      warnings.push(`${ctx}: link to missing entry "${target}"`);
      html = `<span class="wikilink missing" title="Eintrag noch nicht vorhanden">${escAttr(label)}</span>`;
    }
    links.push(html);
    return `\u0000${links.length - 1}\u0000`;
  });
  // ![alt](src) — src relative to the page, e.g. ../images/x.jpeg
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
    links.push(`<img src="${escAttr(src)}" alt="${escAttr(alt)}" loading="lazy">`);
    return `\u0000${links.length - 1}\u0000`;
  });
  text = escText(text);
  text = text.replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>');
  text = text.replace(/(^|[^*\w])\*(?![\s*])(.+?)(?<![\s*])\*(?![*\w])/gs, '$1<em>$2</em>');
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, l, u) => `<a href="${escAttr(u)}">${l}</a>`);
  text = text.replace(/ {2,}\n/g, '<br />\n');
  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => links[+i]);
}

// ---------- block markdown ----------
const LIST_RE = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
// COMPAT=1 imitates the old generator's list bugs; only used to verify the generator against the old site.
const COMPAT = process.env.COMPAT === '1';
const indentOf = (l) => {
  const n = l.match(/^\s*/)[0].replace(/\t/g, '    ').length;
  return COMPAT ? n - (n % 4) : n;
};

function renderList(lines, ctx) {
  // lines: raw lines belonging to one list (first line is an item at base indent)
  const base = indentOf(lines[0]);
  const ordered = /^\s*\d+\./.test(lines[0]);
  const items = [];
  let loose = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = l.match(LIST_RE);
    if (m && indentOf(l) <= base) {
      items.push({ text: [m[3]], sub: [] });
    } else if (l.trim() === '') {
      const next = lines.slice(i + 1).find((x) => x.trim() !== '');
      if (next && next.match(LIST_RE) && indentOf(next) <= base) loose = true;
      const cur = items[items.length - 1];
      if (cur.sub.length) cur.sub.push(l);
    } else {
      const cur = items[items.length - 1];
      if (m || cur.sub.length) cur.sub.push(l);
      else cur.text.push(l);
    }
  }
  const tag = ordered ? 'ol' : 'ul';
  const out = [`<${tag}>`];
  for (const it of items) {
    let inner = inline(it.text.join('\n').replace(/\s+$/, ''), ctx);
    if (loose) inner = `<p>${inner}</p>`;
    const sub = it.sub.filter((x, i, a) => !(x.trim() === '' && i === a.length - 1));
    if (sub.length) inner += '\n' + renderBlocks(dedent(sub), ctx);
    out.push(`<li>${inner}</li>`);
  }
  out.push(`</${tag}>`);
  return out.join('\n');
}

function dedent(lines) {
  const min = Math.min(...lines.filter((l) => l.trim()).map(indentOf));
  return lines.map((l) => l.replace(/\t/g, '    ').slice(Math.min(min, indentOf(l))));
}

function renderTable(lines, ctx) {
  // "\|" inside a cell (e.g. in [[link\|label]]) is a literal pipe, not a column break
  const cells = (l) =>
    l.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, '|'), ctx));
  const head = cells(lines[0]);
  const rows = lines.slice(2).map(cells);
  const out = ['<table>', '<thead>', '<tr>', ...head.map((c) => `<th>${c}</th>`), '</tr>', '</thead>', '<tbody>'];
  for (const r of rows) out.push('<tr>', ...r.map((c) => `<td>${c}</td>`), '</tr>');
  out.push('</tbody>', '</table>');
  return out.join('\n');
}

function renderBlocks(lines, ctx) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.trim() === '') { i++; continue; }
    const h = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2], ctx)}</h${h[1].length}>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push('<hr />'); i++; continue; }
    if (/^\s*\|/.test(l) && lines[i + 1] && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const start = i;
      while (i < lines.length && /^\s*\|/.test(lines[i])) i++;
      out.push(renderTable(lines.slice(start, i), ctx));
      continue;
    }
    if (l.startsWith('>')) {
      const start = i;
      while (i < lines.length && lines[i].trim() !== '' ) i++;
      out.push(`<blockquote>\n${renderBlocks(lines.slice(start, i).map((x) => x.replace(/^>\s?/, '')), ctx)}\n</blockquote>`);
      continue;
    }
    if (LIST_RE.test(l)) {
      const base = indentOf(l);
      const start = i++;
      while (i < lines.length) {
        const x = lines[i];
        if (x.trim() === '') {
          const next = lines.slice(i + 1).find((y) => y.trim() !== '');
          if (next && (indentOf(next) > base || (LIST_RE.test(next) && indentOf(next) === base))) { i++; continue; }
          break;
        }
        if (/^#{1,6}\s/.test(x) || (/^\s*\|/.test(x))) break;
        if (indentOf(x) < base) break;
        i++;
      }
      out.push(renderList(lines.slice(start, i), ctx));
      continue;
    }
    // paragraph: until blank line, heading, list or table
    const start = i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^#{1,6}\s/.test(lines[i]) &&
      (COMPAT || !LIST_RE.test(lines[i])) &&
      !/^\s*\|/.test(lines[i]) &&
      !/^\s*(-{3,}|\*{3,})\s*$/.test(lines[i])
    ) i++;
    out.push(`<p>${inline(lines.slice(start, i).join('\n').trim(), ctx)}</p>`);
  }
  return out.join('\n');
}

const renderMarkdown = (body, ctx) => renderBlocks(body.split('\n'), ctx);

// ---------- page templates ----------
// kind: 'entry' (a wiki page), 'list' (eintraege.html) or 'map' (index.html)
function sidebar(prefix, activeFolder, kind) {
  const items = CATS.map(([f, l]) =>
    kind === 'list'
      ? `<a class="nav-item" href="#${f}">${l}</a>`
      : `<a class="nav-item ${f === activeFolder ? 'active' : ''}" href="${prefix}eintraege.html#${f}">${l}</a>`
  ).join('');
  const top = `<a class="nav-item nav-map ${kind === 'map' ? 'active' : ''}" href="${prefix}index.html">&#10022; Netzwerk</a><a class="nav-item ${kind === 'list' ? 'active' : ''}" href="${prefix}eintraege.html">&#9776; Alle Einträge</a>`;
  return `<button class="menu-toggle" id="menuToggle" aria-label="Menü">&#9776;</button>
<nav class="sidebar" id="sidebar">
  <div class="brand">
    <div class="brand-emblem">&#10018;</div>
    <div class="brand-text">
      <div class="brand-title">Bad Habbits</div>
      <div class="brand-sub">Kampagnen-Kompendium</div>
    </div>
  </div>
  <div class="search-box">
    <input id="searchInput" type="text" placeholder="Suchen … (Namen, Orte, Zettel …)" autocomplete="off">
    <div id="searchResults" class="search-results"></div>
  </div>
  <div class="nav-list nav-top">
    ${top}
  </div>
  <div class="nav-list">
    ${items}
  </div>
</nav>`;
}

// "Erwähnt in": every page that links here, entries grouped by category, sessions last
function backlinkBox(e) {
  const from = [...(backlinks.get(e) || [])].map((ctx) => byPath.get(ctx)).filter(Boolean);
  if (!from.length) return '';
  const link = (x) => `<a class="wikilink" href="../${x.folder}/${x.slug}.html" data-cat="${x.folder}">${escAttr(x.title)}</a>`;
  const groups = CATS.map(([f, l]) => {
    const list = sortEntries(f, from.filter((x) => x.folder === f));
    return list.length ? `<div class="bl-group"><span class="bl-label">${l}</span>${list.map(link).join(' · ')}</div>` : '';
  }).join('');
  return `
    <aside class="backlinks">
      <h2>Erwähnt in</h2>
      ${groups}
    </aside>`;
}

function entryPage(e, prose) {
  const status = e.status ? `<span class="status-pill status-${escAttr(e.status)}">${escText(e.status)}</span>` : '';
  const aliases = e.aliases.length ? `<div class="aliases">Auch bekannt als: ${escAttr(e.aliases.join(', '))}</div>` : '';
  const tags = e.tags.length
    ? `<div class="tags">${e.tags.map((t) => `<span class="tag">${escAttr(t)}</span>`).join('')}</div>`
    : '';
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escAttr(e.title)} · Bad Habbits Wiki</title>
<link rel="stylesheet" href="../style.css">
</head>
<body>

${sidebar('../', e.folder, 'entry')}

<main class="content">
  <div class="page">
    <div class="breadcrumb"><a href="../eintraege.html">Wiki</a> &rsaquo; <a href="../eintraege.html#${e.folder}">${CAT_LABEL[e.folder]}</a></div>
    <div class="page-head">
      <span class="cat-pill cat-${e.folder}">${escAttr(e.category)}</span>
      ${status}
      <h1>${escAttr(e.title)}</h1>
      ${aliases}
      ${tags}
    </div>
    <article class="prose">
      ${prose}
    </article>${backlinkBox(e)}
  </div>
</main>
<script src="../search.js"></script>
</body>
</html>
`;
}

const sessionNum = (e) => {
  const m = e.slug.match(/session-(\d+)/);
  return m ? +m[1] : 0;
};
const sortEntries = (folder, list) =>
  folder === 'timeline'
    ? list.sort((a, b) => sessionNum(a) - sessionNum(b))
    : list.sort((a, b) => (a.title.toLowerCase() < b.title.toLowerCase() ? -1 : a.title.toLowerCase() > b.title.toLowerCase() ? 1 : 0));

function listPage(lastSession) {
  const sections = CATS.map(([f, l, desc]) => {
    const list = sortEntries(f, entries.filter((e) => e.folder === f));
    const cards = list
      .map((e) => `<a class="entry-card" href="${e.folder}/${e.slug}.html"><div class="ec-title">${escAttr(e.title)}</div><div class="ec-sub">${escAttr(e.category)}</div></a>`)
      .join('');
    return `    <section class="cat-section" id="${f}">
      <h2>${l} <span style="font-size:13px;color:var(--muted);font-family:var(--font-body);">(${list.length})</span></h2>
      <div class="cat-desc">${escText(desc)}</div>
      <div class="cat-grid">${cards}</div>
    </section>`;
  }).join('\n\n');
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Bad Habbits — Kampagnen-Kompendium</title>
<link rel="stylesheet" href="style.css">
</head>
<body>

${sidebar('', null, 'list')}

<main class="content">
  <div class="hero">
    <div class="hero-emblem">&#10018;</div>
    <h1>Bad Habbits</h1>
    <p>Das Nachschlagewerk zu unserer D&amp;D-Kampagne — Charaktere, Orte, Fraktionen,
    Gottheiten und der volle Verlauf aller Sessions. Reine Leseansicht.</p>
    <div class="search-box">
      <input id="searchInputHero" type="text" placeholder="Suchen … (z.B. &quot;Karit&quot;, &quot;Narassi&quot;, &quot;Virtuoso&quot;)" autocomplete="off">
      <div id="searchResultsHero" class="search-results"></div>
    </div>
  </div>
  <div class="home-wrap">

${sections}

  </div>
  <footer class="site-footer">Gepflegt vom Spielleiter · nur Lesezugriff · zuletzt aktualisiert nach Session ${lastSession}</footer>
</main>
<script src="search.js"></script>
</body>
</html>
`;
}

function mapPage(lastSession) {
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Bad Habbits — Kampagnen-Kompendium</title>
<script>
  // the network map is made for desktop; phones and tablets get the list of entries
  if (window.matchMedia('(max-width: 860px), (pointer: coarse)').matches) location.replace('eintraege.html');
</script>
<link rel="stylesheet" href="style.css">
</head>
<body class="map-page">

${sidebar('', null, 'map')}

<main class="content map-content">
  <div class="map-wrap" id="mapWrap">
    <canvas id="mapCanvas"></canvas>
    <div class="map-controls">
      <div class="map-title">&#10022; Netzwerk</div>
      <div class="map-row" id="mapModes">
        <button data-mode="characters" class="active">Charaktere</button>
        <button data-mode="places">Orte</button>
        <button data-mode="concepts">Konzepte</button>
      </div>
      <label class="map-row">Mindestens
        <select id="mapMinDeg">
          <option value="1">1 Verbindung</option>
          <option value="2" selected>2 Verbindungen</option>
          <option value="3">3 Verbindungen</option>
          <option value="5">5 Verbindungen</option>
          <option value="8">8 Verbindungen</option>
        </select>
      </label>
      <label class="map-slider">Stand nach Session <b id="mapSessVal">${lastSession}</b>
        <input type="range" id="mapSess" min="1" max="${lastSession}" value="${lastSession}">
      </label>
      <label class="map-row">Hervorheben
        <select id="mapOverlay">
          <option value="">– nichts –</option>
          <option value="open">Offene Rätsel</option>
          <option value="recent">Aktuelles Geschehen</option>
          <option value="bridges">Schlüsselfiguren</option>
          <option value="quests">Quest-Status</option>
        </select>
      </label>
      <div class="map-note" id="mapOverlayNote"></div>
      <input id="mapFind" class="map-find" type="text" list="mapNames" placeholder="Im Netzwerk finden …" autocomplete="off">
      <details class="map-path" id="mapPath">
        <summary>Wie hängen … zusammen?</summary>
        <input id="mapPathA" class="map-find" type="text" list="mapNames" placeholder="Von …" autocomplete="off">
        <input id="mapPathB" class="map-find" type="text" list="mapNames" placeholder="Nach …" autocomplete="off">
        <label class="map-check"><input type="checkbox" id="mapPathAvoid" checked> Spielercharaktere umgehen</label>
        <div class="map-row"><button id="mapPathGo">Verbindung zeigen</button><button id="mapPathClear">Zurücksetzen</button></div>
      </details>
      <datalist id="mapNames"></datalist>
      <div class="map-legend" id="mapLegend"></div>
    </div>
    <aside class="map-info" id="mapInfo" hidden></aside>
    <div class="map-tip" id="mapTip"></div>
    <div class="map-hint">Ziehen: verschieben · Mausrad: zoomen · Klick: auswählen · Doppelklick: Eintrag öffnen</div>
  </div>
  <noscript><p style="padding:40px">Das Netzwerk braucht JavaScript – zur <a href="eintraege.html">Liste aller Einträge</a>.</p></noscript>
</main>
<script src="search.js"></script>
<script src="map.js"></script>
</body>
</html>
`;
}

// nodes = all entries except session pages; links = undirected wiki links between them
function graphData() {
  const nodes = entries.filter((e) => e.folder !== 'timeline');
  const idx = new Map(nodes.map((e, i) => [e, i]));
  const seen = new Set();
  const links = [];
  for (const [target, froms] of backlinks) {
    if (!idx.has(target)) continue;
    for (const ctx of froms) {
      const src = byPath.get(ctx);
      if (!src || !idx.has(src)) continue;
      const a = idx.get(src), b = idx.get(target);
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (a !== b && !seen.has(key)) { seen.add(key); links.push([a, b]); }
    }
  }
  const deg = new Array(nodes.length).fill(0);
  for (const [a, b] of links) { deg[a]++; deg[b]++; }

  // sessions an entry appears in: from its tags ("Session 4", "Sessions 5–9", "Session 12-14")
  // and from the session pages that link to it
  const range = (a, b) => { const r = []; for (let n = +a; n <= +(b || a); n++) r.push(n); return r; };
  const sessionsOf = (e) => {
    const s = new Set();
    for (const t of e.tags) {
      const m = t.match(/^Sessions?\s+(\d+)(?:\s*[-–]\s*(\d+))?$/);
      if (m) range(m[1], m[2]).forEach((n) => s.add(n));
    }
    for (const ctx of backlinks.get(e) || []) {
      const m = ctx.match(/^timeline\/session-(\d+)(?:-(\d+))?$/);
      if (m) range(m[1], m[2]).forEach((n) => s.add(n));
    }
    return [...s].sort((a, b) => a - b);
  };
  // open questions: lines in the entry marked with ⚠️ or "offener Faden"
  const openOf = (e) => e.body.split('\n').filter((l) => /⚠️|offener Faden/i.test(l)).length;

  return {
    last: lastSessionNum(),
    cats: CATS.filter(([f]) => f !== 'timeline').map(([f, l]) => [f, l]),
    nodes: nodes.map((e, i) => {
      const ss = sessionsOf(e);
      const n = { t: e.title, c: e.folder, s: e.category, h: `${e.folder}/${e.slug}.html`, d: deg[i] };
      if (ss.length) n.ss = ss;
      const q = openOf(e);
      if (q) n.q = q;
      if (e.status) n.st = e.status;
      return n;
    }),
    links,
  };
}

// ---------- build ----------
const index = [];
// first render everything (this also collects the backlinks), then write the pages
const proseOf = new Map(entries.map((e) => [e, renderMarkdown(e.body, `${e.folder}/${e.slug}`)]));
for (const e of entries) {
  const prose = proseOf.get(e);
  fs.mkdirSync(path.join(OUT, e.folder), { recursive: true });
  fs.writeFileSync(path.join(OUT, e.folder, `${e.slug}.html`), entryPage(e, prose));
  const plain = unescape(prose.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  index.push({
    title: e.title,
    folder: e.folder,
    cat_label: CAT_LABEL[e.folder],
    href: `${e.folder}/${e.slug}.html`,
    tags: e.tags,
    aliases: e.aliases,
    snippet: plain.slice(0, 220),
    text: [e.title, e.aliases.join(' '), e.tags.join(' '), plain].join(' ').toLowerCase(),
  });
}

// remove pages whose Markdown source no longer exists
let removed = 0;
for (const [folder] of CATS) {
  const dir = path.join(OUT, folder);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.html'))) {
    if (!entries.some((e) => e.folder === folder && `${e.slug}.html` === f)) {
      fs.unlinkSync(path.join(dir, f));
      removed++;
      console.log(`removed stale page ${folder}/${f}`);
    }
  }
}

function lastSessionNum() {
  return Math.max(...entries.filter((e) => e.folder === 'timeline').map((e) => {
    const m = e.slug.match(/(\d+)$/);
    return m ? +m[1] : 0;
  }));
}
const lastSession = lastSessionNum();
fs.writeFileSync(path.join(OUT, 'index.html'), mapPage(lastSession));
fs.writeFileSync(path.join(OUT, 'eintraege.html'), listPage(lastSession));
fs.writeFileSync(path.join(OUT, 'graph.json'), JSON.stringify(graphData()));
fs.writeFileSync(path.join(OUT, 'search-index.json'), JSON.stringify(index));

for (const w of [...new Set(warnings)]) console.warn('WARNING:', w);
const orphans = entries.filter((e) => e.folder !== 'timeline' && !backlinks.has(e));
if (orphans.length) console.log(`Not linked from anywhere (${orphans.length}): ${orphans.map((e) => e.folder + '/' + e.slug).join(', ')}`);
console.log(`Built ${entries.length} pages (${removed} stale removed), last session ${lastSession} -> ${OUT}`);
