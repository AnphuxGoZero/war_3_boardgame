/** Pontos de vitória do cenário principal (Manual.pdf, pp. 2, 7 e 9). */
window.TD = window.TD || {};

TD.Pontuacao = {
  meta: 15,
  pontosCidade: 3,

  valorDoTerritorio(territorio, objetivos) {
    if (territorio.tipo === "cidade") return this.pontosCidade;
    return territorio.tipo === "objetivo" ? objetivos[territorio.id] ?? 0 : 0;
  }
};
