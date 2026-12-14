/** Snapshot local da partida. O tabuleiro e os serviços são recriados na abertura. */
window.TD = window.TD || {};

(() => {
  const chaves = new Map([
    [1, "tabuleiro-digital.partida"],
    [2, "tabuleiro-digital.partida.2"],
    [3, "tabuleiro-digital.partida.3"]
  ]);
  const versao = 1;
  const fases = {
    movimento: "Movimento", recolha: "Coleta", "colocar-em-jogo": "Colocar em Jogo",
    compra: "Fortalecimento", fim: "Partida encerrada"
  };

  // O histórico de movimento e os efeitos de cartas usam as próprias fichas como
  // chaves de Map e membros de Set. Guarde cada objeto uma vez para manter a identidade.
  function codificar(valor) {
    const indices = new Map();
    const nos = [];
    function visitar(item) {
      if (typeof item === "function") throw new Error("Ação em andamento.");
      if (item === null || typeof item !== "object") return item;
      if (indices.has(item)) return [indices.get(item)];
      const indice = nos.length;
      indices.set(item, indice);
      nos.push(null);
      if (item instanceof Map) nos[indice] = ["mapa", [...item].map(par => par.map(visitar))];
      else if (item instanceof Set) nos[indice] = ["conjunto", [...item].map(visitar)];
      else if (Array.isArray(item)) nos[indice] = ["lista", item.map(visitar)];
      else {
        const tipo = item instanceof TD.Jogador ? "jogador" : "objeto";
        nos[indice] = [tipo, Object.entries(item).filter(([, valor]) => valor !== undefined)
          .map(([chave, valor]) => [chave, visitar(valor)])];
      }
      return [indice];
    }
    visitar(valor);
    return nos;
  }

  function decodificar(nos) {
    const objetos = new Map();
    function ler(valor) {
      if (valor === null || typeof valor !== "object") return valor;
      if (!Array.isArray(valor) || valor.length !== 1 || !Number.isInteger(valor[0])) {
        throw new Error("Referência inválida.");
      }
      const [indice] = valor;
      if (objetos.has(indice)) return objetos.get(indice);
      const [tipo, dados] = nos[indice];
      const recipiente = {
        mapa: () => new Map(), conjunto: () => new Set(), lista: () => [],
        jogador: () => Object.create(TD.Jogador.prototype), objeto: () => ({})
      };
      if (!Object.hasOwn(recipiente, tipo) || !Array.isArray(dados)) throw new Error("Objeto inválido.");
      const objeto = recipiente[tipo]();
      objetos.set(indice, objeto);
      if (tipo === "mapa") for (const [chave, item] of dados) objeto.set(ler(chave), ler(item));
      else if (tipo === "conjunto") for (const item of dados) objeto.add(ler(item));
      else if (tipo === "lista") for (const item of dados) objeto.push(ler(item));
      else for (const [chave, item] of dados) {
        Object.defineProperty(objeto, chave, { value: ler(item), enumerable: true, writable: true, configurable: true });
      }
      return objeto;
    }
    return ler([0]);
  }

  function dadosDaPartida(estado) {
    const { eventos, tabuleiro, cartasFase, pecaSelecionada, grupoSelecionado, ...dados } = estado;
    const { estado: jogo, pendente, _continuarIA, ...cartas } = cartasFase;
    return { dados, cartas };
  }

  function assinatura(tabuleiro) {
    return JSON.stringify([tabuleiro.mapa.formato, [...tabuleiro.cidades.values()],
      tabuleiro.todos().map(t => [t.id, t.q, t.r, t.tipo, t.vizinhos.map(v => v.id)])]);
  }

  function conferirCampos(salvos, esperados) {
    if (!salvos || Object.keys(salvos).length !== Object.keys(esperados).length ||
        !Object.entries(esperados).every(([chave, valor]) => Object.hasOwn(salvos, chave) &&
          (valor === null || (salvos[chave] != null && salvos[chave].constructor === valor.constructor)))) {
      throw new Error("Estado incompatível.");
    }
  }

  TD.Salvamento = {
    listar() {
      return [...chaves.keys()].map(espaco => ({ espaco, ...this.ler(espaco) }));
    },

    ler(espaco = 1) {
      if (!chaves.has(espaco)) return { aviso: "Espaço de salvamento inválido." };
      let texto;
      try {
        texto = window.localStorage.getItem(chaves.get(espaco));
      } catch {
        return { bloqueado: true, aviso: "O navegador bloqueou o acesso às partidas salvas." };
      }
      if (texto == null) return {};
      try {
        const partida = JSON.parse(texto);
        if (partida.versao !== versao || !["normal", "batalha"].includes(partida.modo) ||
            typeof partida.parametros !== "string" || typeof partida.mapa !== "string" ||
            !Object.hasOwn(fases, partida.fase) || !Number.isInteger(partida.turno) || partida.turno < 1 ||
            typeof partida.assinatura !== "string" || !Array.isArray(partida.estado)) throw new Error();
        return { partida, ocupado: true };
      } catch {
        return { ocupado: true, aviso: "Salvamento danificado ou incompatível." };
      }
    },

    resumo({ mapa, modo, turno, fase }) {
      const cenario = modo === "batalha" ? "Batalha teste" : mapa;
      return `${cenario} · Turno ${turno} · ${fases[fase]}`;
    },

    podeSalvar(estado) {
      return (estado.jogadorAtual.ehHumano || estado.fase === "fim") &&
        !estado.combateEmResolucao && !estado.batalhaAtual && !estado.recolhaEmAndamento &&
        !estado.cartasFase.pendente && !estado.cartasFase._continuarIA;
    },

    gravar(estado, parametros, artes, espaco = 1) {
      if (!chaves.has(espaco)) throw new Error("Espaço de salvamento inválido.");
      if (!this.podeSalvar(estado)) throw new Error("A partida ainda está em resolução.");
      const partida = {
        versao, modo: parametros.get("modo"), parametros: parametros.toString(),
        mapa: estado.tabuleiro.mapa.nome, assinatura: assinatura(estado.tabuleiro),
        fase: estado.fase, turno: estado.turno, salvoEm: new Date().toISOString(),
        estado: codificar({ ...dadosDaPartida(estado), artes })
      };
      window.localStorage.setItem(chaves.get(espaco), JSON.stringify(partida));
      return partida;
    },

    restaurar(estado, partida) {
      if (partida.assinatura !== assinatura(estado.tabuleiro)) throw new Error("O mapa salvo mudou.");
      const { dados, cartas, artes } = decodificar(partida.estado);
      const esperados = dadosDaPartida(estado);
      conferirCampos(dados, esperados.dados);
      conferirCampos(cartas, esperados.cartas);
      const objetivos = estado.tabuleiro.todos().filter(t => t.tipo === "objetivo");
      if (dados.turno !== partida.turno || dados.fase !== partida.fase ||
          !Number.isInteger(dados.indiceJogador) || !Number.isInteger(dados.indicePrimeiroJogador) ||
          !dados.jogadores[dados.indiceJogador] || !dados.jogadores[dados.indicePrimeiroJogador] ||
          dados.jogadores.length !== estado.jogadores.length ||
          !estado.jogadores.every((j, i) => dados.jogadores[i] instanceof TD.Jogador &&
            dados.jogadores[i].id === j.id && dados.jogadores[i].faccao === j.faccao && dados.jogadores[i].tipo === j.tipo) ||
          !(artes instanceof Map) || artes.size !== objetivos.length ||
          !objetivos.every(t => /^objetivo-[1-8]$/.test(artes.get(t.id)))) throw new Error("Partida inválida.");
      Object.assign(estado, dados);
      Object.assign(estado.cartasFase, cartas);
      if (!this.podeSalvar(estado)) throw new Error("A partida não está em um ponto de retomada.");
      return artes;
    }
  };
})();
