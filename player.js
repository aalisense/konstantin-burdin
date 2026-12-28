// Плеер в блоке с видео. Чтобы появилось само видео, достаточно указать файл в index.html: <video src="showreel.mp4" ...>
document.querySelectorAll('.video').forEach((box) => { // шоурил и окно с работой
  'use strict';
  const video = box.querySelector('video'), $ = (s) => box.querySelector(s);
  const start = $('.start'), play = $('.play'), seek = $('.seek'), clock = $('.clock'), mute = $('.mute'), full = $('.full'), soon = $('.soon');
  const empty = () => !video.getAttribute('src') && !video.querySelector('source');
  const stamp = (s) => { s = Math.floor(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const length = () => (Number.isFinite(video.duration) ? video.duration : 0);
  let sliding = false, idle = 0, late = 0;

  function show() {
    const d = length(), at = sliding ? seek.value / 1000 * d : video.currentTime;
    if (!sliding) seek.value = d ? at / d * 1000 : 0;
    seek.style.setProperty('--p', `${seek.value / 10}%`);
    seek.setAttribute('aria-valuetext', stamp(at));
    clock.textContent = `${stamp(at)} / ${stamp(d)}`;
  }
  function state() {
    const on = !video.paused && !video.ended;
    box.classList.toggle('playing', on); box.classList.toggle('muted', video.muted);
    play.setAttribute('aria-label', on ? 'Pause' : 'Play'); mute.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
    seek.disabled = !length();
    wake(); show();
  }
  // панель прячется, если видео идёт и мышка не двигается
  function wake() {
    box.classList.remove('idle'); clearTimeout(idle);
    if (!video.paused) idle = setTimeout(() => { if (!sliding) box.classList.add('idle'); }, 2200);
  }
  function toggle() {
    if (empty()) { // файла ещё нет
      soon.textContent = 'Video coming soon'; box.classList.add('waiting');
      clearTimeout(late); late = setTimeout(() => box.classList.remove('waiting'), 1800);
    } else if (video.paused) video.play().catch(() => {}); else video.pause();
  }
  function fill() {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    else if (box.webkitRequestFullscreen) box.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen && !empty()) video.webkitEnterFullscreen(); // айфон
  }

  start.addEventListener('click', toggle); play.addEventListener('click', toggle);
  video.addEventListener('click', () => { if (matchMedia('(hover: none)').matches && box.classList.contains('idle')) wake(); else toggle(); });
  mute.addEventListener('click', () => { video.muted = !video.muted; state(); });
  full.addEventListener('click', fill);
  seek.addEventListener('input', () => { sliding = true; show(); });
  seek.addEventListener('change', () => { video.currentTime = seek.value / 1000 * length(); sliding = false; show(); });
  for (const e of ['play', 'pause', 'ended', 'loadedmetadata', 'durationchange', 'emptied']) video.addEventListener(e, state);
  video.addEventListener('timeupdate', show);
  box.addEventListener('pointermove', wake); box.addEventListener('focusin', wake);
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) video.pause(); }, { threshold: 0.2 }).observe(box); // ушли к CV — пауза
  state();
});
