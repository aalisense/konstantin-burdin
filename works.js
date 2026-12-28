// Плитка работ под шоурилом и просмотр работы в окне.
// Видео и кадры берутся со старого портфолио. Чтобы держать их у себя, положите файлы в папку и поменяйте FROM, например на 'works/'
(() => {
  'use strict';
  const FROM = 'https://long1way0.github.io/portfolio-motion/media/';
  // file — имя файла без .mp4 и .jpg; size — ширина и высота видео; порядок важен: из него складывается ровная плитка
  const WORKS = [
    { file: 'pmvgu23i1rtze', title: 'Higgsfield SuperComputer', kind: 'AI, motion, 3D', size: [1920, 1080], info: '2026, 30 sec, test assignment', tools: 'Higgsfield, After Effects, Claude Code, Seedance, GPT, Codex',
      text: 'An almost wordless promo that shows how an AI agent works. A tense meeting ends with a single prompt, and we drop inside: a glass ribbon scans websites, picks models and delivers a finished interface. Cut to the grid of a 173 BPM track.' },
    { file: 'pmvgv4nlpq8dt', title: 'How Nokia Missed the iPhone', kind: 'Motion', size: [1080, 1920], info: '2026, 22 sec, test assignment', tools: 'After Effects, Illustrator, Claude Code',
      text: 'A kinetic typography video on how Nokia lost its lead. Words build up in sync with the voiceover, and in the finale the Nokia keypad turns into touchscreen app icons.' },
    { file: 'pmvgwgo04h7uj', title: 'Hobo Kid, Track Promo', kind: 'Editing', size: [1080, 1920], info: '2025, 21 sec', tools: 'Premiere Pro, DaVinci Resolve, After Effects',
      text: 'A social teaser for an album release. The edit cuts on the beat with split screens and lyrics as subtitles. The grade is cool blue-teal, and the red phone is the only warm accent.' },
    { file: 'pmvgw3be78qjq', title: 'Detralex', kind: 'AI, 3D, UX/UI', size: [2048, 1536], info: '2026, 12 sec, test assignment', tools: 'Hailuo, After Effects, Claude Code, Figma',
      text: 'A seamless looping ad that brings a static landing page slide to life. The headline resolves out of a blur, neon threads run along the veins, and cards type out headings and count up figures.' },
    { file: 'pmvgyx58pp441', title: 'OFFTOP Animated Stories', kind: 'Motion', size: [1440, 2560], info: '2025, 14 sec', tools: 'After Effects',
      text: 'An Instagram story announcing part three of the OFFTOP party by ROOM616 studio. A lamp beam switches the poster on, and the logo resolves through glitch and character scramble.' },
    { file: 'pmvgw8azflx9g', title: 'Jewelry Website Video', kind: 'AI, UX/UI', size: [1280, 720], info: '2026, 5 sec, test assignment', tools: 'Kling AI, GPT, Claude Code, After Effects',
      text: 'A website video for the TOPAR jewelry brand. Two parts are stitched into one continuous camera move with no cuts: four holds linked by fast motion blur transitions.' },
    { file: 'pmvjxb770fi4j', title: 'Cover Visualizer', kind: 'Motion', size: [1080, 1920], info: '2024, 12 sec', tools: 'After Effects, Photoshop',
      text: 'A promo story for a track. The wave from the cover is recreated as an audio visualizer that responds to the music.' },
    { file: 'pmvjx2b999x46', title: 'CT.JS Game Engine Promo', kind: 'Editing', size: [1920, 1080], info: '2026, 88 sec', tools: 'Premiere Pro, After Effects, Photoshop, FL Studio',
      text: 'A promo for an IT course on making games. Screen recordings and finished games show what the course covers, from code and object settings to platformers and puzzles.' },
    { file: 'pmvgz4qre5936', title: 'Cybertronic Logo', kind: 'Motion', size: [1920, 1080], info: '2026, 5 sec', tools: 'After Effects, Photoshop, Illustrator',
      text: 'A logo animation for a kids’ tech and engineering club. A triangle bursts into a swirl of blue low-poly shards, and they assemble into the “K” mark.' },
    { file: 'pmvgzsm2fpm8b', title: 'Zarhezza Stage Background', kind: 'Motion', size: [3840, 2160], info: '2026, 16 sec', tools: 'After Effects, Photoshop',
      text: 'A seamless stage screen backdrop for a live show, with a QR code that leads to the artist’s page. The background shifts slowly and never pulls focus from the artist.' },
  ];

  const grid = document.querySelector('.tiles'), view = document.querySelector('.viewer'), $ = (s) => view.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const hover = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');

  // окно с работой: тот же плеер, что у шоурила
  const box = document.querySelector('.next .video').cloneNode(true), video = box.querySelector('video');
  box.querySelector('.start').setAttribute('aria-label', 'Play the video');
  $('.stage').append(box);
  let now = 0;
  function open(i) {
    now = (i + WORKS.length) % WORKS.length;
    const w = WORKS[now], [a, b] = w.size;
    view.style.setProperty('--ar', a / b); view.classList.toggle('tall', b > a);
    video.poster = `${FROM}${w.file}.jpg`; video.src = `${FROM}${w.file}.mp4`;
    $('h3').textContent = w.title; $('.info').textContent = w.info; $('.text').textContent = w.text; $('.with').textContent = w.tools;
    if (!view.open) { view.showModal(); document.documentElement.classList.add('viewing'); }
    view.scrollTop = 0;
    video.play().catch(() => {});
  }
  view.addEventListener('close', () => { video.pause(); video.removeAttribute('src'); video.load(); document.documentElement.classList.remove('viewing'); grid.children[now].focus({ preventScroll: true }); });
  view.addEventListener('click', (e) => { if (e.target === view) view.close(); }); // мимо окна
  addEventListener('keydown', (e) => { if (view.open && !e.target.matches('.seek') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) open(now + (e.key === 'ArrowLeft' ? -1 : 1)); });
  $('.shut').addEventListener('click', () => view.close());
  $('.prev').addEventListener('click', () => open(now - 1)); $('.fwd').addEventListener('click', () => open(now + 1));

  WORKS.forEach((w, i) => {
    const t = el('button', w.size[1] > w.size[0] ? 'tile high' : 'tile'), img = el('img'), cap = el('span', 'cap');
    t.type = 'button'; t.setAttribute('aria-label', `Watch ${w.title}`);
    img.alt = ''; img.loading = 'lazy'; img.draggable = false; img.src = `${FROM}${w.file}.jpg`;
    cap.append(el('b', '', w.title), el('small', '', w.kind));
    t.append(img, cap); grid.append(t);
    t.addEventListener('click', () => { calmDown(); open(i); });
    // под мышкой кадр оживает: видео без звука
    let live = null, wait = 0;
    function calmDown() { clearTimeout(wait); if (live) { live.pause(); live.removeAttribute('src'); live.load(); live.remove(); live = null; } }
    t.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !hover.matches) return;
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (live) return;
        live = el('video'); live.muted = live.loop = live.playsInline = true; live.src = `${FROM}${w.file}.mp4`;
        live.addEventListener('playing', (e) => e.target.classList.add('on'));
        img.after(live); live.play().catch(() => {});
      }, 180);
    });
    t.addEventListener('pointerleave', calmDown);
  });
})();
