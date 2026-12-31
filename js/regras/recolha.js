/** Recolha e exaustão do cenário principal (Manual.pdf, p. 5). */
window.TD = window.TD || {};

const FACES_DADO_RECURSOS = [1, 1, 1, 2, 2, 3];
const RECURSOS_POR_TERRENO = { mina: "ouro", floresta: "madeira" };

TD.Recolha = {
  rolarDado() {
    return FACES_DADO_RECURSOS[Math.floor(Math.random() * FACES_DADO_RECURSOS.length)];
  },

  identificarProdutores(tabuleiro, operarios, exaustao) {
    const produtores = { mina: new Map(), floresta: new Map() };

    for (const operario of operarios) {
      const territorio = tabuleiro.obter(operario.territorioId);
      if (!Object.hasOwn(produtores, territorio.tipo) || operario.emConstrucao ||
          exaustao.get(territorio.id) === "total") continue;
      const grupo = produtores[territorio.tipo];
      if (!grupo.has(territorio.id)) {
        grupo.set(territorio.id, {
          territorio, quantidade: 0, recurso: RECURSOS_POR_TERRENO[territorio.tipo]
        });
      }
      grupo.get(territorio.id).quantidade++;
    }

    return [...produtores.mina.values(), ...produtores.floresta.values()];
  },

  resolverTerritorio(quantidade, nivel, rolarDado, inesgotavel = false) {
    const rolagens = [];
    let total = 0;
    for (let i = 0; i < quantidade && nivel !== "total"; i++) {
      const resultado = rolarDado();
      if (![1, 2, 3].includes(resultado)) {
        throw new RangeError("Resultado inválido do dado de recursos.");
      }
      rolagens.push(resultado);
      total += resultado;
      if (!inesgotavel && resultado === 3) nivel = nivel === "parcial" ? "total" : "parcial";
    }
    return { rolagens, total, nivel };
  },

  resolver(produtores, exaustaoPorTerritorio, rolarDado, inesgotavel = () => false) {
    const ganhos = { ouro: 0, madeira: 0 };
    const exaustao = new Map(exaustaoPorTerritorio);
    for (const { territorio, recurso, quantidade } of produtores) {
      const { total, nivel } = this.resolverTerritorio(quantidade, exaustao.get(territorio.id), rolarDado, inesgotavel(territorio.id));
      ganhos[recurso] += total;
      if (nivel) exaustao.set(territorio.id, nivel);
    }
    return { ganhos, exaustao };
  }
};
