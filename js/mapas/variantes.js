/** Montagens originais para o Jogo normal de dois jogadores. */
window.TD = window.TD || {};
TD.MAPAS = TD.MAPAS || {};

TD.MAPAS["limiar-de-ambar"] = {
  id: "limiar-de-ambar",
  nome: "Limiar de Âmbar",
  jogadores: 2,
  pecas: [
    { numero: 1, molde: "A", origem: { q: -3, r: 0 }, rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2, molde: "E", origem: { q: -4, r: 2 }, rotacao: 5 },
    { numero: 3, molde: "C", origem: { q: -2, r: 3 }, rotacao: 3 },
    { numero: 4, molde: "CENTRO", origem: { q: 0, r: 0 }, rotacao: 0 },
    { numero: 5, molde: "A", origem: { q: 3, r: 0 }, rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 6, molde: "E", origem: { q: 4, r: -2 }, rotacao: 2 },
    { numero: 7, molde: "C", origem: { q: 2, r: -3 }, rotacao: 0 }
  ]
};

TD.MAPAS["estrada-das-cinzas"] = {
  id: "estrada-das-cinzas",
  nome: "Estrada das Cinzas",
  jogadores: 2,
  pecas: [
    { numero: 1, molde: "A", origem: { q: -6, r: 0 }, rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2, molde: "E", origem: { q: -4, r: 1 }, rotacao: 2 },
    { numero: 3, molde: "C", origem: { q: -2, r: 2 }, rotacao: 4 },
    { numero: 4, molde: "PASSAGEM", origem: { q: 0, r: 0 }, rotacao: 0 },
    { numero: 5, molde: "A", origem: { q: 6, r: 0 }, rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 6, molde: "E", origem: { q: 4, r: -1 }, rotacao: 5 },
    { numero: 7, molde: "C", origem: { q: 2, r: -2 }, rotacao: 1 }
  ]
};

TD.MAPAS["redutos-gemeos"] = {
  id: "redutos-gemeos",
  nome: "Redutos Gêmeos",
  jogadores: 2,
  pecas: [
    { numero: 1, molde: "A", origem: { q: -4, r: 0 }, rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2, molde: "E", origem: { q: -2, r: 0 }, rotacao: 1 },
    { numero: 3, molde: "C", origem: { q: -2, r: 2 }, rotacao: 0 },
    { numero: 4, molde: "RONDA", origem: { q: 0, r: 0 }, rotacao: 0 },
    { numero: 5, molde: "A", origem: { q: 4, r: 0 }, rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 6, molde: "E", origem: { q: 2, r: 0 }, rotacao: 4 },
    { numero: 7, molde: "C", origem: { q: 2, r: -2 }, rotacao: 3 }
  ]
};

TD.MAPAS["coroa-verde"] = {
  id: "coroa-verde",
  nome: "Coroa Verde",
  jogadores: 2,
  pecas: [
    { numero: 1, molde: "A", origem: { q: -5, r: 0 }, rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2, molde: "E", origem: { q: -3, r: 1 }, rotacao: 2 },
    { numero: 3, molde: "C", origem: { q: -2, r: 2 }, rotacao: 2 },
    { numero: 4, molde: "CLAREIRA", origem: { q: 0, r: 0 }, rotacao: 0 },
    { numero: 5, molde: "A", origem: { q: 5, r: 0 }, rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 6, molde: "E", origem: { q: 3, r: -1 }, rotacao: 5 },
    { numero: 7, molde: "C", origem: { q: 2, r: -2 }, rotacao: 5 },
    { numero: 8, molde: "D", origem: { q: -4, r: 3 }, rotacao: 2 },
    { numero: 9, molde: "D", origem: { q: 4, r: -3 }, rotacao: 5 }
  ]
};

TD.MAPAS["passo-das-duas-serras"] = {
  id: "passo-das-duas-serras",
  nome: "Passo das Duas Serras",
  jogadores: 2,
  pecas: [
    { numero: 1, molde: "A", origem: { q: -5, r: 0 }, rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2, molde: "E", origem: { q: -4, r: 2 }, rotacao: 2 },
    { numero: 3, molde: "C", origem: { q: -5, r: -2 }, rotacao: 0 },
    { numero: 4, molde: "C", origem: { q: -2, r: -2 }, rotacao: 0 },
    { numero: 5, molde: "B", origem: { q: 1, r: -3 }, rotacao: 1 },
    { numero: 6, molde: "A", origem: { q: 5, r: 0 }, rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 7, molde: "E", origem: { q: 4, r: -2 }, rotacao: 5 },
    { numero: 8, molde: "C", origem: { q: 5, r: 2 }, rotacao: 3 },
    { numero: 9, molde: "C", origem: { q: 2, r: 2 }, rotacao: 3 },
    { numero: 10, molde: "B", origem: { q: -1, r: 3 }, rotacao: 4 }
  ]
};
