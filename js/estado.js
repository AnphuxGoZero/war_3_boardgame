/**
 * estado.js — Estado da partida, incluindo fase, operários e seleção.
 */
window.TD = window.TD || {};

TD.Estado = class Estado {
  #centroTeste;
  #trono;
  get tronoGelado() { return this.#trono; }
  constructor(config, mapa = TD.MAPAS[config.mapa], centroTeste = null) {
    this.#trono = config.edicao === "trono";
    this.#centroTeste = centroTeste;
    this.eventos = new TD.Eventos();
    this.tabuleiro = new TD.Tabuleiro(mapa);
    this.jogadores = config.jogadores.map(j => new TD.Jogador(j));
    this.nomesDasUnidades = config.nomesDasUnidades || {};
    this.indicePrimeiroJogador = mapa.rituais ? this.jogadores.findIndex(j => j.faccao === "mortos-vivos") : Math.floor(Math.random() * this.jogadores.length);
    this.indiceJogador = this.indicePrimeiroJogador;
    this.experiencia = new Map(this.jogadores.map(j => [j.id, TD.Experiencia.preparar(j.faccao, { edicao: config.edicao })]));
    this.cartasFase = new TD.CartasFase(this);
    this.turno = 1;
    this.fase = "movimento";
    this.operarios = TD.Operarios.criarIniciais(this.tabuleiro, this.jogadores);
    this.operariosEmTreino = new Map();
    this.pesquisas = null;
    this.cartasPesquisaPendentes = [];
    this.altarResolvido = false;
    this.raiosResolvidos = false;
    this.auraPesquisa = null;
    this.infantaria = TD.Infantaria.criarIniciais(this.tabuleiro, this.jogadores);
    this.infantariaEmTreino = new Map();
    this.distancia = [];
    this.distanciaEmTreino = new Map();
    this.voadora = [];
    this.voadoraEmTreino = new Map();
    this.construcoes = [];
    this.fortes = [];
    this.proximoForteId = 1;
    this.estrategico = false;
    this.rotasTesteOrc = null;
    this.raciais = false;
    this.arvore = null;
    this.criaturas = new Map();
    this.elementos = mapa.elementos ? { casas: {...mapa.elementos}, poderes: new Map() } : null;
    this.escoltas = {};
    this.prisioneiros = mapa.prisioneiros ? {...mapa.prisioneiros} : null;
    this.dragoes = null;
    if (mapa.dragoes) {
      const pilhas = TD.Combate.pilhasDeCriaturas();
      const criar = (id, pontos, territorioId) => {
        const perfil = pilhas[pontos].find(f => f.tipo === "voadora");
        return { ...perfil, id, pontos, territorioId, maxDados: perfil.dados, jogadorId: 0, revelada: true, dragao: true };
      };
      this.dragoes = { filhote: criar("filhote", 1, mapa.dragoes.inicio),
        mae: criar("mae", 2, mapa.dragoes.ninho), vencedora: null, motivo: "" };
    }
    this.herois = new Map();
    this.fichasHerois = [];
    this.estruturasMovidas = new Set();
    this.construtoresUsados = new Set();
    this.opcaoCompraAtual = null;
    this.tiposEvoluidosNaCompra = new Set();
    this.evolucaoInfantaria = new Map(this.jogadores.map(j => [j.id, {
      nivel: 1, perfis: config.faccoes[j.faccao]?.niveisInfantaria || []
    }]));
    this.evolucaoDistancia = new Map(this.jogadores.map(j => [j.id, {
      nivel: 1, perfis: config.faccoes[j.faccao]?.niveisDistancia || []
    }]));
    this.evolucaoVoadora = new Map(this.jogadores.map(j => [j.id, {
      nivel: 1, perfis: config.faccoes[j.faccao]?.niveisVoadora || []
    }]));
    this.combateEmResolucao = false;
    this.batalhaAtual = null;
    this.cidadesMarcadas = new Set();
    this.cidadesComSaidaBloqueada = new Set();
    this.jogadoresEliminados = new Set();
    this.valoresDosObjetivos = config.pontosDosObjetivos?.[config.mapa] || {};
    this.vitoriaPorPontos = null;
    if (this.tabuleiro.mapa.portal) this.criaturas = TD.Combate.sortearCriaturas(this.valoresDosObjetivos);
    if (this.elementos) this.prepararGuardioes(false);
    this.movimentosDaVez = [];
    this.origensDoMovimento = new Map();
    this.pecaSelecionada = null;
    this.grupoSelecionado = [];
    this.exaustaoPorTerritorio = new Map();
    this.reservasNaturais = null;
    this.reservasIniciais = null;
    this.reservasOcultas = null;
    this.territoriosRecolhidos = new Set();
    this.recolhaEmAndamento = false;
    this.marcha = null;
    if (mapa.rituais) {
      const mortos = this.jogadorAtual;
      const castelo = this._cidadeDoJogador(this.jogadores.find(j => j !== mortos)).territorio;
      this.marcha = {id:mortos.id, castelo, locais:{...mapa.rituais}};
      mortos.recursos = {ouro:0,madeira:0};
      this.infantaria = this.infantaria.filter(u => u.jogadorId !== mortos.id);
      for (const u of this.infantaria) u.territorioId = castelo;
      this.operarios = this.operarios.filter(o => o.jogadorId !== mortos.id);
      for (const [i,casa] of [mapa.rituais.A,mapa.rituais.B].entries()) {
        this.operarios.push({...TD.Operarios.criar(mortos.id,i+1,casa),necromante:true});
      }
    }
    this.bosque = null;
    if (mapa.bosque) {
      const mortos = this.jogadores.find(j => j.faccao === "mortos-vivos");
      this.bosque = {id:mortos.id, cerco:0, baixas:[], ritual:0};
      this.indiceJogador = this.indicePrimeiroJogador = this.jogadores.findIndex(j => j.faccao === "elfos");
      this.operarios = [];
      this.infantaria = [];
      for (const j of this.jogadores) {
        j.equipe = j === mortos ? "rubra" : "azul";
        j.recursos = {ouro:0,madeira:0};
        for (const tipos of [this.evolucaoInfantaria,this.evolucaoDistancia,this.evolucaoVoadora]) {
          const progresso = tipos.get(j.id);
          progresso.nivel = progresso.perfis.length;
        }
        const bases = j === mortos ? mapa.bosque.retornos : [this._cidadeDoJogador(j).territorio];
        for (const local of bases) for (const tipo of ["infantaria","distancia","voadora"]) {
          this._colocarDaReserva(j.id,tipo,local).moveu = false;
        }
      }
    }
    this.resumosColeta = new Map();
    this.ganhosDaColetaAutomatica = null;
  }

  get jogadorLocal() {
    const batalha = this.batalhaAtual;
    const decisao = batalha?.aura?.jogadorId ?? (batalha?.encerrada ? batalha.vencedorId : null) ?? batalha?.cartas?.pendente?.responde ?? batalha?.escolhaHabilidade?.jogadorId ??
      batalha?.cartas?.janela?.vez ?? batalha?.vezDaBaixa ?? this.cartasFase?.pendente?.jogadorId;
    const locais = this.jogadores.filter(j => j.ehHumano);
    return locais.find(j => j.id === decisao) ??
      locais.find(j => j === this.jogadorAtual && (!batalha || batalha.ids.includes(j.id))) ??
      locais.find(j => batalha?.ids.includes(j.id)) ??
      locais.find(j => !this.jogadoresEliminados.has(j.id)) ?? locais[0];
  }

  get jogadorAtual() { return this.jogadores[this.indiceJogador]; }

  equipeDe(id) { return this.jogadores.find(jogador => jogador.id === id)?.equipe ?? id; }

  saoAliados(a, b) { return this.equipeDe(a) === this.equipeDe(b); }

  get jogadoresAtivos() { return this.jogadores.filter(j => !this.jogadoresEliminados.has(j.id)); }

  prepararCriaturasOpcionais(herois) {
    // O Portal e os quatro pares obrigatórios já são montados no construtor.
    if (this.tabuleiro.mapa.portal) return;
    if (this.elementos) {
      if (herois) this.prepararGuardioes(true);
      return;
    }
    const pilhas = TD.Combate.pilhasDeCriaturas();
    if (this.dragoes) {
      for (const dragao of [this.dragoes.filhote, this.dragoes.mae]) {
        const pilha = pilhas[dragao.pontos];
        const indice = pilha.findIndex(f => f.foto === dragao.foto && f.x === dragao.x && f.y === dragao.y);
        if (indice < 0) throw new Error("Ficha de dragão ausente na pilha.");
        pilha.splice(indice, 1);
      }
    }
    this.criaturas = TD.Combate.sortearCriaturas(this.valoresDosObjetivos, pilhas);
  }

  prepararGuardioes(herois) {
    const casas = Object.values(this.elementos.casas);
    const objetivos = herois ? {...this.valoresDosObjetivos} : {};
    for (const id of casas) objetivos[id] = objetivos[id + "-B"] = 1;
    this.criaturas = TD.Combate.sortearCriaturas(objetivos);
    for (const id of casas) {
      const outra = this.criaturas.get(id + "-B");
      outra.territorioId = id;
      this.criaturas.get(id).aliada = outra;
      this.criaturas.delete(id + "-B");
    }
  }

  elementosEm(id) {
    return Object.keys(this.elementos?.casas || {}).filter(e => this.elementos.casas[e] === id);
  }


  portadorElemento(nome) {
    const local = this.elementos.casas[nome];
    const tropas = this.unidadesDeCombate.filter(u => u.territorioId === local &&
      u.jogadorId === this.jogadorAtual.id);
    const vinculo = this.elementos.vinculos?.[nome];
    if (vinculo === null) return null;
    return tropas.find(u => u.id === vinculo) || tropas.find(u => u.heroi) || tropas[0];
  }

  elementosDisponiveis(pecas) {
    if (!this.elementos) return [];
    return Object.keys(this.elementos.casas).filter(nome => {
      const u = this.portadorElemento(nome);
      return u && pecas.includes(u) &&
        this.origemElemento(nome) === (this.origensDoMovimento.get(u)?.origem ?? u.territorioId);
    });
  }

  candidatoElemento(nome) {
    const tropas = this.unidadesDeCombate.filter(u => u.jogadorId === this.jogadorAtual.id &&
      u.territorioId === this.elementos.casas[nome]);
    return tropas.find(u => this.pecasSelecionadas.includes(u)) || tropas.find(u => u.heroi) || tropas[0];
  }

  alternarElemento(nome) {
    if (!this.elementos || this.fase !== "movimento" || this.combateEmResolucao ||
        this.cartasFase.pendente || !this.jogadorAtual.ehHumano) return false;
    const escolhido = this.candidatoElemento(nome);
    if (!escolhido) return false;
    (this.elementos.vinculos ??= {})[nome] = this.portadorElemento(nome) ? null : escolhido.id;
    return true;
  }

  origemElemento(e) {
    return this.movimentosDaVez.find(g => g[0]?.levados?.includes(e))?.[0].origem ?? this.elementos.casas[e];
  }

  elementosControlados(id) {
    const locais = new Set(this.unidadesDeCombate.filter(u => u.jogadorId === id).map(u => u.territorioId));
    return Object.keys(this.elementos.casas).filter(e => locais.has(this.elementos.casas[e]));
  }

  definirPoderesElementais() {
    for (const u of this.unidadesDeCombate) {
      if (u.jogadorId !== this.jogadorAtual.id) continue;
      const origem = this.origensDoMovimento.get(u)?.origem ?? u.territorioId;
      const poderes = this.elementosEm(u.territorioId).filter(e => this.origemElemento(e) === origem);
      this.elementos.poderes.set(u.id, poderes);
    }
  }

  temElemento(u, nome) {
    return !!this.elementos?.poderes.get(u.id)?.includes(nome);
  }

  dragoesEm(id) {
    if (!this.dragoes) return [];
    return [this.dragoes.filhote, this.dragoes.mae].filter(d => d.dados && d.territorioId === id);
  }

  podeEscoltar(pecas) {
    return !!this.dragoes && this.equipeDe(this.jogadorAtual.id) === "rubra" &&
      pecas.some(p => p.tipo && p.jogadorId === this.jogadorAtual.id &&
        p.territorioId === this.dragoes.filhote.territorioId &&
        (this.origensDoMovimento.get(p)?.origem ?? p.territorioId) === p.territorioId);
  }

  get vencedor() {
    if (this.elementos?.vencedor) return this.jogadores.find(j => j.id === this.elementos.vencedor);
    if (this.dragoes?.vencedora) return this.jogadores.find(j => j.equipe === this.dragoes.vencedora);
    if (this.vitoriaPorPontos) return this.vitoriaPorPontos.jogador;
    const restantes = this.jogadoresAtivos;
    return this.fase === "fim" && restantes.length && restantes.every(j => j.equipe === restantes[0].equipe)
      ? restantes[0] : null;
  }

  get porEquipes() { return this.tabuleiro.mapa.formato === "equipes"; }

  opcoesDeRaios() {
    const { santuario } = this.tabuleiro.mapa;
    if (!santuario || this.fase !== "recolha" || this.raiosResolvidos) return null;
    const id = this.jogadorAtual.id;
    const alvos = new Map();
    let forca = 0;
    for (const u of this.unidadesDeCombate) {
      if (u.jogadorId === id) {
        if (u.territorioId === santuario) forca += u.heroi ? u.forca : this.perfilUnidade(u.tipo, id).forca;
      } else if (u.jogadorId && !this.saoAliados(id, u.jogadorId) && !this.tabuleiro.obter(u.territorioId).cidade) {
        if (!alvos.has(u.territorioId)) alvos.set(u.territorioId, []);
        alvos.get(u.territorioId).push(u);
      }
    }
    return forca >= 3 && alvos.size ? { forca, quantidade: Math.floor(forca / 3), alvos } : null;
  }

  invocarRaios(id, rolar = TD.Combate.rolarDado) {
    const op = this.opcoesDeRaios();
    if (!op || (id !== null && !op.alvos.has(id))) return null;
    this.raiosResolvidos = true;
    if (id === null) return null;
    const dados = Array.from({ length: op.quantidade }, () => rolar());
    const alvos = op.alvos.get(id);
    const jogador = this.jogadorAtual, turno = this.turno;
    let baixas = dados.filter(d => d === 1 || d === 2).length;
    return {
      dados, alvos,
      get restantes() { return alvos.length ? baixas : 0; },
      aplicar: u => {
        if (!baixas || !alvos.includes(u) || this.fase !== "recolha" || this.turno !== turno ||
            this.jogadorAtual !== jogador || u.territorioId !== id || !this.unidadesDeCombate.includes(u)) return false;
        baixas--;
        if (!u.heroi || ++u.ferimentos >= u.vida) {
          if (u.heroi) this._retirarHeroiDoMapa(u);
          else this._retirarTropaDoMapa(u);
          alvos.splice(alvos.indexOf(u), 1);
        }
        this.eventos.emit("treino:mudou");
        return true;
      }
    };
  }

  get altarDeChamas() { return this.tabuleiro.mapa.altarDeChamas; }

  alvosDoAltar() {
    const id = this.jogadorAtual.id;
    if (!this.altarDeChamas || this.altarResolvido || this.fase !== "movimento" ||
        this.temDeslocamento || this.combateEmResolucao ||
        !this.unidadesDeCombate.some(u => u.jogadorId === id && u.territorioId === this.altarDeChamas)) return [];
    return this.unidadesDeCombate.filter(u => {
      if (u.jogadorId === id || u.heroi || u.armado) return false;
      const dados = this._dadosDoRecrutamento(u.tipo, id);
      return dados && dados.ocupados < dados.regra.limitePorJogador;
    });
  }

  tentarConversao(alvo, rolar = TD.Combate.rolarDado) {
    if (!this.alvosDoAltar().includes(alvo)) return null;
    this.altarResolvido = true;
    const dado = rolar();
    const jogador = this.jogadorAtual;
    let pendente = dado === 1 || dado === 2;
    const converter = () => {
      const tropas = this[alvo.tipo];
      if (!pendente || this.jogadorAtual !== jogador || this.fase !== "movimento" || !tropas.includes(alvo)) return false;
      pendente = false;
      const { regra } = this._dadosDoRecrutamento(alvo.tipo, jogador.id);
      let numero = 1;
      while (tropas.some(u => u.jogadorId === jogador.id && u.numero === numero)) numero++;
      const nova = regra.criar(jogador.id, numero, alvo.territorioId);
      tropas[tropas.indexOf(alvo)] = nova;
      this.eventos.emit("treino:mudou");
      return nova;
    };
    return { dado, converter: pendente ? converter : null };
  }

  get metaDeVitoria() {
    if (this.tabuleiro.mapa.santuario) return 13;
    if (this.elementos || this.altarDeChamas) return 3;
    if (this.jogadores.length === 2) return 12;
    if (this.porEquipes) return this.estrategico ? 20 : 30;
    return TD.Pontuacao.meta;
  }

  transferirRecurso(origem, destino, recurso) {
    if (!this.porEquipes || this.fase === "fim" || origem === destino || !this.saoAliados(origem, destino) ||
      !["ouro", "madeira"].includes(recurso)) return false;
    const de = this.jogadoresAtivos.find(j => j.id === origem);
    const para = this.jogadoresAtivos.find(j => j.id === destino);
    if (!de || !para || de.recursos[recurso] < 1) return false;
    de.recursos[recurso]--;
    para.recursos[recurso]++;
    this.eventos.emit("recursos:partilhados");
    return true;
  }

  pontosDaEquipe(id) {
    const aliados = this.jogadoresAtivos.filter(j => this.saoAliados(j.id, id));
    const ocupados = new Set(this.unidadesDeCombate.filter(u => this.saoAliados(u.jogadorId, id)).map(u => u.territorioId));
    let pontos = 0;
    for (const jogador of aliados) {
      const cidade = this._cidadeDoJogador(jogador);
      if (cidade && !this.cidadeOcupada(cidade)) ocupados.add(cidade.territorio);
      const { experiencia, evolucao } = this.pontuacaoDoJogador(jogador.id);
      pontos += experiencia + evolucao;
    }
    for (const territorio of ocupados) if (!this.criaturas.has(territorio)) pontos += this.pontosDoTerritorio(this.tabuleiro.obter(territorio));
    return pontos;
  }

  pontosDoTerritorio(territorio) {
    if (this.altarDeChamas || this.dragoes) return 0;
    return TD.Pontuacao.valorDoTerritorio(territorio, this.valoresDosObjetivos);
  }

  pontuacaoDoJogador(jogadorId) {
    if (this.elementos) {
      const total = this.elementosControlados(jogadorId).length;
      return { cidades: 0, objetivos: total, evolucao: 0, experiencia: 0, total };
    }
    if (this.altarDeChamas) {
      const total = this.unidadesDeCombate.filter(u => u.jogadorId === jogadorId && u.territorioId === this.altarDeChamas).length;
      return { cidades: 0, objetivos: total, evolucao: 0, experiencia: 0, total };
    }
    const ocupados = new Set(this.unidadesDeCombate.filter(u => u.jogadorId === jogadorId).map(u => u.territorioId));
    const jogador = this.jogadores.find(j => j.id === jogadorId);
    const cidadePropria = jogador && this._cidadeDoJogador(jogador);
    if (cidadePropria && !this.jogadoresEliminados.has(jogadorId) && !this.cidadeOcupada(cidadePropria)) {
      ocupados.add(cidadePropria.territorio);
    }
    let cidades = 0;
    let objetivos = 0;
    const evolucao = TD.Combate.ordemDosAtaques.reduce((total, tipo) =>
      total + (this.perfilUnidade(tipo, jogadorId).pontosVitoria || 0), 0);
    const experiencia = this.experiencia.get(jogadorId)?.reveladas.length ?? 0;
    for (const id of ocupados) {
      if (this.criaturas.has(id)) continue;
      const territorio = this.tabuleiro.obter(id);
      if (territorio.tipo === "cidade") cidades += this.pontosDoTerritorio(territorio);
      else if (territorio.tipo === "objetivo") objetivos += this.pontosDoTerritorio(territorio);
    }
    return { cidades, objetivos, evolucao, experiencia, total: cidades + objetivos + evolucao + experiencia };
  }

  revelarPontoDeVitoria(jogadorId) {
    const baralho = this.experiencia.get(jogadorId);
    if (!baralho || this.fase === "fim" || this.jogadoresEliminados.has(jogadorId) ||
        !TD.Experiencia.revelarPonto(baralho)) return false;
    this.eventos.emit("carta:jogada", { jogadorId, nome: TD.Experiencia.cartaDeVitoria });
    this.eventos.emit("experiencia:mudou");
    return true;
  }

  get territorioSelecionado() {
    const peca = this.pecaSelecionada;
    return peca ? this.tabuleiro.obter(peca.territorioId) : null;
  }

  get operarioSelecionado() {
    return this.pecaSelecionada?.tipo ? null : this.pecaSelecionada;
  }

  get pecasSelecionadas() {
    if (this.grupoSelecionado.length) return this.grupoSelecionado;
    return this.pecaSelecionada ? [this.pecaSelecionada] : [];
  }

  get operariosNoTabuleiro() {
    return [...this.operariosLivres, ...this.fortes.flatMap(f => f.operario &&
      !(this.tronoGelado && this.cartasFase.armados.has(f.operario.id)) ? [f.operario] : [])];
  }

  get operariosLivres() {
    return this.tronoGelado && this.cartasFase.armados.size ? this.operarios.filter(o => !this.cartasFase.armados.has(o.id)) : this.operarios;
  }

  posicionarHerois() {
    if (this.fichasHerois.length) return;
    for (const j of this.jogadores) {
      const f = TD.Herois.carta(j, this.herois.get(j.id));
      if (!f) continue;
      this.fichasHerois.push({
        id: "H" + j.id, jogadorId: j.id, heroi: true, nome: f.nome, nivel: 1,
        tipo: f.tipo === "Distância" ? "distancia" : "infantaria",
        forca: f.forca, vida: f.vida, ferimentos: 0, xp: 0, moveu: false,
        territorioId: this._cidadeDoJogador(j).territorio
      });
    }
  }

  get unidadesDeCombate() {
    return [...this.infantaria, ...this.distancia, ...this.voadora, ...this.cartasFase.armados.values(),
      ...(this.fichasHerois || []).filter(h => h.territorioId != null)];
  }

  get pecasEmJogo() {
    return [...this.operariosNoTabuleiro, ...this.unidadesDeCombate.filter(u => this.tronoGelado || !u.armado)];
  }

  operariosEm(territorioId) {
    return this.operariosLivres.filter(operario => operario.territorioId === territorioId);
  }

  podeMover(peca) {
    const inicio = this.origensDoMovimento.get(peca);
    if (this.tronoGelado && this.cartasFase.enraizadas.has(peca)) return false;
    return this.fase === "movimento" && !this.evolucaoPendente && !this.combateEmResolucao && !this.cartasFase.pendente &&
      peca.jogadorId === this.jogadorAtual.id && (!peca.moveu || (this.jogadorAtual.ehHumano && inicio)) &&
      !this.cidadesComSaidaBloqueada.has(inicio?.origem ?? peca.territorioId);
  }

  destinosDoOperarioSelecionado() {
    return this.destinosDoOperario(this.operarioSelecionado);
  }

  destinosDoOperario(operario) {
    return this.destinosDaPeca(operario);
  }

  destinosDaPeca(peca) {
    if (!peca || !this.podeMover(peca)) return [];
    const origem = this.origensDoMovimento.get(peca)?.origem ?? peca.territorioId;
    const destinos = this._destinosDesdeOrigem(peca, origem);
    if (peca.necromante) {
      const outro = this.operarios.find(o => o.necromante && o !== peca);
      return [...(origem === peca.territorioId ? [] : [{territorio:this.tabuleiro.obter(origem),passos:0,caminho:[this.tabuleiro.obter(origem)]}]),...destinos]
        .filter(d => d.passos <= 2 && d.territorio.id !== outro?.territorioId && d.territorio.id !== peca.territorioId);
    }
    if (origem === peca.territorioId) return destinos;
    const territorio = this.tabuleiro.obter(origem);
    return [{ territorio, passos: 0, caminho: [territorio] },
      ...destinos.filter(destino => destino.territorio.id !== peca.territorioId)];
  }

  get temDeslocamento() {
    for (const [peca, { origem }] of this.origensDoMovimento) {
      if (peca.territorioId !== origem) return true;
    }
    if (this.elementos && Object.keys(this.elementos.casas).some(e => this.origemElemento(e) !== this.elementos.casas[e])) return true;
    const escolta = this.movimentosDaVez.find(grupo => grupo[0]?.origemFilhote);
    return !!escolta && this.dragoes.filhote.territorioId !== escolta[0].origemFilhote;
  }

  opcoesTeleporte() {
    const id = this.jogadorAtual.id;
    if (this.herois.get(id) !== "arquimago" || this.temDeslocamento) return;
    const h = this.altarDoJogador();
    if (!h?.territorioId || h.nivel < 3 || !this.podeMover(h)) return;
    const poder = TD.Herois.poderes.arquimago.find(p => p.teleporte);
    const mao = this.experiencia.get(id).mao;
    if (mao.reduce((s, c) => s + TD.Experiencia.mana(c), 0) < poder.custo) return;
    const amigo = u => this.saoAliados(id, u.jogadorId);
    const unidades = this.unidadesDeCombate.filter(amigo);
    const locais = new Set([...unidades, ...this.operariosNoTabuleiro.filter(amigo),
      ...this.fortes.filter(f => amigo(f) && !this.obraEmAndamento(f))].map(u => u.territorioId));
    for (const c of this.tabuleiro.cidades.values())
      if (this.jogadores.some(j => j.faccao === c.faccao && amigo({ jogadorId: j.id }))) locais.add(c.territorio);
    const destinos = [...locais].filter(t => t && t !== h.territorioId && !["montanha", "agua"].includes(this.tabuleiro.obter(t).tipo))
      .map(t => ({ id: t, vagas: Math.max(0, 3 - unidades.filter(u => !u.heroi && u.territorioId === t).length) }));
    const tropas = unidades.filter(u => !u.heroi && u.territorioId === h.territorioId && this.podeMover(u));
    if (destinos.length) return { h, poder, mao, destinos, tropas };
  }

  teleportar(destino, tropas, indices) {
    const op = this.opcoesTeleporte();
    const local = op?.destinos.find(d => d.id === destino);
    if (!local || !Array.isArray(tropas) || tropas.length > local.vagas ||
        new Set(tropas).size !== tropas.length || tropas.some(u => !op.tropas.includes(u)) ||
        !TD.Experiencia.pagarMana(this.experiencia.get(op.h.jogadorId), indices, op.poder.custo)) return false;
    // As idas e voltas anteriores não podem reabrir o movimento após o pagamento.
    this.movimentosDaVez.length = 0;
    this.origensDoMovimento.clear();
    const grupo = [op.h, ...tropas];
    for (const u of grupo) {
      u.territorioId = destino;
      u.moveu = true;
      if (this.tronoGelado && u.armado) {
        const forte = this.fortes.find(f => f.operario === u.armado);
        if (forte) {
          this.fortes.splice(this.fortes.indexOf(forte), 1);
          this.operarios.push(u.armado);
        }
        Object.assign(u.armado, { territorioId: destino, moveu: true });
      }
    }
    this._aposMoverPecas(grupo);
    return true;
  }

  opcoesFenix() {
    const id = this.jogadorAtual.id;
    if (this.herois.get(id) !== "mago" || this.fase !== "movimento" || this.temDeslocamento ||
        this.combateEmResolucao || this.batalhaAtual || this.cartasFase.pendente) return;
    const h = this.altarDoJogador();
    const poder = TD.Herois.poderes.mago.find(p => p.fenix);
    if (poder.etapa !== "mover" || !h?.territorioId || h.nivel < poder.nivel || h.fenix) return;
    const mao = this.experiencia.get(id).mao;
    if (mao.reduce((s, c) => s + TD.Experiencia.mana(c), 0) >= poder.custo) return { h, poder, mao };
  }

  invocarFenixNoMapa(indices) {
    const op = this.opcoesFenix();
    if (!op || !TD.Experiencia.pagarMana(this.experiencia.get(op.h.jogadorId), indices, op.poder.custo)) return false;
    op.h.fenix = true;
    this.eventos.emit("fenix:invocada");
    this.eventos.emit("experiencia:mudou");
    return true;
  }

  opcoesBesouro() {
    const id = this.jogadorAtual.id;
    if (this.fase !== "movimento" || this.temDeslocamento || this.combateEmResolucao ||
        this.batalhaAtual || this.herois.get(id) !== "cripta") return;
    const h = this.altarDoJogador();
    const poder = TD.Herois.poderes.cripta.find(p => p.besouro);
    if (poder.etapa !== "mover" || !h?.territorioId || h.nivel < poder.nivel || h.turnoBesouro === this.turno || h.besouros >= 3) return;
    const mao = this.experiencia.get(id).mao;
    if (mao.reduce((s, nome) => s + TD.Experiencia.mana(nome), 0) >= poder.custo)
      return { h, poder, mao };
  }

  invocarBesouroNoMapa(indices) {
    const op = this.opcoesBesouro();
    if (!op || !TD.Experiencia.pagarMana(this.experiencia.get(op.h.jogadorId), indices, op.poder.custo)) return false;
    op.h.besouros = (op.h.besouros || 0) + 1;
    op.h.turnoBesouro = this.turno;
    this.eventos.emit("besouro:invocado");
    this.eventos.emit("experiencia:mudou");
    return true;
  }

  opcoesPacto() {
    const id = this.jogadorAtual.id;
    if (this.fase !== "movimento" || this.temDeslocamento ||
        this.herois.get(id) !== "cavaleiro") return;
    const h = this.altarDoJogador();
    if (!h?.territorioId || h.turnoPacto === this.turno || h.nivel < 2 || !h.ferimentos) return;
    const tropas = this.unidadesDeCombate.filter(u => !u.heroi && u.jogadorId === id && u.territorioId === h.territorioId);
    if (tropas.length) return { h, tropas };
  }

  usarPacto(tropa) {
    const opcoes = this.opcoesPacto();
    if (!opcoes?.tropas.includes(tropa)) return false;
    this._retirarUnidade(tropa);
    opcoes.h.ferimentos--;
    opcoes.h.turnoPacto = this.turno;
    this.eventos.emit("grupo:moveu");
    this._emitirSelecao();
    return true;
  }

  _destinosDesdeOrigem(peca, origem) {
    const daOrigem = origem === peca.territorioId ? peca : { ...peca, territorioId: origem };
    const rapida = this.cartasFase.rapidas.has(peca);
    const reducao = this.cartasFase.enraizadas.get(peca) || 0;
    if (reducao && this.tronoGelado) return [];
    const aura = this.herois.get(peca.jogadorId) === "cavaleiro" && this.fichasHerois.some(h =>
      h.jogadorId === peca.jogadorId && h.nivel >= 2 && (this.origensDoMovimento.get(h)?.origem ?? h.territorioId) === origem);
    if (peca.heroi && peca.nivel >= 2 && this.herois.get(peca.jogadorId) === "guardia") {
      return TD.Movimento.destinosComRapidez(this.tabuleiro, { ...daOrigem, tipo: "voadora" }, [], [], [])
        .filter(d => d.passos <= 3 - reducao && !["montanha", "agua"].includes(d.territorio.tipo));
    }
    const alcanceNormal = aura || peca.heroi || !peca.tipo || peca.tipo === "voadora" ? 2 : 1;
    const alcance = (rapida ? 3 : alcanceNormal) - reducao;
    const aliado = id => this.saoAliados(id, peca.jogadorId);
    const hostis = this.dragoes && this.equipeDe(peca.jogadorId) === "azul";
    const obstaculos = [...this.fortes, ...this.criaturas.values()];
    if (hostis) obstaculos.push(this.dragoes.filhote, this.dragoes.mae);
    let destinos;
    if (rapida || peca.heroi || (aura && peca.tipo)) destinos = TD.Movimento.destinosComRapidez(this.tabuleiro, daOrigem, this.pecasEmJogo, obstaculos, this.unidadesDeCombate, aliado);
    else if (peca.tipo === "voadora") destinos = TD.Movimento.destinosDaVoadora(this.tabuleiro, daOrigem, [...this.pecasEmJogo, ...obstaculos], aliado);
    else destinos = peca.tipo ? TD.Movimento.destinosDaInfantaria(this.tabuleiro, daOrigem)
      : TD.Movimento.destinos(this.tabuleiro, this.operariosLivres, daOrigem, this.unidadesDeCombate, obstaculos, aliado);
    if (this.criaturas.size || hostis) destinos = destinos.filter(d =>
      !d.caminho.slice(1, -1).some(t => this.criaturas.has(t.id) || (hostis && this.dragoesEm(t.id).length)));
    return reducao || aura || peca.heroi ? destinos.filter(destino => destino.passos <= alcance) : destinos;
  }

  destinosDaSelecao() {
    const [primeira, ...restantes] = this.pecasSelecionadas;
    const destinosDasRestantes = restantes.map(peca =>
      new Set(this.destinosDaPeca(peca).map(destino => destino.territorio.id)));
    return this.destinosDaPeca(primeira).filter(destino =>
      destinosDasRestantes.every(ids => ids.has(destino.territorio.id)));
  }

  _emitirSelecao() {
    this.eventos.emit("selecao:mudou", { territorio: this.territorioSelecionado });
  }

  selecionarOperario(id) {
    if (!this.operariosNoTabuleiro.some(o => o.id === id)) return false;
    return this.selecionarPeca(id);
  }

  selecionarPeca(id) {
    const peca = this.pecasEmJogo.find(o => o.id === id);
    if (!peca || !this.podeMover(peca)) return false;
    this.pecaSelecionada = !this.grupoSelecionado.length && this.pecaSelecionada === peca ? null : peca;
    this.grupoSelecionado = [];
    this._emitirSelecao();
    return true;
  }

  grupoDaPeca(peca) {
    if (!peca || !this.podeMover(peca)) return [];
    const candidatas = peca.tipo ? this.unidadesDeCombate : this.operariosNoTabuleiro;
    return candidatas.filter(outra => outra.territorioId === peca.territorioId && this.podeMover(outra));
  }

  selecionarGrupo(id) {
    const peca = this.pecasEmJogo.find(outra => outra.id === id);
    const grupo = this.grupoDaPeca(peca);
    if (grupo.length < 2) return false;
    this.pecaSelecionada = peca;
    this.grupoSelecionado = grupo;
    this._emitirSelecao();
    return true;
  }

  limparSelecao() {
    if (!this.pecaSelecionada) return;
    this._limparSelecao();
    this._emitirSelecao();
  }

  _limparSelecao() {
    this.pecaSelecionada = null;
    this.grupoSelecionado = [];
  }

  moverOperario(territorioId, operarioId = this.operarioSelecionado?.id) {
    if (!this.operariosNoTabuleiro.some(o => o.id === operarioId)) return false;
    return this.moverPeca(territorioId, operarioId);
  }

  moverPeca(territorioId, pecaId = this.pecaSelecionada?.id, escoltar = false) {
    const peca = this.pecasEmJogo.find(o => o.id === pecaId);
    if (!this.destinosDaPeca(peca).some(d => d.territorio.id === territorioId)) return false;
    return this._moverPecas([peca], territorioId, escoltar);
  }

  moverSelecao(territorioId, escoltar = false) {
    if (!this.grupoSelecionado.length) return this.moverPeca(territorioId, undefined, escoltar);
    if (!this.destinosDaSelecao().some(d => d.territorio.id === territorioId)) return false;
    return this._moverPecas(this.grupoSelecionado, territorioId, escoltar);
  }

  escoltaPrisioneiro(faccao, pecas = []) {
    const casa = this.prisioneiros?.[faccao];
    if (!casa) return;
    const titular = this.unidadesDeCombate.find(p => p.id === this.escoltas[faccao] && p.territorioId === casa);
    return titular || pecas.find(p => p.tipo && p.territorioId === casa && !this.origensDoMovimento.has(p));
  }

  _moverPecas(pecas, territorioId, escoltar) {
    if (this.marcha && pecas.filter(p => p.necromante).length > 1) return false;
    const levados = Array.isArray(escoltar) ? escoltar : this.elementosDisponiveis(pecas);
    if (levados.some(e => !this.elementosDisponiveis(pecas).includes(e))) return false;
    if (escoltar === true && !this.podeEscoltar(pecas)) return false;
    const guardiao = this.criaturas.get(territorioId);
    if (guardiao?.aliada) guardiao.revelada = guardiao.aliada.revelada = true;
    const portadores = levados.map(nome => this.portadorElemento(nome));
    const faccao = this.jogadorAtual.faccao;
    const escolta = this.escoltaPrisioneiro(faccao, pecas);
    const encontrou = this.prisioneiros?.[faccao] === territorioId &&
      this.tabuleiro.mapa.prisioneiros[faccao] === territorioId &&
      pecas.some(p => p.tipo && p.territorioId !== territorioId &&
        this.origensDoMovimento.get(p)?.origem !== territorioId) &&
      !this.unidadesDeCombate.some(p => p.jogadorId === this.jogadorAtual.id && p.territorioId === territorioId);
    const movimentos = pecas.map(peca => {
      const origem = peca.territorioId;
      const primeiroMovimento = !this.origensDoMovimento.has(peca);
      if (primeiroMovimento) {
        this.origensDoMovimento.set(peca, { origem, forte: this.fortes.find(forte => forte.operario === (peca.armado || peca)) });
      }
      this._posicionarPeca(peca, territorioId);
      return { peca, origem, primeiroMovimento };
    });
    if (escolta && pecas.includes(escolta)) {
      movimentos[0].escoltaAnterior = this.escoltas[faccao] ?? null;
      this.escoltas[faccao] = escolta.id;
      movimentos[0].resgate = faccao;
      movimentos[0].escoltaId = escolta.id;
      this.prisioneiros[faccao] = territorioId;
    }
    if (levados.length) {
      movimentos[0].levados = [...levados];
      for (const e of levados) {
        this.elementos.casas[e] = territorioId;
        (this.elementos.vinculos ??= {})[e] = portadores[levados.indexOf(e)].id;
      }
    }
    if (escoltar === true) {
      movimentos[0].origemFilhote = this.dragoes.filhote.territorioId;
      this.dragoes.filhote.territorioId = territorioId;
    }
    this.movimentosDaVez.push(movimentos);
    this.cartasFase.aposMover(pecas, territorioId);
    const vidente = pecas.find(p => p.heroi && this.herois.get(p.jogadorId) === "vidente");
    if (vidente) vidente.visaoUsada = false;
    this._aposMoverPecas(pecas);
    if (encontrou) this.eventos.emit("prisioneiro:encontrado", this.jogadorAtual);
    return true;
  }

  podeEspiar(criatura) {
    const jogador = this.jogadorAtual;
    if (!criatura || criatura.revelada || criatura.vistaPor?.includes(jogador.id) ||
        this.fase !== "movimento" || !jogador.ehHumano || this.combateEmResolucao ||
        this.cartasFase.pendente || this.jogadorLocal !== jogador) return false;
    const vidente = this.altarDoJogador();
    return vidente?.moveu && !vidente.visaoUsada && this.aoAlcanceDoVidente(vidente, criatura.territorioId);
  }

  _posicionarPeca(peca, territorioId) {
    const { origem, forte } = this.origensDoMovimento.get(peca);
    const saiuDaOrigem = territorioId !== origem;
    if (forte) {
      const indiceDoForte = this.fortes.indexOf(forte);
      if (saiuDaOrigem && indiceDoForte >= 0) {
        this.fortes.splice(indiceDoForte, 1);
        this.operarios.push(peca.armado || peca);
      } else if (!saiuDaOrigem && indiceDoForte < 0) {
        this.operarios.splice(this.operarios.indexOf(peca.armado || peca), 1);
        this.fortes.push(forte);
      }
    }
    peca.territorioId = territorioId;
    peca.moveu = saiuDaOrigem;
    if (peca.armado) Object.assign(peca.armado, { territorioId, moveu: saiuDaOrigem });
  }

  _aposMoverPecas(pecas) {
    this._limparSelecao();
    const [peca] = pecas;
    if (pecas.length > 1) this.eventos.emit("grupo:moveu", { pecas });
    else if (peca.tipo) this.eventos.emit(`${peca.tipo}:moveu`, { unidade: peca });
    else this.eventos.emit("operario:moveu", { operario: peca });
    this._emitirSelecao();
  }

  desfazerMovimento(jogadorId) {
    if (this.fase !== "movimento" || this.combateEmResolucao || this.cartasFase.pendente ||
        this.jogadorAtual.id !== jogadorId) return false;
    const movimentos = this.movimentosDaVez.pop();
    if (!movimentos) return false;
    for (const e of movimentos[0].levados || []) this.elementos.casas[e] = movimentos[0].origem;
    const {resgate, escoltaAnterior} = movimentos[0];
    if (resgate) {
      this.prisioneiros[resgate] = movimentos[0].origem;
      this.escoltas[resgate] = escoltaAnterior ?? this.movimentosDaVez.find(g => g[0].resgate === resgate)?.[0].escoltaId ?? null;
    }
    if (movimentos[0].origemFilhote) this.dragoes.filhote.territorioId = movimentos[0].origemFilhote;
    for (const { peca, origem, primeiroMovimento } of movimentos) {
      this._posicionarPeca(peca, origem);
      if (primeiroMovimento) this.origensDoMovimento.delete(peca);
    }
    this.cartasFase.revisarApelos();
    this._aposMoverPecas(movimentos.map(({ peca }) => peca));
    return true;
  }

  estruturasElficas() {
    if (!this.habilidadeRacial("elfos") || this.fase !== "movimento" ||
        this.combateEmResolucao || this.cartasFase.pendente) return [];
    const j = this.jogadorAtual;
    const cidade = this._cidadeDoJogador(j);
    const estruturas = [{ id: cidade.id, territorioId: cidade.territorio, arvore: true },
      ...this.fortesDoJogador(j.id).filter(f => !this.obraEmAndamento(f))];
    const inimiga = u => !this.saoAliados(u.jogadorId, j.id);
    const ocupados = new Set(this.pecasEmJogo.filter(inimiga).map(u => u.territorioId));
    for (const f of this.fortes) ocupados.add(f.territorioId);
    for (const id of this.criaturas.keys()) ocupados.add(id);
    return estruturas.filter(e => !this.estruturasMovidas.has(e.id) &&
      !this.unidadesDeCombate.some(u => u.territorioId === e.territorioId && inimiga(u)))
      .map(e => ({ ...e, destinos: this.tabuleiro.vizinhos(this.tabuleiro.obter(e.territorioId))
        .filter(t => !ocupados.has(t.id) && !["agua", "montanha", "cidade"].includes(t.tipo)) }))
      .filter(e => e.destinos.length);
  }

  posicionarArvore(id) {
    const cidade = [...this.tabuleiro.cidades.values()].find(c => c.faccao === "elfos");
    const origem = this.tabuleiro.obter(cidade.territorio);
    const destino = this.tabuleiro.obter(id);
    if (origem === destino) return;
    origem.tipo = this.arvore?.terreno || "vazio";
    origem.cidade = null;
    this.arvore = { id, terreno: destino.tipo };
    destino.tipo = "cidade";
    destino.cidade = cidade.id;
    cidade.territorio = id;
    this.tabuleiro._calcularPosicoes();
  }

  moverEstrutura(id, destino) {
    const estrutura = this.estruturasElficas().find(e => e.id === id);
    if (!estrutura?.destinos.some(t => t.id === destino)) return false;
    this._limparSelecao();
    if (estrutura.arvore) this.posicionarArvore(destino);
    else this.fortes.find(f => f.id === id).territorioId = destino;
    this.estruturasMovidas.add(id);
    this.eventos.emit("estrutura:moveu");
    this._emitirSelecao();
    return true;
  }

  podeEncerrarMovimento() {
    const jogadorId = this.jogadorAtual.id;
    return this.fase === "movimento" && !this.evolucaoPendente && !this.combateEmResolucao && !this.cartasFase.pendente &&
      this.respeitaLotacao(this.operariosLivres, jogadorId) && this.respeitaLotacao(this.unidadesDeCombate, jogadorId) &&
      !this.temOperarioComRotaInvalida() &&
      (!this.camposDeBatalha().length || this.forcaDefinida());
  }

  temOperarioComRotaInvalida() {
    if (!this.jogadorAtual.ehHumano) return false;
    return this.operariosLivres.some(operario => {
      const inicio = this.origensDoMovimento.get(operario);
      return inicio && operario.moveu && !this._destinosDesdeOrigem(operario, inicio.origem)
        .some(({ territorio }) => territorio.id === operario.territorioId);
    });
  }

  camposDeBatalha() {
    if (this.fase !== "movimento") return [];
    const unidades = this.unidadesDeCombate;
    const neutros = [...this.criaturas.keys()].filter(id => unidades.some(u => u.territorioId === id));
    if (this.jogadores.length === 2) return [...new Set([...TD.Combate.campos(unidades, this.jogadorAtual.id), ...neutros])];
    // Um Portal pode abrir um encontro entre duas facções que estão fora da vez.
    const primeiros = new Map();
    const campos = new Set(neutros);
    if (this.dragoes) for (const u of unidades) {
      if (this.equipeDe(u.jogadorId) === "azul" && this.dragoesEm(u.territorioId).length) campos.add(u.territorioId);
    }
    for (const { jogadorId, territorioId } of unidades) {
      if (!primeiros.has(territorioId)) primeiros.set(territorioId, jogadorId);
      else if (!this.saoAliados(jogadorId, primeiros.get(territorioId))) campos.add(territorioId);
    }
    return [...campos];
  }

  camposParaEscolher() {
    return this.combateEmResolucao && !this.batalhaAtual ? this.camposDeBatalha() : [];
  }

  get combateAutomatico() {
    if (!this.combateEmResolucao) return false;
    const local = id => this.jogadores.some(j => j.id === id && j.ehHumano);
    if (this.batalhaAtual) return !this.batalhaAtual.ids.some(local);
    if (this.jogadores.length === 2) return false;
    return !this.jogadorAtual.ehHumano && ![...this.operariosIndefesos(), ...this.fortesIndefesos()]
      .some(peca => local(peca.jogadorId));
  }

  forcaDefinida() {
    const tipos = new Set(["infantaria", ...this.unidadesDeCombate.map(u => u.tipo)]);
    return this.jogadores.every(j => [...tipos].every(tipo => {
      const { forca } = this.perfilUnidade(tipo, j.id);
      return Number.isInteger(forca) && forca >= 1 && forca <= 6;
    }));
  }

  cidadeOcupada(cidade) {
    const dono = this.jogadores.find(j => j.faccao === cidade.faccao);
    return !!dono && this._temUnidadeInimiga({ territorioId: cidade.territorio, jogadorId: dono.id });
  }

  encontrosPendentes() {
    const encontros = new Set();
    if (this.fase !== "movimento") return encontros;
    const jogador = this.jogadorAtual;
    const adversarios = new Set([...this.pecasEmJogo, ...this.fortes]
      .filter(p => !this.saoAliados(p.jogadorId, jogador.id)).map(p => p.territorioId));
    for (const cidade of this.tabuleiro.cidades.values()) {
      const dono = this.jogadores.find(j => j.faccao === cidade.faccao);
      if (dono && !this.saoAliados(dono.id, jogador.id)) adversarios.add(cidade.territorio);
    }
    for (const unidade of this.unidadesDeCombate) {
      if (unidade.jogadorId === jogador.id && adversarios.has(unidade.territorioId)) encontros.add(unidade.territorioId);
    }
    return encontros;
  }

  /** Conclui o Movimento do jogador ativo. */
  avancarTurno(escolhaDoPortal) {
    if (!this.podeEncerrarMovimento()) return false;
    return this.cartasFase.oferecerPortal(escolhaDoPortal);
  }

  _pagarMagiaOrc(jogadorId, nome, alvos) {
    if (!alvos.length) return;
    const jogador = this.jogadores.find(j => j.id === jogadorId);
    const baralho = this.experiencia.get(jogadorId);
    const cartas = baralho.mao.map((nome, i) => ({ nome, i, mana: TD.Experiencia.mana(nome) }))
      .filter(c => c.mana && (jogador.ehHumano || c.nome !== TD.Experiencia.cartaDeVitoria));
    if (cartas.reduce((s, c) => s + c.mana, 0) < 4) return;
    const escolha = { nome, alvos, cartas, indices: [] };
    if (jogador.ehHumano) this.eventos.emit("orc:magia", escolha);
    else {
      escolha.alvo = alvos.find(a => a.jogadorId == null || !this.saoAliados(jogadorId, a.jogadorId));
      let falta = 4;
      for (const c of cartas.sort((a,b) => b.mana - a.mana)) {
        escolha.indices.push(c.i);
        if ((falta -= c.mana) <= 0) break;
      }
    }
    if (escolha.espera) return escolha.espera.then(({ alvo, indices }) =>
      alvos.includes(alvo) && TD.Experiencia.pagarMana(baralho, indices, 4) ? alvo : null);
    if (alvos.includes(escolha.alvo) && TD.Experiencia.pagarMana(baralho, escolha.indices, 4)) return escolha.alvo;
  }

  _terremoto() {
    const h = this.altarDoJogador();
    if (!h?.territorioId || h.nivel !== 3 || this.herois.get(h.jogadorId) !== "vidente") return;
    const origem = this.tabuleiro.obter(h.territorioId);
    const alvos = [];
    const edificios = new Map();
    for (const obra of this.construcoes) {
      if (this.obraEmAndamento(obra)) continue;
      const tipo = obra.tipo || "infantaria";
      const chave = obra.jogadorId + ":" + tipo;
      // O quartel inicial é permanente e não faz parte dos anexos.
      const grupo = edificios.get(chave) || { obra, quantidade: tipo === "infantaria" ? 1 : 0 };
      grupo.quantidade++;
      if (obra.numero > grupo.obra.numero) grupo.obra = obra;
      edificios.set(chave, grupo);
    }
    for (const { obra, quantidade } of [...this.fortes.map(obra => ({ obra })), ...edificios.values()]) {
      if (this.obraEmAndamento(obra)) continue;
      const dono = this.jogadores.find(j => j.id === obra.jogadorId);
      const local = obra.territorioId || this._cidadeDoJogador(dono)?.territorio;
      const hex = this.tabuleiro.obter(local);
      if (!hex || TD.Hex.distancia(origem, hex) > 2) continue;
      const tipo = this.fortes.includes(obra) ? "Forte" : "Edifício de " + (obra.tipo || "infantaria") + " " + obra.numero;
      alvos.push({ obra, quantidade, local, jogadorId: dono.id, texto: dono.nome + " · " + tipo + " · " + local });
    }
    const alvo = this._pagarMagiaOrc(h.jogadorId, "Terremoto", alvos);
    if (alvo?.then) return alvo.then(a => this._destruirAlvoTerremoto(a));
    this._destruirAlvoTerremoto(alvo);
  }

  _destruirAlvoTerremoto(alvo) {
    if (!alvo) return;
    const obra = alvo.obra;
    if (this.fortes.includes(obra)) this.fortes.splice(this.fortes.indexOf(obra), 1);
    else {
      this.construcoes.splice(this.construcoes.indexOf(obra), 1);
      this[(obra.tipo || "infantaria") + "EmTreino"].delete(obra.id);
    }
    this.eventos.emit("treino:mudou");
  }

  _encerrarMovimentoAposCartas() {
    const espera = this._terremoto();
    if (espera) return espera.then(() => this._iniciarCombatesAposMovimento());
    this._iniciarCombatesAposMovimento();
  }

  _iniciarCombatesAposMovimento() {
    if (this.elementos) this.definirPoderesElementais();
    this.eventos.emit("cartas-fase:mudou");
    const campos = this.camposDeBatalha();
    if (campos.length || this.temIndefesos()) {
      this._limparSelecao();
      this.combateEmResolucao = true;
      for (const campo of campos) {
        const criatura = this.criaturas.get(campo);
        if (criatura) {
          criatura.revelada = true;
          if (criatura.aliada) criatura.aliada.revelada = true;
        }
      }
      if (!this._iniciarCampoUnico(campos)) this.eventos.emit("combate:mudou");
      this._emitirSelecao();
    } else this._concluirMovimento();
  }

  _iniciarCampoUnico(campos) {
    return campos.length === 1 && this.iniciarBatalha(campos[0]);
  }

  aoAlcanceDoVidente(h, destino) {
    if (!h?.heroi || this.herois.get(h.jogadorId) !== "vidente" ||
        !h.territorioId || h.territorioId === destino) return false;
    const origem = this.tabuleiro.obter(h.territorioId), alvo = this.tabuleiro.obter(destino);
    return Boolean(origem && alvo && TD.Hex.distancia(origem, alvo) <= 2);
  }

  iniciarBatalha(campoId) {
    if (!this.combateEmResolucao || this.batalhaAtual || !this.camposDeBatalha().includes(campoId)) return false;
    const unidades = this.unidadesDeCombate;
    const noCampo = unidades.filter(u => u.territorioId === campoId);
    const ativo = this.jogadorAtual.id;
    const atacanteId = noCampo.find(u => u.jogadorId === ativo)?.jogadorId ??
      noCampo.find(u => this.saoAliados(u.jogadorId, ativo))?.jogadorId ?? noCampo[0].jogadorId;
    const confronto = noCampo.some(u => !this.saoAliados(u.jogadorId, atacanteId));
    const criatura = this.dragoes && confronto ? null : this.criaturas.get(campoId) || this.dragoesEm(campoId)[0];
    if (criatura) {
      criatura.revelada = true;
      if (criatura.aliada) criatura.aliada.revelada = true;
    }
    const defensorId = criatura ? 0 : noCampo.find(u => !this.saoAliados(u.jogadorId, atacanteId)).jogadorId;
    const proximos = TD.Combate.participantes(this.tabuleiro, unidades, campoId);
    const lado = id => [id, ...this.jogadoresAtivos.filter(j => j.id !== id && this.saoAliados(j.id, id) &&
      proximos.some(u => u.jogadorId === j.id)).map(j => j.id)];
    const atacantes = lado(atacanteId);
    const defensores = lado(defensorId);
    const ids = atacantes.flatMap((id, i) => [defensores[i], id]).filter(id => id != null);
    if (defensores.length > atacantes.length) ids.push(...defensores.slice(atacantes.length));
    const participantes = proximos.filter(u => ids.includes(u.jogadorId));
    const temDistancia = participantes.some(u => u.tipo === "distancia");
    const temVoadora = participantes.some(u => u.tipo === "voadora");
    const cartasCompradas = new Map(ids.map(id => [id, 0]));
    const compras = this.pesquisas ? [] : [...atacantes, ...defensores].map(id => this._comprarCartaDaBatalha(id, cartasCompradas)).filter(Boolean);
    this.batalhaAtual = { campoId, criatura, atacanteId, defensorId, atacantes, defensores, ids, temDistancia, temVoadora,
      tipoAtaque: null, rodada: 0, ataques: [], baixas: new Map(),
      cartasCompradas, cartas: new TD.CartasBatalha(this), registroDeBaixas: [], inicioBaixasDaRolagem: 0, inicioCartasDaRolagem: 0,
      vencedorId: null, vezDaBaixa: null, encerrada: false, rolando: false, invocadas: [], temporarias: [] };
    for (const h of this.participantesDaBatalha().filter(u => u.heroi && u.fenix)) {
      this.batalhaAtual.temporarias.push({ ...TD.Herois.poderes.mago.find(p => p.fenix).invocacao,
        fenix: true, id: "inv-" + h.id, invocador: h.id, jogadorId: h.jogadorId, territorioId: h.territorioId });
    }
    for (const h of this.participantesDaBatalha().filter(u => u.heroi && u.besouros)) {
      for (let i = 0; i < h.besouros; i++) this.adicionarBesouro(h);
    }
    this.batalhaAtual.aura = compras.find(c => c.opcoes);
    if (this.batalhaAtual.aura) {
      this.batalhaAtual.comprasIniciais = compras;
      this.eventos.emit("combate:mudou");
    } else this._iniciarComCompras(compras);
    return true;
  }

  _iniciarComCompras(compras) {
    this.batalhaAtual.cartas.iniciar();
    this.eventos.emit("combate:mudou");
    if (compras.length) this.eventos.emit("experiencia:comprada", { compras, momento: "inicio" });
  }

  escolherAura(id, indice, posicao) {
    const b = this.batalhaAtual, escolha = this.auraPesquisa || b?.aura;
    if (!escolha || escolha.jogadorId !== id || ![0, 1].includes(indice) ||
        !["topo", "fundo"].includes(posicao)) return false;
    this._guardarCartaDaAura(escolha, indice, posicao);
    if (this.auraPesquisa) {
      this.auraPesquisa = null;
      this.cartasPesquisaPendentes.push(escolha.nome);
      this._entregarPesquisas();
      this.eventos.emit("treino:mudou");
      return true;
    }
    b.aura = b.comprasIniciais?.find(c => c.opcoes);
    if (!b.aura && b.comprasIniciais) {
      const compras = b.comprasIniciais;
      delete b.comprasIniciais;
      this._iniciarComCompras(compras);
    } else {
      if (!b.aura) this.eventos.emit("experiencia:comprada", { compras: [escolha], momento: "vitoria" });
      this.eventos.emit("combate:mudou");
    }
    return true;
  }

  _guardarCartaDaAura(escolha, indice, posicao) {
    const b = this.experiencia.get(escolha.jogadorId);
    escolha.nome = escolha.opcoes[indice];
    b.mao.push(escolha.nome);
    const outra = escolha.opcoes[1 - indice];
    if (posicao === "topo") b.compra.push(outra);
    else b.compra.unshift(outra);
    delete escolha.opcoes;
  }

  _comprarCartaDaBatalha(jogadorId, cartasCompradas) {
    if (jogadorId === 0) return null;
    const baralho = this.experiencia.get(jogadorId);
    if (!TD.Experiencia.comprar(baralho)) return null;
    cartasCompradas?.set(jogadorId, cartasCompradas.get(jogadorId) + 1);
    const ativo = this.herois?.get(jogadorId) === "arquimago" &&
      this.fichasHerois.some(h => h.jogadorId === jogadorId && h.territorioId != null);
    if (ativo && TD.Experiencia.comprar(baralho)) {
      const escolha = { jogadorId, opcoes: baralho.mao.splice(-2) };
      if (!this.jogadores.find(j => j.id === jogadorId).ehHumano) {
        const valor = c => c === TD.Experiencia.cartaDeVitoria ? 10 : TD.Experiencia.mana(c);
        const i = valor(escolha.opcoes[1]) > valor(escolha.opcoes[0]) ? 1 : 0;
        this._guardarCartaDaAura(escolha, i, valor(escolha.opcoes[1-i]) >= 2 ? "topo" : "fundo");
      }
      return escolha;
    }
    return { jogadorId, nome: baralho.mao.at(-1) };
  }

  adicionarBesouro(h) {
    const b = this.batalhaAtual;
    const ficha = TD.Herois.poderes.cripta.find(p => p.besouro).invocacao;
    b.serialBesouro = (b.serialBesouro || 0) + 1;
    b.temporarias.push({ ...ficha, besouro: true, id: "bes-" + h.id + "-" + b.serialBesouro,
      invocador: h.id, jogadorId: h.jogadorId, territorioId: h.territorioId });
  }

  guardioes(criatura) {
    return [criatura, criatura?.aliada].filter(c => c?.dados > 0);
  }

  _ferirCriatura(u, quantidade, protegidos = 0) {
    const expostos = Math.max(0, u.dados - protegidos);
    if (!expostos || quantidade <= 0) return 0;
    // O primeiro dano do filhote preserva seu único dado de ataque.
    const extra = u.dragao && u.id === "filhote" && !u.ferido ? 1 : 0;
    const dano = Math.min(quantidade, expostos + extra);
    if (extra) u.ferido = true;
    u.dados -= dano - extra;
    return dano;
  }

  ferirGuardioes(quantidade) {
    // A IA dos neutros preserva os dados mais fortes entre os alvos válidos.
    for (const u of this.alvosDaBaixa(0).sort((a,b) => a.forca - b.forca)) {
      quantidade -= this._ferirCriatura(u, quantidade, this.batalhaAtual.cartas.ciclones.get(u.id) || 0);
      if (!quantidade) break;
    }
  }

  participantesDaBatalha() {
    const batalha = this.batalhaAtual;
    const tropas = this.unidadesDeCombate;
    if (batalha?.temporarias) tropas.push(...batalha.temporarias);
    if (batalha?.criatura) tropas.push(...this.guardioes(batalha.criatura));
    return batalha
      ? TD.Combate.participantes(this.tabuleiro, tropas, batalha.campoId)
        .filter(u => batalha.ids.includes(u.jogadorId) && !batalha.cartas.devoradas.has(u.id))
      : [];
  }

  dadosDasTocas(id, participantes = this.participantesDaBatalha()) {
    return this.origensDasTocas(id, participantes).length;
  }

  origensDasTocas(id, participantes) {
    if (id === 0 || !this.raciais || !this.batalhaAtual || !participantes.some(u => u.jogadorId === id)) return [];
    const jogador = this.jogadores.find(j => j.id === id);
    if (jogador.faccao !== "rubra") return [];
    const { campoId } = this.batalhaAtual;
    const locais = new Set([campoId, ...TD.Combate.flancos(this.tabuleiro, campoId)]);
    const estruturas = [this._cidadeDoJogador(jogador).territorio,
      ...this.fortesDoJogador(id).filter(f => !this.obraEmAndamento(f)).map(f => f.territorioId)];
    return estruturas.flatMap((local, indice) => {
      if (!locais.has(local)) return [];
      const peoes = this.operariosNoTabuleiro.filter(o => o.jogadorId === id && o.territorioId === local);
      return [indice === 0 ? "cidade" : "forte", ...peoes.map(() => "operario")];
    });
  }

  faseDaUnidade(u, rodada) {
    const b = this.batalhaAtual;
    if (b.congeladas?.get(u) === rodada && rodada != null) return "infantaria";
    return (b.peconha?.rodada === rodada && b.peconha?.etapas.get(u.id)) || u.tipo;
  }

  proximoAtaque() {
    const batalha = this.batalhaAtual;
    if (batalha.segundaOnda) return batalha.segundaOnda;
    const participantes = this.participantesDaBatalha();
    const etapas = TD.Combate.ordemDosAtaques;
    const atual = etapas.indexOf(batalha.tipoAtaque);
    const { peconha } = batalha;
    const tocas = batalha.ids.some(id => this.dadosDasTocas(id, participantes));
    const temUnidades = tipo => {
      if (tipo === "distancia" && batalha.cartas.nuvem) return false;
      return (tipo === "distancia" && tocas) || participantes.some(u => this.faseDaUnidade(u, peconha?.rodada ?? batalha.rodada) === tipo);
    };
    if (peconha?.rodada > batalha.rodada) {
      return { tipo: etapas.find(temUnidades) || (batalha.cartas.nuvem ? null : "infantaria"), rodada: peconha.rodada };
    }
    const proximaNaRodada = batalha.rodada > 0 && batalha.tipoAtaque ? etapas.slice(atual + 1).find(temUnidades) : null;
    if (proximaNaRodada) return { tipo: proximaNaRodada, rodada: batalha.rodada };
    return {
      tipo: tocas ? "distancia" : etapas.find(tipo => participantes.some(u =>
        this.faseDaUnidade(u, batalha.rodada + 1) === tipo)) || "infantaria",
      rodada: batalha.rodada + 1
    };
  }

  prepararPeconha(rodada) {
    const batalha = this.batalhaAtual;
    if (batalha.peconha?.rodada === rodada) return !batalha.escolhaHabilidade;
    const tropas = this.participantesDaBatalha().filter(u => !batalha.cartas.silenciadas?.has(u.id) &&
      batalha.congeladas?.get(u) !== rodada && (this.temElemento(u, "Ar") ||
      (!u.heroi && u.tipo === "distancia" && this.perfilUnidade(u.tipo, u.jogadorId).peconhaLenta)));
    // O Ar e as Dríades podem antecipar ataques em lados opostos.
    const lados = new Set(tropas.map(u => u.jogadorId));
    batalha.peconha = { rodada, jogadorId: tropas[0]?.jogadorId, etapas: new Map(), lados,
      completas: new Set(), escolhas: [] };
    for (const id of lados) this._prepararPeconhaDoLado(id, tropas.filter(u => u.jogadorId === id));
    batalha.escolhaHabilidade = batalha.peconha.escolhas.shift() || null;
    return !batalha.escolhaHabilidade;
  }

  _prepararPeconhaDoLado(jogadorId, tropas) {
    const batalha = this.batalhaAtual;
    if (tropas.length >= 3) {
      batalha.peconha.completas.add(jogadorId);
      batalha.cartas.avisarAcao(jogadorId, "Peçonha Lenta", "Ataca primeiro em todas as etapas");
      return true;
    }
    const habilitadas = tropas.filter(u => !batalha.cartas.bloqueadas.has(u.id) && !batalha.cartas.emCiclone(u));
    if (!habilitadas.length) return true;
    if (!this.jogadores.find(j => j.id === jogadorId).ehHumano) {
      const etapas = TD.Combate.ordemDosAtaques.filter(t => !batalha.cartas.nuvem || t !== "distancia");
      habilitadas.forEach((u, i) => batalha.peconha.etapas.set(u.id, etapas[i]));
      batalha.cartas.avisarAcao(jogadorId, "Peçonha Lenta", batalha.cartas.nuvem ? "Ataque antecipado sem a etapa à distância" : habilitadas.length === 1
        ? "Ataque antecipado à distância" : "Ataques antecipados à distância e no ar");
      return true;
    }
    batalha.peconha.escolhas.push({ tipo: "peconhaLenta", jogadorId, tropas: habilitadas, ocupadas: batalha.cartas.nuvem ? ["distancia"] : [] });
  }

  escolherEtapaDaPeconha(jogadorId, tipo) {
    const batalha = this.batalhaAtual;
    const escolha = batalha?.escolhaHabilidade;
    if (escolha?.tipo !== "peconhaLenta" || escolha.jogadorId !== jogadorId ||
        !TD.Combate.ordemDosAtaques.includes(tipo) || escolha.ocupadas.includes(tipo)) return false;
    escolha.ocupadas.push(tipo);
    batalha.peconha.etapas.set(escolha.tropas.shift().id, tipo);
    if (!escolha.tropas.length) {
      batalha.escolhaHabilidade = batalha.peconha.escolhas.shift() || null;
      if (!batalha.escolhaHabilidade) batalha.cartas.preparar();
    }
    this.eventos.emit("combate:mudou");
    return true;
  }

  unidadesParaAtaque(jogadorId, tipo, onda = null) {
    const batalha = this.batalhaAtual;
    const { peconha } = batalha;
    const preso = tipo === "voadora" && batalha.cartas.enredados.has(jogadorId);
    const tropas = this.participantesDaBatalha().filter(u => u.jogadorId === jogadorId &&
      !(preso && u.tipo === "voadora") && (jogadorId === 0 || !batalha.cartas.ciclones.has(u.id)) && !batalha.cartas.banidas?.has(u.id) && (jogadorId === 0 || !batalha.cartas.bloqueadas.has(u.id)) && !batalha.cartas.silenciadas?.has(u.id));
    const naFase = u => this.faseDaUnidade(u, peconha?.rodada ?? batalha.rodada) === tipo;
    if (jogadorId === 0) return onda === "prioridade" ? [] : tropas.filter(naFase)
      .flatMap(u => Array(Math.max(0, u.dados - (batalha.cartas.ciclones.get(u.id) || 0) - (batalha.cartas.transformadasPorCriatura.get(u.id) || 0))).fill(u));
    if (onda === "prioridade") {
      if (!peconha.lados.has(jogadorId)) return [];
      return tropas.filter(u => peconha.completas.has(jogadorId) ? naFase(u) : peconha.etapas.get(u.id) === tipo);
    }
    if (onda === "restante" && peconha.completas.has(jogadorId)) return [];
    return tropas.filter(u => naFase(u) && (onda !== "restante" || !peconha.etapas.has(u.id)));
  }

  atacarComMartelo(h) {
    const b = this.batalhaAtual;
    const areaHeroi = TD.Herois.areaDoHeroi(this.herois.get(h.jogadorId), h.nivel);
    b.martelo = true;
    b.rolarDadoDaEtapa = TD.Combate.rolarDado;
    b.cartas.baixasEvitadas.clear();
    b.inicioCartasDaRolagem = b.cartas.historico.length;
    b.inicioBaixasDaRolagem = b.registroDeBaixas.length;
    b.ataques = b.ids.map(jogadorId => ({
      jogadorId, forca: h.forca, reducao: -Number(b.cartas.gelo.has(jogadorId)),
      ...TD.Combate.atacar(jogadorId === h.jogadorId ? Array(h.avatar ? 2 : 1).fill(h) : [], h.forca, b.rolarDadoDaEtapa,
        Boolean(areaHeroi), false, false, -Number(b.cartas.gelo.has(jogadorId)))
    }));
    const golpe = b.ataques.find(a => a.jogadorId === h.jogadorId);
    Object.assign(golpe, { indiceHeroi: 0, dadosHeroi: golpe.dados.length, avatar: h.avatar,
      nomeHeroi: h.nome, nivelHeroi: h.nivel, forcaHeroi: h.forca, areaHeroi });
    b.efeitosDeArea = [{ nome: "Martelo da Tempestade", jogadorId: h.jogadorId,
      territorio: h.territorioId, limite: h.forca + golpe.reducao, dados: golpe.dados, acertos: golpe.acertos }];
    this.eventos.emit("combate:resultado-magia", b.efeitosDeArea[0]);
    if (golpe.acertos) this._resolverDefesa(b, b.ataques);
    else {
      b.martelo = false;
      b.cartas.preparar();
    }
  }

  alvosDaBaixa(jogadorId) {
    const batalha = this.batalhaAtual;
    const protegeVoadoras = !batalha?.reacaoMagia && !batalha?.martelo && batalha?.tipoAtaque === "infantaria" && !batalha.cartas.presas.has(jogadorId);
    return this.participantesDaBatalha().filter(u => u.jogadorId === jogadorId && !batalha.cartas.escudos?.has(u.id) &&
      !batalha.cartas.emCiclone(u) && (!protegeVoadoras || u.tipo !== "voadora"));
  }

  habilidadesDeApoio(jogadorId, participantes) {
    const apoio = this.apoioRacial(jogadorId, participantes);
    if (this.elementos) for (const u of participantes) {
      if (u.jogadorId !== jogadorId || this.batalhaAtual?.cartas.silenciadas?.has(u.id)) continue;
      if (this.temElemento(u,"Água")) apoio.cura = true;
      if (this.temElemento(u,"Fogo")) apoio.sedeDeSangue = true;
      if (this.temElemento(u,"Terra")) apoio.erguerCaidos = true;
    }
    return apoio;
  }

  apoioRacial(jogadorId, participantes) {
    const resistencia = this.herois.get(jogadorId) === "tauren" &&
      participantes.some(u => u.heroi && u.jogadorId === jogadorId && u.nivel >= 2 && !this.batalhaAtual?.cartas.silenciadas.has(u.id));
    const devocao = this.herois.get(jogadorId) === "paladino" &&
      participantes.some(u => u.heroi && u.jogadorId === jogadorId && u.nivel >= 2 && !this.batalhaAtual?.cartas.silenciadas.has(u.id));
    if (!participantes.some(u => !u.heroi && !this.batalhaAtual?.cartas.silenciadas?.has(u.id) && u.jogadorId === jogadorId && u.tipo === "distancia")) return resistencia ? { sedeDeSangue: true } : devocao ? { cura: true, devocao } : {};
    const { cura, sedeDeSangue, erguerCaidos } = this.perfilUnidade("distancia", jogadorId);
    return { cura: cura || devocao, devocao, sedeDeSangue: sedeDeSangue || resistencia, erguerCaidos };
  }

  rolarBatalha(rolarDado = TD.Combate.rolarDado, apresentar) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.aura || batalha.encerrada || batalha.rolando || batalha.vezDaBaixa !== null || batalha.cartas.janela ||
        batalha.escolhaHabilidade) return false;
    const participantes = this.participantesDaBatalha();
    const { tipo, rodada } = this.proximoAtaque();
    const peconha = batalha.peconha?.rodada === rodada ? batalha.peconha : null;
    const primeiro = !batalha.segundaOnda && peconha ? [...peconha.lados].find(id =>
      this.unidadesParaAtaque(id, tipo, "prioridade").length > 0) : null;
    const prioridade = primeiro != null;
    if (prioridade) peconha.jogadorId = primeiro;
    const segundaOnda = batalha.segundaOnda;
    const onda = prioridade ? "prioridade" : peconha ? "restante" : null;
    const ids = batalha.ids;
    const ataques = ids.map(jogadorId => {
      const grupo = this.unidadesParaAtaque(jogadorId, tipo, onda);
      const heroi = grupo.find(u => u.heroi);
      const unidades = grupo.filter(u => !u.heroi && !u.invocador);
      const perfilAtaque = unidades[0]?.tipo || tipo;
      const tambores = batalha.cartas.tambores.has(jogadorId);
      const frenesi = tipo === "distancia" && batalha.cartas.frenesi.has(jogadorId);
      const furia = (tipo === "infantaria" && batalha.cartas.furia.has(jogadorId)) ||
        frenesi;
      const { forca, ataqueDeArea: areaOriginal } = jogadorId === 0 && unidades.length ? unidades[0] : this.perfilUnidade(perfilAtaque, jogadorId);
      const ataqueDeArea = tambores || areaOriginal;
      const mesmoPerfil = u => u.tipo === perfilAtaque && (jogadorId !== 0 || u.forca === forca);
      const { cura, devocao, sedeDeSangue, erguerCaidos } = this.habilidadesDeApoio(jogadorId, participantes);
      const extraTauren = !unidades.length && heroi && ((this.elementos && sedeDeSangue) || (heroi.nivel >= 2 && this.herois.get(jogadorId) === "tauren"));
      const dadoExtra = Boolean(sedeDeSangue && unidades.length);
      const gelo = Number(batalha.cartas.gelo?.has(jogadorId) ?? false);
      const reducao = (batalha.cartas.brasas.get(jogadorId) || 0) - gelo;
      // Ajuste antes da rolagem para que dados retirados não ativem habilidades.
      // Use primeiro o perfil das tropas, depois herói, invocações e Tocas.
      const fogo = batalha.cartas.fogoDaEtapa;
      const indicesFogo = [];
      const ajustarDados = (quantidade, inicio) => {
        const saldo = fogo.get(jogadorId) || 0;
        if (!quantidade || !saldo) return quantidade;
        const ajuste = Math.max(-quantidade, saldo);
        fogo.set(jogadorId, saldo - ajuste);
        for (let i = 0; i < ajuste; i++) indicesFogo.push(inicio + quantidade + i);
        return quantidade + ajuste;
      };
      const principais = unidades.filter(mesmoPerfil);
      const martelos = tipo === "voadora" && batalha.cartas.martelos.has(jogadorId);
      const extrasAereos = martelos ? principais.filter(u => u.tipo === "voadora").length : 0;
      const inicioDuplos = principais.length + extrasAereos + Number(dadoExtra);
      const duplos = furia ? principais.filter(u => u.tipo === tipo).length : 0;
      const quantidade = ajustarDados(inicioDuplos + duplos, 0);
      const ataque = TD.Combate.atacar(Array(quantidade), forca, rolarDado, ataqueDeArea, false,
        batalha.cartas.rerrolagens.has(jogadorId), reducao);
      if (frenesi) ataque.indicesFrenesi = Array.from({ length: duplos }, (_, i) => inicioDuplos + i).filter(i => i < quantidade);
      if (extrasAereos) ataque.indicesMartelos = Array.from({ length: extrasAereos }, (_, i) => principais.length + i).filter(i => i < quantidade);
      if (dadoExtra && quantidade > principais.length + extrasAereos) ataque.indiceExtra = principais.length + extrasAereos;
      if (batalha.cartas.fogoInterior.has(jogadorId)) ataque.indicesFogo = indicesFogo;
      ataque.tipoOrigem = perfilAtaque;
      if (heroi) Object.assign(ataque, { nivelHeroi: heroi.nivel, nomeHeroi: heroi.nome, avatar: heroi.avatar, metamorfose: heroi.metamorfose });
      ataque.indicesArmados = principais.slice(0, quantidade)
        .flatMap((u, i) => u.armado ? [i] : []);
      // Nova Congelante reúne classes diferentes sem alterar a força de cada ficha.
      for (const u of unidades.filter(u => !mesmoPerfil(u))) {
        const total = ajustarDados(furia && u.tipo === tipo ? 2 : 1, ataque.dados.length);
        if (!total) continue;
        if (frenesi && u.tipo === tipo && total >= 2) ataque.indicesFrenesi.push(ataque.dados.length + 1);
        const perfil = jogadorId === 0 ? {forca:u.forca} : this.perfilUnidade(u.tipo, jogadorId);
        const golpe = TD.Combate.atacar(Array(total), perfil.forca, rolarDado, tambores || perfil.ataqueDeArea, false,
          batalha.cartas.rerrolagens.has(jogadorId), reducao);
        ataque.perfisPorDado ??= {};
        for (let i = 0; i < total; i++)
          ataque.perfisPorDado[ataque.dados.length + i] = { ...perfil, tipo: u.tipo, ataqueDeArea: tambores || perfil.ataqueDeArea };
        if (u.armado) ataque.indicesArmados.push(ataque.dados.length);
        ataque.dados.push(...golpe.dados);
        if (golpe.dadosIniciais) ataque.dadosIniciais.push(...golpe.dadosIniciais);
        ataque.acertos += golpe.acertos;
        ataque.baixas += golpe.baixas;
      }
      if (heroi) {
        ataque.areaHeroi = TD.Herois.areaDoHeroi(this.herois.get(jogadorId), heroi.nivel) ||
          batalha.cartas.tambores.get(jogadorId);
        const flechas = batalha.cartas.flechas?.has(heroi.id);
        const baseHeroi = heroi.metamorfose ? 4 : flechas ? 3 : extraTauren || heroi.avatar || furia ? 2 : 1;
        ataque.dadosHeroi = ajustarDados(baseHeroi, ataque.dados.length);
        ataque.flechasAtivas = baseHeroi === 3;
        if (extraTauren && ataque.dadosHeroi >= 2) ataque.indiceExtra = ataque.dados.length + 1;
        const golpe = TD.Combate.atacar(Array(ataque.dadosHeroi), heroi.forca, rolarDado, Boolean(ataque.areaHeroi), false,
          batalha.cartas.rerrolagens.has(jogadorId), reducao);
        if (ataque.dadosHeroi) ataque.indiceHeroi = ataque.dados.length;
        ataque.forcaHeroi = heroi.forca;
        ataque.dados.push(...golpe.dados);
        if (golpe.dadosIniciais) ataque.dadosIniciais.push(...golpe.dadosIniciais);
        ataque.acertos += golpe.acertos;
        ataque.baixas += golpe.baixas;
      }
      for (const ficha of grupo.filter(u => u.invocador)) {
        const dupla = (martelos || furia) && ficha.tipo === tipo;
        const totalFicha = ajustarDados(dupla ? 2 : ficha.dados, ataque.dados.length);
        if (frenesi && dupla && totalFicha >= 2) ataque.indicesFrenesi.push(ataque.dados.length + 1);
        if (martelos && dupla && totalFicha >= 2) (ataque.indicesMartelos ??= []).push(ataque.dados.length + 1);
        const golpe = TD.Combate.atacar(Array(totalFicha), ficha.forca, rolarDado, tambores, false,
          batalha.cartas.rerrolagens.has(jogadorId), reducao);
        ataque.dadosInvocados ??= {};
        for (const valor of golpe.dados) {
          ataque.dadosInvocados[ataque.dados.length] = ficha;
          ataque.dados.push(valor);
        }
        if (golpe.dadosIniciais) ataque.dadosIniciais.push(...golpe.dadosIniciais);
        ataque.acertos += golpe.acertos;
        ataque.baixas += golpe.baixas;
      }
      const origensTocas = tipo === "distancia" && !prioridade ? this.origensDasTocas(jogadorId, participantes) : [];
      const tocas = ajustarDados(origensTocas.length, ataque.dados.length);
      if (tocas) {
        ataque.origensTocas = origensTocas.slice(0, tocas);
        ataque.geloTocas = gelo;
        const defesa = TD.Combate.atacar(Array(tocas), 2, rolarDado, false, false, false, -gelo);
        ataque.dados.push(...defesa.dados);
        ataque.acertos += defesa.acertos;
        ataque.baixas += defesa.baixas;
      }
      return { jogadorId, forca, ataqueDeArea, tambores, cura, devocao, dadoExtra: dadoExtra || Boolean(extraTauren), erguerCaidos, reducao, tocas, ...ataque };
    });
    batalha.tipoAtaque = tipo;
    batalha.rodada = rodada;
    batalha.segundaOnda = prioridade ? { tipo, rodada } : null;
    batalha.ordemDaRolagem = prioridade ? "prioridade" : segundaOnda ? "restante" : null;
    if (segundaOnda) batalha.cartas.baixasEvitadas.clear();
    batalha.inicioCartasDaRolagem = batalha.cartas.historico.length;
    batalha.inicioBaixasDaRolagem = batalha.registroDeBaixas.length;
    batalha.efeitosDeArea = [];
    batalha.rolarDadoDaEtapa = rolarDado;
    if (apresentar) return this._apresentarAtaques(batalha, ataques, apresentar);
    this._aplicarAtaques(batalha, ataques);
    this.eventos.emit("combate:mudou");
    return true;
  }

  async _apresentarAtaques(batalha, ataques, apresentar) {
    batalha.rolando = true;
    try {
      this.eventos.emit("combate:mudou");
      await apresentar(ataques);
      this._aplicarAtaques(batalha, ataques);
      return true;
    } finally {
      batalha.rolando = false;
      this.eventos.emit("combate:mudou");
    }
  }

  _aplicarAtaques(batalha, ataques) {
    batalha.ataques = ataques;
    batalha.cartas.abrir("depois-dados", null, () => this._resolverInvocacoes(batalha, ataques));
  }

  rolarGumeLunar(jogadorId) {
    const { ataques, rolarDadoDaEtapa } = this.batalhaAtual;
    const ataque = ataques.find(a => a.jogadorId === jogadorId);
    const { reducao } = ataque;
    const forca = this.tronoGelado ? 2 : ataque.forca;
    const alvos = ataques.filter(a => !this.saoAliados(a.jogadorId, jogadorId))
      .reduce((total, a) => total + this.capacidadeDeBaixas(a.jogadorId), 0);
    ataque.baixasAntesDoGumeLunar ??= ataque.baixas;
    ataque.acertosAntesDoGumeLunar ??= ataque.acertos;
    const quantidade = this.tronoGelado ? ataque.acertosAntesDoGumeLunar : Math.min(alvos, ataque.baixasAntesDoGumeLunar);
    const extra = TD.Combate.atacar(Array(quantidade), forca, rolarDadoDaEtapa, !this.tronoGelado && ataque.ataqueDeArea, false, false, reducao);
    if (this.tronoGelado) {
      ataque.perfisPorDado ??= {};
      for (let i = 0; i < quantidade; i++) ataque.perfisPorDado[ataque.dados.length + i] = { forca, ataqueDeArea: false };
    }
    ataque.inicioGumeLunar ??= ataque.dados.length;
    ataque.dados.push(...extra.dados);
    ataque.acertos += extra.acertos;
    ataque.baixas += extra.baixas;
    this.eventos.emit("combate:dados-adicionais", { ...extra, jogadorId, forca, reducao });
  }

  _resolverInvocacoes(batalha, ataques) {
    const ataque = ataques.find(a => a.erguerCaidos && a.dados.includes(1));
    if (!ataque) return this._resolverDefesa(batalha, ataques);
    batalha.escolhaHabilidade = { tipo: "erguerCaidos", jogadorId: ataque.jogadorId,
      restantes: ataque.dados.filter(valor => valor === 1).length };
    const humano = this.jogadores.find(j => j.id === ataque.jogadorId).ehHumano;
    if (humano && this.reservasParaInvocar(ataque.jogadorId).length) return;
    while (batalha.escolhaHabilidade?.tipo === "erguerCaidos") {
      this.escolherInvocacao(ataque.jogadorId, this.reservasParaInvocar(ataque.jogadorId)[0]);
    }
  }

  reservasParaInvocar(jogadorId) {
    return Object.entries({ infantaria: TD.Infantaria, distancia: TD.Distancia, voadora: TD.Voadora })
      .filter(([tipo, regra]) => this[tipo].filter(u => u.jogadorId === jogadorId).length +
        [...this[`${tipo}EmTreino`].values()].filter(u => u.jogadorId === jogadorId).length < regra.limitePorJogador)
      .map(([tipo]) => tipo);
  }

  _colocarDaReserva(jogadorId, tipo, territorioId) {
    const regra = { infantaria: TD.Infantaria, distancia: TD.Distancia, voadora: TD.Voadora }[tipo];
    const numeros = new Set(this[tipo].filter(u => u.jogadorId === jogadorId).map(u => u.numero));
    let numero = 1;
    while (numeros.has(numero)) numero++;
    const unidade = regra.criar(jogadorId, numero, territorioId);
    unidade.moveu = true;
    this[tipo].push(unidade);
    this.batalhaAtual?.invocadas.push(unidade);
    return unidade;
  }

  possuirUnidade(jogadorId, alvo) {
    const { tipo, territorioId } = alvo;
    if (alvo.jogadorId === 0) alvo.dados--;
    else this._registrarBaixaDaBatalha(alvo);
    if (this.reservasParaInvocar(jogadorId).includes(tipo))
      this._colocarDaReserva(jogadorId, tipo, territorioId);
    this._encerrarBatalhaSemConfronto("Possessão");
  }

  escolherInvocacao(jogadorId, tipo) {
    const batalha = this.batalhaAtual;
    const escolha = batalha?.escolhaHabilidade;
    if (escolha?.tipo !== "erguerCaidos" || escolha.jogadorId !== jogadorId) return false;
    if (!tipo && this.reservasParaInvocar(jogadorId).length) return false;
    let erguida;
    if (tipo) {
      if (!this.reservasParaInvocar(jogadorId).includes(tipo)) return false;
      erguida = this._colocarDaReserva(jogadorId, tipo, batalha.campoId);
      if (!escolha.avisada) {
        escolha.avisada = true;
        batalha.cartas.avisarAcao(jogadorId, "Erguer os Caídos", "Reforços no campo de batalha");
      }
      escolha.restantes--;
    }
    if (!tipo || !escolha.restantes || !this.reservasParaInvocar(jogadorId).length) {
      batalha.escolhaHabilidade = null;
      this._resolverDefesa(batalha, batalha.ataques);
    }
    this.eventos.emit("combate:mudou");
    if (erguida) this.eventos.emit("combate:ergueu", erguida);
    return true;
  }

  capacidadeDeBaixas(id) {
    return this.alvosDaBaixa(id).reduce((n, u) => n + (u.heroi ? u.vida - u.ferimentos : 1), 0);
  }

  _resolverDefesa(batalha, ataques) {
    for (const lado of [batalha.defensores, batalha.atacantes]) {
      const adversarios = ataques.filter(a => !this.saoAliados(a.jogadorId, lado[0]));
      const total = adversarios.reduce((soma, a) => soma + a.baixas, 0);
      const acertos = adversarios.reduce((soma, a) => soma + a.acertos, 0);
      const receptores = ataques.filter(a => lado.includes(a.jogadorId));
      // Siga a ordem dos ataques ao distribuir baixas entre defensores aliados.
      const autores = this.tronoGelado ? adversarios.flatMap(a => Array(a.baixas).fill(a.jogadorId)) : null;
      for (const ataque of receptores) {
        ataque.baixasSofridas = 0;
        if (autores) ataque.autoresDasBaixas = [];
      }
      if (receptores.length === 1) {
        receptores[0].baixasSofridas = total;
        if (autores) receptores[0].autoresDasBaixas = autores;
      } else {
        const vagas = new Map(lado.map(id => [id, this.capacidadeDeBaixas(id)]));
        for (let restantes = total; restantes > 0;) {
          const aptos = receptores.filter(a => a.baixasSofridas < vagas.get(a.jogadorId));
          if (!aptos.length) break;
          for (const ataque of aptos.slice(0, restantes)) {
            if (autores) ataque.autoresDasBaixas.push(autores[total - restantes]);
            ataque.baixasSofridas++;
            restantes--;
          }
        }
      }
      // Um acerto de área gera um só dado de Defender, mesmo causando duas baixas.
      for (const a of receptores) a.acertosRecebidos = Math.min(acertos, a.baixasSofridas);
    }
    for (const ataque of ataques) {
      if (batalha.tipoAtaque === "infantaria" && !batalha.segundaOnda && batalha.cartas.furia.has(ataque.jogadorId))
        ataque.baixasSofridas += 2;
      if (batalha.tipoAtaque === "distancia" && !batalha.martelo && !batalha.segundaOnda && batalha.cartas.frenesi.has(ataque.jogadorId))
        ataque.baixasSofridas++;
      const podeCurar = ataque.cura && ataque.dados.includes(1) && ataque.baixasSofridas > 0 &&
        !batalha.cartas.curasUsadas.has(ataque.jogadorId);
      ataque.baixasEvitadas = Number(Boolean(podeCurar));
      if (podeCurar) {
        ataque.indiceCura = ataque.dados.indexOf(1);
        batalha.cartas.curasUsadas.add(ataque.jogadorId);
      }
      if (this.herois.get(ataque.jogadorId) === "terror" && this.participantesDaBatalha().some(u =>
          u.heroi && u.jogadorId === ataque.jogadorId && u.nivel >= 2 && !batalha.cartas.silenciadas.has(u.id))) {
        ataque.vampirismo = Array.from({ length: ataque.acertos }, () => batalha.rolarDadoDaEtapa());
        const evitadas = Math.min(ataque.baixasSofridas - ataque.baixasEvitadas, ataque.vampirismo.filter(d => d === 1).length);
        ataque.baixasEvitadas += evitadas;
        ataque.evitadasPorAura = evitadas;
        if (ataque.vampirismo.length) batalha.cartas.avisarMagia(ataque.jogadorId,
          "Aura Vampírica", "Dados " + ataque.vampirismo.join(", ") + " · Baixas evitadas " + evitadas,
          null, { jogadorId: ataque.jogadorId, dados: ataque.vampirismo, evitadas });
      }
    }
    batalha.cartas.abrir("defesa", null, () => {
      for (const ataque of ataques) {
        const { jogadorId, baixasSofridas, baixasEvitadas } = ataque;
        const invisibilidade = batalha.cartas.baixasEvitadas.get(jogadorId) || 0;
        ataque.baixasPorCarta = invisibilidade;
        const alvos = this.capacidadeDeBaixas(jogadorId);
        if (jogadorId === 0) {
          if (alvos) this.ferirGuardioes(baixasSofridas);
          continue;
        }
        const atribuidas = Math.min(Math.max(0, baixasSofridas - baixasEvitadas - invisibilidade), alvos);
        const total = this._protegerBaixas(jogadorId, atribuidas, ataques);
        batalha.baixas.set(jogadorId, total);
        if (ataque.autoresDasBaixas) {
          // Custos de Frenesi e Força Berserker não pertencem a um oponente.
          ataque.autoresDasBaixas = ataque.autoresDasBaixas.slice(0, total);
          while (ataque.autoresDasBaixas.length < total) ataque.autoresDasBaixas.push(null);
        }
      }
      batalha.vezDaBaixa = ataques.find(a => batalha.baixas.get(a.jogadorId) > 0)?.jogadorId ?? null;
      this._baixarUnidadesDoComputador();
    });
  }

  agirComCartaDeBatalha(jogadorId, acao, nome, alvo) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.aura || batalha.encerrada || batalha.rolando) return false;
    const { cartas } = batalha;
    const mudou = acao === "mao-inicial" ? cartas.concluirInicial(jogadorId, alvo)
      : acao === "poder" ? cartas.ativarPoder(jogadorId, nome, alvo?.id, alvo?.indices, false, alvo?.sacrificio, alvo?.dadoCura)
      : acao === "jogar" ? cartas.jogar(jogadorId, nome, alvo)
      : acao === "resolver-baixas" ? cartas.passar(jogadorId, true)
      : acao === "passar" ? cartas.passar(jogadorId)
        : (acao === "dispersar" || acao === "aceitar") && cartas.responder(jogadorId, acao === "dispersar");
    if (mudou) this.eventos.emit("combate:mudou");
    return mudou;
  }

  confirmarBaixas(ids) {
    const b = this.batalhaAtual;
    if (!b || b.cartas.janela || !ids.length || ids.length !== b.baixas.get(b.vezDaBaixa)) return false;
    const alvos = this.alvosDaBaixa(b.vezDaBaixa);
    const vagas = new Map(alvos.map(u => [u.id, u.heroi ? u.vida - u.ferimentos : 1]));
    for (const id of ids) {
      if (!vagas.get(id)) return false;
      vagas.set(id, vagas.get(id) - 1);
    }
    const ataque = b.reacaoMagia || b.ataques.find(a => a.jogadorId === b.vezDaBaixa);
    ataque.filaDeBaixas = ids.slice();
    this._baixarUnidadesDoComputador();
    this.eventos.emit("combate:mudou");
    return true;
  }

  escolherBaixa(id) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.cartas.janela || batalha.vezDaBaixa === null) return false;
    const unidade = this.alvosDaBaixa(batalha.vezDaBaixa).find(u => u.id === id);
    if (!unidade) return false;
    this._aplicarBaixaHumana(unidade);
    this.eventos.emit("combate:mudou");
    return true;
  }

  _retirarComPilhagem(unidade) {
    const b = this.batalhaAtual;
    const ataque = b.ataques.find(a => a.jogadorId === unidade.jogadorId);
    const autores = !b.reacaoMagia && ataque?.autoresDasBaixas;
    const autor = autores?.[0];
    if (!b.baixaJaOferecida && autor && this.experiencia.get(autor)?.mao.includes("Mira Certeira")) {
      b.baixaJaOferecida = true;
      b.baixaIndicada = unidade;
      b.cartas.abrir("antes-baixa", unidade.jogadorId, () => {
        delete b.baixaIndicada;
        this._aplicarBaixaHumana(b.baixaEscolhidaPorCarta || unidade);
      }, autor);
      return true;
    }
    if (autores) autores.shift();
    this._removerBaixa(unidade);
    if (!autor || unidade.heroi || unidade.invocador || !this.experiencia.get(autor)?.mao.includes("Pilhagem")) return false;
    b.cartas.abrir("baixa", unidade, () => this._baixarUnidadesDoComputador(), autor);
    return true;
  }

  _aplicarBaixaHumana(unidade) {
    if (this.tronoGelado) {
      if (!this._retirarComPilhagem(unidade) && !this.batalhaAtual.esperaTauren) this._baixarUnidadesDoComputador();
      return;
    }
    const batalha = this.batalhaAtual;
    this._removerBaixa(unidade);
    if (unidade.heroi || unidade.invocador) this._baixarUnidadesDoComputador();
    else batalha.cartas.abrir("baixa", unidade, () => this._baixarUnidadesDoComputador());
  }

  _baixarUnidadesDoComputador() {
    const batalha = this.batalhaAtual;
    if (batalha.esperaTauren) return;
    while (batalha.vezDaBaixa !== null) {
      const podeEscolherBaixa = !this.tronoGelado && batalha.ids.some(id => !this.saoAliados(id, batalha.vezDaBaixa) &&
        this.experiencia.get(id)?.mao.includes("Mira Certeira"));
      if (!batalha.baixaJaOferecida && podeEscolherBaixa) {
        batalha.baixaJaOferecida = true;
        batalha.cartas.abrir("antes-baixa", batalha.vezDaBaixa, () => {
          if (batalha.baixaEscolhidaPorCarta) this._removerBaixa(batalha.baixaEscolhidaPorCarta);
          this._baixarUnidadesDoComputador();
        });
        return;
      }
      if (this.jogadores.find(j => j.id === batalha.vezDaBaixa).ehHumano) {
        // Retoma a seleção após reações de cartas ou baixas do outro lado.
        const fila = batalha.reacaoMagia?.filaDeBaixas ?? batalha.ataques.find(a => a.jogadorId === batalha.vezDaBaixa)?.filaDeBaixas;
        if (!fila?.length) return;
        const alvos = this.alvosDaBaixa(batalha.vezDaBaixa);
        while (fila.length) {
          const id = fila.shift();
          const alvo = alvos.find(u => u.id === id);
          if (alvo) return this._aplicarBaixaHumana(alvo);
        }
        return;
      }
      const unidades = this.alvosDaBaixa(batalha.vezDaBaixa);
      const alvo = unidades.find(u => u.territorioId !== batalha.campoId) || unidades[0];
      if (this.tronoGelado) {
        if (this._retirarComPilhagem(alvo)) return;
      } else this._removerBaixa(alvo);
      if (batalha.esperaTauren) return;
    }
    if (batalha.vezDaBaixa !== null) return;
    if (batalha.reacaoMagia) {
      const { janela, nome } = batalha.reacaoMagia;
      delete batalha.reacaoMagia;
      if (!this._encerrarBatalhaSemConfronto(nome)) {
        if (!janela) return batalha.cartas.preparar();
        batalha.cartas.janela = janela;
        batalha.cartas._mudarVez(false);
        batalha.cartas._processar();
      }
      return;
    }
    if (batalha.espinhos?.length) {
      const pendentes = batalha.espinhos;
      batalha.espinhos = [];
      for (const { id, rival } of pendentes) {
        const dado = batalha.rolarDadoDaEtapa();
        batalha.cartas.avisarMagia(id, "Aura de Espinhos", "Dado " + dado +
          (dado === 1 ? " · Uma baixa no atacante" : " · Sem efeito"), null, { jogadorId: id, dados: [dado] });
        if (dado !== 1) continue;
        if (rival === 0) this.ferirGuardioes(1);
        else this._adicionarBaixaRefletida(rival);
      }
      batalha.vezDaBaixa = batalha.ids.find(id => batalha.baixas.get(id) > 0) ?? null;
      if (batalha.vezDaBaixa !== null) {
        batalha.resolvendoEspinhos = true;
        return this._baixarUnidadesDoComputador();
      }
    }
    delete batalha.resolvendoEspinhos;
    batalha.martelo = false;
    if (this._encerrarBatalhaSemConfronto()) return;
    if (batalha.segundaOnda && !this.guardioes(batalha.criatura).some(c => c.tipo === batalha.segundaOnda.tipo) && !this.jogadores.some(j =>
      this.unidadesParaAtaque(j.id, batalha.segundaOnda.tipo, "restante").length ||
      (batalha.segundaOnda.tipo === "distancia" && this.dadosDasTocas(j.id)))) batalha.segundaOnda = null;
    batalha.cartas.preparar();
  }

  _encerrarBatalhaSemConfronto(causa = null, aposNuvem = false) {
    const batalha = this.batalhaAtual;
    const participantes = this.participantesDaBatalha();
    const unidadesNoCampo = participantes.filter(u => u.territorioId === batalha.campoId);
    if (new Set(unidadesNoCampo.map(u => this.equipeDe(u.jogadorId))).size > 1) return false;

    // A Nuvem pode retirar o último sobrevivente, mas não muda o resultado já decidido.
    if (!aposNuvem && batalha.cartas.janela?.tipo === "fim-batalha") return false;
    if (!aposNuvem) batalha.vencedorId = unidadesNoCampo[0]?.jogadorId ?? null;
    if (!aposNuvem && batalha.ids?.some(id => this.experiencia.get(id)?.mao.includes("Nuvem de Doença") &&
        participantes.some(u => !this.saoAliados(id, u.jogadorId)))) {
      batalha.cartas.abrir("fim-batalha", null, () => this._encerrarBatalhaSemConfronto(causa, true));
      return true;
    }
    batalha.encerrada = true;
    for (const h of this.fichasHerois || []) {
      if (h.metamorfose) {
        delete h.metamorfose;
        h.tipo = "infantaria";
        h.forca--;
        h.vida--;
        if (h.territorioId) h.ferimentos = Math.max(0, h.ferimentos - 1);
      }
      if (!h.avatar) continue;
      delete h.avatar;
      h.forca--;
      h.vida -= 2;
      if (h.territorioId) h.ferimentos = Math.max(0, h.ferimentos - 2);
    }
    for (const id of batalha.cartas.sifoes?.keys() ?? []) batalha.cartas.descartarSifao(id);
    batalha.causaDoEncerramento = causa;
    batalha.cartas.janela = null;
    for (const [id, { unidade, jogadorId }] of batalha.cartas.devoradas) {
      const venceu = batalha.vencedorId === null ? !this.tronoGelado : this.saoAliados(batalha.vencedorId, jogadorId);
      if (venceu) this._registrarBaixaDaBatalha(unidade);
      else batalha.cartas.devoradas.delete(id);
    }
    batalha.temporarias = [];
    for (const unidade of [...batalha.invocadas].reverse()) {
      if (!this[unidade.tipo].includes(unidade)) continue;
      const total = this.unidadesDeCombate.filter(u => !u.heroi && this.saoAliados(u.jogadorId, unidade.jogadorId) && u.territorioId === unidade.territorioId).length;
      if (total > 3) {
        this._retirarUnidade(unidade);
      }
    }
    const concederXp = pontos => {
      for (const h of unidadesNoCampo) {
        if (h.heroi && h.nivel < 3 && batalha.atacantes.includes(h.jogadorId)) h.xp += pontos;
      }
    };
    if (batalha.criatura?.aliada) {
      const vivas = this.guardioes(batalha.criatura);
      concederXp(2 - vivas.length);
      for (const u of vivas) u.dados = u.maxDados;
      if (vivas.length === 1) {
        delete vivas[0].aliada;
        this.criaturas.set(batalha.campoId, vivas[0]);
      } else if (!vivas.length) this.criaturas.delete(batalha.campoId);
    } else if (batalha.criatura) {
      if (!batalha.criatura.dados) {
        concederXp(batalha.criatura.pontos);
        if (batalha.criatura.dragao) {
          this.dragoes.vencedora = "azul";
          this.dragoes.motivo = batalha.criatura.id === "mae" ? "Dragão derrotado" : "Filhote derrotado";
        } else this.criaturas.delete(batalha.campoId);
      }
      else {
        batalha.criatura.dados = batalha.criatura.maxDados;
        if (batalha.criatura.dragao) delete batalha.criatura.ferido;
      }
    }
    if (batalha.vencedorId !== null) {
      const compra = !this.pesquisas && this._comprarCartaDaBatalha(batalha.vencedorId, batalha.cartasCompradas);
      if (compra?.opcoes) batalha.aura = compra;
      else if (compra) this.eventos.emit("experiencia:comprada", { compras: [compra], momento: "vitoria" });
    }
    return true;
  }

  resolverPoderDeArea(poder, alvo) {
    const batalha = this.batalhaAtual;
    // A IA pode resolver a magia antes da primeira apresentação do mapa.
    const formacaoAnterior = this.participantesDaBatalha().map(u => ({ ...u }));
    if (poder.decomposicao) {
      this.operarios = this.operarios.filter(o => o.territorioId !== alvo.id || (this.tronoGelado && this.cartasFase.armados.has(o.id)));
      for (const forte of this.fortes) if (forte.territorioId === alvo.id) forte.operario = null;
      for (const o of alvo.operarios) this.cartasFase.armados.delete(o.id);
      if (!this.tronoGelado) alvo.fichas = alvo.fichas.filter(u => !u.armado);
    }
    // Definir todos os resultados antes de retirar invocações ou seus heróis.
    const resultados = alvo.fichas.map(unidade => ({ unidade, dado: TD.Combate.rolarDado() }));
    const acertos = resultados.filter(r => r.dado <= (poder.acerto ?? 2) && !batalha.cartas.escudos.has(r.unidade.id) &&
      !batalha.cartas.emCiclone(r.unidade) &&
      !(r.evitada = this._evadir(r.unidade, TD.Combate.rolarDado)));
    for (const { unidade } of acertos) {
      if (unidade.jogadorId === 0) this._ferirCriatura(unidade, 1);
      else if (!unidade.heroi) this._registrarBaixaDaBatalha(unidade);
    }
    const resolverHerois = inicio => {
      for (let i = inicio; i < acertos.length; i++) {
        const r = acertos[i], u = r.unidade;
        if (!u.heroi || ++u.ferimentos < u.vida) continue;
        const resposta = this._registrarBaixaDaBatalha(u, { nome: poder.nome, formacaoAnterior });
        if (resposta) return resposta.then(() => {
          r.reencarnou = !!u.territorioId && !u.ferimentos;
          return resolverHerois(i + 1);
        });
        r.reencarnou = !!u.territorioId && !u.ferimentos;
      }
    };
    const espera = resolverHerois(0);
    const concluir = () => this._finalizarArea(poder, alvo, batalha, formacaoAnterior, resultados, acertos);
    if (!espera) return concluir();
    batalha.esperaTauren = true;
    espera.then(() => {
      delete batalha.esperaTauren;
      if (batalha !== this.batalhaAtual) return;
      if (!concluir() && !batalha.encerrada) {
        if (poder.sombra || poder.gafanhotos) batalha.cartas.preparar();
        else if (batalha.cartas.janela) {
          batalha.cartas._mudarVez(false);
          batalha.cartas._processar();
        }
      }
      this.eventos.emit("combate:mudou");
    });
    return true;
  }

  _finalizarArea(poder, alvo, batalha, formacaoAnterior, resultados, acertos) {
    if (poder.congela) {
      batalha.congeladas ??= new Map();
      for (const u of alvo.fichas) batalha.congeladas.set(u, batalha.rodada + 1);
    }
    batalha.efeitosDeArea ??= [];
    batalha.efeitosDeArea.push({
      formacaoAnterior,
      nome: poder.nome, jogadorId: poder.heroi.jogadorId, territorio: alvo.territorio ?? alvo.id,
      dados: resultados.map(r => r.dado), acertos: acertos.length,
      operarios: alvo.operarios?.length, limite: poder.acerto ?? 2, area: poder.area, congela: poder.congela, excluirConjurador: poder.excluirConjurador,
      alvos: resultados.map(({ unidade, evitada, reencarnou }) => ({
        id: unidade.id, nome: unidade.nome || this.rotuloDaTropa(unidade),
        dano: reencarnou ? "Reencarnação" : evitada ? (batalha.cartas.tranquilidade.has(unidade.jogadorId) ? "Tranquilidade" : batalha.cartas.vodu.has(unidade.jogadorId) ? "Grande Vodu" : "Evasão") :
          batalha.cartas.emCiclone(unidade) ? "Ciclone" : batalha.cartas.escudos.has(unidade.id) ? "Escudo" : batalha.registroDeBaixas.some(b => b.unidade === unidade) ? "Baixa" :
          unidade.heroi ? "−1 vida" : unidade.jogadorId === 0 ? "−1 dado" : "Baixa"
      }))
    });
    this.eventos.emit("combate:resultado-magia", batalha.efeitosDeArea.at(-1));
    const autor = poder.heroi.jogadorId;
    const refletidas = acertos.filter(({ unidade }) => !this.saoAliados(autor, unidade.jogadorId) &&
      this._reagirComCarapaca(unidade, TD.Combate.rolarDado)).length;
    if (refletidas && (batalha.cartas.janela || poder.sombra || poder.gafanhotos)) {
      batalha.reacaoMagia = { janela: batalha.cartas.janela, filaDeBaixas: [], nome: poder.nome };
      const total = this._protegerBaixas(autor, Math.min(refletidas, this.capacidadeDeBaixas(autor)));
      if (total) {
        batalha.cartas.janela = null;
        batalha.baixas.set(autor, total);
        batalha.vezDaBaixa = autor;
        this._baixarUnidadesDoComputador();
        return true;
      }
      delete batalha.reacaoMagia;
    }
    this._encerrarBatalhaSemConfronto(poder.nome);
  }

  _adicionarBaixaRefletida(id) {
    const { baixas } = this.batalhaAtual;
    const atuais = baixas.get(id) || 0;
    if (atuais < this.capacidadeDeBaixas(id)) baixas.set(id, atuais + this._protegerBaixas(id, 1));
  }

  _protegerBaixas(jogadorId, total, ataques = null, rolar = null) {
    const b = this.batalhaAtual, cartas = b.cartas;
    const restantes = cartas.tranquilidade?.get(jogadorId) || 0;
    const evitadas = Math.min(restantes, total);
    if (evitadas) {
      cartas.tranquilidade.set(jogadorId, restantes - evitadas);
      cartas.avisarMagia(jogadorId, "Tranquilidade", "Restam " + (restantes - evitadas), null,
        { jogadorId, evitadas, ataques });
      total -= evitadas;
    }
    if (total && cartas.vodu?.has(jogadorId)) {
      const lancar = rolar || (b.reacaoMagia ? TD.Combate.rolarDado : b.rolarDadoDaEtapa || TD.Combate.rolarDado);
      const dados = Array.from({ length: total }, () => lancar());
      cartas.avisarMagia(jogadorId, "Grande Vodu", "Dados " + dados.join(", "), null,
        { jogadorId, dados, ataques });
      total -= dados.filter(d => d <= 4).length;
    }
    return total;
  }

  // Magias de área já têm um alvo definido. As baixas de ataque chegam protegidas à seleção.
  _evadir(unidade, rolar) {
    return !this._protegerBaixas(unidade.jogadorId, 1, null, rolar) || this._evadirHeroi(unidade, rolar, null);
  }

  _evadirHeroi(unidade, rolar, ataques = this.batalhaAtual.ataques) {
    const cartas = this.batalhaAtual.cartas;
    if (!unidade.heroi || unidade.nivel < 2 || this.herois.get(unidade.jogadorId) !== "demonios" ||
        cartas.silenciadas.has(unidade.id)) return false;
    const dado = rolar();
    cartas.avisarMagia(unidade.jogadorId, "Evasão", "Dado " + dado +
      (dado === 1 ? " · Baixa evitada" : " · Sem efeito"), null, { jogadorId: unidade.jogadorId, dados: [dado],
        ataques: this.batalhaAtual.reacaoMagia || this.batalhaAtual.resolvendoEspinhos ? null : ataques });
    return dado === 1;
  }

  _reagirComCarapaca(unidade, rolar) {
    const cartas = this.batalhaAtual.cartas;
    if (!unidade.heroi || unidade.nivel < 2 || this.herois.get(unidade.jogadorId) !== "cripta" ||
        cartas.silenciadas.has(unidade.id)) return false;
    const dado = rolar();
    cartas.avisarMagia(unidade.jogadorId, "Carapaça Espinhosa", "Dado " + dado +
      (dado <= 3 ? " · Uma baixa no atacante" : " · Sem efeito"), null,
      { jogadorId: unidade.jogadorId, dados: [dado] });
    return dado <= 3;
  }

  _removerBaixa(unidade) {
    const batalha = this.batalhaAtual;
    const ataque = batalha.ataques.find(a => a.jogadorId === unidade.jogadorId);
    if (ataque) ataque.baixasConfirmadas = (ataque.baixasConfirmadas || 0) + 1;
    batalha.baixaJaOferecida = false;
    batalha.baixaEscolhidaPorCarta = null;
    const evitada = this._evadirHeroi(unidade, batalha.reacaoMagia ? TD.Combate.rolarDado : batalha.rolarDadoDaEtapa || TD.Combate.rolarDado);
    if (!evitada && !batalha.reacaoMagia && !batalha.martelo && !batalha.resolvendoEspinhos &&
        batalha.tipoAtaque === "infantaria" && this.herois.get(unidade.jogadorId) === "bosque" &&
        this.participantesDaBatalha().some(h => h.heroi && h.jogadorId === unidade.jogadorId &&
          h.nivel >= 2 && !batalha.cartas.silenciadas.has(h.id))) {
      const rival = batalha.ataques.find(a => !this.saoAliados(a.jogadorId, unidade.jogadorId) &&
        a.baixas > (batalha.espinhos || []).filter(r => r.rival === a.jogadorId).length);
      if (rival) (batalha.espinhos ??= []).push({ id: unidade.jogadorId, rival: rival.jogadorId });
    }
    if (!evitada && (!unidade.heroi || ++unidade.ferimentos >= unidade.vida)) {
      const espera = this._registrarBaixaDaBatalha(unidade);
      if (espera) {
        batalha.esperaTauren = true;
        espera.then(() => {
          delete batalha.esperaTauren;
          if (batalha !== this.batalhaAtual) return;
          this._concluirBaixa(unidade, batalha);
          this._baixarUnidadesDoComputador();
          this.eventos.emit("combate:mudou");
        });
        return;
      }
    }
    this._concluirBaixa(unidade, batalha);
  }

  _concluirBaixa(unidade, batalha) {
    if (!batalha.reacaoMagia && this._reagirComCarapaca(unidade, batalha.rolarDadoDaEtapa)) {
      const rival = batalha.ataques.find(a => a.baixas && !this.saoAliados(a.jogadorId, unidade.jogadorId));
      if (rival) {
        const id = rival.jogadorId;
        if (id === 0) this.ferirGuardioes(1);
        else this._adicionarBaixaRefletida(id);
      }
    }
    // A morte do herói também pode remover um alvo das baixas restantes.
    const restantes = batalha.baixas.get(unidade.jogadorId) - 1;
    batalha.baixas.set(unidade.jogadorId, unidade.heroi && unidade.territorioId == null
      ? Math.min(restantes, this.capacidadeDeBaixas(unidade.jogadorId)) : restantes);
    const indice = batalha.ids.indexOf(unidade.jogadorId);
    const ordem = [...batalha.ids.slice(indice + 1), ...batalha.ids.slice(0, indice + 1)];
    batalha.vezDaBaixa = ordem.find(id => batalha.baixas.get(id) > 0) ?? null;
  }

  _registrarBaixaDaBatalha(unidade, magia) {
    const batalha = this.batalhaAtual;
    if (unidade.heroi && unidade.nivel === 3 && unidade.ferimentos >= unidade.vida &&
        this.herois.get(unidade.jogadorId) === "tauren" && !batalha.cartas.silenciadas.has(unidade.id)) {
      const pagamento = this._pagarMagiaOrc(unidade.jogadorId, "Reencarnação", [{ texto: unidade.nome, heroi: unidade, magia }]);
      const reviver = () => {
        unidade.ferimentos = 0;
        batalha.cartas.avisarMagia(unidade.jogadorId, "Reencarnação", "Vida totalmente restaurada", unidade.id);
      };
      if (pagamento?.then) return pagamento.then(pago => {
        if (batalha !== this.batalhaAtual) return;
        if (pago) reviver();
        else this._registrarMorte(unidade, batalha);
      });
      if (pagamento) return reviver();
    }
    this._registrarMorte(unidade, batalha);
  }

  _registrarMorte(unidade, batalha) {
    this._retirarUnidade(unidade);
    batalha.registroDeBaixas.push({ rodada: batalha.rodada, unidade });
  }

  _retirarUnidade(unidade) {
    if (unidade.invocador) {
      const b = this.batalhaAtual;
      if (unidade.fenix) {
        const h = this.fichasHerois.find(h => h.id === unidade.invocador);
        if (h) delete h.fenix;
      }
      if (unidade.besouro) {
        const h = this.fichasHerois.find(h => h.id === unidade.invocador);
        if (h?.besouros) h.besouros--;
      }
      b.temporarias = b.temporarias.filter(u => u !== unidade);
      return;
    }
    if (unidade.heroi) {
      const b = this.batalhaAtual;
      b.temporarias = (b.temporarias || []).filter(u => u.invocador !== unidade.id);
      if (b.cartas.vinganca?.heroi === unidade) b.cartas.vinganca = null;
      for (const [id, alvo] of b.cartas.devoradas) {
        if (alvo.unidade.invocador === unidade.id) b.cartas.devoradas.delete(id);
      }
      for (const h of this.fichasHerois) {
        if (h.nivel < 3 && h.territorioId === this.batalhaAtual.campoId && !this.saoAliados(h.jogadorId, unidade.jogadorId)) h.xp += 2;
      }
      this._retirarHeroiDoMapa(unidade);
      return;
    }
    this._retirarTropaDoMapa(unidade);
  }

  _retirarHeroiDoMapa(unidade) {
    unidade.territorioId = null;
    delete unidade.fenix;
    unidade.besouros = 0;
    unidade.ferimentos = unidade.xp = 0;
  }

  _retirarTropaDoMapa(unidade) {
    if (unidade.jogadorId === 0) {
      unidade.dados = 0;
      return;
    }
    if (unidade.armado) {
      this.cartasFase.armados.delete(unidade.id);
      this.operarios = this.operarios.filter(o => o !== unidade.armado);
      const obra = this.fortes.find(f => f.operario === unidade.armado);
      if (obra) {
        this.fortes = this.fortes.filter(f => f !== obra);
        this.eventos.emit("construcao:destruida", { forte: obra.id });
      }
      return;
    }
    const lista = this[unidade.tipo];
    if (this.bosque?.id === unidade.jogadorId && lista.includes(unidade)) {
      this.bosque.baixas.push({tipo:unidade.tipo, origem:unidade.territorioId});
    }
    lista.splice(lista.indexOf(unidade), 1);
  }

  continuarAposBatalha() {
    if (!this.batalhaAtual?.encerrada || this.batalhaAtual.aura) return false;
    this.batalhaAtual = null;
    if (this.dragoes?.vencedora) {
      this.combateEmResolucao = false;
      this.fase = "fim";
      this.eventos.emit("combate:mudou");
      this._anunciarParticipacao();
      return true;
    }
    const campos = this.camposDeBatalha();
    if (this._iniciarCampoUnico(campos)) return true;
    if (!campos.length && !this.temIndefesos()) this._concluirMovimento();
    this.eventos.emit("combate:mudou");
    return true;
  }

  operariosIndefesos() {
    return this.operariosNoTabuleiro.filter(o => !this.cartasFase.armados.has(o.id) && this._temUnidadeInimiga(o));
  }

  fortesIndefesos() {
    return this.fortes.filter(f => this._temUnidadeInimiga(f));
  }

  _temUnidadeInimiga(peca) {
    if (this.criaturas.has(peca.territorioId) ||
        (this.dragoesEm(peca.territorioId).length && this.equipeDe(peca.jogadorId) === "azul")) return true;
    return this.unidadesDeCombate.some(u => u.territorioId === peca.territorioId && !this.saoAliados(u.jogadorId, peca.jogadorId));
  }

  temIndefesos() {
    return this.operariosIndefesos().length > 0 || this.fortesIndefesos().length > 0;
  }

  confirmarRetiradaOperarios() {
    if (!this.combateEmResolucao || this.batalhaAtual || this.camposDeBatalha().length) return false;
    const retirados = new Set(this.operariosIndefesos());
    const destruidos = new Set(this.fortesIndefesos());
    if (!retirados.size && !destruidos.size) return false;
    this.operarios = this.operarios.filter(o => !retirados.has(o));
    this.fortes = this.fortes.filter(f => !destruidos.has(f));
    for (const forte of destruidos) this.eventos.emit("construcao:destruida", { forte: forte.id });
    this._concluirMovimento();
    this.eventos.emit("combate:mudou");
    return true;
  }

  #filaEvolucao = [];

  get evolucaoPendente() { return this.#filaEvolucao[0]; }

  atributosHeroi(h, nivel) {
    const j = this.jogadores.find(j => j.id === h.jogadorId);
    return TD.Herois.atributos(TD.Herois.carta(j, this.herois.get(j.id)), nivel);
  }

  _concluirMovimento() {
    if (this.evolucaoPendente) return;
    this.combateEmResolucao = false;
    this.cidadesComSaidaBloqueada.clear();
    if (!this.tronoGelado) this.cartasFase.armados.clear();
    this.#filaEvolucao = this.fichasHerois.filter(h => this.heroiAptoAEvoluir(h));
    this._oferecerEvolucao();
  }

  _oferecerEvolucao() {
    const h = this.evolucaoPendente;
    if (!h) return this._avancarParticipacao("recolha");
    const jogador = this.jogadores.find(j => j.id === h.jogadorId);
    if (!jogador.ehHumano) return this.decidirEvolucao(h.id, true);
    this.eventos.emit("heroi:evolucao", { jogador, h, proximo: this.atributosHeroi(h, h.nivel + 1) });
  }

  heroiAptoAEvoluir(h) {
    return h && h.territorioId != null && h.xp >= 2 && h.nivel < 3 && h.ultimoTurnoEvolucao !== this.turno;
  }

  podeEvoluirPelaFicha(h) {
    return this.heroiAptoAEvoluir(h) && h === this.altarDoJogador() && this.jogadorAtual.ehHumano &&
      this.jogadorLocal === this.jogadorAtual && !this.jogadoresEliminados.has(h.jogadorId) &&
      this.fase !== "fim" && !this.combateEmResolucao && !this.batalhaAtual && !this.evolucaoPendente;
  }

  #aplicarNivelHeroi(h) {
    Object.assign(h, this.atributosHeroi(h, h.nivel + 1));
    h.xp -= 2;
    h.ultimoTurnoEvolucao = this.turno;
  }

  evoluirPelaFicha(h) {
    if (!this.podeEvoluirPelaFicha(h)) return false;
    this.#aplicarNivelHeroi(h);
    this.eventos.emit("heroi:evoluiu", h);
    return true;
  }

  decidirEvolucao(id, aceitar) {
    const h = this.evolucaoPendente;
    if (!h || h.id !== id) return false;
    this.#filaEvolucao.shift();
    if (aceitar) this.#aplicarNivelHeroi(h);
    this._oferecerEvolucao();
    return true;
  }

  /** Verifica todas as cidades ao terminar a fase global de Movimento. */
  _resolverMarcha() {
    const {id,locais} = this.marcha;
    for (const [letra,casa] of Object.entries(locais)) {
      if (this.unidadesDeCombate.some(u => u.jogadorId !== id && u.territorioId === casa)) {
        delete locais[letra];
        this.eventos.emit("construcao:destruida", { ritual: letra });
      }
    }
    const mortos = !this.operarios.some(o => o.necromante);
    if (!mortos && (locais.A || locais.B || locais.C)) return false;
    this.vitoriaPorPontos = {jogador:this.jogadores.find(j => j.id !== id),
      motivo:mortos ? "Necromantes eliminados" : "Três Criptas destruídas"};
    return true;
  }

  _ativarRituais() {
    const {id,locais} = this.marcha;
    const ativos = Object.keys(locais).filter(l => this.operarios.some(o => o.necromante && o.territorioId === locais[l]));
    const classes = {A:"infantaria",B:"distancia",C:"voadora"};
    if (this.fase === "recolha") {
      for (const l of ativos) {
        const tipo = classes[l];
        if (tipo && this.reservasParaInvocar(id).includes(tipo) &&
            this.unidadesDeCombate.filter(u => !u.heroi && u.territorioId === locais[l]).length < 3)
          this._colocarDaReserva(id,tipo,locais[l]);
      }
    } else if (this.fase === "compra") {
      const opcoes = [this.evolucaoInfantaria,this.evolucaoDistancia,this.evolucaoVoadora]
        .map(m => m.get(id)).filter(p => p.nivel < p.perfis.length).sort((a,b) => a.nivel-b.nivel);
      for (const l of ativos) if (!classes[l] && opcoes.length) opcoes.shift().nivel++;
    }
  }

  _resolverBosque() {
    const b = this.bosque;
    const {arvore,cidade,rodadas} = this.tabuleiro.mapa.bosque;
    const ocupa = local => this.unidadesDeCombate.some(u => u.jogadorId === b.id && u.territorioId === local);
    b.cerco = ocupa(cidade) ? b.cerco + 1 : 0;
    const idCidade = this.tabuleiro.obter(cidade).cidade;
    if (b.cerco) this.cidadesMarcadas.add(idCidade);
    else this.cidadesMarcadas.delete(idCidade);
    const invasao = ocupa(arvore) || b.cerco >= 2;
    if (!invasao && ++b.ritual < rodadas) return false;
    const jogador = this.jogadores.find(j => invasao ? j.id === b.id : j.faccao === "elfos");
    const motivo = ocupa(arvore) ? "Nordrassil conquistada" : invasao ? "Cidade élfica conquistada" : "Ritual de Nordrassil concluído";
    this.vitoriaPorPontos = {jogador,motivo};
    return true;
  }

  _retornarAoBosque() {
    const b = this.bosque;
    const tab = this.tabuleiro;
    b.baixas = b.baixas.filter(({tipo,origem}) => {
      if (!this.reservasParaInvocar(b.id).includes(tipo)) return false;
      const distancia = id => TD.Hex.distancia(tab.obter(origem), tab.obter(id));
      const base = [...tab.mapa.bosque.retornos].sort((a,c) => distancia(a)-distancia(c)).find(id => {
        const tropas = this.unidadesDeCombate.filter(u => u.territorioId === id);
        return tropas.every(u => u.jogadorId === b.id) && tropas.filter(u => !u.heroi).length < 3;
      });
      if (!base) return true;
      this._colocarDaReserva(b.id,tipo,base);
      return false;
    });
  }

  _resolverOcupacoes() {
    if (this.bosque) return this._resolverBosque();
    if (this.marcha && this._resolverMarcha()) return true;
    for (const cidade of this.tabuleiro.cidades.values()) {
      if (this.marcha && cidade.territorio !== this.marcha.castelo) continue;
      if (!this.cidadeOcupada(cidade)) continue;
      if (this.cidadesMarcadas.has(cidade.id)) {
        const dono = this.jogadores.find(j => j.faccao === cidade.faccao);
        this.jogadoresEliminados.add(dono.id);
      } else this.cidadesMarcadas.add(cidade.id);
    }
    if (!this.jogadoresEliminados.size) return false;
    const continua = peca => !this.jogadoresEliminados.has(peca.jogadorId);
    this.operarios = this.operarios.filter(continua);
    if (this.tronoGelado) {
      for (const [id, u] of this.cartasFase.armados) if (!continua(u)) this.cartasFase.armados.delete(id);
    }
    this.infantaria = this.infantaria.filter(continua);
    for (const h of this.fichasHerois) if (!continua(h)) h.territorioId = null;
    this.distancia = this.distancia.filter(continua);
    this.voadora = this.voadora.filter(continua);
    this.construcoes = this.construcoes.filter(continua);
    this.fortes = this.fortes.filter(continua);
    for (const id of this.jogadoresEliminados) {
      this.operariosEmTreino.delete(id);
      this.pesquisas?.delete(id);
    }
    for (const fila of [this.infantariaEmTreino, this.distanciaEmTreino, this.voadoraEmTreino]) {
      for (const [id, treino] of fila) {
        if (!continua(treino)) fila.delete(id);
      }
    }
    if (this.elementos) {
      const i = this.jogadores.findIndex(j => this.jogadoresEliminados.has(j.id));
      this.elementos.vencedor = this.jogadores[(i + 3) % 4].id;
      this.elementos.motivo = "Eliminação do jogador à esquerda";
      return true;
    }
    if (this.dragoes) {
      const perdedoras = new Set([...this.jogadoresEliminados].map(id => this.equipeDe(id)));
      this.dragoes.vencedora = ["azul", "rubra"].find(e => !perdedoras.has(e)) || null;
      this.dragoes.motivo = "Eliminação de uma cidade rival";
      return true;
    }
    return new Set(this.jogadoresAtivos.map(j => j.equipe)).size <= 1;
  }

  territoriosParaRecolher() {
    if (this.marcha?.id === this.jogadorAtual.id) return [];
    if (this.fase !== "recolha") return [];
    const operarios = this.operariosLivres.filter(o => o.jogadorId === this.jogadorAtual.id);
    const trios = new Set();
    if (this.habilidadeRacial("mortos-vivos")) {
      const grupos = new Map();
      for (const { jogadorId, territorioId } of this.infantaria) {
        if (jogadorId !== this.jogadorAtual.id || this.tabuleiro.obter(territorioId).tipo !== "floresta") continue;
        grupos.set(territorioId, (grupos.get(territorioId) || 0) + 1);
      }
      // O trio só conta para a coleta. Não ocupa uma vaga de operário.
      for (const [territorioId, quantidade] of grupos) {
        if (quantidade >= 3) {
          trios.add(territorioId);
          operarios.push({ territorioId });
        }
      }
    }
    return TD.Recolha.identificarProdutores(this.tabuleiro, operarios, this.exaustaoPorTerritorio)
      .filter(p => !this.territoriosRecolhidos.has(p.territorio.id))
      .map(p => trios.has(p.territorio.id) ? { ...p, trio: true } : p);
  }

  iniciarReservasNaturais(ocultas = false) {
    this.reservasNaturais = new Map(this.tabuleiro.todos()
      .filter(t => t.tipo === "mina" || t.tipo === "floresta").map(t => [t.id, 20]));
    this.reservasOcultas = ocultas ? new Set(this.reservasNaturais.keys()) : null;
    this.reservasIniciais = new Map(this.reservasNaturais);
    if (!ocultas) return;
    // Foto 5, prancha 3. O valor da ficha vale para qualquer tipo de fonte.
    const cartela = [15, 15, 20, 20, 20, 20, 25, 25, 30];
    let fichas = [...cartela, ...cartela];
    for (const cidade of this.tabuleiro.cidades.values()) {
      const origem = this.tabuleiro.obter(cidade.territorio);
      const vizinhos = this.tabuleiro.vizinhos(origem);
      for (const tipo of ["mina", "floresta"]) {
        const id = vizinhos.find(t => t.tipo === tipo && this.reservasOcultas.has(t.id))?.id;
        if (!id) continue;
        this.reservasOcultas.delete(id);
        fichas.splice(fichas.indexOf(20), 1);
      }
    }
    for (const id of this.reservasOcultas) {
      if (!fichas.length) fichas = [...cartela, ...cartela];
      const indice = Math.floor(Math.random() * fichas.length);
      const valor = fichas.splice(indice, 1)[0];
      this.reservasNaturais.set(id, valor);
      this.reservasIniciais.set(id, valor);
    }
  }

  _fonteDoCastelo(id) {
    return this.marcha && this.tabuleiro.obter(this.marcha.castelo).vizinhos.some(v => v.id === id);
  }

  coletaFixa(id, quantidade) {
    if (this._fonteDoCastelo(id)) return {total:2*quantidade,restante:this.reservasNaturais.get(id),rolagens:[],nivel:null};
    const saldo = this.reservasNaturais.get(id);
    const total = Math.min(saldo, 2 * quantidade);
    return { total, restante: saldo - total, revelado: this.reservasOcultas?.has(id) ? saldo : null, rolagens: [], nivel: saldo === total ? "total" : null };
  }

  podeEncerrarRecolha() {
    return this.fase === "recolha" && !this.recolhaEmAndamento && !this.territoriosParaRecolher().length;
  }

  iniciarColetaAutomatica() {
    if (!this.jogadorAtual.ehHumano || this.recolhaEmAndamento || !this.territoriosParaRecolher().length) return false;
    this.ganhosDaColetaAutomatica ??= { madeira: 0, ouro: 0 };
    return true;
  }

  encerrarRecolha(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeEncerrarRecolha()) return false;
    const ganhos = this.ganhosDaColetaAutomatica;
    if (ganhos) {
      this.jogadorAtual.recursos.madeira += ganhos.madeira;
      this.jogadorAtual.recursos.ouro += ganhos.ouro;
    }
    this._avancarParticipacao("colocar-em-jogo");
    return true;
  }

  async recolherTerritorio(id, apresentar, rolarDado = TD.Recolha.rolarDado, usarTrio = true) {
    const jogador = this.jogadorAtual;
    if (!jogador.ehHumano || this.recolhaEmAndamento) return false;
    const produtor = this.territoriosParaRecolher().find(p => p.territorio.id === id);
    if (!produtor) return false;

    this.recolhaEmAndamento = true;
    try {
      this.eventos.emit("recolha:mudou");
      if (produtor.trio && !usarTrio) produtor.quantidade--;
      if (!produtor.quantidade) {
        this.territoriosRecolhidos.add(id);
        return true;
      }
      const { quantidade, recurso } = produtor;
      const resultado = this.reservasNaturais ? this.coletaFixa(id, quantidade)
        : TD.Recolha.resolverTerritorio(quantidade, this.exaustaoPorTerritorio.get(id), rolarDado, this._fonteDoCastelo(id));
      await apresentar({ ...produtor, ...resultado });
      if (this.fase !== "recolha" || this.jogadorAtual !== jogador) return false;
      const destino = this.ganhosDaColetaAutomatica || jogador.recursos;
      destino[recurso] += resultado.total;
      this.reservasOcultas?.delete(id);
      if (this.reservasNaturais) this.reservasNaturais.set(id, resultado.restante);
      if (resultado.nivel) this.exaustaoPorTerritorio.set(id, resultado.nivel);
      this.territoriosRecolhidos.add(id);
      return true;
    } finally {
      this.recolhaEmAndamento = false;
      this.eventos.emit("recolha:mudou");
    }
  }

  /** Recolha automática. Os testes podem fornecer um dado controlado. */
  recolherRecursos(jogadorId, rolarDado = TD.Recolha.rolarDado, resumir = false) {
    const jogador = this.jogadorAtual;
    if (this.fase !== "recolha" || jogador.id !== jogadorId || this.recolhaEmAndamento || this.ganhosDaColetaAutomatica ||
        typeof rolarDado !== "function") return false;

    const produtores = this.territoriosParaRecolher();
    const { ganhos, exaustao } = this.reservasNaturais
      ? { ganhos: { ouro: 0, madeira: 0 }, exaustao: this.exaustaoPorTerritorio }
      : TD.Recolha.resolver(produtores, this.exaustaoPorTerritorio, rolarDado, id => this._fonteDoCastelo(id));
    if (this.reservasNaturais) {
      for (const { territorio, recurso, quantidade } of produtores) {
        const resultado = this.coletaFixa(territorio.id, quantidade);
        ganhos[recurso] += resultado.total;
        this.reservasOcultas?.delete(territorio.id);
        this.reservasNaturais.set(territorio.id, resultado.restante);
        if (!resultado.restante) exaustao.set(territorio.id, "total");
      }
    }
    if (resumir) {
      const anterior = this.resumosColeta.get(jogadorId);
      this.resumosColeta.set(jogadorId, {
        ouro: ganhos.ouro + (anterior?.ouro || 0),
        madeira: ganhos.madeira + (anterior?.madeira || 0)
      });
    }
    this.exaustaoPorTerritorio = exaustao;
    jogador.recursos.ouro += ganhos.ouro;
    jogador.recursos.madeira += ganhos.madeira;
    this._avancarParticipacao("colocar-em-jogo");
    return true;
  }

  altarDoJogador(j = this.jogadorAtual) {
    return this.fichasHerois?.find(h => h.jogadorId === j.id);
  }

  podeReviverHeroi(nivel = 1) {
    const h = this.altarDoJogador();
    const { ouro, madeira } = this.jogadorAtual.recursos;
    return !!h && h.territorioId == null && !h.turnoDisponivel && this.podeGastarEm("treino") &&
      Number.isInteger(nivel) && nivel >= 1 && nivel <= h.nivel && ouro >= nivel && madeira >= nivel;
  }

  reviverHeroi(nivel = this.altarDoJogador()?.nivel) {
    if (!this.podeReviverHeroi(nivel)) return false;
    const h = this.altarDoJogador();
    Object.assign(h, this.atributosHeroi(h, nivel));
    this.jogadorAtual.recursos.ouro -= h.nivel;
    this.jogadorAtual.recursos.madeira -= h.nivel;
    h.turnoDisponivel = this.turno + 1;
    this.opcaoCompraAtual = "treino";
    this.eventos.emit("treino:mudou");
    return true;
  }

  locaisDoHeroi(j = this.jogadorAtual) {
    const h = this.altarDoJogador(j);
    return h?.turnoDisponivel && !this.jogadoresEliminados.has(j.id) ? this._locaisParaColocar(j, h, []) : [];
  }

  colocarHeroi(id) {
    if (this.fase !== "colocar-em-jogo" || !this.locaisDoHeroi().includes(id)) return false;
    const h = this.altarDoJogador();
    const cidade = this._cidadeDoJogador(this.jogadorAtual);
    if (id === cidade.territorio && this.cidadeOcupada(cidade)) this.cidadesComSaidaBloqueada.add(id);
    h.territorioId = id;
    delete h.turnoDisponivel;
    this.eventos.emit("treino:mudou");
    return true;
  }

  get treinoAtual() { return this.operariosEmTreino.get(this.jogadorAtual.id); }

  _cidadeDoJogador(jogador) {
    return [...this.tabuleiro.cidades.values()].find(c => c.faccao === jogador.faccao);
  }

  construcoesDoJogador(jogadorId, tipo) {
    return this.construcoes.filter(obra => obra.jogadorId === jogadorId && (!tipo || (obra.tipo || "infantaria") === tipo));
  }

  quarteisConcluidos(jogadorId) {
    const anexos = this.construcoesDoJogador(jogadorId, "infantaria").filter(obra => !this.obraEmAndamento(obra));
    return [TD.Construcoes.idQuartel(jogadorId), ...anexos.map(obra => obra.id)];
  }

  edificiosDistanciaConcluidos(jogadorId) {
    return this.construcoesDoJogador(jogadorId, "distancia").filter(obra => !this.obraEmAndamento(obra)).map(obra => obra.id);
  }

  edificiosVoadoraConcluidos(jogadorId) {
    return this.construcoesDoJogador(jogadorId, "voadora").filter(obra => !this.obraEmAndamento(obra)).map(obra => obra.id);
  }

  podeGastarEm(opcao) {
    if (this.marcha?.id === this.jogadorAtual.id) return false;
    return this.fase === "compra" && (!this.opcaoCompraAtual || this.opcaoCompraAtual === opcao);
  }

  podeFortalecerNaCidade() {
    // Só a construção aceita novas seleções depois de confirmar a compra.
    return (!this.opcaoCompraAtual || this.opcaoCompraAtual === "construcao") && this.podeFazerCompra();
  }

  podeFazerCompra() {
    if (this.fase !== "compra") return false;
    const { id } = this.jogadorAtual;
    return this.podeReviverHeroi() || this.podePesquisar() || this.podeTreinarOperario() ||
      this.podeConstruirQuartel() || this.podeConstruirEdificioDistancia() || this.podeConstruirEdificioVoadora() ||
      this.locaisParaConstruirForte().length > 0 ||
      this.podeEvoluirInfantaria() || this.podeEvoluirDistancia() || this.podeEvoluirVoadora() ||
      this.quarteisConcluidos(id).some(quartel => this.podeTreinarInfantaria(quartel)) ||
      this.edificiosDistanciaConcluidos(id).some(edificio => this.podeTreinarDistancia(edificio)) ||
      this.edificiosVoadoraConcluidos(id).some(edificio => this.podeTreinarVoadora(edificio));
  }

  perfilInfantaria(jogadorId) {
    return this.perfilUnidade("infantaria", jogadorId);
  }

  perfilUnidade(tipo, jogadorId) {
    if (jogadorId === 0) return { nivel: 1, forca: this.batalhaAtual.criatura.forca };
    const evolucao = { distancia: this.evolucaoDistancia, voadora: this.evolucaoVoadora }[tipo] || this.evolucaoInfantaria;
    const { nivel, perfis } = evolucao.get(jogadorId);
    return { nivel, ...perfis[nivel - 1] };
  }

  rotuloDaTropa({ tipo, jogadorId, armado, heroi, invocador, nome: titulo, vida, ferimentos }, nivel = this.perfilUnidade(tipo, jogadorId).nivel) {
    if (invocador) return titulo;
    if (heroi) return `★ ${titulo} · ${"❤️".repeat(Math.max(0, vida - ferimentos))}${"🩶".repeat(Math.min(vida, ferimentos))} (${vida - ferimentos}/${vida} de vida)`;
    if (jogadorId === 0) return "Criatura neutra";
    const faccao = this.jogadores.find(jogador => jogador.id === jogadorId)?.faccao;
    const nome = armado ? "Operário armado" : this.nomesDasUnidades[faccao]?.[tipo]?.[nivel - 1] || TD.Combate.nomeDaUnidade(tipo);
    return `${nome} nível ${nivel}`;
  }

  podeEvoluirInfantaria() {
    const { id } = this.jogadorAtual;
    const { quarteisParaEvoluir } = this.perfilInfantaria(id);
    return this._podeEvoluir("infantaria", quarteisParaEvoluir, this.quarteisConcluidos(id).length);
  }

  podeEvoluirDistancia() {
    const { id } = this.jogadorAtual;
    const { edificiosParaEvoluir } = this.perfilUnidade("distancia", id);
    return this._podeEvoluir("distancia", edificiosParaEvoluir, this.edificiosDistanciaConcluidos(id).length);
  }

  podeEvoluirVoadora() {
    const { id } = this.jogadorAtual;
    const { edificiosParaEvoluir } = this.perfilUnidade("voadora", id);
    return this._podeEvoluir("voadora", edificiosParaEvoluir, this.edificiosVoadoraConcluidos(id).length);
  }

  _podeEvoluir(tipo, requisito, edificios) {
    if (!this.podeGastarEm("evolucao") || this.tiposEvoluidosNaCompra.has(tipo)) return false;
    const jogador = this.jogadorAtual;
    const { ouro, madeira } = TD.Combate.custoEvolucao;
    return Boolean(requisito && edificios >= requisito &&
      jogador.recursos.ouro >= ouro && jogador.recursos.madeira >= madeira);
  }

  evoluirInfantaria(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeEvoluirInfantaria()) return false;
    return this._evoluir("infantaria", this.evolucaoInfantaria.get(jogadorId));
  }

  evoluirDistancia(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeEvoluirDistancia()) return false;
    return this._evoluir("distancia", this.evolucaoDistancia.get(jogadorId));
  }

  evoluirVoadora(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeEvoluirVoadora()) return false;
    return this._evoluir("voadora", this.evolucaoVoadora.get(jogadorId));
  }

  _evoluir(tipo, progresso) {
    const jogador = this.jogadorAtual;
    const { ouro, madeira } = TD.Combate.custoEvolucao;
    jogador.recursos.ouro -= ouro;
    jogador.recursos.madeira -= madeira;
    this._aplicarEvolucao(tipo, progresso);
    this.eventos.emit("treino:mudou");
    return true;
  }

  _aplicarEvolucao(tipo, progresso) {
    progresso.nivel++;
    this.tiposEvoluidosNaCompra.add(tipo);
    this.opcaoCompraAtual = "evolucao";
  }

  habilidadeRacial(faccao) {
    return this.raciais && this.jogadorAtual.faccao === faccao;
  }

  construtoresNoLocal(id) {
    return this.operariosEm(id).filter(o => o.jogadorId === this.jogadorAtual.id &&
      !this.construtoresUsados.has(o.id));
  }

  podeCooperar(id, quantidade = 1) {
    const { ouro, madeira } = this.jogadorAtual.recursos;
    return this.fase === "compra" && !this.opcaoCompraAtual && this.habilidadeRacial("azul") &&
      ouro >= 3 * quantidade && madeira >= 3 * quantidade && this.construtoresNoLocal(id).length >= 2 * quantidade;
  }

  avaliarSelecaoDeCompra(categoria, tipos, cooperativa = false, equipes = null, fortes = []) {
    const imediatas = equipes ? tipos.filter(tipo => equipes.get(tipo)?.length === 2).length : cooperativa ? tipos.length : 0;
    const evolucao = categoria === "evolucao";
    const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
    const unitario = evolucao ? TD.Combate.custoEvolucao : { ouro: custoEmOuro, madeira: custoEmMadeira };
    const duplas = fortes.filter(f => f.equipe.length === 2).length;
    const normais = tipos.length - imediatas + fortes.length - duplas;
    const custo = { ouro: normais * unitario.ouro + 3 * (imediatas + duplas), madeira: normais * unitario.madeira + 3 * (imediatas + duplas) };
    if ((fortes.length && categoria !== "construcao") || ((imediatas + duplas) && (categoria !== "construcao" || this.opcaoCompraAtual || !this.habilidadeRacial("azul"))) ||
        (!tipos.length && !fortes.length) || !this.podeGastarEm(categoria) || new Set(tipos).size !== tipos.length) {
      return { custo, impedimento: "indisponivel" };
    }
    const { ouro, madeira } = this.jogadorAtual.recursos;
    if (custo.ouro > ouro || custo.madeira > madeira) return { custo, impedimento: "recursos" };
    if (evolucao) {
      const validadores = { infantaria: this.podeEvoluirInfantaria, distancia: this.podeEvoluirDistancia, voadora: this.podeEvoluirVoadora };
      const disponivel = tipos.every(tipo => Object.hasOwn(validadores, tipo) && validadores[tipo].call(this));
      return { custo, impedimento: disponivel ? null : "indisponivel" };
    }
    if (categoria !== "construcao" || tipos.some(tipo =>
      !["infantaria", "distancia", "voadora"].includes(tipo) || this.impedimentoParaConstruirEdificio(tipo) === "limite")) {
      return { custo, impedimento: "indisponivel" };
    }
    const cidade = this._cidadeDoJogador(this.jogadorAtual);
    const operarios = cidade ? this.construtoresNoLocal(cidade.territorio) : [];
    if (equipes) {
      const alocados = tipos.flatMap(tipo => equipes.get(tipo) || []);
      if (tipos.some(tipo => ![1, 2].includes(equipes.get(tipo)?.length)) ||
          new Set(alocados).size !== alocados.length || alocados.some(o => !operarios.includes(o) || this.cartasFase.armados.has(o.id))) {
        return { custo, impedimento: "operarios" };
      }
    }
    if (fortes.length) {
      const livres = new Set(this.operariosParaConstruirForte());
      const anteriores = [];
      for (const forte of fortes) {
        const { territorioId, equipe, substituirId } = forte;
        const opcoes = this.substituicoesParaObra(territorioId, anteriores);
        if (opcoes && !opcoes.some(f => f.id === substituirId) || !opcoes && substituirId !== undefined)
          return { custo, impedimento: "indisponivel" };
        if (![1, 2].includes(equipe.length) || equipe.some(o => !livres.delete(o) || o.territorioId !== territorioId) ||
            (equipe.length === 2 && !this.podeCooperar(territorioId))) return { custo, impedimento: "operarios" };
        anteriores.push(forte);
      }
    }
    return { custo, operarios, impedimento: operarios.length < tipos.length + imediatas ? "operarios" : null };
  }

  confirmarSelecaoDeCompra(jogadorId, categoria, tipos, cooperativa = false, equipes = null, fortes = []) {
    const jogador = this.jogadorAtual;
    if (jogador.id !== jogadorId) return false;
    const { custo, operarios, impedimento } = this.avaliarSelecaoDeCompra(categoria, tipos, cooperativa, equipes, fortes);
    if (impedimento) return false;
    if (categoria === "evolucao") {
      const evolucoes = { infantaria: this.evolucaoInfantaria, distancia: this.evolucaoDistancia, voadora: this.evolucaoVoadora };
      jogador.recursos.ouro -= custo.ouro;
      jogador.recursos.madeira -= custo.madeira;
      for (const tipo of tipos) this._aplicarEvolucao(tipo, evolucoes[tipo].get(jogadorId));
    } else {
      for (const forte of fortes) this._iniciarForte(jogadorId, forte);
      if (equipes) {
        for (const tipo of tipos) this._iniciarObraNaCidade(tipo, ...equipes.get(tipo));
      } else tipos.forEach((tipo, indice) => this._iniciarObraNaCidade(tipo, operarios[indice], cooperativa ? operarios[indice + tipos.length] : null));
    }
    this.eventos.emit("treino:mudou");
    return true;
  }

  _podePagarConstrucao() {
    const { ouro, madeira } = this.recursosQueFaltamParaConstruir();
    return this.podeGastarEm("construcao") && ouro === 0 && madeira === 0;
  }

  recursosQueFaltamParaConstruir({ ouro: custoOuro, madeira: custoMadeira } = {
    ouro: TD.Construcoes.custoEmOuro, madeira: TD.Construcoes.custoEmMadeira
  }) {
    const { ouro, madeira } = this.jogadorAtual.recursos;
    return {
      ouro: Math.max(0, custoOuro - ouro),
      madeira: Math.max(0, custoMadeira - madeira)
    };
  }

  podeConsultarCustoDeConstrucao() {
    const { ouro, madeira } = this.recursosQueFaltamParaConstruir();
    return this.podeGastarEm("construcao") && (ouro > 0 || madeira > 0);
  }

  _prepararObra(operario, ajudante) {
    const { recursos } = this.jogadorAtual;
    recursos.ouro -= ajudante ? 3 : TD.Construcoes.custoEmOuro;
    recursos.madeira -= ajudante ? 3 : TD.Construcoes.custoEmMadeira;
    if (ajudante) {
      this.construtoresUsados.add(operario.id);
      this.construtoresUsados.add(ajudante.id);
      return { operario: null, turnoDisponivel: this.turno };
    }
    this.opcaoCompraAtual = "construcao";
    const prazo = { turnoDisponivel: this.turno + 1 };
    if (!operario) return { ...prazo, operario: null, espectral: true };
    if (this.habilidadeRacial("mortos-vivos")) {
      this.construtoresUsados.add(operario.id);
      return { ...prazo, operario: null, autonoma: true };
    }
    this.operarios.splice(this.operarios.indexOf(operario), 1);
    return { ...prazo, operario };
  }

  fortesDoJogador(jogadorId) {
    return this.fortes.filter(f => f.jogadorId === jogadorId);
  }

  operariosParaConstruirForte() {
    return this._podePagarConstrucao() ? this.operariosAptosParaForte() : [];
  }

  operariosAptosParaForte() {
    const jogador = this.jogadorAtual;
    const { id } = jogador;
    const fortes = this.fortesDoJogador(id);
    const limite = fortes.length >= TD.Construcoes.limiteFortes;
    if (limite && !jogador.ehHumano) return [];
    const territorioDaCidade = this._cidadeDoJogador(jogador)?.territorio;
    return this.operariosLivres.filter(o => o.jogadorId === id && !this.construtoresUsados.has(o.id) && o.territorioId !== territorioDaCidade &&
      (!limite || this.fortesParaSubstituir(o.territorioId).length) &&
      this.tabuleiro.obter(o.territorioId).tipo !== "montanha");
  }

  locaisParaConstruirForte() {
    return [...new Set(this.operariosParaConstruirForte().map(o => o.territorioId))];
  }

  substituicoesParaObra(destino, anteriores) {
    const existentes = this.fortesDoJogador(this.jogadorAtual.id)
      .filter(f => !anteriores.some(a => a.substituirId === f.id));
    if (existentes.length + anteriores.length < TD.Construcoes.limiteFortes) return null;
    return existentes.filter(f => !this.obraEmAndamento(f) && f.territorioId !== destino);
  }

  fortesParaSubstituir(destino) {
    const fortes = this.fortesDoJogador(this.jogadorAtual.id);
    if (fortes.length < TD.Construcoes.limiteFortes) return [];
    return fortes.filter(f => !this.obraEmAndamento(f) && f.territorioId !== destino);
  }

  construirForte(jogadorId, territorioId, operarioId, substituirId, cooperativa = false) {
    if (this.jogadorAtual.id !== jogadorId) return false;
    const operario = this.operariosParaConstruirForte().find(o =>
      o.territorioId === territorioId && (operarioId === undefined || o.id === operarioId));
    if (!operario) return false;
    if (cooperativa && !this.podeCooperar(territorioId)) return false;
    const ajudante = cooperativa && this.construtoresNoLocal(territorioId).find(o => o !== operario);
    const equipe = ajudante ? [operario, ajudante] : [operario];
    return this.confirmarSelecaoDeCompra(jogadorId, "construcao", [], false, null, [{ territorioId, equipe, substituirId }]);
  }

  _iniciarForte(jogadorId, { territorioId, equipe: [operario, ajudante], substituirId }) {
    if (substituirId !== undefined) this.fortes.splice(this.fortes.findIndex(f => f.id === substituirId), 1);
    this.fortes.push({ id: `F${this.proximoForteId++}`, jogadorId, territorioId,
      ...this._prepararObra(operario, ajudante) });
  }

  _fortesDisponiveis(jogador) {
    return this.fortesDoJogador(jogador.id).filter(f => f.operario && f.turnoDisponivel <= this.turno &&
      this._temVaga(jogador.id, f.territorioId, this.operarios));
  }

  fortesParaConcluir() {
    return this.fase === "colocar-em-jogo" ? this._fortesDisponiveis(this.jogadorAtual) : [];
  }

  reforcosParaForte(forte) {
    if (!forte || this.obraEmAndamento(forte) || forte.jogadorId !== this.jogadorAtual.id) return [];
    return this._reforcosParaDestino(forte.territorioId);
  }

  reforcosParaCidade(cidade) {
    if (cidade?.faccao !== this.jogadorAtual.faccao) return [];
    return this._reforcosParaDestino(cidade.territorio);
  }

  _reforcosParaDestino(territorioId) {
    if (this.fase !== "colocar-em-jogo") return [];
    const jogadorId = this.jogadorAtual.id;
    const reforcos = this.podeColocarOperario(territorioId) ? [{ tipo: "operario" }] : [];
    for (const quartelId of this.quarteisConcluidos(jogadorId)) {
      if (this.podeColocarInfantaria(quartelId, territorioId)) reforcos.push({ tipo: "infantaria", quartelId });
    }
    for (const quartelId of this.edificiosDistanciaConcluidos(jogadorId)) {
      if (this.locaisParaColocarDistancia(quartelId).includes(territorioId)) reforcos.push({ tipo: "distancia", quartelId });
    }
    for (const quartelId of this.edificiosVoadoraConcluidos(jogadorId)) {
      if (this.locaisParaColocarVoadora(quartelId).includes(territorioId)) reforcos.push({ tipo: "voadora", quartelId });
    }
    return reforcos;
  }

  concluirForte(jogadorId, forteId) {
    if (this.jogadorAtual.id !== jogadorId) return false;
    const forte = this.fortesParaConcluir().find(f => f.id === forteId);
    if (!forte) return false;
    const operario = forte.operario;
    this.operarios.push(operario);
    forte.operario = null;
    this.eventos.emit("treino:mudou", { operarioDoForte: operario });
    return true;
  }

  podeConstruirQuartel() {
    return this._podeConstruirEdificio("infantaria");
  }

  podeConstruirEdificioDistancia() {
    return this._podeConstruirEdificio("distancia");
  }

  podeConstruirEdificioVoadora() {
    return this._podeConstruirEdificio("voadora");
  }

  _podeConstruirEdificio(tipo) {
    return this._podePagarConstrucao() && !this.impedimentoParaConstruirEdificio(tipo);
  }

  impedimentoParaConstruirEdificio(tipo) {
    const { limiteQuarteisAnexos, limiteEdificiosDistancia, limiteEdificiosVoadora } = TD.Construcoes;
    const limites = { infantaria: limiteQuarteisAnexos, distancia: limiteEdificiosDistancia, voadora: limiteEdificiosVoadora };
    const jogador = this.jogadorAtual;
    if (this.construcoesDoJogador(jogador.id, tipo).length >= limites[tipo]) return "limite";
    const cidade = this._cidadeDoJogador(jogador);
    return cidade && this.construtoresNoLocal(cidade.territorio).length ? null : "operario";
  }

  construirQuartel(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeConstruirQuartel()) return false;
    return this._construirEdificio("infantaria");
  }

  construirEdificioDistancia(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeConstruirEdificioDistancia()) return false;
    return this._construirEdificio("distancia");
  }

  construirEdificioVoadora(jogadorId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeConstruirEdificioVoadora()) return false;
    return this._construirEdificio("voadora");
  }

  _construirEdificio(tipo) {
    const jogador = this.jogadorAtual;
    const cidade = this._cidadeDoJogador(jogador);
    const operario = this.construtoresNoLocal(cidade.territorio)[0];
    this._iniciarObraNaCidade(tipo, operario);
    this.eventos.emit("treino:mudou");
    return true;
  }

  _iniciarObraNaCidade(tipo, operario, ajudante = null) {
    const { id: jogadorId } = this.jogadorAtual;
    const { idQuartel, idEdificioDistancia, idEdificioVoadora } = TD.Construcoes;
    const gerarId = { infantaria: idQuartel, distancia: idEdificioDistancia, voadora: idEdificioVoadora };
    let numero = tipo === "infantaria" ? 2 : 1;
    while (this.construcoes.some(o => o.id === gerarId[tipo](jogadorId, numero))) numero++;
    const id = gerarId[tipo](jogadorId, numero);
    this.construcoes.push({ id, tipo, numero, jogadorId, ...this._prepararObra(operario, ajudante) });
  }

  obraEmAndamento(obra) { return Boolean(obra?.operario || obra?.espectral || obra?.autonoma); }

  _obraDisponivel(jogador, obra) {
    return this.obraEmAndamento(obra) && obra.jogadorId === jogador.id &&
      (obra.espectral ? obra.turnoDisponivel <= this.turno : this._temColocacaoDisponivel(jogador, obra, this.operarios));
  }

  podeConcluirQuartel(quartelId) {
    return this.fase === "colocar-em-jogo" &&
      this._obraDisponivel(this.jogadorAtual, this.construcoes.find(obra => obra.id === quartelId));
  }

  obrasDaCidadeParaConcluir() {
    if (this.fase !== "colocar-em-jogo") return [];
    return this.construcoesDoJogador(this.jogadorAtual.id).filter(obra => this._obraDisponivel(this.jogadorAtual, obra));
  }

  concluirQuartel(jogadorId, quartelId) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeConcluirQuartel(quartelId)) return false;
    const obra = this.construcoes.find(obra => obra.id === quartelId);
    const cidade = this._cidadeDoJogador(this.jogadorAtual);
    if (obra.operario) {
      this.operarios.push(obra.operario);
      if (this.cidadeOcupada(cidade)) this.cidadesComSaidaBloqueada.add(cidade.territorio);
    }
    obra.operario = null;
    delete obra.espectral;
    this.eventos.emit("treino:mudou");
    return true;
  }

  operariosAlocados(jogadorId) {
    return [...this.construcoesDoJogador(jogadorId), ...this.fortesDoJogador(jogadorId)]
      .flatMap(obra => obra.operario ? [obra.operario] : []);
  }

  podePesquisar(quantidade = 1) {
    return !!this.pesquisas && !this.avaliarRecrutamento([{ tipo: "pesquisa", id: "operarios", quantidade }]).impedimento;
  }

  _entregarPesquisas() {
    const id = this.jogadorAtual.id;
    while (this.pesquisas?.get(id) && !this.auraPesquisa) {
      this.pesquisas.set(id, this.pesquisas.get(id) - 1);
      const compra = this._comprarCartaDaBatalha(id);
      if (compra?.opcoes) this.auraPesquisa = compra;
      else if (compra && this.jogadorAtual.ehHumano) this.cartasPesquisaPendentes.push(compra.nome);
    }
  }

  podeTreinarOperario() {
    return !this._planoDeRecrutamento([{ tipo: "operarios", id: "operarios" }]).impedimento;
  }

  treinarOperario(jogadorId) {
    return this.recrutar(jogadorId, [{ tipo: "operarios", id: "operarios" }]);
  }

  locaisParaColocarOperario() {
    return this.fase === "colocar-em-jogo"
      ? this._locaisParaColocar(this.jogadorAtual, this.treinoAtual, this.operarios) : [];
  }

  podeColocarOperario(territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    return this.locaisParaColocarOperario().includes(territorioId);
  }

  _temVaga(jogadorId, territorioId, unidades) {
    return unidades.filter(u => !u.heroi && this.saoAliados(u.jogadorId, jogadorId) && u.territorioId === territorioId).length < 3;
  }

  respeitaLotacao(pecas, jogadorId) {
    if (this.#centroTeste && pecas !== this.operarios) {
      const centro = pecas.filter(u => !u.heroi && u.territorioId === this.#centroTeste && this.saoAliados(u.jogadorId, jogadorId));
      if (centro.length > 9) return false;
      pecas = pecas.filter(u => u.territorioId !== this.#centroTeste);
    }
    return TD.Movimento.respeitaLimite(pecas.filter(u => !u.heroi), jogadorId, id => this.saoAliados(id, jogadorId));
  }

  _temColocacaoDisponivel(jogador, treino, unidades) {
    if (!treino || treino.turnoDisponivel > this.turno) return false;
    const cidade = this._cidadeDoJogador(jogador);
    return !!cidade && this._temVaga(jogador.id, cidade.territorio, unidades);
  }

  _locaisParaColocar(jogador, treino, unidades) {
    if (!treino || treino.turnoDisponivel > this.turno) return [];
    const cidade = this._cidadeDoJogador(jogador);
    const fortes = this.fortesDoJogador(jogador.id).filter(f => !this.obraEmAndamento(f)).map(f => f.territorioId);
    return [...new Set([cidade?.territorio, ...fortes])]
      .filter(id => id && this._temVaga(jogador.id, id, unidades));
  }

  colocarOperario(jogadorId, territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeColocarOperario(territorioId)) return false;
    return this._colocarTreinado(TD.Operarios, this.operarios, this.operariosEmTreino, jogadorId, territorioId,
      this.operariosAlocados(jogadorId));
  }

  podeTreinarInfantaria(quartelId = TD.Construcoes.idQuartel(this.jogadorAtual.id)) {
    return !this._planoDeRecrutamento([{ tipo: "infantaria", id: quartelId }]).impedimento;
  }

  podeTreinarDistancia(edificioId) {
    return !this._planoDeRecrutamento([{ tipo: "distancia", id: edificioId }]).impedimento;
  }

  podeTreinarVoadora(edificioId) {
    return !this._planoDeRecrutamento([{ tipo: "voadora", id: edificioId }]).impedimento;
  }

  treinarInfantaria(jogadorId, quartelId = TD.Construcoes.idQuartel(jogadorId)) {
    return this.recrutar(jogadorId, [{ tipo: "infantaria", id: quartelId }]);
  }

  treinarDistancia(jogadorId, edificioId) {
    return this.recrutar(jogadorId, [{ tipo: "distancia", id: edificioId }]);
  }

  treinarVoadora(jogadorId, edificioId) {
    return this.recrutar(jogadorId, [{ tipo: "voadora", id: edificioId }]);
  }

  _dadosDoRecrutamento(tipo, jogadorId) {
    const ativos = unidades => unidades.filter(u => u.jogadorId === jogadorId).length;
    if (tipo === "operarios") return {
      regra: TD.Operarios, fila: this.operariosEmTreino, vagas: ["operarios"],
      ocupados: ativos(this.operarios) + this.operariosAlocados(jogadorId).length
    };
    const classes = {
      infantaria: { regra: TD.Infantaria, listarEdificios: this.quarteisConcluidos },
      distancia: { regra: TD.Distancia, listarEdificios: this.edificiosDistanciaConcluidos },
      voadora: { regra: TD.Voadora, listarEdificios: this.edificiosVoadoraConcluidos }
    };
    if (!Object.hasOwn(classes, tipo)) return null;
    const { regra, listarEdificios } = classes[tipo];
    const fila = this[`${tipo}EmTreino`];
    return {
      regra, fila, vagas: listarEdificios.call(this, jogadorId),
      ocupados: ativos(this[tipo]) + ativos([...fila.values()])
    };
  }

  _planoDeRecrutamento(vagas) {
    const custo = { ouro: 0, madeira: 0 };
    if (!vagas.length || !this.podeGastarEm("treino")) return { custo, impedimento: "indisponivel" };
    const { id: jogadorId, recursos } = this.jogadorAtual;
    const porTipo = new Map();
    const treinos = [];
    const pesquisa = vagas.find(v => v.tipo === "pesquisa");
    if (pesquisa) {
      if (!this.pesquisas || this.treinoAtual || this.pesquisas.has(jogadorId) ||
          ![1, 2].includes(pesquisa.quantidade) || pesquisa.id !== "operarios" ||
          vagas.filter(v => v.tipo === "pesquisa" || v.tipo === "operarios").length !== 1)
        return { custo, impedimento: "indisponivel" };
      custo.ouro = pesquisa.quantidade;
    }
    for (const { tipo, id } of vagas) {
      if (tipo === "pesquisa") continue;
      if (tipo === "operarios" && this.pesquisas?.has(jogadorId)) return { custo, impedimento: "indisponivel" };
      if (!porTipo.has(tipo)) {
        const dados = this._dadosDoRecrutamento(tipo, jogadorId);
        if (!dados) return { custo, impedimento: "indisponivel" };
        porTipo.set(tipo, { ...dados, selecionadas: new Set() });
      }
      const { regra, fila, vagas: vagasDoTipo, selecionadas } = porTipo.get(tipo);
      const operario = tipo === "operarios";
      const chave = operario ? jogadorId : id;
      if (!vagasDoTipo.includes(id) || selecionadas.has(id) || fila.has(chave)) return { custo, impedimento: "indisponivel" };
      selecionadas.add(id);
      custo.ouro += regra.custoEmOuro;
      custo.madeira += regra.custoEmMadeira || 0;
      treinos.push({ fila, chave, operario });
    }
    const excedeReserva = [...porTipo.values()].some(({ regra, ocupados, selecionadas }) =>
      ocupados + selecionadas.size > regra.limitePorJogador);
    if (excedeReserva) return { custo, impedimento: "reserva" };
    if (custo.ouro > recursos.ouro || custo.madeira > recursos.madeira) return { custo, impedimento: "recursos" };
    return { custo, treinos };
  }

  avaliarRecrutamento(vagas) {
    const { custo, impedimento } = this._planoDeRecrutamento(vagas);
    return { custo, impedimento };
  }

  recrutar(jogadorId, vagas) {
    const jogador = this.jogadorAtual;
    if (jogador.id !== jogadorId) return false;
    const { custo, treinos, impedimento } = this._planoDeRecrutamento(vagas);
    if (impedimento) return false;
    jogador.recursos.ouro -= custo.ouro;
    jogador.recursos.madeira -= custo.madeira;
    const pesquisa = vagas.find(v => v.tipo === "pesquisa");
    if (pesquisa) this.pesquisas.set(jogadorId, pesquisa.quantidade);
    for (const { fila, chave, operario } of treinos) {
      const treino = { turnoDisponivel: this.turno + 1 };
      if (!operario) treino.jogadorId = jogadorId;
      fila.set(chave, treino);
    }
    this.opcaoCompraAtual = "treino";
    this.eventos.emit("treino:mudou");
    return true;
  }

  locaisParaColocarInfantaria(quartelId = TD.Construcoes.idQuartel(this.jogadorAtual.id)) {
    return this._locaisDaUnidadeEmTreino(this.infantariaEmTreino.get(quartelId));
  }

  locaisParaColocarDistancia(edificioId) {
    return this._locaisDaUnidadeEmTreino(this.distanciaEmTreino.get(edificioId));
  }

  locaisParaColocarVoadora(edificioId) {
    return this._locaisDaUnidadeEmTreino(this.voadoraEmTreino.get(edificioId));
  }

  _locaisDaUnidadeEmTreino(treino) {
    if (this.fase !== "colocar-em-jogo" || treino?.jogadorId !== this.jogadorAtual.id) return [];
    return this._locaisParaColocar(this.jogadorAtual, treino, this.unidadesDeCombate);
  }

  podeColocarInfantaria(quartelId, territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    return this.locaisParaColocarInfantaria(quartelId).includes(territorioId);
  }

  colocarInfantaria(jogadorId, quartelId = TD.Construcoes.idQuartel(jogadorId),
    territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    if (this.jogadorAtual.id !== jogadorId || !this.podeColocarInfantaria(quartelId, territorioId)) return false;
    return this._colocarTreinado(TD.Infantaria, this.infantaria, this.infantariaEmTreino, quartelId, territorioId);
  }

  colocarDistancia(jogadorId, edificioId, territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    if (this.jogadorAtual.id !== jogadorId || !this.locaisParaColocarDistancia(edificioId).includes(territorioId)) return false;
    return this._colocarTreinado(TD.Distancia, this.distancia, this.distanciaEmTreino, edificioId, territorioId);
  }

  colocarVoadora(jogadorId, edificioId, territorioId = this._cidadeDoJogador(this.jogadorAtual)?.territorio) {
    if (this.jogadorAtual.id !== jogadorId || !this.locaisParaColocarVoadora(edificioId).includes(territorioId)) return false;
    return this._colocarTreinado(TD.Voadora, this.voadora, this.voadoraEmTreino, edificioId, territorioId);
  }

  _colocarTreinado(regra, unidades, emTreino, idTreino, territorioId, alocados = []) {
    const jogador = this.jogadorAtual;
    const numeros = new Set([...unidades, ...alocados].filter(u => u.jogadorId === jogador.id).map(u => u.numero));
    let numero = 1;
    while (numeros.has(numero)) numero++;
    const cidade = this.tabuleiro.cidades.get(this.tabuleiro.obter(territorioId).cidade);
    if (cidade?.faccao === jogador.faccao && this.cidadeOcupada(cidade)) this.cidadesComSaidaBloqueada.add(territorioId);
    unidades.push(regra.criar(jogador.id, numero, territorioId));
    emTreino.delete(idTreino);
    this.eventos.emit("treino:mudou");
    return true;
  }

  encerrarColocacao(jogadorId) {
    if (this.fase !== "colocar-em-jogo" || this.jogadorAtual.id !== jogadorId) return false;
    if (this.auraPesquisa) return false;
    this.cartasPesquisaPendentes = [];
    this.pesquisas?.delete(jogadorId);
    this._avancarParticipacao("compra");
    return true;
  }

  encerrarCompra(jogadorId) {
    if (this.fase !== "compra" || this.jogadorAtual.id !== jogadorId) return false;
    const { total } = this.pontuacaoDoJogador(jogadorId);
    if (!this.marcha && !this.prisioneiros && !this.altarDeChamas && !this.tabuleiro.mapa.santuario && (this.jogadores.length === 2 || this.tabuleiro.mapa.vitoriaNaPropriaCompra) && total >= this.metaDeVitoria) {
      this.vitoriaPorPontos = { jogador: this.jogadorAtual, total };
      this.fase = "fim";
      this._anunciarParticipacao();
    } else this._avancarParticipacao("movimento");
    return true;
  }

  _avancarParticipacao(proximaFase) {
    const avancar = indice => (indice + 1) % this.jogadores.length;
    do {
      this.indiceJogador = avancar(this.indiceJogador);
    } while (this.indiceJogador !== this.indicePrimeiroJogador && this.jogadoresEliminados.has(this.jogadorAtual.id));
    if (this.indiceJogador === this.indicePrimeiroJogador) {
      if (proximaFase === "recolha" && this._resolverOcupacoes()) proximaFase = "fim";
      if (this.bosque && proximaFase === "recolha") {
        this._retornarAoBosque();
        proximaFase = "movimento";
      }
      if (proximaFase === "colocar-em-jogo") {
        // Obras autônomas terminam mesmo quando não há reforços e a fase seria pulada.
        for (const obra of [...this.construcoes, ...this.fortes]) {
          if (obra.autonoma && obra.turnoDisponivel <= this.turno) delete obra.autonoma;
        }
      }
      if (proximaFase === "colocar-em-jogo" && !this.jogadores.some(j =>
        this.pesquisas?.has(j.id) || this.locaisDoHeroi(j).length || this._locaisParaColocar(j, this.operariosEmTreino.get(j.id), this.operarios).length ||
        this.quarteisConcluidos(j.id).some(id =>
          this._locaisParaColocar(j, this.infantariaEmTreino.get(id), this.unidadesDeCombate).length) ||
        this.edificiosDistanciaConcluidos(j.id).some(id =>
          this._locaisParaColocar(j, this.distanciaEmTreino.get(id), this.unidadesDeCombate).length) ||
        this.edificiosVoadoraConcluidos(j.id).some(id =>
          this._locaisParaColocar(j, this.voadoraEmTreino.get(id), this.unidadesDeCombate).length) ||
        this.construcoesDoJogador(j.id).some(obra => this._obraDisponivel(j, obra)) || this._fortesDisponiveis(j).length)) {
        proximaFase = "compra";
      }
      this.fase = proximaFase;
      if (proximaFase === "movimento") {
        if ((this.prisioneiros || this.tabuleiro.mapa.santuario || this.altarDeChamas || this.jogadores.length > 2) && this._resolverVitoriaPorPontos()) {
          this.fase = "fim";
          this._anunciarParticipacao();
          return;
        }
        this.elementos?.poderes.clear();
        if (this.elementos) {
          for (const [nome, id] of Object.entries(this.elementos.vinculos || {})) {
            if (id === null) delete this.elementos.vinculos[nome];
          }
        }
        for (const u of this.cartasFase.armados.values()) u.armado.territorioId = u.territorioId;
        this.cartasFase.armados.clear();
        this.turno++;
        do {
          this.indicePrimeiroJogador = avancar(this.indicePrimeiroJogador);
        } while (this.jogadoresEliminados.has(this.jogadores[this.indicePrimeiroJogador].id));
        this.indiceJogador = this.indicePrimeiroJogador;
        for (const peca of this.pecasEmJogo) peca.moveu = false;
        if (this.cartasFase.oferecerApeloDoTurno(() => this._anunciarParticipacao())) return;
      }
      if (this.fase !== "fim" && this.jogadoresEliminados.has(this.jogadorAtual.id)) {
        // A fase recomeça no próximo jogador que ainda está em jogo.
        do { this.indiceJogador = avancar(this.indiceJogador); }
        while (this.jogadoresEliminados.has(this.jogadorAtual.id));
      }
    }
    if (this.marcha?.id === this.jogadorAtual.id) this._ativarRituais();
    this._anunciarParticipacao();
  }

  situacaoPortal(id) {
    const centro = this.tabuleiro.mapa.portal;
    const vizinhos = this.tabuleiro.vizinhos(this.tabuleiro.obter(centro));
    const tropas = this.unidadesDeCombate;
    const ocupa = !this.criaturas.has(centro) && tropas.some(u => u.jogadorId === id && u.territorioId === centro);
    let inimigos = tropas.filter(u => u.jogadorId !== id && vizinhos.some(t => t.id === u.territorioId)).length;
    for (const t of vizinhos) for (const c of this.guardioes(this.criaturas.get(t.id))) inimigos += c.dados;
    return { ocupa, inimigos };
  }

  resgatado(j) {
    const casa = this._cidadeDoJogador(j).territorio;
    return this.prisioneiros[j.faccao] === casa &&
      this.unidadesDeCombate.some(u => u.jogadorId === j.id && u.territorioId === casa);
  }

  _resolverVitoriaPorPontos() {
    if (this.bosque) return false;
    if (this.prisioneiros) {
      const salvos = this.jogadoresAtivos.filter(j => this.resgatado(j));
      if (!salvos.length) return false;
      const jogador = salvos.find(j => j === this.jogadores[this.indicePrimeiroJogador]) || salvos[0];
      this.vitoriaPorPontos = { jogador, motivo: "Prisioneiro resgatado" };
      return true;
    }
    if (this.tabuleiro.mapa.portal) {
      const jogador = this.jogadoresAtivos.find(j => {
        const { ocupa, inimigos } = this.situacaoPortal(j.id);
        return ocupa && inimigos < 3;
      });
      if (!jogador) return false;
      this.vitoriaPorPontos = { jogador, motivo: "Controle do Portal Élfico" };
      return true;
    }
    if (this.elementos) {
      const vencedor = this.jogadoresAtivos.find(j => this.elementosControlados(j.id).length >= 3);
      if (!vencedor) return false;
      this.elementos.vencedor = vencedor.id;
      this.elementos.motivo = "Controle de três elementos";
      return true;
    }
    if (this.dragoes) {
      if (this.dragoesEm(this.tabuleiro.mapa.dragoes.ninho).length !== 2) return false;
      this.dragoes.vencedora = "rubra";
      this.dragoes.motivo = "Filhote entregue ao ninho";
      return true;
    }
    const representantes = [...new Map(this.jogadoresAtivos.map(j => [j.equipe, j])).values()];
    const placar = representantes.map(jogador => ({ jogador, total: this.porEquipes
      ? this.pontosDaEquipe(jogador.id) : this.pontuacaoDoJogador(jogador.id).total }))
      .sort((a, b) => b.total - a.total);
    const [primeiro, segundo] = placar;
    if (!primeiro || primeiro.total < this.metaDeVitoria || primeiro.total === segundo?.total) return false;
    this.vitoriaPorPontos = primeiro;
    return true;
  }

  _anunciarParticipacao() {
    this.altarResolvido = false;
    this.raiosResolvidos = false;
    this._limparSelecao();
    this.cartasFase.reiniciar();
    this.opcaoCompraAtual = null;
    this.construtoresUsados.clear();
    this.estruturasMovidas.clear();
    this.tiposEvoluidosNaCompra.clear();
    this.movimentosDaVez.length = 0;
    this.origensDoMovimento.clear();
    if (!this.jogadorAtual.ehHumano) {
      const op = this.opcoesPacto();
      if (op && op.h.vida - op.h.ferimentos === 1) {
        this.usarPacto(op.tropas[0]);
      }
    }
    this.territoriosRecolhidos.clear();
    this.ganhosDaColetaAutomatica = null;
    if (this.fase === "colocar-em-jogo") this._entregarPesquisas();
    const anunciar = () => {
      this.eventos.emit("turno:mudou", { turno: this.turno, jogador: this.jogadorAtual, fase: this.fase });
      this._emitirSelecao();
    };
    if (this.fase !== "compra" || !this.cartasFase.oferecerSopro(anunciar)) anunciar();
  }
};
