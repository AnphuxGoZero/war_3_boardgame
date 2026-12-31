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

    heroisDaPartida({ estado }) {
      // No menu, leia apenas as escolhas, sem reconstruir jogadores e histórico.
      try {
        const campo = (indice, chave) => estado[indice][1].find(([nome]) => nome === chave)?.[1]?.[0];
        const indice = campo(campo(0, "dados"), "herois");
        if (estado[indice]?.[0] !== "mapa") return [];
        const cartas = Object.values(TD.Herois.cartas).flat();
        return estado[indice][1].map(([, id]) => cartas.find(c => c.id === id)).filter(Boolean);
      } catch {
        return [];
      }
    },

    resumo({ mapa, modo, turno, fase }, incluirMapa = true) {
      const cenario = modo === "batalha" ? "Batalha teste" : mapa;
      return `${incluirMapa ? cenario + " · " : ""}Turno ${turno} · ${fases[fase]}`;
    },

    podeSalvar(estado) {
      return (estado.jogadorAtual.ehHumano || estado.fase === "fim") &&
        !estado.auraPesquisa && !estado.evolucaoPendente && !estado.combateEmResolucao && !estado.batalhaAtual && !estado.recolhaEmAndamento &&
        !estado.cartasFase.pendente && !estado.cartasFase._continuarIA;
    },

    gravar(estado, parametros, artes, espaco = 1) {
      if (!chaves.has(espaco)) throw new Error("Espaço de salvamento inválido.");
      if (!this.podeSalvar(estado)) throw new Error("A partida ainda está em resolução.");
      const partida = {
        versao, modo: parametros.get("modo"), parametros: parametros.toString(),
        mapa: estado.tabuleiro.mapa.nome, assinatura: assinatura(estado.arvore ? new TD.Tabuleiro(estado.tabuleiro.mapa) : estado.tabuleiro),
        fase: estado.fase, turno: estado.turno, salvoEm: new Date().toISOString(),
        estado: codificar({ ...dadosDaPartida(estado), artes })
      };
      window.localStorage.setItem(chaves.get(espaco), JSON.stringify(partida));
      return partida;
    },

    restaurar(estado, partida) {
      if (partida.assinatura !== assinatura(estado.tabuleiro)) {
        // Manter as minas e os saldos de partidas iniciadas antes da 2.21a.
        const mapa = estado.tabuleiro.mapa;
        const antigo = mapa.moverMinas && new TD.Tabuleiro({ ...mapa, moverMinas: null });
        if (!antigo || partida.assinatura !== assinatura(antigo)) throw new Error("O mapa salvo mudou.");
        estado.tabuleiro = antigo;
      }
      const { dados, cartas, artes } = decodificar(partida.estado);
      const esperados = dadosDaPartida(estado);
      // Partidas anteriores à expansão não tinham estas opções.
      if (!Object.hasOwn(dados, "estrategico")) dados.estrategico = false;
      if (!Object.hasOwn(dados, "raiosResolvidos")) dados.raiosResolvidos = false;
      if (!Object.hasOwn(dados, "altarResolvido")) dados.altarResolvido = false;
      if (!Object.hasOwn(dados, "cartasPesquisaPendentes")) dados.cartasPesquisaPendentes = [];
      if (!Object.hasOwn(dados, "pesquisas")) dados.pesquisas = null;
      if (!Object.hasOwn(dados, "auraPesquisa")) dados.auraPesquisa = null;
      if (!Object.hasOwn(dados, "reservasOcultas")) dados.reservasOcultas = null;
      if (!Object.hasOwn(dados, "reservasNaturais")) dados.reservasNaturais = null;
      if (!Object.hasOwn(dados, "reservasIniciais")) {
        // Partidas antigas não registravam a ficha original das fontes já reveladas.
        dados.reservasIniciais = dados.reservasNaturais && new Map([...dados.reservasNaturais].map(
          ([id, saldo]) => [id, dados.reservasOcultas?.has(id) ? saldo : Math.max(20, saldo)]));
      }
      if (!Object.hasOwn(dados, "rotasTesteOrc")) dados.rotasTesteOrc = null;
      if (!Object.hasOwn(dados, "raciais")) {
        dados.raciais = false;
        dados.construtoresUsados = new Set();
      }
      if (!Object.hasOwn(dados, "estruturasMovidas")) {
        dados.estruturasMovidas = new Set();
        dados.arvore = null;
      }
      if (!Object.hasOwn(dados, "elementos")) dados.elementos = null;
      if (!Object.hasOwn(dados, "bosque")) dados.bosque = null;
      if (!Object.hasOwn(dados, "marcha")) dados.marcha = null;
      if (!Object.hasOwn(dados, "prisioneiros")) dados.prisioneiros = null;
      if (!Object.hasOwn(dados, "escoltas")) {
        dados.escoltas = {};
        for (const [m] of dados.movimentosDaVez || []) if (m.resgate) dados.escoltas[m.resgate] = m.escoltaId;
      }
      if (!Object.hasOwn(dados, "dragoes")) dados.dragoes = null;
      if (!Object.hasOwn(dados, "criaturas")) dados.criaturas = new Map();
      if (!Object.hasOwn(dados, "herois")) dados.herois = new Map();
      if (!(dados.herois instanceof Map) || (dados.herois.size &&
          (dados.herois.size !== estado.jogadores.length ||
           !estado.jogadores.every(j => TD.Herois.carta(j, dados.herois.get(j.id)))))) {
        throw new Error("Seleção de heróis inválida.");
      }
      if (!Object.hasOwn(dados, "fichasHerois")) dados.fichasHerois = [];
      const fichas = dados.fichasHerois;
      if (!Array.isArray(fichas) || (fichas.length && (fichas.length !== dados.herois.size ||
          !estado.jogadores.every(j => {
            const h = fichas.find(u => u.jogadorId === j.id);
            const f = TD.Herois.carta(j, dados.herois.get(j.id));
            // A prévia 2.06 usava valores estimados e ataque à distância.
            if (h && f.id === "sombras" && h.tipo === "distancia") {
              h.tipo = "infantaria";
              if (h.nivel === 2 && h.forca === 3 && h.vida === 4) {
                h.forca = 4;
                h.vida = 3;
                if (h.ferimentos === 3) h.ferimentos = 2;
              }
            }
            const perfil = TD.Herois.atributos(f, h?.nivel);
            return perfil && h?.heroi === true && h.id === "H" + j.id && h.nome === f.nome &&
              (h.ultimoTurnoEvolucao == null || (Number.isInteger(h.ultimoTurnoEvolucao) && h.ultimoTurnoEvolucao <= dados.turno)) &&
              h.forca === perfil.forca && h.vida === perfil.vida && h.tipo === (f.tipo === "Distância" ? "distancia" : "infantaria") &&
              Number.isInteger(h.ferimentos) && h.ferimentos >= 0 && h.ferimentos < h.vida &&
              Number.isInteger(h.xp) && h.xp >= 0 && (h.territorioId === null || estado.tabuleiro.obter(h.territorioId));
          })))) throw new Error("Ficha de herói inválida.");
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
      if (dados.arvore) estado.posicionarArvore(dados.arvore.id);
      Object.assign(estado, dados);
      if (estado.herois.size && !estado.fichasHerois.length) estado.posicionarHerois();
      Object.assign(estado.cartasFase, cartas);
      if (!this.podeSalvar(estado)) throw new Error("A partida não está em um ponto de retomada.");
      return artes;
    }
  };
})();
