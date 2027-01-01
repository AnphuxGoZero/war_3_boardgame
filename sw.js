// O escopo inclui a subpasta do GitHub Pages. Não altere caches de outros jogos.
const versao = "2.66a";
const raiz = self.registration.scope;
const prefixo = "tabuleiro-offline:" + raiz;
const nomeCache = prefixo + versao;
const inicio = new URL("index.html", raiz).href;
const faccoes = ["azul", "rubra", "elfos", "mortos-vivos"];
const imagens = [
  "criaturas/filhote.svg", "criaturas/mae.svg",
  ...[
    "BTNMetamorphosis", "BTNTranquility", "BTNStarFall", "BTNSpiritOfVengeance",
    "BTNInfernal", "BTNAnimateDead", "BTNDeathAndDecay", "BTNLocustSwarm",
    "BTNBigBadVoodooSpell", "BTNEarthquake", "PASBTNReincarnation", "BTNSleep",
    "PASBTNVampiricAura", "BTNMassTeleport", "BTNMarkOfFire", "BTNResurrection",
    "BTNDeathPact", "PASBTNUnholyAura", "PASBTNEvasion", "PASBTNThorns",
    "BTNBlink", "BTNShadowStrike", "BTNEnt", "PASBTNThornShield",
    "BTNCarrionScarabs", "PASBTNBash", "PASBTNCriticalStrike", "BTNWarStomp",
    "BTNWallOfFire", "BTNCarrionSwarm", "BTNFanOfKnives", "BTNImpale",
    "BTNStormBolt", "BTNThunderClap", "BTNImmolationOn", "BTNFarSight",
    "BTNWindWalkOn", "BTNWhirlwind", "BTNShockWave", "BTNHolyBolt",
    "BTNDeathCoil", "BTNEntanglingRoots", "BTNChainLightning", "BTNSpiritWolf",
    "BTNMirrorImage", "PASBTNCommand", "BTNBanish", "BTNManaDrain",
    "BTNDivineIntervention", "PASBTNDevotion", "BTNDarkRitual", "PASBTNBrilliance",
    "BTNSummonWaterElemental", "BTNScout", "BTNSearingArrowsOff", "PASBTNTrueShot",
    "BTNGlacier", "BTNFrostArmorOff", "BTNAvatar", "BTNManaBurn"
  ].map(id => "magias/" + id + ".png"),
  ...Array.from({ length: 24 }, (_, i) => `criaturas/${i + 1}.webp`),
  "herois/avatar.jpg", "herois/metamorfose.webp", "herois/retratos.webp", "retratos/tocas.png", "retratos/onda-cura.webp", "retratos/nevasca.png", "retratos/hex.webp", "retratos/totem.png", "retratos/elemental.png",
  ...[1, 4, 6, 8].map(n => `herois/foto-${n}.png`),
  "criaturas/foto-1.png", "criaturas/foto-2.png", "criaturas/foto-3.png", "criaturas/foto-4.png", "criaturas/foto-5.png",
  ...faccoes.map(id => "construcoes/" + id + "-campo.webp"), "construcoes/azul-clareira.webp",
  "trono.webp", "trono-vertical.webp", "inicio.webp", "inicio-vertical.webp", "chuva-inicio.png", "retratos/unidades.webp",
  ...["soldado", "maquina", "esqueleto"].map(id => "retratos/" + id + ".png"),
  ...["vazio", "montanha", "floresta", "floresta-parcial", "floresta-exaurida",
    "mina", "mina-parcial", "mina-exaurida", "pv-1", "pv-2",
    "altar", "nordrassil", "cranio",
    ...Array.from({ length: 8 }, (_, i) => "objetivo-" + (i + 1)),
    ...faccoes.map(id => "cidade-" + id)].map(id => "terrenos/" + id + ".webp"),
  ...faccoes.flatMap(id => ["infantaria", "distancia", "voadora"].flatMap(tipo =>
    [1, 2, 3].map(n => "construcoes/" + id + "-" + tipo + "-" + n + ".webp")))
];
const sons = ["preparando-dados.mp3", "rolando-dados.mp3", "marcar-recrutamento.wav",
  "madeira.wav", "cartas.wav", "revelar-carta.wav", "pontos-vitoria.wav", "fim-vitoria.wav", "fim-derrota.wav",
  "ataque-distancia.wav", "ataque-voadora.wav", "ataque-infantaria.wav"];

// O navegador também atualiza registros antigos sem um clique do jogador.
const solicitado = new URL(self.location.href).searchParams.get("baixar") === versao;
async function instalar() {
  if (!solicitado) return self.skipWaiting();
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
  await self.skipWaiting();
}
self.addEventListener("install", evento => evento.waitUntil(instalar()));
self.addEventListener("activate", evento => evento.waitUntil((async () => {
  if (solicitado) for (const chave of await caches.keys()) {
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
    // A página determina as versões dos scripts. Preserve o último download completo.
    if (pagina) {
      let resposta;
      try {
        resposta = await fetch(pedido, { cache: "no-store" });
        if (resposta.ok) return resposta;
      } catch { /* Sem rede, use a última instalação completa. */ }
      for (const chave of (await caches.keys()).reverse()) {
        if (!chave.startsWith(prefixo)) continue;
        const salva = await caches.match(inicio, { cacheName: chave });
        if (salva) return salva;
      }
      return resposta || Response.error();
    }
    if (!solicitado) {
      try { return await fetch(pedido); }
      catch (erro) {
        let salva;
        for (const chave of (await caches.keys()).reverse()) {
          if (!chave.startsWith(prefixo) || !await caches.match(inicio, {cacheName: chave})) continue;
          salva = await caches.match(pedido, {cacheName: chave});
          break;
        }
        if (!salva) throw erro;
        const intervalo = pedido.headers.get("Range");
        return intervalo ? trecho(salva, intervalo) : salva;
      }
    }
    const cache = await caches.open(nomeCache);
    const resposta = await cache.match(pedido);
    if (!resposta) return fetch(pedido);
    const intervalo = pedido.headers.get("Range");
    return intervalo ? trecho(resposta, intervalo) : resposta;
  })());
});
