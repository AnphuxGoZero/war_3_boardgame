// Nível 1. Fotos do lote 01, posições da esquerda para a direita.
TD.Herois = (() => {
  function ficha(id, nome, tipo, forca, vida, foto, coluna) {
    return { id, nome, tipo, forca, vida, foto, coluna };
  }
  // Centros dos retratos na folha enviada pelo jogador (855 × 465).
  const centros = {
    arquimago: [262,46], mago: [262,326], paladino: [627,232], rei: [262,232],
    vidente: [171,326], mestre: [171,232], tauren: [536,232], sombras: [536,326],
    sacerdotisa: [718,232], bosque: [718,139], demonios: [445,139], guardia: [627,139],
    terror: [171,139], cavaleiro: [353,419], lich: [445,232], cripta: [353,232]
  };
  function posicaoRetrato(id) {
    const [x, y] = centros[id];
    return (x - 40) * 100 / (855 - 80) + "% " + (y - 40) * 100 / (465 - 80) + "%";
  }
  const d = "Distância", i = "Corpo a corpo";
  const cartas = {
    azul: [
      ficha("arquimago", "Arquimago", d, 2, 2, 8, 0),
      ficha("mago", "Mago de Sangue", d, 3, 2, 8, 1),
      ficha("paladino", "Paladino", i, 3, 2, 8, 2),
      ficha("rei", "Rei da Montanha", i, 4, 2)
    ],
    rubra: [
      ficha("vidente", "Vidente", d, 3, 2, 6, 0),
      ficha("mestre", "Mestre das Lâminas", i, 3, 3, 6, 1),
      ficha("tauren", "Chefe Tauren", i, 4, 2, 6, 2),
      ficha("sombras", "Caçador das Sombras", i, 3, 3)
    ],
    elfos: [
      ficha("sacerdotisa", "Sacerdotisa da Lua", d, 3, 3, 1, 0),
      ficha("bosque", "Guardião do Bosque", d, 2, 3, 1, 1),
      ficha("demonios", "Caçador de Demônios", i, 3, 2, 1, 2),
      ficha("guardia", "Guardiã", i, 3, 2)
    ],
    "mortos-vivos": [
      ficha("terror", "Senhor do Terror", i, 3, 2, 4, 0),
      ficha("cavaleiro", "Cavaleiro da Morte", i, 2, 3, 4, 1),
      ficha("lich", "Lich", d, 2, 2, 4, 2),
      ficha("cripta", "Senhor das Criptas", i, 2, 4)
    ]
  };
  const carta = (j, id) => cartas[j.faccao].find(c => c.id === id);

  // Pares de força e vida nos níveis 2 e 3. Fontes em EXPANSAO.md.
  const niveis = {
    arquimago: [[3,2], [3,3]], mago: [[3,3], [4,3]], paladino: [[3,3], [4,3]], rei: [[4,3], [4,4]],
    vidente: [[3,2], [3,2]], mestre: [[3,4], [4,4]], tauren: [[4,3], [5,3]],
    sombras: [[4,3], [4,4]],
    sacerdotisa: [[3,4], [4,4]], bosque: [[3,3], [3,4]], demonios: [[4,2], [4,3]], guardia: [[3,3], [4,3]],
    terror: [[3,3], [4,3]], cavaleiro: [[3,3], [3,4]], lich: [[3,2], [3,3]], cripta: [[3,4], [3,5]]
  };

  // Centros das fichas na foto 4 do lote de criaturas.
  function invocacao(nome, forca, dados, x, y, custo = 2) {
    return { nome, custo, etapa: "rodada", nivel: 2,
      invocacao: { nome, tipo: "infantaria", forca, dados, foto: 4, x, y, revelada: true } };
  }

  const poderes = {
    arquimago: [
      { nome: "Teleporte em Massa", nivel: 3, custo: 4, etapa: "mover", teleporte: true },
      invocacao("Elemental de Água", 3, 2, 732, 701),
      { nome: "Nevasca", nivel: 2, custo: 2, etapa: "rodada", area: "territorio" }
    ],
    mago: [
      { nome: "Fênix", nivel: 3, custo: 4, etapa: "rodada", fenix: true,
        invocacao: { nome: "Fênix", tipo: "infantaria", forca: 4, dados: 2, revelada: true } },
      { nome: "Banimento", custo: 2, nivel: 2, etapa: "rodada", banimento: true },
      { nome: "Sifão de Mana", nivel: 2, etapa: "inicio" },
      { nome: "Golpe Flamejante", custo: 1, etapa: "fim-rodada", area: "territorio", excluirConjurador: true, acerto: 1 }],
    lich: [
      { nome: "Morte e Decomposição", nivel: 3, custo: 4, etapa: "fim-rodada", area: "territorio", excluirConjurador: true, acerto: 3, decomposicao: true },
      { nome: "Ritual Sombrio", nivel: 2, etapa: "pagamento", desconto: 4 },
      { nome: "Nova Congelante", custo: 1, etapa: "fim-rodada", area: "territorio", acerto: 1, congela: true },
      { nome: "Armadura de Gelo", nivel: 2, custo: 2, etapa: "rodada", gelo: true }
    ],
    sacerdotisa: [{ nome: "Chuva de Estrelas", nivel: 3, custo: 4, etapa: "rodada", area: "estrelas", acerto: 1 },
      { nome: "Flechas Ardentes", nivel: 2, custo: 2, etapa: "rodada", flechas: true }],
    terror: [
      { nome: "Inferno", nivel: 3, custo: 4, etapa: "rodada", inferno: true, acerto: 1, invocacao: { nome: "Infernal", tipo: "infantaria", forca: 3, dados: 3, revelada: true } },
      { nome: "Sono", nivel: 2, custo: 2, etapa: "rodada", sono: true },
      { nome: "Aura Vampírica", nivel: 2, etapa: "passiva" },
      { nome: "Enxame de Carniça", custo: 1, etapa: "fim-rodada", area: "inimigos", acerto: 1 }],
    guardia: [{ nome: "Vingança", nivel: 3, custo: 4, etapa: "rodada", vinganca: true, invocacao: { nome: "Espírito de Vingança", tipo: "infantaria", forca: 5, dados: 1, revelada: true } },
      { nome: "Translocação", nivel: 2, etapa: "permanente" },
      { nome: "Golpe Sombrio", nivel: 2, custo: 2, etapa: "rodada", sombra: true },
      { nome: "Leque de Facas", custo: 1, etapa: "fim-rodada", area: "inimigos" }],
    cripta: [
      { nome: "Enxame de Gafanhotos", nivel: 3, custo: 4, etapa: "rodada", gafanhotos: true, acerto: 2 },
      { nome: "Carapaça Espinhosa", nivel: 2, etapa: "passiva" },
      { ...invocacao("Besouro Carniceiro", 1, 4, 595, 160), besouro: true },
      { nome: "Empalar", custo: 1, etapa: "fim-rodada", area: "terrestre", acerto: 4 }],
    rei: [
      { nome: "Avatar", nivel: 3, custo: 4, etapa: "inicio", avatar: true },
      { nome: "Martelo da Tempestade", custo: 1, etapa: "martelo", martelo: true },
      { nome: "Trovoada", nivel: 2, custo: 2, etapa: "fim-rodada", area: "inimigos" }],
    demonios: [{ nome: "Metamorfose", nivel: 3, custo: 4, etapa: "inicio", metamorfose: true },
      { nome: "Evasão", nivel: 2, etapa: "passiva" },
      { nome: "Imolação", nivel: 2, custo: 2, etapa: "fim-rodada", area: "inimigos" }],
    mestre: [
      invocacao("Imagem Espelhada", 0, 1, 290, 440, 0),
      { nome: "Caminhar no Vento", custo: 0, etapa: "fim-rodada", movimento: true },
      { nome: "Tempestade de Lâminas", nivel: 3, custo: 4, etapa: "rodada", area: "inimigos", acerto: 3 }
    ],
    vidente: [
      { nome: "Terremoto", nivel: 3, custo: 4, etapa: "fim-movimento" },
      invocacao("Espírito Feral", 4, 1, 587, 440),
      { nome: "Corrente de Raios", nivel: 2, custo: 2, etapa: "fim-rodada", area: "corrente" }
    ],
    tauren: [{ nome: "Reencarnação", nivel: 3, custo: 4, etapa: "reacao" },
      { nome: "Aura de Resistência", nivel: 2, etapa: "permanente" },
      { nome: "Onda de Choque", custo: 1, etapa: "fim-rodada", area: "inimigos" }],
    paladino: [
      { nome: "Ressurreição", nivel: 3, custo: 4, etapa: "fim-rodada", ressurreicao: true },
      { nome: "Luz Sagrada", custo: 1, etapa: "defesa" },
      { nome: "Escudo Divino", nivel: 2, custo: 2, etapa: "rodada", escudo: true },
      { nome: "Aura de Devoção", nivel: 2, etapa: "permanente" }
    ],
    cavaleiro: [
      { nome: "Animar Mortos", nivel: 3, custo: 4, etapa: "rodada", zumbis: true, invocacao: { nome: "Zumbi", tipo: "infantaria", forca: 1, dados: 1, revelada: true } },
      { nome: "Pacto da Morte", nivel: 2, etapa: "mover", custo: 0 },
      { nome: "Aura Profana", nivel: 2, etapa: "permanente" },
      { nome: "Espiral da Morte", custo: 1, etapa: "defesa" }],
    sombras: [
      { nome: "Grande Vodu", nivel: 3, custo: 4, etapa: "rodada", vodu: true },
      { nome: "Onda de Cura", custo: 1, etapa: "defesa" },
      { nome: "Hex", custo: 2, etapa: "rodada", nivel: 2 },
      invocacao("Totem da Serpente", 2, 3, 864, 440)
    ],
    bosque: [{ nome: "Tranquilidade", nivel: 3, custo: 4, etapa: "rodada", tranquilidade: true },
      { nome: "Aura de Espinhos", nivel: 2, etapa: "passiva" },
      { ...invocacao("Força da Natureza", 2, 1, 435, 701), natureza: true },
      { nome: "Raízes Enredantes", custo: 1, etapa: "rodada" }]
  };

  const passivasDeArea = {
    rei: "Pancada", mestre: "Golpe Crítico",
    tauren: "Pisada de Guerra", sacerdotisa: "Aura de Precisão"
  };

  function areaDoHeroi(id, nivel) {
    return nivel >= 2 ? passivasDeArea[id] : undefined;
  }

  function atributos(f, nivel) {
    if (!f || !Number.isInteger(nivel) || nivel < 1 || nivel > 3) return null;
    const [forca, vida] = nivel === 1 ? [f.forca, f.vida] : niveis[f.id][nivel - 2];
    return { nivel, forca, vida };
  }

  function painel(titulo, aviso, opcoes, acao) {
    const janela = document.createElement("dialog");
    janela.className = "painel-herois";
    janela.innerHTML = '<h2></h2><p></p><div class="lista-herois"></div><footer><button></button></footer>';
    janela.querySelector("h2").textContent = titulo;
    janela.querySelector("p").textContent = aviso;
    janela.setAttribute("aria-label", titulo);
    const confirmar = janela.querySelector("footer button");
    confirmar.textContent = acao;
    TD.Interface.ativarConsultaMagias();
    const escolha = opcoes.some(o => !o.dono);
    confirmar.disabled = escolha;
    if (escolha) {
      const tituloPainel = janela.querySelector("h2");
      tituloPainel.tabIndex = -1;
      tituloPainel.autofocus = true;
    }
    let selecionado;
    for (const { ficha: f, dono, cor } of opcoes) {
      const item = document.createElement(escolha ? "div" : "article");
      const ficha = document.createElement(escolha ? "button" : "div");
      ficha.className = "dados-escolha";
      item.append(ficha);
      item.style.setProperty("--tom", cor);
      ficha.innerHTML = '<span class="retrato-heroi"></span><span><strong></strong><small></small><span></span></span>';
      const retrato = ficha.firstElementChild;
      retrato.style.backgroundPosition = posicaoRetrato(f.id);
      item.querySelector("small").textContent = dono ? f.tipo + " · " + dono : f.tipo;
      item.querySelector("strong").textContent = f.nome;
      ficha.querySelector("small + span").innerHTML = f.situacao || `Força ${f.forca} · ${vidaVisual(f)}`;
      item.insertAdjacentHTML("beforeend", TD.Interface.magiasDoHeroi(f.id, { ...f, nivel: f.nivel || 1 }, undefined, escolha));
      if (escolha) {
        retrato.insertAdjacentHTML("beforeend", vidaVisual(f));
        ficha.querySelector("small + span").textContent = "Força " + f.forca;
        ficha.setAttribute("aria-pressed", "false");
        ficha.onclick = () => {
          selecionado = f.id;
          for (const b of item.parentElement.children) b.firstElementChild.setAttribute("aria-pressed", String(b === item));
          confirmar.disabled = false;
        };
      }
      janela.querySelector(".lista-herois").append(item);
    }
    document.body.append(janela);
    janela.oncancel = e => { if (acao !== "Voltar") e.preventDefault(); };
    if (acao !== "Voltar") {
      const sair = document.createElement("a");
      sair.href = "index.html";
      sair.className = "btn-salvar-partida";
      sair.textContent = "Voltar ao menu";
      confirmar.before(sair);
    }
    return new Promise(resolve => {
      confirmar.onclick = () => janela.close();
      janela.onclose = () => { janela.remove(); resolve(selecionado); };
      janela.showModal();
    });
  }

  function escolherRetorno(estado, mostrarAltar) {
    const h = estado.altarDoJogador();
    const janela = document.createElement("dialog");
    janela.className = "painel-herois decisao-heroi evolucao-heroi retorno-heroi";
    janela.setAttribute("aria-label", "Reviver " + h.nome);
    janela.style.setProperty("--tom", estado.jogadorAtual.cor);
    const icone = id => `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${id}"/></svg>`;
    const emblema = nivel => icone(TD.iconeDaMiniatura("heroi", nivel));
    janela.innerHTML = `<header><div class="retrato-heroi">${emblema(h.nivel)}</div>
      <div><small>Reviver herói</small><h2></h2><span>Nível ${h.nivel}</span></div></header>
      ${h.nivel > 1 ? "<p>Se escolher um nível menor, será preciso conquistar novamente os níveis perdidos.</p>" : ""}
      <footer><button type="button">Cancelar</button><button type="button" disabled>Confirmar</button></footer>`;
    janela.querySelector("h2").textContent = h.nome;
    janela.querySelector(".retrato-heroi").style.backgroundPosition = posicaoRetrato(estado.herois.get(h.jogadorId));
    const [cancelar, confirmar] = janela.querySelectorAll("footer button");
    let selecionado;
    cancelar.onclick = () => janela.close();
    for (let nivel = h.nivel; nivel >= 1; nivel--) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "custo-retorno";
      botao.setAttribute("aria-label", `Reviver no nível ${nivel} por ${nivel} de ouro e ${nivel} de madeira`);
      botao.innerHTML = `${emblema(nivel)}<span>Nível ${nivel}</span>
        ${icone("ic-recurso-ouro")}${nivel}${icone("ic-recurso-madeira")}${nivel}`;
      botao.disabled = !estado.podeReviverHeroi(nivel);
      botao.setAttribute("aria-pressed", "false");
      botao.onclick = () => {
        selecionado = nivel;
        janela.querySelectorAll(".custo-retorno").forEach(b => b.setAttribute("aria-pressed", String(b === botao)));
        confirmar.disabled = false;
      };
      cancelar.before(botao);
    }
    confirmar.onclick = async () => {
        const nivel = selecionado;
        const { jogadorAtual, turno } = estado;
        if (!estado.reviverHeroi(nivel)) return;
        janela.oncancel = evento => evento.preventDefault();
        janela.querySelectorAll("button").forEach(b => b.disabled = true);
        const retrato = janela.querySelector(".retrato-heroi");
        retrato.innerHTML = emblema(nivel);
        janela.querySelector("small").textContent = "Herói revivido";
        janela.querySelector("header div:last-child span").textContent = "Nível " + nivel + " · Retorna no próximo turno";
        if (!TD.animacoesReduzidas) {
          janela.classList.add("revivendo");
          await Promise.allSettled(retrato.getAnimations({subtree:true}).map(a => a.finished));
        }
        const origem = retrato.getBoundingClientRect();
        janela.close();
        if (mostrarAltar && estado.jogadorAtual === jogadorAtual && estado.turno === turno && estado.fase === "compra") {
          await mostrarAltar(jogadorAtual, origem);
        }
        if (estado.fase === "compra" && estado.jogadorAtual === jogadorAtual &&
            estado.turno === turno) {
          estado.encerrarCompra(jogadorAtual.id);
        }
    };
    janela.onclose = () => janela.remove();
    document.body.append(janela);
    janela.showModal();
  }

  function oferecerNivel(estado, { jogador, h, proximo, pelaFicha = false }) {
    const janela = document.createElement("dialog");
    janela.className = "painel-herois decisao-heroi evolucao-heroi";
    janela.setAttribute("aria-label", "Evolução de " + h.nome);
    janela.style.setProperty("--tom", jogador.cor);
    const vida = u => vidaVisual({ vida: u.vida, ferimentos: h.ferimentos });
    const linha = (nome, antes, depois) => `<tr><th scope="row">${nome}</th><td>${antes}</td>
      <td aria-hidden="true">→</td><td class="${antes !== depois ? "ganho" : ""}">${depois}</td></tr>`;
    const emblema = nivel => "#" + TD.iconeDaMiniatura("heroi", nivel);
    janela.innerHTML = `<header><div class="retrato-heroi"><svg viewBox="0 0 40 40" aria-hidden="true">
      <use href="${emblema(h.nivel)}"/></svg></div>
      <div><small>Evolução do herói</small><h2></h2><span></span></div></header>
      <table><thead><tr><td></td><th>Atual</th><td></td><th>Após evoluir</th></tr></thead>
      <tbody>${linha("Nível",h.nivel,proximo.nivel)}${linha("Força",h.forca,proximo.forca)}
      ${linha("Vida",vida(h),vida(proximo))}</tbody></table>
      ${h.ferimentos ? "<p>Os ferimentos serão mantidos.</p>" : ""}
      <footer><button>Agora não</button><button>Evoluir · 2 XP</button></footer>`;
    janela.querySelector("h2").textContent = h.nome;
    janela.querySelector("header span").textContent = h.xp + " XP disponíveis";
    const retrato = janela.querySelector(".retrato-heroi");
    retrato.style.backgroundPosition = posicaoRetrato(estado.herois.get(h.jogadorId));
    const [voltar, evoluir] = janela.querySelectorAll("button");
    voltar.onclick = () => janela.close();
    janela.onclose = () => {
      janela.remove();
      const aceitar = janela.returnValue === "evoluir";
      if (pelaFicha) {
        if (aceitar) estado.evoluirPelaFicha(h);
      } else estado.decidirEvolucao(h.id, aceitar);
    };
    evoluir.onclick = async () => {
      voltar.disabled = evoluir.disabled = true;
      janela.oncancel = evento => evento.preventDefault();
      const selo = retrato.querySelector("svg");
      const animar = !TD.animacoesReduzidas;
      if (animar) {
        retrato.animate([{transform:"scale(1)"},{transform:"scale(1.1)",filter:"brightness(1.6)"},{transform:"scale(1)"}], 680);
        await selo.animate([{transform:"rotateY(0)"},{transform:"rotateY(90deg)"}], 220).finished;
      }
      selo.querySelector("use").setAttribute("href", emblema(proximo.nivel));
      const destaque = janela.querySelector("small");
      destaque.classList.add("nivel-alcancado");
      destaque.textContent = "Nível " + proximo.nivel;
      janela.querySelector("header span").textContent = "Evolução concluída";
      if (animar) {
        selo.animate([{transform:"rotateY(-90deg)"},{transform:"scale(1.35)",filter:"drop-shadow(0 0 6px gold)"},{transform:"scale(1)"}], 600);
        destaque.animate([{transform:"scale(.8)"},{transform:"scale(1.08)"},{transform:"scale(1)"}], 420);
      }
      await new Promise(resolve => TD.relogio.agendar(resolve, 1200));
      janela.close("evoluir");
    };
    document.body.append(janela);
    janela.showModal();
  }

  function vidaVisual({ vida, ferimentos = 0 }) {
    const atual = Math.max(0, vida - ferimentos);
    return `<span class="vida-heroi" role="img" aria-label="Vida ${atual}/${vida}"><i aria-hidden="true">${"♥".repeat(atual)}</i><i aria-hidden="true" class="ferimentos">${"♥".repeat(vida - atual)}</i></span>`;
  }

  function situacao(estado, j) {
    const h = estado.fichasHerois.find(u => u.jogadorId === j.id);
    if (!h) return "";
    if (h.turnoDisponivel) return `Nível ${h.nivel} · Em treino no altar`;
    if (h.territorioId == null) return `Nível ${h.nivel} · Fora de combate`;
    return `Nív. ${h.nivel} · Força ${h.forca} · ${vidaVisual(h)} · ${h.xp} XP`;
  }

  function revelar(estado, inicio = false) {
    return painel("Heróis escolhidos", "Movimento de até 2 casas",
      estado.jogadores.map(j => ({
        ficha: { ...carta(j, estado.herois.get(j.id)), situacao: situacao(estado, j), nivel: estado.altarDoJogador(j)?.nivel }, dono: j.nome + (j.ehHumano ? "" : " · IA"), cor: j.cor
      })), inicio ? "Continuar" : "Voltar");
  }

  // Adversários fixos da Batalha teste.
  const heroisDoDuelo = {
    azul: "arquimago", rubra: "sombras", elfos: "sacerdotisa", "mortos-vivos": "lich"
  };

  async function escolher(estado) {
    const locais = estado.jogadores.filter(j => j.ehHumano);
    for (const j of estado.jogadores) {
      const lista = cartas[j.faccao];
      let id;
      if (j.ehHumano) {
        const nome = TD.CONFIG.faccoes[j.faccao].nome;
        if (locais.length > 1) await painel(j.nome, "Passe o aparelho para quem joga com " + nome + ".", [], "Estou pronto");
        id = await painel(nome, "Escolha seu herói · Nível 1",
          lista.map(f => ({ ficha: f, cor: j.cor })), "Confirmar");
      } else id = lista[Math.floor(Math.random() * lista.length)].id;
      estado.herois.set(j.id, id);
    }
    if (locais.length > 1) await painel("Escolhas concluídas", "Todos podem olhar agora.", [], "Revelar heróis");
    estado.posicionarHerois();
    await revelar(estado, true);
  }
  function escolherParaTeste(jogador, nivel = 2) {
    const opcoes = cartas[jogador.faccao].map(f => ({
      ficha: { ...f, ...atributos(f, nivel) }, cor: jogador.cor
    }));
    return painel("Escolha seu herói", "Nível " + nivel, opcoes, "Confirmar");
  }

  function prepararTeste(estado, centro, escolhido, nivel = 2) {
    for (const j of estado.jogadores) estado.herois.set(j.id, (j.ehHumano && escolhido) || heroisDoDuelo?.[j.faccao] || cartas[j.faccao][0].id);
    estado.posicionarHerois();
    for (const h of estado.fichasHerois) Object.assign(h, estado.atributosHeroi(h, nivel), { territorioId: centro });
  }

  return { centroRetrato: id => centros[id], vidaVisual, cartas, carta, escolherParaTeste, prepararTeste, posicaoRetrato, poderes, areaDoHeroi, atributos, escolher, revelar, oferecerNivel, escolherRetorno };
})();
