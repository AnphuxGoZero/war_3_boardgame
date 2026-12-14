/** Campo de batalha, flancos e ataques (Manual.pdf, pp. 7–9 e 12). */
window.TD = window.TD || {};

TD.Combate = {
  custoEvolucao: { ouro: 2, madeira: 2 },
  ordemDosAtaques: ["distancia", "voadora", "infantaria"],

  nomeDaUnidade(tipo) {
    return { distancia: "Unidade à distância", voadora: "Unidade voadora" }[tipo] || "Infantaria";
  },

  campos(unidades, atacanteId) {
    const inimigos = new Set(unidades.filter(u => u.jogadorId !== atacanteId).map(u => u.territorioId));
    return [...new Set(unidades.filter(u => u.jogadorId === atacanteId && inimigos.has(u.territorioId))
      .map(u => u.territorioId))];
  },

  participantes(tabuleiro, unidades, campoId) {
    const campo = tabuleiro.obter(campoId);
    const locais = new Set([campoId, ...campo.vizinhos.map(v => v.id)]);
    return unidades.filter(u => locais.has(u.territorioId));
  },

  rolarDado() { return Math.floor(Math.random() * 6) + 1; },

  baixasPorDado(valor, forca, ataqueDeArea = false, reducao = 0) {
    if (valor - reducao > forca) return 0;
    return ataqueDeArea && valor === 1 ? 2 : 1;
  },

  atacar(unidades, forca, rolarDado, ataqueDeArea = false, dadoExtra = false, rerrolarErros = false, reducao = 0) {
    if (!Number.isInteger(forca) || forca < 1 || forca > 6) {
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
