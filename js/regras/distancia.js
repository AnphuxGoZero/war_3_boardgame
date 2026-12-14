/** Treino de unidades à distância (Manual.pdf, pp. 2–4 e 6). */
window.TD = window.TD || {};

TD.Distancia = {
  custoEmOuro: 1,
  custoEmMadeira: 2,
  limitePorJogador: 7,

  criar(jogadorId, numero, territorioId) {
    return { id: `D${jogadorId}-${numero}`, tipo: "distancia", jogadorId, numero, territorioId, moveu: false };
  }
};
