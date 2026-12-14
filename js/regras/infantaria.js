/** Preparação, treino e evolução da infantaria (Manual.pdf, pp. 3, 6–7). */
window.TD = window.TD || {};

TD.Infantaria = {
  custoEmOuro: 1,
  custoEmMadeira: 1,
  limitePorJogador: 10,

  criar(jogadorId, numero, territorioId) {
    return { id: `I${jogadorId}-${numero}`, tipo: "infantaria", jogadorId, numero, territorioId, moveu: false };
  },

  criarIniciais(tabuleiro, jogadores) {
    return [...tabuleiro.cidades.values()].flatMap(cidade => {
      const jogador = jogadores.find(j => j.faccao === cidade.faccao);
      if (!jogador) return [];
      const vizinhosVazios = tabuleiro.vizinhos(tabuleiro.obter(cidade.territorio))
        .filter(territorio => territorio.tipo === "vazio")
        .sort((a, b) => a.id.localeCompare(b.id));
      return Array.from({ length: 3 }, (_, i) =>
        this.criar(jogador.id, i + 1, vizinhosVazios[i]?.id ?? cidade.territorio));
    });
  }
};
