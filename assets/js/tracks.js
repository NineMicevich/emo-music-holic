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
    tag: params.get('tag') || '',
    era: params.get('era') || '',
    sort: params.get('sort') || 'pos',
    edit: params.get('edit') === '1',
    fit: params.get('fit') === '1',
    page: 1
  };

  const $ = (s) => document.querySelector(s);
  const qInput = $('#q');
  const artistSel = $('#artist');
  const genreSel = $('#genre');
  const tagSel = $('#tag');
  const eraSel = $('#era');
  const sortSel = $('#sort');
  const editChk = $('#edit');
  const fitChk = $('#fit');

  const withTracks = [...data.artists].filter((a) => a.trackCount > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const seen = new Set();
  artistSel.innerHTML = '<option value="">Все артисты</option>' + withTracks
    .filter((a) => (seen.has(a.name) ? false : (seen.add(a.name), true)))
    .map((a) => `<option value="${esc(a.name)}">${esc(a.name)} · ${a.trackCount}</option>`).join('');
  genreSel.innerHTML = '<option value="">Все жанры</option>' +
    Object.entries(GENRES).filter(([k]) => k !== 'edits')
      .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  const tagSet = {};
  for (const t of data.tracks) for (const g of t.tags) tagSet[g] = (tagSet[g] || 0) + 1;
  tagSel.innerHTML = '<option value="">Все темы</option>' +
    Object.entries(tagSet).sort((a, b) => b[1] - a[1])
      .map(([g, n]) => `<option value="${esc(g)}">${esc(g)} · ${n}</option>`).join('');
  const layerNames = { 1: 'I · Свежее', 2: 'II · Русское emo-ядро', 3: 'III · Англо-андеграунд', 4: 'IV · Канон', 5: 'V · Фундамент' };
  eraSel.innerHTML = '<option value="">Все слои</option>' +
    Object.entries(layerNames).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

  qInput.value = state.q;
  artistSel.value = state.artist;
  genreSel.value = state.genre;
  tagSel.value = state.tag;
  eraSel.value = state.era;
  sortSel.value = state.sort;
  editChk.checked = state.edit;
  fitChk.checked = state.fit;

  function filtered() {
    const q = state.q.trim().toLowerCase();
    let list = data.tracks.filter((t) => {
      if (state.artist && !t.artists.includes(state.artist)) return false;
      if (state.genre && t.genre !== state.genre) return false;
      if (state.tag && !t.tags.includes(state.tag)) return false;
      if (state.era && String(t.layer) !== state.era) return false;
      if (state.edit && !t.isEdit) return false;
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
    if (state.tag) p.set('tag', state.tag);
    if (state.era) p.set('era', state.era);
    if (state.sort !== 'pos') p.set('sort', state.sort);
    if (state.edit) p.set('edit', '1');
    if (state.fit) p.set('fit', '1');
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }

  let openPos = null;

  function detailHtml(t) {
    const urls = searchUrls(t);
    const links = Object.entries(urls).map(([name, url]) =>
      `<a class="btn btn-quiet" href="${url}" target="_blank" rel="noopener">Найти на ${esc(name)}</a>`).join('');
    const embed = t.links && t.links.yandex
      ? `<div class="embed-slot"><iframe src="${esc(t.links.yandex)}" height="120" loading="lazy" title="Плеер: ${esc(t.title)}"></iframe></div>`
      : '';
    const variant = t.variantOf
      ? `<span class="hint">Версия трека с позиции ${t.variantOf} — оригинал в каталоге выше</span>`
      : (t.hasVariant ? '<span class="hint">У этого трека есть версия в каталоге — ищите по названию</span>' : '');
    const note = '<span class="hint">Прямой плеер появится, когда ID трека добавят в links.json. Пока — поиск на сервисах</span>';
    return links + embed + variant + (embed ? '' : note);
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    state.page = Math.min(state.page, pages);
    const slice = list.slice((state.page - 1) * PAGE, state.page * PAGE);
    openPos = null;

    $('.result-line').innerHTML = `<span class="mono">${list.length}</span> треков · страница <span class="mono">${state.page}/${pages}</span>`;

    const rows = slice.map((t) => {
      const badges = [
        t.isEdit ? '<span class="badge accent">edit</span>' : '',
        t.readded ? '<span class="badge">readded</span>' : '',
        (t.hasVariant || t.variantOf) ? '<span class="badge">варианты</span>' : '',
        t.artists.length > 1 ? '<span class="badge">фит</span>' : ''
      ].join('');
      return `<div class="track-row" data-pos="${t.pos}">
        <button class="track-main" aria-expanded="false">
          <span class="track-pos">${t.pos}</span>
          <span><span class="track-title">${esc(t.title)}</span><br><span class="track-artists">${esc(t.artists.join(', '))}</span></span>
          <span class="track-badges">${badges}</span>
        </button>
        <div class="track-detail" hidden></div>
      </div>`;
    }).join('');

    $('#list').innerHTML = rows || '<div class="empty">Ничего не нашлось. Смягчите фильтры</div>';
    $('#prev').disabled = state.page <= 1;
    $('#next').disabled = state.page >= pages;
    $('#page-info').textContent = `${(state.page - 1) * PAGE + 1}–${Math.min(state.page * PAGE, list.length)} из ${list.length}`;

    document.querySelectorAll('.track-main').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.track-row');
        const pos = +row.dataset.pos;
        const detail = row.querySelector('.track-detail');
        const wasOpen = openPos === pos;
        document.querySelectorAll('.track-detail').forEach((d) => { d.hidden = true; d.innerHTML = ''; });
        document.querySelectorAll('.track-main').forEach((b) => b.setAttribute('aria-expanded', 'false'));
        if (wasOpen) { openPos = null; return; }
        const t = data.tracks.find((x) => x.pos === pos);
        detail.innerHTML = detailHtml(t);
        detail.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        openPos = pos;
      });
    });
    syncUrl();
  }

  let timer;
  qInput.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = qInput.value; state.page = 1; render(); }, 150);
  });
  artistSel.addEventListener('change', () => { state.artist = artistSel.value; state.page = 1; render(); });
  genreSel.addEventListener('change', () => { state.genre = genreSel.value; state.page = 1; render(); });
  tagSel.addEventListener('change', () => { state.tag = tagSel.value; state.page = 1; render(); });
  eraSel.addEventListener('change', () => { state.era = eraSel.value; state.page = 1; render(); });
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; state.page = 1; render(); });
  editChk.addEventListener('change', () => { state.edit = editChk.checked; state.page = 1; render(); });
  fitChk.addEventListener('change', () => { state.fit = fitChk.checked; state.page = 1; render(); });
  $('#prev').addEventListener('click', () => { state.page--; render(); window.scrollTo(0, 0); });
  $('#next').addEventListener('click', () => { state.page++; render(); window.scrollTo(0, 0); });

  render();
})();
