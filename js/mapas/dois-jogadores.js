/**
 * mapas/dois-jogadores.js — Configuração do tabuleiro para 2 jogadores.
 *
 * Só dados: quais peças, onde (origem axial) e com que rotação (passos de 60°).
 * O lado leste é o espelho exato do oeste (rotação de 180° em torno do centro),
 * para que as duas facções comecem em situações iguais.
 *
 * Para criar outra configuração (ex.: 4 jogadores), basta um novo arquivo
 * registrando TD.MAPAS["quatro-jogadores"] com outra lista de "pecas".
 */
window.TD = window.TD || {};
TD.MAPAS = TD.MAPAS || {};

TD.MAPAS["dois-jogadores"] = {
  id: "dois-jogadores",
  nome: "Tabuleiro de dois jogadores",
  jogadores: 2,
  moverMinas: [["T02-5", "T01-5"], ["T09-5", "T08-5"]],

  pecas: [
    // --- lado oeste (Facção Rubra) ---
    { numero: 1,  molde: "A", origem: { q: -5, r: 0 },  rotacao: 0, faccao: "rubra", cidade: { id: "C1", nome: "Fortaleza" } },
    { numero: 2,  molde: "B", origem: { q: -3, r: -2 }, rotacao: 0 },
    { numero: 3,  molde: "C", origem: { q: -1, r: -2 }, rotacao: 0 },
    { numero: 4,  molde: "D", origem: { q: -3, r: 0 },  rotacao: 0 },
    { numero: 5,  molde: "E", origem: { q: -4, r: 2 },  rotacao: 0 },
    { numero: 6,  molde: "F", origem: { q: -2, r: 1 },  rotacao: 0 },

    // --- centro ---
    { numero: 7,  molde: "CENTRO", origem: { q: 0, r: 0 }, rotacao: 0 },

    // --- lado leste (Facção Azul): espelho do oeste ---
    { numero: 8,  molde: "A", origem: { q: 5, r: 0 },   rotacao: 3, faccao: "azul", cidade: { id: "C2", nome: "Castelo" } },
    { numero: 9,  molde: "B", origem: { q: 3, r: 2 },   rotacao: 3 },
    { numero: 10, molde: "C", origem: { q: 1, r: 2 },   rotacao: 3 },
    { numero: 11, molde: "D", origem: { q: 3, r: 0 },   rotacao: 3 },
    { numero: 12, molde: "E", origem: { q: 4, r: -2 },  rotacao: 3 },
    { numero: 13, molde: "F", origem: { q: 2, r: -1 },  rotacao: 3 }
  ],

  /**
   * Pares de territórios que encostam mas NÃO são conectados (ex.: um rio ou
   * um vão entre peças). Neste mapa todas as bordas encostadas são passagens.
   * Formato: [["T01-1", "T04-3"], ...]
   */
  bloqueios: []
};
