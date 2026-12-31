/** Escolhas de movimento e de campo de batalha do jogador controlado pelo computador. */
window.TD = window.TD || {};

TD.MovimentoIA = class MovimentoIA {
  constructor(estado, jogador) {
    this.estado = estado;
    this.jogador = jogador;
    this.tabuleiro = estado.tabuleiro;
    const cidades = [...this.tabuleiro.cidades.values()];
    this.casa = cidades.find(cidade => cidade.faccao === jogador.faccao).territorio;
    this.objetivos = this.tabuleiro.todos().filter(territorio => territorio.tipo === "objetivo");
    const inimigos = estado.jogadoresAtivos.filter(j => !estado.saoAliados(j.id, jogador.id));
    this.cidadesInimigas = cidades.filter(cidade => inimigos.some(j => j.faccao === cidade.faccao)).map(cidade => cidade.territorio);
    if (estado.marcha) {
      this.cidadesInimigas = jogador.id === estado.marcha.id ? [estado.marcha.castelo] : [];
      this.objetivos = [];
    }
    this.distancias = new Map();
  }

  melhorMovimento() {
    this._atualizarPosicoes();
    const rotas = this.estado.rotasTesteOrc?.[this.estado.turno];
    if (rotas) {
      for (const unidade of this.aliadas) {
        if (unidade.jogadorId !== this.jogador.id || unidade.moveu) continue;
        const alvo = rotas[unidade.territorioId];
        if (!alvo) continue;
        const destino = this.estado.destinosDaPeca(unidade).find(d => d.territorio.id === alvo);
        if (destino) return { unidade, destino };
      }
      return null;
    }
    let melhor = null;
    for (const unidade of this.aliadas.filter(u => u.jogadorId === this.jogador.id)) {
      const origem = unidade.territorioId;
      if (origem === this.casa && this._noLocal(this.aliadas, origem).length <= this.guarnicaoAlvo) continue;
      for (const destino of this.estado.destinosDaPeca(unidade)) {
        const nota = this._avaliar(unidade, destino.territorio.id);
        if (nota > (melhor?.nota ?? 0)) melhor = { unidade, destino, nota };
      }
    }
    return melhor;
  }

  escolherCampo(campos) {
    this._atualizarPosicoes();
    if (campos.includes(this.casa)) return this.casa;
    return campos.map(id => ({ id, nota: this._valorDoCampo(id) }))
      .sort((a, b) => b.nota - a.nota)[0]?.id;
  }

  _atualizarPosicoes() {
    const unidades = this.estado.unidadesDeCombate;
    this.aliadas = unidades.filter(u => this.estado.saoAliados(u.jogadorId, this.jogador.id));
    this.inimigas = unidades.filter(u => !this.estado.saoAliados(u.jogadorId, this.jogador.id));
    const ameacas = this.inimigas.filter(u => this._distancia(u.territorioId, this.casa, u.tipo) <=
      (u.tipo === "voadora" ? 2 : 1));
    this.guarnicao = this._noLocal(this.aliadas, this.casa).length;
    this.guarnicaoAlvo = Math.min(3, ameacas.length + 1);
    if (this.estado.bosque || this.estado.marcha?.id === this.jogador.id) this.guarnicaoAlvo = 0;
    this.campos = this.estado.camposDeBatalha();
    this.pontosDosObjetivos = this.objetivos.reduce((pontos, objetivo) =>
      pontos + (this._noLocal(this.aliadas, objetivo.id).length ? this.estado.pontosDoTerritorio(objetivo) : 0), 0);
  }

  _avaliar(unidade, id) {
    const origem = unidade.territorioId;
    const grupo = this._noLocal(this.aliadas, id);
    if (!unidade.heroi && grupo.filter(u => !u.heroi).length >= 3) return -Infinity;

    const oposicao = this._noLocal(this.inimigas, id);
    const apoioInimigo = this._apoio(this.inimigas, id);
    const apoioAliado = this._apoio(this.aliadas.filter(u => u !== unidade), id);
    const vantagem = this._forca([...apoioAliado, unidade]) - this._forca(apoioInimigo);
    const confrontoPorPontos = this.estado.jogadores.length > 2 &&
      (this.objetivos.some(t => t.id === id) || this.cidadesInimigas.includes(id));
    const vantagemMinima = confrontoPorPontos ? -.25 : id === this.casa ? -.12 : .1;
    if (oposicao.length && !grupo.length && vantagem < vantagemMinima) return -Infinity;

    const avanco = this._melhorAvanco(unidade, id);
    const flanco = this._ganhoDeApoio(origem, id);
    const pontosNaOrigem = origem === this.casa ? 0 : this.estado.pontosDoTerritorio(this.tabuleiro.obter(origem));
    const ultimaNaOrigem = this._noLocal(this.aliadas, origem).length === 1;
    const manterControle = ultimaNaOrigem ? pontosNaOrigem * 7 : 0;
    const manterBatalha = ultimaNaOrigem && this.campos.includes(origem) &&
      this._forca(this._apoio(this.aliadas, origem)) >= this._forca(this._apoio(this.inimigas, origem)) ? 10 : 0;
    const risco = Math.max(0, -vantagem) * 4;
    const confrontar = oposicao.length ? Math.min(4, vantagem * 4) : 0;
    if (origem === this.estado.altarDeChamas && id !== origem) return -Infinity;
    return avanco + flanco + confrontar - manterControle - manterBatalha - risco - grupo.length;
  }

  _melhorAvanco(unidade, id) {
    let nota = 0;
    const origem = unidade.territorioId;
    const ganho = alvo => this._distancia(origem, alvo, unidade.tipo) - this._distancia(id, alvo, unidade.tipo);
    if (this.estado.elementos) {
      const casas = this.estado.elementos.casas;
      const controlados = this.estado.elementosControlados(this.jogador.id);
      for (const [nome, local] of Object.entries(casas)) {
        if (controlados.includes(nome)) continue;
        const passos = ganho(local);
        if (passos > 0) nota = Math.max(nota, 18 * passos + (local === id ? 22 : 0));
      }
    }
    if (this.estado.bosque) {
      const {arvore,cidade} = this.tabuleiro.mapa.bosque;
      const invasor = this.estado.bosque.id === this.jogador.id;
      if (origem === arvore || (origem === cidade && (invasor || this.jogador.faccao === "elfos"))) return -100;
      const alvo = !invasor && this.estado.bosque.cerco ? cidade : arvore;
      return ganho(alvo) * 14 + (id === alvo ? 28 : 0) + (invasor && id === cidade ? 30 : 0);
    }
    if (this.estado.marcha) {
      const {locais,castelo,id:dono} = this.estado.marcha;
      const alvos = dono === this.jogador.id ? [castelo] :
        [locais.A,locais.B,locais.C,...this.estado.operarios.filter(o => o.necromante).map(o => o.territorioId)].filter(Boolean);
      if (alvos.includes(origem)) return -100;
      for (const alvo of alvos) if (ganho(alvo)>0) nota = Math.max(nota,12*ganho(alvo)+(id===alvo?30:0));
    }
    if (this.estado.prisioneiros) {
      const local = this.estado.prisioneiros[this.jogador.faccao];
      const alvo = origem === local ? this.casa : local;
      if (local !== this.casa && ganho(alvo) > 0) nota = 30 * ganho(alvo) + (id === alvo ? 40 : 0);
    }
    if (this.estado.dragoes) {
      const { filhote, mae } = this.estado.dragoes;
      const escolta = this.jogador.equipe === "rubra";
      const metas = escolta ? [origem === filhote.territorioId ? mae : filhote] : [filhote, mae];
      for (const d of metas) {
        const passos = ganho(d.territorioId);
        if (passos > 0) nota = Math.max(nota, 15 * passos + (id === d.territorioId ? 20 : 0));
      }
    }
    if (this.guarnicao < this.guarnicaoAlvo && ganho(this.casa) > 0) {
      nota = (this.guarnicaoAlvo > 1 ? 14 : 7) * ganho(this.casa) + (id === this.casa ? 12 : 0);
    }
    for (const objetivo of this.objetivos) {
      if (objetivo.id === this.tabuleiro.mapa.santuario || objetivo.id === this.tabuleiro.mapa.portal) {
        if (unidade.tipo !== "voadora") continue;
        const passos = ganho(objetivo.id);
        if (passos > 0) nota = Math.max(nota, passos * 9 + (id === objetivo.id ? 18 : 0));
        continue;
      }
      const aliadosNoObjetivo = this._noLocal(this.aliadas, objetivo.id).some(u => u !== unidade);
      if (objetivo.id === this.estado.altarDeChamas) {
        const passos = ganho(objetivo.id);
        if (passos > 0) nota = Math.max(nota, passos * 12 + (id === objetivo.id ? 30 : 0));
        continue;
      }
      if (aliadosNoObjetivo && !this._noLocal(this.inimigas, objetivo.id).length) continue;
      const passos = ganho(objetivo.id);
      if (!(passos > 0)) continue;
      const valor = this.estado.pontosDoTerritorio(objetivo);
      nota = Math.max(nota, (3 + valor) * passos + (id === objetivo.id ? 3 * valor : 0));
    }
    for (const cidade of this.cidadesInimigas) {
      if (this._noLocal(this.aliadas, cidade).some(u => u !== unidade) && !this._noLocal(this.inimigas, cidade).length) continue;
      const passos = ganho(cidade);
      if (!(passos > 0)) continue;
      const peso = this.pontosDosObjetivos >= 2 ? 4 : 2;
      nota = Math.max(nota, peso * passos + (id === cidade ? 6 : 0));
    }
    return nota;
  }

  _ganhoDeApoio(origem, destino) {
    let ganho = 0;
    for (const campo of this.campos) {
      const locais = this._campoEFlancos(campo);
      if (locais.has(origem) === locais.has(destino)) continue;
      ganho += locais.has(destino) ? 11 : -13;
    }
    return ganho;
  }

  _valorDoCampo(id) {
    const terreno = this.tabuleiro.obter(id);
    return 2 * this.estado.pontosDoTerritorio(terreno) +
      this._forca(this._apoio(this.aliadas, id)) - this._forca(this._apoio(this.inimigas, id));
  }

  _noLocal(unidades, id) { return unidades.filter(unidade => unidade.territorioId === id); }

  _campoEFlancos(id) {
    return new Set([id, ...this.tabuleiro.vizinhos(this.tabuleiro.obter(id)).map(territorio => territorio.id)]);
  }

  _apoio(unidades, id) {
    return TD.Combate.participantes(this.tabuleiro, unidades, id);
  }

  _forca(unidades) {
    return unidades.reduce((total, unidade) => {
      const perfil = unidade.heroi ? unidade : this.estado.perfilUnidade(unidade.tipo, unidade.jogadorId);
      return total + ((perfil.forca || 0) + Number(Boolean(perfil.ataqueDeArea))) / 6;
    }, 0);
  }

  _distancia(origem, alvo, tipo) {
    const voa = tipo === "voadora";
    const chave = `${alvo}-${voa}`;
    if (!this.distancias.has(chave)) {
      const distancias = new Map([[alvo, 0]]);
      const fila = [this.tabuleiro.obter(alvo)];
      for (const territorio of fila) {
        for (const vizinho of this.tabuleiro.vizinhos(territorio)) {
          if (!voa && this.tabuleiro.temMuralha(territorio.id, vizinho.id)) continue;
          if (distancias.has(vizinho.id) || (!voa && ["montanha", "agua"].includes(vizinho.tipo))) continue;
          distancias.set(vizinho.id, distancias.get(territorio.id) + 1);
          fila.push(vizinho);
        }
      }
      this.distancias.set(chave, distancias);
    }
    return this.distancias.get(chave).get(origem) ?? Infinity;
  }
};
