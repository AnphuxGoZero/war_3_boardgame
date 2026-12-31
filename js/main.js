/**
 * main.js — Ponto de entrada: monta o estado e liga render + interface.
 * Novos sistemas (movimentação, combate, construção, IA) devem ser criados
 * aqui, recebendo o mesmo "estado" e ouvindo/emitindo eventos.
 */
(async function () {
  function mapasParaNovaPartida() {
    // Os mapas retirados continuam registrados para restaurar partidas antigas.
    const retirados = ["coroa-verde", "passo-das-duas-serras", "redutos-gemeos", "tres-horizontes"];
    return Object.entries(TD.MAPAS).filter(([id]) => !retirados.includes(id));
  }

  const entrada = consulta;
  const salvamento = TD.Salvamento;
  const carregando = entrada.get("modo") === "carregar";
  const espacoSolicitado = Number(entrada.get("espaco") ?? "1");
  const leitura = carregando ? salvamento.ler(espacoSolicitado) : {};
  const partidaSalva = leitura.partida;
  const parametros = partidaSalva ? new URLSearchParams(partidaSalva.parametros) : entrada;
  const modo = parametros.get("modo");
  if (carregando && (!partidaSalva || modo !== partidaSalva.modo)) {
    mostrarMenu(leitura.aviso || (partidaSalva ? "Salvamento incompatível." : "Este espaço está vazio."));
    return;
  }
  if (!carregando && (!["normal", "batalha"].includes(modo) || entrada.get("configurar") === "1")) {
    mostrarMenu();
    navegarNoMenu();
    return;
  }
  let config = TD.CONFIG;
  const batalha = modo === "batalha";
  const testeCriatura = batalha && parametros.get("teste-criatura") === "1";
  const testePilhas = batalha && !testeCriatura && parametros.get("teste-pilhas") === "1";
  const formacoes = {
    azul: { infantaria: 3, distancia: 3, voadora: 3 },
    rubra: { infantaria: 6, distancia: 2, voadora: 1 },
    "mortos-vivos": { infantaria: 3, distancia: 2, voadora: 4 },
    elfos: { infantaria: 3, distancia: 5, voadora: 1 }
  };
  const idMapa = parametros.get("mapa");
  if (parametros.get("configurar") === "1") {
    mostrarEntrada();
    return;
  }
  const mapasPermitidos = partidaSalva ? Object.entries(TD.MAPAS) : mapasParaNovaPartida();
  if (!batalha && idMapa !== null && !mapasPermitidos.some(([id]) => id === idMapa)) {
    mostrarEntrada("Escolha um mapa disponível.");
    return;
  }
  config = { ...config, mapa: batalha ? TD.CENARIO_BATALHA.mapa : idMapa ?? config.mapa };
  let mapa = TD.MAPAS[config.mapa];
  const racaJogador = parametros.get("jogador") ?? (mapa.rituais || mapa.prisioneiros || mapa.regraOuro ? mapa.racasFixas[0] : null);
  const racaAdversario = parametros.get("adversario") ?? (mapa.rituais || mapa.prisioneiros || mapa.regraOuro ? mapa.racasFixas.find(r => r !== racaJogador) : null);
  if (mapa.jogadores > 2) {
    const humano = racaJogador ?? "azul";
    if (!Object.hasOwn(config.faccoes, humano)) {
      mostrarEntrada("Escolha uma raça disponível.");
      return;
    }
    const porLado = faccoesPorLado(mapa, humano);
    const reserva = config.jogadores.find(jogador => jogador.tipo === "humano").recursos;
    const jogadores = [...porLado.values()].map((faccao, i) => ({
      id: i + 1, nome: config.faccoes[faccao].nome, faccao, cor: config.faccoes[faccao].cor,
      tipo: faccao === humano ? "humano" : "computador", recursos: reserva,
      equipe: mapa.formato === "equipes"
        ? Object.keys(mapa.equipes || config.equipes).find(id => (mapa.equipes || config.equipes)[id].includes(faccao)) : undefined
    }));
    mapa = { ...mapa, pecas: mapa.pecas.map(peca => peca.cidade
      ? { ...peca, faccao: porLado.get(peca.faccao), cidade: { ...peca.cidade, nome: config.faccoes[porLado.get(peca.faccao)].cidade } }
      : peca) };
    config = { ...config, jogadores };
  } else if (racaJogador !== null || racaAdversario !== null) {
    if (!Object.hasOwn(config.faccoes, racaJogador) || !Object.hasOwn(config.faccoes, racaAdversario) ||
      racaJogador === racaAdversario || (mapa.racasFixas && !mapa.racasFixas.every(id => [racaJogador, racaAdversario].includes(id)))) {
      mostrarEntrada("Escolha duas raças disponíveis e diferentes.");
      return;
    }
    const porLado = new Map(config.jogadores.map(jogador => [jogador.faccao,
      config.faccoes[jogador.tipo === "humano" ? racaJogador : racaAdversario]]));
    const jogadores = config.jogadores.map(jogador => {
      const { id: faccao, cor } = porLado.get(jogador.faccao);
      return { ...jogador, faccao, cor };
    });
    const pecas = mapa.pecas.map(peca => {
      if (mapa.racasFixas) return peca;
      const raca = porLado.get(peca.faccao);
      if (!raca || raca.id === peca.faccao) return peca;
      const cidade = peca.cidade && { ...peca.cidade, nome: raca.cidade };
      return { ...peca, faccao: raca.id, cidade };
    });
    config = { ...config, jogadores };
    mapa = { ...mapa, pecas };
  }
  if (!batalha && Number(parametros.get("pessoas")) > 1) {
    const locais = (parametros.get("locais") || "").split(",");
    config = { ...config, jogadores: config.jogadores.map(j => locais.includes(j.faccao)
      ? { ...j, tipo: "humano", nome: "Jogador " + (locais.indexOf(j.faccao) + 1) } : j) };
  }
  const edicao = parametros.get("edicao") ?? (parametros.get("herois") === "1" ? "trono" : "reino");
  const estado = new TD.Estado({ ...config, edicao }, mapa, testePilhas ? TD.CENARIO_BATALHA.lados.humano.infantaria[0] : null);
  estado.estrategico = !batalha && estado.porEquipes && !mapa.bosque && !mapa.dragoes && mapa.jogadores === 4 &&
    parametros.get("estrategico") === "1";
  if (!batalha && !partidaSalva && parametros.get("pesquisa") === "1") estado.pesquisas = new Map();
  const coleta = parametros.get("reservas");
  if (!mapa.bosque && !batalha && !partidaSalva && ["1", "ocultas"].includes(coleta)) estado.iniciarReservasNaturais(coleta === "ocultas");
  estado.raciais = !batalha && parametros.get("raciais") === "1";
  if (!batalha && !partidaSalva && (parametros.get("criaturas") === "1" || parametros.get("herois") === "1")) {
    const pilhas = TD.Combate.pilhasDeCriaturas();
    if (estado.dragoes) {
      for (const nivel of [1, 2]) pilhas[nivel] = pilhas[nivel].filter(f => f.tipo !== "voadora");
    }
    if (estado.elementos) estado.prepararGuardioes(parametros.get("herois") === "1");
    else if (!mapa.portal) estado.criaturas = TD.Combate.sortearCriaturas(estado.valoresDosObjetivos, pilhas);
  }
  let artesSalvas;
  if (partidaSalva) {
    try {
      artesSalvas = salvamento.restaurar(estado, partidaSalva);
    } catch {
      mostrarMenu("Não foi possível carregar. O salvamento está danificado ou o mapa mudou.");
      return;
    }
  } else if (batalha) {
    const valorNivel = Number(parametros.get("nivel-herois"));
    const nivelHerois = [1, 2, 3].includes(valorNivel) ? valorNivel : 3;
    const escolhido = !testeCriatura && (testePilhas || parametros.get("duelo") === "1")
      ? await TD.Herois.escolherParaTeste(estado.jogadores.find(j => j.ehHumano), nivelHerois)
      : null;
    prepararBatalha(estado, { escolhido, nivelHerois });
  }
  document.getElementById("tela-inicial").hidden = true;
  TD.instalarIcones();

  if (!batalha && !partidaSalva && parametros.get("herois") === "1") {
    await TD.Herois.escolher(estado);
  }
  if (estado.herois.size) {
    const botao = document.createElement("button");
    botao.className = "btn-salvar-partida";
    botao.type = "button";
    botao.id = "ver-herois";
    botao.textContent = "★ Heróis";
    botao.onclick = () => TD.Herois.revelar(estado);
    document.getElementById("salvar-partida").before(botao);
  }

  // Acesso pelo console do navegador. A leitura de validacao executa o diagnóstico.
  TD.jogo = {
    estado,
    modo,
    get validacao() {
      const faccoes = Object.fromEntries(estado.jogadores.map(({ faccao }) => [faccao, config.faccoes[faccao]]));
      return TD.Conexoes.validar(estado.tabuleiro, faccoes);
    }
  };

  const app = document.getElementById("app");
  app.inert = true;
  app.classList.add("aguardando-cartas");
  app.hidden = false;
  const render = new TD.RenderTabuleiro(document.getElementById("tabuleiro"), estado, config, artesSalvas);
  const interfaceJogo = new TD.Interface(estado, config, render);
  function configurarLista(botao, campo, titulo, opcoes) {
    botao.textContent = opcoes[campo.value];
    botao.setAttribute("aria-label", titulo + " · " + botao.textContent);
    botao.onclick = () => {
      const janela = document.querySelector(".escolha-lista");
      janela.querySelector("h3").textContent = titulo;
      janela.querySelector("header button").onclick = () => janela.close();
      janela.onkeydown = evento => evento.stopPropagation();
      janela.onclick = evento => {
        evento.stopPropagation();
        if (evento.target !== janela) return;
        const area = janela.getBoundingClientRect();
        if (evento.clientX < area.left || evento.clientX > area.right ||
            evento.clientY < area.top || evento.clientY > area.bottom) janela.close();
      };
      janela.querySelector("div").replaceChildren(...Object.entries(opcoes).map(([valor, texto]) => {
        const item = document.createElement("button");
        item.type = "button";
        item.textContent = texto;
        item.setAttribute("aria-pressed", String(valor === campo.value));
        item.onclick = () => {
          janela.close();
          if (campo.value === valor) return;
          campo.value = valor;
          botao.textContent = texto;
          botao.setAttribute("aria-label", titulo + " · " + texto);
          campo.dispatchEvent(new Event("change", { bubbles: true }));
        };
        return item;
      }));
      janela.showModal();
      janela.querySelector('[aria-pressed="true"]').focus();
    };
  }

  const velocidadeIA = document.getElementById("velocidade-ia");
  const chaveVelocidade = "tabuleiro-digital.velocidade-ia";
  try {
    if (localStorage.getItem(chaveVelocidade) === "lenta") velocidadeIA.value = "lenta";
  } catch { /* Mantém a velocidade normal sem armazenamento. */ }
  configurarLista(velocidadeIA, velocidadeIA, "Velocidade da IA", { normal: "IA · Normal", lenta: "IA · Lenta" });
  velocidadeIA.addEventListener("change", () => {
    try { localStorage.setItem(chaveVelocidade, velocidadeIA.value); } catch { /* Vale nesta partida. */ }
  });
  render.configurarCameraIA(document.getElementById("seguir-ia"));

  const resultadoSalvar = document.getElementById("resultado-salvar-partida");
  function informar(texto) {
    resultadoSalvar.hidden = false;
    resultadoSalvar.textContent = texto;
  }
  estado.eventos.on("turno:mudou", () => {
    resultadoSalvar.hidden = true;
    resultadoSalvar.textContent = "";
  });
  const botaoSalvar = document.getElementById("salvar-partida");
  function podeSalvarAgora() {
    return salvamento.podeSalvar(estado) && !interfaceJogo.recolhendoTudo && !interfaceJogo.transferindoColeta;
  }
  const botaoCarregar = document.getElementById("carregar-no-jogo");
  const abrirSalvamentos = configurarTelaDeSalvamentos(botaoCarregar, {
    salvar(espaco) {
      if (!podeSalvarAgora()) return "Salve na sua vez, após concluir a ação em andamento.";
      const dados = new URLSearchParams(parametros);
      dados.set("maosPendentes", [...maosPendentes].join(","));
      salvamento.gravar(estado, dados, render.artesDosObjetivos, espaco);
      informar(`Partida salva no espaço ${espaco}.`);
    }
  });
  botaoCarregar.addEventListener("click", () => abrirSalvamentos());
  botaoSalvar.addEventListener("click", () => {
    if (!podeSalvarAgora()) {
      informar("Salve na sua vez, após concluir o combate ou a ação em andamento.");
      return;
    }
    abrirSalvamentos(salvamento.resumo({ mapa: mapa.nome, modo, turno: estado.turno, fase: estado.fase }), botaoSalvar);
  });

  estado.eventos.on("compra:sopro", oferta => {
    oferta.espera = confirmarPartida("Usar Sopro Congelante?",
      oferta.autor.nome + " pode fazer " + oferta.alvo.nome + " pular a fase de Compra.", "Usar");
  });

  function confirmarPartida(pergunta, aviso, acao) {
    const janela = document.getElementById("confirmar-partida");
    janela.querySelector("h3").textContent = pergunta;
    janela.querySelector("p").textContent = aviso;
    janela.querySelector('[value="confirmar"]').textContent = acao;
    janela.returnValue = "";
    janela.onkeydown = evento => evento.stopPropagation();
    return new Promise(resolve => {
      janela.addEventListener("close", () => resolve(janela.returnValue === "confirmar"), { once: true });
      janela.showModal();
    });
  }

  document.getElementById("reiniciar-mapa").addEventListener("click", async () => {
    if (await confirmarPartida("Reiniciar o mapa?", "O progresso não salvo será perdido.", "Reiniciar")) {
      window.location.assign("?" + parametros.toString() + "#iniciar");
    }
  });

  const locais = estado.jogadores.filter(j => j.ehHumano);
  const maosPendentes = new Set(partidaSalva
    ? (parametros.get("maosPendentes") || "").split(",").filter(Boolean)
    : locais.map(j => j.faccao));
  async function apresentarMao(jogador) {
    // O diálogo modal só permite interagir com controles dentro dele.
    const menu = document.querySelector(".menu-mobile");
    const opcoes = document.getElementById("opcoes-partida");
    const turno = document.getElementById("indicador-turno");
    botaoSalvar.hidden = true;
    document.getElementById("cartas-iniciais").append(menu, opcoes);
    const permitir = batalha && parametros.get("rerrolar") === "1";
    let repetir = false;
    do {
      if (repetir) TD.Experiencia.sortearMaoNovamente(estado.experiencia.get(jogador.id));
      repetir = await TD.Interface.revelarMaoInicial(estado, interfaceJogo.somDaPartida, jogador, permitir, repetir);
    } while (repetir);
    maosPendentes.delete(jogador.faccao);
    menu.setAttribute("aria-expanded", "false");
    turno.before(menu, opcoes);
    botaoSalvar.hidden = false;
  }
  if (locais.length) {
    const coleta = document.getElementById("coleta-local");
    const chave = "tabuleiro-digital.coleta-local";
    coleta.hidden = false;
    try {
      if (localStorage.getItem(chave) === "manual") coleta.value = "manual";
    } catch { /* Usa a opção padrão. */ }
    configurarLista(coleta, coleta, "Coleta", { automatica: "Coleta automática", manual: "Coleta manual" });
    interfaceJogo.coletaLocalAutomatica = coleta.value === "automatica";
    coleta.addEventListener("change", () => {
      interfaceJogo.coletaLocalAutomatica = coleta.value === "automatica";
      interfaceJogo.atualizarTurno();
      try { localStorage.setItem(chave, coleta.value); } catch { /* Vale nesta partida. */ }
    });
  }
  if (locais.length > 1) {
    interfaceJogo.maosPendentes = maosPendentes;
    interfaceJogo.apresentarMao = apresentarMao;
  } else if (!partidaSalva && locais.length) {
    await apresentarMao(locais[0]);
  }
  app.classList.remove("aguardando-cartas");
  app.inert = false;
  if (!batalha && !partidaSalva) {
    await new Promise(resolve => {
      if (!estado.cartasFase.oferecerApeloDoTurno(resolve)) resolve();
    });
  }
  interfaceJogo.anunciarVez();
  TD.IA.acompanhar(estado, async (peca, caminho) => {
    const lenta = velocidadeIA.value === "lenta";
    if (lenta && estado.movimentosDaVez.length) {
      await new Promise(resolve => TD.relogio.agendar(resolve, 450));
    }
    return render.animarMovimento(peca, caminho, lenta ? 500 : 300);
  }, {
    aguardarDestruicoes: () => render.exibindoDestruicoes,
    retomada: Boolean(partidaSalva),
    mostrarRaios: () => interfaceJogo.oferecerRaios(),
    mostrarAltar: (alvo, resultado) => interfaceJogo.oferecerAltarDeChamas(alvo, resultado)
  });
  document.getElementById("indicador-turno").focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (!batalha) {
    render.enquadrarCidadeInicial();
  } else if (estado.rotasTesteOrc) {
    render.enquadrarCidadeInicial(estado.jogadorLocal, 200);
  } else {
    const h = estado.altarDoJogador(estado.jogadorLocal);
    const teleporte = parametros.get("duelo") === "1" && !testeCriatura && !testePilhas &&
      h?.nivel === 3 && estado.herois.get(h.jogadorId) === "arquimago";
    render.enquadrarTerritorio(teleporte ? h.territorioId : TD.CENARIO_BATALHA.lados.humano.infantaria[0], 200);
  }

  function mostrarMenu(mensagem) {
    const botao = document.getElementById("carregar-partida");
    const abrir = configurarTelaDeSalvamentos(botao, { mensagem });
    botao.addEventListener("click", () => abrir());
    if (mensagem) {
      botao.focus();
      abrir();
    }
  }

  function configurarTelaDeSalvamentos(botao, { salvar: gravar, mensagem } = {}) {
    const dialogo = document.getElementById("tela-salvamentos");
    const titulo = document.getElementById("titulo-salvamentos");
    const contexto = document.getElementById("contexto-salvamentos");
    const lista = document.getElementById("espacos-salvamentos");
    const aviso = document.getElementById("aviso-salvamentos");
    const resumoMenu = document.getElementById("resumo-partidas-salvas");
    let salvar;
    let origem = botao;
    let mensagemDaTela = mensagem;
    let resumoEspacos;

    function avisar(texto) {
      aviso.textContent = texto || "";
      aviso.hidden = !texto;
    }

    async function escolher(espaco) {
      const { partida, ocupado, bloqueado, aviso: avisoEspaco } = salvamento.ler(espaco);
      if (bloqueado || (!salvar && !partida)) {
        atualizar();
        avisar(avisoEspaco || "Este espaço está vazio.");
        return;
      }
      if (!salvar) {
        if (gravar && !await confirmarPartida(`Carregar ${partida.mapa}?`, "O progresso não salvo da partida atual será perdido.", "Carregar")) return;
        window.location.assign(`?modo=carregar&espaco=${espaco}#iniciar`);
        return;
      }
      if (ocupado && !await confirmarPartida(`Substituir ${partida?.mapa || "o salvamento"} no espaço ${espaco}?`, "A partida salva nesse espaço será apagada.", "Substituir")) return;
      try {
        const erro = salvar(espaco);
        if (erro) avisar(erro);
        else dialogo.close();
      } catch {
        avisar("Não foi possível salvar. Confira se há espaço e se o navegador permite armazenamento local.");
      }
    }

    function atualizar(antesDeAbrir = false) {
      // No menu, reutilizar só os metadados. Ao escolher um espaço, ler de novo.
      if (!gravar && !antesDeAbrir) {
        resumoEspacos = salvamento.listar().map(({ partida, ...info }) => {
          if (!partida) return info;
          const { mapa, modo, turno, fase, salvoEm } = partida;
          return { ...info, partida: { mapa, modo, turno, fase, salvoEm, herois: salvamento.heroisDaPartida(partida) } };
        });
      }
      const espacos = resumoEspacos ?? salvamento.listar();
      if (!salvar) {
        if (!gravar) botao.hidden = !espacos.some(({ partida }) => partida);
        const ocupados = espacos.filter(({ ocupado }) => ocupado).length;
        resumoMenu.textContent = espacos.every(({ bloqueado }) => bloqueado) ? "Armazenamento indisponível"
          : ocupados ? `${ocupados} de ${espacos.length} espaços ocupados` : "Nenhuma partida salva";
      }
      if (!antesDeAbrir && !dialogo.open) return;
      const acao = salvar ? "Salvar" : "Carregar";
      titulo.textContent = `${acao} partida`;
      const foco = document.activeElement?.dataset.espaco;
      lista.replaceChildren(...espacos.map(({ espaco, partida, ocupado, bloqueado, aviso }) => {
        const item = document.createElement("li");
        const detalhes = document.createElement("div");
        const nome = document.createElement("h3");
        const resumo = document.createElement("p");
        const botaoEspaco = document.createElement("button");
        const falhouAoCarregar = Boolean(mensagemDaTela) && espaco === espacoSolicitado && partida;
        nome.textContent = partida?.mapa || (ocupado ? "Indisponível" : "Vazio");
        resumo.id = `resumo-salvamento-${espaco}`;
        resumo.textContent = falhouAoCarregar ? "Não foi possível carregar este salvamento."
          : partida ? salvamento.resumo(partida, false) : aviso || "";
        detalhes.append(nome, resumo);
        if (partida) {
          const herois = partida.herois ?? salvamento.heroisDaPartida(partida);
          if (herois.length) {
            const grupo = document.createElement("div");
            grupo.className = "herois-salvos";
            for (const heroi of herois) {
              const retrato = document.createElement("span");
              retrato.className = "retrato-heroi";
              retrato.style.backgroundPosition = TD.Herois.posicaoRetrato(heroi.id);
              retrato.setAttribute("role", "img");
              retrato.setAttribute("aria-label", heroi.nome);
              retrato.title = heroi.nome;
              grupo.append(retrato);
            }
            detalhes.append(grupo);
          }
        }
        const data = new Date(partida?.salvoEm);
        if (Number.isFinite(data.getTime())) {
          const horario = document.createElement("time");
          horario.dateTime = data.toISOString();
          horario.textContent = data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
          detalhes.append(horario);
        }
        const rotulo = salvar && ocupado ? "Substituir" : acao;
        botaoEspaco.type = "button";
        botaoEspaco.className = "btn-salvar-partida";
        botaoEspaco.dataset.espaco = espaco;
        botaoEspaco.textContent = rotulo;
        botaoEspaco.setAttribute("aria-label", partida ? `${rotulo} ${nome.textContent}, espaço ${espaco}` : `${rotulo} no espaço ${espaco}`);
        botaoEspaco.setAttribute("aria-describedby", resumo.id);
        botaoEspaco.disabled = bloqueado || (!salvar && (!partida || falhouAoCarregar));
        botaoEspaco.addEventListener("click", () => escolher(espaco));
        item.append(detalhes, botaoEspaco);
        return item;
      }));
      if (foco) (lista.querySelector(`button[data-espaco="${foco}"]:enabled`) || titulo).focus();
    }

    atualizar();
    window.addEventListener("pageshow", evento => {
      if (evento.persisted) atualizar();
    });
    window.addEventListener("storage", () => {
      mensagemDaTela = undefined;
      avisar();
      atualizar();
    });
    dialogo.addEventListener("close", () => {
      const foco = origem.getClientRects().length ? origem : document.querySelector(gravar ? ".menu-mobile" : ".modos-jogo .modo-normal");
      foco.focus({ preventScroll: true });
    });
    return (texto, botaoSalvar) => {
      origem = botaoSalvar || botao;
      salvar = botaoSalvar ? gravar : undefined;
      contexto.textContent = texto || "";
      contexto.hidden = !texto;
      atualizar(true);
      avisar(mensagemDaTela);
      dialogo.showModal();
    };
  }

  function mostrarEntrada(erro) {
    if (carregando) mostrarMenu("O mapa ou as facções da partida salva ficaram indisponíveis.");
    else mostrarConfiguracao(erro);
  }

  function faccoesPorLado(mapa, humano) {
    const faccoes = mapa.pecas.filter(peca => peca.cidade).map(peca => peca.faccao);
    const usaRaca = faccoes.includes(humano);
    return new Map(faccoes.map(faccao => [faccao, !usaRaca && faccao === "azul" ? humano : faccao]));
  }

  function navegarNoMenu() {
    const menu = document.getElementById("modos-jogo");
    const descricaoPartida = menu.querySelector(".modo-normal span");
    const descricaoReino = descricaoPartida.textContent;
    const modelo = document.getElementById("configurar-partida").cloneNode(true);
    let carregamento;
    let revisao = 0;
    const tela = document.getElementById("tela-inicial");
    const abas = menu.querySelectorAll("[data-edicao]");
    const chave = "war3.edicao";
    function trocarEdicao(edicao) {
      if (menu.hidden || tela.classList.contains("trono") === (edicao === "trono")) return;
      history.replaceState(null, "", "?edicao=" + edicao);
      exibir();
    }
    for (const aba of abas) {
      aba.onclick = () => trocarEdicao(aba.dataset.edicao);
      aba.onkeydown = evento => {
        if (!["ArrowLeft", "ArrowRight"].includes(evento.key)) return;
        evento.preventDefault();
        const alvo = abas[evento.key === "ArrowLeft" ? 0 : 1];
        alvo.focus();
        alvo.click();
      };
    }
    let inicio;
    tela.addEventListener("touchstart", evento => {
      inicio = !menu.hidden && evento.touches.length === 1 && !document.querySelector("dialog[open]")
        ? evento.touches[0] : null;
    }, { passive: true });
    tela.addEventListener("touchcancel", () => { inicio = null; });
    tela.addEventListener("touchend", evento => {
      if (!inicio) return;
      const fim = evento.changedTouches[0];
      const dx = fim.clientX - inicio.clientX;
      const dy = fim.clientY - inicio.clientY;
      inicio = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
      if (evento.cancelable) evento.preventDefault();
      trocarEdicao(dx < 0 ? "trono" : "reino");
    }, { passive: false });

    // A entrada direta na configuração já inclui estes scripts.
    function prepararMapas() {
      const scripts = document.getElementById("scripts-jogo").content.querySelectorAll("[data-configurar]");
      return Promise.all(Array.from(scripts, item => new Promise((resolve, reject) => {
        const arquivo = document.createElement("script");
        arquivo.async = false;
        arquivo.onload = resolve;
        arquivo.onerror = reject;
        arquivo.src = item.getAttribute("src");
        document.body.append(arquivo);
      })));
    }

    async function exibir() {
      const atual = ++revisao;
      const destino = new URLSearchParams(location.search);
      const tipo = destino.get("modo");
      try {
        if (!tipo && !destino.has("edicao") && localStorage.getItem(chave) === "trono") destino.set("edicao", "trono");
        if (destino.has("edicao")) localStorage.setItem(chave, destino.get("edicao"));
      } catch { /* O menu também funciona sem armazenamento local. */ }
      const trono = destino.get("edicao") === "trono";
      const mudou = tela.classList.contains("trono") !== trono;
      tela.classList.toggle("trono", trono);
      tela.querySelector(".titulo-inicial-subtitulo").textContent = trono ? "Expansão" : "Boardgame";
      const normal = menu.querySelector(".modo-normal");
      descricaoPartida.textContent = trono ? "Jogue com heróis" : descricaoReino;
      normal.href = "?modo=normal&configurar=1&edicao=" + (trono ? "trono" : "reino");
      menu.querySelector(".modo-batalha").href = "?modo=batalha&configurar=1" + (trono ? "&edicao=trono" : "");
      for (const aba of abas) aba.setAttribute("aria-pressed", String(aba.dataset.edicao === (trono ? "trono" : "reino")));
      if (mudou && !menu.hidden && !TD.animacoesReduzidas) {
        tela.querySelector(".clima-inicial").animate([{ opacity: .55 }, { opacity: 1 }], 320);
      }
      if (destino.get("configurar") === "1" && ["normal", "batalha"].includes(tipo)) {
        if (!TD.miniaturaDoMapa || carregamento) {
          try {
            await (carregamento ??= prepararMapas());
          } catch {
            if (atual === revisao) location.reload();
            return;
          }
        }
        if (atual !== revisao) return;
        document.getElementById("configurar-partida").replaceWith(modelo.cloneNode(true));
        mostrarConfiguracao(null, destino);
      } else if (menu.hidden) {
        const formulario = document.getElementById("configurar-partida");
        const anterior = formulario.elements.modo.value;
        formulario.replaceWith(modelo.cloneNode(true));
        menu.hidden = false;
        menu.querySelector(".modo-" + anterior).focus({ preventScroll: true });
      }
      window.scrollTo(0, 0);
    }

    document.getElementById("tela-inicial").addEventListener("click", evento => {
      const link = evento.target.closest("#modos-jogo a, .voltar-menu");
      if (!link || evento.defaultPrevented || evento.button !== 0 || evento.ctrlKey ||
          evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      history.pushState(null, "", link.href);
      exibir();
    });
    window.addEventListener("popstate", exibir);
    exibir();
  }

  function mostrarConfiguracao(erro, destino = parametros) {
    const modo = destino.get("modo");
    const batalha = modo === "batalha";
    const idMapa = destino.get("mapa");
    const mapasDisponiveis = mapasParaNovaPartida();
    const config = TD.CONFIG;
    const formulario = document.getElementById("configurar-partida");
    const titulo = document.getElementById("titulo-configurar-partida");
    const opcoes = document.getElementById("opcoes-cenario-batalha");
    formulario.elements.modo.value = modo;
    const reino = destino.get("edicao") === "reino";
    const trono = destino.get("edicao") === "trono";
    formulario.elements.edicao.value = trono ? "trono" : "reino";
    if (trono) formulario.querySelector(".voltar-menu").href = "?edicao=trono";
    titulo.textContent = batalha ? "Batalha teste" : reino ? "Reino do Caos" : trono ? "Trono Gelado" : "Nova partida";
    formulario.classList.toggle("modo-batalha", batalha);
    opcoes.hidden = opcoes.disabled = !batalha;
    if (!batalha) {
      const escolha = document.getElementById("escolha-mapa");
      const opcoesMapa = document.getElementById("opcoes-mapa");
      // Manter o tabuleiro de teste registrado para partidas antigas.
      const mapasDoMenu = mapasDisponiveis.filter(([id]) => id !== "dois-jogadores");
      const selecionado = mapasDoMenu.some(([id]) => id === idMapa) ? idMapa : mapasDoMenu[0][0];
      TD.instalarIcones();
      const faixa = document.createElement("div");
      faixa.className = "faixa-mapas";
      opcoesMapa.append(faixa);
      // No toque, a rolagem nativa preserva a inércia.
      let gesto;
      faixa.addEventListener("pointerdown", e => {
        if (e.pointerType !== "mouse" || e.button !== 0 || !e.target.closest(".opcao-mapa")) return;
        gesto = { id: e.pointerId, x: e.clientX, inicio: faixa.scrollLeft };
      });
      faixa.addEventListener("pointermove", e => {
        if (gesto?.id !== e.pointerId || !(e.buttons & 1)) return;
        const dx = e.clientX - gesto.x;
        if (!faixa.hasPointerCapture(e.pointerId)) {
          if (Math.abs(dx) < 6) return;
          faixa.setPointerCapture(e.pointerId);
        }
        faixa.scrollLeft = gesto.inicio - dx;
      });
      for (const tipo of ["pointerup", "pointercancel", "lostpointercapture"]) {
        faixa.addEventListener(tipo, () => { gesto = null; });
      }
      for (const [id, mapa] of mapasDoMenu) {
        const cartao = document.createElement("label");
        const radio = document.createElement("input");
        const nome = document.createElement("span");
        cartao.className = "opcao-mapa";
        radio.type = "radio";
        radio.name = "mapa";
        radio.value = id;
        radio.required = true;
        radio.checked = id === selecionado;
        nome.textContent = mapa.jogadores > 2
          ? `${mapa.nome} · ${mapa.bosque ? "3×1" : mapa.formato === "equipes" ? "2×2" : `${mapa.jogadores} livres`}`
          : mapa.nome;
        cartao.append(radio, TD.miniaturaDoMapa(mapa), nome);
        faixa.append(cartao);
      }
      const regra = document.createElement("div");
      regra.id = "regra-mapa";
      regra.setAttribute("aria-live", "polite");
      opcoesMapa.append(regra, escolha.querySelector(".opcoes-expansao"), formulario.elements.estrategico.parentElement);
      if (reino) formulario.elements.reservas.value = "0";
      for (const campo of opcoesMapa.querySelectorAll(".opcoes-expansao input[type=hidden]")) campo.disabled = !trono;
      const jogadores = formulario.querySelector("#jogadores-partida");
      jogadores.hidden = jogadores.disabled = false;
      const filtros = jogadores.querySelectorAll(".filtro-jogadores button");
      const ultimos = new Map();
      function filtrarMapas(quantidade) {
        const atual = opcoesMapa.querySelector("input[name=mapa]:checked");
        ultimos.set(TD.MAPAS[atual.value].jogadores, atual);
        for (const botao of filtros) {
          botao.setAttribute("aria-pressed", String(Number(botao.value) === quantidade));
        }
        for (const radio of opcoesMapa.querySelectorAll("input[name=mapa]")) {
          radio.parentElement.hidden = radio.disabled = TD.MAPAS[radio.value].jogadores !== quantidade;
        }
        const proximo = ultimos.get(quantidade) ?? opcoesMapa.querySelector("input[name=mapa]:enabled");
        proximo.checked = true;
        requestAnimationFrame(() => {
          const cartao = proximo.parentElement;
          faixa.scrollLeft = cartao.offsetLeft - (faixa.clientWidth - cartao.offsetWidth) / 2;
        });
      }
      for (const botao of filtros) {
        botao.addEventListener("click", () => {
          filtrarMapas(Number(botao.value));
          atualizarLados();
        });
      }
      filtrarMapas(TD.MAPAS[selecionado].jogadores);
      escolha.hidden = escolha.disabled = false;
    }
    const tituloSeuLado = document.getElementById("titulo-seu-lado");
    const tituloOutroLado = document.getElementById("titulo-outro-lado");
    const cartoesSeuLado = document.getElementById("cartoes-seu-lado");
    const cartoesOutroLado = document.getElementById("cartoes-outro-lado");
    const racas = Object.entries(config.faccoes);
    const escolhaRaca = formulario.querySelector(".escolha-raca");
    escolhaRaca.querySelector("button").onclick = () => escolhaRaca.close();
    escolhaRaca.addEventListener("click", evento => {
      if (evento.target === escolhaRaca) escolhaRaca.close();
    });
    const jogador = criarSeletor(cartoesSeuLado, "jogador", "Sua raça", "humano");
    const adversario = criarSeletor(cartoesOutroLado, "adversario", "Raça do adversário", "computador");

    function criarSeletor(lista, nome, rotulo, tipo) {
      const campo = document.createElement("input");
      campo.type = "hidden";
      campo.name = nome;
      campo.value = config.jogadores.find(j => j.tipo === tipo).faccao;
      const cartao = criarCartao();
      const abrir = document.createElement("button");
      abrir.type = "button";
      abrir.setAttribute("aria-haspopup", "dialog");
      abrir.dataset.rotulo = rotulo;
      abrir.onclick = () => {
        escolhaRaca.querySelector("h3").textContent = rotulo;
        const opcoes = escolhaRaca.querySelector(".opcoes-raca");
        opcoes.replaceChildren();
        for (const [id, raca] of racas) {
          const opcao = document.createElement("button");
          opcao.type = "button";
          opcao.className = "cartao-faccao-partida";
          opcao.style.setProperty("--cor-faccao", raca.cor);
          const fixas = TD.MAPAS[formulario.elements.mapa?.value]?.racasFixas;
          opcao.disabled = fixas ? !fixas.includes(id) : campo === adversario && id === jogador.value;
          opcao.setAttribute("aria-pressed", String(id === campo.value));
          opcao.append(TD.brasao(id), raca.nome);
          opcao.onclick = () => {
            campo.value = id;
            if (fixas && campo === adversario) jogador.value = fixas.find(r => r !== id);
            atualizarLados();
            escolhaRaca.close();
          };
          opcoes.append(opcao);
        }
        escolhaRaca.showModal();
        opcoes.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      };
      cartao.append(campo, abrir);
      lista.append(cartao);
      return campo;
    }
    function criarCartao() {
      const cartao = document.createElement("li");
      const rotulo = document.createElement("span");
      cartao.className = "cartao-faccao-partida";
      cartao.append(rotulo);
      return cartao;
    }
    const pessoasPorLugar = new Set();
    function atualizarCartoes(lista, faccoes, locais) {
      faccoes.forEach((faccao, indice) => {
        const { nome, cor } = config.faccoes[faccao];
        const cartao = lista.children[indice] ?? lista.appendChild(criarCartao());
        cartao.style.setProperty("--cor-faccao", cor);
        cartao.querySelector(".brasao")?.remove();
        cartao.querySelector("span").before(TD.brasao(faccao));
        const numero = locais.indexOf(faccao) + 1;
        cartao.querySelector("span").textContent = nome;
        const abrir = cartao.querySelector("button[aria-haspopup]");
        if (abrir) abrir.setAttribute("aria-label", `${abrir.dataset.rotulo} · ${nome}`);
        if (batalha) return;
        const lugar = lista === cartoesSeuLado ? "aliado" + indice : indice;
        let controle = cartao.querySelector(".controle-local");
        if (!controle) {
          controle = document.createElement("button");
          controle.type = "button";
          controle.className = "controle-local";
          controle.disabled = faccao === jogador.value;
          controle.onclick = () => {
            if (!pessoasPorLugar.delete(lugar)) pessoasPorLugar.add(lugar);
            atualizarLados();
          };
          cartao.append(controle);
        }
        const desenho = numero
          ? '<circle cx="10" cy="6" r="3.3"/><path d="M3.5 17a6.5 5.5 0 0 1 13 0Z"/>'
          : '<path d="M10 3v3"/><rect x="3" y="6" width="14" height="11" rx="3"/><path d="M7.5 11v1m5-1v1"/>';
        controle.innerHTML = `<svg aria-hidden="true" viewBox="0 0 20 20">${desenho}</svg>`;
        if (numero) controle.append(String(numero));
        controle.title = nome + " · " + (numero ? "Jogador " + numero : "IA") +
          (controle.disabled ? "" : numero ? " · Trocar para IA" : " · Trocar para pessoa");
        controle.setAttribute("aria-label", controle.title);
        controle.setAttribute("aria-pressed", String(numero > 0));
      });
      while (lista.children.length > faccoes.length) lista.lastElementChild.remove();
    }
    const resumoTeste = opcoes.querySelector("p");
    const resumoPadrao = resumoTeste.textContent;
    function atualizarLados() {
      if (batalha) resumoTeste.textContent = formulario.elements["teste-criatura"].checked
        ? "Entre no centro para revelar a criatura sorteada."
        : formulario.elements["teste-pilhas"].checked
        ? "Cada lado começa no centro com um herói e 9 tropas. A formação varia por raça."
        : formulario.elements.duelo.checked
        ? "Escolha seu herói. As duas raças começam no centro, prontas para combater."
        : jogador.value === "rubra"
        ? "Defenda as Tocas! A IA ataca o forte no turno 1 e a cidade no turno 2. Mantenha tropas e peões nos dois locais."
        : resumoPadrao;
      const selecionado = formulario.querySelector("input[name=mapa]:checked");
      const mapa = !batalha && TD.MAPAS[selecionado?.value];
      if (mapa?.racasFixas) {
        if (!mapa.racasFixas.includes(jogador.value)) jogador.value = mapa.racasFixas[0];
        adversario.value = mapa.racasFixas.find(id => id !== jogador.value);
      }
      const multiplayer = mapa?.jogadores > 2;
      const reservas = formulario.querySelector("#opcao-reservas");
      if (reservas && !batalha) {
        let aviso = formulario.querySelector(".aviso-bosque");
        if (!aviso) {
          aviso = document.createElement("div");
          aviso.className = "aviso-bosque";
          aviso.textContent = "Sem coleta nem compras. As tropas começam no nível máximo. Mortos-Vivos retornam às bases com vagas.";
          reservas.after(aviso);
        }
        reservas.inert = !!mapa?.bosque;
        aviso.hidden = !mapa?.bosque;
      }
      const estrategico = formulario.elements.estrategico;
      estrategico.disabled =
        mapa?.formato !== "equipes" || mapa.jogadores !== 4 || !!mapa.dragoes || !!mapa.bosque;
      if (mapa) {
        const equipe = mapa.formato === "equipes";
        const meta = equipe ? (estrategico.checked && !estrategico.disabled ? 20 : 30) : mapa.jogadores === 2 ? 12 : TD.Pontuacao.meta;
        document.getElementById("regra-mapa").textContent = mapa.bosque ? mapa.regraBosque : mapa.rituais ? mapa.regraMarcha : mapa.regraOuro ? mapa.regraOuro : mapa.prisioneiros ? mapa.regraResgate : mapa.portal ? mapa.regraPortal : mapa.elementos
          ? "Controle 3 elementos ao fim do turno ou vença quando o jogador à sua esquerda perder a cidade."
          : mapa.dragoes
          ? "Orcs e Mortos-Vivos escoltam o filhote até B. Humanos e Elfos caçam os dragões. Eliminar um rival também vence."
          : mapa.santuario
          ? "Vença com 13 pontos ao fim do turno ou elimine o rival. Voe até o crânio para lançar raios na Coleta."
          : mapa.altarDeChamas
          ? "Vença com 3 unidades no altar ao fim do turno ou elimine o rival. Comece lá e role 1 ou 2 para converter uma tropa."
          : mapa.jogadores === 2 || mapa.vitoriaNaPropriaCompra
          ? "Termine o Fortalecimento com " + meta + " pontos ou mais, ou elimine " + (mapa.jogadores === 2 ? "o rival." : "todos os rivais.")
          : "Lidere sem empate ao fim do turno com " + meta + " pontos ou mais, ou elimine os rivais.";
      }
      adversario.nextElementSibling.hidden = adversario.disabled = multiplayer;
      if (!multiplayer && jogador.value === adversario.value) {
        adversario.value = racas.find(([id]) => id !== jogador.value)[0];
      }
      const faccoes = multiplayer ? [...faccoesPorLado(mapa, jogador.value).values()] : [jogador.value, adversario.value];
      const equipe = mapa?.formato === "equipes"
        ? Object.values(mapa.equipes || config.equipes).find(grupo => grupo.includes(jogador.value)) : null;
      const aliados = faccoes.filter(id => id !== jogador.value && equipe?.includes(id));
      const rivais = faccoes.filter(id => id !== jogador.value && !equipe?.includes(id));
      const quatroLivres = rivais.length === 3 || !!mapa?.bosque;
      formulario.querySelector(".lados-partida").classList.toggle("quatro-livres", quatroLivres);
      tituloSeuLado.textContent = mapa?.bosque ? "Três aliados contra Mortos-Vivos" : quatroLivres ? "Cada um por si" : equipe ? "Sua equipe" : "Você";
      tituloOutroLado.textContent = equipe ? "Equipe rival" : rivais.length > 1 ? "Adversários" : "Adversário";
      const locais = [jogador.value, ...rivais.filter((_, i) => pessoasPorLugar.has(i))];
      locais.push(...aliados.filter((_, i) => pessoasPorLugar.has("aliado" + (i+1))));
      formulario.elements.pessoas.value = locais.length;
      formulario.elements.locais.value = locais.join(",");
      atualizarCartoes(cartoesSeuLado, [jogador.value, ...aliados], locais);
      atualizarCartoes(cartoesOutroLado, rivais, locais);
    }
    formulario.addEventListener("change", evento => {
      const modosTeste = ["duelo", "teste-criatura", "teste-pilhas"];
      if (evento.target.checked && modosTeste.includes(evento.target.name)) {
        for (const nome of modosTeste) formulario.elements[nome].checked = nome === evento.target.name;
      }
      if (["mapa", "estrategico", "jogador", "adversario", "pessoas", ...modosTeste].includes(evento.target.name)) atualizarLados();
    });
    atualizarLados();
    if (erro) {
      const aviso = document.getElementById("aviso-configurar-partida");
      aviso.textContent = erro;
      aviso.hidden = false;
    }
    document.getElementById("modos-jogo").hidden = true;
    formulario.hidden = false;
    titulo.focus();
  }

  function prepararBatalha(estado, { escolhido, nivelHerois }) {
    const { recursos, nivelDistancia, anexos, lados, testesPorFaccao } = TD.CENARIO_BATALHA;
    estado.raciais = true;
    estado.pesquisas = new Map();
    estado.iniciarReservasNaturais(true);
    // Os dois objetivos laterais conservam suas criaturas.
    const centro = lados.humano.infantaria[0];
    const laterais = Object.entries(estado.valoresDosObjetivos).filter(([id]) => id !== centro);
    const objetivos = Object.fromEntries(laterais);
    const pilhas = TD.Combate.pilhasDeCriaturas();
    if (testeCriatura) {
      // Ponderar pelo tamanho das pilhas dá a mesma chance a cada ficha.
      objetivos[centro] = Math.random() * (pilhas[1].length + pilhas[2].length) < pilhas[1].length ? 1 : 2;
    }
    estado.criaturas = TD.Combate.sortearCriaturas(objetivos, pilhas);
    TD.Herois.prepararTeste(estado, centro, escolhido, nivelHerois);
    if (escolhido === "vidente" && nivelHerois === 3) {
      const rival = estado.jogadores.find(j => !j.ehHumano);
      const local = estado.tabuleiro.obter(centro);
      const alvo = estado.tabuleiro.todos().find(t => TD.Hex.distancia(local, t) === 2 &&
        t.tipo !== "montanha" && !estado.criaturas.has(t.id));
      if (rival && alvo) estado.fortes.push({ id: `F${estado.proximoForteId++}`, jogadorId: rival.id,
        territorioId: alvo.id, operario: null, turnoDisponivel: estado.turno });
    }
    // Permite testar o Pacto da Morte antes do primeiro movimento do duelo.
    if (escolhido === "cavaleiro" && nivelHerois >= 2) {
      const humano = estado.jogadores.find(j => j.ehHumano);
      estado.fichasHerois.find(h => h.jogadorId === humano.id).ferimentos = 1;
    }
    const primeiro = estado.jogadores.findIndex(jogador => jogador.ehHumano);
    const defesaOrc = !testeCriatura && !escolhido && estado.jogadores[primeiro].faccao === "rubra";
    const base = "T08-1", forte = "T09-5";
    if (defesaOrc) {
      // As duas colunas seguem caminhos separados para não compartilhar flancos.
      estado.rotasTesteOrc = {
        1: { "T09-2": forte, "T12-1": "T08-3" },
        2: { "T08-3": base }
      };
    }
    estado.indicePrimeiroJogador = primeiro;
    estado.indiceJogador = primeiro;

    for (const jogador of estado.jogadores) {
      const { id: jogadorId, faccao } = jogador;
      let { infantaria, distancia, voadora } = lados[jogador.tipo];
      if (testeCriatura) {
        const alvo = jogador.ehHumano ? centro : estado._cidadeDoJogador(jogador).territorio;
        const casas = estado.tabuleiro.vizinhos(estado.tabuleiro.obter(alvo))
          .filter(t => t.tipo !== "montanha" && !estado.criaturas.has(t.id)).map(t => t.id);
        infantaria = jogador.ehHumano ? casas.slice(0, 3) : [alvo, casas[0], casas[1]];
        distancia = infantaria[1];
        voadora = infantaria[2];
        estado.fichasHerois.find(h => h.jogadorId === jogadorId).territorioId = infantaria[0];
      } else if (defesaOrc) {
        const heroi = estado.fichasHerois.find(h => h.jogadorId === jogadorId);
        if (jogador.ehHumano) {
          infantaria = [forte, forte, base];
          distancia = forte;
          voadora = base;
          heroi.territorioId = base;
        } else {
          infantaria = ["T09-2", "T09-2", "T12-1"];
          distancia = "T12-1";
          voadora = estado._cidadeDoJogador(jogador).territorio;
          heroi.territorioId = distancia;
        }
      }
      if (!testePilhas && jogador.ehHumano && escolhido === "arquimago" && nivelHerois === 3) {
        // O destacamento parte da cidade. Uma sentinela no centro e outra no flanco abrem dois destinos.
        const cidade = estado._cidadeDoJogador(jogador).territorio;
        estado.fichasHerois.find(h => h.jogadorId === jogadorId).territorioId = cidade;
        infantaria = [centro, cidade, lados.humano.infantaria[1]];
        distancia = voadora = cidade;
      }
      const testeMortos = !testeCriatura && !escolhido && jogador.ehHumano && faccao === "mortos-vivos";
      if (testeMortos) {
        const floresta = "T08-3";
        infantaria = Array(3).fill(floresta);
        estado.operarios.find(o => o.jogadorId === jogadorId).territorioId = floresta;
        estado.fichasHerois.find(h => h.jogadorId === jogadorId).territorioId = base;
      }
      const teste = testesPorFaccao[faccao];
      if (jogador.ehHumano && (faccao === "elfos" || defesaOrc)) {
        const territorioId = faccao === "elfos" ? "T08-4" : forte;
        estado.fortes.push({ id: `F${estado.proximoForteId++}`, jogadorId, territorioId,
          operario: null, turnoDisponivel: estado.turno });
        if (faccao === "rubra") {
          const peoes = estado.operarios.filter(o => o.jogadorId === jogadorId);
          peoes.forEach((o, i) => o.territorioId = i < 2 ? territorioId : base);
        }
      }
      Object.assign(jogador.recursos, recursos);
      if (testePilhas) {
        for (const [tipo, regra] of [["infantaria", TD.Infantaria], ["distancia", TD.Distancia], ["voadora", TD.Voadora]]) {
          const iniciais = estado[tipo].filter(u => u.jogadorId === jogadorId);
          for (const u of iniciais) u.territorioId = centro;
          for (let n = iniciais.length + 1; n <= formacoes[faccao][tipo]; n++) {
            estado[tipo].push(regra.criar(jogadorId, n, centro));
          }
        }
      } else {
        for (const unidade of estado.infantaria.filter(unidade => unidade.jogadorId === jogadorId)) {
          unidade.territorioId = infantaria[unidade.numero - 1];
        }
        estado.distancia.push(TD.Distancia.criar(jogadorId, 1, distancia));
        estado.voadora.push(TD.Voadora.criar(jogadorId, 1, voadora));
        if (defesaOrc && !jogador.ehHumano) {
          estado.distancia.push(TD.Distancia.criar(jogadorId, 2, distancia));
        } else if (teste?.tresTropasDistancia) {
          estado.distancia.push(TD.Distancia.criar(jogadorId, 2, distancia), TD.Distancia.criar(jogadorId, 3, voadora));
        }
      }
      if (teste?.cartasExclusivas) estado.experiencia.set(jogadorId, TD.Experiencia.preparar(faccao, { edicao, maoExclusiva: true }));
      if (jogador.ehHumano && (faccao === "azul" || (["rubra", "mortos-vivos", "elfos"].includes(faccao) && escolhido)) && nivelHerois === 3) {
        const { mao, compra } = estado.experiencia.get(jogadorId);
        while (mao.reduce((s, c) => s + TD.Experiencia.mana(c), 0) < 4) {
          const i = compra.findIndex(c => TD.Experiencia.mana(c) === 2);
          if (i < 0) break;
          mao.push(...compra.splice(i, 1));
        }
        // Reserve uma carta separada para o Martelo após pagar Avatar no duelo.
        if (escolhido === "rei") {
          const i = compra.findIndex(c => TD.Experiencia.mana(c) === 1);
          if (i >= 0) mao.push(...compra.splice(i, 1));
        }
      }
      // A mão exclusiva só fornece 1 de mana. Reserve 2 para Sono ou Besouro.
      if (jogador.ehHumano && ["terror", "cripta"].includes(escolhido) && nivelHerois >= 2) {
        const { mao, compra } = estado.experiencia.get(jogadorId);
        const portal = compra.indexOf("Portal de Cidade");
        if (portal >= 0) mao.push(...compra.splice(portal, 1));
      }
      const ataque = estado.evolucaoDistancia.get(jogadorId);
      ataque.nivel = teste?.distanciaNoMaximo ? ataque.perfis.length : nivelDistancia;
      const voo = estado.evolucaoVoadora.get(jogadorId);
      voo.nivel = voo.perfis.length;
      for (const { tipo, numero } of anexos) {
        if (testeMortos && numero === 2) continue;
        const criarId = { infantaria: TD.Construcoes.idQuartel, distancia: TD.Construcoes.idEdificioDistancia,
          voadora: TD.Construcoes.idEdificioVoadora }[tipo];
        const id = criarId(jogadorId, numero);
        estado.construcoes.push({ id, tipo, numero, jogadorId, operario: null, turnoDisponivel: estado.turno });
      }
    }
    if (estado.jogadores.some(jogador => jogador.faccao === "elfos")) {
      const cidade = [...estado.tabuleiro.cidades.values()].find(c => c.faccao === "elfos");
      const local = cidade && estado.tabuleiro.obter(cidade.territorio);
      const floresta = local && estado.tabuleiro.todos().filter(t => t.tipo === "floresta")
        .sort((a, b) => TD.Hex.distancia(local, a) - TD.Hex.distancia(local, b))[0];
      if (floresta) {
        estado.reservasOcultas.delete(floresta.id);
        estado.reservasNaturais.set(floresta.id, 6);
      }
    }
  }
})();
