# Brasa Viva · Sistema de delivery para restaurante

Protótipo funcional de um sistema de pedidos online para restaurante, com **três telas que conversam entre si**: o cardápio do cliente, o painel da loja e a área do entregador com navegação curva a curva.

> **Brasa Viva Burger é uma marca fictícia.** Este é um projeto de portfólio: pedidos, Pix, cartão e o código do WhatsApp são simulados. Nenhum pagamento ou mensagem é real.

![Cardápio](docs/1-cardapio.jpg)

## O que dá pra fazer

### Cliente (`index.html`)
- Cardápio por categoria, busca, destaques e animação do hambúrguer se montando
- Carrinho com tamanhos, bordas e observações
- Login só com o número e um **código de 6 dígitos pelo WhatsApp** (simulado com uma notificação na tela)
- Endereço com **pino arrastável no mapa** e "usar minha localização"
- Área de entrega limitada à cidade, com aviso quando o endereço está fora
- Pagamento por Pix (QR Code) ou cartão, com validação de cartão vencido
- **Acompanhamento do pedido** com linha do tempo (recebido → aceito → em preparo → saiu pra entrega → entregue) e a moto aparecendo no mapa em tempo real
- Cancelamento automático se a loja não aceitar a tempo
- "Meus pedidos" com histórico e "Peça de novo"

### Painel da loja (`painel.html`)
- Quadro de pedidos ao vivo com aviso sonoro: **Aceitar → Preparar → Saiu pra entrega → Concluído**
- Contagem regressiva para aceitar o pedido
- Faturamento por período (hoje, 7 dias, mês, mês passado, desde o início ou datas) com gráfico, ticket médio, pratos mais vendidos e divisão Pix/cartão
- Cadastro e edição de pratos (foto, preço, descrição, categoria, disponível ou esgotado)
- **Clientes ausentes**: quem não pede há mais de 30 dias, com mensagem pronta para o WhatsApp (só para quem aceitou receber promoções)
- Cadastro de entregadores com senha de acesso

### Entregador (`entregador.html`)
- Login com nome e senha de 4 dígitos
- Mapa com as entregas numeradas na melhor ordem
- **Navegação estilo Waze**: câmera inclinada seguindo a moto, instrução da próxima curva, "em seguida", velocidade, horário de chegada e distância
- Posição enviada ao vivo para o cliente acompanhar
- Histórico de corridas com total de taxas por período

| Painel da loja | Faturamento |
|---|---|
| ![Pedidos](docs/2-painel-pedidos.jpg) | ![Faturamento](docs/3-painel-faturamento.jpg) |

| Entregador | Acompanhamento | Login pelo WhatsApp |
|---|---|---|
| ![Navegação](docs/4-entregador-navegacao.jpg) | ![Acompanhamento](docs/5-cliente-acompanhamento.jpg) | ![Login](docs/6-login-whatsapp.jpg) |

## Tecnologias

- **HTML, CSS e JavaScript puro**, sem framework e sem etapa de build
- [Motion](https://motion.dev) para as animações
- [Leaflet](https://leafletjs.com) no mapa do cliente e [MapLibre GL](https://maplibre.org) no mapa do entregador (inclinação e rotação)
- [OSRM](https://project-osrm.org) para rotas e instruções de curva
- Mapas: [OpenStreetMap](https://www.openstreetmap.org/copyright), [OpenFreeMap](https://openfreemap.org) e Esri World Street Map
- `qrcode-generator` para o QR Code do Pix

Como é um protótipo sem servidor, as três telas trocam dados pelo `localStorage` do navegador. Por isso elas precisam estar abertas **no mesmo navegador do mesmo computador**.

## Como rodar

Precisa de internet (fontes, bibliotecas e mapas vêm de CDN).

```bash
npx http-server . -p 8080 -c-1
```

Depois abra, em abas ou janelas lado a lado:

- Cliente: `http://localhost:8080/index.html?motion=1`
- Painel: `http://localhost:8080/painel.html`
- Entregador: `http://localhost:8080/entregador.html` (senha do Carlos: `1234`)

O `?motion=1` força as animações mesmo com "reduzir movimento" ligado no sistema.

**Roteiro de demonstração:** faça um pedido no cliente → aceite, prepare e mande pra entrega no painel → no entregador toque em "Seguir rota" (a moto anda sozinha no modo demonstração) → acompanhe a moto no celular do cliente → marque "Pedido entregue".

## Próximos passos (versão de produção)

- Back-end em **Node.js + Express** com **MySQL**: autenticação, permissões e regras de negócio no servidor
- Tempo real com WebSocket entre cliente, painel e entregador
- Pagamento real com **Mercado Pago** (confirmação por webhook assinado, valor recalculado no servidor, estorno automático)
- Código de login pela **API oficial do WhatsApp (Cloud API)**
- Servidor de rotas próprio (OSRM) e GPS real do entregador
- Deploy em VPS com Coolify (Docker), HTTPS e backups automáticos

## Créditos

- Fotos de comida: [Unsplash](https://unsplash.com) (licença Unsplash)
- Dados de mapa © colaboradores do OpenStreetMap
- Projeto desenvolvido por Pablo Guilherme
