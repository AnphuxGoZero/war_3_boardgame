/** Montagens originais para partidas de três e quatro facções. */
window.TD = window.TD || {};
TD.MAPAS = TD.MAPAS || {};

{
  function registrarMapa(id, nome, formato, raio, centro, lados) {
    const pecas = [{ numero: 1, molde: centro, origem: { q: 0, r: 0 } }];
    for (const [rotacao, faccao] of lados) {
      const numero = pecas.length + 1;
      pecas.push({ numero, molde: "MARCHA", origem: TD.Hex.rotacionar(raio, 0, rotacao),
        rotacao, faccao, cidade: { id: `C${numero - 1}`, nome: TD.CONFIG.faccoes[faccao].cidade } });
    }
    TD.MAPAS[id] = { id, nome, formato, jogadores: lados.length, pecas };
  }

  registrarMapa("tres-horizontes", "Três Horizontes", "livre", 5, "CENTRO_TRES_HORIZONTES",
    [[0, "azul"], [2, "rubra"], [4, "elfos"]]);
  registrarMapa("fronteiras-pareadas", "Fronteiras Pareadas", "equipes", 5, "FRONTEIRA",
    [[0, "azul"], [3, "rubra"], [1, "elfos"], [4, "mortos-vivos"]]);
  registrarMapa("cruz-das-fronteiras", "Cruz das Fronteiras", "livre", 6, "ENCRUZILHADA",
    [[0, "azul"], [2, "rubra"], [3, "elfos"], [5, "mortos-vivos"]]);
}
