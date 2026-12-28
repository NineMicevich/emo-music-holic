/* Аналитические секции главной: таймлайн, радар, scatter, словарь, граф, версии,
   эстетика, достижения, загадки, слепые зоны. Все числа — из data.json. */
(async () => {
  const { esc, loadData, searchUrls, cssVar, GENRES } = window.MH;
  let data;
  try { data = await loadData(); } catch { return; }
  const $ = (s) => document.querySelector(s);

  const searchBtn = (t) => {
    const urls = searchUrls(t);
    return Object.entries(urls).map(([name, url]) =>
      `<a class="btn btn-quiet" href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join('');
  };
  const trackChip = (t) =>
    `<a class="tl-track" href="${searchUrls(t)['Я.Музыка']}" target="_blank" rel="noopener">
      <span class="artist">${esc(t.artists.join(', '))}</span><span>${esc(t.title)}</span></a>`;

  /* ---------- таймлайн ---------- */
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  const layers = [...(data.curated?.timeline || [])].sort((a, b) => b.layer - a.layer); // I сверху
  $('.timeline:not(#rotation)').innerHTML = layers.map(l =>
    `<div class="tl-layer">
      <div class="tl-head"><span class="tl-num">${ROMAN[l.layer]}</span><h3 class="tl-name">${esc(l.name)}</h3></div>
      <p class="tl-note">${esc(l.note)}</p>
      <div class="tl-tracks">${l.tracks.map(trackChip).join('')}</div>
    </div>`).join('');

  const rot = data.curated?.rotation;
  if (rot) {
    $('[data-rotation-note]').textContent = rot.note;
    $('#rotation').innerHTML = `<div class="tl-layer">
      <div class="tl-head"><h3 class="tl-name">TikTok-трэп-контур</h3></div>
      <div class="tl-tracks">${rot.tracks.map(trackChip).join('')}</div>
    </div>`;
  }

  /* ---------- радар: две линзы ---------- */
  const scales = data.scales;
  if (scales) {
    const svg = $('#radar');
    const labels = scales.labels;
    const n = labels.length;
    const cx = 160, cy = 160, R = 110;
    const pt = (i, v) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n;
      return `${(cx + R * (v / 10) * Math.cos(a)).toFixed(1)} ${(cy + R * (v / 10) * Math.sin(a)).toFixed(1)}`;
    };
    const rings = [2.5, 5, 7.5, 10].map(v =>
      `<polygon points="${labels.map((_, i) => pt(i, v)).join(' ')}" fill="none" stroke="rgba(150,150,160,0.18)"/>`).join('');
    const axes = labels.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 10).split(' ')[0]}" y2="${pt(i, 10).split(' ')[1]}" stroke="rgba(150,150,160,0.12)"/>`).join('');
    let lens = 'A';
    const accent = cssVar('--accent');
    const accent2 = cssVar('--accent-2');
    function drawRadar() {
      const vals = scales.lenses[lens];
      svg.innerHTML = rings + axes +
        `<polygon points="${vals.map((v, i) => pt(i, v)).join(' ')}" fill="${lens === 'A' ? accent : accent2}" fill-opacity="0.25" stroke="${lens === 'A' ? accent : accent2}" stroke-width="1.5"/>` +
        labels.map((l, i) => {
          const [x, y] = pt(i, 11.6).split(' ');
          const anchor = x > cx + 20 ? 'start' : x < cx - 20 ? 'end' : 'middle';
          return `<text x="${x}" y="${y}" font-size="9" fill="${cssVar('--text-2')}" text-anchor="${anchor}">${esc(l)}</text>`;
        }).join('');
      $('[data-radar-note]').textContent = `Линза ${lens}: ${labels.map((l, i) => `${l} ${vals[i]}`).join(' · ')}. Субъективная оценка — числа не из парсера, а из экспертных оценок (enrich/scales.json).`;
    }
    document.querySelectorAll('[data-lens]').forEach(btn => {
      btn.addEventListener('click', () => {
        lens = btn.dataset.lens;
        document.querySelectorAll('[data-lens]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        drawRadar();
      });
    });
    drawRadar();
  }

  /* ---------- scatter волна × коллекция ---------- */
  const scatterPts = data.artists.filter(a => a.x > 0 && a.y > 0);
  const maxX = Math.max(...scatterPts.map(a => a.x));
  const maxY = Math.max(...scatterPts.map(a => a.y));
  const lx = (v) => Math.log10(Math.max(v, 1));
  const SX = (v) => 40 + (lx(v) / lx(maxX)) * 500;
  const SY = (v) => 380 - (lx(v) / lx(maxY)) * 340;
  $('#scatter').innerHTML =
    `<line x1="40" y1="380" x2="560" y2="380" stroke="rgba(150,150,160,0.2)"/>` +
    `<line x1="40" y1="380" x2="40" y2="20" stroke="rgba(150,150,160,0.2)"/>` +
    `<text x="560" y="398" font-size="10" fill="${cssVar('--muted')}" text-anchor="end">X: прослушивания волной →</text>` +
    `<text x="24" y="16" font-size="10" fill="${cssVar('--muted')}">↑ Y: треков в коллекции</text>` +
    `<text class="quad-label" x="500" y="30">ядро</text>` +
    `<text class="quad-label" x="60" y="30">волна крутит, не собираю</text>` +
    `<text class="quad-label" x="500" y="360">собираю сам</text>` +
    scatterPts.map(a =>
      `<a href="tracks.html?artist=${encodeURIComponent(a.name)}"><circle class="scatter-dot" cx="${SX(a.x).toFixed(1)}" cy="${SY(a.y).toFixed(1)}" r="${(3 + Math.min(a.y, 12)).toFixed(1)}"><title>${esc(a.name)}: ${a.x}/${a.y}/${a.z}</title></circle></a>`
    ).join('');

  /* ---------- лидерборд X/Y ---------- */
  const board = data.artists.filter(a => a.y > 0 && a.x > 0)
    .map(a => ({ name: a.name, ratio: +(a.x / a.y).toFixed(1), x: a.x, y: a.y }))
    .sort((a, b) => b.ratio - a.ratio).slice(0, 10);
  const rMax = board[0].ratio;
  $('#xy-board').innerHTML = board.map((b, i) =>
    `<div class="bar-row${i === 0 ? ' lead' : ''}">
      <span class="name"><a href="tracks.html?artist=${encodeURIComponent(b.name)}">${esc(b.name)}</a></span>
      <span class="bar-track"><span class="bar-fill" style="width:${(b.ratio / rMax * 100).toFixed(1)}%"></span></span>
      <span class="n">${b.ratio}</span>
    </div>`).join('');
  const peep = data.artists.find(a => a.name === 'Lil Peep');
  const cupsize = data.artists.find(a => a.name === 'CUPSIZE');
  $('[data-xy-note]').textContent = `Для сравнения: ${peep ? `Lil Peep ${peep.x}/${peep.y} = ${(peep.x / peep.y).toFixed(1)}` : 'Lil Peep — нет в статистике'}, ${cupsize ? `CUPSIZE ${cupsize.x}/${cupsize.y} = ${(cupsize.x / cupsize.y).toFixed(1)}` : ''}. Два режима потребления — собираю сам vs радио крутит.`;

  /* ---------- облако тегов ---------- */
  const tagCounts = {};
  for (const t of data.tracks) for (const g of t.tags) tagCounts[g] = (tagCounts[g] || 0) + 1;
  $('#tag-cloud').innerHTML = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])
    .map(([tag, n]) => `<a class="tag-chip" href="tracks.html?tag=${encodeURIComponent(tag)}">${esc(tag)} <span class="n">${n}</span></a>`).join('');

  /* ---------- частотные слова ---------- */
  const STOP = new Set(['и', 'в', 'на', 'не', 'я', 'ты', 'my', 'the', 'of', 'a', 'to', 'is', 'for', 'with', 'x', 'mp3']);
  const words = {};
  for (const t of data.tracks) {
    for (const w of t.title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)) {
      if (w.length > 2 && !STOP.has(w)) words[w] = (words[w] || 0) + 1;
    }
  }
  const topWords = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 30);
  const wMax = topWords[0][1];
  $('#word-cloud').innerHTML = topWords.map(([w, n]) =>
    `<span class="${n > wMax * 0.6 ? 'big' : ''}" style="font-size:${(12 + 10 * n / wMax).toFixed(0)}px">${esc(w)}</span>`).join(' ');

  /* ---------- повторы названий ---------- */
  const byBase = {};
  for (const t of data.tracks) {
    (byBase[t.base] ||= []).push(t);
  }
  const repeats = Object.values(byBase)
    .map(g => ({ title: g[0].title, artists: [...new Set(g.map(t => t.artists.join(', ')))] }))
    .filter(r => r.artists.length > 1)
    .sort((a, b) => b.artists.length - a.artists.length)
    .slice(0, 12);
  $('#repeats').innerHTML = repeats.map(r =>
    `<div class="repeat-row"><b>«${esc(r.title)}»</b> — ${r.artists.length} разных состава: ${r.artists.map(esc).join(' · ')}</div>`).join('')
    || '<div class="repeat-row">Повторов не найдено</div>';

  /* ---------- эмотиконы ---------- */
  const EMOTES = [['XD', /\bxd\b/i], ['</3', /<\/3/i], [':(', /:\(/], ['⚸', /⚸/], ['☆', /☆/], ['ахахах', /ахаха/]];
  $('#emotes').innerHTML = EMOTES.map(([name, re]) => {
    const n = data.tracks.filter(t => re.test(t.title)).length;
    return `<span><span class="mono">${esc(name)}</span> × ${n}</span>`;
  }).join('');

  /* ---------- языковой donut ---------- */
  const langCounts = {};
  for (const t of data.tracks) langCounts[t.lang] = (langCounts[t.lang] || 0) + 1;
  const LANG = { ru: { label: 'русские', color: cssVar('--accent') || '#b26bff', ex: 'основной слой' },
                 en: { label: 'английские', color: cssVar('--accent-2') || '#f47db6', ex: 'исток андеграунда' },
                 jp: { label: 'японские', color: '#7aa2f7', ex: 'вторая культурная ось' } };
  const ringPath = (cx, cy, rO, rI, a0, a1) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `M ${p(rO, a0)} A ${rO} ${rO} 0 ${large} 1 ${p(rO, a1)} L ${p(rI, a1)} A ${rI} ${rI} 0 ${large} 0 ${p(rI, a0)} Z`;
  };
  let angle = -Math.PI / 2;
  let paths = '', rows = '';
  const total = data.meta.tracks;
  for (const k of ['ru', 'en', 'jp']) {
    const n = langCounts[k] || 0;
    if (!n) continue;
    const a1 = angle + n / total * Math.PI * 2;
    paths += `<path d="${ringPath(140, 140, 132, 92, angle + 0.012, a1 - 0.012)}" fill="${LANG[k].color}"><title>${LANG[k].label}: ${n}</title></path>`;
    rows += `<div class="legend-row">
      <span class="legend-swatch" style="background:${LANG[k].color}"></span>
      <span class="legend-name">${LANG[k].label}<span class="legend-ex">${LANG[k].ex}</span></span>
      <span class="legend-pct">${(n / total * 100).toFixed(1)}%</span>
    </div>`;
    angle = a1;
  }
  $('#lang-donut').innerHTML = paths;
  $('#lang-legend').innerHTML = rows;
  $('#lang-donut').closest('.genre-grid').querySelector('.donut-center .n').textContent = total;

  /* ---------- граф фитов (силовой, canvas) ---------- */
  const netNodes = data.artists.filter(a => a.trackCount >= 2).sort((a, b) => b.trackCount - a.trackCount).slice(0, 60);
  const idOf = new Map(netNodes.map(a => [a.name, a]));
  const netEdges = data.edges.filter(e => idOf.has(e.a) && idOf.has(e.b));
  const canvas = $('#net');
  const ctx = canvas.getContext('2d');
  const W = 900, H = 560;
  const nodes = netNodes.map((a, i) => ({
    name: a.name, count: a.trackCount,
    x: W / 2 + Math.cos(i * 2.4) * (60 + i * 6) * Math.random(),
    y: H / 2 + Math.sin(i * 2.4) * (60 + i * 6) * Math.random(),
    r: 4 + Math.sqrt(a.trackCount) * 2.2
  }));
  const idx = new Map(nodes.map((n, i) => [n.name, i]));
  const edges = netEdges.map(e => ({ a: idx.get(e.a), b: idx.get(e.b), w: e.weight }));
  /* 250 итераций силовой раскладки */
  for (let iter = 0; iter < 250; iter++) {
    for (const n of nodes) { n.fx = 0; n.fy = 0; }
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        const d2 = dx * dx + dy * dy + 1;
        const f = 2200 / d2;
        nodes[i].fx += dx * f / Math.sqrt(d2); nodes[i].fy += dy * f / Math.sqrt(d2);
        nodes[j].fx -= dx * f / Math.sqrt(d2); nodes[j].fy -= dy * f / Math.sqrt(d2);
      }
    for (const e of edges) {
      const A = nodes[e.a], B = nodes[e.b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d = Math.sqrt(dx * dx + dy * dy) + 0.1;
      const f = (d - 110) * 0.02;
      A.fx += dx / d * f; A.fy += dy / d * f;
      B.fx -= dx / d * f; B.fy -= dy / d * f;
    }
    const cool = 1 - iter / 300;
    for (const n of nodes) {
      n.x += Math.max(-8, Math.min(8, n.fx)) * cool;
      n.y += Math.max(-8, Math.min(8, n.fy)) * cool;
      n.x = Math.max(30, Math.min(W - 30, n.x));
      n.y = Math.max(24, Math.min(H - 24, n.y));
      n.fx += (W / 2 - n.x) * 0.004;
      n.fy += (H / 2 - n.y) * 0.004;
    }
  }
  const accent = cssVar('--accent'), text2 = cssVar('--text-2'), surface = cssVar('--surface');
  ctx.fillStyle = surface === '#ffffff' ? '#fff7f9' : '#121214';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent; ctx.globalAlpha = 0.25;
  for (const e of edges) {
    ctx.lineWidth = Math.min(e.w, 4) * 0.8;
    ctx.beginPath(); ctx.moveTo(nodes[e.a].x, nodes[e.a].y); ctx.lineTo(nodes[e.b].x, nodes[e.b].y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const n of nodes) {
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
    if (n.count >= 6) {
      ctx.fillStyle = text2; ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(n.name, n.x + n.r + 4, n.y + 4);
    }
  }
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * W / rect.width;
    const y = (ev.clientY - rect.top) * H / rect.height;
    for (const n of nodes) {
      const dx = x - n.x, dy = y - n.y;
      if (dx * dx + dy * dy < (n.r + 6) ** 2) {
        location.href = 'tracks.html?artist=' + encodeURIComponent(n.name);
        return;
      }
    }
  });

  /* ---------- лаборатория версий ---------- */
  $('#versions').innerHTML = (data.variants || []).map(v =>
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

  /* ---------- достижения ---------- */
  const peepA = data.artists.find(a => a.name === 'Lil Peep');
  const scouts = data.artists.filter(a => a.tier === 'scout');
  const outer = data.artists.filter(a => a.tier === 'collection');
  const mostAlbums = [...data.artists].sort((a, b) => b.z - a.z).slice(0, 2);
  const ACHV = [
    ['⛏', 'Археолог', `${peepA ? peepA.trackCount : 0} треков Lil Peep — вычерпанный канон`],
    ['🔭', 'Разведчик', `${scouts.length} артистов с 0/0/0 — пришли до статистики`],
    ['🗂', 'Коллекционер', `${Math.round(data.meta.tracks / data.meta.albums)} треков на 1 альбом (${data.meta.tracks}/${data.meta.albums})`],
    ['💿', 'Альбомная преданность', mostAlbums.map(a => `${a.name} — ${a.z} альб.${a.z > 1 ? 'ов' : ''}`).join(', ')],
    ['◐', 'Два контура', `${outer.length} артистов с X=0 — внешний контур коллекции`],
    ['🔁', 'Пересборщик', `${(data.variants || []).length} пар оригинал ↔ версия (speed up, hoodtrap, mylancore)`]
  ];
  $('#achv-grid').innerHTML = ACHV.map(([icon, name, text]) =>
    `<div class="achv"><span class="icon">${icon}</span><h3>${esc(name)}</h3><p>${esc(text)}</p></div>`).join('');

  /* ---------- загадки данных ---------- */
  const puzzles = [];
  const favNoStats = data.puzzles?.favWithoutStats || [];
  if (favNoStats.length) puzzles.push(`<b>${favNoStats.map(esc).join(', ')}</b> — в любимых, но без единого трека и статистики: гитарная ветка заявлена, но не реализована.`);
  const keyon = data.artists.filter(a => /^ева киллер|^ника кабина|^мая койка/.test(a.name));
  if (keyon.length) {
    const tr = data.tracks.find(t => t.base === 'кейон');
    puzzles.push(`<b>${keyon.map(a => esc(a.name)).join(' / ')}</b> — идентичные ${keyon[0] ? `${keyon[0].x}/${keyon[0].y}/${keyon[0].z}` : ''}${tr ? `, все на одном треке «${esc(tr.title)}»` : ''}.`);
  }
  const auto = data.artists.find(a => a.name === 'Автостопом по фазе сна');
  if (auto) puzzles.push(`<b>${esc(auto.name)}</b>: ${auto.x}/${auto.y}/${auto.z} в статистике, но ${auto.trackCount} треков в избранном — «лайкаю больше, чем складываю в библиотеку».`);
  const dupNames = {};
  for (const a of data.artists) dupNames[a.name] = Math.max(dupNames[a.name] || 0, a.recordIndex || 1);
  const dbl = Object.keys(dupNames).filter(n => dupNames[n] > 1);
  if (dbl.length) puzzles.push(`<b>${dbl.map(esc).join(', ')}</b> — встреча${dbl.length > 1 ? 'ются' : 'ется'} дважды со статистикой: это разные записи, парсер их не сливает.`);
  for (const d of data.puzzles?.duplicates || []) {
    puzzles.push(`<b>«${esc(d.title)}» (${esc(d.artists)})</b> — позиция ${d.positions.join(' и ')}: дубликат сохранён обе позиции с флагом readded.`);
  }
  $('#puzzles').innerHTML = puzzles.map(p => `<div class="puzzle">${p}</div>`).join('');

  /* ---------- слепые зоны и мосты ---------- */
  const CANDIDATES = data.curated?.blindCandidates || [];
  $('#blind-grid').innerHTML = `
    <div class="blind-card">
      <h3>Недооценено</h3>
      shoegaze/slowcore — одинокий сигнал (Wisp «Pandora»); post-punk/darkwave — по одному треку (Provoker, Niki Istrefi, Soft Blade); гитарная ветка (Пошлая Молли) без треков; альбом как формат — ${data.meta.albums} альбомов на ${data.meta.tracks} треков.
    </div>
    <div class="blind-card">
      <h3>Кандидаты «послушать»</h3>
      Рекомендации, не из коллекции:
      <div class="cand">${CANDIDATES.map(c =>
        `<a href="${searchUrls({ artists: [c], title: '' })['Я.Музыка']}" target="_blank" rel="noopener">${esc(c)}</a>`).join('')}</div>
    </div>
    <div class="blind-card">
      <h3>Мосты</h3>
      Между emo-ядром и TikTok-трэпом достраивать здесь: elyaplugg!, euro91, hoodtrap-эдиты, melodic plugg. Не выбирать между андеграундом и TikTok — мостить.
    </div>`;
})();