/**
 * ui.js — Barra lateral, painel do território, indicador e botão de turno.
 * Só lê o estado e se atualiza quando recebe eventos.
 */
window.TD = window.TD || {};

const HABILIDADES_UNIDADE = {
  ataqueDeArea: { nome: "Ataque de Área", icone: "area", descricao: "Um 1 no dado causa duas baixas." },
  cura: { nome: "Cura", icone: "cura", descricao: "Evita uma baixa por etapa enquanto esta unidade participa da batalha." },
  sedeDeSangue: { nome: "Sede de Sangue", icone: "sede",
    descricao: "Dá um dado extra nas etapas em que a facção ataca, enquanto esta unidade participa da batalha." },
  erguerCaidos: { nome: "Erguer os Caídos", icone: "erguer", descricao: "Enquanto esta unidade participa, cada 1 no ataque permite trazer uma tropa da reserva ao campo." },
  peconhaLenta: { nome: "Peçonha Lenta", icone: "peconha", descricao: "Cada tropa habilitada antecipa seu ataque em uma etapa distinta. Com três ou mais, a facção ataca primeiro em todas as etapas." }
};

const FASES_DA_PARTIDA = {
  movimento: ["Movimento", "Encerrar movimento", "Movimente suas tropas pelo tabuleiro."],
  recolha: ["Coleta", "Encerrar coleta", "Extraia recursos com seus trabalhadores."],
  "colocar-em-jogo": ["Colocar em Jogo", "Encerrar colocação", "Posicione novas tropas e conclua suas construções."],
  compra: ["Fortalecimento", "Encerrar Fortalecimento", "Recrute, construa ou evolua unidades."],
  fim: ["Fim de jogo", ""]
};
const ORDEM_DAS_FASES = Object.keys(FASES_DA_PARTIDA).filter(fase => fase !== "fim");
const PONTOS_NAS_FACES = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
};
const MODOS_DA_CIDADE = {
  recrutamento: { categoria: "treino", rotulo: "Recrutar", confirmar: "Confirmar recrutamento",
    orientacao: "Marque as vagas e confirme." },
  evolucao: { categoria: "evolucao", rotulo: "Evoluir tropas", confirmar: "Confirmar evolução",
    orientacao: "Clique nos brasões para marcar as evoluções e confirme." },
  construcao: { categoria: "construcao", rotulo: "Construir", confirmar: "Confirmar construção",
    orientacao: "Marque as obras e confirme." }
};
const CONFIRMACOES_DA_COMPRA = {
  treino: "Recrutamento confirmado.",
  evolucao: "Evolução confirmada.",
  construcao: "Construção confirmada."
};

function fecharAoClicarFora(dialogo, fechar, clicouFora = evento => {
  if (evento.target !== dialogo) return false;
  const { left, right, top, bottom } = dialogo.getBoundingClientRect();
  return evento.clientX < left || evento.clientX >= right || evento.clientY < top || evento.clientY >= bottom;
}) {
  let pressionouFora = false;
  dialogo.addEventListener("pointerdown", evento => { pressionouFora = clicouFora(evento); });
  dialogo.addEventListener("click", evento => {
    const deveFechar = pressionouFora && clicouFora(evento);
    pressionouFora = false;
    if (deveFechar) fechar();
  });
}

const ICONES_DAS_CARTAS = {
  "Pontos de Vitória": "vitoria",
  Recursos: "recursos",
  Rapidez: "rapidez",
  "Portal de Cidade": "portal",
  "Apelo às Armas": "apelo",
  "Dispersar Magia": "dispersar",
  Invisibilidade: "invisibilidade",
  Polimorfo: "polimorfo",
  Devorar: "devorar",
  Prender: "prender",
  "Lanças Envenenadas": "lancas",
  Pilhagem: "pilhagem",
  "Brasa Arcana": "brasa", "Mira Certeira": "mira", "Gume Lunar": "lunar", "Revigorar Floresta": "revigorar",
  "Raiz da Ruína": "raiz", "Selo Funesto": "funesto", "Obra Espectral": "espectral", "Teia Funesta": "teia"
};

const CARTAS_COM_JANELA_DE_ESCOLHA = new Set(["Recursos", "Obra Espectral"]);

const EDIFICIOS_DA_CIDADE = {
  infantaria: {
    nomes: { azul: "Quartel", rubra: "Totem Tauren", elfos: "Pátio das Raízes", "mortos-vivos": "Pátio Ossuário" }, icone: "quartel", classe: "Infantaria", unidade: "Infantaria",
    listarProntos: "quarteisConcluidos", podeConstruir: "podeConstruirQuartel"
  },
  distancia: {
    nomes: { azul: "Arquearia", rubra: "Tenda Espiritual", elfos: "Vigia do Bosque", "mortos-vivos": "Claustro Funesto" }, icone: "distancia", classe: "Distancia", unidade: "À distância",
    listarProntos: "edificiosDistanciaConcluidos", podeConstruir: "podeConstruirEdificioDistancia"
  },
  voadora: {
    nomes: { azul: "Aviário", rubra: "Bestiário", elfos: "Copa dos Ventos", "mortos-vivos": "Pináculo das Sombras" }, icone: "voadora", classe: "Voadora", unidade: "Voadoras",
    listarProntos: "edificiosVoadoraConcluidos", podeConstruir: "podeConstruirEdificioVoadora"
  }
};

const SIMBOLOS_DE_PROGRESSO = {
  treino: '<path d="M4 2.5h8M4 13.5h8M5 2.5V5l3 3-3 3v2.5m6-11V5L8 8l3 3v2.5"/>',
  pronto: '<path d="m3.5 8 3 3 6-6"/>',
  evoluir: '<path d="M8 13V3M4 7l4-4 4 4"/>',
  bloqueado: '<rect x="4" y="7" width="8" height="6" rx="1"/><path d="M6 7V5a2 2 0 1 1 4 0v2"/>'
};

function iconesDoCusto(custos, { exibirZeros = false } = {}) {
  const itens = Object.entries(custos).filter(([, valor]) => exibirZeros || valor).map(([recurso, valor]) => {
    const icone = recurso === "operario" ? "ic-operario" : `ic-recurso-${recurso}`;
    const nome = recurso === "operario" ? "operário ocupado até a conclusão" : recurso;
    return `<span class="custo-recurso" title="${valor} ${nome}"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>` +
      `${valor}<span class="somente-leitor"> ${nome}</span></span>`;
  });
  return `<span class="custo-recursos">${itens.join(" ")}</span>`;
}

function acaoComCusto(rotulo, ouro, madeira) {
  return `${rotulo} ${iconesDoCusto({ ouro, madeira })}`;
}

function avisoDeRecursosEmFalta({ ouro, madeira }) {
  const faltas = [ouro > 0 && `${ouro} de ouro`, madeira > 0 && `${madeira} de madeira`].filter(Boolean);
  return faltas.length ? `${ouro + madeira === 1 ? "Falta" : "Faltam"} ${faltas.join(" e ")}.` : "";
}

function iconeDaCarta(nome) {
  const icone = ICONES_DAS_CARTAS[nome];
  return icone ? `<svg class="icone-carta-experiencia" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-carta-${icone}"/></svg>` : "";
}

function efeitoDaCarta(nome) {
  if (nome === "Raiz da Ruína" && TD.jogo?.estado.cartasFase.ruinaAntecipada) {
    return "Na sua vez, escolha um hexágono. Cada peça inimiga nele perde um passo no próximo Movimento do seu dono.";
  }
  return nome === TD.Experiencia.cartaDeVitoria
    ? "Revele esta carta para ganhar 1 ponto de vitória." : TD.Experiencia.efeitos[nome];
}

function rotuloDaCarta(nome, quantidade) {
  const copias = quantidade > 1 ? `<span class="quantidade-carta-experiencia">×${quantidade}</span>` : "";
  return `<span class="rotulo-carta-experiencia">${iconeDaCarta(nome)}<span>${nome}</span></span>${copias}`;
}

function faceDoDado(valor) {
  const pontos = PONTOS_NAS_FACES[valor].map(posicao =>
    `<circle cx="${9 + (posicao % 3) * 9}" cy="${9 + Math.floor(posicao / 3) * 9}" r="3.05"/>`).join("");
  return `<svg class="face-dado-batalha" viewBox="0 0 36 36" aria-hidden="true">${pontos}</svg>`;
}

TD.Interface = class Interface {
  static passarCelular(jogador, etapa, ganhos) {
    const tela = document.getElementById("passar-celular");
    tela.style.setProperty("--cor-jogador", jogador.cor);
    tela.querySelector("h2").textContent = TD.CONFIG.faccoes[jogador.faccao].nome;
    tela.querySelector("h2").prepend(TD.brasao(jogador.faccao));
    const resumo = tela.querySelector("#resumo-coleta");
    resumo.hidden = !ganhos;
    for (const valor of resumo.querySelectorAll("[data-recurso]")) {
      valor.textContent = ganhos ? "+" + ganhos[valor.dataset.recurso] : "";
    }
    tela.querySelector("p").textContent = etapa;
    tela.oncancel = evento => evento.preventDefault();
    tela.onkeydown = evento => evento.stopPropagation();
    tela.showModal();
    return new Promise(resolve => {
      tela.querySelector("button").onclick = () => {
        tela.close();
        resolve();
      };
    });
  }

  static async revelarMaoInicial(estado, somDaPartida, jogador) {
    const mao = estado.experiencia.get(jogador?.id)?.mao;
    if (!mao?.length) return;

    const dialogo = document.getElementById("cartas-iniciais");
    const baralho = dialogo.querySelector(".baralho-inicial");
    const instrucao = dialogo.querySelector(".instrucao-baralho-inicial");
    const lista = dialogo.querySelector(".mao-inicial");
    const efeito = document.getElementById("efeito-sorteio");
    const aviso = dialogo.querySelector("[role=status]");
    const continuar = dialogo.querySelector("footer button");
    const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (estado.jogadores.filter(j => j.ehHumano).length > 1) {
      instrucao.textContent = TD.CONFIG.faccoes[jogador.faccao].nome;
    } else if (mao.length !== 3) instrucao.textContent = `Revele ${mao.length} cartas`;
    dialogo.style.setProperty("--cor-sorteio", jogador.cor);
    dialogo.oncancel = e => e.preventDefault();
    const inicio = new Promise(resolve => baralho.addEventListener("click", resolve, { once: true }));
    const confirmacao = new Promise(resolve => continuar.addEventListener("click", resolve, { once: true }));
    for (const nome of mao) {
      // A grade reserva a altura do maior efeito, inclusive com fonte ampliada.
      const medida = document.createElement("p");
      medida.setAttribute("aria-hidden", "true");
      medida.textContent = efeitoDaCarta(nome);
      efeito.parentElement.append(medida);
      const carta = document.createElement("li");
      carta.className = "carta-inicial";
      carta.setAttribute("aria-hidden", "true");
      carta.innerHTML = `<button type="button" disabled aria-controls="efeito-sorteio" aria-expanded="false" class="sorteio-carta-faces">
        <span class="sorteio-verso" aria-hidden="true"></span>
        <span class="sorteio-frente">${iconeDaCarta(nome)}<strong></strong></span>
      </button>`;
      carta.querySelector("strong").textContent = nome;
      carta.querySelector("button").addEventListener("click", evento => {
        const aberta = lista.querySelector('[aria-expanded="true"]');
        aberta?.setAttribute("aria-expanded", "false");
        efeito.hidden = aberta === evento.currentTarget;
        if (!efeito.hidden) {
          evento.currentTarget.setAttribute("aria-expanded", "true");
          efeito.textContent = medida.textContent;
        }
      });
      lista.appendChild(carta);
    }
    dialogo.showModal();
    await inicio;
    const baralhoMaior = baralho.getBoundingClientRect();
    dialogo.classList.remove("aguardando-baralho");
    const animacoesDaRevelacao = [];
    let pulouRevelacao = false;
    const pularRevelacao = evento => {
      if (evento.target.closest(".menu-mobile, #opcoes-partida")) return;
      pulouRevelacao = true;
      for (const animacao of animacoesDaRevelacao) animacao.cancel();
    };
    const menor = baralho.getBoundingClientRect();
    if (!movimentoReduzido.matches && baralho.animate) {
      instrucao.textContent = "Pular animação";
      baralho.title = instrucao.textContent;
      // O clique que abriu o baralho já passou pela fase de captura.
      dialogo.addEventListener("click", pularRevelacao, true);
      const dx = baralhoMaior.x + baralhoMaior.width / 2 - menor.x - menor.width / 2;
      const dy = baralhoMaior.y + baralhoMaior.height / 2 - menor.y - menor.height / 2;
      animacoesDaRevelacao.push(baralho.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${baralhoMaior.width / menor.width})` },
        { transform: "none", opacity: 0 }
      ], { duration: 580, easing: "ease-out", fill: "forwards" }));
    }

    const cartas = [...lista.children];
    if (movimentoReduzido.matches || !baralho.animate) somDaPartida.efeito("revelar-carta");
    await Promise.all(cartas.map(async (carta, indice) => {
      if (!pulouRevelacao && !movimentoReduzido.matches && carta.animate) {
        const origem = indice === 0 ? baralhoMaior : menor;
        const destino = carta.getBoundingClientRect();
        const x = origem.x + origem.width / 2 - destino.x - destino.width / 2;
        const y = origem.y + origem.height / 2 - destino.y - destino.height / 2;
        const tempo = { duration: 880, delay: indice * 210, fill: "backwards" };
        carta.classList.add("virando");
        const movimento = carta.animate([
          { transform: `translate(${x}px, ${y}px) scale(.7)`, opacity: 0 },
          { opacity: 1, offset: .13 },
          { transform: "none", opacity: 1, offset: .46 },
          { transform: "none", opacity: 1 }
        ], { ...tempo, easing: "ease-out" });
        const virada = carta.querySelector(".sorteio-carta-faces").animate([
          { transform: "perspective(480px) rotateY(0deg)", offset: 0 },
          { transform: "perspective(480px) rotateY(0deg)", offset: .38 },
          { transform: "perspective(480px) rotateY(180deg)", offset: .7 },
          { transform: "perspective(480px) rotateY(180deg)", offset: 1 }
        ], tempo);
        animacoesDaRevelacao.push(movimento, virada);
        const som = setTimeout(() => {
          if (!pulouRevelacao && dialogo.open) somDaPartida.efeito("revelar-carta");
        }, tempo.delay + tempo.duration * .38);
        await Promise.allSettled([movimento.finished, virada.finished]);
        clearTimeout(som);
        carta.classList.remove("virando");
      }
      carta.removeAttribute("aria-hidden");
      aviso.textContent = `Carta ${indice + 1} de ${mao.length}. ${mao[indice]}`;
    }));
    dialogo.removeEventListener("click", pularRevelacao, true);
    baralho.disabled = true;
    animacoesDaRevelacao[0]?.cancel();
    baralho.removeAttribute("title");
    const consultas = lista.querySelectorAll("button");
    consultas.forEach(botao => botao.disabled = false);
    continuar.hidden = false;
    continuar.disabled = false;
    continuar.focus({ preventScroll: true });
    await confirmacao;
    efeito.hidden = true;
    consultas.forEach(botao => botao.disabled = true);
    continuar.disabled = true;
    if (!movimentoReduzido.matches && cartas[0].animate) {
      dialogo.classList.add("enviando-cartas");
      await this.enviarCartasParaMao(cartas);
    }
    dialogo.close();
    lista.replaceChildren();
    efeito.parentElement.replaceChildren(efeito);
    efeito.textContent = aviso.textContent = "";
    dialogo.classList.remove("enviando-cartas");
    dialogo.classList.add("aguardando-baralho");
    baralho.disabled = false;
    continuar.hidden = true;
  }

  static async enviarCartasParaMao(cartas) {
    const mao = document.getElementById("mao-experiencia").getBoundingClientRect();
    const painelVisivel = mao.width > 0 &&
      mao.left >= window.innerWidth / 2 && mao.right <= window.innerWidth &&
      mao.top >= 0 && mao.top + 30 <= window.innerHeight;
    const destinoX = painelVisivel ? mao.left + mao.width / 2 : window.innerWidth - 32;
    const destinoY = painelVisivel ? mao.top + Math.min(mao.height / 2, 36) : window.innerHeight - 36;
    const viagens = cartas.map((carta, indice) => {
      const { x, y, width, height } = carta.getBoundingClientRect();
      const dx = destinoX - x - width / 2;
      const dy = destinoY - y - height / 2;
      return carta.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx * .68}px, ${dy * .68 - 16}px) scale(.48)`, opacity: 1, offset: .7 },
        { transform: `translate(${dx}px, ${dy}px) scale(.16)`, opacity: 0 }
      ], { duration: 650, delay: indice * 90, easing: "ease-in-out", fill: "both" }).finished;
    });
    await Promise.allSettled(viagens);
  }

  constructor(estado, config, renderTabuleiro) {
    this.renderTabuleiro = renderTabuleiro;
    this.estado = estado;
    this.config = config;
    this.somDaPartida = new TD.SomDaPartida(document.querySelectorAll("[data-som-partida]"));
    this.territorioDoDado = null;
    this.recolhendoTudo = false;
    this.avisoCentralAtivo = false;
    this.avancoAutomaticoPendente = false;
    this.temporizadorAviso = null;
    this.temporizadorColocacao = null;
    this.cidadeAberta = null;
    this.forteAberto = null;
    this.unidadeConsultada = null;
    this.operarioParaForte = null;
    this.escolhendoForte = false;
    this.cartaDaFaseAberta = null;
    this.escolhaCartaNoMapa = null;
    this.cartaConsultada = null;
    this.cartaDeBatalhaAberta = null;
    this.recompensaDaBatalha = null;
    this.evolucaoConsultada = null;
    this.modoCidade = null;
    this.vagasDeTreinoSelecionadas = new Map();
    this.tiposSelecionadosNaCompra = new Set();
    this.reforcoSelecionadoNaCidade = null;
    this.arrasteDoReforco = null;
    this.ignorarCliqueDoArraste = false;
    this.operariosEmTransitoNaCidade = new Set();
    this.filaDePontos = Promise.resolve();
    this.el = {
      tabuleiro: document.getElementById("tabuleiro"),
      miniCartaoUnidade: document.getElementById("mini-cartao-unidade"),
      botaoForteMapa: document.getElementById("btn-construir-forte-mapa"),
      turnoNumero: document.getElementById("turno-numero"),
      turnoJogador: document.getElementById("turno-jogador"),
      reguaFases: document.getElementById("regua-fases-trilho"),
      descricaoFase: document.getElementById("descricao-fase"),
      avisoFase: document.getElementById("aviso-fase"),
      instrucaoCampoBatalha: document.getElementById("instrucao-campo-batalha"),
      botao: document.getElementById("btn-avancar"),
      recolherTudo: document.getElementById("btn-recolher-tudo"),
      cartaoColeta: document.getElementById("cartao-coleta"),
      estoqueDestinoColeta: document.getElementById("estoque-destino-coleta"),
      vezNoCentro: document.getElementById("vez-no-centro"),
      mensagemVez: document.getElementById("mensagem-vez"),
      faseNoCentro: document.getElementById("fase-no-centro"),
      resultado: document.getElementById("resultado-recolha"),
      dado: document.getElementById("dado-recolha"),
      textoRecolha: document.getElementById("texto-recolha"),
      tituloFaccao: document.getElementById("titulo-faccao"),
      jogadores: document.getElementById("lista-jogadores"),
      cartasUnidades: document.getElementById("cartas-unidades"),
      resumoExperiencia: document.getElementById("resumo-experiencia"),
      maoExperiencia: document.getElementById("mao-experiencia"),
      avisoCartaJogada: document.getElementById("aviso-carta-jogada"),
      escolhaCartaMapa: document.getElementById("escolha-carta-mapa"),
      nomeCartaMapa: document.getElementById("nome-carta-mapa"),
      efeitoCartaMapa: document.getElementById("efeito-carta-mapa"),
      instrucaoCartaMapa: document.getElementById("instrucao-carta-mapa"),
      usoExperiencia: document.getElementById("uso-experiencia"),
      cancelarPortal: document.getElementById("btn-cancelar-portal"),
      painelTerritorio: document.getElementById("painel-territorio"),
      tituloInfoHex: document.getElementById("info-hex-titulo"),
      infoHex: document.getElementById("info-hex")
    };
    this.combate = {
      dialogo: document.getElementById("cartao-combate"),
      titulo: document.getElementById("combate-titulo"),
      conteudo: document.getElementById("combate-conteudo"),
      sorteio: document.getElementById("sorteio-cartas-batalha")
    };
    this.cartaoExperiencia = {
      dialogo: document.getElementById("cartao-experiencia"),
      titulo: document.getElementById("experiencia-titulo"),
      icone: document.getElementById("experiencia-icone"),
      descricao: document.getElementById("experiencia-descricao"),
      conteudo: document.getElementById("experiencia-conteudo")
    };
    this.cartaoForte = {
      dialogo: document.getElementById("cartao-forte"),
      opcoes: document.getElementById("forte-opcoes")
    };
    this.cartaoAdversario = {
      dialogo: document.getElementById("cartao-adversario"),
      cidade: document.getElementById("adversario-cidade"),
      faccao: document.getElementById("adversario-faccao"),
      dados: document.getElementById("adversario-dados"),
      cartas: document.getElementById("adversario-cartas"),
      tropas: document.getElementById("adversario-tropas"),
      edificios: document.getElementById("adversario-edificios")
    };
    this.cartao = {
      dialogo: document.getElementById("cartao-cidade"),
      nome: document.getElementById("cidade-nome"),
      faccao: document.getElementById("cidade-faccao"),
      madeira: document.getElementById("cidade-madeira"),
      ouro: document.getElementById("cidade-ouro"),
      ocupacaoStatus: document.getElementById("cidade-ocupacao-status"),
      tropas: document.getElementById("cidade-tropas"),
      ficha: document.querySelector("#cartao-cidade .cidade-ficha"),
      colocarNaCapital: document.getElementById("cidade-colocar-na-capital"),
      destinosDosFortes: document.getElementById("cidade-destinos-fortes"),
      acoesPlanta: document.getElementById("cidade-acoes-planta"),
      encerrarTurno: document.getElementById("cidade-encerrar-turno"),
      painelConstruir: document.getElementById("cidade-construir"),
      construirForte: document.getElementById("cidade-construir-forte"),
      painelEvoluir: document.getElementById("cidade-evoluir"),
      orientacao: document.getElementById("cidade-orientacao"),
      requisitoEvolucao: document.getElementById("cidade-evolucao-requisito"),
      modoRecrutamento: document.getElementById("cidade-modo-recrutamento"),
      totalCompra: document.getElementById("cidade-total-compra"),
      vistaPlanta: document.getElementById("cidade-vista-planta"),
      edificiosPorTipo: document.getElementById("cidade-edificios-por-tipo")
    };

    this.el.botao.addEventListener("click", () => this.encerrarParticipacao());
    this.el.recolherTudo.addEventListener("click", () => {
      if (estado.ganhosDaColetaAutomatica && estado.podeEncerrarRecolha()) this.concluirColetaAutomatica();
      else this.recolherTodosOsTerritorios();
    });
    const dialogoCidade = this.cartao.dialogo;
    this.configurarGestosDaPlanta();
    fecharAoClicarFora(dialogoCidade, () => {
      if (this.vagasDeTreinoSelecionadas.size || this.tiposSelecionadosNaCompra.size) this.cancelarSelecaoDaCompra();
      else dialogoCidade.close();
    }, evento => {
      const alvo = evento.target;
      if (alvo.closest("dialog") !== dialogoCidade) return false;
      return !alvo.closest(".cidade-ficha, .cidade-destinos-fortes");
    });
    const dialogoAdversario = this.cartaoAdversario.dialogo;
    fecharAoClicarFora(dialogoAdversario, () => dialogoAdversario.close(),
      evento => !evento.target.closest("button"));
    const acoesPartilha = document.getElementById("acoes-partilha");
    const avisoPartilha = document.getElementById("aviso-partilha");
    dialogoAdversario.addEventListener("close", () => { avisoPartilha.textContent = ""; });
    acoesPartilha.addEventListener("click", evento => {
      const botao = evento.target.closest("button[data-partilha]");
      const aliado = this.cidadeAberta?.jogador;
      const humano = this.jogadorHumano;
      if (!botao || !aliado || !humano) return;
      const { partilha, recurso } = botao.dataset;
      const pedir = partilha === "pedir";
      const [origem, destino] = pedir ? [aliado, humano] : [humano, aliado];
      const fezTransferencia = (!pedir || aliado.recursos[recurso] > 2) &&
        estado.transferirRecurso(origem.id, destino.id, recurso);
      avisoPartilha.textContent = fezTransferencia
        ? `${origem.nome} cedeu 1 de ${recurso} para ${destino.nome}.`
        : `${origem.nome} não cedeu ${recurso}.`;
      acoesPartilha.querySelector(`[data-partilha="${partilha}"][data-recurso="${recurso}"]:not(:disabled)`)?.focus();
    });
    estado.eventos.on("recursos:partilhados", () => {
      this.atualizarJogadores();
      if (estado.fase === "compra") this.atualizarTurno();
      else this.atualizarCidade();
    });
    this.miniaturasCidades = this.montarMiniaturasDasCidades();
    this.configurarConsultasMobile();
    for (const lista of [this.el.cartasUnidades, this.cartaoAdversario.cartas]) {
      const painel = lista.nextElementSibling;
      const selecionar = botao => {
        const anterior = lista.querySelector('[aria-expanded="true"]');
        anterior?.setAttribute("aria-expanded", "false");
        const atual = botao !== anterior ? botao : null;
        atual?.setAttribute("aria-expanded", "true");
        for (const efeito of painel.children) {
          efeito.setAttribute("aria-hidden", String(efeito.id !== atual?.getAttribute("aria-controls")));
        }
      };
      lista.addEventListener("click", evento => {
        const botao = evento.target.closest("[data-habilidade-unidade]");
        if (botao) selecionar(botao);
      });
      const dialogo = lista === this.el.cartasUnidades ? document.getElementById("consulta-cartas") : dialogoAdversario;
      dialogo.addEventListener("close", () => selecionar(null));
    }
    this.el.maoExperiencia.addEventListener("click", e => {
      const carta = e.target.closest("button[data-carta-mao]");
      if (!carta || this.escolhaCartaNoMapa) return;
      const nome = carta.dataset.cartaMao;
      this.cartaConsultada = this.cartaConsultada === nome ? null : nome;
      this.atualizarConsultaDeCarta();
    });
    this.el.cancelarPortal.addEventListener("click", () => this.cancelarPortalPreparado());
    estado.eventos.on("experiencia:mudou", () => {
      this.atualizarJogadores();
      if (this.cartaoAdversario.dialogo.open) this.atualizarCidade();
    });
    estado.eventos.on("experiencia:comprada", compra => this.apresentarCompraDeBatalha(compra));
    estado.eventos.on("portal:solicitacao-mudou", () => this.atualizarExperiencia(this.jogadorHumano));
    estado.eventos.on("cartas-fase:mudou", () => {
      this.atualizarCartaoExperiencia();
      if (this.cartaAguardandoDecisao?.tipo === "portal" && !this.escolhaCartaNoMapa) {
        this.iniciarEscolhaCartaNoMapa("Portal de Cidade");
      } else if (this.cartaAguardandoDecisao?.tipo === "ruina" && !this.escolhaCartaNoMapa) {
        this.iniciarEscolhaCartaNoMapa("Raiz da Ruína");
      } else if (this.escolhaCartaNoMapa) this.atualizarEscolhaCartaNoMapa();
      this.atualizarTurno();
      this.atualizarJogadores();
    });
    estado.eventos.on("carta-mapa:escolha", id => this.escolherAlvoNoMapa(id));
    this.el.escolhaCartaMapa.addEventListener("click", e => {
      const acao = e.target.closest("[data-carta-mapa-acao]")?.dataset.cartaMapaAcao;
      if (acao === "usar") this.usarCartaConsultada();
      if (acao === "confirmar") this.usarPortalNoMapa();
      if (acao === "voltar") this.voltarEscolhaDoPortal();
      if (acao === "cancelar") this.cancelarEscolhaCartaNoMapa();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && this.escolhaCartaNoMapa) {
        e.preventDefault();
        this.cancelarEscolhaCartaNoMapa();
      } else if (e.key === "Escape" && this.cartaConsultada && !e.defaultPrevented && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        this.fecharConsultaDeCarta();
      } else if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]") &&
          this.cancelarPortalPreparado()) {
        e.preventDefault();
      } else if (e.key === "Escape") {
        this.fecharMiniCartaoUnidade();
        this.fecharBotaoForteNoMapa();
        if (this.escolhendoForte && !this.cartao.dialogo.open) estado.eventos.emit("forte:alternar-escolha");
      }
    });
    document.addEventListener("click", e => {
      const clicouEmFicha = e.composedPath().some(elemento => elemento.matches?.(".ficha-combate, .ficha-operario"));
      if (!clicouEmFicha) {
        if (estado.fase === "movimento" && estado.jogadorAtual.ehHumano &&
            !confirmarMovimento && !e.target.closest("#btn-mover-grupo")) {
          estado.limparSelecao();
        }
        if (this.unidadeConsultada) this.fecharMiniCartaoUnidade();
      }
      const territorio = this.escolhendoForte && e.target.closest("#tabuleiro .territorio")?.dataset.id;
      if (this.operarioParaForte && !e.target.closest("#tabuleiro .ficha-construtora, #btn-construir-forte-mapa") &&
          !estado.locaisParaConstruirForte().includes(territorio)) {
        this.fecharBotaoForteNoMapa();
      }
    });
    this.cartaoExperiencia.dialogo.addEventListener("cancel", e => {
      e.preventDefault();
      this.fecharCartaDaFase();
    });
    this.cartaoExperiencia.dialogo.addEventListener("close", () => {
      if (!this.cartaoExperiencia.dialogo.open) this.cartaDaFaseAberta = null;
    });
    this.cartaoExperiencia.conteudo.addEventListener("click", e => {
      if (e.target.closest("[data-fechar-carta]")) this.fecharCartaDaFase();
    });
    this.cartaoExperiencia.conteudo.addEventListener("submit", e => {
      e.preventDefault();
      this.confirmarCartaDaFase(e.submitter);
    });
    estado.eventos.on("forte:modo", escolha => {
      this.escolhendoForte = escolha;
      this.fecharBotaoForteNoMapa();
      this.atualizarTurno();
    });
    this.el.botaoForteMapa.addEventListener("click", () => {
      if (!estado.jogadorAtual.ehHumano) return;
      const operario = estado.operariosParaConstruirForte().find(o => o.id === this.operarioParaForte);
      if (operario && estado.construirForte(operario.jogadorId, operario.territorioId, operario.id) && this.escolhendoForte) {
        estado.eventos.emit("forte:alternar-escolha");
      }
    });
    const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
    this.el.botaoForteMapa.innerHTML =
      '<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-forte"/></svg>' +
      acaoComCusto("Confirmar forte", custoEmOuro, custoEmMadeira);
    this.cartao.acoesPlanta.addEventListener("click", e => {
      const botao = e.target.closest("button[data-modo-cidade]");
      if (!botao || !this.cartao.dialogo.open || botao.closest("[hidden], [inert]")) return;
      if (botao.getAttribute("aria-disabled") === "true") {
        this.evolucaoConsultada = null;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador, botao.title);
        return;
      }
      const modo = botao.dataset.modoCidade;
      if (botao.hasAttribute("data-confirmar-compra")) {
        if (modo === "recrutamento") this.confirmarRecrutamento();
        else this.confirmarEvolucoesOuObras();
        return;
      }
      this.modoCidade = this.modoCidade === modo ? null : modo;
      this.evolucaoConsultada = null;
      this.vagasDeTreinoSelecionadas.clear();
      this.tiposSelecionadosNaCompra.clear();
      this.atualizarCidade();
      if (e.detail !== 0) return;
      if (this.modoCidade === "construcao") {
        const { edificiosPorTipo, construirForte } = this.cartao;
        const lote = edificiosPorTipo.querySelector("[data-construir-edificio]");
        (lote || (!construirForte.hidden ? construirForte : botao)).focus();
      } else if (this.modoCidade === "evolucao") {
        this.cartao.edificiosPorTipo.querySelector("[data-tipo-evolucao]")?.focus();
      } else if (this.modoCidade === "recrutamento") {
        this.cartao.edificiosPorTipo.querySelector("[data-vaga-treino]")?.focus();
      } else if (this.modoCidade === "evolucao") {
        this.cartao.edificiosPorTipo.querySelector("[data-tipo-evolucao]")?.focus();
      }
    });
    this.cartao.encerrarTurno.addEventListener("click", () => {
      const { dialogo, encerrarTurno } = this.cartao;
      if (dialogo.open && !encerrarTurno.hidden && this.cidadeAberta?.jogador === this.estado.jogadorAtual &&
          ["compra", "colocar-em-jogo"].includes(this.estado.fase) && this.encerrarParticipacao()) dialogo.close();
    });
    this.cartao.construirForte.addEventListener("click", e => {
      if (this.modoCidade !== "construcao") return;
      if (this.estado.locaisParaConstruirForte().length) this.escolherLocalDoForte(e.detail === 0);
      else if (this.estado.podeConsultarCustoDeConstrucao()) this.mostrarImpedimentoDaConstrucao();
    });
    this.cartao.edificiosPorTipo.addEventListener("click", e => {
      const botao = e.target.closest("button");
      if (!botao) return;
      const { construirEdificio, concluirObra, vagaTreino, tipoVaga, colocarReforco,
        tipoEvolucao, consultaEvolucao } = botao.dataset;
      if (botao.hasAttribute("data-evoluir")) {
        this.evolucaoConsultada = null;
        this.alternarTipoDaCompra(tipoEvolucao);
      } else if (consultaEvolucao) {
        this.evolucaoConsultada = this.evolucaoConsultada === consultaEvolucao ? null : consultaEvolucao;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador);
        if (this.evolucaoConsultada) this.cartao.requisitoEvolucao.scrollIntoView({ block: "nearest" });
      } else if (construirEdificio) {
        if (botao.hasAttribute("data-construcao-bloqueada")) this.mostrarImpedimentoDaConstrucao(construirEdificio);
        else this.alternarTipoDaCompra(construirEdificio);
      }
      else if (concluirObra) this.concluirObraNaCidade(concluirObra);
      else if (vagaTreino) this.alternarVagaDeTreino(tipoVaga, vagaTreino);
      else if (colocarReforco) {
        const reforco = { tipo: tipoVaga, id: colocarReforco };
        if (this.cartao.destinosDosFortes.hidden) {
          this.colocarReforcoDaPlanta(reforco, this.cidadeAberta.cidade.territorio);
        } else {
          const selecionado = this.reforcoSelecionadoNaCidade;
          this.selecionarReforcoNaCidade(selecionado?.id === reforco.id ? null : reforco);
        }
      }
    });
    this.cartao.colocarNaCapital.addEventListener("click", e => {
      this.confirmarDestinoDaCidade(this.cidadeAberta.cidade.territorio, e.detail === 0);
    });
    this.cartao.destinosDosFortes.addEventListener("click", e => {
      const destino = e.target.closest("button[data-destino-colocacao]")?.dataset.destinoColocacao;
      if (destino) this.confirmarDestinoDaCidade(destino, e.detail === 0);
    });
    dialogoCidade.addEventListener("pointerdown", e => this.iniciarArrasteDoReforco(e));
    dialogoCidade.addEventListener("pointermove", e => this.acompanharArrasteDoReforco(e));
    dialogoCidade.addEventListener("pointerup", e => this.soltarReforco(e));
    dialogoCidade.addEventListener("pointercancel", e => this.encerrarArrasteDoReforco(e.pointerId));
    dialogoCidade.addEventListener("pointerleave", e => {
      if (!this.arrasteDoReforco?.copia) this.encerrarArrasteDoReforco(e.pointerId);
    });
    dialogoCidade.addEventListener("lostpointercapture", e => {
      if (e.target === dialogoCidade) this.encerrarArrasteDoReforco(e.pointerId);
    });
    dialogoCidade.addEventListener("click", e => {
      if (e.detail > 0 && this.ignorarCliqueDoArraste) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    this.cartao.dialogo.addEventListener("keydown", e => {
      if (e.key !== "Escape" || e.target.closest("dialog") !== this.cartao.dialogo) return;
      if (this.reforcoSelecionadoNaCidade || this.arrasteDoReforco) {
        e.preventDefault();
        this.encerrarArrasteDoReforco();
        this.selecionarReforcoNaCidade(null);
      } else if (this.evolucaoConsultada) {
        e.preventDefault();
        this.evolucaoConsultada = null;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador);
      } else if (this.vagasDeTreinoSelecionadas.size || this.tiposSelecionadosNaCompra.size) {
        e.preventDefault();
        this.cancelarSelecaoDaCompra();
      } else if (!this.estado.opcaoCompraAtual && (this.modoCidade === "construcao" || this.modoCidade === "evolucao")) {
        e.preventDefault();
        const botao = this.cartao.acoesPlanta.querySelector(`[data-modo-cidade="${this.modoCidade}"]`);
        this.modoCidade = null;
        this.atualizarCidade();
        botao?.focus();
      }
    });
    this.cartao.dialogo.addEventListener("close", () => {
      if (this.cartao.dialogo.open) return;
      this.encerrarArrasteDoReforco();
      this.reforcoSelecionadoNaCidade = null;
      this.vagasDeTreinoSelecionadas.clear();
      this.tiposSelecionadosNaCompra.clear();
      this.ignorarCliqueDoArraste = false;
    });
    for (const { dialogo } of [this.cartao, this.cartaoAdversario]) {
      dialogo.addEventListener("close", () => {
        if (!this.cartao.dialogo.open && !this.cartaoAdversario.dialogo.open) this.cidadeAberta = null;
      });
    }
    estado.eventos.on("cidade:solicitada", ({ id, acao }) => this.abrirCidade(id, acao));
    const abandonoDoForte = document.getElementById("confirmar-abandono-forte");
    let confirmarMovimento;
    fecharAoClicarFora(abandonoDoForte, () => abandonoDoForte.close("cancelar"));
    estado.eventos.on("forte:abandono-solicitado", confirmar => {
      if (confirmarMovimento) return;
      confirmarMovimento = confirmar;
      abandonoDoForte.returnValue = "";
      abandonoDoForte.showModal();
    });
    abandonoDoForte.addEventListener("close", () => {
      const confirmar = confirmarMovimento;
      confirmarMovimento = null;
      if (abandonoDoForte.returnValue === "mover") confirmar?.();
    });
    estado.eventos.on("forte:reforcos-solicitados", id => {
      this.forteAberto = id;
      this.atualizarForte();
    });
    this.cartaoForte.dialogo.addEventListener("close", () => {
      if (!this.cartaoForte.dialogo.open) this.forteAberto = null;
    });
    this.cartaoForte.dialogo.addEventListener("click", e => {
      const acao = e.target.closest("button[data-reforco]")?.dataset;
      if (!acao) {
        this.cartaoForte.dialogo.close();
        return;
      }
      const forte = estado.fortes.find(f => f.id === this.forteAberto);
      if (!this.cartaoForte.dialogo.open || !estado.jogadorAtual.ehHumano ||
          !estado.reforcosParaForte(forte).some(r => r.tipo === acao.reforco && r.quartelId === acao.quartel)) return;
      const { jogadorId, territorioId } = forte;
      if (acao.reforco === "operario") estado.colocarOperario(jogadorId, territorioId);
      else if (acao.reforco === "distancia") estado.colocarDistancia(jogadorId, acao.quartel, territorioId);
      else if (acao.reforco === "voadora") estado.colocarVoadora(jogadorId, acao.quartel, territorioId);
      else estado.colocarInfantaria(jogadorId, acao.quartel, territorioId);
    });
    const cancelarNoCombate = e => {
      e.preventDefault();
      if (e.repeat) return;
      const habilidade = this.combate.conteudo.querySelector('[data-consulta-batalha][aria-expanded="true"]');
      if (habilidade) {
        this.consultarHabilidadeNaBatalha(habilidade);
        habilidade.focus({ preventScroll: true });
      } else {
        const ficha = this.combate.conteudo.querySelector('.tropa-consulta[aria-expanded="true"]');
        if (ficha) {
          this.consultarUnidadeNaBatalha();
          ficha.focus();
        } else if (this.cartaDeBatalhaAberta) this.cancelarEscolhaDeBatalha();
      }
    };
    this.combate.dialogo.addEventListener("cancel", cancelarNoCombate);
    this.combate.dialogo.addEventListener("keydown", e => {
      if (e.key === "Escape") cancelarNoCombate(e);
    });
    this.combate.sorteio.addEventListener("click", e => {
      const botao = e.target.closest("button[data-recolher-carta], button[data-fechar-sorteio]");
      if (botao && !botao.disabled) this.recolherCartaDaBatalha(botao);
    });
    this.combate.conteudo.addEventListener("click", e => {
      const ficha = e.target.closest(".tropa-consulta");
      if (!e.target.closest("#mini-cartao-batalha")) this.consultarUnidadeNaBatalha(ficha);
      const habilidade = e.target.closest("[data-consulta-batalha]");
      if (!e.target.closest("#batalha-descricao-habilidade")) this.consultarHabilidadeNaBatalha(habilidade);
      if (ficha || habilidade) return;
      const acao = e.target.closest("[data-combate]")?.dataset;
      if (!acao) return;
      if (acao.combate === "rolar") this.rolarDadosDoCombate();
      if (acao.combate === "baixa") this.selecionarBaixa(e.target.closest(".tropa-baixa"));
      if (acao.combate === "invocar") estado.escolherInvocacao(this.jogadorHumano.id, acao.id);
      if (acao.combate === "escolher-peconha") estado.escolherEtapaDaPeconha(this.jogadorHumano.id, acao.id);
      if (acao.combate === "continuar") {
        this.combate.conteudo.querySelector(".resultado-sobreposto[open]")?.close();
        this.combate.sorteio.replaceChildren();
        this.recompensaDaBatalha = null;
        estado.continuarAposBatalha();
      }
      if (acao.combate === "retirar") this.animarRetirada(e.target.closest("button"));
      if (acao.combate === "carta") this.selecionarCartaDeBatalha(acao.nomeCarta);
      if (acao.combate === "alvo-carta") this.usarCartaDeBatalhaNoAlvo(acao.id);
      if (acao.combate === "prosseguir-cartas") this.prosseguirNoCombate();
      if (acao.combate === "cancelar-carta") this.cancelarEscolhaDeBatalha();
    });
    this.combate.conteudo.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const alvo = e.target.closest(".tropa-baixa, .tropa-alvo-carta, .tropa-consulta");
      if (!alvo || e.repeat) return;
      e.preventDefault();
      if (alvo.dataset.combate === "baixa") this.selecionarBaixa(alvo);
      else if (alvo.dataset.combate === "alvo-carta") this.usarCartaDeBatalhaNoAlvo(alvo.dataset.id);
      else this.consultarUnidadeNaBatalha(alvo);
    });
    estado.eventos.on("combate:mudou", () => {
      this.cartaDeBatalhaAberta = null;
      if (estado.combateEmResolucao) this.fecharMiniCartaoUnidade();
      this.atualizarTurno();
      this.atualizarJogadores();
      this.atualizarCombate();
    });
    estado.eventos.on("combate:dados-adicionais", quantidade => {
      if (quantidade && this.combate.dialogo.open) this.somDaPartida.rolar();
    });
    estado.eventos.on("turno:mudou", () => {
      clearTimeout(this.temporizadorColocacao);
      this.fecharCartaDaFase();
      this.fecharEscolhaCartaNoMapa();
      this.territorioDoDado = null;
      this.el.resultado.hidden = true;
      this.anunciarVez();
      this.atualizarJogadores();
    });
    estado.eventos.on("recolha:mudou", () => {
      if (estado.recolhaEmAndamento) this.avisoCentralAtivo = false;
      this.atualizarTurno();
      this.atualizarJogadores();
      this.posicionarDado();
    });
    estado.eventos.on("recolha:solicitada", id => {
      if (!this.recolhendoTudo) this.recolherTerritorio(id);
    });
    for (const tipo of ["operario", ...TD.Combate.ordemDosAtaques, "grupo"]) {
      estado.eventos.on(`${tipo}:moveu`, () => {
        this.atualizarTurno();
        this.atualizarJogadores();
      });
    }
    estado.eventos.on("treino:mudou", () => {
      this.atualizarTurno();
      this.atualizarJogadores();
      this.agendarFimDaColocacao();
    });
    estado.eventos.on("selecao:mudou", ({ territorio }) => {
      const peca = estado.pecaSelecionada;
      this.unidadeConsultada = peca && !estado.grupoSelecionado.length ? peca.id : null;
      this.operarioParaForte = null;
      if (territorio && estado.fase === "movimento") {
        this.avisoCentralAtivo = false;
        this.atualizarCentro();
      }
      this.atualizarInfo();
    });
    estado.eventos.on("unidade:consultada", id => {
      this.unidadeConsultada = id;
      this.operarioParaForte = null;
      this.atualizarInfo();
    });
    estado.eventos.on("forte:operario-consultado", ({ operarioId, focarAcao }) => {
      this.unidadeConsultada = null;
      this.operarioParaForte = this.operarioParaForte === operarioId ? null : operarioId;
      this.atualizarInfo();
      if (focarAcao && this.operarioParaForte) this.el.botaoForteMapa.focus({ preventScroll: true });
    });
    const reposicionarNoMapa = () => {
      this.posicionarDado();
      this.posicionarConsultaDeCarta();
      this.posicionarInstrucaoCampoBatalha();
      this.posicionarMiniCartaoUnidade();
      this.posicionarBotaoForteNoMapa();
      const ficha = this.combate.conteudo.querySelector('.tropa-consulta[aria-expanded="true"]');
      if (ficha) this.posicionarElementoJuntoDaFicha(this.combate.conteudo.querySelector("#mini-cartao-batalha"), ficha, ficha.closest(".arena-batalha"));
    };
    window.addEventListener("resize", () => requestAnimationFrame(reposicionarNoMapa));
    estado.eventos.on("mapa:enquadramento", reposicionarNoMapa);
    window.addEventListener("scroll", () => {
      this.posicionarDado();
      this.posicionarConsultaDeCarta();
    }, true);

    this.atualizarJogadores();
    this.atualizarInfo();
  }

  _faccao(id) { return this.config.faccoes[id] || null; }

  get jogadorHumano() { return this.estado.jogadorLocal; }

  get cartaAguardandoDecisao() {
    const pendente = this.estado.cartasFase.pendente;
    return pendente && pendente.jogadorId === this.jogadorHumano?.id &&
      (pendente.tipo === "apelo" || pendente.aguardandoEscolha) ? pendente : null;
  }

  encerrarParticipacao() {
    if (this.escolhaCartaNoMapa || this.recolhendoTudo) return false;
    const { jogadorAtual, fase } = this.estado;
    const pendente = this.cartaAguardandoDecisao;
    if (pendente) {
      if (pendente.tipo === "ruina") return this.estado.cartasFase.decidirRuina(pendente.jogadorId);
      return pendente.tipo === "apelo" ? this.estado.cartasFase.decidirApelo(pendente.jogadorId, false)
        : this.estado.cartasFase.decidirPortal(pendente.jogadorId);
    }
    if (!jogadorAtual.ehHumano) return false;
    switch (fase) {
      case "movimento": return this.estado.avancarTurno();
      case "recolha": return !this.estado.ganhosDaColetaAutomatica && this.estado.encerrarRecolha(jogadorAtual.id);
      case "colocar-em-jogo": return this.estado.encerrarColocacao(jogadorAtual.id);
      case "compra": return this.estado.encerrarCompra(jogadorAtual.id);
      default: return false;
    }
  }

  _amostra(terreno) {
    const ic = terreno.icone ? `<svg viewBox="0 0 40 40"><use href="#${terreno.icone}"/></svg>` : "";
    return `<span class="amostra-terreno" style="background:${terreno.cor}">${ic}</span>`;
  }

  atualizarTurno() {
    const j = this.estado.jogadorAtual;
    const pendente = this.cartaAguardandoDecisao;
    const fim = this.estado.fase === "fim";
    this.el.turnoNumero.textContent = this.estado.turno;
    const local = this.estado.jogadores.filter(p => p.ehHumano).length > 1;
    const responsavel = local && pendente ? this.jogadorHumano : j;
    this.el.turnoJogador.textContent = fim ? "" : !local && j.ehHumano ? "Humano" : responsavel.nome;
    if (!fim) this.el.turnoJogador.prepend(TD.brasao(responsavel.faccao));
    this.el.turnoJogador.title = fim ? "" : `${responsavel.nome} (${responsavel.rotuloTipo})`;
    const movimento = this.estado.fase === "movimento";
    const recolha = this.estado.fase === "recolha";
    const coletaAutomatica = recolha && j.ehHumano && this.estado.ganhosDaColetaAutomatica;
    const compra = this.estado.fase === "compra";
    const temBatalhas = movimento && this.estado.camposDeBatalha().length > 0;
    const temIndefesos = movimento && this.estado.temIndefesos();
    const escolhendoCampo = this.estado.camposParaEscolher().length > 0;
    for (const miniatura of this.miniaturasCidades) {
      const dono = this.estado.jogadores.find(j => j.id === Number(miniatura.dataset.jogador));
      miniatura.setAttribute("aria-controls", dono === this.jogadorHumano ? "cartao-cidade" : "cartao-adversario");
      miniatura.disabled = Boolean(this.estado.combateEmResolucao || pendente || this.escolhaCartaNoMapa);
    }
    this.el.instrucaoCampoBatalha.hidden = !escolhendoCampo || !j.ehHumano;
    const [, rotulo] = FASES_DA_PARTIDA[this.estado.fase];
    this.atualizarReguaDeFases(this.estado.fase);
    const passar = !fim && !pendente && !temBatalhas && !temIndefesos;
    this.el.botao.textContent = passar ? "Passar" : pendente ? "Continuar" : fim ? "" : "Começar combate";
    if (passar) this.el.botao.setAttribute("aria-label", `Passar — ${rotulo}`);
    else this.el.botao.removeAttribute("aria-label");
    this.el.botao.hidden = fim || (!pendente && (!j.ehHumano || this.estado.combateEmResolucao || Boolean(coletaAutomatica)));
    this.el.botao.disabled = this.el.botao.hidden || (!pendente &&
      ((movimento && !this.estado.podeEncerrarMovimento()) || (recolha && !this.estado.podeEncerrarRecolha())));
    const temTerritoriosParaColetar = recolha && j.ehHumano && this.estado.territoriosParaRecolher().length > 0;
    this.atualizarColetaAutomatica(coletaAutomatica, temTerritoriosParaColetar);
    let aviso = "";
    if (fim && this.estado.vitoriaPorPontos) aviso = "Vitória por pontuação.";
    else if (fim) aviso = this.estado.vencedor
      ? (this.estado.porEquipes ? "A última equipe em jogo venceu." : "A última facção em jogo venceu pela ocupação da cidade.")
      : "Todas as facções foram eliminadas.";
    else if (recolha && !j.ehHumano) aviso = "O computador está coletando recursos.";
    else if (recolha && this.transferindoColeta) aviso = "Guardando os recursos no estoque.";
    else if (recolha && this.recolhendoTudo) aviso = "Coletando nos terrenos disponíveis.";
    else if (recolha && this.estado.recolhaEmAndamento) aviso = "Rolando o dado de recursos.";
    else if (recolha && !this.estado.podeEncerrarRecolha()) aviso = "Escolha uma mina ou floresta destacada para coletar.";
    else if (pendente?.tipo === "apelo") aviso = "Apelo às Armas disponível na sua mão.";
    else if (pendente?.tipo === "portal" || pendente?.tipo === "ruina") aviso = "";
    else if (escolhendoCampo) aviso = j.ehHumano ? ""
      : `${this.nomeDoJogador(j.id)} estão escolhendo o campo de batalha.`;
    else if (movimento && this.estado.combateEmResolucao) aviso = "Conclua a resolução do Movimento.";
    else if (movimento && !j.ehHumano) aviso = `${this.nomeDoJogador(j.id)} estão movimentando suas peças.`;
    else if (temBatalhas && !this.estado.forcaDefinida()) {
      aviso = "Falta definir a Força das facções para resolver a batalha. Reposicione suas unidades para evitar o combate.";
    } else if (movimento && this.el.botao.disabled) {
      aviso = this.estado.temOperarioComRotaInvalida()
        ? "Um operário perdeu o apoio no trajeto. Reposicione a ficha ou volte a apoiá-la."
        : "Para encerrar, respeite os limites de três operários e três unidades de combate por território.";
    } else if (temBatalhas) {
      aviso = "Conclua seus movimentos e comece o combate para escolher o campo de batalha.";
    } else if (temIndefesos) {
      aviso = "Comece o combate para conferir as baixas.";
    }
    else if (!movimento && !recolha) aviso = this.avisoDaCidade(j, compra);
    const ruina = movimento && j.ehHumano && !this.estado.combateEmResolucao &&
      this.estado.cartasFase.enraizadas.size > 0
      ? "Raiz da Ruína reduz o alcance das fichas marcadas neste Movimento." : "";
    const textoDoAviso = [ruina, aviso].filter(Boolean).join(" ");
    this.el.avisoFase.textContent = textoDoAviso;
    this.el.avisoFase.hidden = !textoDoAviso;
    document.documentElement.style.setProperty("--cor-jogador", j.cor);
    this.atualizarCentro();
    this.atualizarCidade();
    if (this.forteAberto) this.atualizarForte();
    if (this.unidadeConsultada || this.operarioParaForte) this.atualizarInfo();
  }

  atualizarReguaDeFases(fase) {
    const trilho = this.el.reguaFases;
    const anterior = trilho.dataset.fase;
    if (anterior === fase) return;
    trilho.getAnimations?.().forEach(animacao => animacao.cancel());
    trilho.dataset.fase = fase;
    const [, , descricao = ""] = FASES_DA_PARTIDA[fase];
    this.el.descricaoFase.textContent = descricao;
    this.el.descricaoFase.hidden = !descricao;

    const total = ORDEM_DAS_FASES.length;
    const indice = ORDEM_DAS_FASES.indexOf(fase);
    const deslocamentos = fase === "fim" ? [0] : [-3, -2, -1, 0, 1, 2, 3];
    trilho.innerHTML = deslocamentos.map(deslocamento => {
      const item = fase === "fim" ? fase : ORDEM_DAS_FASES[(indice + deslocamento + total) % total];
      const atributos = deslocamento === 0 ? 'id="fase-atual" aria-current="step"'
        : deslocamento < -1 || deslocamento > 2 ? 'aria-hidden="true"' : "";
      return `<li ${atributos}><span>${FASES_DA_PARTIDA[item][0]}</span></li>`;
    }).join("");

    const indiceAnterior = ORDEM_DAS_FASES.indexOf(anterior);
    if (indiceAnterior < 0 || indice < 0 || !trilho.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const passos = (indice - indiceAnterior + total) % total;
    trilho.animate([
      { transform: `translateX(calc(-50% + ${passos} * var(--passo-fase)))` },
      { transform: "translateX(-50%)" }
    ], { duration: 300, easing: "ease-out" });
  }

  atualizarCombate() {
    const { dialogo, titulo, conteudo, sorteio } = this.combate;
    const escolhendoCampo = this.estado.camposParaEscolher().length > 0;
    if (!this.estado.combateEmResolucao || escolhendoCampo || this.estado.combateAutomatico) {
      conteudo.querySelector(".resultado-sobreposto[open]")?.close();
      sorteio.replaceChildren();
      if (dialogo.open) dialogo.close();
      if (escolhendoCampo && this.estado.jogadorAtual.ehHumano) {
        this.el.tabuleiro.querySelector('.territorio[data-recorte-combate="campo"][tabindex]')?.focus();
        this.posicionarInstrucaoCampoBatalha();
      }
      return;
    }
    const tinhaFoco = conteudo.contains(document.activeElement);
    const etapaAnterior = conteudo.querySelector(".trilho-ataques")?.dataset.etapa;
    const batalha = this.estado.batalhaAtual;
    titulo.classList.toggle("somente-leitor", Boolean(batalha));
    if (batalha) {
      titulo.textContent = "Batalha";
      const mapaAnterior = conteudo.querySelector(".arena-batalha");
      const alturaAnterior = mapaAnterior?.querySelector(".vista-combate")?.offsetHeight;
      conteudo.innerHTML = this.painelBatalha(batalha);
      this.configurarMapaDeCombate(alturaAnterior);
      conteudo.querySelector(".cartas-reveladas-batalha").appendChild(sorteio);
      if (dialogo.open && mapaAnterior?.dataset.campo === String(batalha.campoId)) {
        this.animarBaixasDaBatalha(mapaAnterior, batalha.registroDeBaixas.slice(Number(mapaAnterior.dataset.baixasRegistradas)));
      }
      const trilho = conteudo.querySelector(".trilho-ataques");
      if (trilho && etapaAnterior !== undefined && trilho.dataset.etapa !== etapaAnterior &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const total = TD.Combate.ordemDosAtaques.length;
        const passos = (Number(trilho.dataset.etapa) - Number(etapaAnterior) + total) % total;
        trilho.animate([
          { transform: `translateX(calc(var(--centro-ataque) + ${passos} * var(--passo-ataque)))` },
          { transform: "translateX(var(--centro-ataque))" }
        ], { duration: 280, easing: "ease-out" });
      }
    } else {
      sorteio.replaceChildren();
      const operarios = this.estado.operariosIndefesos();
      const fortes = this.estado.fortesIndefesos();
      titulo.textContent = fortes.length
        ? (operarios.length ? "Operários e fortes indefesos" : "Fortes indefesos") : "Operários indefesos";
      conteudo.innerHTML = this.painelRetirada(operarios, fortes);
    }
    const abrindo = !dialogo.open;
    if (abrindo) dialogo.showModal();
    const resultado = conteudo.querySelector(".resultado-sobreposto");
    if (resultado) {
      resultado.addEventListener("cancel", evento => evento.preventDefault());
      const revisao = conteudo.querySelector(".batalha-acoes") || conteudo.querySelector(".confronto-batalha");
      revisao.scrollIntoView({ block: "nearest", behavior: "instant" });
      setTimeout(() => {
        if (!resultado.isConnected || !dialogo.open || this.estado.batalhaAtual !== batalha) return;
        resultado.showModal();
        this.apresentarRecompensaDaBatalha(batalha, resultado);
      }, 2400);
      return;
    }
    if (abrindo || tinhaFoco || document.activeElement?.matches(".tropa-consulta")) {
      const acao = conteudo.querySelector(".tropa-baixa, .tropa-alvo-carta, .alvo-faccao-carta") ||
        conteudo.querySelector(".batalha-dado-botao, .batalha-controle button:not(:disabled)") ||
        conteudo.querySelector("button:not(:disabled)");
      acao?.focus({ preventScroll: true });
    }
  }

  animarBaixasDaBatalha(arenaAnterior, baixas) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mapa = this.combate.conteudo.querySelector(".mapa-batalha");
    for (const { unidade } of baixas) {
      const miniatura = arenaAnterior.querySelector(`[data-unidade="${unidade.id}"] use`);
      if (!miniatura) continue;
      const copia = miniatura.cloneNode(true);
      copia.classList.add("miniatura-baixa-batalha");
      copia.setAttribute("aria-hidden", "true");
      mapa.appendChild(copia);
      copia.animate([{ opacity: 1 }, { opacity: .8, offset: .32 },
        { opacity: 0, transform: "translateY(7px) scale(.65)" }], { duration: 480, easing: "ease-out" })
        .finished.catch(() => {}).then(() => copia.remove());
    }
  }

  posicionarInstrucaoCampoBatalha() {
    const { tabuleiro, instrucaoCampoBatalha: aviso } = this.el;
    if (aviso.hidden) return;
    const campos = [...tabuleiro.querySelectorAll('.territorio[data-recorte-combate="campo"] > polygon')]
      .map(hexagono => hexagono.getBoundingClientRect());
    if (!campos.length) return;
    const area = tabuleiro.parentElement;
    const borda = area.getBoundingClientRect();
    const topo = Math.min(...campos.map(campo => campo.top));
    const base = Math.max(...campos.map(campo => campo.bottom));
    const esquerda = Math.min(...campos.map(campo => campo.left));
    const direita = Math.max(...campos.map(campo => campo.right));
    const vizinhos = [...tabuleiro.querySelectorAll('.territorio[data-recorte-combate="vizinho"] > polygon')];
    const topoDoRecorte = Math.min(topo, ...vizinhos.map(hexagono => hexagono.getBoundingClientRect().top));
    const margem = 10;
    const limiteY = area.clientHeight - aviso.offsetHeight - margem;
    const alturaDoAviso = aviso.offsetHeight;
    const acima = topo - borda.top - alturaDoAviso;
    const abaixo = base - borda.top;
    const posicoes = [
      Math.min(acima - 30, topoDoRecorte - borda.top - alturaDoAviso - margem),
      acima - 30,
      acima - margem,
      abaixo + 30,
      abaixo + margem
    ];
    const y = posicoes.find(posicao => posicao >= margem && posicao <= limiteY) ?? margem;
    const recuo = aviso.offsetWidth / 2 + margem;
    const centro = (esquerda + direita) / 2 - borda.left;
    const x = Math.max(recuo, Math.min(area.clientWidth - recuo, centro));
    aviso.style.left = `${x + area.scrollLeft}px`;
    aviso.style.top = `${y + area.scrollTop}px`;
  }

  selecionarBaixa(ficha) {
    const vista = ficha.closest(".vista-combate");
    if (!vista || !matchMedia("(max-width: 760px)").matches) {
      return this.estado.escolherBaixa(ficha.dataset.id);
    }
    const marcada = ficha.getAttribute("aria-pressed") !== "true";
    for (const alvo of vista.querySelectorAll(".tropa-baixa")) {
      alvo.setAttribute("aria-pressed", String(marcada && alvo === ficha));
    }
    vista.querySelector(".confirmar-baixa").disabled = !marcada;
  }

  configurarMapaDeCombate(alturaAnterior) {
    const vista = this.combate.conteudo.querySelector(".vista-combate");
    const mapa = vista.querySelector(".mapa-batalha");
    const area = vista.querySelector(".janela-combate");
    const celular = matchMedia("(max-width: 760px)");
    const baixa = mapa.querySelector(".tropa-baixa");
    if (baixa || mapa.querySelector(".tropa-alvo-carta")) {
      vista.classList.add("escolhendo-tropa", "mapa-ampliado");
      if (baixa) {
        const confirmar = vista.querySelector(".confirmar-baixa");
        confirmar.hidden = false;
        confirmar.onclick = () => {
          const alvo = mapa.querySelector('.tropa-baixa[aria-pressed="true"]');
          if (alvo) this.estado.escolherBaixa(alvo.dataset.id);
        };
      }
      if (celular.matches) this.combate.dialogo.scrollTop = 0;
    }
    if (celular.matches && alturaAnterior && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const altura = vista.offsetHeight;
      if (altura !== alturaAnterior) vista.animate([{height: alturaAnterior + "px"}, {height: altura + "px"}],
        {duration: 220, easing: "ease-out"});
    }
    const dedos = new Map();
    let zoom = 1, x = 0, y = 0, arrastou = false;
    const limitar = (v, limite) => Math.max(-limite, Math.min(limite, v));
    const ajustar = (escala, dx = 0, dy = 0, cx = 0, cy = 0) => {
      const nova = Math.max(1, Math.min(3, escala));
      x = limitar(cx + (x - cx) * nova / zoom + dx, area.clientWidth * (nova - 1) / 2);
      y = limitar(cy + (y - cy) * nova / zoom + dy, area.clientHeight * (nova - 1) / 2);
      zoom = nova;
      mapa.style.setProperty("--vista", `translate(${x}px,${y}px) scale(${zoom})`);
    };
    const gesto = () => {
      const [a, b = a] = dedos.values();
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
        distancia: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) };
    };
    area.onpointerdown = e => {
      if (!celular.matches || dedos.size >= 2) return;
      arrastou = dedos.size > 0;
      dedos.set(e.pointerId, e);
    };
    area.onpointermove = e => {
      if (!dedos.has(e.pointerId)) return;
      const antes = gesto();
      if (!arrastou && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < 7) return;
      arrastou = true;
      area.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, e);
      const depois = gesto(), rect = area.getBoundingClientRect();
      ajustar(zoom * depois.distancia / antes.distancia, depois.x - antes.x, depois.y - antes.y,
        antes.x - rect.left - rect.width / 2, antes.y - rect.top - rect.height / 2);
    };
    area.onpointerup = area.onpointercancel = e => dedos.delete(e.pointerId);
    area.addEventListener("click", e => {
      if (!celular.matches) return;
      if (arrastou && e.detail) {
        e.stopPropagation();
        return;
      }
      if (e.target.closest("[data-unidade]")) return;
      // O toque redistribui o espaço. Só a pinça aproxima o conteúdo do SVG.
      if (zoom > 1) {
        ajustar(1);
        return;
      }
      vista.classList.toggle("mapa-ampliado");
    }, true);
  }

  mapaDaBatalha(batalha, participantes, alvosDaCarta) {
    const tabuleiro = this.estado.tabuleiro;
    const campo = tabuleiro.obter(batalha.campoId);
    const locais = [campo, ...tabuleiro.vizinhos(campo)];
    const raio = 32;
    const vertical = window.matchMedia(this.config.tabuleiro.consultaVertical).matches;
    const orientar = p => vertical ? { x: p.y, y: -p.x } : p;
    const tiles = locais.map(territorio => {
      const centro = TD.Hex.axialParaPixel(territorio.q, territorio.r, raio);
      const pontos = TD.Hex.vertices(centro.x, centro.y, raio).map(orientar);
      return { territorio, centro: orientar(centro), pontos };
    });
    const pontos = tiles.flatMap(tile => tile.pontos);
    const xs = pontos.map(p => p.x), ys = pontos.map(p => p.y);
    const esquerda = Math.min(...xs) - 5, topo = Math.min(...ys) - 5;
    const largura = Math.max(...xs) - esquerda + 5, altura = Math.max(...ys) - topo + 5;
    const hexagonos = tiles.map(({ territorio, centro, pontos: vertices }) => {
      const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, centro, raio, vertical);
      const polygon = `<polygon points="${vertices.map(p => `${p.x},${p.y}`).join(" ")}" fill="transparent"/>`;
      const tropas = participantes.filter(u => u.territorioId === territorio.id);
      const nome = `${this.nomeDoCampo(territorio.id)} · ${territorio.id}`;
      const classe = territorio.id === batalha.campoId ? "hex-campo" : tropas.length ? "hex-flanco" : "hex-contexto";
      return `<g class="${classe}" data-territorio="${territorio.id}"><title>${nome}</title>${arte.outerHTML}
        ${polygon}${this.tropasDoCampo(tropas, centro, batalha, alvosDaCarta)}</g>`;
    });
    return `<svg class="mapa-campos mapa-batalha" viewBox="${esquerda} ${topo} ${largura} ${altura}" role="group"
      aria-label="Campo de batalha e flancos">${hexagonos.join("")}</svg>`;
  }

  iconeDaTropa(unidade, jogador, nivel, transformada = false) {
    if (transformada) return "ic-ovelha";
    if (unidade.armado) return TD.iconeDaMiniatura("operario", null, jogador.faccao);
    return TD.iconeDaMiniatura(unidade.tipo, nivel, jogador.faccao);
  }

  tropasDoCampo(tropas, centro, batalha, alvosDaCarta) {
    const jogadorDaBaixa = this.estado.jogadores.find(j => j.id === batalha.vezDaBaixa);
    const alvos = jogadorDaBaixa?.ehHumano && !batalha.cartas.janela ? new Set(this.estado.alvosDaBaixa(jogadorDaBaixa.id)) : new Set();
    return [batalha.atacantes, batalha.defensores].map((ids, lado) => {
      const unidades = tropas.filter(u => ids.includes(u.jogadorId));
      return unidades.map((unidade, indice) => {
        const id = unidade.jogadorId;
        const jogador = this.estado.jogadores.find(j => j.id === id);
        const x = centro.x + (indice - (unidades.length - 1) / 2) * 15;
        const y = centro.y + (lado ? 10 : -10);
        const baixa = alvos.has(unidade);
        const alvoDeCarta = alvosDaCarta.includes(unidade);
        const transformada = batalha.cartas.bloqueadas.has(unidade.id);
        const { nivel } = this.estado.perfilUnidade(unidade.tipo, id);
        const icone = matchMedia("(max-width: 760px)").matches && !transformada
          ? TD.iconeDaMiniatura(unidade.armado ? "operario" : unidade.tipo, nivel)
          : this.iconeDaTropa(unidade, jogador, nivel, transformada);
        const efeito = transformada ? "Polimorfo" : unidade.armado ? "Apelo às Armas" : "";
        const descricao = transformada ? " · Polimorfo, em forma de ovelha" : efeito ? ` · ${efeito}` : "";
        const nome = `${this.estado.rotuloDaTropa(unidade, nivel)} · ${this.nomeDoJogador(id)}${descricao}`;
        const atributos = alvoDeCarta
          ? `class="tropa-alvo-carta" role="button" tabindex="0" data-combate="alvo-carta" data-id="${unidade.id}" aria-label="Escolher ${nome}"`
          : baixa
            ? `class="tropa-baixa" role="button" tabindex="0" data-combate="baixa" data-id="${unidade.id}" aria-label="Remover ${nome}"`
          : `class="tropa-consulta" role="button" tabindex="0" aria-label="Consultar ${nome}" aria-controls="mini-cartao-batalha" aria-expanded="false"`;
        return `<g ${atributos} data-unidade="${unidade.id}"><title>${nome}</title>
          <circle cx="${x}" cy="${y}" r="${baixa || alvoDeCarta ? 8.5 : 7.5}"/>
          <use href="#${icone}" x="${x - 7.5}" y="${y - 7.5}" width="15" height="15" color="${jogador.cor}"
            ${efeito ? `data-efeito-carta="${efeito}"` : ""}/></g>`;
      }).join("");
    }).join("");
  }

  nomeDoCampo(id) {
    const territorio = this.estado.tabuleiro.obter(id);
    return this.estado.tabuleiro.cidades.get(territorio.cidade)?.nome ||
      TD.aparenciaDoTerritorio(this.estado, territorio).curto;
  }

  painelRetirada(operarios, fortes) {
    const retirados = new Set([...operarios, ...fortes]);
    const locais = new Set([...retirados].map(o => o.territorioId));
    const hexagonos = [...locais].map(id => this.hexagonoDaRetirada(id, retirados));
    const descricao = fortes.length ? "As fichas marcadas serão retiradas." : "Os operários marcados serão retirados.";
    const acao = fortes.length ? "Confirmar baixas e continuar" : "Retirar operários e continuar";
    return `<div class="campos-retirada">${hexagonos.join("")}</div>
      <p class="retirada-status" role="status" data-retirada-status>${descricao}</p>
      <button type="button" class="btn-avancar" data-combate="retirar">${acao}</button>`;
  }

  hexagonoDaRetirada(id, retirados) {
    const territorio = this.estado.tabuleiro.obter(id);
    const nome = this.nomeDoCampo(id);
    const raio = 59;
    const vertices = TD.Hex.vertices(0, 0, raio).map(({ x, y }) => `${x},${y}`).join(" ");
    const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, { x: 0, y: 0 }, raio, false);
    const operarios = this.estado.operariosNoTabuleiro.filter(o => o.territorioId === id);
    const unidades = this.estado.unidadesDeCombate.filter(u => u.territorioId === id);
    const fortes = this.estado.fortes.filter(f => f.territorioId === id);
    const linhas = pecas => Math.ceil(pecas.length / 3);
    const totalLinhas = linhas(unidades) + linhas(fortes) + linhas(operarios);
    const passo = Math.min(27, 82 / Math.max(1, totalLinhas - 1));
    const inicio = -(totalLinhas - 1) * passo / 2;
    const fichas = (pecas, topo, iconeFicha, tipo) => pecas.map((peca, i) => {
      const jogador = this.estado.jogadores.find(j => j.id === peca.jogadorId);
      const faccao = this._faccao(jogador.faccao)?.nome || jogador.nome;
      const baixa = retirados.has(peca);
      const nivel = peca.tipo ? this.estado.perfilUnidade(peca.tipo, peca.jogadorId).nivel : null;
      const iconePeca = peca.tipo ? this.iconeDaTropa(peca, jogador, nivel) : iconeFicha;
      const nomePeca = peca.tipo ? this.estado.rotuloDaTropa(peca, nivel) : `${tipo}${peca.numero ? ` ${peca.numero}` : ""}`;
      const rotulo = `${nomePeca} · ${faccao}${baixa ? " · será retirado" : ""}`;
      const coluna = i % 3;
      const linha = Math.floor(i / 3);
      const pecasNaLinha = Math.min(3, pecas.length - linha * 3);
      const x = (coluna - (pecasNaLinha - 1) / 2) * 27;
      const y = topo + linha * passo;
      const marcador = baixa ? `<circle class="anel-retirada" r="13.5"/>
        <g class="marca-retirada" transform="translate(8 -8)">
          <circle r="6.5"/><path d="M-2.5 -2.5 2.5 2.5 M2.5 -2.5 -2.5 2.5"/>
        </g>` : "";
      return `<g transform="translate(${x} ${y}) scale(${passo / 27})" role="img" aria-label="${rotulo}">
        <title>${rotulo}</title>
        <g${baixa ? ' class="ficha-retirada"' : ""} aria-hidden="true">
          <use href="#${iconePeca}" x="-12" y="-12" width="24" height="24" color="${jogador.cor}"/>
          ${marcador}
        </g>
      </g>`;
    }).join("");
    return `<figure class="campo-retirada">
      <svg viewBox="-58 -64 116 128" role="group" aria-label="${nome} · ${id}">
        ${arte.outerHTML}
        <polygon points="${vertices}" fill="transparent" aria-hidden="true"/>
        ${fichas(unidades, inicio)}
        ${fichas(fortes, inicio + linhas(unidades) * passo, "ic-forte", "Forte")}
        ${fichas(operarios, inicio + (linhas(unidades) + linhas(fortes)) * passo, "ic-operario", "Operário")}
      </svg>
      <figcaption>${nome}</figcaption>
    </figure>`;
  }

  async animarRetirada(botao) {
    if (!botao || botao.disabled) return;
    botao.disabled = true;
    const { conteudo } = this.combate;
    const fichas = [...conteudo.querySelectorAll(".ficha-retirada")];
    conteudo.querySelector("[data-retirada-status]").textContent = "Aplicando as baixas.";
    for (const ficha of fichas) ficha.classList.add("retirando");
    const animar = !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      fichas.every(ficha => typeof ficha.animate === "function");
    if (animar) {
      await Promise.allSettled(fichas.map(async (ficha, i) => ficha.animate([
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1.12)", opacity: 1, offset: .26 },
        { transform: "translateY(6px) rotate(-12deg) scale(.65)", opacity: 0 }
      ], { duration: 520, delay: Math.min(i, 5) * 65, easing: "ease-in-out", fill: "forwards" }).finished));
    } else {
      await new Promise(concluir => setTimeout(concluir, 380));
    }
    this.estado.confirmarRetiradaOperarios();
  }

  painelBatalha(batalha) {
    const participantes = this.estado.participantesDaBatalha();
    const etapa = batalha.tipoAtaque || this.estado.proximoAtaque().tipo;
    const { janela } = batalha.cartas;
    const devorarPendente = batalha.cartas.pendente?.nome === "Devorar" && batalha.cartas.pendente.responde === this.jogadorHumano.id;
    const cartaSelecionada = this.cartaDeBatalhaAberta &&
      batalha.cartas.opcoes(this.jogadorHumano.id).find(opcao => opcao.nome === this.cartaDeBatalhaAberta);
    const alvosDaCarta = cartaSelecionada?.alvos || [];
    const nomesDasEtapas = { distancia: "À distância", voadora: "Aéreo", infantaria: "Corpo a corpo" };
    const jogadores = this.estado.jogadores.filter(j => batalha.ids.includes(j.id))
      .sort((a, b) => Number(a.ehHumano) - Number(b.ehHumano));
    const humanoAtaca = batalha.atacantes.includes(this.jogadorHumano.id);
    const lados = jogadores.map((jogador, indice) => {
      const { id, cor } = jogador;
      const nome = this._faccao(jogador.faccao)?.nome || jogador.nome;
      const ataque = batalha.rolando ? null : batalha.ataques.find(a => a.jogadorId === id);
      const usaPeconha = batalha.ordemDaRolagem === "prioridade" && batalha.peconha?.jogadorId === id &&
        [...batalha.peconha.etapas.values()].includes(etapa);
      const classeExibida = usaPeconha ? "distancia" : etapa;
      const perfil = this.estado.perfilUnidade(classeExibida, id);
      const temUnidades = participantes.some(u => u.jogadorId === id && u.tipo === classeExibida);
      const apoio = this.estado.habilidadesDeApoio(id, participantes);
      const cura = ataque?.cura ?? apoio.cura;
      const dadoExtra = ataque?.dadoExtra ?? (apoio.sedeDeSangue && temUnidades);
      const adversario = batalha.ataques.find(a => !this.estado.saoAliados(a.jogadorId, id));
      const evitadas = adversario?.baixasEvitadas || 0;
      const dados = ataque ? this.resultadosDosDados(ataque, evitadas) : "";
      const consultaNosDados = ataque && (evitadas || ataque.dadosIniciais?.some(valor => valor > ataque.forca));
      const extras = ataque ? ataque.baixas - ataque.acertos : 0;
      const areaAplicada = extras > 0;
      const polimorfoAtivo = !batalha.encerrada && batalha.cartas.historico.some(carta => carta.nome === "Polimorfo" &&
        carta.jogadorId === id && !carta.cancelada && batalha.cartas.bloqueadas.has(carta.alvo.id) && participantes.includes(carta.alvo));
      const evitadasPorInvisibilidade = ataque?.baixasPorCarta || batalha.cartas.baixasEvitadas.get(id) || 0;
      const selos = [
        perfil.ataqueDeArea && temUnidades && this.seloDeHabilidade(`batalha-${id}-area`, HABILIDADES_UNIDADE.ataqueDeArea, {
          valor: areaAplicada ? "×2" : "", aplicada: areaAplicada
        }),
        cura && this.seloDeHabilidade(`batalha-${id}-cura`, HABILIDADES_UNIDADE.cura, {
          descricao: HABILIDADES_UNIDADE.cura.descricao + (ataque?.baixasEvitadas ? " Nesta etapa, evitou uma baixa." : ""),
          valor: ataque?.baixasEvitadas ? "−1" : "", aplicada: Boolean(ataque?.baixasEvitadas)
        }),
        dadoExtra && this.seloDeHabilidade(`batalha-${id}-sede`, HABILIDADES_UNIDADE.sedeDeSangue, {
          valor: "+1", aplicada: Boolean(ataque) || batalha.rolando
        }),
        apoio.erguerCaidos && this.seloDeHabilidade(`batalha-${id}-erguer`, HABILIDADES_UNIDADE.erguerCaidos, {}),
        batalha.peconha?.jogadorId === id && this.seloDeHabilidade(`batalha-${id}-peconha`, HABILIDADES_UNIDADE.peconhaLenta, {
          aplicada: batalha.ordemDaRolagem === "prioridade"
        }),
        polimorfoAtivo && this.seloDoPerfil(`batalha-${id}-polimorfo`, "Polimorfo", `Polimorfo · ${TD.Experiencia.efeitos.Polimorfo}`,
          "ic-carta-polimorfo", "selo-polimorfo aplicada", "", false),
        evitadasPorInvisibilidade && jogador.faccao === "azul" && this.seloDoPerfil(`batalha-${id}-invisibilidade`, "Invisibilidade", `Invisibilidade · ${TD.Experiencia.efeitos.Invisibilidade}`,
          "ic-carta-invisibilidade", "selo-invisibilidade aplicada", `−${evitadasPorInvisibilidade}`, false),
        ...this.selosDeCartasResolvidas(batalha, id, ataque)
      ].filter(Boolean).join("");
      const semUnidades = { distancia: "Sem unidades à distância", voadora: "Sem unidades voadoras", infantaria: "Sem infantaria" }[etapa];
      const ataca = batalha.atacantes.includes(id);
      const direita = jogadores.length === 2 ? indice === 1 : ataca === humanoAtaca;
      const posicao = direita ? "direita" : "esquerda";
      const habilidades = `<div class="faixa-habilidades-batalha"${selos ? ` role="group" aria-label="Habilidades de ${nome}"` : ' aria-hidden="true"'}>${selos}</div>`;
      const alvoDeCarta = alvosDaCarta.includes(id);
      const rotulo = alvoDeCarta
        ? `<button type="button" class="alvo-faccao-carta" data-combate="alvo-carta" data-id="${id}" aria-label="Escolher ${nome}">${nome}</button>` : nome;
      const cartasDoLado = this.cartasDoLadoDaBatalha(batalha, jogador, nome, posicao, cartaSelecionada);
      const dadosDoLado = `<div class="confronto-lado confronto-${posicao}" style="--cor-lado:${cor}">
        <div class="dados-batalha" role="group" aria-label="Dados de ${nome}" data-dados-batalha="${id}">${dados || ""}</div>
      </div>`;
      const cartao = `<section class="lado-batalha lado-${posicao}${alvoDeCarta ? " lado-alvo-carta" : ""}" style="--cor-lado:${cor}">
        <div class="conteudo-lado-batalha">
          <h3>${rotulo}</h3>
          <p class="papel-batalha">${ataca ? "Ataque" : "Defesa"}</p>
          ${temUnidades ? this.perfilVisualDaUnidade(classeExibida, jogador, perfil)
            : `<p class="papel-batalha">${semUnidades}</p>`}
        </div>
        ${habilidades}
      </section>`;
      return { posicao, dadosDoLado, cartao, cartasDoLado, temConsultas: Boolean(selos || cartasDoLado || consultaNosDados) };
    });
    const agruparLados = (campo, classe) => jogadores.length === 2
      ? lados.map(lado => lado[campo]).join("")
      : ["esquerda", "direita"].map(posicao => {
        const grupo = lados.filter(lado => lado.posicao === posicao).map(lado => lado[campo]).join("");
        return grupo ? `<div class="grupo-batalha ${classe}-${posicao}">${grupo}</div>` : "";
      }).join("");
    const ordem = TD.Combate.ordemDosAtaques;
    const indiceDaEtapa = ordem.indexOf(etapa);
    const regua = batalha.encerrada && !batalha.tipoAtaque ? "" : `<div class="regua-ataques" role="group" aria-label="Etapas de ataque">
      <div class="trilho-ataques" data-etapa="${indiceDaEtapa}">
        ${[-3, -2, -1, 0, 1].map(deslocamento => {
          const classe = ordem[(indiceDaEtapa + deslocamento + ordem.length) % ordem.length];
          const atributos = deslocamento === 0 ? ' id="etapa-atual-batalha" aria-current="step"'
            : deslocamento < -1 ? ' aria-hidden="true"' : "";
          return `<span${atributos}>${nomesDasEtapas[classe]}</span>`;
        }).join("")}
      </div>
    </div>`;
    let painel = "";
    let sobreposicao = "";
    let acao = "";
    let rolagem = "";
    const avisoDeDevorar = this.avisoDeDevorar(batalha);
    if (batalha.rolando) {
      acao = '<p role="status">Rolando os dados.</p>';
    } else if (batalha.encerrada) {
      const vencedor = batalha.vencedorId;
      const vitoria = vencedor !== null && this.estado.saoAliados(vencedor, this.jogadorHumano.id);
      const aguardaRecompensa = vitoria && this.recompensaDaBatalha?.batalha === batalha;
      const continuar = `<button type="button" class="btn-avancar" data-combate="continuar"${aguardaRecompensa ? " disabled" : ""}>Continuar</button>`;
      if (vencedor !== null) {
        const desfecho = vitoria ? "vitoria" : "derrota";
        const titulo = vitoria ? "Vitória!" : "Derrota";
        sobreposicao = `<dialog class="resultado-sobreposto resultado-sobreposto-${desfecho}" aria-labelledby="titulo-resultado-batalha">
          <div class="resultado-batalha resultado-batalha-${desfecho}">
            <h3 id="titulo-resultado-batalha">${titulo}</h3><span>${this.nomeDoJogador(vencedor)} controlam o campo.</span>
          </div>
          ${avisoDeDevorar}
          <div class="cartas-reveladas-batalha recompensa-sobreposta"></div>
          <div class="batalha-controle">${continuar}</div>
        </dialog>`;
      } else {
        painel = '<div class="resultado-batalha resultado-batalha-campo-vazio" role="status"><strong>O campo ficou vazio.</strong></div>';
        acao = continuar;
      }
    } else if (devorarPendente) {
      acao = `<div class="decisao-devorar" role="group" aria-label="Reagir a Devorar">
        <button type="button" class="btn-avancar" data-combate="carta" data-nome-carta="Dispersar Magia">Usar Dispersar Magia</button>
        <button type="button" class="btn-avancar botao-secundario-carta" data-combate="prosseguir-cartas">Deixar Devorar acontecer</button>
      </div>`;
    } else if (cartaSelecionada) {
      acao = '<button type="button" class="btn-avancar botao-secundario-carta" data-combate="cancelar-carta">Cancelar</button>';
    } else if (batalha.escolhaHabilidade?.tipo === "erguerCaidos") {
      const { jogadorId, restantes } = batalha.escolhaHabilidade;
      acao = `<div class="decisao-devorar" role="group" aria-label="Erguer os Caídos">
        <p role="status">Erguer os Caídos · ${restantes} ${restantes === 1 ? "invocação disponível" : "invocações disponíveis"}</p>
        ${this.estado.reservasParaInvocar(jogadorId).map(tipo =>
          `<button type="button" class="btn-avancar" data-combate="invocar" data-id="${tipo}">${TD.Combate.nomeDaUnidade(tipo)}</button>`).join("")}
        <button type="button" class="btn-avancar botao-secundario-carta" data-combate="invocar">Continuar</button>
      </div>`;
    } else if (batalha.escolhaHabilidade?.tipo === "peconhaLenta") {
      const { tropas } = batalha.escolhaHabilidade;
      const ocupadas = [...batalha.peconha.etapas.values()];
      acao = `<div class="decisao-devorar" role="group" aria-label="Peçonha Lenta">
        <p role="status">Escolha a etapa de ataque para ${this.estado.rotuloDaTropa(tropas[0])} (${tropas[0].numero}).</p>
        ${ordem.map(tipo => `<button type="button" class="btn-avancar" data-combate="escolher-peconha" data-id="${tipo}"${ocupadas.includes(tipo) ? " disabled" : ""}>${nomesDasEtapas[tipo]}</button>`).join("")}
      </div>`;
    } else if (janela) {
      if (!batalha.cartas.pendente && this.antesDosDados(janela)) rolagem = "prosseguir-cartas";
      else acao = '<button type="button" class="btn-avancar" data-combate="prosseguir-cartas">Continuar</button>';
    } else if (batalha.vezDaBaixa !== null) {
      const baixas = batalha.baixas.get(batalha.vezDaBaixa);
      const jogador = jogadores.find(j => j.id === batalha.vezDaBaixa);
      acao = this.avisoDeBatalha(`Remova ${baixas === 1 ? "uma" : baixas} de suas unidades.`, jogador, "aviso-baixa-batalha", true);
    } else {
      rolagem = "rolar";
    }
    const botaoDeRolar = rolagem || batalha.rolando ? `<button type="button" class="batalha-dado-botao"
      ${rolagem ? `data-combate="${rolagem}" aria-label="Rolar dados" title="Rolar dados"` : 'disabled aria-label="Rolando os dados"'} aria-describedby="etapa-atual-batalha">
      <span class="face-rolagem face-rolagem-dado">${faceDoDado(4)}</span>
      <span class="face-rolagem face-rolagem-unidade"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${etapa}"/></svg></span>
      <span class="rotulo-rolagem">${batalha.rolando ? "Rolando" : "Rolar"}</span></button>` : "";
    const avisos = this.avisosDaRodada(batalha);
    const prioridade = batalha.ordemDaRolagem === "prioridade" && !batalha.encerrada
      ? this.avisoDeBatalha("Ataque antecipado pela Peçonha Lenta.", jogadores.find(j => j.id === batalha.peconha.jogadorId)) : "";
    const acoes = painel || acao || avisos || avisoDeDevorar || prioridade
      ? `<div class="batalha-acoes">${avisoDeDevorar}${prioridade}${avisos}${painel}${acao ? `<div class="batalha-controle">${acao}</div>` : ""}</div>` : "";
    const protecao = !batalha.encerrada && etapa === "infantaria" && participantes.some(u => u.tipo === "voadora") && !batalha.cartas.presas.size
      ? '<p class="territorio-resumo">As voadoras ficam protegidas durante o corpo a corpo.</p>' : "";
    const descricaoHabilidade = lados.some(lado => lado.temConsultas)
      ? '<p class="batalha-descricao-habilidade" id="batalha-descricao-habilidade" role="status"></p>' : "";
    return `<div class="arena-batalha" data-campo="${batalha.campoId}" data-baixas-registradas="${batalha.registroDeBaixas.length}">
        ${agruparLados("cartao", "lado")}
        <div class="vista-combate">
          <div class="janela-combate">${this.mapaDaBatalha(batalha, participantes, alvosDaCarta)}</div>
          <div class="controles-mapa-combate">
            <button type="button" class="btn-avancar confirmar-baixa" hidden disabled>Confirmar baixa</button>
          </div>
        </div>
        <div id="mini-cartao-batalha" class="mini-cartao-unidade mini-cartao-batalha" role="status" hidden></div>
      </div>
      ${regua}
      <div class="confronto-batalha">
        ${agruparLados("dadosDoLado", "confronto")}
        ${botaoDeRolar}
        ${lados.some(lado => lado.cartasDoLado) ? `<div class="cartas-nas-laterais">${agruparLados("cartasDoLado", "cartas-confronto")}</div>` : ""}
      </div>
      ${acoes}
      ${sobreposicao || '<div class="cartas-reveladas-batalha"></div>'}
      <footer>${descricaoHabilidade}${protecao}</footer>`;
  }

  avisoDeDevorar({ cartas, rodada, causaDoEncerramento }) {
    const pendente = cartas.pendente?.nome === "Devorar" ? cartas.pendente : null;
    const jogada = pendente || cartas.historico.findLast(carta => carta.nome === "Devorar" &&
      (carta.rodada === Math.max(rodada, cartas.rodada) || causaDoEncerramento === "Devorar" && !carta.cancelada));
    if (!jogada) return "";
    const { jogadorId, alvo, cancelada } = jogada;
    const unidade = this.estado.rotuloDaTropa(alvo);
    const faccao = this.nomeDoJogador(jogadorId);
    const mensagem = cancelada ? "Dispersar Magia cancelou Devorar."
      : pendente ? `${faccao} querem usar Devorar. A unidade escolhida é ${unidade}.`
        : `${faccao} usaram Devorar contra ${unidade}.${causaDoEncerramento === "Devorar" ? " A retirada encerrou a batalha." : ""}`;
    const autor = this.estado.jogadores.find(jogador => jogador.id === (cancelada ? alvo.jogadorId : jogadorId));
    return `<div class="avisos-da-rodada" role="status">${this.avisoDeBatalha(mensagem, autor, "aviso-devorar")}</div>`;
  }

  resultadosDosDados(ataque, curadas = 0) {
    const { forca, ataqueDeArea, reducao, inicioGumeLunar } = ataque;
    return ataque.dados.map((valor, i) => {
      const lunar = inicioGumeLunar !== undefined && i >= inicioGumeLunar;
      const baixas = TD.Combate.baixasPorDado(valor, forca, ataqueDeArea, reducao);
      // Cura evita uma baixa, mesmo quando o acerto em área causa duas.
      const evitadas = Math.min(curadas, baixas);
      curadas -= evitadas;
      const restantes = baixas - evitadas;
      const rotulo = evitadas ? restantes ? "uma baixa após Cura" : "acerto anulado por Cura"
        : baixas === 2 ? "duas baixas" : baixas ? "acerto" : "erro";
      const extra = lunar || (ataque.dadoExtra && i === (inicioGumeLunar ?? ataque.dados.length) - 1);
      const original = ataque.dadosIniciais?.[i];
      const rerrolado = original - (reducao || 0) > forca;
      const descricao = `${valor}, ${rotulo}${reducao ? `, valor ajustado para ${valor - reducao}` : ""}${lunar ? ", dado de Gume Lunar" : extra ? ", dado extra" : ""}${rerrolado ? `, rerrolado de ${original} para ${valor} por Lanças Envenenadas` : ""}`;
      const marcas = [evitadas && this.marcaNoDado("Cura", "ic-habilidade-cura", "cura", HABILIDADES_UNIDADE.cura.descricao),
        rerrolado && this.marcaNoDado("Lanças Envenenadas", "ic-carta-lancas", "lancas", TD.Experiencia.efeitos["Lanças Envenenadas"])].filter(Boolean).join("");
      const face = baixas ? '<svg class="face-dado-batalha face-acerto-batalha" viewBox="0 0 36 36" aria-hidden="true"><use href="#ic-dado-acerto"/></svg>' : "";
      return `<span class="dado-batalha${restantes ? " acerto" : ""}${extra ? " dado-extra" : ""}${rerrolado ? " dado-rerrolado" : ""}${evitadas ? " dado-com-cura" : ""}${evitadas && !restantes ? " dado-anulado" : ""}"${restantes === 2 ? ' data-baixas="2"' : ""}
        ${marcas ? 'role="group"' : 'role="img"'} aria-label="${descricao}">${face}${marcas}</span>`;
    }).join("");
  }

  marcaNoDado(nome, icone, classe, descricao) {
    return `<button type="button" class="marca-dado marca-dado-${classe}" data-consulta-batalha
      data-descricao="${nome} · ${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"
      aria-label="Consultar ${nome}" title="${nome}"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg></button>`;
  }

  avisoDeBatalha(mensagem, jogador, classe = "", status = false) {
    const cor = jogador ? ` style="--cor-aviso-batalha:${jogador.cor}"` : "";
    return `<p class="aviso-batalha${classe ? ` ${classe}` : ""}"${cor}${status ? ' role="status"' : ""}>${mensagem}</p>`;
  }

  avisosDaRodada({ registroDeBaixas, inicioBaixasDaRolagem, rodada, cartas }) {
    const baixas = registroDeBaixas.slice(inicioBaixasDaRolagem);
    const juntar = new Intl.ListFormat("pt-BR");
    const classes = { armado: ["um operário armado", "operários armados"], infantaria: ["uma infantaria", "infantarias"],
      distancia: ["uma unidade à distância", "unidades à distância"], voadora: ["uma unidade voadora", "unidades voadoras"] };
    const avisos = this.estado.jogadores.flatMap(jogador => {
      const contagem = new Map();
      for (const { unidade } of baixas) {
        if (unidade.jogadorId !== jogador.id) continue;
        const classe = unidade.armado ? "armado" : unidade.tipo;
        contagem.set(classe, (contagem.get(classe) || 0) + 1);
      }
      const perdidas = [...contagem].map(([classe, qtd]) => qtd === 1 ? classes[classe][0] : `${qtd} ${classes[classe][1]}`);
      const nome = this.nomeDoJogador(jogador.id);
      const linhas = perdidas.length ? [this.avisoDeBatalha(`${nome} perderam ${juntar.format(perdidas)}.`, jogador)] : [];
      const pilhagens = cartas.historico.filter(carta => carta.jogadorId === jogador.id && carta.rodada === rodada && carta.nome === "Pilhagem" && carta.ganhos);
      if (pilhagens.length) {
        const ouro = pilhagens.reduce((total, carta) => total + carta.ganhos.ouro, 0);
        const madeira = pilhagens.reduce((total, carta) => total + carta.ganhos.madeira, 0);
        const ganhos = [ouro && `${ouro} de ouro`, madeira && `${madeira} de madeira`].filter(Boolean);
        linhas.push(this.avisoDeBatalha(`${nome} ganharam ${juntar.format(ganhos) || "0 recursos"} com Pilhagem.`, jogador));
      }
      return linhas;
    });
    return avisos.length ? `<div class="avisos-da-rodada" role="status">${avisos.join("")}</div>` : "";
  }

  consultarHabilidadeNaBatalha(botao) {
    const { conteudo } = this.combate;
    const aberto = conteudo.querySelector('[data-consulta-batalha][aria-expanded="true"]');
    if (!aberto && !botao) return;
    const descricao = conteudo.querySelector("#batalha-descricao-habilidade");
    const mostrar = botao && botao !== aberto;
    aberto?.setAttribute("aria-expanded", "false");
    descricao.textContent = mostrar ? botao.dataset.descricao : "";
    if (mostrar) {
      botao.setAttribute("aria-expanded", "true");
      descricao.scrollTop = 0;
      descricao.scrollIntoView({ block: "nearest" });
    }
  }

  consultarUnidadeNaBatalha(ficha) {
    const { conteudo } = this.combate;
    const aberta = conteudo.querySelector('.tropa-consulta[aria-expanded="true"]');
    if (!aberta && !ficha) return;
    const cartao = conteudo.querySelector("#mini-cartao-batalha");
    aberta?.setAttribute("aria-expanded", "false");
    const unidade = ficha && ficha !== aberta && this.estado.participantesDaBatalha().find(u => u.id === ficha.dataset.unidade);
    cartao.hidden = !unidade;
    if (!unidade) return;

    const transformada = this.estado.batalhaAtual.cartas.bloqueadas.has(unidade.id);
    this.consultarHabilidadeNaBatalha();
    this.preencherMiniCartaoUnidade(cartao, unidade, { transformada });
    ficha.setAttribute("aria-expanded", "true");
    this.posicionarElementoJuntoDaFicha(cartao, ficha, ficha.closest(".arena-batalha"));
  }

  nomeDoJogador(jogadorId) {
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    return this._faccao(jogador.faccao)?.nome || jogador.nome;
  }

  apresentarCompraDeBatalha(compra) {
    if (this.estado.combateAutomatico) return;
    const batalha = this.estado.batalhaAtual;
    if (compra.momento !== "vitoria") {
      if (!batalha?.encerrada) this.animarCartasCompradas(compra);
      return;
    }
    this.recompensaDaBatalha = { batalha, compra };
  }

  apresentarRecompensaDaBatalha(batalha, resultado) {
    const recompensa = this.recompensaDaBatalha;
    if (recompensa?.batalha !== batalha) return;
    setTimeout(() => {
      if (this.recompensaDaBatalha !== recompensa || !resultado.open || !resultado.isConnected || this.estado.batalhaAtual !== batalha) return;
      this.recompensaDaBatalha = null;
      this.animarCartasCompradas(recompensa.compra);
      const continuar = resultado.querySelector('[data-combate="continuar"]');
      continuar.disabled = false;
      if (document.activeElement === resultado) continuar.focus();
    }, 750);
  }

  animarCartasCompradas({ compras, momento }) {
    const { sorteio, dialogo } = this.combate;
    if (!compras.length || !dialogo.open || !this.estado.batalhaAtual) return;
    const animar = sorteio.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.somDaPartida.efeito(!animar && compras.some(c => c.jogadorId === this.jogadorHumano.id)
      ? "revelar-carta" : "cartas");
    const titulo = momento === "vitoria" ? "Recompensa da vitória" : "Cartas da batalha";
    const cartaComprada = ({ jogadorId, nome }) => {
      const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
      const lado = jogador === this.jogadorHumano ? "direita" : "esquerda";
      const elemento = jogador === this.jogadorHumano ? "button" : "div";
      const recolher = jogador === this.jogadorHumano
        ? ` type="button" data-recolher-carta aria-label="Recolher ${nome}" title="Recolher carta"${animar ? " disabled" : ""}` : "";
      return `<div class="sorteio-lado sorteio-${lado}" style="--cor-sorteio:${jogador.cor}">
        <span>${this.nomeDoJogador(jogadorId)}</span>
        <${elemento} class="sorteio-carta"${recolher}>
          <span class="sorteio-carta-faces${jogador === this.jogadorHumano ? " carta-revelada" : ""}">
            <span class="sorteio-verso" aria-hidden="true"></span>
            ${jogador === this.jogadorHumano
              ? `<span class="sorteio-frente">${iconeDaCarta(nome)}<strong>${nome}</strong></span>`
              : '<span class="somente-leitor">Carta virada para baixo</span>'}
          </span>
        </${elemento}>
      </div>`;
    };
    const jogadoresIa = compras.filter(compra => compra.jogadorId !== this.jogadorHumano.id);
    const humanos = compras.filter(compra => compra.jogadorId === this.jogadorHumano.id);
    const cartasIa = jogadoresIa.map(cartaComprada).join("");
    const lados = (jogadoresIa.length > 1 ? `<div class="sorteio-esquerda sorteio-computadores">${cartasIa}</div>` : cartasIa) +
      humanos.map(cartaComprada).join("");
    const continuar = momento === "inicio" && !compras.some(({ jogadorId }) => jogadorId === this.jogadorHumano.id)
      ? '<button type="button" class="btn-avancar" data-fechar-sorteio>Continuar</button>' : "";
    sorteio.innerHTML = `<div class="sorteio-centro"><div class="sorteio-baralho" aria-hidden="true"></div><strong>${titulo}</strong></div>${lados}${continuar}`;
    if (!animar) return;

    const centro = elemento => {
      const { x, y, width, height } = elemento.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    };
    const origem = centro(sorteio.querySelector(".sorteio-baralho"));
    for (const carta of sorteio.querySelectorAll(".sorteio-carta")) {
      const alvo = centro(carta);
      carta.animate([
        { transform: `translate(${origem.x - alvo.x}px, ${origem.y - alvo.y}px) scale(.68)`, opacity: 0 },
        { opacity: 1, offset: .22 },
        { transform: "none", opacity: 1 }
      ], { duration: 480, easing: "ease-out" });
      const faces = carta.querySelector(".carta-revelada");
      if (faces) {
        setTimeout(() => {
          if (dialogo.open && faces.isConnected) this.somDaPartida.efeito("revelar-carta");
        }, 360);
        const virada = faces.animate([
          { transform: "rotateY(0deg)" },
          { transform: "rotateY(180deg)" }
        ], { duration: 320, delay: 360, fill: "backwards", easing: "ease-in-out" });
        virada.finished.catch(() => {}).then(() => { carta.disabled = false; });
      }
    }
  }

  async recolherCartaDaBatalha(botao) {
    const { sorteio, dialogo, conteudo } = this.combate;
    const focar = document.activeElement === botao;
    const animar = botao.hasAttribute("data-recolher-carta") && botao.animate &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let copia;
    if (animar) {
      const { left, top, width, height } = botao.getBoundingClientRect();
      copia = document.createElement("div");
      copia.className = "sorteio-carta carta-batalha-em-voo";
      copia.setAttribute("aria-hidden", "true");
      copia.style.setProperty("--cor-sorteio", getComputedStyle(botao).getPropertyValue("--cor-sorteio"));
      Object.assign(copia.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      copia.innerHTML = botao.innerHTML;
      (sorteio.closest("dialog") || dialogo).appendChild(copia);
    }
    sorteio.replaceChildren();
    if (focar) {
      const decisao = conteudo.querySelector(".decisao-devorar [data-combate='carta']");
      const proximaAcao = decisao || conteudo.querySelector(".batalha-dado-botao, [data-combate='continuar'], [data-combate='prosseguir-cartas']");
      (proximaAcao || conteudo.querySelector("button, [tabindex='0']"))?.focus({ preventScroll: !decisao });
    }
    if (!copia) return;
    try {
      await Interface.enviarCartasParaMao([copia]);
    } finally {
      copia.remove();
    }
  }

  consultaDeMagiaNaBatalha(nome, rotulo = rotuloDaCarta(nome)) {
    const descricao = TD.Experiencia.efeitos[nome];
    return `<button type="button" class="consulta-magia-batalha" data-consulta-batalha
      data-descricao="${nome} · ${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"
      aria-label="Consultar efeito de ${nome}">${rotulo}</button>`;
  }

  cartaDeEfeitoNaBatalha(nome) {
    return this.consultaDeMagiaNaBatalha(nome, `${iconeDaCarta(nome)}<span>${nome}</span>`);
  }

  selosDeCartasResolvidas({ cartas, rodada, encerrada }, jogadorId, ataque) {
    if (encerrada) return [];
    const ativas = {
      "Lanças Envenenadas": () => cartas.rerrolagens.has(jogadorId) || Boolean(ataque?.dadosIniciais),
      Prender: alvo => cartas.presas.has(alvo),
      "Teia Funesta": alvo => cartas.presas.has(alvo),
      "Brasa Arcana": () => Boolean(ataque?.reducao) || cartas.brasas.has(jogadorId),
      "Gume Lunar": () => ataque?.inicioGumeLunar !== undefined,
      "Mira Certeira": (_, rodadaDaCarta) => rodadaDaCarta === rodada,
      "Selo Funesto": () => Boolean(ataque?.seloFunesto),
      Devorar: alvo => cartas.devoradas.has(alvo.id),
      Pilhagem: (_, rodadaDaCarta) => rodadaDaCarta === rodada
    };
    const jogadas = new Map(cartas.historico.filter(carta => carta.jogadorId === jogadorId).map(carta => [carta.nome, carta]));
    const selo = (nome, classe, descricao = TD.Experiencia.efeitos[nome]) => {
      const icone = ICONES_DAS_CARTAS[nome];
      return this.seloDoPerfil(`batalha-${jogadorId}-${icone}`, nome, `${nome} · ${descricao}`, `ic-carta-${icone}`, classe, "", false);
    };
    return [...jogadas.values()].flatMap(({ nome, alvo, cancelada, ganhos, rodada: rodadaDaCarta }) => {
      if (cancelada && rodadaDaCarta === (rodada || cartas.rodada)) {
        return [`<span class="selos-contra-magia" role="group" aria-label="${nome} cancelada por Dispersar Magia">
          ${selo(nome, "selo-magia-resolvida selo-magia-anulada", `Cancelada por Dispersar Magia. ${TD.Experiencia.efeitos[nome]}`)}
          ${selo("Dispersar Magia", "selo-magia-resolvida selo-dispersar", `Cancelou ${nome}. ${TD.Experiencia.efeitos["Dispersar Magia"]}`)}</span>`];
      }
      const descricao = ganhos?.dados ? `${TD.Experiencia.efeitos[nome]} Dados ${ganhos.dados.join(", ")}. Baixas evitadas ${ganhos.baixasEvitadas}.` : undefined;
      return !cancelada && ativas[nome]?.(alvo, rodadaDaCarta) ? [selo(nome, "selo-magia-resolvida aplicada", descricao)] : [];
    });
  }

  cartasDoLadoDaBatalha({ cartas, rolando, encerrada }, jogador, nomeDaFaccao, posicao, selecionada) {
    const { pendente } = cartas;
    const jogadas = [];
    if (pendente?.jogadorId === jogador.id) {
      jogadas.push(`<li class="magia-pendente" role="status">${this.cartaDeEfeitoNaBatalha(pendente.nome)}
        <span class="somente-leitor">Aguardando resolução${pendente.alvo?.id ? ` · ${this.estado.rotuloDaTropa(pendente.alvo)}` : ""}</span></li>`);
    }
    if (jogador === this.jogadorHumano && !rolando && !encerrada) {
      if (selecionada) {
        const instrucao = typeof selecionada.alvos[0] === "object" ? "Escolha uma tropa destacada no mapa." : "Escolha uma facção destacada.";
        jogadas.push(`<li class="instrucao-alvo-batalha" role="status">${this.cartaDeEfeitoNaBatalha(selecionada.nome)}<span>${instrucao}</span></li>`);
      } else {
        const opcoes = pendente ? (pendente.responde === jogador.id && pendente.nome !== "Devorar" ? [{ nome: "Dispersar Magia" }] : []) : cartas.opcoes(jogador.id);
        const mao = this.estado.experiencia.get(jogador.id).mao;
        for (const { nome } of opcoes) {
          const quantidade = mao.filter(carta => carta === nome).length;
          const consultar = nome !== "Polimorfo" && nome !== "Invisibilidade" ? this.consultaDeMagiaNaBatalha(nome, "?") : "";
          jogadas.push(`<li>${this.cartaVerticalJogavel(nome, quantidade)}${consultar}</li>`);
        }
      }
    }
    return jogadas.length ? `<ul class="cartas-confronto cartas-confronto-${posicao}" style="--cor-lado:${jogador.cor}"
      aria-label="Cartas de ${nomeDaFaccao}">${jogadas.join("")}</ul>` : "";
  }

  cartaVerticalJogavel(nome, quantidade) {
    return `<button type="button" class="carta-vertical-jogavel" data-combate="carta" data-nome-carta="${nome}"
      title="${TD.Experiencia.efeitos[nome]}">${iconeDaCarta(nome)}<span>${nome}${quantidade > 1 ? ` ×${quantidade}` : ""}</span></button>`;
  }


  selecionarCartaDeBatalha(nome) {
    const estado = this.estado;
    const cartas = estado.batalhaAtual?.cartas;
    if (!cartas?.janela) return;
    const jogadorId = this.jogadorHumano.id;
    if (nome === "Dispersar Magia") {
      this.combate.sorteio.replaceChildren();
      estado.agirComCartaDeBatalha(jogadorId, "dispersar");
      return;
    }
    const opcao = cartas.opcoes(jogadorId).find(carta => carta.nome === nome);
    if (!opcao) return;
    this.combate.sorteio.replaceChildren();
    if (opcao.alvos[0] === null || nome === "Pilhagem") {
      estado.agirComCartaDeBatalha(jogadorId, "jogar", nome, opcao.alvos[0]?.id);
      return;
    }
    this.cartaDeBatalhaAberta = nome;
    this.atualizarCombate();
    this.combate.conteudo.querySelector('[data-combate="alvo-carta"]')?.focus();
  }

  usarCartaDeBatalhaNoAlvo(id) {
    if (this.cartaDeBatalhaAberta) {
      this.estado.agirComCartaDeBatalha(this.jogadorHumano.id, "jogar", this.cartaDeBatalhaAberta, id);
    }
  }

  cancelarEscolhaDeBatalha() {
    const nome = this.cartaDeBatalhaAberta;
    this.cartaDeBatalhaAberta = null;
    this.atualizarCombate();
    this.combate.conteudo.querySelector(`[data-nome-carta="${nome}"]`)?.focus();
  }

  antesDosDados(janela) { return janela.tipo === "rodada" || janela.tipo === "dados"; }

  prosseguirNoCombate() {
    const batalha = this.estado.batalhaAtual;
    if (!batalha?.cartas.janela) return;
    const { janela, pendente } = batalha.cartas;
    const rolarEmSeguida = !pendente && this.antesDosDados(janela);
    const mudou = this.estado.agirComCartaDeBatalha(this.jogadorHumano.id, pendente ? "aceitar" : "passar");
    if (mudou && rolarEmSeguida && !batalha.encerrada && !batalha.cartas.janela) this.rolarDadosDoCombate();
  }

  rolarDadosDoCombate() {
    this.combate.sorteio.replaceChildren();
    this.estado.rolarBatalha(undefined, async ataques => {
      if (!ataques.some(ataque => ataque.dados.length)) return;
      const tipo = this.estado.batalhaAtual.tipoAtaque;
      await this.animarDadosBatalha(ataques);
      this.somDaPartida.efeito(`ataque-${tipo}`);
    });
  }

  async animarDadosBatalha(ataques) {
    const duracao = 360;
    this.somDaPartida.rolar(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animacoes = [];
    let tocouRerrolagem = false;
    for (const { jogadorId, dados, dadosIniciais, forca, ataqueDeArea, dadoExtra, reducao = 0 } of ataques) {
      const grupo = this.combate.conteudo.querySelector(`[data-dados-batalha="${jogadorId}"]`);
      if (!grupo) continue;
      for (const [indice, valor] of dados.entries()) {
        const dado = document.createElement("span");
        dado.className = dadoExtra && indice === dados.length - 1 ? "dado-batalha dado-extra" : "dado-batalha";
        dado.setAttribute("aria-hidden", "true");
        dado.innerHTML = faceDoDado((indice + jogadorId) % 6 + 1);
        grupo.appendChild(dado);
        const revelar = () => {
          const baixas = TD.Combate.baixasPorDado(valor, forca, ataqueDeArea, reducao);
          dado.innerHTML = faceDoDado(valor);
          dado.classList.toggle("acerto", baixas > 0);
          if (baixas === 2) dado.setAttribute("data-baixas", "2");
        };
        if (!dado.animate) {
          revelar();
          continue;
        }
        const giro = dado.animate([
          { transform: "rotate(-28deg) scale(.75)", opacity: .6 },
          { transform: "rotate(165deg) scale(1.18)", offset: .58 },
          { transform: "rotate(360deg) scale(1)", opacity: 1 }
        ], { duration: duracao, delay: indice * 110, easing: "ease-out" });
        animacoes.push(giro.finished.catch(() => {}).then(async () => {
          const original = dadosIniciais?.[indice];
          if (original - reducao > forca) {
            dado.innerHTML = faceDoDado(original);
            dado.classList.add("dado-rerrolado");
            if (!tocouRerrolagem) {
              tocouRerrolagem = true;
              this.somDaPartida.rolar();
            }
            await dado.animate([{ opacity: 1 }, { opacity: .3, transform: "rotate(170deg)" },
              { opacity: 1, transform: "rotate(360deg)" }], { duration: 300 }).finished.catch(() => {});
          }
          revelar();
        }));
      }
    }
    await Promise.all(animacoes);
  }

  montarMiniaturasDasCidades() {
    const grupo = document.getElementById("miniaturas-cidades");
    return this.estado.jogadores.flatMap(jogador => {
      const cidade = [...this.estado.tabuleiro.cidades.values()].find(c => c.faccao === jogador.faccao);
      if (!cidade) return [];
      const botao = document.createElement("button");
      const aliado = this.estado.porEquipes && !jogador.ehHumano && this.estado.saoAliados(jogador.id, this.jogadorHumano.id);
      botao.type = "button";
      botao.className = "miniatura-cidade";
      botao.dataset.vila = jogador.faccao;
      botao.style.setProperty("--cor-cidade", jogador.cor);
      botao.setAttribute("aria-label", `Abrir cidade · ${cidade.nome}${aliado ? " · Aliada" : ""}`);
      botao.setAttribute("aria-haspopup", "dialog");
      botao.dataset.jogador = jogador.id;
      botao.innerHTML = `<svg viewBox="0 0 120 72" aria-hidden="true">${this.arteDoEdificio("operarios", jogador)}</svg>
        <svg class="miniatura-acao-cidade" viewBox="-11 -11 22 22" fill="none" aria-hidden="true">
          <circle r="9.5"/>
          <path class="icone-miniatura-colocar" d="M0 4v-9m-3 3 3-3 3 3M-4 5h8"/>
        </svg>`;
      botao.append(cidade.nome);
      botao.addEventListener("click", () => {
        botao.focus({ preventScroll: true });
        this.estado.eventos.emit("cidade:solicitada", { id: cidade.id });
      });
      grupo.querySelector(`[data-cidade-id="${cidade.id}"]`).append(botao);
      return [botao];
    });
  }

  abrirCidade(id, acao) {
    if (this.cartao.dialogo.open || this.cartaoAdversario.dialogo.open) return;
    const cidade = this.estado.tabuleiro.cidades.get(id);
    const jogador = this.estado.jogadores.find(j => j.faccao === cidade?.faccao);
    if (!jogador) return;
    if (jogador === this.estado.jogadorAtual) {
      if (this.escolhendoForte) this.estado.eventos.emit("forte:alternar-escolha");
      else this.fecharBotaoForteNoMapa();
    }
    const { dialogo } = jogador === this.jogadorHumano ? this.cartao : this.cartaoAdversario;
    this.evolucaoConsultada = null;
    this.modoCidade = null;
    this.zoomDaCidade = 100;
    this.vagasDeTreinoSelecionadas.clear();
    this.tiposSelecionadosNaCompra.clear();
    this.cidadeAberta = { cidade, jogador, acao };
    this.atualizarCidade();
    dialogo.showModal();
    if (dialogo === this.cartao.dialogo && !this.cartao.encerrarTurno.hidden) {
      this.cartao.encerrarTurno.focus({ preventScroll: true });
    } else if (acao === "reforcos" || acao === "obras") {
      const seletor = acao === "reforcos" ? "[data-colocar-reforco]" : "[data-concluir-obra]";
      this.cartao.edificiosPorTipo.querySelector(seletor)?.focus();
    }
  }

  atualizarForte() {
    const { dialogo, opcoes } = this.cartaoForte;
    const jogador = this.estado.jogadorAtual;
    const forte = this.estado.fortes.find(f => f.id === this.forteAberto);
    const reforcos = jogador.ehHumano ? this.estado.reforcosParaForte(forte) : [];
    if (!reforcos.length) {
      this.forteAberto = null;
      if (dialogo.open) {
        dialogo.close();
        if (!this.el.botao.disabled) this.el.botao.focus();
      }
      return;
    }

    const anexos = this.estado.construcoesDoJogador(jogador.id);
    opcoes.innerHTML = reforcos.map(({ tipo, quartelId }) => {
      const anexo = anexos.find(obra => obra.id === quartelId);
      const unidade = tipo === "operario" ? "Operário" : TD.Combate.nomeDaUnidade(tipo);
      const nivel = tipo === "operario" ? null : this.estado.perfilUnidade(tipo, jogador.id).nivel;
      const origem = anexo ? (tipo === "infantaria" ? `Quartel anexo ${anexo.numero - 1}` : `Edifício ${anexo.numero}`) : "";
      const nome = [unidade, nivel && `nível ${nivel}`, origem].filter(Boolean).join(" · ");
      return `<button type="button" data-reforco="${tipo}"${quartelId ? ` data-quartel="${quartelId}"` : ""}
        aria-label="${nome}" title="${nome}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, nivel)}"/></svg>
      </button>`;
    }).join("");
    if (!dialogo.open) dialogo.showModal();
    else if (!dialogo.contains(document.activeElement)) opcoes.querySelector("button")?.focus();
  }

  acaoDaCidade(acao, quartelId, localDoReforco) {
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador?.ehHumano || jogador !== this.estado.jogadorAtual || !this.cartao.dialogo.open) return false;
    const destino = localDoReforco ?? this.cidadeAberta.cidade.territorio;
    if (acao === "colocarOperario") return this.estado.colocarOperario(jogador.id, destino);
    if (acao === "colocarInfantaria") return this.estado.colocarInfantaria(jogador.id, quartelId, destino);
    if (acao === "colocarDistancia") return this.estado.colocarDistancia(jogador.id, quartelId, destino);
    if (acao === "colocarVoadora") return this.estado.colocarVoadora(jogador.id, quartelId, destino);
    return this.estado[acao](jogador.id, quartelId);
  }

  locaisDoReforcoNaCidade(tipo, id) {
    if (tipo === "operarios") return this.estado.locaisParaColocarOperario();
    return this.estado[`locaisParaColocar${EDIFICIOS_DA_CIDADE[tipo].classe}`](id);
  }

  selecionarReforcoNaCidade(reforco) {
    const { ficha, colocarNaCapital, destinosDosFortes, edificiosPorTipo } = this.cartao;
    const locais = reforco && this.locaisDoReforcoNaCidade(reforco.tipo, reforco.id);
    this.reforcoSelecionadoNaCidade = locais?.length ? reforco : null;
    const destinos = new Set(locais || []);
    const permiteCapital = destinos.has(ficha.dataset.destinoColocacao);
    ficha.classList.toggle("cidade-destino-valido", permiteCapital);
    colocarNaCapital.disabled = !permiteCapital;
    for (const botao of destinosDosFortes.querySelectorAll("button")) {
      botao.disabled = !destinos.has(botao.dataset.destinoColocacao);
    }
    for (const botao of edificiosPorTipo.querySelectorAll("[data-colocar-reforco]")) {
      const selecionado = botao.dataset.colocarReforco === this.reforcoSelecionadoNaCidade?.id;
      botao.classList.toggle("cidade-reforco-selecionado", selecionado);
      if (!destinosDosFortes.hidden) botao.setAttribute("aria-pressed", String(selecionado));
      else botao.removeAttribute("aria-pressed");
    }
  }

  colocarReforcoDaPlanta(reforco, territorioId) {
    if (!reforco || !this.locaisDoReforcoNaCidade(reforco.tipo, reforco.id).includes(territorioId)) return false;
    const { tipo, id } = reforco;
    const acao = tipo === "operarios" ? "colocarOperario" : `colocar${EDIFICIOS_DA_CIDADE[tipo].classe}`;
    this.reforcoSelecionadoNaCidade = null;
    return this.acaoDaCidade(acao, id, territorioId);
  }

  confirmarDestinoDaCidade(territorioId, peloTeclado) {
    if (!this.colocarReforcoDaPlanta(this.reforcoSelecionadoNaCidade, territorioId) || !peloTeclado) return;
    const { edificiosPorTipo, nome } = this.cartao;
    const proximaAcao = edificiosPorTipo.querySelector("[data-colocar-reforco], [data-concluir-obra]");
    (proximaAcao || nome).focus({ preventScroll: true });
  }

  iniciarArrasteDoReforco(evento) {
    this.ignorarCliqueDoArraste = false;
    const ficha = evento.target.closest("button[data-colocar-reforco]");
    if (!ficha || this.arrasteDoReforco || !evento.isPrimary || evento.button !== 0) return;
    this.arrasteDoReforco = {
      reforco: { tipo: ficha.dataset.tipoVaga, id: ficha.dataset.colocarReforco },
      ficha, ponteiro: evento.pointerId, x: evento.clientX, y: evento.clientY
    };
  }

  acompanharArrasteDoReforco(evento) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== evento.pointerId) return;
    const { dialogo } = this.cartao;
    const { clientX, clientY } = evento;
    if (!arraste.copia) {
      if (Math.hypot(clientX - arraste.x, clientY - arraste.y) < 5) return;
      this.selecionarReforcoNaCidade(arraste.reforco);
      if (!this.reforcoSelecionadoNaCidade) return this.encerrarArrasteDoReforco();
      const icone = arraste.ficha.querySelector(".cidade-vaga-unidade");
      const { width, height } = icone.getBoundingClientRect();
      arraste.copia = icone.cloneNode(true);
      arraste.copia.setAttribute("class", "cidade-reforco-em-arraste");
      Object.assign(arraste.copia.style, { width: `${width}px`, height: `${height}px` });
      arraste.ficha.classList.add("cidade-reforco-origem");
      dialogo.append(arraste.copia);
      dialogo.setPointerCapture(evento.pointerId);
    }
    arraste.copia.style.left = `${clientX}px`;
    arraste.copia.style.top = `${clientY}px`;
    const alvo = this.alvoDoReforco(evento);
    if (alvo !== arraste.alvo) {
      arraste.alvo?.classList.remove("cidade-destino-sob-ponteiro");
      alvo?.classList.add("cidade-destino-sob-ponteiro");
      arraste.alvo = alvo;
    }
  }

  alvoDoReforco({ clientX, clientY }) {
    const alvo = document.elementFromPoint(clientX, clientY)?.closest("[data-destino-colocacao]");
    return alvo?.matches(".cidade-destino-valido, button:enabled") ? alvo : null;
  }

  soltarReforco(evento) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== evento.pointerId) return;
    const alvo = arraste.copia && this.alvoDoReforco(evento);
    this.encerrarArrasteDoReforco();
    if (alvo) this.colocarReforcoDaPlanta(arraste.reforco, alvo.dataset.destinoColocacao);
    else if (arraste.copia && this.cartao.destinosDosFortes.hidden) this.selecionarReforcoNaCidade(null);
  }

  encerrarArrasteDoReforco(ponteiro = this.arrasteDoReforco?.ponteiro) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== ponteiro) return;
    this.arrasteDoReforco = null;
    if (arraste.copia) this.ignorarCliqueDoArraste = true;
    arraste.copia?.remove();
    arraste.ficha.classList.remove("cidade-reforco-origem");
    arraste.alvo?.classList.remove("cidade-destino-sob-ponteiro");
    const { dialogo } = this.cartao;
    if (dialogo.hasPointerCapture(ponteiro)) dialogo.releasePointerCapture(ponteiro);
  }

  async confirmarEvolucoesOuObras() {
    const { dialogo, edificiosPorTipo, encerrarTurno } = this.cartao;
    const jogador = this.cidadeAberta?.jogador;
    const modo = this.modoCidade;
    const categoria = MODOS_DA_CIDADE[modo]?.categoria;
    if (!dialogo.open || !jogador?.ehHumano || jogador !== this.estado.jogadorAtual ||
        (categoria !== "evolucao" && categoria !== "construcao")) return;
    const tipos = [...this.tiposSelecionadosNaCompra];
    const { operarios = [], impedimento } = this.estado.avaliarSelecaoDeCompra(categoria, tipos);
    if (impedimento) return this.atualizarCidade();
    const voos = operarios.slice(0, tipos.length).flatMap(({ id }) => {
      const ficha = edificiosPorTipo.querySelector(`[data-operario-disponivel="${id}"]`);
      const partida = this.prepararVooDoOperario(ficha);
      return partida ? [{ id, partida }] : [];
    });
    this.tiposSelecionadosNaCompra.clear();
    for (const { id } of voos) this.operariosEmTransitoNaCidade.add(id);
    try {
      if (!this.estado.confirmarSelecaoDeCompra(jogador.id, categoria, tipos)) {
        for (const tipo of tipos) this.tiposSelecionadosNaCompra.add(tipo);
        return;
      }
      if (!encerrarTurno.hidden) encerrarTurno.focus({ preventScroll: true });
      if (voos.length) await Promise.all(voos.map(({ id, partida }) =>
        this.animarVooDoOperario(partida, `[data-operario-obra="${id}"]`)));
    } finally {
      for (const { id } of voos) this.operariosEmTransitoNaCidade.delete(id);
      if (dialogo.open) this.atualizarCidade();
    }
  }

  prepararVooDoOperario(ficha) {
    if (!ficha || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const origem = ficha.getBoundingClientRect();
    if (!origem.width) return;
    const copia = ficha.cloneNode(true);
    copia.removeAttribute("data-operario-disponivel");
    copia.removeAttribute("data-operario-obra");
    copia.setAttribute("class", "cidade-operario-ficha cidade-operario-em-voo");
    Object.assign(copia.style, {
      left: `${origem.left}px`, top: `${origem.top}px`, width: `${origem.width}px`, color: getComputedStyle(ficha).color
    });
    return { origem, copia };
  }

  async animarVooDoOperario({ origem, copia }, seletorDeChegada) {
    const { edificiosPorTipo, dialogo } = this.cartao;
    if (!dialogo.open || !edificiosPorTipo.querySelector(seletorDeChegada)) return;
    dialogo.appendChild(copia);
    const inicio = performance.now();
    try {
      await new Promise(concluir => {
        const quadro = agora => {
          const chegada = dialogo.open && edificiosPorTipo.querySelector(seletorDeChegada);
          if (!chegada) return concluir();
          const destino = chegada.getBoundingClientRect();
          const progresso = Math.min((agora - inicio) / 520, 1);
          const percorrido = 1 - (1 - progresso) ** 2;
          const arco = 4 * percorrido * (1 - percorrido);
          const x = (destino.left + (destino.width - origem.width) / 2 - origem.left) * percorrido;
          const y = (destino.top + (destino.height - origem.height) / 2 - origem.top) * percorrido - 15 * arco;
          const escala = 1 + (destino.width / origem.width - 1) * percorrido + .15 * arco;
          copia.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
          if (progresso < 1) requestAnimationFrame(quadro);
          else concluir();
        };
        requestAnimationFrame(quadro);
      });
    } finally {
      copia.remove();
    }
  }

  async concluirObraNaCidade(id) {
    const obra = this.estado.construcoes.find(c => c.id === id);
    if (!this.estado.obraEmAndamento(obra)) return;
    const { edificiosPorTipo, nome } = this.cartao;
    const operarioId = obra.operario?.id;
    const partida = operarioId && this.prepararVooDoOperario(edificiosPorTipo.querySelector(`[data-operario-obra="${operarioId}"]`));
    const seletorDeChegada = `[data-operario-disponivel="${operarioId}"]`;
    if (partida) this.operariosEmTransitoNaCidade.add(operarioId);
    try {
      if (!this.acaoDaCidade("concluirQuartel", id)) return;
      const jogador = this.estado.jogadorAtual;
      const tipo = obra.tipo || "infantaria";
      const nivel = this.estado[EDIFICIOS_DA_CIDADE[tipo].listarProntos](jogador.id).length;
      this.atualizarOrientacaoDaCidade(jogador, `${this.nomeDoEdificio(tipo, jogador, nivel)} · Nível ${nivel} concluído.`);
      const proximaAcao = edificiosPorTipo.querySelector("[data-concluir-obra]") ||
        edificiosPorTipo.querySelector("[data-colocar-reforco]");
      (proximaAcao || (this.cartao.encerrarTurno.hidden ? nome : this.cartao.encerrarTurno)).focus({ preventScroll: true });

      const predio = edificiosPorTipo.querySelector(`[data-tipo-edificio="${tipo}"]`);
      predio?.classList.add("cidade-obra-concluida");
      const animacoes = predio?.getAnimations?.({ subtree: true }) || [];
      Promise.allSettled(animacoes.map(animacao => animacao.finished)).then(() => predio?.classList.remove("cidade-obra-concluida"));
      if (partida) await this.animarVooDoOperario(partida, seletorDeChegada);
    } finally {
      if (partida) {
        this.operariosEmTransitoNaCidade.delete(operarioId);
        edificiosPorTipo.querySelector(seletorDeChegada)?.classList.remove("aguardando-operario");
      }
    }
  }

  escolherLocalDoForte(focarLocal) {
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador?.ehHumano || jogador !== this.estado.jogadorAtual || !this.cartao.dialogo.open) return;
    const [local] = this.estado.locaisParaConstruirForte();
    if (!local) return;
    this.cartao.dialogo.close();
    this.cidadeAberta = null;
    if (!this.escolhendoForte) this.estado.eventos.emit("forte:alternar-escolha");
    if (focarLocal) this.el.tabuleiro.querySelector(`.territorio[data-id="${local}"]`)?.focus();
  }

  alternarVagaDeTreino(tipo, id) {
    const vagas = this.vagasDeTreinoSelecionadas;
    const marcou = !vagas.delete(id);
    if (marcou) vagas.set(id, { tipo, id });
    this.atualizarCidade();
    if (marcou && vagas.has(id)) {
      this.destacarSelecaoNoFortalecimento(`[data-vaga-treino="${id}"]`);
    }
  }

  alternarTipoDaCompra(tipo) {
    const tipos = this.tiposSelecionadosNaCompra;
    const marcou = !tipos.delete(tipo);
    if (marcou) tipos.add(tipo);
    this.atualizarCidade();
    if (marcou && this.modoCidade === "evolucao" && tipos.has(tipo)) {
      this.destacarSelecaoNoFortalecimento(`[data-evoluir][data-tipo-evolucao="${tipo}"]`);
    }
  }

  destacarSelecaoNoFortalecimento(seletor) {
    const botao = this.cartao.edificiosPorTipo.querySelector(seletor);
    if (!botao) return;
    botao.classList.add("cidade-pulso-selecao");
    this.somDaPartida.marcarOpcaoDeFortalecimento();
  }

  cancelarSelecaoDaCompra() {
    const id = [...this.vagasDeTreinoSelecionadas.keys()].at(-1);
    const tipo = [...this.tiposSelecionadosNaCompra].at(-1);
    this.vagasDeTreinoSelecionadas.clear();
    this.tiposSelecionadosNaCompra.clear();
    this.atualizarCidade();
    const seletor = id ? `[data-vaga-treino="${id}"]` : `[data-evoluir][data-tipo-evolucao="${tipo}"], [data-construir-edificio="${tipo}"]`;
    this.cartao.edificiosPorTipo.querySelector(seletor)?.focus({ preventScroll: true });
  }

  confirmarRecrutamento() {
    const { dialogo, encerrarTurno } = this.cartao;
    const jogador = this.cidadeAberta?.jogador;
    if (!dialogo.open || !jogador?.ehHumano || jogador !== this.estado.jogadorAtual ||
        this.modoCidade !== "recrutamento") return;
    const vagas = [...this.vagasDeTreinoSelecionadas.values()];
    this.vagasDeTreinoSelecionadas.clear();
    if (!this.estado.recrutar(jogador.id, vagas)) {
      for (const vaga of vagas) this.vagasDeTreinoSelecionadas.set(vaga.id, vaga);
      this.atualizarCidade();
      return;
    }
    encerrarTurno.focus({ preventScroll: true });
  }

  atualizarConfirmacaoDaCompra() {
    const { acoesPlanta, totalCompra } = this.cartao;
    if (totalCompra.hidden) return "";
    const modo = this.modoCidade;
    const recrutando = modo === "recrutamento";
    const construindo = modo === "construcao";
    const selecao = recrutando ? [...this.vagasDeTreinoSelecionadas.values()] : [...this.tiposSelecionadosNaCompra];
    const avaliacao = selecao.length ? (recrutando ? this.estado.avaliarRecrutamento(selecao)
      : this.estado.avaliarSelecaoDeCompra(MODOS_DA_CIDADE[modo].categoria, selecao)) : null;
    const avisos = { recursos: "Saldo insuficiente para a seleção.", reserva: "A seleção excede a reserva da classe.",
      operarios: "Faltam operários na cidade para as obras marcadas.", indisponivel: "Há opções indisponíveis na seleção." };
    const orcamentoInsuficiente = construindo && avaliacao?.impedimento === "recursos";
    const avisoDaSelecao = orcamentoInsuficiente
      ? avisoDeRecursosEmFalta(this.estado.recursosQueFaltamParaConstruir(avaliacao.custo))
      : avisos[avaliacao?.impedimento] || "";
    totalCompra.toggleAttribute("data-orcamento-insuficiente", orcamentoInsuficiente);
    for (const botao of acoesPlanta.querySelectorAll("[data-modo-cidade]")) {
      const tipo = botao.dataset.modoCidade;
      const { rotulo, confirmar } = MODOS_DA_CIDADE[tipo];
      const ativo = tipo === modo;
      const confirma = ativo && selecao.length > 0;
      const aviso = confirma ? avisoDaSelecao : "";
      botao.toggleAttribute("data-confirmar-compra", confirma);
      if (confirma) {
        botao.removeAttribute("aria-pressed");
        botao.setAttribute("aria-label", confirmar);
      } else {
        botao.setAttribute("aria-pressed", String(ativo));
        botao.removeAttribute("aria-label");
      }
      botao.setAttribute("aria-disabled", String(Boolean(aviso)));
      if (aviso && construindo) botao.setAttribute("aria-describedby", "cidade-evolucao-requisito");
      else botao.removeAttribute("aria-describedby");
      botao.title = aviso || (confirma ? confirmar : "");
      const texto = confirma ? "Confirmar" : rotulo;
      const legenda = botao.querySelector("span");
      if (legenda.textContent !== texto) legenda.textContent = texto;
    }
    const { custoEmMadeira, custoEmOuro } = TD.Construcoes;
    const custo = avaliacao?.custo || (construindo ? { madeira: custoEmMadeira, ouro: custoEmOuro }
      : modo === "evolucao" ? TD.Combate.custoEvolucao : {});
    const recursos = { madeira: custo.madeira || 0, ouro: custo.ouro || 0, operario: construindo ? selecao.length || 1 : 0 };
    const rotulo = construindo && selecao.length ? `Total · ${selecao.length} ${selecao.length === 1 ? "obra" : "obras"}`
      : !avaliacao && (construindo || modo === "evolucao") ? "Por item" : "Total";
    const mensagem = `<span>${rotulo}</span>${iconesDoCusto(recursos, { exibirZeros: true })}`;
    if (totalCompra.innerHTML !== mensagem) totalCompra.innerHTML = mensagem;
    return avisoDaSelecao;
  }

  destinosDisponiveis(jogadorId) {
    const tipos = ["operarios", ...Object.keys(EDIFICIOS_DA_CIDADE)];
    return new Set(tipos.flatMap(classe => {
      if (classe === "operarios") return this.estado.locaisParaColocarOperario();
      const edificio = EDIFICIOS_DA_CIDADE[classe];
      return this.estado[edificio.listarProntos](jogadorId).flatMap(id => this.estado[`locaisParaColocar${edificio.classe}`](id));
    }));
  }

  atualizarDestinosDaColocacao(cidade, jogador, vez) {
    const { ficha, colocarNaCapital, destinosDosFortes } = this.cartao;
    const colocando = vez && this.estado.fase === "colocar-em-jogo" && this.cidadeAberta.acao !== "obras";
    if (colocando) ficha.dataset.destinoColocacao = cidade.territorio;
    else delete ficha.dataset.destinoColocacao;
    const fortes = colocando ? this.estado.fortesDoJogador(jogador.id) : [];
    destinosDosFortes.hidden = colocarNaCapital.hidden = !fortes.length;
    const conteudo = fortes.map(forte => this.destinoDoForteNaCidade(forte)).join("");
    if (conteudo !== this.destinosDosFortesAnteriores) {
      destinosDosFortes.innerHTML = conteudo;
      this.destinosDosFortesAnteriores = conteudo;
    }
    this.selecionarReforcoNaCidade(colocando ? this.reforcoSelecionadoNaCidade : null);
  }

  destinoDoForteNaCidade(forte) {
    const territorio = this.estado.tabuleiro.obter(forte.territorioId);
    const terreno = TD.aparenciaDoTerritorio(this.estado, territorio);
    const vertices = TD.Hex.vertices(0, 0, 44).map(({ x, y }) => `${x},${y}`).join(" ");
    const icone = terreno.icone ? `<use href="#${terreno.icone}" x="-24" y="-26" width="48" height="48"/>` : "";
    return `<button type="button" class="cidade-destino-forte" data-destino-colocacao="${territorio.id}" disabled>
        <svg viewBox="-46 -42 92 84" aria-hidden="true">
          <polygon points="${vertices}" fill="${terreno.cor}"/>
          ${icone}
          <use href="#ic-forte" class="cidade-destino-marcador" x="4" y="-4" width="29" height="29"/>
        </svg>
        <strong>Forte</strong><span>${terreno.curto} · ${territorio.id}</span>
        ${forte.operario ? "<small>Em construção</small>" : ""}
      </button>`;
  }

  atualizarCidade() {
    if (!this.cidadeAberta) return;
    const { cidade, jogador } = this.cidadeAberta;
    const cartao = jogador === this.jogadorHumano ? this.cartao : this.cartaoAdversario;
    cartao.dialogo.dataset.vila = jogador.faccao;
    this.atualizarTropasNaCidade(cartao.tropas, cidade.territorio);
    if (jogador !== this.jogadorHumano) {
      this.atualizarCidadeAdversaria(cidade, jogador);
      return;
    }
    const faccao = this._faccao(cidade.faccao);
    const operariosNaCidade = this.estado.operariosEm(cidade.territorio).filter(o => o.jogadorId === jogador.id);
    const vez = this.estado.jogadorAtual === jogador;
    this.cartao.dialogo.style.setProperty("--cor-cidade", jogador.cor);
    this.cartao.nome.textContent = cidade.nome;
    this.cartao.faccao.textContent = faccao?.nome || jogador.nome;
    this.cartao.madeira.textContent = jogador.recursos.madeira;
    this.cartao.ouro.textContent = jogador.recursos.ouro;
    const marcada = this.estado.cidadesMarcadas.has(cidade.id);
    const ocupada = this.estado.cidadeOcupada(cidade);
    this.cartao.ocupacaoStatus.hidden = !marcada && !ocupada;
    this.cartao.ocupacaoStatus.textContent = ocupada
      ? (marcada ? "Cidade ocupada · já possui marca permanente" : "Cidade ocupada por tropas adversárias")
      : "Marca permanente de ocupação";
    this.atualizarModosDaCidade(vez);
    this.atualizarEdificios(cidade, jogador, vez, operariosNaCidade);
    const avisoDaSelecao = this.atualizarConfirmacaoDaCompra();
    this.atualizarDestinosDaColocacao(cidade, jogador, vez);
    this.atualizarOrientacaoDaCidade(jogador, avisoDaSelecao);
  }

  atualizarTropasNaCidade(lista, territorioId) {
    const unidades = this.estado.unidadesDeCombate.filter(unidade => unidade.territorioId === territorioId);
    const fichas = unidades.map(unidade => {
      const dono = this.estado.jogadores.find(jogador => jogador.id === unidade.jogadorId);
      const { nivel } = this.estado.perfilUnidade(unidade.tipo, dono.id);
      const rotulo = `${this.estado.rotuloDaTropa(unidade, nivel)} · ${this.nomeDoJogador(dono.id)}`;
      return `<li title="${rotulo}" style="color: ${dono.cor}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(unidade.tipo, nivel)}"/></svg>
        <span class="somente-leitor">${rotulo}</span>
      </li>`;
    }).join("");
    lista.hidden = !unidades.length;
    lista.innerHTML = fichas;
  }

  atualizarCidadeAdversaria(cidade, jogador) {
    const { dialogo, cidade: nomeDaCidade, faccao, dados, cartas, edificios } = this.cartaoAdversario;
    dialogo.style.setProperty("--cor-cidade", jogador.cor);
    nomeDaCidade.textContent = cidade.nome;
    const humano = this.jogadorHumano;
    const aliado = this.estado.porEquipes && this.estado.saoAliados(humano.id, jogador.id);
    faccao.textContent = this.nomeDoJogador(jogador.id) + (aliado ? " · Aliada" : "");
    dados.innerHTML = this.resumoDoJogador(jogador);
    const partilha = document.getElementById("cidade-partilha");
    partilha.hidden = !aliado || this.estado.fase === "fim" ||
      this.estado.jogadoresEliminados.has(humano.id) || this.estado.jogadoresEliminados.has(jogador.id);
    if (!partilha.hidden) {
      document.getElementById("acoes-partilha").innerHTML = ["ouro", "madeira"].map(recurso =>
        `<span><button class="btn-avancar" type="button" data-partilha="pedir" data-recurso="${recurso}">Pedir 1 ${recurso}</button>
        <button class="btn-avancar" type="button" data-partilha="ceder" data-recurso="${recurso}"${humano.recursos[recurso] ? "" : " disabled"}>Ceder 1 ${recurso}</button></span>`).join("");
    }
    this.atualizarCartasUnidades(cartas, jogador);
    const capital = this.retratoDoEdificio("operarios", cidade.nome, this.arteDoEdificio("operarios", jogador));
    const construcoes = Object.entries(EDIFICIOS_DA_CIDADE).map(([tipo, { icone, listarProntos }]) => {
      const nivel = this.estado[listarProntos](jogador.id).length;
      const obras = this.estado.construcoesDoJogador(jogador.id, tipo).filter(obra => this.estado.obraEmAndamento(obra)).length;
      if (!nivel && !obras) return "";
      const situacao = nivel ? `Nível ${nivel}${obras ? ` · ${obras} em construção` : ""}` : "Em construção";
      const arte = this.arteDoEdificio(tipo, jogador, nivel, nivel ? icone : "obra", obras);
      return this.retratoDoEdificio(tipo, this.nomeDoEdificio(tipo, jogador, nivel), arte, situacao, nivel > 0);
    }).join("");
    edificios.innerHTML = capital + construcoes;
  }

  retratoDoEdificio(tipo, nome, arte, situacao = "", militarConcluido = false) {
    return `<li class="cidade-predio" data-tipo-edificio="${tipo}">
      ${this.figuraDoEdificio(arte, militarConcluido)}
      <strong>${nome}</strong>${situacao ? `<small>${situacao}</small>` : ""}
    </li>`;
  }

  figuraDoEdificio(arte, militarConcluido) {
    const classe = militarConcluido ? " cidade-predio-imagem-militar" : "";
    const enquadramento = militarConcluido ? "12 0 96 72" : "0 0 120 72";
    return `<svg class="cidade-predio-imagem${classe}" viewBox="${enquadramento}" aria-hidden="true">${arte}</svg>`;
  }

  clareiraDaCidade(tipo) {
    const placas = {
      distancia: '<circle cx="47" cy="25" r="9" fill="#af3923" stroke="#fff3cf" stroke-width="2"/><circle cx="47" cy="25" r="5" fill="none" stroke="#fff3cf" stroke-width="2"/><circle cx="47" cy="25" r="2"/>',
      voadora: '<path d="M38 35l5-7Q42 16 58 15L55 22l-5 2 4 1q-4 5-10 4l-5 7Z"/>',
      forte: '<path d="M39 19l8-3 8 1v8q0 6-8 10-8-3-8-9Z" fill="var(--cor-escudo, #215998)" stroke="#ffd36b" stroke-width="2"/>'
    };
    return `<svg class="clareira-cidade" viewBox="0 0 150 100" aria-hidden="true" fill="#fff3cf">
      <image href="assets/construcoes/azul-clareira.webp" width="150" height="100"/>
      ${placas[tipo]}
      <g class="marca-clareira"><circle cx="75" cy="68" r="13" fill="#533117" stroke="#ffcd59" stroke-width="2"/>
      <path d="M68 68h14m-7-7v14" stroke="#ffe69a" stroke-width="3" stroke-linecap="round"/></g>
    </svg>`;
  }

  arteDoEdificio(tipo, jogador, nivel, icone, obras) {
    const arquivo = tipo === "operarios" ? TD.arquivoDeArteDaCidade(jogador.faccao)
      : nivel ? `assets/construcoes/${jogador.faccao}-${tipo}-${nivel}.webp` : null;
    const arte = arquivo
      ? `<image href="${arquivo}" width="120" height="72"/>`
      : `<use href="#ic-edificio-${icone}"/>`;
    // O recorte militar começa em x=12 e mantém o eixo do prédio em x=60.
    return nivel && obras ? `${arte}<use href="#ic-edificio-andaime" x="12" y="15" width="96" height="57.6"/>` : arte;
  }

  nomeDoEdificio(tipo, jogador, nivel = 0) {
    if (tipo === "distancia" && jogador.faccao === "azul" && nivel >= 2) return "Santuário Arcano";
    const { nomes } = EDIFICIOS_DA_CIDADE[tipo];
    return nomes[jogador.faccao] || nomes.azul;
  }

  atualizarEdificios(cidade, jogador, vez, operariosNaCidade) {
    const { edificiosPorTipo } = this.cartao;
    const foco = document.activeElement;
    const tipoEmFoco = foco?.closest("[data-tipo-edificio]")?.dataset.tipoEdificio;
    const vagaEmFoco = foco?.dataset.vagaTreino;
    const { estado } = this;
    const compra = vez && estado.fase === "compra";
    const colocacao = vez && estado.fase === "colocar-em-jogo" && this.cidadeAberta.acao !== "obras";
    const obras = estado.construcoesDoJogador(jogador.id).filter(obra => estado.obraEmAndamento(obra));
    const tiposEmJogo = new Set(estado.unidadesDeCombate.filter(unidade => unidade.jogadorId === jogador.id && !unidade.armado)
      .map(unidade => unidade.tipo));
    const edificios = [{
      tipo: "operarios", nome: cidade.nome, nivel: 1, obras: [],
      operariosLocais: operariosNaCidade,
      treinos: [{
        id: "operarios", treino: estado.operariosEmTreino.get(jogador.id),
        disponivel: vez && estado.podeTreinarOperario(), colocavel: colocacao && this.locaisDoReforcoNaCidade("operarios").length > 0
      }]
    }];
    for (const [tipo, { icone, listarProntos, classe }] of Object.entries(EDIFICIOS_DA_CIDADE)) {
      const concluidos = estado[listarProntos](jogador.id);
      const emObra = obras.filter(obra => (obra.tipo || "infantaria") === tipo);
      if (compra || concluidos.length || emObra.length) edificios.push({
        tipo, nome: this.nomeDoEdificio(tipo, jogador, concluidos.length), icone, nivel: concluidos.length, obras: emObra,
        possuiClasse: concluidos.length > 0 || tiposEmJogo.has(tipo),
        treinos: concluidos.map(id => ({
          id, treino: estado[`${tipo}EmTreino`].get(id),
          disponivel: vez && estado[`podeTreinar${classe}`](id), colocavel: colocacao && this.locaisDoReforcoNaCidade(tipo, id).length > 0
        }))
      });
    }
    for (const { tipo, id } of this.vagasDeTreinoSelecionadas.values()) {
      if (!edificios.some(edificio => edificio.tipo === tipo && edificio.treinos.some(vaga => vaga.id === id && vaga.disponivel))) {
        this.vagasDeTreinoSelecionadas.delete(id);
      }
    }
    const planta = edificios.map(edificio => this.predioNaCidade(edificio, jogador)).join("");
    if (planta !== this.plantaDaCidadeAnterior) {
      this.plantaDaCidadeAnterior = planta;
      edificiosPorTipo.innerHTML = planta;
      const vaga = vagaEmFoco && edificiosPorTipo.querySelector(`[data-vaga-treino="${vagaEmFoco}"]`);
      const reforco = foco?.dataset.colocarReforco && (edificiosPorTipo.querySelector(`[data-colocar-reforco][data-tipo-vaga="${tipoEmFoco}"]`) ||
        edificiosPorTipo.querySelector("[data-colocar-reforco]"));
      const predio = tipoEmFoco && edificiosPorTipo.querySelector(
        `[data-tipo-edificio="${tipoEmFoco}"] button.cidade-predio-visual`);
      const consulta = foco?.dataset.consultaEvolucao && edificiosPorTipo.querySelector(`[data-consulta-evolucao="${foco.dataset.consultaEvolucao}"]`);
      const seta = foco?.dataset.tipoEvolucao && edificiosPorTipo.querySelector(`[data-tipo-evolucao="${foco.dataset.tipoEvolucao}"]`);
      (consulta || seta || vaga || reforco || predio)?.focus({ preventScroll: true });
    }
  }

  predioNaCidade({ tipo, nome, icone, nivel, obras, treinos, operariosLocais = [], possuiClasse = false }, jogador) {
    const nivelDaTropa = tipo === "operarios" ? null : this.estado.perfilUnidade(tipo, jogador.id).nivel;
    const vagas = treinos.map((vaga, indice) => this.vagaNaCidade(tipo, vaga, indice, nivelDaTropa));
    const vazio = !nivel && !obras.length;
    const evolucao = possuiClasse && this.modoCidade === "evolucao";
    const concluir = this.cidadeAberta.acao !== "reforcos" && obras.find(obra => this.estado.podeConcluirQuartel(obra.id));
    const acao = vazio ? `Construir ${nome}` : `Ampliar ${nome}`;
    const emConstrucao = tipo !== "operarios" && this.modoCidade === "construcao";
    const construivel = emConstrucao && this.estado[EDIFICIOS_DA_CIDADE[tipo].podeConstruir]();
    const consultarConstrucao = emConstrucao && !construivel && this.estado.podeConsultarCustoDeConstrucao();
    const mostrarLote = construivel || consultarConstrucao;
    const nivelDoPredio = tipo !== "operarios" && nivel ? `Nível ${nivel}` : "";
    const rotulo = concluir ? `Concluir ${this.nomeDoEdificio(tipo, jogador, nivel + 1)} · nível ${nivel + 1}`
      : consultarConstrucao ? `Consultar requisitos · ${acao}` : acao;
    const bloqueio = consultarConstrucao ? ' data-construcao-bloqueada aria-controls="cidade-evolucao-requisito"' : "";
    const selecionada = construivel && this.tiposSelecionadosNaCompra.has(tipo);
    const marcada = construivel ? ` aria-pressed="${selecionada}"` : "";
    const atributos = concluir ? `data-concluir-obra="${concluir.id}"` : `data-construir-edificio="${tipo}"${bloqueio}${marcada}`;
    const consulta = !this.modoCidade && !["compra", "colocar-em-jogo"].includes(this.estado.fase);
    const legenda = [nivelDoPredio, obras.length && (!nivel || consulta) && "Em construção"].filter(Boolean).join(" · ");
    const fila = consulta ? treinos.filter(vaga => vaga.treino) : [];
    const prontos = fila.filter(vaga => vaga.treino.turnoDisponivel <= this.estado.turno).length;
    const producao = fila.length ? [
      this.nomeDaFichaDeTreino(tipo),
      fila.length > prontos && `Em treino: ${fila.length - prontos}`,
      prontos && `Para colocar: ${prontos}`
    ].filter(Boolean).map(texto => `<small class="cidade-producao">${texto}</small>`).join("") : "";
    const identificacao = !this.modoCidade && !vazio ? `<div class="cidade-identificacao-predio">
      <strong>${nome}</strong>${legenda ? `<small>${legenda}</small>` : ""}${producao}
    </div>` : "";
    const estrutura = nivel ? icone : obras.length ? "obra" : "lote";
    const arte = this.arteDoEdificio(tipo, jogador, nivel, estrutura, obras.length);
    const visto = selecionada ? `<span class="cidade-lote-marcado" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 3 3 7-7"/></svg>
      </span>` : "";
    const operariosVisiveis = operariosLocais.filter(o => !this.estado.cartasFase.armados.has(o.id));
    const fichas = tipo === "operarios" ? `<div class="cidade-operarios-disponiveis" role="img"
      aria-label="${operariosVisiveis.length} ${operariosVisiveis.length === 1 ? "operário na cidade" : "operários na cidade"}">
      ${operariosVisiveis.map(o => `<svg class="cidade-operario-ficha${this.operariosEmTransitoNaCidade.has(o.id) ? " aguardando-operario" : ""}" data-operario-disponivel="${o.id}"
        viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-operario"/></svg>`).join("")}
      </div>` : "";
    const operariosDaObra = obras.length ? `<span class="cidade-operarios-em-obra" aria-hidden="true">${obras.filter(obra => obra.operario).map(({ operario }) =>
      `<svg class="cidade-operario-ficha${this.operariosEmTransitoNaCidade.has(operario.id) ? " aguardando-operario" : ""}"
        data-operario-obra="${operario.id}" viewBox="0 0 40 40"><use href="#ic-operario"/></svg>`).join("")}</span>` : "";
    let controles = "";
    if (mostrarLote) {
      controles = `<span class="cidade-lote-rotulo" aria-hidden="true">${acao}</span>`;
    } else if (this.modoCidade === "recrutamento" && !vazio) {
      const { custoEmOuro, custoEmMadeira } = tipo === "operarios" ? TD.Operarios : TD[EDIFICIOS_DA_CIDADE[tipo].classe];
      const custo = iconesDoCusto({ ouro: custoEmOuro, madeira: custoEmMadeira });
      controles = `<div class="cidade-custo-recrutar"><span class="somente-leitor">Custo do treino · ${this.nomeDaFichaDeTreino(tipo)}</span>${custo}</div>`;
    }
    const reservado = vazio && !mostrarLote && !evolucao;
    const classe = reservado ? " lote-reservado" : vazio ? " lote-em-potencial" : "";
    const figura = vazio && mostrarLote
      ? this.clareiraDaCidade(tipo) : this.figuraDoEdificio(arte, tipo !== "operarios" && nivel > 0);
    const imagem = `${figura}${operariosDaObra}${visto}`;
    const visual = concluir || mostrarLote
      ? `<button class="cidade-predio-visual" type="button" ${atributos} title="${rotulo}" aria-label="${rotulo}">${imagem}</button>`
      : `<div class="cidade-predio-visual">${imagem}</div>`;
    return `<div class="cidade-predio${classe}" data-tipo-edificio="${tipo}"${reservado ? " inert" : ""}>
      ${fichas}
      ${evolucao ? this.cartaoDaEvolucao(tipo, jogador, imagem) : visual}
      ${identificacao}
      <div class="cidade-predio-vagas" role="group" aria-label="Vagas de treino · ${nome}">${vagas.join("")}</div>
      <div class="cidade-linha-treino">${controles}</div>
    </div>`;
  }

  vagaNaCidade(tipo, { id, treino, disponivel, colocavel }, indice, nivelDaTropa) {
    const ordem = `Vaga ${indice + 1}`;
    const simbolo = tipo === "operarios" ? "operario" : tipo;
    const icone = TD.iconeDaMiniatura(simbolo, treino ? nivelDaTropa : null);
    const ficha = `<svg class="cidade-vaga-unidade" viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>`;
    if (!treino) {
      const rotulo = `${ordem} livre`;
      const selecionada = this.vagasDeTreinoSelecionadas.has(id);
      const acao = `${ordem} · Selecionar ${this.nomeDaFichaDeTreino(tipo)}`;
      const visto = selecionada ? `<span class="cidade-vaga-progresso cidade-vaga-marcada" aria-hidden="true">${this.simboloDoProgresso("pronto")}</span>` : "";
      return this.modoCidade === "recrutamento" && disponivel ? `<button type="button" class="cidade-vaga" data-estado="livre" data-vaga-treino="${id}"
        data-tipo-vaga="${tipo}" title="${acao}" aria-label="${acao}" aria-pressed="${selecionada}">${ficha}${visto}</button>`
        : `<span class="cidade-vaga" data-estado="livre" title="${rotulo}">${ficha}</span>`;
    }
    const pronto = treino.turnoDisponivel <= this.estado.turno;
    const estado = pronto ? "pronta" : "em-treino";
    const rotulo = pronto ? `${ordem} com reforço pronto` : `${ordem} em treino até o turno ${treino.turnoDisponivel}`;
    const icones = `${ficha}<span class="cidade-vaga-progresso" aria-hidden="true">${this.simboloDoProgresso(pronto && colocavel ? "pronto" : "treino")}</span>`;
    const acao = `Colocar ${this.nomeDaFichaDeTreino(tipo)} · ${ordem}`;
    return colocavel ? `<button type="button" class="cidade-vaga" data-estado="${estado}" data-colocar-reforco="${id}"
        data-tipo-vaga="${tipo}" title="${acao}" aria-label="${acao}">${icones}</button>`
      : `<span class="cidade-vaga" data-estado="${estado}" title="${rotulo}">${icones}</span>`;
  }

  nomeDaFichaDeTreino(tipo) {
    return tipo === "operarios" ? "operário" : TD.Combate.nomeDaUnidade(tipo).toLowerCase();
  }

  simboloDoProgresso(tipo) {
    return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${SIMBOLOS_DE_PROGRESSO[tipo]}</svg>`;
  }

  configurarGestosDaPlanta() {
    const { vistaPlanta, dialogo } = this.cartao;
    const ponteiros = new Map();
    let referencia;
    let ignorarClique = false;
    const ativa = () => vistaPlanta.hasAttribute("data-zoom-ativo");
    const posicao = e => ({ x: e.clientX, y: e.clientY });
    const medir = () => {
      const [primeiro, segundo] = ponteiros.values();
      if (!segundo) return primeiro;
      return {
        x: (primeiro.x + segundo.x) / 2,
        distancia: Math.max(1, Math.hypot(primeiro.x - segundo.x, primeiro.y - segundo.y))
      };
    };
    const iniciarArraste = () => {
      ignorarClique = true;
      vistaPlanta.setAttribute("data-arrastando", "");
      for (const id of ponteiros.keys()) vistaPlanta.setPointerCapture(id);
    };
    const encerrar = e => {
      if (!ponteiros.delete(e.pointerId)) return;
      referencia = medir();
      if (!ponteiros.size) vistaPlanta.removeAttribute("data-arrastando");
    };
    vistaPlanta.addEventListener("wheel", e => {
      if (!ativa() || !e.deltaY) return;
      e.preventDefault();
      this.atualizarZoomDaCidade(this.zoomDaCidade - Math.sign(e.deltaY) * 10, e.clientX);
    }, { passive: false });
    vistaPlanta.addEventListener("keydown", e => {
      if (!ativa() || !["+", "-", "0"].includes(e.key)) return;
      e.preventDefault();
      this.atualizarZoomDaCidade(e.key === "0" ? 100 : this.zoomDaCidade + (e.key === "+" ? 10 : -10));
    });
    vistaPlanta.addEventListener("pointerdown", e => {
      if (!ativa() || e.button !== 0 || ponteiros.size === 2 || (ponteiros.size && e.pointerType !== "touch")) return;
      if (!ponteiros.size) ignorarClique = false;
      ponteiros.set(e.pointerId, posicao(e));
      referencia = medir();
      if (ponteiros.size === 2) iniciarArraste();
    });
    vistaPlanta.addEventListener("pointermove", e => {
      if (!ativa() || !ponteiros.has(e.pointerId)) return;
      ponteiros.set(e.pointerId, posicao(e));
      const atual = medir();
      const deslocamento = referencia.x - atual.x;
      if (ponteiros.size === 2) {
        this.atualizarZoomDaCidade(this.zoomDaCidade * atual.distancia / referencia.distancia, referencia.x, deslocamento);
      } else {
        if (!vistaPlanta.hasAttribute("data-ampliada")) return;
        if (!ignorarClique && Math.abs(deslocamento) < 5) return;
        if (!ignorarClique) iniciarArraste();
        vistaPlanta.scrollLeft += deslocamento;
      }
      referencia = atual;
    });
    for (const evento of ["pointerup", "pointercancel"]) vistaPlanta.addEventListener(evento, encerrar);
    vistaPlanta.addEventListener("lostpointercapture", e => {
      if (e.target === vistaPlanta) encerrar(e);
    });
    vistaPlanta.addEventListener("pointerleave", e => {
      if (!vistaPlanta.hasPointerCapture(e.pointerId)) encerrar(e);
    });
    vistaPlanta.addEventListener("click", e => {
      if (!ignorarClique || e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
      ignorarClique = false;
    }, true);
    dialogo.addEventListener("close", () => {
      ponteiros.clear();
      vistaPlanta.removeAttribute("data-arrastando");
    });
    window.addEventListener("resize", () => {
      if (dialogo.open && vistaPlanta.style.blockSize) this.reservarAlturaDaPlantaAmpliada();
    });
  }

  reservarAlturaDaPlantaAmpliada() {
    const { vistaPlanta } = this.cartao;
    const ampliada = vistaPlanta.hasAttribute("data-ampliada");
    const { scrollLeft, scrollTop } = vistaPlanta;
    vistaPlanta.removeAttribute("data-ampliada");
    vistaPlanta.style.removeProperty("block-size");
    vistaPlanta.style.blockSize = `${vistaPlanta.getBoundingClientRect().height}px`;
    if (ampliada) {
      vistaPlanta.setAttribute("data-ampliada", "");
      vistaPlanta.scrollTo(scrollLeft, scrollTop);
    }
  }

  atualizarZoomDaCidade(nivel = this.zoomDaCidade, x, deslocamento = 0) {
    const { vistaPlanta, dialogo } = this.cartao;
    const anterior = Number(vistaPlanta.style.getPropertyValue("--zoom-cidade")) || 1;
    this.zoomDaCidade = Math.max(100, Math.min(130, nivel));
    const escala = vistaPlanta.hasAttribute("data-zoom-ativo") ? this.zoomDaCidade / 100 : 1;
    const manterAltura = escala > 1 && dialogo.classList.contains("cidade-em-fortalecimento");
    if (manterAltura && !vistaPlanta.style.blockSize) this.reservarAlturaDaPlantaAmpliada();
    else if (!manterAltura) vistaPlanta.style.removeProperty("block-size");
    if (escala === anterior && !deslocamento) return;
    const ancora = x === undefined ? vistaPlanta.clientWidth / 2 : x - vistaPlanta.getBoundingClientRect().left;
    const posicao = (vistaPlanta.scrollLeft + ancora) * escala / anterior - ancora + deslocamento;
    vistaPlanta.toggleAttribute("data-ampliada", escala > 1);
    vistaPlanta.style.setProperty("--zoom-cidade", escala > 1 ? escala : "");
    vistaPlanta.scrollLeft = posicao;
  }

  atualizarModosDaCidade(vez) {
    const { dialogo, painelConstruir, construirForte, painelEvoluir, totalCompra,
      modoRecrutamento, acoesPlanta, encerrarTurno, edificiosPorTipo, orientacao, vistaPlanta } = this.cartao;
    const { estado } = this;
    const compra = vez && estado.fase === "compra";
    const compraConfirmada = compra && Boolean(estado.opcaoCompraAtual);
    const continuarObras = compra && estado.opcaoCompraAtual === "construcao";
    const escolhendoCompra = compra && !compraConfirmada;
    const podeConstruir = escolhendoCompra || continuarObras;
    const colocacao = vez && estado.fase === "colocar-em-jogo";
    const { acao, jogador } = this.cidadeAberta;
    const colocandoReforcos = colocacao && acao !== "obras" && this.destinosDisponiveis(jogador.id).size > 0;
    const concluindoObras = colocacao && acao !== "reforcos" && estado.obrasDaCidadeParaConcluir().length > 0;
    const forte = podeConstruir && estado.locaisParaConstruirForte().length > 0;
    const consultarCusto = podeConstruir && estado.podeConsultarCustoDeConstrucao();
    const consultarForte = consultarCusto && estado.operariosAptosParaForte().length > 0;
    if (continuarObras) this.modoCidade = "construcao";
    else if (!escolhendoCompra) this.modoCidade = null;
    const construindo = this.modoCidade === "construcao";
    const evoluindo = this.modoCidade === "evolucao";
    const recrutando = this.modoCidade === "recrutamento";
    if (!recrutando) this.vagasDeTreinoSelecionadas.clear();
    if (!construindo && !evoluindo) this.tiposSelecionadosNaCompra.clear();
    if (!evoluindo) this.evolucaoConsultada = null;

    painelConstruir.hidden = !escolhendoCompra && !(continuarObras && this.tiposSelecionadosNaCompra.size);
    painelEvoluir.hidden = !escolhendoCompra;
    modoRecrutamento.hidden = !escolhendoCompra;
    const colocacaoFinalizada = colocacao && !estado.obrasDaCidadeParaConcluir().length &&
      !estado.fortesParaConcluir().length && !this.destinosDisponiveis(jogador.id).size;
    acoesPlanta.hidden = !compra && !colocacaoFinalizada;
    encerrarTurno.hidden = !colocacaoFinalizada && !(compraConfirmada && painelConstruir.hidden);
    encerrarTurno.setAttribute("aria-label", colocacao ? "Passar — Encerrar Colocar em Jogo" : "Passar — Encerrar Fortalecimento");
    acoesPlanta.classList.toggle("continuar-obras", continuarObras);
    dialogo.classList.toggle("cidade-em-fortalecimento", compra);
    if (construindo && !construirForte.querySelector(".clareira-cidade")) {
      construirForte.insertAdjacentHTML("afterbegin", this.clareiraDaCidade("forte"));
    }
    totalCompra.hidden = !escolhendoCompra && !construindo;
    orientacao.hidden = !compra && !colocacao;
    construirForte.hidden = !construindo || (!forte && !consultarForte);
    construirForte.toggleAttribute("data-construcao-bloqueada", consultarForte);
    edificiosPorTipo.classList.toggle("cidade-em-compra", compra);
    edificiosPorTipo.classList.toggle("construcao-ativa", construindo);
    edificiosPorTipo.classList.toggle("recrutamento-ativo", recrutando);
    edificiosPorTipo.classList.toggle("colocacao-ativa", colocandoReforcos);
    edificiosPorTipo.classList.toggle("obras-ativas", concluindoObras);
    const consultando = !this.modoCidade && !colocandoReforcos && !concluindoObras;
    vistaPlanta.toggleAttribute("data-zoom-ativo", consultando);
    if (consultando) vistaPlanta.tabIndex = 0;
    else vistaPlanta.removeAttribute("tabindex");
    this.atualizarZoomDaCidade();
  }

  mostrarImpedimentoDaConstrucao(tipo) {
    const { estado } = this;
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador || jogador !== estado.jogadorAtual || this.modoCidade !== "construcao") return;
    const motivo = tipo && estado.impedimentoParaConstruirEdificio(tipo);
    const avisos = [avisoDeRecursosEmFalta(estado.recursosQueFaltamParaConstruir())];
    if (motivo === "limite") avisos.push("Limite de construções desta classe atingido.");
    if (motivo === "operario") avisos.push("É preciso ter um operário disponível na cidade.");
    this.atualizarOrientacaoDaCidade(jogador, avisos.filter(Boolean).join(" "));
    this.cartao.requisitoEvolucao.scrollIntoView({ block: "nearest" });
  }

  atualizarOrientacaoDaCidade(jogador, aviso = "") {
    const { edificiosPorTipo, construirForte, destinosDosFortes, requisitoEvolucao } = this.cartao;
    const controles = [...edificiosPorTipo.querySelectorAll("[data-consulta-evolucao]")];
    const selecionado = controles.find(botao => botao.dataset.consultaEvolucao === this.evolucaoConsultada);
    if (!selecionado) this.evolucaoConsultada = null;
    for (const botao of controles) botao.setAttribute("aria-expanded", String(botao === selecionado));
    const semObras = this.modoCidade === "construcao" && construirForte.hidden &&
      !edificiosPorTipo.querySelector("[data-construir-edificio]");
    const colocacao = edificiosPorTipo.querySelector("[data-colocar-reforco]") && (destinosDosFortes.hidden
      ? "Arraste ou clique numa ficha para colocá-la na cidade."
      : "Arraste a ficha até a cidade ou um forte. Você também pode selecionar a ficha e escolher o destino.");
    const obras = edificiosPorTipo.querySelector("[data-concluir-obra]") && "Clique nas obras destacadas para concluí-las.";
    const acao = this.cidadeAberta.acao;
    const mensagemDeFim = acao === "obras" ? "Nenhuma obra disponível para finalizar."
      : acao === "reforcos" ? "Nenhuma unidade disponível para colocar." : "";
    const orientacao = semObras ? "Nenhuma obra disponível neste Fortalecimento."
      : [obras, colocacao].filter(Boolean).join(" ") || MODOS_DA_CIDADE[this.modoCidade]?.orientacao ||
        (this.estado.fase === "colocar-em-jogo" ? mensagemDeFim : "");
    const confirmacao = !this.cartao.encerrarTurno.hidden && this.estado.fase === "compra" &&
      CONFIRMACOES_DA_COMPRA[this.estado.opcaoCompraAtual];
    const mensagem = aviso || confirmacao || (selecionado
      ? selecionado.dataset.descricao || this.requisitosDaEvolucao(selecionado.dataset.tipoEvolucao, jogador)
      : orientacao);
    if (requisitoEvolucao.textContent !== mensagem) {
      requisitoEvolucao.textContent = mensagem;
      requisitoEvolucao.scrollTop = 0;
    }
  }

  cartaoDaEvolucao(tipo, jogador, imagem) {
    const perfil = this.estado.perfilUnidade(tipo, jogador.id);
    const { unidade, classe } = EDIFICIOS_DA_CIDADE[tipo];
    const disponivel = this.estado[`podeEvoluir${classe}`]();
    const marcada = disponivel && this.tiposSelecionadosNaCompra.has(tipo);
    const nivel = marcada ? perfil.nivel + 1 : perfil.nivel;
    const exibido = marcada ? this._faccao(jogador.faccao)[`niveis${classe}`][perfil.nivel] : perfil;
    const habilidade = this.habilidadeDaUnidade(exibido);
    const selos = (habilidade ? this.seloDeHabilidade(`evolucao-${tipo}-habilidade`, habilidade, { naCidade: true }) : "") +
      this.seloDeVitoria(`evolucao-${tipo}-vitoria`, exibido.pontosVitoria, true);
    const rotulo = disponivel ? `Evoluir ${unidade.toLowerCase()} para o nível ${perfil.nivel + 1}` : `Ver requisitos de evolução de ${unidade.toLowerCase()}`;
    const acao = disponivel ? `data-evoluir aria-pressed="${marcada}"`
      : `data-consulta-evolucao="${tipo}" aria-controls="cidade-evolucao-requisito" aria-expanded="false"`;
    const progresso = marcada ? "pronto" : disponivel ? "evoluir" : "bloqueado";
    const descricao = `cidade-evolucao-perfil-${tipo}`;
    return `<div class="cidade-predio-visual cidade-evolucao-visual">
      ${imagem}
      <button class="cidade-evolucao-brasao" type="button" data-tipo-evolucao="${tipo}" ${acao}
        aria-label="${rotulo}" aria-describedby="${descricao}" title="${rotulo}">
        <svg class="cidade-evolucao-ficha" viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel)}"/></svg>
        <span class="cidade-evolucao-nivel" aria-hidden="true">Nv. ${perfil.nivel}${marcada ? ` → ${nivel}` : ""}</span>
        <span class="cidade-evolucao-estado" aria-hidden="true">${this.simboloDoProgresso(progresso)}</span>
      </button>
      <span id="${descricao}" class="somente-leitor">Nível atual ${perfil.nivel}.${marcada ? ` Prévia do nível ${nivel}.` : ""}</span>
    </div>
    <h4 class="cidade-evolucao-nome">${unidade}</h4>
    ${selos ? `<div class="perfil-selos cidade-evolucao-selos">${selos}</div>` : ""}`;
  }

  rotuloDoNivelDaUnidade(tipo, jogador, { nivel }) {
    const { classe } = EDIFICIOS_DA_CIDADE[tipo];
    const maximo = this._faccao(jogador.faccao)?.[`niveis${classe}`]?.length || nivel;
    return `Nível ${nivel} de ${maximo}`;
  }

  forcaVisualDaUnidade({ forca }) {
    return `<div class="perfil-unidade-forca"><span>Força</span><strong>${forca}</strong></div>`;
  }

  perfilVisualDaUnidade(tipo, jogador, perfil, { selos = "" } = {}) {
    const { unidade } = EDIFICIOS_DA_CIDADE[tipo];
    const rotulo = `${unidade} · ${this.rotuloDoNivelDaUnidade(tipo, jogador, perfil)}`;
    return `<div class="perfil-unidade">
      <div class="perfil-unidade-dados">
        <svg class="perfil-unidade-ficha" viewBox="0 0 40 40" role="img" aria-label="${rotulo}"><title>${rotulo}</title><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel, jogador.faccao)}"/></svg>
        ${this.forcaVisualDaUnidade(perfil)}
      </div>
      <div class="perfil-selos">${selos}</div>
    </div>`;
  }

  seloDeHabilidade(id, habilidade, { descricao = habilidade.descricao, valor = "", aplicada = false, naCidade = false } = {}) {
    const { nome, icone } = habilidade;
    return this.seloDoPerfil(id, nome, `${nome} · ${descricao}`, `ic-habilidade-${icone}`, `habilidade-${icone}${aplicada ? " aplicada" : ""}`, valor, naCidade);
  }

  seloDeVitoria(id, pontos, naCidade = false) {
    if (!pontos) return "";
    const nome = `+${pontos} ${pontos === 1 ? "ponto" : "pontos"} de vitória`;
    return this.seloDoPerfil(id, nome, `${nome} pela evolução da unidade.`, "ic-pontos-vitoria", "selo-vitoria", `+${pontos}`, naCidade);
  }

  seloDoPerfil(id, nome, descricao, icone, classe, valor, naCidade) {
    const consulta = naCidade
      ? `data-consulta-evolucao="${id}" data-descricao="${descricao}" aria-controls="cidade-evolucao-requisito" aria-expanded="false" title="${nome}"`
      : `data-consulta-batalha="${id}" data-descricao="${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"`;
    return `<button type="button" class="perfil-selo ${classe}" ${consulta} aria-label="${nome}">
      <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>${valor}
    </button>`;
  }

  requisitosDaEvolucao(tipo, jogador) {
    const estado = this.estado;
    const { unidade, listarProntos } = EDIFICIOS_DA_CIDADE[tipo];
    const perfil = estado.perfilUnidade(tipo, jogador.id);
    const requisito = perfil.quarteisParaEvoluir ?? perfil.edificiosParaEvoluir;
    if (!requisito) return `${unidade} · Nível máximo alcançado.`;

    const requisitos = [];
    if (estado.tiposEvoluidosNaCompra.has(tipo)) requisitos.push("Esta classe já evoluiu neste Fortalecimento.");
    const categoria = { treino: "treinar", construcao: "construir" }[estado.opcaoCompraAtual];
    if (categoria) requisitos.push(`Você escolheu ${categoria} neste Fortalecimento.`);
    if (estado[listarProntos](jogador.id).length < requisito) {
      requisitos.push(`Requer ${this.nomeDoEdificio(tipo, jogador, requisito)} no nível ${requisito}.`);
    }
    const saldo = jogador.recursos;
    const faltam = ["madeira", "ouro"].filter(recurso => saldo[recurso] < TD.Combate.custoEvolucao[recurso])
      .map(recurso => `${TD.Combate.custoEvolucao[recurso] - saldo[recurso]} de ${recurso}`);
    if (faltam.length) requisitos.push(`Para pagar a evolução, obtenha mais ${faltam.join(" e ")}.`);
    return `${unidade} · ${requisitos.join(" ")}`;
  }

  habilidadeDaUnidade(perfil) {
    return Object.entries(HABILIDADES_UNIDADE).find(([tipo]) => perfil[tipo])?.[1];
  }

  acoesDeColocacao(jogadorId) {
    return {
      colocar: this.destinosDisponiveis(jogadorId).size > 0,
      concluir: this.estado.obrasDaCidadeParaConcluir().length > 0
    };
  }

  avisoDaCidade(jogador, compra) {
    if (!jogador.ehHumano) return compra ? "O computador está no Fortalecimento." : "O computador está na colocação.";
    if (this.escolhendoForte) return "Escolha um local destacado e confirme junto ao operário. Volte à cidade para cancelar.";
    if (compra) {
      if (this.estado.podeFortalecerNaCidade()) return "";
      return this.estado.podeConsultarCustoDeConstrucao() ? "Abra sua cidade para consultar o custo das obras."
        : "Nenhuma ação de Fortalecimento disponível.";
    }
    const { colocar, concluir } = this.acoesDeColocacao(jogador.id);
    if (this.estado.fortesParaConcluir().length) return "Clique em um forte destacado para concluir a obra.";
    if (concluir) return "Abra sua cidade para concluir a construção.";
    if (colocar) {
      return "Toque em “Colocar unidades” e escolha um ícone no mapa ou abra a cidade.";
    }
    const treino = this.estado.treinoAtual;
    if (!treino) return "Nenhum operário pronto para colocar.";
    return !this.estado.podeColocarOperario() ? "O operário continua em treino até que haja espaço na cidade." : "";
  }

  avisoDeFasePulada() {
    const estado = this.estado;
    const { jogadorAtual, fase } = estado;
    if (!jogadorAtual.ehHumano || fase === "fim" || estado.cartasFase.podeUsarRecursos(jogadorAtual.id) ||
        estado.cartasFase.locaisParaRuina(jogadorAtual.id).length) return "";
    if (fase === "movimento") {
      const temMovimento = estado.pecasEmJogo.some(peca => estado.destinosDaPeca(peca).length > 0);
      return !temMovimento && !estado.cartasFase.locaisDeRapidez(jogadorAtual.id).length &&
        !estado.cartasFase.opcoesPortal(jogadorAtual.id).length && estado.podeEncerrarMovimento() && !estado.movimentosDaVez.length &&
        !estado.camposDeBatalha().length && !estado.temIndefesos()
        ? "Movimento pulado · sem movimentos disponíveis" : "";
    }
    if (fase === "recolha") {
      return estado.podeEncerrarRecolha() && !estado.territoriosRecolhidos.size
        ? "Coleta pulada · sem recursos para coletar" : "";
    }
    if (fase === "colocar-em-jogo") {
      const { colocar, concluir } = this.acoesDeColocacao(jogadorAtual.id);
      return !colocar && !concluir && !estado.fortesParaConcluir().length
        ? "Colocar em Jogo pulado · sem reforços ou obras disponíveis" : "";
    }

    return !estado.opcaoCompraAtual && !estado.podeFazerCompra() && !estado.podeConsultarCustoDeConstrucao()
      ? "Fortalecimento pulado · sem ações disponíveis" : "";
  }

  agendarFimDaColocacao() {
    const { estado } = this;
    if (estado.fase !== "colocar-em-jogo" || !this.avisoDeFasePulada()) return;
    clearTimeout(this.temporizadorColocacao);
    if (this.cartao.dialogo.open && !this.cartao.encerrarTurno.hidden) return;
    const { jogadorAtual, turno } = estado;
    this.temporizadorColocacao = setTimeout(() => {
      if (estado.fase !== "colocar-em-jogo" || estado.jogadorAtual !== jogadorAtual ||
          estado.turno !== turno || !this.avisoDeFasePulada()) return;
      if (this.cartao.dialogo.open) this.cartao.dialogo.close();
      if (this.cartaoForte.dialogo.open) this.cartaoForte.dialogo.close();
      this.encerrarParticipacao();
    }, 680);
  }

  async apresentarFimDaPartida(resultado, vencedores, motivo) {
    const painel = document.createElement("div");
    painel.className = "carta-no-tabuleiro fim-partida fim-" + resultado;
    painel.setAttribute("aria-hidden", "true");
    const emblema = resultado === "vitoria"
      ? '<use href="#ic-pontos-vitoria" width="40" height="40"/>'
      : '<path d="M20 3 35 8v10q0 11-15 19Q5 29 5 18V8Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="m23 4-8 14h9l-7 17" fill="none" stroke="currentColor" stroke-width="3"/>';
    painel.innerHTML = `<small>Fim de partida</small><svg viewBox="0 0 40 40">${emblema}</svg>
      <strong>${resultado === "vitoria" ? "Vitória!" : "Derrota"}</strong><b></b><span></span>`;
    painel.querySelector("b").textContent = (resultado === "vitoria" ? "" : "Vitória de ") + vencedores;
    painel.querySelector("span").textContent = motivo;
    document.body.append(painel);
    try {
      if (painel.showPopover) {
        painel.popover = "manual";
        painel.showPopover();
      }
      this.somDaPartida.efeito("fim-" + resultado);
      await new Promise(resolve => setTimeout(resolve, 3400));
    } finally {
      painel.remove();
    }
  }

  async anunciarVez() {
    clearTimeout(this.temporizadorAviso);
    const { jogadorAtual, fase, turno } = this.estado;
    const [nomeDaFase] = FASES_DA_PARTIDA[fase];
    const estado = this.estado;
    if (fase === "recolha" && jogadorAtual.ehHumano && this.coletaLocalAutomatica &&
        !estado.territoriosRecolhidos.size && !estado.ganhosDaColetaAutomatica &&
        !estado.cartasFase.florestasParaRevigorar(jogadorAtual.id).length) {
      // Aguarda os demais ouvintes da troca de turno antes de avançar novamente.
      await Promise.resolve();
      if (estado.fase !== fase || estado.turno !== turno || estado.jogadorAtual !== jogadorAtual) return;
      if (estado.recolherRecursos(jogadorAtual.id, undefined, true)) return;
    }
    const avisoDeAvanco = this.avisoDeFasePulada();
    const revelar = fase === "movimento" && turno === 1 && this.maosPendentes?.has(jogadorAtual.faccao);
    const passagem = fase !== "fim" && (!avisoDeAvanco || revelar) && jogadorAtual.ehHumano && this.maosPendentes;
    if (passagem) {
      this.avisoCentralAtivo = false;
      this.el.vezNoCentro.hidden = true;
      await TD.Interface.passarCelular(jogadorAtual, revelar ? "Cartas iniciais e movimento" : nomeDaFase, estado.resumosColeta.get(jogadorAtual.id));
      estado.resumosColeta.delete(jogadorAtual.id);
      this.atualizarTurno();
      this.renderTabuleiro.enquadrarCidadeInicial(jogadorAtual, this.renderTabuleiro.zoom);
      if (revelar) await this.apresentarMao(jogadorAtual);
    }
    this.avancoAutomaticoPendente = Boolean(avisoDeAvanco);
    this.avisoCentralAtivo = !passagem || Boolean(avisoDeAvanco);
    const vencedor = this.estado.vencedor;
    const vencedores = vencedor && this.estado.jogadores.filter(j => this.estado.saoAliados(j.id, vencedor.id))
      .map(j => this.nomeDoJogador(j.id)).join(" e ");
    const resultado = vencedor && this.estado.jogadores.some(j => j.ehHumano && this.estado.saoAliados(j.id, vencedor.id))
      ? "vitoria" : "derrota";
    this.el.mensagemVez.textContent = this.estado.fase === "fim"
      ? (vencedor ? (resultado === "vitoria" ? "Vitória · " : "Derrota · Vitória de ") + vencedores : "Fim sem vencedor")
      : this._faccao(jogadorAtual.faccao)?.nome || jogadorAtual.nome;
    if (fase !== "fim") this.el.mensagemVez.prepend(TD.brasao(jogadorAtual.faccao));
    this.atualizarTurno();
    const vitoriaPorPontos = this.estado.vitoriaPorPontos;
    this.el.faseNoCentro.textContent = vitoriaPorPontos
      ? `${vitoriaPorPontos.total} pontos de vitória` : avisoDeAvanco || nomeDaFase;

    if (fase === "fim") {
      if (vencedor && !this.fimApresentado) {
        this.fimApresentado = true;
        const motivo = vitoriaPorPontos ? this.el.faseNoCentro.textContent : "Vitória por eliminação";
        this.filaDePontos = this.filaDePontos.then(() =>
          this.apresentarFimDaPartida(resultado, vencedores, motivo)).catch(erro => console.error(erro));
      }
      return;
    }
    this.temporizadorAviso = setTimeout(() => {
      this.avisoCentralAtivo = false;
      this.avancoAutomaticoPendente = false;
      if (avisoDeAvanco && this.estado.fase === fase && this.estado.turno === turno &&
          this.estado.jogadorAtual === jogadorAtual && this.avisoDeFasePulada() && this.encerrarParticipacao()) return;
      this.atualizarCentro();
    }, avisoDeAvanco ? 1400 : 900);
  }

  atualizarCentro() {
    const estado = this.estado;
    const jogadorId = estado.jogadorAtual.id;
    const podeMover = estado.fase === "movimento" && (estado.cartasFase.locaisDeRapidez(jogadorId).length > 0 ||
      estado.pecasEmJogo.some(peca => !peca.moveu && estado.destinosDaPeca(peca).length > 0));
    const destacar = !this.avancoAutomaticoPendente && !this.cartaAguardandoDecisao && !this.el.botao.disabled && !podeMover &&
      !estado.podeColocarOperario() && !estado.podeFortalecerNaCidade() && !estado.fortesParaConcluir().length &&
      !estado.cartasFase.podeUsarRecursos(jogadorId) && !estado.cartasFase.locaisParaRuina(jogadorId).length && !estado.cartasFase.opcoesPortal(jogadorId).length &&
      !Object.values(this.acoesDeColocacao(jogadorId)).some(Boolean);
    this.el.botao.classList.toggle("em-destaque", destacar);
    this.el.vezNoCentro.hidden = !this.avisoCentralAtivo || estado.camposParaEscolher().length > 0;
  }

  async recolherTerritorio(id, prepararDados = true) {
    try {
      return await this.estado.recolherTerritorio(id, resultado => this.apresentarRolagens(resultado, prepararDados));
    } catch (erro) {
      console.error(erro);
      this.territorioDoDado = id;
      this.el.textoRecolha.textContent = "Não foi possível concluir a rolagem. Tente novamente.";
      this.el.resultado.hidden = false;
      this.posicionarDado();
      return false;
    }
  }

  async recolherTodosOsTerritorios() {
    const { estado } = this;
    const { recolherTudo } = this.el;
    if (recolherTudo.disabled || recolherTudo.hidden || !estado.iniciarColetaAutomatica()) return;
    const focavaColeta = document.activeElement === recolherTudo;
    const { jogadorAtual, turno } = estado;
    const produtores = estado.territoriosParaRecolher();
    this.recolhendoTudo = true;
    this.atualizarTurno();
    try {
      for (const [indice, { territorio }] of produtores.entries()) {
        if (estado.fase !== "recolha" || estado.jogadorAtual !== jogadorAtual || estado.turno !== turno) break;
        if (!await this.recolherTerritorio(territorio.id, indice === 0)) break;
        if (indice < produtores.length - 1) await new Promise(concluir => setTimeout(concluir, 300));
      }
    } finally {
      this.recolhendoTudo = false;
      this.atualizarTurno();
      if (focavaColeta && (document.activeElement === document.body || document.activeElement === recolherTudo) &&
          estado.jogadorAtual === jogadorAtual) {
        recolherTudo.focus({ preventScroll: true });
      }
    }
  }

  atualizarColetaAutomatica(ganhos, temTerritoriosParaColetar) {
    const { cartaoColeta, recolherTudo } = this.el;
    const podeConcluir = Boolean(ganhos && !this.recolhendoTudo && this.estado.podeEncerrarRecolha());
    const rotulo = podeConcluir ? "Concluir" : "Coletar tudo";
    if (recolherTudo.textContent !== rotulo) recolherTudo.textContent = rotulo;
    recolherTudo.classList.toggle("em-destaque", podeConcluir);
    recolherTudo.hidden = !temTerritoriosParaColetar && !ganhos;
    recolherTudo.disabled = (!temTerritoriosParaColetar && !podeConcluir) || this.recolhendoTudo ||
      this.transferindoColeta || this.estado.recolhaEmAndamento;
    cartaoColeta.hidden = !ganhos;
    if (!ganhos) return;
    for (const [recurso, ganho] of Object.entries(ganhos)) {
      const valor = cartaoColeta.querySelector(`[data-ganho-coleta="${recurso}"] strong`);
      if (valor.textContent !== String(ganho)) valor.textContent = ganho;
    }
  }

  async concluirColetaAutomatica() {
    const { estado } = this;
    const { jogadorAtual, turno, ganhosDaColetaAutomatica: ganhos } = estado;
    if (this.el.recolherTudo.disabled || this.el.recolherTudo.hidden ||
        this.transferindoColeta || !ganhos || !estado.podeEncerrarRecolha()) return;
    this.transferindoColeta = true;
    this.el.resultado.hidden = true;
    this.atualizarTurno();
    try {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) await this.animarRecursosAoEstoque(ganhos);
    } finally {
      this.transferindoColeta = false;
      if (estado.jogadorAtual === jogadorAtual && estado.turno === turno && estado.ganhosDaColetaAutomatica === ganhos) {
        estado.encerrarRecolha(jogadorAtual.id);
      }
    }
  }

  async animarRecursosAoEstoque(ganhos) {
    const { cartaoColeta, estoqueDestinoColeta, jogadores } = this.el;
    const estoque = jogadores.querySelector(".recursos");
    if (!estoque) return;
    const faixa = estoque.getBoundingClientRect();
    const foraDaTela = faixa.top < 0 || faixa.bottom > window.innerHeight;
    if (foraDaTela) {
      estoqueDestinoColeta.appendChild(estoque.cloneNode(true));
      estoqueDestinoColeta.hidden = false;
    }
    const destino = foraDaTela ? estoqueDestinoColeta : estoque;
    try {
      await Promise.allSettled(Object.entries(ganhos).filter(([, ganho]) => ganho > 0).map(async ([recurso]) => {
        const origem = cartaoColeta.querySelector(`[data-ganho-coleta="${recurso}"]`);
        const chegada = destino.querySelector(`[data-estoque="${recurso}"]`).getBoundingClientRect();
        const partida = origem.getBoundingClientRect();
        const ficha = origem.cloneNode(true);
        ficha.classList.add("recurso-em-voo");
        ficha.setAttribute("aria-hidden", "true");
        ficha.style.left = `${partida.left}px`;
        ficha.style.top = `${partida.top}px`;
        ficha.style.width = `${partida.width}px`;
        document.body.appendChild(ficha);
        origem.style.visibility = "hidden";
        const x = chegada.left + (chegada.width - partida.width) / 2 - partida.left;
        const y = chegada.top + (chegada.height - partida.height) / 2 - partida.top;
        try {
          await ficha.animate([
            { transform: "translate(0, 0)" },
            { transform: `translate(${x * .55}px, ${y * .55 - 22}px)`, offset: .55 },
            { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 }
          ], { duration: 620, easing: "ease-in-out" }).finished;
        } finally {
          ficha.remove();
          origem.style.visibility = "";
        }
      }));
    } finally {
      if (foraDaTela) {
        estoqueDestinoColeta.hidden = true;
        destino.querySelector(".recursos").remove();
      }
    }
  }

  posicionarDado() {
    if (!this.territorioDoDado || this.el.resultado.hidden) return;
    const hexagono = this.el.tabuleiro.querySelector(`.territorio[data-id="${this.territorioDoDado}"] polygon`);
    if (!hexagono) return;
    const { top, left, width } = hexagono.getBoundingClientRect();
    const margem = this.el.resultado.offsetWidth / 2 + 17;
    const centro = Math.min(Math.max(left + width / 2, margem), window.innerWidth - margem);
    this.el.resultado.style.left = `${centro}px`;
    this.el.resultado.style.top = `${Math.max(top - 5, this.el.resultado.offsetHeight + 6)}px`;
  }

  mostrarGanho(valor, recurso) {
    this.el.dado.textContent = String(valor);
    this.el.textoRecolha.innerHTML = `
      <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${recurso}"/></svg>
      <span class="somente-leitor">${valor} de ${recurso}</span>`;
  }

  async apresentarRolagens({ territorio, recurso, rolagens, total }, prepararDados) {
    const espera = ms => new Promise(concluir => setTimeout(concluir, ms));
    const animar = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.recolhendoTudo) {
      this.el.resultado.hidden = true;
      await this.renderTabuleiro.acompanharColeta(territorio);
    }
    this.territorioDoDado = territorio.id;
    this.el.dado.textContent = "?";
    this.el.textoRecolha.textContent = "";
    this.el.resultado.hidden = false;
    this.posicionarDado();

    const duracao = this.recolhendoTudo ? 240 : 320;
    const tempoResultado = this.recolhendoTudo ? 190 : 260;
    for (const [indice, valor] of rolagens.entries()) {
      this.somDaPartida.rolar(prepararDados && indice === 0);
      if (animar) {
        this.el.dado.textContent = "?";
        this.el.textoRecolha.textContent = "";
        const giro = this.el.dado.animate([
          { transform: "rotate(-22deg) scale(.8)" },
          { transform: "rotate(165deg) scale(1.2)", offset: 0.55 },
          { transform: "rotate(360deg) scale(1)" }
        ], { duration: duracao, easing: "ease-out" });
        await giro.finished;
      }
      this.mostrarGanho(valor, recurso);
      if (rolagens.length > 1) await espera(tempoResultado);
    }
    if (rolagens.length > 1) this.mostrarGanho(`+${total}`, recurso);
  }

  configurarConsultasMobile() {
    const celular = matchMedia("(max-width: 760px), (max-width: 1000px) and (max-height: 500px)");
    this.telaCompacta = celular;
    const dialogo = document.getElementById("consulta-cartas");
    const placar = this.el.jogadores.closest(".painel");
    const lateral = placar.parentElement;
    const botoes = document.querySelector(".consultas-mobile");
    const menu = document.querySelector(".menu-mobile");
    const opcoes = document.getElementById("opcoes-partida");
    const ajustes = document.getElementById("ajustes-partida");
    document.getElementById("abrir-opcoes").onclick = () => ajustes.showModal();
    ajustes.querySelector("header button").onclick = () => ajustes.close();
    ajustes.onkeydown = evento => evento.stopPropagation();
    ajustes.onclick = evento => {
      evento.stopPropagation();
      if (evento.target !== ajustes) return;
      const area = ajustes.getBoundingClientRect();
      if (evento.clientX < area.left || evento.clientX > area.right ||
          evento.clientY < area.top || evento.clientY > area.bottom) ajustes.close();
    };
    const fecharMenu = () => menu.setAttribute("aria-expanded", "false");
    menu.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
    });
    document.addEventListener("click", evento => {
      if (menu.getAttribute("aria-expanded") !== "true" || menu.contains(evento.target)) return;
      if (!opcoes.contains(evento.target) || evento.target.closest('[aria-controls="tela-salvamentos"]')) fecharMenu();
    });
    document.addEventListener("keydown", evento => {
      if (evento.key !== "Escape" || menu.getAttribute("aria-expanded") !== "true") return;
      evento.preventDefault();
      fecharMenu();
      menu.focus();
    });
    const ajustar = () => {
      fecharMenu();
      if (celular.matches) botoes.before(placar);
      else {
        dialogo.close();
        lateral.prepend(placar);
      }
    };
    celular.addEventListener("change", ajustar);
    ajustar();
    dialogo.addEventListener("click", evento => {
      // Os botões da mão já têm ações próprias.
      if (!evento.target.closest("button")) dialogo.close();
    });
    botoes.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-consulta]");
      if (!botao || this.escolhaCartaNoMapa) return;
      const painel = document.getElementById(botao.dataset.consulta).closest(".painel");
      const lugar = document.createComment("posição da consulta");
      painel.before(lugar);
      dialogo.append(painel);
      dialogo.setAttribute("aria-labelledby", painel.getAttribute("aria-labelledby"));
      dialogo.addEventListener("close", () => {
        if (this.cartaConsultada) this.fecharConsultaDeCarta();
        lugar.replaceWith(painel);
      }, { once: true });
      dialogo.showModal();
    });
  }

  atualizarJogadores() {
    this.verificarConquistas();
    const atual = this.estado.fase === "fim" ? this.estado.vencedor : this.estado.jogadorAtual;
    const jogador = this.estado.jogadorLocal;
    this.el.jogadores.innerHTML = "";
    if (!jogador) return;

    this.el.tituloFaccao.textContent = this.nomeDoJogador(jogador.id);
    const recursos = Object.entries(jogador.recursos).map(([chave, valor]) => {
      const nome = this.config.recursos[chave]?.nome || chave;
      return `<span title="${nome}" data-estoque="${chave}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${chave}"/></svg>
        <span class="somente-leitor">${nome}</span> <strong>${valor}</strong>
      </span>`;
    }).join("");
    const li = document.createElement("li");
    li.className = "jogador" + (jogador === atual ? " ativo" : "");
    li.style.setProperty("--cor", jogador.cor);
    const estado = this.estado;
    const total = estado.porEquipes ? estado.pontosDaEquipe(jogador.id) : estado.pontuacaoDoJogador(jogador.id).total;
    li.innerHTML = `<button type="button" class="jogador-pontos" aria-haspopup="dialog" aria-controls="classificacao"
      title="Ver classificação" aria-label="Ver classificação, ${total} de ${estado.metaDeVitoria} pontos">
      <span class="jogador-pontos-valor">🏆 <strong>${total}</strong> / ${estado.metaDeVitoria}</span>
      <span>${estado.porEquipes ? "pontos da equipe" : "pontos de vitória"}</span></button>
      <div class="recursos recursos-com-icones">${recursos}</div>
      ${this.estado.operariosEmTreino.has(jogador.id) ? '<div class="jogador-faccao">1 operário em treino</div>' : ""}`;
    const painel = document.getElementById("classificacao");
    li.querySelector("button").onclick = () => {
      this.atualizarClassificacao();
      painel.onclick = evento => {
        if (evento.target !== painel) return;
        const r = painel.getBoundingClientRect();
        if (evento.clientX < r.left || evento.clientX > r.right ||
            evento.clientY < r.top || evento.clientY > r.bottom) painel.close();
      };
      painel.showModal();
    };
    this.el.jogadores.appendChild(li);

    if (painel.open) this.atualizarClassificacao();
    this.atualizarCartasUnidades(this.el.cartasUnidades, jogador);
    this.atualizarExperiencia(jogador);
  }

  atualizarExperiencia(jogador) {
    const { mao, compra, reveladas } = this.estado.experiencia.get(jogador.id);
    const { resumoExperiencia, maoExperiencia, usoExperiencia } = this.el;
    const cartas = this.estado.cartasFase;
    const portalSolicitado = cartas.portalSolicitadoPor === jogador.id;
    const resumo = `Mão ${mao.length} · Baralho ${compra.length} · Pontos revelados ${reveladas.length}`;
    if (resumoExperiencia.textContent !== resumo) resumoExperiencia.textContent = resumo;

    const contagem = new Map();
    for (const nome of mao) contagem.set(nome, (contagem.get(nome) || 0) + 1);
    const lista = [...contagem].map(([nome, quantidade]) => {
      const portalSolicitavel = nome === "Portal de Cidade" && (portalSolicitado || cartas.podeSolicitarPortal(jogador.id));
      const disponivel = portalSolicitavel || this.podeUsarCartaDaFase(nome, jogador.id);
      const preparado = nome === "Portal de Cidade" && portalSolicitado;
      return `<li><button class="carta-na-mao" type="button" data-carta-mao="${nome}"
        aria-expanded="false" aria-controls="escolha-carta-mapa"${disponivel ? " data-carta-disponivel" : ""}${preparado ? " data-portal-preparado" : ""}>${rotuloDaCarta(nome, quantidade)}</button></li>`;
    }).join("");
    if (this.listaDeExperienciaAnterior !== lista) {
      const foco = maoExperiencia.contains(document.activeElement) && document.activeElement.dataset.cartaMao;
      this.listaDeExperienciaAnterior = lista;
      maoExperiencia.innerHTML = lista;
      // Reservar a maior explicação da mão, incluindo a ação quando disponível.
      document.getElementById("medidas-efeitos-mao").replaceChildren(
        ...Array.from(maoExperiencia.querySelectorAll("[data-carta-mao]"), carta => {
          const medida = document.createElement("p");
          medida.textContent = efeitoDaCarta(carta.dataset.cartaMao);
          medida.classList.toggle("com-acao", carta.matches("[data-carta-disponivel]:not([data-portal-preparado])"));
          return medida;
        })
      );
      if (foco) this.focarCartaNaMao(foco);
    }
    const consultada = this.cartaConsultada;
    if (consultada && !contagem.has(consultada)) this.fecharConsultaDeCarta();
    this.atualizarConsultaDeCarta();
    const ultima = cartas.ultimoRegistro;
    const texto = portalSolicitado ? "Portal preparado para o fim do Movimento adversário."
      : ultima ? `${this.nomeDoJogador(ultima.jogadorId)} · ${ultima.nome} · ${ultima.detalhe}` : "";
    this.el.cancelarPortal.hidden = !portalSolicitado;
    usoExperiencia.hidden = !texto;
    if (usoExperiencia.textContent !== texto) usoExperiencia.textContent = texto;
  }

  podeUsarCartaDaFase(nome, jogadorId) {
    const estado = this.estado;
    if (estado.fase === "fim" || estado.jogadoresEliminados.has(jogadorId)) return false;
    if (nome === TD.Experiencia.cartaDeVitoria) return true;
    if (nome === "Recursos") return estado.cartasFase.podeUsarRecursos(jogadorId);
    if (nome === "Rapidez") return estado.cartasFase.locaisDeRapidez(jogadorId).length > 0;
    if (nome === "Revigorar Floresta") return estado.cartasFase.florestasParaRevigorar(jogadorId).length > 0;
    if (nome === "Raiz da Ruína") return estado.cartasFase.ruinaAntecipada
      ? estado.cartasFase.locaisParaRuina(jogadorId).length > 0 : this.cartaAguardandoDecisao?.tipo === "ruina";
    if (nome === "Obra Espectral") return estado.cartasFase.tiposParaObraEspectral(jogadorId).length > 0;
    if (nome === "Portal de Cidade") return estado.cartasFase.opcoesPortal(jogadorId).length > 0;
    return nome === "Apelo às Armas" && this.cartaAguardandoDecisao?.tipo === "apelo";
  }

  fecharConsultaDeCarta() {
    const nome = this.cartaConsultada;
    this.cartaConsultada = null;
    this.atualizarConsultaDeCarta();
    if (nome) this.focarCartaNaMao(nome);
  }

  usarCartaConsultada() {
    const nome = this.cartaConsultada;
    const carta = this.el.maoExperiencia.querySelector(`[data-carta-mao="${nome}"][data-carta-disponivel]`);
    if (!carta) return;
    this.fecharConsultaDeCarta();
    this.abrirCartaDaMao(carta);
  }

  atualizarConsultaDeCarta() {
    const { maoExperiencia, escolhaCartaMapa, nomeCartaMapa, efeitoCartaMapa, instrucaoCartaMapa } = this.el;
    const escolha = this.escolhaCartaNoMapa;
    const nome = escolha?.nome ?? this.cartaConsultada;
    const carta = maoExperiencia.querySelector(`[data-carta-mao="${nome}"]`);
    const aberta = maoExperiencia.querySelector('[aria-expanded="true"]');
    if (aberta !== carta) {
      aberta?.setAttribute("aria-expanded", "false");
      carta?.setAttribute("aria-expanded", "true");
    }
    escolhaCartaMapa.hidden = !nome;
    const usar = document.getElementById("usar-carta-consultada");
    usar.textContent = nome === TD.Experiencia.cartaDeVitoria ? "Revelar" : "Usar";
    usar.hidden = Boolean(escolha) ||
      !carta?.matches("[data-carta-disponivel]:not([data-portal-preparado])");
    escolhaCartaMapa.toggleAttribute("data-escolhendo-alvo", Boolean(escolha));
    if (!nome) return;

    const nomeAnterior = nomeCartaMapa.textContent;
    if (nomeAnterior !== nome) {
      nomeCartaMapa.textContent = nome;
      efeitoCartaMapa.textContent = efeitoDaCarta(nome);
    }
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="cancelar"]').hidden = !escolha;
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="voltar"]').hidden = !escolha?.origem;
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="confirmar"]').hidden = !escolha?.plano || Boolean(escolha.unidade);
    const instrucao = escolha?.instrucao || "";
    instrucaoCartaMapa.hidden = !instrucao;
    if (instrucaoCartaMapa.textContent !== instrucao) instrucaoCartaMapa.textContent = instrucao;
    this.posicionarConsultaDeCarta();
  }

  posicionarConsultaDeCarta() {
    const { escolhaCartaMapa: painel, maoExperiencia: mao } = this.el;
    if (!this.escolhaCartaNoMapa || painel.hidden || painel.closest("#consulta-cartas") ||
        this.telaCompacta?.matches) return;

    const margem = 8;
    const { clientWidth: largura, clientHeight: altura } = document.documentElement;
    const limites = mao.closest(".lateral-conteudo").getBoundingClientRect();
    const carta = mao.querySelector('[aria-expanded="true"]')?.getBoundingClientRect();
    const topo = Math.max(0, limites.top);
    const fundo = Math.min(altura, limites.bottom);
    const ancoraVisivel = carta && carta.bottom > topo && carta.top < fundo;
    const maximoY = altura - painel.offsetHeight - margem;
    const maximoX = largura - painel.offsetWidth - margem;
    const maoNaTela = mao.getBoundingClientRect();
    const abaixo = ancoraVisivel ? Math.min(carta.bottom, fundo) + margem : maximoY;
    const acima = ancoraVisivel ? Math.max(carta.top, topo) - painel.offsetHeight - margem : maximoY;
    let y = abaixo <= maximoY ? abaixo : acima;
    let x = maoNaTela.right - painel.offsetWidth;
    let cobreMao = false;
    let acoesAcima = false;
    if (!this.escolhaCartaNoMapa) {
      const acimaDaMao = Math.max(topo, maoNaTela.top) - painel.offsetHeight - margem;
      const abaixoDaMao = Math.min(fundo, maoNaTela.bottom) + margem;
      const esquerdaDaMao = maoNaTela.left - painel.offsetWidth - margem;
      const direitaDaMao = maoNaTela.right + margem;
      if (abaixoDaMao <= maximoY) y = abaixoDaMao;
      else if (acimaDaMao >= margem) y = acimaDaMao;
      else if (esquerdaDaMao >= margem) x = esquerdaDaMao;
      else if (direitaDaMao <= maximoX) x = direitaDaMao;
      else {
        cobreMao = true;
        const espacoAcima = Math.max(topo, maoNaTela.top);
        const espacoAbaixo = altura - Math.min(fundo, maoNaTela.bottom);
        acoesAcima = espacoAcima >= espacoAbaixo;
        y = acoesAcima ? margem : maximoY;
      }
    }
    painel.toggleAttribute("data-sobre-mao", cobreMao);
    painel.toggleAttribute("data-acoes-acima", acoesAcima);
    painel.style.setProperty("--carta-painel-x", `${Math.max(margem, Math.min(x, maximoX))}px`);
    painel.style.setProperty("--carta-painel-y", `${Math.max(margem, Math.min(y, maximoY))}px`);
  }

  abrirCartaDaMao(carta) {
    const nome = carta.dataset.cartaMao;
    const jogador = this.jogadorHumano;
    if (!jogador || this.cartaAguardandoDecisao?.tipo === "portal") return;
    const cartas = this.estado.cartasFase;
    if (nome === "Portal de Cidade" && cartas.podeSolicitarPortal(jogador.id)) {
      cartas.alternarSolicitacaoDoPortal(jogador.id);
      return;
    }
    if (!this.podeUsarCartaDaFase(nome, jogador.id)) return;
    this.fecharEscolhaCartaNoMapa();
    if (nome === TD.Experiencia.cartaDeVitoria) {
      if (this.estado.revelarPontoDeVitoria(jogador.id)) this.anunciarPontos();
    } else if (CARTAS_COM_JANELA_DE_ESCOLHA.has(nome)) {
      this.cartaConsultada = null;
      this.atualizarConsultaDeCarta();
      this.cartaDaFaseAberta = nome;
      this.atualizarCartaoExperiencia();
    } else this.iniciarEscolhaCartaNoMapa(nome);
  }

  verificarConquistas() {
    const jogador = this.jogadorHumano;
    const estado = this.estado;
    if (!jogador || estado.combateEmResolucao || estado.fase === "fim") return;
    const anteriores = this.terrenosPontuados;
    const atuais = new Set();
    const inimigos = new Set();
    for (const unidade of estado.unidadesDeCombate) {
      const id = unidade.territorioId;
      if (!estado.saoAliados(jogador.id, unidade.jogadorId)) inimigos.add(id);
      else if (estado.pontosDoTerritorio(estado.tabuleiro.obter(id))) atuais.add(id);
    }
    const proprios = new Set(estado.unidadesDeCombate.filter(u => u.jogadorId === jogador.id).map(u => u.territorioId));
    for (const cidade of estado.tabuleiro.cidades.values()) {
      const dono = estado.jogadores.find(j => j.faccao === cidade.faccao);
      if (dono && estado.saoAliados(jogador.id, dono.id)) atuais.delete(cidade.territorio);
    }
    for (const id of atuais) {
      // Defender um terreno já controlado não concede pontos extras.
      if (inimigos.has(id) && !anteriores?.has(id)) atuais.delete(id);
    }
    this.terrenosPontuados = atuais;
    if (!anteriores) return; // Primeira leitura, inclusive ao carregar uma partida.
    for (const id of atuais) {
      if (proprios.has(id) && !anteriores.has(id)) this.anunciarPontos(estado.tabuleiro.obter(id));
    }
  }

  anunciarPontos(territorio) {
    this.filaDePontos = this.filaDePontos.then(() => {
      if (territorio && !this.terrenosPontuados.has(territorio.id)) return;
      return this.apresentarPontos(territorio);
    }).catch(erro => console.error(erro));
  }

  async apresentarPontos(territorio) {
    const aviso = this.el.avisoCartaJogada;
    const valor = territorio ? this.estado.pontosDoTerritorio(territorio) : 1;
    const mensagem = "+" + valor + (valor === 1 ? " ponto de vitória" : " pontos de vitória");
    const painel = document.createElement("div");
    painel.className = "carta-no-tabuleiro" + (territorio ? " conquista-terreno" : "");
    painel.setAttribute("aria-hidden", "true");
    if (territorio) {
      const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, { x: 50, y: 50 }, 48, true);
      painel.innerHTML = `<svg viewBox="0 0 100 100">
        <path d="M2 50 26 8.43H74L98 50 74 91.57H26Z" fill="none"
          stroke="#ffe18a" stroke-width="2.4" stroke-linejoin="round"/>
      </svg>`;
      painel.firstElementChild.prepend(arte);
    } else {
      painel.innerHTML = '<div class="carta-na-mao">' + rotuloDaCarta(TD.Experiencia.cartaDeVitoria, 1) + '</div>';
    }
    const efeito = document.createElement("strong");
    efeito.className = "efeito-carta-no-tabuleiro";
    efeito.textContent = mensagem;
    painel.append(efeito);
    document.body.append(painel);
    try {
      if (painel.showPopover) {
        painel.popover = "manual";
        painel.showPopover();
      }
      aviso.textContent = (territorio ? "Terreno conquistado. " : "Carta revelada. ") + mensagem;
      if (!territorio) this.somDaPartida.efeito("revelar-carta");
      else this.somDaPartida.efeito("pontos-vitoria");
      const animar = painel.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (animar) {
        if (territorio) efeito.style.opacity = "0";
        await painel.firstElementChild.animate([
          { opacity: 0, transform: territorio ? "translateY(18px) scale(.6)" : "perspective(500px) rotateY(-85deg) scale(.55)" },
          { opacity: 1, transform: "scale(1.08)", offset: .76 },
          { transform: "scale(1)" }
        ], { duration: territorio ? 340 : 450, easing: "ease-out" }).finished;
        if (territorio) efeito.style.opacity = "";
        efeito.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
          { duration: 200, easing: "ease-out" });
      }
      if (!territorio) {
        if (!animar) await new Promise(resolve => setTimeout(resolve, 240));
        this.somDaPartida.efeito("pontos-vitoria");
      }
      await new Promise(resolve => setTimeout(resolve, territorio ? 850 : 1200));
      if (animar) await painel.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-50%, -80%) scale(.7)" }],
        { duration: 240, easing: "ease-in" }).finished;
    } finally {
      painel.remove();
      aviso.textContent = "";
    }
  }

  focarCartaNaMao(nome) {
    const { maoExperiencia, resumoExperiencia } = this.el;
    const carta = maoExperiencia.querySelector(`[data-carta-mao="${nome}"]`);
    (carta || resumoExperiencia).focus({ preventScroll: true });
  }

  cancelarPortalPreparado() {
    const cartas = this.estado.cartasFase;
    const jogadorId = this.jogadorHumano?.id;
    if (cartas.portalSolicitadoPor !== jogadorId) return false;
    cartas.alternarSolicitacaoDoPortal(jogadorId);
    this.focarCartaNaMao("Portal de Cidade");
    return true;
  }

  fecharCartaDaFase() {
    const nome = this.cartaDaFaseAberta;
    this.cartaDaFaseAberta = null;
    const { dialogo } = this.cartaoExperiencia;
    if (dialogo.open) {
      dialogo.close();
      if (nome) this.focarCartaNaMao(nome);
    }
  }

  confirmarCartaDaFase(botao) {
    const nome = this.cartaDaFaseAberta;
    if (!nome || !botao) return;
    const id = this.jogadorHumano.id;
    const { cartasFase } = this.estado;
    const usou = nome === "Obra Espectral" ? cartasFase.usarObraEspectral(id, botao.value)
      : cartasFase.usarRecursos(id, botao.value);
    if (usou) {
      this.fecharCartaDaFase();
    } else {
      this.cartaoExperiencia.conteudo.querySelector("[data-erro-carta]").textContent = "Esta carta não está disponível agora.";
    }
  }

  atualizarCartaoExperiencia() {
    const { dialogo, titulo, icone, descricao, conteudo } = this.cartaoExperiencia;
    const nome = this.cartaDaFaseAberta;
    const jogadorId = this.jogadorHumano?.id;
    if (!nome || !this.podeUsarCartaDaFase(nome, jogadorId)) {
      this.fecharCartaDaFase();
      return;
    }
    let escolhas = "";
    if (nome === "Recursos") {
      escolhas = [["madeira", "Madeira"], ["ouro", "Ouro"]].map(([recurso, rotulo]) => `
        <button type="submit" class="opcao-carta-recurso" value="${recurso}" aria-label="Ganhar 2 de ${recurso}">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${recurso}"/></svg>
          <span>${rotulo}</span><strong>+2</strong>
        </button>`).join("");
    } else if (nome === "Obra Espectral") {
      const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
      escolhas = this.estado.cartasFase.tiposParaObraEspectral(jogadorId).map(tipo =>
        `<button type="submit" class="opcao-carta-obra" value="${tipo}">${acaoComCusto(this.nomeDoEdificio(tipo, this.jogadorHumano), custoEmOuro, custoEmMadeira)}</button>`).join("");
    }
    titulo.textContent = nome;
    icone.innerHTML = iconeDaCarta(nome);
    descricao.textContent = nome === "Recursos" ? "Escolha o recurso que deseja adicionar ao estoque." : TD.Experiencia.efeitos[nome];
    conteudo.innerHTML = `<form class="acao-carta">
      ${escolhas ? `<div class="opcoes-carta-experiencia">${escolhas}</div>` : ""}
      <p class="erro-carta" data-erro-carta role="alert"></p>
      <footer class="acoes-experiencia">
        <button type="button" class="btn-avancar botao-secundario-carta" data-fechar-carta autofocus>Cancelar</button>
      </footer>
    </form>`;
    if (!dialogo.open) dialogo.showModal();
  }

  iniciarEscolhaCartaNoMapa(nome) {
    if (this.cartaConsultada) this.fecharConsultaDeCarta();
    document.getElementById("consulta-cartas").close();
    this.cartaConsultada = null;
    this.escolhaCartaNoMapa = { nome, origem: null, destino: null, para: {} };
    this.atualizarEscolhaCartaNoMapa(true);
  }

  atualizarEscolhaCartaNoMapa(focar = false) {
    const escolha = this.escolhaCartaNoMapa;
    const jogadorId = this.jogadorHumano.id;
    if (!this.podeUsarCartaDaFase(escolha.nome, jogadorId)) {
      this.cancelarEscolhaCartaNoMapa();
      return;
    }
    const cartas = this.estado.cartasFase;
    let instrucao;
    let marcados = [];
    if (escolha.nome === "Rapidez") {
      escolha.locais = cartas.locaisDeRapidez(jogadorId);
      instrucao = "Escolha um hexágono destacado.";
    } else if (escolha.nome === "Revigorar Floresta") {
      escolha.locais = cartas.florestasParaRevigorar(jogadorId);
      instrucao = "Escolha uma floresta exausta para restaurar.";
    } else if (escolha.nome === "Raiz da Ruína") {
      escolha.locais = cartas.locaisParaRuina(jogadorId);
      instrucao = "Escolha um hexágono para reduzir o alcance das peças inimigas.";
    } else if (escolha.nome === "Apelo às Armas") {
      escolha.locais = [this.cartaAguardandoDecisao.territorioId];
      instrucao = "Clique no hexágono destacado para armar os operários.";
    } else {
      ({ instrucao, marcados } = this.prepararEscolhaDoPortal(escolha, cartas.opcoesPortal(jogadorId)));
    }

    escolha.instrucao = instrucao;
    this.atualizarConsultaDeCarta();
    this.estado.eventos.emit("carta-mapa:alvos", { locais: escolha.locais, marcados, acao: escolha.nome });
    if (focar) {
      const painel = this.el.escolhaCartaMapa;
      const confirmar = painel.querySelector('[data-carta-mapa-acao="confirmar"]');
      const alvo = confirmar.hidden ? this.el.tabuleiro.querySelector('[data-alvo-carta="sim"]') : confirmar;
      alvo?.focus();
    }
  }

  prepararEscolhaDoPortal(escolha, rotas) {
    if (!rotas.some(rota => rota.origem === escolha.origem)) escolha.origem = null;
    const plano = rotas.find(rota => rota.origem === escolha.origem && rota.destino === escolha.destino);
    escolha.plano = plano;
    escolha.unidade = null;
    if (!plano) {
      escolha.destino = null;
      escolha.para = {};
      if (!escolha.origem) {
        escolha.locais = [...new Set(rotas.map(rota => rota.origem))];
        return { instrucao: "Escolha o hexágono de origem.", marcados: [] };
      }
      escolha.locais = rotas.filter(rota => rota.origem === escolha.origem).map(rota => rota.destino);
      return { instrucao: "Escolha a cidade ou o forte de destino.", marcados: [escolha.origem] };
    }
    const cartas = this.estado.cartasFase;
    if (plano.vagasCentrais < plano.unidades.length) {
      if (!cartas.completarDistribuicaoDoPortal(plano, escolha.para)) escolha.para = {};
      escolha.unidade = plano.unidades.find(u => !Object.hasOwn(escolha.para, u.id));
    }
    const marcados = [plano.origem, plano.destino, ...Object.values(escolha.para)];
    if (escolha.unidade) {
      const { id } = escolha.unidade;
      escolha.locais = Object.keys(plano.capacidade).filter(local =>
        cartas.completarDistribuicaoDoPortal(plano, { ...escolha.para, [id]: local }));
      const etapa = Object.keys(escolha.para).length + 1;
      return { instrucao: `Escolha onde colocar ${this.estado.rotuloDaTropa(escolha.unidade)} (${etapa}/${plano.unidades.length}).`, marcados };
    }
    escolha.locais = [];
    return { instrucao: this.cartaAguardandoDecisao ? "Confirme a rota." : "Abrir o portal encerra seu Movimento.", marcados };
  }

  escolherAlvoNoMapa(id) {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha?.locais.includes(id)) return;
    const jogadorId = this.jogadorHumano.id;
    const cartas = this.estado.cartasFase;
    if (escolha.nome === "Portal de Cidade") {
      if (!escolha.origem) escolha.origem = id;
      else if (!escolha.destino) escolha.destino = id;
      else if (escolha.unidade) escolha.para[escolha.unidade.id] = id;
      this.atualizarEscolhaCartaNoMapa(true);
      return;
    }
    this.fecharEscolhaCartaNoMapa();
    if (escolha.nome === "Rapidez") cartas.usarRapidez(jogadorId, id);
    else if (escolha.nome === "Revigorar Floresta") cartas.revigorarFloresta(jogadorId, id);
    else if (escolha.nome === "Raiz da Ruína") {
      if (cartas.ruinaAntecipada) cartas.prepararRuina(jogadorId, id);
      else cartas.decidirRuina(jogadorId, id);
    }
    else if (this.cartaAguardandoDecisao?.territorioId === id) cartas.decidirApelo(jogadorId, true);
    if (!this.combate.dialogo.open && !this.escolhaCartaNoMapa) this.focarCartaNaMao(escolha.nome);
  }

  voltarEscolhaDoPortal() {
    const escolha = this.escolhaCartaNoMapa;
    if (escolha?.nome !== "Portal de Cidade") return;
    const ultima = Object.keys(escolha.para).at(-1);
    if (ultima) delete escolha.para[ultima];
    else if (escolha.destino) escolha.destino = null;
    else escolha.origem = null;
    this.atualizarEscolhaCartaNoMapa(true);
  }

  usarPortalNoMapa() {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha?.plano || escolha.unidade) return;
    const { plano, origem, destino } = escolha;
    const cartas = this.estado.cartasFase;
    const para = cartas.completarDistribuicaoDoPortal(plano, escolha.para);
    if (!para) return;
    this.fecharEscolhaCartaNoMapa();
    const usou = this.cartaAguardandoDecisao
      ? cartas.decidirPortal(this.jogadorHumano.id, origem, destino, para)
      : this.estado.avancarTurno({ portal: { origem, destino, para } });
    if (!usou) {
      this.escolhaCartaNoMapa = { nome: escolha.nome, origem: null, destino: null, para: {} };
      this.atualizarEscolhaCartaNoMapa(true);
    } else if (!this.estado.combateEmResolucao) this.focarCartaNaMao(escolha.nome);
  }

  cancelarEscolhaCartaNoMapa() {
    const pendente = this.cartaAguardandoDecisao;
    const portalEmReacao = this.escolhaCartaNoMapa?.nome === "Portal de Cidade" && pendente?.tipo === "portal";
    const ruinaEmReacao = this.escolhaCartaNoMapa?.nome === "Raiz da Ruína" && pendente?.tipo === "ruina";
    this.fecharEscolhaCartaNoMapa(!portalEmReacao && !ruinaEmReacao);
    if (portalEmReacao) this.estado.cartasFase.decidirPortal(pendente.jogadorId);
    if (ruinaEmReacao) this.estado.cartasFase.decidirRuina(pendente.jogadorId);
  }

  fecharEscolhaCartaNoMapa(focarMao = false) {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha) return;
    this.escolhaCartaNoMapa = null;
    this.atualizarConsultaDeCarta();
    this.estado.eventos.emit("carta-mapa:alvos", null);
    if (focarMao) this.focarCartaNaMao(escolha.nome);
  }

  atualizarClassificacao() {
    const estado = this.estado;
    const meta = estado.metaDeVitoria;
    const lista = document.querySelector("#classificacao section");
    const abertos = new Set([...lista.querySelectorAll("details[open]")].map(d => d.dataset.id));
    const grupos = new Map();
    for (const jogador of estado.jogadores) {
      const id = estado.equipeDe(jogador.id);
      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id).push(jogador);
    }
    const linhas = [...grupos].map(([id, membros]) => {
      const ativo = membros.find(j => !estado.jogadoresEliminados.has(j.id));
      const total = !ativo ? -1 : estado.porEquipes ? estado.pontosDaEquipe(ativo.id)
        : estado.pontuacaoDoJogador(ativo.id).total;
      return { id, membros, total };
    }).sort((a, b) => b.total - a.total);
    lista.replaceChildren();
    for (const { id, membros, total } of linhas) {
      const item = document.createElement("details");
      item.dataset.id = id;
      item.open = abertos.has(String(id));
      const resumo = document.createElement("summary");
      const nomes = document.createElement("span");
      for (const j of membros) {
        const linha = document.createElement("span");
        linha.className = "faccao-placar";
        linha.append(TD.brasao(j.faccao), this.nomeDoJogador(j.id));
        nomes.append(linha);
      }
      resumo.append(nomes);
      const valor = document.createElement("b");
      valor.textContent = total < 0 ? "Eliminado" : total + " / " + meta;
      resumo.prepend(valor);
      const barra = document.createElement("progress");
      barra.max = meta;
      barra.value = Math.max(0, total);
      barra.style.accentColor = membros[0].cor;
      resumo.append(barra);
      item.append(resumo);
      if (total === meta - 1) item.className = "quase-vitoria";
      for (const j of membros) {
        const p = estado.pontuacaoDoJogador(j.id);
        const texto = document.createElement("p");
        texto.style.borderColor = j.cor;
        texto.textContent = (estado.porEquipes ? this.nomeDoJogador(j.id) + " · " : "") +
          (estado.jogadoresEliminados.has(j.id) ? "Eliminado" :
          `Cidades ${p.cidades} · Objetivos ${p.objetivos} · Evoluções ${p.evolucao} · Cartas reveladas ${p.experiencia}`);
        item.append(texto);
      }
      lista.append(item);
    }
    if (estado.porEquipes) lista.insertAdjacentHTML("beforeend", "<small>Territórios compartilhados contam uma só vez por equipe.</small>");
  }

  placarDoJogador(jogador) {
    if (this.estado.jogadoresEliminados.has(jogador.id)) return '<div class="jogador-tipo">Eliminado</div>';
    if (this.estado.porEquipes) {
      const pontos = this.estado.pontosDaEquipe(jogador.id);
      return `<div class="jogador-pontos"><span class="jogador-pontos-valor"><strong>${pontos}</strong> / ${this.estado.metaDeVitoria}</span>
        <span>pontos da equipe</span></div>`;
    }
    const { total, cidades, objetivos, evolucao, experiencia } = this.estado.pontuacaoDoJogador(jogador.id);
    return `<div class="jogador-pontos" title="Cidades ${cidades} · Objetivos ${objetivos} · Evolução ${evolucao} · Experiência ${experiencia}">
      <span class="jogador-pontos-valor"><strong>${total}</strong> / ${this.estado.metaDeVitoria}</span>
      <span>pontos de vitória</span>
    </div>`;
  }

  resumoDoJogador(jogador) {
    const recursos = Object.entries(jogador.recursos).map(([chave, valor]) => {
      const r = this.config.recursos[chave] || { nome: chave, cor: "#ccc" };
      return `<span title="${r.nome}" data-estoque="${chave}"><span class="amostra redonda" style="background:${r.cor}"></span>${r.nome}: <strong>${valor}</strong></span>`;
    }).join("");
    const eliminado = this.estado.jogadoresEliminados.has(jogador.id);
    return `<div class="jogador-nome">
      <span>${jogador.nome}</span>
      <span class="jogador-tipo">${eliminado ? "Eliminado" : `${jogador.rotuloTipo} · ID ${jogador.id}`}</span>
    </div>
    <div class="recursos">${recursos}</div>
    ${eliminado ? "" : this.placarDoJogador(jogador)}
    ${this.estado.operariosEmTreino.has(jogador.id) ? '<div class="jogador-faccao">1 operário em treino</div>' : ""}`;
  }

  atualizarCartasUnidades(cartas, jogador) {
    const presentes = new Set(this.estado.unidadesDeCombate
      .filter(unidade => unidade.jogadorId === jogador.id)
      .map(unidade => unidade.tipo));
    const classes = Object.entries(EDIFICIOS_DA_CIDADE)
      .filter(([tipo, edificio]) => presentes.has(tipo) || this.estado[edificio.listarProntos](jogador.id).length);
    const tipos = classes.map(([tipo]) => tipo).join(" ");
    if (cartas.dataset.cartasJogador !== String(jogador.id) || cartas.dataset.tipos !== tipos) {
      cartas.replaceChildren();
      cartas.dataset.cartasJogador = jogador.id;
      cartas.dataset.tipos = tipos;
      cartas.style.setProperty("--cor-carta", jogador.cor);
    }

    const painel = cartas.nextElementSibling;
    const efeitos = [];
    let mudou = !classes.length && painel.childElementCount > 0;
    for (const [tipo, { unidade: nome }] of classes) {
      const anterior = cartas.querySelector(`[data-classe-unidade="${tipo}"]`);
      const perfil = this.estado.perfilUnidade(tipo, jogador.id);
      const habilidade = this.habilidadeDaUnidade(perfil);
      const idEfeito = `${painel.id}-${tipo}`;
      if (habilidade) efeitos.push({ idEfeito, habilidade });
      if (Number(anterior?.dataset.nivel) === perfil.nivel) continue;

      mudou = true;
      const carta = this.cartaDeUnidade(tipo, nome, jogador, perfil, Boolean(anterior), habilidade, idEfeito);
      if (anterior) anterior.outerHTML = carta;
      else cartas.insertAdjacentHTML("beforeend", carta);
    }
    if (mudou) {
      const aberta = cartas.querySelector('[aria-expanded="true"]')?.getAttribute("aria-controls");
      painel.replaceChildren(...efeitos.map(({ idEfeito, habilidade }) => {
        const p = document.createElement("p");
        p.id = idEfeito;
        p.textContent = habilidade.descricao;
        p.setAttribute("aria-hidden", String(idEfeito !== aberta));
        return p;
      }));
    }
  }

  cartaDeUnidade(tipo, classe, jogador, perfil, evoluiu, habilidade, idEfeito) {
    const nome = this.config.nomesDasUnidades?.[jogador.faccao]?.[tipo]?.[perfil.nivel - 1] || classe;
    const nivel = this.rotuloDoNivelDaUnidade(tipo, jogador, perfil);
    return `<article class="carta-unidade${evoluiu ? " carta-evoluida" : ""}" data-classe-unidade="${tipo}" data-nivel="${perfil.nivel}">
      <div class="carta-unidade-ilustracao">
        <svg viewBox="0 0 40 40" role="img" aria-label="${nivel}"><title>${nivel}</title><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel, jogador.faccao)}"/></svg>
        <span class="carta-divisa" aria-hidden="true">${"<i></i>".repeat(Math.max(0, perfil.nivel - 1))}</span>
      </div>
      <div class="carta-unidade-dados">
        <strong class="carta-unidade-tipo" title="${classe}">${nome}</strong>
        ${this.forcaVisualDaUnidade(perfil)}
        ${habilidade ? `<button type="button" class="carta-unidade-habilidade habilidade-${habilidade.icone}"
          data-habilidade-unidade="${habilidade.icone}" aria-expanded="false" aria-controls="${idEfeito}"
          aria-label="${nome} · ${habilidade.nome}">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${habilidade.icone}"/></svg>
          <span>${habilidade.nome}</span>
        </button>` : ""}
      </div>
    </article>`;
  }

  atualizarInfo() {
    this.el.miniCartaoUnidade.hidden = true;
    this.el.botaoForteMapa.hidden = true;
    if (this.operarioParaForte) {
      const operario = this.estado.operariosParaConstruirForte().find(o => o.id === this.operarioParaForte);
      if (operario) {
        this.el.painelTerritorio.hidden = true;
        this.el.botaoForteMapa.hidden = false;
        this.posicionarBotaoForteNoMapa();
        return;
      }
      this.operarioParaForte = null;
    }
    const peca = this.estado.pecaSelecionada;
    const grupo = this.estado.grupoSelecionado;
    if (grupo.length) {
      const abandonaObra = this.estado.fortes.some(forte => grupo.includes(forte.operario));
      const temRuina = grupo.some(peca => this.estado.cartasFase.enraizadas.has(peca));
      this.el.tituloInfoHex.textContent = peca.tipo ? "Grupo de combate" : "Grupo de operários";
      this.el.infoHex.innerHTML = `<p class="territorio-resumo">${grupo.length} fichas selecionadas.</p>
        ${abandonaObra ? '<p class="territorio-resumo">Mover o grupo abandona a obra do forte.</p>' : ""}
        ${temRuina ? '<p class="territorio-resumo">O grupo inclui fichas com alcance reduzido por Raiz da Ruína.</p>' : ""}
        ${!this.estado.destinosDaSelecao().length ? '<p class="territorio-resumo">Sem destinos em comum.</p>' : ""}`;
      this.el.painelTerritorio.hidden = false;
      return;
    }
    const unidade = this.estado.unidadesDeCombate.find(u => u.id === this.unidadeConsultada);
    if (unidade || peca?.tipo) {
      this.el.painelTerritorio.hidden = true;
      if (unidade) this.mostrarUnidade(unidade);
      return;
    }
    const operario = this.estado.operariosNoTabuleiro.find(o => o.id === this.unidadeConsultada);
    if (operario) {
      const jogador = this.estado.jogadores.find(j => j.id === operario.jogadorId);
      const cartao = this.el.miniCartaoUnidade;
      const icone = TD.iconeDaMiniatura("operario", null, jogador.faccao);
      cartao.style.setProperty("--cor-perfil", jogador.cor);
      cartao.innerHTML = `
        <div class="mini-unidade-identificacao">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>
          <div><strong>Operário ${operario.numero}</strong><small>${this._faccao(jogador.faccao)?.nome || jogador.nome}</small></div>
        </div>`;
      cartao.hidden = false;
      this.posicionarMiniCartaoUnidade();
    }
    const territorio = this.estado.territorioSelecionado;
    this.el.painelTerritorio.hidden = !territorio;
    if (!territorio) {
      this.el.infoHex.innerHTML = "";
      return;
    }

    const cidade = this.estado.tabuleiro.cidades.get(territorio.cidade);
    const terreno = TD.aparenciaDoTerritorio(this.estado, territorio);
    const nome = cidade?.nome || terreno.curto;
    const quantidade = this.estado.operariosEm(territorio.id).length;
    const emObra = this.estado.fortes.some(f => f.operario === peca);
    const semDestinos = !this.estado.destinosDaPeca(peca).length;

    this.el.tituloInfoHex.textContent = "Território selecionado";
    this.el.infoHex.innerHTML = `
      <div class="info-titulo">${this._amostra(terreno)}<strong>${nome}</strong></div>
      <p class="territorio-resumo">Operário ${peca.numero} selecionado · ${quantidade} no terreno</p>
      ${emObra ? '<p class="territorio-resumo">Mover este operário abandona a obra do forte.</p>' : ""}
      ${this.avisoDeRuinaNaFicha(peca)}
      ${semDestinos ? '<p class="territorio-resumo">Sem destinos válidos.</p>' : ""}`;
  }

  mostrarUnidade(unidade) {
    const cartao = this.el.miniCartaoUnidade;
    const semDestinos = this.estado.pecaSelecionada === unidade && !this.estado.destinosDaPeca(unidade).length;
    this.preencherMiniCartaoUnidade(cartao, unidade, { semDestinos });
    cartao.hidden = false;
    this.posicionarMiniCartaoUnidade();
  }

  preencherMiniCartaoUnidade(cartao, unidade, { semDestinos = false, transformada = false } = {}) {
    const jogador = this.estado.jogadores.find(j => j.id === unidade.jogadorId);
    const faccao = this._faccao(jogador.faccao)?.nome || jogador.nome;
    const perfil = this.estado.perfilUnidade(unidade.tipo, jogador.id);
    const nivel = this.rotuloDoNivelDaUnidade(unidade.tipo, jogador, perfil);
    const efeito = transformada ? "Polimorfo" : unidade.armado ? "Apelo às Armas" : this.estado.cartasFase.rapidas.has(unidade) ? "Rapidez" : "";
    const icone = this.iconeDaTropa(unidade, jogador, perfil.nivel, transformada);
    cartao.style.setProperty("--cor-perfil", jogador.cor);
    cartao.innerHTML = `
      <div class="mini-unidade-identificacao">
        <svg viewBox="0 0 40 40" role="img" aria-label="${nivel}"><title>${nivel}</title><use href="#${icone}"/></svg>
        <div><strong>${this.estado.rotuloDaTropa(unidade, perfil.nivel)}</strong><small>${faccao}</small></div>
      </div>
      <div class="mini-unidade-indicadores">${this.forcaVisualDaUnidade(perfil)}</div>
      ${efeito ? `<p class="mini-unidade-efeito" data-efeito-carta="${efeito}">${iconeDaCarta(efeito)} ${efeito}</p>` : ""}
      ${this.avisoDeRuinaNaFicha(unidade)}
      ${this.painelHabilidades(perfil)}
      ${semDestinos ? '<p class="territorio-resumo">Sem destinos válidos.</p>' : ""}`;
  }

  avisoDeRuinaNaFicha(peca) {
    const passos = this.estado.cartasFase.enraizadas.get(peca);
    if (!passos) return "";
    const alcancePerdido = passos === 1 ? "1 passo" : `${passos} passos`;
    return `<p class="mini-unidade-efeito" data-efeito-carta="Raiz da Ruína">${iconeDaCarta("Raiz da Ruína")} Raiz da Ruína</p>
      <p class="territorio-resumo">Perde ${alcancePerdido} de alcance neste Movimento.</p>`;
  }

  fecharMiniCartaoUnidade() {
    this.unidadeConsultada = null;
    this.el.miniCartaoUnidade.hidden = true;
  }

  posicionarMiniCartaoUnidade() {
    const { tabuleiro, miniCartaoUnidade: cartao } = this.el;
    if (cartao.hidden) return;
    const ficha = tabuleiro.querySelector(`.ficha-combate[data-unidade-id="${this.unidadeConsultada}"], .ficha-operario[data-operario-id="${this.unidadeConsultada}"]`);
    if (!ficha) {
      this.fecharMiniCartaoUnidade();
      return;
    }
    this.posicionarElementoJuntoDaFicha(cartao, ficha);
  }

  fecharBotaoForteNoMapa() {
    this.operarioParaForte = null;
    this.el.botaoForteMapa.hidden = true;
  }

  posicionarBotaoForteNoMapa() {
    const { tabuleiro, botaoForteMapa } = this.el;
    if (botaoForteMapa.hidden) return;
    const ficha = tabuleiro.querySelector(`.ficha-construtora[data-operario-id="${this.operarioParaForte}"]`);
    if (ficha) this.posicionarElementoJuntoDaFicha(botaoForteMapa, ficha);
    else this.fecharBotaoForteNoMapa();
  }

  posicionarElementoJuntoDaFicha(cartao, ficha, area = this.el.tabuleiro.parentElement) {
    const borda = area.getBoundingClientRect();
    const alvo = ficha.getBoundingClientRect();
    const margem = 6;
    const largura = cartao.offsetWidth;
    const altura = cartao.offsetHeight;
    const centro = (alvo.left + alvo.right) / 2 - borda.left;
    const esquerda = Math.max(margem, Math.min(area.clientWidth - largura - margem, centro - largura / 2));
    const acima = alvo.top - borda.top - altura - margem;
    const abaixo = alvo.bottom - borda.top + margem;
    const topo = acima >= margem ? acima : Math.max(margem, Math.min(abaixo, area.clientHeight - altura - margem));
    cartao.style.left = `${esquerda + area.scrollLeft}px`;
    cartao.style.top = `${topo + area.scrollTop}px`;
    cartao.style.setProperty("--ponteiro-unidade", `${Math.max(10, Math.min(largura - 10, centro - esquerda))}px`);
    cartao.classList.toggle("abaixo-da-unidade", acima < margem);
  }

  painelHabilidades(perfil) {
    const habilidade = this.habilidadeDaUnidade(perfil);
    if (!habilidade) return "";
    const { icone, nome, descricao } = habilidade;
    return `<div class="info-habilidade habilidade-${icone}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${icone}"/></svg>
        <div>
          <strong>${nome}</strong>
          <p>${descricao}</p>
        </div>
    </div>`;
  }
};
