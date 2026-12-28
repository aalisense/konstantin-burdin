/* Портфолио: небо, голова и игрушки, которые она ест, а за её ртом следующий блок с видео. Без библиотек. */
(function () {
  'use strict';

  const canvas = document.getElementById('scene');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { return; } // останется обычный заголовок на градиенте

  const { sin, cos, min, max, sqrt, abs, PI, hypot } = Math;
  const clamp = (v, a, b) => min(max(v, a), b);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');

  // =====================================================================
  // Состав сцены. at — место на экране (-1..1) и глубина; tall — то же для вертикального экрана.
  // =====================================================================
  // edge — крупный план: фигура стоит у самого края и частично уходит за кадр.
  const CHECK = 1, CHECK_RING = 2; // клетка вдоль тела / по кольцу
  const DAISY = 3, CASH = 4, PLANE = 5, BOMB = 6; // раскраска в два цвета: a — основной, b — серединка, крылья или тень
  const BEAR = 1, SMILE = 2;       // мордочки

  const bear = (a, b, o) => ({ form: 'bear', face: BEAR, r: 1.3, a, b, ...o });
  const star = (o) => ({ form: 'star', face: SMILE, a: [1.0, 0.90, 0.20], b: [1.0, 0.74, 0.02], ...o });
  const daisy = (a, b, o) => ({ form: 'flower', pat: DAISY, a, b, ...o });
  const bolt = (a, b, o) => ({ form: 'bolt', a, b, ...o });
  const cash = (o) => ({ form: 'cash', pat: CASH, a: [0.66, 0.96, 0.56], b: [0.10, 0.62, 0.28], ...o });
  const bomb = (o) => ({ form: 'bomb', pat: BOMB, a: [0.07, 0.07, 0.08], b: [0.02, 0.02, 0.025], ...o });

  // Игрушки вокруг головы. Голова всегда поверх, на неё они не залетают
  const CAST = [
    { form: 'plane', pat: PLANE, a: [1.0, 0.98, 0.95], b: [0.98, 0.16, 0.14], r: 1.1, size: 1.45, at: [-0.60, 0.58, 1.0], tall: [-0.46, 0.76, 0.6], rot: [0.55, -0.35, 0.24] },
    daisy([1.0, 0.99, 0.98], [1.0, 0.74, 0.04], { size: 2.1, edge: 1, at: [0.95, -0.72, 3.2], tall: [0.78, -0.74, 2.6], rot: [-0.15, -0.35, 0.2] }),
    daisy([1.0, 0.52, 0.74], [1.0, 0.88, 0.26], { size: 1.05, at: [0.33, 0.62, -0.8], tall: [0.82, 0.41, -0.8], rot: [0.1, -0.3, 0.3] }),
    bomb({ size: 0.62, at: [-0.41, -0.30, 1.6], tall: [-0.78, -0.22, 1.2], rot: [0.05, 0.3, 0.12] }),
    cash({ size: 1.15, at: [0.55, 0.08, 1.2], tall: [0.17, 0.64, 0.6], rot: [0.34, -0.36, 0.26] }),
    cash({ size: 0.60, at: [-0.39, 0.20, 0.8], tall: [-0.84, 0.44, 0.6], rot: [0.30, 0.36, -0.24] }),
    star({ size: 1.20, at: [-0.80, -0.04, 0.6], tall: [-0.60, -0.53, 0.8], rot: [0, 0.25, 0.18] }),
    bear([1.0, 0.36, 0.34], [0.94, 0.08, 0.16], { size: 0.70, at: [0.42, -0.30, 1.4], tall: [0.82, -0.19, 1.0], rot: [0.02, -0.3, -0.25] }),
    { form: 'cloud', face: SMILE, a: [1.0, 1.0, 1.0], b: [0.80, 0.90, 1.0], size: 1.30, at: [0.80, 0.44, -0.6], tall: [0.73, 0.64, -0.4], rot: [0.05, -0.25, -0.08] },
    bear([0.44, 0.92, 0.40], [0.10, 0.74, 0.24], { size: 0.92, at: [-0.58, -0.62, 1.2], tall: [0.10, -0.60, 1.0], rot: [0.02, 0.3, 0.3] }),
    { form: 'donut', pat: CHECK_RING, a: [1.0, 0.97, 0.98], b: [1.0, 0.30, 0.58], size: 1.75, edge: 1, at: [-1.0, -0.80, 3.0], tall: [-0.82, -0.78, 2.4], rot: [0.35, 0.5, 0.2] },
    bomb({ size: 1.00, at: [0.43, -0.70, 1.0], tall: [-0.20, -0.78, 1.0], rot: [0.08, -0.25, -0.05] }),
    { form: 'ball', pat: CHECK, a: [1.0, 1.0, 1.0], b: [0.10, 0.44, 0.98], size: 0.58, at: [-0.90, 0.46, 0.0], tall: [-0.82, 0.63, 0.0], rot: [0.3, 0.4, 0.4] },
    bolt([1.0, 0.70, 0.10], [1.0, 0.46, 0.02], { size: 0.72, at: [0.90, 0.02, 0.2], tall: [0.86, 0.22, 0.0], rot: [0, -0.3, -0.2] }),
  ];

  // цвета выше заданы как в макете (sRGB), свет считается в линейных
  const linear = (c) => c.map((v) => Math.pow(v, 2.2));
  for (const c of CAST) { c.a = linear(c.a); c.b = linear(c.b); }

  // =====================================================================
  // WebGL: программы, сетки, буферы
  // =====================================================================
  const SH = window.Shaders;
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }
  let prog;
  try {
    prog = {
      card: program(SH.CARD_VS, SH.CARD_FS),
      cloud: program(SH.FULL_VS, SH.CLOUD_FS), sky: program(SH.FULL_VS, SH.SKY_FS), show: program(SH.FULL_VS, SH.SHOW_FS), toy: program(SH.OBJ_VS, SH.OBJ_FS),
    };
  } catch (e) { console.error(e); return; }
  document.documentElement.classList.add('webgl');

  function mesh(data) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    [data.pos, data.nor].forEach((arr, i) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
    });
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: data.idx.length };
  }
  const empty = gl.createVertexArray();
  const meshes = {};
  const formMesh = (name) => meshes[name] || (meshes[name] = mesh(window.Shapes.build(name)));

  const IF = hdr ? gl.RGBA16F : gl.RGBA8, IT = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  function target(w, h) {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, IF, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  }
  function msTarget(w, h) {
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
    const s = min(4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, IF, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return { f, free() { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); } };
  }

  // =====================================================================
  // Размеры, голова, плашка с именем
  // =====================================================================
  const CAM_Z = 16, HALF = 5, HEAD_Z = 2.4;
  const ROLES = ['Motion designer', 'Creative marketing']; // между ними тонкая черта
  let W = 0, H = 0, aspect = 0, quality = 1, rt = {};

  // Голова, плашка с именем и подпись. ox, oy — насколько голова отодвинулась от курсора
  const head = {
    x: 0, y: 0, w: 1, h: 1, ratio: 740 / 844, tex: gl.createTexture(), ready: false, mask: null, wink: 0, until: 0,
    ox: 0, oy: 0, vx: 0, vy: 0, bob: 0, tilt: [0, 0, 0], grow: 1, open: 0, chew: 0, yuck: 0, brow: 0, chewing: 0, gulp: 0, mouth: [0, 0],
  };
  const badge = { x: 0, y: 0, w: 1, h: 1, ratio: 9, tex: gl.createTexture() };
  const note = { x: 0, y: 0, w: 1, h: 1, tex: gl.createTexture() };

  // Сцена считается в уменьшенном размере, и буквы в ней мылятся. Поэтому имя и подпись лежат над ней отдельными
  // картинками в полном разрешении экрана, а в сцене рисуются, только когда их что-то закрывает (см. settle)
  const blank = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  let CW = 0, CH = 0, PR = 0; // размер сцены на странице и плотность экрана
  for (const card of [note, badge]) {
    card.sharp = document.createElement('canvas'); card.sharp.className = 'sharp'; card.sharp.setAttribute('aria-hidden', 'true');
    canvas.after(card.sharp);
  }
  const zoomed = () => max(1, window.visualViewport ? visualViewport.scale : 1); // увеличили пальцами
  // paint рисует надпись размером w на h: один раз для сцены, второй раз чёткую для страницы
  function letter(card, w, h, paint) {
    const vh = HALF * 2 * (CAM_Z - HEAD_Z) / CAM_Z, most = min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
    const draw = (c, wide) => {
      const k = min(most, wide) / w, x = c.getContext('2d');
      c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
      x.setTransform(k, 0, 0, k, 0, 0);
      paint(x, k);
      return c;
    };
    upload(card.tex, draw(document.createElement('canvas'), card.w * H / vh * 1.25));
    draw(card.sharp, card.w * CH / vh * (devicePixelRatio || 1) * zoomed() * 1.5);
    card.sharp.style.width = card.w * CH / vh + 'px'; card.sharp.style.height = card.h * CH / vh + 'px';
  }

  function upload(tex, source) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  // window.HEAD_IMAGE (head.js): шесть кадров, 3 в ряд — обычный, подмигивание, рот открыт, жуёт, высунул язык, поднял бровь
  function loadHead() {
    const img = new Image();
    img.src = window.HEAD_IMAGE;
    return img.decode().then(() => {
      upload(head.tex, img);
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      c.width = 74; c.height = 84;
      x.drawImage(img, 0, 0, img.width / 3, img.width / 3 / head.ratio, 0, 0, 74, 84);
      head.mask = x.getImageData(0, 0, 74, 84).data; // наведение считается по контуру головы, а не по прямоугольнику
      head.ready = true;
    });
  }
  function overHead() {
    // считаем от места головы в покое: иначе у края она бы отодвигалась и подмигивание мигало
    if (!mouse.on || !head.mask) return false;
    const [mx, my] = under(HEAD_Z);
    const u = Math.floor(((mx - head.x) / head.w + 0.5) * 74), v = Math.floor((0.5 - (my - head.y) / head.h) * 84);
    return u >= 0 && v >= 0 && u < 74 && v < 84 && head.mask[(v * 74 + u) * 4 + 3] > 100;
  }

  const ruler = document.createElement('canvas').getContext('2d');
  const thin = () => '500 100px "Manrope", system-ui, sans-serif';

  // Подпись строкой по центру: не шире width, буквы не крупнее high
  function drawRoles(card, width, high, color) {
    ruler.font = thin();
    const ws = ROLES.map((w) => ruler.measureText(w).width), sum = ws.reduce((a, b) => a + b, 0);
    const gap = 110, w = sum + gap * 2, h = 160;
    const size = min(width / w * 100, high); // кегль в единицах сцены
    card.w = size * w / 100; card.h = size * 1.6;
    letter(card, w, h, (x) => {
      x.font = thin(); x.fillStyle = color; x.textBaseline = 'alphabetic';
      x.fillText(ROLES[0], 0, 105); x.fillText(ROLES[1], w - ws[1], 105);
      x.fillRect(ws[0] + (w - ws[0] - ws[1]) / 2 - 3, 26, 6, 92);
    });
  }

  function placeCenter() {
    // видимая область на глубине головы
    const k = (CAM_Z - HEAD_Z) / CAM_Z, vh = HALF * 2 * k, vw = vh * aspect;
    head.h = min(vh * 0.60, vw * 0.74 / head.ratio); head.w = head.h * head.ratio;
    badge.w = min(vw * 0.59, vh * 0.43); badge.h = badge.w / badge.ratio;
    drawRoles(note, aspect < 1 ? vw * 0.68 : head.w * 0.75, vh * 0.022, 'rgba(18,48,95,.66)');
    const gap = head.h * 0.015, all = head.h + gap + badge.h + note.h;
    head.y = all / 2 - head.h / 2 + vh * (aspect < 1 ? 0.03 : -0.005); // сверху над кепкой место для счётчика
    badge.y = head.y - head.h / 2 - gap - badge.h / 2;
    note.y = badge.y - badge.h / 2 - note.h / 2;
  }

  function drawBadge() {
    // то же стекло, что у баннера .reel: размытый фон под плашкой добавляет шейдер, здесь блик, рамка, тень и буквы
    const name = 'Konstantin Burdin';
    const font = '700 100px "Unbounded", system-ui, sans-serif';
    ruler.font = font;
    const m = ruler.measureText(name), tw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    // размеры в «кеглях» по 100: поле под тень и плашка
    const edge = 40, pw = tw + 200, ph = 270, w = pw + edge * 2, h = ph + edge * 2, round = 92;
    badge.ratio = w / h; badge.glass = [w / 2, h / 2, pw / 2, ph / 2]; badge.round = round;
    placeCenter();
    const pane = new Path2D(), around = new Path2D();
    pane.roundRect(edge, edge, pw, ph, round);
    around.rect(-w, -h, w * 3, h * 3); around.addPath(pane);
    letter(badge, w, h, (x, k) => {
      x.save(); // тень только снаружи
      x.clip(around, 'evenodd');
      x.shadowColor = 'rgba(24,66,130,.20)'; x.shadowBlur = 36 * k; x.shadowOffsetY = 8 * k;
      x.fill(pane);
      x.restore();
      x.save();
      x.clip(pane);
      const shine = x.createLinearGradient(edge, edge, edge + ph * 1.6, edge + pw);
      shine.addColorStop(0, 'rgba(255,255,255,.52)'); shine.addColorStop(1, 'rgba(255,255,255,.26)');
      x.fillStyle = shine; x.fillRect(0, 0, w, h);
      x.shadowColor = 'rgba(255,255,255,.35)'; x.shadowBlur = 50 * k; x.fillStyle = '#fff'; x.fill(around, 'evenodd');
      x.shadowColor = 'transparent';
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 9; x.stroke(pane); // видна внутренняя половина линии
      x.restore();
      x.fillStyle = '#12305f'; x.textBaseline = 'alphabetic'; x.font = font;
      x.fillText(name, (w - tw) / 2 + m.actualBoundingBoxLeft, h / 2 + 36);
    });
  }

  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return false;
    const limit = sqrt(2.3e6 / (cw * ch)); // не больше ~2.3 Мпикс
    const s = min(devicePixelRatio || 1, 2, limit) * quality;
    const w = max(2, Math.round(cw * s)), h = max(2, Math.round(ch * s));
    if (w === W && h === H && cw === CW && ch === CH && PR === devicePixelRatio) return true;
    CW = cw; CH = ch; PR = devicePixelRatio;
    W = canvas.width = w; H = canvas.height = h;
    const newAspect = cw / ch;
    Object.values(rt).forEach((r) => r.free());
    const low = min(1, 760 / max(W, H)); // облака мягкие, им хватает маленького размера
    rt = { ms: msTarget(W, H), full: target(W, H), sky: target(Math.round(W * low), Math.round(H * low)) };
    const fresh = abs(newAspect - aspect) > 1e-3;
    aspect = newAspect;
    drawBadge();
    if (fresh) place();
    return true;
  }

  // =====================================================================
  // Физика невесомости
  // =====================================================================
  let seed = 505007343;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const FREE = 0, HELD = 1, FLY = 2, GONE = 3; // игрушка парит, в руке, летит в рот, съедена
  const rest = CAST.map(() => []); // на каком расстоянии две игрушки мешают друг другу
  const toys = CAST.map((c, i) => ({
    c, i,
    home: [0, 0, 0], p: [0, 0, 0], v: [0, 0, 0],
    q: [0, 0, 0], w: [0, 0, 0],            // отклонение поворота и его скорость
    ph: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28],
    sp: 0.75 + rnd() * 0.55,               // своя скорость дрейфа
    hot: 0, s: 0, r: 1, mass: 1,
    mode: FREE, by: '', dir: 1, e: 0, dur: 1, from: [0, 0, 0], small: 1, was: 1, front: 0, order: 0, skip: -1, // поедание, см. feed
    blinkAt: 2 + rnd() * 3, look: [0, 0],
    M: new Float32Array(16), R: new Float32Array(9),
  }));
  let scroll = 0; // сглаженный скролл 0..1
  const ease = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

  let started = false;
  // Баннер шоурила и кнопки слева: игрушки под них не прячутся
  const reel = document.querySelector('.reel'), links = document.querySelector('.links');
  function place() {
    const things = toys, right = reel.getBoundingClientRect(), left = links.getBoundingClientRect();
    const toX = (x) => x / canvas.clientWidth * 2 - 1, under = (b) => 1 - (b.bottom + 8) / canvas.clientHeight * 2; // в координатах экрана -1..1
    const tall = aspect < 1;
    const S = tall ? clamp(0.5 * aspect / 0.46, 0.42, 0.9) : clamp(sqrt(aspect / 1.78), 0.74, 1.1);
    for (const t of things) {
      const [nx, ny, z] = tall ? t.c.tall : t.c.at;
      const k = (CAM_Z - z) / CAM_Z;
      t.home = [nx * HALF * aspect * k, ny * HALF * k, z];
      t.size = t.c.size * S;
      t.r = (t.c.r || 1) * t.size;
      const rx = t.r / (HALF * aspect * k), ry = t.r / (HALF * k);
      const top = min(nx + rx > toX(right.left - 8) ? under(right) : 9, nx - rx < toX(left.right + 8) ? under(left) : 9);
      if (!t.c.edge && ny + ry > top) t.home[1] = (top - ry) * HALF * k;
      t.mass = clamp(t.r * t.r * 0.62, 0.25, 1.7);
      if (t.mode !== HELD && t.mode !== FLY) { t.p = t.home.slice(); t.v = [0, 0, 0]; }
      t.gap = min(t.r * 0.85 + head.w * 0.5, hypot(t.home[0] - head.x, t.home[1] - head.y) * 0.95);
    }
    // фигуры, которые задуманы внахлёст, не расталкиваем сильнее, чем в композиции
    for (let i = 0; i < things.length; i++) for (let j = 0; j < i; j++) {
      const a = things[i], b = things[j];
      const d = hypot(a.home[0] - b.home[0], a.home[1] - b.home[1], a.home[2] - b.home[2]);
      rest[i][j] = min((a.r + b.r) * 0.86, d * 0.93);
    }
  }

  let held = null; // игрушка в руке
  let tap = null;  // нажали на голову
  const root = document.documentElement;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, on: 0, seen: false, t: 0 };
  const cam = [0, 0, CAM_Z];
  const onButton = (e) => !!(e.target.closest && e.target.closest('.again, .reel, .links a'));
  const busy = (e) => inside || onButton(e); // открыта страница с видео, работами и CV или курсор на кнопке: игрушки не трогаем
  addEventListener('pointermove', (e) => {
    const nx = e.clientX / canvas.clientWidth * 2 - 1, ny = 1 - e.clientY / canvas.clientHeight * 2;
    const dt = max((e.timeStamp - mouse.t) / 1000, 0.004);
    if (mouse.seen && dt < 0.12) {
      mouse.vx += ((nx - mouse.x) / dt - mouse.vx) * 0.35;
      mouse.vy += ((ny - mouse.y) / dt - mouse.vy) * 0.35;
    } else { mouse.vx = mouse.vy = 0; }
    mouse.x = nx; mouse.y = ny; mouse.t = e.timeStamp; mouse.seen = true;
    mouse.on = busy(e) ? 0 : 1; // над кнопками курсор ничего не толкает
    root.style.cursor = mouse.on ? (held ? 'grabbing' : pick() ? 'grab' : overHead() ? 'pointer' : '') : '';
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    tap = null;
    if (busy(e)) return;
    mouse.x = e.clientX / canvas.clientWidth * 2 - 1; mouse.y = 1 - e.clientY / canvas.clientHeight * 2;
    mouse.seen = true; mouse.on = 1; mouse.t = e.timeStamp;
    cam[2] = CAM_Z;
    if (!held && e.button === 0 && e.isPrimary && (held = pick())) {
      Object.assign(held, { mode: HELD, finger: e.pointerId });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
      root.style.cursor = 'grabbing';
      return;
    }
    if (overHead()) { head.until = time + 0.9; if (e.isPrimary && e.button === 0) tap = [e.clientX, e.clientY]; } // на телефоне подмигивает от касания
    for (const t of toys) { // мягкая волна от нажатия
      const [mx, my] = under(t.p[2]), dx = t.p[0] - mx, dy = t.p[1] - my, d = hypot(dx, dy) + 0.01;
      const f = 17 * small() * Math.exp(-d * 0.32) / sqrt(t.mass);
      t.v[0] += dx / d * f; t.v[1] += dy / d * f; t.v[2] -= f * 0.35;
      t.w[2] += (dx > 0 ? -1 : 1) * f * 0.3; t.w[1] += dx / d * f * 0.25;
    }
  }, { passive: true });
  // игрушка под курсором: ближайшая к его точке, с небольшим запасом
  function pick() {
    let best = null, least = 1;
    cam[2] = CAM_Z;
    for (const t of toys) {
      if (t.mode !== FREE || t.s < 0.5) continue;
      const [mx, my] = under(t.p[2]), d = hypot(t.p[0] - mx, t.p[1] - my) / (t.r * 1.05 + 0.12);
      if (d < least) { least = d; best = t; }
    }
    return best;
  }
  // отпустили у самого рта — ест, иначе (и от простого нажатия) игрушка уплывает на своё место
  function drop(eatIt) {
    const t = held;
    if (!t) return;
    held = null; root.style.cursor = '';
    cam[2] = CAM_Z;
    const [mx, my] = under(HEAD_Z), hand = hypot(mx - head.mouth[0], my - head.mouth[1]); // при быстром движении игрушка чуть отстаёт от курсора
    if (eatIt && min(toMouth(t), hand) < head.h * 0.20) return bite(t, 'hand');
    t.mode = FREE; t.v = t.v.map((v) => clamp(v * 0.35, -9, 9));
  }
  canvas.addEventListener('click', (e) => { if (tap && hypot(e.clientX - tap[0], e.clientY - tap[1]) < 10) giveOne(); tap = null; });
  addEventListener('pointerup', (e) => { if (held && e.pointerId === held.finger) drop(true); });
  addEventListener('pointercancel', () => drop(false));
  addEventListener('blur', () => drop(false));
  // пока игрушка в руке, страница под пальцем не прокручивается
  addEventListener('touchstart', (e) => { if (held && e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => { if (held && e.cancelable) e.preventDefault(); }, { passive: false });
  const leave = () => { mouse.on = 0; };
  document.documentElement.addEventListener('pointerleave', leave);
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); });
  addEventListener('pointercancel', leave);
  addEventListener('blur', leave);

  const small = () => clamp(aspect, 0.55, 1) * (calm ? 0.4 : 1); // на узком экране всё мельче, значит и толчок слабее

  // точка под курсором на глубине z
  function under(z) {
    const k = (cam[2] - z) / CAM_Z;
    return [cam[0] + (mouse.x * HALF * aspect - cam[0]) * k, cam[1] + (mouse.y * HALF - cam[1]) * k];
  }

  function step(dt, time) {
    const things = toys;
    const amp = calm ? 0.25 : 1, unit = small();
    cam[2] = CAM_Z;
    // игрушки можно брать: та, к которой ведут курсор, не убегает, а от быстрого взмаха мимо разлетаются как раньше
    const wind = [mouse.vx * aspect, mouse.vy], speed = hypot(...wind) + 1e-6, fast = held ? 0 : ease((speed - 1.6) / 2.4);
    for (const t of things) {
      if (t.mode) { carry(t, dt); continue; }
      const { p, v, q, w, ph, home } = t, a = 0.17 * unit * amp / sqrt(sqrt(t.mass)), o = t.sp;
      const goal = [
        home[0] + a * (sin(time * o + ph[0]) + 0.5 * sin(time * o * 0.53 + ph[1])),
        home[1] + a * 1.35 * (sin(time * o * 0.87 + ph[2]) + 0.45 * sin(time * o * 0.41 + ph[3])),
        home[2] + a * 1.2 * sin(time * o * 0.61 + ph[1]),
      ];
      // слабая пружина и вязкость: толчок гаснет медленно, как в невесомости
      for (let k = 0; k < 3; k++) v[k] += ((goal[k] - p[k]) * 3.0 - v[k] * 1.55) * dt;
      for (let k = 0; k < 3; k++) w[k] += (-q[k] * 2.4 - w[k] * 1.3) * dt;

      const [mx, my] = under(p[2]);
      const dx = p[0] - mx, dy = p[1] - my, d = hypot(dx, dy) + 1e-3;
      const reach = t.r + 2.3 * unit, near = mouse.on * clamp(1 - d / reach, 0, 1) * fast * ease(0.7 - (dx * wind[0] + dy * wind[1]) / (d * speed) * 2);
      if (near > 0) {
        const m = sqrt(t.mass) / 0.95, push = near * (0.35 + near) * 170 * unit / m;
        // толчок идёт уже вслед курсору, поэтому отбрасывает по ходу взмаха и в сторону от него
        const ux = wind[0] / speed * 0.8 + dx / d * 0.35, uy = wind[1] / speed * 0.8 + dy / d * 0.35;
        v[0] += ux * push * dt; v[1] += uy * push * dt; v[2] -= push * 0.07 * dt;
        // курсор тянет за собой «воздух» и закручивает фигуру
        const wx = clamp(mouse.vx * HALF * aspect, -45, 45), wy = clamp(mouse.vy * HALF, -45, 45);
        v[0] += wx * near * 5.5 / m * dt; v[1] += wy * near * 5.5 / m * dt;
        w[2] += clamp((dx * wy - dy * wx) / (t.r + 0.4), -30, 30) * near * 1.5 / sqrt(t.mass) * dt;
        w[1] += wx * near * 1.3 / sqrt(t.mass) * dt; w[0] -= wy * near * 1.3 / sqrt(t.mass) * dt;
      }
      t.hot += (near - t.hot) * min(1, dt * (near > t.hot ? 7 : 1.8));

      const la = mouse.seen && mouse.on ? 1 : 0;
      const lx = la * clamp(-dx / 5, -1, 1), ly = la * clamp(-dy / 4, -1, 1);
      t.look[0] += (lx - t.look[0]) * min(1, dt * 6); t.look[1] += (ly - t.look[1]) * min(1, dt * 6);
    }
    // столкновения: мягко расходятся и обмениваются импульсом
    for (let i = 0; i < things.length; i++) for (let j = 0; j < i; j++) {
      const a = things[i], b = things[j], R = rest[i][j];
      if (a.mode || b.mode) continue; // те, что в руке или летят в рот, никому не мешают
      const x = a.p[0] - b.p[0], y = a.p[1] - b.p[1], z = a.p[2] - b.p[2], d2 = x * x + y * y + z * z;
      if (d2 >= R * R || d2 < 1e-6) continue;
      const d = sqrt(d2), f = (R - d) * 30 * dt, ia = f / a.mass / d, ib = f / b.mass / d;
      a.v[0] += x * ia; a.v[1] += y * ia; a.v[2] += z * ia;
      b.v[0] -= x * ib; b.v[1] -= y * ib; b.v[2] -= z * ib;
      a.w[2] += x * ia * 0.5; b.w[2] -= x * ib * 0.5;
    }
    for (const t of things) { // от головы отскакивают
      const x = t.p[0] - head.x, y = t.p[1] - head.y, d = hypot(x, y) + 1e-3;
      if (t.mode || d >= t.gap) continue;
      const f = (t.gap - d) * 42 / t.mass * dt / d;
      t.v[0] += x * f; t.v[1] += y * f;
    }
    for (const t of things) {
      if (t.mode) continue;
      const { p, v, q, w } = t, k = (CAM_Z - p[2]) / CAM_Z;
      const lim = [HALF * aspect * k - t.r * 0.4, HALF * k - t.r * 0.4];
      for (let k = 0; k < 3; k++) {
        p[k] += v[k] * dt; q[k] += w[k] * dt;
        w[k] = clamp(w[k], -12, 12); v[k] = clamp(v[k], -30, 30);
      }
      for (let k = 0; k < 2; k++) { // от краёв экрана отскакивают
        const L = max(lim[k], abs(t.home[k]) + (t.c.edge ? 1.4 : 0.06));
        if (abs(p[k]) > L) { p[k] = L * Math.sign(p[k]); v[k] *= -0.55; }
      }
      p[2] = clamp(p[2], t.r * 0.45 - 3, 4.2);
    }
  }

  // Игрушка в руке идёт за курсором и слегка раскачивается, в полёте поворот задаёт feed
  function carry(t, dt) {
    for (let k = 0; k < 3; k++) { t.w[k] += (-t.q[k] * 30 - t.w[k] * 6) * dt; t.q[k] += t.w[k] * dt; }
    if (t.mode !== HELD) return;
    const k = 1 - Math.exp(-dt * 24), to = under(t.p[2]);
    for (let i = 0; i < 2; i++) { const d = (to[i] - t.p[i]) * k; t.p[i] += d; t.v[i] = d / dt; }
    t.v[2] = 0;
    t.w[2] -= clamp(t.v[0], -25, 25) * 0.5 * dt; t.w[0] -= clamp(t.v[1], -25, 25) * 0.3 * dt;
  }

  // Голова парит и чуть отодвигается от курсора, как поплавок
  function stepHead(dt, time) {
    const amp = calm ? 0.25 : 1, A = head.h * 0.085 * amp, near = head.h * 0.42;
    let gx = 0, gy = 0;
    if (held) { // тянется к тому, что ей несут
      const dx = held.p[0] - head.x, dy = held.p[1] - head.y, d = hypot(dx, dy) + 1e-4, f = A * 0.55 * min(1, d / head.h);
      gx = dx / d * f; gy = dy / d * f;
    } else if (mouse.on) {
      const [mx, my] = under(HEAD_Z), dx = head.x - mx, dy = head.y - my, d = hypot(dx, dy) + 1e-4;
      const f = A * d / near * Math.exp(1 - d / near); // в самом центре и вдали толчка нет, поэтому не дёргается
      gx = dx / d * f; gy = dy / d * f;
    }
    head.vx += ((gx - head.ox) * 46 - head.vx * 8) * dt; head.vy += ((gy - head.oy) * 46 - head.vy * 8) * dt;
    head.ox += head.vx * dt; head.oy += head.vy * dt;
    head.bob = head.h * 0.011 * amp * sin(time * 0.9);
    const kx = head.ox / A, ky = head.oy / A;
    head.tilt = [0.17 * kx * amp, -0.13 * ky * amp, (-0.045 * kx + 0.012 * sin(time * 0.7) + 0.016 * head.chew * sin(time * 15)) * amp];
  }

  function pose(t, time) {
    const amp = calm ? 0.3 : 1, { rot, face } = t.c, { q, ph } = t, o = t.sp * 0.9;
    const k = (face ? 0.085 : 0.19) * amp;
    const rx = rot[0] + q[0] + k * sin(time * o * 0.8 + ph[3]) - (face ? t.look[1] * 0.16 : 0);
    const ry = rot[1] + q[1] + k * sin(time * o * 0.67 + ph[0]) + (face ? t.look[0] * 0.28 : 0);
    const rz = rot[2] + q[2] + k * 0.9 * sin(time * o * 0.9 + ph[2]);
    const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry), e = cos(rz), f = sin(rz);
    // Rz * Ry * Rx, по столбцам
    const R = t.R, M = t.M, s = t.size * t.s * t.small;
    R[0] = e * c; R[1] = f * c; R[2] = -d;
    R[3] = e * d * b - f * a; R[4] = f * d * b + e * a; R[5] = c * b;
    R[6] = e * d * a + f * b; R[7] = f * d * a - e * b; R[8] = c * a;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 4 + j] = R[i * 3 + j] * s;
    M[3] = M[7] = M[11] = 0; M[15] = 1;
    M[12] = t.p[0]; M[13] = t.p[1]; M[14] = t.p[2];
  }

  // =====================================================================
  // Кадр
  // =====================================================================
  const VP = new Float32Array(16);

  function drawThing(u, t, time) {
    const c = t.c;
    gl.uniformMatrix4fv(u.uM, false, t.M); gl.uniformMatrix3fv(u.uR, false, t.R);
    gl.uniform1f(u.uHot, t.hot);
    if (c.face) {
      const k = time - t.blinkAt;
      if (k > 0.22) t.blinkAt = time + 2.2 + rnd() * 3.5;
      gl.uniform1f(u.uBlink, k > 0 ? abs(cos(k / 0.22 * PI)) : 1);
      gl.uniform2f(u.uLook, t.look[0], t.look[1]);
    }
    const m = formMesh(c.form);
    gl.uniform1i(u.uFace, c.face || 0); gl.uniform1i(u.uPat, c.pat || 0);
    gl.uniform3fv(u.uA, c.a); gl.uniform3fv(u.uB, c.b);
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
  }

  function blit(from, to) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  function pass(P, src, dst, extra) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null);
    gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H);
    gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t);
    gl.uniform1i(P.u.uTex, 0); gl.uniform2f(P.u.uPx, 1 / src.w, 1 / src.h);
    if (extra) extra(P.u);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawCard(card, isHead, dx, dy, tilt = [0, 0, 0], scale = 1) {
    const u = prog.card.u;
    gl.useProgram(prog.card.p);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, card.tex);
    gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uHead, isHead ? 1 : 0); gl.uniform1f(u.uWink, head.wink);
    gl.uniform3f(u.uPos, card.x + dx, card.y + dy, HEAD_Z); gl.uniform2f(u.uHalf, card.w / 2 * scale, card.h / 2 * scale);
    gl.uniform4f(u.uEat, head.open, head.chew, head.yuck, head.brow);
    gl.uniform3fv(u.uTilt, tilt);
    gl.uniform4fv(u.uGlass, card.glass || [0, 0, 0, 0]); gl.uniform1f(u.uRound, card.round || 0); gl.uniform1i(u.uBack, 1);
    if (card.glass) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.full.t); }
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  // Объёмный бесшовный шум для облаков: R — крупные пятна, G и B — «клубы»
  let noise = null;
  function makeNoise() {
    if (noise) return;
    const N = 64, data = new Uint8Array(N * N * N * 4);
    let s = 11;
    const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const grid = (n, k) => Float32Array.from({ length: n * n * n * k }, rand);
    const soft = (n) => { // плавный шум на решётке n
      const g = grid(n, 1);
      return (x, y, z) => {
        x *= n; y *= n; z *= n;
        const i = x | 0, j = y | 0, l = z | 0, i1 = (i + 1) % n, j1 = (j + 1) % n, l1 = (l + 1) % n;
        let a = x - i, b = y - j, c = z - l;
        a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
        const at = (p, q, r) => g[(r * n + q) * n + p], mix = (p, q, t) => p + (q - p) * t;
        return mix(mix(mix(at(i, j, l), at(i1, j, l), a), mix(at(i, j1, l), at(i1, j1, l), a), b),
          mix(mix(at(i, j, l1), at(i1, j, l1), a), mix(at(i, j1, l1), at(i1, j1, l1), a), b), c);
      };
    };
    const puff = (n) => { // расстояние до ближайшей точки: круглые клубы
      const g = grid(n, 3);
      return (x, y, z) => {
        x *= n; y *= n; z *= n;
        const i = x | 0, j = y | 0, l = z | 0;
        let best = 9;
        for (let c = l - 1; c <= l + 1; c++) for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
          const o = ((((c + n) % n) * n + (b + n) % n) * n + (a + n) % n) * 3;
          const dx = a + g[o] - x, dy = b + g[o + 1] - y, dz = c + g[o + 2] - z, d = dx * dx + dy * dy + dz * dz;
          if (d < best) best = d;
        }
        return 1 - min(1, sqrt(best));
      };
    };
    const s1 = soft(4), s2 = soft(8), s3 = soft(16), p1 = puff(4), p2 = puff(8), p3 = puff(14);
    for (let l = 0, o = 0; l < N; l++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const x = i / N, y = j / N, z = l / N, b = p2(x, y, z);
      data[o] = 255 * (s1(x, y, z) * 0.57 + s2(x, y, z) * 0.29 + s3(x, y, z) * 0.14);
      data[o + 1] = 255 * (p1(x, y, z) * 0.62 + b * 0.38);
      data[o + 2] = 255 * (b * 0.5 + p3(x, y, z) * 0.5);
      data[o + 3] = 255;
    }
    noise = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, noise);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_3D, null);
  }

  // Точка сцены на странице, в пикселях, и сколько пикселей в единице на её глубине
  function onPage(x, y, z) {
    const [a, b, w] = [0, 1, 3].map((i) => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i]);
    return [(a / w + 1) / 2 * CW, (1 - b / w) / 2 * CH, CH / (2 * HALF) * CAM_Z / (CAM_Z - z)];
  }
  // Ставит чёткую надпись на место. false — сейчас она не годится: летим в рот или игрушка проносится перед ней
  function settle(card, dx, dy) {
    const [x, y, unit] = onPage(card.x + dx, card.y + dy, HEAD_Z), hw = card.w / 2 * unit, hh = card.h / 2 * unit;
    const shown = dive === 0 && !toys.some((o) => {
      if (o.front < 0.004 || o.mode === GONE) return false;
      const [tx, ty, u] = onPage(...o.p), r = o.r * o.small * u * 1.35;
      return abs(tx - x) < hw + r && abs(ty - y) < hh + r;
    });
    card.sharp.style.visibility = shown ? '' : 'hidden';
    if (shown) card.sharp.style.transform = `translate3d(${(x - hw).toFixed(2)}px,${(y - hh).toFixed(2)}px,0)`;
    return shown;
  }

  function render(time) {
    camera(); zoom();
    pass(prog.cloud, rt.full, rt.sky, (u) => {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, noise);
      gl.uniform1i(u.uNoise, 1); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uDive, scroll * 7 + dive * dive * 3);
      gl.uniform2f(u.uAspect, max(aspect, 0.8 * aspect + 0.2), 1); gl.uniform2f(u.uShift, cam[0], cam[1]);
    });
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    pass(prog.sky, rt.sky, { f: rt.ms.f, w: W, h: H });
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    // те, что в руке или летят в рот, рисуются дважды: за головой и, проявляясь, перед ней
    const toysPass = (front) => {
      const u = prog.toy.u, h = head.h * head.grow;
      gl.useProgram(prog.toy.p);
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCam, cam);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (front) gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(u.uMouth, head.mouth[0], head.mouth[1], HEAD_Z, head.tilt[2] + MOUTH_TILT);
      const half = [0, 1].map((k) => (MOUTH_HALF[k] + (TONGUE_HALF[k] - MOUTH_HALF[k]) * head.yuck) * h);
      for (const o of toys) {
        const show = front ? o.front : 1, inside = o.mode === FLY ? clamp((o.e - 0.74) / 0.26, 0, 1) : 0;
        if (o.s < 0.01 || o.mode === GONE || show < 0.004 || (!front && inside > 0)) continue;
        gl.uniform3f(u.uBite, half[0], half[1], inside); gl.uniform1f(u.uFront, show);
        drawThing(u, o, time);
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    };
    toysPass(false);
    const chin = max(head.open, head.yuck) * head.h * 0.028; // открытый рот опускает подбородок и сдвигает плашку
    if (!settle(note, head.ox * 0.25, head.oy * 0.25 + head.bob - chin)) drawCard(note, false, head.ox * 0.25, head.oy * 0.25 + head.bob - chin);
    blit(rt.ms.f, rt.full.f); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.ms.f); // что под стеклом
    const clear = settle(badge, head.ox * 0.45, head.oy * 0.45 + head.bob - chin); // стекло всегда в сцене, буквы с рамкой — если чёткой картинки не видно
    drawCard(clear ? { ...badge, tex: blank } : badge, false, head.ox * 0.45, head.oy * 0.45 + head.bob - chin);
    if (head.ready) drawCard({ ...head, h: head.h * TALL }, true, head.ox, head.oy + head.bob + head.h * ((head.grow - 1) * 0.5 - (TALL - 1) * 0.5 * head.grow), head.tilt, head.grow);
    toysPass(true);
    blit(rt.ms.f, rt.full.f);
    pass(prog.show, rt.full, null, (u) => { gl.uniform4fv(u.uMouth, dark.mouth); gl.uniform3fv(u.uDark, dark.look); });
  }

  function camera() {
    // сдвиг камеры со скошенной перспективой: экран работает как окно
    cam[2] = CAM_Z;
    const n = 0.4, f = 70, k = n / CAM_Z;
    const l = (-HALF * aspect - cam[0]) * k, r = (HALF * aspect - cam[0]) * k, b = (-HALF - cam[1]) * k, t = (HALF - cam[1]) * k;
    const A = 2 * n / (r - l), B = 2 * n / (t - b), C = (r + l) / (r - l), D = (t + b) / (t - b), E = -(f + n) / (f - n), F = -2 * f * n / (f - n);
    VP.set([A, 0, 0, 0, 0, B, 0, 0, C, D, E, -1, -A * cam[0] - C * cam[2], -B * cam[1] - D * cam[2], -E * cam[2] + F, cam[2]]);
  }

  // Приближение ко рту: растягиваем кадр вокруг него и подводим его к середине экрана
  // look: наклон, тень из глубины рта, общая темнота
  const dark = { mouth: [0, 0, 1, 1], look: [0, 0, 0] };
  function zoom() {
    dark.look[1] = dark.look[2] = 0;
    if (dive === 0) return;
    const e = calm ? 0 : dive * dive * (1.9 - 0.9 * dive), s = Math.exp(Math.log(48) * e), k = calm ? 0 : ease(dive / 0.75), at = [0, 0];
    const p = [head.mouth[0], head.mouth[1], HEAD_Z, 1], w = p.reduce((a, v, j) => a + v * VP[j * 4 + 3], 0), unit = H / (2 * HALF) * CAM_Z / (CAM_Z - HEAD_Z);
    for (let i = 0; i < 2; i++) {
      const m = p.reduce((a, v, j) => a + v * VP[j * 4 + i], 0) / w;
      at[i] = m * (1 - k);
      for (let j = 0; j < 4; j++) VP[j * 4 + i] = s * VP[j * 4 + i] + (at[i] - s * m) * VP[j * 4 + 3];
    }
    dark.mouth = [(at[0] + 1) / 2 * W, (at[1] + 1) / 2 * H, MOUTH_HALF[0] * head.h * unit * s, MOUTH_HALF[1] * head.h * unit * s];
    dark.look = [head.tilt[2] + MOUTH_TILT, calm ? 0 : ease((dive - 0.74) / 0.18), ease((dive - (calm ? 0 : 0.80)) / (calm ? 1 : 0.2))];
  }

  // =====================================================================
  // Цикл
  // =====================================================================
  history.scrollRestoration = 'manual';
  let last = 0, time = 0, slow = 0, trial = null, settled = false, frames = 0, dirty = true, lost = false;
  addEventListener('resize', () => { dirty = true; });
  // увеличили страницу: надписи перерисовываются под новый масштаб
  let pinch = 0, sharpAt = 1;
  if (window.visualViewport) visualViewport.addEventListener('resize', () => {
    clearTimeout(pinch);
    pinch = setTimeout(() => { if (started && !lost && abs(zoomed() - sharpAt) > 0.05) { sharpAt = zoomed(); drawBadge(); } }, 160);
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; document.documentElement.classList.remove('webgl', 'ready'); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // Голова ест игрушки. Их несут ей в рот рукой, или она ест сама по скроллу, не закрывая рта,
  // от маленьких к большим; если листать обратно, съеденные по скроллу вылетают изо рта на свои места.
  const TALL = 880 / 844; // кадры с запасом снизу: с открытым ртом подбородок ниже
  const MOUTH = [0.032, -0.309], MOUTH_HALF = [0.074, 0.051], MOUTH_TILT = 0.15; // отверстие рта от центра головы, в её высотах
  const TONGUE = [0.006, -0.318], TONGUE_HALF = [0.072, 0.068]; // то же для лица с языком
  const queue = [...toys].sort((a, b) => (a.c.edge || 0) - (b.c.edge || 0) || a.c.size - b.c.size);
  const count = document.querySelector('.count'), again = document.querySelector('.again');
  let nextBite = 0, shown = -1, feast = 0, lastGoal = 0, yuck = 0, brow = 0, nextTap = 0, meals = 0; // feast — до какого времени рот открыт из-за скролла
  // «Вернуть все»: высовывает язык, и всё съеденное вылетает обратно. Страница уходит в начало, иначе скролл съел бы игрушки снова
  function giveBack() {
    if (into || dive > 0 || !queue.some((t) => t.mode === GONE)) return;
    scrollTo(0, 0); drop(false);
    for (const t of queue) if (t.mode === GONE || t.mode === FLY) { t.by = 'again'; t.dir = -1; t.skip = -1; }
    yuck = time + 0.7; nextBite = time + 0.16; feast = lastGoal = head.chewing = 0;
  }
  again.addEventListener('click', giveBack);
  // Нажатие на голову: выплёвывает только последнюю съеденную, а если ничего не съел — недоверчиво поднимает бровь. skip — чтобы скролл не съел её сразу же снова, пока не листают дальше
  function giveOne() {
    if (into || dive > 0) return;
    const t = queue.filter((t) => t.mode === GONE && t.by !== 'tap' && t.by !== 'again').sort((a, b) => b.order - a.order)[0];
    if (!t) { if (!held && queue.every((t) => t.mode === FREE)) brow = time + 1.2; return; }
    t.by = 'tap'; t.skip = max(scroll, lastGoal);
    yuck = time + 0.75; nextTap = max(time, nextTap) + 0.12; t.wait = nextTap; feast = head.chewing = 0;
  }

  // Съел всё — камера влетает ему в рот, и из темноты появляется следующий блок (.next). Листают вверх — вылетает обратно.
  // dive — насколько влетели, 0..1; into — куда летим; inside — уже в следующем блоке, сцена стоит на паузе
  // goal — в какой блок попасть: видео или сразу CV, которое идёт после видео и плитки работ
  const next = document.querySelector('.next'), resume = document.querySelector('.resume');
  let dive = 0, into = false, inside = false, leaving = false, place0 = 0, swipe = null, goal = next, wheeled = 0, low = 0, wasAt = 0, fromTop = true;
  const tint = (c) => { document.querySelector('meta[name=theme-color]').content = c; };
  function travel(dt) {
    if (!into && dive === 0) return;
    dive = clamp(dive + (into ? dt / (calm ? 0.4 : 0.72) : -dt / (calm ? 0.5 : 0.85)), 0, 1);
    root.classList.toggle('dive', into || dive > 0.12);
    if (into && dive === 1) {
      inside = true; place0 = scrollY;
      root.classList.add('inside', 'hold'); scrollTo(0, goal === next ? 0 : goal.offsetTop); tint('#0a0608');
      setTimeout(() => root.classList.remove('hold'), 600);
      next.getBoundingClientRect(); // чтобы проявление началось с нуля
      root.classList.add('lit');
    }
  }
  function surface() {
    if (!inside || leaving) return;
    leaving = true; root.classList.remove('lit'); next.querySelector('video').pause();
    setTimeout(() => {
      inside = leaving = into = false;
      root.classList.remove('inside', 'hold'); scrollTo(0, place0); tint('#4f9fe8');
    }, 220);
  }
  function intent(dir) { // страница на краю уже не прокручивается, поэтому слушаем сам жест
    if (document.fullscreenElement || document.webkitFullscreenElement || root.classList.contains('viewing')) return; // видео на весь экран или открыта работа
    if (dir < 0) { if (inside) { if (scrollY <= 0 && fromTop) surface(); } else into = false; } // из CV сначала возвращаются к видео
    else if (!inside) {
      if (queue.every((t) => t.mode === GONE && t.by !== 'tap')) enter(next);
      else if (scroll > 0.98) queue.forEach((t) => { t.skip = -1; }); // листают дальше в самом конце — доедает выплюнутое
    }
  }
  function enter(block) { if (!into) goal = block; into = true; }
  links.querySelector('.cv').addEventListener('click', (e) => { e.preventDefault(); drop(false); enter(resume); });
  document.querySelector('.back').addEventListener('click', surface);
  reel.addEventListener('click', () => { drop(false); enter(next); }); // баннер ведёт к видео тем же путём, через рот
  addEventListener('scroll', () => { if (inside && (scrollY > 0 || wasAt > 0)) low = performance.now(); wasAt = scrollY; root.classList.toggle('moved', scrollY > 20); root.classList.toggle('far', inside && scrollY > 60 && abs(scrollY - resume.offsetTop) > 60); }, { passive: true }); // когда в последний раз были ниже видео
  addEventListener('wheel', (e) => {
    if (e.timeStamp - wheeled > 180) fromTop = scrollY <= 0 && wasAt <= 0 && performance.now() - low > 400; // новое движение, а не продолжение прежнего
    wheeled = e.timeStamp;
    if (!e.ctrlKey && abs(e.deltaY) > 6) intent(e.deltaY);
  }, { passive: true });
  addEventListener('touchstart', (e) => { fromTop = scrollY <= 0; swipe = held || e.touches.length > 1 || e.target.matches('.seek') ? null : e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (swipe === null) return;
    const d = swipe - e.touches[0].clientY;
    if (abs(d) > 30) { swipe = e.touches[0].clientY; intent(d); }
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.target.matches('.seek')) return; // стрелки перематывают видео
    const up = ['ArrowUp', 'PageUp', 'Home'].includes(e.key) || (e.key === ' ' && e.shiftKey), down = ['ArrowDown', 'PageDown', 'End', ' '].includes(e.key);
    if ((up || down) && !(e.key === ' ' && onButton(e))) { fromTop = scrollY <= 0 && !e.repeat; intent(up ? -1 : 1); }
  });
  const toMouth = (t) => hypot(t.p[0] - head.mouth[0], t.p[1] - head.mouth[1]);

  function bite(t, by) {
    const far = clamp(toMouth(t) / head.h, 0, 1);
    Object.assign(t, { mode: FLY, by, dir: 1, e: 0, from: t.p.slice(), was: t.small, dur: by === 'scroll' ? 0.30 + 0.20 * far : 0.42 + 0.42 * far });
  }
  function spit(t) { // тот же путь в обратную сторону: изо рта на своё место
    const far = clamp(hypot(t.home[0] - head.mouth[0], t.home[1] - head.mouth[1]) / head.h, 0, 1);
    Object.assign(t, { mode: FLY, dir: -1, e: 1, from: t.home.slice(), was: 1, front: 1, dur: 0.34 + 0.22 * far });
    head.gulp = 0.6; head.chewing = 0;
  }
  function feed(dt, goal) {
    const H = head.h, fit = (t) => min(1, 0.074 * H / t.r), go = (k) => 1 - Math.exp(-dt * k);
    if (!into && dive < 0.02) { // пока летим в рот или обратно, игрушки ждут
      const due = (i) => i * 0.88 / (queue.length - 1);
      queue.forEach((t, i) => {
        if (t.mode === GONE && t.by === 'tap' && time >= t.wait) spit(t);
        if (t.skip >= 0 && (scroll > t.skip + 0.04 || scroll < 0.02 + due(i))) t.skip = -1;
      });
      const waiting = queue.filter((t, i) => t.mode === FREE && t.skip < 0 && scroll > 0.03 + due(i));
      const back = queue.filter((t, i) => t.mode === GONE && t.by === 'scroll' && scroll < 0.02 + due(i));
      queue.forEach((t, i) => { // передумали листать на полпути — разворачивается в воздухе
        if (t.mode === FLY && t.by === 'scroll') t.dir = scroll > 0.03 + due(i) ? 1 : scroll < 0.02 + due(i) ? -1 : t.dir;
      });
      const all = queue.filter((t) => t.mode === GONE && t.by === 'again');
      if (all.length || queue.some((t) => t.mode === FLY && t.by === 'again')) { // сначала вернёт всё, потом снова слушает скролл
        if (all.length && time >= nextBite) { spit(all[all.length - 1]); nextBite = time + 0.09; }
        yuck = max(yuck, time + 0.25); waiting.length = back.length = 0;
      } else if (time >= nextBite && (waiting.length || back.length)) {
        if (waiting.length) bite(waiting[0], 'scroll'); else spit(back[back.length - 1]);
        nextBite = time + (waiting.length + back.length > 3 ? 0.09 : 0.15);
      }
      // пока листают и есть чем заняться, рот не закрывается; остановились — закрывает
      const down = goal > lastGoal + 1e-5, up = goal < lastGoal - 1e-5, coming = queue.some((t) => t.mode === FLY && t.by === 'scroll');
      const left = queue.some((t) => t.mode === FREE), inside = queue.some((t) => t.mode === GONE && t.by === 'scroll');
      if (coming || waiting.length || back.length) feast = time + (scroll < goal ? (left ? 0.8 : 0.02) : (inside ? 0.8 : 0.02));
      else if ((down && left) || (up && inside)) feast = time + 0.8;
      lastGoal = goal;
    }
    if (held && toMouth(held) < H * 0.09) { const t = held; held = null; root.style.cursor = ''; bite(t, 'hand'); }

    const feasting = time < feast;
    let wide = held || feasting || into || dive > 0.1 ? 1 : 0;
    for (const t of queue) {
      t.front += ((t.mode === HELD || t.mode === FLY ? 1 : 0) - t.front) * go(14);
      if (t.mode === HELD) { // у самого рта становится ему по размеру
        const near = 1 - ease((toMouth(t) / H - 0.08) / 0.55);
        t.small += (1 + (min(1, 0.13 * H / t.r) - 1) * near - t.small) * go(12);
      } else if (t.mode === FREE) t.small += (1 - t.small) * go(6);
      if (t.mode !== FLY) continue;
      t.e = clamp(t.e + t.dir * dt / t.dur, 0, 1);
      const u = ease(t.e / 0.76), v = clamp((t.e - 0.76) / 0.24, 0, 1), [mx, my] = head.mouth, side = t.from[0] < mx ? -1 : 1;
      // дуга: заходит сбоку, чтобы не лететь через глаза и имя
      const w = clamp(hypot(t.from[0] - mx, t.from[1] - my) / H, 0, 1), cx = (t.from[0] + mx) / 2, cy = (t.from[1] + my) / 2;
      const ax = cx + (mx + side * 0.62 * H - cx) * w, ay = cy + (my - 0.04 * H - cy) * w, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      t.p[0] = t.from[0] * a + ax * b + mx * c; t.p[1] = t.from[1] * a + ay * b + my * c - 0.012 * H * v;
      t.p[2] = t.from[2] + (HEAD_Z + 0.4 - t.from[2]) * u;
      t.small = (t.was + (fit(t) - t.was) * u) * (1 - 0.5 * v);
      if (t.by === 'hand' || (t.dir > 0 && (1 - t.e) * t.dur < 0.44)) wide = 1; // с руки рот открыт весь полёт
      if (t.e === 0 && t.dir < 0) { t.mode = FREE; t.by = ''; t.small = 1; t.v = [0, 0, 0]; }
      if (t.e === 1) { t.mode = GONE; t.order = ++meals; head.chewing = max(time, t.by === 'scroll' ? feast : 0) + 0.38; head.gulp = 1; }
    }
    const tongue = time < yuck ? 1 : 0;
    if (tongue) wide = 0;
    if (wide || tongue) brow = 0;
    const chew = !wide && !tongue && time < head.chewing ? 1 : 0;
    head.open += (wide - head.open) * go(24); head.chew += (chew - head.chew) * go(28); head.yuck += (tongue - head.yuck) * go(24);
    head.brow += ((time < brow ? 1 : 0) - head.brow) * go(24);
    head.gulp *= Math.exp(-dt * 7);
    head.grow = 1 + 0.022 * head.gulp + 0.007 * head.chew * sin(time * 15 + 1.5); // проглотил, жуёт
    const c = cos(head.tilt[2]), s = sin(head.tilt[2]), h = H * head.grow;
    const [ux, uy] = MOUTH.map((v, k) => v + (TONGUE[k] - v) * head.yuck);
    head.mouth[0] = head.x + head.ox + (ux * c - uy * s) * h;
    head.mouth[1] = head.y + head.oy + head.bob + H * (head.grow - 1) * 0.5 + (ux * s + uy * c) * h;

    const eaten = queue.filter((t) => t.mode === GONE).length;
    if (eaten !== shown) { shown = eaten; count.textContent = `${eaten} of ${queue.length}`; again.classList.toggle('on', eaten > 0); if (eaten === queue.length) enter(next); }
  }

  function advance(dt) {
    time += dt;
    const way = document.documentElement.scrollHeight - innerHeight, goal = way > 0 ? clamp(scrollY / way, 0, 1) : 0;
    let move = (goal - scroll) * (1 - Math.exp(-dt * 6));
    scroll += move;
    if (abs(goal - scroll) < 1e-4) scroll = goal;
    cam[2] = CAM_Z;
    mouse.vx *= Math.exp(-dt * 9); mouse.vy *= Math.exp(-dt * 9);
    mouse.sx += ((mouse.on ? mouse.x : 0) - mouse.sx) * min(1, dt * 2.2);
    mouse.sy += ((mouse.on ? mouse.y : 0) - mouse.sy) * min(1, dt * 2.2);
    const par = calm ? 0 : 0.55;
    cam[0] = mouse.sx * par * min(aspect, 1.4); cam[1] = mouse.sy * par * 0.7;
    const n = max(1, Math.ceil(dt / 0.0085));
    for (let i = 0; i < n; i++) stepHead(dt / n, time - dt + dt * (i + 1) / n);
    feed(dt, goal);
    travel(dt);
    cam[2] = CAM_Z;
    // наелся — подмигивает сам
    const quiet = !held && head.open < 0.3 && head.yuck < 0.3 && time > head.chewing;
    head.wink += ((quiet && (overHead() || time < head.until || shown === queue.length) ? 1 : 0) - head.wink) * (1 - Math.exp(-dt * 26));
    for (let i = 0; i < n; i++) step(dt / n, time - dt + dt * (i + 1) / n);
    for (const t of toys) {
      const k = clamp((time - 0.15 - t.i * 0.035) / 0.9, 0, 1) - 1; // игрушки «надуваются» при появлении
      t.s = calm ? 1 : max(0, 1 + 2.2 * k * k * k + 1.2 * k * k);
      pose(t, time);
    }
  }

  function frame(now) {
    if (lost) return;
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    if (dirty) { dirty = !resize(); if (dirty) return; }
    if (inside) return; // сцену всё равно не видно
    advance(clamp(raw, 0.001, 0.05));
    render(time);
    // Не успевает видеокарта: пробуем снизить разрешение. Если быстрее не стало, значит частоту
    // ограничивает сам браузер (батарея, фоновое окно), и чёткость возвращается.
    if (raw < 0.2 && ++frames > 40) {
      slow = frames === 41 ? raw : slow + (raw - slow) * 0.03;
      if (frames > 130 && !settled) {
        if (trial && slow > trial.slow * 0.93) { quality = trial.quality; settled = true; dirty = true; }
        else if (slow > 0.0195 && quality > 0.6) { trial = { quality, slow }; quality *= 0.8; frames = 0; dirty = true; }
        else trial = null;
      }
    }
  }

  const text = 'Konstantin Burdin Motion designer Creative marketing';
  const faces = ['700 100px "Unbounded"', '500 100px "Manrope"'];
  const fonts = document.fonts ? Promise.race([Promise.all(faces.map((f) => document.fonts.load(f, text))), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve();
  Promise.allSettled([fonts, loadHead()]).then(() => {
    [...new Set(CAST.map((c) => c.form))].forEach(formMesh);
    makeNoise();
    dirty = !resize();
    started = true;
    last = performance.now();
    document.documentElement.classList.add('ready');
    requestAnimationFrame(frame);
  });
  if (document.fonts) document.fonts.ready.then(() => { if (started) drawBadge(); });

})();
