(() => {
  const metadata = {
    3: ['3級', '中学校卒業程度', '1623字'],
    pre2: ['準2級', '高校在学程度', '1951字'],
    2: ['2級', '高校卒業・大学・一般程度', '2136字'],
    pre1: ['準1級', '大学・一般程度', '約3000字'],
    1: ['1級', '大学・一般程度', '約6000字']
  };
  const params = new URLSearchParams(location.search);
  const key = document.body.dataset.level || params.get('level');
  const detail = document.body.dataset.view === 'detail';
  const status = document.querySelector('#status');
  if (!Object.hasOwn(metadata, key)) {
    status.textContent = '級を選んでください。';
    return;
  }
  const [label, description, total] = metadata[key];
  const file = 'kanji_kanken_' + key + '.html';
  const official = 'https://www.kanken.or.jp/kanken/outline/data/outline_degree_national_list20200217.pdf';
  const svgNS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function link(url, text, cls) {
    const a = el('a', cls, text);
    a.href = url;
    return a;
  }
  function readable(value) {
    return value.replace(/\.([^.]*)$/, '（$1）');
  }
  function readingColumns(entry) {
    return [(entry.on || []).map(readable), (entry.kun || []).map(readable)];
  }
  function isHigh() { return key === '1' || key === 'pre1'; }
  function renderList(entries) {
    const heading = document.querySelector('#heading');
    heading.textContent = '漢検' + label + 'の漢字';
    document.querySelector('#grade-badge').textContent = label;
    document.querySelector('#caption').textContent = description + ' ・ 対象の目安 ' + total;
    const source = document.querySelector('#grade-source');
    if (isHigh()) {
      source.append('『漢検漢字辞典』に基づく参考一覧です。', link('https://github.com/mimneko/kanji-data', '一覧の出典'), '。1級・準1級共通の字体は「共通字体」と表示しています。未収録の情報は各字の詳細で示します。');
    } else {
      source.append(link(official, '日本漢字能力検定協会の級別漢字表'), 'に基づき、この級で新しく加わる漢字を掲載しています。受検範囲には下位級の漢字も含まれます。');
    }
    const input = document.querySelector('#filter');
    const grid = document.querySelector('#cards');
    const more = document.querySelector('#more');
    const chunk = 100;
    let visible = chunk;
    const backEntry = location.hash.slice(1);
    const point = entries.findIndex(e => e.id === backEntry);
    if (point >= 0) visible = Math.ceil((point + 1) / chunk) * chunk;
    const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[（）().・\s-]/g, '');
    const searchable = entries.map(e => normalize([e.c || '', ...(e.on || []), ...(e.kun || []), e.word?.word || '', e.word?.kana || ''].join(' ')));
    function render() {
      const value = normalize(input.value);
      const matched = entries.filter((_, i) => !value || searchable[i].includes(value));
      const fragment = document.createDocumentFragment();
      for (const entry of matched.slice(0, visible)) {
        const url = entry.existing ? 'kanji_' + entry.c.codePointAt(0).toString(16) + '.html' :
          'kanji_kanken_detail.html?level=' + key + '&id=' + encodeURIComponent(entry.id);
        const a = link(url, '', 'kc kanji-link');
        a.id = entry.id;
        a.setAttribute('aria-label', (entry.c || '字体資料') + 'の詳細を見る');
        const [on, kun] = readingColumns(entry);
        a.append(el('span', 'kk', entry.c || '字体資料'), el('span', 'kon', on.slice(0, 3).join('・')));
        const kunNode = el('span', 'kun');
        kun.slice(0, 3).forEach((r, i) => { if (i) kunNode.append('・'); kunNode.append(el('span', 'reading-word', r)); });
        a.append(kunNode, el('span', 'km', (entry.en || []).slice(0, 2).join(', ')),
          el('span', 'kanji-link-label', entry.shared ? '共通字体 ›' : '詳細を見る ›'));
        fragment.append(a);
      }
      grid.replaceChildren(fragment);
      status.textContent = matched.length ? matched.length.toLocaleString('ja-JP') + '件中 ' + Math.min(visible, matched.length).toLocaleString('ja-JP') + '件を表示' : '一致する漢字がありません。';
      more.hidden = visible >= matched.length;
    }
    input.addEventListener('input', () => { visible = chunk; render(); });
    more.addEventListener('click', () => {
      const last = grid.lastElementChild;
      visible += chunk;
      render();
      const previous = last && document.getElementById(last.id);
      if (previous?.nextElementSibling) previous.nextElementSibling.focus();
    });
    render();
    if (point >= 0) document.getElementById(backEntry)?.scrollIntoView();
  }

  function facts(pairs) {
    const dl = el('dl', 'facts');
    for (const [name, value] of pairs) if (value) dl.append(el('dt', '', name), el('dd', '', value));
    return dl;
  }
  function vector(tag, attrs) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }
  function drawStroke(paths, active, accessible) {
    const svg = vector('svg', {class: 'stroke', viewBox: '0 0 109 109'});
    if (accessible) svg.setAttribute('aria-label', '筆順を再生する図');
    else svg.setAttribute('aria-hidden', 'true');
    svg.append(vector('path', {class: 'guide', d: 'M54.5 0v109M0 54.5h109'}));
    const g = vector('g', {class: 'trace'});
    paths.forEach((d, i) => g.append(vector('path', { d, class: i === active ? 'active' : '', pathLength: '1' })));
    svg.append(g);
    return svg;
  }
  function renderStrokes(target, paths) {
    const controls = el('div', 'stroke-player');
    const canvas = drawStroke(paths, -1, true);
    const ink = vector('g', {class: 'trace stroke-ink'});
    paths.forEach(d => ink.append(vector('path', {d, pathLength: '1', opacity: '0', 'stroke-dasharray': '1 1', 'stroke-dashoffset': '1'})));
    canvas.append(ink);
    const play = el('button', '', '筆順を再生');
    play.id = 'play-strokes';
    play.type = 'button';
    const announcement = el('span');
    announcement.setAttribute('role', 'status');
    let previous = [];
    play.addEventListener('click', async () => {
      play.disabled = true;
      announcement.textContent = '筆順を再生中';
      previous.forEach(animation => animation.cancel());
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const duration = reduce ? 1 : 360;
      previous = [...ink.children].map((path, i) => path.animate(
        [{strokeDashoffset: 1, opacity: 1}, {strokeDashoffset: 0, opacity: 1}],
        {duration, delay: i * (duration + (reduce ? 0 : 100)), fill: 'forwards'}));
      try {
        await Promise.all(previous.map(animation => animation.finished));
        announcement.textContent = paths.length + '画の再生が終わりました。';
      } finally { play.disabled = false; }
    });
    if (typeof Element.prototype.animate === 'function') {
      controls.append(canvas, play, announcement);
      target.append(controls);
    }
    const steps = el('div', 'visuals');
    paths.forEach((_, i) => {
      const figure = el('figure');
      figure.append(drawStroke(paths.slice(0, i + 1), i, false), el('figcaption', '', (i + 1) + '画目'));
      steps.append(figure);
    });
    target.append(steps);
  }
  function ruby(word, kana) {
    const node = el('ruby', '', word);
    node.append(el('rt', '', kana));
    return node;
  }
  async function renderDetail(entries) {
    const e = entries.find(entry => entry.id === params.get('id'));
    const back = document.querySelector('#grade-back');
    back.href = file + (e ? '#' + e.id : '');
    back.textContent = '‹ 漢検' + label + 'の漢字一覧';
    if (!e) { status.textContent = '該当する漢字が見つかりません。'; return; }
    status.remove();
    const main = document.querySelector('main');
    document.title = (e.c || '字体資料') + ' ｜ 漢字詳細 ｜ JLPT Practice';
    const header = el('header'), intro = el('div');
    const [on, kun] = readingColumns(e);
    intro.append(el('p', 'lead', '漢検' + label + (e.shared ? ' ・ 1級・準1級共通字体' : '') + (e.en?.length ? ' · ' + e.en.join(', ') : '')),
      facts([['音読み', on.join('・')], ['訓読み', kun.join('・')]]));
    header.append(el('h1', '', e.c || '字体資料'), intro);
    const writing = el('section');
    writing.append(el('h2', '', '書き方と部首'), facts([['画数', e.n ? e.n + '画' : ''], ['部首', e.rad]]));
    const pending = el('p', 'note');
    if (e.paths?.length) {
      if (e.paths.length !== e.n) writing.append(el('p', 'note', '筆順図では' + e.paths.length + '画の字体を使用しています。'));
      renderStrokes(writing, e.paths);
    }
    else {
      pending.textContent = e.stroke ? '筆順を読み込んでいます。' : 'この字体の筆順データは未収録です。';
      writing.append(pending);
    }
    const usage = el('section');
    const word = e.word;
    usage.append(el('h2', '', word?.ja ? '使い方・例文' : '使い方・語例'));
    if (word) {
      const g = el('div', 'group'), text = el('div', 'example'), title = el('h3');
      title.append(ruby(word.word, word.kana), ' ', el('small', 'grammar', word.pos));
      g.append(title);
      if (word.ja && word.en) {
        const at = word.ja.indexOf(word.word);
        const p = el('p');
        if (at === -1) p.textContent = word.ja;
        else p.append(word.ja.slice(0, at), ruby(word.word, word.kana), word.ja.slice(at + word.word.length));
        const en = el('span', 'translation', word.en); en.lang = 'en';
        p.append(en); text.append(p);
        if (/^tatoeba-\d+$/.test(word.ref || '')) {
          const credit = el('p', 'note');
          credit.append(link('https://tatoeba.org/en/sentences/show/' + word.ref.slice(8), 'Tatoeba 原文・投稿者'), '（', link('https://creativecommons.org/licenses/by/2.0/fr/', 'CC BY 2.0 FR'), '、ルビを追加）');
          text.append(credit);
        }
      } else {
        if (word.gloss) text.append(el('p', 'translation', word.gloss));
        text.append(el('p', 'note', 'この語の例文は未収録です。'));
      }
      g.append(text); usage.append(g);
    } else usage.append(el('p', 'note', 'この字の語例・例文は未収録です。'));
    const sources = el('section');
    sources.append(el('h2', '', '字体・資料'));
    if (e.jp) sources.append(link(e.jp, '漢字ペディアで字形・読み・熟語を見る'));
    if (!e.c) sources.append(el('p', 'note', e.jp ? 'この字体は一覧データに文字コードがないため、字形を出典で確認できます。' : 'この字体の文字データと個別資料は未収録です。'));
    const footer = el('footer');
    footer.append('読み・部首・語彙：', link('https://www.edrdg.org/edrdg/licence.html', 'KANJIDIC2・JMdict / EDRDG'), '（CC BY-SA 4.0） · 筆順：', link('https://kanjivg.tagaini.net/', 'KanjiVG / Ulrich Apel'), '（CC BY-SA 3.0、強調表示を追加）');
    main.append(header, writing, usage, sources, footer);
    if (e.stroke && !e.paths?.length) {
      try {
        const response = await fetch('https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@' + window.kankenKanjiVgRevision + '/kanji/' + e.stroke + '.svg');
        if (!response.ok) throw Error('筆順の取得に失敗しました');
        const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        const paths = [...svg.querySelectorAll('g[id^="kvg:StrokePaths_"] path')].map(path => path.getAttribute('d'));
        if (!paths.length || paths.some(d => !d || !/^[mMlLhHvVcCsSqQtTaAzZ0-9eE+.,\s-]+$/.test(d))) throw Error('筆順データを読み取れません');
        pending.remove();
        if (e.n && paths.length !== e.n) writing.append(el('p', 'note', '筆順図では' + paths.length + '画の字体を使用しています。'));
        renderStrokes(writing, paths);
      } catch {
        pending.textContent = '筆順図を読み込めませんでした。';
        pending.append(' ', link('https://github.com/KanjiVG/kanjivg/blob/' + window.kankenKanjiVgRevision + '/kanji/' + e.stroke + '.svg', 'KanjiVGで確認'));
      }
    }
  }
  const script = document.createElement('script');
  script.src = 'kanji_kanken_data_' + key + '.js';
  script.addEventListener('load', () => {
    if (!Array.isArray(window.kankenGradeEntries)) { status.textContent = '漢字データを読み込めませんでした。'; return; }
    if (detail) renderDetail(window.kankenGradeEntries);
    else renderList(window.kankenGradeEntries);
  });
  script.addEventListener('error', () => { status.textContent = '漢字データを読み込めませんでした。'; });
  document.head.append(script);
})();
