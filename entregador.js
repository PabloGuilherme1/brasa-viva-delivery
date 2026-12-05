(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const brl = (n) => (n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const fmtDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km');
  const LOJA = CDP.LOJA;
  const MOTO = '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M8.5 17h6l2.5-6h-3.5M14 7h2.5l2 10M5.5 17l3-6h5"/></svg>';
  const SETA = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 35 35 20 27 5 35z"/></svg>';
  let toastT;
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2200); };
  const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
  const rumo = (a, b) => { const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat)); const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng)); return (deg(Math.atan2(y, x)) + 360) % 360; };
  const girar = (de, para, t) => { let d = ((para - de + 540) % 360) - 180; return (de + d * t + 360) % 360; };

  /* ---------------- login ---------------- */
  let eu = null, nome = 'Entregador';
  function entrar(e) {
    eu = e; nome = e.nome;
    CDP.set('entLogado', e.id);
    $('#hello').textContent = `Olá, ${nome.split(' ')[0]}`;
    $('#login').hidden = true;
    document.body.classList.remove('is-locked');
    setTimeout(() => { map.resize(); ultimaChave = null; render(); if (aba === 'historico') renderHist(); }, 60);
  }
  function telaLogin() {
    const l = CDP.entregadores();
    $('#loginEnt').innerHTML = l.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('');
    $('#login').hidden = false;
    document.body.classList.add('is-locked');
  }
  $('#loginForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = ev.target, e = CDP.entregadores().find((x) => x.id === f.ent.value);
    const fl = f.senha.closest('.field');
    if (!e || digits(f.senha.value) !== String(e.senha || '1234')) {
      fl.classList.add('is-bad'); $('.field__err', fl).textContent = 'Senha errada. Confira com a loja.'; f.senha.value = ''; f.senha.focus(); return;
    }
    fl.classList.remove('is-bad'); $('.field__err', fl).textContent = ''; f.senha.value = '';
    entrar(e); toast(`Bem-vindo, ${e.nome.split(' ')[0]}!`);
  });
  $('#loginForm').senha.addEventListener('input', (ev) => { ev.target.closest('.field').classList.remove('is-bad'); });
  $('#sair').addEventListener('click', () => { stopNav(true); CDP.del('entLogado'); eu = null; abaAtual('entregas'); telaLogin(); });

  /* ---------------- mapa (vetorial: dá pra inclinar e girar igual app de navegação) ---------------- */
  const map = new maplibregl.Map({
    container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
    center: [LOJA.lng, LOJA.lat], zoom: 15, attributionControl: { compact: true }, maxPitch: 70,
  });
 
  let mapPronto = false;
  const pronto = new Promise((ok) => map.on('load', () => { mapPronto = true; ok(); }));
  pronto.then(() => {
    const vazio = { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } };
    map.addSource('rota', { type: 'geojson', data: vazio });
    const larg = (a, b) => ['interpolate', ['linear'], ['zoom'], 12, a, 18, b];
    map.addLayer({ id: 'rota-borda', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1c4f8c', 'line-width': larg(7, 20) } });
    map.addLayer({ id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3d93e8', 'line-width': larg(4.5, 14) } });
    ultimaChave = null; render();
  });

  const elMk = (cls, html) => { const d = document.createElement('div'); d.className = 'mkw'; d.innerHTML = `<span class="mk ${cls}">${html}</span>`; return d; };
  new maplibregl.Marker({ element: elMk('mk--loja', '<img src="img/logo.png" alt="Brasa Viva">') }).setLngLat([LOJA.lng, LOJA.lat]).addTo(map);

  // posição do entregador: GPS real quando está perto da loja; na apresentação começa na loja
  let me = { lat: LOJA.lat, lng: LOJA.lng }, rumoAtual = 0, veloc = 0;
  const meEl = elMk('mk--me', MOTO + SETA);
  const meMarker = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([me.lng, me.lat]).addTo(map);
  // demonstração: sem entrega em andamento, a moto fica parada na loja (onde ela pega o próximo pedido)
  const voltarPraLoja = () => { if (!$('#simul').checked || nav) return; me = { lat: LOJA.lat, lng: LOJA.lng }; rumoAtual = 0; veloc = 0; moverMoto(); };
  const moverMoto = () => { meMarker.setLngLat([me.lng, me.lat]); meMarker.setRotation(nav ? rumoAtual : 0); };
  if (navigator.geolocation) {
    let ant = null;
    navigator.geolocation.watchPosition((p) => {
      const real = { lat: p.coords.latitude, lng: p.coords.longitude };
      if (CDP.dist(real, LOJA) > 30000 || $('#simul').checked) return;
      if (ant && CDP.dist(ant, real) > 3) rumoAtual = isFinite(p.coords.heading) && p.coords.heading !== null ? p.coords.heading : rumo(ant, real);
      veloc = p.coords.speed || (ant ? CDP.dist(ant, real) : 0);
      ant = real; me = real; moverMoto();
      if (nav) { nav.along = projetar(me).along; aposMover(900); }
    }, () => {}, { enableHighAccuracy: true, maximumAge: 2000 });
  }

  /* ---------------- entregas ---------------- */
  const markers = new Map();
  let ordem = [], selected = null, nav = null, ultimaChave = null, aba = 'entregas', periodo = 'hoje';
  const minhas = () => CDP.orders().filter((o) => o.status === 'rota' && o.mode === 'entrega');

  // melhor ordem das entregas: sempre a mais próxima do ponto anterior, começando de onde o entregador está
  function otimizar(list) {
    const rest = [...list], out = [];
    let cur = me;
    while (rest.length) {
      rest.sort((a, b) => CDP.dist(cur, a.cliente) - CDP.dist(cur, b.cliente));
      const nx = rest.shift(); out.push(nx); cur = nx.cliente;
    }
    return out;
  }
  const waLink = (o) => `https://wa.me/55${digits(o.cliente.fone)}?text=${encodeURIComponent(`Olá, ${o.cliente.nome.split(' ')[0]}! Sou o ${nome}, entregador do Brasa Viva. Estou a caminho com seu pedido #${o.n}. Pode me mandar sua localização?`)}`;
  function render() {
    ordem = otimizar(minhas());
    $('#count').textContent = ordem.length ? `· ${ordem.length} na rota` : '';
    // marcadores numerados
    markers.forEach((m, n) => { if (!ordem.find((o) => o.n === n)) { m.remove(); markers.delete(n); } });
    ordem.forEach((o, i) => {
      const ll = [o.cliente.lng || LOJA.lng, o.cliente.lat || LOJA.lat];
      let m = markers.get(o.n);
      if (!m) {
        const el = elMk('mk--n', '');
        el.addEventListener('click', () => select(o.n, true));
        m = new maplibregl.Marker({ element: el }).setLngLat(ll).setPopup(new maplibregl.Popup({ offset: 20, closeButton: false, maxWidth: '260px' })).addTo(map);
        markers.set(o.n, m);
      }
      const sp = m.getElement().firstChild;
      sp.textContent = i + 1;
      sp.classList.toggle('is-on', selected === o.n);
      m.getElement().style.display = nav && nav.n !== o.n ? 'none' : '';
      m.getPopup().setHTML(`<div class="pop"><b>${i + 1}. ${esc(o.cliente.nome)}</b>${esc(o.cliente.rua)}, ${esc(o.cliente.numero)} · ${esc(o.cliente.bairro)}${o.cliente.ref ? `<br><span class="muted">Ref.: ${esc(o.cliente.ref)}</span>` : ''}<button class="btn btn--main btn--sm" data-route="${o.n}">Seguir rota</button></div>`);
    });
    // lista
    $('#list').innerHTML = ordem.length ? ordem.map((o, i) => {
      const c = o.cliente;
      const d = CDP.dist(me, c);
      return `<article class="dc ${selected === o.n ? 'is-on' : ''}" data-sel="${o.n}">
        <div class="dc__top"><span class="dc__n">${i + 1}</span><div><b>${esc(c.nome)}</b><div class="dc__addr">${esc(c.rua)}, nº ${esc(c.numero)} · ${esc(c.bairro)}</div>${c.ref ? `<div class="dc__ref">Ref.: ${esc(c.ref)}</div>` : ''}</div></div>
        <div class="dc__meta"><span class="chip">Pedido #${o.n}</span><span class="chip chip--ok">Pago · ${esc(o.metodo)}</span><span class="chip">${fmtDist(d)} daqui</span>${o.lines.some((l) => l.note) ? `<span class="chip chip--warn">Tem observação</span>` : ''}</div>
        <div class="dc__acts">
          <button class="btn btn--main" data-route="${o.n}">Seguir rota</button>
          <a class="btn btn--ghost btn--sm" href="${waLink(o)}" target="_blank" rel="noopener">Pedir localização no WhatsApp</a>
          <button class="btn btn--ghost btn--sm" data-done="${o.n}">Marcar entregue</button>
        </div>
      </article>`;
    }).join('') : `<div class="en__empty"><b>Nenhuma entrega agora</b>Quando a loja marcar “Pedido saiu pra entrega”, o pedido aparece aqui e no mapa.</div>`;
    const chave = ordem.map((o) => o.n).join(',');
    if (chave !== ultimaChave) { ultimaChave = chave; enquadrar(); }
  }
  // visão geral: mapa reto, enquadrando o entregador e as entregas
  function enquadrar() {
    if (nav) return;
    map.resize();
    const el = map.getContainer();
    if (!el.clientWidth || !el.clientHeight) return;
    if (ordem.length) {
      const b = new maplibregl.LngLatBounds([me.lng, me.lat], [me.lng, me.lat]);
      ordem.forEach((o) => b.extend([o.cliente.lng, o.cliente.lat]));
      map.fitBounds(b, { padding: 60, maxZoom: 16, bearing: 0, pitch: 0, duration: 0 });
    } else map.jumpTo({ center: [me.lng, me.lat], zoom: 15, bearing: 0, pitch: 0 });
  }
  if (window.ResizeObserver) new ResizeObserver(() => { map.resize(); if (!nav) enquadrar(); }).observe(map.getContainer());
  function select(n, fromMap) {
    selected = n;
    render();
    const el = document.querySelector(`[data-sel="${n}"]`);
    if (el && fromMap) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------------- navegação curva a curva (dentro do site, sem sair pro Waze) ---------------- */
  async function rota(from, to) {
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      const rt = j.routes && j.routes[0];
      if (rt) {
        const pts = rt.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
        const steps = rt.legs[0].steps.map((s) => ({ type: s.maneuver.type, mod: s.maneuver.modifier || '', exit: s.maneuver.exit, name: s.name || s.ref || '', loc: { lng: s.maneuver.location[0], lat: s.maneuver.location[1] } }));
        return { pts, steps, s: rt.duration };
      }
    } catch { /* sem internet ou serviço fora: usa linha reta */ }
    return { pts: [from, to], steps: [{ type: 'depart', mod: '', name: '', loc: from }, { type: 'arrive', mod: '', name: '', loc: to }], s: CDP.dist(from, to) / 7, reta: true };
  }
  // distâncias acumuladas na rota e em que ponto da linha cada curva acontece
  function preparar(r) {
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + CDP.dist(r.pts[i - 1], r.pts[i]));
    let k = 0;
    r.steps.forEach((s) => {
      let best = k, bd = Infinity;
      for (let i = k; i < r.pts.length; i++) { const d = CDP.dist(r.pts[i], s.loc); if (d < bd) { bd = d; best = i; } if (d > bd + 300) break; }
      s.at = cum[best]; k = best;
    });
    return { ...r, cum, total: cum[cum.length - 1] || 1 };
  }
  // ponto da rota a X metros do começo (e o rumo daquele trecho)
  function pontoEm(along) {
    const { pts, cum } = nav;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < along) i++;
    const a = pts[i - 1], b = pts[i], seg = (cum[i] - cum[i - 1]) || 1, t = Math.max(0, Math.min(1, (along - cum[i - 1]) / seg));
    return { p: { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }, rumo: rumo(a, b), i };
  }
  // com GPS de verdade: acha em que parte da rota o entregador está
  function projetar(p) {
    const { pts, cum } = nav;
    let best = { d: Infinity, along: nav.along || 0 };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const ax = (b.lng - a.lng) * Math.cos(rad(a.lat)), ay = b.lat - a.lat, px = (p.lng - a.lng) * Math.cos(rad(a.lat)), py = p.lat - a.lat;
      const t = Math.max(0, Math.min(1, (px * ax + py * ay) / ((ax * ax + ay * ay) || 1e-12)));
      const q = { lat: a.lat + ay * t, lng: a.lng + (b.lng - a.lng) * t }, d = CDP.dist(p, q);
      if (d < best.d) best = { d, along: cum[i - 1] + (cum[i] - cum[i - 1]) * t };
    }
    return best;
  }

  // textos das manobras, do jeito que se fala
  const lado = (m) => (m.includes('right') ? 'direita' : 'esquerda');
  function acao(s) {
    const t = s.type, m = s.mod;
    if (t === 'arrive') return 'Você chegou ao destino';
    if (t === 'depart') return 'Siga';
    if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn' || t === 'exit roundabout' || t === 'exit rotary') return s.exit ? `Na rotatória, pegue a ${s.exit}ª saída` : 'Entre na rotatória';
    if (t === 'fork') return `Mantenha-se à ${lado(m)}`;
    if (t === 'merge') return 'Entre';
    if (t === 'on ramp') return 'Pegue o acesso';
    if (t === 'off ramp') return 'Pegue a saída';
    if (m === 'uturn') return 'Faça o retorno';
    if (m === 'sharp right' || m === 'sharp left') return `Vire acentuadamente à ${lado(m)}`;
    if (m === 'right' || m === 'left') return `Vire à ${lado(m)}`;
    if (m === 'slight right' || m === 'slight left') return `Mantenha-se à ${lado(m)}`;
    return 'Continue em frente';
  }
  const ICONES = {
    straight: '<path d="M12 21V4M6 10l6-6 6 6"/>',
    right: '<path d="M7 21v-8a4 4 0 0 1 4-4h8M15 5l4 4-4 4"/>',
    left: '<path d="M17 21v-8a4 4 0 0 0-4-4H5M9 5 5 9l4 4"/>',
    'slight right': '<path d="M9 21v-7l7-8M11 6h5v5"/>',
    'slight left': '<path d="M15 21v-7L8 6M13 6H8v5"/>',
    uturn: '<path d="M8 21V10a4 4 0 0 1 8 0v5M12 12l4 4 4-4"/>',
    roundabout: '<circle cx="12" cy="10" r="4"/><path d="M12 14v7M16 10h4M17 6l3 4-3 4"/>',
    arrive: '<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>',
  };
  function icone(s) {
    const t = s.type, m = s.mod;
    let k = 'straight';
    if (t === 'arrive') k = 'arrive';
    else if (t.includes('roundabout') || t.includes('rotary')) k = 'roundabout';
    else if (m === 'uturn') k = 'uturn';
    else if (m === 'right' || m === 'sharp right') k = 'right';
    else if (m === 'left' || m === 'sharp left') k = 'left';
    else if (m === 'slight right' || m === 'slight left') k = m;
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`;
  }

  let simTimer = null, simReserva = null, wake = null, seguindo = true, zoomNav = 17.4, ultimaFaixa = 0, lastPub = 0;
  async function seguir(n) {
    const o = CDP.order(n);
    if (!o) return;
    stopNav(true);
    selected = n;
    nav = { n, o, pts: [], cum: [0], steps: [], along: 0, total: 1, arrived: false, carregando: true };
    document.querySelector('.en').classList.add('en--nav');
    $('#navBar').hidden = false; $('#navBottom').hidden = false; $('#nvSpeed').hidden = false; $('#nvArrive').hidden = true;
    $('#nvDist').textContent = 'Calculando rota…'; $('#nvAct').textContent = ''; $('#nvRua').textContent = ''; $('#nvThen').hidden = true; $('#nvIc').innerHTML = '';
    $('#nvTo').textContent = `${o.cliente.nome.split(' ')[0]} · ${o.cliente.rua}, ${o.cliente.numero}`;
    $('#nvWa').href = waLink(o);
    render();
    await pronto;
    const r = await rota(me, o.cliente);
    if (!nav || nav.n !== n) return;
    Object.assign(nav, preparar(r), { carregando: false, dur: r.s });
    if (r.reta) toast('Sem conexão com o serviço de rotas: mostrando linha reta');
    rumoAtual = nav.pts.length > 1 ? rumo(nav.pts[0], nav.pts[1]) : 0;
    seguindo = true; $('#nvRecenter').hidden = true;
    map.resize();
    // a câmera desce, inclina e gira para a direção da rua
    map.easeTo({ ...camera(), duration: 1400 });
    try { wake = await navigator.wakeLock.request('screen'); } catch { /* sem suporte */ }
    aposMover(0, true);
    if ($('#simul').checked) setTimeout(() => { if (nav && nav.n === n) simular(); }, 1500);
  }
  // a moto fica na parte de baixo da tela, olhando pra frente (igual app de navegação)
  function camera() {
    const h = map.getContainer().clientHeight, baixo = $('#navBottom').offsetHeight || 120;
    return { center: [me.lng, me.lat], zoom: zoomNav, bearing: rumoAtual, pitch: 60, padding: { top: Math.round(h * 0.42), bottom: baixo, left: 0, right: 0 } };
  }
  // demonstração: a moto anda sozinha pela rota, acelerando e freando nas curvas (na versão final, segue o GPS do celular)
  function simular() {
    cancelAnimationFrame(simTimer); clearInterval(simReserva);
    let ultimo = performance.now(), vel = 0;
    const vmax = 15; // m/s ≈ 54 km/h (um pouco rápido pra caber na apresentação)
    const avancar = (dt) => {
      if (!nav || nav.arrived || !$('#simul').checked) { clearInterval(simReserva); return false; }
      const prox = proxManobra();
      const alvo = prox && prox.dist < 45 && prox.s.type !== 'arrive' ? vmax * 0.45 : (nav.total - nav.along < 60 ? 6 : vmax);
      vel += Math.max(-6 * dt, Math.min(3.5 * dt, alvo - vel));
      nav.along = Math.min(nav.total, nav.along + vel * dt);
      const pt = pontoEm(nav.along);
      me = pt.p; veloc = vel;
      rumoAtual = girar(rumoAtual, pt.rumo, Math.min(1, dt * 3));
      aposMover(0);
      return true;
    };
    const passo = (t) => {
      const dt = Math.min(0.1, (t - ultimo) / 1000); ultimo = t;
      if (avancar(dt)) simTimer = requestAnimationFrame(passo);
    };
    simTimer = requestAnimationFrame(passo);
    // se a aba ficar em segundo plano (o navegador pausa a animação), a moto continua andando pro cliente acompanhar
    simReserva = setInterval(() => { const t = performance.now(); if (t - ultimo > 450) { const dt = Math.min(1, (t - ultimo) / 1000); ultimo = t; avancar(dt); } }, 500);
  }
  function proxManobra() {
    if (!nav || !nav.steps.length) return null;
    const lista = nav.steps.filter((s) => s.type !== 'depart' && s.at > nav.along + 4);
    if (!lista.length) return null;
    return { s: lista[0], dist: lista[0].at - nav.along, depois: lista[1] || null };
  }
  // tudo que acontece quando a moto anda: câmera, faixa de instrução, tempo, posição pro cliente
  function aposMover(dur, forcar) {
    if (!nav || nav.carregando) return;
    moverMoto();
    const prox = proxManobra();
    const perto = prox && prox.dist < 140;
    zoomNav += ((perto ? 17.9 : 17.3) - zoomNav) * 0.05;
    if (seguindo) {
      if (dur) map.easeTo({ ...camera(), duration: dur, easing: (x) => x });
      else map.jumpTo(camera());
    }
    const agora = performance.now();
    if (!nav.arrived && (forcar || agora - ultimaFaixa > 250)) {
      ultimaFaixa = agora;
      const resta = Math.max(0, nav.total - nav.along);
      // linha só do que falta
      const pt = pontoEm(nav.along);
      if (mapPronto) map.getSource('rota').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [[me.lng, me.lat], ...nav.pts.slice(pt.i).map((p) => [p.lng, p.lat])] } });
      // instrução
      if (prox) {
        $('#nvIc').innerHTML = icone(prox.s);
        $('#nvDist').textContent = prox.s.type === 'arrive' ? fmtDist(prox.dist) : fmtDist(prox.dist);
        $('#nvAct').textContent = prox.s.type === 'arrive' ? 'Destino' : acao(prox.s) + (prox.s.name ? ' na' : '');
        $('#nvRua').textContent = prox.s.type === 'arrive' ? `${nav.o.cliente.rua}, ${nav.o.cliente.numero}` : (prox.s.name || '');
        const d = prox.depois;
        $('#nvThen').hidden = !d || prox.dist > 300;
        if (d) { $('#nvThenIc').innerHTML = icone(d); $('#nvThenTxt').textContent = d.type === 'arrive' ? 'destino' : (d.name || acao(d).toLowerCase()); }
      }
      // tempo e distância
      const seg = Math.max(30, (nav.dur || resta / 7) * (resta / nav.total));
      const chega = new Date(Date.now() + seg * 1000);
      $('#nvEta').textContent = chega.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      $('#nvLeft').textContent = `${Math.max(1, Math.round(seg / 60))} min • ${fmtDist(resta)}`;
      $('#nvSpeed').firstElementChild.textContent = Math.round(veloc * 3.6);
      // chegou
      if (!nav.arrived && (resta < 20 || CDP.dist(me, nav.o.cliente) < 30)) chegou();
    }
    // manda a posição pro cliente acompanhar (a cada ~1 s)
    if (Date.now() - lastPub > 900) { CDP.setPos(nav.n, me); lastPub = Date.now(); }
  }
  function chegou() {
    nav.arrived = true; veloc = 0;
    cancelAnimationFrame(simTimer); clearInterval(simReserva);
    $('#nvIc').innerHTML = icone({ type: 'arrive' });
    $('#nvDist').textContent = 'Você chegou!';
    $('#nvAct').textContent = 'Entregue o pedido para';
    $('#nvRua').textContent = nav.o.cliente.nome;
    $('#nvThen').hidden = true;
    $('#nvSpeed').hidden = true;
    $('#nvLeft').textContent = 'No endereço do cliente';
    $('#nvArriveTo').textContent = `${nav.o.cliente.rua}, nº ${nav.o.cliente.numero} · Pedido #${nav.n}`;
    $('#nvArrive').hidden = false;
    $('#navBottom').classList.add('is-arrived');
    CDP.setPos(nav.n, me);
    toast('Você chegou no endereço do cliente');
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  }
  function stopNav(silent) {
    cancelAnimationFrame(simTimer); clearInterval(simReserva);
    if (wake) { wake.release().catch(() => {}); wake = null; }
    const estava = !!nav;
    nav = null;
    document.querySelector('.en').classList.remove('en--nav');
    $('#navBar').hidden = true; $('#navBottom').hidden = true; $('#nvSpeed').hidden = true; $('#nvRecenter').hidden = true;
    $('#navBottom').classList.remove('is-arrived');
    if (mapPronto) map.getSource('rota').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [] } });
    moverMoto();
    if (estava) setTimeout(() => { map.resize(); ultimaChave = null; render(); }, 30);
    else if (!silent) render();
  }
  function entregue(n) {
    CDP.setStatus(n, 'entregue', eu ? { entregador: eu.nome, entregadorId: eu.id } : {});
    const pos = CDP.positions(); delete pos[n]; CDP.set('pos', pos);
    if (nav && nav.n === n) stopNav(true);
    selected = null;
    toast(`Pedido #${n} entregue ✓`);
    render();
    const prox = minhas()[0];
    if (!prox) { voltarPraLoja(); ultimaChave = null; render(); }
    if (prox) setTimeout(() => toast(`Próxima entrega: ${prox.cliente.nome.split(' ')[0]} · ${prox.cliente.bairro}`), 2300);
  }

  // se o entregador mexer no mapa durante a rota, a câmera para de seguir até ele tocar em "Centralizar"
  map.on('dragstart', () => { if (nav) { seguindo = false; $('#nvRecenter').hidden = false; } });
  $('#nvRecenter').addEventListener('click', () => { seguindo = true; $('#nvRecenter').hidden = true; map.easeTo({ ...camera(), duration: 700 }); });
  $('#stopNav').addEventListener('click', () => stopNav());
  $('#nvDone').addEventListener('click', () => { if (nav) entregue(nav.n); });

  document.addEventListener('click', (e) => {
    const r = e.target.closest('[data-route]');
    if (r) { e.stopPropagation(); markers.forEach((m) => m.getPopup() && m.getPopup().remove()); seguir(r.dataset.route); return; }
    const d = e.target.closest('[data-done]');
    if (d) { e.stopPropagation(); entregue(d.dataset.done); return; }
    const s = e.target.closest('[data-sel]');
    if (s && !e.target.closest('a')) { const o = CDP.order(s.dataset.sel); if (o) { select(o.n); map.easeTo({ center: [o.cliente.lng, o.cliente.lat], zoom: 16, duration: 600 }); } }
  });
  $('#recenter').addEventListener('click', () => map.easeTo({ center: [me.lng, me.lat], zoom: 16, bearing: 0, pitch: 0, duration: 600 }));
  $('#simul').addEventListener('change', (e) => { if (e.target.checked && nav && !nav.arrived) simular(); else { cancelAnimationFrame(simTimer); clearInterval(simReserva); } });

  /* ---------------- abas: entregas | histórico de corridas ---------------- */
  function abaAtual(t) {
    aba = t;
    document.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
    $('#tabEntregas').hidden = t !== 'entregas';
    $('#tabHist').hidden = t !== 'historico';
    document.querySelector('.en').classList.toggle('en--hist', t === 'historico');
    if (t === 'historico') renderHist(); else setTimeout(() => { map.resize(); enquadrar(); }, 60);
  }
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => abaAtual(b.dataset.tab)));
  const dia0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  function renderHist() {
    if (!eu) return;
    const todas = CDP.corridas(eu).map((o) => ({ ...o, quando: new Date((o.times && o.times.entregue) || o.at) })).sort((a, b) => b.quando - a.quando);
    const hoje = dia0(new Date()), ini = { hoje, '7dias': new Date(hoje.getTime() - 6 * 864e5), mes: new Date(hoje.getFullYear(), hoje.getMonth(), 1), tudo: new Date(0) };
    const soma = (l) => l.reduce((a, o) => a + (o.taxa || 0), 0);
    const lista = todas.filter((o) => o.quando >= ini[periodo]);
    const nomes = { hoje: 'Hoje', '7dias': '7 dias', mes: 'Este mês', tudo: 'Tudo' };
    let ultimoDia = '';
    const fmtDia = (d) => { const k = dia0(d).getTime(); if (k === hoje.getTime()) return 'Hoje'; if (k === hoje.getTime() - 864e5) return 'Ontem'; return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); };
    $('#tabHist').innerHTML = `
      <div class="hi__per" role="group" aria-label="Período">${Object.keys(nomes).map((p) => `<button type="button" data-per="${p}" class="${p === periodo ? 'is-on' : ''}">${nomes[p]}</button>`).join('')}</div>
      <div class="hi__kpis">
        <div><small>Corridas</small><b>${lista.length}</b></div>
        <div><small>Taxas de entrega</small><b>${brl(soma(lista))}</b></div>
        <div><small>Média por corrida</small><b>${brl(lista.length ? soma(lista) / lista.length : 0)}</b></div>
      </div>
      ${lista.length ? lista.map((o) => {
        const d = fmtDia(o.quando), cab = d !== ultimoDia ? `<h3 class="hi__dia">${d}</h3>` : ''; ultimoDia = d;
        return `${cab}<article class="hi__c">
          <span class="hi__ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17l9-10"/></svg></span>
          <div><b>${esc(o.cliente.nome)}</b><small>${esc(o.cliente.rua)}, nº ${esc(o.cliente.numero)} · ${esc(o.cliente.bairro)}</small><small>Pedido #${o.n} · entregue às ${o.quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></div>
          <span class="hi__v">${brl(o.taxa || 0)}</span>
        </article>`;
      }).join('') : `<div class="en__empty"><b>Nenhuma corrida ${periodo === 'hoje' ? 'hoje' : 'nesse período'}</b>Quando você marcar um pedido como entregue, ele aparece aqui.</div>`}`;
  }
  $('#tabHist').addEventListener('click', (e) => { const b = e.target.closest('[data-per]'); if (b) { periodo = b.dataset.per; renderHist(); } });

  // quando a loja manda um pedido pra rua, ele aparece aqui na hora
  window.addEventListener('storage', (e) => {
    if (e.key === CDP.PREFIX + 'orders') {
      const antes = new Set(ordem.map((o) => o.n));
      if (nav && !minhas().find((o) => o.n === nav.n)) stopNav(true);
      if (minhas().some((o) => !antes.has(o.n)) && !nav) { voltarPraLoja(); ultimaChave = null; }
      render();
      if (ordem.some((o) => !antes.has(o.n))) { toast('Nova entrega na sua lista!'); if (navigator.vibrate) navigator.vibrate(200); }
      if (aba === 'historico') renderHist();
    }
    if (e.key === CDP.PREFIX + 'entregadores' && !eu) telaLogin();
  });
  render();
  { const id = CDP.get('entLogado', null), e = id && CDP.entregadores().find((x) => x.id === id); if (e) entrar(e); else telaLogin(); }
})();
