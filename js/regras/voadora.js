/** Treino de unidades voadoras (Manual.pdf, pp. 6–7). */
window.TD = window.TD || {};

TD.Voadora = {
  custoEmOuro: 2,
  custoEmMadeira: 2,
  limitePorJogador: 4,

  criar(jogadorId, numero, territorioId) {
    return { id: `V${jogadorId}-${numero}`, tipo: "voadora", jogadorId, numero, territorioId, moveu: false };
  }
};
