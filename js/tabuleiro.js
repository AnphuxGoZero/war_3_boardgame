/**
 * tabuleiro.js — Modelo de dados do tabuleiro (não desenha nada).
 * Monta os territórios a partir de um mapa (js/mapas) e dos moldes de peça
 * (js/dados/pecas.js), e liga as conexões (js/conexoes.js).
 */
window.TD = window.TD || {};

/** Um território (hexágono) do tabuleiro. Novos campos (unidades, dono...) entram aqui. */
TD.Territorio = class Territorio {
  constructor({ id, q, r, tipo, peca, indiceNaPeca }) {
    this.id = id;
    this.q = q;
    this.r = r;
    this.s = -q - r;
    this.tipo = tipo;                // chave de TD.TERRENOS
    this.peca = peca;                // número da peça a que pertence
    this.indiceNaPeca = indiceNaPeca;
    this.cidade = null;              // id da cidade, se for Território de Cidade
    this.vizinhos = [];              // preenchido por TD.Conexoes.ligar
    this.posicao = null;             // preenchido por Tabuleiro._calcularPosicoes
  }
};

TD.Tabuleiro = class Tabuleiro {
  constructor(mapa) {
    if (!mapa) throw new Error("Mapa não encontrado em TD.MAPAS");
    this.mapa = mapa;
    this.territorios = new Map(); // id → Territorio
    this.pecas = new Map();       // número → { numero, molde, nome, territorios[], faccao }
    this.cidades = new Map();     // id → { id, nome, faccao, territorio }
    this._porPosicao = new Map(); // "q,r" → Territorio

    this._montar();
    for (const [de, para] of mapa.moverMinas || []) {
      const mina = this.obter(de), destino = this.obter(para);
      if (mina?.tipo !== "mina" || destino?.tipo !== "vazio") throw new Error("Posição de mina inválida em " + mapa.id);
      mina.tipo = "vazio";
      destino.tipo = "mina";
    }
    TD.Conexoes.ligar(this, mapa.bloqueios);
    this._calcularPosicoes();
  }

  _montar() {
    for (const p of this.mapa.pecas) {
      const molde = TD.PECAS[p.molde];
      if (!molde) throw new Error(`Molde de peça desconhecido: ${p.molde}`);
      const peca = { numero: p.numero, molde: p.molde, nome: molde.nome, territorios: [], faccao: p.faccao || null };

      molde.territorios.forEach((def, i) => {
        const terreno = TD.TERRENOS[def.tipo];
        if (!terreno) throw new Error(`Tipo de território desconhecido "${def.tipo}" no molde ${p.molde}`);
        const giro = TD.Hex.rotacionar(def.q, def.r, p.rotacao || 0);
        const q = p.origem.q + giro.q;
        const r = p.origem.r + giro.r;
        const chave = TD.Hex.chave(q, r);
        if (this._porPosicao.has(chave)) {
          throw new Error(`Peça ${p.numero} sobrepõe ${this._porPosicao.get(chave).id} em (${q}, ${r})`);
        }
        const t = new TD.Territorio({
          id: `T${String(p.numero).padStart(2, "0")}-${i + 1}`,
          q, r, tipo: def.tipo, peca: p.numero, indiceNaPeca: i + 1
        });

        if (terreno.ehCidade) {
          const c = p.cidade || {};
          const cidade = { id: c.id || `C-${t.id}`, nome: c.nome || "Cidade", faccao: p.faccao || null, territorio: t.id };
          this.cidades.set(cidade.id, cidade);
          t.cidade = cidade.id;
        }

        this.territorios.set(t.id, t);
        this._porPosicao.set(chave, t);
        peca.territorios.push(t.id);
      });
      this.pecas.set(p.numero, peca);
    }
  }

  /** Informações de posição: borda do tabuleiro e distância a cada cidade. */
  _calcularPosicoes() {
    const cidades = [...this.cidades.values()].map(c => ({ c, t: this.territorios.get(c.territorio) }));
    for (const t of this.territorios.values()) {
      const distancias = cidades.map(({ c, t: tc }) => ({ cidade: c.id, faccao: c.faccao, passos: TD.Hex.distancia(t, tc) }));
      const menor = Math.min(...distancias.map(d => d.passos));
      const maisPerto = distancias.filter(d => d.passos === menor);
      t.posicao = {
        borda: t.vizinhos.length < 6,
        distanciasCidades: distancias,
        // Lado da facção cuja cidade está mais perto; empate = centro.
        lado: maisPerto.length === 1 ? maisPerto[0].faccao : null
      };
    }
  }

  obter(id) { return this.territorios.get(id) || null; }

  naPosicao(q, r) { return this._porPosicao.get(TD.Hex.chave(q, r)) || null; }

  temMuralha(a, b) {
    return this.mapa.muralhas?.some(([x,y]) => (x === a && y === b) || (x === b && y === a)) ?? false;
  }

  vizinhos(territorio) { return territorio.vizinhos.map(v => this.territorios.get(v.id)); }

  todos() { return [...this.territorios.values()]; }

  contarPorTipo() {
    const c = {};
    for (const t of this.territorios.values()) c[t.tipo] = (c[t.tipo] || 0) + 1;
    return c;
  }
};
