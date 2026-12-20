// O escopo inclui a subpasta do GitHub Pages. Não altere caches de outros jogos.
const versao = "1.06x";
const raiz = self.registration.scope;
const prefixo = "tabuleiro-offline:" + raiz;
const nomeCache = prefixo + versao;
const inicio = new URL("index.html", raiz).href;
const faccoes = ["azul", "rubra", "elfos", "mortos-vivos"];
const imagens = [
  ...faccoes.map(id => "construcoes/" + id + "-campo.webp"), "construcoes/azul-clareira.webp",
  "inicio.webp", "inicio-vertical.webp", "chuva-inicio.png", "retratos/unidades.webp",
  ...["soldado", "maquina", "esqueleto"].map(id => "retratos/" + id + ".png"),
  ...["vazio", "montanha", "floresta", "floresta-parcial", "floresta-exaurida",
    "mina", "mina-parcial", "mina-exaurida", "pv-1", "pv-2",
    ...Array.from({ length: 8 }, (_, i) => "objetivo-" + (i + 1)),
    ...faccoes.map(id => "cidade-" + id)].map(id => "terrenos/" + id + ".webp"),
  ...faccoes.flatMap(id => ["infantaria", "distancia", "voadora"].flatMap(tipo =>
    [1, 2, 3].map(n => "construcoes/" + id + "-" + tipo + "-" + n + ".webp")))
];
const sons = ["preparando-dados.mp3", "rolando-dados.mp3", "marcar-recrutamento.wav",
  "cartas.wav", "revelar-carta.wav", "pontos-vitoria.wav", "fim-vitoria.wav", "fim-derrota.wav",
  "ataque-distancia.wav", "ataque-voadora.wav", "ataque-infantaria.wav"];

async function instalar() {
  const pagina = await fetch(inicio, { cache: "reload" });
  const html = await pagina.clone().text();
  if (!pagina.ok || !html.includes("css/style.css?v=" + versao + '"')) throw Error("Versão incompleta");
  const arquivos = new Set([...html.matchAll(/(?:src|href)="((?:js|css|assets)\/[^"]+)"/g)].map(m => m[1]));
  for (const imagem of imagens) arquivos.add("assets/" + imagem);
  for (const som of sons) arquivos.add("assets/sons/" + som);
  const cache = await caches.open(nomeCache);
  // Deixe a conexão livre para as ações do jogador durante a primeira partida.
  const fila = arquivos.values();
  async function baixar() {
    for (const path of fila) {
      const pedido = new Request(new URL(path, raiz), {
        priority: "low", cache: path.startsWith("assets/") ? "default" : "reload"
      });
      await cache.add(pedido);
    }
  }
  await Promise.all([baixar(), baixar(), baixar()]);
  await cache.put(inicio, pagina);
}
self.addEventListener("install", evento => evento.waitUntil(instalar()));
self.addEventListener("activate", evento => evento.waitUntil((async () => {
  for (const chave of await caches.keys()) {
    if (chave.startsWith(prefixo) && chave !== nomeCache) await caches.delete(chave);
  }
  await self.clients.claim();
})()));

// O reprodutor do celular pode solicitar somente um trecho do áudio.
async function trecho(resposta, intervalo) {
  const partes = /^bytes=(\d*)-(\d*)$/.exec(intervalo);
  if (!partes) return resposta;
  const dados = await resposta.blob();
  const de = partes[1] ? Number(partes[1]) : Math.max(0, dados.size - Number(partes[2]));
  const ate = partes[1] && partes[2] ? Math.min(Number(partes[2]), dados.size - 1) : dados.size - 1;
  if (de > ate) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + dados.size } });
  return new Response(dados.slice(de, ate + 1), { status: 206, headers: {
    "Content-Type": dados.type, "Accept-Ranges": "bytes", "Content-Length": String(ate - de + 1),
    "Content-Range": "bytes " + de + "-" + ate + "/" + dados.size
  } });
}

self.addEventListener("fetch", evento => {
  const pedido = evento.request;
  if (pedido.method !== "GET" || !pedido.url.startsWith(raiz)) return;
  const caminho = pedido.url.split("?")[0];
  const pagina = caminho === raiz || caminho === inicio;
  evento.respondWith((async () => {
    const cache = await caches.open(nomeCache);
    const resposta = await cache.match(pagina ? inicio : pedido);
    if (!resposta) return fetch(pedido);
    const intervalo = pedido.headers.get("Range");
    return intervalo ? trecho(resposta, intervalo) : resposta;
  })());
});
