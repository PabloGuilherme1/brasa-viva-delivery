/* Dados compartilhados entre o cardápio (index.html), o painel da loja (painel.html) e o entregador (entregador.html).
   No protótipo tudo fica no navegador (localStorage) e as abas conversam entre si na hora.
   No sistema real, isso vira o servidor com banco de dados. */
window.CDP = (() => {
  const P = 'cdp_';
  const get = (k, d) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };
  const del = (k) => { try { localStorage.removeItem(P + k); } catch { /* sem armazenamento */ } };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // loja fictícia (um ponto qualquer de Itapecuru-Mirim, só pra demonstração) e o centro do mapa
  const LOJA = { lat: -3.394449, lng: -44.356355, nome: 'Brasa Viva' };

  // etapas do pedido, na ordem
  const STATUS = [
    { id: 'recebido', t: 'Pedido recebido', s: 'Aguardando a confirmação da loja' },
    { id: 'aceito', t: 'Pedido aceito', s: 'A loja confirmou seu pedido' },
    { id: 'preparo', t: 'Em preparo', s: 'A cozinha já está preparando' },
    { id: 'rota', t: 'Saiu para entrega', s: 'O entregador está a caminho' },
    { id: 'entregue', t: 'Entregue', s: 'Bom apetite!' },
  ];
  const statusIndex = (id) => STATUS.findIndex((s) => s.id === id);

  const api = {
    get, set, del, clone, PREFIX: P, LOJA, STATUS, statusIndex,
    /* área de entrega: só Itapecuru-Mirim (MA) — raio a partir da loja que cobre a cidade e os bairros */
    AREA: { cidade: 'Itapecuru-Mirim', uf: 'MA', raio: 6000 },
    naArea(p) { return !!p && isFinite(p.lat) && isFinite(p.lng) && api.dist(p, LOJA) <= api.AREA.raio; },
    menu: () => get('menu', null) || clone(window.CARDAPIO.secoes),
    saveMenu: (m) => set('menu', m),
    eventos: () => get('eventos', null) || clone(window.CARDAPIO.eventos || []),
    saveEventos: (e) => set('eventos', e),
    config: () => ({ taxa: 5, status: 'auto', aceiteMin: 5, ...get('config', {}) }),
    saveConfig: (c) => set('config', c),
    // entregadores cadastrados no painel (o primeiro recebe as entregas); senha de 4 números pra entrar na área do entregador
    entregadores: () => get('entregadores', null) || [{ id: 'e1', nome: get('config', {}).entregador || 'Carlos', fone: '', senha: '1234' }],
    saveEntregadores(l) { set('entregadores', l); set('config', { ...get('config', {}), entregador: l[0] ? l[0].nome : 'Carlos' }); },
    // corridas concluídas por um entregador (o histórico de exemplo fica com o primeiro da lista)
    corridas(e) {
      const primeiro = api.entregadores()[0];
      return api.orders().filter((o) => o.status === 'entregue' && o.mode === 'entrega' && (o.entregadorId ? o.entregadorId === e.id : o.entregador ? o.entregador === e.nome : primeiro && primeiro.id === e.id));
    },
    orders: () => get('orders', []),
    saveOrders: (o) => set('orders', o),
    order: (n) => api.orders().find((o) => o.n === n) || null,
    // lê, altera e grava um pedido (o painel, o cliente e o entregador usam isso)
    updateOrder(n, fn) {
      const all = api.orders();
      const o = all.find((x) => x.n === n);
      if (!o) return null;
      fn(o);
      api.saveOrders(all);
      return o;
    },
    setStatus(n, status, extra) {
      return api.updateOrder(n, (o) => {
        o.status = status;
        o.times = o.times || {};
        o.times[status] = new Date().toISOString();
        if (extra) Object.assign(o, extra);
      });
    },
    // posição do entregador por pedido
    positions: () => get('pos', {}),
    setPos(n, p) { const all = api.positions(); all[n] = { ...p, ts: Date.now() }; set('pos', all); },
    isOpen(cfg = api.config(), d = new Date()) {
      if (cfg.status === 'aberto') return true;
      if (cfg.status === 'fechado') return false;
      const h = d.getHours();
      return h >= window.CARDAPIO.casa.abre && h < window.CARDAPIO.casa.fecha;
    },
    newNumber() { return String(Math.floor(1000 + Math.random() * 9000)); },
    // distância em metros entre dois pontos
    dist(a, b) {
      const R = 6371000, toR = (x) => (x * Math.PI) / 180;
      const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(h));
    },
  };

  /* ---------- histórico de exemplo, pra o faturamento e os clientes ausentes não ficarem vazios ----------
     Tudo marcado com exemplo: true. Os pedidos feitos na demonstração entram somando. */
  function seed() {
    if (get('seed_v', 0) === 2) return;
    let r = 7;
    const rnd = () => { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const nomes = ['Maria Souza', 'João Pereira', 'Ana Lima', 'Carlos Silva', 'Fernanda Rocha', 'Paulo Mendes', 'Juliana Costa',
      'Rafael Alves', 'Beatriz Nunes', 'Lucas Ferreira', 'Camila Duarte', 'Pedro Araújo', 'Larissa Gomes', 'Marcos Ribeiro',
      'Aline Barros', 'Diego Moraes', 'Patrícia Melo', 'Thiago Cardoso', 'Vanessa Pinto', 'André Castro', 'Renata Dias', 'Bruno Teixeira'];
    const bairros = ['Centro', 'Vila Nova', 'Santa Rita', 'Bela Vista', 'Parque das Palmeiras', 'Cohab', 'São Benedito'];
    const ruas = ['Rua do Sol', 'Rua São José', 'Av. Gomes de Sousa', 'Rua da Paz', 'Rua Nova', 'Travessa das Flores', 'Rua Projetada'];
    const secs = window.CARDAPIO.secoes;
    const itens = secs.flatMap((s) => s.itens.map((it) => ({ it, s }))).filter(({ it }) => !it.confirmar);
    const clientes = nomes.map((nome, i) => ({
      nome, fone: `(00) 90${String(110 + i * 37).slice(-3)}-${String(1000 + i * 277).slice(-4)}`,
      rua: pick(ruas), numero: String(10 + Math.floor(rnd() * 600)), bairro: pick(bairros), ref: '',
      lat: LOJA.lat + (rnd() - 0.5) * 0.024, lng: LOJA.lng + (rnd() - 0.5) * 0.024,
      optin: rnd() > 0.15,
      // alguns clientes pararam de pedir há mais de 1 mês
      ultimoHa: i < 7 ? 32 + Math.floor(rnd() * 70) : Math.floor(rnd() * 25),
    }));
    const orders = [];
    const now = Date.now(), DAY = 864e5;
    clientes.forEach((c) => {
      const qtd = 2 + Math.floor(rnd() * 9);
      for (let k = 0; k < qtd; k++) {
        const daysAgo = k === 0 ? c.ultimoHa : c.ultimoHa + Math.floor(rnd() * 120);
        const at = new Date(now - daysAgo * DAY);
        at.setHours(18 + Math.floor(rnd() * 5), Math.floor(rnd() * 60), 0, 0);
        if (at.getTime() > now) at.setTime(now - 3600e3);
        const lines = [];
        const nl = 1 + Math.floor(rnd() * 3);
        for (let j = 0; j < nl; j++) {
          const { it, s } = pick(itens);
          const unit = it.sizes ? it.sizes[0].price : it.price;
          const qty = 1 + (rnd() > 0.8 ? 1 : 0);
          lines.push({ key: it.id + j, id: it.id, name: it.name, casa: s.casa, unit, qty, opts: it.sizes ? [it.sizes[0].label] : [], note: '' });
        }
        const sub = lines.reduce((a, l) => a + l.unit * l.qty, 0);
        const ent = rnd() > 0.2;
        orders.push({
          n: String(1000 + orders.length * 7).slice(-4), exemplo: true, at: at.toISOString(), status: 'entregue',
          times: { recebido: at.toISOString(), entregue: new Date(at.getTime() + 45 * 60e3).toISOString() },
          metodo: rnd() > 0.45 ? 'Pix' : 'Cartão de crédito', mode: ent ? 'entrega' : 'retirada',
          taxa: ent ? 5 : 0, total: sub + (ent ? 5 : 0), lines,
          cliente: { nome: c.nome, fone: c.fone, rua: c.rua, numero: c.numero, bairro: c.bairro, ref: c.ref, lat: c.lat, lng: c.lng, optin: c.optin },
        });
      }
    });
    orders.sort((a, b) => b.at.localeCompare(a.at));
    // mantém os pedidos reais (não-exemplo) que já existiam
    const reais = api.orders().filter((o) => !o.exemplo && o.status);
    api.saveOrders([...reais, ...orders]);
    set('seed_v', 2);
  }
  /* Mapa: Esri (não bloqueia arquivo aberto direto); se falhar, troca sozinho pro OpenStreetMap */
  api.tiles = (map) => {
    const fontes = [
      ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '© Esri · OpenStreetMap' }],
      ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }],
    ];
    let i = 0, erros = 0, layer;
    const usar = () => {
      if (layer) map.removeLayer(layer);
      erros = 0;
      layer = L.tileLayer(fontes[i][0], fontes[i][1]).addTo(map);
      layer.on('tileerror', () => { if (++erros >= 3 && i < fontes.length - 1) { i++; usar(); } });
    };
    usar();
    return layer;
  };

  try { seed(); } catch (e) { console.warn('histórico de exemplo não gerado', e); }

  return api;
})();
