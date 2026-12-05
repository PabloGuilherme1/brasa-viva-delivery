(() => {
  'use strict';
  const D = window.CARDAPIO;
  const CASA = D.casa;
  let CFG = CDP.config();
  let MENU = CDP.menu();
  const taxaEntrega = () => Number(CFG.taxa) || 0;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const I = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    pix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4fd1b8" d="M12 2.6 21.4 12 12 21.4 2.6 12z" opacity=".25"/><path fill="none" stroke="#4fd1b8" stroke-width="2" d="M12 3.5 20.5 12 12 20.5 3.5 12z"/><path fill="none" stroke="#4fd1b8" stroke-width="2" d="m8.5 12 3.5-3.5 3.5 3.5-3.5 3.5z"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#c4bba9" stroke-width="2"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg>',
  };

  /* ---------------- estado ---------------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cdp_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('cdp_' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
  };
  const S = {
    cart: store.get('cart', []),
    mode: store.get('mode', 'entrega'),
    cliente: store.get('cliente', { nome: '', fone: '', rua: '', numero: '', bairro: '', ref: '' }),
    pay: 'pix',
    step: 'cart',
    order: null,
    orderN: store.get('ativo', null),
  };
  const save = () => { store.set('cart', S.cart); store.set('mode', S.mode); store.set('cliente', S.cliente); };

  const itemIndex = new Map();
  const buildIndex = () => { itemIndex.clear(); MENU.forEach((sec) => sec.itens.forEach((it) => itemIndex.set(it.id, { ...it, sec }))); };
  buildIndex();

  const qtyTotal = () => S.cart.reduce((a, l) => a + l.qty, 0);
  const subtotal = () => S.cart.reduce((a, l) => a + l.unit * l.qty, 0);
  const taxa = () => (S.mode === 'entrega' && S.cart.length ? taxaEntrega() : 0);
  const total = () => subtotal() + taxa();

  /* ---------------- horário ---------------- */
  const isOpen = () => CDP.isOpen(CFG);
  function renderStatus() {
    const el = $('#status');
    const open = isOpen();
    el.classList.toggle('is-open', open);
    el.innerHTML = open ? '<i></i>Aberto · até 00h' : '<i></i>Fechado · abre 18h';
  }

  /* ---------------- gambiarra de lâmpadas ---------------- */
  const lights = $('#lights');
  let bulbCount = 0;
  function drawLights() {
    if (!lights.getClientRects().length) return; // lâmpadas escondidas no tema claro
    const W = lights.clientWidth || window.innerWidth;
    const H = 34;
    bulbCount = Math.max(7, Math.min(22, Math.round(W / 64)));
    const poles = Math.max(2, Math.round(W / 300));
    lights.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const sag = 15;
    // fio em arcos entre os postes
    let d = '';
    const seg = W / poles;
    for (let p = 0; p < poles; p++) {
      const x0 = p * seg, x1 = (p + 1) * seg;
      d += `${p === 0 ? `M${x0},3` : ''} Q${(x0 + x1) / 2},${3 + sag * 2} ${x1},3 `;
    }
    const wireY = (x) => { const p = Math.min(poles - 1, Math.floor(x / seg)); const t = (x - p * seg) / seg; return 3 + sag * 2 * 2 * t * (1 - t); };
    let g = `<path class="wire" d="${d}"/>`;
    for (let i = 0; i < bulbCount; i++) {
      const x = (W / bulbCount) * (i + 0.5);
      const y = wireY(x);
      g += `<g class="bulb" data-i="${i}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
        <circle class="glow" cx="0" cy="9" r="11"/>
        <rect x="-1.6" y="0" width="3.2" height="3.5" rx="1" fill="#3a4560"/>
        <ellipse class="glass" cx="0" cy="8" rx="3.6" ry="4.6"/></g>`;
    }
    lights.innerHTML = g;
    paintLights(false, true);
  }
  let litBefore = 0;
  function paintLights(flashNew = true, intro = false) {
    const lit = Math.min(bulbCount, qtyTotal());
    $$('.bulb', lights).forEach((b, i) => {
      const on = i < lit;
      b.classList.toggle('is-lit', on);
      if (!intro) b.classList.toggle('is-dim', !on);
      if (flashNew && on && i >= litBefore) { b.classList.remove('is-new'); void b.getBBox(); b.classList.add('is-new'); }
    });
    if (intro) {
      const bulbs = $$('.bulb', lights);
      bulbs.forEach((b, i) => {
        if (b.classList.contains('is-lit')) return;
        if (reduce) { b.classList.add('is-dim'); return; }
        setTimeout(() => b.classList.add('is-dim'), 250 + i * 70);
      });
    }
    litBefore = lit;
  }

  /* ---------------- cardápio ---------------- */
  const priceFrom = (it) => {
    if (it.sizes) return Math.min(...it.sizes.map((s) => s.price));
    return it.price;
  };
  const needsSheet = (it) => !!(it.sizes || it.choices || it.ponto || it.bordas);
  const qtyOfItem = (id) => S.cart.filter((l) => l.id === id).reduce((a, l) => a + l.qty, 0);

  function itemRow(it) {
    const from = it.sizes ? '<small>a partir de</small>' : '';
    const img = it.img ? `<img class="item__img" src="${it.img}" alt="" loading="lazy" width="76" height="76">` : '';
    const q = qtyOfItem(it.id);
    if (it.off) {
      return `<li class="item is-off" data-search="${esc((it.name + ' ' + it.sec.nome).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''))}">
        <div class="item__main"><p class="item__name">${esc(it.name)}</p>${it.desc ? `<p class="item__desc">${esc(it.desc)}</p>` : ''}<span class="item__off">Esgotado hoje</span></div>
        <div class="item__aside">${img}</div></li>`;
    }
    return `<li class="item" data-id="${it.id}" data-search="${esc((it.name + ' ' + (it.desc || '') + ' ' + it.sec.nome + ' ' + it.sec.casa).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''))}">
      <div class="item__main">
        <p class="item__name">${esc(it.name)}</p>
        ${it.desc ? `<p class="item__desc">${esc(it.desc)}</p>` : ''}
        <span class="item__price">${from}${brl(priceFrom(it))}</span>
      </div>
      <div class="item__aside">${img}
        <button class="add${q ? ' is-done' : ''}" data-add="${it.id}" aria-label="Adicionar ${esc(it.name)}">${q ? I.check : I.plus}${q ? `<span class="add__qty">${q}</span>` : ''}</button>
      </div></li>`;
  }

  let catAtual = null;
  function renderMenu() {
    let lastHouse = '';
    const secs = MENU.filter((s) => s.itens.length);
    if (!secs.some((s) => s.id === catAtual)) catAtual = secs[0] && secs[0].id;
    const html = secs.map((sec, si) => {
      const prox = secs[si + 1];
      const head = sec.casa !== lastHouse ? `<p class="house">${esc(sec.casa)}</p>` : '';
      lastHouse = sec.casa;
      const its = sec.itens.map((it) => ({ ...it, sec }));
      let list;
      if (sec.grupos) {
        list = sec.grupos.map((g, gi) => `<p class="group">${esc(g)}</p><ul class="items">${its.filter((i) => i.grupo === gi).map(itemRow).join('')}</ul>`).join('');
      } else list = `<ul class="items">${its.map(itemRow).join('')}</ul>`;
      return `<section class="sec" id="s-${sec.id}" data-sec="${sec.id}">${head}
        <div class="sec__head"><h2 class="sec__title">${esc(sec.nome)}</h2>${sec.nota ? `<p class="sec__note">${esc(sec.nota)}</p>` : ''}</div>
        ${sec.img ? `<div class="sec__photo"><img src="${sec.img}" alt="" loading="lazy"></div>` : ''}
        ${list}
        ${prox ? `<button class="sec__next" type="button" data-cat-go="${prox.id}"><span>Próxima categoria</span><b>${esc(prox.nome)}</b>${I.next || '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'}</button>` : `<button class="sec__next sec__next--top" type="button" data-cat-go="${secs[0].id}"><span>Você viu tudo</span><b>Voltar para ${esc(secs[0].nome)}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></button>`}</section>`;
    }).join('');
    $('#menu').innerHTML = html + '<div class="empty" id="empty" hidden><b>Nada encontrado</b>Tente outra palavra, como “pizza” ou “gin”.</div>';
    $('#catsTrack').innerHTML = secs.map((s) => `<button class="cat${s.id === catAtual ? ' is-on' : ''}" data-cat="${s.id}">${esc(s.nome)}</button>`).join('');
    mostrarCat(catAtual, false);
    observeSections();
    document.dispatchEvent(new CustomEvent('cdp:menu'));
  }

  const DESTAQUES = ['black-love', 'double-smash', 'pz-marguerita', 'esp-picanha', 'chapa-picanha', 'batata-tradicional', 'lasanha-napolis', 'suco-laranja'];
  function renderFeat() {
    $('#feat').innerHTML = DESTAQUES.map((id) => itemIndex.get(id)).filter(Boolean).map((it) => {
      const q = qtyOfItem(it.id);
      return `<article class="fcard" data-id="${it.id}">
        <div class="fcard__img"><img src="${it.img}" alt="${esc(it.name)}" loading="lazy">
          <button class="add${q ? ' is-done' : ''}" data-add="${it.id}" aria-label="Adicionar ${esc(it.name)}">${q ? I.check : I.plus}</button></div>
        <b>${esc(it.name)}</b><span>${brl(priceFrom(it))}</span></article>`;
    }).join('');
  }

  function refreshItemButtons() {
    $$('.add[data-add]').forEach((b) => {
      const q = qtyOfItem(b.dataset.add);
      b.classList.toggle('is-done', !!q);
      b.innerHTML = (q ? I.check : I.plus) + (q ? `<span class="add__qty">${q}</span>` : '');
    });
  }

  // categorias: rolagem + destaque
  let spyLock = false;
  function setCat(id, scrollTrack = true) {
    $$('.cat').forEach((c) => c.classList.toggle('is-on', c.dataset.cat === id));
    const on = $(`.cat[data-cat="${id}"]`);
    // centraliza o botão só na faixa de categorias (scrollIntoView mexeria na página toda e cortaria a rolagem)
    if (on && scrollTrack) { const tr = on.parentElement; tr.scrollTo({ left: tr.scrollLeft + on.getBoundingClientRect().left - tr.getBoundingClientRect().left - (tr.clientWidth - on.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); }
  }
  // o cardápio mostra uma categoria por vez; para ver outra, o cliente toca no botão dela
  function mostrarCat(id, rolar = true) {
    catAtual = id;
    $$('.sec').forEach((s) => s.classList.toggle('is-away', s.dataset.sec !== id));
    setCat(id);
    if (rolar) {
      const cats = $('#cats'), topo = parseFloat(getComputedStyle(cats).top) || 0;
      const y = $('#menu').getBoundingClientRect().top + scrollY - topo - cats.offsetHeight - 6;
      if (Math.abs(scrollY - y) > 4) window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }
    document.dispatchEvent(new CustomEvent('cdp:cat', { detail: id }));
  }
  function observeSections() {
    const pio = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); pio.unobserve(e.target); } }), { threshold: .25 });
    $$('.sec__photo').forEach((p) => pio.observe(p));
  }

  // busca
  function doSearch(q) {
    const n = q.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
    let any = 0;
    $$('.sec').forEach((sec) => {
      let c = 0;
      $$('.item', sec).forEach((it) => { const hit = !n || it.dataset.search.includes(n); it.classList.toggle('is-hidden', !hit); if (hit) c++; });
      $$('.group', sec).forEach((g) => { const ul = g.nextElementSibling; g.hidden = !$$('.item:not(.is-hidden)', ul).length; });
      sec.hidden = !c; any += c;
    });
    $('#empty').hidden = !!any;
    $('#menu').classList.toggle('is-searching', !!n);
    $('#cats').classList.toggle('is-searching', !!n);
  }

  /* ---------------- folha do item ---------------- */
  const itemSheet = $('#itemSheet');
  function openItem(id) {
    const it = itemIndex.get(id);
    if (!it) return;
    const bordaSize = it.bordas === true ? null : it.bordas; // 'F' para tamanho único
    const sizeHtml = it.sizes ? `<fieldset class="opt"><legend>Tamanho <small>obrigatório</small></legend>
      ${it.sizes.map((s, i) => `<label class="choice"><input type="radio" name="size" value="${s.id}" ${i === 0 ? 'checked' : ''}><span>${esc(s.label)}</span><em>${brl(s.price)}</em></label>`).join('')}</fieldset>` : '';
    const choiceHtml = it.choices ? `<fieldset class="opt"><legend>${esc(it.choices.label)} <small>obrigatório</small></legend>
      ${it.choices.opts.map((o, i) => `<label class="choice"><input type="radio" name="choice" value="${esc(o)}" ${i === 0 ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</fieldset>` : '';
    const pontoHtml = it.ponto ? `<fieldset class="opt"><legend>Ponto da carne</legend>
      ${['Mal passado', 'Ao ponto', 'Bem passado'].map((o, i) => `<label class="choice"><input type="radio" name="ponto" value="${o}" ${i === 1 ? 'checked' : ''}><span>${o}</span></label>`).join('')}</fieldset>` : '';
    const bordaHtml = it.bordas ? `<fieldset class="opt"><legend>Borda recheada <small>opcional</small></legend>
      <label class="choice"><input type="radio" name="borda" value="" checked><span>Sem borda</span></label>
      ${D.bordas.map((b) => `<label class="choice"><input type="radio" name="borda" value="${b.id}"><span>${esc(b.label)}</span><em data-borda-price></em></label>`).join('')}</fieldset>` : '';

    itemSheet.innerHTML = `<form class="sheet__inner" method="dialog" id="itemForm">
      <div class="sheet__scroll">
        ${it.img ? `<img class="isheet__photo" src="${it.img}" alt="${esc(it.name)}">` : ''}
        <div class="sheet__head" style="${it.img ? 'position:absolute;right:0;top:0' : ''}"><span></span><button type="button" class="x" data-close aria-label="Fechar">${I.x}</button></div>
        <div class="isheet__body">
          <p class="isheet__house">${esc(it.sec.casa)} · ${esc(it.sec.nome)}</p>
          <h2 id="itemTitle">${esc(it.name)}</h2>
          ${it.desc ? `<p class="isheet__desc">${esc(it.desc)}</p>` : ''}
          ${it.sec.nota ? `<p class="isheet__desc" style="margin-top:-8px">${esc(it.sec.nota)}</p>` : ''}
          ${sizeHtml}${choiceHtml}${pontoHtml}${bordaHtml}
          <label class="field"><span>Observação</span><textarea name="obs" maxlength="140" placeholder="Ex.: sem cebola, molho à parte"></textarea></label>
        </div>
      </div>
      <div class="sheet__foot"><div class="addrow">
        <div class="qty"><button type="button" data-q="-1" aria-label="Diminuir">${I.minus}</button><output name="q">1</output><button type="button" data-q="1" aria-label="Aumentar">${I.plus}</button></div>
        <button class="btn btn--main" type="submit">Adicionar <span class="num" id="itemTotal"></span></button>
      </div></div></form>`;
    const f = $('#itemForm');
    let q = 1;
    const calc = () => {
      const size = it.sizes ? it.sizes.find((s) => s.id === f.size.value) : null;
      const base = size ? size.price : it.price;
      const sizeKey = bordaSize || (size && size.id) || 'F';
      const bp = D.bordaPreco[sizeKey] || 0;
      $$('[data-borda-price]', f).forEach((e) => { e.textContent = '+ ' + brl(bp); });
      const borda = it.bordas && f.borda.value ? bp : 0;
      return { unit: base + borda, size, borda: it.bordas && f.borda.value ? D.bordas.find((b) => b.id === f.borda.value) : null };
    };
    const upd = () => { const c = calc(); $('#itemTotal').textContent = brl(c.unit * q); f.q.value = q; };
    f.addEventListener('change', upd);
    f.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]');
      if (b) { q = Math.max(1, Math.min(30, q + Number(b.dataset.q))); upd(); }
      if (e.target.closest('[data-close]')) itemSheet.close();
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = calc();
      const opts = [];
      if (c.size) opts.push(c.size.label);
      if (it.choices) opts.push(f.choice.value);
      if (it.ponto) opts.push(f.ponto.value);
      if (c.borda) opts.push(c.borda.label);
      addToCart(it, { qty: q, unit: c.unit, opts, note: f.obs.value.trim() });
      itemSheet.close();
    });
    upd();
    itemSheet.showModal();
  }
  itemSheet.addEventListener('click', (e) => { if (e.target === itemSheet) itemSheet.close(); });

  /* ---------------- carrinho ---------------- */
  function addToCart(it, { qty = 1, unit = it.price, opts = [], note = '' } = {}) {
    const key = [it.id, ...opts, note].join('|');
    const ex = S.cart.find((l) => l.key === key);
    if (ex) ex.qty += qty;
    else S.cart.push({ key, id: it.id, name: it.name, casa: it.sec.casa, unit, qty, opts, note });
    save();
    toast(`${qty}× ${it.name} no pedido`);
    cartChanged(true);
    document.dispatchEvent(new CustomEvent('cdp:add', { detail: { id: it.id, img: it.img || it.sec.img || '' } }));
  }
  function setQty(key, d) {
    const l = S.cart.find((x) => x.key === key);
    if (!l) return;
    l.qty += d;
    if (l.qty <= 0) S.cart = S.cart.filter((x) => x !== l);
    save(); cartChanged(false);
  }
  function cartChanged(bump) {
    const n = qtyTotal();
    const bar = $('#cartbar');
    bar.hidden = n === 0;
    $('#cartbarCount').textContent = n;
    $('#cartbarTotal').textContent = brl(subtotal());
    if (bump && !reduce) { bar.classList.remove('is-bump'); void bar.offsetWidth; bar.classList.add('is-bump'); }
    refreshItemButtons();
    paintLights(bump);
    renderSide();
    if (orderSheet.open && S.step === 'cart') renderOrder();
  }

  function linesHtml(editable = true) {
    if (!S.cart.length) return `<div class="empty"><b>Seu pedido está vazio</b>Escolha algo no cardápio e toque no +.</div>`;
    return `<ul class="lines">${S.cart.map((l) => `<li class="line">
      <div><div class="line__name">${l.qty}× ${esc(l.name)}</div>
        ${l.opts.length || l.note ? `<div class="line__opts">${esc([...l.opts, l.note && 'Obs.: ' + l.note].filter(Boolean).join(' · '))}</div>` : ''}</div>
      <div class="line__price">${brl(l.unit * l.qty)}</div>
      ${editable ? `<div class="line__ctl"><div class="qty qty--sm"><button type="button" data-line="${esc(l.key)}" data-d="-1" aria-label="Diminuir">${I.minus}</button><output>${l.qty}</output><button type="button" data-line="${esc(l.key)}" data-d="1" aria-label="Aumentar">${I.plus}</button></div>
        <button type="button" class="link" data-line="${esc(l.key)}" data-d="-999">Remover</button></div>` : ''}
    </li>`).join('')}</ul>`;
  }
  function modeHtml() {
    return `<div class="seg" role="radiogroup" aria-label="Como receber">
      <label><input type="radio" name="mode" value="entrega" ${S.mode === 'entrega' ? 'checked' : ''}><b>Entrega</b><small>Taxa ${brl(taxaEntrega())}*</small></label>
      <label><input type="radio" name="mode" value="retirada" ${S.mode === 'retirada' ? 'checked' : ''}><b>Retirada</b><small>No balcão da praça</small></label></div>`;
  }
  function totalsHtml() {
    return `<div class="totals"><div><span>Subtotal</span><span>${brl(subtotal())}</span></div>
      ${S.mode === 'entrega' ? `<div><span>Taxa de entrega*</span><span>${brl(taxa())}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${brl(total())}</span></div></div>
      ${S.mode === 'entrega' ? '<p class="note">*Taxa de exemplo. A casa define os valores por bairro.</p>' : ''}`;
  }
  function renderSide() {
    const side = $('#side');
    side.innerHTML = `<h2>Seu pedido</h2>${linesHtml(true)}${S.cart.length ? modeHtml() + totalsHtml() + `<button class="btn btn--main btn--wide" data-go="dados" style="margin-top:16px">Continuar</button>` : ''}`;
  }
  document.addEventListener('click', (e) => {
    const l = e.target.closest('[data-line]');
    if (l) setQty(l.dataset.line, Number(l.dataset.d));
  });
  document.addEventListener('change', (e) => {
    if (e.target.name === 'mode') {
      const f = $('#dadosForm');
      if (f) S.cliente = { ...S.cliente, ...Object.fromEntries(new FormData(f)) };
      S.mode = e.target.value; save(); renderSide(); if (orderSheet.open) renderOrder();
    }
  });

  /* ---------------- pedido / checkout ---------------- */
  const orderSheet = $('#orderSheet');
  const STEPS = [['cart', 'Pedido'], ['dados', 'Seus dados'], ['pagamento', 'Pagamento'], ['acompanhar', 'Acompanhar']];
  function openOrder(step = 'cart') {
    S.step = step;
    renderOrder();
    if (!orderSheet.open) orderSheet.showModal();
  }
  function stepsHtml() {
    const idx = STEPS.findIndex((s) => s[0] === S.step);
    return `<ol class="steps">${STEPS.map((s, i) => `<li class="${i < idx ? 'is-done' : i === idx ? 'is-on' : ''}">${s[1]}</li>`).join('')}</ol>`;
  }
  let lastSt = null;
  function renderOrder() {
    if (S.step !== 'acompanhar') destroyTrackMap();
    const titles = { cart: 'Seu pedido', dados: 'Seus dados', pagamento: 'Pagamento', acompanhar: 'Acompanhar pedido' };
    const backTo = { dados: 'cart', pagamento: 'dados' }[S.step];
    let body = '', foot = '';
    if (S.step === 'cart') {
      body = linesHtml(true) + (S.cart.length ? modeHtml() + totalsHtml() : '');
      foot = S.cart.length ? `<button class="btn btn--main btn--wide" data-go="dados">Continuar <span class="num">${brl(total())}</span></button>`
        : `<button class="btn btn--ghost btn--wide" data-close>Ver cardápio</button>`;
    } else if (S.step === 'dados') {
      const conta = Conta.get();
      if (conta) { const end = Conta.endereco(); S.cliente = { ...(S.cliente.rua ? {} : end || {}), ...S.cliente, nome: S.cliente.nome || conta.nome, fone: conta.fone }; }
      const c = S.cliente;
      body = `<form id="dadosForm" novalidate>
        <label class="field"><span>Seu nome</span><input name="nome" autocomplete="name" value="${esc(c.nome)}" placeholder="Como podemos te chamar?"><small class="field__err"></small></label>
        <label class="field ${conta ? 'field--lock' : ''}"><span>WhatsApp ${conta ? '<small class="muted">(confirmado ✓)</small>' : ''}</span><input name="fone" inputmode="tel" autocomplete="tel" value="${esc(c.fone)}" placeholder="(98) 9 0000-0000" ${conta ? 'readonly' : ''}><small class="field__err"></small></label>
        ${modeHtml()}
        ${S.mode === 'entrega' ? `<div class="row3">
          <label class="field"><span>Rua</span><input name="rua" autocomplete="address-line1" value="${esc(c.rua)}"><small class="field__err"></small></label>
          <label class="field"><span>Número</span><input name="numero" inputmode="numeric" value="${esc(c.numero)}"><small class="field__err"></small></label></div>
          <div class="row3 row3--meio">
          <label class="field"><span>Bairro</span><input name="bairro" value="${esc(c.bairro)}"><small class="field__err"></small></label>
          <label class="field field--lock"><span>Cidade</span><input name="cidade" value="${CDP.AREA.cidade} - ${CDP.AREA.uf}" readonly tabindex="-1"></label></div>
          <p class="area-note">Entregamos só em <b>${CDP.AREA.cidade} - ${CDP.AREA.uf}</b>. Fora daqui, escolha <b>Retirada</b>.</p>
          <label class="field"><span>Ponto de referência <small class="muted">(opcional)</small></span><input name="ref" value="${esc(c.ref)}" placeholder="Ex.: perto da igreja"></label>
          <input type="hidden" name="lat" value="${c.lat || ''}"><input type="hidden" name="lng" value="${c.lng || ''}">
          <div class="pin">
            <div class="pin__head"><b>Marque sua casa no mapa</b><button type="button" class="pin__me" id="pinMe">Usar minha localização</button></div>
            <div class="pin__map" id="pinMap"></div>
            <small id="pinMsg">Arraste o marcador até a sua porta. Assim o entregador chega direto. <span id="pinOk" hidden>✓ Local marcado</span></small>
            <div class="pin__out" id="pinOut" role="alert" hidden>
              <span class="pin__out-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><path d="M9.5 7.5l5 5M14.5 7.5l-5 5"/></svg></span>
              <div>
                <b>Fora da nossa área de entrega</b>
                <p>No momento, o Brasa Viva realiza entregas somente em <strong>${CDP.AREA.cidade} – ${CDP.AREA.uf}</strong>. Não é possível concluir pedidos com entrega em outras cidades.</p>
                <p class="pin__out-alt">Se você está em ${CDP.AREA.cidade}, ajuste o marcador no mapa até o seu endereço. Se preferir, você pode retirar o pedido no nosso balcão.</p>
                <div class="pin__out-acts">
                  <button type="button" class="pin__out-btn pin__out-btn--main" id="outRetirada">Retirar no balcão</button>
                  <button type="button" class="pin__out-btn" id="outAjustar">Ajustar endereço no mapa</button>
                </div>
              </div>
            </div>
          </div>`
          : `<p class="explain"><b>Retirada no balcão</b><br>${esc(CASA.endereco)}. Avisamos no WhatsApp quando estiver pronto.</p>`}
        ${!isOpen() ? '<p class="explain"><b>Estamos fechados agora.</b> Seu pedido fica agendado e começa a ser preparado às 18h.</p>' : ''}
        <label class="optin"><input type="checkbox" name="optin" ${c.optin ? 'checked' : ''}><span>Quero receber novidades e promoções do Brasa Viva no WhatsApp <small>(opcional)</small></span></label>
        </form>${totalsHtml()}`;
      foot = `<button class="btn btn--main btn--wide" data-go="pagamento">Ir para o pagamento <span class="num">${brl(total())}</span></button>`;
    } else if (S.step === 'pagamento') {
      body = `<div class="pay" role="radiogroup" aria-label="Forma de pagamento">
          <label><input type="radio" name="pay" value="pix" ${S.pay === 'pix' ? 'checked' : ''}>${I.pix}Pix</label>
          <label><input type="radio" name="pay" value="cartao" ${S.pay === 'cartao' ? 'checked' : ''}>${I.card}Cartão de crédito</label></div>
        <div id="payPane"></div>`;
    } else if (S.step === 'acompanhar') {
      body = trackHtml(S.orderN && CDP.order(S.orderN));
      lastSt = (S.orderN && CDP.order(S.orderN) || {}).status;
    }
    orderSheet.innerHTML = `<div class="sheet__inner">
      <div class="sheet__head">${backTo ? `<button class="back" data-go="${backTo}">${I.back}Voltar</button>` : `<h2>${titles[S.step]}</h2>`}
        <button class="x" data-close aria-label="Fechar">${I.x}</button></div>
      ${backTo ? `<div style="padding:0 16px 8px"><h2 style="font:800 22px var(--display);margin:0">${titles[S.step]}</h2></div>` : ''}
      ${S.step === 'acompanhar' ? '' : stepsHtml()}
      <div class="sheet__scroll"><div class="pane">${body}</div></div>
      ${foot ? `<div class="sheet__foot">${foot}</div>` : ''}</div>`;
    if (S.step === 'pagamento') renderPay();
    if (S.step === 'dados') wireDados();
    if (S.step === 'acompanhar') runTrack();
  }

  // dados do cliente
  const maskPhone = (v) => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  };
  function wireDados() {
    const f = $('#dadosForm');
    f.fone.addEventListener('input', () => { f.fone.value = maskPhone(f.fone.value); });
    f.addEventListener('input', (e) => { const fl = e.target.closest('.field'); if (fl) { fl.classList.remove('is-bad'); $('.field__err', fl).textContent = ''; } });
    if (S.mode === 'entrega') initPinMap();
  }
  function validateDados() {
    const f = $('#dadosForm');
    const v = Object.fromEntries(new FormData(f));
    const errs = {};
    if ((v.nome || '').trim().length < 2) errs.nome = 'Escreva seu nome.';
    const digits = (v.fone || '').replace(/\D/g, '');
    if (digits.length < 10) errs.fone = 'Confira o número com DDD, ex.: (98) 9 8510-0183.';
    if (S.mode === 'entrega') {
      if (!(v.rua || '').trim()) errs.rua = 'Informe a rua.';
      if (!(v.numero || '').trim()) errs.numero = 'Nº ou s/n.';
      if (!(v.bairro || '').trim()) errs.bairro = 'Informe o bairro.';
    }
    const fora = S.mode === 'entrega' && !CDP.naArea({ lat: Number(v.lat), lng: Number(v.lng) });
    $$('.field', f).forEach((fl) => fl.classList.remove('is-bad'));
    Object.entries(errs).forEach(([k, msg]) => { const fl = f[k].closest('.field'); fl.classList.add('is-bad'); $('.field__err', fl).textContent = msg; });
    const first = Object.keys(errs)[0];
    if (first) { f[first].focus(); return false; }
    if (fora) { const o = $('#pinOut'); o.hidden = false; $('#pinOk').hidden = true; o.classList.remove('shake'); void o.offsetWidth; o.classList.add('shake'); o.scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
    v.cidade = `${CDP.AREA.cidade} - ${CDP.AREA.uf}`;
    S.cliente = { ...S.cliente, ...v, nome: v.nome.trim(), optin: !!f.optin.checked, lat: Number(v.lat) || null, lng: Number(v.lng) || null };
    save();
    return true;
  }

  // pagamento
  function crc16(str) {
    let crc = 0xffff;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
  function pixPayload(valor, txid) {
    // Estrutura do BR Code do Pix com uma chave FICTÍCIA: nenhum banco aceita este código.
    const mai = tlv('00', 'br.gov.bcb.pix') + tlv('01', 'DEMONSTRACAO-NAO-PAGAR');
    let p = tlv('00', '01') + tlv('26', mai) + tlv('52', '0000') + tlv('53', '986') + tlv('54', valor.toFixed(2)) + tlv('58', 'BR')
      + tlv('59', 'BRASA VIVA DEMO') + tlv('60', 'ITAPECURU MIRIM') + tlv('62', tlv('05', txid)) + '6304';
    return p + crc16(p);
  }
  let payTimer = null;
  function renderPay() {
    clearTimeout(payTimer);
    const pane = $('#payPane');
    const foot = (html) => { let f = $('.sheet__foot', orderSheet); if (!f) { f = document.createElement('div'); f.className = 'sheet__foot'; $('.sheet__inner', orderSheet).appendChild(f); } f.innerHTML = html; f.hidden = !html; };
    if (S.pay === 'pix') {
      const txid = 'CDP' + Date.now().toString(36).toUpperCase();
      const code = pixPayload(total(), txid);
      let qrSvg = '';
      try { const qr = window.qrcode(0, 'M'); qr.addData(code); qr.make(); qrSvg = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch { qrSvg = '<p style="color:#333;font-size:13px">QR indisponível sem internet. Use o copia e cola.</p>'; }
      pane.innerHTML = `<div class="pix">
          <p style="margin:0;font-weight:800;font-size:22px" class="num">${brl(total())}</p>
          <div class="pix__qr" aria-label="QR Code Pix de demonstração">${qrSvg}</div>
          <p class="muted" style="margin:0;font-size:14px">Abra o app do seu banco, escolha <b>Pix › Ler QR Code</b> ou use o código abaixo.</p>
          <div class="pix__code"><input id="pixCode" readonly value="${esc(code)}" aria-label="Código Pix copia e cola"><button class="btn btn--ghost" id="copyPix" type="button">Copiar</button></div>
          <p class="wait" id="pixWait">Aguardando o pagamento…</p>
          <button class="demo" type="button" id="pixDemo">Simular pagamento recebido (demonstração)</button>
          <p class="note">Código de demonstração com chave fictícia. Nenhum banco aceita este Pix. Na versão real, o Mercado Pago gera o código e confirma o pagamento sozinho.</p>
        </div>`;
      foot('');
      $('#copyPix').onclick = async () => {
        const inp = $('#pixCode');
        try { await navigator.clipboard.writeText(inp.value); } catch { inp.select(); document.execCommand('copy'); }
        $('#copyPix').textContent = 'Copiado';
        toast('Código Pix copiado');
        setTimeout(() => { const b = $('#copyPix'); if (b) b.textContent = 'Copiar'; }, 2200);
      };
      $('#pixDemo').onclick = () => confirmPaid('Pix');
    } else {
      pane.innerHTML = `<p class="secure">${I.lock}<span>Demonstração: nada do que você digitar aqui é enviado ou guardado. Na versão real, o cartão é digitado no ambiente seguro do Mercado Pago.</span></p>
        <form id="cardForm" novalidate autocomplete="off">
          <label class="field"><span>Número do cartão</span><input name="num" inputmode="numeric" placeholder="0000 0000 0000 0000" maxlength="23"><small class="field__err"></small></label>
          <label class="field"><span>Nome impresso no cartão</span><input name="nome" placeholder="Como está no cartão"><small class="field__err"></small></label>
          <div class="row2">
            <label class="field"><span>Validade</span><input name="val" inputmode="numeric" placeholder="MM/AA" maxlength="5"><small class="field__err"></small></label>
            <label class="field"><span>CVV</span><input name="cvv" inputmode="numeric" placeholder="123" maxlength="4"><small class="field__err"></small></label>
          </div>
          <label class="field"><span>Parcelas</span><select name="parc"><option>1× de ${brl(total())} à vista</option></select></label>
        </form>`;
      foot(`<button class="btn btn--main btn--wide" id="payCard">Pagar <span class="num">${brl(total())}</span></button>`);
      const f = $('#cardForm');
      f.num.addEventListener('input', () => { f.num.value = f.num.value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim(); });
      f.val.addEventListener('input', () => { const d = f.val.value.replace(/\D/g, '').slice(0, 4); f.val.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
      f.val.addEventListener('blur', () => {
        const [mm, aa] = f.val.value.split('/').map(Number);
        if (!/^\d{2}\/\d{2}$/.test(f.val.value)) return;
        const hoje = new Date(), anoAtual = hoje.getFullYear() % 100, mesAtual = hoje.getMonth() + 1;
        const msg = !(mm >= 1 && mm <= 12) ? 'Use o formato MM/AA.' : (aa < anoAtual || (aa === anoAtual && mm < mesAtual)) ? 'Cartão vencido. Confira a validade.' : '';
        if (msg) { const fl = f.val.closest('.field'); fl.classList.add('is-bad'); $('.field__err', fl).textContent = msg; }
      });
      f.cvv.addEventListener('input', () => { f.cvv.value = f.cvv.value.replace(/\D/g, '').slice(0, 4); });
      f.addEventListener('input', (e) => { const fl = e.target.closest('.field'); if (fl) { fl.classList.remove('is-bad'); $('.field__err', fl).textContent = ''; } });
      $('#payCard').onclick = () => {
        const errs = {};
        if (f.num.value.replace(/\D/g, '').length < 13) errs.num = 'Número incompleto.';
        if (f.nome.value.trim().length < 3) errs.nome = 'Escreva o nome do cartão.';
        const [mm, aa] = f.val.value.split('/').map(Number);
        if (!/^\d{2}\/\d{2}$/.test(f.val.value) || !(mm >= 1 && mm <= 12)) errs.val = 'Use o formato MM/AA.';
        else {
          // cartão vencido: a validade vale até o último dia do mês impresso
          const hoje = new Date(), anoAtual = hoje.getFullYear() % 100, mesAtual = hoje.getMonth() + 1;
          if (aa < anoAtual || (aa === anoAtual && mm < mesAtual)) errs.val = 'Cartão vencido. Confira a validade.';
          else if (aa > anoAtual + 20) errs.val = 'Confira o ano da validade.';
        }
        if (f.cvv.value.length < 3) errs.cvv = '3 ou 4 dígitos.';
        Object.entries(errs).forEach(([k, msg]) => { const fl = f[k].closest('.field'); fl.classList.add('is-bad'); $('.field__err', fl).textContent = msg; });
        if (Object.keys(errs).length) { f[Object.keys(errs)[0]].focus(); return; }
        const b = $('#payCard');
        b.classList.add('is-loading'); b.firstChild.textContent = 'Processando ';
        setTimeout(() => { f.reset(); confirmPaid('Cartão de crédito'); }, 1600);
      };
    }
  }
  document.addEventListener('change', (e) => { if (e.target.name === 'pay') { S.pay = e.target.value; renderPay(); } });

  function confirmPaid(metodo) {
    const all = CDP.orders();
    let n; do { n = CDP.newNumber(); } while (all.some((o) => o.n === n));
    const now = new Date().toISOString();
    const o = {
      n, at: now, status: 'recebido', times: { recebido: now }, metodo, mode: S.mode, taxa: taxa(), total: total(),
      cliente: { ...S.cliente }, lines: S.cart.map((l) => ({ ...l })),
    };
    all.unshift(o);
    CDP.saveOrders(all);
    const meus = store.get('meus', []); meus.unshift(n); store.set('meus', meus.slice(0, 60));
    Conta.salvarEndereco(S.cliente);
    store.set('ativo', n);
    S.orderN = n;
    S.cart = []; save();
    S.step = 'acompanhar';
    cartChanged(false);
    renderTrackbar();
    renderOrder();
  }

  /* ---------------- acompanhamento do pedido ---------------- */
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const firstName = (n) => (n || '').trim().split(/\s+/)[0] || '';
  const codigoRetirada = (o) => 'CP-' + o.n;
  const MOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17h6l2.5-6h-3.5M14 7h2.5l2 10M5.5 17l3-6h5"/></svg>';
  const HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/></svg>';
  const WPP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/></svg>';

  function stepsFor(o) {
    return CDP.STATUS.map((s) => {
      if (o.mode === 'retirada' && s.id === 'rota') return { ...s, t: 'Pronto para retirada', s: 'Mostre o código no balcão' };
      if (o.mode === 'retirada' && s.id === 'entregue') return { ...s, t: 'Retirado', s: 'Bom apetite!' };
      return s;
    });
  }
  function previsao(o) {
    const base = new Date(o.at).getTime();
    const a = new Date(base + (o.mode === 'entrega' ? 40 : 25) * 60e3), b = new Date(base + (o.mode === 'entrega' ? 55 : 35) * 60e3);
    return `${hhmm(a.toISOString())} – ${hhmm(b.toISOString())}`;
  }
  function linesListHtml(o) {
    return `<ul class="lines">${o.lines.map((l) => `<li class="line"><div><div class="line__name">${l.qty}× ${esc(l.name)}</div>${l.opts.length || l.note ? `<div class="line__opts">${esc([...l.opts, l.note].filter(Boolean).join(' · '))}</div>` : ''}</div><div class="line__price">${brl(l.unit * l.qty)}</div></li>`).join('')}</ul>`;
  }
  function trackHtml(o) {
    if (!o) return '<div class="empty"><b>Pedido não encontrado</b>Volte ao cardápio e faça um novo pedido.</div>';
    if (o.status === 'entregue') return deliveredHtml(o);
    if (o.status === 'cancelado') return canceledHtml(o);
    const steps = stepsFor(o);
    const idx = CDP.statusIndex(o.status);
    const c = o.cliente;
    const podeCancelar = idx <= 1;
    const mapa = o.status === 'rota' && o.mode === 'entrega';
    return `<div class="tk">
      <p class="tk__kick">Acompanhe seu pedido por aqui</p>
      <div class="tk__head">
        <div><h3>Pedido #${o.n}</h3><p>${o.mode === 'entrega' ? 'Previsão de entrega' : 'Previsão para retirar'}: <b>${previsao(o)}</b></p></div>
        <span class="tk__chip" data-st="${o.status}">${esc(steps[idx].t)}</span>
      </div>
      ${o.status === 'recebido' ? `<div class="tk__wait"><span class="tk__spin"></span><div><b>Aguardando a loja aceitar</b><small>Se não for aceito em <span id="tkCount">--:--</span>, cancelamos e devolvemos seu pagamento.</small></div></div>` : ''}
      ${mapa ? `<div class="tk__map"><div id="trackMap"></div><div class="tk__eta" id="tkEta"><span class="tk__moto">${MOTO}</span><div><b>${esc(o.entregador || 'O entregador')} está indo até você</b><small id="tkDist">Calculando a distância…</small></div></div></div>` : ''}
      ${o.mode === 'retirada' && idx >= 3 ? `<div class="tk__code"><small>Código de retirada</small><b>${codigoRetirada(o)}</b><span>Mostre este código no balcão do Brasa Viva</span></div>` : ''}
      <ol class="tl">${steps.map((s, i) => `<li class="${i < idx ? 'is-done' : i === idx ? 'is-done is-now' : ''}">
        <span class="tl__dot">${i <= idx ? I.check : ''}</span>
        <div><b>${esc(s.t)}</b><small>${i <= idx && o.times && o.times[s.id] ? hhmm(o.times[s.id]) + ' · ' : ''}${esc(s.s)}</small></div></li>`).join('')}</ol>
      <div class="tk__card">
        ${o.mode === 'entrega' ? `<div class="tk__row"><span class="tk__ic">${HOUSE}</span><div><small>Entregar em</small><b>${esc(c.rua)}, ${esc(c.numero)} · ${esc(c.bairro)}</b>${c.ref ? `<small>${esc(c.ref)}</small>` : ''}</div></div>` : `<div class="tk__row"><span class="tk__ic">${HOUSE}</span><div><small>Retirar em</small><b>${esc(CASA.endereco)}</b></div></div>`}
        <div class="tk__row"><span class="tk__ic">${o.metodo === 'Pix' ? I.pix : I.card}</span><div><small>Pagamento aprovado</small><b>${esc(o.metodo)} · ${brl(o.total)}</b></div></div>
      </div>
      <details class="tk__items"><summary>${o.lines.reduce((a, l) => a + l.qty, 0)} ${o.lines.reduce((a, l) => a + l.qty, 0) > 1 ? 'itens' : 'item'} no pedido</summary>${linesListHtml(o)}</details>
      <a class="btn btn--ghost btn--wide tk__help" href="https://wa.me/${CASA.whatsapp}?text=${encodeURIComponent(`Olá! Tenho uma dúvida sobre o pedido #${o.n}.`)}" target="_blank" rel="noopener">${WPP}Falar com a loja no WhatsApp</a>
      ${podeCancelar ? `<button class="link tk__cancel" id="tkCancel" type="button">Cancelar pedido</button>` : `<p class="note tk__nocancel">O pedido já está sendo preparado e não pode mais ser cancelado.</p>`}
    </div>`;
  }
  function deliveredHtml(o) {
    const ret = o.mode === 'retirada';
    return `<div class="tk tk--done">
      <div class="done__badge"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="m15 27 7 7 15-16"/></svg></div>
      <h3>${ret ? 'Pedido retirado!' : 'Pedido entregue!'}</h3>
      <p class="done__sub">Bom apetite, ${esc(firstName(o.cliente.nome))}! 😋</p>
      <p class="done__time">${ret ? 'Retirado' : 'Entregue'} às ${hhmm((o.times && o.times.entregue) || new Date().toISOString())} · Pedido #${o.n}</p>
      <ol class="tl tl--mini">${stepsFor(o).map((s) => `<li class="is-done"><span class="tl__dot">${I.check}</span><div><b>${esc(s.t)}</b><small>${o.times && o.times[s.id] ? hhmm(o.times[s.id]) : ''}</small></div></li>`).join('')}</ol>
      <details class="tk__items" open><summary>Resumo do pedido</summary>${linesListHtml(o)}<div class="totals"><div class="grand"><span>Total pago (${esc(o.metodo)})</span><span>${brl(o.total)}</span></div></div></details>
      <button class="btn btn--main btn--wide" type="button" data-again="${o.n}">Pedir de novo</button>
      <button class="btn btn--ghost btn--wide" type="button" id="newOrder" style="margin-top:10px">Voltar ao cardápio</button>
    </div>`;
  }
  function canceledHtml(o) {
    const tempo = o.cancelMotivo === 'tempo';
    return `<div class="tk tk--cancel">
      <div class="done__badge done__badge--x"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M18 18l16 16M34 18 18 34"/></svg></div>
      <h3>Pedido cancelado</h3>
      <p class="done__sub">${tempo ? 'A loja não conseguiu aceitar seu pedido a tempo.' : o.cancelMotivo === 'loja' ? 'A loja precisou cancelar seu pedido.' : 'Você cancelou este pedido.'}</p>
      <p class="explain"><b>Seu dinheiro foi devolvido.</b><br>${o.metodo === 'Pix' ? 'O Pix volta na hora para a sua conta.' : 'O estorno aparece na fatura do cartão em até 2 faturas.'} (Demonstração: nenhum pagamento real foi feito.)</p>
      <button class="btn btn--main btn--wide" type="button" data-again="${o.n}">Pedir de novo</button>
      <button class="btn btn--ghost btn--wide" type="button" id="newOrder" style="margin-top:10px">Voltar ao cardápio</button>
    </div>`;
  }

  // mapa do cliente: só a casa e a moto do entregador
  let tMap = null, tMoto = null, tHome = null;
  const divIcon = (cls, html, size) => window.L && L.divIcon({ className: '', html: `<span class="${cls}">${html}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  function initTrackMap(o) {
    const el = $('#trackMap');
    if (!el || !window.L) return;
    const home = [o.cliente.lat || CDP.LOJA.lat, o.cliente.lng || CDP.LOJA.lng];
    tMap = L.map(el, { zoomControl: false, attributionControl: true, dragging: true, scrollWheelZoom: false }).setView(home, 15);
    CDP.tiles(tMap);
    tHome = L.marker(home, { icon: divIcon('mk mk--home', HOUSE, 38) }).addTo(tMap);
    const p = CDP.positions()[o.n];
    const start = p ? [p.lat, p.lng] : [CDP.LOJA.lat, CDP.LOJA.lng];
    tMoto = L.marker(start, { icon: divIcon('mk mk--moto', MOTO, 42), zIndexOffset: 500 }).addTo(tMap);
    const enquadrar = () => {
      if (!tMap) return;
      tMap.invalidateSize();
      const b = L.latLngBounds([home, tMoto.getLatLng()]);
      if (CDP.dist({ lat: home[0], lng: home[1] }, tMoto.getLatLng()) < 150) tMap.setView(home, 17);
      else tMap.fitBounds(b.pad(0.35), { maxZoom: 17 });
    };
    setTimeout(enquadrar, 60); setTimeout(enquadrar, 450);
    updateTrackMap();
  }
  function updateTrackMap() {
    const o = S.orderN && CDP.order(S.orderN);
    if (!o || !tMap || !tMoto) return;
    const p = CDP.positions()[o.n];
    if (!p) { const d = $('#tkDist'); if (d) d.textContent = 'Saindo do Brasa Viva…'; return; }
    tMoto.setLatLng([p.lat, p.lng]);
    const m = CDP.dist(p, { lat: o.cliente.lat, lng: o.cliente.lng });
    const d = $('#tkDist');
    const ago = Math.round((Date.now() - p.ts) / 1000);
    if (d) d.textContent = `${m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'} da sua casa · ${ago < 15 ? 'posição atualizada agora' : 'atualizada há ' + (ago < 60 ? ago + ' s' : Math.round(ago / 60) + ' min')}`;
    if (!tMap.getBounds().pad(-0.15).contains(tMoto.getLatLng())) tMap.panTo(tMoto.getLatLng(), { animate: true });
  }
  function destroyTrackMap() { if (tMap) { tMap.remove(); tMap = null; tMoto = null; tHome = null; } }

  function runTrack() {
    const o = S.orderN && CDP.order(S.orderN);
    destroyTrackMap();
    if (o && o.status === 'rota' && o.mode === 'entrega') initTrackMap(o);
    tickCountdown();
    const nb = $('#newOrder');
    if (nb) nb.onclick = () => { store.set('ativo', null); S.orderN = null; S.step = 'cart'; orderSheet.close(); renderTrackbar(); cartChanged(false); };
    const cb = $('#tkCancel');
    if (cb) cb.onclick = () => {
      if (!cb.dataset.sure) { cb.dataset.sure = '1'; cb.textContent = 'Toque de novo para confirmar o cancelamento'; cb.classList.add('is-sure'); return; }
      const cur = CDP.order(S.orderN);
      if (!cur || CDP.statusIndex(cur.status) > 1) { renderOrder(); return; }
      CDP.setStatus(S.orderN, 'cancelado', { cancelMotivo: 'cliente', estornado: true });
      renderOrder(); renderTrackbar();
    };
  }
  // contador do aceite: se a loja não aceitar no tempo, cancela e estorna sozinho
  function tickCountdown() {
    const o = S.orderN && CDP.order(S.orderN);
    if (!o || o.status !== 'recebido') return;
    const lim = (Number(CDP.config().aceiteMin) || 5) * 60;
    const left = Math.max(0, Math.round(lim - (Date.now() - new Date(o.at).getTime()) / 1000));
    const el = $('#tkCount');
    if (el) el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left <= 0) {
      CDP.setStatus(o.n, 'cancelado', { cancelMotivo: 'tempo', estornado: true });
      if (orderSheet.open && S.step === 'acompanhar') renderOrder();
      renderTrackbar();
    }
  }
  setInterval(() => { tickCountdown(); if (tMap) updateTrackMap(); }, 1000);

  // barra "Acompanhar pedido" (fica visível enquanto o pedido está em andamento)
  function renderTrackbar() {
    const bar = $('#trackbar');
    const o = S.orderN && CDP.order(S.orderN);
    const recente = o && ['entregue', 'cancelado'].includes(o.status) && Date.now() - new Date((o.times && (o.times.entregue || o.times.cancelado)) || o.at).getTime() < 20 * 60e3;
    const show = o && (!['entregue', 'cancelado'].includes(o.status) || recente);
    bar.hidden = !show;
    if (!show) return;
    const st = o.status === 'cancelado' ? 'Cancelado' : stepsFor(o)[CDP.statusIndex(o.status)].t;
    bar.dataset.st = o.status;
    bar.innerHTML = `<span class="trackbar__dot"></span><span class="trackbar__txt"><b>Pedido #${o.n}</b><small>${esc(st)}</small></span><span class="trackbar__go">Acompanhar</span>`;
  }
  function openTrack() { if (!S.orderN) return; S.step = 'acompanhar'; renderOrder(); if (!orderSheet.open) orderSheet.showModal(); }

  // "Pedir de novo": joga os itens do pedido no carrinho
  function addAgain(n) {
    const o = CDP.order(n);
    if (!o) return;
    let added = 0;
    o.lines.forEach((l) => {
      const it = itemIndex.get(l.id);
      if (!it || it.off) return;
      const ex = S.cart.find((x) => x.key === l.key);
      if (ex) ex.qty += l.qty; else S.cart.push({ ...l });
      added += l.qty;
    });
    save(); cartChanged(true);
    toast(added ? `${added} ${added > 1 ? 'itens adicionados' : 'item adicionado'} à sacola` : 'Esses itens não estão disponíveis hoje');
    if (added) { if ($('#pedidosSheet').open) $('#pedidosSheet').close(); S.step = 'cart'; renderOrder(); if (!orderSheet.open) orderSheet.showModal(); }
  }
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-again]'); if (a) { e.preventDefault(); addAgain(a.dataset.again); } });

  // "Meus pedidos": peça de novo + histórico
  function renderPedidos() {
    const sheet = $('#pedidosSheet');
    const conta = Conta.get(), locais = store.get('meus', []);
    const meus = CDP.orders().filter((o) => !o.exemplo && (locais.includes(o.n) || (conta && Conta.digits(o.cliente && o.cliente.fone) === conta.digits))).sort((a, b) => b.at.localeCompare(a.at));
    const ultimo = meus.find((o) => o.status === 'entregue') || meus[0];
    const thumb = (o) => { const it = o.lines.map((l) => itemIndex.get(l.id)).find((x) => x && (x.img || x.sec.img)); return it ? (it.img || it.sec.img) : 'img/logo.png'; };
    const chip = (o) => o.status === 'entregue' ? `<span class="hp__st is-ok">${I.check}Pedido concluído</span>` : o.status === 'cancelado' ? '<span class="hp__st is-x">Cancelado</span>' : `<span class="hp__st is-on">${esc(stepsFor(o)[CDP.statusIndex(o.status)].t)}</span>`;
    const dia = (iso) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).replace('.', '');
    sheet.innerHTML = `<div class="sheet__inner">
      <div class="sheet__head"><h2>Meus pedidos</h2><button class="x" data-closep aria-label="Fechar">${I.x}</button></div>
      <div class="sheet__scroll"><div class="pane">
      ${!meus.length ? '<div class="empty"><b>Você ainda não fez pedidos</b>Seus pedidos aparecem aqui para você acompanhar e pedir de novo.</div>' : `
        <h3 class="hp__h">Peça de novo</h3>
        <article class="hp hp--again">
          <div class="hp__top"><img src="img/logo.png" alt=""><div><b>Brasa Viva</b><small>Seu último pedido · ${brl(ultimo.total)}</small></div></div>
          <div class="hp__items"><div>${ultimo.lines.map((l) => `<p><span>${l.qty}</span>${esc(l.name)}</p>`).join('')}</div><img class="hp__thumb" src="${thumb(ultimo)}" alt=""></div>
          <button class="btn btn--main btn--wide" type="button" data-again="${ultimo.n}">Adicionar à sacola</button>
        </article>
        <h3 class="hp__h">Histórico</h3>
        ${meus.map((o) => `<p class="hp__date">${dia(o.at)}</p>
          <article class="hp">
            <div class="hp__top"><img src="img/logo.png" alt=""><div><b>Pedido #${o.n}</b>${chip(o)}</div></div>
            <div class="hp__items"><div>${o.lines.map((l) => `<p><span>${l.qty}</span>${esc(l.name)}</p>`).join('')}</div><img class="hp__thumb" src="${thumb(o)}" alt=""></div>
            <div class="hp__acts">${['entregue', 'cancelado'].includes(o.status) ? `<a href="https://wa.me/${CASA.whatsapp}?text=${encodeURIComponent('Olá! Preciso de ajuda com o pedido #' + o.n)}" target="_blank" rel="noopener">Ajuda</a>` : `<button type="button" data-track="${o.n}">Acompanhar</button>`}<button type="button" data-again="${o.n}">Adicionar à sacola</button></div>
          </article>`).join('')}`}
      </div></div></div>`;
  }
  $('#pedidosSheet').addEventListener('click', (e) => {
    if (e.target === e.currentTarget || e.target.closest('[data-closep]')) { e.currentTarget.close(); return; }
    const t = e.target.closest('[data-track]');
    if (t) { S.orderN = t.dataset.track; store.set('ativo', S.orderN); e.currentTarget.close(); renderTrackbar(); openTrack(); }
  });

  // mapa para marcar a casa (igual ao Mercado Livre)
  let pMap = null, pMark = null;
  function initPinMap() {
    const el = $('#pinMap');
    if (!el || !window.L) { if (el) el.closest('.pin').hidden = true; return; }
    if (pMap) { pMap.remove(); pMap = null; }
    const f = $('#dadosForm');
    const salvo = { lat: Number(f.lat.value), lng: Number(f.lng.value) };
    const start = CDP.naArea(salvo) ? [salvo.lat, salvo.lng] : [CDP.LOJA.lat - 0.004, CDP.LOJA.lng + 0.003];
    pMap = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(start, 16);
    CDP.tiles(pMap);
    pMark = L.marker(start, { draggable: true, icon: L.divIcon({ className: '', html: `<span class="mk mk--pin">${HOUSE}</span>`, iconSize: [40, 48], iconAnchor: [20, 46] }) }).addTo(pMap);
    L.circle([CDP.LOJA.lat, CDP.LOJA.lng], { radius: CDP.AREA.raio, color: '#a07a49', weight: 2, dashArray: '6 6', fillColor: '#c9a578', fillOpacity: 0.06, interactive: false }).addTo(pMap);
    pMap.setMaxBounds(L.latLng(CDP.LOJA.lat, CDP.LOJA.lng).toBounds(CDP.AREA.raio * 6)); pMap.setMinZoom(11);
    const put = (ll) => {
      f.lat.value = ll.lat.toFixed(6); f.lng.value = ll.lng.toFixed(6);
      const ok = CDP.naArea(ll);
      $('#pinOk').hidden = !ok; $('#pinOut').hidden = ok; $('#pinMap').classList.toggle('is-out', !ok);
    };
    put(pMark.getLatLng());
    pMark.on('dragend', () => put(pMark.getLatLng()));
    pMap.on('click', (e) => { pMark.setLatLng(e.latlng); put(e.latlng); });
    // bolinha azul = onde a pessoa está agora (aparece mesmo fora de Itapecuru)
    let meDot = null, meAcc = null;
    const pulsa = /[?&]motion=1/.test(location.search) || !reduce;
    const mostrarEu = (ll, acc) => {
      if (!meDot) {
        meAcc = L.circle(ll, { radius: acc, color: '#2f7de1', weight: 1, opacity: 0.35, fillColor: '#2f7de1', fillOpacity: 0.12, interactive: false }).addTo(pMap);
        meDot = L.marker(ll, { interactive: false, keyboard: false, zIndexOffset: -10, icon: L.divIcon({ className: '', html: `<span class="me-dot${pulsa ? ' me-dot--pulsa' : ''}"></span>`, iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(pMap);
      } else { meDot.setLatLng(ll); meAcc.setLatLng(ll).setRadius(acc); }
    };
    $('#pinMe').onclick = () => {
      const b = $('#pinMe');
      if (!navigator.geolocation) { b.textContent = 'Localização indisponível'; return; }
      b.textContent = 'Buscando…';
      navigator.geolocation.getCurrentPosition((p) => {
        const ll = L.latLng(p.coords.latitude, p.coords.longitude);
        const acc = Math.min(p.coords.accuracy || 30, 3000);
        mostrarEu(ll, acc);
        b.textContent = 'Usar minha localização';
        if (!CDP.naArea(ll)) {
          // fora da área: solta o mapa pra mostrar onde a pessoa está e a área de entrega juntas; o marcador fica em Itapecuru
          pMap.setMaxBounds(null); pMap.setMinZoom(5);
          pMap.invalidateSize(); pMap.fitBounds(L.latLngBounds([ll, L.latLng(CDP.LOJA.lat, CDP.LOJA.lng)]), { padding: [36, 36], maxZoom: 14, animate: false });
          $('#pinOut').hidden = false; $('#pinOk').hidden = true; $('#pinMap').classList.add('is-out');
          return;
        }
        pMark.setLatLng(ll); pMap.setView(ll, 17, { animate: false }); put(ll);
      }, () => { b.textContent = 'Não foi possível pegar a localização'; }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
    };
    // "Retirar no balcão": troca para retirada; "Ajustar endereço": volta o mapa para Itapecuru com o marcador
    $('#outRetirada').onclick = () => {
      S.cliente = { ...S.cliente, ...Object.fromEntries(new FormData(f)) };
      S.mode = 'retirada'; save(); renderSide(); renderOrder();
    };
    $('#outAjustar').onclick = () => {
      let ll = pMark.getLatLng();
      if (!CDP.naArea(ll)) { ll = L.latLng(start[0], start[1]); pMark.setLatLng(ll); }
      pMap.setMinZoom(11); pMap.setMaxBounds(L.latLng(CDP.LOJA.lat, CDP.LOJA.lng).toBounds(CDP.AREA.raio * 6));
      pMap.invalidateSize(); pMap.setView(ll, 16, { animate: false }); put(ll);
      $('#pinMap').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    };
    const fix = () => { if (pMap) { pMap.invalidateSize(); pMap.setView(pMark.getLatLng(), 16); } };
    setTimeout(fix, 80); setTimeout(fix, 450);
  }

  /* ---------------- navegação entre passos ---------------- */
  orderSheet.addEventListener('click', (e) => {
    if (e.target === orderSheet || e.target.closest('[data-close]')) { orderSheet.close(); return; }
    const g = e.target.closest('[data-go]');
    if (!g) return;
    const to = g.dataset.go;
    if (to === 'dados' && S.step === 'cart' && !Conta.get()) { Conta.exigir('Para fazer o seu pedido, entre com o seu WhatsApp. É rapidinho: só o número e um código.', () => { S.step = 'dados'; renderOrder(); }); return; }
    if (S.step === 'dados' && to === 'pagamento' && !validateDados()) return;
    if (S.step === 'dados' && to === 'cart') { const f = $('#dadosForm'); if (f) S.cliente = { ...S.cliente, ...Object.fromEntries(new FormData(f)) }; save(); }
    S.step = to; renderOrder();
    $('.sheet__scroll', orderSheet).scrollTop = 0;
  });
  orderSheet.addEventListener('close', () => { clearTimeout(payTimer); destroyTrackMap(); });

  /* ---------------- eventos e views ---------------- */
  function renderEvents() {
    $('#events').innerHTML = CDP.eventos().map((ev) => `<article class="ev"><img src="${ev.img}" alt="Cartaz: ${esc(ev.titulo)}" loading="lazy"><b>${esc(ev.titulo)}</b><small>${esc(ev.quando)}</small><p class="muted">${esc(ev.desc)}</p></article>`).join('');
  }
  function setView(v) {
    $$('.views__btn').forEach((b) => { const on = b.dataset.view === v; b.classList.toggle('is-on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    $('#cardapio').hidden = v !== 'cardapio';
    $('#casa').hidden = v !== 'casa';
    $('#cardapio').classList.toggle('is-on', v === 'cardapio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 1800);
  }

  /* ---------------- ligações ---------------- */
  document.addEventListener('click', (e) => {
    const c = e.target.closest('.cat, [data-cat-go]');
    if (c) {
      const id = c.dataset.cat || c.dataset.catGo;
      if ($('#search').value) { $('#search').value = ''; doSearch(''); }
      mostrarCat(id);
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      e.stopPropagation();
      const it = itemIndex.get(add.dataset.add);
      if (needsSheet(it)) openItem(it.id); else addToCart(it);
      return;
    }
    const row = e.target.closest('.item, .fcard');
    if (row) { openItem(row.dataset.id); return; }
    if (e.target.closest('#side [data-go]')) { Conta.exigir('Para fazer o seu pedido, entre com o seu WhatsApp. É rapidinho: só o número e um código.', () => openOrder('dados')); }
  });
  $('#cartbar').addEventListener('click', () => openOrder('cart'));
  $('#search').addEventListener('input', (e) => doSearch(e.target.value));
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawLights, 150); });

  // mudanças feitas no painel (outra aba ou janela) aparecem aqui na hora
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith(CDP.PREFIX)) return;
    const k = e.key.slice(CDP.PREFIX.length);
    if (k === 'menu') {
      MENU = CDP.menu(); buildIndex();
      S.cart = S.cart.filter((l) => itemIndex.has(l.id) && !itemIndex.get(l.id).off);
      renderMenu(); renderFeat(); doSearch($('#search').value); cartChanged(false);
    }
    if (k === 'config') { CFG = CDP.config(); renderStatus(); renderSide(); if (orderSheet.open && S.step !== 'pagamento' && S.step !== 'acompanhar') renderOrder(); }
    if (k === 'orders' && S.orderN) {
      renderTrackbar();
      const o = CDP.order(S.orderN);
      if (orderSheet.open && S.step === 'acompanhar' && (!o || o.status !== lastSt)) renderOrder();
    }
    if (k === 'pos') updateTrackMap();
  });

  renderStatus(); setInterval(renderStatus, 60000);
  // a barra de categorias gruda logo abaixo do topo, sem vão (a altura do topo muda conforme a tela)
  { const topo = $('header.top'); const fixa = () => document.documentElement.style.setProperty('--topo-h', (topo ? topo.getBoundingClientRect().height : 70) + 'px'); fixa(); if (topo && window.ResizeObserver) new ResizeObserver(fixa).observe(topo); }
  { const tr = $('#catsTrack'); const fim = () => tr.classList.toggle('is-end', tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4); tr.addEventListener('scroll', fim, { passive: true }); window.addEventListener('resize', fim); document.addEventListener('cdp:menu', () => setTimeout(fim, 0)); setTimeout(fim, 0); }
  renderMenu(); renderFeat(); drawLights(); cartChanged(false); renderTrackbar();
  $('#trackbar').addEventListener('click', openTrack);
  $('#btnPedidos').addEventListener('click', () => Conta.exigir('Entre com o seu WhatsApp para ver os seus pedidos.', () => { renderPedidos(); $('#pedidosSheet').showModal(); }));
  // entrou ou saiu da conta: atualiza o que estiver aberto
  document.addEventListener('cdp:conta', (e) => {
    if (!e.detail) { S.cliente = { ...S.cliente, nome: '', fone: '' }; save(); }
    if (orderSheet.open && S.step === 'dados') renderOrder();
    renderTrackbar();
  });
})();
