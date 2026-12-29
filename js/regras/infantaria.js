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
      const base = tabuleiro.obter(cidade.territorio);
      const centro = { q: 0, r: 0 };
      const vizinhosVazios = tabuleiro.vizinhos(base)
        .filter(territorio => territorio.tipo === "vazio")
        .sort((a, b) => a.id.localeCompare(b.id));
      return Array.from({ length: 3 }, (_, i) => {
        const local = (tabuleiro.mapa.altarDeChamas || tabuleiro.mapa.santuario || tabuleiro.mapa.dragoes || tabuleiro.mapa.elementos) ? base : vizinhosVazios[i] ?? base;
        // No duelo, avance a retaguarda uma casa até a floresta ao lado da cidade.
        const recuada = jogadores.length === 2 && TD.Hex.distancia(local, centro) > TD.Hex.distancia(base, centro);
        const floresta = recuada && tabuleiro.vizinhos(local).find(t =>
          t.tipo === "floresta" && TD.Hex.distancia(t, centro) < TD.Hex.distancia(local, centro));
        return this.criar(jogador.id, i + 1, floresta ? floresta.id : local.id);
      });
    });
  }
};
