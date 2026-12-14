/** Construção de edifícios e fortes (Manual.pdf, pp. 6–7). */
window.TD = window.TD || {};

TD.Construcoes = {
  custoEmOuro: 2,
  custoEmMadeira: 2,
  limiteQuarteisAnexos: 2,
  limiteEdificiosDistancia: 3,
  limiteEdificiosVoadora: 3,
  limiteFortes: 2,

  idQuartel(jogadorId, numero = 1) {
    return `Q${jogadorId}-${numero}`;
  },

  idEdificioDistancia(jogadorId, numero) {
    return `E${jogadorId}-${numero}`;
  },

  idEdificioVoadora(jogadorId, numero) {
    return `A${jogadorId}-${numero}`;
  }
};
