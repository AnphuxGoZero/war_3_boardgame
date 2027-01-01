/** Experiência fora da batalha e convocação de operários (Manual.pdf, pp. 4 e 12). */
window.TD = window.TD || {};

TD.CartasFase = class CartasFase {
  constructor(estado) {
    this.estado = estado;
    this.rapidas = new Set();
    this.enraizadas = new Map();
    this.raizesPreparadas = new Map();
    this.armados = new Map();
    this.apelos = new Map();
    this.pendente = null;
    this.portalSolicitadoPor = null;
    this.historico = [];
    this.ultimoRegistroEncerrado = null;
    this._continuarIA = null;
  }

  reiniciar() {
    this.rapidas.clear();
    this.enraizadas.clear();
    const jogo = this.estado;
    if (jogo.fase === "movimento") {
      for (const [peca, passos] of this.raizesPreparadas) {
        if (peca.jogadorId !== jogo.jogadorAtual.id) continue;
        if (jogo.pecasEmJogo.includes(peca)) this.enraizadas.set(peca, passos);
        this.raizesPreparadas.delete(peca);
      }
    }
    // As raízes aguardam o próximo Movimento do dono da peça, mesmo entre rodadas.
    for (const peca of this.raizesPreparadas.keys()) {
      if (jogo.fase === "fim" || jogo.jogadoresEliminados.has(peca.jogadorId) ||
          !jogo.pecasEmJogo.includes(peca)) this.raizesPreparadas.delete(peca);
    }
    if (!jogo.tronoGelado) this.armados.clear();
    this.apelos.clear();
    this.portalSolicitadoPor = null;
    this.ultimoRegistroEncerrado = this.ultimoRegistro;
    this.historico.length = 0;
  }

  get ultimoRegistro() { return this.historico.at(-1) || this.ultimoRegistroEncerrado; }

  podeUsarRecursos(jogadorId) {
    const jogo = this.estado;
    return jogo.fase !== "fim" && jogo.jogadorAtual.id === jogadorId && !jogo.jogadoresEliminados.has(jogadorId) &&
      this._tem(jogadorId, "Recursos");
  }

  usarRecursos(jogadorId, recurso) {
    if (!["ouro", "madeira"].includes(recurso) || !this.podeUsarRecursos(jogadorId)) return false;
    this.estado.jogadorAtual.recursos[recurso] += 2;
    this._jogar(jogadorId, "Recursos", `+2 de ${recurso}`);
    return true;
  }

  adversariosDaSentinela(jogadorId) {
    const jogo = this.estado;
    if (jogo.fase !== "movimento" || jogo.jogadorAtual.id !== jogadorId || jogo.combateEmResolucao ||
        jogo.movimentosDaVez.length || this.pendente || !this._tem(jogadorId, "Sentinela") ||
        jogo.pecasEmJogo.some(u => u.jogadorId === jogadorId && u.moveu)) return [];
    return jogo.jogadores.filter(j => !jogo.saoAliados(j.id, jogadorId) && !jogo.jogadoresEliminados.has(j.id));
  }

  usarSentinela(jogadorId, rival) {
    if (!this.adversariosDaSentinela(jogadorId).some(j => j.id === rival)) return null;
    const mao = [...this.estado.experiencia.get(rival).mao];
    this._jogar(jogadorId, "Sentinela", this.estado.jogadores.find(j => j.id === rival).nome);
    return mao;
  }

  locaisDeRapidez(jogadorId) {
    return [...new Set(this._pecasParaRapidez(jogadorId).map(peca => peca.territorioId))];
  }

  _pecasParaRapidez(jogadorId) {
    const jogo = this.estado;
    if (jogo.fase !== "movimento" || jogo.jogadorAtual.id !== jogadorId || jogo.combateEmResolucao ||
        this.pendente || !this._tem(jogadorId, "Rapidez")) return [];
    return jogo.pecasEmJogo.filter(peca => !peca.moveu && jogo.podeMover(peca) &&
      !this.rapidas.has(peca) && !(jogo.tronoGelado && jogo.origensDoMovimento.has(peca)));
  }

  usarRapidez(jogadorId, territorioId) {
    const pecas = this._pecasParaRapidez(jogadorId).filter(peca => peca.territorioId === territorioId);
    if (!pecas.length) return false;
    for (const peca of pecas) this.rapidas.add(peca);
    this._jogar(jogadorId, "Rapidez", territorioId);
    return true;
  }

  florestasParaRevigorar(jogadorId) {
    const jogo = this.estado;
    if (jogo.fase !== "recolha" || jogo.jogadorAtual.id !== jogadorId || jogo.recolhaEmAndamento ||
        jogo.territoriosRecolhidos.size || jogo.ganhosDaColetaAutomatica || !this._tem(jogadorId, "Revigorar Floresta")) return [];
    if (jogo.reservasNaturais) return [...jogo.reservasNaturais.keys()].filter(id => jogo.tabuleiro.obter(id)?.tipo === "floresta");
    return [...jogo.exaustaoPorTerritorio.keys()].filter(id => jogo.tabuleiro.obter(id)?.tipo === "floresta");
  }

  revigorarFloresta(jogadorId, id) {
    if (!this.florestasParaRevigorar(jogadorId).includes(id)) return false;
    const reservas = this.estado.reservasNaturais;
    if (reservas) reservas.set(id, reservas.get(id) + 10);
    const exaustao = this.estado.exaustaoPorTerritorio;
    if (!reservas && this.estado.tronoGelado && exaustao.get(id) === "total") exaustao.set(id, "parcial");
    else exaustao.delete(id);
    this._jogar(jogadorId, "Revigorar Floresta", id);
    this.estado.eventos.emit("recolha:mudou");
    return true;
  }

  podeUsarApeloDoTurno(id) {
    const jogo = this.estado;
    return jogo.tronoGelado && jogo.fase === "movimento" && jogo.jogadorAtual.id === id &&
      !this.pendente && !jogo.combateEmResolucao && !jogo.temDeslocamento && !jogo.estruturasMovidas.size &&
      !this.armados.size && this._tem(id, "Apelo às Armas") &&
      jogo.operariosNoTabuleiro.some(o => o.jogadorId === id);
  }

  usarApeloDoTurno(id) {
    if (!this.podeUsarApeloDoTurno(id)) return false;
    this._armarOperarios(id, this.estado.operariosNoTabuleiro.filter(o => o.jogadorId === id));
    return true;
  }

  _armarOperarios(id, operarios) {
    for (const o of operarios) {
      const tropa = { ...o, tipo: "infantaria", armado: o };
      this.armados.set(o.id, tropa);
      for (const raizes of [this.raizesPreparadas, this.enraizadas]) {
        if (raizes.has(o)) {
          raizes.set(tropa, raizes.get(o));
          raizes.delete(o);
        }
      }
    }
    this._jogar(id, "Apelo às Armas", "Até o fim do turno");
  }

  oferecerApeloDoTurno(continuar) {
    const jogo = this.estado;
    if (!jogo.tronoGelado || jogo.fase !== "movimento") return false;
    const autor = jogo.jogadoresAtivos.find(j => !j.ehHumano && this._tem(j.id, "Apelo às Armas"));
    if (!autor) return false;
    const operarios = jogo.operariosNoTabuleiro.filter(o => o.jogadorId === autor.id);
    if (!operarios.length) return false;
    const tropas = [...jogo.unidadesDeCombate, ...operarios.map(o => ({ ...o, tipo: "infantaria" }))];
    const inimigos = new Set(jogo.unidadesDeCombate.filter(u => u.jogadorId &&
      !jogo.saoAliados(autor.id, u.jogadorId)).map(u => u.territorioId));
    const ameaca = operarios.some(o => inimigos.has(o.territorioId) ||
      jogo.tabuleiro.vizinhos(jogo.tabuleiro.obter(o.territorioId)).some(t => inimigos.has(t.id)));
    if (ameaca && jogo.respeitaLotacao(tropas, autor.id)) this._armarOperarios(autor.id, operarios);
    continuar();
    return true;
  }

  oferecerSopro(continuar) {
    const jogo = this.estado, alvo = jogo.jogadorAtual;
    const autor = jogo.jogadoresAtivos.find(j => !jogo.saoAliados(j.id, alvo.id) && this._tem(j.id, "Sopro Congelante"));
    if (!autor || jogo.fase !== "compra") return false;
    const decidir = usar => {
      if (this.pendente?.continuar !== decidir || jogo.jogadorAtual !== alvo || jogo.fase !== "compra") return;
      this.pendente = null;
      if (!usar) return continuar();
      this._jogar(autor.id, "Sopro Congelante", alvo.nome);
      jogo._avancarParticipacao("movimento");
    };
    this.pendente = { tipo: "sopro", jogadorId: autor.id, continuar: decidir };
    if (!autor.ehHumano) decidir(true);
    else {
      const oferta = { autor, alvo };
      jogo.eventos.emit("compra:sopro", oferta);
      if (oferta.espera) oferta.espera.then(decidir);
      else decidir(false);
    }
    return true;
  }

  get ruinaAntecipada() {
    if (this.estado.tronoGelado) return true;
    const humanos = this.estado.jogadores.filter(j => j.ehHumano);
    return humanos.length > 1 && humanos.some(j => j.faccao === "mortos-vivos");
  }

  adversariosDaRuina(jogadorId) {
    return this.estado.jogadoresAtivos.filter(j => !this.estado.saoAliados(jogadorId, j.id) &&
      this.locaisParaRuina(jogadorId, j.id).length);
  }

  prepararRuina(jogadorId, id, alvoId) {
    if (this.estado.tronoGelado && !this.adversariosDaRuina(jogadorId).some(j => j.id === alvoId)) return false;
    if (!this.ruinaAntecipada || !this.locaisParaRuina(jogadorId, alvoId).includes(id)) return false;
    for (const peca of this.estado.pecasEmJogo) {
      if (this.estado.tronoGelado && (peca.jogadorId !== alvoId || this.raizesPreparadas.has(peca))) continue;
      if (peca.territorioId === id && !this.estado.saoAliados(jogadorId, peca.jogadorId)) {
        this.raizesPreparadas.set(peca, (this.raizesPreparadas.get(peca) || 0) + 1);
      }
    }
    this._jogar(jogadorId, "Raiz da Ruína", id);
    return true;
  }

  locaisParaRuina(jogadorId, alvoId) {
    if (this.ruinaAntecipada) {
      const jogo = this.estado;
      if (jogo.fase === "fim" || jogo.combateEmResolucao || jogo.recolhaEmAndamento ||
          jogo.ganhosDaColetaAutomatica || this.pendente || jogo.jogadorAtual.id !== jogadorId ||
          jogo.jogadorAtual.faccao !== "mortos-vivos" || !this._tem(jogadorId, "Raiz da Ruína")) return [];
      return [...new Set(jogo.pecasEmJogo.filter(p => !jogo.saoAliados(jogadorId, p.jogadorId) &&
        (!jogo.tronoGelado || ((alvoId == null || p.jogadorId === alvoId) &&
          !jogo.jogadoresEliminados.has(p.jogadorId) && !this.raizesPreparadas.has(p)))).map(p => p.territorioId))];
    }
    const jogo = this.estado;
    if (jogo.fase !== "movimento" || jogo.saoAliados(jogo.jogadorAtual.id, jogadorId) || jogo.combateEmResolucao ||
        jogo.temDeslocamento || jogo.estruturasMovidas.size || !this._tem(jogadorId, "Raiz da Ruína")) return [];
    return [...new Set(jogo.pecasEmJogo.filter(p => p.jogadorId === jogo.jogadorAtual.id &&
      (!jogo.tronoGelado || !this.enraizadas.has(p))).map(p => p.territorioId))];
  }

  oferecerRuina() {
    const jogo = this.estado;
    if (this.ruinaAntecipada) {
      const autor = jogo.jogadorAtual;
      if (jogo.tronoGelado && !autor.ehHumano && jogo.fase === "movimento") {
        const tropas = jogo.unidadesDeCombate;
        const opcoes = this.adversariosDaRuina(autor.id).flatMap(j =>
          this.locaisParaRuina(autor.id, j.id).map(id => ({ id, alvoId: j.id,
            total: tropas.filter(u => u.jogadorId === j.id && u.territorioId === id && !this.raizesPreparadas.has(u)).length })));
        const melhor = opcoes.sort((a, b) => b.total - a.total)[0];
        if (melhor?.total) this.prepararRuina(autor.id, melhor.id, melhor.alvoId);
      }
      return Promise.resolve();
    }
    const defensor = jogo.jogadoresAtivos.find(j => this.locaisParaRuina(j.id).length);
    if (!defensor) return Promise.resolve();
    const locais = this.locaisParaRuina(defensor.id);
    if (!locais.length) return Promise.resolve();
    if (!defensor.ehHumano) {
      const tropas = jogo.unidadesDeCombate.filter(u => u.jogadorId === jogo.jogadorAtual.id);
      const melhor = locais.map(id => ({ id, total: tropas.filter(u => u.territorioId === id).length }))
        .sort((a, b) => b.total - a.total)[0];
      if (melhor.total) this._usarRuina(defensor.id, melhor.id);
      return Promise.resolve();
    }
    return new Promise(resolve => {
      this.pendente = { tipo: "ruina", jogadorId: defensor.id, aguardandoEscolha: true, continuar: resolve };
      this._emitir();
    });
  }

  decidirRuina(jogadorId, id) {
    const pendente = this.pendente;
    if (pendente?.tipo !== "ruina" || pendente.jogadorId !== jogadorId ||
        (id && !this.locaisParaRuina(jogadorId).includes(id))) return false;
    this.pendente = null;
    if (id) {
      this._usarRuina(jogadorId, id);
      if (this.locaisParaRuina(jogadorId).length) {
        this.pendente = pendente;
        this._emitir();
        return true;
      }
    } else this._emitir();
    pendente.continuar();
    return true;
  }

  _usarRuina(jogadorId, id) {
    const jogo = this.estado;
    for (const peca of jogo.pecasEmJogo) {
      if (peca.territorioId === id && peca.jogadorId === jogo.jogadorAtual.id) {
        this.enraizadas.set(peca, (this.enraizadas.get(peca) || 0) + 1);
      }
    }
    this._jogar(jogadorId, "Raiz da Ruína", id);
  }

  tiposParaObraEspectral(jogadorId) {
    const jogo = this.estado;
    if (jogo.jogadorAtual.id !== jogadorId || !this._tem(jogadorId, "Obra Espectral") || !jogo._podePagarConstrucao()) return [];
    return ["infantaria", "distancia", "voadora"].filter(tipo => jogo.impedimentoParaConstruirEdificio(tipo) !== "limite");
  }

  usarObraEspectral(jogadorId, tipo) {
    if (!this.tiposParaObraEspectral(jogadorId).includes(tipo)) return false;
    this.estado._iniciarObraNaCidade(tipo, null);
    this._jogar(jogadorId, "Obra Espectral", TD.Combate.nomeDaUnidade(tipo));
    this.estado.eventos.emit("treino:mudou");
    return true;
  }

  aposMover(pecas, territorioId) {
    if (this.estado.tronoGelado) return;
    this.revisarApelos();
    if (!pecas.some(p => p.tipo && p.moveu)) return;
    const atacante = this.estado.jogadorAtual.id;
    const defensor = this.estado.jogadoresAtivos.find(j => !this.estado.saoAliados(j.id, atacante) &&
      this._tem(j.id, "Apelo às Armas") && this._operariosParaApelo(j.id, territorioId).length);
    if (!defensor) return;
    this.pendente = { tipo: "apelo", jogadorId: defensor.id, territorioId };
    if (this.estado.jogadores.length > 2 && !defensor.ehHumano) this.decidirApelo(defensor.id, true);
    else this._emitir();
  }

  _operariosParaApelo(jogadorId, territorioId) {
    return this.estado.operariosNoTabuleiro.filter(o => o.jogadorId === jogadorId && o.territorioId === territorioId &&
      !this.armados.has(o.id));
  }

  decidirApelo(jogadorId, jogar) {
    const pendente = this.pendente;
    if (pendente?.tipo !== "apelo" || pendente.jogadorId !== jogadorId) return false;
    this.pendente = null;
    if (jogar) {
      const operarios = this._operariosParaApelo(jogadorId, pendente.territorioId);
      for (const operario of operarios) {
        this.armados.set(operario.id, { ...operario, tipo: "infantaria", armado: operario });
      }
      const registro = this._jogar(jogadorId, "Apelo às Armas", pendente.territorioId);
      this.apelos.set(this.estado.movimentosDaVez.at(-1), { operarios, registro });
    } else this._emitir();
    this._continuarIA?.();
    this._continuarIA = null;
    return true;
  }

  desfazerApelo(movimentos) {
    const apelo = this.apelos.get(movimentos);
    if (!apelo) return;
    const { operarios, registro } = apelo;
    for (const operario of operarios) this.armados.delete(operario.id);
    this.apelos.delete(movimentos);
    this.historico.splice(this.historico.indexOf(registro), 1);
    const { mao, descarte } = this.estado.experiencia.get(registro.jogadorId);
    mao.push(...descarte.splice(descarte.lastIndexOf(registro.nome), 1));
    this._emitir();
  }

  revisarApelos() {
    if (!this.apelos.size) return;
    const atacante = this.estado.jogadorAtual.id;
    const ocupados = new Set(this.estado.unidadesDeCombate.filter(u => u.jogadorId === atacante).map(u => u.territorioId));
    for (const [movimentos, { registro }] of this.apelos) {
      if (!ocupados.has(registro.detalhe)) this.desfazerApelo(movimentos);
    }
  }

  aguardarApelo() {
    if (this.pendente?.tipo !== "apelo") return Promise.resolve();
    return new Promise(resolve => { this._continuarIA = resolve; });
  }

  podeSolicitarPortal(jogadorId) {
    const jogo = this.estado;
    return jogo.fase === "movimento" && jogo.jogadorAtual.id !== jogadorId && !jogo.jogadoresEliminados.has(jogadorId) &&
      !jogo.combateEmResolucao && !this.pendente && this._rotasDePortal(jogadorId).length > 0;
  }

  alternarSolicitacaoDoPortal(jogadorId) {
    if (this.portalSolicitadoPor === jogadorId) this.portalSolicitadoPor = null;
    else if (this.podeSolicitarPortal(jogadorId)) this.portalSolicitadoPor = jogadorId;
    else return false;
    this.estado.eventos.emit("portal:solicitacao-mudou");
    return true;
  }

  oferecerPortal({ portal } = {}) {
    const jogo = this.estado;
    const jogadorId = jogo.jogadorAtual.id;
    const plano = portal && this._validarPlanoDoPortal(jogadorId, portal);
    if (portal && !plano) return false;

    this.pendente = { tipo: "portal", jogadorId, ordem: jogo.jogadoresAtivos.map(j => j.id), passes: 0 };
    if (plano) this._usarPortal(jogadorId, plano);
    this._avancarPortal();
    return true;
  }

  _avancarPortal() {
    while (this.pendente?.tipo === "portal") {
      if (this.pendente.passes === this.pendente.ordem.length) {
        this.pendente = null;
        this.portalSolicitadoPor = null;
        this.estado._encerrarMovimentoAposCartas();
        return;
      }
      const jogador = this.estado.jogadores.find(j => j.id === this.pendente.jogadorId);
      const opcoes = this.opcoesPortal(jogador.id);
      if (jogador.ehHumano) {
        if (this.portalSolicitadoPor === jogador.id && opcoes.length) {
          this.portalSolicitadoPor = null;
          this.pendente.aguardandoEscolha = true;
          this._emitir();
          return;
        }
        this._alternarPortal(true);
        continue;
      }
      const escolha = TD.IA.escolherPortal(this.estado, jogador, opcoes);
      if (escolha) {
        this._usarPortal(jogador.id, escolha.plano);
        this.estado.eventos.emit("portal:recuo-ia", { jogador, quantidade: escolha.plano.unidades.length });
      }
      else this._alternarPortal(true);
    }
  }

  opcoesPortal(jogadorId) {
    const jogo = this.estado;
    const naVezDoPortal = this.pendente?.tipo === "portal" && this.pendente.jogadorId === jogadorId;
    const podeEncerrar = !this.pendente && jogo.jogadorAtual.id === jogadorId && jogo.podeEncerrarMovimento();
    return naVezDoPortal || podeEncerrar ? this._rotasDePortal(jogadorId) : [];
  }

  _rotasDePortal(jogadorId) {
    const jogo = this.estado;
    if (!this._tem(jogadorId, "Portal de Cidade")) return [];
    const locais = new Set();
    for (const j of jogo.jogadoresAtivos) {
      if (j.id !== jogadorId && !(jogo.tronoGelado && jogo.saoAliados(jogadorId, j.id))) continue;
      const cidade = jogo._cidadeDoJogador(j);
      if (cidade) locais.add(cidade.territorio);
      for (const forte of jogo.fortesDoJogador(j.id)) {
        if (!jogo.obraEmAndamento(forte)) locais.add(forte.territorioId);
      }
    }
    const origens = new Set(jogo.unidadesDeCombate.filter(u => u.jogadorId === jogadorId &&
      !jogo.cidadesComSaidaBloqueada.has(u.territorioId)).map(u => u.territorioId));
    return [...origens].flatMap(origem => [...locais].filter(destino => destino !== origem).map(destino =>
      this._planoPortal(jogadorId, origem, destino)).filter(Boolean));
  }

  _planoPortal(jogadorId, origem, destino) {
    const jogo = this.estado;
    const unidades = jogo.unidadesDeCombate.filter(u => u.jogadorId === jogadorId && u.territorioId === origem);
    const vizinhos = jogo.tabuleiro.vizinhos(jogo.tabuleiro.obter(destino)).map(t => t.id).filter(id => id !== origem);
    const capacidade = Object.fromEntries([destino, ...vizinhos].map(id => [id,
      Math.max(0, 3 - jogo.unidadesDeCombate.filter(u => !u.heroi && jogo.saoAliados(u.jogadorId, jogadorId) && u.territorioId === id).length)]));
    capacidade[destino] += unidades.filter(u => u.heroi).length;
    const vagasCentrais = Math.min(capacidade[destino], unidades.length);
    const plano = { origem, destino, unidades, capacidade, vagasCentrais };
    const para = this.completarDistribuicaoDoPortal(plano);
    return para && { ...plano, para };
  }

  completarDistribuicaoDoPortal({ unidades, capacidade, destino, vagasCentrais }, escolhas = {}) {
    const para = {};
    const vagas = { ...capacidade };
    const aceita = (unidade, id) => vagas[id] > 0 && (!unidade.heroi || id === destino) &&
      this.estado.tabuleiro.obter(id).tipo !== "agua" && (unidade.tipo === "voadora" || this.estado.tabuleiro.obter(id).tipo !== "montanha");
    const restantes = [];
    for (const unidade of unidades) {
      if (!Object.hasOwn(escolhas, unidade.id)) {
        restantes.push(unidade);
        continue;
      }
      const id = escolhas[unidade.id];
      if (!aceita(unidade, id)) return null;
      para[unidade.id] = id;
      vagas[id]--;
    }
    restantes.sort((a, b) => Number(!!b.heroi) - Number(!!a.heroi) || Number(a.tipo === "voadora") - Number(b.tipo === "voadora"));
    const destinos = [destino, ...Object.keys(capacidade).filter(id => id !== destino)];
    for (const unidade of restantes) {
      const id = destinos.find(id => aceita(unidade, id));
      if (!id) return null;
      para[unidade.id] = id;
      vagas[id]--;
    }
    return capacidade[destino] - vagas[destino] === vagasCentrais ? para : null;
  }

  decidirPortal(jogadorId, origem, destino, para) {
    if (this.pendente?.tipo !== "portal" || this.pendente.jogadorId !== jogadorId) return false;
    if (origem) {
      const plano = this._validarPlanoDoPortal(jogadorId, { origem, destino, para });
      if (!plano) return false;
      this._usarPortal(jogadorId, plano);
    } else this._alternarPortal(true);
    this._avancarPortal();
    return true;
  }

  _validarPlanoDoPortal(jogadorId, { origem, destino, para }) {
    const plano = this.opcoesPortal(jogadorId).find(p => p.origem === origem && p.destino === destino);
    if (!plano || !para || plano.unidades.some(u => !Object.hasOwn(para, u.id))) return null;
    const distribuicao = this.completarDistribuicaoDoPortal(plano, para);
    return distribuicao && { ...plano, para: distribuicao };
  }

  _usarPortal(jogadorId, { unidades, para, origem, destino }) {
    const jogo = this.estado;
    for (const u of unidades) {
      u.territorioId = para[u.id];
      if (u.armado) {
        u.armado.territorioId = u.territorioId;
        const forte = jogo.fortes.find(f => f.operario === u.armado);
        if (forte) {
          jogo.fortes = jogo.fortes.filter(f => f !== forte);
          jogo.operarios.push(u.armado);
        }
      }
    }
    this._alternarPortal(false);
    this._jogar(jogadorId, "Portal de Cidade", `${origem} → ${destino}`);
  }

  _alternarPortal(passou) {
    const pendente = this.pendente;
    pendente.aguardandoEscolha = false;
    const indice = pendente.ordem.indexOf(pendente.jogadorId);
    pendente.jogadorId = pendente.ordem[(indice + 1) % pendente.ordem.length];
    pendente.passes = passou ? pendente.passes + 1 : 0;
  }

  _tem(id, nome) { return this.estado.experiencia.get(id)?.mao.includes(nome); }

  _jogar(jogadorId, nome, detalhe) {
    TD.Experiencia.descartar(this.estado.experiencia.get(jogadorId), nome);
    const registro = { jogadorId, nome, detalhe };
    this.historico.push(registro);
    this.estado.eventos.emit("carta:jogada", registro);
    this._emitir();
    return registro;
  }

  _emitir() { this.estado.eventos.emit("cartas-fase:mudou"); }
};
