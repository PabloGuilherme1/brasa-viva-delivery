(() => {
  'use strict';
  const M = window.Motion;
  const root = document.documentElement;
  const reduce = !/[?&]motion=1/.test(location.search) && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!M || reduce) { root.classList.remove('pre'); return; }

  const { animate, inView, stagger } = M;
  const out = [0.23, 1, 0.32, 1];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- abertura ---------- */
  animate('.intro__txt > *', { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.08), duration: 0.6, ease: out });

  // o prato aparece e os ingredientes caem um em cima do outro
  animate('.ib__plate', { opacity: [0, 1], scale: [0.6, 1] }, { type: 'spring', visualDuration: 0.6, bounce: 0.3 });
  const done = window.montarHamburguer($('.ib__stack'), M, { delay: 0.3 });
  if (window.acenderFundo) window.acenderFundo($('#ibFogo'), { delay: 0.6, smokeX: 0.5, smokeY: 0.2, smokeW: 0.42 });
  animate('.ib__shadow', { opacity: [0, 1], scaleX: [0.4, 1] }, { delay: 0.8, duration: 0.6, ease: out });
  animate('.fcard', { opacity: [0, 1], y: [26, 0], scale: [0.95, 1] }, { delay: stagger(0.06, { startDelay: 0.3 }), type: 'spring', visualDuration: 0.5, bounce: 0.25 });

  /* ---------- cada seção aparece quando chega na tela ---------- */
  const parts = (sec) => ({
    head: $$('.house, .sec__head > *', sec),
    photo: $('.sec__photo', sec),
    items: $$('.item', sec).slice(0, 14),
  });
  function reveal(sec) {
    const { head, photo, items } = parts(sec);
    animate(head, { opacity: [0, 1], y: [20, 0] }, { delay: stagger(0.06), duration: 0.55, ease: out });
    if (photo) {
      animate(photo, { opacity: [0, 1], clipPath: ['inset(0 0 100% 0 round 20px)', 'inset(0 0 0% 0 round 20px)'] }, { delay: 0.08, duration: 0.8, ease: out });
      animate($('img', photo), { scale: [1.22, 1] }, { delay: 0.08, duration: 1.3, ease: out });
    }
    animate(items, { opacity: [0, 1], y: [14, 0] }, { delay: stagger(0.035, { startDelay: photo ? 0.25 : 0.12 }), duration: 0.4, ease: out });
  }
  function setupSections() {
    $$('.sec').forEach((sec) => {
      if (sec.dataset.anim) return;
      sec.dataset.anim = '1';
      if (sec.getBoundingClientRect().top < innerHeight) { reveal(sec); return; }
      const { head, photo, items } = parts(sec);
      [...head, ...items, photo].filter(Boolean).forEach((el) => { el.style.opacity = '0'; });
      inView(sec, () => reveal(sec), { amount: 0.08 });
    });
  }
  setupSections();
  document.addEventListener('cdp:menu', setupSections);
  document.addEventListener('cdp:cat', (e) => { const sec = $('#s-' + e.detail); if (sec && sec.dataset.anim) reveal(sec); });

  /* ---------- o item "voa" até o pedido ---------- */
  let origin = null;
  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('[data-add], #itemForm button[type="submit"], .item, .fcard');
    if (t) origin = t.getBoundingClientRect();
  }, true);
  document.addEventListener('cdp:add', (e) => {
    const wide = innerWidth >= 1024;
    const bar = wide ? $('#side') : $('#cartbar');
    if (!origin || !bar) return;
    const to = bar.getBoundingClientRect();
    const fly = document.createElement('div');
    fly.className = 'fly';
    if (e.detail && e.detail.img) fly.innerHTML = `<img src="${e.detail.img}" alt="">`;
    const sx = origin.left + origin.width / 2 - 23, sy = origin.top + origin.height / 2 - 23;
    const tx = (wide ? to.left + 60 : to.left + 34) - 23;
    const ty = (wide ? to.top + 40 : innerHeight - 52) - 23;
    fly.style.left = sx + 'px'; fly.style.top = sy + 'px';
    document.body.appendChild(fly);
    const dx = tx - sx, dy = ty - sy;
    origin = null;
    animate(fly, { x: [0, dx * 0.45, dx], y: [0, Math.min(dy, 0) - 90, dy], scale: [0.5, 1.15, 0.45], opacity: [0, 1, 1] }, { duration: 0.75, ease: 'easeInOut' })
      .then(() => {
        fly.remove();
        animate(bar, { scale: [1, 1.05, 1] }, { duration: 0.35, ease: out });
        const n = $('#cartbarCount');
        if (n && !wide) animate(n, { scale: [1, 1.45, 1], rotate: [0, -10, 0] }, { duration: 0.4, ease: out });
      });
  });

  /* ---------- janela do item ---------- */
  const sheet = $('#itemSheet');
  if (sheet) {
    new MutationObserver(() => {
      if (!sheet.open) return;
      const ph = $('.isheet__photo', sheet);
      if (ph) animate(ph, { scale: [1.15, 1] }, { duration: 0.9, ease: out });
      animate($$('.isheet__body > *', sheet), { opacity: [0, 1], y: [12, 0] }, { delay: stagger(0.04, { startDelay: 0.08 }), duration: 0.35, ease: out });
    }).observe(sheet, { attributes: true, attributeFilter: ['open'] });
  }

  /* ---------- confirmação do pedido ---------- */
  const order = $('#orderSheet');
  if (order) {
    new MutationObserver(() => {
      const head = $('.track__head:not([data-anim])', order);
      if (!head) return;
      head.dataset.anim = '1';
      animate($('.ok', head), { scale: [0.3, 1], rotate: [-30, 0] }, { type: 'spring', visualDuration: 0.6, bounce: 0.5 });
      animate($$('#timeline li', order), { opacity: [0, 1], x: [-14, 0] }, { delay: stagger(0.08, { startDelay: 0.3 }), duration: 0.4, ease: out });
    }).observe(order, { childList: true, subtree: true });
  }
})();
