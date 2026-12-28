// Страница CV: голова подмигивает под мышкой и показывает язык от нажатия, игрушки вокруг неё чуть сдвигаются за курсором
(() => {
  'use strict';
  const me = document.querySelector('.me'), face = me.querySelector('canvas'), x = face.getContext('2d'), hero = document.querySelector('.hero');
  const WINK = 1, TONGUE = 4, W = 740, H = 880; // кадры в head.js: 3 в ряд
  const img = new Image();
  let over = false, tongue = 0;
  const draw = () => {
    const n = tongue ? TONGUE : over ? WINK : 0;
    x.clearRect(0, 0, W, H); x.drawImage(img, n % 3 * W, Math.floor(n / 3) * H, W, H, 0, 0, W, H);
  };
  face.width = W; face.height = H;
  img.onload = draw; img.src = window.HEAD_IMAGE;
  me.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { over = true; draw(); } });
  me.addEventListener('pointerleave', () => { over = false; draw(); });
  me.addEventListener('click', () => { clearTimeout(tongue); tongue = setTimeout(() => { tongue = 0; draw(); }, 900); draw(); });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    hero.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3)); hero.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  });
})();
