/* Montagem do hambúrguer, no ritmo do vídeo de referência.
   Cada ingrediente é uma imagem independente com fundo transparente.
   data-lift: quanto (em % da altura do hambúrguer montado) a base dele fica acima da posição final quando solto.
   data-sq:   quanto ele fica achatado no hambúrguer montado (1 = nada; 0.45 = bem prensado).
   1) aparecem soltos, no formato natural, e ficam flutuando;
   2) todos se juntam ao mesmo tempo, como uma sanfona (quem está mais alto desce mais);
   3) no contato, cada um é prensado e fica prensado; a onda do impacto desce do pão de cima ao de baixo;
   4) o hambúrguer pronto flutua devagar.
   As fases são disparadas no tempo certo: no Motion, uma animação nova no mesmo elemento cancela a anterior
   no momento em que é criada. Devolve em quantos segundos tudo assenta. */
window.montarHamburguer = function (stack, M, opt) {
  opt = opt || {};
  const lays = Array.prototype.slice.call(stack.querySelectorAll('[data-lift]'));
  const n = lays.length;
  const H = stack.offsetHeight;
  const start = lays.map((l) => (Number(l.dataset.lift) / 100) * H);
  const sq = lays.map((l) => Number(l.dataset.sq) || 1);
  const out = [0.23, 1, 0.32, 1];
  const t0 = opt.delay || 0.2;
  const later = (s, fn) => setTimeout(fn, s * 1000);

  // enquanto estão soltos, a "câmera" fica afastada (conjunto menor e mais baixo) pra caber tudo;
  // ao montar, aproxima e o hambúrguer fica grande no centro
  const host = stack.parentElement;
  const hostH = host.clientHeight;
  const exTop = Math.min.apply(null, start.map((s, i) => s - lays[i].offsetHeight * (1 / sq[i] - 1) + lays[i].offsetTop));
  const span = H - exTop;
  const s0 = Math.min(1, (hostH * 0.9) / span);
  const shift = Math.max(0, hostH * 0.95 - (stack.offsetTop + H));
  stack.style.transformOrigin = '50% 100%';

  // estado inicial: soltos, com o formato natural (desfaz o achatamento) e a "câmera" afastada.
  // Cada fase repete todos os valores de transformação, pra nenhuma apagar o que a anterior deixou.
  lays.forEach((l, i) => { l.style.transformOrigin = '50% 100%'; l.style.transform = `translateY(${start[i]}px) scaleY(${1 / sq[i]})`; });
  stack.style.transform = `translateY(${shift}px) scale(${s0})`;

  // 1. aparecem do pão de cima para o de baixo e ficam flutuando
  const appear = 0.6, gapIn = 0.06;
  lays.forEach((l, i) => {
    const at = t0 + (n - 1 - i) * gapIn;
    const k = 1 / sq[i];
    M.animate(l, { opacity: [0, 1], y: [start[i] - 50, start[i]], scale: [0.92, 1], scaleY: [k, k], rotate: [0, 0] }, { delay: at, duration: appear, ease: out });
    const amp = 4 + (i % 3) * 2, rot = (i % 2 ? 1 : -1) * (0.8 + (i % 3) * 0.5);
    later(at + appear, () => {
      M.animate(l, { y: [start[i], start[i] - amp, start[i] + amp * 0.6, start[i]], rotate: [0, rot, -rot * 0.6, 0], scaleY: [k, k], scale: [1, 1] },
        { duration: 1.5 + (i % 4) * 0.2, ease: 'easeInOut' });
    });
  });

  // 2. sanfona: fecham juntos e aceleram no fim, como se tivessem peso
  const t1 = t0 + n * gapIn + appear + 1.1;
  const close = 0.8;
  later(t1, () => {
    lays.forEach((l, i) => {
      const k = 1 / sq[i];
      M.animate(l, { y: 0, rotate: 0, scaleY: [k, k], scale: [1, 1] }, { delay: (n - 1 - i) * 0.015, duration: close, ease: [0.55, 0, 0.9, 0.55] });
    });
    M.animate(stack, { y: [shift, 0], scale: [s0, 1] }, { duration: close + 0.05, ease: [0.55, 0, 0.9, 0.55] })
      .then(() => {
        // pronto: flutua devagar (começa no mesmo instante, sem voltar ao tamanho anterior)
        stack.style.transform = 'none';
        M.animate(stack, { y: [0, -7, 0], scale: [1, 1, 1] }, { duration: 3.4, repeat: Infinity, ease: 'easeInOut' });
      });
  });

  // 3. contato: prensa e fica prensado; a onda vai do pão de cima até o de baixo
  const hit = t1 + close;
  later(hit, () => {
    lays.forEach((l, i) => {
      const k = 1 / sq[i];
      M.animate(l, { scaleY: [k, 0.93, 1.02, 1], scaleX: [1, 1 + (k - 1) * 0.08 + 0.03, 1], y: [0, 3, 0], scale: [1, 1], rotate: [0, 0] },
        { delay: (n - 1 - i) * 0.035, duration: 0.6, ease: 'easeOut' });
    });
  });
  const done = hit + n * 0.035 + 0.65;

  return done;
};
