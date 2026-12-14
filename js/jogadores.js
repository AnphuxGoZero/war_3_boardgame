/**
 * jogadores.js — Modelo de jogador.
 */
window.TD = window.TD || {};

TD.Jogador = class Jogador {
  constructor({ id, nome, tipo, cor, faccao, recursos, equipe }) {
    this.id = id;
    this.nome = nome;
    this.tipo = tipo;              // "humano" | "computador"
    this.cor = cor;
    this.faccao = faccao || null;  // chave de CONFIG.faccoes
    this.recursos = { ...recursos }; // cópia: cada jogador tem os seus
    this.equipe = equipe ?? id;
  }

  get ehHumano() { return this.tipo === "humano"; }

  get rotuloTipo() { return this.ehHumano ? "Humano" : "Computador"; }
};
