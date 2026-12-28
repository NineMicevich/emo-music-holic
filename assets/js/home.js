(async () => {
  const { esc, loadData, animateCount, buildMarquee, cssVar } = window.MH;
  let data;
  try { data = await loadData(); } catch (e) {
    document.querySelector('.hero .lede').textContent = 'Не удалось загрузить данные. Запустите npm run serve и откройте http://localhost:4173';
    return;
  }

  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };
  const trW = (n) => plural(n, 'трек', 'трека', 'треков');
  const albW = (n) => plural(n, 'альбом', 'альбома', 'альбомов');
  const FOLDER = '<svg class="ic-folder" width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 3h4.5l1.5 1.5H15v7.5H1z" fill="currentColor"/></svg>';

  document.querySelectorAll('[data-count]').forEach((el) => {
    animateCount(el, data.meta[el.dataset.count]);
  });
  document.querySelectorAll('[data-snap]').forEach((el) => { el.textContent = data.meta.snapshot; });

  buildMarquee(document.querySelector('.marquee-track'), data.tracks);

  /* ядро сцены: сортировка по «слышал + полюбил» */
  const core = data.artists.filter((a) => a.tier === 'core').sort((a, b) => (b.x + b.y) - (a.x + a.y));
  const calcLine = (a) => `${a.x + a.y} слышал`;
  const jcardCalc = (a) => `\u00A0\u00A0|\u00A0\u00A0${a.x + a.y} слышал`;
  const resLine = (a) =>
    `= ${a.y} ${trW(a.y)} ♥` + (a.z ? ` и ${a.z} ${albW(a.z)} ${FOLDER}` : '');
  document.querySelector('.jcard-rows').innerHTML = core.map((a) =>
    `<div class="jcard-row">
      <span class="name">${esc(a.name)}</span>
      <span class="calc">${jcardCalc(a)}</span>
      <span class="res">${resLine(a)}</span>
    </div>`
  ).join('');

  /* жанровый donut: доли Last.fm, нормализованные топ-10 */
  const PALETTE = ['#b26bff', '#f47db6', '#7aa2f7', '#d9a05b', '#7fbf9e', '#e879f9', '#c9b8c4', '#8a8a90', '#9a8791', '#6fa3c7'];
  const topGenres = (data.lastfm?.genres || []).slice(0, 10);
  const sum = topGenres.reduce((s, g) => s + g.pct, 0);

  const ringPath = (cx, cy, rO, rI, a0, a1) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `M ${p(rO, a0)} A ${rO} ${rO} 0 ${large} 1 ${p(rO, a1)} L ${p(rI, a1)} A ${rI} ${rI} 0 ${large} 0 ${p(rI, a0)} Z`;
  };

  function renderGenreDonut() {
    const svg = document.querySelector('.donut-svg');
    const legend = document.querySelector('.legend');
    let angle = -Math.PI / 2;
    let paths = '', rows = '';
    topGenres.forEach((g, i) => {
      const frac = g.pct / sum;
      const a1 = angle + frac * Math.PI * 2;
      const color = PALETTE[i % PALETTE.length];
      paths += `<path d="${ringPath(140, 140, 132, 92, angle + 0.012, a1 - 0.012)}" fill="${color}"><title>${esc(g.name)}: ${g.pct}% (тег Last.fm)</title></path>`;
      rows += `<div class="legend-row">
        <span class="legend-swatch" style="background:${color}"></span>
        <span class="legend-name">${esc(g.name)}<span class="legend-ex">доля круга: ${(frac * 100).toFixed(1)}%</span></span>
        <span class="legend-pct">${g.pct}%</span>
      </div>`;
      angle = a1;
    });
    svg.innerHTML = paths;
    legend.innerHTML = rows;
    document.querySelector('.donut-center .n').textContent = data.meta.tracks;
  }
  renderGenreDonut();

  /* top-15 bars */
  const top = [...data.artists].sort((a, b) => b.trackCount - a.trackCount).slice(0, 15);
  const max = top[0].trackCount;
  document.querySelector('.bars').innerHTML = top.map((a, i) =>
    `<div class="bar-row${i === 0 ? ' lead' : ''}">
      <span class="name"><a href="tracks.html?artist=${encodeURIComponent(a.name)}">${esc(a.name)}</a></span>
      <span class="bar-track"><span class="bar-fill" style="width:${(a.trackCount / max * 100).toFixed(1)}%"></span></span>
      <span class="n">${a.trackCount}</span>
    </div>`
  ).join('');

  /* артисты: карточки ядра + строки волны */
  const href = (name) => `tracks.html?artist=${encodeURIComponent(name)}`;
  document.querySelector('.artist-grid').innerHTML = core.map((a) =>
    `<a class="artist-card" href="${href(a.name)}">
      <div class="name">${esc(a.name)}</div>
      <div class="calc">${esc(calcLine(a))}</div>
      <div class="res">${resLine(a)}</div>
    </a>`
  ).join('');

  const wave = data.artists.filter((a) => a.tier === 'wave').sort((a, b) => b.x - a.x);
  document.querySelector('.artist-rows').innerHTML = wave.map((a) =>
    `<a class="artist-row" href="${href(a.name)}">
      <span>${esc(a.name)}</span>
      <span class="xyz">${a.x + a.y} слышал</span>
      <span class="tc">${a.y} ♥${a.z ? ` · ${a.z} ${FOLDER}` : ''}</span>
    </a>`
  ).join('');
})();