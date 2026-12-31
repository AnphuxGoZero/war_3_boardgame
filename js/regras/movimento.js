/** Movimento dos operários (Manual.pdf, pp. 3–5). */
window.TD = window.TD || {};

TD.Movimento = {
  destinosComRapidez(tabuleiro, peca, pecas, fortes, unidades, aliado = id => id === peca.jogadorId) {
    const origem = tabuleiro.obter(peca.territorioId);
    const inimigos = new Set([...pecas, ...fortes].filter(p => !aliado(p.jogadorId)).map(p => p.territorioId));
    const aliados = new Set(unidades.filter(u => aliado(u.jogadorId)).map(u => u.territorioId));
    const visitados = new Set([origem.id]);
    const destinos = [];
    let fronteira = [{ territorio: origem, caminho: [origem] }];
    for (let passos = 1; passos <= 3; passos++) {
      const proximos = [];
      for (const { territorio, caminho } of fronteira) {
        for (const vizinho of tabuleiro.vizinhos(territorio)) {
          if (peca.tipo !== "voadora" && tabuleiro.temMuralha(territorio.id, vizinho.id)) continue;
          const encontro = inimigos.has(vizinho.id);
          if (visitados.has(vizinho.id) || (peca.tipo !== "voadora" && ["montanha", "agua"].includes(vizinho.tipo)) ||
              (!peca.tipo && encontro && !aliados.has(vizinho.id))) continue;
          visitados.add(vizinho.id);
          const destino = { territorio: vizinho, passos, caminho: [...caminho, vizinho] };
          if (vizinho.tipo !== "agua") destinos.push(destino);
          if (!encontro) proximos.push(destino);
        }
      }
      fronteira = proximos;
    }
    return destinos;
  },

  destinosDaInfantaria(tabuleiro, unidade) {
    const origem = tabuleiro.obter(unidade.territorioId);
    return tabuleiro.vizinhos(origem).filter(t => !tabuleiro.temMuralha(origem.id, t.id) && !["montanha", "agua"].includes(t.tipo))
      .map(territorio => ({ territorio, passos: 1, caminho: [origem, territorio] }));
  },

  destinosDaVoadora(tabuleiro, unidade, pecasNosTerritorios, aliado = id => id === unidade.jogadorId) {
    const origem = tabuleiro.obter(unidade.territorioId);
    const inimigos = new Set(pecasNosTerritorios.filter(peca => !aliado(peca.jogadorId))
      .map(peca => peca.territorioId));
    const visitados = new Set([origem.id]);
    const destinos = [];
    const incluir = (territorio, caminho) => {
      if (territorio.tipo === "agua" || visitados.has(territorio.id)) return;
      visitados.add(territorio.id);
      destinos.push({ territorio, passos: caminho.length - 1, caminho });
    };
    const primeiros = tabuleiro.vizinhos(origem);
    for (const vizinho of primeiros) incluir(vizinho, [origem, vizinho]);
    for (const vizinho of primeiros) {
      if (inimigos.has(vizinho.id)) continue;
      for (const seguinte of tabuleiro.vizinhos(vizinho)) incluir(seguinte, [origem, vizinho, seguinte]);
    }
    return destinos;
  },

  destinos(tabuleiro, operarios, operario, infantaria = [], fortes = [], aliado = id => id === operario.jogadorId) {
    const visitados = new Set([operario.territorioId]);
    const ocupadosPorInimigos = new Set([...operarios, ...infantaria, ...fortes]
      .filter(outro => !aliado(outro.jogadorId))
      .map(outro => outro.territorioId));
    for (const unidade of infantaria) {
      if (aliado(unidade.jogadorId)) ocupadosPorInimigos.delete(unidade.territorioId);
    }
    const destinos = [];
    const origem = tabuleiro.obter(operario.territorioId);
    let fronteira = [{ territorio: origem, caminho: [origem] }];

    for (let passo = 1; passo <= 2; passo++) {
      const proximos = [];
      for (const { territorio, caminho } of fronteira) {
        for (const vizinho of tabuleiro.vizinhos(territorio)) {
          if (tabuleiro.temMuralha(territorio.id, vizinho.id)) continue;
          if (visitados.has(vizinho.id) || ["montanha", "agua"].includes(vizinho.tipo) ||
              ocupadosPorInimigos.has(vizinho.id)) continue;
          visitados.add(vizinho.id);
          const destino = { territorio: vizinho, passos: passo, caminho: [...caminho, vizinho] };
          proximos.push(destino);
          if (vizinho.tipo !== "agua") destinos.push(destino);
        }
      }
      fronteira = proximos;
    }
    return destinos;
  },

  respeitaLimite(operarios, jogadorId, aliado = id => id === jogadorId) {
    const ocupacao = new Map();
    for (const operario of operarios) {
      if (!aliado(operario.jogadorId)) continue;
      const quantidade = (ocupacao.get(operario.territorioId) || 0) + 1;
      if (quantidade > 3) return false;
      ocupacao.set(operario.territorioId, quantidade);
    }
    return true;
  }
};
