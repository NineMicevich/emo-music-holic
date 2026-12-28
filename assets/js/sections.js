/* Секции главной: таймлайн, теги, языковой donut (Last.fm), граф фитов, версии, эстетика. */
(async () => {
  const { esc, loadData, searchUrls, cssVar } = window.MH;
  let data;
  try { data = await loadData(); } catch { return; }
  const $ = (s) => document.querySelector(s);

  const trackChip = (t) =>
    `<a class="tl-track" href="${searchUrls(t)['Я.Музыка']}" target="_blank" rel="noopener">
      <span class="artist">${esc(t.artists.join(', '))}</span><span>${esc(t.title)}</span></a>`;

  /* ---------- таймлайн ---------- */
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  const layers = [...(data.curated?.timeline || [])].sort((a, b) => b.layer - a.layer); // I сверху
  $('.timeline').innerHTML = layers.map(l =>
    `<div class="tl-layer">
      <div class="tl-head"><span class="tl-num">${ROMAN[l.layer]}</span><h3 class="tl-name">${esc(l.name)}</h3></div>
      <p class="tl-note">${esc(l.note)}</p>
      <div class="tl-tracks">${l.tracks.map(trackChip).join('')}</div>
    </div>`).join('');

  /* ---------- облако тегов ---------- */
  const tagCounts = {};
  for (const t of data.tracks) for (const g of t.tags) tagCounts[g] = (tagCounts[g] || 0) + 1;
  $('#tag-cloud').innerHTML = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])
    .map(([tag, n]) => `<a class="tag-chip" href="tracks.html?tag=${encodeURIComponent(tag)}">${esc(tag)} <span class="n">${n}</span></a>`).join('');

  /* ---------- языковой donut: данные Last.fm ---------- */
  const LANG_LABEL = { Russian: 'русский', English: 'английский', Instrumental: 'инструментал', Japanese: 'японский', French: 'французский', Italian: 'итальянский', Unknown: 'неизвестно' };
  const LANG_COLORS = { Russian: '#b26bff', English: '#f47db6', Instrumental: '#8a8a90', Japanese: '#7aa2f7', French: '#7fbf9e', Italian: '#d9a05b', Unknown: '#9a8791' };
  const langs = data.lastfm?.languages || [];
  const langTotal = langs.reduce((s, l) => s + l.count, 0);
  const ringPath = (cx, cy, rO, rI, a0, a1) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `M ${p(rO, a0)} A ${rO} ${rO} 0 ${large} 1 ${p(rO, a1)} L ${p(rI, a1)} A ${rI} ${rI} 0 ${large} 0 ${p(rI, a0)} Z`;
  };
  let angle = -Math.PI / 2;
  let paths = '', rows = '';
  for (const l of langs) {
    if (!l.count) continue;
    const a1 = angle + l.count / langTotal * Math.PI * 2;
    const color = LANG_COLORS[l.name] || '#8a8a90';
    paths += `<path d="${ringPath(140, 140, 132, 92, angle + 0.01, a1 - 0.01)}" fill="${color}"><title>${esc(LANG_LABEL[l.name] || l.name)}: ${l.count} (${l.pct}%)</title></path>`;
    rows += `<div class="legend-row">
      <span class="legend-swatch" style="background:${color}"></span>
      <span class="legend-name">${esc(LANG_LABEL[l.name] || l.name)}<span class="legend-ex">${l.count} треков</span></span>
      <span class="legend-pct">${l.pct}%</span>
    </div>`;
    angle = a1;
  }
  $('#lang-donut').innerHTML = paths;
  $('#lang-legend').innerHTML = rows;
  $('#lang-donut').closest('.genre-grid').querySelector('.donut-center .n').textContent = data.meta.tracks;

  /* ---------- граф фитов: все узлы подписаны, раскладка аккуратнее ---------- */
  const netNodes = data.artists.filter(a => a.trackCount >= 2).sort((a, b) => b.trackCount - a.trackCount).slice(0, 40);
  const idOf = new Map(netNodes.map(a => [a.name, a]));
  const netEdges = data.edges.filter(e => idOf.has(e.a) && idOf.has(e.b));
  const canvas = $('#net');
  const ctx = canvas.getContext('2d');
  const W = 1000, H = 800;
  /* хаотичный старт: спираль + джиттер, крупные артисты ближе к центру */
  const nodes = netNodes.map((a, i) => {
    const t = i / netNodes.length;
    const ang = i * 2.39996 + Math.random() * 0.8;
    const rad = 40 + t * (Math.min(W, H) / 2 - 90) + (Math.random() - 0.5) * 60;
    return {
      name: a.name, count: a.trackCount,
      x: Math.max(50, Math.min(W - 50, W / 2 + Math.cos(ang) * rad)),
      y: Math.max(40, Math.min(H - 40, H / 2 + Math.sin(ang) * rad)),
      r: 4 + Math.sqrt(a.trackCount) * 2.4
    };
  });
  const idx = new Map(nodes.map((n, i) => [n.name, i]));
  const edges = netEdges.map(e => ({ a: idx.get(e.a), b: idx.get(e.b), w: e.weight }));
  /* смежность: связанным точкам теснее можно, несвязанным — далеко */
  const adj = new Set();
  for (const e of edges) { adj.add(e.a + '|' + e.b); adj.add(e.b + '|' + e.a); }
  const linked = (i, j) => adj.has(i + '|' + j);
  /* 500 итераций силовой раскладки */
  for (let iter = 0; iter < 500; iter++) {
    for (const n of nodes) { n.fx = 0; n.fy = 0; }
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        const d2 = dx * dx + dy * dy + 1;
        const f = 6000 / d2;
        nodes[i].fx += dx * f / Math.sqrt(d2); nodes[i].fy += dy * f / Math.sqrt(d2);
        nodes[j].fx -= dx * f / Math.sqrt(d2); nodes[j].fy -= dy * f / Math.sqrt(d2);
      }
    for (const e of edges) {
      const A = nodes[e.a], B = nodes[e.b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d = Math.sqrt(dx * dx + dy * dy) + 0.1;
      const f = (d - 150) * 0.03;
      A.fx += dx / d * f; A.fy += dy / d * f;
      B.fx -= dx / d * f; B.fy -= dy / d * f;
    }
    const cool = 1 - iter / 550;
    for (const n of nodes) {
      n.x += Math.max(-10, Math.min(10, n.fx)) * cool;
      n.y += Math.max(-10, Math.min(10, n.fy)) * cool;
      n.x = Math.max(50, Math.min(W - 50, n.x));
      n.y = Math.max(40, Math.min(H - 40, n.y));
      n.fx += (W / 2 - n.x) * 0.004;
      n.fy += (H / 2 - n.y) * 0.004;
    }
    /* коллизии: несвязанные разводим дальше, связанные — ближе */
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.1;
        const min = nodes[i].r + nodes[j].r + (linked(i, j) ? 22 : 48);
        if (d < min) {
          const push = (min - d) * 0.5;
          nodes[i].x += dx / d * push; nodes[i].y += dy / d * push;
          nodes[j].x -= dx / d * push; nodes[j].y -= dy / d * push;
        }
      }
  }
  const accent = cssVar('--accent'), text2 = cssVar('--text-2');
  ctx.fillStyle = cssVar('--bg');
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.25;
  for (const e of edges) {
    ctx.lineWidth = Math.min(e.w, 4) * 0.8;
    ctx.beginPath(); ctx.moveTo(nodes[e.a].x, nodes[e.a].y); ctx.lineTo(nodes[e.b].x, nodes[e.b].y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.font = '10px JetBrains Mono, monospace';
  /* имена с подбором позиции: не наслаиваемся на другие имена и точки */
  const placed = [];
  const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  nodes.forEach((n, i) => {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = text2;
    const label = n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name;
    const wL = ctx.measureText(label).width, hL = 12;
    const cands = [
      { x: n.x + n.r + 6, y: n.y - 6, w: wL, h: hL },
      { x: n.x - n.r - 6 - wL, y: n.y - 6, w: wL, h: hL },
      { x: n.x - wL / 2, y: n.y - n.r - 4 - hL, w: wL, h: hL },
      { x: n.x - wL / 2, y: n.y + n.r + 4, w: wL, h: hL }
    ];
    let spot = null;
    for (const c of cands) {
      if (c.x < 4 || c.y < 4 || c.x + c.w > W - 4 || c.y + c.h > H - 4) continue;
      if (placed.some(p => rectsOverlap(c, p))) continue;
      let hit = false;
      for (let k = 0; k < nodes.length; k++) {
        if (k === i) continue;
        const m = nodes[k];
        if (rectsOverlap(c, { x: m.x - m.r - 2, y: m.y - m.r - 2, w: m.r * 2 + 4, h: m.r * 2 + 4 })) { hit = true; break; }
      }
      if (hit) continue;
      spot = c; break;
    }
    spot ||= cands[0];
    ctx.fillText(label, spot.x, spot.y + hL - 2);
    placed.push(spot);
  });
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * W / rect.width;
    const y = (ev.clientY - rect.top) * H / rect.height;
    for (const n of nodes) {
      const dx = x - n.x, dy = y - n.y;
      if (dx * dx + dy * dy < (n.r + 8) ** 2) {
        location.href = 'tracks.html?artist=' + encodeURIComponent(n.name);
        return;
      }
    }
  });

  /* ---------- лаборатория версий ---------- */
  $('#versions').innerHTML = (data.variants || []).slice(0, 4).map(v =>
    `<div class="version-card">
      <div class="pair">
        <div class="v"><span class="t">${esc(v.original.split(' - ').slice(1).join(' - ') || v.original)}</span><span class="a">${esc(v.original.split(' - ')[0])}</span></div>
        <div class="vs">↓ версия</div>
        <div class="v"><span class="t">${esc(v.version.split(' - ').slice(1).join(' - ') || v.version)}</span><span class="a">${esc(v.version.split(' - ')[0])}</span></div>
      </div>
      <a class="btn btn-quiet" href="tracks.html?q=${encodeURIComponent(v.original.split(' - ').slice(1).join(' - '))}">Оба в каталоге</a>
    </div>`).join('');

  /* ---------- эстетика ---------- */
  $('#aes-grid').innerHTML = (data.curated?.aesthetics || []).map(a =>
    `<div class="aes-card">
      <h3>${esc(a.name)}</h3>
      <p>${esc(a.note)}</p>
      <div class="tracks">${a.tracks.map(t =>
        `<a href="${searchUrls(t)['Я.Музыка']}" target="_blank" rel="noopener">${esc(t.artists.join(', '))} — ${esc(t.title)}</a>`).join('')}</div>
    </div>`).join('');

  /* клинический нейминг: артисты-диагнозы из статистики */
  const CLINICAL = /атрофи|диссоци|распад|неболезнь|паничка|привычка|мертвы|рёбра|тишина|комат|апази/i;
  const clinical = data.artists.filter(a => CLINICAL.test(a.name));
  if (clinical.length) {
    $('#aes-grid').insertAdjacentHTML('beforeend',
      `<div class="aes-card">
        <h3>Клинический нейминг</h3>
        <p>Название группы уже сообщает жанр:</p>
        <div class="tracks">${clinical.map(a =>
          `<a href="tracks.html?artist=${encodeURIComponent(a.name)}">${esc(a.name)}${a.trackCount ? ` · ${a.trackCount}` : ''}</a>`).join('')}</div>
      </div>`);
  }
})();