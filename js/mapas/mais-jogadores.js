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

// Expansão, p. 3. Coordenadas axiais relativas ao centro da peça 29.
// A rotação para hexágonos pontudos conserva todas as adjacências.
{
  const mapa = { id: "expansao-tres", nome: "Três Reinos", formato: "livre", jogadores: 3,
    vitoriaNaPropriaCompra: true, pecas: [] };
  function adicionar(numero, casas, faccao) {
    const molde = "EXPANSAO_" + numero;
    TD.PECAS[molde] = {
      nome: "Peça " + numero,
      territorios: casas.map(([q, r, tipo = "vazio"]) => ({ q, r, tipo }))
    };
    const peca = { numero, molde, origem: { q: 0, r: 0 } };
    if (faccao) {
      peca.faccao = faccao;
      peca.cidade = { id: "C" + numero, nome: TD.CONFIG.faccoes[faccao].cidade };
    }
    mapa.pecas.push(peca);
  }
  adicionar(10, [[-1,2,"cidade"], [0,2,"mina"], [-1,3,"floresta"], [-2,4,"montanha"], [-2,2], [-2,3]], "azul");
  adicionar(3, [[2,-1,"cidade"], [2,-2,"mina"], [3,-2,"floresta"], [4,-2,"montanha"], [3,-1], [2,0]], "rubra");
  adicionar(2, [[-1,-1,"cidade"], [-1,-2,"mina"], [-2,-1,"floresta"], [-2,-2,"montanha"], [0,-2], [-2,0]], "elfos");
  adicionar(29, [[0,-1,"objetivo"], [-1,1,"objetivo"], [1,0,"objetivo"], [0,0,"montanha"],
    [-1,0,"montanha"], [1,-1,"montanha"], [0,1,"montanha"]]);
  adicionar(11, [[0,-3,"objetivo"], [0,-4,"mina"], [-1,-3,"floresta"], [-1,-4], [0,-5]]);
  adicionar(13, [[1,-4,"objetivo"], [1,-5], [1,-3], [1,-2]]);
  adicionar(4, [[3,0,"objetivo"], [4,-1,"mina"], [4,0,"floresta"], [5,-1], [5,0]]);
  adicionar(1, [[3,1,"objetivo"], [1,1], [2,1], [4,1]]);
  adicionar(27, [[-3,3,"objetivo"], [-4,4,"mina"], [-3,4,"floresta"], [-4,5], [-5,5]]);
  adicionar(26, [[-4,3,"objetivo"], [-2,1], [-3,2], [-5,4]]);
  TD.MAPAS[mapa.id] = mapa;
}
