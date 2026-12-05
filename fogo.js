/* Fundo atrás do hambúrguer, como na imagem de referência: escuro e quente, com luzes laranja
   desfocadas flutuando, brasinhas soltas no ar e fumaça saindo de cima do hambúrguer.
   Desenhado num <canvas> dentro de um recipiente recortado (o prato redondo ou o arco).
   Para de desenhar quando sai da tela.
   acenderFundo(recipiente, { delay: s até aparecer, smokeX/smokeY: de onde sai a fumaça (0–1), smokeW: largura (0–1) }) */
window.acenderFundo = function (host, opt) {
  opt = opt || {};
  const bg = document.createElement('div'); bg.className = 'fogo__bg';
  const cv = document.createElement('canvas'); cv.className = 'fogo__cv';
  host.appendChild(bg); host.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0;
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); window.addEventListener('resize', size);

  const sprite = (stops) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  };
  const BOKEH = sprite([[0, 'rgba(255,178,92,.95)'], [0.55, 'rgba(240,138,56,.55)'], [0.8, 'rgba(220,110,40,.18)'], [1, 'rgba(200,90,30,0)']]);
  const SMOKE = sprite([[0, 'rgba(235,228,220,.55)'], [0.45, 'rgba(210,200,190,.22)'], [1, 'rgba(190,180,170,0)']]);

  const rnd = (a, b) => a + Math.random() * (b - a);
  // luzes desfocadas: poucas, grandes, lentas
  const bokeh = Array.from({ length: 16 }, () => ({ x: rnd(0, 1), y: rnd(0, 1), r: rnd(0.02, 0.07), a: rnd(0.25, 0.7), vx: rnd(-0.004, 0.004), vy: rnd(-0.012, -0.003), ph: rnd(0, 6) }));
  const embers = [];
  let emberAcc = 0, time = 0;
  // fios de fumaça: posição na largura do pão, balanço, espessura, altura e ritmo próprios
  const wisps = Array.from({ length: 7 }, (_, i) => ({
    x0: -0.4 + (0.8 * i) / 6 + rnd(-0.05, 0.05), ph: rnd(0, 6), sp: rnd(0.7, 1.1), amp: rnd(0.025, 0.06),
    w: rnd(1.4, 3.2), h: rnd(0.28, 0.48), a: rnd(0.35, 0.6), per: rnd(3.5, 5.5), off: rnd(0, 5),
  }));
  const t0 = performance.now() + (opt.delay || 0) * 1000;
  let last = performance.now();
  let visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(host);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.hidden) return;
    const k = Math.max(0, Math.min(1, (now - t0) / 1200));
    bg.style.opacity = String(k);
    ctx.clearRect(0, 0, W, H);
    if (k <= 0) return;
    const S = Math.min(W, H);

    // luzes laranja desfocadas
    ctx.globalCompositeOperation = 'lighter';
    for (const b of bokeh) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.ph += dt * 1.3;
      if (b.y < -0.1) { b.y = 1.1; b.x = rnd(0, 1); }
      if (b.x < -0.1) b.x = 1.1; if (b.x > 1.1) b.x = -0.1;
      const r = b.r * S * 2;
      ctx.globalAlpha = k * b.a * (0.65 + 0.35 * Math.sin(b.ph));
      ctx.drawImage(BOKEH, b.x * W - r, b.y * H - r, r * 2, r * 2);
    }

    // brasinhas soltas no ar
    emberAcc += dt * 22;
    while (emberAcc >= 1 && embers.length < 46) { emberAcc--; embers.push({ x: rnd(0, W), y: H + 4, vx: rnd(-12, 12), vy: rnd(-55, -22), life: 0, max: rnd(2.5, 5), r: rnd(0.7, 1.9) }); }
    if (emberAcc > 1) emberAcc = 1;
    ctx.fillStyle = '#ffb45e';
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]; e.life += dt;
      e.x += (e.vx + Math.sin(e.life * 3 + i) * 10) * dt; e.y += e.vy * dt;
      const t = e.life / e.max;
      if (t >= 1 || e.y < -5) { embers.splice(i, 1); continue; }
      ctx.globalAlpha = k * Math.min(1, t * 5) * (1 - t) * (0.6 + 0.4 * Math.random());
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.283); ctx.fill();
    }

    // fumaça nítida: fios finos que sobem de cima do pão, ondulando e se abrindo, como vapor de comida quente
    const sx = (opt.smokeX ?? 0.5) * W, sy = (opt.smokeY ?? 0.35) * H, sw = (opt.smokeW ?? 0.5) * W;
    time += dt;
    const sk = Math.max(0, Math.min(1, (now - t0 - 1500) / 1500)) * k;   // aparece depois do fundo
    if (sk > 0) {
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';
      for (const w of wisps) {
        // cada fio "respira": nasce, sobe e some, e começa de novo
        const cyc = ((time * w.sp + w.off) % w.per) / w.per;
        const fade = Math.sin(Math.PI * cyc);
        const len = w.h * H * (0.6 + 0.4 * cyc);
        const baseX = sx + w.x0 * sw;
        const N = 30;
        let px = baseX, py = sy;
        for (let j = 1; j <= N; j++) {
          const f = j / N;
          const y = sy - f * len;
          const x = baseX + Math.sin(w.ph + time * w.sp * 1.6 - f * 5) * w.amp * W * f
                          + Math.sin(time * 0.9 + w.ph * 2 + f * 11) * w.amp * W * 0.35 * f;
          const a = sk * fade * w.a * Math.sin(Math.PI * Math.min(1, f * 1.15)) * (1 - f * 0.55);
          ctx.strokeStyle = `rgba(255,248,238,${a.toFixed(3)})`;
          ctx.lineWidth = w.w * (1 + f * 3);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
          px = x; py = y;
        }
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  requestAnimationFrame(frame);
};
