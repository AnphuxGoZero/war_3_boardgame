/**
 * eventos.js — Barramento de eventos simples (publicar/assinar).
 * Os sistemas conversam por eventos, sem depender diretamente uns dos outros.
 * Ex.: o estado emite "turno:mudou" e a interface se atualiza sozinha.
 */
window.TD = window.TD || {};

TD.Eventos = class Eventos {
  constructor() {
    this._ouvintes = new Map();
  }

  /** Assina um evento. Retorna uma função que cancela a assinatura. */
  on(nome, fn) {
    if (!this._ouvintes.has(nome)) this._ouvintes.set(nome, new Set());
    this._ouvintes.get(nome).add(fn);
    return () => this._ouvintes.get(nome).delete(fn);
  }

  emit(nome, dados) {
    const lista = this._ouvintes.get(nome);
    if (lista) lista.forEach(fn => fn(dados));
  }
};
