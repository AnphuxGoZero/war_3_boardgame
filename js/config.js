/**
 * config.js — Configurações centrais da partida.
 * Os dados do tabuleiro (terrenos, peças, mapas) ficam em js/dados e js/mapas.
 */
window.TD = window.TD || {};

TD.CONFIG = {
  mapa: "dois-jogadores", // chave em TD.MAPAS
  equipes: { azul: ["azul", "elfos"], rubra: ["rubra", "mortos-vivos"] },

  pontosDosObjetivos: {
    "corrida-do-ouro": { "T01-3": 1, "T02-3": 1, "T01-10": 2, "T02-10": 2, "T03-1": 2 },
    "portal-elfico": { "T01-1": 2, "T01-2": 1, "T01-4": 1, "T01-6": 1 },
    "ascensao-dos-dragoes": {
      "T05-2": 2, "T09-2": 2, "T06-1": 1, "T08-1": 1, "T04-1": 1, "T11-1": 1,
      "T20-1": 1, "T21-1": 1, "T24-1": 1, "T25-1": 1
    },
    "cranio-das-tempestades": { "T29-1": 3, "T13-1": 2, "T01-1": 2, "T04-1": 1, "T11-1": 1 },
    "altar-de-chamas": { "T13-2": 2, "T11-1": 1, "T04-1": 1 },
    // Valores provisórios até conferir as faces das peças da expansão.
    "expansao-tres": {
      "T29-1": 2, "T29-2": 2, "T29-3": 2, "T11-1": 1, "T13-1": 1,
      "T04-1": 1, "T01-1": 1, "T27-1": 1, "T26-1": 1
    },
    "dois-jogadores": { "T03-2": 1, "T07-1": 2, "T10-2": 1 },
    "limiar-de-ambar": { "T03-2": 2, "T04-1": 2, "T07-2": 2 },
    "estrada-das-cinzas": { "T03-2": 2, "T04-1": 2, "T07-2": 2 },
    "redutos-gemeos": { "T03-2": 1, "T04-1": 2, "T04-2": 2, "T07-2": 1 },
    "coroa-verde": { "T03-2": 2, "T04-1": 2, "T07-2": 2 },
    "passo-das-duas-serras": { "T03-2": 1, "T04-2": 2, "T08-2": 1, "T09-2": 2 },
    "tres-horizontes": { "T01-1": 2, "T02-7": 2, "T02-9": 1, "T03-7": 2, "T03-9": 1, "T04-7": 2, "T04-9": 1 },
    "fronteiras-pareadas": {
      "T01-1": 2, "T01-8": 2, "T01-9": 2, "T02-7": 2, "T02-9": 1,
      "T03-7": 2, "T03-9": 1, "T04-7": 2, "T04-9": 1, "T05-7": 2, "T05-9": 1
    },
    "cruz-das-fronteiras": { "T01-1": 2, "T02-7": 2, "T02-9": 1, "T03-7": 2, "T03-9": 1, "T04-7": 2, "T04-9": 1, "T05-7": 2, "T05-9": 1 }
  },

  tabuleiro: {
    raioHex: 34, // distância do centro até um vértice (unidades do SVG)
    margem: 10,  // folga ao redor do tabuleiro no SVG
    // Em telas estreitas (celular em pé) o tabuleiro é desenhado em pé.
    consultaVertical: "(max-width: 760px)"
  },

  faccoes: {
    rubra: {
      id: "rubra", nome: "Orcs", cidade: "Fortaleza", cor: "#e53935",
      niveisInfantaria: [
        { forca: 2, quarteisParaEvoluir: 1 },
        { forca: 3, quarteisParaEvoluir: 2 },
        { forca: 4, quarteisParaEvoluir: 3 },
        { forca: 5, pontosVitoria: 1, ataqueDeArea: true }
      ],
      niveisDistancia: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 3, pontosVitoria: 1, sedeDeSangue: true }
      ],
      niveisVoadora: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, pontosVitoria: 1 }
      ]
    },
    azul: {
      id: "azul", nome: "Humanos", cidade: "Castelo", cor: "#1e88e5",
      niveisInfantaria: [
        { forca: 2, quarteisParaEvoluir: 1 },
        { forca: 3, quarteisParaEvoluir: 2 },
        { forca: 4, pontosVitoria: 1 }
      ],
      niveisDistancia: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 3, pontosVitoria: 1, cura: true }
      ],
      niveisVoadora: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 4, pontosVitoria: 1, ataqueDeArea: true }
      ]
    },
    "mortos-vivos": {
      id: "mortos-vivos", nome: "Mortos-Vivos", cidade: "Necrópolis", cor: "#a181db",
      niveisInfantaria: [
        { forca: 2, quarteisParaEvoluir: 1 },
        { forca: 3, quarteisParaEvoluir: 2 },
        { forca: 4, pontosVitoria: 1 }
      ],
      niveisDistancia: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 3, pontosVitoria: 1, erguerCaidos: true }
      ],
      niveisVoadora: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 4, pontosVitoria: 1, ataqueDeArea: true }
      ]
    },
    elfos: {
      id: "elfos", nome: "Elfos Noturnos", cidade: "Árvore da Vida", cor: "#76b850",
      niveisInfantaria: [
        { forca: 2, quarteisParaEvoluir: 1 },
        { forca: 3, pontosVitoria: 1 }
      ],
      niveisDistancia: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 4, edificiosParaEvoluir: 3 },
        { forca: 4, pontosVitoria: 1, peconhaLenta: true }
      ],
      niveisVoadora: [
        { forca: 2, edificiosParaEvoluir: 1 },
        { forca: 3, edificiosParaEvoluir: 2 },
        { forca: 4, pontosVitoria: 1, ataqueDeArea: true }
      ]
    }
  },

  nomesDasUnidades: {
    azul: {
      infantaria: ["Milícia", "Soldado Raso", "Cavaleiro"],
      distancia: ["Fuzileiro", "Feiticeira", "Sacerdote"],
      voadora: ["Máquina Voadora", "Montador de Falcão-Real", "Montador de Grifo"]
    },
    rubra: {
      infantaria: ["Grunhidor", "Saqueador", "Cavaleiro de Fera", "Guerreiro Cornudo"],
      distancia: ["Caçador Troll", "Troll Furioso", "Xamã"],
      voadora: ["Cavaleiro de Morcego", "Cavaleiro dos Ventos"]
    },
    "mortos-vivos": {
      infantaria: ["Esqueleto", "Carniçal", "Abominação"],
      distancia: ["Guardião da Cripta", "Banshee", "Necromante"],
      voadora: ["Gárgula", "Estátua de Obsidiana", "Serpe de Geada"]
    },
    elfos: {
      infantaria: ["Druida Feral", "Gigante da Montanha"],
      distancia: ["Arqueira", "Caçadora", "Druida do Gadanho", "Dríade"],
      voadora: ["Dragão Feérico", "Montador de Hipogrifo", "Quimera"]
    }
  },

  jogadores: [
    { id: 1, nome: "Jogador 1", tipo: "computador", cor: "#e53935", faccao: "rubra", recursos: { madeira: 5, ouro: 5 } },
    { id: 2, nome: "Jogador 2", tipo: "humano",     cor: "#1e88e5", faccao: "azul",  recursos: { madeira: 5, ouro: 5 } }
  ],

  // Nomes exibidos para cada recurso (permite adicionar novos recursos depois).
  recursos: {
    madeira: { nome: "Madeira", cor: "#a1662f" },
    ouro:    { nome: "Ouro",    cor: "#ffc107" }
  }
};
