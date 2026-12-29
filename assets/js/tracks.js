(async () => {
  const { esc, GENRES, loadData, searchUrls } = window.MH;
  let data;
  try { data = await loadData(); } catch (e) {
    document.querySelector('.result-line').textContent = 'Не удалось загрузить данные. Запустите npm run serve.';
    return;
  }

  const PAGE = 50;
  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') || '',
    artist: params.get('artist') || '',
    genre: params.get('genre') || '',
    era: params.get('era') || '',
    sort: params.get('sort') || 'pos',
    fit: params.get('fit') === '1',
    page: 1
  };

  const $ = (s) => document.querySelector(s);
  const qInput = $('#q');
  const artistSel = $('#artist');
  const genreSel = $('#genre');
  const eraSel = $('#era');
  const sortSel = $('#sort');
  const fitSel = $('#fit');

  const withTracks = [...data.artists].filter((a) => a.trackCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const seen = new Set();
  artistSel.innerHTML = '<option value="">Все артисты</option>' + withTracks
    .filter((a) => (seen.has(a.name) ? false : (seen.add(a.name), true)))
    .map((a) => `<option value="${esc(a.name)}">${esc(a.name)} · ${a.trackCount}</option>`).join('');
  genreSel.innerHTML = '<option value="">Все жанры</option>' +
    Object.entries(GENRES).filter(([k]) => k !== 'edits')
      .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  const layerNames = { 1: 'I · Свежее', 2: 'II · Русское emo-ядро', 3: 'III · Англо-андеграунд', 4: 'IV · Канон', 5: 'V · Фундамент' };
  eraSel.innerHTML = '<option value="">Все слои</option>' +
    Object.entries(layerNames).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

  qInput.value = state.q;
  artistSel.value = state.artist;
  genreSel.value = state.genre;
  eraSel.value = state.era;
  sortSel.value = state.sort;
  fitSel.value = state.fit ? '1' : '';

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = data.tracks.filter((t) => {
      if (state.artist && !t.artists.includes(state.artist)) return false;
      if (state.genre && t.genre !== state.genre) return false;
      if (state.era && String(t.layer) !== state.era) return false;
      if (state.fit && t.artists.length < 2) return false;
      if (q && !(t.title.toLowerCase().includes(q) || t.artists.join(', ').toLowerCase().includes(q))) return false;
      return true;
    });
    if (state.sort === 'artist') list = [...list].sort((a, b) => a.artists[0].localeCompare(b.artists[0], 'ru') || a.pos - b.pos);
    else if (state.sort === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    else list = [...list].sort((a, b) => a.pos - b.pos);
    return list;
  }

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.artist) p.set('artist', state.artist);
    if (state.genre) p.set('genre', state.genre);
    if (state.era) p.set('era', state.era);
    if (state.sort !== 'pos') p.set('sort', state.sort);
    if (state.fit) p.set('fit', '1');
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    state.page = Math.min(state.page, pages);
    const slice = list.slice((state.page - 1) * PAGE, state.page * PAGE);

    $('.result-line').innerHTML = `<span class="mono">${list.length}</span> треков · страница <span class="mono">${state.page}/${pages}</span>`;

    const rows = slice.map((t) => {
      const badges = [
        t.isEdit ? '<span class="badge accent">edit</span>' : '',
        t.readded ? '<span class="badge">readded</span>' : '',
        (t.hasVariant || t.variantOf) ? '<span class="badge">варианты</span>' : '',
        t.artists.length > 1 ? '<span class="badge fit">фит</span>' : ''
      ].join('');
      const urls = searchUrls(t);
      const links = Object.entries(urls).map(([name, url]) =>
        `<a class="svc" href="${url}" target="_blank" rel="noopener">${esc(name)}</a>`).join('');
      return `<div class="track-row" data-pos="${t.pos}">
        <div class="track-main">
          <span class="track-pos">${t.pos}</span>
          <span class="track-mid">
            <span class="track-line">
              <span class="track-title">${esc(t.title)}</span>
              ${badges}
            </span>
            <span class="track-artists">${esc(t.artists.join(', '))}</span>
          </span>
          <span class="track-links">${links}</span>
        </div>
      </div>`;
    }).join('');

    $('#list').innerHTML = rows || '<div class="empty">Ничего не нашлось. Смягчите фильтры</div>';
    $('#prev').disabled = state.page <= 1;
    $('#next').disabled = state.page >= pages;
    $('#page-info').textContent = `${(state.page - 1) * PAGE + 1}–${Math.min(state.page * PAGE, list.length)} из ${list.length}`;

    syncUrl();
  }

  let timer;
  qInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = qInput.value; state.page = 1; render(); }, 150);
  });
  artistSel.addEventListener('change', () => { state.artist = artistSel.value; state.page = 1; render(); });
  genreSel.addEventListener('change', () => { state.genre = genreSel.value; state.page = 1; render(); });
  eraSel.addEventListener('change', () => { state.era = eraSel.value; state.page = 1; render(); });
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; state.page = 1; render(); });
  fitSel.addEventListener('change', () => { state.fit = fitSel.value === '1'; state.page = 1; render(); });
  $('#prev').addEventListener('click', () => { state.page--; render(); window.scrollTo(0, 0); });
  $('#next').addEventListener('click', () => { state.page++; render(); window.scrollTo(0, 0); });

  render();
})();
