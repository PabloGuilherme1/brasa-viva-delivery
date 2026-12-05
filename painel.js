(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const brl = (n) => (n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const CASA = window.CARDAPIO.casa;
  const SITE = new URL('index.html', location.href).href;
  const DAY = 864e5;
  const I = {
    check: '<svg class="i" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    moto: '<svg class="i" viewBox="0 0 24 24"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17h6l2.5-6h-3.5M14 7h2.5l2 10M5.5 17l3-6h5"/></svg>',
    wa: '<svg class="i" viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/></svg>',
    pin: '<svg class="i" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  };
  let toastT;
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2000); };

  /* ---------------- navegação da canaleta ---------------- */
  let view = 'pedidos';
  function show(v) {
    view = v;
    $$('.nav button').forEach((b) => b.classList.toggle('is-on', b.dataset.v === v));
    $$('.view').forEach((s) => { s.hidden = s.id !== 'v-' + v; });
    ({ pedidos: renderBoard, faturamento: renderFat, cardapio: renderMenu, ausentes: renderAus, ajustes: renderCfg })[v]();
    window.scrollTo(0, 0);
  }
  $$('.nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.v)));

  function renderStore() {
    const open = CDP.isOpen();
    $('#store').innerHTML = open ? '<span><i></i>Loja aberta</span><small class="muted">até 00h</small>' : '<span><i style="background:#9a8b7d;box-shadow:none"></i>Loja fechada</span><small class="muted">abre 18h</small>';
  }

  /* ---------------- PEDIDOS ---------------- */
  const isToday = (iso) => new Date(iso).toDateString() === new Date().toDateString();
  const activeOrders = () => CDP.orders().filter((o) => !o.exemplo && (isToday(o.at) || ['recebido', 'aceito', 'preparo', 'rota'].includes(o.status)));
  const aceiteSeg = () => (Number(CDP.config().aceiteMin) || 5) * 60;
  const leftSeg = (o) => Math.max(0, Math.round(aceiteSeg() - (Date.now() - new Date(o.at).getTime()) / 1000));

  function cardHtml(o) {
    const c = o.cliente;
    const ent = o.mode === 'entrega';
    const left = leftSeg(o);
    const itens = `<ul class="oc__items">${o.lines.map((l) => `<li><span>${l.qty}×</span>${esc(l.name)}${l.opts.length || l.note ? `<small>${esc([...l.opts, l.note && 'Obs.: ' + l.note].filter(Boolean).join(' · '))}</small>` : ''}</li>`).join('')}</ul>`;
    let acts = '';
    if (o.status === 'recebido') acts = `<button class="btn btn--main btn--wide" data-act="aceito" data-n="${o.n}">Aceitar pedido</button><button class="btn btn--bad" data-act="recusar" data-n="${o.n}">Recusar</button>`;
    else if (o.status === 'aceito') acts = `<button class="btn btn--main btn--wide" data-act="preparo" data-n="${o.n}">Preparar pedido</button>`;
    else if (o.status === 'preparo') acts = ent ? `<button class="btn btn--blue btn--wide" data-act="rota" data-n="${o.n}">${I.moto}Pedido saiu pra entrega</button>` : `<button class="btn btn--blue btn--wide" data-act="rota" data-n="${o.n}">Pronto para retirada</button>`;
    else if (o.status === 'rota') acts = ent ? `<div class="oc__wait">${I.moto}Com ${esc(o.entregador || 'o entregador')} · aguardando a entrega</div>` : `<div class="oc__wait">Código de retirada <span class="oc__code">CP-${o.n}</span></div><button class="btn btn--ok btn--wide" data-act="entregue" data-n="${o.n}">Cliente retirou</button>`;
    else if (o.status === 'entregue') acts = `<div class="oc__done">${I.check}Concluído às ${hhmm((o.times && o.times.entregue) || o.at)}</div>`;
    else if (o.status === 'cancelado') acts = `<div class="oc__done" style="background:var(--bad-bg);color:var(--bad)">${I.x}${o.cancelMotivo === 'tempo' ? 'Cancelado: não aceito a tempo' : o.cancelMotivo === 'cliente' ? 'Cancelado pelo cliente' : 'Recusado pela loja'} · estornado</div>`;
    return `<article class="oc ${o.status === 'recebido' ? 'oc--new' : ''} ${['entregue', 'cancelado'].includes(o.status) ? 'oc--muted' : ''}">
      <div class="oc__top"><b>#${o.n}</b><span class="chip ${ent ? 'chip--blue' : ''}">${ent ? 'Entrega' : 'Retirada'}</span><small>${hhmm(o.at)}</small></div>
      ${o.status === 'recebido' ? `<div class="oc__count">Aceite em <span class="num" data-count="${o.n}">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span><span class="bar"><i data-bar="${o.n}" style="width:${(left / aceiteSeg()) * 100}%"></i></span></div>` : ''}
      <div class="oc__cli"><b>${esc(c.nome)}</b><a href="https://wa.me/55${digits(c.fone)}" target="_blank" rel="noopener">${esc(c.fone)}</a>
        ${ent ? `<div class="oc__addr">${esc(c.rua)}, ${esc(c.numero)} · <b style="display:inline">${esc(c.bairro)}</b>${c.ref ? `<br>Ref.: ${esc(c.ref)}` : ''}</div>` : '<div class="oc__addr">Retira no balcão</div>'}</div>
      ${itens}
      <div class="oc__foot"><b class="num">${brl(o.total)}</b><span class="chip chip--ok">${I.check}Pago · ${esc(o.metodo)}</span></div>
      <div class="oc__acts">${acts}</div>
    </article>`;
  }
  // concluídos: só o número do pedido (tocar abre o card completo)
  const abertos = new Set();
  function miniHtml(o) {
    if (abertos.has(o.n)) return `<div class="ocm-open" data-mini="${o.n}">${cardHtml(o)}</div>`;
    const ok = o.status === 'entregue';
    return `<button type="button" class="ocm ${ok ? '' : 'ocm--bad'}" data-mini="${o.n}" title="${ok ? 'Concluído' : 'Cancelado'} · toque para ver os detalhes"><span class="ocm__ic">${ok ? I.check : I.x}</span><b>#${o.n}</b></button>`;
  }
  function renderBoard() {
    const os = activeOrders();
    const cols = [
      { t: 'Novos', f: (o) => o.status === 'recebido' },
      { t: 'Aceitos e em preparo', f: (o) => ['aceito', 'preparo'].includes(o.status) },
      { t: 'Saiu pra entrega', f: (o) => o.status === 'rota' },
      { t: 'Concluídos hoje', f: (o) => ['entregue', 'cancelado'].includes(o.status) },
    ];
    $('#board').innerHTML = cols.map((c, i) => {
      const list = os.filter(c.f);
      return `<div class="col"><div class="col__h">${c.t}<span>${list.length}</span></div>
        ${list.length ? list.map(i === 3 ? miniHtml : cardHtml).join('') : `<div class="col__empty">${i === 0 ? 'Nenhum pedido novo. Quando chegar, toca um aviso.' : 'Nada por aqui.'}</div>`}</div>`;
    }).join('');
    const novos = os.filter((o) => o.status === 'recebido').length;
    $('#badge').hidden = !novos; $('#badge').textContent = novos;
    const conc = os.filter((o) => o.status === 'entregue');
    $('#pedSum').textContent = `${os.length} ${os.length === 1 ? 'pedido' : 'pedidos'} hoje · ${conc.length} concluídos · ${brl(conc.reduce((a, o) => a + o.total, 0))} vendidos`;
    document.title = (novos ? `(${novos}) Novo pedido · ` : '') + 'Painel · Brasa Viva';
  }
  $('#board').addEventListener('click', (e) => {
    const mini = e.target.closest('[data-mini]');
    if (mini && !e.target.closest('a, [data-act]')) { const n = mini.dataset.mini; if (abertos.has(n)) abertos.delete(n); else abertos.add(n); renderBoard(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const n = b.dataset.n, act = b.dataset.act;
    if (act === 'recusar') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toque de novo para recusar e estornar'; return; }
      CDP.setStatus(n, 'cancelado', { cancelMotivo: 'loja', estornado: true }); toast(`Pedido #${n} recusado. Pagamento estornado.`);
    } else if (act === 'rota') {
      const o = CDP.order(n);
      CDP.setStatus(n, 'rota', o.mode === 'entrega' ? { entregador: CDP.config().entregador || 'Carlos' } : {});
      toast(o.mode === 'entrega' ? `Pedido #${n} foi pro entregador` : `Pedido #${n} pronto para retirada`);
    } else {
      CDP.setStatus(n, act);
      toast({ aceito: `Pedido #${n} aceito`, preparo: `Pedido #${n} em preparo`, entregue: `Pedido #${n} concluído` }[act]);
    }
    renderBoard();
  });

  // contador do aceite + cancelamento automático (igual ao iFood)
  setInterval(() => {
    let mudou = false;
    activeOrders().filter((o) => o.status === 'recebido').forEach((o) => {
      const left = leftSeg(o);
      const el = $(`[data-count="${o.n}"]`), bar = $(`[data-bar="${o.n}"]`);
      if (el) el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (bar) bar.style.width = (left / aceiteSeg()) * 100 + '%';
      if (left <= 0) { CDP.setStatus(o.n, 'cancelado', { cancelMotivo: 'tempo', estornado: true }); mudou = true; toast(`Pedido #${o.n} cancelado: não foi aceito a tempo`); }
    });
    if (mudou && view === 'pedidos') renderBoard();
  }, 1000);

  // aviso sonoro quando chega pedido novo
  let audio = null, soundOn = false;
  $('#soundBtn').addEventListener('click', () => {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    soundOn = true; beep();
    $('#soundBtn').textContent = '🔔 Som de aviso ligado';
  });
  function beep() {
    if (!audio || !soundOn) return;
    [0, 0.22, 0.44].forEach((t, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = i === 2 ? 1046 : 784;
      g.gain.setValueAtTime(0.0001, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.2);
      o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.22);
    });
  }
  let knownNew = new Set(activeOrders().filter((o) => o.status === 'recebido').map((o) => o.n));

  /* ---------------- FATURAMENTO ---------------- */
  let period = 'hoje';
  const startOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  function range() {
    const now = new Date(), t0 = startOf(now);
    if (period === 'hoje') return [t0, now, 'Hoje'];
    if (period === '7d') return [new Date(t0.getTime() - 6 * DAY), now, 'Últimos 7 dias'];
    if (period === 'mes') return [new Date(now.getFullYear(), now.getMonth(), 1), now, 'Mês atual'];
    if (period === 'mesant') return [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1), 'Mês passado'];
    if (period === 'custom') {
      const a = $('#dFrom').value, b = $('#dTo').value;
      if (a && b) return [new Date(a + 'T00:00'), new Date(b + 'T23:59:59'), `${new Date(a + 'T00:00').toLocaleDateString('pt-BR')} a ${new Date(b + 'T00:00').toLocaleDateString('pt-BR')}`];
    }
    const all = CDP.orders(); const first = all.length ? new Date(Math.min(...all.map((o) => new Date(o.at).getTime()))) : t0;
    return [startOf(first), now, 'Desde o início'];
  }
  function renderFat() {
    const [a, b, label] = range();
    const os = CDP.orders().filter((o) => { const t = new Date(o.at); return t >= a && t <= b; });
    const ok = os.filter((o) => o.status === 'entregue');
    const tot = ok.reduce((s, o) => s + o.total, 0);
    const canc = os.filter((o) => o.status === 'cancelado').length;
    const cli = new Set(ok.map((o) => digits(o.cliente.fone))).size;
    $('#kpis').innerHTML = `
      <div class="kpi kpi--main"><small>Faturamento · ${label}</small><b class="num">${brl(tot)}</b><span>${ok.length} pedidos concluídos</span></div>
      <div class="kpi"><small>Pedidos</small><b class="num">${ok.length}</b><span>${canc} cancelado${canc === 1 ? '' : 's'}</span></div>
      <div class="kpi"><small>Ticket médio</small><b class="num">${brl(ok.length ? tot / ok.length : 0)}</b><span>valor médio por pedido</span></div>
      <div class="kpi"><small>Clientes</small><b class="num">${cli}</b><span>pessoas diferentes</span></div>`;
    // gráfico: por dia (até 62 dias) ou por mês
    const days = Math.max(1, Math.ceil((startOf(b) - startOf(a)) / DAY) + 1);
    let buckets = [];
    if (days <= 62) {
      for (let i = 0; i < days; i++) { const d = new Date(startOf(a).getTime() + i * DAY); buckets.push({ k: d.toDateString(), l: days <= 8 ? d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : String(d.getDate()), v: 0 }); }
      ok.forEach((o) => { const bk = buckets.find((x) => x.k === new Date(o.at).toDateString()); if (bk) bk.v += o.total; });
      $('#chartTitle').textContent = 'Vendas por dia';
    } else {
      const m0 = new Date(a.getFullYear(), a.getMonth(), 1);
      for (let d = new Date(m0); d <= b; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) buckets.push({ k: `${d.getFullYear()}-${d.getMonth()}`, l: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), v: 0 });
      ok.forEach((o) => { const t = new Date(o.at); const bk = buckets.find((x) => x.k === `${t.getFullYear()}-${t.getMonth()}`); if (bk) bk.v += o.total; });
      $('#chartTitle').textContent = 'Vendas por mês';
    }
    if (period === 'hoje') {
      buckets = Array.from({ length: 7 }, (_, i) => ({ l: `${18 + i}h`, v: 0, h: 18 + i }));
      ok.forEach((o) => { const h = new Date(o.at).getHours(); const bk = buckets.find((x) => x.h === h) || buckets[buckets.length - 1]; bk.v += o.total; });
      $('#chartTitle').textContent = 'Vendas por horário (hoje)';
    }
    const max = Math.max(1, ...buckets.map((x) => x.v));
    const every = Math.ceil(buckets.length / 16);
    $('#chart').innerHTML = buckets.map((x, i) => `<div class="chart__b" title="${x.l}: ${brl(x.v)}"><i data-v="${brl(x.v)}" style="height:${Math.max(2, (x.v / max) * 88)}%;animation-delay:${i * 18}ms"></i><small>${i % every === 0 ? x.l : '&nbsp;'}</small></div>`).join('');
    // ranking
    const cnt = {};
    ok.forEach((o) => o.lines.forEach((l) => { cnt[l.name] = cnt[l.name] || { q: 0, v: 0 }; cnt[l.name].q += l.qty; cnt[l.name].v += l.qty * l.unit; }));
    const top = Object.entries(cnt).sort((x, y) => y[1].q - x[1].q).slice(0, 6);
    $('#rank').innerHTML = top.length ? top.map(([n, d], i) => `<li><span>${i + 1}</span><span>${esc(n)}</span><b class="num">${d.q}×</b></li>`).join('') : '<li style="display:block;color:var(--ink-3)">Sem vendas no período.</li>';
    const mix = (arr, labels, colors) => { const t = arr.reduce((s, x) => s + x, 0) || 1; return `<div class="split">${arr.map((x, i) => `<i style="width:${(x / t) * 100}%;background:${colors[i]}"></i>`).join('')}</div><div class="legend">${arr.map((x, i) => `<span>${labels[i]}: <b>${Math.round((x / t) * 100)}%</b></span>`).join('')}</div>`; };
    $('#payMix').innerHTML = mix([ok.filter((o) => o.metodo === 'Pix').length, ok.filter((o) => o.metodo !== 'Pix').length], ['Pix', 'Cartão'], ['#2f9e55', '#94703f']);
    $('#modeMix').innerHTML = mix([ok.filter((o) => o.mode === 'entrega').length, ok.filter((o) => o.mode !== 'entrega').length], ['Entrega', 'Retirada'], ['#2f6fb0', '#c9a578']);
  }
  $('#periods').addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    if (b.dataset.p === 'custom' && !($('#dFrom').value && $('#dTo').value)) { toast('Escolha as duas datas'); return; }
    period = b.dataset.p;
    $$('#periods [data-p]').forEach((x) => x.classList.toggle('is-on', x === b));
    renderFat();
  });
  $('#dTo').value = new Date().toISOString().slice(0, 10);
  $('#dFrom').value = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10);

  /* ---------------- CARDÁPIO ---------------- */
  let MENU = CDP.menu();
  function renderMenu() {
    MENU = CDP.menu();
    const sel = $('#mCat'), cur = sel.value;
    sel.innerHTML = '<option value="">Todas as categorias</option>' + MENU.map((s) => `<option value="${s.id}">${esc(s.nome)}</option>`).join('');
    sel.value = cur;
    const q = $('#mSearch').value.trim().toLowerCase();
    $('#mlist').innerHTML = MENU.filter((s) => !sel.value || s.id === sel.value).map((s) => {
      const its = s.itens.filter((it) => !q || (it.name + ' ' + (it.desc || '')).toLowerCase().includes(q));
      if (!its.length) return '';
      return `<div class="mcat"><h3>${esc(s.nome)} <small>${esc(s.casa)} · ${its.length} ${its.length === 1 ? 'item' : 'itens'}</small></h3>
        ${its.map((it) => `<div class="mrow ${it.off ? 'is-off' : ''}" data-edit="${s.id}|${it.id}">
          ${it.img || s.img ? `<img src="${it.img || s.img}" alt="">` : '<span class="noimg">sem foto</span>'}
          <div><b>${esc(it.name)}</b><p>${esc(it.desc || 'Sem descrição')}</p></div>
          <span class="price num">${it.sizes ? '<small style="font:600 11px var(--ui);color:var(--ink-3)">a partir de </small>' : ''}${brl(it.sizes ? Math.min(...it.sizes.map((x) => x.price)) : it.price)}</span>
          <label class="switch" data-noedit><input type="checkbox" data-off="${s.id}|${it.id}" ${it.off ? '' : 'checked'}><i></i>${it.off ? 'Esgotado' : 'Disponível'}</label>
          <button class="btn btn--ghost btn--sm edit" type="button">Editar</button>
        </div>`).join('')}</div>`;
    }).join('') || '<p class="muted">Nenhum prato encontrado.</p>';
  }
  $('#mSearch').addEventListener('input', renderMenu);
  $('#mCat').addEventListener('change', renderMenu);
  $('#mlist').addEventListener('change', (e) => {
    const t = e.target.closest('[data-off]');
    if (!t) return;
    const [sid, iid] = t.dataset.off.split('|');
    const it = MENU.find((s) => s.id === sid).itens.find((x) => x.id === iid);
    it.off = !t.checked;
    CDP.saveMenu(MENU); renderMenu();
    toast(it.off ? `${it.name}: esgotado no cardápio` : `${it.name}: disponível de novo`);
  });
  $('#mlist').addEventListener('click', (e) => {
    if (e.target.closest('[data-noedit]')) return;
    const r = e.target.closest('[data-edit]');
    if (r) openItem(...r.dataset.edit.split('|'));
  });
  $('#newItem').addEventListener('click', () => openItem(null, null));

  function resizeImage(file) {
    return new Promise((res) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => { const s = 600 / Math.max(img.width, img.height); const c = document.createElement('canvas'); c.width = Math.round(img.width * Math.min(1, s)); c.height = Math.round(img.height * Math.min(1, s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.78)); };
      img.src = url;
    });
  }
  function openItem(sid, iid) {
    const dlg = $('#itemDlg');
    const sec = sid ? MENU.find((s) => s.id === sid) : null;
    const it = sec ? sec.itens.find((x) => x.id === iid) : { name: '', desc: '', price: '', img: '' };
    let foto = it.img || '';
    dlg.innerHTML = `<form class="dlg__in" id="itemForm">
      <div class="dlg__head"><h2>${sec ? 'Editar prato' : 'Novo prato'}</h2><button type="button" class="x" data-close>${I.x}</button></div>
      <div class="photo"><div class="photo__prev" id="fotoPrev" style="${foto ? `background-image:url('${foto}')` : ''}">${foto ? '' : 'Sem foto'}</div>
        <div><label class="btn btn--ghost btn--sm">📷 ${foto ? 'Trocar foto' : 'Adicionar foto'}<input type="file" accept="image/*" id="fotoIn"></label><p class="demo-note">Tire na hora com o celular ou escolha da galeria.</p></div></div>
      <label class="field"><span>Nome do prato</span><input name="name" required value="${esc(it.name)}" placeholder="Ex.: Burger Brasa Viva"></label>
      <label class="field"><span>Descrição</span><textarea name="desc" placeholder="Ex.: 200 g de blend, pão brioche, cheddar e bacon" style="min-height:80px">${esc(it.desc || '')}</textarea></label>
      <div class="row2">
        <label class="field"><span>Preço (R$)</span><input name="price" type="number" min="0" step="0.01" required value="${it.sizes ? Math.min(...it.sizes.map((x) => x.price)) : it.price}" ${it.sizes ? 'disabled title="Prato com tamanhos: preços por tamanho"' : ''}></label>
        <label class="field"><span>Categoria (onde aparece)</span><select name="cat">${MENU.map((s) => `<option value="${s.id}" ${s.id === (sid || '') ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</select></label>
      </div>
      ${it.sizes ? `<p class="demo-note">Este prato tem tamanhos (${it.sizes.map((x) => esc(x.label) + ' ' + brl(x.price)).join(' · ')}). No sistema final, cada tamanho é editado aqui.</p>` : ''}
      <div class="dlg__acts">${sec ? '<button type="button" class="btn btn--bad" id="delItem">Excluir prato</button>' : '<span></span>'}<button class="btn btn--main" type="submit">${sec ? 'Salvar alterações' : 'Adicionar ao cardápio'}</button></div>
    </form>`;
    dlg.showModal();
    $('#fotoIn', dlg).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; foto = await resizeImage(f); const p = $('#fotoPrev', dlg); p.style.backgroundImage = `url('${foto}')`; p.textContent = ''; };
    $('[data-close]', dlg).onclick = () => dlg.close();
    const del = $('#delItem', dlg);
    if (del) del.onclick = () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Toque de novo para excluir'; return; } sec.itens = sec.itens.filter((x) => x.id !== iid); CDP.saveMenu(MENU); dlg.close(); renderMenu(); toast('Prato excluído do cardápio'); };
    $('#itemForm', dlg).onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      const data = { name: f.name.value.trim(), desc: f.desc.value.trim(), img: foto };
      if (!it.sizes) data.price = Number(f.price.value);
      if (!data.name || (!it.sizes && !(data.price > 0))) { toast('Preencha o nome e o preço'); return; }
      const dest = MENU.find((s) => s.id === f.cat.value);
      if (sec) {
        Object.assign(it, data);
        if (dest.id !== sec.id) { sec.itens = sec.itens.filter((x) => x.id !== iid); dest.itens.unshift(it); }
      } else {
        dest.itens.unshift({ id: 'novo-' + Date.now().toString(36), ...data });
      }
      try { CDP.saveMenu(MENU); } catch { toast('Foto muito grande para a demonstração'); return; }
      dlg.close(); renderMenu();
      toast(sec ? 'Prato atualizado: já aparece no cardápio' : `${data.name} adicionado em ${dest.nome}`);
    };
  }
  $('#itemDlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  /* ---------------- CLIENTES AUSENTES ---------------- */
  const TPL = [
    { t: 'Saudade', m: 'Oi, {nome}! Sentimos sua falta aqui no Brasa Viva 😊 Que tal matar a saudade hoje? Seu {prato} tá te esperando: {link}' },
    { t: 'Cozinha acesa', m: '{nome}, faz tempo que você não aparece por aqui! 🍔 A cozinha tá acesa e o cardápio tá completinho. Peça pelo site e receba em casa: {link}' },
    { t: 'Convite', m: 'Oi, {nome}! Bateu saudade da Brasa? 🔥 Hoje é um ótimo dia pra pedir aquele {prato}. É só clicar: {link}' },
  ];
  function clientes() {
    const map = new Map();
    CDP.orders().filter((o) => o.status === 'entregue').forEach((o) => {
      const k = digits(o.cliente.fone);
      if (!k) return;
      const c = map.get(k) || { nome: o.cliente.nome, fone: o.cliente.fone, bairro: o.cliente.bairro, optin: false, pedidos: 0, total: 0, ultimo: null };
      c.pedidos++; c.total += o.total; c.optin = c.optin || !!o.cliente.optin;
      if (!c.ultimo || o.at > c.ultimo.at) c.ultimo = o;
      map.set(k, c);
    });
    return [...map.values()].map((c) => ({ ...c, dias: Math.floor((Date.now() - new Date(c.ultimo.at).getTime()) / DAY), prato: c.ultimo.lines[0] ? c.ultimo.lines[0].name : 'pedido favorito' }));
  }
  function renderAus() {
    const sent = CDP.get('enviados', {});
    const all = clientes().filter((c) => c.dias >= 30);
    const list = all.filter((c) => c.optin).sort((a, b) => b.total - a.total);
    $('#ausSum').textContent = `${list.length} ${list.length === 1 ? 'cliente não pede' : 'clientes não pedem'} há mais de 1 mês. Mande uma mensagem e traga ${list.length === 1 ? 'ele' : 'eles'} de volta.`;
    $('#aus').innerHTML = list.length ? list.map((c) => `<article class="ac">
      <div class="ac__top"><span class="ac__av">${esc(c.nome.split(' ').map((p) => p[0]).slice(0, 2).join(''))}</span><div><b>${esc(c.nome)}</b><small>${esc(c.fone)} · ${esc(c.bairro)}</small></div>
        <div class="ac__days"><b class="num">${c.dias}</b><small>dias sem pedir</small></div></div>
      <div class="ac__info"><div><small>Último pedido</small>${esc(c.prato)}</div><div><small>Já gastou na casa</small><b class="num">${brl(c.total)}</b> · ${c.pedidos} pedidos</div></div>
      <button class="btn btn--wa btn--wide" data-msg="${digits(c.fone)}">${I.wa}Enviar mensagem</button>
      ${sent[digits(c.fone)] ? `<div class="ac__sent">✓ Mensagem enviada em ${new Date(sent[digits(c.fone)]).toLocaleDateString('pt-BR')}</div>` : ''}
    </article>`).join('') : '<p class="muted">Nenhum cliente ausente. Ótimo sinal!</p>';
  }
  $('#aus').addEventListener('click', (e) => {
    const b = e.target.closest('[data-msg]');
    if (!b) return;
    const c = clientes().find((x) => digits(x.fone) === b.dataset.msg);
    const fill = (m) => m.replace('{nome}', c.nome.split(' ')[0]).replace('{prato}', c.prato).replace('{link}', SITE);
    const dlg = $('#msgDlg');
    dlg.innerHTML = `<div class="dlg__in">
      <div class="dlg__head"><h2>Mensagem para ${esc(c.nome.split(' ')[0])}</h2><button type="button" class="x" data-close>${I.x}</button></div>
      <div class="tpl">${TPL.map((t, i) => `<button type="button" data-tpl="${i}" class="${i === 0 ? 'is-on' : ''}">${t.t}</button>`).join('')}</div>
      <label class="field"><span>Você pode editar antes de enviar</span><textarea id="msgTxt">${esc(fill(TPL[0].m))}</textarea></label>
      <div class="dlg__acts"><span class="demo-note">Abre no WhatsApp da loja. Sem custo.</span><button class="btn btn--wa" id="sendWa" type="button">${I.wa}Abrir no WhatsApp</button></div>
    </div>`;
    dlg.showModal();
    $('[data-close]', dlg).onclick = () => dlg.close();
    $$('[data-tpl]', dlg).forEach((t) => t.onclick = () => { $$('[data-tpl]', dlg).forEach((x) => x.classList.toggle('is-on', x === t)); $('#msgTxt', dlg).value = fill(TPL[t.dataset.tpl].m); });
    $('#sendWa', dlg).onclick = () => {
      window.open(`https://wa.me/55${digits(c.fone)}?text=${encodeURIComponent($('#msgTxt', dlg).value)}`, '_blank', 'noopener');
      const sent = CDP.get('enviados', {}); sent[digits(c.fone)] = Date.now(); CDP.set('enviados', sent);
      dlg.close(); renderAus(); toast('Mensagem aberta no WhatsApp');
    };
  });
  $('#msgDlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  /* ---------------- AJUSTES ---------------- */
  function renderCfg() {
    const c = CDP.config(), f = $('#cfgForm');
    f.status.value = c.status; f.aceiteMin.value = String(c.aceiteMin); f.taxa.value = c.taxa;
    renderEnts();
  }
  /* entregadores cadastrados (o primeiro da lista recebe as entregas) */
  const ents = () => CDP.entregadores();
  const saveEnts = (l) => CDP.saveEntregadores(l);
  function renderEnts() {
    const l = ents();
    $('#entList').innerHTML = l.map((e) => `<div class="ent">
      <span class="ent__av">${esc(e.nome.trim()[0] || '?').toUpperCase()}</span>
      <div><b>${esc(e.nome)}</b><small>${e.fone ? esc(e.fone) : 'Sem WhatsApp'} · ${((n) => n === 1 ? '1 corrida' : n + ' corridas')(CDP.corridas(e).length)}</small></div>
      <button type="button" class="btn btn--ghost btn--sm" data-del-ent="${e.id}">Remover</button>
    </div>`).join('');
  }
  const maskFone = (v) => { const d = digits(v).slice(0, 11); if (d.length <= 2) return d.length ? `(${d}` : ''; if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`; return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`; };
  $('#addEnt').addEventListener('click', () => {
    const dlg = $('#entDlg');
    dlg.innerHTML = `<form class="dlg__in" id="entForm" novalidate>
      <div class="dlg__head"><h2>Cadastrar entregador</h2><button type="button" class="x" data-close>${I.x}</button></div>
      <label class="field"><span>Nome</span><input name="nome" placeholder="Ex.: João" autocomplete="off"></label>
      <label class="field"><span>WhatsApp <small class="muted">(opcional)</small></span><input name="fone" inputmode="tel" placeholder="(98) 9 0000-0000"></label>
      <label class="field"><span>Senha de acesso <small class="muted">(4 números)</small></span><input name="senha" inputmode="numeric" maxlength="4" placeholder="Ex.: 1234" autocomplete="off"><small class="field__err"></small></label>
      <p class="demo-note" style="margin:-4px 0 12px">O entregador usa o nome e essa senha para entrar na área dele.</p>
      <div class="dlg__acts"><span></span><button class="btn btn--main" type="submit">Cadastrar</button></div>
    </form>`;
    dlg.showModal();
    const f = $('#entForm', dlg);
    f.nome.focus();
    f.fone.addEventListener('input', () => { f.fone.value = maskFone(f.fone.value); });
    $('[data-close]', dlg).onclick = () => dlg.close();
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const nome = f.nome.value.trim();
      if (nome.length < 2) { f.nome.closest('.field').classList.add('is-bad'); f.nome.focus(); return; }
      const senha = digits(f.senha.value);
      if (senha.length !== 4) { const fl = f.senha.closest('.field'); fl.classList.add('is-bad'); $('.field__err', fl).textContent = 'Use 4 números.'; f.senha.focus(); return; }
      saveEnts([...ents(), { id: 'e' + Date.now(), nome, fone: f.fone.value.trim(), senha }]);
      dlg.close(); renderEnts(); toast(`${nome} cadastrado`);
    });
  });
  $('#entDlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  $('#entList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del-ent]');
    if (!b) return;
    const l = ents();
    if (l.length === 1) { toast('Precisa ter pelo menos um entregador'); return; }
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Confirmar'; return; }
    const quem = l.find((x) => x.id === b.dataset.delEnt);
    saveEnts(l.filter((x) => x.id !== b.dataset.delEnt)); renderEnts(); toast(`${quem ? quem.nome : 'Entregador'} removido`);
  });
  $('#cfgForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    CDP.saveConfig({ ...CDP.config(), status: f.status.value, aceiteMin: Number(f.aceiteMin.value), taxa: Number(f.taxa.value) || 0 });
    renderStore(); toast('Ajustes salvos');
  });
  $('#resetDemo').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toque de novo para confirmar'; return; }
    CDP.saveOrders(CDP.orders().filter((o) => o.exemplo)); CDP.set('pos', {});
    b.dataset.sure = ''; b.textContent = 'Limpar pedidos da demonstração'; toast('Pedidos da demonstração apagados');
  });

  /* ---------------- tudo atualiza na hora quando o cliente ou o entregador mudam algo ---------------- */
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith(CDP.PREFIX)) return;
    const k = e.key.slice(CDP.PREFIX.length);
    if (k === 'orders') {
      const novos = activeOrders().filter((o) => o.status === 'recebido');
      const chegou = novos.some((o) => !knownNew.has(o.n));
      knownNew = new Set(novos.map((o) => o.n));
      if (chegou) { beep(); toast('🔔 Novo pedido chegou!'); }
      if (view === 'pedidos') renderBoard();
      if (view === 'faturamento') renderFat();
      if (view === 'ausentes') renderAus();
    }
    if (k === 'menu' && view === 'cardapio') renderMenu();
  });

  renderStore(); setInterval(renderStore, 60000);
  show('pedidos');
})();
