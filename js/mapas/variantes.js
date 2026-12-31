/** Montagens originais para o Jogo normal de dois jogadores. */
window.TD = window.TD || {};
TD.MAPAS = TD.MAPAS || {};

TD.MAPAS["limiar-de-ambar"] = {
  id: "limiar-de-ambar",
  nome: "Limiar de Âmbar",
  jogadores: 2,
  moverMinas: [["T02-3", "T01-5"], ["T06-3", "T05-5"]],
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
  moverMinas: [["T02-3", "T01-5"], ["T06-3", "T05-5"]],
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
  moverMinas: [["T02-3", "T01-5"], ["T06-3", "T05-5"]],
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
  moverMinas: [["T02-3", "T01-5"], ["T06-3", "T05-5"]],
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
  moverMinas: [["T02-3", "T01-5"], ["T07-3", "T06-5"]],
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

// Cenário da página 7. Cada linha registra uma peça e suas casas axiais.
{
  const pecas = [];
  function p(numero, casas, faccao) {
    const molde = "CHAMAS_" + numero;
    TD.PECAS[molde] = {
      nome: "Altar de Chamas · " + numero,
      territorios: casas.map(([q, r, tipo = "vazio"]) => ({ q, r, tipo }))
    };
    const peca = { numero, molde, origem: { q: 0, r: 0 }, rotacao: 0 };
    if (faccao) {
      peca.faccao = faccao;
      peca.cidade = { id: "C" + numero, nome: TD.CONFIG.faccoes[faccao].cidade };
    }
    pecas.push(peca);
  }
  p(13, [[0,-5,"objetivo"], [0,-4,"objetivo"], [0,-3], [0,-2]]);
  p(9, [[-1,-3], [-1,-2]]);
  p(5, [[1,-4], [1,-3]]);
  p(1, [-1,0,1,2].map(r => [0,r,"montanha"]));
  p(11, [[-2,0,"objetivo"], [-2,-1], [-3,0,"floresta"], [-3,1], [-1,-1]]);
  p(4, [[2,-2,"objetivo"], [2,-3,"floresta"], [1,-2], [3,-3], [3,-2]]);
  p(10, [[-2,1,"cidade"], [-1,0,"mina"], [-1,1,"floresta"], [-1,2,"montanha"], [-2,2], [-3,2]], "azul");
  p(12, [[2,-1,"cidade"], [2,0,"mina"], [3,-1,"floresta"], [1,1,"montanha"], [1,0], [1,-1]], "mortos-vivos");
  p(8, [[-6,3], [-5,2], [-5,3,"floresta"], [-4,2,"mina"]]);
  p(6, [[6,-3], [5,-2], [5,-3,"floresta"], [4,-2,"mina"]]);
  TD.MAPAS["altar-de-chamas"] = {
    id: "altar-de-chamas", nome: "Altar de Chamas", jogadores: 2,
    pecas, altarDeChamas: "T13-1", racasFixas: ["azul", "mortos-vivos"]
  };
}

// Crânio das Tempestades, p. 7. A segunda metade gira 180° em torno do santuário.
{
  const pecas = [];
  function montar(numero, casas, faccao) {
    const molde = "TEMPESTADE_" + numero;
    TD.PECAS[molde] = { nome: "Crânio · " + numero,
      territorios: casas.map(([q, r, tipo = "vazio"]) => ({ q, r, tipo })) };
    const peca = { numero, molde, origem: { q: 0, r: 0 }, rotacao: 0 };
    if (faccao) {
      peca.faccao = faccao;
      peca.cidade = { id: "C" + numero, nome: TD.CONFIG.faccoes[faccao].cidade };
    }
    pecas.push(peca);
  }
  function par(a, b, casas, cidade = false) {
    montar(a, casas, cidade && "azul");
    montar(b, casas.map(([q,r,t]) => [-q,-r,t]), cidade && "rubra");
  }
  par(10, 3, [[-4,2,"cidade"],[-3,1,"mina"],[-3,2,"floresta"],[-2,0],[-2,1],[-2,2,"montanha"]], true);
  par(8, 6, [[-4,0],[-4,1],[-3,-1,"mina"],[-3,0,"floresta"]]);
  par(4, 11, [[-3,3,"objetivo"],[-4,3],[-4,4],[-3,4,"floresta"],[-2,3]]);
  par(13, 1, [[-1,-2,"objetivo"],[-2,-2],[0,-2],[1,-2]]);
  par(9, 5, [[-2,-1],[-1,-1]]);
  montar(29, [[0,0,"objetivo"],[0,-1,"agua"],[1,-1,"agua"],[1,0,"agua"],[0,1,"agua"],[-1,1,"agua"],[-1,0,"agua"]]);
  TD.MAPAS["cranio-das-tempestades"] = {
    id: "cranio-das-tempestades", nome: "Crânio das Tempestades", jogadores: 2,
    pecas, santuario: "T29-1", racasFixas: ["azul", "rubra"]
  };
}

 
// Os Prisioneiros · duas alas opostas em torno do pátio.
{
  const pecas = [];
  const racasFixas = ["rubra", "elfos"];
  for (const [i, faccao] of racasFixas.entries()) {
    const molde = "CARCERE_" + i;
    const casas = [[-3,0,"cidade"],[-2,0],[-1,0],[-1,1],[-2,1],[-3,1,"floresta"],
      [-3,2],[-2,2,"objetivo"],[-1,2],[-2,-1,"mina"],[-1,-1],[0,-1],[0,-2,"montanha"],[-1,-2,"floresta"],[-3,3,"mina"]];
    TD.PECAS[molde] = { nome: "Ala " + (i+1), territorios: casas.map(([q,r,tipo="vazio"]) => ({q,r,tipo})) };
    pecas.push({numero:i+1, molde, origem:{q:0,r:0}, rotacao:i*3, faccao,
      cidade:{id:"C"+(i+1), nome:TD.CONFIG.faccoes[faccao].cidade}});
  }
  TD.PECAS.PATIO = {nome:"Pátio", territorios:[{q:0,r:0,tipo:"vazio"}]};
  pecas.push({numero:3,molde:"PATIO",origem:{q:0,r:0}});
  TD.MAPAS["os-prisioneiros"] = {
    id:"os-prisioneiros", nome:"Os Prisioneiros", jogadores:2, pecas, racasFixas,
    prisioneiros:{rubra:"T02-8", elfos:"T01-8"},
    muralhas:[["T01-8","T01-4"],["T01-8","T01-5"],["T02-8","T02-4"],["T02-8","T02-5"]],
    regraResgate:"Escolte o aliado até sua cidade ou elimine o rival. A primeira tropa a sair com ele o leva. Muralhas barram passagem e apoio terrestres. Em empate no fim da rodada, vence quem jogou primeiro."
  };
}

// Corrida do Ouro · duas encostas espelhadas e uma passagem central.
{
  const racasFixas = ["azul", "rubra"];
  const casas = [
    [-3,0,"cidade"], [-2,0], [-1,0,"objetivo"], [-2,-1,"mina"],
    [-1,-1], [-3,1,"floresta"], [-2,1,"mina"], [-3,2], [-2,2,"montanha"],
    [-1,2,"objetivo"], [0,2,"montanha"], [-1,1,"montanha"], [0,1,"montanha"],
    [-1,-2,"floresta"]
  ];
  TD.PECAS.ENCOSTA_OURO = { nome:"Encosta", territorios:casas.map(([q,r,tipo="vazio"]) => ({q,r,tipo})) };
  const pecas = racasFixas.map((faccao,i) => ({
    numero:i+1, molde:"ENCOSTA_OURO", origem:{q:0,r:0}, rotacao:i*3, faccao,
    cidade:{id:"C"+(i+1), nome:TD.CONFIG.faccoes[faccao].cidade}
  }));
  TD.PECAS.PASSO_OURO = {nome:"Passo do Ouro", territorios:[{q:0,r:0,tipo:"objetivo"}]};
  pecas.push({numero:3,molde:"PASSO_OURO",origem:{q:0,r:0}});
  TD.MAPAS["corrida-do-ouro"] = {
    id:"corrida-do-ouro", nome:"Corrida do Ouro", jogadores:2, racasFixas, pecas,
    regraOuro:"Termine o Fortalecimento com 12 pontos ou elimine o rival. Dispute a passagem central ou voe até os dois objetivos isolados."
  };
}


// Marcha dos Necromantes · o vale, as três criptas e a estrada do castelo.
{
  const pecas = [];
  function ala(numero, casas, faccao) {
    const molde = "MARCHA_VALE_" + numero;
    TD.PECAS[molde] = {nome:"Vale · " + numero,
      territorios:casas.map(([q,r,tipo="vazio"]) => ({q,r,tipo}))};
    const p = {numero, molde, origem:{q:0,r:0}};
    if (faccao) Object.assign(p,{faccao,cidade:{id:"C"+numero,nome:TD.CONFIG.faccoes[faccao].cidade}});
    pecas.push(p);
  }
  ala(1,[[-4,2,"cidade"],[-4,1,"mina"],[-3,2,"floresta"],[-3,1],[-4,3],[-3,3],
    [-3,0],[-2,0],[-2,1],[-2,2],[-2,3,"montanha"],[-2,-1,"floresta"]],"azul");
  ala(2,[[4,-2,"cidade"],[2,-2,"objetivo"],[2,0,"objetivo"],[3,-2],[3,-1],[3,0],
    [4,-1],[4,-3],[3,-3],[2,-1],[2,1,"montanha"],[2,-3,"montanha"]],"mortos-vivos");
  ala(3,[[0,0,"objetivo"],[0,-2,"objetivo"],[0,2,"objetivo"],[-1,-1],[-1,0],[-1,1],
    [-1,2],[0,-1],[0,1],[1,-2],[1,-1],[1,0],[1,1]]);
  TD.MAPAS["marcha-dos-necromantes"] = {
    id:"marcha-dos-necromantes",nome:"Marcha dos Necromantes",jogadores:2,pecas,
    racasFixas:["azul","mortos-vivos"],rituais:{A:"T02-2",B:"T02-3",C:"T03-1",D:"T03-2",E:"T03-3"},
    regraMarcha:"Humanos vencem ao eliminar os dois necromantes ou destruir as três Criptas. Mortos-Vivos vencem ao ocupar o Castelo."
  };
}
