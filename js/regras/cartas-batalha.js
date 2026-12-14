/** Janelas de experiência em combate (Manual.pdf, pp. 8–9, 12, e FAQ, p. 2). */
window.TD = window.TD || {};

TD.CartasBatalha = class CartasBatalha {
  constructor(estado) {
    this.estado = estado;
    this.rodada = 0;
    this.etapa = null;
    this.bloqueadas = new Set();
    this.devoradas = new Map();
    this.presas = new Set();
    this.rerrolagens = new Set();
    this.brasas = new Map();
    this.baixasEvitadas = new Map();
    this.curasUsadas = new Set();
    this.janela = null;
    this.pendente = null;
    this.historico = [];
  }

  preparar() {
    const { rodada } = this.estado.proximoAtaque();
    if (this.rodada !== rodada) {
      this.rodada = rodada;
      this.bloqueadas.clear();
      this.abrir("rodada", null, () => this.preparar());
      return;
    }
    if (!this.estado.prepararPeconha(rodada)) return;

    const { tipo } = this.estado.proximoAtaque();
    const etapa = `${rodada}-${tipo}`;
    if (this.etapa === etapa) return;
    this.etapa = etapa;
    this.rerrolagens.clear();
    this.brasas.clear();
    this.baixasEvitadas.clear();
    this.curasUsadas.clear();
    this.abrir("dados", tipo, () => {});
  }

  abrir(tipo, alvo, continuar) {
    this.janela = { tipo, alvo, continuar, passes: 0, jogadas: [], vez: this.estado.batalhaAtual.atacanteId };
    this._processar();
  }

  opcoes(jogadorId) {
    if (this.janela?.vez !== jogadorId) return [];
    const jogo = this.estado;
    const unidades = jogo.participantesDaBatalha();
    const proprias = unidades.filter(u => u.jogadorId === jogadorId);
    if (!proprias.length) return [];
    const inimigas = unidades.filter(u => !jogo.saoAliados(u.jogadorId, jogadorId));
    const mao = jogo.experiencia.get(jogadorId).mao;
    const { tipo, alvo } = this.janela;
    const opcoes = [];
    const incluir = (nome, alvos) => {
      if (mao.includes(nome) && alvos.length) opcoes.push({ nome, alvos });
    };

    if (tipo === "rodada") {
      incluir("Polimorfo", inimigas.filter(u => !this.bloqueadas.has(u.id)));
      incluir("Devorar", inimigas.filter(u => u.tipo !== "voadora"));
    }
    if (tipo === "dados") {
      if (alvo === "infantaria") {
        const lados = [...new Set(inimigas.filter(u => u.tipo === "voadora" && !this.presas.has(u.jogadorId))
          .map(u => u.jogadorId))];
        incluir("Prender", lados);
        incluir("Teia Funesta", lados);
      }
      if (jogo.unidadesParaAtaque(jogadorId, alvo).length) {
        if (!this.rerrolagens.has(jogadorId)) incluir("Lanças Envenenadas", [null]);
        incluir("Brasa Arcana", [null]);
      }
    }
    if (tipo === "depois-dados") {
      const ataque = jogo.batalhaAtual.ataques.find(a => a.jogadorId === jogadorId);
      if (ataque?.baixas && inimigas.some(u => jogo.alvosDaBaixa(u.jogadorId).includes(u))) incluir("Gume Lunar", [null]);
    }
    if (tipo === "defesa") {
      const ataque = jogo.batalhaAtual.ataques.find(a => a.jogadorId === jogadorId);
      const evitadasPorCarta = this.baixasEvitadas.get(jogadorId) || 0;
      if (ataque && ataque.baixasSofridas > ataque.baixasEvitadas + evitadasPorCarta && jogo.alvosDaBaixa(jogadorId).length) {
        incluir("Invisibilidade", [null]);
        incluir("Selo Funesto", [null]);
      }
    }
    if (tipo === "baixa" && !jogo.saoAliados(alvo.jogadorId, jogadorId)) incluir("Pilhagem", [alvo]);
    if (tipo === "antes-baixa" && !jogo.saoAliados(alvo, jogadorId) && !jogo.batalhaAtual.baixaEscolhidaPorCarta) {
      incluir("Mira Certeira", jogo.alvosDaBaixa(alvo));
    }
    return opcoes;
  }

  jogar(jogadorId, nome, alvoId) {
    if (this.pendente) return false;
    const carta = this.opcoes(jogadorId).find(opcao => opcao.nome === nome);
    if (!carta) return false;
    const indice = carta.alvos.findIndex(alvo => String(alvo?.id ?? alvo ?? "") === String(alvoId ?? ""));
    if (indice < 0) return false;
    this._jogar(jogadorId, nome, carta.alvos[indice]);
    this._processar();
    return true;
  }

  passar(jogadorId) {
    if (this.pendente || this.janela?.vez !== jogadorId) return false;
    this._mudarVez(true);
    this._processar();
    return true;
  }

  responder(jogadorId, dispersar) {
    if (this.pendente?.responde !== jogadorId) return false;
    if (dispersar && !TD.Experiencia.descartar(this.estado.experiencia.get(jogadorId), "Dispersar Magia")) return false;
    this._resolver(dispersar);
    this._processar();
    return true;
  }

  _processar() {
    while (this.janela && !this.pendente) {
      if (this.janela.passes === this.estado.batalhaAtual.ids.length) {
        const { continuar } = this.janela;
        this.janela = null;
        continuar();
        return;
      }
      const jogador = this._jogador(this.janela.vez);
      const opcoes = this.opcoes(jogador.id);
      if (jogador.ehHumano && opcoes.length) return;
      const acao = TD.IA.escolherCartaDeBatalha(this.estado, jogador, opcoes, this.janela);
      if (acao) this._jogar(jogador.id, acao.nome, acao.alvo);
      else this._mudarVez(true);
    }
  }

  _jogar(jogadorId, nome, alvo) {
    const jogo = this.estado;
    const contraparte = jogo.batalhaAtual.ids.find(id => !jogo.saoAliados(id, jogadorId));
    const humano = jogo.jogadores.find(j => j.ehHumano && jogo.batalhaAtual.ids.includes(j.id) &&
      !jogo.saoAliados(j.id, jogadorId) && jogo.participantesDaBatalha().some(u => u.jogadorId === j.id));
    const responde = humano?.id ?? contraparte;
    TD.Experiencia.descartar(jogo.experiencia.get(jogadorId), nome);
    this.janela.jogadas.push(nome);
    this.pendente = { jogadorId, nome, alvo, responde };
    if (!this._jogador(responde).ehHumano || !jogo.experiencia.get(responde).mao.includes("Dispersar Magia") ||
        !jogo.participantesDaBatalha().some(u => u.jogadorId === responde)) this._resolver(false);
  }

  _resolver(cancelada) {
    const { jogadorId, nome, alvo } = this.pendente;
    this.pendente = null;
    const jogada = { jogadorId, nome, alvo, cancelada, rodada: this.rodada };
    this.historico.push(jogada);
    if (!cancelada) {
      const ganhos = this._aplicar(jogadorId, nome, alvo);
      if (ganhos) jogada.ganhos = ganhos;
    }
    if (this.janela) this._mudarVez(false);
  }

  _aplicar(jogadorId, nome, alvo) {
    switch (nome) {
      case "Polimorfo": this.bloqueadas.add(alvo.id); break;
      case "Devorar":
        this.devoradas.set(alvo.id, { unidade: alvo, jogadorId });
        this.estado._encerrarBatalhaSemConfronto("Devorar");
        break;
      case "Prender":
      case "Teia Funesta": this.presas.add(alvo); break;
      case "Lanças Envenenadas": this.rerrolagens.add(jogadorId); break;
      case "Brasa Arcana": this.brasas.set(jogadorId, (this.brasas.get(jogadorId) || 0) + 1); break;
      case "Gume Lunar": this.estado.rolarGumeLunar(jogadorId); break;
      case "Mira Certeira": this.estado.batalhaAtual.baixaEscolhidaPorCarta = alvo; break;
      case "Selo Funesto": {
        const { ataques, rolarDadoDaEtapa } = this.estado.batalhaAtual;
        const acertos = ataques.filter(a => !this.estado.saoAliados(a.jogadorId, jogadorId))
          .reduce((total, ataque) => total + ataque.acertos, 0);
        const defesa = TD.Combate.atacar(Array(acertos), 3, rolarDadoDaEtapa);
        ataques.find(a => a.jogadorId === jogadorId).seloFunesto = true;
        this.baixasEvitadas.set(jogadorId, (this.baixasEvitadas.get(jogadorId) || 0) + defesa.acertos);
        return { dados: defesa.dados, baixasEvitadas: defesa.acertos };
      }
      case "Invisibilidade": this.baixasEvitadas.set(jogadorId, (this.baixasEvitadas.get(jogadorId) || 0) + 1); break;
      case "Pilhagem": return this._pilhar(jogadorId, alvo);
    }
  }

  _pilhar(jogadorId, baixa) {
    const vencedor = this._jogador(jogadorId);
    const perdedor = this._jogador(baixa.jogadorId);
    const perfil = baixa.armado ? TD.Operarios : {
      infantaria: TD.Infantaria, distancia: TD.Distancia, voadora: TD.Voadora
    }[baixa.tipo];
    const custos = { ouro: perfil.custoEmOuro, madeira: perfil.custoEmMadeira || 0 };
    const ganhos = {};
    for (const [recurso, custo] of Object.entries(custos)) {
      const tomado = Math.min(custo, perdedor.recursos[recurso]);
      perdedor.recursos[recurso] -= tomado;
      vencedor.recursos[recurso] += tomado;
      ganhos[recurso] = tomado;
    }
    return ganhos;
  }

  _mudarVez(passou) {
    this.janela.passes = passou ? this.janela.passes + 1 : 0;
    const { ids } = this.estado.batalhaAtual;
    this.janela.vez = ids[(ids.indexOf(this.janela.vez) + 1) % ids.length];
  }

  _jogador(jogadorId) { return this.estado.jogadores.find(j => j.id === jogadorId); }
};
