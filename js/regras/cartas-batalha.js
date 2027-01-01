/** Janelas de experiência em combate (Manual.pdf, pp. 8–9, 12, e FAQ, p. 2). */
window.TD = window.TD || {};

TD.CartasBatalha = class CartasBatalha {
  constructor(estado) {
    this.passesDeBaixa = new Set();
    this.estado = estado;
    this.rodada = 0;
    this.etapa = null;
    this.bloqueadas = new Set();
    this.transformadasPorCriatura = new Map();
    this.fichasTransformadas = 0;
    this.banidas = new Set();
    this.tranquilidade = new Map();
    this.escudos = new Set();
    this.vodu = new Set();
    this.sifoes = new Map();
    this.silenciadas = new Map();
    this.poderesUsados = new Set();
    this.devoradas = new Map();
    this.presas = new Set();
    this.rerrolagens = new Set();
    this.brasas = new Map();
    this.frenesi = new Set();
    this.furia = new Set();
    this.tambores = new Map();
    this.ciclones = new Map();
    this.enredados = new Set();
    this.martelos = new Set();
    this.nuvem = false;
    this.fogoInterior = new Map();
    this.fogoDaEtapa = new Map();
    this.gelo = new Set();
    this.sombras = new Map();
    this.gafanhotos = new Map();
    this.flechas = new Set();
    this.baixasEvitadas = new Map();
    this.curasUsadas = new Set();
    this.janela = null;
    this.pendente = null;
    this.historico = [];
  }

  avisarAcao(jogadorId, nome, detalhe, carta = false) {
    this.estado.eventos.emit("combate:acao", { jogadorId, nome, detalhe, carta });
  }

  avisarMagia(jogadorId, nome, detalhe, alvoId, defesa, poder) {
    this.estado.eventos.emit("combate:acao", { jogadorId, nome, detalhe, alvoId, magia: true, defesa, poder });
  }

  iniciar() {
    const jogo = this.estado;
    const { atacantes, atacanteId, defensorId } = jogo.batalhaAtual;
    this.iniciais = [];
    const batalha = jogo.batalhaAtual;
    for (const h of jogo.fichasHerois || []) {
      if (batalha.ids.includes(h.jogadorId) && jogo.aoAlcanceDoVidente(h, batalha.campoId)) {
        this.iniciais.push({ tipo: "visao", vez: h.jogadorId, heroi: h, campo: batalha.campoId });
      }
    }
    for (const h of jogo.participantesDaBatalha().filter(u => u.heroi)) {
      const heroi = jogo.herois.get(h.jogadorId);
      const sifao = heroi === "mago" && h.nivel >= 2;
      if (!sifao && heroi !== "sacerdotisa" && heroi !== "demonios") continue;
      const alvo = atacantes.includes(h.jogadorId) ? defensorId : atacanteId;
      if (!alvo) continue;
      const descarte = sifao || heroi === "demonios";
      this.iniciais.push({ tipo: "mao-inicial", alvo, descarte,
        autor: h.jogadorId, sifao, nome: sifao ? "Sifão de Mana" : descarte ? "Queima de Mana" : "Exploração", vez: descarte ? alvo : h.jogadorId });
    }
    this._proximaInicial();
  }

  _proximaInicial() {
    this.janela = null;
    while (this.iniciais.length) {
      const decisao = this.iniciais.shift();
      if (decisao.tipo === "visao") {
        if (this._jogador(decisao.vez).ehHumano) {
          this.janela = decisao;
          return;
        }
        if (decisao.heroi.vida - decisao.heroi.ferimentos > 1) this._trazerVidente(decisao);
        continue;
      }
      const baralho = this.estado.experiencia.get(decisao.alvo);
      if (!baralho?.mao.length) continue;
      this.avisarMagia(decisao.autor, decisao.nome, decisao.sifao ? "Uma carta reservada para mana" : decisao.descarte ? "Descarte de uma carta" : "Consulta da mão adversária");
      if (this.estado.jogadores.find(j => j.id === decisao.vez)?.ehHumano) {
        this.janela = decisao;
        return;
      }
      if (decisao.descarte) {
        const valor = nome => nome === TD.Experiencia.cartaDeVitoria ? Infinity : TD.Experiencia.mana(nome);
        const carta = baralho.mao.reduce((a, b) => valor(a) <= valor(b) ? a : b);
        this._retirarCartaInicial(decisao, baralho.mao.indexOf(carta));
      }
    }
    if (this.estado.participantesDaBatalha().some(u =>
      u.heroi && u.nivel >= 3 && ["rei", "demonios"].includes(this.estado.herois.get(u.jogadorId)))) {
      this.abrir("inicio", null, () => this.preparar());
    } else this.preparar();
  }

  _retirarCartaInicial(decisao, indice) {
    const b = this.estado.experiencia.get(decisao.alvo);
    const [carta] = b.mao.splice(indice, 1);
    if (decisao.sifao) this.sifoes.set(decisao.autor, { carta, dono: decisao.alvo });
    else {
      b.descarte.push(carta);
      this.estado.eventos.emit("combate:descarte-mana", {});
    }
  }

  descartarSifao(id) {
    const reserva = this.sifoes.get(id);
    if (!reserva) return;
    this.estado.experiencia.get(reserva.dono).descarte.push(reserva.carta);
    this.sifoes.delete(id);
  }

  _trazerVidente({ heroi, campo }) {
    this.avisarMagia(heroi.jogadorId, "Visão Distante", "O Vidente entrou na batalha", heroi.id);
    heroi.territorioId = campo;
    this.estado.batalhaAtual.temDistancia = true;
  }

  concluirInicial(id, indice) {
    const j = this.janela;
    if (j?.tipo === "visao") {
      if (j.vez !== id || typeof indice !== "boolean") return false;
      if (indice) this._trazerVidente(j);
      this._proximaInicial();
      return true;
    }
    if (j?.tipo !== "mao-inicial" || id !== j.vez) return false;
    if (j.descarte) {
      const b = this.estado.experiencia.get(j.alvo);
      if (!Number.isInteger(indice) || indice < 0 || indice >= b.mao.length) return false;
      this._retirarCartaInicial(j, indice);
    }
    this._proximaInicial();
    return true;
  }

  preparar() {
    const { rodada } = this.estado.proximoAtaque();
    if (this.rodada && rodada > this.rodada && this.fimOferecido !== this.rodada) {
      this.fimOferecido = this.rodada;
      this.abrir("fim-rodada", null, () => this.preparar());
      return;
    }
    if (this.rodada !== rodada) {
      this.rodada = rodada;
      this.fogoInterior.clear();
      this.frenesi.clear();
      this.furia.clear();
      this.tambores.clear();
      this.ciclones.clear();
      this.enredados.clear();
      this.martelos.clear();
      this.nuvem = false;
      this.bloqueadas.clear();
      this.transformadasPorCriatura.clear();
      this.fichasTransformadas = 0;
      this.silenciadas.clear();
      for (const h of this.estado.fichasHerois) this.poderesUsados.delete(h.id + "Besouro Carniceiro");
      this.banidas.clear();
      this.escudos.clear();
      this.tranquilidade.clear();
      if (this.vinganca) {
        const { heroi, invocacao } = this.vinganca;
        const b = this.estado.batalhaAtual;
        if (this.estado.participantesDaBatalha().includes(heroi) && !b.temporarias.some(u => u.invocador === heroi.id)) {
          b.temporarias.push({ ...invocacao, id: "inv-" + heroi.id + "-" + rodada, invocador: heroi.id,
            jogadorId: heroi.jogadorId, territorioId: heroi.territorioId });
          this.avisarMagia(heroi.jogadorId, "Vingança", "O Espírito de Vingança retornou.");
        }
      }
      this.vodu.clear();
      this.gelo.clear();
      this.abrir("rodada", null, () => this.preparar());
      return;
    }
    // A etapa à distância vem primeiro, mesmo quando não há arqueiros.
    if (!this.nuvem) for (const [h, marca] of this.gafanhotos) {
      if (marca.rodada === rodada) continue;
      marca.rodada = rodada;
      if (!this.estado.participantesDaBatalha().includes(h) || this.silenciadas.has(h.id)) continue;
      if (this.atacarCasa(marca.poder)) return;
    }
    if (!this.nuvem) for (const [alvo, marca] of this.sombras) {
      if (marca.rodada === rodada) continue;
      marca.rodada = rodada;
      if (!this.estado.participantesDaBatalha().includes(alvo)) {
        this.sombras.delete(alvo);
        continue;
      }
      this.estado.resolverPoderDeArea(marca.poder, { fichas: [alvo], territorio: alvo.territorioId });
      if (this.estado.batalhaAtual.esperaTauren || this.estado.batalhaAtual.encerrada || this.estado.batalhaAtual.reacaoMagia || this.janela) return;
    }
    if (!this.nuvem && this.marteloOferecido !== rodada && this.estado.participantesDaBatalha().some(u =>
        u.heroi && this.estado.herois.get(u.jogadorId) === "rei")) {
      this.marteloOferecido = rodada;
      this.abrir("martelo", null, () => this.preparar());
      return;
    }
    if (!this.estado.prepararPeconha(rodada)) return;

    const { tipo } = this.estado.proximoAtaque();
    if (!tipo) {
      // Só havia ataques à distância. Encerrar a rodada sem simular um ataque vazio.
      this.estado.batalhaAtual.rodada = rodada;
      this.estado.batalhaAtual.tipoAtaque = null;
      return this.preparar();
    }
    const etapa = `${rodada}-${tipo}`;
    if (this.etapa === etapa) return;
    this.etapa = etapa;
    // Peçonha Lenta pode dividir a mesma etapa em duas rolagens.
    this.fogoDaEtapa = new Map(this.fogoInterior);
    this.rerrolagens.clear();
    this.brasas.clear();
    this.baixasEvitadas.clear();
    this.curasUsadas.clear();
    this.abrir("dados", tipo, () => {});
  }

  abrir(tipo, alvo, continuar, autorDaBaixa = null) {
    if (tipo === "depois-dados") this.passesDeBaixa.clear();
    const { jogadores, indicePrimeiroJogador, batalhaAtual } = this.estado;
    const ordem = jogadores.slice(indicePrimeiroJogador).concat(jogadores.slice(0, indicePrimeiroJogador))
      .map(j => j.id).filter(id => batalhaAtual.ids.includes(id));
    this.janela = { tipo, alvo, continuar, autorDaBaixa, passes: 0, jogadas: [], ordem, vez: ordem[0] };
    this._processar();
  }

  // Um passe vale para a mesma carta e o mesmo adversário até a próxima rolagem.
  proximaCartaDeBaixa(id) {
    if (this.pendente || this.janela?.vez !== id) return;
    const { tipo } = this.janela;
    if (!["depois-dados", "defesa", "antes-baixa"].includes(tipo)) return;
    const mao = this.estado.experiencia.get(id).mao;
    const batalha = this.estado.batalhaAtual;
    if (!batalha.ataques.some(a => a.jogadorId === id && a.baixas > 0)) return;
    if (tipo !== "antes-baixa" && mao.includes("Mira Certeira")) return "Mira Certeira";
    if (mao.includes("Pilhagem") && this.estado.jogadores.some(j => (this.estado.tronoGelado || j.ehHumano) &&
      batalha.ids.includes(j.id) && !this.estado.saoAliados(id, j.id))) return "Pilhagem";
  }

  _chaveDaBaixa(jogadorId) {
    const { tipo, alvo } = this.janela;
    if (tipo === "antes-baixa") return `mira:${jogadorId}:${alvo}`;
    if (tipo === "baixa") return `pilhagem:${jogadorId}:${alvo.jogadorId}`;
  }

  emCiclone(u) {
    return (this.ciclones.get(u.id) || 0) >= (u.jogadorId === 0 ? u.dados : 1);
  }

  opcoes(jogadorId) {
    if (this.janela?.vez !== jogadorId || ["mao-inicial", "visao"].includes(this.janela.tipo)) return [];
    const jogo = this.estado;
    const unidades = jogo.participantesDaBatalha();
    const proprias = unidades.filter(u => u.jogadorId === jogadorId);
    if (this.janela.tipo === "fim-batalha") {
      return jogo.experiencia.get(jogadorId).mao.includes("Nuvem de Doença") &&
        unidades.some(u => !jogo.saoAliados(u.jogadorId, jogadorId)) ? [{ nome: "Nuvem de Doença", alvos: [null] }] : [];
    }
    if (!proprias.length) return [];
    const inimigas = unidades.filter(u => !jogo.saoAliados(u.jogadorId, jogadorId));
    const mao = jogo.experiencia.get(jogadorId).mao;
    const { tipo, alvo } = this.janela;
    const opcoes = [];
    const incluir = (nome, alvos) => {
      if (mao.includes(nome) && alvos.length) opcoes.push({ nome, alvos });
    };

    if (tipo === "fim-rodada") incluir("Escudo Elétrico", proprias.filter(u =>
      inimigas.some(i => i.territorioId === u.territorioId)));
    if (tipo === "rodada") {
      if (!this.tambores.has(jogadorId)) {
        incluir("Tambores de Guerra", [null]);
        incluir("Rugido", [null]);
      }
      const alvosCiclone = jogo.tronoGelado ? inimigas : [...inimigas, ...unidades.filter(u => jogo.saoAliados(u.jogadorId, jogadorId))];
      incluir("Ciclone", alvosCiclone.filter(u => !u.heroi && !this.emCiclone(u)));
      incluir("Possessão", inimigas.filter(u => !u.heroi && !this.emCiclone(u) && !this.escudos.has(u.id)));
      if (jogo.tronoGelado) {
        const lados = [...new Set(inimigas.filter(u =>
          u.tipo === "voadora" && !this.enredados.has(u.jogadorId)).map(u => u.jogadorId))];
        incluir("Prender", lados);
        incluir("Teia Funesta", lados);
      }
      if (!this.nuvem && (unidades.some(u => u.tipo === "distancia") ||
          jogo.batalhaAtual.ids.some(id => jogo.dadosDasTocas(id, unidades)))) incluir("Nuvem", [null]);
      incluir("Polimorfo", inimigas.filter(u => !u.heroi && (u.jogadorId === 0 ? (this.transformadasPorCriatura.get(u.id) || 0) < u.dados : !this.bloqueadas.has(u.id))));
      incluir("Devorar", inimigas.filter(u => !u.heroi && !this.emCiclone(u) && u.tipo !== "voadora"));
    }
    if (tipo === "dados") {
      if (alvo === "voadora" && !this.martelos.has(jogadorId) &&
          jogo.unidadesParaAtaque(jogadorId, alvo).some(u => u.tipo === "voadora"))
        incluir("Martelos da Tempestade", [null]);
      const rivais = [...new Set(inimigas.map(u => u.jogadorId))];
      if (rivais.length) incluir("Fogo Interior", rivais.length === 1 ? [null] : rivais);
      if (alvo === "infantaria") {
        const lados = [...new Set(inimigas.filter(u => u.tipo === "voadora" && !this.presas.has(u.jogadorId))
          .map(u => u.jogadorId))];
        if (!jogo.tronoGelado) incluir("Prender", lados);
        if (!this.furia.has(jogadorId) && jogo.unidadesParaAtaque(jogadorId, alvo).some(u => u.tipo === alvo))
          incluir("Força Berserker", [null]);
        if (!jogo.tronoGelado) incluir("Teia Funesta", lados);
      }
      if (alvo === "distancia" && !this.frenesi.has(jogadorId) &&
          jogo.unidadesParaAtaque(jogadorId, alvo).some(u => u.tipo === alvo)) incluir("Frenesi Profano", [null]);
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
        if (ataque.acertosRecebidos) {
          incluir("Defender", [null]);
          incluir("Maldição", [null]);
        }
        if (!jogo.tronoGelado) incluir("Invisibilidade", [null]);
        incluir("Selo Funesto", [null]);
      }
      if (jogo.tronoGelado && mao.includes("Invisibilidade")) incluir("Invisibilidade", this.alvosDeCura(unidades));
    }
    const passouBaixa = this.passesDeBaixa.has(jogadorId) || this.passesDeBaixa.has(this._chaveDaBaixa(jogadorId));
    if (!passouBaixa && tipo === "baixa" && (!jogo.tronoGelado ||
        (this.janela.autorDaBaixa === jogadorId && !this.janela.jogadas.includes("Pilhagem"))) &&
        !jogo.saoAliados(alvo.jogadorId, jogadorId)) incluir("Pilhagem", [alvo]);
    if (!passouBaixa && tipo === "antes-baixa" && !jogo.saoAliados(alvo, jogadorId) && !jogo.batalhaAtual.baixaEscolhidaPorCarta) {
      if (!jogo.tronoGelado) incluir("Mira Certeira", jogo.alvosDaBaixa(alvo));
      else if (this.janela.autorDaBaixa === jogadorId && !this.janela.jogadas.includes("Mira Certeira")) {
        const original = jogo.batalhaAtual.baixaIndicada;
        const fila = jogo.batalhaAtual.ataques.find(a => a.jogadorId === alvo)?.filaDeBaixas || [];
        incluir("Mira Certeira", jogo.alvosDaBaixa(alvo).filter(u => u !== original &&
          fila.filter(id => id === u.id).length < (u.heroi ? u.vida - u.ferimentos : 1)));
      }
    }
    const h = proprias.find(u => u.heroi);
    if (h && !this.silenciadas.has(h.id) && !this.pendente) {
      const reserva = this.sifoes.get(jogadorId);
      const sifao = reserva?.usada ? null : reserva?.carta;
      const mana = mao.reduce((n, c) => n + TD.Experiencia.mana(c), TD.Experiencia.mana(sifao));
      const poderes = TD.Herois.poderes[jogo.herois.get(jogadorId)] || [];
      const ritual = poderes.find(p => p.etapa === "pagamento" && h.nivel >= p.nivel &&
        !this.poderesUsados.has(h.id + p.nome));
      const sacrificios = ritual ? proprias.filter(u => !u.heroi) : [];
      for (const poder of poderes) {
        if (poder.etapa !== tipo || h.nivel < (poder.nivel || 1) || (poder.custo > mana && !sacrificios.length) ||
            this.poderesUsados.has(h.id + poder.nome)) continue;
        if ((tipo === "inicio" && !poder.avatar && !poder.metamorfose) || (poder.fenix && h.fenix)) continue;
        if (poder.besouro && h.besouros >= 3) continue;
        const alvos = poder.ressurreicao ? this.alvosRessurreicao(jogadorId)
          : poder.avatar || poder.metamorfose || poder.tranquilidade ? [{ id: h.id, texto: h.nome }]
          : poder.natureza ? this.florestasDaBatalha().length ? [{ id: h.id, texto: h.nome }] : []
          : poder.sombra ? inimigas.map(u => ({ id: u.id, unidade: u, texto: u.nome || jogo.rotuloDaTropa(u) }))
          : poder.banimento ? inimigas.filter(u => !this.banidas.has(u.id))
          .map(u => ({ id: u.id, unidade: u, texto: jogo.rotuloDaTropa(u) }))
          : poder.gafanhotos || poder.vodu || poder.escudo || poder.gelo || poder.flechas ? [{ id: h.id, texto: h.nome }]
          : poder.martelo ? [{ id: h.id, texto: "Ataque extra · Força " + h.forca }]
          : poder.movimento ? this.destinosDoVento(h, unidades)
          : poder.area ? this.alvosDeArea(poder, h, unidades)
          : poder.invocacao ? [{ id: h.id, texto: h.nome }]
          : tipo === "rodada" ? inimigas.filter(u => (poder.sono || !u.heroi) && !this.silenciadas.has(u.id))
          .map(u => ({ id: u.id, unidade: u, texto: jogo.rotuloDaTropa(u) }))
          : this.alvosDeCura(unidades).filter(a => jogo.saoAliados(h.jogadorId, a.jogadorId));
        if (alvos.length) opcoes.push({ ...poder, heroi: h, alvos, sifao, ritual, sacrificios });
      }
    }
    return opcoes;
  }

  alvosRessurreicao(id) {
    const jogo = this.estado, b = jogo.batalhaAtual;
    const vagas = 3 - jogo.unidadesDeCombate.filter(u => !u.heroi && u.territorioId === b.campoId &&
      jogo.saoAliados(id, u.jogadorId)).length;
    if (vagas <= 0) return [];
    const mortas = [...new Set(b.registroDeBaixas.map(r => r.unidade))].filter(u =>
      u.jogadorId === id && !u.heroi && !u.invocador && !u.armado && !b.invocadas.includes(u) &&
      !jogo[u.tipo].some(v => v.id === u.id));
    const grupos = mortas.map(u => [u]);
    if (vagas >= 2) mortas.forEach((u, i) => {
      for (const outra of mortas.slice(i + 1)) grupos.push([u, outra]);
    });
    return grupos.reverse().map(tropas => ({
      id: tropas.map(u => u.id).join("+"), tropas,
      texto: tropas.map(u => jogo.rotuloDaTropa(u) + " " + u.numero).join(" + ")
    }));
  }

  florestasDaBatalha() {
    const jogo = this.estado, campo = jogo.batalhaAtual.campoId;
    return [campo, ...TD.Combate.flancos(jogo.tabuleiro, campo)].filter(id =>
      jogo.tabuleiro.obter(id).tipo === "floresta" && jogo.exaustaoPorTerritorio.get(id) !== "total" &&
      jogo.reservasNaturais?.get(id) !== 0);
  }

  destinosDoVento(h, unidades) {
    const jogo = this.estado, campo = jogo.batalhaAtual.campoId;
    const flancos = TD.Combate.flancos(jogo.tabuleiro, campo);
    const abandona = h.territorioId === campo && !unidades.some(u => u !== h &&
      u.territorioId === campo && jogo.saoAliados(u.jogadorId, h.jogadorId));
    return TD.Movimento.destinosDaInfantaria(jogo.tabuleiro, h).map(({ territorio }) => {
      const id = territorio.id;
      const sai = id !== campo && !flancos.includes(id);
      const perigo = jogo.criaturas.has(id) || jogo.unidadesDeCombate.some(u =>
        u.territorioId === id && !jogo.saoAliados(u.jogadorId, h.jogadorId));
      const efeito = abandona ? "Ceder o campo" : sai ? "Sair da batalha" : id === campo ? "Entrar no campo" : "Flanco";
      return { id, territorio, retirada: (sai || abandona) && !perigo,
        texto: efeito + (perigo ? " · Inimigo" : "") };
    });
  }

  atacarCasa(poder) {
    const h = poder.heroi;
    const fichas = this.estado.participantesDaBatalha().filter(u =>
      u.territorioId === h.territorioId && !this.estado.saoAliados(h.jogadorId, u.jogadorId));
    if (fichas.length) {
      return this.estado.resolverPoderDeArea(poder, { fichas, territorio: h.territorioId }) ||
        this.estado.batalhaAtual.encerrada;
    }
  }

  alvosDeArea(poder, h, unidades) {
    const jogo = this.estado;
    const campo = jogo.batalhaAtual.campoId;
    if (poder.area === "estrelas") {
      const fichas = unidades.filter(u => !jogo.saoAliados(u.jogadorId, h.jogadorId));
      return fichas.length ? [{ id: campo, fichas, amigos: 0, inimigos: fichas.length }] : [];
    }
    if (poder.area === "corrente") {
      return unidades.filter(u => !jogo.saoAliados(u.jogadorId, h.jogadorId))
        .map(u => ({ id: u.id, territorio: u.territorioId, unidade: u, amigos: 0, inimigos: 1 }));
    }
    if (poder.area === "terrestre") {
      return unidades.filter(u => !u.heroi && u.tipo !== "voadora" && !jogo.saoAliados(u.jogadorId, h.jogadorId))
        .map(u => ({ id: u.id, territorio: u.territorioId, fichas: [u], amigos: 0, inimigos: 1,
          texto: jogo.rotuloDaTropa(u) + (u.numero ? " #" + u.numero : "") }));
    }
    const locais = poder.area === "inimigos" ? [h.territorioId]
      : [campo, ...TD.Combate.flancos(jogo.tabuleiro, campo)];
    const aliado = u => jogo.saoAliados(u.jogadorId, h.jogadorId);
    return locais.flatMap(id => {
      const fichas = unidades.filter(u => u.territorioId === id &&
        (!poder.excluirConjurador || u !== h) && (poder.area !== "inimigos" || !aliado(u)));
      const operarios = poder.decomposicao ? jogo.operariosNoTabuleiro.filter(o => o.territorioId === id) : [];
      if (!fichas.length && !operarios.length) return [];
      const amigos = fichas.filter(aliado).length;
      const inimigos = fichas.length - amigos;
      const texto = `${id === campo ? "Campo" : "Flanco"} · ${inimigos} inim. · ${amigos} aliad.`;
      return [{ id, texto, fichas, amigos, inimigos, operarios }];
    });
  }

  alvosDeCura(unidades) {
    const jogo = this.estado;
    const alvos = jogo.batalhaAtual.ataques.filter(a => a.jogadorId &&
      a.baixasSofridas > a.baixasEvitadas + (this.baixasEvitadas.get(a.jogadorId) || 0) &&
      jogo.alvosDaBaixa(a.jogadorId).length).map(a => ({
        id: "baixa-" + a.jogadorId, jogadorId: a.jogadorId,
        texto: "Evitar 1 baixa · " + TD.CONFIG.faccoes[this._jogador(a.jogadorId).faccao].nome
      }));
    for (const h of unidades.filter(u => u.heroi && u.ferimentos > 0)) {
      alvos.push({ id: h.id, jogadorId: h.jogadorId, unidade: h, texto: "Curar 1 ferimento · " + h.nome });
    }
    return alvos;
  }

  ativarPoder(id, nome, alvoId, indices, automatico = false, sacrificio = null, dadoCura = null) {
    const poder = this.opcoes(id).find(o => o.heroi && o.nome === nome);
    let alvo;
    if (poder?.area === "corrente") {
      const casas = new Set(poder.alvos.map(a => a.territorio));
      if (!Array.isArray(alvoId) || alvoId.length !== casas.size) return false;
      const fichas = [];
      for (const escolhido of alvoId) {
        const a = poder.alvos.find(a => a.id === escolhido);
        if (!a || !casas.delete(a.territorio)) return false;
        fichas.push(a.unidade);
      }
      alvo = { fichas };
    } else alvo = poder?.alvos.find(a => a.id === alvoId);
    if (!alvo) return false;
    if (sacrificio != null) {
      const unidade = poder.sacrificios.find(u => u.id === sacrificio);
      if (!unidade || !Array.isArray(indices) || indices.length || poder.custo > poder.ritual.desconto) return false;
      if (alvo.fichas) {
        alvo.fichas = alvo.fichas.filter(u => u !== unidade);
        if (!alvo.fichas.length && !alvo.operarios?.length) return false;
      }
      this.avisarMagia(id, poder.ritual.nome, "Uma tropa foi sacrificada", unidade.id);
      this.poderesUsados.add(poder.heroi.id + poder.ritual.nome);
      this.estado._registrarBaixaDaBatalha(unidade);
    } else if (poder.movimento || poder.custo === 0) {
      if (indices?.length) return false;
    } else {
      const b = this.estado.experiencia.get(id);
      // A última opção é a carta reservada. Ela nunca entra na mão do Mago.
      if (poder.sifao && Array.isArray(indices) && indices.includes(b.mao.length)) {
        if (new Set(indices).size !== indices.length) return false;
        const proprias = indices.filter(i => i !== b.mao.length);
        const falta = poder.custo - TD.Experiencia.mana(poder.sifao);
        if (falta > 0 ? !TD.Experiencia.pagarMana(b, proprias, falta) : proprias.length) return false;
        this.sifoes.get(id).usada = true;
      } else if (!TD.Experiencia.pagarMana(b, indices, poder.custo)) return false;
    }
    this.poderesUsados.add(poder.heroi.id + nome);
    const [responde, ...proximos] = this._respostas(id, true);
    if (responde !== undefined) {
      this.pendente = { jogadorId: id, nome, alvo, responde, proximos, poder,
        executar: () => this._executarPoder(id, nome, alvoId, poder, alvo, false, dadoCura) };
      this._reagirIA();
      return true;
    }
    return this._executarPoder(id, nome, alvoId, poder, alvo, automatico, dadoCura);
  }

  _executarPoder(id, nome, alvoId, poder, alvo, automatico, dadoCura) {
    this.avisarMagia(id, nome, poder.zumbis ? "Um Zumbi no campo e em cada flanco" : poder.natureza ? "Dois entes por floresta disponível" : poder.invocacao
      ? `Invocação · ${poder.invocacao.dados} dados de força ${poder.invocacao.forca}`
      : poder.sono ? alvo.texto + " dorme nesta rodada e não pode atacar nem usar habilidades."
      : nome === "Hex" ? "Uma tropa não ataca nesta rodada"
      : poder.heroi.nome, alvoId, undefined, poder);
    if (poder.martelo) {
      this.janela = null;
      this.estado.atacarComMartelo(poder.heroi);
      return true;
    }
    if (poder.tranquilidade) {
      this.tranquilidade.set(id, 3);
    } else if (poder.metamorfose) {
      const h = poder.heroi;
      h.metamorfose = true;
      h.tipo = "distancia";
      h.vida++;
      h.forca++;
    } else if (poder.avatar) {
      const h = poder.heroi;
      h.avatar = true;
      h.forca++;
      h.vida += 2;
    } else if (poder.ressurreicao) {
      for (const u of alvo.tropas) {
        u.territorioId = this.estado.batalhaAtual.campoId;
        this.estado[u.tipo].push(u);
      }
    } else if (poder.gafanhotos) {
      this.gafanhotos.set(poder.heroi, { poder });
    } else if (poder.zumbis) {
      const b = this.estado.batalhaAtual;
      for (const territorioId of [b.campoId, ...TD.Combate.flancos(this.estado.tabuleiro, b.campoId)]) {
        b.temporarias.push({ ...poder.invocacao, id: "zumbi-" + poder.heroi.id + "-" + territorioId,
          invocador: poder.heroi.id, jogadorId: id, territorioId });
      }
    } else if (poder.sombra) {
      this.sombras.set(alvo.unidade, { poder: { nome, heroi: poder.heroi, sombra: true } });
    } else if (poder.natureza) {
      for (const territorioId of this.florestasDaBatalha()) {
        for (let i = 0; i < 2; i++) this.estado.batalhaAtual.temporarias.push({
          ...poder.invocacao, nome: "Ente", id: "ente-" + poder.heroi.id + "-" + territorioId + "-" + i,
          invocador: poder.heroi.id, jogadorId: id, territorioId
        });
      }
    } else if (poder.banimento) {
      this.banidas.add(alvo.id);
    } else if (poder.vodu) {
      this.vodu.add(id);
    } else if (poder.escudo) {
      this.escudos.add(poder.heroi.id);
    } else if (poder.gelo) {
      for (const adversario of this.estado.batalhaAtual.ids) {
        if (!this.estado.saoAliados(id, adversario)) this.gelo.add(adversario);
      }
    } else if (poder.flechas) {
      this.flechas.add(poder.heroi.id);
    } else if (poder.movimento) {
      poder.heroi.territorioId = alvo.id;
      if (this.estado._encerrarBatalhaSemConfronto(nome)) return true;
    } else if (poder.area) {
      if (this.estado.resolverPoderDeArea(poder, alvo) || !this.janela) return true;
    } else if (poder.besouro) {
      const h = poder.heroi;
      h.besouros = (h.besouros || 0) + 1;
      this.estado.adicionarBesouro(h);
    } else if (poder.invocacao) {
      const h = poder.heroi;
      if (poder.fenix) h.fenix = true;
      if (poder.vinganca) this.vinganca = poder;
      this.estado.batalhaAtual.temporarias.push({
        ...poder.invocacao, fenix: poder.fenix, id: "inv-" + h.id, invocador: h.id,
        jogadorId: id, territorioId: h.territorioId
      });
      if (poder.inferno && (this.atacarCasa(poder) || !this.janela)) return true;
    } else if (poder.etapa === "rodada") {
      this.silenciadas.set(alvo.id, nome);
    } else if (alvo.unidade) {
      alvo.unidade.ferimentos--;
    } else {
      // O dado escolhido só determina onde mostrar a baixa evitada.
      const inimigos = this.estado.batalhaAtual.ataques.filter(a => !this.estado.saoAliados(a.jogadorId, alvo.jogadorId) && a.baixas);
      const origem = inimigos.find(a => a.jogadorId === dadoCura?.origem) || inimigos[0];
      if (origem) (origem.curasNosDados ??= []).push({ nome, indice: dadoCura?.indice });
      this.baixasEvitadas.set(alvo.jogadorId, (this.baixasEvitadas.get(alvo.jogadorId) || 0) + 1);
    }
    this._mudarVez(false);
    if (!automatico && poder.etapa === "rodada" && !poder.area) {
      const entrada = {};
      this.estado.eventos.emit("combate:animar-poder", entrada);
      if (entrada.espera) {
        entrada.espera.then(() => {
          if (this.estado.batalhaAtual?.cartas !== this) return;
          this._processar();
          this.estado.eventos.emit("combate:mudou");
        });
        return true;
      }
    }
    if (!automatico) this._processar();
    return true;
  }

  jogar(jogadorId, nome, alvoId) {
    if (this.pendente) return false;
    const carta = this.opcoes(jogadorId).find(opcao => !opcao.heroi && opcao.nome === nome);
    if (!carta) return false;
    const indice = carta.alvos.findIndex(alvo => String(alvo?.id ?? alvo ?? "") === String(alvoId ?? ""));
    if (indice < 0) return false;
    this._jogar(jogadorId, nome, carta.alvos[indice]);
    this._processar();
    return true;
  }

  passar(jogadorId, resolverBaixas = false) {
    if (this.pendente || this.janela?.vez !== jogadorId || ["mao-inicial", "visao"].includes(this.janela.tipo)) return false;
    if (resolverBaixas && this.proximaCartaDeBaixa(jogadorId)) this.passesDeBaixa.add(jogadorId);
    const chave = this._chaveDaBaixa(jogadorId);
    if (chave) this.passesDeBaixa.add(chave);
    this._mudarVez(true);
    this._processar();
    return true;
  }

  _respostas(autor, poder = false) {
    const jogo = this.estado;
    return this.janela.ordem.filter(id => {
      const mao = jogo.experiencia.get(id).mao;
      return !jogo.saoAliados(id, autor) && (mao.includes("Escudo Antimagia") || mao.includes("Expurgar") || mao.includes("Abolir Magia") ||
        (mao.includes("Dispersar Magia") && ((!poder && this._jogador(id).ehHumano) || jogo.tronoGelado))) &&
        jogo.participantesDaBatalha().some(u => u.jogadorId === id);
    });
  }

  get resposta() {
    const mao = this.estado.experiencia.get(this.pendente?.responde)?.mao || [];
    if (mao.includes("Escudo Antimagia")) return "Escudo Antimagia";
    if (mao.includes("Abolir Magia")) return "Abolir Magia";
    return mao.includes("Expurgar") ? "Expurgar" : "Dispersar Magia";
  }

  _reagirIA() {
    if (!this._jogador(this.pendente.responde).ehHumano) this.responder(this.pendente.responde, true);
  }

  responder(jogadorId, dispersar) {
    if (this.pendente?.responde !== jogadorId) return false;
    const resposta = this.resposta;
    if (dispersar && !TD.Experiencia.descartar(this.estado.experiencia.get(jogadorId), resposta)) return false;
    if (dispersar) this.estado.eventos.emit("carta:jogada", { jogadorId, nome: resposta, anulada: this.pendente.nome, autorAnulada: this.pendente.jogadorId });
    if (!dispersar && this.pendente.proximos?.length) {
      this.pendente.responde = this.pendente.proximos.shift();
      this._reagirIA();
      return true;
    }
    if (this.pendente.executar && !dispersar) {
      const { executar } = this.pendente;
      this.pendente = null;
      return executar();
    }
    this._resolver(dispersar, resposta);
    this._processar();
    return true;
  }

  _processar() {
    while (this.janela && !this.pendente && !this.estado.batalhaAtual.esperaTauren) {
      if (this.janela.passes === this.janela.ordem.length) {
        const { continuar } = this.janela;
        this.janela = null;
        continuar();
        return;
      }
      const jogador = this._jogador(this.janela.vez);
      const opcoes = this.opcoes(jogador.id);
      if (jogador.ehHumano && opcoes.length) return;
      // A IA evita fogo amigo e prioriza o local com mais inimigos.
      const seguro = a => !a.amigos && a.inimigos > 0 &&
        !a.operarios?.some(o => this.estado.saoAliados(o.jogadorId, jogador.id));
      const poder = opcoes.find(o => o.area && o.alvos.some(seguro)) || opcoes.find(o => o.heroi && !o.area);
      if (poder && !jogador.ehHumano) {
        const alvo = poder.area === "corrente"
          ? { id: [...new Map(poder.alvos.map(a => [a.territorio, a.id])).values()] }
          : poder.movimento ? poder.alvos.find(a => a.retirada && poder.heroi.ferimentos >= poder.heroi.vida - 1)
          : poder.area ? poder.alvos.filter(seguro).sort((a,b) => b.inimigos - a.inimigos)[0]
          : poder.alvos.find(a => poder.avatar || poder.metamorfose || poder.ressurreicao || poder.martelo || poder.etapa === "rodada" || this.estado.saoAliados(a.jogadorId, jogador.id));
        const mao = this.estado.experiencia.get(jogador.id).mao;
        const indices = mao.map((c, i) => i).filter(i => TD.Experiencia.mana(mao[i]) && mao[i] !== TD.Experiencia.cartaDeVitoria)
          .sort((a,b) => TD.Experiencia.mana(mao[a]) - TD.Experiencia.mana(mao[b]));
        const unico = indices.find(i => TD.Experiencia.mana(mao[i]) >= poder.custo);
        const pagar = [];
        let restante = poder.custo;
        if (poder.sifao) {
          pagar.push(mao.length);
          restante -= TD.Experiencia.mana(poder.sifao);
        }
        for (const i of unico == null ? indices : [unico]) {
          if (restante <= 0) break;
          pagar.push(i);
          restante -= TD.Experiencia.mana(mao[i]);
        }
        // A IA só sacrifica se faltar mana e houver outra tropa no campo central.
        const oferta = restante > 0 && poder.sacrificios.find(u =>
          u.territorioId !== this.estado.batalhaAtual.campoId || poder.heroi.territorioId === u.territorioId);
        if (alvo && this.ativarPoder(jogador.id, poder.nome, alvo.id, oferta ? [] : pagar, true, oferta?.id)) continue;
      }
      const acao = TD.IA.escolherCartaDeBatalha(this.estado, jogador, opcoes.filter(o => !o.heroi), this.janela);
      if (acao) this._jogar(jogador.id, acao.nome, acao.alvo);
      else this._mudarVez(true);
    }
  }

  _jogar(jogadorId, nome, alvo) {
    const jogo = this.estado;
    const [responde, ...proximos] = this._respostas(jogadorId);
    TD.Experiencia.descartar(jogo.experiencia.get(jogadorId), nome);
    this.janela.jogadas.push(nome);
    this.pendente = { jogadorId, nome, alvo, responde, proximos };
    jogo.eventos.emit("carta:jogada", { jogadorId, nome });
    if (responde === undefined) this._resolver(false);
    else this._reagirIA();
  }

  _resolver(cancelada, resposta) {
    const { jogadorId, nome, alvo } = this.pendente;
    this.pendente = null;
    const janela = this.janela;
    const jogada = { jogadorId, nome, alvo, cancelada, resposta, rodada: this.rodada };
    this.historico.push(jogada);
    this.avisarAcao(jogadorId, nome, cancelada ? "Anulada por " + resposta : "Carta usada", true);
    if (!cancelada) {
      const ganhos = this._aplicar(jogadorId, nome, alvo);
      if (ganhos) jogada.ganhos = ganhos;
    }
    if (this.janela && this.janela === janela && !this.estado.batalhaAtual.esperaTauren) this._mudarVez(false);
  }

  _aplicar(jogadorId, nome, alvo) {
    switch (nome) {
      case "Polimorfo":
        // As fichas da criatura compartilham um único id na batalha.
        if (alvo.jogadorId === 0) {
          this.fichasTransformadas++;
          const contagem = this.transformadasPorCriatura;
          contagem.set(alvo.id, (contagem.get(alvo.id) || 0) + 1);
        }
        this.bloqueadas.add(alvo.id);
        break;
      case "Devorar":
        this.devoradas.set(alvo.id, { unidade: alvo, jogadorId });
        this.estado._encerrarBatalhaSemConfronto("Devorar");
        break;
      case "Escudo Elétrico": {
        const fichas = this.estado.participantesDaBatalha().filter(u => u.territorioId === alvo.territorioId &&
          !this.estado.saoAliados(jogadorId, u.jogadorId));
        this.estado.resolverPoderDeArea({ nome, heroi: alvo, acerto: 1, area: "inimigos" },
          { fichas, territorio: alvo.territorioId });
        break;
      }
      case "Ciclone": this.ciclones.set(alvo.id, (this.ciclones.get(alvo.id) || 0) + 1); break;
      case "Rugido":
      case "Tambores de Guerra": this.tambores.set(jogadorId, nome); break;
      case "Força Berserker": this.furia.add(jogadorId); break;
      case "Nuvem de Doença": {
        const fichas = this.estado.participantesDaBatalha().filter(u => !this.estado.saoAliados(jogadorId, u.jogadorId));
        this.estado.resolverPoderDeArea({ nome, heroi: { jogadorId }, acerto: 1, area: "estrelas" },
          { fichas, territorio: this.estado.batalhaAtual.campoId });
        break;
      }
      case "Possessão": this.estado.possuirUnidade(jogadorId, alvo); break;
      case "Frenesi Profano": this.frenesi.add(jogadorId); break;
      case "Teia Funesta":
      case "Prender":
        if (this.estado.tronoGelado) this.enredados.add(alvo);
        this.presas.add(alvo);
        break;
      case "Lanças Envenenadas": this.rerrolagens.add(jogadorId); break;
      case "Nuvem": this.nuvem = true; break;
      case "Martelos da Tempestade": this.martelos.add(jogadorId); break;
      case "Fogo Interior": {
        const rival = alvo ?? this.estado.participantesDaBatalha()
          .find(u => !this.estado.saoAliados(jogadorId, u.jogadorId))?.jogadorId;
        for (const mapa of [this.fogoInterior, this.fogoDaEtapa]) {
          mapa.set(jogadorId, (mapa.get(jogadorId) || 0) + 1);
          if (rival != null) mapa.set(rival, (mapa.get(rival) || 0) - 1);
        }
        break;
      }
      case "Brasa Arcana": this.brasas.set(jogadorId, (this.brasas.get(jogadorId) || 0) + 1); break;
      case "Gume Lunar": this.estado.rolarGumeLunar(jogadorId); break;
      case "Mira Certeira": this.estado.batalhaAtual.baixaEscolhidaPorCarta = alvo; break;
      case "Maldição":
      case "Defender": {
        const { ataques, rolarDadoDaEtapa } = this.estado.batalhaAtual;
        const ataque = ataques.find(a => a.jogadorId === jogadorId);
        const anteriores = this.baixasEvitadas.get(jogadorId) || 0;
        const restantes = ataque.baixasSofridas - ataque.baixasEvitadas - anteriores;
        const defesa = TD.Combate.atacar(Array(ataque.acertosRecebidos), 2, rolarDadoDaEtapa);
        const evitadas = Math.min(restantes, defesa.acertos);
        ataque.defender = (ataque.defender || 0) + evitadas;
        this.baixasEvitadas.set(jogadorId, anteriores + evitadas);
        this.estado.eventos.emit("combate:selo", { nome, jogadorId, dados: defesa.dados, evitadas, ataques });
        return { dados: defesa.dados, baixasEvitadas: evitadas };
      }
      case "Selo Funesto": {
        const { ataques, rolarDadoDaEtapa } = this.estado.batalhaAtual;
        const acertos = ataques.filter(a => !this.estado.saoAliados(a.jogadorId, jogadorId))
          .reduce((total, ataque) => total + ataque.acertos, 0);
        const defesa = TD.Combate.atacar(Array(acertos), 3, rolarDadoDaEtapa);
        ataques.find(a => a.jogadorId === jogadorId).seloFunesto = true;
        this.baixasEvitadas.set(jogadorId, (this.baixasEvitadas.get(jogadorId) || 0) + defesa.acertos);
        this.estado.eventos.emit("combate:selo", { jogadorId, dados: defesa.dados, evitadas: defesa.acertos });
        return { dados: defesa.dados, baixasEvitadas: defesa.acertos };
      }
      case "Invisibilidade": {
        if (alvo?.unidade) alvo.unidade.ferimentos--;
        else {
          const id = alvo?.jogadorId ?? jogadorId;
          this.baixasEvitadas.set(id, (this.baixasEvitadas.get(id) || 0) + 1);
        }
        break;
      }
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
    this.estado.eventos.emit("combate:pilhagem", { jogadorId, ganhos });
    return ganhos;
  }

  _mudarVez(passou) {
    this.janela.passes = passou ? this.janela.passes + 1 : 0;
    const { ordem, vez } = this.janela;
    this.janela.vez = ordem[(ordem.indexOf(vez) + 1) % ordem.length];
  }

  _jogador(jogadorId) { return this.estado.jogadores.find(j => j.id === jogadorId); }
};
