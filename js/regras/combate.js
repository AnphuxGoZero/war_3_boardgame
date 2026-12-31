/** Campo de batalha, flancos e ataques (Manual.pdf, pp. 7–9 e 12). */
window.TD = window.TD || {};

TD.Combate = {
  // Fotos 1–3, ordem de leitura. Agrupamento por nível a confirmar pelos versos.
  pilhasDeCriaturas() {
    const i = "infantaria", d = "distancia", v = "voadora";
    const foto = (numero, fichas) => fichas.map(([tipo, forca, dados, x, y, simbolo]) =>
      ({ tipo, forca, dados, foto: numero, x, y, simbolo: simbolo || null }));
    return {
      1: [...foto(1, [
        [i,3,2,163,327], [i,2,2,441,319], [d,3,2,732,311], [d,2,1,1016,319],
        [d,4,1,153,599,"vermelho"], [i,3,3,447,604], [d,3,2,738,599], [i,2,3,1030,600]
      ]), ...foto(2, [
        [i,2,2,163,336], [d,2,2,433,328], [v,2,1,729,320], [i,2,3,1018,311],
        [i,3,2,162,619], [d,2,2,444,622], [i,3,2,742,616], [i,2,1,1033,606]
      ])],
      2: foto(3, [
        [i,4,3,154,310,"branco"], [d,3,3,443,306,"branco"], [i,4,4,741,309,"branco"], [v,5,4,1037,303,"branco"],
        [d,4,4,155,592,"branco"], [d,5,2,444,595], [i,4,4,755,598], [i,3,2,1041,600]
      ])
    };
  },

  sortearCriaturas(objetivos, pilhas = this.pilhasDeCriaturas()) {
    const criaturas = new Map();
    for (const pontos of [1, 2]) {
      const casas = Object.keys(objetivos).filter(id => objetivos[id] === pontos);
      const fichas = [...pilhas[pontos]];
      if (fichas.length < casas.length) throw new Error("Faltam fichas de criaturas.");
      for (const territorioId of casas) {
        const [perfil] = fichas.splice(Math.floor(Math.random() * fichas.length), 1);
        criaturas.set(territorioId, { ...perfil, id: "N-" + territorioId, jogadorId: 0, territorioId,
          pontos, revelada: false, maxDados: perfil.dados });
      }
    }
    return criaturas;
  },

  custoEvolucao: { ouro: 2, madeira: 2 },
  ordemDosAtaques: ["distancia", "voadora", "infantaria"],

  nomeDaUnidade(tipo) {
    return { distancia: "Unidade à distância", voadora: "Unidade voadora" }[tipo] || "Unidade corpo a corpo";
  },

  campos(unidades, atacanteId) {
    const inimigos = new Set(unidades.filter(u => u.jogadorId !== atacanteId).map(u => u.territorioId));
    return [...new Set(unidades.filter(u => u.jogadorId === atacanteId && inimigos.has(u.territorioId))
      .map(u => u.territorioId))];
  },

  flancos(tabuleiro, campoId) {
    return tabuleiro.obter(campoId).vizinhos.map(v => v.id);
  },

  participantes(tabuleiro, unidades, campoId) {
    const locais = new Set([campoId, ...this.flancos(tabuleiro, campoId)]);
    return unidades.filter(u => locais.has(u.territorioId) &&
      (u.tipo === "voadora" || !tabuleiro.temMuralha(u.territorioId, campoId)));
  },

  rolarDado() { return Math.floor(Math.random() * 6) + 1; },

  baixasPorDado(valor, forca, ataqueDeArea = false, reducao = 0) {
    if (valor - reducao > forca) return 0;
    return ataqueDeArea && valor === 1 ? 2 : 1;
  },

  atacar(unidades, forca, rolarDado, ataqueDeArea = false, dadoExtra = false, rerrolarErros = false, reducao = 0) {
    if (!Number.isInteger(forca) || forca < 0 || forca > 6) {
      throw new RangeError("Defina a Força da classe antes de resolver o combate.");
    }
    const validarDado = () => {
      const valor = rolarDado();
      if (!Number.isInteger(valor) || valor < 1 || valor > 6) throw new RangeError("Dado de combate inválido.");
      return valor;
    };
    const dadosIniciais = Array.from({ length: unidades.length + Number(dadoExtra) }, validarDado);
    const dados = rerrolarErros ? dadosIniciais.map(valor => valor - reducao > forca ? validarDado() : valor) : dadosIniciais;
    const acertos = dados.filter(valor => valor - reducao <= forca).length;
    const baixas = dados.reduce((total, valor) => total + this.baixasPorDado(valor, forca, ataqueDeArea, reducao), 0);
    return { dados, acertos, baixas, ...(rerrolarErros ? { dadosIniciais } : {}) };
  }
};
