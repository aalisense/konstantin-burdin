// Кнопки слева сверху. Адреса указываются в index.html, в href у каждой ссылки в .links. Пока адреса нет, кнопка пишет «Coming soon»
(() => {
  'use strict';
  for (const a of document.querySelectorAll('.links a')) {
    if (a.getAttribute('href')) continue;
    let timer = 0;
    a.removeAttribute('download'); a.setAttribute('role', 'button'); a.tabIndex = 0;
    const soon = () => { a.classList.add('soon-on'); clearTimeout(timer); timer = setTimeout(() => a.classList.remove('soon-on'), 1600); };
    a.addEventListener('click', (e) => { e.preventDefault(); soon(); });
    a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); soon(); } });
  }
})();
