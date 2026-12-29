/**
 * conexoes.js — Sistema de conexão entre territórios.
 *
 * Dois territórios são vizinhos somente quando COMPARTILHAM UMA ARESTA no
 * tabuleiro montado e o par não está na lista de bloqueios do mapa.
 * Proximidade visual sem aresta em comum não conta.
 */
window.TD = window.TD || {};

TD.Conexoes = {
  /** Preenche territorio.vizinhos ([{ id, direcao, mesmaPeca }]) em todo o tabuleiro. */
  ligar(tabuleiro, bloqueios = []) {
    const bloqueado = new Set(bloqueios.map(([a, b]) => [a, b].sort().join("|")));

    for (const t of tabuleiro.territorios.values()) {
      t.vizinhos = [];
      TD.Hex.DIRECOES.forEach((d, direcao) => {
        const v = tabuleiro.naPosicao(t.q + d.q, t.r + d.r);
        if (!v) return;
        if (bloqueado.has([t.id, v.id].sort().join("|"))) return;
        t.vizinhos.push({ id: v.id, direcao, mesmaPeca: v.peca === t.peca });
      });
    }
  },

  /** Verifica a montagem e devolve { ok, problemas[], resumo }. */
  validar(tabuleiro, faccoes = {}) {
    const problemas = [];
    const terr = tabuleiro.territorios;

    // 1. Vizinhança recíproca.
    for (const t of terr.values()) {
      for (const v of t.vizinhos) {
        if (!terr.get(v.id).vizinhos.some(x => x.id === t.id)) {
          problemas.push(`Conexão não recíproca: ${t.id} → ${v.id}`);
        }
      }
    }

    // 2. Cada peça é um bloco contínuo; e o tabuleiro inteiro também.
    const conectado = (ids, filtro) => {
      if (!ids.length) return true;
      const vistos = new Set([ids[0]]);
      const fila = [ids[0]];
      while (fila.length) {
        const t = terr.get(fila.shift());
        for (const v of t.vizinhos) {
          if (!vistos.has(v.id) && filtro(v)) { vistos.add(v.id); fila.push(v.id); }
        }
      }
      return vistos.size === ids.length;
    };
    for (const p of tabuleiro.pecas.values()) {
      if (!conectado(p.territorios, v => v.mesmaPeca)) problemas.push(`Peça ${p.numero} não é contínua`);
    }
    if (!conectado([...terr.keys()], () => true)) problemas.push("O tabuleiro tem partes isoladas");

    // 3. Todos os tipos presentes e cada facção com sua cidade.
    const contagem = tabuleiro.contarPorTipo();
    for (const tipo of Object.keys(TD.TERRENOS)) {
      if (tipo === "agua" && !tabuleiro.mapa.santuario) continue;
      if (!contagem[tipo]) problemas.push(`Nenhum território do tipo "${tipo}"`);
    }
    const faccoesComCidade = new Set([...tabuleiro.cidades.values()].map(c => c.faccao));
    for (const f of Object.keys(faccoes)) {
      if (!faccoesComCidade.has(f)) problemas.push(`Facção "${f}" sem cidade`);
    }

    return {
      ok: problemas.length === 0,
      problemas,
      resumo: { territorios: terr.size, pecas: tabuleiro.pecas.size, cidades: tabuleiro.cidades.size, porTipo: contagem }
    };
  }
};
