/**
 * render.js — Desenha o tabuleiro em SVG e repassa as interações ao estado.
 * Não guarda regras: só lê o estado e reage a eventos.
 *
 * Camadas (de baixo para cima):
 *   territorios → arte e polígono interativo de cada território
 *   destaque    → destinos válidos de movimento
 *   ocupacao   → marcas permanentes de ocupação das cidades
 *   fortes      → marcadores de fortes
 *   operarios   → fichas individuais com a cor de cada facção
 *   combate     → fichas corpo a corpo, à distância e voadoras
 *   atalhos     → ícones de fortalecimento e de colocação sobre a cidade
 */
window.TD = window.TD || {};

// A configuração de mapas também usa o renderizador, antes de carregar a partida.
const tempoDoMapa = () => TD.relogio ? TD.relogio.agora() : performance.now();
const quadroDoMapa = acao => TD.relogio ? TD.relogio.quadro(acao) : requestAnimationFrame(acao);

const terrenosParciais = {
  floresta: { curto: "Floresta pela metade", cor: "#83ad62", icone: "ic-floresta-parcial" },
  mina: { curto: "Mina de ouro pela metade", cor: "#c1aa76", icone: "ic-mina-parcial" }
};

TD.figuraEmCampo = function (estado, unidade, jogador, nivel, icone) {
  if (unidade.metamorfose || unidade.avatar) return icone;
  if (unidade.heroi) {
    const id = estado.herois.get(unidade.jogadorId);
    return id ? `#campo-heroi-${id}-${unidade.nivel}` : icone;
  }
  const retrato = TD.iconeDaMiniatura(unidade.armado ? "operario" : unidade.tipo, unidade.armado ? 1 : nivel, jogador.faccao);
  return retrato.startsWith("retrato-") ? "#" + retrato.replace("retrato-", "campo-") : icone;
};

// A foto e a coluna/linha originais também identificam fichas de partidas salvas.
TD.retratoCriatura = function (ficha) {
  if (ficha.dragao && ficha.id === "filhote") return { nome: "Filhote de dragão", imagem: "assets/criaturas/filhote.svg" };
  if (ficha.dragao && ficha.id === "mae") return { nome: "Mãe dragão", imagem: "assets/criaturas/mae.svg" };
  const nomes = [
    "Golem de carne", "Aranha", "Centauro", "Centauro arqueiro",
    "Ogro mago", "Golem de batalha", "Kobold geomante", "Ogro guerreiro",
    "Murloc", "Gnoll arqueiro", "Filhote de dragão vermelho", "Javali caçador",
    "Fera da floresta", "Golem de rocha", "Gnoll", "Bandido",
    "Lorde ogro", "Javali xamã", "Lich", "Dragão vermelho",
    "Golem de granito", "Lorde bandido", "Golem de cerco", "Lobo"
  ];
  const indice = (ficha.foto - 1) * 8 + (ficha.y > 450 ? 4 : 0) + Math.floor(ficha.x / 300);
  return { nome: nomes[indice], imagem: `assets/criaturas/${indice + 1}.webp` };
};

TD.fichaCriatura = function (ficha, x, y, raio) {
  const criar = nome => document.createElementNS("http://www.w3.org/2000/svg", nome);
  const grupo = criar("g");
  grupo.setAttribute("class", "ficha-criatura");
  grupo.setAttribute("transform", `translate(${x} ${y}) scale(${raio / 10})`);
  grupo.setAttribute("pointer-events", "none");
  const fundo = criar("circle");
  fundo.setAttribute("r", 10);
  fundo.setAttribute("fill", "#243721");
  fundo.setAttribute("stroke", "#ffe4a6");
  grupo.append(fundo);
  const titulo = criar("title");
  titulo.textContent = ficha.revelada ?
    `${TD.retratoCriatura(ficha).nome} · ${TD.Combate.nomeDaUnidade(ficha.tipo)} · Força ${ficha.forca} · ${ficha.dados} dados` :
    `Criatura oculta · Nível ${ficha.pontos}`;
  grupo.append(titulo);
  if (ficha.revelada) {
    fundo.remove();
    const marcas = Array.from({ length: ficha.forca }, (_, i) =>
      `<path transform="translate(${(i - (ficha.forca - 1) / 2) * 2.7} -6)" d="M-1.4 1V-1L0-2 1.4-1V1L0 0Z"/>`).join("");
    grupo.insertAdjacentHTML("beforeend", `
      <path d="M0-10 8.5-5V5L0 10-8.5 5V-5Z" fill="#354b2b" stroke="#171c18"/>
      <path d="M0-9 7.5-4.5V4.5L0 9-7.5 4.5V-4.5Z" fill="none" stroke="#ecd69e" stroke-width=".7"/>
      <g class="icone-pata" fill="#fff1ce">
        <ellipse cx="-4.8" cy="-.4" rx="1.3" ry="1.8" transform="rotate(-22 -4.8 -.4)"/>
        <ellipse cx="-1.8" cy="-2" rx="1.4" ry="2"/>
        <ellipse cx="1.8" cy="-2" rx="1.4" ry="2"/>
        <ellipse cx="4.8" cy="-.4" rx="1.3" ry="1.8" transform="rotate(22 4.8 -.4)"/>
        <path d="M0 .8C-1.8 .8-2 2-3.5 3.1C-5.3 4.6-4 6.6-2 6L0 5.5 2 6C4 6.6 5.3 4.6 3.5 3.1C2 2 1.8 .8 0 .8Z"/>
      </g>
      <g fill="#ffd456" stroke="#191b16" stroke-width=".5">${marcas}</g>`);
  } else {
    const verso = criar("text");
    verso.setAttribute("text-anchor", "middle");
    verso.setAttribute("y", 5);
    verso.setAttribute("fill", "#ffe4a6");
    verso.setAttribute("font-size", 15);
    verso.textContent = "?";
    grupo.append(verso);
  }
  return grupo;
};

function desgasteVisual(estado, id) {
  const saldo = estado.reservasNaturais?.get(id);
  if (saldo == null) return estado.exaustaoPorTerritorio.get(id);
  if (estado.reservasOcultas?.has(id)) return;
  if (!saldo) return "total";
  if (saldo * 10 <= estado.reservasIniciais.get(id) * 3) return "parcial";
}

TD.aparenciaDoTerritorio = function (estado, territorio) {
  if (territorio.cidade) return TD.TERRENOS.cidade;
  const nivel = estado.exaustaoPorTerritorio.get(territorio.id);
  if (nivel === "total") return TD.TERRENOS.vazio;
  if (nivel === "parcial") return terrenosParciais[territorio.tipo];
  return TD.TERRENOS[territorio.tipo];
};

function arteRitual(letra) {
  const tipo = "ABC".includes(letra) ? "infantaria-1" : "voadora-3";
  return "assets/construcoes/mortos-vivos-" + tipo + ".webp";
}

const artesDeObjetivo = Array.from({ length: 8 }, (_, i) => `objetivo-${i + 1}`);
const inclinacaoDosTerrenosNaturais = 30;
const arteSobreGrama = (nome, plano, exaustao) => {
  if (nome === "vazio" || nome === "cidade") return null;
  if (nome === "objetivo") return plano;
  if (exaustao === "parcial") return `${nome}-parcial`;
  if (exaustao === "total") return `${nome}-exaurida`;
  return nome;
};

function sortearArtesDosObjetivos(tabuleiro) {
  const artes = [...artesDeObjetivo];
  for (let i = artes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [artes[i], artes[j]] = [artes[j], artes[i]];
  }
  const objetivos = tabuleiro.todos().filter(t => t.tipo === "objetivo");
  return new Map(objetivos.map((t, i) => [t.id, artes[i % artes.length]]));
}

const arquivoDeArte = nome => `assets/terrenos/${nome}.webp`;
TD.arquivoDeArteDaCidade = faccao => arquivoDeArte(`cidade-${faccao}`);

/** Adapta o terreno à orientação do hexágono e mantém as construções e bandeiras em pé. */
function ilustrarHexagono(criar, { territorio, centro, raio, vertical, faccao, exaustao, arteObjetivo, valor, santuario, bosque, altar }) {
  const { x, y } = centro;
  const altura = Math.sqrt(3) * raio;
  const arte = criar("g", { "aria-hidden": "true", class: "arte-hexagono" });
  const imagem = (nome, atributos) => criar("image", { href: arquivoDeArte(nome), ...atributos });
  const terreno = criar("g", { class: "arte-camada-terreno" });
  terreno.appendChild(imagem("vazio", {
    x: x - raio, y: y - altura / 2, width: 2 * raio, height: altura,
    class: "arte-terreno",
    preserveAspectRatio: "none",
    ...(vertical ? {} : { transform: `rotate(30 ${x} ${y})` })
  }));
  if (territorio.tipo === "agua") {
    const mar = criar("g", { transform: `translate(${x} ${y}) scale(${raio / 50})` });
    mar.appendChild(criar("polygon", { points: TD.Hex.vertices(0, 0, 50).map(p => p.x + "," + p.y).join(" "),
      transform: vertical ? "rotate(30)" : "rotate(0)", fill: "#185b99", stroke: "#74cddd" }));
    for (const dy of [-15, 0, 15]) mar.appendChild(criar("path", {
      d: "M-26 0q7 -6 13 0t13 0t13 0t13 0", transform: "translate(0 " + dy + ")",
      stroke: "#77d7f5", opacity: dy ? .45 : .85, "stroke-width": 3, fill: "none"
    }));
    arte.appendChild(mar);
    return arte;
  }
  const cranio = territorio.id === santuario;
  const especial = cranio ? ["cranio", "santuario-raios", 1.72]
    : territorio.id === bosque?.arvore ? ["nordrassil", "arvore-nordrassil", 1.52]
    : territorio.id === altar ? ["altar", "altar-chamas", 1.46] : null;
  if (especial) {
    const [nome, classe, escala] = especial;
    const lado = raio * escala;
    terreno.appendChild(imagem(nome, {
      x: x - lado / 2, y: y - lado / 2, width: lado, height: lado, class: classe
    }));
    if (cranio) valor = 3;
  }
  const sobreGrama = !especial && arteSobreGrama(territorio.tipo, arteObjetivo, exaustao);
  if (sobreGrama) {
    // Compensa a inclinação dos recortes naturais em relação ao eixo da tela.
    const alinhamento = territorio.tipo === "objetivo" ? {} : {
      transform: `rotate(${inclinacaoDosTerrenosNaturais} ${x} ${y})`
    };
    terreno.appendChild(imagem(sobreGrama, {
      x: x - raio * .96, y: y - altura * .475, width: raio * 1.92, height: altura * .95,
      class: "arte-sobre-grama", ...alinhamento
    }));
  }
  arte.appendChild(terreno);
  if (territorio.tipo === "cidade") {
    if (faccao) arte.appendChild(criar("image", { href: TD.arquivoDeArteDaCidade(faccao),
      x: x - raio * .66, y: y - raio * .66, width: raio * 1.32, height: raio * 1.32 }));
    else arte.appendChild(criar("use", { href: "#ic-cidade",
      x: x - raio * .65, y: y - raio * .65, width: raio * 1.3, height: raio * 1.3 }));
  }
  if (cranio || (!especial && territorio.tipo === "objetivo" && valor)) {
    const cantoX = x + raio * .44;
    const cantoY = y + raio * .20;
    if (valor === 1 || valor === 2) {
      arte.appendChild(imagem(`pv-${valor}`, {
        x: cantoX - raio * .29, y: cantoY - raio * .395,
        width: raio * .58, height: raio * .79, class: "marcador-pontos"
      }));
    } else {
      const marcador = criar("g", { class: "marcador-pontos" });
      marcador.appendChild(criar("circle", { cx: cantoX, cy: cantoY, r: raio * .2 }));
      marcador.appendChild(criar("text", { x: cantoX, y: cantoY })).textContent = valor;
      arte.appendChild(marcador);
    }
  }
  return arte;
}

/** Gera uma prévia estática com os mesmos territórios da partida. */
TD.miniaturaDoMapa = function (mapa) {
  const criar = (nome, atributos) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", nome);
    for (const [chave, valor] of Object.entries(atributos)) el.setAttribute(chave, valor);
    return el;
  };
  const raio = 10;
  const margem = raio + 2;
  const svg = criar("svg", { class: "miniatura-mapa", "aria-hidden": "true", focusable: "false" });
  const tabuleiro = new TD.Tabuleiro(mapa);
  const valores = TD.CONFIG.pontosDosObjetivos?.[mapa.id] || {};
  let indiceObjetivo = 0;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const territorio of tabuleiro.todos()) {
    const { x, y } = TD.Hex.axialParaPixel(territorio.q, territorio.r, raio);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    const points = TD.Hex.vertices(x, y, raio).map(p => `${p.x},${p.y}`).join(" ");
    const faccao = tabuleiro.cidades.get(territorio.cidade)?.faccao;
    const arteObjetivo = !mapa.rituais && territorio.tipo === "objetivo" ? artesDeObjetivo[indiceObjetivo++ % artesDeObjetivo.length] : undefined;
    const valor = mapa.rituais || mapa.altarDeChamas ? 0 : TD.Pontuacao.valorDoTerritorio(territorio, valores);
    svg.append(ilustrarHexagono(criar, { territorio, centro: { x, y }, raio, faccao, arteObjetivo, valor, santuario: mapa.santuario, bosque: mapa.bosque, altar: mapa.altarDeChamas }));
    if (mapa.rituais) {
      const letra = Object.keys(mapa.rituais).find(l => mapa.rituais[l] === territorio.id);
      if (letra) svg.append(criar("image", {href:arteRitual(letra), x:x-raio*.65, y:y-raio*.65, width:raio*1.3, height:raio*1.3}));
    }
    if (mapa.elementos) {
      const nome = Object.keys(mapa.elementos).find(e => mapa.elementos[e] === territorio.id);
      if (nome) {
        const cor = { Fogo:"#ff8534", Água:"#4ddcff", Terra:"#e9bc78", Ar:"#daffeb" }[nome];
        svg.append(criar("circle", {cx:x, cy:y, r:9, fill:"#191722", stroke:cor, "stroke-width":2}));
        const letra = criar("text", {x,y:y+4,"text-anchor":"middle",fill:cor,"font-size":11,"font-weight":"bold"});
        letra.textContent = nome[0];
        svg.append(letra);
      }
    }
    if (mapa.dragoes && [mapa.dragoes.inicio, mapa.dragoes.ninho].includes(territorio.id)) {
      svg.append(criar("circle", { cx: x, cy: y, r: 8, fill: "#952121", stroke: "#ffe094" }));
      const letra = criar("text", { x, y: y + 4, "text-anchor": "middle", fill: "white", "font-size": 12 });
      letra.textContent = territorio.id === mapa.dragoes.inicio ? "A" : "B";
      svg.append(letra);
    }
    svg.append(criar("polygon", { points, "data-casa": territorio.id, fill: "transparent", stroke: "#222a33", "stroke-width": .7 }));
  }
  svg.setAttribute("viewBox", [minX - margem, minY - margem,
    maxX - minX + 2 * margem, maxY - minY + 2 * margem].join(" "));
  return svg;
};

TD.simbolosElementos = {
  Fogo: ["#ff8534","M0 -8 Q9 0 5 5 Q0 10 -5 5 Q-8 2 -5 -3 L-3 0 Z"],
  Água: ["#4ddcff","M0 -8 Q-11 6 0 7 Q11 6 0 -8"],
  Terra: ["#e9bc78","M-8 5 L-2 -6 L1 -1 L4 -4 L8 5 Z"],
  Ar: ["#daffeb","M-7 -2 H3 C9 -2 6 -9 2 -6 L3 -4 Q6 -5 4 -4 H-7 Z M-7 0 H4 Q10 2 5 6 H2 V4 H5 Q7 2 4 2 H-7 Z"]
};

TD.RenderTabuleiro = class RenderTabuleiro {
  constructor(svg, estado, config, artesDosObjetivos = sortearArtesDosObjetivos(estado.tabuleiro)) {
    this.svg = svg;
    this.estado = estado;
    this.config = config;
    this.artesDosObjetivos = artesDosObjetivos;
    this.raio = config.tabuleiro.raioHex;
    this.consulta = window.matchMedia(config.tabuleiro.consultaVertical);
    this.arraste = null;
    this.arrasteMapa = null;
    this.toques = new Map();
    this.ultimoToqueMapa = null;
    this.toqueMapa = null;
    this.pinca = null;
    this.ignorarCliqueAposArraste = false;
    this.escolhendoForte = false;
    this.alvosDaCarta = null;
    this.botaoGrupo = document.getElementById("btn-mover-grupo");
    this.atalhosDaCidade = document.querySelectorAll("[data-atalho-cidade]");
    this.zoom = 100;
    this.svg.parentElement.addEventListener("wheel", evento => {
      if (evento.deltaY === 0) return;
      evento.preventDefault();
      // O touchpad envia a pinça como wheel com Ctrl.
      const nivel = evento.ctrlKey ? this.zoom * Math.exp(-evento.deltaY / 100)
        : this.zoom - Math.sign(evento.deltaY) * 10;
      this._ajustarZoom(nivel, evento);
    }, { passive: false });

    this.svg.setAttribute("role", "group");
    this._desenhar();
    this._marcarDestinos();
    this.svg.addEventListener("click", e => {
      if (this.ignorarCliqueAposArraste && e.detail > 0) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    this.svg.addEventListener("click", e => this._aoClicar(e));
    this.svg.addEventListener("dblclick", e => {
      if (this.alvosDaCarta) return;
      const ficha = e.target.closest(".ficha-movel");
      if (!ficha || this.ignorarCliqueAposArraste) return;
      this.estado.selecionarGrupo(this._idDaFicha(ficha));
    });
    this.botaoGrupo.addEventListener("click", e => {
      const peca = this.estado.pecaSelecionada;
      if (peca && this.estado.selecionarGrupo(peca.id) && e.detail === 0) this._focarDestino();
    });
    for (const botao of this.atalhosDaCidade) {
      botao.addEventListener("click", () => {
        if (botao.hidden) return;
        botao.focus({ preventScroll: true });
        if (botao.dataset.atalhoCidade === "reforcos") {
          this.mostrarReforcos = !this.mostrarReforcos;
          this._marcarDestinos();
          const primeiro = this.camReforcos.firstElementChild;
          if (primeiro) {
            const area = this.svg.parentElement.getBoundingClientRect();
            const alvo = primeiro.getBoundingClientRect();
            if (alvo.left < area.left || alvo.right > area.right || alvo.top < area.top || alvo.bottom > area.bottom) {
              this.svg.parentElement.scrollBy({
                left: alvo.left + alvo.width / 2 - area.left - area.width / 2,
                top: alvo.top + alvo.height / 2 - area.top - area.height / 2,
                behavior: "instant"
              });
            }
          }
          return;
        }
        if (botao.dataset.atalhoCidade === "obras" && !this.estado.obrasDaCidadeParaConcluir().length) {
          const [forte] = this.estado.fortesParaConcluir();
          if (forte) this.estado.concluirForte(this.estado.jogadorAtual.id, forte.id);
          return;
        }
        this.estado.eventos.emit("cidade:solicitada", { id: botao.dataset.cidadeId, acao: botao.dataset.atalhoCidade });
      });
    }
    // O navegador pode devolver o foco à cidade ao fechar um painel por toque.
    document.addEventListener("pointerdown", e => {
      this.svg.classList.toggle("entrada-toque", e.pointerType === "touch");
    }, true);
    document.addEventListener("keydown", () => this.svg.classList.remove("entrada-toque"), true);
    this.svg.addEventListener("keydown", e => this._aoTeclar(e));
    this.svg.addEventListener("pointerdown", e => this._iniciarArraste(e));
    this.svg.addEventListener("pointermove", e => this._acompanharArraste(e));
    this.svg.addEventListener("pointerup", e => this._soltarFicha(e));
    this.svg.addEventListener("pointercancel", e => this._encerrarPonteiro(e));
    this.svg.addEventListener("lostpointercapture", e => {
      if (e.target === this.svg) this._encerrarPonteiro(e);
    });
    const cancelarGestos = () => this._cancelarGestosMapa();
    window.addEventListener("blur", cancelarGestos);
    window.addEventListener("pagehide", cancelarGestos);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelarGestos();
    });
    this.svg.addEventListener("pointerleave", e => {
      if (!this.svg.hasPointerCapture(e.pointerId)) this._encerrarPonteiro(e);
    });
    estado.eventos.on("construcao:destruida", alvo => this._animarDestruicao(alvo));
    estado.eventos.on("vidente:revelou", () => {
      this._desenharFichas();
      this._marcarDestinos();
    });
    estado.eventos.on("selecao:mudou", () => {
      if (this.arraste && !estado.pecasSelecionadas.some(peca => peca.id === this.arraste.pecaId)) this._encerrarArraste();
      this._marcarDestinos();
    });
    estado.eventos.on("forte:previa", equipes => {
      this.novasPrevias = new Set([...equipes.keys()].filter(id => !this.fortesEmPrevia?.has(id)));
      this.fortesEmPrevia = equipes;
      this.ajudantesEmPrevia = new Set([...equipes.values()].map(e => e[1]).filter(Boolean));
      this._desenharFichas();
      this.novasPrevias.clear();
    });
    estado.eventos.on("forte:alternar-escolha", () => {
      if (this.escolhendoForte || (estado.jogadorAtual.ehHumano && estado.locaisParaConstruirForte().length)) {
        this._definirEscolhaForte(!this.escolhendoForte);
      }
    });
    for (const tipo of ["operario", ...TD.Combate.ordemDosAtaques, "grupo"]) {
      estado.eventos.on(`${tipo}:moveu`, () => this._desenharFichas());
    }
    estado.eventos.on("fenix:invocada", () => this._desenharFichas());
    estado.eventos.on("besouro:invocado", () => this._desenharFichas());
    estado.eventos.on("combate:mudou", () => {
      this._desenharFichas();
      this._marcarDestinos();
    });
    estado.eventos.on("recursos:partilhados", () => {
      if (estado.fase === "compra") this._marcarDestinos();
    });
    estado.eventos.on("heroi:evoluiu", () => {
      this._desenharFichas();
      this._marcarDestinos();
    });
    estado.eventos.on("cartas-fase:mudou", () => {
      this._desenharFichas();
      this._marcarDestinos();
    });
    estado.eventos.on("carta-mapa:alvos", selecao => {
      const mudouModo = Boolean(this.alvosDaCarta) !== Boolean(selecao);
      this.alvosDaCarta = selecao;
      if (mudouModo) this._desenharFichas();
      this._marcarDestinos();
    });
    estado.eventos.on("treino:mudou", ({ operarioDoForte } = {}) => {
      const fichaEmObra = operarioDoForte && !TD.animacoesReduzidas
        ? this.camOperarios.querySelector(`.operario-em-obra[data-operario-id="${operarioDoForte.id}"]`) : null;
      this._desenharFichas();
      if (fichaEmObra) this.animarRetornoDoForte(operarioDoForte, fichaEmObra);
      if (this.escolhendoForte && !estado.locaisParaConstruirForte().length) this._definirEscolhaForte(false);
      else this._marcarDestinos();
    });
    estado.eventos.on("recolha:mudou", () => {
      this._atualizarTerrenosProdutores();
      this._marcarDestinos();
    });
    estado.eventos.on("turno:mudou", () => {
      this.mostrarReforcos = false;
      this.camReforcos.replaceChildren();
      if (this.escolhendoForte) this._definirEscolhaForte(false);
      this._desenharFichas();
      this._atualizarTerrenosProdutores();
      this._desenharOcupacao();
      this._marcarDestinos();
    });
    estado.eventos.on("estrutura:moveu", () => {
      this._desenhar();
      this._marcarDestinos();
    });
    // Ao girar o celular / redimensionar, redesenha na orientação certa.
    this.consulta.addEventListener("change", () => {
      this._cancelarGestosMapa();
      this._desenhar();
      this._marcarDestinos();
    });
    window.addEventListener("resize", () => this._atualizarBotaoGrupo());
    this.svg.parentElement.addEventListener("scroll", () => this._atualizarEnquadramento(), { passive: true });
  }

  get vertical() { return this.consulta.matches; }

  enquadrarCidadeInicial(humano = this.estado.jogadorLocal, zoom = 260) {
    const { tabuleiro } = this.estado;
    const cidade = [...tabuleiro.cidades.values()].find(cidade => cidade.faccao === humano?.faccao);
    if (!cidade) return;

    this.enquadrarTerritorio(cidade.territorio, zoom);
  }

  enquadrarTerritorio(id, zoom) {
    const { x, y } = this._centro(this.estado.tabuleiro.obter(id));
    const area = this.svg.parentElement;
    const { left, top } = area.getBoundingClientRect();
    const alturaVisivel = Math.min(area.clientHeight, window.innerHeight - top);
    this.cancelarCamera?.();
    this._ajustarZoom(zoom, {
      clientX: left + area.clientWidth / 2,
      clientY: top + alturaVisivel / 2
    }, new DOMPoint(x, y));
  }

  configurarCameraIA(botao) {
    const chave = "tabuleiro-digital.seguir-ia";
    const area = this.svg.parentElement;
    const estado = this.estado;
    this.seguirIA = true;
    try { this.seguirIA = localStorage.getItem(chave) !== "false"; } catch { /* Armazenamento indisponível. */ }
    const atualizar = () => {
      botao.setAttribute("aria-pressed", String(this.seguirIA));
      botao.title = this.seguirIA ? "Parar de seguir a IA" : "Seguir movimentos da IA";
    };
    const interromper = () => this.cancelarCamera?.();
    area.addEventListener("pointerdown", interromper, { passive: true });
    area.addEventListener("wheel", interromper, { passive: true });
    botao.addEventListener("click", () => {
      interromper();
      this.seguirIA = !this.seguirIA;
      this.vistaAnterior = null;
      try { localStorage.setItem(chave, String(this.seguirIA)); } catch { /* Vale nesta partida. */ }
      atualizar();
    });
    estado.eventos.on("turno:mudou", () => {
      if (!this.vistaAnterior || estado.fase === "fim" || !estado.jogadorAtual.ehHumano) return;
      this._deslizarCamera(this.vistaAnterior);
      this.vistaAnterior = null;
    });
    atualizar();
  }

  enquadrarRaizes() {
    const raiz = this.svg.querySelector(".raiz-ativa");
    if (!raiz) return;
    if (this.zoom < 150) this._ajustarZoom(150);
    const area = this.svg.parentElement;
    const vista = area.getBoundingClientRect();
    const alvo = raiz.getBoundingClientRect();
    return this._deslizarCamera({
      left: area.scrollLeft + alvo.left + alvo.width / 2 - vista.left - area.clientWidth / 2,
      top: area.scrollTop + alvo.top - vista.top - Math.min(area.clientHeight, innerHeight - vista.top) / 2
    });
  }

  acompanharColeta(territorio) {
    return this._centralizarNoMapa(territorio, true);
  }

  _centralizarNoMapa(territorio, coleta = false) {
    if (coleta && (this.arrasteMapa || this.pinca)) return;
    const area = this.svg.parentElement;
    const matriz = this.svg.getScreenCTM();
    if (!matriz) return;
    const { x, y } = this._centro(territorio);
    const alvo = new DOMPoint(x, y).matrixTransform(matriz);
    const { left, top } = area.getBoundingClientRect();
    const altura = Math.min(area.clientHeight, window.innerHeight - top);
    if (coleta && this.estado.reservasNaturais && alvo.x - left >= 50 && alvo.x - left <= area.clientWidth - 50 &&
        alvo.y - top >= 100 && alvo.y - top <= altura - 40) return;
    return this._deslizarCamera({
      left: area.scrollLeft + alvo.x - left - area.clientWidth / 2,
      top: area.scrollTop + alvo.y - top - altura / 2
    }, coleta ? 280 : 520);
  }

  _deslizarCamera({ left, top }, limiteMs = 520) {
    this.cancelarCamera?.();
    const area = this.svg.parentElement;
    const x = area.scrollLeft, y = area.scrollTop;
    const dx = Math.max(0, Math.min(left, area.scrollWidth - area.clientWidth)) - x;
    const dy = Math.max(0, Math.min(top, area.scrollHeight - area.clientHeight)) - y;
    const distancia = Math.hypot(dx, dy);
    if (distancia < 2) return;
    if (TD.animacoesReduzidas) {
      area.scrollTo(x + dx, y + dy);
      return;
    }
    const duracao = Math.min(limiteMs, 220 + distancia * .45);
    return new Promise(resolve => {
      const inicio = tempoDoMapa();
      let quadro;
      const finalizar = () => {
        if (TD.relogio) TD.relogio.cancelar(quadro);
        else cancelAnimationFrame(quadro);
        this.cancelarCamera = null;
        resolve();
      };
      const mover = agora => {
        const t = Math.max(0, Math.min(1, (agora - inicio) / duracao));
        const progresso = t * t * (3 - 2 * t);
        area.scrollTo(x + dx * progresso, y + dy * progresso);
        if (t < 1) quadro = quadroDoMapa(mover);
        else finalizar();
      };
      this.cancelarCamera = finalizar;
      quadro = quadroDoMapa(mover);
    });
  }

  _mostrarAcaoIA(territorio, destino = territorio) {
    if (!this.seguirIA || this.estado.jogadorAtual.ehHumano || !territorio || this.arrasteMapa || this.pinca) return;
    const area = this.svg.parentElement;
    const matriz = this.svg.getScreenCTM();
    if (!matriz) return;
    const { left, top } = area.getBoundingClientRect();
    const largura = area.clientWidth;
    const altura = Math.min(area.clientHeight, window.innerHeight - top);
    const projetar = t => {
      const { x, y } = this._centro(t);
      return new DOMPoint(x, y).matrixTransform(matriz);
    };
    const a = projetar(territorio);
    const b = projetar(destino);
    const margem = this.raio * Math.hypot(matriz.a, matriz.b);
    // Evita deslocar a câmera entre peças próximas que já estão visíveis.
    if ([a, b].every(p => p.x >= left + margem && p.x <= left + largura - margem &&
        p.y >= top + margem && p.y <= top + altura - margem)) return;
    this.vistaAnterior ??= { left: area.scrollLeft, top: area.scrollTop };
    return this._deslizarCamera({
      left: area.scrollLeft + (a.x + b.x) / 2 - left - largura / 2,
      top: area.scrollTop + (a.y + b.y) / 2 - top - altura / 2
    });
  }

  _ajustarZoom(nivel, posicao, ponto) {
    const zoom = Math.max(80, Math.min(600, nivel));
    if (zoom === this.zoom && !ponto) return;
    if (zoom !== this.zoom) this._encerrarArraste();
    const area = this.svg.parentElement;
    const { left, top } = area.getBoundingClientRect();
    const clientX = posicao?.clientX ?? left + area.clientWidth / 2;
    const clientY = posicao?.clientY ?? top + area.clientHeight / 2;
    const ancora = ponto ?? this._pontoSvg({ clientX, clientY });
    this.zoom = zoom;
    this.svg.style.setProperty("--zoom-mapa", `${zoom}%`);
    this.svg.classList.toggle("mapa-ampliado", zoom > 100);
    const matriz = this.svg.getScreenCTM();
    if (ancora && matriz) {
      const depois = ancora.matrixTransform(matriz);
      area.scrollTo(area.scrollLeft + depois.x - clientX, area.scrollTop + depois.y - clientY);
    }
    this._atualizarEnquadramento();
  }

  _atualizarEnquadramento() {
    this._atualizarBotaoGrupo();
    this.estado.eventos.emit("mapa:enquadramento");
  }

  /**
   * Converte um ponto do tabuleiro "deitado" para a tela.
   * Em pé: gira 90° para o lado da Facção Rubra (oeste) ficar embaixo.
   */
  _tela(p) { return this.vertical ? { x: p.y, y: -p.x } : p; }

  _centro(t) { return this._tela(TD.Hex.axialParaPixel(t.q, t.r, this.raio)); }

  _vertices(t) {
    const c = TD.Hex.axialParaPixel(t.q, t.r, this.raio);
    return TD.Hex.vertices(c.x, c.y, this.raio).map(p => this._tela(p));
  }

  _el(nome, attrs = {}, pai) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", nome);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (pai) pai.appendChild(el);
    return el;
  }

  _pontos(pts) { return pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "); }

  ilustrarTerritorio(territorio, centro, raio, vertical) {
    return ilustrarHexagono((nome, atributos) => this._el(nome, atributos), {
      territorio, centro, raio, vertical, faccao: this.estado.tabuleiro.cidades.get(territorio.cidade)?.faccao,
      exaustao: desgasteVisual(this.estado, territorio.id),
      santuario: this.estado.tabuleiro.mapa.santuario, bosque: this.estado.tabuleiro.mapa.bosque, altar: this.estado.altarDeChamas,
      arteObjetivo: this.estado.marcha ? null : this.artesDosObjetivos.get(territorio.id), valor: this.estado.marcha ? 0 : this.estado.pontosDoTerritorio(territorio)
    });
  }

  _desenhar() {
    const tab = this.estado.tabuleiro;
    const raio = this.raio;
    this.svg.replaceChildren();
    this.svg.classList.toggle("vertical", this.vertical);

    // Limites para o viewBox.
    const caixas = new Map(tab.todos().map(t => {
      const pontos = this._vertices(t);
      return [t.id, {
        minX: Math.min(...pontos.map(p => p.x)), maxX: Math.max(...pontos.map(p => p.x)),
        minY: Math.min(...pontos.map(p => p.y)), maxY: Math.max(...pontos.map(p => p.y))
      }];
    }));
    const territorios = [...caixas.values()];
    const limites = {
      minX: Math.min(...territorios.map(c => c.minX)), maxX: Math.max(...territorios.map(c => c.maxX)),
      minY: Math.min(...territorios.map(c => c.minY)), maxY: Math.max(...territorios.map(c => c.maxY))
    };

    const { minX, maxX, minY, maxY } = limites;
    const m = this.config.tabuleiro.margem;
    const largura = (maxX - minX + 2 * m).toFixed(1);
    const altura = (maxY - minY + 2 * m).toFixed(1);
    this.svg.setAttribute("viewBox", `${(minX - m).toFixed(1)} ${(minY - m).toFixed(1)} ${largura} ${altura}`);
    this.svg.parentElement.style.setProperty("--proporcao-mapa", `${largura} / ${altura}`);

    this.camTerritorios = this._el("g", { class: "camada-territorios" }, this.svg);
    this.camDestaque = this._el("g", { class: "camada-destaque" }, this.svg);
    this.camOcupacao = this._el("g", { class: "camada-ocupacao" }, this.svg);
    this.camFortes = this._el("g", { class: "camada-fortes" }, this.svg);
    this.camOperarios = this._el("g", { class: "camada-operarios" }, this.svg);
    this.camCombate = this._el("g", { class: "camada-combate" }, this.svg);
    this.camReforcos = this._el("g", { class: "camada-reforcos" }, this.svg);

    // Territórios
    for (const t of tab.todos()) {
      const terreno = TD.TERRENOS[t.tipo];
      const cidade = tab.cidades.get(t.cidade);
      const g = this._el("g", { class: `territorio tipo-${t.tipo}`, "data-id": t.id }, this.camTerritorios);
      const valor = this.estado.marcha ? 0 : this.estado.pontosDoTerritorio(t);
      g.appendChild(this.ilustrarTerritorio(t, this._centro(t), raio, this.vertical));
      this._el("polygon", { points: this._pontos(this._vertices(t)), fill: "transparent" }, g);
      const titulo = this._el("title", {}, g);
      titulo.textContent = cidade?.nome || terreno.curto;
      if (t.id === tab.mapa.bosque?.arvore) titulo.textContent = "Nordrassil · Árvore do Mundo";
      if (t.id === tab.mapa.santuario) titulo.textContent = "Crânio das Tempestades";
      if (t.id === this.estado.altarDeChamas) {
        titulo.textContent = "Altar de Chamas · Termine o turno com 3 unidades aqui";
      }
      if (this.estado.raciais && cidade?.faccao === "elfos") {
        titulo.textContent = "Árvore da Eternidade";
        const { x, y } = this._centro(t);
        const marca = this._el("g", { class: "arvore-eternidade", transform: `translate(${x} ${y - raio * .72})` }, g);
        this._el("circle", { r: 8, fill: "#14392d", stroke: "#ffdc7e" }, marca);
        this._el("path", { d: "M0 -6L-4 -1H-2L-5 3H-1V6H1V3H5L2 -1H4Z", fill: "#acf08a" }, marca);
      }
      if (t.tipo === "objetivo" && valor) {
        titulo.textContent += ` · ${valor} ${valor === 1 ? "ponto" : "pontos"} de vitória`;
      }
    }

    this._desenharFichas();
    this._atualizarTerrenosProdutores();
    this._desenharOcupacao();
  }

  _atualizarTerrenosProdutores() {
    for (const hexagono of this.camTerritorios.querySelectorAll(".tipo-floresta, .tipo-mina")) {
      const territorio = this.estado.tabuleiro.obter(hexagono.dataset.id);
      const terreno = TD.aparenciaDoTerritorio(this.estado, territorio);
      const titulo = hexagono.querySelector("title");
      titulo.textContent = terreno.curto;
      if (this.estado.reservasOcultas?.has(territorio.id)) titulo.textContent += " · Reserva oculta";
      const arte = arteSobreGrama(territorio.tipo, undefined, desgasteVisual(this.estado, territorio.id));
      const imagem = hexagono.querySelector(".arte-sobre-grama");
      const href = arquivoDeArte(arte);
      if (imagem.getAttribute("href") !== href) imagem.setAttribute("href", href);
    }
  }

  _desenharOcupacao() {
    this.camOcupacao.innerHTML = "";
    for (const id of this.estado.cidadesMarcadas) {
      const cidade = this.estado.tabuleiro.cidades.get(id);
      const { x, y } = this._centro(this.estado.tabuleiro.obter(cidade.territorio));
      const cx = x + this.raio * 0.63;
      const cy = y - this.raio * 0.12;
      const marcador = this._el("g", {
        class: "marcador-ocupacao",
        "data-territorio-id": cidade.territorio,
        role: "img",
        "aria-label": `${cidade.nome}: marca permanente de ocupação`
      }, this.camOcupacao);
      this._el("circle", { cx, cy, r: this.raio * 0.15 }, marcador);
      this._el("text", { x: cx, y: cy }, marcador).textContent = "/";
    }
  }

  _desenharFichas() {
    this._encerrarArraste();
    this.camFortes.innerHTML = "";
    this.camOperarios.innerHTML = "";
    this.camCombate.innerHTML = "";
    if (this.estado.dragoes) {
      const { filhote, mae } = this.estado.dragoes;
      for (const d of [filhote, mae]) {
        if (!d.dados) continue;
        const { x, y } = this._centro(this.estado.tabuleiro.obter(d.territorioId));
        const sinal = d === filhote ? -1 : 1;
        const r = this.raio * .32;
        const grupo = this._el("g", { class: "dragao-cenario", "data-dragao": d.id,
          transform: `translate(${x + sinal * r} ${y - r * 1.52})`, "pointer-events": "none" }, this.camCombate);
        this._el("circle", { r: r + 1, fill: "#321610", stroke: "#ffe095", "stroke-width": 2 }, grupo);
        const clip = this._el("clipPath", { id: "recorte-" + d.id }, grupo);
        this._el("circle", { r }, clip);
        this._el("image", { href: TD.retratoCriatura(d).imagem, x: -r, y: -r, width: 2*r, height: 2*r,
          "clip-path": "url(#recorte-" + d.id + ")", preserveAspectRatio: "xMidYMid slice" }, grupo);
        this._el("circle", { cx: sinal*r*.84, cy: -r*.6, r: r*.51, fill: "#50191b", stroke: "#ffcf6a" }, grupo);
        this._el("text", { x: sinal*r*.84, y: -r*.36, "text-anchor": "middle", fill: "white",
          "font-size": r*.72, "font-weight": "bold" }, grupo).textContent = d === filhote ? "A" : "B";
      }
    }
    const centros = new Map();
    for (const ficha of this.estado.criaturas.values()) {
      if (ficha.revelada) continue;
      const { x, y } = this._centro(this.estado.tabuleiro.obter(ficha.territorioId));
      const token = TD.fichaCriatura(ficha, x - this.raio * .36, y - this.raio * .42, this.raio * .34);
      if (!this.alvosDaCarta && ficha.vistaPor?.includes(this.estado.jogadorLocal?.id)) {
        token.dataset.espiada = ficha.territorioId;
        token.dataset.territorioId = ficha.territorioId;
        token.setAttribute("pointer-events", "all");
        token.setAttribute("aria-label", "Consultar criatura · " + ficha.territorioId);
      }
      this.camFortes.append(token);
      if (ficha.aliada) this.camFortes.append(TD.fichaCriatura(ficha.aliada, x + this.raio*.36, y - this.raio*.42, this.raio*.34));
    }
    const construtores = new Set(this.estado.jogadorAtual.ehHumano ? this.estado.operariosParaConstruirForte() : []);
    const unidades = this.estado.unidadesDeCombate.filter(u => !this.estado.batalhaAtual?.cartas.devoradas.has(u.id));
    for (const territorio of this.estado.tabuleiro.todos()) {
      const operarios = this.estado.operariosEm(territorio.id).filter(o => !this.estado.cartasFase.armados.has(o.id));
      const tropas = unidades.filter(u => u.territorioId === territorio.id);
      const fortes = this.estado.fortes.filter(f => f.territorioId === territorio.id);
      const criatura = this.estado.criaturas.get(territorio.id);
      const fichas = criatura?.revelada ? this.estado.guardioes(criatura).flatMap(c => Array(c.dados).fill(c)) : [];
      const dados = fichas.length;
      const quantidade = tropas.length + operarios.length + fortes.length + dados;
      if (!quantidade) continue;
      const { x, y } = this._centro(territorio);
      const posicoes = dados || fortes.length || tropas.length > 3 || operarios.length > 3
        ? this._posicoesEmFileiras(quantidade) : this._posicoesPorClasse(tropas, operarios);

      for (const { dx, dy, tamanho } of posicoes.slice(quantidade - dados)) {
        const guardiao = fichas.shift();
        const token = TD.fichaCriatura(guardiao, x + dx * this.raio, y + dy * this.raio, tamanho * this.raio / 2);
        token.classList.add("ficha-combate");
        token.dataset.unidadeId = guardiao.id;
        token.dataset.territorioId = territorio.id;
        token.setAttribute("role", "button");
        token.setAttribute("tabindex", "0");
        this.camFortes.append(token);
      }
      const comPrevia = this.escolhendoForte && operarios.some(o => this.fortesEmPrevia?.has(o.id));
      const livres = comPrevia ? operarios.filter(o => !this.fortesEmPrevia.has(o.id) && !this.ajudantesEmPrevia.has(o)) : [];
      for (const [indice, peca] of [...tropas, ...operarios, ...fortes].entries()) {
        const { dx, dy, tamanho, angulo } = posicoes[indice];
        const centroX = x + dx * this.raio;
        const centroY = y + dy * this.raio;
        const largura = tamanho * this.raio;
        if (indice < tropas.length) {
          if (this.estado.elementos || this.estado.prisioneiros) centros.set(peca, {peca, centroX, centroY, largura});
          this._desenharFichaCombate(peca, centroX, centroY, largura);
        }
        else if (indice < tropas.length + operarios.length) {
          const livre = livres.indexOf(peca);
          if (livre >= 0) {
            // A base do hexágono fica reservada ao preço, inclusive para o peão número 3.
            const lado = livre % 2 ? .67 : -.67;
            this._desenharFichaOperario(peca, x + lado * this.raio, y + this.raio * .12,
              this.raio * .4, { construtor: construtores.has(peca) });
          } else this._desenharFichaOperario(peca, centroX, centroY, largura, { angulo, construtor: construtores.has(peca) });
        } else if (this.estado.obraEmAndamento(peca) && quantidade === 1) {
          this._desenharFichaForte(peca, x, y, this.raio);
        } else this._desenharFichaForte(peca, centroX, centroY, largura);
      }
    }
    if (this.estado.marcha) {
      for (const [letra,id] of Object.entries(this.estado.marcha.locais)) {
        const {x,y} = this._centro(this.estado.tabuleiro.obter(id));
        const classe = {A:"Infantaria", B:"Distância", C:"Voadora"}[letra];
        const g = this._el("g",{class:"selo-ritual","data-ritual":letra,"pointer-events":"none",
          transform:"translate("+x+" "+y+") scale("+this.raio/50+")"},this.camFortes);
        this._el("image",{href:arteRitual(letra),x:-39,y:-42,width:78,height:78},g);
        this._el("rect",{x:-26,y:24,width:52,height:18,rx:5,fill:classe?"#392048":"#143f45",stroke:"#ffda87"},g);
        const estilo = {"text-anchor":"middle",fill:"#fff4c5","font-size":8,"font-weight":700};
        this._el("text",{...estilo,y:32},g).textContent = classe ? "Cripta" : "Templo";
        this._el("text",{...estilo,y:40},g).textContent = classe || "Evolução";
      }
    }
    if (this.estado.prisioneiros) {
      this.selosResgate = new Map();
      const camada = this._el("g", {"pointer-events":"none"}, this.camCombate);
      const centro = id => this._centro(this.estado.tabuleiro.obter(id));
      for (const [a,b] of this.estado.tabuleiro.mapa.muralhas) {
        const p = centro(a), q = centro(b);
        const angulo = Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
        const muro = this._el("g", {class:"muralha", transform:
          `translate(${(p.x+q.x)/2} ${(p.y+q.y)/2}) rotate(${angulo}) scale(${this.raio/100})`}, camada);
        this._el("rect",{x:-8,y:-47,width:16,height:94,rx:3,fill:"#40312d",stroke:"#ffdc94","stroke-width":3},muro);
        for (const y of [-38,-12,14]) this._el("rect",{x:-6,y,width:12,height:18,fill:"#caa77b"},muro);
      }
      for (const [faccao,id] of Object.entries(this.estado.prisioneiros)) {
        const {x,y} = centro(id);
        const raca = TD.CONFIG.faccoes[faccao];
        const presa = p => {
          const f = centros.get(p);
          if (f) return `translate(${f.centroX} ${f.centroY + f.largura*.94}) scale(${f.largura/90})`;
        };
        const selo = this._el("g",{class:"prisioneiro","data-casa":id,"data-faccao":faccao,
          transform:presa(this.estado.escoltaPrisioneiro(faccao)) ||
            `translate(${x + (faccao==="rubra"?-1:1)*this.raio*.22} ${y}) scale(${this.raio/145})`},camada);
        this.selosResgate.set(faccao,{selo,presa});
        this._el("title",{},selo).textContent = "Prisioneiro · " + raca.nome;
        this._el("circle",{r:26,fill:"#201817",stroke:raca.cor,"stroke-width":6},selo);
        this._el("path",{d:"M-10 -3V-9a10 10 0 0 1 20 0v6",fill:"none",stroke:"#ffdf90","stroke-width":5},selo);
        this._el("rect",{x:-15,y:-4,width:30,height:21,rx:4,fill:"#ffdf90"},selo);
        this._el("circle",{cy:6,r:4,fill:"#402318"},selo);
      }
    }
    const elementos = this.estado.elementos;
    if (elementos) {
      const simbolos = TD.simbolosElementos;
      for (const local of new Set(Object.values(elementos.casas))) {
        const {x,y} = this._centro(this.estado.tabuleiro.obter(local));
        const tropas = unidades.filter(u => u.territorioId === local);
        const nomes = this.estado.elementosEm(local);
        const grupos = new Map();
        for (const nome of nomes) {
          const id = elementos.vinculos?.[nome];
          const dono = id === null ? null : tropas.find(u => u.id === id) ||
            this.estado.portadorElemento(nome) || tropas.find(u => u.heroi) || tropas[0];
          const ficha = centros.get(dono);
          if (!grupos.has(ficha)) grupos.set(ficha, []);
          grupos.get(ficha).push(nome);
        }
        for (const [ficha, lista] of grupos) lista.forEach((nome,i) => {
          const [cor,d] = simbolos[nome];
          const r = this.raio;
          const portador = ficha?.peca;
          const raio = ficha ? ficha.largura * .30 : r * .18;
          const par = Math.min(2, lista.length - 2 * Math.floor(i / 2));
          const cx = ficha ? ficha.centroX + (i % 2 - (par-1)/2) * raio * 2.15
            : x + (i-(lista.length-1)/2)*r*.39;
          const cy = ficha ? ficha.centroY + (i < 2 ? 1 : -1) * ficha.largura * .48 : y+r*.52;
          const ativo = !this.alvosDaCarta && !this.estado.combateEmResolucao &&
            !this.escolhendoForte && this.estado.jogadorAtual.ehHumano;
          const grupo = this._el("g", {class:"elemento-cenario", "data-elemento":nome,
            transform:"translate(" + cx + " " + cy + ") scale(" + raio/10 + ")",
            "pointer-events":ativo ? "all" : "none"}, this.camCombate);
          if (ativo) {
            grupo.style.cursor = "pointer";
            grupo.setAttribute("role", "button");
            grupo.setAttribute("tabindex", "0");
            grupo.setAttribute("aria-label", nome + " · " + TD.poderesElementos[nome].nome);
            const abrir = ev => {
              ev.stopPropagation();
              this._consultarElemento(nome, cor);
            };
            grupo.onclick = abrir;
            grupo.onkeydown = ev => {
              if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrir(ev); }
            };
          }
          this._el("circle",{r:10,fill:"#191722",stroke:portador ? "#ffcf63" : "#ccc","stroke-dasharray":ativo && !portador ? "3 2" : "none","stroke-width":1.2},grupo);
          this._el("path",{d,fill:cor},grupo);
        });
      }
    }
  }

  _posicoesPorClasse(tropas, operarios) {
    const posicoesDasTropas = tropas.map((_, i) => {
      const dx = (i - (tropas.length - 1) / 2) * 0.52;
      return { dx, dy: Math.abs(dx) > 0.3 ? -0.34 : -0.46, tamanho: 0.50 };
    });
    const espacosDosOperarios = [
      { dx: -0.44, dy: 0.22, angulo: -19 },
      { dx: 0.43, dy: 0.21, angulo: 13 },
      { dx: 0.025, dy: 0.59, angulo: -7 }
    ];
    // Mantém a posição ligada ao número da ficha sempre que houver vaga.
    const livres = new Set(espacosDosOperarios.keys());
    const posicoesDosOperarios = operarios.map(operario => {
      const preferida = (operario.numero - 1) % espacosDosOperarios.length;
      const posicao = livres.has(preferida) ? preferida : livres.values().next().value;
      livres.delete(posicao);
      return { ...espacosDosOperarios[posicao], tamanho: 0.54 };
    });
    return [...posicoesDasTropas, ...posicoesDosOperarios];
  }

  _posicoesEmFileiras(quantidade) {
    const colunas = Math.ceil(Math.sqrt(quantidade));
    const linhas = Math.ceil(quantidade / colunas);
    // A fileira central comporta uma ficha a mais perto das bordas inclinadas.
    const fichasPorLinha = quantidade === 7 ? [2, 3, 2]
      : Array.from({ length: linhas }, (_, linha) => Math.min(colunas, quantidade - linha * colunas));
    const passo = quantidade <= 7 ? 0.54 : 1.34 / colunas;
    const passoVertical = quantidade === 7 ? 0.47 : passo;
    const tamanho = quantidade === 1 ? 0.62 : passo - 0.03;
    return fichasPorLinha.flatMap((fichas, linha) => Array.from({ length: fichas }, (_, coluna) => ({
      dx: (coluna - (fichas - 1) / 2) * passo,
      dy: (linha - (linhas - 1) / 2) * passoVertical,
      tamanho
    })));
  }

  _desenharFichaCombate(unidade, x, y, tamanho) {
    const jogador = this.estado.jogadores.find(j => j.id === unidade.jogadorId);
    const movel = this.estado.jogadorAtual.ehHumano && this.estado.podeMover(unidade);
    const consultar = !this.alvosDaCarta && (!this.estado.combateEmResolucao || this.estado.batalhaAtual);
    const { nivel } = this.estado.perfilUnidade(unidade.tipo, unidade.jogadorId);
    const cartas = this.estado.cartasFase;
    const efeito = (cartas.enraizadas.has(unidade.armado || unidade) || cartas.raizesPreparadas.has(unidade.armado || unidade)) ? "Raiz da Ruína"
      : unidade.armado ? "Apelo às Armas" : cartas.rapidas.has(unidade) ? "Rapidez" : "";
    const acao = movel ? "Selecionar" : "Consultar";
    const faccao = this.config.faccoes[jogador.faccao]?.nome || jogador.nome;
    const rotulo = `${acao} ${this.estado.rotuloDaTropa(unidade, nivel)} · ${faccao}${efeito ? ` · ${efeito}` : ""}`;
    const besouros = unidade.heroi ? unidade.fenix ? 1 : unidade.besouros || 0 : 0;
    const href = unidade.metamorfose ? "#ic-metamorfose" : unidade.avatar ? "#ic-avatar" : "#" + (unidade.heroi ? TD.iconeDaMiniatura("heroi", unidade.nivel) : TD.iconeDaMiniatura(unidade.tipo, nivel));
    const arte = this._arteEmCampo(href, TD.figuraEmCampo(this.estado, unidade, jogador, nivel, href));
    const ficha = this._el(besouros ? "g" : "use", {
      ...(besouros ? { transform: `translate(${x - tamanho / 2} ${y - tamanho / 2}) scale(${tamanho / 40})` } : arte),
      class: `ficha-combate ficha-${unidade.tipo}${movel ? " ficha-movel" : ""}`,
      "data-unidade-id": unidade.id,
      [`data-${unidade.tipo}-id`]: unidade.id,
      "data-territorio-id": unidade.territorioId,
      ...(efeito ? { "data-efeito-carta": efeito } : {}),
      ...(consultar ? { tabindex: 0, role: "button", "aria-label": rotulo + (besouros ? unidade.fenix ? " · Fênix" : ` · Besouros: ${besouros}` : "") } : { "aria-hidden": "true" }),
      x: x - tamanho / 2, y: y - tamanho / 2, width: tamanho, height: tamanho,
      color: jogador.cor
    }, this.camCombate);
    if (besouros) {
      this._el("use", { ...arte, width: 40, height: 40 }, ficha);
      // A própria ficha leva os acompanhantes durante o arraste e o movimento.
      for (let i = 0; i < besouros; i++) {
        this._el("use", { href: unidade.fenix ? "#ic-inv-fenix" : "#ic-inv-besouro", class: "besouro-mapa",
          x: 13 + (i - (besouros - 1) / 2) * 14, y: 28, width: 14, height: 14,
          "aria-hidden": "true", "pointer-events": "none" }, ficha);
      }
    }
    if (efeito === "Raiz da Ruína") this._desenharRaizes(this.camCombate, x, y, tamanho, unidade.armado || unidade);
  }

  _arteEmCampo(icone, figura) {
    return { href: TD.usarFiguras ? figura : icone, "data-icone-campo": icone, "data-figura-campo": figura };
  }

  _desenharRaizes(camada, x, y, tamanho, peca) {
    const grupo = this._el("g", { class: "raizes-ficha", "pointer-events": "none", "aria-hidden": "true",
      transform: `translate(${x} ${y}) scale(${tamanho / 40})` }, camada);
    if (this.estado.cartasFase.enraizadas.has(peca)) grupo.classList.add("raiz-ativa");
    const d = "M-19 1 Q-17 14 -5 14 L1 19 9 15 Q18 13 19 0 M-13 11 l-6 3 -3 5 M-6 14 l-5 7 M9 15 l5 6 M15 10 l6 4 M-5 14 l-4 -6 M9 15 l3 -8";
    for (const [stroke, largura] of [["#32152c", 5], ["#ffb478", 2]]) {
      this._el("path", { d, fill: "none", stroke, "stroke-width": largura, "stroke-linecap": "round" }, grupo);
    }
  }

  _andaimeDoForte(pai, x, y, t) {
    this._el("use", { href: "#ic-edificio-andaime", x: x - t*.4, y: y - t*.39,
      width: t, height: t*.6, "pointer-events": "none" }, pai);
  }

  _previaDeForte(peao, origemX, origemY) {
    const { x: centro, y: meio } = this._centro(this.estado.tabuleiro.obter(peao.territorioId));
    const y = meio - this.raio * .18;
    const locais = this.estado.operariosEm(peao.territorioId).filter(o => this.fortesEmPrevia.has(o.id));
    const imediata = this.fortesEmPrevia.get(peao.id).length === 2;
    const ouro = imediata ? 3 : TD.Construcoes.custoEmOuro;
    const madeira = imediata ? 3 : TD.Construcoes.custoEmMadeira;
    const dupla = locais.length > 1;
    const t = this.raio * (dupla ? .79 : 1.18);
    const x = centro + (dupla ? (locais[0] === peao ? -.39 : .39) * this.raio : 0);
    const grupo = this._el("g", { class: "ficha-operario ficha-construtora previa-forte", color: this.estado.jogadorAtual.cor,
      "data-operario-id": peao.id, "data-territorio-id": peao.territorioId, tabindex: 0,
      role: "button", "aria-pressed": "true", "aria-label": (imediata ? "Forte imediato" : "Forte em obras") + " · " + peao.territorioId + " · " + ouro + " ouro e " + madeira + " madeira" }, this.camOperarios);
    this._el("circle", { cx: x, cy: y, r: t*.45, fill: "transparent" }, grupo);
    const obra = this._el("g", {}, grupo);
    if (!imediata) this._andaimeDoForte(obra, x, y, t);
    this._el("use", { href: imediata ? "#ic-forte" : "#ic-forte-em-obras", x: x-t/2, y: y-t/2, width: t, height: t }, obra);
    const trabalhador = this._el("use", { href: "#ic-operario", x: x+t*.08, y: y+t*.02,
      width: t*.49, height: t*.49 }, grupo);
    if (imediata) this._el("use", { href: "#ic-operario", x: x-t*.57, y: y+t*.02,
      width: t*.49, height: t*.49 }, grupo);
    const escala = this.raio * (dupla ? .008 : .014);
    const custo = this._el("g", { class: "custo-forte-mapa",
      transform: "translate(" + x + " " + (meio + this.raio*.62) + ") scale(" + escala + ")" }, grupo);
    this._el("rect", { x: -39, y: -12, width: 78, height: 24, rx: 6, fill: "#24332a", stroke: "#b4aa78" }, custo);
    for (const [recurso, valor, dx] of [["ouro", ouro, -37], ["madeira", madeira, 1]]) {
      this._el("use", { href: "#ic-recurso-" + recurso, x: dx, y: -10, width: 20, height: 20 }, custo);
      this._el("text", { x: dx+21, y: 7, fill: "#fff3ca", "font-size": 19, "font-weight": 700 }, custo).textContent = valor;
    }
    if (!this.novasPrevias?.has(peao.id) || TD.animacoesReduzidas) return;
    const mover = (dx, dy) => ({ transform: "translate(" + dx + "px," + dy + "px)" });
    trabalhador.animate([mover(origemX-x-t*.325, origemY-y-t*.265),
      { ...mover(-t*.325, -t*.265), offset: .52 }, mover(0, 0)], { duration: 480, easing: "ease-in-out" });
    obra.animate([{ ...mover(0, t*.18), opacity: 0 }, { ...mover(0, -t*.04), opacity: 1 }, mover(0, 0)],
      { delay: 230, duration: 290, fill: "backwards", easing: "ease-out" });
  }

  _animarDestruicao({ forte, ritual }) {
    const ficha = this.camFortes.querySelector(ritual
      ? '[data-ritual="' + ritual + '"]' : '[data-forte-id="' + forte + '"]');
    const arte = ficha?.querySelector(ritual ? "image" : "use:last-of-type");
    if (!arte) return;
    const id = ritual ? this.estado.tabuleiro.mapa.rituais[ritual] : ficha.dataset.territorioId;
    const territorio = this.estado.tabuleiro.obter(id);
    if (TD.animacoesReduzidas) {
      this._centralizarNoMapa(territorio);
      return;
    }
    // A camada das fichas é recriada quando o turno muda.
    const grupo = this._el("g", { class:"destruicao", "aria-hidden":"true", "pointer-events":"none",
      color:ficha.getAttribute("color") || "inherit", transform:ficha.getAttribute("transform") || "translate(0 0)" }, this.svg);
    const lado = arte.width.baseVal.value;
    const cena = this._el("g", { transform:`translate(${arte.x.baseVal.value + lado/2} ${arte.y.baseVal.value + lado/2}) scale(${lado/100})` }, grupo);
    const ruina = arte.cloneNode(false);
    for (const [k,v] of Object.entries({x:-50,y:-50,width:100,height:100})) ruina.setAttribute(k,v);
    cena.append(ruina);
    ficha.remove();
    // Reúne as perdas da mesma casa antes de iniciar a câmera no próximo quadro.
    this.destruicoes ??= new Map();
    if (!this.destruicoes.has(territorio)) this.destruicoes.set(territorio, []);
    this.destruicoes.get(territorio).push({ grupo, cena, ruina });
    this.exibindoDestruicoes ??= this._mostrarDestruicoes();
  }

  async _mostrarDestruicoes() {
    await new Promise(resolve => quadroDoMapa(resolve));
    while (this.destruicoes.size) {
      const [territorio, perdas] = this.destruicoes.entries().next().value;
      await this._centralizarNoMapa(territorio);
      this.destruicoes.delete(territorio);
      for (const perda of perdas) this._desabar(perda);
      await new Promise(resolve => TD.relogio.agendar(resolve, 1000));
      for (const { grupo } of perdas) grupo.remove();
    }
    this.exibindoDestruicoes = null;
  }

  _desabar({ cena, ruina }) {
    const animar = (el, quadros, duration, delay=0) =>
      el.animate(quadros, { duration, delay, fill:"both", easing:"ease-out" });
    animar(ruina, [
      {transform:"translateX(0)"}, {transform:"translateX(-3px)",offset:.12},
      {transform:"translateX(3px)",offset:.23}, {transform:"translateY(0)",offset:.35,opacity:1},
      {transform:"translateY(29px) scaleY(.1)",opacity:0}
    ], 610);
    const luz = this._el("circle",{r:31,fill:"#ffcf62"},cena);
    animar(luz,[{opacity:0,transform:"scale(.1)"},{opacity:.9,offset:.25},{opacity:0,transform:"scale(1.4)"}],330);
    for (let i=0;i<10;i++) {
      const x = (i%2 ? 1 : -1)*(14+i*5);
      const pedra = this._el("path",{d:"M-4 0L-1 -5L5 -2L3 4L-3 3Z",fill:i%3 ? "#695449":"#ffb441",stroke:"#392832"},cena);
      animar(pedra,[{transform:"translateY(4px)"},
        {transform:"translate("+x*.55+"px,"+(-22-i%4*10)+"px) rotate(115deg)",offset:.4},
        {transform:"translate("+x+"px,36px) rotate(280deg)",opacity:0}],510+i*14,110);
    }
    for (let i=-3;i<=3;i++) {
      const poeira = this._el("circle",{r:16+i%2*3,fill:i%2 ? "#957d68":"#dbc5a1"},cena);
      animar(poeira,[{transform:"translateY(30px) scale(.2)",opacity:0},
        {opacity:.85,offset:.25},{transform:"translate("+i*17+"px,"+(Math.abs(i)*7-8)+"px) scale(1.45)",opacity:0}],650,240+Math.abs(i)*28);
    }
  }

  _desenharFichaForte(forte, x, y, tamanho) {
    const jogador = this.estado.jogadores.find(j => j.id === forte.jogadorId);
    const recebeReforcos = !this.alvosDaCarta && this.estado.jogadorAtual.ehHumano && this.estado.reforcosParaForte(forte).length > 0;
    const classe = `ficha-forte${this.estado.obraEmAndamento(forte) ? " em-obras" : ""}${recebeReforcos ? " forte-recebe-reforcos" : ""}`;
    const rotulo = this.estado.obraEmAndamento(forte) ? "Forte em obras" : "Forte concluído";
    const ficha = this._el("g", { class: classe, "data-forte-id": forte.id,
      "data-territorio-id": forte.territorioId,
      ...(recebeReforcos ? { tabindex: 0, role: "button", "aria-label": `Colocar reforços no forte · ${forte.territorioId}` }
        : { role: "img", "aria-label": `${rotulo} · ${jogador.nome}` }),
      color: jogador.cor }, this.camFortes);
    this._el("circle", { cx: x, cy: y, r: tamanho * .61 - 1 }, ficha);
    const icone = tamanho * 1.05;
    if (this.estado.obraEmAndamento(forte)) this._andaimeDoForte(ficha, x, y, icone);
    this._el("use", {
      href: this.estado.obraEmAndamento(forte) ? "#ic-forte-em-obras" : "#ic-forte",
      x: x - icone / 2, y: y - icone * .55, width: icone, height: icone,
      "aria-hidden": "true", "pointer-events": "none"
    }, ficha);
    if (forte.operario && !this.estado.cartasFase.armados.has(forte.operario.id)) {
      this._desenharFichaOperario(forte.operario, x + tamanho * .46, y + tamanho * .39,
        this.raio * .54, { emObra: true });
    }
  }

  _desenharFichaOperario(operario, x, y, tamanho, { angulo = 0, emObra = false, construtor = false } = {}) {
    const jogador = this.estado.jogadores.find(j => j.id === operario.jogadorId);
    const movel = this.estado.jogadorAtual.ehHumano && this.estado.podeMover(operario);
    const selecionando = construtor && this.escolhendoForte;
    if (selecionando && this.ajudantesEmPrevia?.has(operario)) return;
    if (selecionando && this.fortesEmPrevia?.has(operario.id)) return this._previaDeForte(operario, x, y);
    const rotulo = operario.necromante ? "Necromante " + operario.numero : selecionando ? "Marcar forte · " + operario.territorioId
      : construtor ? `Ver opção de forte com o operário ${operario.numero}`
      : `Selecionar operário ${operario.numero}${emObra ? " · em obra" : ""}`;
    const cartas = this.estado.cartasFase;
    const efeito = (cartas.enraizadas.has(operario) || cartas.raizesPreparadas.has(operario)) ? "Raiz da Ruína" : cartas.rapidas.has(operario) ? "Rapidez" : "";
    this._el("use", {
      ...(operario.necromante ? { href: "#retrato-necromante" }
        : this._arteEmCampo("#ic-operario", "#" + TD.iconeDaMiniatura("operario", 1, jogador.faccao))),
      ...(selecionando ? { "aria-pressed": "false" } : {}),
      class: `ficha-operario${movel ? " ficha-movel" : ""}${emObra ? " operario-em-obra" : ""}${construtor ? " ficha-construtora" : ""}`,
      ...(efeito ? { "data-efeito-carta": efeito } : {}),
      ...(!this.alvosDaCarta && (movel || construtor)
        ? { tabindex: 0, role: "button", "aria-label": efeito ? `${rotulo} · ${efeito}` : rotulo } : { "aria-hidden": "true" }),
      "data-operario-id": operario.id,
      "data-territorio-id": operario.territorioId,
      x: x - tamanho / 2, y: y - tamanho / 2, width: tamanho, height: tamanho,
      ...(!operario.necromante && angulo ? { "data-rotacao-icone": `rotate(${angulo} ${x} ${y})` } : {}),
      transform: operario.necromante ? `rotate(0 ${x} ${y})` : TD.usarFiguras ? "rotate(0)" : `rotate(${angulo} ${x} ${y})`,
      color: jogador.cor
    }, this.camOperarios);
    if (efeito === "Raiz da Ruína") this._desenharRaizes(this.camOperarios, x, y, tamanho, operario);
  }

  animarRetornoDoForte(operario, fichaEmObra) {
    const vertical = this.vertical;
    const territorioId = operario.territorioId;
    const seletor = `[data-operario-id="${operario.id}"][data-territorio-id="${territorioId}"]`;
    const posicao = ficha => {
      const tamanho = Number(ficha.getAttribute("width"));
      return { x: Number(ficha.getAttribute("x")) + tamanho / 2,
        y: Number(ficha.getAttribute("y")) + tamanho / 2, tamanho };
    };
    const origem = posicao(fichaEmObra);
    const inicio = tempoDoMapa();
    let ficha;
    let transformacao;
    const quadro = agora => {
      const atual = this.camOperarios.querySelector(seletor);
      if (atual !== ficha) {
        ficha = atual;
        transformacao = ficha?.getAttribute("transform");
      }
      if (!ficha) return;
      const progresso = Math.min((agora - inicio) / 420, 1);
      if (progresso >= 1 || this.vertical !== vertical) {
        ficha.setAttribute("transform", transformacao);
        return;
      }
      const destino = posicao(ficha);
      const restante = (1 - progresso) ** 2;
      const x = (origem.x - destino.x) * restante;
      const y = (origem.y - destino.y) * restante;
      const escala = 1 + (origem.tamanho / destino.tamanho - 1) * restante;
      ficha.setAttribute("transform", `translate(${x} ${y}) translate(${destino.x} ${destino.y}) ` +
        `scale(${escala}) translate(${-destino.x} ${-destino.y}) ${transformacao}`);
      quadroDoMapa(quadro);
    };
    quadro(inicio);
  }

  animarMovimento(peca, caminho, duracaoPorPasso = 300) {
    if (TD.animacoesReduzidas) {
      this._mostrarAcaoIA(caminho.at(-1));
      return;
    }
    let trecho = -1;
    const passos = caminho.length - 1;
    let inicio;
    let ficha;
    let rotacao;

    return new Promise(concluir => {
      const quadro = agora => {
        const camada = peca.tipo ? this.camCombate : this.camOperarios;
        const atual = [...camada.children].find(f => (f.dataset.unidadeId || f.dataset.operarioId) === peca.id);
        if (!atual) {
          concluir();
          return;
        }
        if (atual !== ficha) {
          ficha = atual;
          rotacao = ficha.getAttribute("transform") || "";
        }

        inicio ??= agora;
        const progresso = Math.min((agora - inicio) / duracaoPorPasso, passos);
        const passo = Math.min(Math.floor(progresso), passos - 1);
        if (trecho !== passo) {
          trecho = passo;
          const deslocamento = this._mostrarAcaoIA(caminho[passo], caminho[passo + 1]);
          if (deslocamento) {
            // A peça só começa o trecho depois de entrar no enquadramento.
            deslocamento.then(() => {
              inicio += tempoDoMapa() - agora;
              quadroDoMapa(quadro);
            });
            return;
          }
        }
        const t = progresso - passo;
        const suavizado = t * t * (3 - 2 * t);
        const origem = this._centro(caminho[0]);
        const de = this._centro(caminho[passo]);
        const para = this._centro(caminho[passo + 1]);
        const dx = de.x - origem.x + (para.x - de.x) * suavizado;
        const dy = de.y - origem.y + (para.y - de.y) * suavizado;
        ficha.setAttribute("transform", `translate(${dx} ${dy}) ${rotacao}`);

        if (progresso < passos) quadroDoMapa(quadro);
        else concluir();
      };
      quadroDoMapa(quadro);
    });
  }

  _aoClicar(e) {
    if (this.alvosDaCarta) {
      const id = e.target.closest(".territorio:is([data-alvo-carta='sim'],[data-alvo-carta='origem'])")?.dataset.id;
      if (id) this.estado.eventos.emit("carta-mapa:escolha", id);
      return;
    }
    if (this.svg.classList.contains("escolhendo-campo")) {
      const id = e.target.closest("[data-territorio-id]")?.dataset.territorioId || e.target.closest(".territorio")?.dataset.id;
      if (id) this._ativarTerritorio(id);
      return;
    }
    const espiada = e.target.closest("[data-espiada]");
    if (espiada && !this.escolhendoForte) {
      this.estado.eventos.emit("vidente:consulta", this.estado.criaturas.get(espiada.dataset.espiada));
      return;
    }
    const forte = e.target.closest(".forte-recebe-reforcos");
    if (forte) {
      this.estado.eventos.emit("forte:reforcos-solicitados", forte.dataset.forteId);
      return;
    }
    const ficha = e.target.closest(".ficha-operario") || e.target.closest(".ficha-combate");
    if (ficha?.classList.contains("ficha-movel")) {
      const id = this._idDaFicha(ficha);
      if (e.detail <= 1) {
        if (this.estado.grupoSelecionado.length || this.estado.pecaSelecionada?.id !== id) this.estado.selecionarPeca(id);
        else this.estado.eventos.emit("unidade:consultada", id);
      }
      return;
    }
    if (ficha?.dataset.unidadeId) {
      if (ficha.classList.contains("ficha-criatura") && this.estado.pecaSelecionada)
        this._ativarTerritorio(ficha.dataset.territorioId);
      else this._consultarUnidade(ficha.dataset.unidadeId);
      return;
    }
    if (ficha?.classList.contains("ficha-construtora")) {
      this._ativarConstrutor(ficha);
      return;
    }
    const id = ficha?.dataset.territorioId || e.target.closest(".territorio")?.dataset.id;
    if (id) this._ativarTerritorio(id);
  }

  _consultarUnidade(id) {
    this.estado.limparSelecao();
    this.estado.eventos.emit("unidade:consultada", id);
  }

  _ativarConstrutor(ficha, focarAcao = false) {
    const { operarioId } = ficha.dataset;
    this.estado.eventos.emit("forte:operario-consultado", { operarioId, focarAcao });
  }

  _consultarElemento(nome, cor) {
    const { estado } = this;
    const portador = estado.portadorElemento(nome);
    const poder = TD.poderesElementos[nome];
    const painel = document.createElement("dialog");
    painel.className = "escolha-lista escolta-dragao transporte-elementos";
    const editar = estado.fase === "movimento" && !estado.cartasFase.pendente &&
      (portador || estado.candidatoElemento(nome));
    painel.style.setProperty("--elemento", cor);
    painel.innerHTML = '<h2></h2><figure><svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<use href="#ic-habilidade-' + poder.icone + '"/></svg></figure>' +
      '<p></p><p></p><section><button></button><button>Cancelar</button></section>';
    painel.querySelector("h2").textContent = nome + " · " + poder.nome;
    painel.querySelector("p").textContent = poder.descricao;
    const [acao, cancelar] = painel.querySelectorAll("button");
    if (!editar) {
      painel.querySelector("p:last-of-type").remove();
      cancelar.remove();
      acao.textContent = "Fechar";
      acao.onclick = () => painel.close();
    } else {
      painel.querySelector("p:last-of-type").textContent = portador
        ? "Ao soltar, o elemento fica nesta casa até o próximo Movimento."
        : "Vincule a esta unidade ou selecione outra no mapa.";
      acao.textContent = portador ? "Soltar" : "Vincular";
      acao.onclick = () => {
        painel.close();
        if (estado.alternarElemento(nome)) {
          this._desenharFichas();
          estado.eventos.emit("elemento:mudou");
        }
      };
      cancelar.onclick = () => painel.close();
    }
    painel.onclose = () => painel.remove();
    document.body.append(painel);
    painel.showModal();
  }

  _solicitarMovimento(id, aoMover) {
    const { estado } = this;
    const { jogadorAtual, turno, pecasSelecionadas } = estado;
    const mover = () => {
      if (estado.podeEscoltar(pecasSelecionadas) && estado.destinosDaSelecao().some(d => d.territorio.id === id)) {
        const painel = document.createElement("dialog");
        painel.className = "painel-raios escolta-dragao";
        painel.innerHTML = '<h2>Escoltar o filhote?</h2><p>Leve o filhote até o dragão em B. Os dois precisam sobreviver até o fim do turno.</p><section><button>Levar o filhote</button><button>Deixar o filhote</button><button>Cancelar</button></section>';
        painel.querySelectorAll("button").forEach((botao, i) => botao.onclick = () => {
          painel.close();
          if (i === 2 || jogadorAtual !== estado.jogadorAtual || estado.turno !== turno ||
              !pecasSelecionadas.every(p => estado.pecasSelecionadas.includes(p))) return;
          if (estado.moverSelecao(id, i === 0)) aoMover?.();
        });
        painel.onclose = () => painel.remove();
        document.body.append(painel);
        painel.showModal();
        return true;
      }
      const moveu = estado.moverSelecao(id);
      if (moveu) aoMover?.();
      return moveu;
    };
    const abandonaObra = jogadorAtual.ehHumano && estado.fortes.some(forte =>
      forte.operario && forte.territorioId !== id && pecasSelecionadas.includes(forte.operario));
    if (!abandonaObra) return mover();
    if (!estado.destinosDaSelecao().some(({ territorio }) => territorio.id === id)) return false;

    estado.eventos.emit("forte:abandono-solicitado", () => {
      const atuais = estado.pecasSelecionadas;
      if (estado.jogadorAtual === jogadorAtual && estado.turno === turno && atuais.length === pecasSelecionadas.length &&
          atuais.every(peca => pecasSelecionadas.includes(peca))) mover();
    });
    return true;
  }

  _ativarTerritorio(id, aoMover, peloTeclado = false) {
    const jogador = this.estado.jogadorAtual;
    if (this.estado.combateEmResolucao) {
      if (jogador.ehHumano) this.estado.iniciarBatalha(id);
      return false;
    }
    if (this._solicitarMovimento(id, aoMover)) return true;
    const criatura = this.estado.criaturas.get(id);
    if (!this.escolhendoForte && this.estado.podeEspiar(criatura)) {
      this.estado.eventos.emit("vidente:espiar", criatura);
      return false;
    }
    const cidade = this._cidadeNoTerritorio(id);
    if (jogador.ehHumano) {
      if (this.escolhendoForte && cidade?.faccao !== jogador.faccao) {
        const operario = this.estado.operariosParaConstruirForte().find(o => o.territorioId === id);
        if (operario) this.estado.eventos.emit("forte:operario-consultado", { operarioId: operario.id, focarAcao: peloTeclado });
        return false;
      }
      if (this.escolhendoForte) this._definirEscolhaForte(false);
      const forte = this.estado.fortesParaConcluir().find(f => f.territorioId === id);
      if (forte && this.estado.concluirForte(jogador.id, forte.id)) return false;
    }
    if (cidade) {
      this.estado.eventos.emit("cidade:solicitada", { id: cidade.id });
      return false;
    }
    if (jogador.ehHumano && this.estado.fase === "colocar-em-jogo") {
      const forte = this.estado.fortes.find(f => f.territorioId === id && this.estado.reforcosParaForte(f).length);
      if (forte) { this.estado.eventos.emit("forte:reforcos-solicitados", forte.id); return false; }
    }
    if (this.estado.fase === "recolha" && this.estado.territoriosParaRecolher().some(p => p.territorio.id === id)) {
      this.estado.eventos.emit("recolha:solicitada", id);
    } else if (id === this.estado.tabuleiro.mapa.bosque?.arvore || id === this.estado.tabuleiro.mapa.santuario || id === this.estado.altarDeChamas || this.estado.reservasNaturais?.has(id)) {
      this.estado.eventos.emit("reserva:consultada", id);
    }
    return false;
  }

  _definirEscolhaForte(ativa) {
    this.escolhendoForte = ativa;
    this._marcarDestinos();
    this.estado.eventos.emit("forte:modo", ativa);
  }

  _cidadeNoTerritorio(id) {
    const territorio = this.estado.tabuleiro.obter(id);
    return this.estado.tabuleiro.cidades.get(territorio?.cidade);
  }

  _aoTeclar(e) {
    if (e.target === this.svg && ["+", "-", "0"].includes(e.key) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      this._ajustarZoom(e.key === "0" ? 100 : this.zoom + (e.key === "+" ? 10 : -10));
      return;
    }
    if (e.key !== "Enter" && e.key !== " ") return;
    if (this.alvosDaCarta) {
      const alvo = e.target.closest(".territorio:is([data-alvo-carta='sim'],[data-alvo-carta='origem'])");
      if (!alvo) return;
      e.preventDefault();
      if (!e.repeat) this.estado.eventos.emit("carta-mapa:escolha", alvo.dataset.id);
      return;
    }
    const forte = e.target.closest(".forte-recebe-reforcos");
    const construtor = e.target.closest(".ficha-construtora");
    const ficha = e.target.closest(".ficha-combate") || e.target.closest(".ficha-movel");
    const destino = e.target.closest(".territorio[role='button']");
    if (!ficha && !destino && !construtor && !forte) return;
    e.preventDefault();
    if (e.repeat) return;
    if (forte) {
      this.estado.eventos.emit("forte:reforcos-solicitados", forte.dataset.forteId);
      return;
    }
    if (construtor) {
      this._ativarConstrutor(construtor, true);
      return;
    }
    if (ficha) {
      if (!ficha.classList.contains("ficha-movel")) {
        this._consultarUnidade(ficha.dataset.unidadeId);
        return;
      }
      const id = this._idDaFicha(ficha);
      const selecionou = e.shiftKey ? this.estado.selecionarGrupo(id) : this.estado.selecionarPeca(id);
      if (selecionou) this._focarDestino();
    } else {
      this._ativarTerritorio(destino.dataset.id, () => {
        (this.camOperarios.querySelector(".ficha-movel") || this.camCombate.querySelector(".ficha-movel"))?.focus();
      }, true);
    }
  }

  _idDaFicha(ficha) { return ficha.dataset.unidadeId || ficha.dataset.operarioId; }

  _focarDestino() {
    const id = this.estado.destinosDaSelecao()[0]?.territorio.id;
    if (id) this.camTerritorios.querySelector(`[data-id="${id}"]`)?.focus();
  }

  _pontoSvg(e) {
    const matriz = this.svg.getScreenCTM();
    if (!matriz) return null;
    const ponto = this.svg.createSVGPoint();
    ponto.x = e.clientX;
    ponto.y = e.clientY;
    return ponto.matrixTransform(matriz.inverse());
  }

  _medirPinca() {
    const [a, b] = this.toques.values();
    return {
      clientX: (a.clientX + b.clientX) / 2,
      clientY: (a.clientY + b.clientY) / 2,
      distancia: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    };
  }

  _cancelarGestosMapa() {
    this._encerrarArraste();
    for (const id of this.toques.keys()) {
      if (this.svg.hasPointerCapture(id)) this.svg.releasePointerCapture(id);
    }
    this.toques.clear();
    this.pinca = this.toqueMapa = this.ultimoToqueMapa = null;
    this.ignorarCliqueAposArraste = false;
  }

  _encerrarPonteiro(e) {
    if (this.toqueMapa?.ponteiro === e.pointerId) this.toqueMapa = null;
    if (this.toques.delete(e.pointerId) && this.pinca) {
      this.pinca = this.toques.size >= 2 ? this._medirPinca() : null;
    }
    this._encerrarArraste(e.pointerId);
  }

  _iniciarArraste(e) {
    if (e.pointerType === "touch") {
      // Um novo primeiro dedo indica que o navegador não entregou o fim do gesto anterior.
      if (e.isPrimary && this.toques.size) this._cancelarGestosMapa();
      this.toques.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      if (this.toques.size >= 2) {
        this.toqueMapa = this.ultimoToqueMapa = null;
        if (!this.pinca) {
          this._encerrarArraste();
          this.ignorarCliqueAposArraste = true;
          this.pinca = this._medirPinca();
          for (const id of this.toques.keys()) this.svg.setPointerCapture(id);
        } else {
          this.svg.setPointerCapture(e.pointerId);
        }
        return;
      }
    }
    if (this.arraste || this.arrasteMapa || !e.isPrimary || e.button !== 0) return;
    this.ignorarCliqueAposArraste = false;
    const anterior = this.ultimoToqueMapa;
    this.ultimoToqueMapa = null;
    if (e.target.closest(".camada-reforcos")) return;
    if (e.pointerType === "touch" && !e.target.closest(".ficha-combate, .ficha-operario, .ficha-forte")) {
      const duplo = anterior && e.timeStamp - anterior.fim <= 350 &&
        Math.hypot(e.clientX - anterior.clientX, e.clientY - anterior.clientY) <= 32;
      this.toqueMapa = { ponteiro: e.pointerId, clientX: e.clientX, clientY: e.clientY,
        inicio: e.timeStamp, duplo, zoom: this.zoom };
    }
    const alvos = this.alvosDaCarta;
    if (alvos?.estruturas) {
      const id = e.target.closest(".territorio")?.dataset.id;
      const estrutura = alvos.estruturas.find(o => alvos.origemEstrutura
        ? o.territorioId === alvos.origemEstrutura && (id === o.territorioId || id === alvos.previa)
        : o.territorioId === id);
      if (estrutura) {
        this.toqueMapa = null;
        this.arraste = { ponteiro: e.pointerId, estrutura, inicioX: e.clientX, inicioY: e.clientY, fichas: [] };
        return;
      }
    }
    const ficha = !this.alvosDaCarta && e.target.closest(".ficha-movel");
    if (!ficha) {
      if (this.zoom > 100) {
        const { scrollLeft, scrollTop } = this.svg.parentElement;
        this.arrasteMapa = { ponteiro: e.pointerId, x: e.clientX, y: e.clientY, scrollLeft, scrollTop };
      }
      return;
    }
    const origem = this._pontoSvg(e);
    if (!origem) return;
    this.arraste = {
      ponteiro: e.pointerId,
      pecaId: this._idDaFicha(ficha),
      inicioX: e.clientX,
      inicioY: e.clientY,
      origem,
      fichas: []
    };
  }

  _acompanharArraste(e) {
    if (this.toques.has(e.pointerId)) {
      this.toques.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      if (this.pinca) {
        const anterior = this.pinca;
        const atual = this._medirPinca();
        this.pinca = atual;
        this._ajustarZoom(this.zoom * atual.distancia / anterior.distancia, atual, this._pontoSvg(anterior));
        return;
      }
    }
    const toque = this.toqueMapa;
    if (toque?.ponteiro === e.pointerId) {
      const dx = e.clientX - toque.clientX, dy = e.clientY - toque.clientY;
      if (!toque.ativo && Math.hypot(dx, dy) < (toque.duplo ? 18 : 7)) return;
      if (toque.duplo && (toque.ativo || Math.abs(dy) >= Math.abs(dx))) {
        if (!toque.ativo) {
          this._encerrarArraste(e.pointerId);
          this.svg.setPointerCapture(e.pointerId);
          this.ignorarCliqueAposArraste = true;
          toque.ativo = true;
          toque.ancora = this._pontoSvg(toque);
        }
        this._ajustarZoom(toque.zoom * 2 ** (dy / 180), toque, toque.ancora);
        return;
      }
      this.toqueMapa = null;
    }
    if (this.arrasteMapa?.ponteiro === e.pointerId) {
      const { x, y, scrollLeft, scrollTop } = this.arrasteMapa;
      const dx = e.clientX - x;
      const dy = e.clientY - y;
      if (!this.ignorarCliqueAposArraste) {
        if (Math.hypot(dx, dy) < 5) return;
        this.ignorarCliqueAposArraste = true;
        this.svg.classList.add("arrastando-mapa");
        this.svg.setPointerCapture(e.pointerId);
      }
      this.svg.parentElement.scrollTo(scrollLeft - dx, scrollTop - dy);
      return;
    }
    const arraste = this.arraste;
    if (arraste?.ponteiro !== e.pointerId) return;
    if (arraste.estrutura) {
      if (!this.alvosDaCarta?.estruturas) return this._encerrarArraste(e.pointerId);
      if (!arraste.espectro) {
        if (Math.hypot(e.clientX - arraste.inicioX, e.clientY - arraste.inicioY) < 6) return;
        this.svg.setPointerCapture(e.pointerId);
        if (!this.alvosDaCarta.origemEstrutura) this.estado.eventos.emit("carta-mapa:escolha", arraste.estrutura.territorioId);
        arraste.espectro = this._espectroEstrutura(arraste.estrutura);
      }
      const ponto = this._pontoSvg(e);
      if (ponto) arraste.espectro.setAttribute("transform", `translate(${ponto.x} ${ponto.y})`);
      return;
    }
    if (!arraste.fichas.length) {
      if (Math.hypot(e.clientX - arraste.inicioX, e.clientY - arraste.inicioY) < 5) return;
      if (!this.estado.pecasSelecionadas.some(peca => peca.id === arraste.pecaId) &&
          !this.estado.selecionarPeca(arraste.pecaId)) {
        this._encerrarArraste(e.pointerId);
        return;
      }
      const ids = new Set(this.estado.pecasSelecionadas.map(peca => peca.id));
      const elementos = this.estado.elementosDisponiveis(this.estado.pecasSelecionadas);
      arraste.fichas = [...this.svg.querySelectorAll(".ficha-movel, .elemento-cenario")]
        .filter(ficha => ficha.dataset.elemento ? elementos.includes(ficha.dataset.elemento) : ids.has(this._idDaFicha(ficha)))
        .map(ficha => ({ ficha, transformacao: ficha.getAttribute("transform") || "" }));
      if (this.estado.prisioneiros) {
        const faccao = this.estado.jogadorAtual.faccao;
        const escolta = this.estado.escoltaPrisioneiro(faccao, this.estado.pecasSelecionadas);
        const marca = this.selosResgate.get(faccao);
        const item = escolta && arraste.fichas.find(({ficha}) => ficha.dataset.unidadeId === String(escolta.id));
        if (item && marca) {
          // Uma única transformação mantém o cadeado preso à ficha durante todo o gesto.
          const grupo = this._el("g", {class:"escolta-em-arraste", "pointer-events":"none"}, this.camCombate);
          const {selo} = marca;
          arraste.escolta = [item.ficha, selo].map(no => ({
            no, pai:no.parentNode, seguinte:no.nextSibling, transformacao:no.getAttribute("transform")
          }));
          selo.setAttribute("transform", marca.presa(escolta) || selo.getAttribute("transform"));
          grupo.append(item.ficha, selo);
          item.ficha = grupo;
          item.transformacao = "";
        }
      }
      this.svg.setPointerCapture(e.pointerId);
      this.svg.classList.add("arrastando-ficha");
    }
    const ponto = this._pontoSvg(e);
    if (!ponto) return;
    const dx = ponto.x - arraste.origem.x;
    const dy = ponto.y - arraste.origem.y;
    for (const { ficha, transformacao } of arraste.fichas) {
      ficha.setAttribute("transform", `translate(${dx} ${dy}) ${transformacao}`);
    }
  }

  _soltarFicha(e) {
    const toque = this.toqueMapa;
    if (toque?.ponteiro === e.pointerId) {
      this.toqueMapa = null;
      if (!toque.ativo && !toque.duplo && e.timeStamp - toque.inicio <= 300 &&
          Math.hypot(e.clientX - toque.clientX, e.clientY - toque.clientY) < 7) {
        this.ultimoToqueMapa = { clientX: e.clientX, clientY: e.clientY, fim: e.timeStamp };
      }
    }
    if (this.pinca) {
      this._encerrarPonteiro(e);
      return;
    }
    this.toques.delete(e.pointerId);
    if (this.arrasteMapa?.ponteiro === e.pointerId) {
      this._encerrarArraste(e.pointerId);
      return;
    }
    if (this.arraste?.ponteiro !== e.pointerId) return;
    const estrutura = this.arraste.estrutura;
    this.ignorarCliqueAposArraste = !!this.arraste.espectro || this.arraste.fichas.length > 0;
    const alvo = this.ignorarCliqueAposArraste && document.elementFromPoint(e.clientX, e.clientY)?.closest(".territorio");
    this._encerrarArraste(e.pointerId);
    if (alvo && this.svg.contains(alvo)) {
      if (!estrutura) this._solicitarMovimento(alvo.dataset.id);
      // Soltar o arraste no mesmo hexágono não equivale a tocar na prévia.
      else if (this.alvosDaCarta?.origemEstrutura === estrutura.territorioId && alvo.dataset.id !== this.alvosDaCarta.previa &&
          ["sim", "origem"].includes(alvo.dataset.alvoCarta)) {
        this.estado.eventos.emit("carta-mapa:escolha", alvo.dataset.id);
      }
    }
  }

  _encerrarArraste(ponteiro = this.arraste?.ponteiro ?? this.arrasteMapa?.ponteiro) {
    if (this.arrasteMapa && this.arrasteMapa.ponteiro === ponteiro) {
      this.arrasteMapa = null;
      this.svg.classList.remove("arrastando-mapa");
      if (this.svg.hasPointerCapture(ponteiro)) this.svg.releasePointerCapture(ponteiro);
    }
    const arraste = this.arraste;
    if (!arraste || arraste.ponteiro !== ponteiro) return;
    this.arraste = null;
    if (arraste.espectro) this.preverEstrutura(this.alvosDaCarta?.previa);
    if (arraste.escolta) {
      const grupo = arraste.escolta[0].no.parentNode;
      if (grupo.isConnected) {
        for (const {no, pai, seguinte, transformacao} of arraste.escolta) {
          pai.insertBefore(no, seguinte);
          if (transformacao) no.setAttribute("transform", transformacao);
        }
      }
      grupo.remove();
    }
    for (const { ficha, transformacao } of arraste.fichas) {
      if (transformacao) ficha.setAttribute("transform", transformacao);
      else ficha.removeAttribute("transform");
    }
    this.svg.classList.toggle("arrastando-ficha", false);
    if (this.svg.hasPointerCapture(ponteiro)) this.svg.releasePointerCapture(ponteiro);
  }

  _atualizarBotaoGrupo() {
    const peca = this.estado.pecaSelecionada;
    const grupo = this.estado.grupoSelecionado.length ? [] : this.estado.grupoDaPeca(peca);
    const botao = this.botaoGrupo;
    botao.hidden = grupo.length < 2;
    if (botao.hidden) return;
    botao.textContent = `Mover grupo (${grupo.length})`;
    const area = this.svg.parentElement;
    const hexagono = this.camTerritorios.querySelector(`[data-id="${peca.territorioId}"] polygon`);
    const hex = hexagono.getBoundingClientRect();
    const borda = area.getBoundingClientRect();
    const centro = ({ left, top, width, height }) => ({ x: left + width / 2 - borda.left, y: top + height / 2 - borda.top });
    const { x: centroX } = centro(hex);
    const meiaLargura = botao.offsetWidth / 2;
    const altura = botao.offsetHeight;
    const margem = meiaLargura + 6;
    const limitarX = x => Math.max(margem, Math.min(area.clientWidth - margem, x));
    const acima = hex.top - borda.top - altura - 6;
    const abaixo = hex.bottom - borda.top + 6;
    const posicoes = [acima, abaixo].flatMap(y => [centroX, centroX - hex.width / 2, centroX + hex.width / 2]
      .map(x => ({ x: limitarX(x), y })));
    const canto = { x: margem, y: 4 };
    posicoes.push(canto, { x: area.clientWidth - margem, y: 4 });
    const centrosDosDestinos = this.estado.destinosDaSelecao().map(({ territorio }) =>
      centro(this.camTerritorios.querySelector(`[data-id="${territorio.id}"] polygon`).getBoundingClientRect()));
    const { x, y } = posicoes.find(posicao => posicao.y >= 4 && posicao.y + altura <= area.clientHeight - 4 &&
      !centrosDosDestinos.some(destino => Math.abs(destino.x - posicao.x) < meiaLargura + 4 &&
        destino.y >= posicao.y - 4 && destino.y <= posicao.y + altura + 4)) || canto;
    botao.style.left = `${x + area.scrollLeft}px`;
    botao.style.top = `${y + area.scrollTop}px`;
  }

  _marcarDestinos() {
    this.camDestaque.innerHTML = "";
    const idsDoGrupo = new Set(this.estado.grupoSelecionado.map(peca => peca.id));
    for (const ficha of this.svg.querySelectorAll(".ficha-movel")) {
      ficha.classList.toggle("ficha-em-grupo", idsDoGrupo.has(this._idDaFicha(ficha)));
    }
    this._atualizarBotaoGrupo();
    if (this._marcarAlvosDaCarta()) {
      this._atualizarAtalhoDaCidade();
      return;
    }
    const camposParaEscolher = this.estado.camposParaEscolher();
    this._marcarCamposDeBatalha(camposParaEscolher);
    if (camposParaEscolher.length) {
      this._atualizarAtalhoDaCidade();
      return;
    }
    const jogador = this.estado.jogadorAtual;
    const cidadeAtiva = [...this.estado.tabuleiro.cidades.values()].find(cidade => cidade.faccao === jogador.faccao);
    const compra = jogador.ehHumano && this.estado.podeFortalecerNaCidade();
    const consulta = jogador.ehHumano && this.estado.fase === "compra" && !compra &&
      Boolean(this.estado.opcaoCompraAtual || this.estado.podeConsultarCustoDeConstrucao());
    const reforcos = jogador.ehHumano && (this.estado.reforcosParaCidade(cidadeAtiva).length > 0 ||
      this.estado.fortesDoJogador(jogador.id).some(forte => this.estado.reforcosParaForte(forte).length > 0));
    const conclutiveis = jogador.ehHumano ? this.estado.fortesParaConcluir() : [];
    const obras = jogador.ehHumano && (this.estado.obrasDaCidadeParaConcluir().length > 0 || conclutiveis.length > 0);
    const acaoDaCidade = compra ? "Fortalecimento" : reforcos && obras ? "Reforços e obras" : obras ? "Concluir obras" : reforcos ? "Colocar reforços" : "";
    const notaDoAtalho = acaoDaCidade ? ` · ${acaoDaCidade}` : "";
    this._atualizarAtalhoDaCidade(acaoDaCidade || consulta ? cidadeAtiva : null,
      { compra: compra || consulta, consulta, reforcos, obras });
    const recolha = this.estado.fase === "recolha" && jogador.ehHumano;
    const locaisDosFortes = this.escolhendoForte ? this.estado.locaisParaConstruirForte()
      : conclutiveis.map(f => f.territorioId);
    const alvos = locaisDosFortes.length ? locaisDosFortes.map(id => ({ territorio: this.estado.tabuleiro.obter(id) }))
      : recolha ? this.estado.territoriosParaRecolher() : this.estado.destinosDaSelecao();
    const destinos = new Map(alvos
      .map(({ territorio }) => [territorio.id, territorio]));
    const acao = this.escolhendoForte ? "Selecionar local para forte em"
      : conclutiveis.length ? "Concluir forte em" : recolha ? "Recolher em" : "Mover para";
    for (const elemento of this.camTerritorios.children) {
      const alvo = destinos.get(elemento.dataset.id);
      const criatura = this.estado.criaturas.get(elemento.dataset.id);
      if (!alvo && !this.escolhendoForte && this.estado.podeEspiar(criatura)) {
        this._el("polygon", {
          points: this._pontos(this._vertices(this.estado.tabuleiro.obter(criatura.territorioId))),
          class: "destaque-visao", "data-visao": criatura.territorioId
        }, this.camDestaque);
        elemento.setAttribute("role", "button");
        elemento.setAttribute("tabindex", "0");
        elemento.setAttribute("aria-label", "Visão Distante · Espiar criatura");
        continue;
      }
      const cidade = (!this.escolhendoForte || elemento.dataset.id === cidadeAtiva?.territorio) &&
        this._cidadeNoTerritorio(elemento.dataset.id);
      if ((alvo && !this.estado.recolhaEmAndamento) || cidade) {
        elemento.setAttribute("role", "button");
        elemento.setAttribute("tabindex", 0);
        elemento.setAttribute("aria-label", alvo
          ? `${acao} ${TD.aparenciaDoTerritorio(this.estado, alvo).curto}, ${alvo.id}`
          : `Abrir cidade · ${cidade.nome}${cidade === cidadeAtiva ? notaDoAtalho : ""}`);
      } else if (elemento.hasAttribute("tabindex")) {
        for (const atributo of ["role", "tabindex", "aria-label"]) elemento.removeAttribute(atributo);
      }
    }
    for (const alvo of destinos.values()) {
      this._el("polygon", {
        points: this._pontos(this._vertices(alvo)),
        class: locaisDosFortes.length ? "destaque-forte" : recolha ? "destaque-recolha" : "destaque-destino"
      }, this.camDestaque);
    }
    const campos = new Set(this.estado.camposDeBatalha());
    for (const id of this.estado.encontrosPendentes()) {
      const territorio = this.estado.tabuleiro.obter(id);
      const batalha = campos.has(id);
      this._el("polygon", {
        points: this._pontos(this._vertices(territorio)),
        class: batalha ? "destaque-encontro" : "destaque-encontro encontro-ocupacao",
        role: "img",
        "aria-label": `${id}: ${batalha ? "campo de batalha" : "ocupação sem batalha"}`
      }, this.camDestaque);
    }
    if (!recolha) return;
    for (const id of this.estado.territoriosRecolhidos) {
      if (this.estado.exaustaoPorTerritorio.get(id) === "total") continue;
      this._el("g", { role: "img", "aria-label": `${id}: recolha concluída` }, this.camDestaque);
    }
  }

  _desenharReforcos(cidade) {
    const estado = this.estado;
    const jogador = estado.jogadorAtual;
    const destinos = [[cidade.territorio, cidade.nome, estado.reforcosParaCidade(cidade)]];
    for (const forte of estado.fortesDoJogador(jogador.id)) {
      destinos.push([forte.territorioId, "Forte", estado.reforcosParaForte(forte)]);
    }
    for (const [id, local, opcoes] of destinos) {
      if (!opcoes.length) continue;
      const tipos = [...new Set(opcoes.map(r => r.tipo))];
      const { x, y } = this._centro(estado.tabuleiro.obter(id));
      const lado = tipos.length === 1 ? 36 : 28;
      const largura = Math.min(2, tipos.length) * lado;
      const grupo = this._el("g", {
        transform: `translate(${x - largura / 2} ${y - this.raio})`,
        "data-destino-reforco": id, color: jogador.cor
      }, this.camReforcos);
      for (const [indice, tipo] of tipos.entries()) {
        const fila = opcoes.filter(r => r.tipo === tipo);
        const nivel = tipo === "operario" ? null : estado.perfilUnidade(tipo, jogador.id).nivel;
        const nome = tipo === "operario" ? "Operário" : TD.Combate.nomeDaUnidade(tipo);
        const rotulo = `Colocar ${nome} · ${local} · ${id} · Disponíveis: ${fila.length}`;
        const botao = this._el("g", {
          transform: `translate(${indice % 2 * lado} ${Math.floor(indice / 2) * lado})`,
          "data-unidade": tipo, role: "button", tabindex: 0, "aria-label": rotulo
        }, grupo);
        this._el("title", {}, botao).textContent = rotulo;
        this._el("rect", { x: 1, y: 1, width: lado - 2, height: lado - 2, rx: 4 }, botao);
        this._el("use", { href: `#${TD.iconeDaMiniatura(tipo, nivel, jogador.faccao)}`,
          x: 2, y: 2, width: lado - 4, height: lado - 4 }, botao);
        this._el("circle", { cx: lado - 5, cy: 5, r: 5.5 }, botao);
        this._el("text", { x: lado - 5, y: 8.5, "text-anchor": "middle" }, botao).textContent =
          fila.length > 1 ? fila.length : "+";
        const colocar = evento => {
          evento.stopPropagation();
          if (!botao.isConnected || estado.jogadorAtual !== jogador || !jogador.ehHumano) return;
          const quartel = fila[0].quartelId;
          if (tipo === "operario") estado.colocarOperario(jogador.id, id);
          else if (tipo === "infantaria") estado.colocarInfantaria(jogador.id, quartel, id);
          else if (tipo === "distancia") estado.colocarDistancia(jogador.id, quartel, id);
          else if (tipo === "voadora") estado.colocarVoadora(jogador.id, quartel, id);
        };
        botao.addEventListener("click", colocar);
        botao.addEventListener("keydown", evento => {
          if (evento.key !== "Enter" && evento.key !== " ") return;
          evento.preventDefault();
          if (!evento.repeat) colocar(evento);
        });
      }
    }
  }

  _atualizarAtalhoDaCidade(cidade, disponiveis = {}) {
    this.camReforcos.replaceChildren();
    if (!disponiveis.reforcos) this.mostrarReforcos = false;
    if (this.mostrarReforcos) this._desenharReforcos(cidade);
    for (const botao of this.atalhosDaCidade) {
      botao.hidden = !cidade || !disponiveis[botao.dataset.atalhoCidade];
      if (botao.dataset.atalhoCidade === "compra") {
        botao.classList.toggle("somente-consulta", Boolean(disponiveis.consulta));
      }
      if (botao.dataset.atalhoCidade === "obras") {
        if (disponiveis.obras && this.estado.obrasDaCidadeParaConcluir().length) botao.setAttribute("aria-haspopup", "dialog");
        else botao.removeAttribute("aria-haspopup");
      }
      if (botao.dataset.atalhoCidade === "reforcos") {
        botao.setAttribute("aria-pressed", String(this.mostrarReforcos));
        botao.textContent = this.mostrarReforcos ? "Ocultar ícones" : "Colocar unidades";
      }
      if (!botao.hidden) botao.dataset.cidadeId = cidade.id;
    }
  }

  _espectroEstrutura(estrutura) {
    this.svg.querySelector(".previa-estrutura")?.remove();
    const tamanho = this.raio * (estrutura.arvore ? 1.32 : .9);
    return this._el(estrutura.arvore ? "image" : "use", {
      class: "previa-estrutura", "pointer-events": "none", "aria-hidden": "true",
      href: estrutura.arvore ? TD.arquivoDeArteDaCidade("elfos") : "#ic-forte",
      x: -tamanho / 2, y: -tamanho / 2, width: tamanho, height: tamanho,
      color: this.estado.jogadorAtual.cor, opacity: .62
    }, this.svg);
  }

  preverEstrutura(id) {
    this.svg.querySelector(".previa-estrutura")?.remove();
    const selecao = this.alvosDaCarta;
    if (!selecao?.estruturas || !id) return;
    const estrutura = selecao.estruturas.find(o => o.territorioId === selecao.origemEstrutura);
    if (!estrutura || !selecao.locais.includes(id)) return;
    selecao.previa = id;
    const { x, y } = this._centro(this.estado.tabuleiro.obter(id));
    this._espectroEstrutura(estrutura).setAttribute("transform", `translate(${x} ${y})`);
  }

  animarRaizes(origem, destino) {
    if (TD.animacoesReduzidas) return;
    for (const id of [origem, destino]) {
      const { x, y } = this._centro(this.estado.tabuleiro.obter(id));
      const chegada = id === destino;
      const grupo = this._el("g", { class: "raizes-estrutura", transform: `translate(${x} ${y}) scale(${this.raio / 50})`,
        "pointer-events": "none", "aria-hidden": "true", fill: "none", "stroke-linecap": "round" }, this.svg);
      for (let i = 0; i < 7; i++) {
        const ramo = this._el("g", { transform: `rotate(${i * 51 + 12}) scale(${i % 2 ? .86 : 1})` }, grupo);
        for (const [d, largura] of [["M8 0 Q15 -6 22 1 T35 1 L43 4", 4], ["M21 1 Q28 0 30 -7 L37 -11 M33 2 L36 10", 2]]) {
          for (const [cor, extra] of [["#41291a", 2], ["#d3ad61", 0]]) {
            this._el("path", { d, stroke: cor, "stroke-width": largura + extra, pathLength: 1,
              "stroke-dasharray": "1 1" }, ramo);
          }
        }
      }
      const animacao = grupo.animate([
        { strokeDashoffset: chegada ? "1" : "0", opacity: 1 },
        { strokeDashoffset: chegada ? "0" : "1", opacity: 1, offset: .72 },
        { strokeDashoffset: chegada ? "0" : "1", opacity: 0 }
      ], { duration: chegada ? 740 : 440, delay: chegada ? 180 : 0, fill: "both", easing: "ease-out" });
      animacao.onfinish = () => grupo.remove();
    }
  }

  _marcarAlvosDaCarta() {
    const selecao = this.alvosDaCarta;
    if (!selecao && !this.svg.classList.contains("escolhendo-alvo-carta")) return false;
    this.svg.classList.toggle("escolhendo-alvo-carta", Boolean(selecao));
    this.preverEstrutura(selecao?.previa);
    for (const elemento of this.camTerritorios.children) {
      if (!selecao) {
        delete elemento.dataset.alvoCarta;
        continue;
      }
      const id = elemento.dataset.id;
      const ativo = selecao.locais.includes(id);
      elemento.dataset.alvoCarta = ativo ? "sim" : selecao.marcados.includes(id) ? "marcado" : "nao";
      const origem = id === selecao.origemEstrutura;
      if (origem) elemento.dataset.alvoCarta = "origem";
      if (ativo || origem) {
        elemento.setAttribute("role", "button");
        elemento.setAttribute("tabindex", "0");
        elemento.setAttribute("aria-label", `${origem ? "Voltar à escolha da estrutura" : selecao.acao} · ${elemento.querySelector("title").textContent} · ${id}`);
      } else {
        for (const atributo of ["role", "tabindex", "aria-label"]) elemento.removeAttribute(atributo);
      }
    }
    return Boolean(selecao);
  }

  _marcarCamposDeBatalha(campos) {
    const escolhendo = campos.length > 0;
    if (!escolhendo && !this.svg.classList.contains("escolhendo-campo")) return;
    this.svg.classList.toggle("escolhendo-campo", escolhendo);
    const camadas = [this.camTerritorios, this.camOcupacao, this.camFortes, this.camOperarios, this.camCombate];

    const tabuleiro = this.estado.tabuleiro;
    const ativos = new Set(campos);
    const vizinhos = new Set(campos.flatMap(id => tabuleiro.vizinhos(tabuleiro.obter(id)).map(t => t.id)));
    for (const camada of camadas) {
      for (const elemento of camada.children) {
        if (escolhendo) {
          const id = elemento.dataset.territorioId || elemento.dataset.id;
          elemento.dataset.recorteCombate = ativos.has(id) ? "campo" : vizinhos.has(id) ? "vizinho" : "oculto";
        } else delete elemento.dataset.recorteCombate;
      }
    }

    for (const elemento of this.camTerritorios.children) {
      const id = elemento.dataset.id;
      if (escolhendo && ativos.has(id) && this.estado.jogadorAtual.ehHumano) {
        elemento.removeAttribute("aria-hidden");
        elemento.setAttribute("role", "button");
        elemento.setAttribute("tabindex", "0");
        elemento.setAttribute("aria-label", `Escolher campo de batalha · ${elemento.querySelector("title").textContent} · ${id}`);
      } else if (escolhendo) {
        for (const atributo of ["role", "tabindex", "aria-label"]) elemento.removeAttribute(atributo);
        elemento.setAttribute("aria-hidden", "true");
      } else elemento.removeAttribute("aria-hidden");
    }
  }
};
