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
      racaJogador === racaAdversario) {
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
  let artesSalvas;
  if (partidaSalva) {
    try {
      artesSalvas = salvamento.restaurar(estado, partidaSalva);
    } catch {
      mostrarMenu("Não foi possível carregar. O salvamento está danificado ou o mapa mudou.");
      return;
    }
  } else if (batalha) {
    prepararBatalha(estado, {
      comEvolucaoDistancia: parametros.get("evoluir-distancia") === "1",
      voadorasNoMaximo: parametros.get("voadoras-no-maximo") === "1"
    });
  }
  document.getElementById("tela-inicial").hidden = true;
  TD.instalarIcones();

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
  if (!batalha) {
    window.scrollTo(0, 0);
    render.enquadrarCidadeInicial();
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
      history.pushState(null, "", link.classList.contains("voltar-menu") ? location.pathname : link.href);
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
    titulo.textContent = batalha ? "Batalha teste" : "Nova partida";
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
      const filtros = escolha.querySelectorAll(".filtro-jogadores button");
      const ultimos = new Map();
      function filtrarMapas(quantidade) {
        const atual = opcoesMapa.querySelector("input:checked");
        ultimos.set(TD.MAPAS[atual.value].jogadores, atual);
        for (const botao of filtros) {
          botao.setAttribute("aria-pressed", String(Number(botao.value) === quantidade));
        }
        for (const radio of opcoesMapa.querySelectorAll("input")) {
          radio.parentElement.hidden = radio.disabled = TD.MAPAS[radio.value].jogadores !== quantidade;
        }
        const proximo = ultimos.get(quantidade) ?? opcoesMapa.querySelector("input:not([disabled])");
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
          opcao.disabled = campo === adversario && id === jogador.value;
          opcao.setAttribute("aria-pressed", String(id === campo.value));
          const arte = new Image();
          arte.src = `assets/terrenos/cidade-${id}.webp`;
          arte.alt = "";
          opcao.append(arte, raca.nome);
          opcao.onclick = () => {
            campo.value = id;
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
      const arte = document.createElement("img");
      const rotulo = document.createElement("span");
      cartao.className = "cartao-faccao-partida";
      arte.alt = "";
      cartao.append(arte, rotulo);
      return cartao;
    }
    function atualizarCartoes(lista, faccoes, locais) {
      faccoes.forEach((faccao, indice) => {
        const { nome, cor } = config.faccoes[faccao];
        const cartao = lista.children[indice] ?? lista.appendChild(criarCartao());
        cartao.style.setProperty("--cor-faccao", cor);
        cartao.querySelector("img").src = `assets/terrenos/cidade-${faccao}.webp`;
        const numero = locais.indexOf(faccao) + 1;
        cartao.querySelector("span").textContent = locais.length > 1
          ? (numero ? "J" + numero : "IA") + " · " + nome : nome;
        const abrir = cartao.querySelector("button");
        if (abrir) abrir.setAttribute("aria-label", `${abrir.dataset.rotulo} · ${nome}`);
      });
      while (lista.children.length > faccoes.length) lista.lastElementChild.remove();
    }
    function atualizarLados() {
      const selecionado = formulario.querySelector("input[name=mapa]:checked");
      const mapa = !batalha && TD.MAPAS[selecionado?.value];
      const multiplayer = mapa?.jogadores > 2;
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
      if (["mapa", "jogador", "adversario", "pessoas"].includes(evento.target.name)) atualizarLados();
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

  function prepararBatalha(estado, { comEvolucaoDistancia, voadorasNoMaximo }) {
    const { recursos, nivelDistancia, anexos, lados, testesPorFaccao } = TD.CENARIO_BATALHA;
    const primeiro = estado.jogadores.findIndex(jogador => jogador.ehHumano);
    estado.indicePrimeiroJogador = primeiro;
    estado.indiceJogador = primeiro;

    for (const jogador of estado.jogadores) {
      const { id: jogadorId, faccao } = jogador;
      const { infantaria, distancia, voadora } = lados[jogador.tipo];
      const teste = testesPorFaccao[faccao];
      Object.assign(jogador.recursos, recursos);
      for (const unidade of estado.infantaria.filter(unidade => unidade.jogadorId === jogadorId)) {
        unidade.territorioId = infantaria[unidade.numero - 1];
      }
      estado.distancia.push(TD.Distancia.criar(jogadorId, 1, distancia));
      estado.voadora.push(TD.Voadora.criar(jogadorId, 1, voadora));
      if (teste?.tresTropasDistancia) {
        estado.distancia.push(TD.Distancia.criar(jogadorId, 2, distancia), TD.Distancia.criar(jogadorId, 3, voadora));
      }
      if (teste?.cartasExclusivas) estado.experiencia.set(jogadorId, TD.Experiencia.preparar(faccao, { maoExclusiva: true }));
      if (!comEvolucaoDistancia) {
        const evolucao = estado.evolucaoDistancia.get(jogadorId);
        evolucao.nivel = teste?.distanciaNoMaximo ? evolucao.perfis.length : nivelDistancia;
      }
      if (voadorasNoMaximo || teste?.voadoraNoMaximo) {
        const evolucao = estado.evolucaoVoadora.get(jogadorId);
        evolucao.nivel = evolucao.perfis.length;
      }
      for (const { tipo, numero } of anexos) {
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
      if (floresta) estado.exaustaoPorTerritorio.set(floresta.id, "parcial");
    }
  }
})();
