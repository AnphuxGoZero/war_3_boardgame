/**
 * hex.js — Matemática de hexágonos (sem nada de interface).
 *
 * Coordenadas axiais (q, r) com a cúbica derivada s = -q - r.
 * Desenho base: hexágonos "pontudos" (vértice para cima).
 * Referência das fórmulas: redblobgames.com/grids/hexagons
 */
window.TD = window.TD || {};

TD.Hex = {
  /** Chave textual de uma posição, para usar em Map/Set. */
  chave(q, r) { return `${q},${r}`; },

  /**
   * Direções dos 6 vizinhos, na MESMA ordem das arestas de vertices():
   * aresta i liga o vértice i ao i+1 e é compartilhada com o vizinho DIRECOES[i].
   */
  DIRECOES: [
    { q: +1, r: 0 },  // leste
    { q: 0,  r: +1 }, // sudeste
    { q: -1, r: +1 }, // sudoeste
    { q: -1, r: 0 },  // oeste
    { q: 0,  r: -1 }, // noroeste
    { q: +1, r: -1 }  // nordeste
  ],

  /** Gira (q, r) em torno da origem, em passos de 60° no sentido horário. */
  rotacionar(q, r, passos) {
    let a = q, b = r;
    const n = ((passos % 6) + 6) % 6;
    for (let i = 0; i < n; i++) {
      const s = -a - b;
      [a, b] = [-b, -s];
    }
    return { q: a + 0, r: b + 0 }; // "+ 0" evita -0
  },

  /** Centro do hexágono em pixels (hexágono pontudo). */
  axialParaPixel(q, r, raio) {
    return { x: raio * Math.sqrt(3) * (q + r / 2), y: raio * 1.5 * r };
  },

  /** Os 6 vértices de um hexágono pontudo (vértice 0 a -30°, sentido horário). */
  vertices(cx, cy, raio) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI / 180 * (60 * i - 30);
      pts.push({ x: cx + raio * Math.cos(ang), y: cy + raio * Math.sin(ang) });
    }
    return pts;
  },

  /** Distância em passos entre dois hexágonos axiais. */
  distancia(a, b) {
    return (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
  }
};
