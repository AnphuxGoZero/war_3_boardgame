/**
 * main.js — Ponto de entrada: monta o estado e liga render + interface.
 * Novos sistemas (movimentação, combate, construção, IA) devem ser criados
 * aqui, recebendo o mesmo "estado" e ouvindo/emitindo eventos.
 */
(async function () {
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
  const mapasDisponiveis = Object.entries(TD.MAPAS);
  const idMapa = parametros.get("mapa");
  if (parametros.get("configurar") === "1") {
    mostrarEntrada();
    return;
  }
  if (!batalha && idMapa !== null && !mapasDisponiveis.some(([id]) => id === idMapa)) {
    mostrarEntrada("Escolha um mapa disponível.");
    return;
  }
  config = { ...config, mapa: batalha ? TD.CENARIO_BATALHA.mapa : idMapa ?? config.mapa };
  let mapa = TD.MAPAS[config.mapa];
  const racaJogador = parametros.get("jogador");
  const racaAdversario = parametros.get("adversario");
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
        ? Object.keys(config.equipes).find(id => config.equipes[id].includes(faccao)) : undefined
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
  const estado = new TD.Estado(config, mapa);
  estado.estrategico = !batalha && estado.porEquipes && mapa.jogadores === 4 &&
    parametros.get("estrategico") === "1";
  if (!batalha && !partidaSalva && parametros.get("pesquisa") === "1") estado.pesquisas = new Map();
  const coleta = parametros.get("reservas");
  if (!batalha && !partidaSalva && ["1", "ocultas"].includes(coleta)) estado.iniciarReservasNaturais(coleta === "ocultas");
  estado.raciais = !batalha && parametros.get("raciais") === "1";
  if (!batalha && !partidaSalva && (parametros.get("criaturas") === "1" || parametros.get("herois") === "1")) {
    estado.criaturas = TD.Combate.sortearCriaturas(estado.valoresDosObjetivos);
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
    const nivelHerois = [1, 2, 3].includes(valorNivel) ? valorNivel : 2;
    const escolhido = !testeCriatura && parametros.get("duelo") === "1"
      ? await TD.Herois.escolherParaTeste(estado.jogadores.find(j => j.ehHumano), nivelHerois)
      : null;
    prepararBatalha(estado, {
      escolhido, nivelHerois,
      comEvolucaoDistancia: parametros.get("evoluir-distancia") === "1",
      voadorasNoMaximo: parametros.get("voadoras-no-maximo") === "1"
    });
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
    await TD.Interface.revelarMaoInicial(estado, interfaceJogo.somDaPartida, jogador);
    maosPendentes.delete(jogador.faccao);
    menu.setAttribute("aria-expanded", "false");
    turno.before(menu, opcoes);
    botaoSalvar.hidden = false;
  }
  if (locais.length > 1) {
    const coleta = document.getElementById("coleta-local");
    const chave = "tabuleiro-digital.coleta-local";
    coleta.hidden = false;
    try {
      if (localStorage.getItem(chave) === "manual") coleta.value = "manual";
    } catch { /* Usa a opção padrão. */ }
    configurarLista(coleta, coleta, "Coleta local", { automatica: "Coleta automática", manual: "Coleta manual" });
    interfaceJogo.coletaLocalAutomatica = coleta.value === "automatica";
    coleta.addEventListener("change", () => {
      interfaceJogo.coletaLocalAutomatica = coleta.value === "automatica";
      try { localStorage.setItem(chave, coleta.value); } catch { /* Vale nesta partida. */ }
    });
    interfaceJogo.maosPendentes = maosPendentes;
    interfaceJogo.apresentarMao = apresentarMao;
  } else if (!partidaSalva && locais.length) {
    await apresentarMao(locais[0]);
  }
  app.classList.remove("aguardando-cartas");
  app.inert = false;
  interfaceJogo.anunciarVez();
  TD.IA.acompanhar(estado, async (peca, caminho) => {
    const lenta = velocidadeIA.value === "lenta";
    if (lenta && estado.movimentosDaVez.length) {
      await new Promise(resolve => setTimeout(resolve, 450));
    }
    return render.animarMovimento(peca, caminho, lenta ? 500 : 300);
  }, { retomada: Boolean(partidaSalva) });
  document.getElementById("indicador-turno").focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (!batalha) {
    render.enquadrarCidadeInicial();
  } else if (estado.rotasTesteOrc) {
    render.enquadrarCidadeInicial(estado.jogadorLocal, 200);
  } else {
    const h = estado.altarDoJogador(estado.jogadorLocal);
    const teleporte = parametros.get("duelo") === "1" && !testeCriatura &&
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
        if (gravar && !await confirmarPartida(`Carregar o espaço ${espaco}?`, "O progresso não salvo da partida atual será perdido.", "Carregar")) return;
        window.location.assign(`?modo=carregar&espaco=${espaco}#iniciar`);
        return;
      }
      if (ocupado && !await confirmarPartida(`Substituir o salvamento do espaço ${espaco}?`, "A partida salva nesse espaço será apagada.", "Substituir")) return;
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
          return { ...info, partida: { mapa, modo, turno, fase, salvoEm } };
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
        nome.textContent = `Espaço ${espaco}`;
        resumo.id = `resumo-salvamento-${espaco}`;
        resumo.textContent = falhouAoCarregar ? "Não foi possível carregar este salvamento."
          : partida ? salvamento.resumo(partida) : aviso || "Vazio";
        detalhes.append(nome, resumo);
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
        botaoEspaco.setAttribute("aria-label", salvar ? `${rotulo} no espaço ${espaco}` : `Carregar espaço ${espaco}`);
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
    const modelo = document.getElementById("configurar-partida").cloneNode(true);
    let carregamento;
    let revisao = 0;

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
      const trono = destino.get("edicao") === "trono";
      const tela = document.getElementById("tela-inicial");
      const mudou = tela.classList.contains("trono") !== trono;
      tela.classList.toggle("trono", trono);
      tela.querySelector(".titulo-inicial-subtitulo").textContent = trono ? "Trono Gelado" : "Boardgame";
      const normal = menu.querySelector(".modo-normal");
      normal.href = "?modo=normal&configurar=1&edicao=" + (trono ? "trono" : "reino");
      normal.querySelector("strong").textContent = trono ? "Nova partida" : "Reino do Caos";
      normal.querySelector("span").textContent = trono ? "Escolha o mapa e as raças." : "Jogo básico";
      menu.querySelector(".modo-batalha").href = "?modo=batalha&configurar=1" + (trono ? "&edicao=trono" : "");
      menu.querySelector(".modo-trono").hidden = trono;
      menu.querySelector(".retorno-trono").hidden = !trono;
      if (mudou && !menu.hidden) (trono ? normal : menu.querySelector(".modo-trono")).focus({ preventScroll: true });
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
    const mapasDisponiveis = Object.entries(TD.MAPAS);
    const config = TD.CONFIG;
    const formulario = document.getElementById("configurar-partida");
    const titulo = document.getElementById("titulo-configurar-partida");
    const opcoes = document.getElementById("opcoes-cenario-batalha");
    formulario.elements.modo.value = modo;
    const reino = destino.get("edicao") === "reino";
    const trono = destino.get("edicao") === "trono";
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
          ? `${mapa.nome} · ${mapa.formato === "equipes" ? "2×2" : `${mapa.jogadores} livres`}`
          : mapa.nome;
        cartao.append(radio, TD.miniaturaDoMapa(mapa), nome);
        opcoesMapa.append(cartao);
      }
      opcoesMapa.append(escolha.querySelector(".opcoes-expansao"), formulario.elements.estrategico.parentElement);
      const { herois, criaturas } = formulario.elements;
      if (reino) {
        formulario.elements.reservas.value = "0";
        for (const campo of opcoesMapa.querySelectorAll(".opcoes-expansao input")) campo.checked = false;
      }
      herois.onchange = () => { if (herois.checked) criaturas.checked = true; };
      criaturas.onchange = () => { if (!criaturas.checked) herois.checked = false; };
      const filtros = escolha.querySelectorAll(".filtro-jogadores button");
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
    function atualizarCartoes(lista, faccoes, locais) {
      faccoes.forEach((faccao, indice) => {
        const { nome, cor } = config.faccoes[faccao];
        const cartao = lista.children[indice] ?? lista.appendChild(criarCartao());
        cartao.style.setProperty("--cor-faccao", cor);
        cartao.querySelector(".brasao")?.remove();
        cartao.querySelector("span").before(TD.brasao(faccao));
        const numero = locais.indexOf(faccao) + 1;
        cartao.querySelector("span").textContent = locais.length > 1
          ? (numero ? "J" + numero : "IA") + " · " + nome : nome;
        const abrir = cartao.querySelector("button");
        if (abrir) abrir.setAttribute("aria-label", `${abrir.dataset.rotulo} · ${nome}`);
      });
      while (lista.children.length > faccoes.length) lista.lastElementChild.remove();
    }
    const resumoTeste = opcoes.querySelector("p");
    const resumoPadrao = resumoTeste.textContent;
    function atualizarLados() {
      if (batalha) resumoTeste.textContent = formulario.elements["teste-criatura"].checked
        ? "Entre no centro para revelar a criatura sorteada."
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
      const estrategico = formulario.elements.estrategico;
      estrategico.parentElement.hidden = estrategico.disabled =
        mapa?.formato !== "equipes" || mapa.jogadores !== 4;
      adversario.nextElementSibling.hidden = adversario.disabled = multiplayer;
      if (!multiplayer && jogador.value === adversario.value) {
        adversario.value = racas.find(([id]) => id !== jogador.value)[0];
      }
      const faccoes = multiplayer ? [...faccoesPorLado(mapa, jogador.value).values()] : [jogador.value, adversario.value];
      const equipe = mapa?.formato === "equipes"
        ? Object.values(config.equipes).find(grupo => grupo.includes(jogador.value)) : null;
      const aliados = faccoes.filter(id => id !== jogador.value && equipe?.includes(id));
      const rivais = faccoes.filter(id => id !== jogador.value && !equipe?.includes(id));
      tituloSeuLado.textContent = equipe ? "Sua equipe" : "Você";
      tituloOutroLado.textContent = equipe ? "Equipe rival" : rivais.length > 1 ? "Adversários" : "Adversário";
      const pessoas = formulario.elements.pessoas;
      if (!batalha) {
        pessoas.value = Math.min(Number(pessoas.value) || 1, faccoes.length);
        const opcoes = {};
        faccoes.forEach((_, i) => {
          const ia = faccoes.length - i - 1;
          opcoes[i + 1] = (i + 1) + (i ? " pessoas" : " pessoa") + (ia ? " + " + ia + " IA" : "");
        });
        configurarLista(formulario.querySelector(".pessoas-locais button"), pessoas, "Pessoas neste aparelho", opcoes);
      }
      const locais = [jogador.value, ...rivais, ...aliados].slice(0, Number(pessoas.value));
      formulario.elements.locais.value = locais.join(",");
      atualizarCartoes(cartoesSeuLado, [jogador.value, ...aliados], locais);
      atualizarCartoes(cartoesOutroLado, rivais, locais);
    }
    formulario.addEventListener("change", evento => {
      if (evento.target.checked && evento.target.name === "duelo") formulario.elements["teste-criatura"].checked = false;
      if (evento.target.checked && evento.target.name === "teste-criatura") formulario.elements.duelo.checked = false;
      if (["mapa", "jogador", "adversario", "pessoas", "duelo", "teste-criatura"].includes(evento.target.name)) atualizarLados();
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

  function prepararBatalha(estado, { escolhido, nivelHerois, comEvolucaoDistancia, voadorasNoMaximo }) {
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
      if (jogador.ehHumano && escolhido === "arquimago" && nivelHerois === 3) {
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
      if (teste?.cartasExclusivas) estado.experiencia.set(jogadorId, TD.Experiencia.preparar(faccao, { maoExclusiva: true }));
      if (jogador.ehHumano && faccao === "azul" && nivelHerois === 3) {
        const { mao, compra } = estado.experiencia.get(jogadorId);
        while (mao.reduce((s, c) => s + TD.Experiencia.mana(c), 0) < 4) {
          const i = compra.findIndex(c => TD.Experiencia.mana(c) === 2);
          if (i < 0) break;
          mao.push(...compra.splice(i, 1));
        }
      }
      // A mão exclusiva só fornece 1 de mana. Reserve 2 para Sono ou Besouro.
      if (jogador.ehHumano && ["terror", "cripta"].includes(escolhido) && nivelHerois >= 2) {
        const { mao, compra } = estado.experiencia.get(jogadorId);
        const portal = compra.indexOf("Portal de Cidade");
        if (portal >= 0) mao.push(...compra.splice(portal, 1));
      }
      if (!comEvolucaoDistancia) {
        const evolucao = estado.evolucaoDistancia.get(jogadorId);
        evolucao.nivel = teste?.distanciaNoMaximo ? evolucao.perfis.length : nivelDistancia;
      }
      if (voadorasNoMaximo || teste?.voadoraNoMaximo) {
        const evolucao = estado.evolucaoVoadora.get(jogadorId);
        evolucao.nivel = evolucao.perfis.length;
      }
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
