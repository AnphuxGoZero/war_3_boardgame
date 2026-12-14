/**
 * dados/pecas.js — Moldes das peças do tabuleiro (desenho original).
 *
 * Cada peça é um grupo de territórios hexagonais em coordenadas axiais LOCAIS
 * (q, r), relativas ao território-âncora (0, 0) da própria peça.
 * O mapa (js/mapas/...) decide onde cada peça é colocada e com qual rotação,
 * então o mesmo molde pode ser usado em várias configurações de tabuleiro.
 */
window.TD = window.TD || {};

TD.PECAS = {
  A: {
    nome: "Peça da Cidade",
    territorios: [
      { q: 0,  r: 0,  tipo: "cidade" },
      { q: -1, r: 1,  tipo: "vazio" },
      { q: 0,  r: 1,  tipo: "floresta" },
      { q: 1,  r: -1, tipo: "vazio" },
      { q: 1,  r: 0,  tipo: "vazio" }
    ]
  },
  B: {
    nome: "Peça da Serra",
    territorios: [
      { q: 0, r: 0,  tipo: "montanha" },
      { q: 1, r: 0,  tipo: "vazio" },
      { q: 2, r: -1, tipo: "floresta" },
      { q: 3, r: -1, tipo: "vazio" },
      { q: 0, r: 1,  tipo: "mina" }
    ]
  },
  C: {
    nome: "Peça do Marco",
    territorios: [
      { q: 0,  r: 0, tipo: "vazio" },
      { q: 1,  r: 0, tipo: "objetivo" },
      { q: -1, r: 1, tipo: "floresta" },
      { q: 0,  r: 1, tipo: "vazio" }
    ]
  },
  D: {
    nome: "Peça do Vale",
    territorios: [
      { q: 0,  r: 0, tipo: "vazio" },
      { q: 1,  r: 0, tipo: "montanha" },
      { q: -1, r: 1, tipo: "floresta" },
      { q: 0,  r: 1, tipo: "vazio" }
    ]
  },
  E: {
    nome: "Peça da Mina",
    territorios: [
      { q: -1, r: 0, tipo: "vazio" },
      { q: 0,  r: 0, tipo: "floresta" },
      { q: 0,  r: 1, tipo: "mina" },
      { q: 1,  r: 1, tipo: "vazio" }
    ]
  },
  F: {
    nome: "Peça do Bosque",
    territorios: [
      { q: 0,  r: 0, tipo: "vazio" },
      { q: -1, r: 1, tipo: "montanha" },
      { q: 0,  r: 1, tipo: "vazio" },
      { q: 1,  r: 1, tipo: "floresta" }
    ]
  },
  MARCHA: {
    nome: "Marcha da cidade",
    territorios: [
      { q: 0,  r: 0,  tipo: "cidade" },
      { q: -1, r: 0,  tipo: "vazio" },
      { q: -1, r: 1,  tipo: "vazio" },
      { q: 0,  r: -1, tipo: "vazio" },
      { q: 0,  r: 1,  tipo: "floresta" },
      { q: 1,  r: -1, tipo: "mina" },
      { q: -2, r: 0,  tipo: "objetivo" },
      { q: -2, r: 1,  tipo: "floresta" },
      { q: -1, r: -1, tipo: "objetivo" },
      { q: -2, r: -1, tipo: "montanha" },
      { q: -3, r: 0,  tipo: "vazio" },
      { q: -3, r: 1,  tipo: "mina" },
      { q: 0,  r: 2,  tipo: "mina" }
    ]
  },
  ENCRUZILHADA: {
    nome: "Encruzilhada",
    territorios: [
      { q: 0,  r: 0,  tipo: "objetivo" },
      { q: 1,  r: 0,  tipo: "floresta" },
      { q: 0,  r: 1,  tipo: "floresta" },
      { q: -1, r: 1,  tipo: "floresta" },
      { q: -1, r: 0,  tipo: "floresta" },
      { q: 0,  r: -1, tipo: "floresta" },
      { q: 1,  r: -1, tipo: "floresta" },
      { q: 2,  r: 0,  tipo: "vazio" },
      { q: 0,  r: 2,  tipo: "vazio" },
      { q: -2, r: 2,  tipo: "vazio" },
      { q: -2, r: 0,  tipo: "vazio" },
      { q: 0,  r: -2, tipo: "vazio" },
      { q: 2,  r: -2, tipo: "vazio" }
    ]
  },
  PASSAGEM: {
    nome: "Passagem entre encostas",
    territorios: [
      { q: 0,  r: 0,  tipo: "objetivo" },
      { q: -2, r: 0,  tipo: "vazio" },
      { q: -1, r: 0,  tipo: "vazio" },
      { q: 1,  r: 0,  tipo: "vazio" },
      { q: 2,  r: 0,  tipo: "vazio" },
      { q: 0,  r: -1, tipo: "montanha" },
      { q: 0,  r: 1,  tipo: "montanha" }
    ]
  },
  RONDA: {
    nome: "Ronda dos redutos",
    territorios: [
      { q: -1, r: 0,  tipo: "objetivo" },
      { q: 1,  r: 0,  tipo: "objetivo" },
      { q: 0,  r: -1, tipo: "vazio" },
      { q: 0,  r: 1,  tipo: "vazio" },
      { q: 1,  r: -1, tipo: "montanha" },
      { q: -1, r: 1,  tipo: "montanha" }
    ]
  },
  CLAREIRA: {
    nome: "Clareira da coroa",
    territorios: [
      { q: 0,  r: 0,  tipo: "objetivo" },
      { q: -1, r: 0,  tipo: "floresta" },
      { q: 1,  r: 0,  tipo: "floresta" },
      { q: 0,  r: -1, tipo: "vazio" },
      { q: 0,  r: 1,  tipo: "vazio" },
      { q: 1,  r: -1, tipo: "vazio" },
      { q: -1, r: 1,  tipo: "vazio" },
      { q: 1,  r: -2, tipo: "montanha" },
      { q: -1, r: 2,  tipo: "montanha" },
      { q: 0,  r: -2, tipo: "floresta" },
      { q: 0,  r: 2,  tipo: "floresta" }
    ]
  },
  CENTRO: {
    nome: "Peça Central",
    territorios: [
      { q: 0,  r: 0,  tipo: "objetivo" },
      { q: 1,  r: 0,  tipo: "floresta" },
      { q: -1, r: 0,  tipo: "floresta" },
      { q: 1,  r: -1, tipo: "vazio" },
      { q: -1, r: 1,  tipo: "vazio" },
      { q: 0,  r: -1, tipo: "montanha" },
      { q: 0,  r: 1,  tipo: "montanha" }
    ]
  }
};

TD.PECAS.CENTRO_TRES_HORIZONTES = {
  ...TD.PECAS.CENTRO,
  territorios: TD.PECAS.CENTRO.territorios.map(territorio =>
    territorio.q === 0 && territorio.r === -1 ? { ...territorio, tipo: "vazio" } : territorio)
};

TD.PECAS.FRONTEIRA = {
  nome: "Fronteira entre equipes",
  territorios: [
    ...TD.PECAS.CENTRO.territorios,
    { q: 1,  r: 1,  tipo: "objetivo" },
    { q: -1, r: -1, tipo: "objetivo" },
    { q: 2,  r: -1, tipo: "mina" },
    { q: -2, r: 1,  tipo: "mina" }
  ]
};
