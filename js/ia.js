/** Automação das fases habilitadas para jogadores configurados como computador. */
window.TD = window.TD || {};

TD.IA = {
  escolherCartaDeBatalha(estado, jogador, opcoes, janela) {
    if (jogador.ehHumano) return null;
    const favoreceNuvem = () => {
      const tropas = estado.participantesDaBatalha();
      const saldo = estado.batalhaAtual.ids.reduce((total, id) => {
        const dados = tropas.filter(u => u.jogadorId === id && u.tipo === "distancia")
          .reduce((n, u) => n + (u.dados || 1), estado.dadosDasTocas(id, tropas));
        return total + (estado.saoAliados(id, jogador.id) ? -dados : dados);
      }, 0);
      return saldo > 0;
    };
    if (estado.tronoGelado) opcoes = opcoes.map(o => o.nome === "Invisibilidade"
      ? { ...o, alvos: o.alvos.filter(a => estado.saoAliados(a.jogadorId, jogador.id)) } : o)
      .filter(o => o.nome !== "Invisibilidade" || o.alvos.length);
    const carta = opcoes.find(opcao => !janela.jogadas.includes(opcao.nome) &&
      (opcao.nome !== "Ciclone" || !estado.saoAliados(jogador.id, opcao.alvos[0].jogadorId)) &&
      (opcao.nome !== "Frenesi Profano" || estado.unidadesParaAtaque(jogador.id, "distancia").length >= 2) &&
      (opcao.nome !== "Força Berserker" || estado.unidadesParaAtaque(jogador.id, "infantaria").length >= 3) &&
      (opcao.nome !== "Nuvem" || favoreceNuvem()));
    if (!carta) return null;
    const alvo = carta.nome === "Devorar"
      ? carta.alvos.find(u => u.territorioId === estado.batalhaAtual.campoId) || carta.alvos[0]
      : carta.alvos[0];
    return { nome: carta.nome, alvo };
  },

  escolherPortal(estado, jogador, opcoes) {
    // Na defesa orc, a IA deve completar os ataques programados mesmo em desvantagem.
    if (jogador.ehHumano || estado.rotasTesteOrc?.[estado.turno]) return null;
    const inimigos = estado.unidadesDeCombate.filter(u => !estado.saoAliados(u.jogadorId, jogador.id));
    const plano = opcoes.find(p => inimigos.filter(u => u.territorioId === p.origem).length > p.unidades.length &&
      Object.values(p.para).every(id => !inimigos.some(u => u.territorioId === id)));
    return plano && { plano };
  },

  acompanhar(estado, animarMovimento, { retomada = false, mostrarRaios, mostrarAltar, aguardarDestruicoes } = {}) {
    const agendar = async () => {
      const jogador = estado.jogadorAtual;
      const fase = estado.fase;
      const turno = estado.turno;
      const destruicoes = aguardarDestruicoes?.();
      if (destruicoes) {
        await destruicoes;
        if (estado.jogadorAtual !== jogador || estado.fase !== fase || estado.turno !== turno) return;
      }
      const inicio = fase === "movimento" ? estado.cartasFase.oferecerRuina() : null;
      if (jogador.ehHumano || fase === "fim") return;
      // Dá tempo à interface para exibir quem está jogando.
      (TD.relogio?.agendar ?? setTimeout)(async () => {
        if (inicio) await inicio;
        if (estado.jogadorAtual !== jogador || estado.fase !== fase || estado.turno !== turno) return;
        switch (fase) {
          case "movimento": this.mover(estado, animarMovimento, mostrarAltar); break;
          case "recolha": {
            if (estado.opcoesDeRaios()) {
              if (mostrarRaios) await mostrarRaios();
              else {
                const ataque = estado.invocarRaios(this.alvoDosRaios(estado));
                while (ataque.restantes) if (!ataque.aplicar(this.baixaDosRaios(estado, ataque.alvos))) break;
              }
            }
            const florestas = estado.cartasFase.florestasParaRevigorar(jogador.id);
            const alvo = florestas.find(id => estado.operariosEm(id).some(o => o.jogadorId === jogador.id));
            if (alvo) estado.cartasFase.revigorarFloresta(jogador.id, alvo);
            estado.recolherRecursos(jogador.id);
            break;
          }
          case "colocar-em-jogo":
            for (const forte of estado.fortesParaConcluir()) estado.concluirForte(jogador.id, forte.id);
            if (estado.locaisDoHeroi().length) estado.colocarHeroi(estado.locaisDoHeroi()[0]);
            estado.colocarOperario(jogador.id, estado.locaisParaColocarOperario()[0]);
            for (const id of estado.quarteisConcluidos(jogador.id)) {
              estado.colocarInfantaria(jogador.id, id, estado.locaisParaColocarInfantaria(id)[0]);
            }
            for (const id of estado.edificiosDistanciaConcluidos(jogador.id)) {
              estado.colocarDistancia(jogador.id, id, estado.locaisParaColocarDistancia(id)[0]);
            }
            for (const id of estado.edificiosVoadoraConcluidos(jogador.id)) {
              estado.colocarVoadora(jogador.id, id, estado.locaisParaColocarVoadora(id)[0]);
            }
            for (const obra of estado.construcoesDoJogador(jogador.id)) estado.concluirQuartel(jogador.id, obra.id);
            estado.encerrarColocacao(jogador.id);
            break;
          case "compra":
            while (estado.revelarPontoDeVitoria(jogador.id)) { /* revela toda a mão de pontuação */ }
            if (estado.cartasFase.podeUsarRecursos(jogador.id)) {
              const { ouro, madeira } = jogador.recursos;
              estado.cartasFase.usarRecursos(jogador.id, madeira < ouro ? "madeira" : "ouro");
            }
            if (!estado.reviverHeroi()) this.comprar(estado, jogador);
            estado.encerrarCompra(jogador.id);
            break;
        }
      }, 350);
    };
    let aguardandoCampo = false;
    let aguardandoCombate = false;
    estado.eventos.on("combate:mudou", () => {
      const jogador = estado.jogadorAtual;
      const turno = estado.turno;
      const batalha = estado.batalhaAtual;
      if (estado.combateAutomatico && (batalha || !estado.camposDeBatalha().length)) {
        if (aguardandoCombate) return;
        aguardandoCombate = true;
        (TD.relogio?.agendar ?? setTimeout)(() => {
          aguardandoCombate = false;
          if (!estado.combateAutomatico || estado.batalhaAtual !== batalha || estado.jogadorAtual !== jogador ||
              estado.turno !== turno) return;
          if (!batalha) estado.confirmarRetiradaOperarios();
          else if (batalha.encerrada) estado.continuarAposBatalha();
          else estado.rolarBatalha();
        }, 220);
        return;
      }
      if (aguardandoCampo || jogador.ehHumano || !estado.combateEmResolucao || estado.batalhaAtual ||
          !estado.camposDeBatalha().length) return;
      aguardandoCampo = true;
      (TD.relogio?.agendar ?? setTimeout)(() => {
        aguardandoCampo = false;
        if (estado.jogadorAtual !== jogador || estado.turno !== turno || !estado.combateEmResolucao || estado.batalhaAtual) return;
        const campos = estado.camposDeBatalha();
        if (campos.length) estado.iniciarBatalha(new TD.MovimentoIA(estado, jogador).escolherCampo(campos));
      }, 350);
    });
    estado.eventos.on("turno:mudou", agendar);
    if (!retomada) agendar();
  },

  alvoDosRaios(estado) {
    const { alvos } = estado.opcoesDeRaios();
    const valor = ([id, tropas]) => estado.pontosDoTerritorio(estado.tabuleiro.obter(id)) * 3 + tropas.length;
    return [...alvos].sort((a, b) => valor(b) - valor(a))[0][0];
  },

  baixaDosRaios(estado, alvos) {
    const custo = u => u.heroi ? (u.vida - u.ferimentos > 1 ? 0 : 100) : estado.perfilUnidade(u.tipo, u.jogadorId).forca;
    return [...alvos].sort((a, b) => custo(a) - custo(b))[0];
  },

  comprar(estado, jogador) {
    // Antecipar um edifício sem consumir a compra normal.
    if (estado.habilidadeRacial("azul") && jogador.recursos.ouro >= 5 && jogador.recursos.madeira >= 5) {
      const tipo = ["distancia", "voadora", "infantaria"].find(t =>
        !estado.construcoesDoJogador(jogador.id, t).length &&
        !estado.avaliarSelecaoDeCompra("construcao", [t], true).impedimento);
      if (tipo) estado.confirmarSelecaoDeCompra(jogador.id, "construcao", [tipo], true);
    }
    const evoluiuInfantaria = estado.evoluirInfantaria(jogador.id);
    const evoluiuDistancia = estado.evoluirDistancia(jogador.id);
    const evoluiuVoadora = estado.evoluirVoadora(jogador.id);
    if (evoluiuInfantaria || evoluiuDistancia || evoluiuVoadora) return;
    // Anexa o próximo quartel necessário e preserva recursos para um treino futuro.
    const { ouro, madeira } = jogador.recursos;
    const { quarteisParaEvoluir } = estado.perfilInfantaria(jogador.id);
    const quarteisComObras = 1 + estado.construcoesDoJogador(jogador.id, "infantaria").length;
    if (quarteisComObras < quarteisParaEvoluir &&
        ouro >= TD.Construcoes.custoEmOuro + TD.Infantaria.custoEmOuro &&
        madeira >= TD.Construcoes.custoEmMadeira + TD.Infantaria.custoEmMadeira &&
        (estado.construirQuartel(jogador.id) || estado.cartasFase.usarObraEspectral(jogador.id, "infantaria"))) return;
    if (!estado.fortesDoJogador(jogador.id).length &&
        ouro >= TD.Construcoes.custoEmOuro + TD.Combate.custoEvolucao.ouro &&
        madeira >= TD.Construcoes.custoEmMadeira + TD.Combate.custoEvolucao.madeira) {
      const local = estado.locaisParaConstruirForte().find(id => !estado.tabuleiro.obter(id).cidade &&
        !estado.unidadesDeCombate.some(u => u.territorioId === id && !estado.saoAliados(u.jogadorId, jogador.id)));
      if (local && estado.construirForte(jogador.id, local)) return;
    }
    const { edificiosParaEvoluir } = estado.perfilUnidade("distancia", jogador.id);
    if (estado.construcoesDoJogador(jogador.id, "distancia").length < edificiosParaEvoluir &&
        ouro >= TD.Construcoes.custoEmOuro + TD.Distancia.custoEmOuro &&
        madeira >= TD.Construcoes.custoEmMadeira + TD.Distancia.custoEmMadeira &&
        (estado.construirEdificioDistancia(jogador.id) || estado.cartasFase.usarObraEspectral(jogador.id, "distancia"))) return;
    const { edificiosParaEvoluir: edificiosAereos } = estado.perfilUnidade("voadora", jogador.id);
    if (estado.construcoesDoJogador(jogador.id, "voadora").length < edificiosAereos &&
        ouro >= TD.Construcoes.custoEmOuro + TD.Voadora.custoEmOuro &&
        madeira >= TD.Construcoes.custoEmMadeira + TD.Voadora.custoEmMadeira &&
        (estado.construirEdificioVoadora(jogador.id) || estado.cartasFase.usarObraEspectral(jogador.id, "voadora"))) return;
    if (estado.podePesquisar() && (!estado.podeTreinarOperario() ||
        (estado.experiencia.get(jogador.id).mao.length < 3 && estado.operarios.filter(o => o.jogadorId === jogador.id).length >= 2))) {
      estado.recrutar(jogador.id, [{ tipo: "pesquisa", id: "operarios", quantidade: estado.podePesquisar(2) ? 2 : 1 }]);
    } else estado.treinarOperario(jogador.id);
    for (const id of estado.quarteisConcluidos(jogador.id)) estado.treinarInfantaria(jogador.id, id);
    for (const id of estado.edificiosDistanciaConcluidos(jogador.id)) estado.treinarDistancia(jogador.id, id);
    for (const id of estado.edificiosVoadoraConcluidos(jogador.id)) estado.treinarVoadora(jogador.id, id);
  },

  async mover(estado, animarMovimento, mostrarAltar) {
    const { jogadorAtual: jogador, turno } = estado;
    const aindaNoMovimento = () => estado.fase === "movimento" && estado.jogadorAtual === jogador &&
      estado.turno === turno && !estado.combateEmResolucao;
    if (estado.altarDeChamas) {
      const valor = u => (u.territorioId === estado.altarDeChamas ? 10 : 0) + estado.perfilUnidade(u.tipo, u.jogadorId).forca;
      const alvo = estado.alvosDoAltar().sort((a, b) => valor(b) - valor(a))[0];
      if (alvo) {
        const resultado = estado.tentarConversao(alvo);
        if (resultado && mostrarAltar) {
          await mostrarAltar(alvo, resultado);
          if (!aindaNoMovimento()) return;
        } else resultado?.converter?.();
      }
    }
    await this.moverOperarios(estado, animarMovimento, aindaNoMovimento);
    if (!aindaNoMovimento()) return;

    const estrategia = new TD.MovimentoIA(estado, jogador);
    for (let escolha = estrategia.melhorMovimento(); escolha; escolha = estrategia.melhorMovimento()) {
      const { unidade, destino } = escolha;
      await animarMovimento(unidade, destino.caminho);
      if (!aindaNoMovimento()) return;
      const levar = estado.podeEscoltar([unidade]) &&
        estrategia._distancia(destino.territorio.id, estado.dragoes.mae.territorioId, unidade.tipo) <
        estrategia._distancia(unidade.territorioId, estado.dragoes.mae.territorioId, unidade.tipo);
      if (!estado.moverPeca(destino.territorio.id, unidade.id, estado.elementos ? estado.elementosDisponiveis([unidade]) : levar)) break;
      await estado.cartasFase.aguardarApelo();
      if (!aindaNoMovimento()) return;
    }
    // Recuar para uma clareira protegida quando houver inimigos ao lado.
    for (const estrutura of estado.estruturasElficas()) {
      const ameacas = id => estado.unidadesDeCombate.filter(u => !estado.saoAliados(u.jogadorId, jogador.id) &&
        estado.tabuleiro.obter(id).vizinhos.some(v => v.id === u.territorioId)).length;
      if (!ameacas(estrutura.territorioId)) continue;
      const segura = estrutura.destinos.find(t => t.tipo === "vazio" && !ameacas(t.id) &&
        estado.unidadesDeCombate.some(u => u.jogadorId === jogador.id && u.territorioId === t.id));
      if (segura) estado.moverEstrutura(estrutura.id, segura.id);
    }
    estado.avancarTurno();
  },

  async moverOperarios(estado, animarMovimento, aindaNoMovimento) {
    const jogador = estado.jogadorAtual;
    const operarios = estado.operariosLivres.filter(o => o.jogadorId === jogador.id);
    if (estado.marcha?.id === jogador.id) {
      const locais = estado.marcha.locais;
      const invocar = [locais.A,locais.B,locais.C].filter(Boolean);
      const rotas = new TD.MovimentoIA(estado,jogador);
      for (const o of operarios) {
        const atual = o.territorioId;
        const evoluir = estado.turno % 4 === 3 && o.numero === 1;
        if (!evoluir && invocar.includes(atual) && estado.unidadesDeCombate.filter(u => u.territorioId === atual).length < 3) continue;
        const metas = (evoluir ? [locais.D,locais.E,...invocar] : [locais.C,...invocar])
          .filter(t => t && !operarios.some(outro => outro.territorioId === t));
        if (!metas.length) continue;
        const distancia = t => rotas._distancia(t,metas[0],"infantaria");
        const destino = estado.destinosDoOperario(o).filter(d => distancia(d.territorio.id)<distancia(atual))
          .sort((a,b) => distancia(a.territorio.id)-distancia(b.territorio.id))[0];
        if (!destino) continue;
        await animarMovimento(o,destino.caminho);
        if (!aindaNoMovimento()) return;
        estado.moverOperario(destino.territorio.id,o.id);
      }
      return;
    }
    const comTrabalhador = estado.cartasFase.locaisDeRapidez(jogador.id).find(id => operarios.some(o => o.territorioId === id &&
      !["mina", "floresta"].includes(estado.tabuleiro.obter(id).tipo)));
    if (comTrabalhador) estado.cartasFase.usarRapidez(jogador.id, comTrabalhador);
    const ocupacao = { floresta: 0, mina: 0 };
    for (const operario of operarios) {
      const tipo = estado.tabuleiro.obter(operario.territorioId).tipo;
      if (Object.hasOwn(ocupacao, tipo) && estado.exaustaoPorTerritorio.get(operario.territorioId) !== "total") {
        ocupacao[tipo]++;
      }
    }

    for (const operario of operarios) {
      const origem = estado.tabuleiro.obter(operario.territorioId);
      if (Object.hasOwn(ocupacao, origem.tipo) && estado.exaustaoPorTerritorio.get(origem.id) !== "total") continue;
      const destinos = estado.destinosDoOperario(operario)
        .filter(({ territorio }) => Object.hasOwn(ocupacao, territorio.tipo) &&
          estado.exaustaoPorTerritorio.get(territorio.id) !== "total" &&
          estado.operariosEm(territorio.id).filter(o => estado.saoAliados(o.jogadorId, jogador.id)).length < 3)
        .sort((a, b) => ocupacao[a.territorio.tipo] - ocupacao[b.territorio.tipo] || a.passos - b.passos);
      const destino = destinos[0];
      if (!destino) continue;
      await animarMovimento(operario, destino.caminho);
      if (!aindaNoMovimento()) return;
      const territorio = destino.territorio;
      if (estado.moverOperario(territorio.id, operario.id)) ocupacao[territorio.tipo]++;
    }
  }
};
