/**
 * estado.js — Estado da partida, incluindo fase, operários e seleção.
 */
window.TD = window.TD || {};

TD.Estado = class Estado {
  constructor(config, mapa = TD.MAPAS[config.mapa]) {
    this.eventos = new TD.Eventos();
    this.tabuleiro = new TD.Tabuleiro(mapa);
    this.jogadores = config.jogadores.map(j => new TD.Jogador(j));
    this.nomesDasUnidades = config.nomesDasUnidades || {};
    this.indicePrimeiroJogador = Math.floor(Math.random() * this.jogadores.length);
    this.indiceJogador = this.indicePrimeiroJogador;
    this.experiencia = new Map(this.jogadores.map(j => [j.id, TD.Experiencia.preparar(j.faccao)]));
    this.cartasFase = new TD.CartasFase(this);
    this.turno = 1;
    this.fase = "movimento";
    this.operarios = TD.Operarios.criarIniciais(this.tabuleiro, this.jogadores);
    this.operariosEmTreino = new Map();
    this.infantaria = TD.Infantaria.criarIniciais(this.tabuleiro, this.jogadores);
    this.infantariaEmTreino = new Map();
    this.distancia = [];
    this.distanciaEmTreino = new Map();
    this.voadora = [];
    this.voadoraEmTreino = new Map();
    this.construcoes = [];
    this.fortes = [];
    this.proximoForteId = 1;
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
    this.movimentosDaVez = [];
    this.origensDoMovimento = new Map();
    this.pecaSelecionada = null;
    this.grupoSelecionado = [];
    this.exaustaoPorTerritorio = new Map();
    this.territoriosRecolhidos = new Set();
    this.recolhaEmAndamento = false;
    this.resumosColeta = new Map();
    this.ganhosDaColetaAutomatica = null;
  }

  get jogadorLocal() {
    const batalha = this.batalhaAtual;
    const decisao = batalha?.vencedorId ?? batalha?.cartas?.pendente?.responde ?? batalha?.escolhaHabilidade?.jogadorId ??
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

  get vencedor() {
    if (this.vitoriaPorPontos) return this.vitoriaPorPontos.jogador;
    const restantes = this.jogadoresAtivos;
    return this.fase === "fim" && restantes.length && restantes.every(j => j.equipe === restantes[0].equipe)
      ? restantes[0] : null;
  }

  get porEquipes() { return this.tabuleiro.mapa.formato === "equipes"; }

  get metaDeVitoria() {
    if (this.jogadores.length === 2) return 12;
    return this.porEquipes ? 30 : TD.Pontuacao.meta;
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
    for (const territorio of ocupados) pontos += this.pontosDoTerritorio(this.tabuleiro.obter(territorio));
    return pontos;
  }

  pontosDoTerritorio(territorio) {
    return TD.Pontuacao.valorDoTerritorio(territorio, this.valoresDosObjetivos);
  }

  pontuacaoDoJogador(jogadorId) {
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
    return [...this.operarios, ...this.fortes.flatMap(f => f.operario ? [f.operario] : [])];
  }

  get unidadesDeCombate() {
    return [...this.infantaria, ...this.distancia, ...this.voadora, ...this.cartasFase.armados.values()];
  }

  get pecasEmJogo() {
    return [...this.operariosNoTabuleiro, ...this.unidadesDeCombate.filter(u => !u.armado)];
  }

  operariosEm(territorioId) {
    return this.operarios.filter(operario => operario.territorioId === territorioId);
  }

  podeMover(peca) {
    const inicio = this.origensDoMovimento.get(peca);
    return this.fase === "movimento" && !this.combateEmResolucao && !this.cartasFase.pendente &&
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
    if (origem === peca.territorioId) return destinos;
    const territorio = this.tabuleiro.obter(origem);
    return [{ territorio, passos: 0, caminho: [territorio] },
      ...destinos.filter(destino => destino.territorio.id !== peca.territorioId)];
  }

  _destinosDesdeOrigem(peca, origem) {
    const daOrigem = origem === peca.territorioId ? peca : { ...peca, territorioId: origem };
    const rapida = this.cartasFase.rapidas.has(peca);
    const reducao = this.cartasFase.enraizadas.get(peca) || 0;
    const alcanceNormal = !peca.tipo || peca.tipo === "voadora" ? 2 : 1;
    const alcance = (rapida ? 3 : alcanceNormal) - reducao;
    const aliado = id => this.saoAliados(id, peca.jogadorId);
    let destinos;
    if (rapida) destinos = TD.Movimento.destinosComRapidez(this.tabuleiro, daOrigem, this.pecasEmJogo, this.fortes, this.unidadesDeCombate, aliado);
    else if (peca.tipo === "voadora") destinos = TD.Movimento.destinosDaVoadora(this.tabuleiro, daOrigem, [...this.pecasEmJogo, ...this.fortes], aliado);
    else destinos = peca.tipo ? TD.Movimento.destinosDaInfantaria(this.tabuleiro, daOrigem)
      : TD.Movimento.destinos(this.tabuleiro, this.operarios, daOrigem, this.unidadesDeCombate, this.fortes, aliado);
    return reducao ? destinos.filter(destino => destino.passos <= alcance) : destinos;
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

  moverPeca(territorioId, pecaId = this.pecaSelecionada?.id) {
    const peca = this.pecasEmJogo.find(o => o.id === pecaId);
    if (!this.destinosDaPeca(peca).some(d => d.territorio.id === territorioId)) return false;
    return this._moverPecas([peca], territorioId);
  }

  moverSelecao(territorioId) {
    if (!this.grupoSelecionado.length) return this.moverPeca(territorioId);
    if (!this.destinosDaSelecao().some(d => d.territorio.id === territorioId)) return false;
    return this._moverPecas(this.grupoSelecionado, territorioId);
  }

  _moverPecas(pecas, territorioId) {
    const movimentos = pecas.map(peca => {
      const origem = peca.territorioId;
      const primeiroMovimento = !this.origensDoMovimento.has(peca);
      if (primeiroMovimento) {
        this.origensDoMovimento.set(peca, { origem, forte: this.fortes.find(forte => forte.operario === peca) });
      }
      this._posicionarPeca(peca, territorioId);
      return { peca, origem, primeiroMovimento };
    });
    this.movimentosDaVez.push(movimentos);
    this.cartasFase.aposMover(pecas, territorioId);
    this._aposMoverPecas(pecas);
    return true;
  }

  _posicionarPeca(peca, territorioId) {
    const { origem, forte } = this.origensDoMovimento.get(peca);
    const saiuDaOrigem = territorioId !== origem;
    if (forte) {
      const indiceDoForte = this.fortes.indexOf(forte);
      if (saiuDaOrigem && indiceDoForte >= 0) {
        this.fortes.splice(indiceDoForte, 1);
        this.operarios.push(peca);
      } else if (!saiuDaOrigem && indiceDoForte < 0) {
        this.operarios.splice(this.operarios.indexOf(peca), 1);
        this.fortes.push(forte);
      }
    }
    peca.territorioId = territorioId;
    peca.moveu = saiuDaOrigem;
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
    for (const { peca, origem, primeiroMovimento } of movimentos) {
      this._posicionarPeca(peca, origem);
      if (primeiroMovimento) this.origensDoMovimento.delete(peca);
    }
    this.cartasFase.revisarApelos();
    this._aposMoverPecas(movimentos.map(({ peca }) => peca));
    return true;
  }

  podeEncerrarMovimento() {
    const jogadorId = this.jogadorAtual.id;
    return this.fase === "movimento" && !this.combateEmResolucao && !this.cartasFase.pendente &&
      this.respeitaLotacao(this.operarios, jogadorId) && this.respeitaLotacao(this.unidadesDeCombate, jogadorId) &&
      !this.temOperarioComRotaInvalida() &&
      (!this.camposDeBatalha().length || this.forcaDefinida());
  }

  temOperarioComRotaInvalida() {
    if (!this.jogadorAtual.ehHumano) return false;
    return this.operarios.some(operario => {
      const inicio = this.origensDoMovimento.get(operario);
      return inicio && operario.moveu && !this._destinosDesdeOrigem(operario, inicio.origem)
        .some(({ territorio }) => territorio.id === operario.territorioId);
    });
  }

  camposDeBatalha() {
    if (this.fase !== "movimento") return [];
    const unidades = this.unidadesDeCombate;
    if (this.jogadores.length === 2) return TD.Combate.campos(unidades, this.jogadorAtual.id);
    // Um Portal pode abrir um encontro entre duas facções que estão fora da vez.
    const primeiros = new Map();
    const campos = new Set();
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
    if (this.jogadores.length === 2 || !this.combateEmResolucao) return false;
    const local = id => this.jogadores.some(j => j.id === id && j.ehHumano);
    if (this.batalhaAtual) return !this.batalhaAtual.ids.some(local);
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

  _encerrarMovimentoAposCartas() {
    this.eventos.emit("cartas-fase:mudou");
    const campos = this.camposDeBatalha();
    if (campos.length || this.temIndefesos()) {
      this._limparSelecao();
      this.combateEmResolucao = true;
      if (!this._iniciarCampoUnico(campos)) this.eventos.emit("combate:mudou");
      this._emitirSelecao();
    } else this._concluirMovimento();
  }

  _iniciarCampoUnico(campos) {
    return campos.length === 1 && this.iniciarBatalha(campos[0]);
  }

  iniciarBatalha(campoId) {
    if (!this.combateEmResolucao || this.batalhaAtual || !this.camposDeBatalha().includes(campoId)) return false;
    const unidades = this.unidadesDeCombate;
    const noCampo = unidades.filter(u => u.territorioId === campoId);
    const ativo = this.jogadorAtual.id;
    const atacanteId = noCampo.find(u => u.jogadorId === ativo)?.jogadorId ??
      noCampo.find(u => this.saoAliados(u.jogadorId, ativo))?.jogadorId ?? noCampo[0].jogadorId;
    const defensorId = noCampo.find(u => !this.saoAliados(u.jogadorId, atacanteId)).jogadorId;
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
    const compras = [...atacantes, ...defensores].map(id => this._comprarCartaDaBatalha(id, cartasCompradas)).filter(Boolean);
    this.batalhaAtual = { campoId, atacanteId, defensorId, atacantes, defensores, ids, temDistancia, temVoadora,
      tipoAtaque: null, rodada: 0, ataques: [], baixas: new Map(),
      cartasCompradas, cartas: new TD.CartasBatalha(this), registroDeBaixas: [], inicioBaixasDaRolagem: 0,
      vencedorId: null, vezDaBaixa: null, encerrada: false, rolando: false, invocadas: [] };
    this.batalhaAtual.cartas.preparar();
    this.eventos.emit("combate:mudou");
    if (compras.length) this.eventos.emit("experiencia:comprada", { compras, momento: "inicio" });
    return true;
  }

  _comprarCartaDaBatalha(jogadorId, cartasCompradas) {
    const baralho = this.experiencia.get(jogadorId);
    if (!TD.Experiencia.comprar(baralho)) return null;
    cartasCompradas.set(jogadorId, cartasCompradas.get(jogadorId) + 1);
    return { jogadorId, nome: baralho.mao.at(-1) };
  }

  participantesDaBatalha() {
    const batalha = this.batalhaAtual;
    return batalha
      ? TD.Combate.participantes(this.tabuleiro, this.unidadesDeCombate, batalha.campoId)
        .filter(u => batalha.ids.includes(u.jogadorId) && !batalha.cartas.devoradas.has(u.id))
      : [];
  }

  proximoAtaque() {
    const batalha = this.batalhaAtual;
    if (batalha.segundaOnda) return batalha.segundaOnda;
    const participantes = this.participantesDaBatalha();
    const etapas = TD.Combate.ordemDosAtaques;
    const atual = etapas.indexOf(batalha.tipoAtaque);
    const { peconha } = batalha;
    const temUnidades = tipo => participantes.some(u => (peconha?.etapas.get(u.id) || u.tipo) === tipo);
    if (peconha?.rodada > batalha.rodada) {
      return { tipo: etapas.find(temUnidades) || "infantaria", rodada: peconha.rodada };
    }
    const proximaNaRodada = batalha.rodada > 0 ? etapas.slice(atual + 1).find(temUnidades) : null;
    if (proximaNaRodada) return { tipo: proximaNaRodada, rodada: batalha.rodada };
    return {
      tipo: etapas.find(tipo => participantes.some(u =>
        ((peconha?.rodada === batalha.rodada + 1 && peconha.etapas.get(u.id)) || u.tipo) === tipo)) || "infantaria",
      rodada: batalha.rodada + 1
    };
  }

  prepararPeconha(rodada) {
    const batalha = this.batalhaAtual;
    if (batalha.peconha?.rodada === rodada) return !batalha.escolhaHabilidade;
    const tropas = this.participantesDaBatalha().filter(u => u.tipo === "distancia" &&
      this.perfilUnidade(u.tipo, u.jogadorId).peconhaLenta);
    const jogadorId = tropas[0]?.jogadorId;
    batalha.peconha = { rodada, jogadorId, todasAsEtapas: tropas.length >= 3, etapas: new Map() };
    if (!tropas.length || tropas.length >= 3) return true;
    const habilitadas = tropas.filter(u => !batalha.cartas.bloqueadas.has(u.id));
    if (!habilitadas.length) return true;
    if (!this.jogadores.find(j => j.id === jogadorId).ehHumano) {
      habilitadas.forEach((u, i) => batalha.peconha.etapas.set(u.id, TD.Combate.ordemDosAtaques[i]));
      return true;
    }
    batalha.escolhaHabilidade = { tipo: "peconhaLenta", jogadorId, tropas: habilitadas };
    return false;
  }

  escolherEtapaDaPeconha(jogadorId, tipo) {
    const batalha = this.batalhaAtual;
    const escolha = batalha?.escolhaHabilidade;
    if (escolha?.tipo !== "peconhaLenta" || escolha.jogadorId !== jogadorId ||
        !TD.Combate.ordemDosAtaques.includes(tipo) || [...batalha.peconha.etapas.values()].includes(tipo)) return false;
    batalha.peconha.etapas.set(escolha.tropas.shift().id, tipo);
    if (!escolha.tropas.length) {
      batalha.escolhaHabilidade = null;
      batalha.cartas.preparar();
    }
    this.eventos.emit("combate:mudou");
    return true;
  }

  unidadesParaAtaque(jogadorId, tipo, onda = null) {
    const batalha = this.batalhaAtual;
    const { peconha } = batalha;
    const tropas = this.participantesDaBatalha().filter(u => u.jogadorId === jogadorId && !batalha.cartas.bloqueadas.has(u.id));
    if (onda === "prioridade") {
      if (jogadorId !== peconha.jogadorId) return [];
      return tropas.filter(u => peconha.todasAsEtapas ? u.tipo === tipo : peconha.etapas.get(u.id) === tipo);
    }
    if (onda === "restante" && peconha.todasAsEtapas && jogadorId === peconha.jogadorId) return [];
    return tropas.filter(u => onda === "restante" ? u.tipo === tipo && !peconha.etapas.has(u.id)
      : (peconha?.etapas.get(u.id) || u.tipo) === tipo);
  }

  alvosDaBaixa(jogadorId) {
    const batalha = this.batalhaAtual;
    const protegeVoadoras = batalha?.tipoAtaque === "infantaria" && !batalha.cartas.presas.has(jogadorId);
    return this.participantesDaBatalha().filter(u => u.jogadorId === jogadorId && (!protegeVoadoras || u.tipo !== "voadora"));
  }

  habilidadesDeApoio(jogadorId, participantes) {
    if (!participantes.some(u => u.jogadorId === jogadorId && u.tipo === "distancia")) return {};
    const { cura, sedeDeSangue, erguerCaidos } = this.perfilUnidade("distancia", jogadorId);
    return { cura, sedeDeSangue, erguerCaidos };
  }

  rolarBatalha(rolarDado = TD.Combate.rolarDado, apresentar) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.encerrada || batalha.rolando || batalha.vezDaBaixa !== null || batalha.cartas.janela ||
        batalha.escolhaHabilidade) return false;
    const participantes = this.participantesDaBatalha();
    const { tipo, rodada } = this.proximoAtaque();
    const peconha = batalha.peconha?.rodada === rodada ? batalha.peconha : null;
    const prioridade = !batalha.segundaOnda && peconha?.jogadorId != null &&
      this.unidadesParaAtaque(peconha.jogadorId, tipo, "prioridade").length > 0;
    const segundaOnda = batalha.segundaOnda;
    const onda = prioridade ? "prioridade" : peconha ? "restante" : null;
    const ids = batalha.ids;
    const ataques = ids.map(jogadorId => {
      const unidades = this.unidadesParaAtaque(jogadorId, tipo, onda);
      const perfilAtaque = unidades[0]?.tipo || tipo;
      const { forca, ataqueDeArea } = this.perfilUnidade(perfilAtaque, jogadorId);
      const { cura, sedeDeSangue, erguerCaidos } = this.habilidadesDeApoio(jogadorId, participantes);
      const dadoExtra = Boolean(sedeDeSangue && unidades.length);
      const reducao = batalha.cartas.brasas.get(jogadorId) || 0;
      return { jogadorId, forca, ataqueDeArea, cura, dadoExtra, erguerCaidos, reducao,
        ...TD.Combate.atacar(unidades, forca, rolarDado, ataqueDeArea, dadoExtra, batalha.cartas.rerrolagens.has(jogadorId), reducao) };
    });
    batalha.tipoAtaque = tipo;
    batalha.rodada = rodada;
    batalha.segundaOnda = prioridade ? { tipo, rodada } : null;
    batalha.ordemDaRolagem = prioridade ? "prioridade" : segundaOnda ? "restante" : null;
    if (segundaOnda) batalha.cartas.baixasEvitadas.clear();
    batalha.inicioBaixasDaRolagem = batalha.registroDeBaixas.length;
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
    const { forca, reducao, ataqueDeArea } = ataque;
    const alvos = ataques.filter(a => !this.saoAliados(a.jogadorId, jogadorId))
      .reduce((total, a) => total + this.alvosDaBaixa(a.jogadorId).length, 0);
    ataque.baixasAntesDoGumeLunar ??= ataque.baixas;
    const extra = TD.Combate.atacar(Array(Math.min(alvos, ataque.baixasAntesDoGumeLunar)), forca, rolarDadoDaEtapa, ataqueDeArea, false, false, reducao);
    ataque.inicioGumeLunar ??= ataque.dados.length;
    ataque.dados.push(...extra.dados);
    ataque.acertos += extra.acertos;
    ataque.baixas += extra.baixas;
    this.eventos.emit("combate:dados-adicionais", extra.dados.length);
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

  escolherInvocacao(jogadorId, tipo) {
    const batalha = this.batalhaAtual;
    const escolha = batalha?.escolhaHabilidade;
    if (escolha?.tipo !== "erguerCaidos" || escolha.jogadorId !== jogadorId) return false;
    if (tipo) {
      if (!this.reservasParaInvocar(jogadorId).includes(tipo)) return false;
      const regra = { infantaria: TD.Infantaria, distancia: TD.Distancia, voadora: TD.Voadora }[tipo];
      const numeros = new Set(this[tipo].filter(u => u.jogadorId === jogadorId).map(u => u.numero));
      let numero = 1;
      while (numeros.has(numero)) numero++;
      const unidade = regra.criar(jogadorId, numero, batalha.campoId);
      unidade.moveu = true;
      this[tipo].push(unidade);
      batalha.invocadas.push(unidade);
      escolha.restantes--;
    }
    if (!tipo || !escolha.restantes || !this.reservasParaInvocar(jogadorId).length) {
      batalha.escolhaHabilidade = null;
      this._resolverDefesa(batalha, batalha.ataques);
    }
    this.eventos.emit("combate:mudou");
    return true;
  }

  _resolverDefesa(batalha, ataques) {
    for (const lado of [batalha.defensores, batalha.atacantes]) {
      const adversarios = ataques.filter(a => !this.saoAliados(a.jogadorId, lado[0]));
      const total = adversarios.reduce((soma, a) => soma + a.baixas, 0);
      const receptores = ataques.filter(a => lado.includes(a.jogadorId));
      for (const ataque of receptores) ataque.baixasSofridas = 0;
      if (receptores.length === 1) {
        receptores[0].baixasSofridas = total;
      } else {
        const vagas = new Map(lado.map(id => [id, this.alvosDaBaixa(id).length]));
        for (let restantes = total; restantes > 0;) {
          const aptos = receptores.filter(a => a.baixasSofridas < vagas.get(a.jogadorId));
          if (!aptos.length) break;
          for (const ataque of aptos.slice(0, restantes)) {
            ataque.baixasSofridas++;
            restantes--;
          }
        }
      }
    }
    for (const ataque of ataques) {
      const podeCurar = ataque.cura && ataque.baixasSofridas > 0 && !batalha.cartas.curasUsadas.has(ataque.jogadorId);
      ataque.baixasEvitadas = Number(Boolean(podeCurar));
      if (podeCurar) batalha.cartas.curasUsadas.add(ataque.jogadorId);
    }
    batalha.cartas.abrir("defesa", null, () => {
      for (const ataque of ataques) {
        const { jogadorId, baixasSofridas, baixasEvitadas } = ataque;
        const invisibilidade = batalha.cartas.baixasEvitadas.get(jogadorId) || 0;
        ataque.baixasPorCarta = invisibilidade;
        const alvos = this.alvosDaBaixa(jogadorId).length;
        batalha.baixas.set(jogadorId, Math.min(Math.max(0, baixasSofridas - baixasEvitadas - invisibilidade), alvos));
      }
      batalha.vezDaBaixa = ataques.find(a => batalha.baixas.get(a.jogadorId) > 0)?.jogadorId ?? null;
      this._baixarUnidadesDoComputador();
    });
  }

  agirComCartaDeBatalha(jogadorId, acao, nome, alvo) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.encerrada || batalha.rolando) return false;
    const { cartas } = batalha;
    const mudou = acao === "jogar" ? cartas.jogar(jogadorId, nome, alvo)
      : acao === "passar" ? cartas.passar(jogadorId)
        : (acao === "dispersar" || acao === "aceitar") && cartas.responder(jogadorId, acao === "dispersar");
    if (mudou) this.eventos.emit("combate:mudou");
    return mudou;
  }

  escolherBaixa(id) {
    const batalha = this.batalhaAtual;
    if (!batalha || batalha.cartas.janela || batalha.vezDaBaixa === null) return false;
    const unidade = this.alvosDaBaixa(batalha.vezDaBaixa).find(u => u.id === id);
    if (!unidade) return false;
    this._removerBaixa(unidade);
    batalha.cartas.abrir("baixa", unidade, () => this._baixarUnidadesDoComputador());
    this.eventos.emit("combate:mudou");
    return true;
  }

  _baixarUnidadesDoComputador() {
    const batalha = this.batalhaAtual;
    while (batalha.vezDaBaixa !== null) {
      const podeEscolherBaixa = batalha.ids.some(id => !this.saoAliados(id, batalha.vezDaBaixa) &&
        this.experiencia.get(id).mao.includes("Mira Certeira"));
      if (!batalha.baixaJaOferecida && podeEscolherBaixa) {
        batalha.baixaJaOferecida = true;
        batalha.cartas.abrir("antes-baixa", batalha.vezDaBaixa, () => {
          if (batalha.baixaEscolhidaPorCarta) this._removerBaixa(batalha.baixaEscolhidaPorCarta);
          this._baixarUnidadesDoComputador();
        });
        return;
      }
      if (this.jogadores.find(j => j.id === batalha.vezDaBaixa).ehHumano) return;
      const unidades = this.alvosDaBaixa(batalha.vezDaBaixa);
      this._removerBaixa(unidades.find(u => u.territorioId !== batalha.campoId) || unidades[0]);
    }
    if (batalha.vezDaBaixa !== null) return;
    if (this._encerrarBatalhaSemConfronto()) return;
    if (batalha.segundaOnda && !this.jogadores.some(j =>
      this.unidadesParaAtaque(j.id, batalha.segundaOnda.tipo, "restante").length)) batalha.segundaOnda = null;
    batalha.cartas.preparar();
  }

  _encerrarBatalhaSemConfronto(causa = null) {
    const batalha = this.batalhaAtual;
    const unidadesNoCampo = this.participantesDaBatalha().filter(u => u.territorioId === batalha.campoId);
    if (new Set(unidadesNoCampo.map(u => this.equipeDe(u.jogadorId))).size > 1) return false;

    batalha.encerrada = true;
    batalha.causaDoEncerramento = causa;
    batalha.cartas.janela = null;
    batalha.vencedorId = unidadesNoCampo[0]?.jogadorId ?? null;
    for (const [id, { unidade, jogadorId }] of batalha.cartas.devoradas) {
      if (batalha.vencedorId === null || this.saoAliados(batalha.vencedorId, jogadorId)) this._registrarBaixaDaBatalha(unidade);
      else batalha.cartas.devoradas.delete(id);
    }
    for (const unidade of [...batalha.invocadas].reverse()) {
      if (!this[unidade.tipo].includes(unidade)) continue;
      const total = this.unidadesDeCombate.filter(u => this.saoAliados(u.jogadorId, unidade.jogadorId) && u.territorioId === batalha.campoId).length;
      if (total > 3 || (unidade.tipo !== "voadora" && this.tabuleiro.obter(batalha.campoId).tipo === "montanha")) {
        this._retirarUnidade(unidade);
      }
    }
    if (batalha.vencedorId !== null) {
      const compra = this._comprarCartaDaBatalha(batalha.vencedorId, batalha.cartasCompradas);
      if (compra) this.eventos.emit("experiencia:comprada", { compras: [compra], momento: "vitoria" });
    }
    return true;
  }

  _removerBaixa(unidade) {
    const batalha = this.batalhaAtual;
    batalha.baixaJaOferecida = false;
    batalha.baixaEscolhidaPorCarta = null;
    this._registrarBaixaDaBatalha(unidade);
    batalha.baixas.set(unidade.jogadorId, batalha.baixas.get(unidade.jogadorId) - 1);
    const indice = batalha.ids.indexOf(unidade.jogadorId);
    const ordem = [...batalha.ids.slice(indice + 1), ...batalha.ids.slice(0, indice + 1)];
    batalha.vezDaBaixa = ordem.find(id => batalha.baixas.get(id) > 0) ?? null;
  }

  _registrarBaixaDaBatalha(unidade) {
    const batalha = this.batalhaAtual;
    this._retirarUnidade(unidade);
    batalha.registroDeBaixas.push({ rodada: batalha.rodada, unidade });
  }

  _retirarUnidade(unidade) {
    if (unidade.armado) {
      this.cartasFase.armados.delete(unidade.id);
      this.operarios = this.operarios.filter(o => o !== unidade.armado);
      this.fortes = this.fortes.filter(f => f.operario !== unidade.armado);
      return;
    }
    const lista = this[unidade.tipo];
    lista.splice(lista.indexOf(unidade), 1);
  }

  continuarAposBatalha() {
    if (!this.batalhaAtual?.encerrada) return false;
    this.batalhaAtual = null;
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
    this._concluirMovimento();
    this.eventos.emit("combate:mudou");
    return true;
  }

  _concluirMovimento() {
    this.combateEmResolucao = false;
    this.cidadesComSaidaBloqueada.clear();
    this.cartasFase.armados.clear();
    this._avancarParticipacao("recolha");
  }

  /** Verifica todas as cidades ao terminar a fase global de Movimento. */
  _resolverOcupacoes() {
    for (const cidade of this.tabuleiro.cidades.values()) {
      if (!this.cidadeOcupada(cidade)) continue;
      if (this.cidadesMarcadas.has(cidade.id)) {
        const dono = this.jogadores.find(j => j.faccao === cidade.faccao);
        this.jogadoresEliminados.add(dono.id);
      } else this.cidadesMarcadas.add(cidade.id);
    }
    if (!this.jogadoresEliminados.size) return false;
    const continua = peca => !this.jogadoresEliminados.has(peca.jogadorId);
    this.operarios = this.operarios.filter(continua);
    this.infantaria = this.infantaria.filter(continua);
    this.distancia = this.distancia.filter(continua);
    this.voadora = this.voadora.filter(continua);
    this.construcoes = this.construcoes.filter(continua);
    this.fortes = this.fortes.filter(continua);
    for (const id of this.jogadoresEliminados) {
      this.operariosEmTreino.delete(id);
    }
    for (const fila of [this.infantariaEmTreino, this.distanciaEmTreino, this.voadoraEmTreino]) {
      for (const [id, treino] of fila) {
        if (!continua(treino)) fila.delete(id);
      }
    }
    return new Set(this.jogadoresAtivos.map(j => j.equipe)).size <= 1;
  }

  territoriosParaRecolher() {
    if (this.fase !== "recolha") return [];
    const operarios = this.operarios.filter(o => o.jogadorId === this.jogadorAtual.id);
    return TD.Recolha.identificarProdutores(this.tabuleiro, operarios, this.exaustaoPorTerritorio)
      .filter(p => !this.territoriosRecolhidos.has(p.territorio.id));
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

  async recolherTerritorio(id, apresentar, rolarDado = TD.Recolha.rolarDado) {
    const jogador = this.jogadorAtual;
    if (!jogador.ehHumano || this.recolhaEmAndamento) return false;
    const produtor = this.territoriosParaRecolher().find(p => p.territorio.id === id);
    if (!produtor) return false;

    this.recolhaEmAndamento = true;
    try {
      this.eventos.emit("recolha:mudou");
      const { quantidade, recurso } = produtor;
      const resultado = TD.Recolha.resolverTerritorio(quantidade, this.exaustaoPorTerritorio.get(id), rolarDado);
      await apresentar({ ...produtor, ...resultado });
      if (this.fase !== "recolha" || this.jogadorAtual !== jogador) return false;
      const destino = this.ganhosDaColetaAutomatica || jogador.recursos;
      destino[recurso] += resultado.total;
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

    const { ganhos, exaustao } = TD.Recolha.resolver(
      this.territoriosParaRecolher(), this.exaustaoPorTerritorio, rolarDado
    );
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
    return this.fase === "compra" && (!this.opcaoCompraAtual || this.opcaoCompraAtual === opcao);
  }

  podeFortalecerNaCidade() {
    // Só a construção aceita novas seleções depois de confirmar a compra.
    return (!this.opcaoCompraAtual || this.opcaoCompraAtual === "construcao") && this.podeFazerCompra();
  }

  podeFazerCompra() {
    if (this.fase !== "compra") return false;
    const { id } = this.jogadorAtual;
    return this.podeTreinarOperario() ||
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
    const evolucao = { distancia: this.evolucaoDistancia, voadora: this.evolucaoVoadora }[tipo] || this.evolucaoInfantaria;
    const { nivel, perfis } = evolucao.get(jogadorId);
    return { nivel, ...perfis[nivel - 1] };
  }

  rotuloDaTropa({ tipo, jogadorId, armado }, nivel = this.perfilUnidade(tipo, jogadorId).nivel) {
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

  avaliarSelecaoDeCompra(categoria, tipos) {
    const evolucao = categoria === "evolucao";
    const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
    const unitario = evolucao ? TD.Combate.custoEvolucao : { ouro: custoEmOuro, madeira: custoEmMadeira };
    const custo = { ouro: tipos.length * unitario.ouro, madeira: tipos.length * unitario.madeira };
    if (!tipos.length || !this.podeGastarEm(categoria) || new Set(tipos).size !== tipos.length) {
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
    const operarios = cidade ? this.operariosEm(cidade.territorio).filter(o => o.jogadorId === this.jogadorAtual.id) : [];
    return { custo, operarios, impedimento: operarios.length < tipos.length ? "operarios" : null };
  }

  confirmarSelecaoDeCompra(jogadorId, categoria, tipos) {
    const jogador = this.jogadorAtual;
    if (jogador.id !== jogadorId) return false;
    const { custo, operarios, impedimento } = this.avaliarSelecaoDeCompra(categoria, tipos);
    if (impedimento) return false;
    if (categoria === "evolucao") {
      const evolucoes = { infantaria: this.evolucaoInfantaria, distancia: this.evolucaoDistancia, voadora: this.evolucaoVoadora };
      jogador.recursos.ouro -= custo.ouro;
      jogador.recursos.madeira -= custo.madeira;
      for (const tipo of tipos) this._aplicarEvolucao(tipo, evolucoes[tipo].get(jogadorId));
    } else {
      tipos.forEach((tipo, indice) => this._iniciarObraNaCidade(tipo, operarios[indice]));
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

  _pagarConstrucao() {
    this.jogadorAtual.recursos.ouro -= TD.Construcoes.custoEmOuro;
    this.jogadorAtual.recursos.madeira -= TD.Construcoes.custoEmMadeira;
    this.opcaoCompraAtual = "construcao";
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
    if (this.fortesDoJogador(id).length >= TD.Construcoes.limiteFortes) return [];
    const territorioDaCidade = this._cidadeDoJogador(jogador)?.territorio;
    return this.operarios.filter(o => o.jogadorId === id && o.territorioId !== territorioDaCidade &&
      this.tabuleiro.obter(o.territorioId).tipo !== "montanha");
  }

  locaisParaConstruirForte() {
    return [...new Set(this.operariosParaConstruirForte().map(o => o.territorioId))];
  }

  construirForte(jogadorId, territorioId, operarioId) {
    if (this.jogadorAtual.id !== jogadorId) return false;
    const operario = this.operariosParaConstruirForte().find(o =>
      o.territorioId === territorioId && (operarioId === undefined || o.id === operarioId));
    if (!operario) return false;
    this.operarios.splice(this.operarios.indexOf(operario), 1);
    this.fortes.push({ id: `F${this.proximoForteId++}`, jogadorId, territorioId, operario, turnoDisponivel: this.turno + 1 });
    this._pagarConstrucao();
    this.eventos.emit("treino:mudou");
    return true;
  }

  _fortesDisponiveis(jogador) {
    return this.fortesDoJogador(jogador.id).filter(f => f.operario && f.turnoDisponivel <= this.turno &&
      this._temVaga(jogador.id, f.territorioId, this.operarios));
  }

  fortesParaConcluir() {
    return this.fase === "colocar-em-jogo" ? this._fortesDisponiveis(this.jogadorAtual) : [];
  }

  reforcosParaForte(forte) {
    if (!forte || forte.operario || forte.jogadorId !== this.jogadorAtual.id) return [];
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
    return cidade && this.operariosEm(cidade.territorio).some(o => o.jogadorId === jogador.id) ? null : "operario";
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
    const operario = this.operariosEm(cidade.territorio).find(o => o.jogadorId === jogador.id);
    this._iniciarObraNaCidade(tipo, operario);
    this.eventos.emit("treino:mudou");
    return true;
  }

  _iniciarObraNaCidade(tipo, operario) {
    const { id: jogadorId } = this.jogadorAtual;
    const { idQuartel, idEdificioDistancia, idEdificioVoadora } = TD.Construcoes;
    const gerarId = { infantaria: idQuartel, distancia: idEdificioDistancia, voadora: idEdificioVoadora };
    const numero = this.construcoesDoJogador(jogadorId, tipo).length + (tipo === "infantaria" ? 2 : 1);
    const id = gerarId[tipo](jogadorId, numero);
    if (operario) this.operarios.splice(this.operarios.indexOf(operario), 1);
    this.construcoes.push({
      id, tipo, numero, jogadorId, operario, turnoDisponivel: this.turno + 1,
      ...(!operario && { espectral: true })
    });
    this._pagarConstrucao();
  }

  obraEmAndamento(obra) { return Boolean(obra?.operario || obra?.espectral); }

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
    return unidades.filter(u => this.saoAliados(u.jogadorId, jogadorId) && u.territorioId === territorioId).length < 3;
  }

  respeitaLotacao(pecas, jogadorId) {
    return TD.Movimento.respeitaLimite(pecas, jogadorId, id => this.saoAliados(id, jogadorId));
  }

  _temColocacaoDisponivel(jogador, treino, unidades) {
    if (!treino || treino.turnoDisponivel > this.turno) return false;
    const cidade = this._cidadeDoJogador(jogador);
    return !!cidade && this._temVaga(jogador.id, cidade.territorio, unidades);
  }

  _locaisParaColocar(jogador, treino, unidades) {
    if (!treino || treino.turnoDisponivel > this.turno) return [];
    const cidade = this._cidadeDoJogador(jogador);
    const fortes = this.fortesDoJogador(jogador.id).filter(f => !f.operario).map(f => f.territorioId);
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
    for (const { tipo, id } of vagas) {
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
    this._avancarParticipacao("compra");
    return true;
  }

  encerrarCompra(jogadorId) {
    if (this.fase !== "compra" || this.jogadorAtual.id !== jogadorId) return false;
    const { total } = this.pontuacaoDoJogador(jogadorId);
    if (this.jogadores.length === 2 && total >= this.metaDeVitoria) {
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
      if (proximaFase === "colocar-em-jogo" && !this.jogadores.some(j =>
        this._locaisParaColocar(j, this.operariosEmTreino.get(j.id), this.operarios).length ||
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
        if (this.jogadores.length > 2 && this._resolverVitoriaPorPontos()) {
          this.fase = "fim";
          this._anunciarParticipacao();
          return;
        }
        this.turno++;
        do {
          this.indicePrimeiroJogador = avancar(this.indicePrimeiroJogador);
        } while (this.jogadoresEliminados.has(this.jogadores[this.indicePrimeiroJogador].id));
        this.indiceJogador = this.indicePrimeiroJogador;
        for (const peca of this.pecasEmJogo) peca.moveu = false;
      }
      if (this.fase !== "fim" && this.jogadoresEliminados.has(this.jogadorAtual.id)) {
        // A fase recomeça no próximo jogador que ainda está em jogo.
        do { this.indiceJogador = avancar(this.indiceJogador); }
        while (this.jogadoresEliminados.has(this.jogadorAtual.id));
      }
    }
    this._anunciarParticipacao();
  }

  _resolverVitoriaPorPontos() {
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
    this._limparSelecao();
    this.cartasFase.reiniciar();
    this.opcaoCompraAtual = null;
    this.tiposEvoluidosNaCompra.clear();
    this.movimentosDaVez.length = 0;
    this.origensDoMovimento.clear();
    this.territoriosRecolhidos.clear();
    this.ganhosDaColetaAutomatica = null;
    this.eventos.emit("turno:mudou", { turno: this.turno, jogador: this.jogadorAtual, fase: this.fase });
    this._emitirSelecao();
  }
};
