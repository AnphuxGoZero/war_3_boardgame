/**
 * dados/terrenos.js — Os seis tipos de território.
 * Só identificação e aparência. Nenhum efeito de regra é definido aqui.
 *
 * Campos:
 *   id       chave usada nos moldes de peça (pecas.js)
 *   nome     nome completo exibido no painel
 *   curto    nome curto (legenda, botões)
 *   cor      cor de fundo do hexágono
 *   icone    símbolo SVG de js/icones.js (null = sem desenho)
 *   ehCidade true = cada território deste tipo vira uma Cidade (ver mapa)
 */
window.TD = window.TD || {};

TD.TERRENOS = {
  cidade:   { id: "cidade",   nome: "Território de Cidade",          curto: "Cidade",        cor: "#d9cfc3", icone: "ic-cidade", ehCidade: true },
  floresta: { id: "floresta", nome: "Território de Floresta",        curto: "Floresta",      cor: "#5f9a45", icone: "ic-floresta" },
  mina:     { id: "mina",     nome: "Território de Minas de Ouro",   curto: "Minas de Ouro", cor: "#d8b45a", icone: "ic-mina" },
  agua: { id: "agua", nome: "Água · Apenas passagem de voadoras", curto: "Água", cor: "#1863ac", icone: null },
  montanha: { id: "montanha", nome: "Território de Montanha",        curto: "Montanha",      cor: "#a9a59b", icone: "ic-montanha" },
  objetivo: { id: "objetivo", nome: "Território de Objetivo",        curto: "Objetivo",      cor: "#c7b5e8", icone: "ic-objetivo" },
  vazio:    { id: "vazio",    nome: "Território Vazio",              curto: "Vazio",         cor: "#93c45a", icone: null }
};
