/** Preparação, reserva e treino de operários (Manual.pdf, pp. 3–6). */
window.TD = window.TD || {};

TD.Operarios = {
  custoEmOuro: 1,
  limitePorJogador: 8,

  criar(jogadorId, numero, territorioId) {
    return { id: `O${jogadorId}-${numero}`, jogadorId, numero, territorioId, moveu: false };
  },

  criarIniciais(tabuleiro, jogadores) {
    const operarios = [];
    for (const jogador of jogadores) {
      const cidade = [...tabuleiro.cidades.values()].find(c => c.faccao === jogador.faccao);
      if (!cidade) continue;
      for (let numero = 1; numero <= 3; numero++) {
        operarios.push(this.criar(jogador.id, numero, cidade.territorio));
      }
    }
    return operarios;
  }
};
