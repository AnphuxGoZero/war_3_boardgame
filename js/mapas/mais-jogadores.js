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

  // Portal Élfico · três acessos simétricos e um anel central.
  TD.PECAS.PORTAL = { nome: "Portal Élfico", territorios: [
    { q: 0, r: 0, tipo: "objetivo" },
    ...Array.from({length: 6}, (_, i) => ({ ...TD.Hex.rotacionar(1, 0, i),
      tipo: i % 2 ? "vazio" : "objetivo" }))
  ] };
  TD.PECAS.VIA_PORTAL = { nome: "Via do Portal", territorios: TD.PECAS.MARCHA.territorios.map(t =>
    ({ ...t, tipo: t.tipo === "objetivo" ? "vazio" : t.tipo })) };
  registrarMapa("portal-elfico", "Portal Élfico", "livre", 5, "PORTAL",
    [[0, "azul"], [2, "rubra"], [4, "mortos-vivos"]]);
  const portal = TD.MAPAS["portal-elfico"];
  for (const p of portal.pecas) if (p.cidade) p.molde = "VIA_PORTAL";
  portal.portal = "T01-1";
  portal.regraPortal = "Ocupe o objetivo central de valor 2 ao fim da rodada com menos de 3 inimigos nas casas vizinhas, incluindo guardiões. Ou elimine os dois rivais.";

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

// Ascensão dos Dragões, p. 8. O eixo de simetria passa entre as duas casas centrais.
{
  const pecas = [];
  function p(numero, casas, faccao) {
    const molde = "DRAGAO_" + numero;
    TD.PECAS[molde] = { nome: "Ascensão · " + numero,
      territorios: casas.map(([q, r, tipo = "vazio"]) => ({ q, r, tipo })) };
    const peca = { numero, molde, origem: { q: 0, r: 0 }, rotacao: 0 };
    if (faccao) {
      peca.faccao = faccao;
      peca.cidade = { id: "C" + numero, nome: TD.CONFIG.faccoes[faccao].cidade };
    }
    pecas.push(peca);
  }
  function par(a, b, casas, ladoA, ladoB) {
    p(a, casas, ladoA);
    p(b, casas.map(([q,r,t]) => [-q,1-r,t]), ladoB);
  }
  par(10, 2, [[3,1,"cidade"],[2,1,"floresta"],[2,2,"mina"],[1,1,"montanha"],[1,2],[1,3]], "azul", "elfos");
  par(3, 12, [[2,-3,"cidade"],[3,-3,"mina"],[2,-2,"floresta"],[1,-3],[1,-2],[1,-1,"montanha"]], "rubra", "mortos-vivos");
  par(5, 9, [[0,-4],[0,-3,"objetivo"]]);
  par(18,19,[[0,-2]]);
  p(13,[[0,-1],[0,0],[0,1],[0,2]]);
  par(6,8,[[-2,2,"objetivo"],[-2,1],[-3,2],[-1,1,"mina"]]);
  par(4,11,[[-5,2,"objetivo"],[-5,3,"floresta"],[-5,4],[-4,2,"mina"],[-4,3]]);
  par(20,21,[[-3,1,"objetivo"]]);
  par(25,24,[[-3,3,"objetivo"]]);
  TD.MAPAS["ascensao-dos-dragoes"] = {
    id: "ascensao-dos-dragoes", nome: "Ascensão dos Dragões", jogadores: 4, formato: "equipes",
    pecas, dragoes: { inicio: "T05-1", ninho: "T09-1" }
  };
}

// Batalha dos Elementos · manual da expansão, p. 8.
// Colunas em meios hexágonos para acompanhar as fileiras do diagrama.
{
  const pecas = [];
  const montar = (numero, casas, faccao) => {
    const molde = "ELEMENTOS_" + numero;
    TD.PECAS[molde] = { nome: "Elementos · " + numero,
      territorios: casas.map(([x,r,tipo = "vazio"]) => ({ q: (x-r)/2, r, tipo })) };
    const p = { numero, molde, origem: {q:0,r:0}, rotacao:0 };
    if (faccao) {
      p.faccao = faccao;
      p.cidade = { id: "C" + numero, nome: TD.CONFIG.faccoes[faccao].cidade };
    }
    pecas.push(p);
  };
  const m = "mina", f = "floresta", o = "objetivo", c = "cidade", h = "montanha";
  montar(10,[[-7,-7,c],[-9,-7],[-5,-7,m],[-8,-6],[-6,-6,f],[-7,-5,h]],"azul");
  montar(12,[[7,-7,c],[9,-7,f],[5,-7],[8,-6,m],[6,-6],[7,-5,h]],"mortos-vivos");
  montar(3,[[7,7,c],[9,7],[5,7,m],[8,6],[6,6,f],[7,5,h]],"rubra");
  montar(2,[[-7,7,c],[-9,7],[-5,7],[-8,6,f],[-6,6,m],[-7,5,h]],"elfos");
  montar(7,[[0,0,o],[-2,0,f],[2,0,m],[-1,-1,m],[1,-1,f],[-1,1,m],[1,1,f]]);
  montar(11,[[-7,1],[-5,1],[-6,0,m],[-4,0,f],[-5,-1]]);
  montar(4,[[7,-1],[5,-1],[6,0,m],[4,0,f],[5,1]]);
  montar(6,[[1,-3,o],[-1,-3],[0,-4,m],[0,-2]]);
  montar(8,[[-1,3,o],[1,3],[0,4,m],[0,2]]);
  montar(5,[[-5,-5],[-4,-4,m]]);
  montar(9,[[-3,-3],[-2,-2]]);
  montar(1,[[3,-3],[4,-4,m],[5,-5],[2,-2]]);
  montar(13,[[-2,2],[-3,3],[-4,4,m],[-5,5]]);
  montar(26,[[2,2],[3,3],[4,4,m],[5,5]]);
  montar(16,[[-1,-5]]);
  montar(17,[[1,-5]]);
  montar(18,[[1,5]]);
  montar(19,[[-1,5]]);
  const id = "batalha-dos-elementos";
  TD.CONFIG.pontosDosObjetivos[id] = {"T07-1":2,"T06-1":1,"T08-1":1};
  TD.MAPAS[id] = {id, nome:"Batalha dos Elementos", jogadores:4, formato:"livre", pecas,
    elementos: {Fogo:"T16-1", Terra:"T04-1", Água:"T18-1", Ar:"T11-1"}};
}


// Nordrassil · três caminhos de defesa e duas frentes de invasão.
{
  const pecas = [];
  function setor(numero, casas, faccao) {
    const molde = "BOSQUE_" + numero;
    TD.PECAS[molde] = {nome:"Bosque " + numero,
      territorios:casas.map(([q,r,tipo="vazio"]) => ({q,r,tipo}))};
    const p = {numero,molde,origem:{q:0,r:0}};
    if (faccao) Object.assign(p,{faccao,cidade:{id:"C"+numero,nome:TD.CONFIG.faccoes[faccao].cidade}});
    pecas.push(p);
  }
  setor(1,[[-3,1,"cidade"],[-2,1],[-2,0],[-2,2,"floresta"],[-3,2],[-3,0,"mina"]],"elfos");
  setor(2,[[0,-3,"cidade"],[0,-2],[-1,-2,"floresta"],[-1,-1],[1,-3],[1,-2],[2,-3,"montanha"]],"azul");
  setor(3,[[-1,3,"cidade"],[-1,2],[-2,3,"mina"],[0,2],[0,3],[1,2,"montanha"],[1,1]],"rubra");
  setor(4,[[5,-2,"cidade"],[3,-2],[3,0],[4,-2],[4,-1],[4,0],[5,-1],[5,-3],[4,-3],[3,-3],[3,-1],[2,-2],[2,-1],[2,0],[2,1]],"mortos-vivos");
  setor(5,[[0,0,"objetivo"],[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]);
  TD.MAPAS.nordrassil = {
    id:"nordrassil",nome:"Nordrassil",formato:"equipes",jogadores:4,pecas,
    equipes:{azul:["elfos","azul","rubra"],rubra:["mortos-vivos"]},
    bosque:{arvore:"T05-1",cidade:"T01-1",retornos:["T04-2","T04-3","T04-1"],rodadas:8},
    regraBosque:"Defendam a Árvore por 8 rodadas. Mortos-Vivos vencem ao terminar uma rodada na Árvore ou duas seguidas na cidade élfica."
  };
}
