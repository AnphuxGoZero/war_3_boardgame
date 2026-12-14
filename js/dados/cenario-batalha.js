/** Preparação exclusiva do modo Batalha. */
window.TD = window.TD || {};

TD.CENARIO_BATALHA = {
  mapa: "dois-jogadores",
  recursos: { madeira: 30, ouro: 30 },
  nivelDistancia: 3,
  anexos: [
    { tipo: "infantaria", numero: 2 },
    { tipo: "distancia", numero: 1 },
    { tipo: "distancia", numero: 2 },
    { tipo: "voadora", numero: 1 },
    { tipo: "voadora", numero: 2 }
  ],
  lados: {
    computador: { infantaria: ["T07-1", "T07-3", "T07-4"], distancia: "T07-3", voadora: "T07-4" },
    humano: { infantaria: ["T07-1", "T07-2", "T07-5"], distancia: "T07-2", voadora: "T07-5" }
  },
  testesPorFaccao: {
    "mortos-vivos": { distanciaNoMaximo: true, voadoraNoMaximo: true, cartasExclusivas: true },
    elfos: { distanciaNoMaximo: true, voadoraNoMaximo: true, cartasExclusivas: true, tresTropasDistancia: true }
  }
};
