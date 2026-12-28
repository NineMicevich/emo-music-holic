(async () => {
  const { esc, GENRES, loadData, animateCount, buildMarquee } = window.MH;
  let data;
  try { data = await loadData(); } catch (e) {
    document.querySelector('.hero .lede').textContent = 'Не удалось загрузить данные. Запустите npm run serve и откройте http://localhost:4173';
    return;
  }

  document.querySelectorAll('[data-count]').forEach((el) => {
    animateCount(el, data.meta[el.dataset.count]);
  });
  document.querySelectorAll('[data-snap]').forEach((el) => { el.textContent = data.meta.snapshot; });
  const hours = document.querySelector('[data-hours]');
  if (hours) hours.textContent = `~${data.meta.hoursEstimate} часов музыки · оценка (${data.meta.tracks} × ~2:10)`;

  buildMarquee(document.querySelector('.marquee-track'), data.tracks);

  const core = data.artists.filter((a) => a.tier === 'core').sort((a, b) => b.trackCount - a.trackCount);
  document.querySelector('.jcard-rows').innerHTML = core.slice(0, 6).map((a) =>
    `<div class="jcard-row"><span class="name">${esc(a.name)}</span><span class="xyz mono">${a.x}/${a.y}/${a.z}</span></div>`
  ).join('');

  /* genre donut */
  const ORDER = ['emo-rap', 'hyperpop', 'hoodtrap', 'emo-trap', 'indie', 'phonk-trap', 'other', 'scene', 'edits'];
  let mode = 'layer';

  function genreCounts() {
    const counts = {};
    for (const t of data.tracks) {
      const g = mode === 'layer' && t.isEdit ? 'edits' : t.genre;
      counts[g] = (counts[g] || 0) + 1;
    }
    return counts;
  }

  function ringPath(cx, cy, rO, rI, a0, a1) {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `M ${p(rO, a0)} A ${rO} ${rO} 0 ${large} 1 ${p(rO, a1)} L ${p(rI, a1)} A ${rI} ${rI} 0 ${large} 0 ${p(rI, a0)} Z`;
  }

  function renderDonut() {
    const counts = genreCounts();
    const total = data.meta.tracks;
    const svg = document.querySelector('.donut-svg');
    const legend = document.querySelector('.legend');
    let angle = -Math.PI / 2;
    let paths = '';
    let rows = '';
    for (const g of ORDER) {
      const n = counts[g] || 0;
      if (!n) continue;
      const frac = n / total;
      const a1 = angle + frac * Math.PI * 2;
      const gap = 0.012;
      paths += `<path d="${ringPath(140, 140, 132, 92, angle + gap, a1 - gap)}" fill="${GENRES[g].color}"><title>${esc(GENRES[g].label)}: ${n}</title></path>`;
      rows += `<div class="legend-row">
        <span class="legend-swatch" style="background:${GENRES[g].color}"></span>
        <span class="legend-name">${esc(GENRES[g].label)}<span class="legend-ex">${esc(GENRES[g].ex)}</span></span>
        <span class="legend-pct">${(frac * 100).toFixed(1)}%</span>
      </div>`;
      angle = a1;
    }
    svg.innerHTML = paths;
    legend.innerHTML = rows;
    document.querySelector('.donut-center .n').textContent = total;
  }

  document.querySelectorAll('.seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderDonut();
    });
  });
  renderDonut();

  /* top-15 bars */
  const top = [...data.artists].sort((a, b) => b.trackCount - a.trackCount).slice(0, 15);
  const max = top[0].trackCount;
  document.querySelector('.bars').innerHTML = top.map((a, i) =>
    `<div class="bar-row${i === 0 ? ' lead' : ''}">
      <span class="name">${esc(a.name)}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${(a.trackCount / max * 100).toFixed(1)}%"></span></span>
      <span class="n">${a.trackCount}</span>
    </div>`
  ).join('');

  /* artist tiers */
  const href = (name) => `tracks.html?artist=${encodeURIComponent(name)}`;
  const wave = data.artists.filter((a) => a.tier === 'wave').sort((a, b) => b.x - a.x);
  const collection = data.artists.filter((a) => a.tier === 'collection').sort((a, b) => b.y - a.y);
  const scout = data.artists.filter((a) => a.tier === 'scout');
  const rest = data.artists.filter((a) => a.tier === 'scene');

  document.querySelector('.artist-grid').innerHTML = core.map((a) =>
    `<a class="artist-card" href="${href(a.name)}">
      <div class="name">${esc(a.name)}</div>
      <div class="xyz">${a.x}/${a.y}/${a.z}</div>
      <div class="meta">${a.trackCount} треков в избранном</div>
    </a>`
  ).join('');

  document.querySelector('.artist-rows').innerHTML = wave.map((a) =>
    `<a class="artist-row" href="${href(a.name)}">
      <span>${esc(a.name)}</span>
      <span class="xyz">${a.x}/${a.y}/${a.z}</span>
      <span class="tc">${a.trackCount} тр.</span>
    </a>`
  ).join('');

  const chips = (list) => list.map((a) => `<a class="chip" href="${href(a.name)}">${esc(a.name)}</a>`).join('');
  document.querySelector('[data-tier="collection"] .body').innerHTML = chips(collection);
  document.querySelector('[data-tier="collection"] summary').innerHTML = `Коллекция · X=0 · ${collection.length} артистов — внешний контур`;
  document.querySelector('[data-tier="scout"] .body').innerHTML = chips(scout);
  document.querySelector('[data-tier="scout"] summary').innerHTML = `Разведка · 0/0/0 · ${scout.length} артистов — пришёл до статистики`;
  document.querySelector('[data-rest]').textContent = `Ещё ${rest.length} артистов со скромной волной (0 < X < 20) — в каталоге и статистике.`;
})();
