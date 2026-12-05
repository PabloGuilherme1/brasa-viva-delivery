/* Login do cliente: número do WhatsApp + código de 6 números (sem senha, sem e-mail).
   Na demonstração o código aparece numa notificação simulada do WhatsApp no topo da tela.
   Na versão real o servidor gera o código e manda pela API oficial do WhatsApp (mensagem de autenticação). */
window.Conta = (() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const mask = (v) => {
    const d = digits(v).slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  };
  const WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.8A8 8 0 1 1 8 19.1z"/><path d="M9 9.5c.3 2 2.3 4.1 4.5 4.6l1.2-1.1 1.8.9c-.3 1.2-1.3 1.8-2.5 1.6-3-.5-5.6-3.1-6-6-.2-1.2.4-2.2 1.6-2.5l.9 1.8z"/></svg>';
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const USER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';

  const get = () => CDP.get('conta', null);
  const contas = () => CDP.get('contas', {});
  const avisar = () => document.dispatchEvent(new CustomEvent('cdp:conta', { detail: get() }));

  /* ---------- botão do topo ---------- */
  function renderTopo() {
    const c = get(), b = $('#btnConta');
    if (!b) return;
    // "Meus pedidos" só aparece depois que a pessoa entra
    const mp = $('#btnPedidos'); if (mp) mp.hidden = !c;
    b.classList.toggle('is-in', !!c);
    b.innerHTML = c ? `<span class="conta__av">${esc(c.nome.trim()[0] || '?').toUpperCase()}</span><span class="conta__nm">${esc(c.nome.split(' ')[0])}</span>` : `${USER}<span class="conta__nm">Entrar</span>`;
    b.setAttribute('aria-label', c ? `Conta de ${c.nome}` : 'Entrar com o WhatsApp');
  }

  /* ---------- janela de login ---------- */
  let dlg, estado = null, depois = null, reenvioT = null, notifT = null;
  function montar() {
    dlg = document.createElement('dialog');
    dlg.className = 'sheet lg';
    dlg.id = 'loginSheet';
    dlg.setAttribute('aria-label', 'Entrar');
    document.body.appendChild(dlg);
    // tocar fora fecha só na primeira tela (na tela do código, fechar sem querer faria perder o código)
    dlg.addEventListener('click', (e) => { if (e.target.closest('[data-lgclose]') || (e.target === dlg && estado && estado.passo === 'num')) fechar(); });
    dlg.addEventListener('cancel', (e) => { if (estado && estado.passo !== 'num') e.preventDefault(); });
    dlg.addEventListener('close', () => { clearInterval(reenvioT); });
  }
  function fechar() { if (dlg && dlg.open) dlg.close(); esconderNotif(); }

  function tela(passo) {
    estado.passo = passo;
    const fone = estado.fone ? mask(estado.fone) : '';
    let corpo = '';
    if (passo === 'num') {
      corpo = `
        <div class="lg__ic">${WA}</div>
        <h2>Entre com seu WhatsApp</h2>
        <p class="lg__sub">${esc(estado.motivo || 'Enviamos um código para confirmar que o número é seu. Sem senha, sem cadastro demorado.')}</p>
        <form id="lgNum" novalidate>
          <label class="field"><span>Seu número com DDD</span><input name="fone" inputmode="tel" autocomplete="tel" placeholder="(98) 9 0000-0000" value="${esc(fone)}"><small class="field__err"></small></label>
          <button class="btn btn--wa btn--wide" type="submit">${WA}Receber código no WhatsApp</button>
        </form>
        <p class="lg__legal">Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade do Brasa Viva.</p>`;
    } else if (passo === 'cod') {
      corpo = `
        <h2>Digite o código</h2>
        <p class="lg__sub">Enviamos um código de 6 números para o WhatsApp <b>${esc(fone)}</b>.</p>
        <form id="lgCod" novalidate>
          <label class="otp" aria-label="Código de 6 números">
            <input class="otp__real" id="lgOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*">
            ${Array.from({ length: 6 }, () => '<span class="otp__box" aria-hidden="true"></span>').join('')}
          </label>
          <small class="lg__err" id="lgErr" role="alert"></small>
          <button class="btn btn--main btn--wide" type="submit">Entrar</button>
        </form>
        <div class="lg__links"><button type="button" class="lg__link" id="lgReenviar" disabled>Reenviar código em <span id="lgSeg">30</span>s</button><button type="button" class="lg__link" id="lgTrocar">Trocar número</button></div>`;
    } else if (passo === 'nome') {
      corpo = `
        <div class="lg__ic lg__ic--ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg></div>
        <h2>Número confirmado!</h2>
        <p class="lg__sub">É sua primeira vez aqui. Como podemos te chamar?</p>
        <form id="lgNome" novalidate>
          <label class="field"><span>Seu nome</span><input name="nome" autocomplete="name" placeholder="Ex.: Maria Silva"><small class="field__err"></small></label>
          <button class="btn btn--main btn--wide" type="submit">Continuar</button>
        </form>`;
    }
    dlg.innerHTML = `<div class="sheet__inner lg__in">
      <div class="sheet__head">${passo === 'cod' ? '<button type="button" class="back" id="lgVoltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Voltar</button>' : '<span></span>'}<button class="x" data-lgclose aria-label="Fechar">${X}</button></div>
      <div class="lg__body">${corpo}</div></div>`;
    ligar(passo);
  }

  function ligar(passo) {
    if (passo === 'num') {
      const f = $('#lgNum', dlg);
      f.fone.addEventListener('input', () => { f.fone.value = mask(f.fone.value); f.fone.closest('.field').classList.remove('is-bad'); });
      setTimeout(() => f.fone.focus(), 60);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = digits(f.fone.value);
        const fl = f.fone.closest('.field');
        if (d.length !== 11 || d[2] !== '9') { fl.classList.add('is-bad'); $('.field__err', fl).textContent = 'Digite o celular com DDD, ex.: (98) 9 8510-0183.'; f.fone.focus(); return; }
        estado.fone = d;
        const b = f.querySelector('button'); b.disabled = true; b.innerHTML = `${WA}Enviando…`;
        setTimeout(() => { enviarCodigo(); tela('cod'); }, 700);
      });
    } else if (passo === 'cod') {
      // um campo de verdade (aceita digitar rápido, colar e o preenchimento automático do celular) e 6 caixinhas só de visual
      const real = $('#lgOtp', dlg);
      real.addEventListener('input', () => {
        real.value = digits(real.value).slice(0, 6);
        $('#lgErr', dlg).textContent = ''; $('.otp', dlg).classList.remove('is-bad');
        desenharOtp();
        if (real.value.length === 6) $('#lgCod', dlg).requestSubmit();
      });
      ['focus', 'blur'].forEach((ev) => real.addEventListener(ev, desenharOtp));
      setTimeout(() => real.focus(), 60);
      desenharOtp();
      $('#lgCod', dlg).addEventListener('submit', (e) => { e.preventDefault(); conferir(real.value); });
      $('#lgTrocar', dlg).onclick = () => { esconderNotif(); tela('num'); };
      $('#lgVoltar', dlg).onclick = () => { esconderNotif(); tela('num'); };
      $('#lgReenviar', dlg).onclick = () => { enviarCodigo(); contarReenvio(); real.value = ''; desenharOtp(); real.focus(); };
      contarReenvio();
    } else if (passo === 'nome') {
      const f = $('#lgNome', dlg);
      setTimeout(() => f.nome.focus(), 60);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const nome = f.nome.value.trim().replace(/\s+/g, ' ');
        if (nome.length < 2) { const fl = f.nome.closest('.field'); fl.classList.add('is-bad'); $('.field__err', fl).textContent = 'Escreva seu nome.'; return; }
        concluir(nome);
      });
    }
  }
  function desenharOtp() {
    const real = $('#lgOtp', dlg); if (!real) return;
    const v = real.value, foco = document.activeElement === real;
    $$('.otp__box', dlg).forEach((b, i) => { b.textContent = v[i] || ''; b.classList.toggle('is-cur', foco && i === Math.min(v.length, 5)); b.classList.toggle('is-full', !!v[i]); });
  }
  function preencher(v) {
    const real = $('#lgOtp', dlg); if (!real) return;
    real.value = digits(v).slice(0, 6); desenharOtp(); real.focus();
    if (real.value.length === 6) $('#lgCod', dlg).requestSubmit();
  }
  function contarReenvio() {
    clearInterval(reenvioT);
    let s = 30;
    const b = $('#lgReenviar', dlg);
    b.disabled = true; b.innerHTML = 'Reenviar código em <span id="lgSeg">30</span>s';
    reenvioT = setInterval(() => {
      s--;
      if (s <= 0) { clearInterval(reenvioT); b.disabled = false; b.textContent = 'Reenviar código'; return; }
      const el = $('#lgSeg', dlg); if (el) el.textContent = s;
    }, 1000);
  }

  // gera o código (na versão real isso acontece no servidor e vai pelo WhatsApp)
  function enviarCodigo() {
    estado.codigo = String(Math.floor(100000 + Math.random() * 900000));
    estado.expira = Date.now() + 5 * 60e3;
    estado.tentativas = 0;
    mostrarNotif(estado.codigo);
  }
  function conferir(c) {
    const err = $('#lgErr', dlg), otp = $('.otp', dlg);
    const erro = (m) => { err.textContent = m; otp.classList.remove('is-bad'); void otp.offsetWidth; otp.classList.add('is-bad'); const real = $('#lgOtp', dlg); real.value = ''; desenharOtp(); real.focus(); };
    if (c.length !== 6) { erro('Digite os 6 números do código.'); return; }
    if (Date.now() > estado.expira) { erro('Esse código expirou. Toque em "Reenviar código".'); return; }
    if (estado.tentativas >= 5) { erro('Muitas tentativas. Peça um novo código.'); return; }
    if (c !== estado.codigo) { estado.tentativas++; erro('Código incorreto. Confira no seu WhatsApp.'); return; }
    esconderNotif();
    const ja = contas()[estado.fone];
    if (ja && ja.nome) concluir(ja.nome, true); else tela('nome');
  }
  function concluir(nome, voltou) {
    const lista = contas();
    const antes = lista[estado.fone] || {};
    lista[estado.fone] = { ...antes, nome, fone: mask(estado.fone), criado: antes.criado || new Date().toISOString(), ultimoLogin: new Date().toISOString() };
    CDP.set('contas', lista);
    CDP.set('conta', { nome, fone: mask(estado.fone), digits: estado.fone });
    renderTopo(); avisar();
    const fn = depois; depois = null;
    fechar();
    toastConta(voltou ? `Bem-vindo de volta, ${nome.split(' ')[0]}!` : `Pronto, ${nome.split(' ')[0]}! Você está conectado.`);
    if (fn) setTimeout(fn, 120);
  }

  /* ---------- notificação simulada do WhatsApp (só na demonstração) ---------- */
  function mostrarNotif(codigo) {
    let n = $('#waNotif');
    if (!n) { n = document.createElement('div'); n.id = 'waNotif'; n.className = 'wa-notif'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
    n.innerHTML = `<span class="wa-notif__app">${WA}</span>
      <div class="wa-notif__txt"><small>WhatsApp · agora</small><b>Brasa Viva</b><span><strong>${codigo}</strong> é o seu código de verificação. Por segurança, não compartilhe.</span></div>
      <button type="button" class="wa-notif__copy">Usar código</button>
      <em class="wa-notif__demo">demonstração: na versão real chega no WhatsApp do cliente</em>`;
    // o "popover" do dialog fica por cima de tudo; a notificação precisa ficar acima dele
    if (n.showPopover) { try { n.setAttribute('popover', 'manual'); n.hidePopover(); n.showPopover(); } catch { /* sem suporte */ } }
    requestAnimationFrame(() => n.classList.add('is-on'));
    $('.wa-notif__copy', n).onclick = () => { if (dlg && dlg.open && estado && estado.passo === 'cod') preencher(codigo); };
    clearTimeout(notifT); // fica na tela até o código ser usado (no WhatsApp de verdade a mensagem também fica lá)
  }
  function esconderNotif() {
    const n = $('#waNotif'); if (!n) return;
    n.classList.remove('is-on'); clearTimeout(notifT);
    setTimeout(() => { if (!n.classList.contains('is-on') && n.hidePopover) { try { n.hidePopover(); } catch { /* ok */ } } }, 350);
  }
  function toastConta(m) {
    const t = $('#toast'); if (!t) return;
    t.textContent = m; t.classList.add('is-on');
    setTimeout(() => t.classList.remove('is-on'), 2200);
  }

  /* ---------- menu da conta ---------- */
  function menu() {
    const c = get(); if (!c) return;
    let m = $('#contaMenu');
    if (m) { m.remove(); return; }
    m = document.createElement('div');
    m.id = 'contaMenu'; m.className = 'conta-menu';
    m.innerHTML = `<div class="conta-menu__head"><b>${esc(c.nome)}</b><small>${esc(c.fone)}</small></div>
      <button type="button" data-cm="pedidos">Meus pedidos</button>
      <button type="button" data-cm="sair">Sair da conta</button>`;
    document.body.appendChild(m);
    const r = $('#btnConta').getBoundingClientRect();
    m.style.top = `${r.bottom + 8}px`; m.style.right = `${Math.max(12, innerWidth - r.right)}px`;
    setTimeout(() => document.addEventListener('click', function fora(e) { if (!e.target.closest('#contaMenu')) { m.remove(); document.removeEventListener('click', fora); } }), 0);
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cm]'); if (!b) return;
      m.remove();
      if (b.dataset.cm === 'pedidos') $('#btnPedidos').click();
      else sair();
    });
  }
  function sair() { CDP.del('conta'); renderTopo(); avisar(); toastConta('Você saiu da sua conta.'); }

  /* ---------- API usada pelo cardápio ---------- */
  function exigir(motivo, fn) {
    if (get()) { if (fn) fn(); return; }
    if (!dlg) montar();
    estado = { motivo, fone: '' };
    depois = fn || null;
    tela('num');
    if (!dlg.open) dlg.showModal();
  }
  // guarda o endereço da última compra na conta (pra preencher sozinho da próxima vez)
  function salvarEndereco(cliente) {
    const c = get(); if (!c) return;
    const lista = contas();
    lista[c.digits] = { ...(lista[c.digits] || {}), endereco: { rua: cliente.rua, numero: cliente.numero, bairro: cliente.bairro, ref: cliente.ref, lat: cliente.lat, lng: cliente.lng }, optin: !!cliente.optin };
    CDP.set('contas', lista);
  }
  const endereco = () => { const c = get(); return c ? (contas()[c.digits] || {}).endereco || null : null; };

  document.addEventListener('DOMContentLoaded', () => {
    renderTopo();
    const b = $('#btnConta');
    if (b) b.addEventListener('click', (e) => { e.stopPropagation(); if (get()) menu(); else exigir(null, null); });
  });
  window.addEventListener('storage', (e) => { if (e.key === CDP.PREFIX + 'conta') { renderTopo(); avisar(); } });

  return { get, exigir, sair, salvarEndereco, endereco, digits };
})();
