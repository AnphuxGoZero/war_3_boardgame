/**
 * ui.js — Barra lateral, painel do território, indicador e botão de turno.
 * Só lê o estado e se atualiza quando recebe eventos.
 */
window.TD = window.TD || {};

// O menu usa o relógio do navegador. A partida desconta o tempo em pausa.
TD.relogio = (() => {
  const tarefas = new Set();
  const animacoes = new Set();
  let pausa = null, descontado = 0;
  const agora = () => (pausa ?? performance.now()) - descontado;
  function iniciar(tarefa) {
    const executar = () => {
      tarefas.delete(tarefa);
      if (tarefa.quadro) tarefa.acao(agora());
      else tarefa.acao();
    };
    tarefa.id = tarefa.quadro ? requestAnimationFrame(executar)
      : setTimeout(executar, Math.max(0, tarefa.fim - agora()));
  }
  function agendar(acao, ms = 0, quadro = false) {
    const tarefa = { acao, fim: agora() + ms, quadro };
    tarefas.add(tarefa);
    if (pausa === null) iniciar(tarefa);
    return tarefa;
  }
  function suspender(tarefa) {
    if (tarefa.quadro) cancelAnimationFrame(tarefa.id);
    else clearTimeout(tarefa.id);
  }
  function pausar(ativa) {
    if (ativa === (pausa !== null)) return;
    if (ativa) {
      pausa = performance.now();
      tarefas.forEach(suspender);
      for (const a of document.getAnimations()) {
        if (a.playState !== "running" || a.effect?.target?.closest(".menu-mobile, #opcoes-partida, #ajustes-partida, #tela-salvamentos")) continue;
        animacoes.add(a);
        a.pause();
      }
    } else {
      descontado += performance.now() - pausa;
      pausa = null;
      for (const a of animacoes) if (a.playState === "paused") a.play();
      animacoes.clear();
      tarefas.forEach(iniciar);
    }
  }
  return { agora, agendar, pausar, quadro: acao => agendar(acao, 0, true),
    cancelar(tarefa) { if (tarefas.delete(tarefa)) suspender(tarefa); },
    get pausado() { return pausa !== null; }
  };
})();

// Símbolos em uma grade de 32 unidades, compartilhados pelos cartões e pelo combate.
const descricoesElfos3 = {
  "Metamorfose": "Ganhe 1 de força e 1 de vida e ataque à distância com 4 dados até o fim da batalha. Se sobreviver, cure 1 ferimento antes de perder os bônus.",
  "Tranquilidade": "Evite automaticamente as próximas 3 baixas do seu exército nesta rodada, mesmo em etapas diferentes.",
  "Chuva de Estrelas": "Role um dado por inimigo no campo e nos flancos. Cada 1 causa uma baixa na unidade atingida.",
  "Vingança": "Invoque um Espírito de Vingança na casa da Guardiã (força 5, 1 dado). Se ele morrer, retorna no início da rodada seguinte se a Guardiã estiver viva. Desaparece ao fim da batalha."
};
const simbolosDeMagia = {
  "Queima de Mana": ["#372054", "#8deaff", "M16 4Q6 16 6 21A10 10 0 0 0 26 21Q26 16 16 4Z M18 11L10 22H15L13 28L22 17H17Z"],
  "Metamorfose": ["#154527","#bdff69","M4 4L13 13H19L28 4L25 20L16 29L7 20Z M10 17L14 19 M22 17L18 19"],
  "Tranquilidade": ["#16495b","#95ffc9","M16 28V12 M16 23Q4 23 4 10Q16 11 16 23Q28 23 28 10Q16 11 16 23 M16 3L12 9L16 14L20 9Z"],
  "Chuva de Estrelas": ["#272260","#c8faff","M20 3L22 11L30 13L22 16L19 24L17 16L9 14L17 11Z M13 19L4 28 M18 23L12 29 M9 9L3 15"],
  "Vingança": ["#302344","#caff88","M4 26L24 6L28 4L26 10L7 28 M5 6L10 8L28 26L25 29L6 10Z M4 19L13 28 M19 28L28 19"],
  "Inferno": ["#40235e","#c1ff49","M26 3L9 11Q-1 19 9 26Q18 32 23 20L29 7L19 14Z M10 16L15 14L19 19L16 24L10 22Z"],
  "Animar Mortos": ["#472254","#dbff92","M3 28H29 M12 28L6 15L9 13L13 17L11 5L14 4L17 14L19 4L22 5L21 15L26 10L28 13L21 23V28"],
  "Morte e Decomposição": ["#283c25","#d4ff80","M10 24V20C-2 11 9 3 16 3S34 12 22 20V24Z M10 12L14 15 M22 12L18 15 M13 21V25 M19 21V25 M6 29H26"],
  "Enxame de Gafanhotos": ["#3c234f","#eaff91","M16 10V27 M16 12L10 4 M16 12L22 4 M16 17Q0 2 4 15L16 20Q32 3 28 15L16 20 M11 20L5 26 M21 20L27 26"],
  "Grande Vodu": ["#42175e","#baff70","M5 4L16 9L27 4L24 22L16 29L8 22Z M9 13L14 16 M23 13L18 16 M13 22H19"],
  "Terremoto": ["#713524","#ffcc73","M2 17H9L13 6L17 26L21 12L24 17H30 M4 25H11 M22 25H29"],
  "Reencarnação": ["#12604c","#fff09d","M26 11A11 11 0 1 0 26 21 M26 4V11H19 M16 10V22 M10 16H22"],
  Sono: ["#382055", "#dfccff", "M5 14H14L5 25H14 M16 5H27L16 17H27"],
  "Aura Vampírica": ["#5d122d", "#ffa2ad", "M4 7L11 10L8 23Z M28 7L21 10L24 23Z M16 16Q8 27 16 28Q24 27 16 16"],
  "Teleporte em Massa": ["#174982", "#93faff", "M16 3C2 3 2 29 16 29S30 3 16 3M4 16H24L17 9M24 16L17 23"],
  "Fênix": ["#892218", "#ffdc64", "M16 29L12 20L4 14L2 4L14 13L16 7L19 13L30 4L27 15L20 20Z"],
  "Ressurreição": ["#72511e", "#fff6ac", "M3 26H29M16 23V4M7 13L16 4L25 13M5 18L9 22M27 18L23 22"],
  "Pacto da Morte": ["#203d2a", "#b0fc6c", "M12 5H20V12H27V20H20V27H12V20H5V12H12Z"],
  "Aura Profana": ["#30214f", "#c1f57d", "M4 6L16 16L4 26L10 16Z M15 6L28 16L15 26L21 16Z"],
  "Evasão": ["#382458","#bcf9ff","M3 21L13 11 19 17 29 7 M3 28L13 18 19 24 29 14"],
  "Aura de Espinhos": ["#254524","#c0ff78","M4 7L12 13 16 3 20 13 28 7 24 23 16 29 8 23Z"],
  "Translocação": ["#243456","#9fefff","M3 9L10 16 3 23 M11 6L21 16 11 26 M20 6L30 16 20 26"],
  "Golpe Sombrio": ["#422254","#e2a2ff","M4 28L13 12 28 4 20 19Z M6 14L18 26"],
  "Força da Natureza": ["#18472d","#b9ff88","M16 3L5 16H10L3 24H14V29H18V24H29L22 16H27Z"],
  "Carapaça Espinhosa": ["#37214b", "#e0b5ff", "M4 9L10 12L16 3L22 12L28 9L25 22L16 29L7 22Z M16 11L11 19L16 24L21 19Z"],
  "Besouro Carniceiro": ["#48204f", "#ffae8c", "M11 4L16 10L21 4L20 11Q32 24 16 28Q0 24 12 11Z M16 13V27 M4 12L10 16 M28 12L22 16 M4 24L10 20 M28 24L22 20"],
  "Pancada": ["#59301c","#ffce75","M6 10L12 4L22 14L16 20Z M16 17L18 15L27 24L25 26Z M5 17L10 21L5 25L12 24L14 29L15 22Z"],
  "Golpe Crítico": ["#771928","#ffe3aa","M10 19L21 5L28 3L26 10L13 22Z M6 15L17 26L15 28L4 17Z M8 22L10 24L5 29L3 27Z M5 4L13 9L9 11Z"],
  "Pisada de Guerra": ["#503424","#ffba5a","M10 4H19V12L25 15V19H8V15L10 12Z M4 13L7 20L3 18Z M28 13L25 21L29 18Z M5 23H14L12 29L19 23H27V22H5Z"],
  "Golpe Flamejante": ["#872d19","#ffbd64","M16 2Q26 13 24 22Q22 29 16 29Q4 28 7 13L12 17Z M16 16L12 24 16 27 20 24Z"],
  "Enxame de Carniça": ["#354328","#b9eb74","M3 8L13 13 16 9 19 13 29 8 25 21 21 18 16 25 11 18 7 21Z"],
  "Leque de Facas": ["#293865","#d7dfff","M16 27L4 12 10 14Z M16 25L13 9 16 3 19 9Z M16 27L22 14 28 12Z"],
  "Empalar": ["#4e2f62","#e3abff","M4 26L7 12 12 26 16 4 20 26 25 12 28 26Z"],
  "Martelo da Tempestade": ["#64442d","#ffe3a4","M5 26L17 14 20 17 8 29Z M12 8L18 2 30 14 24 20Z"],
  "Trovoada": ["#402d79","#e3c3ff","M17 3L7 18H15L12 29 26 13H18L23 3Z"],
  "Imolação": ["#75312a","#ff9968","M16 3Q22 15 26 9Q32 27 16 29Q0 27 6 9L11 17Z M16 13Q6 26 16 26Q26 26 16 13Z"],
  "Visão Distante": ["#183a68","#8bf7ff","M2 16Q16 -2 30 16Q16 34 2 16Z M9 16A7 7 0 1 0 23 16A7 7 0 1 0 9 16 M13 16A3 3 0 1 0 19 16A3 3 0 1 0 13 16"],
  "Caminhar no Vento": ["#15534c","#91fadc","M3 11H20C28 11 25 2 19 6 M6 16H26 M3 21H17C26 21 23 30 17 26"],
  "Tempestade de Lâminas": ["#365361","#c4f1ff","M4 14Q12 1 27 9L19 10Q8 8 4 14 M28 18Q20 31 5 23L13 22Q24 24 28 18 M6 20L23 3 M10 28L27 11"],
  "Onda de Choque": ["#674221","#ffcf78","M4 9L12 16 4 23 M11 6L21 16 11 26 M19 4L29 16 19 28"],
  "Luz Sagrada": ["#77541c","#fff9b9","M13 7H19V13H25V19H19V25H13V19H7V13H13Z M5 5L8 8 M24 24L27 27 M27 5L24 8 M8 24L5 27"],
  "Espiral da Morte": ["#324427","#beff72","M26 24A13 13 0 1 0 5 22Q12 33 21 24T14 11Q8 14 14 20L18 16Q13 17 15 15Q22 14 19 21Q9 28 7 17Q6 6 18 6Q30 8 26 24"],
  "Raízes Enredantes": ["#305827","#c3f996","M16 29Q10 20 16 15Q23 8 16 3 M8 27Q15 19 5 11 M24 27Q17 18 27 10 M5 11L12 13 9 7Z M27 10L21 12 24 5Z"],
  "Corrente de Raios": ["#264787", "#9afaff", "M21 2L6 18H15L11 30 27 12H18Z M3 8L8 10 M24 22L29 25"],
  "Espírito Feral": ["#822721", "#ffc591", "M4 4L13 10H19L28 4 25 17 19 27H13L7 17Z M9 14L14 17 M23 14L18 17 M14 22H18"],
  "Imagem Espelhada": ["#344498", "#b4f7ff", "M16 2V30 M12 7L5 10 4 19 12 25Z M20 7L27 10 28 19 20 25Z M7 14L11 16 M25 14L21 16"],
  "Aura de Resistência": ["#82431a", "#ffdf8e", "M4 5Q2 17 16 14Q30 17 28 5L23 11 16 8 9 11Z M6 24L16 17 26 24 M10 29L16 24 22 29"],
  "Banimento": ["#582779", "#e3b8ff", "M16 3L28 16 16 29 4 16Z M7 25L25 7 M12 10L20 22"],
  "Sifão de Mana": ["#105f57", "#abffca", "M16 3Q4 17 9 23Q16 31 23 23Q28 17 16 3Z M3 15H17L13 11 M17 15L13 19"],
  "Escudo Divino": ["#835414", "#ffea88", "M16 3L28 7Q28 23 16 29Q4 23 4 7Z M16 8V22 M10 14H22"],
  "Aura de Devoção": ["#28547e", "#fff099", "M5 16A11 11 0 1 0 27 16A11 11 0 1 0 5 16 M16 9V23 M9 16H23"],
  "Ritual Sombrio": ["#53216d", "#afff83", "M16 3Q5 3 5 14L10 20V24H22V20L27 14Q27 3 16 3Z M9 11L15 13 12 17 9 15Z M23 11L17 13 20 17 23 15Z M12 26V29 M16 26V29 M20 26V29"],
  "Aura de Brilhantismo": ["#6742b0", "#ffdf86", "M16 2L19 12 29 16 19 19 16 30 13 19 3 16 13 12Z M6 5L10 9 M26 5L22 9 M6 27L10 23 M26 27L22 23"],
  "Elemental de Água": ["#12569c", "#70edff", "M16 3Q29 17 25 23C21 32 6 29 6 20Q6 15 16 3Z M10 19Q15 24 22 17Q18 29 10 19Z"],
  "Nevasca": ["#265c86", "#bcfaff", "M12 4L5 17 10 14 20 4 14 5Z M26 8L14 24 22 20 29 8Z M9 21L5 27 M26 24L23 28"],
  "Exploração": ["#19695e", "#96ffc2", "M3 16Q16 0 29 16Q16 32 3 16Z M21 16A5 5 0 1 0 11 16A5 5 0 1 0 21 16 M16 14V18"],
  "Flechas Ardentes": ["#9e321f", "#ffcd55", "M5 27L24 8 M16 8L28 4 24 16 22 10Z M4 20Q12 16 11 6Q17 14 4 20Z M12 28Q17 20 26 21Q22 27 12 28Z"],
  "Aura de Precisão": ["#493d99", "#f5deff", "M26 16A10 10 0 1 0 6 16A10 10 0 1 0 26 16 M16 3V11 M16 21V29 M3 16H11 M21 16H29 M16 14L18 16 16 18 14 16Z"],
  "Onda de Cura": ["#116447", "#a0ff8c", "M13 4H19V10H25V16H19V22H13V16H7V10H13Z M4 24Q10 21 16 25T28 24"],
  "Hex": ["#682b80", "#efa7ff", "M5 5L14 10H18L27 5 24 20 16 28 8 20Z M9 13L14 15 13 18 10 17Z M23 13L18 15 19 18 22 17Z M16 21V23"],
  "Totem da Serpente": ["#905022", "#ffdb6f", "M16 29V18 M10 25H22 M4 9L16 4 28 9 23 18 16 21 9 18Z M9 10L14 12 13 15Z M23 10L18 12 19 15Z"],
  "Nova Congelante": ["#383493", "#95faff", "M16 3V29 M5 10L27 22 M5 22L27 10 M12 6L16 10 20 6 M12 26L16 22 20 26 M6 15L10 13 9 8 M26 17L22 19 23 24 M6 17L10 19 9 24 M26 15L22 13 23 8"],
  "Armadura de Gelo": ["#145483", "#acdeff", "M16 3L27 7 25 19Q23 25 16 29Q9 25 7 19L5 7Z M16 7L11 15 16 24 21 15Z"]
};

// O motor fornece os alvos legais. O painel decide apenas como apresentá-los.
const textoCuraDefensiva = "Evite uma baixa ou cure um ferimento de um herói aliado.";

function perfilCartaCombate(carta) {
  if (!carta) return null;
  const { nome, heroi, invocacao, area, etapa, alvos } = carta;
  if (!heroi) {
    if (nome === "Invisibilidade" && alvos[0]) return { tipo: alvos.length === 1 && !alvos[0].unidade ? "direto" : "cura", texto: efeitoDaCarta(nome) };
    const tipo = alvos[0] == null || nome === "Pilhagem" ? "direto" :
      typeof alvos[0] === "object" ? "unidade" : "faccao";
    return { tipo, texto: efeitoDaCarta(nome) };
  }
  if (Object.hasOwn(descricoesElfos3, nome)) return { tipo: "direto", texto: descricoesElfos3[nome] };
  if (carta.inferno) return { tipo: "direto", texto: "Invoque um Infernal na casa do herói até o fim da batalha (força 3, 3 dados). Role um dado por inimigo nessa casa. Cada 1 causa uma baixa." };
  if (carta.zumbis) return { tipo: "direto", texto: "Invoque um Zumbi no campo e um em cada flanco até o fim da batalha. Cada Zumbi ataca com 1 dado de força 1." };
  if (carta.decomposicao) return { tipo: "casa", texto: "Escolha o campo ou um flanco. Todos os operários ali morrem. Role um dado por unidade aliada ou inimiga, exceto o Lich. De 1 a 3, ela sofre uma baixa." };
  if (carta.gafanhotos) return { tipo: "direto", texto: "Antes da etapa à distância desta rodada e das seguintes, role um dado por inimigo na casa do herói. Cada 1 ou 2 causa uma baixa." };
  if (carta.ressurreicao) return { tipo: "direto", texto: "Reviva até 2 tropas no campo." };
  if (carta.avatar || carta.fenix) return { tipo: "direto", texto: descricoesHumanos3[nome] };
  if (carta.sombra) return { tipo: "unidade", texto: "Escolha um inimigo no campo ou nos flancos. Antes dos ataques à distância desta rodada e das seguintes, role um dado. Com 1 ou 2, ele sofre uma baixa." };
  if (carta.natureza) return { tipo: "direto", texto: "Invoque dois entes em cada floresta não esgotada do campo e dos flancos. Cada ente ataca no corpo a corpo com um dado de força 2 e desaparece ao sofrer uma baixa ou no fim da batalha." };
  if (carta.sono) return { tipo: "unidade", texto: "O inimigo não ataca nem usa habilidades nesta rodada. Ainda pode sofrer baixas." };
  if (carta.besouro) return { tipo: "direto", texto: "Invoque 1 besouro de infantaria com força 1 e 4 dados. Limite de 3 besouros." };
  if (invocacao) return { tipo: "direto", texto:
    `Corpo a corpo · Força ${invocacao.forca} · ${invocacao.dados} ${invocacao.dados === 1 ? "dado" : "dados"}. Surge junto ao herói. Desaparece ao sofrer uma baixa, se o herói morrer ou no fim da batalha.` };
  if (carta.movimento) return { tipo: "vento", texto: "Toque no destino ou arraste o Mestre das Lâminas." };
  if (carta.banimento) return { tipo: "unidade", texto: "O inimigo não ataca nesta rodada. Ainda usa habilidades e pode sofrer baixas." };
  if (carta.vodu) return { tipo: "direto", texto: "Nesta rodada, o jogo rola um dado por baixa antes da seleção. Cada 1 a 4 evita uma baixa." };
  if (carta.escudo) return { tipo: "direto", texto: "O Paladino não sofre baixas até o fim desta rodada." };
  if (carta.gelo) return { tipo: "direto", texto: "Some 1 a cada dado de ataque inimigo até o fim desta rodada." };
  if (carta.flechas) return { tipo: "direto", texto: "A Sacerdotisa lança três dados por ataque até o fim da batalha. Cada 1 causa duas baixas." };
  if (carta.martelo) return { tipo: "direto", texto: "Ataque extra antes da fase à distância. Atinge voadores. Role 1 dado ou 2 com Avatar." };
  if (area === "territorio") return { tipo: "casa", texto: carta.congela
    ? "Um dado por unidade, inclusive aliadas. Cada 1 acerta. Na próxima rodada os sobreviventes atacam no corpo a corpo."
    : carta.excluirConjurador ? "Um dado por unidade, inclusive aliadas, exceto o conjurador. Cada 1 acerta."
    : "Um dado por unidade na casa, inclusive aliados e o Arquimago. Acerta com 1 ou 2." };
  if (area === "corrente") return { tipo: "unidade", texto: "Escolha um inimigo por casa. Cada 1 ou 2 causa uma baixa no alvo." };
  if (area === "terrestre") return { tipo: "unidade", texto: "Escolha um inimigo terrestre que não seja herói. Com 1 a 4 no dado, ele sofre uma baixa." };
  if (area === "inimigos") return { tipo: "direto", texto:
    `Um dado por inimigo na casa do herói. Acerta com ${carta.acerto === 1 ? "1" : "1 a " + (carta.acerto || 2)}.` };
  if (etapa === "defesa") return { tipo: "cura", texto: textoCuraDefensiva };
  return { tipo: "unidade", texto: "A unidade não ataca nem usa habilidades nesta rodada. Ainda pode sofrer baixas." };
}

function gotaMana(cheia = true) {
  return `<svg class="gota-mana${cheia ? " cheia" : ""}" viewBox="0 0 18 22" aria-hidden="true"><path fill="${cheia ? "#49baff" : "#172237"}" stroke="${cheia ? "#b7efff" : "#8294ac"}" d="M9 1C7 6 2 10 2 14a7 7 0 0 0 14 0C16 10 11 6 9 1Z"/>${cheia ? '<path d="M5 14q0 3 3 4" fill="none" stroke="white" stroke-width="2"/>' : ""}</svg>`;
}

async function mostrarMana(botao, total, custo, origem, valor, ritual = false) {
  const gotas = Array.from({length: custo}, (_, i) => gotaMana(i < total)).join("");
  const indicador = botao.previousElementSibling;
  const selecao = indicador.selecao = Symbol();
  const inicio = total - valor;
  if (origem && inicio < custo && !TD.animacoesReduzidas) {
    botao.hidden = true;
    indicador.hidden = false;
    indicador.innerHTML = Array.from({length: custo}, (_, i) => gotaMana(i < inicio)).join("");
    const fonte = origem.getBoundingClientRect();
    const caixa = indicador.getBoundingClientRect();
    const vagas = [...indicador.children].slice(inicio, total);
    const voos = vagas.map(async (vaga, i) => {
      const fim = vaga.getBoundingClientRect();
      const x = fonte.left + fonte.width / 2 - fim.left - fim.width / 2;
      const y = fonte.top + fonte.height / 2 - fim.top - fim.height / 2;
      vaga.insertAdjacentHTML("afterend", gotaMana());
      const gota = vaga.nextElementSibling;
      gota.classList.add("gota-em-voo");
      gota.style.left = (fim.left - caixa.left) + "px";
      gota.style.top = (fim.top - caixa.top) + "px";
      const voo = gota.animate([
        { transform: `translate(${x}px,${y}px) scale(.6)`, opacity: .8 },
        { transform: `translate(${x*.65}px,${y-15}px) scale(1.1)`, offset: .36 },
        { transform: "translate(0,0) scale(1)", opacity: 1 }
      ], { duration: 340, delay: i * 90, easing: "ease-in-out", fill: "backwards" });
      await voo.finished.catch(() => {});
      if (vaga.isConnected) vaga.replaceWith(gota);
      gota.classList.remove("gota-em-voo");
    });
    await Promise.all(voos);
    // Outra seleção pode ter substituído as gotas durante o voo.
    if (!indicador.isConnected || indicador.hidden || indicador.selecao !== selecao) return;
  }
  botao.hidden = total < custo;
  indicador.hidden = !botao.hidden;
  indicador.innerHTML = botao.hidden ? gotas : "";
  indicador.setAttribute("aria-label", `${total} de ${custo} mana`);
  const acao = ritual ? (botao.disabled ? "Mude o alvo" : "Sacrificar e usar") : (botao.dataset.acaoMana || "Usar");
  botao.innerHTML = botao.hidden ? "" : `${acao} <span class="reserva-mana">${gotas}${total > custo ? " +" + (total - custo) : ""}</span>`;
  botao.setAttribute("aria-label", `${acao} · ${total} de ${custo} mana`);
}

function dadoDeFlechas(indice, indiceHeroi, dadosHeroi, ativas = dadosHeroi === 3) {
  return ativas && indice > indiceHeroi && indice < indiceHeroi + dadosHeroi;
}

const magiasClassicas = {
  "Metamorfose": "BTNMetamorphosis",
  "Tranquilidade": "BTNTranquility",
  "Chuva de Estrelas": "BTNStarFall",
  "Vingança": "BTNSpiritOfVengeance",
  "Inferno": "BTNInfernal",
  "Animar Mortos": "BTNAnimateDead",
  "Morte e Decomposição": "BTNDeathAndDecay",
  "Enxame de Gafanhotos": "BTNLocustSwarm",
  "Grande Vodu": "BTNBigBadVoodooSpell",
  "Terremoto": "BTNEarthquake",
  "Reencarnação": "PASBTNReincarnation",
  "Sono": "BTNSleep",
  "Aura Vampírica": "PASBTNVampiricAura",
  "Teleporte em Massa": "BTNMassTeleport",
  "Fênix": "BTNMarkOfFire",
  "Ressurreição": "BTNResurrection",
  "Pacto da Morte": "BTNDeathPact",
  "Aura Profana": "PASBTNUnholyAura",
  "Evasão": "PASBTNEvasion",
  "Aura de Espinhos": "PASBTNThorns",
  "Translocação": "BTNBlink",
  "Golpe Sombrio": "BTNShadowStrike",
  "Força da Natureza": "BTNEnt",
  "Carapaça Espinhosa": "PASBTNThornShield",
  "Besouro Carniceiro": "BTNCarrionScarabs",
  "Pancada": "PASBTNBash",
  "Golpe Crítico": "PASBTNCriticalStrike",
  "Pisada de Guerra": "BTNWarStomp",
  "Golpe Flamejante": "BTNWallOfFire",
  "Enxame de Carniça": "BTNCarrionSwarm",
  "Leque de Facas": "BTNFanOfKnives",
  "Empalar": "BTNImpale",
  "Martelo da Tempestade": "BTNStormBolt",
  "Trovoada": "BTNThunderClap",
  "Imolação": "BTNImmolationOn",
  "Visão Distante": "BTNFarSight",
  "Caminhar no Vento": "BTNWindWalkOn",
  "Tempestade de Lâminas": "BTNWhirlwind",
  "Onda de Choque": "BTNShockWave",
  "Luz Sagrada": "BTNHolyBolt",
  "Espiral da Morte": "BTNDeathCoil",
  "Raízes Enredantes": "BTNEntanglingRoots",
  "Corrente de Raios": "BTNChainLightning",
  "Espírito Feral": "BTNSpiritWolf",
  "Imagem Espelhada": "BTNMirrorImage",
  "Aura de Resistência": "PASBTNCommand",
  "Banimento": "BTNBanish",
  "Sifão de Mana": "BTNManaDrain",
  "Escudo Divino": "BTNDivineIntervention",
  "Aura de Devoção": "PASBTNDevotion",
  "Ritual Sombrio": "BTNDarkRitual",
  "Aura de Brilhantismo": "PASBTNBrilliance",
  "Elemental de Água": "BTNSummonWaterElemental",
  "Exploração": "BTNScout",
  "Flechas Ardentes": "BTNSearingArrowsOff",
  "Aura de Precisão": "PASBTNTrueShot",
  "Nova Congelante": "BTNGlacier",
  "Armadura de Gelo": "BTNFrostArmorOff",
  "Avatar": "BTNAvatar",
  "Queima de Mana": "BTNManaBurn"
};
const retratosDeMagia = {
    Hex: "hex.webp", "Totem da Serpente": "totem.png",
    "Onda de Cura": "onda-cura.webp", Nevasca: "nevasca.png"
};
let usarClassicos = true;
try { usarClassicos = localStorage.getItem("td.icones-herois") !== "atuais"; } catch { /* Mantém o padrão. */ }

function seletorFichaDeCombate(id) {
  const chave = CSS.escape(String(id));
  return `:is([data-unidade="${chave}"], [data-pilha~="${chave}"])`;
}

function arteMagiaBatalha(nome) {
  const foto = usarClassicos ? null : retratosDeMagia[nome];
  return foto ? `<img class="icone-magia" src="assets/retratos/${foto}" alt="">` : iconeDeMagia(nome) || "★";
}

function fecharMagiaPorFora(dialogo) {
  dialogo.addEventListener("click", evento => {
    if (evento.target !== dialogo || !evento.detail) return;
    const r = dialogo.getBoundingClientRect();
    if (evento.clientX < r.left || evento.clientX > r.right ||
        evento.clientY < r.top || evento.clientY > r.bottom) dialogo.close();
  });
}

function iconeDeMagia(nome) {
  if (usarClassicos) {
    const arquivo = magiasClassicas[nome];
    const caminho = arquivo ? `magias/${arquivo}.png` : retratosDeMagia[nome] && `retratos/${retratosDeMagia[nome]}`;
    if (caminho) return `<svg class="icone-magia" viewBox="0 0 32 32" aria-hidden="true"><image href="assets/${caminho}" width="32" height="32"/></svg>`;
  }
  return iconeVetorialDeMagia(nome);
}

// A faixa de habilidades e os resultados nos dados sempre usam os desenhos vetoriais.
function iconeVetorialDeMagia(nome) {
  if (nome === "Avatar") return '<svg class="icone-magia" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-avatar"/></svg>';
  const simbolo = simbolosDeMagia[nome];
  if (!simbolo) return "";
  const [fundo, luz, desenho] = simbolo;
  return `<svg class="icone-magia" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="1" y="1" width="30" height="30" rx="7" fill="${fundo}" stroke="${luz}"/>
    <path d="M2 16V8Q2 2 8 2H24Q30 2 30 8V12Z" fill="white" opacity=".13"/>
    <path d="${desenho}" fill="${luz}" fill-rule="evenodd" stroke="${luz}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}

// Cada status registrado gera o ícone no retrato e a consulta da própria magia.
const estiloMetamorfose = "background: url('assets/herois/metamorfose.webp') center / cover no-repeat";
const estiloAvatar = "background: url('assets/herois/avatar.jpg') center / cover no-repeat";
const descricoesHumanos3 = {
  "Teleporte em Massa": "Antes de mover, leve o Arquimago e as tropas escolhidas da sua casa para uma casa com unidade, operário, cidade ou forte aliado. Respeite o limite de 3 tropas. Quem for teleportado não pode mover de novo nesta fase.",
  "Avatar": "Ganhe 1 de força e 2 de vida e ataque com 2 dados até o fim da batalha. Se sobreviver, cure até 2 ferimentos antes de perder os bônus.",
  "Fênix": "No início da rodada de combate, invoque uma Fênix de infantaria com força 4 e 2 dados. Ela acompanha o Mago até sofrer uma baixa ou ele morrer.",
  "Ressurreição": "Reviva até 2 tropas perdidas nesta batalha. Limite de 3 tropas no campo."
};

// Sem faixa, o efeito acompanha apenas o retrato da unidade na etapa de ataque.
function porNivelDeMagia(a, b) {
  return (a.nivel || 1) - (b.nivel || 1);
}

const niveisDeMagia = new Map(Object.values(TD.Herois.poderes).flat().map(p => [p.nome, p.nivel || 1]));
const impactosDeMagia = {
  "Avatar": { tipo: "avatar", forma: true, cor: "#ffe795", desenho: "M-11 6L-14 -2 -9 -10 -4 -6 0 -14 4 -6 9 -10 14 -2 11 6 0 13Z" },
  "Metamorfose": { tipo: "metamorfose", forma: true, cor: "#9ced65", desenho: "M0 9Q-4 -9 -17 -10L-11 -3 -15 1 -8 2 -9 7Z M0 9Q4 -9 17 -10L11 -3 15 1 8 2 9 7Z" },
  "Visão Distante": { tipo: "visao", cor: "#8bf7ff", desenho: "M-14 0Q0 -16 14 0Q0 16 -14 0Z M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" },
  "Luz Sagrada": { tipo: "luz-sagrada", cor: "#fff399", desenho: "M0 -8V8 M-8 0H8 M-7 -7L-5 -5 M5 5L7 7 M7 -7L5 -5 M-5 5L-7 7" },
  "Onda de Cura": { tipo: "onda-cura", cor: "#65ffcf", desenho: "M-10 2Q-5 -3 0 2T10 2 M-10 6Q-5 1 0 6T10 6 M0 -9V-2 M-3.5 -5.5H3.5" },
  "Espiral da Morte": { tipo: "espiral-morte", cor: "#baff54", desenho: "M0 0Q4 -3 4 1C4 8 -7 7 -7 0C-7 -10 9 -10 9 1Q9 7 3 10" },
  "Grande Vodu": { tipo: "grande-vodu", cor: "#c3ff78", aura: true, desenho: "M-9 -8L0 -4 9 -8 6 5 0 10 -6 5Z M-5 -1L-2 1 M5 -1L2 1 M-2 5H2" },
  "Tranquilidade": { tipo: "tranquilidade", cor: "#8dffdc", aura: true, desenho: "M0 9V-7 M0 5Q-9 4 -9 -5Q0 -4 0 5 M0 1Q9 0 9 -8Q0 -7 0 1" },
  "Sono": { tipo: "sono", cor: "#d6b4ff", desenho: "M-5 -1h4l-4 4h4 M1 -6h6L1 0h6" },
  "Banimento": { tipo: "banimento", cor: "#e494ff", desenho: "M0 -11L10 0 0 11 -10 0Z M-7 7L7 -7" },
  "Escudo Divino": { tipo: "escudo", cor: "#ffe677", desenho: "M0 -10L9 -7Q9 6 0 11Q-9 6 -9 -7Z M0 -6V5 M-5 -1H5" },
  "Golpe Sombrio": { tipo: "sombra", cor: "#ed89ff", desenho: "M9 -10L-8 8 M10 -5L-3 9" }
};

const statusDeCombate = [
  { nome: "Escudo Divino", classe: "escudo", ativo: (c, h) => c.escudos?.has(h.id),
    efeito: "O Paladino não sofre baixas nesta rodada.", duracao: "Até o fim da rodada" },
  { nome: "Aura de Espinhos", classe: "espinhos", faixa: true, soFaixa: true,
    ativo: (c, h, estado) => estado.herois.get(h.jogadorId) === "bosque" && h.nivel >= 2 && !c.silenciadas.has(h.id),
    efeito: "No fim do corpo a corpo, role um dado por baixa sofrida nessa etapa. Cada 1 causa uma baixa ao atacante.",
    duracao: "Enquanto o Guardião do Bosque participar e puder usar habilidades" },
  { nome: "Enxame de Gafanhotos", classe: "gafanhotos", faixa: true, soFaixa: true, ativo: (c, h) => c.gafanhotos?.has(h),
    efeito: "Antes da etapa à distância, cada inimigo na casa sofre uma baixa com 1 ou 2.", duracao: "Até o fim da batalha" },
  { nome: "Grande Vodu", classe: "vodu", faixa: true, ativo: (c, h) => c.vodu?.has(h.jogadorId),
    efeito: "Cada baixa sua é ignorada com 1 a 4.", duracao: "Até o fim da rodada" },
  { nome: "Metamorfose", classe: "metamorfose", ativo: (c, h) => h.metamorfose,
    efeito: descricoesElfos3.Metamorfose, duracao: "Até o fim da batalha" },
  { nome: "Tranquilidade", classe: "tranquilidade", faixa: true, soFaixa: true, ativo: (c, h) => c.tranquilidade?.get(h.jogadorId),
    efeito: descricoesElfos3.Tranquilidade, duracao: "Até o fim da rodada" },
  { nome: "Avatar", classe: "avatar", ativo: (c, h) => h.avatar,
    efeito: descricoesHumanos3.Avatar, duracao: "Até o fim da batalha" },
  { nome: "Golpe Sombrio", classe: "sombra", faixa: true, ativo: (c, h) => c.sombras?.has(h),
    efeito: "Antes dos ataques à distância, 1 ou 2 causa uma baixa.", duracao: "Até o fim da batalha" },
  { nome: "Aura Vampírica", classe: "vampirica", faixa: true,
    ativo: (c, h, estado) => estado.herois.get(h.jogadorId) === "terror" && h.nivel >= 2 && !c.silenciadas.has(h.id),
    efeito: "Role um dado por acerto seu na etapa. Cada 1 evita uma baixa sua.", duracao: "Enquanto o Senhor do Terror participar e puder usar habilidades" },
  { nome: "Armadura de Gelo", classe: "gelo", faixa: true,
    ativo: (c, h) => c.gelo?.size && c.poderesUsados.has(h.id + "Armadura de Gelo"),
    efeito: "Some 1 a cada dado de ataque inimigo.", duracao: "Até o fim da rodada" },
  { nome: "Flechas Ardentes", classe: "flechas", valor: "+2",
    ativo: (c, h) => c.flechas?.has(h.id),
    efeito: "A Sacerdotisa lança dois dados extras por ataque.", duracao: "Até o fim da batalha" }
].sort((a, b) => niveisDeMagia.get(a.nome) - niveisDeMagia.get(b.nome));

function consultaStatus(status, classe, conteudo) {
  return `<button type="button" class="${classe}" data-consulta-batalha
    data-status-magia="${status.nome}" aria-label="Consultar ${status.nome}"
    aria-controls="batalha-descricao-habilidade" aria-expanded="false">${conteudo}</button>`;
}

// Os retratos dos poderes servem de referência até chegarem as imagens das unidades.
const arteInvocacao = {
  "Espírito de Vingança": "vinganca", "Zumbi": "zumbi", "Infernal": "infernal",
  "Fênix": "fenix",
  "Besouro Carniceiro": "besouro",
  "Elemental de Água": "elemental",
  "Imagem Espelhada": "espelho",
  "Ente": "ente",
  "Espírito Feral": "feral",
  "Totem da Serpente": "totem"
};

function retratoDaInvocacao(arte) {
  if (arte === "vinganca" || arte === "zumbi" || arte === "infernal" || arte === "fenix" || arte === "ente" || arte === "besouro" || arte === "espelho" || arte === "feral") {
    const desenho = document.getElementById("ic-inv-" + arte).innerHTML;
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">' + desenho + '</svg>');
  }
  return "assets/retratos/" + arte + ".png";
}

const HABILIDADES_UNIDADE = {
  ataqueDeArea: { nome: "Ataque de Área", icone: "area", descricao: "Um 1 no dado causa duas baixas." },
  cura: { nome: "Cura", icone: "cura", descricao: "Um 1 natural no ataque evita uma baixa, no máximo uma por etapa." },
  sedeDeSangue: { nome: "Sede de Sangue", icone: "sede",
    descricao: "Enquanto participa, concede um dado extra por etapa em que a facção ataca." },
  erguerCaidos: { nome: "Erguer os Caídos", icone: "erguer", descricao: "Enquanto participa, cada 1 no ataque permite trazer uma tropa da reserva ao campo." },
  peconhaLenta: { nome: "Peçonha Lenta", icone: "peconha", descricao: "Cada tropa habilitada antecipa seu ataque em uma etapa diferente. Com três ou mais, a facção ataca primeiro em todas." }
};

TD.poderesElementos = {
  Fogo: HABILIDADES_UNIDADE.sedeDeSangue, Água: HABILIDADES_UNIDADE.cura,
  Terra: HABILIDADES_UNIDADE.erguerCaidos, Ar: HABILIDADES_UNIDADE.peconhaLenta
};

function simboloElemento(nome) {
  const [cor, d] = TD.simbolosElementos[nome];
  return '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" fill="#191722" stroke="'+cor+'"/><path fill="'+cor+'" d="'+d+'"/></svg>';
}

const FASES_DA_PARTIDA = {
  movimento: ["Movimento", "Encerrar movimento", "Movimente suas tropas pelo tabuleiro."],
  recolha: ["Coleta", "Encerrar coleta", "Extraia recursos com seus trabalhadores."],
  "colocar-em-jogo": ["Colocar em Jogo", "Encerrar colocação", "Posicione novas tropas e conclua suas construções."],
  compra: ["Fortalecimento", "Encerrar Fortalecimento", "Recrute, construa ou evolua unidades."],
  fim: ["Fim de jogo", ""]
};
const ORDEM_DAS_FASES = Object.keys(FASES_DA_PARTIDA).filter(fase => fase !== "fim");
const PONTOS_NAS_FACES = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
};
const MODOS_DA_CIDADE = {
  recrutamento: { categoria: "treino", rotulo: "Recrutar", confirmar: "Confirmar recrutamento",
    orientacao: "Marque as vagas e confirme." },
  evolucao: { categoria: "evolucao", rotulo: "Evoluir tropas", confirmar: "Confirmar evolução",
    orientacao: "Clique nos brasões para marcar as evoluções e confirme." },
  construcao: { categoria: "construcao", rotulo: "Construir", confirmar: "Confirmar construção",
    orientacao: "Marque as obras e confirme." }
};
const CONFIRMACOES_DA_COMPRA = {
  treino: "Recrutamento confirmado.",
  evolucao: "Evolução confirmada.",
  construcao: "Construção confirmada."
};

function fecharAoClicarFora(dialogo, fechar, clicouFora = evento => {
  if (evento.target !== dialogo) return false;
  const { left, right, top, bottom } = dialogo.getBoundingClientRect();
  return evento.clientX < left || evento.clientX >= right || evento.clientY < top || evento.clientY >= bottom;
}) {
  let pressionouFora = false;
  dialogo.addEventListener("pointerdown", evento => { pressionouFora = clicouFora(evento); });
  dialogo.addEventListener("click", evento => {
    const deveFechar = pressionouFora && clicouFora(evento);
    pressionouFora = false;
    if (deveFechar) fechar();
  });
}

const ICONES_DAS_CARTAS = {
  "Pontos de Vitória": "vitoria",
  Recursos: "recursos",
  Rapidez: "rapidez",
  "Portal de Cidade": "portal",
  "Apelo às Armas": "apelo",
  "Dispersar Magia": "dispersar",
  Invisibilidade: "invisibilidade",
  Polimorfo: "polimorfo",
  "Fogo Interior": "fogo-interior", "Martelos da Tempestade": "martelos-tempestade",
  Defender: "defender", Nuvem: "nuvem",
  Devorar: "devorar",
  "Escudo Elétrico": "eletrico",
  "Tambores de Guerra": "tambores",
  "Força Berserker": "berserker",
  Expurgar: "expurgar",
  Prender: "prender",
  "Lanças Envenenadas": "lancas",
  Pilhagem: "pilhagem",
  Sentinela: "sentinela", Rugido: "rugido", Ciclone: "ciclone", "Abolir Magia": "abolir",
  "Brasa Arcana": "brasa", "Mira Certeira": "mira", "Gume Lunar": "lunar", "Revigorar Floresta": "revigorar",
  "Frenesi Profano": "frenesi", "Possessão": "possessao", "Nuvem de Doença": "doenca",
  "Escudo Antimagia": "antimagia", "Maldição": "maldicao", "Sopro Congelante": "sopro",
  "Raiz da Ruína": "raiz", "Selo Funesto": "funesto", "Obra Espectral": "espectral", "Teia Funesta": "teia"
};

const CARTAS_COM_JANELA_DE_ESCOLHA = new Set(["Recursos", "Obra Espectral", "Sentinela"]);

const EDIFICIOS_DA_CIDADE = {
  infantaria: {
    nomes: { azul: "Quartel", rubra: "Totem Tauren", elfos: "Pátio das Raízes", "mortos-vivos": "Pátio Ossuário" }, icone: "quartel", classe: "Infantaria", unidade: "Corpo a corpo",
    listarProntos: "quarteisConcluidos", podeConstruir: "podeConstruirQuartel"
  },
  distancia: {
    nomes: { azul: "Arquearia", rubra: "Tenda Espiritual", elfos: "Vigia do Bosque", "mortos-vivos": "Claustro Funesto" }, icone: "distancia", classe: "Distancia", unidade: "À distância",
    listarProntos: "edificiosDistanciaConcluidos", podeConstruir: "podeConstruirEdificioDistancia"
  },
  voadora: {
    nomes: { azul: "Aviário", rubra: "Bestiário", elfos: "Copa dos Ventos", "mortos-vivos": "Pináculo das Sombras" }, icone: "voadora", classe: "Voadora", unidade: "Voadoras",
    listarProntos: "edificiosVoadoraConcluidos", podeConstruir: "podeConstruirEdificioVoadora"
  }
};

const SIMBOLOS_DE_PROGRESSO = {
  treino: '<path d="M4 2.5h8M4 13.5h8M5 2.5V5l3 3-3 3v2.5m6-11V5L8 8l3 3v2.5"/>',
  pronto: '<path d="m3.5 8 3 3 6-6"/>',
  evoluir: '<path d="M8 13V3M4 7l4-4 4 4"/>',
  bloqueado: '<rect x="4" y="7" width="8" height="6" rx="1"/><path d="M6 7V5a2 2 0 1 1 4 0v2"/>'
};

function iconesDoCusto(custos, { exibirZeros = false } = {}) {
  const itens = Object.entries(custos).filter(([, valor]) => exibirZeros || valor).map(([recurso, valor]) => {
    const icone = recurso === "operario" ? "ic-operario" : `ic-recurso-${recurso}`;
    const nome = recurso === "operario" ? "operário ocupado até a conclusão" : recurso;
    return `<span class="custo-recurso" title="${valor} ${nome}"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>` +
      `${valor}<span class="somente-leitor"> ${nome}</span></span>`;
  });
  return `<span class="custo-recursos">${itens.join(" ")}</span>`;
}

function acaoComCusto(rotulo, ouro, madeira) {
  return `${rotulo} ${iconesDoCusto({ ouro, madeira })}`;
}

function avisoDeRecursosEmFalta({ ouro, madeira }) {
  const faltas = [ouro > 0 && `${ouro} de ouro`, madeira > 0 && `${madeira} de madeira`].filter(Boolean);
  return faltas.length ? `${ouro + madeira === 1 ? "Falta" : "Faltam"} ${faltas.join(" e ")}.` : "";
}

function iconeDaCarta(nome) {
  const icone = ICONES_DAS_CARTAS[nome];
  return icone ? `<svg class="icone-carta-experiencia" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-carta-${icone}"/></svg>` : "";
}

function efeitoDaCarta(nome) {
  if (TD.jogo?.estado?.tronoGelado) {
    if (nome === "Devorar") return "No início da rodada, retire da batalha uma unidade inimiga de infantaria ou à distância que não seja herói. Se você vencer, elimine-a. Em caso de empate ou derrota, ela permanece na casa original.";
    if (nome === "Pilhagem") return "Quando um adversário retirar uma tropa por uma baixa que você causou, tome dele o custo dela em ouro e madeira, até o saldo disponível de cada recurso.";
    if (nome === "Ciclone") return "No início da rodada, escolha uma unidade inimiga que não seja herói. Ela mantém as habilidades, mas não ataca nem sofre baixas nesta rodada.";
    if (nome === "Mira Certeira") return "Depois que o adversário escolher uma baixa causada por você, transfira essa baixa para outra unidade válida dele.";
    if (nome === "Revigorar Floresta" && !TD.jogo.estado.reservasNaturais) return "No início da Coleta, reduza a exaustão de uma floresta em um grau, de total para parcial ou de parcial para nenhuma.";
    if (nome === "Apelo às Armas") return "Antes de se mover, transforme seus operários em infantaria até o fim do turno. Eles não podem coletar recursos neste turno.";
    if (nome === "Invisibilidade") return "Antes das baixas, evite uma baixa de um jogador ou cure um ferimento de um herói à sua escolha.";
    if (nome === "Dispersar Magia") return "Cancele uma carta de batalha ou habilidade de herói antes da resolução do efeito.";
    if (nome === "Teia Funesta") return "No início da rodada, impeça o ataque aéreo de um adversário nesta rodada. Suas voadoras podem sofrer baixas no corpo a corpo até o fim da batalha.";
    if (nome === "Portal de Cidade") return "Antes dos combates, leve suas tropas de um hexágono para uma cidade ou forte pronto seu ou de um aliado.";
    if (nome === "Raiz da Ruína") return "Na sua vez, escolha uma raça inimiga e um hexágono. As peças dessa raça ali não poderão se mover no próximo Movimento dela.";
  }
  if (nome === "Gume Lunar" && TD.jogo?.estado?.tronoGelado)
    return "Após os ataques, faça um ataque extra de força 2 por acerto obtido nesta etapa.";
  if (nome === "Revigorar Floresta" && TD.jogo?.estado?.reservasNaturais)
    return "No início da Coleta, adicione 10 de madeira a uma floresta.";
  if (nome === "Raiz da Ruína" && TD.jogo?.estado.cartasFase.ruinaAntecipada) {
    return "Na sua vez, escolha um hexágono. Cada peça inimiga nele perde um passo no próximo Movimento do seu dono.";
  }
  return nome === TD.Experiencia.cartaDeVitoria
    ? "Revele esta carta para ganhar 1 ponto de vitória." : TD.Experiencia.efeitos[nome];
}

function resumoDaJogada(nome, texto) {
  const trono = TD.jogo?.estado?.tronoGelado;
  return ({
    "Lanças Envenenadas": "Role de novo os dados que erraram nesta etapa.",
    "Tambores de Guerra": "Suas unidades ganham ataque de área nesta rodada.",
    Rugido: "Suas unidades ganham ataque de área nesta rodada.",
    "Grande Vodu": "Nesta rodada, role 1 dado por baixa. De 1 a 4, evite a baixa.",
    Hex: "O alvo não ataca nem usa habilidades nesta rodada.",
    "Fogo Interior": "Até o fim da rodada, +1 dado para você e −1 para um rival nas etapas em que atacarem.",
    "Martelos da Tempestade": "Cada voadora sua ataca com 2 dados nesta rodada.",
    Defender: "Role 1 dado por acerto recebido. Cada 1 ou 2 evita uma baixa.",
    Maldição: "Role 1 dado por acerto recebido. Cada 1 ou 2 evita uma baixa.",
    Nuvem: "Ninguém ataca à distância nesta rodada.",
    Recursos: "Ganhe 2 de ouro ou 2 de madeira.",
    Rapidez: "Peças ainda imóveis de uma casa podem andar até 3 passos.",
    "Portal de Cidade": trono ? "Leve suas tropas a uma cidade ou forte seu ou de um aliado." : "Leve as tropas de uma casa à sua cidade ou forte.",
    "Apelo às Armas": trono ? "Operários viram infantaria e não coletam neste turno." : "Operários atacados lutam até o fim do Movimento.",
    Invisibilidade: trono ? "Evite uma baixa ou cure 1 ferimento de herói." : "Evite uma baixa da sua facção.",
    Polimorfo: "O alvo não ataca nesta rodada, mas mantém as habilidades.",
    "Escudo Elétrico": "Role 1 dado por inimigo na casa do alvo. Cada 1 causa uma baixa.",
    "Força Berserker": "Corpo a corpo com 2 dados por unidade. Sofra 2 baixas extras ao fim da etapa.",
    Devorar: "Retire uma tropa terrestre até o fim da batalha.",
    Prender: "Voadoras inimigas ficam vulneráveis no corpo a corpo até o fim da batalha." + (trono ? " Sem ataque aéreo nesta rodada." : ""),
    Pilhagem: "Tome do inimigo até o custo da unidade perdida.",
    Sentinela: "Consulte em segredo a mão de um adversário.",
    Ciclone: "Nesta rodada, o alvo não ataca nem sofre baixas. Mantém as habilidades.",
    "Mira Certeira": trono ? "Transfira a baixa escolhida pelo adversário para outra unidade válida." : "Escolha a próxima baixa inimiga válida.",
    "Gume Lunar": trono ? "Faça um ataque extra de força 2 por acerto nesta etapa." : "Role mais 1 dado por baixa causada.",
    "Frenesi Profano": "Ataque à distância com 2 dados por unidade. Sofra 1 baixa extra ao fim da etapa.",
    Possessão: "Elimine uma tropa inimiga e substitua por outra do mesmo tipo, se houver na reserva.",
    "Nuvem de Doença": "Role 1 dado por inimigo na batalha. Cada 1 causa uma baixa.",
    "Sopro Congelante": "O adversário pula a Compra.",
    "Selo Funesto": "Role 1 dado por acerto recebido. De 1 a 3, evite uma baixa.",
    "Obra Espectral": "Inicie uma obra na cidade sem usar operário.",
    "Dispersar Magia": trono ? "Cancele uma carta ou poder de herói." : "Cancele uma carta de batalha.",
    "Abolir Magia": "Cancele uma carta ou poder de herói.",
    "Escudo Antimagia": "Cancele uma carta ou poder de herói.",
    Expurgar: "Cancele uma carta ou poder de herói."
  })[nome] || texto;
}

function rotuloDaCarta(nome, quantidade) {
  const copias = quantidade > 1 ? `<span class="quantidade-carta-experiencia">×${quantidade}</span>` : "";
  return `<span class="rotulo-carta-experiencia">${iconeDaCarta(nome)}<span>${nome}</span></span>${copias}`;
}

const facesDosDados = new Map();
function faceDoDado(valor) {
  if (facesDosDados.has(valor)) return facesDosDados.get(valor);
  const pontos = PONTOS_NAS_FACES[valor].map(posicao =>
    `<circle cx="${9 + (posicao % 3) * 9}" cy="${9 + Math.floor(posicao / 3) * 9}" r="3.05"/>`).join("");
  const face = `<svg class="face-dado-batalha" viewBox="0 0 36 36" aria-hidden="true">${pontos}</svg>`;
  facesDosDados.set(valor, face);
  return face;
}

const girosAtivos = new Set();
let timerDosDados;
// As faces intermediárias são apenas visuais. O resultado já foi definido pelas regras.
async function girarDado(dado, indice, duracao, atraso = 0) {
  if (!dado.animate || TD.animacoesReduzidas) return;
  const giro = dado.animate([
    { transform: "translateY(-9px) rotate(-270deg) scale(.55)", opacity: .2 },
    { transform: "translateY(2px) rotate(14deg) scale(1.08)", offset: .74 },
    { transform: "rotate(-5deg)", offset: .9 },
    { transform: "none" }
  ], { duration: duracao, delay: atraso, fill: "backwards", easing: "ease-out" });
  let passo = 0;
  const trocar = () => {
    dado.innerHTML = faceDoDado((indice + passo * 5) % 6 + 1);
    passo++;
  };
  trocar();
  const atualizar = () => {
    if (dado.isConnected && giro.currentTime >= atraso) trocar();
  };
  girosAtivos.add(atualizar);
  if (girosAtivos.size === 1) timerDosDados = setInterval(() => {
    if (TD.relogio.pausado) return;
    for (const passo of girosAtivos) passo();
  }, 75);
  try { await giro.finished; }
  catch (erro) { if (erro.name !== "AbortError") throw erro; }
  finally {
    girosAtivos.delete(atualizar);
    if (!girosAtivos.size) clearInterval(timerDosDados);
  }
}

TD.Interface = class Interface {
  static passarCelular(jogador, etapa, ganhos) {
    const tela = document.getElementById("passar-celular");
    tela.style.setProperty("--cor-jogador", jogador.cor);
    tela.querySelector("h2").textContent = TD.CONFIG.faccoes[jogador.faccao].nome;
    tela.querySelector("h2").prepend(TD.brasao(jogador.faccao));
    const resumo = tela.querySelector("#resumo-coleta");
    resumo.hidden = !ganhos;
    for (const valor of resumo.querySelectorAll("[data-recurso]")) {
      valor.textContent = ganhos ? "+" + ganhos[valor.dataset.recurso] : "";
    }
    tela.querySelector("p").textContent = etapa;
    tela.oncancel = evento => evento.preventDefault();
    tela.onkeydown = evento => evento.stopPropagation();
    tela.showModal();
    return new Promise(resolve => {
      tela.querySelector("button").onclick = () => {
        tela.close();
        resolve();
      };
    });
  }

  static async revelarMaoInicial(estado, somDaPartida, jogador, permitir = false, repetir = false) {
    const mao = estado.experiencia.get(jogador?.id)?.mao;
    if (!mao?.length) return;

    const dialogo = document.getElementById("cartas-iniciais");
    const baralho = dialogo.querySelector(".baralho-inicial");
    const instrucao = dialogo.querySelector(".instrucao-baralho-inicial");
    const lista = dialogo.querySelector(".mao-inicial");
    const efeito = document.getElementById("efeito-sorteio");
    const aviso = dialogo.querySelector("[role=status]");
    const continuar = dialogo.querySelector("footer button");
    if (estado.jogadores.filter(j => j.ehHumano).length > 1) {
      instrucao.textContent = TD.CONFIG.faccoes[jogador.faccao].nome;
    } else if (mao.length !== 3) instrucao.textContent = `Revele ${mao.length} cartas`;
    dialogo.style.setProperty("--cor-sorteio", jogador.cor);
    dialogo.oncancel = e => e.preventDefault();
    const inicio = repetir ? Promise.resolve() : new Promise(resolve => baralho.addEventListener("click", resolve, { once: true }));

    for (const nome of mao) {
      // A grade reserva a altura do maior efeito, inclusive com fonte ampliada.
      const medida = document.createElement("p");
      medida.setAttribute("aria-hidden", "true");
      medida.textContent = efeitoDaCarta(nome);
      efeito.parentElement.append(medida);
      const carta = document.createElement("li");
      carta.className = "carta-inicial";
      carta.setAttribute("aria-hidden", "true");
      carta.innerHTML = `<button type="button" disabled aria-controls="efeito-sorteio" aria-expanded="false" class="sorteio-carta-faces">
        <span class="sorteio-verso" aria-hidden="true"></span>
        <span class="sorteio-frente">${iconeDaCarta(nome)}<strong></strong></span>
      </button>`;
      carta.querySelector("strong").textContent = nome;
      carta.querySelector("button").addEventListener("click", evento => {
        const aberta = lista.querySelector('[aria-expanded="true"]');
        aberta?.setAttribute("aria-expanded", "false");
        efeito.hidden = aberta === evento.currentTarget;
        if (!efeito.hidden) {
          evento.currentTarget.setAttribute("aria-expanded", "true");
          efeito.textContent = medida.textContent;
        }
      });
      lista.appendChild(carta);
    }
    dialogo.showModal();
    await inicio;
    const baralhoMaior = baralho.getBoundingClientRect();
    dialogo.classList.remove("aguardando-baralho");
    const animacoesDaRevelacao = [];
    let pulouRevelacao = false;
    const pularRevelacao = evento => {
      if (evento.target.closest(".menu-mobile, #opcoes-partida")) return;
      pulouRevelacao = true;
      for (const animacao of animacoesDaRevelacao) animacao.cancel();
    };
    const menor = baralho.getBoundingClientRect();
    if (!TD.animacoesReduzidas && baralho.animate) {
      instrucao.textContent = "Pular animação";
      baralho.title = instrucao.textContent;
      // O clique que abriu o baralho já passou pela fase de captura.
      dialogo.addEventListener("click", pularRevelacao, true);
      const dx = baralhoMaior.x + baralhoMaior.width / 2 - menor.x - menor.width / 2;
      const dy = baralhoMaior.y + baralhoMaior.height / 2 - menor.y - menor.height / 2;
      animacoesDaRevelacao.push(baralho.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${baralhoMaior.width / menor.width})` },
        { transform: "none", opacity: 0 }
      ], { duration: 580, easing: "ease-out", fill: "forwards" }));
    }

    const cartas = [...lista.children];
    if (TD.animacoesReduzidas || !baralho.animate) somDaPartida.efeito("revelar-carta");
    await Promise.all(cartas.map(async (carta, indice) => {
      if (!pulouRevelacao && !TD.animacoesReduzidas && carta.animate) {
        const origem = indice === 0 ? baralhoMaior : menor;
        const destino = carta.getBoundingClientRect();
        const x = origem.x + origem.width / 2 - destino.x - destino.width / 2;
        const y = origem.y + origem.height / 2 - destino.y - destino.height / 2;
        const tempo = { duration: 880, delay: indice * 210, fill: "backwards" };
        carta.classList.add("virando");
        const movimento = carta.animate([
          { transform: `translate(${x}px, ${y}px) scale(.7)`, opacity: 0 },
          { opacity: 1, offset: .13 },
          { transform: "none", opacity: 1, offset: .46 },
          { transform: "none", opacity: 1 }
        ], { ...tempo, easing: "ease-out" });
        const virada = carta.querySelector(".sorteio-carta-faces").animate([
          { transform: "perspective(480px) rotateY(0deg)", offset: 0 },
          { transform: "perspective(480px) rotateY(0deg)", offset: .38 },
          { transform: "perspective(480px) rotateY(180deg)", offset: .7 },
          { transform: "perspective(480px) rotateY(180deg)", offset: 1 }
        ], tempo);
        animacoesDaRevelacao.push(movimento, virada);
        const som = TD.relogio.agendar(() => {
          if (!pulouRevelacao && dialogo.open) somDaPartida.efeito("revelar-carta");
        }, tempo.delay + tempo.duration * .38);
        await Promise.allSettled([movimento.finished, virada.finished]);
        TD.relogio.cancelar(som);
        carta.classList.remove("virando");
      }
      carta.removeAttribute("aria-hidden");
      aviso.textContent = `Carta ${indice + 1} de ${mao.length}. ${mao[indice]}`;
    }));
    dialogo.removeEventListener("click", pularRevelacao, true);
    baralho.disabled = true;
    animacoesDaRevelacao[0]?.cancel();
    baralho.removeAttribute("title");
    const consultas = lista.querySelectorAll("button");
    consultas.forEach(botao => botao.disabled = false);
    continuar.hidden = false;
    continuar.disabled = false;
    continuar.focus({ preventScroll: true });
    const novoSorteio = await new Promise(resolve => {
      const novamente = document.createElement("button");
      if (permitir) {
        novamente.type = "button";
        novamente.className = "btn-avancar";
        novamente.textContent = "Sortear de novo";
        continuar.after(novamente);
      }
      const decidir = evento => {
        continuar.removeEventListener("click", decidir);
        novamente.remove();
        resolve(evento.currentTarget === novamente);
      };
      continuar.addEventListener("click", decidir);
      novamente.addEventListener("click", decidir);
    });
    efeito.hidden = true;
    consultas.forEach(botao => botao.disabled = true);
    continuar.disabled = true;
    if (!novoSorteio && !TD.animacoesReduzidas && cartas[0].animate) {
      dialogo.classList.add("enviando-cartas");
      await this.enviarCartasParaMao(cartas);
    }
    dialogo.close();
    lista.replaceChildren();
    efeito.parentElement.replaceChildren(efeito);
    efeito.textContent = aviso.textContent = "";
    dialogo.classList.remove("enviando-cartas");
    dialogo.classList.add("aguardando-baralho");
    baralho.disabled = false;
    continuar.hidden = true;
    return novoSorteio;
  }

  static async enviarCartasParaMao(cartas) {
    const mao = document.getElementById("mao-experiencia").getBoundingClientRect();
    const painelVisivel = mao.width > 0 &&
      mao.left >= window.innerWidth / 2 && mao.right <= window.innerWidth &&
      mao.top >= 0 && mao.top + 30 <= window.innerHeight;
    const destinoX = painelVisivel ? mao.left + mao.width / 2 : window.innerWidth - 32;
    const destinoY = painelVisivel ? mao.top + Math.min(mao.height / 2, 36) : window.innerHeight - 36;
    const viagens = cartas.map((carta, indice) => {
      const { x, y, width, height } = carta.getBoundingClientRect();
      const dx = destinoX - x - width / 2;
      const dy = destinoY - y - height / 2;
      return carta.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx * .68}px, ${dy * .68 - 16}px) scale(.48)`, opacity: 1, offset: .7 },
        { transform: `translate(${dx}px, ${dy}px) scale(.16)`, opacity: 0 }
      ], { duration: 650, delay: indice * 90, easing: "ease-in-out", fill: "both" }).finished;
    });
    await Promise.allSettled(viagens);
  }

  constructor(estado, config, renderTabuleiro) {
    this.renderTabuleiro = renderTabuleiro;
    this.estado = estado;
    this.config = config;
    this.somDaPartida = new TD.SomDaPartida(document.querySelectorAll("[data-som-partida]"));
    this.territorioDoDado = null;
    this.recolhendoTudo = false;
    this.avisoCentralAtivo = false;
    this.avancoAutomaticoPendente = false;
    this.temporizadorAviso = null;
    this.temporizadorFimDaFase = null;
    this.cidadeAberta = null;
    this.forteAberto = null;
    this.unidadeConsultada = null;
    this.operarioParaForte = null;
    this.escolhendoForte = false;
    this.cartaDaFaseAberta = null;
    this.escolhaCartaNoMapa = null;
    this.cartaConsultada = null;
    this.cartaDeBatalhaAberta = null;
    this.recompensaDaBatalha = null;
    this.evolucaoConsultada = null;
    this.modoCidade = null;
    this.vagasDeTreinoSelecionadas = new Map();
    this.tiposSelecionadosNaCompra = new Set();
    this.equipesDeObra = new Map();
    this.fortesMarcados = [];
    this.reforcoSelecionadoNaCidade = null;
    this.arrasteDoReforco = null;
    this.ignorarCliqueDoArraste = false;
    this.operariosEmTransitoNaCidade = new Set();
    this.filaDePontos = Promise.resolve();
    this.selados = new WeakMap();
    this.protecoesNosDados = new WeakMap();
    this.invisiveis = new WeakMap();
    this.el = {
      tabuleiro: document.getElementById("tabuleiro"),
      miniCartaoUnidade: document.getElementById("mini-cartao-unidade"),
      botaoForteMapa: document.getElementById("btn-construir-forte-mapa"),
      turnoNumero: document.getElementById("turno-numero"),
      turnoJogador: document.getElementById("turno-jogador"),
      reguaFases: document.getElementById("regua-fases-trilho"),
      descricaoFase: document.getElementById("descricao-fase"),
      avisoFase: document.getElementById("aviso-fase"),
      instrucaoCampoBatalha: document.getElementById("instrucao-campo-batalha"),
      botao: document.getElementById("btn-avancar"),
      recolherTudo: document.getElementById("btn-recolher-tudo"),
      cartaoColeta: document.getElementById("cartao-coleta"),
      estoqueDestinoColeta: document.getElementById("estoque-destino-coleta"),
      vezNoCentro: document.getElementById("vez-no-centro"),
      mensagemVez: document.getElementById("mensagem-vez"),
      faseNoCentro: document.getElementById("fase-no-centro"),
      resultado: document.getElementById("resultado-recolha"),
      dado: document.getElementById("dado-recolha"),
      textoRecolha: document.getElementById("texto-recolha"),
      tituloFaccao: document.getElementById("titulo-faccao"),
      jogadores: document.getElementById("lista-jogadores"),
      cartasUnidades: document.getElementById("cartas-unidades"),
      resumoExperiencia: document.getElementById("resumo-experiencia"),
      maoExperiencia: document.getElementById("mao-experiencia"),
      avisoCartaJogada: document.getElementById("aviso-carta-jogada"),
      escolhaCartaMapa: document.getElementById("escolha-carta-mapa"),
      nomeCartaMapa: document.getElementById("nome-carta-mapa"),
      efeitoCartaMapa: document.getElementById("efeito-carta-mapa"),
      instrucaoCartaMapa: document.getElementById("instrucao-carta-mapa"),
      usoExperiencia: document.getElementById("uso-experiencia"),
      cancelarPortal: document.getElementById("btn-cancelar-portal"),
      painelTerritorio: document.getElementById("painel-territorio"),
      tituloInfoHex: document.getElementById("info-hex-titulo"),
      infoHex: document.getElementById("info-hex")
    };
    this.combate = {
      dialogo: document.getElementById("cartao-combate"),
      titulo: document.getElementById("combate-titulo"),
      conteudo: document.getElementById("combate-conteudo"),
      sorteio: document.getElementById("sorteio-cartas-batalha")
    };
    this.cartaoExperiencia = {
      dialogo: document.getElementById("cartao-experiencia"),
      titulo: document.getElementById("experiencia-titulo"),
      icone: document.getElementById("experiencia-icone"),
      descricao: document.getElementById("experiencia-descricao"),
      conteudo: document.getElementById("experiencia-conteudo")
    };
    this.cartaoForte = {
      dialogo: document.getElementById("cartao-forte"),
      opcoes: document.getElementById("forte-opcoes")
    };
    this.cartaoAdversario = {
      dialogo: document.getElementById("cartao-adversario"),
      cidade: document.getElementById("adversario-cidade"),
      faccao: document.getElementById("adversario-faccao"),
      dados: document.getElementById("adversario-dados"),
      cartas: document.getElementById("adversario-cartas"),
      tropas: document.getElementById("adversario-tropas"),
      edificios: document.getElementById("adversario-edificios")
    };
    this.cartao = {
      dialogo: document.getElementById("cartao-cidade"),
      nome: document.getElementById("cidade-nome"),
      faccao: document.getElementById("cidade-faccao"),
      madeira: document.getElementById("cidade-madeira"),
      ouro: document.getElementById("cidade-ouro"),
      ocupacaoStatus: document.getElementById("cidade-ocupacao-status"),
      tropas: document.getElementById("cidade-tropas"),
      ficha: document.querySelector("#cartao-cidade .cidade-ficha"),
      colocarNaCapital: document.getElementById("cidade-colocar-na-capital"),
      destinosDosFortes: document.getElementById("cidade-destinos-fortes"),
      acoesPlanta: document.getElementById("cidade-acoes-planta"),
      encerrarTurno: document.getElementById("cidade-encerrar-turno"),
      painelConstruir: document.getElementById("cidade-construir"),
      fortesCidade: document.querySelector(".cidade-fortes"),
      construirForte: document.getElementById("cidade-construir-forte"),
      painelEvoluir: document.getElementById("cidade-evoluir"),
      orientacao: document.getElementById("cidade-orientacao"),
      requisitoEvolucao: document.getElementById("cidade-evolucao-requisito"),
      modoRecrutamento: document.getElementById("cidade-modo-recrutamento"),
      totalCompra: document.getElementById("cidade-total-compra"),
      vistaPlanta: document.getElementById("cidade-vista-planta"),
      edificiosPorTipo: document.getElementById("cidade-edificios-por-tipo")
    };

    this.el.avisoFase.addEventListener("click", evento => {
      if (this.estado.fase !== "movimento") return;
      evento.stopPropagation();
      this.avisoMovimentoFechado = this.el.avisoFase.textContent;
      this.el.avisoFase.hidden = true;
    });
    this.el.botao.addEventListener("click", () => this.movendoEstrutura ? this.confirmarEstrutura() : this.encerrarParticipacao());
    this.ancientes = document.getElementById("btn-ancientes");
    this.altar = document.getElementById("btn-altar");
    estado.eventos.on("orc:magia", op => {
      const { nome, alvos } = op;
      if (nome === "Terremoto") {
        op.espera = new Promise(resolve => this.oferecerMagiaMapa({
          h: estado.altarDoJogador(), poder: { nome, custo: 4 },
          mao: estado.experiencia.get(estado.jogadorAtual.id).mao,
          terremoto: { alvos, resolve },
          destinos: [...new Set(alvos.map(a => a.local))].map(id => ({ id }))
        }));
        return;
      }
      const { heroi, magia } = alvos[0];
      op.espera = this.prepararReencarnacao(heroi, magia).then(() => new Promise(resolve => this.oferecerMagiaMapa({
        h: heroi, poder: { nome, custo: 4 },
        mao: estado.experiencia.get(heroi.jogadorId).mao,
        reencarnacao: { alvo: alvos[0], resolve }
      })));
    });
    estado.eventos.on("heroi:evolucao", dados => {
      // A evolução pode chegar antes da última atualização do combate.
      this.verificarConquistas();
      this.filaDePontos.then(() => {
        if (estado.evolucaoPendente === dados.h) TD.Herois.oferecerNivel(estado, dados);
      });
    });
    estado.eventos.on("heroi:evoluiu", () => {
      this.fecharMiniCartaoUnidade();
      this.atualizarJogadores();
    });
    this.altar.onclick = () => {
      if (estado.fase === "compra") return TD.Herois.escolherRetorno(estado,
        (jogador, origem) => this.apresentarRetornoAoAltar(jogador, origem));
      this.escolherCasaDoHeroi(estado.locaisDoHeroi());
    };
    this.ancientes.onclick = () => this.movendoEstrutura ? this.cancelarEstrutura() : this.escolherEstrutura();
    estado.eventos.on("vidente:espiar", c => {
      if (estado.podeEspiar(c)) this.visaoDistante(estado.altarDoJogador(), c);
    });
    estado.eventos.on("vidente:consulta", c => {
      const id = estado.jogadorLocal?.id;
      if (c?.vistaPor?.includes(id) && !c.revelada) this.visaoDistante({ jogadorId: id }, c, true);
    });
    estado.eventos.on("estrutura:moveu", () => {
      this.atualizarJogadores();
      this.atualizarTurno();
    });
    this.el.recolherTudo.addEventListener("click", () => {
      if (estado.ganhosDaColetaAutomatica && estado.podeEncerrarRecolha()) this.concluirColetaAutomatica();
      else this.recolherTodosOsTerritorios();
    });
    const dialogoCidade = this.cartao.dialogo;
    this.configurarGestosDaPlanta();
    fecharAoClicarFora(dialogoCidade, () => {
      if (this.vagasDeTreinoSelecionadas.size || this.tiposSelecionadosNaCompra.size || this.fortesMarcados.length) this.cancelarSelecaoDaCompra();
      else dialogoCidade.close();
    }, evento => {
      const alvo = evento.target;
      if (alvo.closest("dialog") !== dialogoCidade) return false;
      return !alvo.closest(".cidade-ficha, .cidade-destinos-fortes");
    });
    const dialogoAdversario = this.cartaoAdversario.dialogo;
    fecharAoClicarFora(dialogoAdversario, () => dialogoAdversario.close(),
      evento => !evento.target.closest("button"));
    const acoesPartilha = document.getElementById("acoes-partilha");
    const avisoPartilha = document.getElementById("aviso-partilha");
    dialogoAdversario.addEventListener("close", () => { avisoPartilha.textContent = ""; });
    acoesPartilha.addEventListener("click", evento => {
      const botao = evento.target.closest("button[data-partilha]");
      const aliado = this.cidadeAberta?.jogador;
      const humano = this.jogadorHumano;
      if (!botao || !aliado || !humano) return;
      const { partilha, recurso } = botao.dataset;
      const pedir = partilha === "pedir";
      const [origem, destino] = pedir ? [aliado, humano] : [humano, aliado];
      const fezTransferencia = (!pedir || aliado.recursos[recurso] > 2) &&
        estado.transferirRecurso(origem.id, destino.id, recurso);
      avisoPartilha.textContent = fezTransferencia
        ? `${origem.nome} cedeu 1 de ${recurso} para ${destino.nome}.`
        : `${origem.nome} não cedeu ${recurso}.`;
      acoesPartilha.querySelector(`[data-partilha="${partilha}"][data-recurso="${recurso}"]:not(:disabled)`)?.focus();
    });
    estado.eventos.on("recursos:partilhados", () => {
      this.atualizarJogadores();
      if (estado.fase === "compra") this.atualizarTurno();
      else this.atualizarCidade();
    });

    this.configurarConsultasMobile();
    for (const lista of [this.el.cartasUnidades, this.cartaoAdversario.cartas]) {
      const painel = lista.nextElementSibling;
      const selecionar = botao => {
        const anterior = lista.querySelector('[aria-expanded="true"]');
        anterior?.setAttribute("aria-expanded", "false");
        const atual = botao !== anterior ? botao : null;
        atual?.setAttribute("aria-expanded", "true");
        for (const efeito of painel.children) {
          efeito.setAttribute("aria-hidden", String(efeito.id !== atual?.getAttribute("aria-controls")));
        }
      };
      lista.addEventListener("click", evento => {
        const botao = evento.target.closest("[data-habilidade-unidade]");
        if (botao) selecionar(botao);
      });
      const dialogo = lista === this.el.cartasUnidades ? document.getElementById("consulta-cartas") : dialogoAdversario;
      dialogo.addEventListener("close", () => selecionar(null));
    }
    this.el.maoExperiencia.addEventListener("click", e => {
      const carta = e.target.closest("button[data-carta-mao]");
      if (!carta || this.escolhaCartaNoMapa) return;
      const nome = carta.dataset.cartaMao;
      if (nome === "Raiz da Ruína" && this.cartaAguardandoDecisao?.tipo === "ruina") {
        this.iniciarEscolhaCartaNoMapa(nome);
        return;
      }
      this.cartaConsultada = this.cartaConsultada === nome ? null : nome;
      this.atualizarConsultaDeCarta();
    });
    this.el.cancelarPortal.addEventListener("click", () => this.cancelarPortalPreparado());
    estado.eventos.on("experiencia:mudou", () => {
      this.atualizarJogadores();
      if (this.cartaoAdversario.dialogo.open) this.atualizarCidade();
    });
    estado.eventos.on("experiencia:comprada", compra => this.apresentarCompraDeBatalha(compra));
    estado.eventos.on("prisioneiro:encontrado", jogador => this.anunciarResgate(jogador));
    estado.eventos.on("portal:recuo-ia", ({ jogador, quantidade }) => {
      const aviso = document.getElementById("aviso-portal-ia");
      const tropas = quantidade === 1 ? "1 unidade" : quantidade + " unidades";
      aviso.textContent = jogador.nome + " (IA) usou Portal de Cidade e retirou " + tropas + " antes do combate.";
      TD.relogio.cancelar(this.tempoAvisoPortal);
      this.tempoAvisoPortal = TD.relogio.agendar(() => aviso.textContent = "", 4500);
    });
    estado.eventos.on("portal:solicitacao-mudou", () => this.atualizarExperiencia(this.jogadorHumano));
    estado.eventos.on("cartas-fase:mudou", () => {
      this.atualizarCartaoExperiencia();
      if (this.cartaAguardandoDecisao?.tipo === "portal" && !this.escolhaCartaNoMapa) {
        this.iniciarEscolhaCartaNoMapa("Portal de Cidade");
      } else if (this.escolhaCartaNoMapa) this.atualizarEscolhaCartaNoMapa();
      this.atualizarTurno();
      this.atualizarJogadores();
    });
    estado.eventos.on("carta-mapa:escolha", id => this.movendoEstrutura ? this.escolherEstrutura(id) : this.escolherAlvoNoMapa(id));
    this.el.escolhaCartaMapa.addEventListener("click", e => {
      const acao = e.target.closest("[data-carta-mapa-acao]")?.dataset.cartaMapaAcao;
      if (acao === "usar-ruina") {
        this.escolhaCartaNoMapa.ofertaRuina = false;
        this.atualizarEscolhaCartaNoMapa(true);
        return;
      }
      if (this.escolhaCartaNoMapa?.ofertaRuina && e.target.closest("#mini-ruina, .texto-carta-mapa")) {
        const painel = this.el.escolhaCartaMapa;
        const aberta = painel.classList.toggle("ruina-detalhes");
        painel.querySelector("#mini-ruina").setAttribute("aria-expanded", String(aberta));
        return;
      }
      if (e.target.closest("#mini-ruina") || acao === "recolher") {
        const painel = this.el.escolhaCartaMapa;
        const inicio = painel.getBoundingClientRect();
        const aberta = painel.classList.toggle("ruina-aberta");
        painel.querySelector("#mini-ruina").setAttribute("aria-expanded", String(aberta));
        const fim = painel.getBoundingClientRect();
        if (!TD.animacoesReduzidas) {
          const x = inicio.x + inicio.width / 2 - fim.x - fim.width / 2;
          const y = inicio.y + inicio.height / 2 - fim.y - fim.height / 2;
          painel.animate([{ transform: `translate(${x}px,${y}px) scale(${inicio.width / fim.width})` },
            { transform: "none" }], { duration: 300, easing: "ease-out" });
        }
        painel.querySelector(aberta ? '[data-carta-mapa-acao="recolher"]' : "#mini-ruina").focus({preventScroll:true});
      }
      if (acao === "usar") this.usarCartaConsultada();
      if (acao === "confirmar") this.usarPortalNoMapa();
      if (acao === "voltar") this.voltarEscolhaDoPortal();
      if (acao === "cancelar") this.cancelarEscolhaCartaNoMapa();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && this.movendoEstrutura && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        this.cancelarEstrutura();
      } else if (e.key === "Escape" && this.escolhaCartaNoMapa) {
        e.preventDefault();
        this.cancelarEscolhaCartaNoMapa();
      } else if (e.key === "Escape" && this.cartaConsultada && !e.defaultPrevented && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        this.fecharConsultaDeCarta();
      } else if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]") &&
          this.cancelarPortalPreparado()) {
        e.preventDefault();
      } else if (e.key === "Escape") {
        this.fecharMiniCartaoUnidade();
        this.fecharBotaoForteNoMapa();
        if (this.escolhendoForte && !this.cartao.dialogo.open) estado.eventos.emit("forte:alternar-escolha");
      }
    });
    Interface.ativarConsultaMagias();
    document.addEventListener("click", e => {
      if (e.target.closest("[data-abrir-teleporte]")) {
        const op = estado.opcoesTeleporte();
        if (op && estado.jogadorAtual.ehHumano) {
          estado.limparSelecao();
          this.fecharMiniCartaoUnidade();
          this.oferecerMagiaMapa(op);
        }
        return;
      }
      const invocar = e.target.closest("[data-abrir-besouro], [data-abrir-fenix]");
      if (invocar) {
        const op = invocar.dataset.abrirFenix ? estado.opcoesFenix() : estado.opcoesBesouro();
        if (estado.jogadorAtual.ehHumano && op && op.h.id === (invocar.dataset.abrirFenix || invocar.dataset.abrirBesouro)) {
          estado.limparSelecao();
          this.fecharMiniCartaoUnidade();
          this.oferecerMagiaMapa(op);
        }
        return;
      }
      const abrirPacto = e.target.closest("[data-abrir-pacto]");
      if (abrirPacto) {
        const pacto = this.pactoDisponivel();
        if (pacto && pacto.h.id === abrirPacto.dataset.abrirPacto) {
          estado.limparSelecao();
          this.fecharMiniCartaoUnidade();
          this.oferecerPacto(pacto);
        }
        return;
      }
      if (e.target.closest("[data-evoluir-heroi]")) {
        const h = estado.altarDoJogador();
        if (estado.podeEvoluirPelaFicha(h)) TD.Herois.oferecerNivel(estado, {
          jogador: estado.jogadorAtual, h, proximo: estado.atributosHeroi(h, h.nivel + 1), pelaFicha: true
        });
        return;
      }
      if (e.target.closest("[data-magia-heroi]")) return;
      if (e.target.closest(".descricao-magia")) return;
      const clicouEmFicha = e.composedPath().some(elemento => elemento.matches?.(".ficha-combate, .ficha-operario"));
      if (!clicouEmFicha) {
        if (estado.fase === "movimento" && estado.jogadorAtual.ehHumano &&
            !confirmarMovimento && !document.querySelector(".escolta-dragao[open]") && !e.target.closest("#btn-mover-grupo, .escolta-dragao")) {
          estado.limparSelecao();
        }
        if (this.unidadeConsultada) this.fecharMiniCartaoUnidade();
      }
      const territorio = this.escolhendoForte && e.target.closest("#tabuleiro .territorio")?.dataset.id;
      if (this.operarioParaForte && !e.target.closest("#tabuleiro .ficha-construtora, #btn-construir-forte-mapa") &&
          !estado.locaisParaConstruirForte().includes(territorio)) {
        this.fecharBotaoForteNoMapa();
      }
    });
    this.cartaoExperiencia.dialogo.addEventListener("cancel", e => {
      e.preventDefault();
      this.fecharCartaDaFase();
    });
    this.cartaoExperiencia.dialogo.addEventListener("close", () => {
      if (!this.cartaoExperiencia.dialogo.open) {
        this.cartaDaFaseAberta = null;
        this.cartaoExperiencia.conteudo.querySelector(".mao-sentinela")?.remove();
      }
    });
    this.cartaoExperiencia.conteudo.addEventListener("click", e => {
      if (e.target.closest("[data-fechar-carta]")) this.fecharCartaDaFase();
    });
    this.cartaoExperiencia.conteudo.addEventListener("submit", e => {
      e.preventDefault();
      this.confirmarCartaDaFase(e.submitter);
    });
    estado.eventos.on("forte:modo", escolha => {
      this.escolhendoForte = escolha;
      this.mostrarFortesNoMapa();
      this.fecharBotaoForteNoMapa();
      this.atualizarTurno();
    });
    const marcarForte = operarioId => {
      if (!estado.jogadorAtual.ehHumano) return;
      const operario = estado.operariosParaConstruirForte().find(o => o.id === operarioId);
      if (!operario) return;
      const pendentes = this.rascunhoObras?.fortes || [];
      const local = operario.territorioId;
      const cooperar = estado.podeCooperar(local);
      const indice = pendentes.findIndex(f => f.equipe.includes(operario) || (cooperar && f.territorioId === local));
      if (indice >= 0) {
        const forte = pendentes[indice];
        const ajudante = cooperar && forte.equipe.length === 1 && estado.construtoresNoLocal(local)
          .find(o => !pendentes.some(f => f.equipe.includes(o)) && !estado.cartasFase.armados.has(o.id));
        if (ajudante) {
          const proposta = pendentes.slice();
          proposta[indice] = { ...forte, equipe: [...forte.equipe, ajudante] };
          const { tipos, equipes } = this.rascunhoObras;
          if (!estado.avaliarSelecaoDeCompra("construcao", tipos, false, equipes, proposta).impedimento) {
            pendentes[indice] = proposta[indice];
            return this.mostrarFortesNoMapa();
          }
        }
        this.retirarForteMarcado(pendentes, indice);
        return this.mostrarFortesNoMapa();
      }
      if (!this.operariosLivresParaForte(pendentes).includes(operario)) return;
      const construir = substituirId => {
        pendentes.push({ territorioId: local, equipe: [operario], substituirId });
        this.rascunhoObras ||= { tipos: [], equipes: new Map(), fortes: pendentes };
        if (!this.escolhendoForte) estado.eventos.emit("forte:alternar-escolha");
        this.mostrarFortesNoMapa();
      };
      const opcoes = estado.substituicoesParaObra(local, pendentes) || [];
      if (!opcoes.length) return construir();
      const janela = document.createElement("dialog");
      janela.className = "escolha-lista";
      janela.id = "substituir-forte";
      janela.setAttribute("aria-labelledby", "titulo-substituir-forte");
      janela.innerHTML = '<header><h3 id="titulo-substituir-forte">Qual forte destruir?</h3></header><div></div>';
      const adicionar = (texto, id) => {
        const botao = document.createElement("button");
        botao.textContent = texto;
        botao.onclick = () => {
          janela.close();
          if (id !== undefined) construir(id);
        };
        janela.querySelector("div").append(botao);
      };
      adicionar("Cancelar");
      for (const f of opcoes) adicionar(`Destruir ${f.id} · ${this.nomeDoCampo(f.territorioId)} (${f.territorioId})`, f.id);
      janela.onclose = () => janela.remove();
      document.body.append(janela);
      janela.showModal();
    };
    this.el.botaoForteMapa.addEventListener("click", () => marcarForte(this.operarioParaForte));
    const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
    this.el.botaoForteMapa.innerHTML =
      '<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-forte"/></svg>' +
      acaoComCusto("Marcar forte", custoEmOuro, custoEmMadeira);
    this.cartao.acoesPlanta.addEventListener("click", e => {
      const botao = e.target.closest("button[data-modo-cidade]");
      if (!botao || !this.cartao.dialogo.open || botao.closest("[hidden], [inert]")) return;
      if (botao.getAttribute("aria-disabled") === "true") {
        this.evolucaoConsultada = null;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador, botao.title);
        return;
      }
      const modo = botao.dataset.modoCidade;
      if (botao.hasAttribute("data-confirmar-compra")) {
        if (modo === "recrutamento") this.confirmarRecrutamento();
        else this.confirmarEvolucoesOuObras();
        return;
      }
      this.modoCidade = this.modoCidade === modo ? null : modo;
      this.evolucaoConsultada = null;
      this.vagasDeTreinoSelecionadas.clear();
      this.limparTiposDaCompra();
      this.atualizarCidade();
      if (e.detail !== 0) return;
      if (this.modoCidade === "construcao") {
        const { edificiosPorTipo, construirForte } = this.cartao;
        const lote = edificiosPorTipo.querySelector("[data-construir-edificio]");
        (lote || (!construirForte.hidden ? construirForte : botao)).focus();
      } else if (this.modoCidade === "evolucao") {
        this.cartao.edificiosPorTipo.querySelector("[data-tipo-evolucao]")?.focus();
      } else if (this.modoCidade === "recrutamento") {
        this.cartao.edificiosPorTipo.querySelector("[data-vaga-treino]")?.focus();
      } else if (this.modoCidade === "evolucao") {
        this.cartao.edificiosPorTipo.querySelector("[data-tipo-evolucao]")?.focus();
      }
    });
    this.cartao.encerrarTurno.addEventListener("click", () => {
      const { dialogo, encerrarTurno } = this.cartao;
      if (dialogo.open && !encerrarTurno.hidden && this.cidadeAberta?.jogador === this.estado.jogadorAtual &&
          ["compra", "colocar-em-jogo"].includes(this.estado.fase) && this.encerrarParticipacao()) dialogo.close();
    });
    this.cartao.fortesCidade.addEventListener("click", e => {
      const botao = e.target.closest("[data-retirar-forte]");
      if (!botao) return;
      this.retirarForteMarcado(this.fortesMarcados, Number(botao.dataset.retirarForte));
      this.atualizarCidade();
    });
    this.cartao.construirForte.addEventListener("click", e => {
      if (this.modoCidade !== "construcao") return;
      if (this.estado.locaisParaConstruirForte().length) this.escolherLocalDoForte(e.detail === 0);
      else if (this.estado.podeConsultarCustoDeConstrucao()) this.mostrarImpedimentoDaConstrucao();
    });
    this.cartao.edificiosPorTipo.addEventListener("click", e => {
      const botao = e.target.closest("button");
      if (!botao) return;
      const { construirEdificio, concluirObra, vagaTreino, tipoVaga, colocarReforco,
        tipoEvolucao, consultaEvolucao } = botao.dataset;
      if (botao.hasAttribute("data-evoluir")) {
        this.evolucaoConsultada = null;
        this.alternarTipoDaCompra(tipoEvolucao);
      } else if (consultaEvolucao) {
        this.evolucaoConsultada = this.evolucaoConsultada === consultaEvolucao ? null : consultaEvolucao;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador);
        if (this.evolucaoConsultada) this.cartao.requisitoEvolucao.scrollIntoView({ block: "nearest" });
      } else if (construirEdificio) {
        if (botao.hasAttribute("data-construcao-bloqueada")) this.mostrarImpedimentoDaConstrucao(construirEdificio);
        else this.alternarTipoDaCompra(construirEdificio);
      }
      else if (concluirObra) this.concluirObraNaCidade(concluirObra);
      else if (vagaTreino) this.alternarVagaDeTreino(tipoVaga, vagaTreino, Number(botao.dataset.pesquisa) || undefined);
      else if (colocarReforco) {
        const reforco = { tipo: tipoVaga, id: colocarReforco };
        const locais = tipoVaga === "heroi" ? estado.locaisDoHeroi() : [];
        if (locais.length === 1) {
          this.colocarReforcoDaPlanta(reforco, locais[0]);
        } else if (this.cartao.destinosDosFortes.hidden) {
          this.colocarReforcoDaPlanta(reforco, this.cidadeAberta.cidade.territorio);
        } else {
          const selecionado = this.reforcoSelecionadoNaCidade;
          this.selecionarReforcoNaCidade(selecionado?.id === reforco.id ? null : reforco);
        }
      }
    });
    this.cartao.colocarNaCapital.addEventListener("click", e => {
      this.confirmarDestinoDaCidade(this.cidadeAberta.cidade.territorio, e.detail === 0);
    });
    this.cartao.destinosDosFortes.addEventListener("click", e => {
      const destino = e.target.closest("button[data-destino-colocacao]")?.dataset.destinoColocacao;
      if (destino) this.confirmarDestinoDaCidade(destino, e.detail === 0);
    });
    dialogoCidade.addEventListener("pointerdown", e => this.iniciarArrasteDoReforco(e));
    dialogoCidade.addEventListener("pointermove", e => this.acompanharArrasteDoReforco(e));
    dialogoCidade.addEventListener("pointerup", e => this.soltarReforco(e));
    dialogoCidade.addEventListener("pointercancel", e => this.encerrarArrasteDoReforco(e.pointerId));
    dialogoCidade.addEventListener("pointerleave", e => {
      if (!this.arrasteDoReforco?.copia) this.encerrarArrasteDoReforco(e.pointerId);
    });
    dialogoCidade.addEventListener("lostpointercapture", e => {
      if (e.target === dialogoCidade) this.encerrarArrasteDoReforco(e.pointerId);
    });
    dialogoCidade.addEventListener("click", e => {
      if (e.detail > 0 && this.ignorarCliqueDoArraste) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    this.cartao.dialogo.addEventListener("keydown", e => {
      if (e.key !== "Escape" || e.target.closest("dialog") !== this.cartao.dialogo) return;
      if (this.reforcoSelecionadoNaCidade || this.arrasteDoReforco) {
        e.preventDefault();
        this.encerrarArrasteDoReforco();
        this.selecionarReforcoNaCidade(null);
      } else if (this.evolucaoConsultada) {
        e.preventDefault();
        this.evolucaoConsultada = null;
        this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador);
      } else if (this.vagasDeTreinoSelecionadas.size || this.tiposSelecionadosNaCompra.size || this.fortesMarcados.length) {
        e.preventDefault();
        this.cancelarSelecaoDaCompra();
      } else if (!this.estado.opcaoCompraAtual && (this.modoCidade === "construcao" || this.modoCidade === "evolucao")) {
        e.preventDefault();
        const botao = this.cartao.acoesPlanta.querySelector(`[data-modo-cidade="${this.modoCidade}"]`);
        this.modoCidade = null;
        this.atualizarCidade();
        botao?.focus();
      }
    });
    this.cartao.dialogo.addEventListener("close", () => {
      if (this.cartao.dialogo.open) return;
      this.cartao.tropas.classList.remove("recebendo-heroi");
      if (this.retornoDoAltar) void this.mostrarRetornoDoAltar();
      this.encerrarArrasteDoReforco();
      this.reforcoSelecionadoNaCidade = null;
      this.vagasDeTreinoSelecionadas.clear();
      this.limparTiposDaCompra();
      this.ignorarCliqueDoArraste = false;
    });
    for (const { dialogo } of [this.cartao, this.cartaoAdversario]) {
      dialogo.addEventListener("close", () => {
        if (!this.cartao.dialogo.open && !this.cartaoAdversario.dialogo.open) this.cidadeAberta = null;
      });
    }
    estado.eventos.on("cidade:solicitada", ({ id, acao }) => this.abrirCidade(id, acao));
    const abandonoDoForte = document.getElementById("confirmar-abandono-forte");
    let confirmarMovimento;
    fecharAoClicarFora(abandonoDoForte, () => abandonoDoForte.close("cancelar"));
    estado.eventos.on("forte:abandono-solicitado", confirmar => {
      if (confirmarMovimento) return;
      confirmarMovimento = confirmar;
      abandonoDoForte.returnValue = "";
      abandonoDoForte.showModal();
    });
    abandonoDoForte.addEventListener("close", () => {
      const confirmar = confirmarMovimento;
      confirmarMovimento = null;
      if (abandonoDoForte.returnValue === "mover") confirmar?.();
    });
    estado.eventos.on("forte:reforcos-solicitados", id => {
      this.forteAberto = id;
      this.atualizarForte();
    });
    this.cartaoForte.dialogo.addEventListener("close", () => {
      if (!this.cartaoForte.dialogo.open) this.forteAberto = null;
    });
    this.cartaoForte.dialogo.addEventListener("click", e => {
      const acao = e.target.closest("button[data-reforco]")?.dataset;
      if (!acao) {
        this.cartaoForte.dialogo.close();
        return;
      }
      const forte = estado.fortes.find(f => f.id === this.forteAberto);
      if (!this.cartaoForte.dialogo.open || !estado.jogadorAtual.ehHumano ||
          !estado.reforcosParaForte(forte).some(r => r.tipo === acao.reforco && r.quartelId === acao.quartel)) return;
      const { jogadorId, territorioId } = forte;
      if (acao.reforco === "operario") estado.colocarOperario(jogadorId, territorioId);
      else if (acao.reforco === "distancia") estado.colocarDistancia(jogadorId, acao.quartel, territorioId);
      else if (acao.reforco === "voadora") estado.colocarVoadora(jogadorId, acao.quartel, territorioId);
      else estado.colocarInfantaria(jogadorId, acao.quartel, territorioId);
    });
    const cancelarNoCombate = e => {
      e.preventDefault();
      if (e.repeat) return;
      const habilidade = this.combate.conteudo.querySelector('[data-consulta-batalha][aria-expanded="true"]');
      if (habilidade) {
        this.consultarHabilidadeNaBatalha(habilidade);
        habilidade.focus({ preventScroll: true });
      } else {
        const ficha = this.combate.conteudo.querySelector(':is(.tropa-consulta, [data-retrato-id])[aria-expanded="true"]');
        if (ficha) {
          this.consultarUnidadeNaBatalha();
          ficha.focus();
        } else if (this.cartaDeBatalhaAberta) this.cancelarEscolhaDeBatalha();
      }
    };
    this.combate.dialogo.addEventListener("cancel", cancelarNoCombate);
    this.combate.dialogo.addEventListener("keydown", e => {
      if (e.key === "Escape") cancelarNoCombate(e);
    });
    this.combate.sorteio.addEventListener("click", e => {
      const botao = e.target.closest("button[data-recolher-carta], button[data-fechar-sorteio]");
      if (botao && !botao.disabled) this.recolherCartaDaBatalha(botao);
    });
    this.combate.dialogo.addEventListener("click", e => {
      const painel = this.combate.conteudo.querySelector(".explicacao-alvo");
      const casa = e.target.closest(".alvo-territorio");
      if (painel && e.target.closest(".mestre-vento")) {
        e.stopPropagation();
        return;
      }
      if (painel && casa) {
        e.stopPropagation();
        painel.escolherAlvo(casa.dataset.id);
        return;
      }
      const carta = e.target.closest(".cartas-nas-laterais .carta-vertical-jogavel");
      if (painel && carta && carta.dataset.nomeCarta !== this.cartaDeBatalhaAberta) return;
      if (painel &&
          !e.target.closest(".explicacao-alvo, [data-combate='alvo-carta']")) {
        e.stopPropagation();
        if (!painel.classList.contains("previa-cura") && this.combate.conteudo.querySelector('[data-combate="alvo-carta"]') &&
            e.target.closest(".mapa-batalha [data-territorio], .perfil-unidade-ficha")) {
          const aviso = painel.querySelector(":scope > b");
          if (!aviso.dataset.anterior) aviso.dataset.anterior = aviso.textContent;
          TD.relogio.cancelar(this.tempoAlvoInvalido);
          aviso.textContent = "Alvo inválido. Escolha um alvo destacado.";
          this.tempoAlvoInvalido = TD.relogio.agendar(() => {
            if (aviso.dataset.anterior) aviso.textContent = aviso.dataset.anterior;
            delete aviso.dataset.anterior;
          }, 2000);
          return;
        }
        this.cancelarEscolhaDeBatalha();
      }
    }, true);
    this.combate.conteudo.addEventListener("click", e => {
      const ficha = e.target.closest(".tropa-consulta, [data-retrato-id]");
      if (!e.target.closest("#mini-cartao-batalha")) this.consultarUnidadeNaBatalha(ficha);
      const habilidade = e.target.closest("[data-consulta-batalha]");
      if (!e.target.closest("#batalha-descricao-habilidade")) this.consultarHabilidadeNaBatalha(habilidade);
      if (ficha || habilidade) return;
      const acao = e.target.closest("[data-combate]")?.dataset;
      if (!acao) return;
      if (acao.combate === "rolar") this.rolarDadosDoCombate();
      if (acao.combate === "baixa") this.selecionarBaixa(e.target.closest(".tropa-baixa"));
      if (acao.combate === "invocar") estado.escolherInvocacao(this.jogadorHumano.id, acao.id);
      if (acao.combate === "escolher-peconha") {
        const painel = e.target.closest(".escolha-driade");
        const jogadorId = this.jogadorHumano.id;
        painel.inert = true;
        e.target.closest("button").classList.add("etapa-escolhida");
        TD.relogio.agendar(() => {
          if (painel.isConnected) {
            painel.inert = false;
            estado.escolherEtapaDaPeconha(jogadorId, acao.id);
          }
        }, TD.animacoesReduzidas ? 0 : 220);
      }
      if (acao.combate === "continuar") {
        this.combate.conteudo.querySelector(".resultado-sobreposto[open]")?.close();
        this.combate.sorteio.replaceChildren();
        this.recompensaDaBatalha = null;
        estado.continuarAposBatalha();
      }
      if (acao.combate === "retirar") this.animarRetirada(e.target.closest("button"));
      if (acao.combate === "visao") this.visaoDistante(estado.batalhaAtual.cartas.janela.heroi);
      if (acao.combate === "mao-inicial") this.abrirMaoDeBatalha();
      if (acao.combate === "poder" || acao.combate === "carta") this.selecionarCartaDeBatalha(acao.nomeCarta);
      if (acao.combate === "alvo-carta") this.usarCartaDeBatalhaNoAlvo(acao.id, e.target.closest(".alvo-dado-cura"));
      if (acao.combate === "prosseguir-cartas") this.prosseguirNoCombate(acao.proximaCarta !== undefined ? acao.nomeCarta : null);
      if (acao.combate === "cancelar-carta") this.cancelarEscolhaDeBatalha();
    });
    this.combate.conteudo.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const alvo = e.target.closest(".alvo-territorio, .tropa-baixa, .tropa-alvo-carta, .tropa-consulta, [data-retrato-id]");
      if (!alvo || e.repeat) return;
      e.preventDefault();
      if (alvo.dataset.combate === "baixa") this.selecionarBaixa(alvo);
      else if (alvo.dataset.combate === "alvo-carta") this.usarCartaDeBatalhaNoAlvo(alvo.dataset.id);
      else this.consultarUnidadeNaBatalha(alvo);
    });
    let loteDefesa;
    const apresentarJogada = jogada => {
      if (["Grande Vodu", "Evasão"].includes(jogada.nome) && jogada.defesa) {
        const ataques = jogada.defesa.ataques;
        if (loteDefesa?.nome === jogada.nome && loteDefesa.jogadorId === jogada.jogadorId && loteDefesa.ataques === ataques) {
          loteDefesa.dados.push(...jogada.defesa.dados);
          return;
        }
        loteDefesa = jogada.defesa = { ...jogada.defesa, nome: jogada.nome, ataques, dados: [...jogada.defesa.dados] };
        queueMicrotask(() => { loteDefesa = null; });
      } else loteDefesa = null;
      // Na reação ao movimento local, a própria carta abre a câmera das raízes.
      if (jogada.nome === "Raiz da Ruína" && estado.fase === "movimento" &&
          estado.jogadorAtual === estado.jogadorLocal && estado.cartasFase.enraizadas.size) return;
      this.filaDePontos = this.filaDePontos
        .then(() => this.animarCartaJogada(jogada)).catch(erro => console.error(erro));
      if (jogada.defesa?.ataques) {
        const espera = this.filaDePontos;
        this.defesaEmCurso = espera;
        espera.then(() => {
          if (this.defesaEmCurso === espera) this.defesaEmCurso = null;
        });
      }
    };
    estado.eventos.on("carta:jogada", jogada => {
      // Quando há reação, mostre a carta antes de aguardar Dispersar Magia.
      if (jogada.nome === "Invisibilidade" && estado.batalhaAtual?.cartas.pendente?.responde === undefined) return;
      apresentarJogada(jogada);
      this.agendarFimDaFase();
    });
    estado.eventos.on("combate:descarte-mana", () => {
      if (!estado.combateAutomatico) apresentarJogada({ descarteMana: true });
    });
    this.resultadosMagias = [];
    estado.eventos.on("combate:resultado-magia", efeito => {
      if (estado.combateAutomatico || !estado.combateEmResolucao) return;
      // Reserve a vez do resultado antes que a IA anuncie a próxima jogada.
      const entrada = { efeito, batalha: estado.batalhaAtual, antes: this.filaDePontos };
      const pausa = new Promise(resolve => { entrada.liberar = resolve; });
      this.resultadosMagias.push(entrada);
      this.filaDePontos = entrada.antes.then(() => pausa);
    });
    estado.eventos.on("combate:pilhagem", ({ jogadorId, ganhos }) => {
      if (estado.combateAutomatico) return;
      const batalha = estado.batalhaAtual;
      const fim = this.filaDePontos = this.filaDePontos
        .then(() => this.animarPilhagem(batalha, jogadorId, ganhos)).catch(erro => console.error(erro));
      this.pilhagemEmCurso = fim;
      fim.then(() => {
        if (this.pilhagemEmCurso === fim) this.pilhagemEmCurso = null;
      });
    });
    estado.eventos.on("combate:selo", defesa => apresentarJogada({ nome: defesa.nome || "Selo Funesto", defesa }));
    estado.eventos.on("combate:acao", acao => {
      const impacto = acao.magia && impactosDeMagia[acao.nome];
      // A IA pode conjurar antes de o diálogo abrir. Buscar a ficha durante o anúncio.
      if (impacto && acao.alvoId != null && estado.combateEmResolucao && !estado.combateAutomatico &&
          !TD.animacoesReduzidas) {
        const jogada = { ...acao, impacto, batalha: estado.batalhaAtual };
        if (impacto.forma) {
          this.formasPendentes ??= new Map();
          this.formasPendentes.set(acao.alvoId, jogada);
        }
        return apresentarJogada(jogada);
      }
      if (acao.magia && ["Ritual Sombrio", "Ressurreição", "Caminhar no Vento"].includes(acao.nome)
          && this.combate.dialogo.open && !TD.animacoesReduzidas) {
        // Capturar antes da baixa ou da troca de flanco, ignorando a prévia do arraste.
        const mapa = this.combate.conteudo.querySelector(".mapa-batalha");
        const heroi = estado.fichasHerois.find(h => h.jogadorId === acao.jogadorId);
        const vento = acao.nome === "Caminhar no Vento";
        const origem = acao.nome !== "Ressurreição" && mapa?.querySelector(`${seletorFichaDeCombate(vento ? heroi?.id : acao.alvoId)} > circle`);
        const efeito = { ...acao, heroiId: heroi?.id, batalha: estado.batalhaAtual };
        const matriz = origem && mapa.getScreenCTM();
        if (matriz) {
          const ponto = new DOMPoint(origem.cx.baseVal.value, origem.cy.baseVal.value)
            .matrixTransform(matriz);
          efeito.origem = new DOMRect(ponto.x, ponto.y, 0, 0);
        }
        if (vento) efeito.saida = mapa?.querySelector(`[data-territorio="${acao.alvoId}"] > polygon`)?.getBoundingClientRect();
        return apresentarJogada(efeito);
      }
      if (acao.nome === "Hex" && acao.magia && !TD.animacoesReduzidas) {
        acao.batalha = estado.batalhaAtual;
        this.hexPendentes ??= new Map();
        this.hexPendentes.set(acao.alvoId, acao);
      }
      if (acao.magia) return apresentarJogada(acao);
      if (acao.nome === "Invisibilidade" && acao.detalhe === "Carta usada") {
        const alvo = estado.batalhaAtual.cartas.historico.at(-1)?.alvo;
        if (alvo?.unidade) return apresentarJogada(acao);
        return apresentarJogada({ ...acao, beneficiario: alvo?.jogadorId, ataques: estado.batalhaAtual.ataques });
      }
      if (acao.carta && acao.detalhe === "Carta usada") return;
      const batalha = estado.batalhaAtual;
      if (!batalha || estado.combateAutomatico || acao.jogadorId === estado.jogadorLocal?.id) return;
      if (this.filaAcoes?.batalha !== batalha) this.filaAcoes = { batalha, itens: [] };
      const fila = this.filaAcoes;
      this.filaDePontos.then(() => {
        if (fila !== this.filaAcoes) return;
        fila.itens.push(acao);
        this.mostrarAcaoAdversaria();
      });
    });
    estado.eventos.on("combate:animar-poder", entrada => {
      const { dialogo, conteudo } = this.combate;
      if (!dialogo.open || estado.combateAutomatico) return;
      // A resposta da IA pode redesenhar o mapa e apagar o alvo em pleno voo.
      const carta = this.filaDePontos;
      conteudo.inert = true;
      entrada.espera = new Promise(resolve => TD.relogio.quadro(() => {
        const animacoes = [...conteudo.querySelectorAll(".surgindo-no-mapa")]
          .flatMap(el => el.getAnimations().map(a => a.finished));
        Promise.allSettled([carta, ...animacoes]).then(() => TD.relogio.quadro(() => {
          conteudo.inert = false;
          resolve();
        }));
      }));
    });
    estado.eventos.on("combate:mudou", () => {
      this.cartaDeBatalhaAberta = null;
      if (estado.combateEmResolucao) this.fecharMiniCartaoUnidade();
      this.atualizarTurno();
      this.atualizarJogadores();
      this.atualizarCombate();
    });
    estado.eventos.on("combate:ergueu", unidade => {
      if (estado.combateAutomatico || TD.animacoesReduzidas) return;
      const batalha = estado.batalhaAtual;
      this.filaDePontos = this.filaDePontos.then(() => {
        const { dialogo, conteudo } = this.combate;
        if (!dialogo.open || estado.batalhaAtual !== batalha) return;
        const alvo = conteudo.querySelector(`.mapa-batalha ${seletorFichaDeCombate(unidade.id)} > circle`);
        if (!alvo) return;
        const r = alvo.getBoundingClientRect(), d = dialogo.getBoundingClientRect();
        const luz = document.createElement("div");
        luz.className = "retorno-caidos";
        luz.setAttribute("aria-hidden", "true");
        luz.style.left = r.left + r.width / 2 - d.left - dialogo.clientLeft + "px";
        luz.style.top = r.top + r.height / 2 - d.top - dialogo.clientTop + dialogo.scrollTop + "px";
        const { tipo, jogadorId } = unidade;
        const faccao = estado.jogadores.find(j => j.id === jogadorId).faccao;
        const arte = TD.iconeDaMiniatura(tipo, estado.perfilUnidade(tipo, jogadorId).nivel, faccao);
        luz.innerHTML = `<svg viewBox="0 0 40 40"><use href="#${arte}"/></svg>`;
        dialogo.append(luz);
        return Promise.allSettled(luz.getAnimations({ subtree: true }).map(a => a.finished))
          .then(() => luz.remove());
      }).catch(erro => console.error(erro));
    });
    estado.eventos.on("combate:dados-adicionais", extra => {
      if (extra.dados.length && this.combate.dialogo.open && !estado.combateAutomatico)
        apresentarJogada({ nome: "Gume Lunar", defesa: extra });
    });
    estado.eventos.on("turno:mudou", () => {
      this.rascunhoObras = null;
      this.avisoPesquisa?.close();
      this.avisoPesquisa?.remove();
      this.avisoPesquisa = null;
      this.cancelarEstrutura();
      TD.relogio.cancelar(this.temporizadorFimDaFase);
      this.fecharCartaDaFase();
      this.fecharEscolhaCartaNoMapa();
      this.ocultarResultadoColeta();
      this.anunciarVez();
      this.atualizarJogadores();
    });
    estado.eventos.on("recolha:mudou", () => {
      if (estado.recolhaEmAndamento) {
        this.dispensarAvisoDeFase();
        this.ocultarResultadoColeta();
        ocultarReserva();
      } else if (!this.el.resultado.hidden) {
        TD.relogio.cancelar(this.temporizadorResultadoColeta);
        if (!this.recolhendoTudo && estado.reservasNaturais && !TD.animacoesReduzidas) {
          this.saidaColetaManual = this.el.resultado.animate(
            [{ opacity: 1 }, { opacity: 0 }], { delay: 400, duration: 200, easing: "ease-out", fill: "forwards" }
          );
        }
        this.temporizadorResultadoColeta = TD.relogio.agendar(() => this.ocultarResultadoColeta(), 600);
      }
      if (!this.painelColeta) {
        this.atualizarTurno();
        if (!estado.recolhaEmAndamento || !estado.reservasNaturais) this.atualizarJogadores();
        this.posicionarDado();
      }
    });
    const reserva = document.getElementById("mini-reserva");
    let fecharReserva;
    const ocultarReserva = () => { reserva.hidden = true; };
    document.addEventListener("pointerdown", ocultarReserva, true);
    document.addEventListener("keydown", ocultarReserva, true);
    estado.eventos.on("reserva:consultada", id => {
      const hex = this.el.tabuleiro.querySelector(`.territorio[data-id="${id}"]`);
      const altar = id === estado.altarDeChamas;
      const cranio = id === estado.tabuleiro.mapa.santuario;
      const arvore = id === estado.tabuleiro.mapa.bosque?.arvore;
      const especial = altar || cranio || arvore;
      reserva.classList.toggle("info-altar", especial);
      if (arvore) {
        const { ritual, cerco } = estado.bosque;
        const { rodadas } = estado.tabuleiro.mapa.bosque;
        reserva.innerHTML = `<strong>🌳 Nordrassil · Árvore do Mundo</strong><br>
          Ritual ${ritual}/${rodadas} · Cerco ${cerco}/2<br>
          Os aliados vencem ao completar o ritual de ${rodadas} rodadas.<br>
          Os Mortos-Vivos vencem se ocuparem a Árvore no fim de uma rodada ou a cidade élfica no fim de duas rodadas seguidas.`;
      } else if (cranio) {
        reserva.innerHTML = "<strong>⚡ Crânio das Tempestades</strong><br>Use unidades voadoras para atravessar a água e chegar aqui.<br>Na Coleta, escolha uma casa com tropas inimigas fora das cidades. Role 1 dado para cada 3 pontos de força das suas unidades no Crânio. Cada 1 ou 2 causa uma baixa à escolha do defensor.";
      } else if (altar) {
        reserva.innerHTML = "<strong>Altar de Chamas</strong><br>Termine o turno aqui com 3 unidades para vencer. Heróis contam, operários não.<br>Se começar o Movimento aqui, escolha uma tropa inimiga. Com 1 ou 2, pode trocá-la por uma sua da mesma classe.";
      } else {
        const mina = estado.tabuleiro.obter(id).tipo === "mina";
        const saldo = estado.reservasNaturais.get(id);
        const texto = estado.reservasOcultas?.has(id) ? "Reserva oculta" : saldo + (mina ? " de ouro" : " de madeira");
        reserva.innerHTML = `<strong>${mina ? "Mina de ouro" : "Floresta"}</strong><br>${texto}`;
      }
      reserva.hidden = false;
      this.posicionarElementoJuntoDaFicha(reserva, hex);
      TD.relogio.cancelar(fecharReserva);
      fecharReserva = TD.relogio.agendar(ocultarReserva, especial ? 11000 : 3500);
    });
    estado.eventos.on("recolha:solicitada", id => {
      if (!this.recolhendoTudo) this.recolherTerritorio(id);
    });
    for (const tipo of ["operario", ...TD.Combate.ordemDosAtaques, "grupo"]) {
      estado.eventos.on(`${tipo}:moveu`, () => {
        this.atualizarTurno();
        this.atualizarJogadores();
      });
    }
    estado.eventos.on("elemento:mudou", () => this.atualizarJogadores());
    estado.eventos.on("treino:mudou", () => {
      this.atualizarTurno();
      this.atualizarJogadores();
      if (document.querySelector(".retorno-heroi[open]")) {
        TD.relogio.cancelar(this.temporizadorFimDaFase);
        return;
      }
      this.agendarFimDaFase();
    });
    estado.eventos.on("selecao:mudou", ({ territorio }) => {
      const peca = estado.pecaSelecionada;
      this.unidadeConsultada = peca && !estado.grupoSelecionado.length ? peca.id : null;
      this.operarioParaForte = null;
      if (territorio && estado.fase === "movimento") {
        this.dispensarAvisoDeFase();
        this.atualizarCentro();
      }
      this.atualizarInfo();
    });
    estado.eventos.on("unidade:consultada", id => {
      this.unidadeConsultada = id;
      this.operarioParaForte = null;
      this.atualizarInfo();
    });
    estado.eventos.on("forte:operario-consultado", ({ operarioId, focarAcao }) => {
      this.unidadeConsultada = null;
      if (this.escolhendoForte) return marcarForte(operarioId);
      this.operarioParaForte = this.operarioParaForte === operarioId ? null : operarioId;
      this.atualizarInfo();
      if (focarAcao && this.operarioParaForte) this.el.botaoForteMapa.focus({ preventScroll: true });
    });
    const reposicionarNoMapa = () => {
      this.posicionarDado();
      this.posicionarConsultaDeCarta();
      this.posicionarInstrucaoCampoBatalha();
      this.posicionarMiniCartaoUnidade();
      this.posicionarBotaoForteNoMapa();
      const ficha = this.combate.conteudo.querySelector(':is(.tropa-consulta, [data-retrato-id])[aria-expanded="true"]');
      const habilidade = this.combate.conteudo.querySelector('[data-consulta-batalha][aria-expanded="true"]');
      if (habilidade) this.posicionarExplicacaoBatalha(habilidade);
      if (ficha) this.posicionarElementoJuntoDaFicha(this.combate.conteudo.querySelector("#mini-cartao-batalha"), ficha, ficha.closest(".arena-batalha"));
    };
    window.addEventListener("resize", () => TD.relogio.quadro(reposicionarNoMapa));
    estado.eventos.on("mapa:enquadramento", reposicionarNoMapa);
    window.addEventListener("scroll", () => {
      this.posicionarDado();
      this.posicionarConsultaDeCarta();
    }, true);

    this.atualizarJogadores();
    this.atualizarInfo();
  }

  _faccao(id) { return this.config.faccoes[id] || null; }

  get jogadorHumano() { return this.estado.jogadorLocal; }

  get cartaAguardandoDecisao() {
    const pendente = this.estado.cartasFase.pendente;
    return pendente && pendente.jogadorId === this.jogadorHumano?.id &&
      (pendente.tipo === "apelo" || pendente.aguardandoEscolha) ? pendente : null;
  }

  encerrarParticipacao() {
    if (this.movendoEstrutura || this.escolhaCartaNoMapa || this.recolhendoTudo) return false;
    const { jogadorAtual, fase } = this.estado;
    const pendente = this.cartaAguardandoDecisao;
    if (pendente) {
      if (pendente.tipo === "ruina") return this.estado.cartasFase.decidirRuina(pendente.jogadorId);
      return pendente.tipo === "apelo" ? this.estado.cartasFase.decidirApelo(pendente.jogadorId, false)
        : this.estado.cartasFase.decidirPortal(pendente.jogadorId);
    }
    if (!jogadorAtual.ehHumano) return false;
    switch (fase) {
      case "movimento": return this.estado.avancarTurno();
      case "recolha": return !this.estado.ganhosDaColetaAutomatica && this.estado.encerrarRecolha(jogadorAtual.id);
      case "colocar-em-jogo":
        if (this.pesquisaPendente) return false;
        if (this.retornoDoAltar) {
          this.retornoDoAltar.passar = true;
          if (this.cartao.dialogo.open) this.cartao.dialogo.close();
          return false;
        }
        return this.estado.encerrarColocacao(jogadorAtual.id);
      case "compra": return this.estado.encerrarCompra(jogadorAtual.id);
      default: return false;
    }
  }

  _amostra(terreno) {
    const ic = terreno.icone ? `<svg viewBox="0 0 40 40"><use href="#${terreno.icone}"/></svg>` : "";
    return `<span class="amostra-terreno" style="background:${terreno.cor}">${ic}</span>`;
  }

  cancelarEstrutura() {
    if (!this.movendoEstrutura) return;
    this.movendoEstrutura = null;
    this.estado.eventos.emit("carta-mapa:alvos", null);
    this.atualizarTurno();
  }

  confirmarEstrutura() {
    const { origem, destino } = this.movendoEstrutura;
    if (!destino) return;
    this.cancelarEstrutura();
    if (this.estado.moverEstrutura(origem.id, destino)) {
      this.renderTabuleiro.animarRaizes(origem.territorioId, destino);
    }
  }

  escolherEstrutura(id) {
    const estruturas = this.estado.estruturasElficas();
    if (!estruturas.length || this.escolhaCartaNoMapa) return;
    const origem = this.movendoEstrutura?.origem;
    if (origem && id !== origem.territorioId) {
      if (!origem.destinos.some(t => t.id === id)) return;
      if (this.movendoEstrutura.destino === id) return this.confirmarEstrutura();
      this.movendoEstrutura.destino = id;
      this.renderTabuleiro.preverEstrutura(id);
      this.atualizarTurno();
      return;
    }
    if (!this.movendoEstrutura) {
      this.estado.limparSelecao();
      this.fecharMiniCartaoUnidade();
    }
    const escolhida = !origem && estruturas.find(e => e.territorioId === id);
    this.movendoEstrutura = { origem: escolhida };
    const locais = escolhida ? escolhida.destinos.map(t => t.id) : estruturas.map(e => e.territorioId);
    this.estado.eventos.emit("carta-mapa:alvos", {
      locais, marcados: [], estruturas, origemEstrutura: escolhida?.territorioId,
      acao: escolhida ? "Mover estrutura para" : "Selecionar estrutura"
    });
    this.atualizarTurno();
    this.el.tabuleiro.querySelector('[data-alvo-carta="sim"]')?.focus({ preventScroll: true });
  }

  atualizarNomeDoTurno(j, pendente, fim) {
    const local = this.estado.jogadores.filter(p => p.ehHumano).length > 1;
    const responsavel = local && pendente ? this.jogadorHumano : j;
    this.el.turnoJogador.textContent = fim ? "" : this.nomeDoJogador(responsavel.id);
    if (!fim) this.el.turnoJogador.prepend(TD.brasao(responsavel.faccao));
    this.el.turnoJogador.title = fim ? "" : `${responsavel.nome} (${responsavel.rotuloTipo})`;
  }

  atualizarTurno() {
    const j = this.estado.jogadorAtual;
    const pendente = this.cartaAguardandoDecisao;
    const fim = this.estado.fase === "fim";
    this.el.turnoNumero.textContent = this.estado.turno;
    this.atualizarNomeDoTurno(j, pendente, fim);
    const movimento = this.estado.fase === "movimento";
    const recolha = this.estado.fase === "recolha";
    const coletaAutomatica = recolha && j.ehHumano && this.estado.ganhosDaColetaAutomatica;
    const compra = this.estado.fase === "compra";
    const temBatalhas = movimento && this.estado.camposDeBatalha().length > 0;
    const temIndefesos = movimento && this.estado.temIndefesos();
    const escolhendoCampo = this.estado.camposParaEscolher().length > 0;

    this.el.instrucaoCampoBatalha.hidden = !escolhendoCampo || !j.ehHumano;
    const [, rotulo] = FASES_DA_PARTIDA[this.estado.fase];
    this.atualizarReguaDeFases(this.estado.fase);
    const passar = !fim && !pendente && !temBatalhas && !temIndefesos;
    this.el.botao.textContent = passar ? ("Passar") : pendente ? "Continuar" : fim ? "" : "Começar combate";
    if (passar) this.el.botao.setAttribute("aria-label", `Passar — ${rotulo}`);
    else this.el.botao.removeAttribute("aria-label");
    this.el.botao.hidden = fim || this.pesquisaPendente || (!pendente && (!j.ehHumano || this.estado.combateEmResolucao || Boolean(coletaAutomatica)));
    this.el.botao.disabled = this.el.botao.hidden || (!pendente &&
      ((movimento && !this.estado.podeEncerrarMovimento()) || (recolha && !this.estado.podeEncerrarRecolha())));
    const reviver = this.estado.podeReviverHeroi();
    this.altar.hidden = !j.ehHumano || !!pendente || !(reviver ||
      (this.estado.fase === "colocar-em-jogo" && this.estado.locaisDoHeroi().length));
    this.altar.textContent = reviver ? "Reviver herói ★" : "★ Colocar herói";
    this.ancientes.hidden = !movimento || !j.ehHumano || !!pendente || !this.estado.estruturasElficas().length;
    const temTerritoriosParaColetar = recolha && j.ehHumano && this.estado.territoriosParaRecolher().length > 0;
    this.atualizarColetaAutomatica(coletaAutomatica, temTerritoriosParaColetar);
    let aviso = "";
    if (fim && this.estado.vitoriaPorPontos) aviso = this.estado.vitoriaPorPontos.motivo || (this.estado.altarDeChamas ? "Vitória no Altar de Chamas." : "Vitória por pontuação.");
    else if (fim) aviso = this.estado.vencedor
      ? (this.estado.porEquipes ? "A última equipe em jogo venceu." : "A última facção em jogo venceu pela ocupação da cidade.")
      : "Todas as facções foram eliminadas.";
    else if (recolha && !j.ehHumano) aviso = "O computador está coletando recursos.";
    else if (recolha && this.transferindoColeta) aviso = "Guardando os recursos no estoque.";
    else if (recolha && this.recolhendoTudo) aviso = "Coletando nos terrenos disponíveis.";
    else if (coletaAutomatica && this.estado.reservasNaturais) aviso = "Coleta concluída.";
    else if (recolha && this.estado.reservasNaturais) aviso = this.estado.reservasOcultas
      ? "Coleta de 2 por operário · Após coletar, toque no terreno para consultar o saldo."
      : "Coleta fixa · 2 por operário até acabar a reserva.";
    else if (recolha && this.estado.recolhaEmAndamento) aviso = "Rolando o dado de recursos.";
    else if (recolha && !this.estado.podeEncerrarRecolha()) aviso = "Escolha uma mina ou floresta destacada para coletar.";
    else if (pendente?.tipo === "apelo") aviso = "Apelo às Armas disponível na sua mão.";
    else if (pendente?.tipo === "portal" || pendente?.tipo === "ruina") aviso = "";
    else if (escolhendoCampo) aviso = j.ehHumano ? ""
      : `${this.nomeDoJogador(j.id)} estão escolhendo o campo de batalha.`;
    else if (movimento && this.estado.combateEmResolucao) aviso = "Conclua a resolução do Movimento.";
    else if (movimento && !j.ehHumano) aviso = `${this.nomeDoJogador(j.id)} estão movimentando suas peças.`;
    else if (temBatalhas && !this.estado.forcaDefinida()) {
      aviso = "Falta definir a Força das facções para resolver a batalha. Reposicione suas unidades para evitar o combate.";
    } else if (movimento && this.el.botao.disabled) {
      aviso = this.estado.temOperarioComRotaInvalida()
        ? "Um operário perdeu o apoio no trajeto. Reposicione a ficha ou volte a apoiá-la."
        : "Para encerrar, respeite os limites de três operários e três unidades de combate por território.";
    } else if (temBatalhas) {
      aviso = "Conclua seus movimentos e comece o combate para escolher o campo de batalha.";
    } else if (temIndefesos) {
      aviso = "Comece o combate para conferir as baixas.";
    }
    else if (!movimento && !recolha) aviso = this.avisoDaCidade(j, compra);
    this.ancientes.textContent = this.movendoEstrutura ? "Cancelar" : "Mover estruturas";
    if (this.movendoEstrutura) {
      this.el.botao.textContent = "Confirmar";
      this.el.botao.removeAttribute("aria-label");
      this.el.botao.disabled = !this.movendoEstrutura.destino;
    }
    const textoDoAviso = this.movendoEstrutura
      ? this.movendoEstrutura.destino ? "Toque na prévia para confirmar ou arraste para reposicionar."
        : this.movendoEstrutura.origem ? "Arraste ou toque no destino dourado." : "Toque ou arraste uma estrutura destacada."
      : aviso;
    this.el.avisoFase.textContent = textoDoAviso;
    if (!movimento || this.avisoMovimentoFechado !== textoDoAviso) this.avisoMovimentoFechado = null;
    this.el.avisoFase.hidden = !textoDoAviso || this.avisoMovimentoFechado === textoDoAviso;
    document.documentElement.style.setProperty("--cor-jogador", j.cor);
    this.atualizarCentro();
    this.atualizarCidade();
    if (this.forteAberto) this.atualizarForte();
    if (this.unidadeConsultada || this.operarioParaForte) this.atualizarInfo();
  }

  atualizarReguaDeFases(fase) {
    const trilho = this.el.reguaFases;
    const anterior = trilho.dataset.fase;
    if (anterior === fase) return;
    trilho.getAnimations?.().forEach(animacao => animacao.cancel());
    trilho.dataset.fase = fase;
    const [, , descricao = ""] = FASES_DA_PARTIDA[fase];
    this.el.descricaoFase.textContent = descricao;
    this.el.descricaoFase.hidden = !descricao;

    const total = ORDEM_DAS_FASES.length;
    const indice = ORDEM_DAS_FASES.indexOf(fase);
    const deslocamentos = fase === "fim" ? [0] : [-3, -2, -1, 0, 1, 2, 3];
    trilho.innerHTML = deslocamentos.map(deslocamento => {
      const item = fase === "fim" ? fase : ORDEM_DAS_FASES[(indice + deslocamento + total) % total];
      const atributos = deslocamento === 0 ? 'id="fase-atual" aria-current="step"'
        : deslocamento < -1 || deslocamento > 2 ? 'aria-hidden="true"' : "";
      return `<li ${atributos}><span>${FASES_DA_PARTIDA[item][0]}</span></li>`;
    }).join("");

    const indiceAnterior = ORDEM_DAS_FASES.indexOf(anterior);
    if (indiceAnterior < 0 || indice < 0 || !trilho.animate || TD.animacoesReduzidas) return;
    const passos = (indice - indiceAnterior + total) % total;
    trilho.animate([
      { transform: `translateX(calc(-50% + ${passos} * var(--passo-fase)))` },
      { transform: "translateX(-50%)" }
    ], { duration: 300, easing: "ease-out" });
  }

  escolherBrilhantismo(aura) {
    if (document.querySelector(".escolha-aura[open]")) return;
    const painel = document.createElement("dialog");
    painel.className = "painel-herois pagamento-mana escolha-aura";
    painel.setAttribute("aria-label", "Aura de Brilhantismo");
    painel.innerHTML = `<h2>${iconeDeMagia('Aura de Brilhantismo')} Aura de Brilhantismo</h2><p></p><div></div><footer></footer>`;
    const texto = painel.querySelector("p"), rodape = painel.querySelector("footer");
    const revelar = () => {
      texto.textContent = "Toque na carta que vai para a sua mão.";
      const lista = painel.querySelector("div");
      lista.className = "cartinhas-mana";
      const pergunta = document.createElement("p");
      pergunta.textContent = "Onde devolver a outra carta?";
      pergunta.hidden = true;
      lista.after(pergunta);
      rodape.replaceChildren();
      let indice;
      for (const posicao of ["topo", "fundo"]) {
        const botao = document.createElement("button");
        botao.disabled = true;
        botao.innerHTML = `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
          <path d="M2 13l11-6 11 6-11 6z M2 17l11 6 11-6" fill="none" stroke="currentColor" stroke-width="1.6"/>
          <path d="M1 8l12-6 12 6-12 6z" fill="currentColor"/></svg>No ${posicao}`;
        if (posicao === "fundo") botao.querySelector("svg").style.transform = "scaleY(-1)";
        botao.onclick = () => {
          if (this.estado.batalhaAtual?.aura !== aura && this.estado.auraPesquisa !== aura) return;
          painel.remove();
          const pesquisa = this.estado.auraPesquisa === aura;
          this.estado.escolherAura(aura.jogadorId, indice, posicao);
          if (pesquisa) this.agendarPesquisa();
          if (this.estado.auraPesquisa) this.escolherBrilhantismo(this.estado.auraPesquisa);
        };
        rodape.append(botao);
      }
      aura.opcoes.forEach((nome, i) => {
        const linha = document.createElement("label");
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "guardar";
        radio.onchange = () => {
          indice = i;
          pergunta.hidden = false;
          for (const item of lista.children) item.querySelector("small").textContent = item === linha ? "Para a mão" : "Devolver";
          for (const b of rodape.children) b.disabled = false;
        };
        const mana = TD.Experiencia.mana(nome);
        radio.setAttribute("aria-label", `Adicionar ${nome} à mão · ${mana} mana`);
        linha.innerHTML = `${iconeDaCarta(nome)}<strong>${nome}</strong><b>${gotaMana()}${mana}</b><small>Para a mão</small>`;
        linha.prepend(radio);
        lista.append(linha);
      });
    };
    if (this.estado.jogadores.filter(j => j.ehHumano).length > 1) {
      texto.textContent = "Passe o aparelho para " + this.nomeDoJogador(aura.jogadorId) + ".";
      const pronto = document.createElement("button");
      pronto.textContent = "Estou pronto";
      pronto.onclick = revelar;
      rodape.append(pronto);
    } else revelar();
    painel.oncancel = e => e.preventDefault();
    document.body.append(painel);
    painel.showModal();
  }

  async apresentarMagiaDeArea(efeito, entrada) {
    const { conteudo, dialogo } = this.combate;
    const painel = conteudo.querySelector(".confronto-batalha");
    this.magiasExibidas.add(efeito);
    this.magiaEmCurso = efeito;
    const batalha = this.estado.batalhaAtual;
    conteudo.inert = true;
    await (entrada?.antes ?? this.filaDePontos);
    conteudo.inert = false;
    if (batalha !== this.estado.batalhaAtual || !painel.isConnected) {
      entrada?.liberar();
      this.magiaEmCurso = null;
      return this.atualizarCombate();
    }
    const martelo = efeito.nome === "Martelo da Tempestade";
    const alvos = efeito.alvos || efeito.dados.map(() => ({ nome: "Ataque extra do Rei da Montanha", dano: "Acerto" }));
    const cor = ({
      "Chuva de Estrelas": "#c8faff", "Nevasca": "#83ceff", "Nova Congelante": "#69ece9", "Golpe Flamejante": "#ff934d",
      "Imolação": "#ff764d", "Enxame de Carniça": "#a6de68", "Onda de Choque": "#ffd177",
      "Trovoada": "#bca2ff", "Empalar": "#c791ff", "Corrente de Raios": "#76caff",
      "Tempestade de Lâminas": "#bbeaff", "Leque de Facas": "#c5cdff", "Inferno": "#baff62",
      "Morte e Decomposição": "#a4e458", "Enxame de Gafanhotos": "#ceff75"
    })[efeito.nome] || "#efc57d";
    const regra = efeito.nome === "Golpe Sombrio" ? "Um dado por rodada contra o inimigo marcado." :
      efeito.area === "estrelas" ? "Um dado por inimigo no campo e nos flancos." :
      efeito.area === "corrente" ? "Um inimigo por casa no campo e nos flancos." :
      efeito.area === "terrestre" ? "Um inimigo terrestre que não seja herói." :
      efeito.area === "inimigos" || efeito.nome === "Inferno" || efeito.nome === "Enxame de Gafanhotos" ? "Um dado por inimigo na casa do herói." :
      "Um dado por unidade na casa marcada, inclusive aliados" + (efeito.excluirConjurador ? ", exceto o conjurador." : ".");
    const descricao = martelo ? "Ataque extra do Rei da Montanha. Pode atingir voadores. Com Avatar, role 2 dados." : regra + " Acerta com " + (efeito.limite === 1 ? "1" : "1 a " + efeito.limite) +
      ". Cada acerto atinge a ficha correspondente." + (efeito.congela ? " Na próxima rodada os sobreviventes atacam no corpo a corpo." : "");
    const arena = conteudo.querySelector(".arena-batalha");
    arena.inert = true;
    if (efeito.formacaoAnterior) {
      arena.querySelector(".janela-combate").innerHTML =
        this.mapaDaBatalha(this.estado.batalhaAtual, efeito.formacaoAnterior, [], [], false);
    }
    const casa = arena.querySelector(`[data-territorio="${efeito.territorio}"]`);
    casa?.classList.add("casa-magia");
    casa?.style.setProperty("--magia", cor);
    conteudo.querySelector(".batalha-acoes")?.remove();
    conteudo.querySelector(".cartas-reveladas-batalha")?.replaceChildren();
    conteudo.querySelector("footer")?.replaceChildren();
    if (!conteudo.querySelector("#batalha-descricao-habilidade"))
      conteudo.insertAdjacentHTML("beforeend", '<p id="batalha-descricao-habilidade" role="status"></p>');
    painel.classList.add("rolagem-magia");
    const neve = efeito.nome === "Nevasca";
    painel.style.setProperty("--magia", cor);
    painel.innerHTML = `<button class="consultar-feitico" data-consulta-batalha aria-expanded="false"
      aria-controls="batalha-descricao-habilidade" data-descricao="${efeito.nome} · ${descricao}">
      ${iconeDaCarta(efeito.nome) || arteMagiaBatalha(efeito.nome)} ${efeito.nome}</button>
      <div class="dados-magia">${efeito.dados.map((_,i)=>`<button data-consulta-batalha aria-expanded="false"
        aria-controls="batalha-descricao-habilidade" data-descricao="${alvos[i].nome}" disabled></button>`).join("")}</div>
      <p role="status">Rolando dados…</p><button class="btn-avancar continuar-batalha" disabled>Continuar</button>`;
    const continuar = painel.querySelector(".btn-avancar");
    const dados = [...painel.querySelectorAll(".dados-magia button")];
    const fichas = alvos.map(({id}) => arena.querySelector(`[data-unidade="${id}"]`));
    if (efeito.area === "corrente" || efeito.area === "estrelas") for (const ficha of fichas) {
      const local = ficha?.closest("[data-territorio]");
      local?.classList.add("casa-magia");
      local?.style.setProperty("--magia", cor);
    }
    continuar.onclick = () => {
      if (entrada) {
        this.resultadosMagias.shift();
        entrada.liberar();
      }
      this.magiaEmCurso = null;
      this.atualizarCombate();
    };
    if (!dialogo.open) dialogo.showModal();
    painel.scrollIntoView({block:"nearest"});
    const reduzir = TD.animacoesReduzidas;
    if (neve && casa && !reduzir && !this.nevascasExibidas?.has(efeito.formacaoAnterior)) void this.animarNevasca(casa);
    if (!reduzir && !neve && !martelo) this.animarAtaqueDeArea(efeito, arena, casa, fichas, cor);
    this.somDaPartida.rolar();
    const giros = dados.map((d, i) => girarDado(d, i, 510, Math.min(i, 6) * 55));
    Promise.all(giros).then(async () => {
      if (!reduzir) {
        dados.forEach((d, i) => { d.innerHTML = faceDoDado(efeito.dados[i]); });
        await new Promise(resolve => TD.relogio.agendar(resolve, 260));
      }
      let impactos = 0;
      dados.forEach((d,i) => {
        const protegido = !martelo && ["Escudo", "Evasão", "Grande Vodu", "Tranquilidade"].includes(alvos[i].dano) && efeito.dados[i] <= efeito.limite;
        const acertou = !protegido && efeito.dados[i] <= efeito.limite;
        d.classList.toggle("acerto", acertou);
        fichas[i]?.classList.toggle("atingida-magia", acertou);
        const resultado = protegido ? (alvos[i].dano === "Escudo" ? "Escudo Divino" : alvos[i].dano) : acertou ? alvos[i].dano : "Errou";
        d.replaceChildren();
        if (protegido) d.innerHTML = iconeVetorialDeMagia(resultado);
        const ficha = fichas[i];
        if (acertou && ficha && !reduzir) {
          const baixa = resultado === "Baixa";
          if (baixa) ficha.classList.add("baixa-magia");
          ficha.style.transformBox = "fill-box";
          ficha.style.transformOrigin = "center";
          ficha.animate([
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(1.3)", filter: "brightness(1.8)", offset: .28 },
            { transform: "scale(1.12)", opacity: 1, offset: .55 },
            baixa ? { transform: "translateY(5px) scale(.35)", opacity: 0 }
              : { transform: "scale(1)", opacity: 1 }
          ], { duration: baixa ? 780 : 410, delay: Math.min(impactos++, 5) * 85,
            easing: "ease-in-out", fill: baixa ? "forwards" : "none" });
        }
        d.dataset.descricao += " · " + resultado;
        d.setAttribute("aria-label", d.dataset.descricao);
        if (acertou) d.innerHTML = neve ? `<svg viewBox="-16 -16 32 32" aria-hidden="true" fill="none"
            stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            ${[0,60,120].map(a => `<path transform="rotate(${a})" d="M0 -14V14M-4 -11L0 -7L4 -11M-4 11L0 7L4 11"/>`).join("")}
          </svg>` : iconeDaCarta(efeito.nome) || iconeVetorialDeMagia(efeito.nome);
        if (martelo && acertou && !reduzir) d.querySelector("svg")?.animate([
          { transform: "translateY(-32px) rotate(-65deg)", opacity: 0 },
          { transform: "scale(1.3) rotate(12deg)", filter: "drop-shadow(0 0 5px white)", opacity: 1, offset: .6 },
          { transform: "none", filter: "none" }
        ], { duration: 360, delay: i * 60, fill: "backwards", easing: "ease-in" });
        d.disabled = false;
      });
      painel.querySelector('[role="status"]').textContent = martelo ? (efeito.acertos ? "Acertos: " + efeito.acertos : "Errou") : efeito.acertos
        ? `Acertos: ${efeito.acertos} de ${dados.length}` : "Nenhuma unidade atingida";
      if (efeito.operarios) painel.querySelector('[role="status"]').textContent =
        "Operários mortos: " + efeito.operarios + (dados.length ? " · Acertos: " + efeito.acertos + "/" + dados.length : "");
      // O resultado já está visível. Os impactos podem terminar enquanto o jogador consulta os dados.
      if (!painel.isConnected) return;
      continuar.disabled = false;
      continuar.focus({ preventScroll: true });
    });
  }

  preencherCartaJogada(painel, { jogadorId, nome, magia, efeitoRecebido, detalhe, poder, anulada, autorAnulada }) {
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    const autor = this.nomeDoJogador(jogadorId);
    painel.classList.add("carta-no-tabuleiro", "carta-jogada");
    painel.style.setProperty("--cor-autor", jogador.cor);
    const face = painel.querySelector(".carta-na-mao") || document.createElement("div");
    face.className = "carta-na-mao";
    face.innerHTML = magia
      ? `<span class="rotulo-carta-experiencia">${nome === "Hex" ? iconeDeMagia(nome) : arteMagiaBatalha(nome)}<span>${nome}</span></span>`
      : rotuloDaCarta(nome, 1);
    const brasao = TD.brasao(jogador.faccao);
    if (nome === "Metamorfose" || this.estado.fichasHerois?.some(h => h.jogadorId === jogadorId && h.metamorfose)) {
      brasao.setAttribute("viewBox", "0 0 40 40");
      brasao.innerHTML = '<use href="#ic-metamorfose"/>';
    } else if (nome === "Avatar" || this.estado.fichasHerois?.some(h => h.jogadorId === jogadorId && h.avatar)) {
      brasao.setAttribute("viewBox", "0 0 40 40");
      brasao.innerHTML = '<use href="#ic-avatar"/>';
    }
    brasao.setAttribute("aria-label", autor);
    face.append(brasao);
    painel.replaceChildren(face);
    if (anulada) {
      const autorOriginal = this.estado.jogadores.find(j => j.id === autorAnulada);
      const original = document.createElement("div");
      original.className = "carta-na-mao carta-anulada";
      original.style.setProperty("--cor-autor", autorOriginal.cor);
      original.innerHTML = `<span class="rotulo-carta-experiencia">${iconeDaCarta(anulada) || arteMagiaBatalha(anulada)}<span>${anulada}</span></span>`;
      original.append(TD.brasao(autorOriginal.faccao));
      painel.classList.add("choque-magias");
      face.classList.add("carta-anuladora");
      painel.prepend(original);
    }
    // Na batalha, a descrição acompanha a decisão no painel de resposta.
    if (!this.estado.batalhaAtual) {
      const faixa = document.createElement("strong");
      const descricao = poder && detalhe === poder.heroi.nome ? perfilCartaCombate(poder).texto : detalhe;
      faixa.textContent = efeitoRecebido || resumoDaJogada(nome, magia ? descricao : efeitoDaCarta(nome)) || autor;
      painel.append(faixa);
    }
    // O anúncio também aparece para a IA. Nunca copiar a carta privada aqui.
    if (magia && ["Exploração", "Sifão de Mana", "Queima de Mana"].includes(nome)) {
      const versos = document.createElement("span");
      versos.className = "versos-magia";
      versos.setAttribute("aria-hidden", "true");
      versos.dataset.magia = nome;
      versos.innerHTML = nome === "Exploração" ? "<i></i><i></i><i></i>" : "<i></i>";
      face.append(versos);
    }
    this.el.avisoCartaJogada.textContent = autor + " usou " + nome + (anulada ? " e cancelou " + anulada : "");
    this.somDaPartida.magia(nome);
  }

  async animarPilhagem(batalha, jogadorId, ganhos) {
    const { dialogo, conteudo } = this.combate;
    if (!dialogo.open || batalha !== this.estado.batalhaAtual) return;
    const painel = document.createElement("div");
    painel.className = "carta-no-tabuleiro resultado-pilhagem";
    painel.setAttribute("role", "status");
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    const recursos = ["ouro", "madeira"].map(tipo =>
      `<svg data-saque="${tipo}" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${tipo}"/></svg>`.repeat(ganhos[tipo])
    ).join("");
    painel.innerHTML = `<strong>Pilhagem</strong>${recursos || "<span>Nenhum recurso obtido</span>"}`;
    painel.prepend(TD.brasao(jogador.faccao));
    painel.setAttribute("aria-label", `Pilhagem de ${this.nomeDoJogador(jogadorId)}. Ouro: ${ganhos.ouro}. Madeira: ${ganhos.madeira}.`);
    if (painel.showPopover) painel.popover = "manual";
    (painel.showPopover ? document.body : dialogo).append(painel);
    try {
      painel.showPopover?.();
      if (!TD.animacoesReduzidas) {
        painel.animate([{ opacity: 0, transform: "translate(-50%, -50%) scale(.85)" },
          { opacity: 1, transform: "translate(-50%, -50%)" }], { duration: 210, easing: "ease-out" });
      }
      await new Promise(resolve => TD.relogio.agendar(resolve, 1350));
      if (TD.animacoesReduzidas || !dialogo.open || batalha !== this.estado.batalhaAtual) return;
      const brasao = conteudo.querySelector(`[data-lado-jogador="${jogadorId}"] h3 .brasao-unidade`);
      const destino = brasao || new DOMRect(innerWidth / 2, -32, 0, 0);
      const voos = Array.from(painel.querySelectorAll("[data-saque]"), (icone, i) => {
        const arte = icone.outerHTML;
        icone.style.visibility = "hidden";
        return this.voarEfeito(icone, destino, arte, "pilhagem", 620, i * 110);
      });
      const saida = painel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" });
      await Promise.allSettled([saida.finished, ...voos]);
    } finally {
      painel.remove();
    }
  }

  async animarCartaJogada(jogada) {
    const painel = document.createElement("div");
    if (jogada.descarteMana) {
      painel.className = "carta-no-tabuleiro descarte-mana";
      painel.innerHTML = '<i aria-hidden="true"></i><strong>1 carta descartada</strong>';
    } else if (jogada.defesa) {
      painel.className = "carta-no-tabuleiro defesa-selo";
      if (jogada.nome === "Selo Funesto") this.somDaPartida.magia(jogada.nome);
    }
    else this.preencherCartaJogada(painel, jogada);
    if (painel.showPopover) painel.popover = "manual";
    const destino = painel.showPopover ? document.body : document.querySelector("dialog[open]") || document.body;
    destino.append(painel);
    try {
      painel.showPopover?.();
      if (jogada.descarteMana) return await new Promise(resolve => TD.relogio.agendar(resolve, 1150));
      if (jogada.anulada && !TD.animacoesReduzidas) {
        const camada = document.createElement("div");
        camada.className = "impacto-dispersao";
        painel.append(camada);
        for (let i = 0; i < 24; i++) {
          const ponto = document.createElement("i");
          camada.append(ponto);
          const angulo = i * Math.PI / 12, raio = 42 + i % 5 * 10;
          ponto.animate([
            { opacity: 0, transform: "scale(0)" },
            { opacity: 1, offset: .2 },
            { opacity: 0, transform: `translate(${Math.cos(angulo)*raio}px,${Math.sin(angulo)*raio-34}px) scale(.25)` }
          ], { delay: 610 + i % 4 * 35, duration: 510, easing: "ease-out", fill: "both" });
        }
      }
      if (jogada.impacto) {
        const duracao = jogada.nome === "Sono" ? 850 : 1500;
        painel.style.animationDuration = duracao + "ms";
        try {
          await Promise.all([this.animarMagiaNoAlvo(painel, jogada), new Promise(resolve => TD.relogio.agendar(resolve, duracao))]);
        } finally {
          if (jogada.impacto.forma) this.revelarForma(jogada);
        }
        return;
      }
      if (jogada.heroiId && jogada.batalha) {
        await Promise.all([this.animarMagiaDeTropa(painel, jogada), new Promise(resolve => TD.relogio.agendar(resolve, 1500))]);
        return;
      }
      if (jogada.nome === "Invisibilidade" && jogada.ataques) {
        return await this.animarInvisibilidade(painel, jogada);
      }
      if (jogada.nome === "Raízes Enredantes" && !TD.animacoesReduzidas) {
        await Promise.all([this.animarRaizesEnredantes(painel, jogada), new Promise(resolve => TD.relogio.agendar(resolve, 1500))]);
        return;
      }
      if (jogada.nome === "Reencarnação" && !TD.animacoesReduzidas) {
        await new Promise(resolve => TD.relogio.agendar(resolve, 480));
        const ficha = this.combate.conteudo.querySelector(`.mapa-batalha ${seletorFichaDeCombate(jogada.alvoId)}`);
        if (ficha) {
          painel.style.visibility = "hidden";
          ficha.classList.add("tauren-renascendo");
          await this.voarEfeito(painel.querySelector(".icone-magia"), ficha.querySelector("circle"), iconeDeMagia(jogada.nome), "renascer", 480);
          await new Promise(resolve => TD.relogio.agendar(resolve, 900));
          ficha.classList.remove("tauren-renascendo");
          return;
        }
      }
      if (jogada.nome === "Hex" && jogada.batalha) {
        await Promise.all([this.animarHex(painel, jogada), new Promise(resolve => TD.relogio.agendar(resolve, 1500))]);
        return;
      }
      if (["Flechas Ardentes", "Armadura de Gelo"].includes(jogada.nome) && !TD.animacoesReduzidas) {
        await Promise.all([this.voarMagiaAoHeroi(painel, jogada), new Promise(resolve => TD.relogio.agendar(resolve, 1500))]);
        return;
      }
      if (jogada.defesa) return await this.animarDadosDefesa(painel, jogada.nome, jogada.defesa);
      if (jogada.nome === TD.Experiencia.cartaDeVitoria) {
        const ganho = document.createElement("span");
        ganho.className = "efeito-carta-no-tabuleiro";
        ganho.textContent = "+1 ponto de vitória";
        painel.append(ganho);
        TD.relogio.agendar(() => this.somDaPartida.efeito("pontos-vitoria"), 450);
      }
      const duracao = jogada.nome === "Inferno" || jogada.nome === "Sono" ? 850 : 1500;
      if (duracao !== 1500) painel.style.animationDuration = duracao + "ms";
      await new Promise(resolve => TD.relogio.agendar(resolve, duracao));
    } finally {
      painel.remove();
    }
  }

  revelarForma(jogada) {
    const { alvoId, batalha, impacto } = jogada;
    if (this.formasPendentes?.get(alvoId) !== jogada) return;
    this.formasPendentes.delete(alvoId);
    if (batalha !== this.estado.batalhaAtual) return;
    const ficha = this.combate.conteudo.querySelector(`.mapa-batalha ${seletorFichaDeCombate(alvoId)}`);
    const figura = ficha?.querySelector(":scope > use[data-nova-forma]");
    if (!figura) return;
    figura.setAttribute("href", figura.dataset.novaForma);
    delete figura.dataset.novaForma;
    ficha.style.transformBox = "fill-box";
    ficha.style.transformOrigin = "center";
    ficha.animate([
      { transform: impacto.tipo === "avatar" ? "scale(.7)" : "scaleX(.15)", filter: "brightness(3)" },
      { transform: "scale(1.45)", filter: `drop-shadow(0 0 4px ${impacto.cor})`, offset: .48 },
      { transform: "none", filter: "none" }
    ], { duration: 470, easing: "ease-out" });
  }

  async animarMagiaNoAlvo(painel, jogada) {
    const { nome, batalha, alvoId, impacto } = jogada;
    const sono = impacto.tipo === "sono";
    await new Promise(resolve => TD.relogio.agendar(resolve, sono ? 285 : 490));
    // A marca já indica o dado resolvido, inclusive quando a escolha foi pelo brasão.
    const curaNoDado = String(alvoId).startsWith("baixa-");
    const buscar = () => {
      if (batalha !== this.estado.batalhaAtual) return null;
      const { conteudo } = this.combate;
      if (curaNoDado) return conteudo.querySelector(`.marca-dado-cura[title="${nome}"]`)?.closest(".dado-batalha");
      return conteudo.querySelector(`.mapa-batalha ${seletorFichaDeCombate(alvoId)} > circle`);
    };
    const alvo = buscar();
    if (!alvo) return;
    const origem = painel.querySelector(".icone-magia");
    painel.style.visibility = "hidden";
    await this.voarEfeito(origem, alvo, iconeDeMagia(nome), impacto.tipo, sono ? 300 : 500);
    if (impacto.forma) this.revelarForma(jogada);
    const circulo = buscar();
    if (!circulo) return;
    if (curaNoDado || impacto.aura) {
      const destino = curaNoDado ? circulo : this.combate.conteudo.querySelector(
        `.faixa-habilidades-batalha [data-status-magia="${nome}"]`);
      destino?.animate([
        { boxShadow: `0 0 0 0 ${impacto.cor}`, filter: "brightness(1.9)" },
        { boxShadow: "0 0 8px 10px transparent", filter: "brightness(1)" }
      ], { duration: 460, easing: "ease-out" });
      if (curaNoDado) return;
    }
    const marca = document.createElementNS("http://www.w3.org/2000/svg", "path");
    marca.setAttribute("d", impacto.desenho);
    marca.setAttribute("pathLength", "1");
    marca.setAttribute("stroke", impacto.cor);
    marca.setAttribute("aria-hidden", "true");
    marca.classList.add("impacto-no-alvo", "impacto-" + impacto.tipo);
    const x = circulo.cx.baseVal.value, y = circulo.cy.baseVal.value;
    const posicao = (escala, dy = 0) => `translate(${x}px, ${y + dy}px) scale(${escala})`;
    circulo.parentElement.append(marca);
    try {
      await marca.animate([
        { transform: posicao(impacto.tipo === "banimento" ? 1.7 : .65), strokeDashoffset: 1 },
        { transform: posicao(1), strokeDashoffset: 0, opacity: 1, offset: .48 },
        { transform: posicao(sono ? 1 : 1.15, sono ? -8 : 0), strokeDashoffset: 0, opacity: 0 }
      ], { duration: sono ? 250 : 460, easing: "ease-out" }).finished.catch(() => {});
    } finally {
      marca.remove();
    }
  }

  async luzDaRessurreicao(alvo, indice) {
    const luz = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const gradiente = "ouro-ressurreicao-" + indice;
    luz.setAttribute("transform", `translate(${alvo.cx.baseVal.value} ${alvo.cy.baseVal.value})`);
    luz.setAttribute("aria-hidden", "true");
    luz.classList.add("luz-ressurreicao");
    luz.innerHTML = `<defs><linearGradient id="${gradiente}" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fffadc" stop-opacity="0"/>
      <stop offset=".65" stop-color="#ffe68c" stop-opacity=".55"/>
      <stop offset="1" stop-color="#fffbd5" stop-opacity=".12"/>
    </linearGradient></defs>
    <g fill="url(#${gradiente})">
      <path d="M-5 -50H5L11 6H-11Z"/>
      <path d="M-1 -50H1L4 5H-4Z M-6 -44L-9 3H-7Z M6 -44L9 3H7Z"/>
    </g>
    <ellipse cy="6" rx="10" ry="3" fill="#ffcf4633" stroke="#fff8bc" stroke-width=".8"/>
    <path fill="#fffde2" d="M0 -25L1 -20 5 -19 1 -18 0 -13 -1 -18 -5 -19 -1 -20Z
      M-7 -14l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6Z M7 -18l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6Z"/>`;
    alvo.ownerSVGElement.append(luz);
    // O feixe alcança a ficha aos 510 ms, junto com o ícone.
    try {
      await luz.animate([
        { opacity: 0, translate: "0 -24px" },
        { opacity: 1, translate: "0 0", offset: .375 },
        { opacity: .9, translate: "0 0", offset: .62 },
        { opacity: 0, translate: "0 -5px" }
      ], { delay: 270 + indice * 90, duration: 640, fill: "both" }).finished.catch(() => {});
    } finally {
      luz.remove();
    }
  }

  async animarMagiaDeTropa(painel, { nome, batalha, heroiId, alvoId, origem, saida }) {
    await new Promise(resolve => TD.relogio.agendar(resolve, 490));
    const mapa = batalha === this.estado.batalhaAtual && this.combate.conteudo.querySelector(".mapa-batalha");
    const ficha = id => mapa ? mapa.querySelector(`${seletorFichaDeCombate(id)} > circle`) : null;
    const reviver = nome === "Ressurreição";
    const tipo = reviver ? "ressurreicao" : nome === "Caminhar no Vento" ? "vento" : "ritual";
    const alvos = reviver ? alvoId.split("+").map(ficha).filter(Boolean) : [ficha(heroiId) || saida];
    if (!alvos[0] || (!reviver && !origem)) return;
    const inicio = reviver ? painel.querySelector(".icone-magia") : origem;
    painel.style.visibility = "hidden";
    await Promise.all(alvos.map(async (alvo, i) => {
      if (reviver) void this.luzDaRessurreicao(alvo, i);
      await this.voarEfeito(inicio, alvo, iconeDeMagia(nome), tipo, 510, i * 90);
      if (!alvo.isConnected) return;
      const cor = reviver ? "#ffe675" : tipo === "vento" ? "#77ffe4" : "#bc72ff";
      alvo.parentElement.animate([
        { filter: `brightness(2) drop-shadow(0 0 4px ${cor})`, translate: reviver ? "0 4px" : "0" },
        { filter: "none", translate: "0" }
      ], { duration: 390, easing: "ease-out" });
    }));
  }

  async voarEfeito(origem, destino, arte, tipo, duracao, atraso = 0) {
    if (!(destino instanceof DOMRect) && !destino?.isConnected) return;
    const fim = destino instanceof DOMRect ? destino : destino.getBoundingClientRect();
    const inicio = origem instanceof DOMRect ? origem : origem?.getBoundingClientRect() ?? fim;
    const x = inicio.left + inicio.width / 2, y = inicio.top + inicio.height / 2;
    const dx = fim.left + fim.width / 2 - x, dy = fim.top + fim.height / 2 - y;
    const voo = document.createElement("div");
    voo.className = "voo-combate voo-" + tipo;
    if (tipo === "vento") voo.style.setProperty("--direcao", Math.atan2(dy, dx) + "rad");
    voo.setAttribute("aria-hidden", "true");
    voo.innerHTML = arte;
    voo.style.left = x - 16 + "px";
    voo.style.top = y - 16 + "px";
    if (voo.showPopover) voo.popover = "manual";
    (voo.showPopover ? document.body : this.combate.dialogo).append(voo);
    try {
      voo.showPopover?.();
      await voo.animate([
        { transform: "scale(.55)", opacity: 0 },
        { transform: "scale(1.12)", opacity: 1, offset: .18 },
        { transform: `translate(${dx * .5}px,${dy * .5 - 15}px)`, offset: .58 },
        { transform: `translate(${dx}px,${dy}px) scale(.82)`, opacity: 1 }
      ], { duration: duracao, delay: atraso, fill: "both", easing: "ease-in-out" }).finished.catch(() => {});
    } finally {
      voo.remove();
    }
  }

  async animarRaizesEnredantes(painel, { alvoId, nome }) {
    await new Promise(resolve => TD.relogio.agendar(resolve, 450));
    const seletor = `.arena-batalha ${seletorFichaDeCombate(alvoId)}`;
    const alvo = this.combate.conteudo.querySelector(seletor + " > circle");
    if (!alvo) return;
    await this.voarEfeito(painel.querySelector(".icone-magia"), alvo, iconeDeMagia(nome), "raizes", 540);
    for (const raiz of this.combate.conteudo.querySelectorAll(seletor + " .marca-raizes")) {
      raiz.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 460, easing: "ease-out" });
    }
  }

  async prepararReencarnacao(heroi, magia) {
    if (magia?.nome !== "Nevasca" || this.resultadosMagias.length || TD.animacoesReduzidas) return;
    this.nevascasExibidas ??= new WeakSet();
    if (this.nevascasExibidas.has(magia.formacaoAnterior)) return;
    const { conteudo } = this.combate;
    const bloqueado = conteudo.inert;
    conteudo.inert = true;
    try {
      await this.filaDePontos;
      const casa = conteudo.querySelector(`.mapa-batalha [data-territorio="${heroi.territorioId}"]`);
      if (casa) {
        await this.animarNevasca(casa);
        this.nevascasExibidas.add(magia.formacaoAnterior);
      }
    } finally {
      conteudo.inert = bloqueado;
    }
  }

  animarAtaqueDeArea(efeito, arena, casa, fichas, cor) {
    const mapa = arena.querySelector(".mapa-batalha");
    const { nome } = efeito;
    if (!mapa || nome === "Golpe Sombrio") return;
    const ponto = ficha => {
      const c = ficha?.querySelector(":scope > circle");
      return c && [c.cx.baseVal.value, c.cy.baseVal.value];
    };
    const alvos = fichas.map(ponto).filter(Boolean);
    const autor = efeito.formacaoAnterior?.find(u => u.heroi && u.jogadorId === efeito.jogadorId);
    const origem = autor && ponto(mapa.querySelector(`[data-unidade="${autor.id}"]`));
    const borda = casa?.querySelector(":scope > polygon");
    const caixa = borda?.getBBox();
    const centro = caixa ? [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2] : origem || alvos[0];
    if (!centro || (!borda && efeito.area === "territorio")) return;
    const camada = document.createElementNS(mapa.namespaceURI, "g");
    camada.classList.add("efeito-ataque-area");
    camada.setAttribute("aria-hidden", "true");
    camada.setAttribute("pointer-events", "none");
    camada.style.color = cor;
    mapa.append(camada);
    const animacoes = [];
    const desenhar = (arte, quadros, atraso = 0, duracao = 550) => {
      const g = document.createElementNS(mapa.namespaceURI, "g");
      g.innerHTML = arte;
      camada.append(g);
      animacoes.push(g.animate(quadros, { duration: duracao, delay: atraso, fill: "both", easing: "ease-out" }).finished);
    };
    const pos = ([x,y], escala = 1, giro = 0) => `translate(${x}px,${y}px) rotate(${giro}deg) scale(${escala})`;
    const anel = '<circle r="1" fill="none" stroke="currentColor" stroke-width=".07"/>';
    const onda = (p, r, atraso = 0) => desenhar(anel, [
      { transform: pos(p, 2), opacity: 1 }, { transform: pos(p, r), opacity: 0 }
    ], atraso, 440);
    const [x,y] = centro;
    const raio = Math.min(caixa?.width || 70, caixa?.height || 70) * .46;
    const chama = '<path fill="#ff601c" d="M0 5Q-7 4 -4 -5L-2 -2Q1 -6 0 -12Q8 -1 3 4Z"/><path fill="#ffed77" d="M0 4Q-4 2 1 -5Q5 3 0 4"/>';
    const estrela = '<path fill="#fff" d="M0 -8L1 -1 6 0 1 1 0 8 -1 1 -6 0 -1 -1Z"/>';
    if (nome === "Golpe Flamejante" || nome === "Morte e Decomposição") {
      const fogo = nome === "Golpe Flamejante";
      if (!borda) { camada.remove(); return; }
      camada.innerHTML = `<clipPath id="recorte-ataque"><polygon points="${borda.getAttribute("points")}"/></clipPath>`;
      camada.setAttribute("clip-path", "url(#recorte-ataque)");
      const bolha = '<circle r="4" fill="#3b5524" stroke="#baff5d"/><circle cx="-1" cy="-1" r="1" fill="#fff"/>';
      for (let i=0; i<24; i++) {
        const a = i * 2.4, r = raio * Math.sqrt(i / 24);
        const px = x + Math.cos(a)*r, py = y + Math.sin(a)*r;
        desenhar(fogo ? chama : bolha, [
          { transform: pos([px,py+6], .15), opacity: 0 },
          { transform: pos([px,py], fogo ? 1.25 : 1), opacity: .94, offset: .38 },
          { transform: pos([px+3,py-18], fogo ? .45 : 1.6), opacity: 0 }
        ], i*12, 530);
      }
    } else if (nome === "Corrente de Raios" || nome === "Trovoada") {
      let anterior = origem || centro;
      alvos.forEach(([tx,ty], i) => {
        const [sx,sy] = nome === "Trovoada" ? [tx-6,ty-42] : anterior;
        let d = `M${sx} ${sy}`;
        for (let k=1;k<8;k++) d += `L${sx+(tx-sx)*k/8+Math.sin(k*5)*4} ${sy+(ty-sy)*k/8+Math.cos(k*4)*3}`;
        d += `L${tx} ${ty}`;
        const t = i * 310 / alvos.length;
        desenhar(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="4"/><path d="${d}" fill="none" stroke="white" stroke-width="1.5"/>`,
          [{opacity:0},{opacity:1,offset:.18},{opacity:.5},{opacity:1},{opacity:0}],t,390);
        onda([tx,ty],12,t+100);
        anterior = [tx,ty];
      });
    } else if (nome === "Chuva de Estrelas" || nome === "Inferno" || nome === "Empalar") {
      const espinho = nome === "Empalar", meteoro = nome === "Inferno";
      const arte = espinho ? '<path fill="#64416c" stroke="#e7bcff" d="M-6 7L-2 -10 0 2 5 -14 6 7Z"/>'
        : meteoro ? '<path fill="#afff61" d="M-6 0L0 -28 6 0Z"/><circle r="7" stroke="#ffff87" fill="#42642a"/>'
        : '<path fill="#87ceff" d="M-2 0L0 -24 2 0Z"/>'+estrela;
      (meteoro ? [centro] : alvos).forEach(([tx,ty], i) => {
        const t = i * 230 / alvos.length;
        desenhar(arte, [
          { transform: pos(espinho ? [tx,ty+9] : [tx+19,ty-50], .25, espinho ? 0 : 20), opacity: 0 },
          { transform: pos([tx,ty], meteoro ? 1.6 : 1, espinho ? 0 : 20), opacity: 1, offset: .65 },
          { transform: pos([tx,ty], 1.25), opacity: 0 }
        ], t);
        onda([tx,ty],meteoro ? raio : 12,t+310);
      });
    } else if (nome === "Leque de Facas" || nome.startsWith("Enxame de ")) {
      const faca = nome === "Leque de Facas", inseto = nome === "Enxame de Gafanhotos";
      const arte = faca ? '<path fill="#fff" stroke="#789" d="M-6 -1H4L10 0 4 2H-6Z"/><path stroke="#ffc038" stroke-width="2" d="M-6 -3V3M-6 0H-10"/>'
        : inseto ? '<path fill="#beff59" stroke="#325112" d="M4 0L-4 -4 -2 0 -4 4Z"/><circle cx="3" r="1.5" fill="#fff"/>'
        : '<path fill="#31203c" stroke="#d4ff84" stroke-width=".6" d="M0 -1Q-4 -6 -7 -3L-4 2 -2 1 0 4 2 1 4 2 7 -3Q4 -6 0 -1"/>';
      const [sx,sy] = origem || centro;
      const n = faca ? 1 : 4;
      alvos.forEach(([tx,ty],i) => {
        const angulo = Math.atan2(ty-sy,tx-sx)*180/Math.PI;
        for(let j=0;j<n;j++) desenhar(arte, [
          { transform: pos([sx,sy],.3,angulo), opacity:0 },
          { transform: pos([(sx+tx)/2 + (faca?0:j*6-9),(sy+ty)/2-9+j*5],1,angulo), opacity:1 },
          { transform: pos([tx,ty],.7,angulo), opacity:0 }
        ], j*65 + i*90/alvos.length,510);
      });
    } else if (["Onda de Choque","Nova Congelante","Tempestade de Lâminas","Imolação"].includes(nome)) {
      onda(centro,raio);
      onda(centro,raio,175);
      const gelo = nome === "Nova Congelante", laminas = nome === "Tempestade de Lâminas";
      const arte = gelo ? '<path stroke="white" fill="#79eaff" d="M0 -8L3 1 0 6 -3 1Z"/>'
        : laminas ? '<path fill="#efffff" d="M-15 5Q0 -7 15 4Q0 -2 -15 5"/>'
        : nome === "Imolação" ? chama : '<path d="M-8 3L0 -3 8 3" fill="none" stroke="#ffde93" stroke-width="2"/>';
      for(let i=0;i<12;i++){
        const a=i*30, giro=laminas?230:0;
        const radial = (r,g) => pos(centro,1,g)+` translateY(-${r}px)`;
        desenhar(arte,[{transform:radial(4,a),opacity:0},
          {transform:radial(raio*.7,a+giro/2),opacity:1},
          {transform:radial(raio,a+giro),opacity:0}],i*9,640);
      }
    }
    Promise.allSettled(animacoes).then(() => camada.remove());
  }

  async animarNevasca(casa) {
    const borda = casa.querySelector(":scope > polygon");
    if (!borda) return;
    const { x, y, width, height } = borda.getBBox();
    const camada = document.createElementNS(casa.namespaceURI, "g");
    camada.setAttribute("class", "vento-nevasca");
    camada.setAttribute("pointer-events", "none");
    camada.innerHTML = `<clipPath id="recorte-nevasca"><polygon points="${borda.getAttribute("points")}"/></clipPath>
      <g clip-path="url(#recorte-nevasca)"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#80ceff" opacity=".24"/></g>`;
    casa.append(camada);
    const vento = camada.lastElementChild;
    const animacoes = [];
    // Flocos com a mesma velocidade compartilham o deslocamento.
    for (let i = 0; i < 20; i++) {
      const grupo = document.createElementNS(casa.namespaceURI, "g");
      vento.append(grupo);
      for (let j = i; j < 55; j += 20) {
        const floco = document.createElementNS(casa.namespaceURI, "path");
        floco.setAttribute("d", i % 5 ? "M0 0l2 -4" : "M-2 0H2M-1 -2L1 2M-1 2L1 -2");
        floco.setAttribute("stroke", j % 3 ? "#fff" : "#96ecff");
        floco.setAttribute("stroke-width", i % 5 ? ".8" : "1.2");
        floco.setAttribute("stroke-linecap", "round");
        floco.setAttribute("transform", `translate(${x + width * ((j * .618) % 1 + .2)} 0)`);
        grupo.append(floco);
      }
      animacoes.push(grupo.animate([
        { transform: `translate(0px,${y-3}px)` },
        { transform: `translate(${-width*.4}px,${y+height+3}px)` }
      ], { duration: 360 + i%5*45, delay: i*540/19, fill: "both" }).finished);
    }
    await Promise.allSettled(animacoes);
    camada.remove();
  }

  async animarHex(painel, jogada) {
    const { alvoId, batalha } = jogada;
    await new Promise(resolve => TD.relogio.agendar(resolve, 500));
    if (this.hexPendentes.get(alvoId) !== jogada) return;
    const fichas = () => [...this.combate.conteudo.querySelectorAll(`.arena-batalha [data-hex-pendente="${alvoId}"]`)];
    const origem = painel.querySelector(".icone-magia");
    const alvo = fichas()[0];
    try {
      if (!alvo || batalha !== this.estado.batalhaAtual) return;
      origem.style.visibility = "hidden";
      await this.voarEfeito(origem, alvo.querySelector("circle"), iconeDeMagia("Hex"), "hex", 600);
      painel.style.visibility = "hidden";
    } finally {
      this.hexPendentes.delete(alvoId);
      const transformacoes = [];
      for (const ficha of fichas()) {
        const circulo = ficha.querySelector("circle");
        const x = Number(circulo.getAttribute("cx")), y = Number(circulo.getAttribute("cy"));
        ficha.querySelector(":scope > use, :scope > .ficha-criatura")?.remove();
        circulo.insertAdjacentHTML("afterend", `<use href="#ic-sapo" data-efeito-carta="Hex" x="${x-7.5}" y="${y-7.5}" width="15" height="15"/>`);
        delete ficha.dataset.hexPendente;
        ficha.classList.add("transformacao-hex");
        transformacoes.push(...ficha.getAnimations().filter(a => a.animationName === "mudar-forma").map(a => a.finished));
      }
      await Promise.allSettled(transformacoes);
    }
  }


  async voarMagiaAoHeroi(painel, { jogadorId, nome }) {
    const efeito = nome === "Armadura de Gelo" ? "gelo" : "flechas";
    painel.classList.add(`preparando-${efeito}`);
    // Entre 32% e 82% da apresentação, a carta fica parada.
    await new Promise(resolve => TD.relogio.agendar(resolve, 500));
    const origem = painel.querySelector(".icone-magia");
    const bonus = this.combate.conteudo.querySelector(`.bonus-${efeito}[data-autora="${jogadorId}"]`);
    painel.classList.remove(`preparando-${efeito}`);
    if (!origem || !bonus) return;
    const inicio = origem.getBoundingClientRect();
    const fim = bonus.querySelector(".icone-magia").getBoundingClientRect();
    const caixa = painel.getBoundingClientRect();
    const x = fim.left - inicio.left + (fim.width - inicio.width) / 2;
    const y = fim.top - inicio.top + (fim.height - inicio.height) / 2;
    const voo = origem.cloneNode(true);
    voo.setAttribute("class", `${efeito}-em-voo`);
    Object.assign(voo.style, {
      left: inicio.left - caixa.left + "px", top: inicio.top - caixa.top + "px",
      width: inicio.width + "px", height: inicio.height + "px"
    });
    painel.append(voo);
    origem.style.visibility = "hidden";
    bonus.style.visibility = "hidden";
    await voo.animate([
      { transform: "none" },
      { transform: `translate(${x * .45}px, ${y * .45 - 18}px) scale(1.15)`, offset: .45 },
      { transform: `translate(${x}px, ${y}px) scale(${fim.width / inicio.width})` }
    ], { duration: 620, easing: "ease-in-out" }).finished.catch(() => {});
    voo.remove();
    bonus.style.visibility = "";
    bonus.classList.add("magia-recebida");
  }

  async animarInvisibilidade(painel, { ataques, jogadorId, beneficiario = jogadorId }) {
    painel.style.animationDuration = "600ms";
    const animar = !TD.animacoesReduzidas;
    await new Promise(resolve => TD.relogio.agendar(resolve, animar ? 210 : 600));
    if (ataques !== this.estado.batalhaAtual?.ataques) return;
    for (const ataque of ataques) {
      if (this.estado.saoAliados(ataque.jogadorId, beneficiario)) continue;
      const seletor = `[data-dados-batalha="${ataque.jogadorId}"]`;
      const grupo = this.combate.conteudo.querySelector(seletor);
      const dado = grupo?.querySelector(".dado-batalha.acerto");
      if (!dado) continue;
      const indice = [...grupo.children].indexOf(dado);
      if (animar) {
        const origem = painel.querySelector(".icone-carta-experiencia");
        const voo = this.voarEfeito(origem, dado, iconeDaCarta("Invisibilidade"), "invisibilidade", 390);
        painel.style.visibility = "hidden";
        await voo;
      }
      if (ataques !== this.estado.batalhaAtual?.ataques) return;
      const indices = this.invisiveis.get(ataque) || [];
      indices.push(indice);
      this.invisiveis.set(ataque, indices);
      const alvo = this.combate.conteudo.querySelector(seletor)?.children[indice];
      if (!alvo?.matches(".acerto")) return;
      this.marcarInvisibilidade(alvo);
      if (animar && !alvo.matches(".acerto")) {
        await alvo.querySelector(".face-acerto-batalha")?.animate([{ opacity: 1 }, { opacity: 0 }],
          { duration: 180 }).finished.catch(() => {});
      }
      return;
    }
  }

  marcarInvisibilidade(dado) {
    if (!dado?.matches(".acerto")) return;
    const parcial = dado.dataset.baixas === "2";
    delete dado.dataset.baixas;
    dado.classList.toggle("acerto", parcial);
    dado.classList.add("dado-invisibilidade");
    dado.setAttribute("aria-label", dado.getAttribute("aria-label") + ", Invisibilidade, " +
      (parcial ? "resta uma baixa" : "acerto anulado"));
    dado.querySelector(".marca-dado-invisibilidade")?.remove();
    dado.insertAdjacentHTML("beforeend", this.marcaNoDado("Invisibilidade", "ic-carta-invisibilidade",
      "invisibilidade", efeitoDaCarta("Invisibilidade")));
  }

  async animarDadosDefesa(painel, nome, { jogadorId, dados = [], evitadas, forca, reducao = 0, baixas, ataques: origemAtaques }) {
    const defender = nome === "Defender" || nome === "Maldição";
    const vodu = nome === "Grande Vodu";
    const tranquilidade = nome === "Tranquilidade";
    const evasao = nome === "Evasão";
    const protecao = vodu || tranquilidade || evasao;
    const lunar = nome === "Gume Lunar";
    const limite = defender ? 2 : nome === "Grande Vodu" ? 4 : lunar ? forca + reducao : ["Aura Vampírica", "Evasão", "Aura de Espinhos"].includes(nome) ? 1 : 3;
    if (lunar) painel.classList.add("rolagem-lunar");
    const aura = nome === "Aura Vampírica";
    const espinhos = nome === "Aura de Espinhos";
    if (nome === "Evasão" || vodu) evitadas = dados.filter(d => d <= limite).length;
    const carapaca = nome === "Carapaça Espinhosa";
    const ataques = this.estado.batalhaAtual?.ataques;
    const resultado = lunar ? (baixas === 1 ? "1 baixa adicional" : baixas + " baixas adicionais")
      : carapaca || espinhos ? (dados[0] <= (espinhos ? 1 : 3) ? "1 baixa no atacante" : "Sem efeito")
      : evitadas === 1 ? "1 baixa evitada" : evitadas + " baixas evitadas";
    painel.innerHTML = `<strong>${lunar || defender ? iconeDaCarta(nome) : iconeDeMagia(nome)}${nome} · ${this.nomeDoJogador(jogadorId)}</strong>
      <div>${dados.map(valor => `<span class="dado-batalha" role="img" aria-label="Rolando dado"></span>`).join("")}</div>
      <span>${lunar ? "Dados adicionais · Força " + forca : espinhos ? "1 causa uma baixa no atacante" : carapaca ? "1 a 3 causa uma baixa no atacante" : nome === "Grande Vodu" ? "1 a 4 evita uma baixa" : aura || evasao ? "Cada 1 evita uma baixa" : defender ? "1 ou 2 evita uma baixa" : "1 a 3 evita uma baixa"}</span>`;
    if (tranquilidade) {
      painel.querySelector("div").innerHTML = `<span class="dado-batalha defendeu" aria-hidden="true">${this.iconeDefesa(nome, "icone-selo")}</span>`.repeat(evitadas);
      painel.lastElementChild.textContent = resultado;
      await new Promise(resolve => TD.relogio.agendar(resolve, 460));
    } else {
      const faces = [...painel.querySelectorAll(".dado-batalha")];
      this.somDaPartida.rolar(true);
      await Promise.all(faces.map((face, i) => girarDado(face, i, 520, Math.min(i, 6) * (evasao ? 30 : 60))));
      faces.forEach((face, i) => {
        face.innerHTML = faceDoDado(dados[i]);
        face.setAttribute("aria-label", "Dado " + dados[i]);
        face.classList.toggle("defendeu", dados[i] <= limite);
      });
    }
    painel.lastElementChild.textContent = resultado;
    this.el.avisoCartaJogada.textContent = [nome, dados.join(", "), resultado].filter(Boolean).join(" · ");
    await new Promise(resolve => TD.relogio.agendar(resolve, aura || (vodu && !origemAtaques?.some(a => a.acertos)) || !evitadas ? 1050 : evasao ? 400 : defender ? 850 : 140));
    if (lunar || aura || carapaca || espinhos || ((vodu || tranquilidade || defender) && ataques !== origemAtaques)) return;
    if (!evitadas || (!evasao && (!ataques || ataques !== this.estado.batalhaAtual?.ataques))) return;
    const origens = [...painel.querySelectorAll(".dado-batalha.defendeu")].slice(0, evitadas);
    const animar = !TD.animacoesReduzidas;
    const voos = [];
    const mesmaEtapa = ataques && ataques === this.estado.batalhaAtual?.ataques && ataques === origemAtaques;
    for (const ataque of evasao && !mesmaEtapa ? [] : ataques) {
      if (!origens.length || this.estado.saoAliados(ataque.jogadorId, jogadorId)) continue;
      const grupo = this.combate.conteudo.querySelector(`[data-dados-batalha="${ataque.jogadorId}"]`);
      if (!grupo) continue;
      const registro = protecao ? this.protecoesNosDados : this.selados;
      const bloqueios = registro.get(ataque) || new Map();
      registro.set(ataque, bloqueios);
      for (const [i, dado] of grupo.querySelectorAll(".dado-batalha").entries()) {
        const quantidade = dado.classList.contains("acerto") ? Number(dado.dataset.baixas || 1) : 0;
        for (let n = 0; n < quantidade && origens.length; n++) {
          const origem = origens.shift();
          voos.push(async () => {
            if (animar) await this.voarSelo(painel, origem, dado, nome);
            if (ataques !== this.estado.batalhaAtual?.ataques || !dado.isConnected) return;
            origem.style.opacity = ".4";
            bloqueios.set(i, { nome, quantidade: (bloqueios.get(i)?.quantidade || 0) + 1 });
            this.marcarSelo(dado, 1, nome);
            if (!animar) return;
            if (!dado.classList.contains("acerto")) {
              dado.querySelector(".face-acerto-batalha")?.animate([
                { opacity: 1 }, { opacity: 0, transform: "scale(.15)" }
              ], { duration: 250 });
            }
            await dado.querySelector(".icone-selo").animate([
              { transform: "scale(1.45)", filter: "drop-shadow(0 0 6px #adffce)" },
              { transform: "scale(1)" }
            ], { duration: 200 }).finished.catch(() => {});
          });
        }
      }
    }
    // Uma magia ou uma etapa já encerrada pode não ter mais dados no tabuleiro.
    if (evasao && origens.length) {
      const danos = document.createElement("div");
      danos.innerHTML = '<span class="dado-batalha acerto" aria-label="Dano"><svg class="face-acerto-batalha" viewBox="0 0 36 36"><use href="#ic-dado-acerto"/></svg></span>'.repeat(origens.length);
      painel.lastElementChild.before(danos);
      origens.forEach((origem, i) => voos.push(async () => {
        const dano = danos.children[i];
        if (animar) await this.voarSelo(painel, origem, dano, nome);
        this.marcarSelo(dano, 1, nome);
        await new Promise(resolve => TD.relogio.agendar(resolve, 300));
      }));
    }
    await Promise.all(voos.map(async (voar, i) => {
      if (animar && i) await new Promise(resolve => TD.relogio.agendar(resolve, i * (vodu || evasao ? 40 : 125)));
      if (evasao || ataques === this.estado.batalhaAtual?.ataques) await voar();
    }));
  }

  iconeDefesa(nome, classe) {
    return nome === "Grande Vodu" || nome === "Tranquilidade" || nome === "Evasão" ? iconeVetorialDeMagia(nome).replace("icone-magia", classe) :
      `<svg class="${classe}" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-carta-${ICONES_DAS_CARTAS[nome] || "funesto"}"/></svg>`;
  }

  async voarSelo(painel, origem, dado, nome) {
    const alvo = dado.getBoundingClientRect();
    // Deixa os acertos visíveis mesmo quando o cartão central os encobriria.
    const caixa = painel.getBoundingClientRect();
    if (!painel.contains(dado) && caixa.bottom > alvo.top && caixa.top < alvo.bottom) {
      const y = alvo.top > innerHeight - alvo.bottom
        ? alvo.top - caixa.height / 2 - 10 : alvo.bottom + caixa.height / 2 + 10;
      const topo = Math.max(caixa.height / 2, Math.min(innerHeight - caixa.height / 2, y));
      painel.style.top = topo + "px";
      await painel.animate([{ translate: "0 " + (caixa.top + caixa.height / 2 - topo) + "px" },
        { translate: "0 0" }], { duration: 100, easing: "ease-out" }).finished.catch(() => {});
    }
    const inicio = origem.getBoundingClientRect();
    const x = alvo.left - inicio.left + (alvo.width - inicio.width) / 2;
    const y = alvo.top - inicio.top + (alvo.height - inicio.height) / 2;
    origem.insertAdjacentHTML("beforeend", this.iconeDefesa(nome, "selo-em-voo"));
    const selo = origem.lastElementChild;
    await selo.animate([
      { transform: "scale(.4)", opacity: 0 },
      { transform: "scale(1.1)", opacity: 1, offset: .2 },
      { transform: `translate(${x}px, ${y}px) scale(.85)` }
    ], { duration: 420, easing: "ease-in-out" }).finished.catch(() => {});
    selo.remove();
  }

  marcarSelo(dado, quantidade, nome = "Selo Funesto") {
    dado.querySelector(".icone-selo")?.remove();
    const parcial = Number(dado.dataset.baixas || 1) > quantidade;
    delete dado.dataset.baixas;
    dado.classList.toggle("acerto", parcial);
    dado.classList.add("dado-selado");
    dado.setAttribute("aria-label", dado.getAttribute("aria-label") + ", " + nome + ", " +
      (parcial ? "resta uma baixa" : "acerto anulado"));
    dado.insertAdjacentHTML("beforeend", this.iconeDefesa(nome, "icone-selo"));
  }

  mostrarAcaoAdversaria() {
    const { dialogo } = this.combate;
    const fila = this.filaAcoes;
    if (!dialogo.open || fila?.batalha !== this.estado.batalhaAtual || !fila?.itens.length || fila.exibindo) return;
    const { jogadorId, nome, detalhe, carta } = fila.itens.shift();
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    const aviso = document.createElement("div");
    aviso.className = "aviso-acao-adversaria";
    aviso.setAttribute("role", "status");
    aviso.style.setProperty("--tom-acao", jogador.cor);
    const habilidade = Object.values(HABILIDADES_UNIDADE).find(h => h.nome === nome);
    aviso.innerHTML = habilidade
      ? `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${habilidade.icone}"/></svg>`
      : carta ? iconeDaCarta(nome) : arteMagiaBatalha(nome);
    const texto = document.createElement("div");
    for (const [tag, valor] of [["small", this.nomeDoJogador(jogadorId) + (jogador.ehHumano ? "" : " · IA")], ["strong", nome], ["span", detalhe]]) {
      const linha = document.createElement(tag);
      linha.textContent = valor;
      texto.append(linha);
    }
    aviso.append(texto);
    dialogo.append(aviso);
    fila.exibindo = true;
    TD.relogio.agendar(() => {
      aviso.remove();
      fila.exibindo = false;
      if (fila === this.filaAcoes) this.mostrarAcaoAdversaria();
    }, 2200);
  }

  efeitosEncerrados(batalha) {
    if (TD.animacoesReduzidas) return [];
    const { conteudo } = this.combate;
    if (conteudo.querySelector(".arena-batalha")?.dataset.campo !== String(batalha.campoId)) return [];
    const expirados = [];
    const cartas = batalha.cartas;
    for (const marca of conteudo.querySelectorAll(".bonus-gelo, .bonus-flechas, .arena-batalha use[data-efeito-carta]")) {
      const ficha = marca.closest("[data-unidade]");
      const id = ficha?.dataset.unidade;
      const efeito = marca.dataset.efeitoCarta;
      if (ficha && !["Hex", "Sono", "Polimorfo", "Raízes Enredantes"].includes(efeito)) continue;
      const ativo = ficha ? (efeito === "Polimorfo" ? cartas.bloqueadas.has(id) || (id === batalha.criatura?.id && cartas.fichasTransformadas)
        : cartas.silenciadas.has(id)) : marca.matches(".bonus-gelo") ? cartas.gelo.size : cartas.flechas.size;
      if (!batalha.encerrada && ativo) continue;
      const rect = marca.getBoundingClientRect();
      if (rect.width && rect.height) expirados.push({ id, rect, arte: ficha
        ? `<svg viewBox="0 0 40 40"><use href="${marca.getAttribute("href")}"/></svg>` : marca.innerHTML });
    }
    return expirados;
  }

  dissiparEfeitos(expirados) {
    for (const { id, rect, arte } of expirados) {
      const copia = document.createElement("div");
      copia.className = "voo-combate efeito-expirando";
      copia.setAttribute("aria-hidden", "true");
      copia.innerHTML = arte;
      Object.assign(copia.style, { left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
      this.combate.dialogo.append(copia);
      copia.animate([{ opacity: 1 }, { filter: "brightness(2) blur(1px)", offset: .35 },
        { opacity: 0, transform: "translateY(-12px) scale(1.6)", filter: "blur(4px)" }
      ], { duration: 540, easing: "ease-out" }).finished.catch(() => {}).then(() => copia.remove());
      if (id) this.combate.conteudo.querySelectorAll(`.arena-batalha [data-unidade="${id}"]`)
        .forEach(ficha => ficha.classList.add("forma-restaurada"));
    }
  }

  atualizarCombate(curaAtiva = null) {
    const { dialogo, titulo, conteudo, sorteio } = this.combate;

    const escolhendoCampo = this.estado.camposParaEscolher().length > 0;
    while (this.resultadosMagias.length && (this.resultadosMagias[0].batalha !== this.estado.batalhaAtual ||
        !this.estado.combateEmResolucao || escolhendoCampo || this.estado.combateAutomatico)) {
      this.resultadosMagias.shift().liberar();
      this.magiaEmCurso = null;
    }
    if (this.filaAcoes && (this.filaAcoes?.batalha !== this.estado.batalhaAtual || !this.estado.combateEmResolucao || escolhendoCampo)) {
      dialogo.querySelector(".aviso-acao-adversaria")?.remove();
      this.filaAcoes = null;
    }
    if (!this.estado.combateEmResolucao || escolhendoCampo || this.estado.combateAutomatico) {
      conteudo.querySelector(".resultado-sobreposto[open]")?.close();
      sorteio.replaceChildren();
      if (dialogo.open) dialogo.close();
      if (escolhendoCampo && this.estado.jogadorAtual.ehHumano) {
        this.el.tabuleiro.querySelector('.territorio[data-recorte-combate="campo"][tabindex]')?.focus();
        this.posicionarInstrucaoCampoBatalha();
      }
      return;
    }
    if (this.magiaEmCurso) return;
    this.magiasExibidas ??= new WeakSet();
    const entrada = this.resultadosMagias[0];
    const efeito = entrada?.efeito ?? this.estado.batalhaAtual?.efeitosDeArea?.find(a => (a.alvos || a.nome === "Martelo da Tempestade") && !this.magiasExibidas.has(a));
    if (efeito && dialogo.open && conteudo.querySelector(".arena-batalha")?.dataset.campo === String(this.estado.batalhaAtual.campoId)
        && conteudo.querySelector(".confronto-batalha")) return this.apresentarMagiaDeArea(efeito, entrada);
    if (this.estado.batalhaAtual?.aura) return this.escolherBrilhantismo(this.estado.batalhaAtual.aura);
    const tinhaFoco = conteudo.contains(document.activeElement);
    const etapaAnterior = conteudo.querySelector(".trilho-ataques")?.dataset.etapa;
    const batalha = this.estado.batalhaAtual;
    titulo.classList.toggle("somente-leitor", Boolean(batalha));
    if (batalha) {
      titulo.textContent = "Batalha";
      const mapaAnterior = conteudo.querySelector(".arena-batalha");
      const alturaAnterior = mapaAnterior?.querySelector(".vista-combate")?.offsetHeight;
      const expirados = this.efeitosEncerrados(batalha);
      conteudo.innerHTML = this.painelBatalha(batalha, curaAtiva);
      if (this.pilhagemEmCurso) {
        const controles = conteudo.querySelectorAll(".arena-batalha, .confronto-batalha, .batalha-acoes");
        controles.forEach(el => { el.inert = true; });
        this.pilhagemEmCurso.then(() => controles.forEach(el => { el.inert = false; }));
      }
      if (this.defesaEmCurso) {
        const arena = conteudo.querySelector(".arena-batalha");
        if (arena) {
          arena.inert = true;
          this.defesaEmCurso.then(() => { arena.inert = false; });
        }
      }
      const mesmoCampo = dialogo.open && mapaAnterior?.dataset.campo === String(batalha.campoId);
      this.configurarMapaDeCombate(alturaAnterior, mesmoCampo && mapaAnterior.querySelector(".mapa-batalha"));
      this.dissiparEfeitos(expirados);
      for (const ficha of batalha.temporarias || []) {
        if (!ficha.invocador || this.invocacoesVistas?.has(ficha)) continue;
        const token = conteudo.querySelector(`.arena-batalha ${seletorFichaDeCombate(ficha.id)}`);
        if (!token) continue;
        this.invocacoesVistas ??= new WeakSet();
        this.invocacoesVistas.add(ficha);
        token.classList.add("surgindo-no-mapa", "inv-" + arteInvocacao[ficha.nome]);
      }
      if (efeito) return this.apresentarMagiaDeArea(efeito, entrada);
      conteudo.querySelector(".cartas-reveladas-batalha").appendChild(sorteio);
      if (dialogo.open && mapaAnterior?.dataset.campo === String(batalha.campoId)) {
        this.animarBaixasDaBatalha(mapaAnterior, batalha.registroDeBaixas.slice(Number(mapaAnterior.dataset.baixasRegistradas)));
      }
      const trilho = conteudo.querySelector(".trilho-ataques");
      if (trilho && etapaAnterior !== undefined && trilho.dataset.etapa !== etapaAnterior &&
          !TD.animacoesReduzidas) {
        const total = TD.Combate.ordemDosAtaques.length;
        const passos = (Number(trilho.dataset.etapa) - Number(etapaAnterior) + total) % total;
        trilho.animate([
          { transform: `translateX(calc(var(--centro-ataque) + ${passos} * var(--passo-ataque)))` },
          { transform: "translateX(var(--centro-ataque))" }
        ], { duration: 280, easing: "ease-out" });
      }
    } else {
      sorteio.replaceChildren();
      const operarios = this.estado.operariosIndefesos();
      const fortes = this.estado.fortesIndefesos();
      conteudo.innerHTML = this.painelRetirada(operarios, fortes, titulo);
    }
    const abrindo = !dialogo.open;
    if (abrindo) dialogo.showModal();
    this.mostrarAcaoAdversaria();
    const resultado = conteudo.querySelector(".resultado-sobreposto");
    if (resultado) {
      resultado.addEventListener("cancel", evento => evento.preventDefault());
      const revisao = conteudo.querySelector(".batalha-acoes") || conteudo.querySelector(".confronto-batalha");
      revisao.scrollIntoView({ block: "nearest", behavior: "instant" });
      TD.relogio.agendar(async () => {
        if (this.pilhagemEmCurso) await this.pilhagemEmCurso;
        if (!resultado.isConnected || !dialogo.open || this.estado.batalhaAtual !== batalha) return;
        resultado.showModal();
        this.apresentarRecompensaDaBatalha(batalha, resultado);
      }, 2400);
      return;
    }
    if (abrindo || tinhaFoco || document.activeElement?.matches(".tropa-consulta")) {
      const acao = conteudo.querySelector(".tropa-baixa, .tropa-alvo-carta, .alvo-faccao-carta") ||
        conteudo.querySelector(".batalha-dado-botao, .avancar-etapa, .batalha-controle button:not(:disabled)") ||
        conteudo.querySelector("button:not(:disabled)");
      acao?.focus({ preventScroll: true });
    }
  }

  animarBaixasDaBatalha(arenaAnterior, baixas) {
    if (TD.animacoesReduzidas) return;
    const mapa = this.combate.conteudo.querySelector(".mapa-batalha");
    if (!mapa) return;
    const atingidas = new Set();
    const impacto = (ficha, fatal) => {
      const centro = ficha.querySelector(":scope > circle");
      if (!centro || atingidas.has(ficha)) return;
      atingidas.add(ficha);
      const brilho = document.createElementNS(mapa.namespaceURI, "g");
      brilho.setAttribute("transform", `translate(${centro.cx.baseVal.value} ${centro.cy.baseVal.value})`);
      brilho.setAttribute("aria-hidden", "true");
      brilho.setAttribute("pointer-events", "none");
      brilho.classList.add(fatal ? "impacto-baixa" : "impacto-ferimento");
      brilho.innerHTML = `<g fill="none" stroke="${fatal ? "#ff713c" : "#ffbc54"}">
        <circle r="7" stroke-width="1.2"/>
        <path d="M-9 0h-4M9 0h4M0 -9v-4M0 9v4M-6 -6l-2 -2M6 6l2 2M6 -6l2 -2M-6 6l-2 2" stroke="#fff4cf" stroke-linecap="round"/>
      </g>`;
      mapa.append(brilho);
      brilho.firstElementChild.animate([
        { transform: "scale(.42)", opacity: 0 },
        { transform: "scale(.85)", opacity: 1, offset: .25 },
        { transform: "scale(1.3)", opacity: 0 }
      ], { duration: 360, easing: "ease-out" }).finished.catch(() => {}).then(() => brilho.remove());
    };
    for (const ficha of mapa.querySelectorAll("[data-ferimentos]")) {
      const anterior = arenaAnterior.querySelector(seletorFichaDeCombate(ficha.dataset.unidade));
      if (!anterior || anterior.classList.contains("atingida-magia") ||
          !(Number(ficha.dataset.ferimentos) > Number(anterior.dataset.ferimentos))) continue;
      impacto(ficha, false);
      ficha.animate([
        { translate: "0 0", filter: "none" },
        { translate: "-2px 0", filter: "brightness(1.7) drop-shadow(0 0 2px #ff4724)" },
        { translate: "1px 0", filter: "brightness(1.2)" },
        { translate: "0 0", filter: "none" }
      ], { duration: 310 });
    }
    for (const { unidade } of baixas) {
      const ficha = arenaAnterior.querySelector(`${seletorFichaDeCombate(unidade.id)}:not(.baixa-magia)`);
      const miniatura = ficha?.querySelector("use");
      if (!miniatura) continue;
      impacto(ficha, true);
      const copia = miniatura.cloneNode(true);
      copia.classList.add("miniatura-baixa-batalha");
      copia.setAttribute("aria-hidden", "true");
      mapa.appendChild(copia);
      copia.animate([{ opacity: 1, filter: "none" },
        { opacity: 1, filter: "brightness(2)", transform: "translateY(-1px)", offset: .2 },
        { opacity: 0, filter: "grayscale(1)", transform: "translateY(7px) rotate(32deg) scale(.55)" }], { duration: 480, easing: "ease-out" })
        .finished.catch(() => {}).then(() => copia.remove());
    }
  }

  posicionarInstrucaoCampoBatalha() {
    const { tabuleiro, instrucaoCampoBatalha: aviso } = this.el;
    if (aviso.hidden) return;
    const campos = [...tabuleiro.querySelectorAll('.territorio[data-recorte-combate="campo"] > polygon')]
      .map(hexagono => hexagono.getBoundingClientRect());
    if (!campos.length) return;
    const area = tabuleiro.parentElement;
    const borda = area.getBoundingClientRect();
    const topo = Math.min(...campos.map(campo => campo.top));
    const base = Math.max(...campos.map(campo => campo.bottom));
    const esquerda = Math.min(...campos.map(campo => campo.left));
    const direita = Math.max(...campos.map(campo => campo.right));
    const vizinhos = [...tabuleiro.querySelectorAll('.territorio[data-recorte-combate="vizinho"] > polygon')];
    const topoDoRecorte = Math.min(topo, ...vizinhos.map(hexagono => hexagono.getBoundingClientRect().top));
    const margem = 10;
    const limiteY = area.clientHeight - aviso.offsetHeight - margem;
    const alturaDoAviso = aviso.offsetHeight;
    const acima = topo - borda.top - alturaDoAviso;
    const abaixo = base - borda.top;
    const posicoes = [
      Math.min(acima - 30, topoDoRecorte - borda.top - alturaDoAviso - margem),
      acima - 30,
      acima - margem,
      abaixo + 30,
      abaixo + margem
    ];
    const y = posicoes.find(posicao => posicao >= margem && posicao <= limiteY) ?? margem;
    const recuo = aviso.offsetWidth / 2 + margem;
    const centro = (esquerda + direita) / 2 - borda.left;
    const x = Math.max(recuo, Math.min(area.clientWidth - recuo, centro));
    aviso.style.left = `${x + area.scrollLeft}px`;
    aviso.style.top = `${y + area.scrollTop}px`;
  }

  selecionarBaixa(ficha) {
    const vista = ficha.closest(".vista-combate");
    const { baixas, vezDaBaixa } = this.estado.batalhaAtual;
    const total = baixas.get(vezDaBaixa);
    const confirmar = vista.querySelector(".confirmar-baixa");
    const alvos = this.estado.alvosDaBaixa(vezDaBaixa);
    const heroi = alvos.find(u => u.heroi);
    const fichas = [...vista.querySelectorAll(".tropa-baixa")];
    const quantidade = f => Number(f.dataset.perdas || 0);
    const soma = () => fichas.reduce((n, f) => n + quantidade(f), 0);
    const limite = ficha.dataset.id === heroi?.id ? heroi.vida - heroi.ferimentos : 1;
    const atual = quantidade(ficha);
    if (!atual && soma() === total) return;
    const perdas = atual === limite || soma() === total ? 0 : atual + 1;
    ficha.dataset.perdas = perdas;
    ficha.setAttribute("aria-pressed", String(perdas > 0));
    ficha.querySelector(".marca-baixa").textContent = perdas > 1 ? perdas : "✓";
    confirmar.textContent = `Confirmar ${total === 1 ? "baixa" : "baixas"} ${soma()}/${total}`;
    confirmar.disabled = soma() !== total;
    vista.querySelector(".vida-baixa")?.remove();
    const alvoHeroi = fichas.find(f => f.dataset.id === heroi?.id);
    if (alvoHeroi && quantidade(alvoHeroi)) this.mostrarVidaNaBaixa(confirmar, heroi, quantidade(alvoHeroi));
  }

  mostrarVidaNaBaixa(confirmar, heroi, perdas) {
    const vida = Math.max(0, heroi.vida - heroi.ferimentos);
    const previa = document.createElement("span");
    previa.className = "vida-baixa";
    previa.setAttribute("role", "img");
    const aviso = vida === perdas ? "Morte." : `Perde ${perdas} de vida.`;
    previa.setAttribute("aria-label", `Vida ${vida}/${heroi.vida}. ${aviso}`);
    previa.textContent = "❤️".repeat(vida - perdas);
    const perda = document.createElement("span");
    perda.className = "vida-perdida";
    perda.textContent = "❤️".repeat(perdas);
    previa.append(perda);
    const ferimentos = document.createElement("span");
    ferimentos.className = "vida-ferida";
    ferimentos.textContent = "❤️".repeat(heroi.vida - vida);
    previa.append(ferimentos);
    confirmar.before(previa);
  }

  configurarMapaDeCombate(alturaAnterior, anterior) {
    const vista = this.combate.conteudo.querySelector(".vista-combate");
    const mapa = vista.querySelector(".mapa-batalha");
    const area = vista.querySelector(".janela-combate");
    const celular = matchMedia("(max-width: 760px)");
    const baixa = mapa.querySelector(".tropa-baixa");
    if (this.combate.conteudo.querySelector(".explicacao-alvo")) {
      for (const carta of this.combate.conteudo.querySelectorAll(".cartas-nas-laterais .carta-vertical-jogavel"))
        carta.setAttribute("aria-pressed", String(carta.dataset.nomeCarta === this.cartaDeBatalhaAberta));
      const nome = this.cartaDeBatalhaAberta;
      this.prepararCartaDeCombate(nome);
    } else if (baixa || mapa.querySelector(".tropa-alvo-carta")) {
      vista.classList.add("escolhendo-tropa", "mapa-ampliado");
      if (baixa) {
        const confirmar = vista.querySelector(".confirmar-baixa");
        const { vezDaBaixa, baixas } = this.estado.batalhaAtual;
        const total = baixas.get(vezDaBaixa);
        confirmar.textContent = `Confirmar ${total === 1 ? "baixa" : "baixas"} 0/${total}`;
        confirmar.hidden = false;
        confirmar.onclick = async () => {
          if (confirmar.disabled || vista.inert) return;
          // Resolva invocações antes da possível morte do invocador.
          const ids = this.estado.alvosDaBaixa(vezDaBaixa)
            .sort((a, b) => Number(!!a.heroi) - Number(!!b.heroi))
            .flatMap(u => {
              const ficha = [...mapa.querySelectorAll(".tropa-baixa")].find(f => f.dataset.id === u.id);
              return Array(Number(ficha?.dataset.perdas || 0)).fill(u.id);
            });
          const coracao = vista.querySelector(".vida-perdida");
          if (coracao) {
            vista.inert = true;
            const reduzido = TD.animacoesReduzidas;
            coracao.classList.add("vida-ferida");
            await new Promise(resolve => TD.relogio.agendar(resolve, reduzido ? 180 : 520));
            vista.inert = false;
            if (!vista.isConnected) return;
          }
          this.estado.confirmarBaixas(ids);
        };
      }
      if (celular.matches) this.combate.dialogo.scrollTop = 0;
    }
    if (celular.matches && alturaAnterior && !TD.animacoesReduzidas) {
      const altura = vista.offsetHeight;
      if (altura !== alturaAnterior) vista.animate([{height: alturaAnterior + "px"}, {height: altura + "px"}],
        {duration: 220, easing: "ease-out"});
    }
    const dedos = new Map();
    let zoom = 1, x = 0, y = 0, arrastou = false;
    const limitar = (v, limite) => Math.max(-limite, Math.min(limite, v));
    const ajustar = (escala, dx = 0, dy = 0, cx = 0, cy = 0) => {
      const nova = Math.max(1, Math.min(3, escala));
      x = limitar(cx + (x - cx) * nova / zoom + dx, area.clientWidth * (nova - 1) / 2);
      y = limitar(cy + (y - cy) * nova / zoom + dy, area.clientHeight * (nova - 1) / 2);
      zoom = nova;
      mapa.style.setProperty("--vista", `translate(${x}px,${y}px) scale(${zoom})`);
    };
    this.enquadrarMapaDeCombate(mapa, anterior);
    const gesto = () => {
      const [a, b = a] = dedos.values();
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
        distancia: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) };
    };
    area.onpointerdown = e => {
      if (!celular.matches || dedos.size >= 2) return;
      arrastou = dedos.size > 0;
      dedos.set(e.pointerId, e);
    };
    area.onpointermove = e => {
      if (!dedos.has(e.pointerId)) return;
      const antes = gesto();
      if (!arrastou && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < 7) return;
      arrastou = true;
      area.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, e);
      const depois = gesto(), rect = area.getBoundingClientRect();
      ajustar(zoom * depois.distancia / antes.distancia, depois.x - antes.x, depois.y - antes.y,
        antes.x - rect.left - rect.width / 2, antes.y - rect.top - rect.height / 2);
    };
    area.onpointerup = area.onpointercancel = e => dedos.delete(e.pointerId);
    area.addEventListener("click", e => {
      if (!celular.matches) return;
      if (arrastou && e.detail) {
        e.stopPropagation();
        return;
      }
      if (mapa.classList.contains("destino-vento") || e.target.closest("[data-unidade]")) return;
      // O toque redistribui o espaço. Só a pinça aproxima o conteúdo do SVG.
      if (zoom > 1) {
        ajustar(1);
        return;
      }
      vista.classList.toggle("mapa-ampliado");
    }, true);
  }

  enquadrarMapaDeCombate(mapa, anterior) {
    const base = mapa.getAttribute("viewBox").split(" ").map(Number);
    const camera = anterior && anterior.cameraCombate;
    const anteriorValida = camera && camera.base.every((n,i) => n === base[i]);
    const alvos = this.combate.conteudo.querySelector(".previa-cura") ? [] :
      [...mapa.querySelectorAll(".tropa-alvo-carta > circle")];
    const escolhendo = !!this.combate.conteudo.querySelector(".explicacao-alvo") || alvos.length > 0;
    let destino = base;
    if (alvos.length) {
      const xs = alvos.map(c => c.cx.baseVal.value), ys = alvos.map(c => c.cy.baseVal.value);
      const x = Math.min(...xs), y = Math.min(...ys), dx = Math.max(...xs)-x, dy = Math.max(...ys)-y;
      const zoom = this.combate.conteudo.querySelector(".cura-defensiva") ? 2.1 : 1.85;
      const escala = Math.max(1/zoom, (dx+32)/base[2], (dy+32)/base[3]);
      const w = base[2]*escala, h = base[3]*escala;
      destino = [x+(dx-w)/2, y+(dy-h)/2, w, h];
    }
    // Conserve o enquadramento entre cartas enquanto todos os alvos couberem.
    if (escolhendo && !mapa.querySelector(".alvo-territorio") && anteriorValida && camera.escolhendo && camera.destino !== camera.base) {
      const [x,y,w,h] = camera.destino;
      if (alvos.every(c => c.cx.baseVal.value >= x+12 && c.cx.baseVal.value <= x+w-12 &&
          c.cy.baseVal.value >= y+12 && c.cy.baseVal.value <= y+h-12)) destino = camera.destino;
    }
    const inicio = anteriorValida ? camera.atual : base;
    const estado = mapa.cameraCombate = { base, destino, escolhendo, atual: inicio };
    const aplicar = quadro => {
      estado.atual = quadro;
      mapa.setAttribute("viewBox", quadro.join(" "));
    };
    if (inicio.every((n,i) => n === destino[i]) || TD.animacoesReduzidas)
      return aplicar(destino);
    aplicar(inicio);
    const partida = TD.relogio.agora();
    const animar = agora => {
      if (!mapa.isConnected) return;
      const t = Math.max(0, (agora-partida)/360);
      if (t >= 1) return aplicar(destino);
      const progresso = t*t*(3-2*t);
      aplicar(inicio.map((n,i) => n+(destino[i]-n)*progresso));
      TD.relogio.quadro(animar);
    };
    TD.relogio.quadro(animar);
  }

  mapaDaBatalha(batalha, participantes, alvosDaCarta, destinos = [], agrupar = true) {
    const tabuleiro = this.estado.tabuleiro;
    const campo = tabuleiro.obter(batalha.campoId);
    const locais = [campo, ...tabuleiro.vizinhos(campo)];
    for (const { territorio } of destinos) {
      if (!locais.some(t => t.id === territorio.id)) locais.push(territorio);
    }
    const raio = 32;
    const vertical = window.matchMedia(this.config.tabuleiro.consultaVertical).matches;
    const orientar = p => vertical ? { x: p.y, y: -p.x } : p;
    const tiles = locais.map(territorio => {
      const centro = TD.Hex.axialParaPixel(territorio.q, territorio.r, raio);
      const pontos = TD.Hex.vertices(centro.x, centro.y, raio).map(orientar);
      return { territorio, centro: orientar(centro), pontos };
    });
    const pontos = tiles.flatMap(tile => tile.pontos);
    const xs = pontos.map(p => p.x), ys = pontos.map(p => p.y);
    const esquerda = Math.min(...xs) - 5, topo = Math.min(...ys) - 5;
    const largura = Math.max(...xs) - esquerda + 5, altura = Math.max(...ys) - topo + 5;
    const hexagonos = tiles.map(({ territorio, centro, pontos: vertices }) => {
      const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, centro, raio, vertical);
      const polygon = `<polygon points="${vertices.map(p => `${p.x},${p.y}`).join(" ")}" fill="transparent"/>`;
      const tropas = participantes.filter(u => u.territorioId === territorio.id);
      const nome = this.nomeDoCampo(territorio.id);
      const classe = territorio.id === batalha.campoId ? "hex-campo" : tropas.length ? "hex-flanco" : "hex-contexto";
      return `<g class="${classe}" data-territorio="${territorio.id}"><title>${nome}</title>${arte.outerHTML}
        ${polygon}${this.tropasDoCampo(tropas, centro, batalha, alvosDaCarta, agrupar)}</g>`;
    });
    return `<svg class="mapa-campos mapa-batalha" viewBox="${esquerda} ${topo} ${largura} ${altura}" role="group"
      aria-label="Campo de batalha e flancos">${hexagonos.join("")}</svg>`;
  }

  iconeDaTropa(unidade, jogador, nivel, transformada = false) {
    if (transformada) return "ic-ovelha";
    if (unidade.armado) return TD.iconeDaMiniatura("operario", null, jogador.faccao);
    return TD.iconeDaMiniatura(unidade.tipo, nivel, jogador.faccao);
  }

  tropasDoCampo(tropas, centro, batalha, alvosDaCarta, agrupar = true) {
    const jogadorDaBaixa = this.estado.jogadores.find(j => j.id === batalha.vezDaBaixa);
    const alvos = jogadorDaBaixa?.ehHumano && !batalha.cartas.janela ? new Set(this.estado.alvosDaBaixa(jogadorDaBaixa.id)) : new Set();
    return [batalha.atacantes, batalha.defensores].map((ids, lado) => {
      const ladoAtual = tropas.filter(u => ids.includes(u.jogadorId));
      const pilhas = new Map();
      const grupos = new Map();
      const compactar = agrupar && ladoAtual.length >= 6 && !batalha.escolhaHabilidade &&
        !ladoAtual.some(u => alvos.has(u) || alvosDaCarta.includes(u));
      const unidades = ladoAtual.filter(u => {
        const c = batalha.cartas;
        if (!compactar || !u.jogadorId || u.heroi || u.armado || u.ferimentos ||
            c.bloqueadas.has(u.id) || c.silenciadas?.has(u.id) || c.escudos?.has(u.id) || c.ciclones?.has(u.id) || c.banidas?.has(u.id)) return true;
        const chave = JSON.stringify([u.jogadorId, u.tipo, u.nome, u.invocador, u.nivel, u.forca, u.dados, u.vida]);
        if (!grupos.has(chave)) {
          grupos.set(chave, u);
          pilhas.set(u, [u.id]);
          return true;
        }
        pilhas.get(grupos.get(chave)).push(u.id);
        return false;
      })
        .flatMap(u => u.jogadorId === 0 ? Array(u.dados).fill(u) : [u]);
      // Cada exército ocupa sua metade, com as filas maiores perto do centro.
      const total = unidades.length;
      const colunas = total <= 4 ? total : Math.ceil(Math.sqrt(total * 1.5));
      const linhas = total ? Math.ceil(total / colunas) : 1;
      const passo = total <= 3 ? 15 : total === 4 ? 12 : Math.min(37 / colunas, 20 / linhas);
      const escala = passo / 15;
      return unidades.map((unidade, indice) => {
        const id = unidade.jogadorId;
        const jogador = this.estado.jogadores.find(j => j.id === id);
        const linha = Math.floor(indice / colunas);
        const naFila = Math.min(colunas, total - linha * colunas);
        const x = centro.x + (indice % colunas - (naFila - 1) / 2) * passo;
        const y = centro.y + (lado ? 1 : -1) * (total <= 3 ? 10 : 1 + (linha + .5) * passo);
        // O grupo externo mantém a escala durante a animação de invocação.
        const ajustar = html => escala === 1 ? html :
          `<g transform="translate(${x} ${y}) scale(${escala}) translate(${-x} ${-y})">${html}</g>`;
        // Nas criaturas, Polimorfo ocupa as primeiras fichas e Ciclone as últimas.
        const suspensa = !batalha.encerrada && (id === 0
          ? indice - unidades.indexOf(unidade) >= unidade.dados - (batalha.cartas.ciclones?.get(unidade.id) || 0)
          : batalha.cartas.ciclones?.has(unidade.id));
        const baixa = !suspensa && alvos.has(unidade);
        const alvoDeCarta = alvosDaCarta.includes(unidade) && !(suspensa && id === 0);
        const transformada = !batalha.encerrada && (id === 0 ? indice - unidades.indexOf(unidade) < (batalha.cartas.transformadasPorCriatura.get(unidade.id) || 0) : batalha.cartas.bloqueadas.has(unidade.id));
        const { nivel } = this.estado.perfilUnidade(unidade.tipo, id);
        const hex = !batalha.encerrada && batalha.cartas.silenciadas?.get(unidade.id) === "Hex";
        const pendente = hex && this.hexPendentes?.get(unidade.id)?.batalha === batalha;
        const sapo = hex && !pendente;
        const protecao = !batalha.encerrada && (batalha.cartas.escudos?.has(unidade.id) ? "Escudo Divino"
          : suspensa ? "Ciclone" : batalha.cartas.banidas?.has(unidade.id) ? "Banimento" : "");
        const dadosFicha = (protecao ? `data-magia-ativa="${protecao}" ` : "") + `data-unidade="${unidade.id}"` +
          (unidade.heroi ? ` data-ferimentos="${unidade.ferimentos || 0}"` : "") + (pendente ? ` data-hex-pendente="${unidade.id}"` : "");
        const icone = sapo ? "ic-sapo" : unidade.invocador && !transformada ? `ic-inv-${arteInvocacao[unidade.nome]}`
          : unidade.metamorfose ? "ic-metamorfose" : unidade.avatar ? "ic-avatar" : unidade.heroi ? TD.iconeDaMiniatura("heroi", unidade.nivel) : id === 0 || transformada ? "ic-ovelha"
          : TD.iconeDaMiniatura(unidade.armado ? "operario" : unidade.tipo, nivel);
        const alternavel = id !== 0 && !sapo && !transformada && !unidade.invocador && !unidade.avatar && !unidade.metamorfose;
        const figura = alternavel ? TD.figuraEmCampo(this.estado, unidade, jogador, nivel, "#" + icone) : null;
        const estilos = figura ? `data-icone-campo="#${icone}" data-figura-campo="${figura}"` : "";
        const aguardaForma = (unidade.avatar || unidade.metamorfose) && !sapo &&
          this.formasPendentes?.get(unidade.id)?.batalha === batalha;
        const efeito = (!pendente && !batalha.encerrada && batalha.cartas.silenciadas?.get(unidade.id)) || (transformada ? "Polimorfo" : unidade.armado ? "Apelo às Armas" : "");
        const descricao = protecao ? " · " + protecao : transformada ? " · Polimorfo, em forma de ovelha" : efeito ? ` · ${efeito}` : "";
        const pilha = pilhas.get(unidade);
        const quantidade = pilha?.length > 1 ? pilha.length : 0;
        const nome = `${quantidade ? quantidade + " × " : ""}${this.estado.rotuloDaTropa(unidade, nivel)} · ${this.nomeDoJogador(id)}${descricao}`;
        const atributos = alvoDeCarta
          ? `class="tropa-alvo-carta" role="button" tabindex="0" data-combate="alvo-carta" data-id="${unidade.id}" aria-label="Escolher ${nome}"`
          : baixa
            ? `class="tropa-baixa" aria-pressed="false" role="button" tabindex="0" data-combate="baixa" data-id="${unidade.id}" aria-label="Remover ${nome}"`
          : `class="tropa-consulta" role="button" tabindex="0" aria-label="Consultar ${nome}" aria-controls="mini-cartao-batalha" aria-expanded="false"`;
        const realce = batalha.baixaIndicada === unidade
          ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#ff7863" stroke-width="1.4" pointer-events="none" aria-hidden="true"/>`
          : batalha.escolhaHabilidade?.tropas?.[0] === unidade
          ? `<circle class="driade-atual" cx="${x}" cy="${y}" r="9" aria-hidden="true"/>` : "";
        const raizes = efeito === "Raízes Enredantes" ? `<path class="marca-raizes" transform="translate(${x} ${y})"
          pathLength="1" d="M0 8Q-10 4 -6 -4M-5 5Q2 0 7 1M1 8Q10 5 6 -6M5 4Q-1 1 -6 0" aria-hidden="true"/>` : "";
        const sono = efeito === "Sono" ? `<text class="marca-sono" x="${x + 2}" y="${y - 2}" text-anchor="middle" aria-hidden="true">Zzz</text>` : "";
        if (id === 0 && !transformada && !sapo) {
          const raio = id === 0 && unidades.length > 1 ? 7.5 : 10;
          return ajustar(`<g ${atributos} ${dadosFicha}><circle cx="${x}" cy="${y}" r="${raio}"/>
            ${TD.fichaCriatura(unidade, x, y, raio * .9).outerHTML}${sono}${raizes}</g>`);
        }
        const contador = quantidade ? `<g transform="translate(${x + 3.5} ${y + 3.5})" pointer-events="none" aria-hidden="true">
          <rect x="-4" y="-3.8" width="8" height="7.6" rx="3.4" fill="#121722" stroke="#ffda84" stroke-width=".6"/>
          <text text-anchor="middle" y="1.9" fill="white" font-weight="bold" font-size="${quantidade > 9 ? 5 : 5.6}">${quantidade}</text></g>` : "";
        return ajustar(`<g ${atributos} ${dadosFicha} ${quantidade ? `data-pilha="${pilha.join(" ")}"` : ""}><title>${nome}</title>
          <circle cx="${x}" cy="${y}" r="${baixa || alvoDeCarta ? 8.5 : 7.5}"/>
          <use ${estilos} href="${aguardaForma ? "#" + TD.iconeDaMiniatura("heroi", unidade.nivel) : TD.usarFiguras && figura ? figura : "#" + icone}" ${aguardaForma ? `data-nova-forma="#${icone}"` : ""}
            x="${x - 7.5}" y="${y - 7.5}" width="15" height="15" color="${jogador?.cor || "#b5ca75"}"
            ${efeito ? `data-efeito-carta="${efeito}"` : ""}/>
          ${sono}${raizes}${realce}${contador}
          ${baixa ? `<text class="marca-baixa" x="${x}" y="${y + 4}" text-anchor="middle" aria-hidden="true"></text>` : ""}</g>`);
      }).join("");
    }).join("");
  }

  nomeDoCampo(id) {
    const locais = this.estado.marcha?.locais;
    if (locais && id) {
      if (id === locais.A) return "Cripta de Infantaria";
      if (id === locais.B) return "Cripta de Ataque à Distância";
      if (id === locais.C) return "Cripta de Tropas Voadoras";
      if (id === locais.D || id === locais.E) return "Templo de Evolução";
    }
    const territorio = this.estado.tabuleiro.obter(id);
    return this.estado.tabuleiro.cidades.get(territorio.cidade)?.nome ||
      TD.aparenciaDoTerritorio(this.estado, territorio).curto;
  }

  painelRetirada(operarios, fortes, titulo) {
    const retirados = new Set([...operarios, ...fortes]);
    const locais = new Set([...retirados].map(o => o.territorioId));
    const hexagonos = [...locais].map(id => this.hexagonoDaRetirada(id, retirados));
    const necromantes = operarios.filter(o => o.necromante).length;
    let nome = "Operários indefesos";
    let descricao = "Os operários marcados serão retirados.";
    let acao = "Retirar operários e continuar";
    if (necromantes && necromantes === retirados.size) {
      const unico = necromantes === 1;
      nome = unico ? "Necromante indefeso" : "Necromantes indefesos";
      descricao = unico ? "O necromante marcado será eliminado." : "Os necromantes marcados serão eliminados.";
      acao = unico ? "Eliminar necromante e continuar" : "Eliminar necromantes e continuar";
    } else if (fortes.length || necromantes) {
      nome = necromantes ? "Confirmar baixas" : operarios.length ? "Operários e fortes indefesos" : "Fortes indefesos";
      descricao = "As fichas marcadas serão retiradas.";
      acao = "Confirmar baixas e continuar";
    }
    if (titulo) titulo.textContent = nome;
    return `<div class="campos-retirada">${hexagonos.join("")}</div>
      <p class="retirada-status" role="status" data-retirada-status>${descricao}</p>
      <button type="button" class="btn-avancar" data-combate="retirar">${acao}</button>`;
  }

  hexagonoDaRetirada(id, retirados) {
    const territorio = this.estado.tabuleiro.obter(id);
    const nome = this.nomeDoCampo(id);
    const raio = 59;
    const vertices = TD.Hex.vertices(0, 0, raio).map(({ x, y }) => `${x},${y}`).join(" ");
    const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, { x: 0, y: 0 }, raio, false);
    const operarios = this.estado.operariosNoTabuleiro.filter(o => o.territorioId === id);
    const unidades = this.estado.unidadesDeCombate.filter(u => u.territorioId === id);
    const fortes = this.estado.fortes.filter(f => f.territorioId === id);
    const linhas = pecas => Math.ceil(pecas.length / 3);
    const totalLinhas = linhas(unidades) + linhas(fortes) + linhas(operarios);
    const passo = Math.min(27, 82 / Math.max(1, totalLinhas - 1));
    const inicio = -(totalLinhas - 1) * passo / 2;
    const fichas = (pecas, topo, iconeFicha, tipo) => pecas.map((peca, i) => {
      const jogador = this.estado.jogadores.find(j => j.id === peca.jogadorId);
      const faccao = this._faccao(jogador.faccao)?.nome || jogador.nome;
      const baixa = retirados.has(peca);
      const nivel = peca.heroi ? peca.nivel : peca.tipo ? this.estado.perfilUnidade(peca.tipo, peca.jogadorId).nivel : null;
      const iconePeca = peca.necromante ? "retrato-necromante" : peca.heroi ? TD.iconeDaMiniatura("heroi", nivel)
        : peca.tipo ? this.iconeDaTropa(peca, jogador, nivel) : iconeFicha;
      const nomePeca = peca.necromante ? "Necromante " + peca.numero : peca.tipo ? this.estado.rotuloDaTropa(peca, nivel) : `${tipo}${peca.numero ? ` ${peca.numero}` : ""}`;
      const rotulo = `${nomePeca} · ${faccao}${baixa ? (peca.necromante ? " · será eliminado" : " · será retirado") : ""}`;
      const coluna = i % 3;
      const linha = Math.floor(i / 3);
      const pecasNaLinha = Math.min(3, pecas.length - linha * 3);
      const x = (coluna - (pecasNaLinha - 1) / 2) * 27;
      const y = topo + linha * passo;
      const marcador = baixa ? `<circle class="anel-retirada" r="13.5"/>
        <g class="marca-retirada" transform="translate(8 -8)">
          <circle r="6.5"/><path d="M-2.5 -2.5 2.5 2.5 M2.5 -2.5 -2.5 2.5"/>
        </g>` : "";
      return `<g transform="translate(${x} ${y}) scale(${passo / 27})" role="img" aria-label="${rotulo}">
        <title>${rotulo}</title>
        <g${baixa ? ' class="ficha-retirada"' : ""} aria-hidden="true">
          <use href="#${iconePeca}" x="-12" y="-12" width="24" height="24" color="${jogador.cor}"/>
          ${marcador}
        </g>
      </g>`;
    }).join("");
    return `<figure class="campo-retirada">
      <svg viewBox="-58 -64 116 128" role="group" aria-label="${nome} · ${id}">
        ${arte.outerHTML}
        <polygon points="${vertices}" fill="transparent" aria-hidden="true"/>
        ${fichas(unidades, inicio)}
        ${fichas(fortes, inicio + linhas(unidades) * passo, "ic-forte", "Forte")}
        ${fichas(operarios, inicio + (linhas(unidades) + linhas(fortes)) * passo, "ic-operario", "Operário")}
      </svg>
      <figcaption>${nome}</figcaption>
    </figure>`;
  }

  async animarRetirada(botao) {
    if (!botao || botao.disabled) return;
    botao.disabled = true;
    const { conteudo } = this.combate;
    const fichas = [...conteudo.querySelectorAll(".ficha-retirada")];
    conteudo.querySelector("[data-retirada-status]").textContent = "Aplicando as baixas.";
    for (const ficha of fichas) ficha.classList.add("retirando");
    const animar = !TD.animacoesReduzidas &&
      fichas.every(ficha => typeof ficha.animate === "function");
    if (animar) {
      await Promise.allSettled(fichas.map(async (ficha, i) => ficha.animate([
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1.12)", opacity: 1, offset: .26 },
        { transform: "translateY(6px) rotate(-12deg) scale(.65)", opacity: 0 }
      ], { duration: 520, delay: Math.min(i, 5) * 65, easing: "ease-in-out", fill: "forwards" }).finished));
    } else {
      await new Promise(concluir => TD.relogio.agendar(concluir, 380));
    }
    this.estado.confirmarRetiradaOperarios();
  }

  painelBatalha(batalha, curaAtiva) {
    const participantes = this.estado.participantesDaBatalha();
    const etapa = batalha.tipoAtaque || this.estado.proximoAtaque().tipo;
    const { janela } = batalha.cartas;
    const { pendente } = batalha.cartas;
    const minhaResposta = pendente && pendente.responde === this.jogadorHumano.id;
    const devorarPendente = minhaResposta && pendente.nome === "Devorar";
    const reagir = minhaResposta && !devorarPendente;
    const cartaSelecionada = this.cartaDeBatalhaAberta &&
      this.opcaoParaConsulta(batalha.cartas, this.jogadorHumano.id, this.cartaDeBatalhaAberta);
    const nomeAlvo = cartaSelecionada?.nome;
    const perfilCarta = perfilCartaCombate(cartaSelecionada);
    const indicada = nomeAlvo === "Mira Certeira" && batalha.baixaIndicada;
    const explicacao = indicada ? `Baixa indicada pelo adversário · ${this.estado.rotuloDaTropa(indicada)}. Escolha outra unidade para receber a baixa.` :
      cartaSelecionada?.natureza ? "2 entes por floresta não esgotada. Corpo a corpo · Força 2." :
      cartaSelecionada?.sombra ? "Marque um inimigo. A cada rodada, 1 ou 2 causa uma baixa." : perfilCarta?.texto;
    const previaCura = perfilCarta?.tipo === "cura" && curaAtiva !== nomeAlvo;
    const alvosDaCarta = ["unidade", "cura", "faccao"].includes(perfilCarta?.tipo)
      ? cartaSelecionada.alvos.map(a => a.unidade ?? a.fichas?.[0] ?? (perfilCarta.tipo === "cura" ? a.jogadorId : a)) : [];
    const instrucao = cartaSelecionada?.antecipada ? "Avançar encerra a escolha atual." : ({
      unidade: "Toque em uma unidade destacada no mapa.",
      casa: "Toque em uma casa destacada.",
      vento: "Escolha uma casa destacada.",
      cura: "Toque em um alvo destacado.",
      faccao: "Toque no brasão destacado.",
      direto: cartaSelecionada?.custo === 0 ? "Invocação gratuita." : cartaSelecionada?.heroi ? "Escolha cartas para pagar." : ""
    })[perfilCarta?.tipo];
    const nomesDasEtapas = { distancia: "À distância", voadora: "Aéreo", infantaria: "Corpo a corpo" };
    const jogadores = this.estado.jogadores.filter(j => batalha.ids.includes(j.id))
      .sort((a, b) => Number(a.ehHumano) - Number(b.ehHumano));
    const guardiao = batalha.criatura && (this.estado.guardioes(batalha.criatura).find(c => c.tipo === etapa) || batalha.criatura);
    const retratoCriatura = guardiao && TD.retratoCriatura(guardiao);
    if (retratoCriatura) jogadores.unshift({ id: 0, nome: retratoCriatura.nome, cor: "#b5ca75" });
    const humanoAtaca = batalha.atacantes.includes(this.jogadorHumano.id);
    const consultaRetrato = u => u ? ` role="button" tabindex="0" data-retrato-id="${u.id}" aria-label="Consultar ${u.nome || this.nomeDoJogador(u.jogadorId)}" aria-controls="mini-cartao-batalha" aria-expanded="false"` : "";
    const lados = jogadores.map((jogador, indice) => {
      const { id, cor } = jogador;
      const nome = this._faccao(jogador.faccao)?.nome || jogador.nome;
      const ataque = batalha.rolando ? null : batalha.ataques.find(a => a.jogadorId === id);
      const usaPeconha = batalha.ordemDaRolagem === "prioridade" && batalha.peconha?.lados.has(id) &&
        participantes.some(u => u.jogadorId === id && u.tipo === "distancia" && batalha.peconha.etapas.get(u.id) === etapa);
      const classeExibida = usaPeconha ? "distancia" : etapa;
      const perfil = id === 0 ? {nivel:1,forca:guardiao.forca} : this.estado.perfilUnidade(classeExibida, id);
      const heroi = participantes.find(u => u.heroi && u.jogadorId === id &&
        (ataque ? ataque.indiceHeroi != null : this.estado.faseDaUnidade(u, batalha.peconha?.rodada ?? batalha.rodada) === etapa));
      const ativos = heroi && !batalha.encerrada ? statusDeCombate.filter(s => !s.soFaixa && s.ativo(batalha.cartas, heroi, this.estado)) : [];
      const retrato = heroi && `<span class="retrato-heroi" role="img" aria-label="${heroi.nome}" title="${heroi.nome}"
          style="${heroi.metamorfose ? estiloMetamorfose : heroi.avatar ? estiloAvatar : `background-position:${TD.Herois.posicaoRetrato(this.estado.herois.get(id))}`}"></span>
        <span class="perfil-unidade-forca">Força<strong>${ataque?.forcaHeroi ?? heroi.forca}</strong></span>`;
      const perfilHeroi = heroi ? `<span class="perfil-heroi-batalha"${ativos.length ? "" : consultaRetrato(heroi)}>
        ${ativos.length ? consultaStatus(ativos[0], "consulta-retrato", retrato) : retrato}
        ${ativos.length ? `<span class="status-retrato">${ativos.map(s => consultaStatus(s, "consulta-status",
          `<span class="bonus-${s.classe}" data-autora="${id}">${iconeDeMagia(s.nome) || "★"}${s.valor || ""}</span>`)).join("")}</span>` : ""}
      </span>` : "";
      const invocada = ataque ? Object.values(ataque.dadosInvocados || {})[0] :
        participantes.find(u => u.invocador && u.jogadorId === id &&
          this.estado.faseDaUnidade(u, batalha.peconha?.rodada ?? batalha.rodada) === etapa);
      const retratoInvocado = arteInvocacao[invocada?.nome];
      const perfilInvocado = invocada ? `<span class="perfil-invocacao-batalha"${consultaRetrato(invocada)}>
        ${retratoInvocado ? `<img src="${retratoDaInvocacao(retratoInvocado)}" alt="${invocada.nome}" title="${invocada.nome}">` : invocada.nome}
        <span class="perfil-unidade-forca">Força<strong>${invocada.forca}</strong></span>
      </span>` : "";
      const tropaExibida = participantes.find(u => !u.heroi && !u.invocador && u.jogadorId === id && u.tipo === classeExibida);
      const temUnidades = Boolean(tropaExibida);
      const apoio = this.estado.habilidadesDeApoio(id, participantes);
      const cura = ataque?.cura ?? apoio.cura;
      const dadoExtra = ataque?.dadoExtra ?? (apoio.sedeDeSangue && (temUnidades || (heroi?.nivel >= 2 && this.estado.herois.get(id) === "tauren")));
      const adversario = batalha.ataques.find(a => !this.estado.saoAliados(a.jogadorId, id));
      const evitadas = adversario?.baixasEvitadas || 0;
      let dados = ataque ? this.resultadosDosDados(ataque, evitadas, adversario?.evitadasPorAura) : "";
      const bloqueios = this.selados.get(ataque);
      const alvoCura = perfilCarta?.tipo === "cura" &&
        cartaSelecionada.alvos.some(a => !a.unidade && a.jogadorId === adversario?.jogadorId);
      const invisiveis = this.invisiveis.get(ataque);
      const protecoes = this.protecoesNosDados.get(ataque);
      if (protecoes?.size || bloqueios?.size || invisiveis || alvoCura || ataque?.curasNosDados) {
        const grupo = document.createElement("div");
        grupo.innerHTML = dados;
        bloqueios?.forEach(({nome, quantidade}, i) => this.marcarSelo(grupo.children[i], quantidade, nome));
        invisiveis?.forEach(i => this.marcarInvisibilidade(grupo.children[i]));
        for (const cura of ataque?.curasNosDados || []) {
          const dado = grupo.children[cura.indice];
          const alvo = dado?.matches(".acerto") ? dado : grupo.querySelector(".acerto");
          if (!alvo) continue;
          const parcial = alvo.dataset.baixas === "2";
          delete alvo.dataset.baixas;
          alvo.classList.add("dado-com-cura");
          alvo.classList.toggle("acerto", parcial);
          if (!parcial) alvo.classList.add("dado-anulado");
          alvo.setAttribute("aria-label", alvo.getAttribute("aria-label") + ", " + cura.nome +
            (parcial ? ", resta uma baixa" : ", acerto anulado"));
          alvo.insertAdjacentHTML("beforeend", this.marcaNoDado(cura.nome, "ic-habilidade-cura", "cura", textoCuraDefensiva, iconeVetorialDeMagia(cura.nome)));
        }
        protecoes?.forEach(({ quantidade, nome }, i) => {
          if (grupo.children[i]?.matches(".acerto")) this.marcarSelo(grupo.children[i], quantidade, nome);
        });
        if (alvoCura) Array.from(grupo.children).forEach((dado, i) => {
          if (!dado.matches(".acerto")) return;
          dado.classList.add("dado-curavel");
          dado.insertAdjacentHTML("beforeend", `<button type="button" class="alvo-dado-cura" data-combate="alvo-carta"
            data-id="${adversario.jogadorId}" data-indice="${i}" aria-label="${dado.dataset.baixas ? "Evitar uma de duas baixas" : "Cancelar dado de dano"}"></button>`);
        });
        dados = grupo.innerHTML;
      }
      const consultaNosDados = ataque?.dados.length;
      const extras = ataque ? ataque.baixas - ataque.acertos : 0;
      const areaAplicada = extras > 0;
      const areaHeroi = ataque?.areaHeroi || (heroi && TD.Herois.areaDoHeroi(this.estado.herois.get(id), heroi.nivel));
      const polimorfoAtivo = !batalha.encerrada && batalha.cartas.historico.some(carta => carta.nome === "Polimorfo" &&
        carta.jogadorId === id && !carta.cancelada && batalha.cartas.bloqueadas.has(carta.alvo.id) && participantes.includes(carta.alvo));
      const evitadasPorInvisibilidade = Math.max(0, (ataque?.baixasPorCarta || batalha.cartas.baixasEvitadas.get(id) || 0) - (ataque?.defender || 0));
      const seloArea = (areaHeroi || (perfil.ataqueDeArea && temUnidades)) && this.seloDeHabilidade(`batalha-${id}-area`, HABILIDADES_UNIDADE.ataqueDeArea, {
          descricao: areaHeroi ? `${areaHeroi} · Um 1 no dado do herói causa duas baixas.${perfil.ataqueDeArea && temUnidades ? " As tropas também têm Ataque de Área." : ""}` : HABILIDADES_UNIDADE.ataqueDeArea.descricao,
          valor: areaAplicada ? "×2" : "", aplicada: areaAplicada
        });
      // O retrato muda com a etapa. A faixa considera todos os participantes do lado.
      const heroiDoLado = participantes.find(u => u.heroi && u.jogadorId === id);
      const efeitosDoLado = batalha.encerrada ? [] : statusDeCombate.filter(s => {
        if (!s.faixa) return false;
        if (s.classe === "sombra") return participantes.some(u => u.jogadorId === id && batalha.cartas.sombras?.has(u));
        if (s.classe === "vodu") return batalha.cartas.vodu?.has(id);
        if (s.classe === "gelo") return this.estado.fichasHerois.some(h => h.jogadorId === id && s.ativo(batalha.cartas, h));
        return heroiDoLado && s.ativo(batalha.cartas, heroiDoLado, this.estado);
      }).map(s => consultaStatus(s, "perfil-selo selo-magia-resolvida", iconeVetorialDeMagia(s.nome)));
      const fogo = batalha.cartas.fogoInterior?.get(id);
      if (fogo && !batalha.encerrada) {
        const valor = fogo > 0 ? "+" + fogo : "−" + Math.abs(fogo);
        efeitosDoLado.push(this.seloDoPerfil(`batalha-${id}-fogo-interior`, "Fogo Interior",
          `Fogo Interior · ${valor} nos dados de ataque de cada etapa até o fim da rodada.`,
          "ic-carta-fogo-interior", "selo-magia-resolvida aplicada", valor, false));
      }
      const seloPassivo = (elemento, habilitada, opcoes = {}) => {
        const poder = TD.poderesElementos[elemento];
        const vinculado = this.estado.elementos && id && participantes.some(u =>
          u.jogadorId === id && this.estado.temElemento(u, elemento) && !batalha.cartas.silenciadas?.has(u.id) &&
          (elemento !== "Ar" || batalha.congeladas?.get(u) !== batalha.rodada));
        if (!habilitada && !vinculado) return "";
        const chave = "batalha-" + id + "-" + poder.icone;
        if (!vinculado) return this.seloDeHabilidade(chave, poder, opcoes);
        const nome = elemento + " · " + poder.nome;
        return this.seloDoPerfil(chave, nome, nome + " · " + (opcoes.descricao || poder.descricao),
          "ic-habilidade-" + poder.icone, "passiva-elemento habilidade-" + poder.icone +
          (habilitada && opcoes.aplicada ? " aplicada" : ""), simboloElemento(elemento), false);
      };
      const apoioVisual = [
        seloPassivo("Água", cura, {
          descricao: (apoio.devocao ? "Aura de Devoção · " : "") + HABILIDADES_UNIDADE.cura.descricao + (ataque?.indiceCura != null ? " Nesta etapa, evitou uma baixa." : ""),
          aplicada: ataque?.indiceCura != null
        }),
        seloPassivo("Fogo", dadoExtra, {
          descricao: (heroiDoLado?.nivel >= 2 && this.estado.herois.get(id) === "tauren" && !batalha.cartas.silenciadas.has(heroiDoLado.id)
            ? "Aura de Resistência · " : "") + HABILIDADES_UNIDADE.sedeDeSangue.descricao,
          aplicada: Boolean(ataque) || batalha.rolando
        }),
        seloPassivo("Terra", apoio.erguerCaidos)
      ].filter(Boolean).join("");
      const seloPeconha = seloPassivo("Ar", batalha.peconha?.lados.has(id), {
          aplicada: batalha.ordemDaRolagem === "prioridade"
        });
      const selos = [
        areaHeroi && seloArea, ...efeitosDoLado, !areaHeroi && seloArea, apoioVisual, seloPeconha,
        polimorfoAtivo && this.seloDoPerfil(`batalha-${id}-polimorfo`, "Polimorfo", `Polimorfo · ${TD.Experiencia.efeitos.Polimorfo}`,
          "ic-carta-polimorfo", "selo-polimorfo aplicada", "", false),
        evitadasPorInvisibilidade && (this.estado.tronoGelado || jogador.faccao === "azul") && this.seloDoPerfil(`batalha-${id}-invisibilidade`, "Invisibilidade", `Invisibilidade · ${efeitoDaCarta("Invisibilidade")}`,
          "ic-carta-invisibilidade", "selo-invisibilidade aplicada", `−${evitadasPorInvisibilidade}`, false),
        ...this.selosDeCartasResolvidas(batalha, id, ataque)
      ].filter(Boolean).join("");
      const origens = ataque ? ataque.origensTocas || [] :
        etapa === "distancia" ? this.estado.origensDasTocas(id, participantes) : [];
      const tocas = origens.length;
      const perfilTocas = tocas ? this.perfilDasTocas(origens) : "";
      const semUnidades = { distancia: "Sem unidades à distância", voadora: "Sem unidades voadoras", infantaria: "Sem unidades corpo a corpo" }[etapa];
      const ataca = batalha.atacantes.includes(id);
      const direita = jogadores.length === 2 ? indice === 1 : ataca === humanoAtaca;
      const posicao = direita ? "direita" : "esquerda";
      const habilidades = `<div class="faixa-habilidades-batalha"${selos ? ` role="group" aria-label="Habilidades de ${nome}"` : ' aria-hidden="true"'}>${selos}</div>`;
      const alvoDeCarta = perfilCarta?.tipo !== "cura" && alvosDaCarta.includes(id);
      const criaturaAtiva = id === 0 && guardiao.tipo === etapa && guardiao.dados > 0;
      const identificacao = id === 0 ? (criaturaAtiva || alvoDeCarta ? nome : "") : this.brasaoDaUnidade(jogador);
      const rotulo = alvoDeCarta
        ? `<button type="button" class="alvo-faccao-carta" data-combate="alvo-carta" data-id="${id}" aria-label="Escolher ${nome}">${identificacao}</button>` : identificacao;
      const cartasDoLado = reagir ? "" : this.cartasDoLadoDaBatalha(batalha, jogador, nome, posicao, explicacao ? null : cartaSelecionada);
      const dadosDoLado = `<div class="confronto-lado confronto-${posicao}" style="--cor-lado:${cor}">
        <div class="dados-batalha" role="group" aria-label="Dados de ${nome}" data-dados-batalha="${id}">${dados || ""}</div>
      </div>`;
      const cartao = `<section class="lado-batalha lado-${posicao}${alvoDeCarta ? " lado-alvo-carta" : ""}" data-lado-jogador="${id}" style="--cor-lado:${cor}">
        <div class="conteudo-lado-batalha">
          <h3>${rotulo}</h3>
          ${id === 0 ? (criaturaAtiva ? `<div class="perfil-unidade-dados"${consultaRetrato(guardiao)}>
            <img class="retrato-criatura-batalha" src="${retratoCriatura.imagem}" alt="">
            ${this.forcaVisualDaUnidade(perfil)}
          </div>` : `<p class="papel-batalha">${semUnidades}</p>`) : `
          ${perfilHeroi || perfilInvocado || perfilTocas ? `<p class="papel-batalha">${perfilHeroi}${perfilInvocado}${perfilTocas}</p>` : ""}
          ${temUnidades ? this.perfilVisualDaUnidade(classeExibida, jogador, perfil, { consulta: consultaRetrato(tropaExibida) })
            : tocas || heroi || invocada ? "" : `<p class="papel-batalha">${semUnidades}</p>`}` }
        </div>
        ${habilidades}
      </section>`;
      return { posicao, dadosDoLado, cartao, cartasDoLado, temConsultas: Boolean(ativos.length || tocas || selos || cartasDoLado || consultaNosDados) };
    });
    const agruparLados = (campo, classe) => jogadores.length === 2
      ? lados.map(lado => lado[campo]).join("")
      : ["esquerda", "direita"].map(posicao => {
        const grupo = lados.filter(lado => lado.posicao === posicao).map(lado => lado[campo]).join("");
        return grupo ? `<div class="grupo-batalha ${classe}-${posicao}">${grupo}</div>` : "";
      }).join("");
    const ordem = TD.Combate.ordemDosAtaques;
    const indiceDaEtapa = ordem.indexOf(etapa);
    let regua = batalha.encerrada && !batalha.tipoAtaque ? "" : `<div class="regua-ataques" role="group" aria-label="Etapas de ataque">
      <div class="trilho-ataques" data-etapa="${indiceDaEtapa}">
        ${[-3, -2, -1, 0, 1].map(deslocamento => {
          const classe = ordem[(indiceDaEtapa + deslocamento + ordem.length) % ordem.length];
          const atributos = deslocamento === 0 ? ' id="etapa-atual-batalha" aria-current="step"'
            : deslocamento < -1 ? ' aria-hidden="true"' : "";
          const pulada = batalha.cartas.nuvem && classe === "distancia";
          return `<span${atributos}>${pulada ? "<s>À distância</s>" : nomesDasEtapas[classe]}</span>`;
        }).join("")}
      </div>
    </div>`;
    let painel = "";
    let sobreposicao = "";
    let acao = "";
    let continuarEtapa = "";
    let rolagem = "";
    const cartasRecentes = batalha.cartas.historico.slice(batalha.inicioCartasDaRolagem);
    const avisoDeDevorar = this.avisoDeDevorar(batalha, cartasRecentes);
    const avisoArea = (batalha.efeitosDeArea || []).map(a => {
      const total = a.dados.length;
      const autor = jogadores.find(j => j.id === a.jogadorId);
      if (batalha.encerrada && total) {
        const marcas = total <= 12 ? a.dados.map((_, i) =>
          `<i class="${i < a.acertos ? "atingido" : ""}"></i>`).join("") : "";
        return this.avisoDeBatalha(`${iconeDaCarta(a.nome) || iconeVetorialDeMagia(a.nome)}
          <span>${a.nome}<span class="marcas-acertos" aria-hidden="true">${marcas}</span></span>
          <b>${a.acertos}/${total}<small>Acertos</small></b>`, autor, "aviso-area resumo-area");
      }
      return this.avisoDeBatalha(`${a.nome} · ${a.acertos ? a.acertos + " de " + total + " atingidos" : "Nenhuma unidade atingida"}`,
        autor, "aviso-area");
    }).join("");
    const agruparAvisos = linhas => linhas ? `<div class="avisos-da-rodada" role="status">${linhas}</div>` : "";
    if (batalha.rolando) {
      acao = '<p role="status">Rolando os dados.</p>';
    } else if (batalha.encerrada) {
      const vencedor = batalha.vencedorId;
      const vitoria = vencedor !== null && this.estado.saoAliados(vencedor, this.jogadorHumano.id);
      const aguardaRecompensa = vitoria && this.recompensaDaBatalha?.batalha === batalha;
      const continuar = `<button type="button" class="btn-avancar continuar-batalha" data-combate="continuar"${aguardaRecompensa ? " disabled" : ""}>Continuar</button>`;
      if (vencedor !== null) {
        const desfecho = vitoria ? "vitoria" : "derrota";
        const titulo = vitoria ? "Vitória!" : "Derrota";
        sobreposicao = `<dialog class="resultado-sobreposto resultado-sobreposto-${desfecho}" aria-labelledby="titulo-resultado-batalha">
          <div class="resultado-batalha resultado-batalha-${desfecho}">
            <h3 id="titulo-resultado-batalha">${titulo}</h3><span>${this.nomeDoJogador(vencedor)} controlam o campo.</span>
          </div>
          ${agruparAvisos(avisoDeDevorar + avisoArea)}
          <div class="cartas-reveladas-batalha recompensa-sobreposta"></div>
          <div class="batalha-controle">${continuar}</div>
        </dialog>`;
      } else {
        painel = '<div class="resultado-batalha resultado-batalha-campo-vazio" role="status"><strong>O campo ficou vazio.</strong></div>';
        acao = continuar;
      }
    } else if (janela?.tipo === "visao") {
      acao = '<button type="button" class="btn-avancar" data-combate="visao">Visão Distante</button>';
    } else if (janela?.tipo === "mao-inicial") {
      acao = janela.nome === "Exploração"
        ? `<button type="button" class="carta-exploracao" data-combate="mao-inicial">
            ${iconeDeMagia(janela.nome)}<strong>${janela.nome}</strong><small>${this.nomeDoJogador(janela.vez)}</small></button>`
        : `<button type="button" class="btn-avancar" data-combate="mao-inicial">${janela.nome} · ${this.nomeDoJogador(janela.vez)}</button>`;
    } else if (reagir) {
      continuarEtapa = this.painelDeResposta(batalha.cartas);
    } else if (devorarPendente) {
      acao = `<div class="decisao-devorar" role="group" aria-label="Reagir a Devorar">
        <button type="button" class="btn-avancar" data-combate="carta" data-nome-carta="${batalha.cartas.resposta}">Usar ${batalha.cartas.resposta}</button>
        <button type="button" class="btn-avancar botao-secundario-carta" data-combate="prosseguir-cartas">Deixar Devorar acontecer</button>
      </div>`;
    } else if (cartaSelecionada && !explicacao) {
      acao = '<button type="button" class="btn-avancar botao-secundario-carta" data-combate="cancelar-carta">Cancelar</button>';
    } else if (batalha.escolhaHabilidade?.tipo === "erguerCaidos") {
      const { jogadorId, restantes } = batalha.escolhaHabilidade;
      const faccao = jogadores.find(j => j.id === jogadorId).faccao;
      acao = `<div class="decisao-devorar erguer-caidos" role="group" aria-label="Erguer os Caídos">
        <p role="status"><svg aria-hidden="true"><use href="#ic-habilidade-erguer"/></svg>Erguer os Caídos
          <b>×${restantes}</b><span class="somente-leitor">${restantes === 1 ? "invocação disponível" : "invocações disponíveis"}</span></p>
        ${this.estado.reservasParaInvocar(jogadorId).map(tipo =>
          `<button type="button" class="btn-avancar" data-combate="invocar" data-id="${tipo}"
            aria-label="${TD.Combate.nomeDaUnidade(tipo)}" title="${TD.Combate.nomeDaUnidade(tipo)}">
            <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, this.estado.perfilUnidade(tipo, jogadorId).nivel, faccao)}"/></svg>
          </button>`).join("")}
      </div>`;
    } else if (batalha.escolhaHabilidade?.tipo === "peconhaLenta") {
      const { tropas } = batalha.escolhaHabilidade;
      const ocupadas = batalha.escolhaHabilidade.ocupadas;
      const atual = tropas[0], dono = jogadores.find(j => j.id === atual.jogadorId);
      const nivel = this.estado.perfilUnidade(atual.tipo, dono.id).nivel;
      const unidade = this.estado.temElemento(atual,"Ar") ? "Ar · " + (atual.nome || "Tropa nº " + atual.numero) : "Dríade nº " + atual.numero + " · Nível " + nivel;
      regua = `<div class="regua-ataques escolha-driade" role="group" aria-label="Peçonha Lenta">
        <p role="status"><svg viewBox="0 0 40 40" color="${dono.cor}" aria-hidden="true"><use href="#${this.iconeDaTropa(atual, dono, nivel)}"/></svg>
          <span class="somente-leitor">${unidade}</span><strong>Escolha quando atacar</strong></p>
        ${ordem.map(tipo => `<button type="button" class="btn-avancar" data-combate="escolher-peconha" data-id="${tipo}"${ocupadas.includes(tipo) ? " disabled" : ""}><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${tipo}"/></svg>${nomesDasEtapas[tipo]}</button>`).join("")}
      </div>`;
    } else if (janela) {
      if (!batalha.cartas.pendente && this.antesDosDados(janela)) rolagem = "prosseguir-cartas";
      else {
        continuarEtapa = `<button type="button" class="continuar-batalha avancar-etapa" data-combate="prosseguir-cartas">
          <span class="face-rolagem" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="m7 8 8 8-8 8m10-16 8 8-8 8"/>
            </svg>
          </span>
          <span class="rotulo-rolagem">Continuar</span>
        </button>`;
      }
    } else if (batalha.vezDaBaixa !== null) {
      const baixas = batalha.baixas.get(batalha.vezDaBaixa);
      const jogador = jogadores.find(j => j.id === batalha.vezDaBaixa);
      acao = this.avisoDeBatalha(`Selecione ${baixas === 1 ? "uma baixa" : baixas + " baixas"}.`, jogador, "aviso-baixa-batalha", true);
    } else {
      rolagem = "rolar";
    }
    const botaoDeRolar = rolagem || batalha.rolando ? `<button type="button" class="batalha-dado-botao"
      ${rolagem ? `data-combate="${rolagem}" aria-label="Rolar dados" title="Rolar dados"` : 'disabled aria-label="Rolando os dados"'} aria-describedby="etapa-atual-batalha">
      <span class="face-rolagem face-rolagem-dado">${faceDoDado(4)}</span>
      <span class="face-rolagem face-rolagem-unidade"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${etapa}"/></svg></span>
      <span class="rotulo-rolagem">${batalha.rolando ? "Rolando" : "Rolar"}</span></button>` : "";
    const resultados = this.avisosDaRodada(batalha, cartasRecentes);
    const prioridade = batalha.ordemDaRolagem === "prioridade" && !batalha.encerrada
      ? this.avisoDeBatalha("Ataque antecipado pela Peçonha Lenta.", jogadores.find(j => j.id === batalha.peconha.jogadorId)) : "";
    const avisos = agruparAvisos((sobreposicao ? "" : avisoDeDevorar + avisoArea) + prioridade + resultados);
    const acoes = painel || acao || avisos
      ? `<div class="batalha-acoes">${avisos}${painel}${acao ? `<div class="batalha-controle">${acao}</div>` : ""}</div>` : "";
    const protecao = !batalha.encerrada && !batalha.martelo && etapa === "infantaria" && participantes.some(u => u.tipo === "voadora") && !batalha.cartas.presas.size
      ? '<p class="territorio-resumo">As voadoras ficam protegidas durante o corpo a corpo.</p>' : "";
    const descricaoHabilidade = reagir || lados.some(lado => lado.temConsultas)
      ? '<p class="batalha-descricao-habilidade" id="batalha-descricao-habilidade" role="status"></p>' : "";
    return `<div class="arena-batalha" data-campo="${batalha.campoId}" data-baixas-registradas="${batalha.registroDeBaixas.length}">
        ${agruparLados("cartao", "lado")}
        <div class="vista-combate">
          <div class="janela-combate">${this.mapaDaBatalha(batalha, participantes, alvosDaCarta, cartaSelecionada?.movimento ? cartaSelecionada.alvos : [])}</div>
          <div class="controles-mapa-combate">
            <button type="button" class="btn-avancar confirmar-baixa" hidden disabled>Confirmar baixa</button>
          </div>
        </div>
        <div id="mini-cartao-batalha" class="mini-cartao-unidade mini-cartao-batalha" role="status" hidden></div>
      </div>
      ${regua}
      <div class="confronto-batalha">
        ${agruparLados("dadosDoLado", "confronto")}
        ${botaoDeRolar}
        ${explicacao ? `<div class="explicacao-alvo ${previaCura ? "previa-cura " : ""}${cartaSelecionada.heroi ? "magia-heroi" : "habilidade-jogador"}" role="status">
          <strong>${nomeAlvo}</strong>
          <span>${explicacao}</span>${instrucao ? `<b>${instrucao}</b>` : ""}
          ${cartaSelecionada.movimento ? '<button class="btn-avancar" disabled>Mover</button><button class="cancelar-vento">Cancelar</button>'
            : cartaSelecionada.heroi ? '<div class="cartinhas-mana" inert></div><span class="reserva-mana" role="img" hidden></span><button class="btn-avancar" disabled hidden></button>'
            : `<button type="button" class="btn-avancar" disabled>${instrucao ? "Confirmar" : "Usar"}</button>`}</div>` : ""}
        ${continuarEtapa}
        ${lados.some(lado => lado.cartasDoLado) ? `<div class="cartas-nas-laterais">${agruparLados("cartasDoLado", "cartas-confronto")}</div>` : ""}
      </div>
      ${acoes}
      ${sobreposicao || '<div class="cartas-reveladas-batalha"></div>'}
      ${descricaoHabilidade}<footer>${protecao}</footer>`;
  }

  avisoDeDevorar({ cartas, rodada, causaDoEncerramento }, cartasRecentes) {
    const pendente = cartas.pendente?.nome === "Devorar" ? cartas.pendente : null;
    const jogada = pendente || cartasRecentes.findLast(carta => carta.nome === "Devorar" &&
      (carta.rodada === Math.max(rodada, cartas.rodada) || causaDoEncerramento === "Devorar" && !carta.cancelada));
    if (!jogada) return "";
    const { jogadorId, alvo, cancelada } = jogada;
    const unidade = this.estado.rotuloDaTropa(alvo);
    const faccao = this.nomeDoJogador(jogadorId);
    const mensagem = cancelada ? jogada.resposta + " cancelou Devorar."
      : pendente ? `${faccao} querem usar Devorar. A unidade escolhida é ${unidade}.`
        : `${faccao} usaram Devorar contra ${unidade}.${causaDoEncerramento === "Devorar" ? " A retirada encerrou a batalha." : ""}`;
    const autor = this.estado.jogadores.find(jogador => jogador.id === (cancelada ? alvo.jogadorId : jogadorId));
    return this.avisoDeBatalha(mensagem, autor, "aviso-devorar");
  }

  perfilDasTocas(origens) {
    const nomes = { cidade: "Cidade", forte: "Forte", operario: "Peão" };
    const tipos = [...new Set(origens)];
    const descricao = tipos.map(tipo => nomes[tipo]).join(" · ");
    const retratos = new Set(tipos.map(tipo => tipo === "operario" ? tipo : "tocas"));
    const icones = [...retratos].map(tipo => `
      <svg class="perfil-unidade-ficha" viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, 1, "rubra")}"/></svg>`).join("");
    return `<button type="button" class="perfil-tocas" data-consulta-batalha
      aria-controls="batalha-descricao-habilidade" aria-expanded="false"
      aria-label="Tocas · ${descricao} · Força 2"
      data-descricao="Tocas · ${descricao}. Cada um concede um dado à distância de força 2.">
      ${icones}<span class="perfil-unidade-forca">Força<strong>2</strong></span></button>`;
  }

  marcaDaOrigem(ataque, i, forca, lunar) {
    const { jogadorId, indiceHeroi, dadosHeroi = 1 } = ataque;
    const estado = this.estado;
    if (lunar) return this.marcaNoDado("Gume Lunar", "ic-carta-lunar", "origem",
      `Força ${forca} · ${TD.Experiencia.efeitos["Gume Lunar"]}`);
    const invocada = ataque.dadosInvocados?.[i];
    if (invocada) {
      const foto = arteInvocacao[invocada.nome];
      return this.marcaNoDado(invocada.nome, null, "origem", `Força ${invocada.forca} · Invocação · ${invocada.dados} dados`,
        `<img alt="" src="${retratoDaInvocacao(foto)}">`);
    }
    if (i >= indiceHeroi && i < indiceHeroi + dadosHeroi) {
      const id = estado.herois.get(jogadorId);
      const poderes = (TD.Herois.poderes[id] || []).filter(p => (p.nivel || 1) <= ataque.nivelHeroi).sort(porNivelDeMagia);
      return this.marcaNoDado(ataque.nomeHeroi || "Herói", null, "origem",
        [`Força ${ataque.forcaHeroi}`, ...poderes.map(p => p.nome)].join(" · "),
        `<span class="retrato-heroi" style="${ataque.metamorfose ? estiloMetamorfose : ataque.avatar ? estiloAvatar : `background-position:${TD.Herois.posicaoRetrato(id)}`}"></span>`);
    }
    if (jogadorId === 0) {
      const criatura = estado.batalhaAtual.criatura;
      const figura = TD.fichaCriatura(criatura, 20, 20, 19);
      return this.marcaNoDado(TD.retratoCriatura(criatura).nome, null, "origem",
        `Força ${forca} · ${TD.Combate.nomeDaUnidade(criatura.tipo)}`,
        `<svg viewBox="0 0 40 40" aria-hidden="true">${figura.outerHTML}</svg>`);
    }
    const tipo = ataque.perfisPorDado?.[i]?.tipo || ataque.tipoOrigem || estado.batalhaAtual.tipoAtaque;
    const armado = ataque.indicesArmados?.includes(i);
    const perfil = estado.perfilUnidade(tipo, jogadorId);
    const jogador = estado.jogadores.find(j => j.id === jogadorId);
    const nome = estado.rotuloDaTropa({ tipo, jogadorId, armado }, perfil.nivel);
    const habilidades = Object.entries(HABILIDADES_UNIDADE).filter(([chave]) => perfil[chave]);
    return this.marcaNoDado(nome, TD.iconeDaMiniatura(armado ? "operario" : tipo, perfil.nivel, jogador.faccao),
      "origem", [`Força ${forca}`, ...habilidades.map(([, h]) => h.nome)].join(" · "));
  }

  resultadosDosDados(ataque, curadas = 0, porAura = 0) {
    const { reducao, inicioGumeLunar } = ataque;
    return ataque.dados.map((valor, i) => {
      const { forca, ataqueDeArea } = ataque.perfisPorDado?.[i] ?? ataque;
      const lunar = inicioGumeLunar !== undefined && i >= inicioGumeLunar;
      const toca = !lunar && ataque.origensTocas?.[i - ((inicioGumeLunar ?? ataque.dados.length) - ataque.tocas)];
      const origem = toca && ({ operario: "Peão", cidade: "Cidade", forte: "Forte" })[toca];
      const ficha = ataque.dadosInvocados?.[i];
      const especial = ficha?.forca ?? (i >= ataque.indiceHeroi && i < ataque.indiceHeroi + (ataque.dadosHeroi || 1) ? ataque.forcaHeroi : null);
      const area = i >= ataque.indiceHeroi && i < ataque.indiceHeroi + (ataque.dadosHeroi || 1) ? Boolean(ataque.areaHeroi) : ficha ? ataque.tambores : ataqueDeArea;
      const baixas = toca ? Number(valor + (ataque.geloTocas || 0) <= 2) : TD.Combate.baixasPorDado(valor, especial ?? forca, area, reducao);
      // Cura evita uma baixa, mesmo quando o acerto em área causa duas.
      const evitadas = Math.min(curadas, baixas);
      const cura = evitadas && curadas > porAura;
      const aura = evitadas - Number(cura);
      porAura -= aura;
      curadas -= evitadas;
      const restantes = baixas - evitadas;
      const defesa = [cura && "Cura", aura && "Aura Vampírica"].filter(Boolean).join(" e ");
      const rotulo = evitadas ? restantes ? "uma baixa após " + defesa : "acerto anulado por " + defesa
        : baixas === 2 ? "duas baixas" : baixas ? "acerto" : "erro";
      const fogo = ataque.indicesFogo?.includes(i);
      const flechas = dadoDeFlechas(i, ataque.indiceHeroi, ataque.dadosHeroi, ataque.flechasAtivas);
      const martelos = ataque.indicesMartelos?.includes(i);
      const frenesi = ataque.indicesFrenesi?.includes(i);
      const extra = frenesi || martelos || fogo || flechas || lunar || i === ataque.indiceExtra;
      const original = ataque.dadosIniciais?.[i];
      const rerrolado = original - (reducao || 0) > (especial ?? forca);
      const descricao = `${ficha ? `${ficha.nome}, força ${ficha.forca}, ` : i >= ataque.indiceHeroi && i < ataque.indiceHeroi + (ataque.dadosHeroi || 1) ? `Herói, força ${ataque.forcaHeroi}, ` : toca ? "Tocas, " + origem + ", ataque à distância, força 2, " : ""}${valor}, ${rotulo}${reducao && !toca ? `, valor ajustado para ${valor - reducao}` : ""}${frenesi ? ", dado de Frenesi Profano" : martelos ? ", dado de Martelos da Tempestade" : fogo ? ", dado de Fogo Interior" : lunar ? ", dado de Gume Lunar" : extra ? ", dado extra" : ""}${rerrolado ? `, rerrolado de ${original} para ${valor} por Lanças Envenenadas` : ""}`;
      const marcas = [toca && this.marcaNoDado("Tocas · " + origem, "ic-" + toca, "toca", "Ataque à distância de força 2."),
        fogo && this.marcaNoDado("Fogo Interior", "ic-carta-fogo-interior", "fogo-interior", TD.Experiencia.efeitos["Fogo Interior"]),
        martelos && this.marcaNoDado("Martelos da Tempestade", "ic-carta-martelos-tempestade", "martelos", TD.Experiencia.efeitos["Martelos da Tempestade"]),
        frenesi && this.marcaNoDado("Frenesi Profano", "ic-carta-frenesi", "frenesi", TD.Experiencia.efeitos["Frenesi Profano"]),
        !frenesi && !martelos && !fogo && !toca && i !== ataque.indiceExtra && this.marcaDaOrigem(ataque, i, forca, lunar),
        flechas && this.marcaNoDado("Flechas Ardentes", null, "flechas",
          "A Sacerdotisa lança dois dados extras por ataque até o fim da batalha.", iconeVetorialDeMagia("Flechas Ardentes")),
        i === ataque.indiceExtra && this.marcaNoDado("Sede de Sangue", "ic-habilidade-sede", "sede", HABILIDADES_UNIDADE.sedeDeSangue.descricao),
        cura && this.marcaNoDado("Cura", "ic-habilidade-cura", "cura", HABILIDADES_UNIDADE.cura.descricao),
        aura && this.marcaNoDado("Aura Vampírica", null, "cura", "Evitou uma baixa.", iconeVetorialDeMagia("Aura Vampírica")),
        rerrolado && this.marcaNoDado("Lanças Envenenadas", "ic-carta-lancas", "lancas", TD.Experiencia.efeitos["Lanças Envenenadas"])].filter(Boolean).join("");
      const acerto = baixas ? '<svg class="face-dado-batalha face-acerto-batalha" viewBox="0 0 36 36" aria-hidden="true"><use href="#ic-dado-acerto"/></svg>' : "";
      const passivas = valor === 1 ? [
        ataque.erguerCaidos && HABILIDADES_UNIDADE.erguerCaidos,
        ataque.indiceCura === i && (ataque.devocao ? { nome: "Aura de Devoção" } : HABILIDADES_UNIDADE.cura),
        baixas === 2 && (ataque.areaHeroi && i >= ataque.indiceHeroi && i < ataque.indiceHeroi + (ataque.dadosHeroi || 1)
          ? { nome: ataque.areaHeroi, icone: "area" } : HABILIDADES_UNIDADE.ataqueDeArea)
      ].filter(Boolean) : [];
      const face = passivas.length ? `<span class="resultado-passivo">${acerto}${passivas.map(h =>
        iconeVetorialDeMagia(h.nome) || `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${h.icone}"/></svg>`).join("")}</span>` : acerto;
      return `<span class="dado-batalha${toca ? " dado-toca" : ""}${restantes ? " acerto" : ""}${extra ? " dado-extra" : ""}${rerrolado ? " dado-rerrolado" : ""}${evitadas ? " dado-com-cura" : ""}${evitadas && !restantes ? " dado-anulado" : ""}"${restantes === 2 ? ' data-baixas="2"' : ""}
        ${marcas ? 'role="group"' : 'role="img"'} aria-label="${[descricao, ...passivas.map(h => h.nome)].join(", ")}">${face}${marcas}</span>`;
    }).join("");
  }

  marcaNoDado(nome, icone, classe, descricao, retrato = "") {
    return `<button type="button" class="marca-dado marca-dado-${classe}" data-consulta-batalha
      data-descricao="${nome} · ${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"
      aria-label="Consultar ${nome}" title="${nome}">${retrato || `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>`}</button>`;
  }

  avisoDeBatalha(mensagem, jogador, classe = "", status = false) {
    const cor = jogador ? ` style="--cor-aviso-batalha:${jogador.cor}"` : "";
    return `<p class="aviso-batalha${classe ? ` ${classe}` : ""}"${cor}${status ? ' role="status"' : ""}>${mensagem}</p>`;
  }

  avisosDaRodada({ registroDeBaixas, inicioBaixasDaRolagem, rodada }, cartasRecentes) {
    const baixas = registroDeBaixas.slice(inicioBaixasDaRolagem);
    const juntar = new Intl.ListFormat("pt-BR");
    const classes = { armado: ["um operário armado", "operários armados"], infantaria: ["uma unidade corpo a corpo", "unidades corpo a corpo"],
      distancia: ["uma unidade à distância", "unidades à distância"], voadora: ["uma unidade voadora", "unidades voadoras"] };
    const avisos = this.estado.jogadores.flatMap(jogador => {
      const contagem = new Map();
      for (const { unidade } of baixas) {
        if (unidade.jogadorId !== jogador.id) continue;
        const classe = unidade.armado ? "armado" : unidade.tipo;
        contagem.set(classe, (contagem.get(classe) || 0) + 1);
      }
      const perdidas = [...contagem].map(([classe, qtd]) => qtd === 1 ? classes[classe][0] : `${qtd} ${classes[classe][1]}`);
      const nome = this.nomeDoJogador(jogador.id);
      const linhas = perdidas.length ? [this.avisoDeBatalha(`${nome} perderam ${juntar.format(perdidas)}.`, jogador)] : [];
      const pilhagens = cartasRecentes.filter(carta => carta.jogadorId === jogador.id && carta.rodada === rodada && carta.nome === "Pilhagem" && carta.ganhos);
      if (pilhagens.length) {
        const ouro = pilhagens.reduce((total, carta) => total + carta.ganhos.ouro, 0);
        const madeira = pilhagens.reduce((total, carta) => total + carta.ganhos.madeira, 0);
        const ganhos = [ouro && `${ouro} de ouro`, madeira && `${madeira} de madeira`].filter(Boolean);
        linhas.push(this.avisoDeBatalha(`${nome} ganharam ${juntar.format(ganhos) || "0 recursos"} com Pilhagem.`, jogador));
      }
      return linhas;
    });
    return avisos.join("");
  }

  consultarHabilidadeNaBatalha(botao) {
    const { conteudo } = this.combate;
    const aberto = conteudo.querySelector('[data-consulta-batalha][aria-expanded="true"]');
    if (!aberto && !botao) return;
    const descricao = conteudo.querySelector("#batalha-descricao-habilidade");
    const mostrar = botao && botao !== aberto;
    aberto?.setAttribute("aria-expanded", "false");
    const status = mostrar && statusDeCombate.find(s => s.nome === botao.dataset.statusMagia);
    if (status) {
      descricao.innerHTML = `<strong>${iconeDeMagia(status.nome) || "★"} ${status.nome}</strong>${status.efeito}<small>${status.duracao}</small>`;
    } else descricao.textContent = mostrar ? botao.dataset.descricao : "";
    if (mostrar) {
      botao.setAttribute("aria-expanded", "true");
      descricao.scrollTop = 0;
      this.posicionarExplicacaoBatalha(botao);
    }
  }

  posicionarExplicacaoBatalha(botao) {
    const { conteudo, dialogo } = this.combate;
    const painel = conteudo.querySelector("#batalha-descricao-habilidade");
    this.posicionarElementoJuntoDaFicha(painel, botao, dialogo);
  }

  consultarUnidadeNaBatalha(ficha) {
    const { conteudo } = this.combate;
    const aberta = conteudo.querySelector(':is(.tropa-consulta, [data-retrato-id])[aria-expanded="true"]');
    if (!aberta && !ficha) return;
    const cartao = conteudo.querySelector("#mini-cartao-batalha");
    aberta?.setAttribute("aria-expanded", "false");
    const unidade = ficha && ficha !== aberta && this.estado.participantesDaBatalha().find(u => u.id === (ficha.dataset.retratoId ?? ficha.dataset.unidade));
    cartao.hidden = !unidade;
    if (!unidade) return;

    const transformada = this.estado.batalhaAtual.cartas.bloqueadas.has(unidade.id);
    this.consultarHabilidadeNaBatalha();
    if (unidade.invocador && !transformada) {
      const jogador = this.estado.jogadores.find(j => j.id === unidade.jogadorId);
      cartao.style.setProperty("--cor-perfil", jogador.cor);
      cartao.innerHTML = `<div class="mini-unidade-identificacao">
        <div class="mini-retrato-tropa">
          <img src="${retratoDaInvocacao(arteInvocacao[unidade.nome])}" width="44" height="44" alt="">
          <b role="img" aria-label="Força ${unidade.forca}">${unidade.forca}</b>
        </div>
        <div><strong>${unidade.nome}</strong>
          <small class="mini-tipo-tropa"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${unidade.tipo}"/></svg>Corpo a corpo</small>
          <small>${unidade.dados} dados</small>
        </div>${this.brasaoDaUnidade(jogador)}
      </div>`;
    } else if (unidade.jogadorId === 0) {
      this.preencherMiniCartaoUnidade(cartao, unidade);
    } else this.preencherMiniCartaoUnidade(cartao, unidade, { transformada });
    const bloqueio = this.estado.batalhaAtual.cartas.silenciadas?.get(unidade.id);
    const origem = ficha.dataset.retratoId ? conteudo.querySelector(`[data-unidade="${unidade.id}"]`) : ficha;
    if (origem?.dataset.magiaAtiva) cartao.append(" · " + origem.dataset.magiaAtiva + " nesta rodada");
    if (bloqueio) cartao.append(" · " + bloqueio + " nesta rodada");
    ficha.setAttribute("aria-expanded", "true");
    this.posicionarElementoJuntoDaFicha(cartao, ficha, ficha.closest(".arena-batalha"));
  }

  nomeDoJogador(jogadorId) {
    if (jogadorId === 0) return "Criaturas neutras";
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    return this._faccao(jogador.faccao)?.nome || jogador.nome;
  }

  apresentarCompraDeBatalha(compra) {
    if (this.estado.combateAutomatico) return;
    const batalha = this.estado.batalhaAtual;
    if (compra.momento !== "vitoria") {
      if (!batalha?.encerrada) this.animarCartasCompradas(compra);
      return;
    }
    this.recompensaDaBatalha = { batalha, compra };
  }

  apresentarRecompensaDaBatalha(batalha, resultado) {
    const recompensa = this.recompensaDaBatalha;
    if (recompensa?.batalha !== batalha) return;
    TD.relogio.agendar(() => {
      if (this.recompensaDaBatalha !== recompensa || !resultado.open || !resultado.isConnected || this.estado.batalhaAtual !== batalha) return;
      this.recompensaDaBatalha = null;
      this.animarCartasCompradas(recompensa.compra);
      const continuar = resultado.querySelector('[data-combate="continuar"]');
      continuar.disabled = false;
      if (document.activeElement === resultado) continuar.focus();
    }, 750);
  }

  animarCartasCompradas({ compras, momento }) {
    const { sorteio, dialogo } = this.combate;
    if (!compras.length || !dialogo.open || !this.estado.batalhaAtual) return;
    const animar = sorteio.animate && !TD.animacoesReduzidas;
    this.somDaPartida.efeito(!animar && compras.some(c => c.jogadorId === this.jogadorHumano.id)
      ? "revelar-carta" : "cartas");
    const titulo = momento === "vitoria" ? "Recompensa da vitória" : "Cartas da batalha";
    const cartaComprada = ({ jogadorId, nome }) => {
      const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
      const lado = jogador === this.jogadorHumano ? "direita" : "esquerda";
      const elemento = jogador === this.jogadorHumano ? "button" : "div";
      const recolher = jogador === this.jogadorHumano
        ? ` type="button" data-recolher-carta aria-label="Recolher ${nome}" title="Recolher carta"${animar ? " disabled" : ""}` : "";
      return `<div class="sorteio-lado sorteio-${lado}" style="--cor-sorteio:${jogador.cor}">
        <span>${this.nomeDoJogador(jogadorId)}</span>
        <${elemento} class="sorteio-carta"${recolher}>
          <span class="sorteio-carta-faces${jogador === this.jogadorHumano ? " carta-revelada" : ""}">
            <span class="sorteio-verso" aria-hidden="true"></span>
            ${jogador === this.jogadorHumano
              ? `<span class="sorteio-frente">${iconeDaCarta(nome)}<strong>${nome}</strong></span>`
              : '<span class="somente-leitor">Carta virada para baixo</span>'}
          </span>
        </${elemento}>
      </div>`;
    };
    const jogadoresIa = compras.filter(compra => compra.jogadorId !== this.jogadorHumano.id);
    const humanos = compras.filter(compra => compra.jogadorId === this.jogadorHumano.id);
    const cartasIa = jogadoresIa.map(cartaComprada).join("");
    const lados = (jogadoresIa.length > 1 ? `<div class="sorteio-esquerda sorteio-computadores">${cartasIa}</div>` : cartasIa) +
      humanos.map(cartaComprada).join("");
    const continuar = momento === "inicio" && !compras.some(({ jogadorId }) => jogadorId === this.jogadorHumano.id)
      ? '<button type="button" class="btn-avancar" data-fechar-sorteio>Continuar</button>' : "";
    sorteio.innerHTML = `<div class="sorteio-centro"><div class="sorteio-baralho" aria-hidden="true"></div><strong>${titulo}</strong></div>${lados}${continuar}`;
    if (!animar) return;

    const centro = elemento => {
      const { x, y, width, height } = elemento.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    };
    const origem = centro(sorteio.querySelector(".sorteio-baralho"));
    for (const carta of sorteio.querySelectorAll(".sorteio-carta")) {
      const alvo = centro(carta);
      carta.animate([
        { transform: `translate(${origem.x - alvo.x}px, ${origem.y - alvo.y}px) scale(.68)`, opacity: 0 },
        { opacity: 1, offset: .22 },
        { transform: "none", opacity: 1 }
      ], { duration: 480, easing: "ease-out" });
      const faces = carta.querySelector(".carta-revelada");
      if (faces) {
        TD.relogio.agendar(() => {
          if (dialogo.open && faces.isConnected) this.somDaPartida.efeito("revelar-carta");
        }, 360);
        const virada = faces.animate([
          { transform: "rotateY(0deg)" },
          { transform: "rotateY(180deg)" }
        ], { duration: 320, delay: 360, fill: "backwards", easing: "ease-in-out" });
        virada.finished.catch(() => {}).then(() => { carta.disabled = false; });
      }
    }
  }

  async recolherCartaDaBatalha(botao) {
    const { sorteio, dialogo, conteudo } = this.combate;
    const focar = document.activeElement === botao;
    const animar = botao.hasAttribute("data-recolher-carta") && botao.animate &&
      !TD.animacoesReduzidas;
    let copia;
    if (animar) {
      const { left, top, width, height } = botao.getBoundingClientRect();
      copia = document.createElement("div");
      copia.className = "sorteio-carta carta-batalha-em-voo";
      copia.setAttribute("aria-hidden", "true");
      copia.style.setProperty("--cor-sorteio", getComputedStyle(botao).getPropertyValue("--cor-sorteio"));
      Object.assign(copia.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
      copia.innerHTML = botao.innerHTML;
      (sorteio.closest("dialog") || dialogo).appendChild(copia);
    }
    sorteio.replaceChildren();
    if (focar) {
      const decisao = conteudo.querySelector(":is(.decisao-devorar, .resposta-batalha) [data-combate='carta']");
      const proximaAcao = decisao || conteudo.querySelector(".batalha-dado-botao, [data-combate='continuar'], [data-combate='prosseguir-cartas']");
      (proximaAcao || conteudo.querySelector("button, [tabindex='0']"))?.focus({ preventScroll: !decisao });
    }
    if (!copia) return;
    try {
      await Interface.enviarCartasParaMao([copia]);
    } finally {
      copia.remove();
    }
  }

  consultaDeMagiaNaBatalha(nome, rotulo = rotuloDaCarta(nome)) {
    const descricao = efeitoDaCarta(nome);
    return `<button type="button" class="consulta-magia-batalha" data-consulta-batalha
      data-descricao="${nome} · ${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"
      aria-label="Consultar efeito de ${nome}">${rotulo}</button>`;
  }

  painelDeResposta({ pendente, resposta }) {
    const { nome, jogadorId, alvo, poder } = pendente;
    const jogador = this.estado.jogadores.find(j => j.id === jogadorId);
    const efeito = poder ? perfilCartaCombate(poder).texto : efeitoDaCarta(nome);
    const arte = poder ? arteMagiaBatalha(nome) : iconeDaCarta(nome);
    const unidade = !poder && alvo?.tipo ? this.estado.rotuloDaTropa(alvo) : "";
    return `<section class="resposta-batalha" style="--cor-autor:${jogador.cor}" aria-label="Reagir a ${nome}">
      <div class="anuncio-resposta" role="status">
        <div class="carta-adversaria">
          <small aria-label="${this.nomeDoJogador(jogadorId)}">${TD.brasao(jogador.faccao).outerHTML}</small>
          <strong>${nome}</strong>
          ${arte}
        </div>
        <p>${unidade ? `<b>Alvo · ${unidade}</b><br>` : ""}${resumoDaJogada(nome, efeito)}</p>
      </div>
      <div class="opcoes-resposta">
        <button type="button" data-combate="carta" data-nome-carta="${resposta}" title="${efeitoDaCarta(resposta)}">
          ${iconeDaCarta(resposta)}<span>Cancelar com <b>${resposta}</b></span>
        </button>
        <button type="button" data-combate="prosseguir-cartas">Não reagir</button>
      </div>
    </section>`;
  }

  cartaDeEfeitoNaBatalha(nome) {
    return this.consultaDeMagiaNaBatalha(nome, `${iconeDaCarta(nome)}<span>${nome}</span>`);
  }

  selosDeCartasResolvidas({ cartas, rodada, encerrada }, jogadorId, ataque) {
    if (encerrada) return [];
    const ativas = {
      "Lanças Envenenadas": () => cartas.rerrolagens.has(jogadorId) || Boolean(ataque?.dadosIniciais),
      "Tambores de Guerra": () => cartas.tambores.get(jogadorId) === "Tambores de Guerra",
      Rugido: () => cartas.tambores.get(jogadorId) === "Rugido",
      Ciclone: alvo => cartas.ciclones.has(alvo.id),
      "Força Berserker": () => cartas.furia.has(jogadorId),
      Prender: alvo => cartas.presas.has(alvo),
      "Teia Funesta": alvo => cartas.presas.has(alvo),
      "Martelos da Tempestade": () => cartas.martelos?.has(jogadorId) || Boolean(ataque?.indicesMartelos?.length),
      "Nuvem": () => cartas.nuvem,
      "Maldição": () => ataque?.defender != null,
      "Frenesi Profano": () => cartas.frenesi.has(jogadorId),
      "Defender": () => ataque?.defender != null,
      "Brasa Arcana": () => ataque?.reducao > 0 || cartas.brasas.has(jogadorId),
      "Gume Lunar": () => ataque?.inicioGumeLunar !== undefined,
      "Mira Certeira": (_, rodadaDaCarta) => rodadaDaCarta === rodada,
      "Selo Funesto": () => Boolean(ataque?.seloFunesto),
      Devorar: alvo => cartas.devoradas.has(alvo.id),
      Pilhagem: (_, rodadaDaCarta) => rodadaDaCarta === rodada
    };
    const jogadas = new Map(cartas.historico.filter(carta => {
      const lado = carta.nome === "Ciclone" && !carta.cancelada ? carta.alvo.jogadorId : carta.jogadorId;
      return lado === jogadorId;
    }).map(carta => [carta.nome, carta]));
    const selo = (nome, classe, descricao = efeitoDaCarta(nome)) => {
      const icone = ICONES_DAS_CARTAS[nome];
      return this.seloDoPerfil(`batalha-${jogadorId}-${icone || encodeURIComponent(nome)}`, nome,
        `${nome} · ${descricao}`, icone ? `ic-carta-${icone}` : null, classe, "", false);
    };
    return [...jogadas.values()].flatMap(({ nome, alvo, cancelada, resposta = "Dispersar Magia", ganhos, rodada: rodadaDaCarta }) => {
      if (cancelada && rodadaDaCarta === (rodada || cartas.rodada)) {
        // Estes três selos são montados separadamente na faixa de habilidades.
        if (!ativas[nome] && !["Fogo Interior", "Polimorfo", "Invisibilidade"].includes(nome) &&
            !statusDeCombate.some(s => s.faixa && s.nome === nome)) return [];
        return [`<span class="selos-contra-magia" role="group" aria-label="${nome} cancelada por ${resposta}">
          ${selo(nome, "selo-magia-resolvida selo-magia-anulada", `Cancelada por ${resposta}.${ICONES_DAS_CARTAS[nome] ? " " + efeitoDaCarta(nome) : ""}`)}
          ${selo(resposta, "selo-magia-resolvida selo-dispersar", `Cancelou ${nome}. ${efeitoDaCarta(resposta)}`)}</span>`];
      }
      const descricao = ganhos?.dados ? `${TD.Experiencia.efeitos[nome]} Dados ${ganhos.dados.join(", ")}. Baixas evitadas ${ganhos.baixasEvitadas}.` : undefined;
      return !cancelada && ativas[nome]?.(alvo, rodadaDaCarta) ? [selo(nome, "selo-magia-resolvida aplicada", descricao)] : [];
    });
  }

  cartasDoLadoDaBatalha({ cartas, rolando, encerrada }, jogador, nomeDaFaccao, posicao, selecionada) {
    const { pendente } = cartas;
    const jogadas = [];
    if (pendente?.jogadorId === jogador.id) {
      jogadas.push(`<li class="magia-pendente" role="status">${pendente.executar ? arteMagiaBatalha(pendente.nome) + pendente.nome : this.cartaDeEfeitoNaBatalha(pendente.nome)}
        <span class="somente-leitor">Aguardando resolução${!pendente.executar && pendente.alvo?.tipo ? ` · ${this.estado.rotuloDaTropa(pendente.alvo)}` : ""}</span></li>`);
    }
    if (jogador === this.jogadorHumano && !rolando && !encerrada) {
      if (selecionada) {
        const instrucao = typeof selecionada.alvos[0] === "object" ? "Escolha uma tropa destacada no mapa." : "Toque no brasão destacado.";
        jogadas.push(`<li class="instrucao-alvo-batalha" role="status">${this.cartaDeEfeitoNaBatalha(selecionada.nome)}<span>${instrucao}</span></li>`);
      } else {
        const opcoes = pendente ? (pendente.responde === jogador.id && pendente.nome !== "Devorar" ? [{ nome: cartas.resposta }] : []) : cartas.opcoes(jogador.id);
        const mao = this.estado.experiencia.get(jogador.id).mao;
        const proxima = cartas.janela && cartas.proximaCartaDeBaixa(jogador.id);
        if (proxima) opcoes.push({ nome: proxima });
        // Mantenha as cartas comuns nas mesmas posições e a prioridade da IA intacta.
        const magias = opcoes.filter(o => o.heroi).sort(porNivelDeMagia);
        for (const opcao of opcoes) {
          const { nome, heroi, custo } = opcao.heroi ? magias.shift() : opcao;
          if (heroi) {
            const mana = custo ? gotaMana() + custo : "Grátis";
            jogadas.push(`<li><button class="carta-vertical-jogavel poder-heroi" type="button"
              aria-label="${nome} · ${custo ? custo + " mana" : "Grátis"}" data-combate="poder" data-nome-carta="${nome}">
              ${arteMagiaBatalha(nome)}<b>${mana}</b><span>${nome}</span></button></li>`);
            continue;
          }
          const quantidade = mao.filter(carta => carta === nome).length;
          const consultar = pendente ? this.consultaDeMagiaNaBatalha(nome, "?") : "";
          jogadas.push(`<li>${this.cartaVerticalJogavel(nome, quantidade, nome === proxima)}${consultar}</li>`);
        }
      }
    }
    return jogadas.length ? `<ul class="cartas-confronto cartas-confronto-${posicao}" style="--cor-lado:${jogador.cor}"
      aria-label="Cartas de ${nomeDaFaccao}">${jogadas.join("")}</ul>` : "";
  }

  cartaVerticalJogavel(nome, quantidade, antecipada = false) {
    const acao = antecipada ? 'data-combate="carta" data-proxima-carta' : 'data-combate="carta"';
    return `<button type="button" class="carta-vertical-jogavel${["Escudo Antimagia", "Abolir Magia", "Expurgar", "Dispersar Magia"].includes(nome) ? "" : " habilidade-jogavel"}" ${acao} data-nome-carta="${nome}"
      title="${efeitoDaCarta(nome)}">${iconeDaCarta(nome)}<span>${nome}${quantidade > 1 ? ` ×${quantidade}` : ""}</span></button>`;
  }


  visaoDistante(vidente, criatura, consulta = false) {
    const estado = this.estado, id = vidente.jogadorId;
    const painel = document.createElement("dialog");
    painel.className = "painel-herois pagamento-mana visao-distante";
    painel.setAttribute("aria-label", "Visão Distante");
    painel.innerHTML = '<h2>Visão Distante</h2><p></p><div></div><footer><button>Fechar</button></footer>';
    const texto = painel.querySelector("p"), lista = painel.querySelector("div");
    const fechar = painel.querySelector("button");
    fechar.onclick = () => painel.close();
    if (criatura) {
      painel.classList.add("visao-criatura");
      painel.querySelector("h2").remove();
      texto.remove();
      const revelar = () => {
        if (estado.jogadorLocal?.id !== id || criatura.revelada ||
            estado.criaturas.get(criatura.territorioId) !== criatura ||
            (!consulta && !estado.podeEspiar(criatura))) return painel.close();
        if (!consulta) {
          vidente.visaoUsada = true;
          criatura.vistaPor ??= [];
          criatura.vistaPor.push(id);
          estado.eventos.emit("vidente:revelou");
        }
        const { imagem, nome } = TD.retratoCriatura(criatura);
        lista.innerHTML = `<article class="cartao-espiado">
          <img class="criatura-espiada" src="${imagem}" alt="">
          <strong>${nome}</strong>
          <span><svg viewBox="0 0 40 40"><use href="#ic-${criatura.tipo}"/></svg>${TD.Combate.nomeDaUnidade(criatura.tipo)}</span>
          <div><span>Força <b>${criatura.forca}</b></span><span>Dados <b>${criatura.dados}</b></span>
          <span>Pontos <b>${criatura.pontos}</b></span></div>
          <small>${iconeDeMagia("Visão Distante")} Só você pode ver</small>
        </article>`;
        if (!consulta) lista.firstElementChild.classList.add("revelando-criatura");
        fechar.focus();
      };
      if (consulta) revelar();
      else {
        lista.innerHTML = `<div class="carta-visao">${iconeDeMagia("Visão Distante")}
          <strong>Visão Distante</strong><span>Espiar criatura · Nível ${criatura.pontos}</span></div>`;
        const usar = document.createElement("button");
        usar.textContent = "Usar";
        usar.className = "usar-visao";
        usar.onclick = () => { usar.remove(); revelar(); };
        fechar.after(usar);
      }
    } else {
      const j = estado.batalhaAtual.cartas.janela;
      texto.textContent = this.nomeDoJogador(id) + " · Mover o Vidente para o campo de batalha? O terreno intermediário é ignorado.";
      const entrar = document.createElement("button");
      entrar.textContent = "Entrar";
      fechar.textContent = "Ficar";
      fechar.after(entrar);
      const decidir = mover => {
        painel.close();
        if (estado.batalhaAtual?.cartas.janela === j)
          estado.agirComCartaDeBatalha(id, "mao-inicial", null, mover);
      };
      fechar.onclick = () => decidir(false);
      entrar.onclick = () => decidir(true);
    }
    painel.onclose = () => painel.remove();
    document.body.append(painel);
    painel.showModal();
  }

  abrirMaoDeBatalha() {
    const estado = this.estado;
    const cartas = estado.batalhaAtual?.cartas;
    const j = cartas?.janela;
    if (j?.tipo !== "mao-inicial" || j.vez !== estado.jogadorLocal.id) return;
    const painel = document.createElement("dialog");
    painel.className = "painel-herois pagamento-mana mao-de-batalha";
    painel.setAttribute("aria-label", j.nome);
    painel.innerHTML = `<h2>${iconeDeMagia(j.nome)} ${j.nome}</h2><p></p><div></div><footer><button>Fechar</button><button>Estou pronto</button></footer>`;
    const [fechar, confirmar] = painel.querySelectorAll("button");
    const texto = painel.querySelector("p");
    const lista = painel.querySelector("div");
    fechar.onclick = () => painel.close();
    painel.onclose = () => painel.remove();
    const revelar = () => {
      if (j.nome === "Exploração") fechar.remove();
      texto.textContent = j.sifao ? "Escolha uma carta. O Mago poderá usar a mana dela nesta batalha." : j.descarte ? "Escolha uma carta da sua mão para descartar."
        : "Mão de " + this.nomeDoJogador(j.alvo);
      confirmar.textContent = j.descarte ? "Descartar" : "Continuar";
      confirmar.disabled = j.descarte;
      if (!j.descarte) lista.className = "cartinhas-mana";
      const animar = !TD.animacoesReduzidas;
      let indice;
      estado.experiencia.get(j.alvo).mao.forEach((nome, i) => {
        const linha = document.createElement("label");
        if (j.descarte) {
          const radio = document.createElement("input");
          radio.type = "radio";
          radio.name = "descarte";
          radio.onchange = () => { indice = i; confirmar.disabled = false; };
          linha.append(radio);
        }
        if (j.descarte) linha.append(nome + " · " + TD.Experiencia.mana(nome) + " mana");
        else linha.innerHTML = `${iconeDaCarta(nome)}<strong>${nome}</strong><b aria-label="${TD.Experiencia.mana(nome)} mana">${gotaMana()}${TD.Experiencia.mana(nome)}</b>`;
        lista.append(linha);
        if (animar && !j.descarte) linha.animate([
          { transform: "perspective(400px) rotateY(-85deg)", opacity: 0 },
          { transform: "perspective(400px) rotateY(0)", opacity: 1 }
        ], { duration: 320, delay: Math.min(i, 5) * 55, easing: "ease-out", fill: "backwards" });
      });
      confirmar.onclick = async () => {
        if (animar && j.descarte) {
          painel.inert = true;
          painel.oncancel = e => e.preventDefault();
          const escolhida = lista.children[indice];
          const origem = escolhida.getBoundingClientRect();
          const destino = painel.querySelector("h2").getBoundingClientRect();
          const dy = destino.top + destino.height / 2 - origem.top - origem.height / 2;
          await escolhida.animate(j.sifao ? [
            { boxShadow: "0 0 16px #44ffcb", background: "#15675e" },
            { transform: `translateY(${dy}px) scale(.08)`, opacity: 0, filter: "brightness(3)" }
          ] : [
            { boxShadow: "inset 0 -4px 8px #ffad32", background: "#83280d" },
            { clipPath: "inset(0 0 100%)", filter: "brightness(3)", opacity: 0 }
          ], { duration: 430, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
        }
        painel.remove();
        if (estado.batalhaAtual?.cartas.janela === j)
          estado.agirComCartaDeBatalha(j.vez, "mao-inicial", null, indice);
      };
    };
    if (estado.jogadores.filter(p => p.ehHumano).length > 1) {
      texto.textContent = "Passe o aparelho para " + this.nomeDoJogador(j.vez) + ".";
      confirmar.onclick = revelar;
    } else revelar();
    document.body.append(painel);
    painel.showModal();
  }

  prepararCaminharNoVento(poder, painel, mover, aviso) {
    const { conteudo } = this.combate;
    const mapa = conteudo.querySelector(".mapa-batalha");
    const ficha = mapa.querySelector(`[data-unidade="${poder.heroi.id}"]`);
    const janela = this.estado.batalhaAtual.cartas.janela;
    let destino;
    mapa.classList.add("destino-vento");
    mapa.closest(".vista-combate").classList.add("mapa-ampliado");
    ficha.classList.add("mestre-vento");
    // O herói precisa passar por cima dos terrenos durante o arraste.
    mapa.append(ficha.parentElement);
    ficha.parentElement.append(ficha);
    for (const unidade of mapa.querySelectorAll("[data-unidade]")) unidade.removeAttribute("tabindex");
    const retorno = { id: poder.heroi.territorioId, texto: "Origem · A magia será preservada" };
    const opcoes = [...poder.alvos, retorno];
    for (const alvo of opcoes) {
      const casa = mapa.querySelector(`[data-territorio="${alvo.id}"]`);
      if (alvo === retorno) casa.classList.add("origem-vento");
      casa.classList.add("alvo-territorio");
      casa.dataset.id = alvo.id;
      casa.dataset.combate = "alvo-carta";
      casa.setAttribute("role", "button");
      casa.setAttribute("tabindex", "0");
      casa.setAttribute("aria-label", this.nomeDoCampo(alvo.id) + " · " + alvo.texto);
    }
    const casas = [...mapa.querySelectorAll(".alvo-territorio")];
    const circulo = ficha.querySelector(":scope > circle");
    const origem = { x: circulo.cx.baseVal.value, y: circulo.cy.baseVal.value };
    let previa = origem;
    const posicionar = p => ficha.setAttribute("transform", `translate(${p.x-origem.x} ${p.y-origem.y})`);
    painel.escolherAlvo = id => {
      const alvo = opcoes.find(a => a.id === id);
      if (!alvo) return;
      destino = id;
      for (const casa of casas)
        casa.setAttribute("aria-pressed", casa.dataset.id === destino);
      const caixa = casas.find(c => c.dataset.id === id).querySelector(":scope > polygon").getBBox();
      previa = alvo === retorno ? origem : { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
      posicionar(previa);
      aviso.textContent = alvo.texto;
      mover.textContent = alvo === retorno ? "Não usar" : "Mover";
      mover.disabled = false;
    };
    mover.textContent = "Mover";
    mover.onclick = () => {
      if (destino === retorno.id) return this.cancelarEscolhaDeBatalha();
      if (destino && this.estado.batalhaAtual?.cartas.janela === janela)
        this.estado.agirComCartaDeBatalha(poder.heroi.jogadorId, "poder", poder.nome, { id: destino, indices: [] });
    };
    painel.querySelector(".cancelar-vento").onclick = () => this.cancelarEscolhaDeBatalha();
    ficha.onpointerdown = e => {
      if (!e.isPrimary) return;
      e.stopPropagation();
      ficha.setPointerCapture(e.pointerId);
      const local = ev => new DOMPoint(ev.clientX, ev.clientY).matrixTransform(mapa.getScreenCTM().inverse());
      const inicio = local(e);
      const pontos = [previa];
      const rastro = document.createElementNS(mapa.namespaceURI, "g");
      rastro.classList.add("rastro-vento");
      rastro.innerHTML = '<path/><path/><path/>';
      ficha.before(rastro);
      ficha.classList.add("arrastando-vento");
      ficha.onpointermove = ev => {
        if (ev.pointerId !== e.pointerId) return;
        const p = local(ev);
        const atual = { x: previa.x + p.x - inicio.x, y: previa.y + p.y - inicio.y };
        posicionar(atual);
        const ultimo = pontos[pontos.length - 1];
        const distancia = Math.hypot(atual.x - ultimo.x, atual.y - ultimo.y);
        if (distancia < 1) return;
        // Mesmo em gestos rápidos, mantenha amostras suficientes para as ondulações.
        const passos = Math.min(20, Math.ceil(distancia / 4));
        for (let i = 1; i <= passos; i++) pontos.push({
          x: ultimo.x + (atual.x - ultimo.x) * i / passos,
          y: ultimo.y + (atual.y - ultimo.y) * i / passos
        });
        if (pontos.length > 20) pontos.splice(0, pontos.length - 20);
        // Três linhas curvas acompanham o caminho do dedo em qualquer direção.
        const primeiro = pontos[0];
        const angulo = Math.atan2(atual.y - primeiro.y, atual.x - primeiro.x);
        const dx = -Math.sin(angulo), dy = Math.cos(angulo);
        [...rastro.children].forEach((linha, i) => {
          const desvio = (i - 1) * 3.2;
          const inicioLinha = Math.floor((pontos.length - 1) * [.22, 0, .12][i]);
          let d = `M${pontos[inicioLinha].x + dx * desvio} ${pontos[inicioLinha].y + dy * desvio}`;
          for (let j = inicioLinha + 1; j < pontos.length; j++) {
            const a = pontos[j-1], b = pontos[j];
            const t = (j - inicioLinha) / (pontos.length - 1 - inicioLinha);
            const curva = desvio * (1 - t * .45) + Math.sin(t * Math.PI * 2) * 3;
            d += ` Q${a.x + dx*curva} ${a.y + dy*curva} ${(a.x+b.x)/2 + dx*curva} ${(a.y+b.y)/2 + dy*curva}`;
          }
          linha.setAttribute("d", d + ` T${atual.x} ${atual.y}`);
        });
      };
      ficha.onpointerup = ficha.onpointercancel = ficha.onlostpointercapture = ev => {
        if (ev.pointerId !== e.pointerId) return;
        ficha.onpointermove = ficha.onpointerup = ficha.onpointercancel = ficha.onlostpointercapture = null;
        ficha.classList.remove("arrastando-vento");
        if (TD.animacoesReduzidas) rastro.remove();
        else rastro.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished.catch(() => {}).then(() => rastro.remove());
        if (ev.type === "pointerup") {
          const p = local(ev);
          const casa = casas.find(c => c.querySelector(":scope > polygon").isPointInFill(p));
          if (casa) return painel.escolherAlvo(casa.dataset.id);
        }
        posicionar(previa);
      };
    };
  }

  montarCartasDeMana(lista, mao, atualizar) {
    mao.forEach((carta, i) => {
      const mana = TD.Experiencia.mana(carta);
      if (!mana) return;
      const linha = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = i;
      input.onchange = () => atualizar(input.checked ? linha.querySelector(".gota-mana") : null, mana);
      input.setAttribute("aria-label", `${carta} · ${mana} mana`);
      linha.innerHTML = `${iconeDaCarta(carta)}<strong>${carta}</strong><b>${gotaMana()}${mana}</b>`;
      linha.prepend(input);
      lista.append(linha);
    });
  }

  prepararCartaDeCombate(nome) {
    const { conteudo, sorteio } = this.combate;
    const painel = conteudo.querySelector(".explicacao-alvo");
    const usar = painel.querySelector(":scope > button");
    const aviso = painel.querySelector(":scope > b");
    const lista = painel.querySelector(".cartinhas-mana");
    const id = this.jogadorHumano.id;
    const carta = this.opcaoParaConsulta(this.estado.batalhaAtual.cartas, id, nome);
    if (painel.classList.contains("previa-cura")) {
      usar.textContent = "Usar";
      usar.hidden = usar.disabled = false;
      painel.escolherAlvo = (id, dado) => {
        const origem = dado?.closest("[data-dados-batalha]").dataset.dadosBatalha;
        const indice = dado?.dataset.indice;
        this.atualizarCombate(nome);
        const alvo = dado
          ? conteudo.querySelector(`[data-dados-batalha="${origem}"] .alvo-dado-cura[data-indice="${indice}"]`)
          : conteudo.querySelector(`.tropa-alvo-carta[data-id="${CSS.escape(id)}"]`);
        if (alvo) {
          this.usarCartaDeBatalhaNoAlvo(id, dado ? alvo : null);
          alvo.focus({ preventScroll: true });
        }
      };
      usar.onclick = () => {
        this.atualizarCombate(nome);
        conteudo.querySelector('[data-combate="alvo-carta"]')?.focus({ preventScroll: true });
      };
      return;
    }
    if (carta.movimento) return this.prepararCaminharNoVento(carta, painel, usar, aviso);
    if (carta.antecipada) {
      usar.textContent = nome === "Mira Certeira" && !this.estado.tronoGelado ? "Escolher alvo" : "Avançar";
      usar.disabled = false;
      const avancar = () => {
        this.cartaDeBatalhaAberta = null;
        this.prosseguirNoCombate(nome);
      };
      usar.onclick = avancar;
      if (nome === "Mira Certeira") painel.escolherAlvo = valor => {
        avancar();
        if (this.cartaDeBatalhaAberta === nome && this.estado.batalhaAtual?.cartas.janela?.tipo === "antes-baixa" &&
            conteudo.querySelector(`.tropa-alvo-carta[data-id="${CSS.escape(valor)}"]`))
          this.usarCartaDeBatalhaNoAlvo(valor);
      };
      return;
    }
    const { tipo } = perfilCartaCombate(carta);
    const mao = [...this.estado.experiencia.get(id).mao];
    if (carta.sifao) mao.push(carta.sifao);
    const alvos = carta.alvos;
    if (tipo === "cura") {
      painel.classList.add("cura-defensiva");
      const dano = conteudo.querySelector(".alvo-dado-cura");
      const ferido = alvos.some(a => a.unidade);
      aviso.textContent = dano && ferido ? "Toque no dado para evitar uma baixa ou no herói ferido para curá-lo."
        : dano ? "Toque no dado para evitar uma baixa." : ferido ? "Toque no herói ferido para curá-lo." : "";
      for (const a of alvos) {
        if (a.unidade || conteudo.querySelector(`.alvo-dado-cura[data-id="${a.jogadorId}"]`)) continue;
        const opcao = document.createElement("button");
        opcao.type = "button";
        opcao.textContent = a.texto;
        opcao.dataset.combate = "alvo-carta";
        opcao.dataset.id = a.jogadorId;
        aviso.append(opcao);
      }
    }
    const corrente = carta.area === "corrente";
    const escolhidos = new Map();
    const casas = corrente ? new Set(alvos.map(a => a.territorio)).size : 0;
    const chave = a => String(tipo === "cura" && !a.unidade ? a.jogadorId : a?.id ?? a);
    let alvo = tipo === "direto" ? alvos[0] : undefined;
    if (carta.ressurreicao) {
      alvo = undefined;
      painel.classList.add("ressurreicao");
      const tropas = alvos.filter(a => a.tropas.length === 1).map(a => a.tropas[0]);
      const limite = Math.max(...alvos.map(a => a.tropas.length));
      const escolha = document.createElement("div");
      escolha.className = "mortas-paladino";
      const selecionadas = new Set();
      const jogador = this.jogadorHumano;
      for (const u of tropas) {
        const nivel = this.estado.perfilUnidade(u.tipo, id).nivel;
        const nome = this.estado.rotuloDaTropa(u, nivel) + " #" + u.numero;
        const botao = document.createElement("button");
        botao.type = "button";
        botao.title = nome;
        botao.setAttribute("aria-label", nome);
        botao.setAttribute("aria-pressed", "false");
        botao.innerHTML = `<svg viewBox="0 0 40 40" color="${jogador.cor}"><use href="#${this.iconeDaTropa(u, jogador, nivel)}"/></svg>#${u.numero}`;
        botao.onclick = () => {
          if (selecionadas.has(u)) selecionadas.delete(u);
          else selecionadas.add(u);
          botao.setAttribute("aria-pressed", String(selecionadas.has(u)));
          alvo = alvos.find(a => a.tropas.length === selecionadas.size && a.tropas.every(t => selecionadas.has(t)));
          for (const b of escolha.children) b.disabled = selecionadas.size >= limite && b.getAttribute("aria-pressed") === "false";
          aviso.textContent = selecionadas.size + "/" + limite;
          atualizar();
        };
        escolha.append(botao);
      }
      aviso.textContent = "0/" + limite;
      aviso.after(escolha);
    }
    let sacrificio = null;
    const indices = () => [...lista.querySelectorAll("input:checked")].map(el => Number(el.value));
    const atualizar = (origem, valor) => {
      usar.disabled = alvo === undefined;
      painel.classList.toggle("aguarda-alvo", !carta.ressurreicao && alvo === undefined);
      if (!lista) return;
      lista.inert = usar.disabled;
      if (sacrificio) {
        usar.disabled ||= !alvo?.operarios?.length && alvo?.fichas?.length === 1 && alvo.fichas[0] === sacrificio;
        mostrarMana(usar, carta.custo, carta.custo, origem, carta.custo, true);
        return;
      }
      const total = indices().reduce((s, i) => s + TD.Experiencia.mana(mao[i]), 0);
      usar.disabled ||= total < carta.custo;
      if (carta.sifao && TD.Experiencia.mana(carta.sifao) >= carta.custo) {
        const reserva = lista.lastElementChild.querySelector("input");
        for (const input of lista.querySelectorAll("input"))
          input.disabled = input === reserva ? !reserva.checked && total > 0 : reserva.checked;
      }
      mostrarMana(usar, total, carta.custo, origem, valor);
    };
    if (lista) {
      for (const u of carta.sacrificios || []) {
        const botao = document.createElement("button");
        botao.className = "oferta-ritual";
        botao.setAttribute("aria-pressed", "false");
        const jogador = this.estado.jogadores.find(j => j.id === u.jogadorId);
        const icone = u.invocador ? "ic-inv-" + arteInvocacao[u.nome]
          : this.iconeDaTropa(u, jogador, this.estado.perfilUnidade(u.tipo, jogador.id).nivel);
        const nome = this.estado.rotuloDaTropa(u);
        const numero = u.numero == null ? "" : " #" + u.numero;
        botao.setAttribute("aria-label", "Ritual Sombrio · Sacrificar " + nome + numero);
        botao.title = nome + numero;
        botao.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>
          <span>Sacrificar${numero}</span>`;
        botao.onclick = () => {
          sacrificio = sacrificio === u ? null : u;
          for (const outro of lista.querySelectorAll("button"))
            outro.setAttribute("aria-pressed", String(!!sacrificio && outro === botao));
          for (const input of lista.querySelectorAll("input")) input.checked = false;
          atualizar(sacrificio ? botao.querySelector("svg") : null);
        };
        lista.append(botao);
      }
      if (carta.custo) this.montarCartasDeMana(lista, mao, (origem, valor) => {
        sacrificio = null;
        for (const botao of lista.querySelectorAll("button")) botao.setAttribute("aria-pressed", "false");
        atualizar(origem, valor);
      });
      if (carta.sifao) {
        const reserva = lista.lastElementChild;
        reserva.querySelector("strong").textContent = "Sifão · " + carta.sifao;
        reserva.querySelector("input").setAttribute("aria-label", "Sifão de Mana · " + carta.sifao);
      }
    }
    if (tipo === "casa") {
      for (const casa of conteudo.querySelectorAll(".mapa-batalha [data-territorio]")) {
        const opcao = alvos.find(a => chave(a) === casa.dataset.territorio);
        if (!opcao) continue;
        casa.classList.add("alvo-territorio");
        casa.dataset.combate = "alvo-carta";
        casa.dataset.id = chave(opcao);
        casa.setAttribute("role", "button");
        casa.setAttribute("tabindex", "0");
        casa.setAttribute("aria-label", `Escolher casa com ${opcao.inimigos} inimigos e ${opcao.amigos} aliados`);
        for (const ficha of casa.querySelectorAll(".tropa-consulta")) ficha.removeAttribute("tabindex");
      }
    }
    let dadoCura;
    painel.escolherAlvo = (valor, dado) => {
      const candidato = alvos.find(a => chave(a) === valor);
      if (candidato == null) return;
      if (corrente) {
        escolhidos.set(candidato.territorio, candidato.id);
        alvo = escolhidos.size === casas ? { id: [...escolhidos.values()] } : undefined;
        for (const el of conteudo.querySelectorAll(".tropa-alvo-carta"))
          el.setAttribute("aria-pressed", String([...escolhidos.values()].some(id => String(id) === el.dataset.id)));
        aviso.textContent = escolhidos.size + " de " + casas + " casas · Toque para trocar o alvo";
        atualizar();
        return;
      }
      alvo = candidato;
      dadoCura = dado;
      for (const el of conteudo.querySelectorAll('[data-combate="alvo-carta"]'))
        el.setAttribute("aria-pressed", String(dado ? el === dado : !el.matches(".alvo-dado-cura") && el.dataset.id === valor));
      delete aviso.dataset.anterior;
      if (tipo === "casa") aviso.textContent = `${alvo.inimigos} inimigos · ${alvo.amigos} aliados na área` +
        (alvo.operarios?.length ? " · Operários: " + alvo.operarios.length : "");
      else if (tipo === "cura") aviso.textContent = alvo.texto;
      else if (tipo === "faccao") aviso.textContent = "Alvo · " + this.nomeDoJogador(alvo);
      else aviso.textContent = "Alvo · " + this.estado.rotuloDaTropa(alvo.unidade ?? alvo.fichas?.[0] ?? alvo);
      atualizar();
    };
    atualizar();
    usar.onclick = () => {
      sorteio.replaceChildren();
      if (carta.heroi) {
        this.estado.agirComCartaDeBatalha(id, "poder", nome, {
          id: alvo.id, dadoCura: dadoCura && { origem: Number(dadoCura.closest("[data-dados-batalha]").dataset.dadosBatalha), indice: Number(dadoCura.dataset.indice) },
          indices: sacrificio ? [] : indices(), sacrificio: sacrificio?.id ?? null
        });
      } else this.estado.agirComCartaDeBatalha(id, "jogar", nome, alvo == null ? undefined : tipo === "cura" ? alvo.id : chave(alvo));
    };
  }

  selecionarCartaDeBatalha(nome) {
    const estado = this.estado;
    const cartas = estado.batalhaAtual?.cartas;
    if (!cartas?.janela) return;
    const jogadorId = this.jogadorHumano.id;
    if (cartas.pendente && nome === cartas.resposta) {
      this.combate.sorteio.replaceChildren();
      estado.agirComCartaDeBatalha(jogadorId, "dispersar");
      return;
    }
    const opcao = this.opcaoParaConsulta(cartas, jogadorId, nome);
    if (!opcao) return;
    this.combate.sorteio.replaceChildren();
    this.cartaDeBatalhaAberta = nome;
    this.atualizarCombate();
    const { conteudo } = this.combate;
    (conteudo.querySelector(".previa-cura .btn-avancar") || conteudo.querySelector('[data-combate="alvo-carta"]'))?.focus({preventScroll:true});
  }

  usarCartaDeBatalhaNoAlvo(id, dado) {
    this.combate.conteudo.querySelector(".explicacao-alvo")?.escolherAlvo(id, dado);
  }

  cancelarEscolhaDeBatalha() {
    const nome = this.cartaDeBatalhaAberta;
    this.cartaDeBatalhaAberta = null;
    this.atualizarCombate();
    this.combate.conteudo.querySelector(`[data-nome-carta="${nome}"]`)?.focus();
  }

  opcaoParaConsulta(cartas, id, nome) {
    const atual = cartas.opcoes(id).find(carta => carta.nome === nome);
    if (atual) return atual;
    if (cartas.proximaCartaDeBaixa(id) === nome) {
      const alvos = nome === "Mira Certeira" && !this.estado.tronoGelado ? this.estado.batalhaAtual.ataques
        .filter(a => a.jogadorId && !this.estado.saoAliados(id, a.jogadorId))
        .flatMap(a => this.estado.alvosDaBaixa(a.jogadorId)) : [];
      return { nome, alvos, antecipada: true };
    }
  }

  antesDosDados(janela) { return janela.tipo === "inicio" || janela.tipo === "rodada" || janela.tipo === "dados"; }

  prosseguirNoCombate(proximaCarta = null) {
    const batalha = this.estado.batalhaAtual;
    if (!batalha?.cartas.janela) return;
    const { janela, pendente } = batalha.cartas;
    const id = this.jogadorHumano.id;
    const resolver = !proximaCarta && batalha.cartas.proximaCartaDeBaixa(id);
    const rolarEmSeguida = !pendente && this.antesDosDados(janela);
    const mudou = this.estado.agirComCartaDeBatalha(id, pendente ? "aceitar" : resolver ? "resolver-baixas" : "passar");
    if (mudou && proximaCarta && this.estado.batalhaAtual === batalha && !batalha.cartas.pendente &&
        batalha.cartas.janela?.vez === id && batalha.cartas.opcoes(id).some(c => c.nome === proximaCarta))
      this.selecionarCartaDeBatalha(proximaCarta);
    if (mudou && rolarEmSeguida && !batalha.encerrada && !batalha.cartas.janela) this.rolarDadosDoCombate();
  }

  rolarDadosDoCombate() {
    this.combate.sorteio.replaceChildren();
    this.estado.rolarBatalha(undefined, async ataques => {
      if (!ataques.some(ataque => ataque.dados.length)) return;
      const tipo = this.estado.batalhaAtual.tipoAtaque;
      await this.animarDadosBatalha(ataques);
      this.somDaPartida.efeito(`ataque-${tipo}`);
    });
  }

  animarGolpesDasTropas(ataques, batalha) {
    const mapa = this.combate.conteudo.querySelector(".mapa-batalha");
    const campo = mapa?.querySelector(`[data-territorio="${batalha.campoId}"] > polygon`)?.getBBox();
    if (!campo) return;
    const vistas = new Set();
    for (const { jogadorId, dados } of ataques) {
      if (!dados.length) continue;
      const sentido = batalha.atacantes.includes(jogadorId) ? 1 : -1;
      const tropas = this.estado.unidadesParaAtaque(jogadorId, batalha.tipoAtaque, batalha.ordemDaRolagem);
      // Criaturas repetem o ID. As primeiras fichas podem estar sob Polimorfo.
      const criaturas = jogadorId === 0 && tropas.length
        ? [...new Set(tropas)].flatMap(u => [...mapa.querySelectorAll(seletorFichaDeCombate(u.id))]
          .filter(f => f.dataset.magiaAtiva !== "Ciclone")
          .slice(batalha.cartas.transformadasPorCriatura.get(u.id) || 0))
        : null;
      for (const [i, u] of tropas.entries()) {
        const ficha = criaturas ? criaturas[i] : mapa.querySelector(seletorFichaDeCombate(u.id));
        const c = ficha?.querySelector(":scope > circle");
        if (!c || vistas.has(ficha)) continue;
        vistas.add(ficha);
        const x = c.cx.baseVal.value, y = c.cy.baseVal.value;
        // A baixa ainda será escolhida. Mire na frente do exército rival.
        const dx = campo.x + campo.width / 2 - x;
        const dy = campo.y + campo.height / 2 + sentido * 6 - y;
        const angulo = Math.atan2(dy, dx) * 180 / Math.PI;
        const tiro = u.tipo === "distancia";
        const distancia = Math.hypot(dx, dy);
        const efeito = document.createElementNS(mapa.namespaceURI, "g");
        efeito.setAttribute("transform", `translate(${x} ${y}) rotate(${angulo})`);
        efeito.setAttribute("pointer-events", "none");
        efeito.setAttribute("aria-hidden", "true");
        efeito.classList.add(tiro ? "disparo-tropa" : "golpe-tropa");
        efeito.innerHTML = tiro
          ? '<path d="M-12 0L-3 -0.7L-4 -2L1 0L-4 2L-3 .7Z" fill="#fff4b0" stroke="#a75916" stroke-width=".35"/>'
          : '<path d="M0 -8Q10 -2 1 8Q6 0 0 -8Z" fill="#fffce3" stroke="#eab959" stroke-width=".45"/>';
        mapa.append(efeito);
        const avanco = Math.min(4, distancia * .32);
        const mover = n => `translateX(${n}px)`;
        efeito.firstElementChild.animate([
          { transform: mover(tiro ? 0 : avanco) + (tiro ? "" : " rotate(-45deg)"), opacity: 0 },
          { opacity: 1, offset: .22 },
          { opacity: 1, offset: .74 },
          { transform: mover(tiro ? distancia : avanco + 5) + " rotate(0deg)", opacity: 0 }
        ], { duration: 340, easing: "ease-out" }).finished.catch(() => {}).then(() => efeito.remove());
        if (!tiro && distancia) ficha.animate([
          { translate: "0 0" },
          { translate: `${dx * avanco / distancia}px ${dy * avanco / distancia}px`, offset: .4 },
          { translate: "0 0" }
        ], { duration: 320, easing: "ease-in-out" });
      }
    }
  }

  async animarDadosBatalha(ataques) {
    const duracao = 360;
    const batalha = this.estado.batalhaAtual;
    await this.filaDePontos;
    this.somDaPartida.rolar(true);
    if (TD.animacoesReduzidas) return;
    const animacoes = [], lancamentos = [], impactos = [];
    let tocouRerrolagem = false;
    for (const { jogadorId, dados, dadosIniciais, forca: base, ataqueDeArea: areaBase, tambores, perfisPorDado, indiceExtra, indicesFogo, indicesMartelos, indicesFrenesi, flechasAtivas, dadosInvocados, indiceHeroi, dadosHeroi = 1, geloTocas = 0, forcaHeroi, areaHeroi, reducao = 0, tocas = 0 } of ataques) {
      const grupo = this.combate.conteudo.querySelector(`[data-dados-batalha="${jogadorId}"]`);
      if (!grupo) continue;
      const selo = tipo => this.combate.conteudo.querySelector(`[data-consulta-batalha="batalha-${jogadorId}-${tipo}"]`);
      const gelado = batalha.cartas.gelo.has(jogadorId);
      for (const [indice, valor] of dados.entries()) {
        const dado = document.createElement("span");
        const { forca, ataqueDeArea } = perfisPorDado?.[indice] ?? { forca: base, ataqueDeArea: areaBase };
        const especial = dadosInvocados?.[indice]?.forca ?? (indice >= indiceHeroi && indice < indiceHeroi + dadosHeroi ? forcaHeroi : null);
        const fogo = indicesFogo?.includes(indice);
        const martelos = indicesMartelos?.includes(indice);
        const frenesi = indicesFrenesi?.includes(indice);
        dado.className = frenesi || martelos || fogo || indice === indiceExtra ? "dado-batalha dado-extra" : "dado-batalha";
        if (dadoDeFlechas(indice, indiceHeroi, dadosHeroi, flechasAtivas)) dado.classList.add("dado-extra", "dado-flechas");
        dado.setAttribute("aria-hidden", "true");
        dado.innerHTML = faceDoDado((indice + jogadorId) % 6 + 1);
        grupo.appendChild(dado);
        const flecha = dado.classList.contains("dado-flechas");
        if (frenesi || martelos || fogo || flecha || indice === indiceExtra) {
          dado.style.visibility = "hidden";
          lancamentos.push(async () => {
            const fonte = frenesi ? selo("frenesi") : martelos ? selo("martelos-tempestade") : fogo ? selo("fogo-interior") : flecha ? this.combate.conteudo.querySelector(`.bonus-flechas[data-autora="${jogadorId}"]`) : selo("sede");
            if (!flecha) fonte?.animate([
              { filter: "none" }, { filter: "drop-shadow(0 0 8px red) brightness(1.8)" }, { filter: "none" }
            ], { duration: 500 });
            const arte = frenesi ? iconeDaCarta("Frenesi Profano") : martelos ? iconeDaCarta("Martelos da Tempestade") : fogo ? iconeDaCarta("Fogo Interior") :
              flecha ? iconeVetorialDeMagia("Flechas Ardentes") : faceDoDado(6);
            const tipo = frenesi ? "frenesi" : martelos ? "martelos" : fogo ? "fogo-interior" : flecha ? "flecha" : "sede";
            await this.voarEfeito(fonte, dado, arte, tipo, 470, flecha && indice === indiceHeroi + 2 ? 160 : 0);
            dado.style.visibility = "";
          });
        }
        const revelar = () => {
          const area = indice >= indiceHeroi && indice < indiceHeroi + dadosHeroi ? Boolean(areaHeroi) : dadosInvocados?.[indice] ? tambores : ataqueDeArea;
          const toca = indice >= dados.length - tocas;
          const baixas = toca ? Number(valor + geloTocas <= 2) : TD.Combate.baixasPorDado(valor, especial ?? forca, area, reducao);
          const congelar = gelado && !baixas && (toca ? valor <= 2 : TD.Combate.baixasPorDado(valor, especial ?? forca, area, reducao + 1));
          const aura = baixas === 2 && areaHeroi === "Aura de Precisão" && indice >= indiceHeroi && indice < indiceHeroi + dadosHeroi;
          dado.innerHTML = faceDoDado(valor);
          dado.classList.toggle("acerto", baixas > 0 || Boolean(congelar));
          if (congelar || aura) impactos.push(async () => {
            const fonte = aura ? selo("area") : this.combate.conteudo.querySelector(".bonus-gelo");
            const arte = aura ? iconeVetorialDeMagia(areaHeroi) : '<svg viewBox="0 0 32 32" stroke="#cbfaff" stroke-width="2.6" fill="none"><path d="M16 1V31M3 8L29 24M3 24L29 8M10 5L16 10L22 5M10 27L16 22L22 27"/></svg>';
            await this.voarEfeito(fonte, dado, arte, aura ? "precisao" : "cristal", 490);
            if (aura) dado.dataset.baixas = "2";
            else dado.classList.remove("acerto");
            dado.classList.add(aura ? "precisao-aplicada" : "acerto-congelado");
            await dado.animate([{ filter: "brightness(2)" }, { filter: "none" }], { duration: 400 }).finished.catch(() => {});
          });
          else if (baixas === 2) dado.setAttribute("data-baixas", "2");
        };
        if (!dado.animate) {
          revelar();
          continue;
        }
        animacoes.push(async () => {
          await girarDado(dado, indice, duracao, Math.min(indice, 6) * 65);
          const original = dadosIniciais?.[indice];
          if (original - reducao > (especial ?? forca)) {
            dado.innerHTML = faceDoDado(original);
            dado.classList.add("dado-rerrolado");
            if (!tocouRerrolagem) {
              tocouRerrolagem = true;
              this.somDaPartida.rolar();
            }
            await girarDado(dado, indice, 300);
          }
          revelar();
        });
      }
    }
    await Promise.all(lancamentos.map(lancar => lancar()));
    this.animarGolpesDasTropas(ataques, batalha);
    await Promise.all(animacoes.map(girar => girar()));
    await Promise.all(impactos.map(aplicar => aplicar()));
  }

  abrirCidade(id, acao) {
    if (this.cartao.dialogo.open || this.cartaoAdversario.dialogo.open) return;
    const cidade = this.estado.tabuleiro.cidades.get(id);
    const jogador = this.estado.jogadores.find(j => j.faccao === cidade?.faccao);
    if (!jogador) return;
    if (jogador === this.estado.jogadorAtual) {
      if (this.escolhendoForte) this.estado.eventos.emit("forte:alternar-escolha");
      else this.fecharBotaoForteNoMapa();
    }
    const { dialogo } = jogador === this.jogadorHumano ? this.cartao : this.cartaoAdversario;
    this.evolucaoConsultada = null;
    this.modoCidade = null;
    this.zoomDaCidade = 100;
    this.vagasDeTreinoSelecionadas.clear();
    this.limparTiposDaCompra();
    if (this.rascunhoObras && jogador === this.estado.jogadorAtual && this.estado.fase === "compra") {
      this.modoCidade = "construcao";
      this.tiposSelecionadosNaCompra = new Set(this.rascunhoObras.tipos);
      this.equipesDeObra = this.rascunhoObras.equipes;
      this.fortesMarcados = this.rascunhoObras.fortes;
      this.rascunhoObras = null;
    }
    this.cidadeAberta = { cidade, jogador, acao };
    this.atualizarCidade();
    dialogo.showModal();
    if (dialogo === this.cartao.dialogo && !this.cartao.encerrarTurno.hidden) {
      this.cartao.encerrarTurno.focus({ preventScroll: true });
    } else if (acao === "reforcos" || acao === "obras") {
      const seletor = acao === "reforcos" ? "[data-colocar-reforco]" : "[data-concluir-obra]";
      this.cartao.edificiosPorTipo.querySelector(seletor)?.focus();
    }
  }

  atualizarForte() {
    const { dialogo, opcoes } = this.cartaoForte;
    const jogador = this.estado.jogadorAtual;
    const forte = this.estado.fortes.find(f => f.id === this.forteAberto);
    const reforcos = jogador.ehHumano ? this.estado.reforcosParaForte(forte) : [];
    if (!reforcos.length) {
      this.forteAberto = null;
      if (dialogo.open) {
        dialogo.close();
        if (!this.el.botao.disabled) this.el.botao.focus();
      }
      return;
    }

    const anexos = this.estado.construcoesDoJogador(jogador.id);
    opcoes.innerHTML = reforcos.map(({ tipo, quartelId }) => {
      const anexo = anexos.find(obra => obra.id === quartelId);
      const unidade = tipo === "operario" ? "Operário" : TD.Combate.nomeDaUnidade(tipo);
      const nivel = tipo === "operario" ? null : this.estado.perfilUnidade(tipo, jogador.id).nivel;
      const origem = anexo ? (tipo === "infantaria" ? `Quartel anexo ${anexo.numero - 1}` : `Edifício ${anexo.numero}`) : "";
      const nome = [unidade, nivel && `nível ${nivel}`, origem].filter(Boolean).join(" · ");
      return `<button type="button" data-reforco="${tipo}"${quartelId ? ` data-quartel="${quartelId}"` : ""}
        aria-label="${nome}" title="${nome}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, nivel)}"/></svg>
      </button>`;
    }).join("");
    if (!dialogo.open) dialogo.showModal();
    else if (!dialogo.contains(document.activeElement)) opcoes.querySelector("button")?.focus();
  }

  acaoDaCidade(acao, quartelId, localDoReforco) {
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador?.ehHumano || jogador !== this.estado.jogadorAtual || !this.cartao.dialogo.open) return false;
    const destino = localDoReforco ?? this.cidadeAberta.cidade.territorio;
    if (acao === "colocarHeroi") return this.colocarHeroiDoAltar(destino);
    if (acao === "colocarOperario") return this.estado.colocarOperario(jogador.id, destino);
    if (acao === "colocarInfantaria") return this.estado.colocarInfantaria(jogador.id, quartelId, destino);
    if (acao === "colocarDistancia") return this.estado.colocarDistancia(jogador.id, quartelId, destino);
    if (acao === "colocarVoadora") return this.estado.colocarVoadora(jogador.id, quartelId, destino);
    return this.estado[acao](jogador.id, quartelId);
  }

  locaisDoReforcoNaCidade(tipo, id) {
    if (tipo === "heroi") return this.estado.locaisDoHeroi();
    if (tipo === "operarios") return this.estado.locaisParaColocarOperario();
    return this.estado[`locaisParaColocar${EDIFICIOS_DA_CIDADE[tipo].classe}`](id);
  }

  selecionarReforcoNaCidade(reforco) {
    const { ficha, colocarNaCapital, destinosDosFortes, edificiosPorTipo } = this.cartao;
    const locais = reforco && this.locaisDoReforcoNaCidade(reforco.tipo, reforco.id);
    this.reforcoSelecionadoNaCidade = locais?.length ? reforco : null;
    const destinos = new Set(locais || []);
    const permiteCapital = destinos.has(ficha.dataset.destinoColocacao);
    ficha.classList.toggle("cidade-destino-valido", permiteCapital);
    colocarNaCapital.disabled = !permiteCapital;
    for (const botao of destinosDosFortes.querySelectorAll("button")) {
      botao.disabled = !destinos.has(botao.dataset.destinoColocacao);
    }
    for (const botao of edificiosPorTipo.querySelectorAll("[data-colocar-reforco]")) {
      const selecionado = botao.dataset.colocarReforco === this.reforcoSelecionadoNaCidade?.id;
      botao.classList.toggle("cidade-reforco-selecionado", selecionado);
      if (!destinosDosFortes.hidden) botao.setAttribute("aria-pressed", String(selecionado));
      else botao.removeAttribute("aria-pressed");
    }
  }

  colocarReforcoDaPlanta(reforco, territorioId) {
    if (!reforco || !this.locaisDoReforcoNaCidade(reforco.tipo, reforco.id).includes(territorioId)) return false;
    const { tipo, id } = reforco;
    const acao = tipo === "heroi" ? "colocarHeroi" : tipo === "operarios" ? "colocarOperario" : `colocar${EDIFICIOS_DA_CIDADE[tipo].classe}`;
    this.reforcoSelecionadoNaCidade = null;
    return this.acaoDaCidade(acao, id, territorioId);
  }

  confirmarDestinoDaCidade(territorioId, peloTeclado) {
    if (!this.colocarReforcoDaPlanta(this.reforcoSelecionadoNaCidade, territorioId) || !peloTeclado) return;
    const { edificiosPorTipo, nome } = this.cartao;
    const proximaAcao = edificiosPorTipo.querySelector("[data-colocar-reforco], [data-concluir-obra]");
    (proximaAcao || nome).focus({ preventScroll: true });
  }

  iniciarArrasteDoReforco(evento) {
    this.ignorarCliqueDoArraste = false;
    const ficha = evento.target.closest("button[data-colocar-reforco]");
    if (!ficha || this.arrasteDoReforco || !evento.isPrimary || evento.button !== 0) return;
    this.arrasteDoReforco = {
      reforco: { tipo: ficha.dataset.tipoVaga, id: ficha.dataset.colocarReforco },
      ficha, ponteiro: evento.pointerId, x: evento.clientX, y: evento.clientY
    };
  }

  acompanharArrasteDoReforco(evento) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== evento.pointerId) return;
    const { dialogo } = this.cartao;
    const { clientX, clientY } = evento;
    if (!arraste.copia) {
      if (Math.hypot(clientX - arraste.x, clientY - arraste.y) < 5) return;
      this.selecionarReforcoNaCidade(arraste.reforco);
      if (!this.reforcoSelecionadoNaCidade) return this.encerrarArrasteDoReforco();
      const icone = arraste.ficha.querySelector(".cidade-vaga-unidade");
      const { width, height } = icone.getBoundingClientRect();
      arraste.copia = icone.cloneNode(true);
      arraste.copia.setAttribute("class", "cidade-reforco-em-arraste");
      Object.assign(arraste.copia.style, { width: `${width}px`, height: `${height}px` });
      arraste.ficha.classList.add("cidade-reforco-origem");
      dialogo.append(arraste.copia);
      dialogo.setPointerCapture(evento.pointerId);
    }
    arraste.copia.style.left = `${clientX}px`;
    arraste.copia.style.top = `${clientY}px`;
    const alvo = this.alvoDoReforco(evento);
    if (alvo !== arraste.alvo) {
      arraste.alvo?.classList.remove("cidade-destino-sob-ponteiro");
      alvo?.classList.add("cidade-destino-sob-ponteiro");
      arraste.alvo = alvo;
    }
  }

  alvoDoReforco({ clientX, clientY }) {
    const alvo = document.elementFromPoint(clientX, clientY)?.closest("[data-destino-colocacao]");
    return alvo?.matches(".cidade-destino-valido, button:enabled") ? alvo : null;
  }

  soltarReforco(evento) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== evento.pointerId) return;
    const alvo = arraste.copia && this.alvoDoReforco(evento);
    this.encerrarArrasteDoReforco();
    if (alvo) this.colocarReforcoDaPlanta(arraste.reforco, alvo.dataset.destinoColocacao);
    else if (arraste.copia && this.cartao.destinosDosFortes.hidden) this.selecionarReforcoNaCidade(null);
  }

  encerrarArrasteDoReforco(ponteiro = this.arrasteDoReforco?.ponteiro) {
    const arraste = this.arrasteDoReforco;
    if (!arraste || arraste.ponteiro !== ponteiro) return;
    this.arrasteDoReforco = null;
    if (arraste.copia) this.ignorarCliqueDoArraste = true;
    arraste.copia?.remove();
    arraste.ficha.classList.remove("cidade-reforco-origem");
    arraste.alvo?.classList.remove("cidade-destino-sob-ponteiro");
    const { dialogo } = this.cartao;
    if (dialogo.hasPointerCapture(ponteiro)) dialogo.releasePointerCapture(ponteiro);
  }

  escolherHabilidade(titulo, descricao, normal, especial) {
    const janela = document.createElement("dialog");
    janela.className = "escolha-lista";
    janela.id = "escolha-racial";
    janela.setAttribute("aria-labelledby", "titulo-racial");
    janela.innerHTML = '<header><h3 id="titulo-racial"></h3></header><p></p><div></div>';
    janela.querySelector("h3").textContent = titulo;
    janela.querySelector("p").textContent = descricao;
    for (const [valor, texto] of [["especial", especial], ["normal", normal], ["cancelar", "Cancelar"]]) {
      const botao = document.createElement("button");
      botao.textContent = texto;
      botao.onclick = () => janela.close(valor);
      janela.querySelector("div").append(botao);
    }
    return new Promise(resolve => {
      janela.onclose = () => {
        janela.remove();
        resolve(janela.returnValue === "especial" ? true : janela.returnValue === "normal" ? false : null);
      };
      document.body.append(janela);
      janela.showModal();
    });
  }

  async confirmarEvolucoesOuObras() {
    const { dialogo, edificiosPorTipo, encerrarTurno } = this.cartao;
    const jogador = this.cidadeAberta?.jogador;
    const modo = this.modoCidade;
    const categoria = MODOS_DA_CIDADE[modo]?.categoria;
    if (!dialogo.open || !jogador?.ehHumano || jogador !== this.estado.jogadorAtual ||
        (categoria !== "evolucao" && categoria !== "construcao")) return;
    const tipos = [...this.tiposSelecionadosNaCompra];
    const equipes = categoria === "construcao" ? new Map(this.equipesDeObra) : null;
    const fortes = this.fortesMarcados;
    if (this.estado.avaliarSelecaoDeCompra(categoria, tipos, false, equipes, fortes).impedimento) return this.atualizarCidade();
    const voltas = [];
    if (equipes && this.estado.habilidadeRacial("mortos-vivos")) {
      for (const { id } of [...equipes.values()].flat()) {
        const partida = this.prepararVooDoOperario(edificiosPorTipo.querySelector(`[data-operario-obra="${id}"]`));
        if (partida) voltas.push({ id, partida });
      }
    }
    this.limparTiposDaCompra();
    const confirmou = this.estado.confirmarSelecaoDeCompra(jogador.id, categoria, tipos, false, equipes, fortes);
    if (confirmou && categoria === "construcao") this.somDaPartida.serrarMadeira();
    if (!confirmou) {
      this.fortesMarcados = fortes;
      for (const tipo of tipos) this.tiposSelecionadosNaCompra.add(tipo);
      if (equipes) this.equipesDeObra = equipes;
      voltas.length = 0;
    } else if (equipes && fortes.every(f => f.equipe.length === 2) && tipos.every(tipo => equipes.get(tipo).length === 2)) {
      this.modoCidade = null;
    }
    for (const { id } of voltas) this.operariosEmTransitoNaCidade.add(id);
    this.atualizarCidade();
    if (!encerrarTurno.hidden) encerrarTurno.focus({ preventScroll: true });
    await this.concluirVoosNaCidade(voltas, "retorno");
    if (confirmou && this.estado.fase === "compra" && this.estado.jogadorAtual === jogador &&
        this.avisoDeFasePulada() &&
        this.encerrarParticipacao()) dialogo.close();
  }

  prepararVooDoOperario(ficha) {
    if (!ficha || TD.animacoesReduzidas) return;
    const origem = ficha.getBoundingClientRect();
    if (!origem.width) return;
    const copia = ficha.cloneNode(true);
    copia.removeAttribute("data-operario-disponivel");
    copia.removeAttribute("data-operario-obra");
    copia.setAttribute("class", "cidade-operario-ficha cidade-operario-em-voo");
    Object.assign(copia.style, {
      left: `${origem.left}px`, top: `${origem.top}px`, width: `${origem.width}px`, color: getComputedStyle(ficha).color
    });
    return { origem, copia };
  }

  async animarVooDoOperario({ origem, copia }, seletorDeChegada) {
    const { edificiosPorTipo, dialogo } = this.cartao;
    if (!dialogo.open || !edificiosPorTipo.querySelector(seletorDeChegada)) return;
    dialogo.appendChild(copia);
    const inicio = TD.relogio.agora();
    try {
      await new Promise(concluir => {
        const quadro = agora => {
          const chegada = dialogo.open && edificiosPorTipo.querySelector(seletorDeChegada);
          if (!chegada) return concluir();
          const destino = chegada.getBoundingClientRect();
          const progresso = Math.min((agora - inicio) / 520, 1);
          const percorrido = 1 - (1 - progresso) ** 2;
          const arco = 4 * percorrido * (1 - percorrido);
          const x = (destino.left + (destino.width - origem.width) / 2 - origem.left) * percorrido;
          const y = (destino.top + (destino.height - origem.height) / 2 - origem.top) * percorrido - 15 * arco;
          const escala = 1 + (destino.width / origem.width - 1) * percorrido + .15 * arco;
          copia.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
          if (progresso < 1) TD.relogio.quadro(quadro);
          else concluir();
        };
        TD.relogio.quadro(quadro);
      });
    } finally {
      copia.remove();
    }
  }

  async concluirObraNaCidade(id) {
    const obra = this.estado.construcoes.find(c => c.id === id);
    if (!this.estado.obraEmAndamento(obra)) return;
    const { edificiosPorTipo, nome } = this.cartao;
    const operarioId = obra.operario?.id;
    const partida = operarioId && this.prepararVooDoOperario(edificiosPorTipo.querySelector(`[data-operario-obra="${operarioId}"]`));
    const seletorDeChegada = `[data-operario-disponivel="${operarioId}"]`;
    if (partida) this.operariosEmTransitoNaCidade.add(operarioId);
    try {
      if (!this.acaoDaCidade("concluirQuartel", id)) return;
      const jogador = this.estado.jogadorAtual;
      const tipo = obra.tipo || "infantaria";
      const nivel = this.estado[EDIFICIOS_DA_CIDADE[tipo].listarProntos](jogador.id).length;
      this.atualizarOrientacaoDaCidade(jogador, `${this.nomeDoEdificio(tipo, jogador, nivel)} · Nível ${nivel} concluído.`);
      const proximaAcao = edificiosPorTipo.querySelector("[data-concluir-obra]") ||
        edificiosPorTipo.querySelector("[data-colocar-reforco]");
      (proximaAcao || (this.cartao.encerrarTurno.hidden ? nome : this.cartao.encerrarTurno)).focus({ preventScroll: true });

      const predio = edificiosPorTipo.querySelector(`[data-tipo-edificio="${tipo}"]`);
      predio?.classList.add("cidade-obra-concluida");
      const animacoes = predio?.getAnimations?.({ subtree: true }) || [];
      Promise.allSettled(animacoes.map(animacao => animacao.finished)).then(() => predio?.classList.remove("cidade-obra-concluida"));
      if (partida) await this.animarVooDoOperario(partida, seletorDeChegada);
    } finally {
      if (partida) {
        this.operariosEmTransitoNaCidade.delete(operarioId);
        edificiosPorTipo.querySelector(seletorDeChegada)?.classList.remove("aguardando-operario");
      }
    }
  }

  retirarForteMarcado(fortes, indice) {
    fortes.splice(indice, 1);
    // Se abriu uma vaga, o forte restante já não precisa substituir outro.
    if (fortes.length && this.estado.fortesDoJogador(this.estado.jogadorAtual.id).length < TD.Construcoes.limiteFortes)
      fortes[0].substituirId = undefined;
  }

  mostrarFortesNoMapa() {
    const marcados = this.escolhendoForte ? this.rascunhoObras?.fortes || [] : [];
    this.estado.eventos.emit("forte:previa", new Map(marcados.map(f => [f.equipe[0].id, f.equipe])));
  }

  operariosLivresParaForte(fortes) {
    const ocupados = new Set(fortes.flatMap(f => f.equipe));
    return this.estado.operariosParaConstruirForte().filter(o =>
      !ocupados.has(o) && this.estado.substituicoesParaObra(o.territorioId, fortes)?.length !== 0);
  }

  escolherLocalDoForte(focarLocal) {
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador?.ehHumano || jogador !== this.estado.jogadorAtual || !this.cartao.dialogo.open) return;
    const local = this.operariosLivresParaForte(this.fortesMarcados)[0]?.territorioId;
    if (!local) return;
    this.rascunhoObras = { tipos: [...this.tiposSelecionadosNaCompra], equipes: new Map(this.equipesDeObra), fortes: this.fortesMarcados };
    this.cartao.dialogo.close();
    this.cidadeAberta = null;
    if (!this.escolhendoForte) this.estado.eventos.emit("forte:alternar-escolha");
    if (focarLocal) this.el.tabuleiro.querySelector(`.territorio[data-id="${local}"]`)?.focus();
  }

  alternarVagaDeTreino(tipo, id, pergaminho) {
    const vagas = this.vagasDeTreinoSelecionadas;
    const anterior = vagas.get(id);
    vagas.delete(id);
    if (tipo === "pesquisa") {
      const pergaminhos = new Set(anterior?.pergaminhos);
      if (!pergaminhos.delete(pergaminho)) pergaminhos.add(pergaminho);
      if (pergaminhos.size) vagas.set(id, { tipo, id, pergaminhos, quantidade: pergaminhos.size });
    } else if (anterior?.tipo !== tipo) {
      vagas.set(id, { tipo, id });
    }
    this.atualizarCidade();
    const filtro = pergaminho ? `[data-pesquisa="${pergaminho}"]` : ":not([data-pesquisa])";
    if (vagas.has(id) && (!pergaminho || vagas.get(id).pergaminhos.has(pergaminho))) {
      this.destacarSelecaoNoFortalecimento(`[data-vaga-treino="${id}"]${filtro}[aria-pressed="true"]`);
    }
  }

  limparTiposDaCompra() {
    this.fortesMarcados = [];
    this.tiposSelecionadosNaCompra.clear();
    this.equipesDeObra.clear();
  }

  async alternarOperariosDaObra(tipo) {
    const { edificiosPorTipo } = this.cartao;
    const equipe = this.equipesDeObra.get(tipo) || [];
    const ocupados = new Set([...this.equipesDeObra.values()].flat());
    const livre = this.estado.construtoresNoLocal(this.cidadeAberta.cidade.territorio)
      .find(o => !ocupados.has(o) && !this.estado.cartasFase.armados.has(o.id));
    if (!equipe.length && !livre) {
      this.atualizarOrientacaoDaCidade(this.cidadeAberta.jogador, "Não há operários livres na cidade.");
      return;
    }
    const proposta = new Map(this.equipesDeObra).set(tipo, [...equipe, livre]);
    const adicionar = !equipe.length || (equipe.length === 1 && livre &&
      !this.estado.avaliarSelecaoDeCompra("construcao", [...proposta.keys()], false, proposta, this.fortesMarcados).impedimento);
    const mover = adicionar ? [livre] : equipe;
    const origem = adicionar ? "disponivel" : "obra";
    const destino = adicionar ? "obra" : "disponivel";
    const voos = [];
    for (const { id } of mover) {
      const partida = this.prepararVooDoOperario(edificiosPorTipo.querySelector(`[data-operario-${origem}="${id}"]`));
      if (partida) {
        voos.push({ id, partida });
        this.operariosEmTransitoNaCidade.add(id);
      }
    }
    if (adicionar) {
      this.tiposSelecionadosNaCompra.add(tipo);
      this.equipesDeObra = proposta;
    } else {
      this.tiposSelecionadosNaCompra.delete(tipo);
      this.equipesDeObra.delete(tipo);
    }
    this.atualizarCidade();
    await this.concluirVoosNaCidade(voos, destino);
  }

  async concluirVoosNaCidade(voos, destino) {
    if (!voos.length) return;
    try {
      await Promise.all(voos.map(({ id, partida }) =>
        this.animarVooDoOperario(partida, `[data-operario-${destino}="${id}"]`)));
    } finally {
      for (const { id } of voos) {
        if (destino === "obra" && this.cartao.edificiosPorTipo.querySelector(`[data-operario-retorno="${id}"]`)) continue;
        this.operariosEmTransitoNaCidade.delete(id);
      }
      if (this.cartao.dialogo.open) this.atualizarCidade();
    }
  }

  alternarTipoDaCompra(tipo) {
    if (this.modoCidade === "construcao") return this.alternarOperariosDaObra(tipo);
    const tipos = this.tiposSelecionadosNaCompra;
    const marcou = !tipos.delete(tipo);
    if (marcou) tipos.add(tipo);
    this.atualizarCidade();
    if (marcou && this.modoCidade === "evolucao" && tipos.has(tipo)) {
      this.destacarSelecaoNoFortalecimento(`[data-evoluir][data-tipo-evolucao="${tipo}"]`);
    }
  }

  destacarSelecaoNoFortalecimento(seletor) {
    const botao = this.cartao.edificiosPorTipo.querySelector(seletor);
    if (!botao) return;
    botao.classList.add("cidade-pulso-selecao");
    this.somDaPartida.marcarOpcaoDeFortalecimento();
  }

  cancelarSelecaoDaCompra() {
    const id = [...this.vagasDeTreinoSelecionadas.keys()].at(-1);
    const tipo = [...this.tiposSelecionadosNaCompra].at(-1);
    this.vagasDeTreinoSelecionadas.clear();
    this.limparTiposDaCompra();
    this.atualizarCidade();
    const seletor = id ? `[data-vaga-treino="${id}"]` : `[data-evoluir][data-tipo-evolucao="${tipo}"], [data-construir-edificio="${tipo}"]`;
    this.cartao.edificiosPorTipo.querySelector(seletor)?.focus({ preventScroll: true });
  }

  confirmarRecrutamento() {
    const { dialogo, encerrarTurno } = this.cartao;
    const jogador = this.cidadeAberta?.jogador;
    if (!dialogo.open || !jogador?.ehHumano || jogador !== this.estado.jogadorAtual ||
        this.modoCidade !== "recrutamento") return;
    const vagas = [...this.vagasDeTreinoSelecionadas.values()];
    this.vagasDeTreinoSelecionadas.clear();
    if (!this.estado.recrutar(jogador.id, vagas)) {
      for (const vaga of vagas) this.vagasDeTreinoSelecionadas.set(vaga.id, vaga);
      this.atualizarCidade();
      return;
    }
    encerrarTurno.focus({ preventScroll: true });
  }

  get pesquisaPendente() {
    const { fase, jogadorAtual, cartasPesquisaPendentes } = this.estado;
    return fase === "colocar-em-jogo" && jogadorAtual.ehHumano && cartasPesquisaPendentes.length > 0;
  }

  agendarPesquisa() {
    if (!this.pesquisaPendente || this.estado.auraPesquisa) return;
    const cartas = this.estado.cartasPesquisaPendentes;
    this.filaDePontos = this.filaDePontos.then(() => {
      if (this.pesquisaPendente && this.estado.cartasPesquisaPendentes === cartas && !this.avisoPesquisa) {
        return this.animarPesquisa();
      }
    }).catch(erro => console.error(erro));
  }

  animarPesquisa() {
    const { jogadorAtual, cartasPesquisaPendentes: nomes } = this.estado;
    const aviso = document.createElement("dialog");
    aviso.className = "pesquisa-confirmada";
    aviso.setAttribute("aria-label", "Pesquisa de Feitiços");
    aviso.style.setProperty("--cor-sorteio", jogadorAtual.cor);
    aviso.innerHTML = '<div class="cartas-pesquisa"></div>' +
      '<button type="button" class="btn-avancar">Concluir</button>';
    const acao = aviso.querySelector("button");
    const cartas = aviso.querySelector(".cartas-pesquisa");
    aviso.oncancel = e => e.preventDefault();
    aviso.onkeydown = e => e.stopPropagation();
    acao.disabled = true;
    acao.onclick = () => {
      if (this.avisoPesquisa !== aviso) return;
      this.estado.cartasPesquisaPendentes = [];
      aviso.close();
      aviso.remove();
      this.avisoPesquisa = null;
      this.atualizarTurno();
      this.agendarFimDaFase();
    };
    this.somDaPartida.efeito("cartas");
    nomes.forEach((nome, i) => {
      const carta = document.createElement("button");
      carta.type = "button";
      carta.className = "sorteio-carta";
      carta.setAttribute("aria-label", "Revelar carta " + (i + 1));
      carta.innerHTML = '<span class="sorteio-carta-faces"><span class="sorteio-verso"></span></span>';
      carta.onclick = () => {
        carta.onclick = null;
        const faces = carta.firstElementChild;
        faces.insertAdjacentHTML("beforeend", `<span class="sorteio-frente">${iconeDaCarta(nome)}<strong>${nome}</strong></span>`);
        faces.classList.add("carta-revelada");
        carta.setAttribute("aria-label", nome);
        if (!acao.disabled) this.somDaPartida.efeito("revelar-carta");
      };
      cartas.append(carta);
    });
    this.avisoPesquisa = aviso;
    document.body.append(aviso);
    aviso.showModal();
    TD.relogio.agendar(() => {
      if (this.avisoPesquisa !== aviso || !aviso.open) return;
      for (const carta of cartas.children) carta.click();
      this.somDaPartida.efeito("revelar-carta");
      acao.disabled = false;
    }, TD.animacoesReduzidas ? 0 : 480);
    return new Promise(resolve => aviso.addEventListener("close", resolve, { once: true }));
  }

  atualizarConfirmacaoDaCompra() {
    const { acoesPlanta, totalCompra } = this.cartao;
    if (totalCompra.hidden) return "";
    const modo = this.modoCidade;
    const recrutando = modo === "recrutamento";
    const construindo = modo === "construcao";
    const selecao = recrutando ? [...this.vagasDeTreinoSelecionadas.values()] : [...this.tiposSelecionadosNaCompra];
    const fortes = construindo ? this.fortesMarcados : [];
    const quantidade = selecao.length + fortes.length;
    const avaliacao = quantidade ? (recrutando ? this.estado.avaliarRecrutamento(selecao)
      : this.estado.avaliarSelecaoDeCompra(MODOS_DA_CIDADE[modo].categoria, selecao, false, construindo ? this.equipesDeObra : null, fortes)) : null;
    const avisos = { recursos: "Saldo insuficiente para a seleção.", reserva: "A seleção excede a reserva da classe.",
      operarios: "Faltam operários na cidade para as obras marcadas.", indisponivel: "Há opções indisponíveis na seleção." };
    const orcamentoInsuficiente = construindo && avaliacao?.impedimento === "recursos";
    const avisoDaSelecao = orcamentoInsuficiente
      ? avisoDeRecursosEmFalta(this.estado.recursosQueFaltamParaConstruir(avaliacao.custo))
      : avisos[avaliacao?.impedimento] || "";
    totalCompra.toggleAttribute("data-orcamento-insuficiente", orcamentoInsuficiente);
    for (const botao of acoesPlanta.querySelectorAll("[data-modo-cidade]")) {
      const tipo = botao.dataset.modoCidade;
      const { rotulo, confirmar } = MODOS_DA_CIDADE[tipo];
      const ativo = tipo === modo;
      const confirma = ativo && quantidade > 0;
      const aviso = confirma ? avisoDaSelecao : "";
      botao.toggleAttribute("data-confirmar-compra", confirma);
      if (confirma) {
        botao.removeAttribute("aria-pressed");
        botao.setAttribute("aria-label", confirmar);
      } else {
        botao.setAttribute("aria-pressed", String(ativo));
        botao.removeAttribute("aria-label");
      }
      botao.setAttribute("aria-disabled", String(Boolean(aviso)));
      if (aviso && construindo) botao.setAttribute("aria-describedby", "cidade-evolucao-requisito");
      else botao.removeAttribute("aria-describedby");
      botao.title = aviso || (confirma ? confirmar : "");
      const texto = confirma ? "Confirmar" : rotulo;
      const legenda = botao.querySelector("span");
      if (legenda.textContent !== texto) legenda.textContent = texto;
    }
    const custo = avaliacao?.custo || {};
    const recursos = { madeira: custo.madeira || 0, ouro: custo.ouro || 0, operario: construindo ? [...this.equipesDeObra.values()].flat().length + fortes.flatMap(f => f.equipe).length : 0 };
    const rotulo = construindo && quantidade ? `Total · ${quantidade} ${quantidade === 1 ? "obra" : "obras"}` : "Total";
    const mensagem = `<span>${rotulo}</span>${iconesDoCusto(recursos, { exibirZeros: true })}`;
    if (totalCompra.innerHTML !== mensagem) totalCompra.innerHTML = mensagem;
    return avisoDaSelecao;
  }

  destinosDisponiveis(jogadorId) {
    const tipos = ["heroi", "operarios", ...Object.keys(EDIFICIOS_DA_CIDADE)];
    return new Set(tipos.flatMap(classe => {
      if (classe === "heroi") return jogadorId === this.estado.jogadorAtual.id ? this.estado.locaisDoHeroi() : [];
      if (classe === "operarios") return this.estado.locaisParaColocarOperario();
      const edificio = EDIFICIOS_DA_CIDADE[classe];
      return this.estado[edificio.listarProntos](jogadorId).flatMap(id => this.estado[`locaisParaColocar${edificio.classe}`](id));
    }));
  }

  atualizarDestinosDaColocacao(cidade, jogador, vez) {
    const { ficha, colocarNaCapital, destinosDosFortes } = this.cartao;
    const colocando = vez && this.estado.fase === "colocar-em-jogo" && this.cidadeAberta.acao !== "obras";
    if (colocando) ficha.dataset.destinoColocacao = cidade.territorio;
    else delete ficha.dataset.destinoColocacao;
    const fortes = colocando ? this.estado.fortesDoJogador(jogador.id) : [];
    destinosDosFortes.hidden = colocarNaCapital.hidden = !fortes.length;
    const conteudo = fortes.map(forte => this.destinoDoForteNaCidade(forte)).join("");
    if (conteudo !== this.destinosDosFortesAnteriores) {
      destinosDosFortes.innerHTML = conteudo;
      this.destinosDosFortesAnteriores = conteudo;
    }
    this.selecionarReforcoNaCidade(colocando ? this.reforcoSelecionadoNaCidade : null);
  }

  destinoDoForteNaCidade(forte) {
    const territorio = this.estado.tabuleiro.obter(forte.territorioId);
    const terreno = TD.aparenciaDoTerritorio(this.estado, territorio);
    const vertices = TD.Hex.vertices(0, 0, 44).map(({ x, y }) => `${x},${y}`).join(" ");
    const icone = terreno.icone ? `<use href="#${terreno.icone}" x="-24" y="-26" width="48" height="48"/>` : "";
    return `<button type="button" class="cidade-destino-forte" data-destino-colocacao="${territorio.id}" disabled>
        <svg viewBox="-46 -42 92 84" aria-hidden="true">
          <polygon points="${vertices}" fill="${terreno.cor}"/>
          ${icone}
          <use href="#ic-forte" class="cidade-destino-marcador" x="4" y="-4" width="29" height="29"/>
        </svg>
        <strong>Forte</strong><span>${terreno.curto} · ${territorio.id}</span>
        ${this.estado.obraEmAndamento(forte) ? "<small>Em construção</small>" : ""}
      </button>`;
  }

  atualizarCidade() {
    if (!this.cidadeAberta) return;
    const { cidade, jogador } = this.cidadeAberta;
    const cartao = jogador === this.jogadorHumano ? this.cartao : this.cartaoAdversario;
    cartao.dialogo.dataset.vila = jogador.faccao;
    this.atualizarTropasNaCidade(cartao.tropas, cidade.territorio);
    if (jogador !== this.jogadorHumano) {
      this.atualizarCidadeAdversaria(cidade, jogador);
      return;
    }
    const faccao = this._faccao(cidade.faccao);
    const operariosNaCidade = this.estado.operariosEm(cidade.territorio).filter(o => o.jogadorId === jogador.id);
    const vez = this.estado.jogadorAtual === jogador;
    this.cartao.dialogo.style.setProperty("--cor-cidade", jogador.cor);
    this.cartao.nome.textContent = cidade.nome;
    this.cartao.faccao.textContent = faccao?.nome || jogador.nome;
    this.cartao.madeira.textContent = jogador.recursos.madeira;
    this.cartao.ouro.textContent = jogador.recursos.ouro;
    const marcada = this.estado.cidadesMarcadas.has(cidade.id);
    const ocupada = this.estado.cidadeOcupada(cidade);
    this.cartao.ocupacaoStatus.hidden = !marcada && !ocupada;
    this.cartao.ocupacaoStatus.textContent = ocupada
      ? (marcada ? "Cidade ocupada · já possui marca permanente" : "Cidade ocupada por tropas adversárias")
      : "Marca permanente de ocupação";
    this.atualizarModosDaCidade(vez);
    this.atualizarEdificios(cidade, jogador, vez, operariosNaCidade);
    const avisoDaSelecao = this.atualizarConfirmacaoDaCompra();
    this.atualizarDestinosDaColocacao(cidade, jogador, vez);
    this.atualizarOrientacaoDaCidade(jogador, avisoDaSelecao);
  }

  atualizarTropasNaCidade(lista, territorioId) {
    const unidades = this.estado.unidadesDeCombate.filter(unidade => unidade.territorioId === territorioId);
    const fichas = unidades.map(unidade => {
      const dono = this.estado.jogadores.find(jogador => jogador.id === unidade.jogadorId);
      const { nivel } = this.estado.perfilUnidade(unidade.tipo, dono.id);
      const rotulo = `${this.estado.rotuloDaTropa(unidade, nivel)} · ${this.nomeDoJogador(dono.id)}`;
      return `<li ${unidade.heroi ? 'data-heroi="' + dono.id + '"' : ""} title="${rotulo}" style="color: ${dono.cor}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${unidade.heroi ? TD.iconeDaMiniatura("heroi", unidade.nivel) : TD.iconeDaMiniatura(unidade.tipo, nivel)}"/></svg>
        <span class="somente-leitor">${rotulo}</span>
      </li>`;
    }).join("");
    lista.hidden = !unidades.length;
    lista.innerHTML = fichas;
  }

  atualizarCidadeAdversaria(cidade, jogador) {
    const { dialogo, cidade: nomeDaCidade, faccao, dados, cartas, edificios } = this.cartaoAdversario;
    dialogo.style.setProperty("--cor-cidade", jogador.cor);
    nomeDaCidade.textContent = cidade.nome;
    const humano = this.jogadorHumano;
    const aliado = this.estado.porEquipes && this.estado.saoAliados(humano.id, jogador.id);
    faccao.textContent = this.nomeDoJogador(jogador.id) + (aliado ? " · Aliada" : "");
    dados.innerHTML = this.resumoDoJogador(jogador);
    const partilha = document.getElementById("cidade-partilha");
    partilha.hidden = !aliado || this.estado.fase === "fim" ||
      this.estado.jogadoresEliminados.has(humano.id) || this.estado.jogadoresEliminados.has(jogador.id);
    if (!partilha.hidden) {
      document.getElementById("acoes-partilha").innerHTML = ["ouro", "madeira"].map(recurso =>
        `<span><button class="btn-avancar" type="button" data-partilha="pedir" data-recurso="${recurso}">Pedir 1 ${recurso}</button>
        <button class="btn-avancar" type="button" data-partilha="ceder" data-recurso="${recurso}"${humano.recursos[recurso] ? "" : " disabled"}>Ceder 1 ${recurso}</button></span>`).join("");
    }
    this.atualizarCartasUnidades(cartas, jogador);
    const capital = this.retratoDoEdificio("operarios", cidade.nome, this.arteDoEdificio("operarios", jogador));
    const construcoes = Object.entries(EDIFICIOS_DA_CIDADE).map(([tipo, { icone, listarProntos }]) => {
      const nivel = this.estado[listarProntos](jogador.id).length;
      const obras = this.estado.construcoesDoJogador(jogador.id, tipo).filter(obra => this.estado.obraEmAndamento(obra)).length;
      if (!nivel && !obras) return "";
      const situacao = nivel ? `Nível ${nivel}${obras ? ` · ${obras} em construção` : ""}` : "Em construção";
      const arte = this.arteDoEdificio(tipo, jogador, nivel, nivel ? icone : "obra", obras);
      return this.retratoDoEdificio(tipo, this.nomeDoEdificio(tipo, jogador, nivel), arte, situacao, nivel > 0);
    }).join("");
    edificios.innerHTML = capital + construcoes + this.miniaturaAltar(jogador, "li");
  }

  colocarHeroiDoAltar(destino) {
    const { dialogo, edificiosPorTipo, tropas, destinosDosFortes } = this.cartao;
    const ficha = edificiosPorTipo.querySelector(".heroi-no-altar");
    const origem = ficha?.getBoundingClientRect();
    const id = this.estado.jogadorAtual.id;
    if (!this.estado.colocarHeroi(destino)) return false;
    this.retornoDoAltar = { heroi: this.estado.altarDoJogador(), destino, turno: this.estado.turno };
    const naCidade = destino === this.cidadeAberta.cidade.territorio;
    if (naCidade) tropas.classList.add("recebendo-heroi");
    if (TD.animacoesReduzidas || !origem?.width) return true;
    const alvo = naCidade ? tropas.querySelector(`[data-heroi="${id}"]`)
      : destinosDosFortes.querySelector(`[data-destino-colocacao="${destino}"] svg`);
    if (!alvo) return true;
    alvo.scrollIntoView({block:"nearest", inline:"nearest", behavior:"instant"});
    const fim = alvo.getBoundingClientRect();
    if (!fim.width) return true;
    const voo = ficha.cloneNode(false);
    Object.assign(voo.style, {position:"fixed", left:origem.left+"px", top:origem.top+"px",
      width:origem.width+"px", height:origem.height+"px", zIndex:100});
    dialogo.append(voo);
    const x = fim.left - origem.left + (fim.width - origem.width) / 2;
    const y = fim.top - origem.top + (fim.height - origem.height) / 2;
    if (naCidade) alvo.animate([{opacity:0}, {opacity:0, offset:.8}, {opacity:1}], 600);
    voo.animate([
      {transform:"none"},
      {transform:`translate(${x/2}px,${y/2 + 20}px) scale(1.1)`, filter:"brightness(1.35)"},
      {transform:`translate(${x}px,${y}px) scale(${fim.width/origem.width})`, opacity:0}
    ], {duration:600, easing:"ease-in-out", id:"saida-do-altar"}).finished.then(() => voo.remove(), () => voo.remove());
    return true;
  }

  async apresentarRetornoAoAltar(jogador, origem) {
    const { dialogo, edificiosPorTipo } = this.cartao;
    this.abrirCidade(this.estado._cidadeDoJogador(jogador).id);
    if (!dialogo.open) return;
    this.cartao.acoesPlanta.hidden = true;
    this.cartao.orientacao.querySelector("p").textContent = "Herói revivido · Retorna no próximo turno";
    const impedirFechamento = evento => evento.preventDefault();
    dialogo.addEventListener("cancel", impedirFechamento);
    dialogo.inert = true;
    try {
      const ficha = edificiosPorTipo.querySelector(".heroi-no-altar");
      if (!ficha) return;
      if (!TD.animacoesReduzidas) {
        const alvo = ficha.getBoundingClientRect();
        const x = origem.left - alvo.left + (origem.width - alvo.width) / 2;
        const y = origem.top - alvo.top + (origem.height - alvo.height) / 2;
        const voo = ficha.cloneNode(true);
        voo.querySelector(".cidade-vaga-progresso").remove();
        Object.assign(voo.style, {position:"fixed", left:alvo.left+"px", top:alvo.top+"px",
          width:alvo.width+"px", height:alvo.height+"px", zIndex:100});
        dialogo.append(voo);
        ficha.style.visibility = "hidden";
        try {
          await voo.animate([
            {transform:`translate(${x}px,${y}px) scale(${origem.width / alvo.width})`, filter:"brightness(1.5)"},
            {transform:"none", filter:"brightness(1)"}
          ], {duration:720, easing:"ease-in-out", id:"retorno-ao-altar"}).finished.catch(() => {});
        } finally {
          voo.remove();
          ficha.style.visibility = "";
        }
      }
      await new Promise(resolve => TD.relogio.agendar(resolve, 850));
    } finally {
      dialogo.removeEventListener("cancel", impedirFechamento);
      dialogo.inert = false;
      dialogo.close();
    }
  }

  miniaturaAltar(jogador, tag = "div") {
    const heroi = this.estado.altarDoJogador(jogador);
    if (!heroi) return "";
    const estado = heroi.turnoDisponivel ? "em treino" : heroi.territorioId == null ? "derrotado" : "em campo";
    const colocar = tag === "div" && jogador === this.estado.jogadorAtual &&
      this.estado.fase === "colocar-em-jogo" && this.cidadeAberta?.acao !== "obras" && this.estado.locaisDoHeroi().length > 0;
    const ficha = heroi.turnoDisponivel ? `<div class="cidade-vaga retrato-heroi heroi-no-altar"
      data-estado="${colocar ? "pronta" : "em-treino"}" style="background-position:${TD.Herois.posicaoRetrato(this.estado.herois.get(jogador.id))}">
      <span class="cidade-vaga-progresso" aria-hidden="true">${this.simboloDoProgresso(colocar ? "pronto" : "treino")}</span></div>` : "";
    if (colocar) tag = "button";
    const atributos = colocar ? 'type="button" data-colocar-reforco="heroi" data-tipo-vaga="heroi"' : 'role="img"';
    return `<${tag} class="cidade-altar" ${atributos} aria-label="${colocar ? "Colocar herói" : "Altar"} · ${heroi.nome} ${estado}">
      <svg viewBox="0 0 100 86" aria-hidden="true">
        <ellipse cx="50" cy="68" rx="48" ry="15" fill="#171609" opacity=".55"/>
        <g stroke="#34231a" stroke-width="2" stroke-linejoin="round">
          <path fill="#686069" d="M5 59 50 43 95 59V68L50 84 5 68Z"/>
          <path fill="#dbbf88" d="M5 59 50 43 95 59 50 75Z"/>
          <path fill="#90807c" d="M13 53 50 40 87 53V61L50 74 13 61Z"/>
          <path fill="#f5dca2" d="M13 53 50 40 87 53 50 66Z"/>
          ${[0,1].map(lado => `<g transform="${lado ? "translate(100 0) scale(-1 1)" : "translate(0)"}">
            <path fill="#897979" d="M15 54 18 19H31L34 54 25 58Z"/>
            <path fill="#ead5ab" stroke="none" d="M16 53 19 21H24V56Z"/>
            <path fill="#cc9647" d="M14 18 24 10 35 18 32 24H17Z"/>
            <path fill="#ffe79b" d="M19 13 24 2 29 13 24 17Z"/>
            <path fill="var(--cor-cidade)" stroke="#ffda77" d="M10 25 23 28V49L16 53 10 46Z"/>
          </g>`).join("")}
          <path fill="#735753" d="M31 43H69L65 60 50 66 35 60Z"/>
          <path fill="#f3b643" d="M26 41 50 35 74 41 71 49 50 55 29 49Z"/>
          <path fill="#fff4b5" d="M26 41 50 35 74 41 50 48Z"/>
          <path fill="#ffd23d" d="M50 6 55 18 69 19 58 28 62 41 50 33 38 41 42 28 31 19 45 18Z"/>
          <path fill="#fff9c1" stroke="none" d="M50 10 50 25 36 21 46 20Z"/>
          <path fill="var(--cor-cidade)" stroke="#ffe394" d="M50 52 56 58 50 65 44 58Z"/>
        </g>
      </svg><span>Altar</span>${ficha}
    </${tag}>`;
  }

  retratoDoEdificio(tipo, nome, arte, situacao = "", militarConcluido = false) {
    return `<li class="cidade-predio" data-tipo-edificio="${tipo}">
      ${this.figuraDoEdificio(arte, militarConcluido)}
      <strong>${nome}</strong>${situacao ? `<small>${situacao}</small>` : ""}
    </li>`;
  }

  figuraDoEdificio(arte, militarConcluido) {
    const classe = militarConcluido ? " cidade-predio-imagem-militar" : "";
    const enquadramento = militarConcluido ? "12 0 96 72" : "0 0 120 72";
    return `<svg class="cidade-predio-imagem${classe}" viewBox="${enquadramento}" aria-hidden="true">${arte}</svg>`;
  }

  clareiraDaCidade(tipo) {
    const placas = {
      distancia: '<circle cx="47" cy="25" r="9" fill="#af3923" stroke="#fff3cf" stroke-width="2"/><circle cx="47" cy="25" r="5" fill="none" stroke="#fff3cf" stroke-width="2"/><circle cx="47" cy="25" r="2"/>',
      voadora: '<path d="M38 35l5-7Q42 16 58 15L55 22l-5 2 4 1q-4 5-10 4l-5 7Z"/>',
      forte: '<path d="M39 19l8-3 8 1v8q0 6-8 10-8-3-8-9Z" fill="var(--cor-escudo, #215998)" stroke="#ffd36b" stroke-width="2"/>'
    };
    return `<svg class="clareira-cidade" viewBox="0 0 150 100" aria-hidden="true" fill="#fff3cf">
      <image href="assets/construcoes/azul-clareira.webp" width="150" height="100"/>
      ${placas[tipo]}
      <g class="marca-clareira"><circle cx="75" cy="68" r="13" fill="#533117" stroke="#ffcd59" stroke-width="2"/>
      <path d="M68 68h14m-7-7v14" stroke="#ffe69a" stroke-width="3" stroke-linecap="round"/></g>
    </svg>`;
  }

  arteDoEdificio(tipo, jogador, nivel, icone, obras) {
    const arquivo = tipo === "operarios" ? TD.arquivoDeArteDaCidade(jogador.faccao)
      : nivel ? `assets/construcoes/${jogador.faccao}-${tipo}-${nivel}.webp` : null;
    const arte = arquivo
      ? `<image href="${arquivo}" width="120" height="72"/>`
      : `<use href="#ic-edificio-${icone}"/>`;
    // O recorte militar começa em x=12 e mantém o eixo do prédio em x=60.
    return nivel && obras ? `${arte}<use href="#ic-edificio-andaime" x="12" y="15" width="96" height="57.6"/>` : arte;
  }

  nomeDoEdificio(tipo, jogador, nivel = 0) {
    if (tipo === "distancia" && jogador.faccao === "azul" && nivel >= 2) return "Santuário Arcano";
    const { nomes } = EDIFICIOS_DA_CIDADE[tipo];
    return nomes[jogador.faccao] || nomes.azul;
  }

  atualizarEdificios(cidade, jogador, vez, operariosNaCidade) {
    const { edificiosPorTipo } = this.cartao;
    const foco = document.activeElement;
    const tipoEmFoco = foco?.closest("[data-tipo-edificio]")?.dataset.tipoEdificio;
    const vagaEmFoco = foco?.dataset.vagaTreino;
    const filtroPesquisa = foco?.dataset.pesquisa ? `[data-pesquisa="${foco.dataset.pesquisa}"]` : ":not([data-pesquisa])";
    const { estado } = this;
    const compra = vez && estado.fase === "compra";
    const colocacao = vez && estado.fase === "colocar-em-jogo" && this.cidadeAberta.acao !== "obras";
    const obras = estado.construcoesDoJogador(jogador.id).filter(obra => estado.obraEmAndamento(obra));
    const tiposEmJogo = new Set(estado.unidadesDeCombate.filter(unidade => unidade.jogadorId === jogador.id && !unidade.armado)
      .map(unidade => unidade.tipo));
    const edificios = [{
      tipo: "operarios", nome: cidade.nome, nivel: 1, obras: [],
      operariosLocais: operariosNaCidade.filter(o => ![...this.equipesDeObra.values()].flat().includes(o)),
      treinos: [{
        id: "operarios", treino: estado.operariosEmTreino.get(jogador.id),
        pesquisa: estado.pesquisas?.get(jogador.id),
        disponivel: vez && (estado.podeTreinarOperario() || estado.podePesquisar()), colocavel: colocacao && this.locaisDoReforcoNaCidade("operarios").length > 0
      }]
    }];
    for (const [tipo, { icone, listarProntos, classe }] of Object.entries(EDIFICIOS_DA_CIDADE)) {
      const concluidos = estado[listarProntos](jogador.id);
      const emObra = obras.filter(obra => (obra.tipo || "infantaria") === tipo);
      if (compra || concluidos.length || emObra.length) edificios.push({
        tipo, nome: this.nomeDoEdificio(tipo, jogador, concluidos.length), icone, nivel: concluidos.length, obras: emObra,
        possuiClasse: concluidos.length > 0 || tiposEmJogo.has(tipo),
        treinos: concluidos.map(id => ({
          id, treino: estado[`${tipo}EmTreino`].get(id),
          disponivel: vez && estado[`podeTreinar${classe}`](id), colocavel: colocacao && this.locaisDoReforcoNaCidade(tipo, id).length > 0
        }))
      });
    }
    for (const { tipo, id } of this.vagasDeTreinoSelecionadas.values()) {
      if (!edificios.some(edificio => edificio.tipo === (tipo === "pesquisa" ? "operarios" : tipo) && edificio.treinos.some(vaga => vaga.id === id && vaga.disponivel))) {
        this.vagasDeTreinoSelecionadas.delete(id);
      }
    }
    const planta = edificios.map(edificio => this.predioNaCidade(edificio, jogador)).join("") +
      this.miniaturaAltar(jogador);
    if (planta !== this.plantaDaCidadeAnterior) {
      this.plantaDaCidadeAnterior = planta;
      edificiosPorTipo.innerHTML = planta;
      const vaga = vagaEmFoco && edificiosPorTipo.querySelector(`[data-vaga-treino="${vagaEmFoco}"]${filtroPesquisa}`);
      const reforco = foco?.dataset.colocarReforco && (edificiosPorTipo.querySelector(`[data-colocar-reforco][data-tipo-vaga="${tipoEmFoco}"]`) ||
        edificiosPorTipo.querySelector("[data-colocar-reforco]"));
      const predio = tipoEmFoco && edificiosPorTipo.querySelector(
        `[data-tipo-edificio="${tipoEmFoco}"] button.cidade-predio-visual`);
      const consulta = foco?.dataset.consultaEvolucao && edificiosPorTipo.querySelector(`[data-consulta-evolucao="${foco.dataset.consultaEvolucao}"]`);
      const seta = foco?.dataset.tipoEvolucao && edificiosPorTipo.querySelector(`[data-tipo-evolucao="${foco.dataset.tipoEvolucao}"]`);
      (consulta || seta || vaga || reforco || predio)?.focus({ preventScroll: true });
    }
  }

  predioNaCidade({ tipo, nome, icone, nivel, obras, treinos, operariosLocais = [], possuiClasse = false }, jogador) {
    const nivelDaTropa = tipo === "operarios" ? null : this.estado.perfilUnidade(tipo, jogador.id).nivel;
    const vagas = treinos.map((vaga, indice) => this.vagaNaCidade(tipo, vaga, indice, nivelDaTropa));
    const vazio = !nivel && !obras.length;
    const evolucao = possuiClasse && this.modoCidade === "evolucao";
    const concluir = this.cidadeAberta.acao !== "reforcos" && obras.find(obra => this.estado.podeConcluirQuartel(obra.id));
    const acao = vazio ? `Construir ${nome}` : `Ampliar ${nome}`;
    const emConstrucao = tipo !== "operarios" && this.modoCidade === "construcao";
    const construivel = emConstrucao && this.estado[EDIFICIOS_DA_CIDADE[tipo].podeConstruir]();
    const consultarConstrucao = emConstrucao && !construivel && this.estado.podeConsultarCustoDeConstrucao();
    const mostrarLote = construivel || consultarConstrucao;
    const nivelDoPredio = tipo !== "operarios" && nivel ? `Nível ${nivel}` : "";
    const rotulo = concluir ? `Concluir ${this.nomeDoEdificio(tipo, jogador, nivel + 1)} · nível ${nivel + 1}`
      : consultarConstrucao ? `Consultar requisitos · ${acao}` : acao;
    const bloqueio = consultarConstrucao ? ' data-construcao-bloqueada aria-controls="cidade-evolucao-requisito"' : "";
    const selecionada = construivel && this.tiposSelecionadosNaCompra.has(tipo);
    const marcada = construivel ? ` aria-pressed="${selecionada}"` : "";
    const atributos = concluir ? `data-concluir-obra="${concluir.id}"` : `data-construir-edificio="${tipo}"${bloqueio}${marcada}`;
    const consulta = !this.modoCidade && !["compra", "colocar-em-jogo"].includes(this.estado.fase);
    const legenda = [nivelDoPredio, obras.length && (!nivel || consulta) && "Em construção"].filter(Boolean).join(" · ");
    const fila = consulta ? treinos.filter(vaga => vaga.treino) : [];
    const prontos = fila.filter(vaga => vaga.treino.turnoDisponivel <= this.estado.turno).length;
    const producao = fila.length ? [
      this.nomeDaFichaDeTreino(tipo),
      fila.length > prontos && `Em treino: ${fila.length - prontos}`,
      prontos && `Para colocar: ${prontos}`
    ].filter(Boolean).map(texto => `<small class="cidade-producao">${texto}</small>`).join("") : "";
    const identificacao = !this.modoCidade && !vazio ? `<div class="cidade-identificacao-predio">
      <strong>${nome}</strong>${legenda ? `<small>${legenda}</small>` : ""}${producao}
    </div>` : "";
    const estrutura = nivel ? icone : obras.length ? "obra" : "lote";
    const imediata = selecionada && this.equipesDeObra.get(tipo)?.length === 2;
    const arte = imediata
      ? this.arteDoEdificio(tipo, jogador, nivel + 1, icone, 0)
      : this.arteDoEdificio(tipo, jogador, nivel, estrutura, obras.length);
    const visto = selecionada ? `<span class="cidade-lote-marcado" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 3 3 7-7"/></svg>
      </span>` : "";
    const autonoma = jogador.faccao === "mortos-vivos" && this.estado.raciais;
    const operariosVisiveis = operariosLocais.filter(o => !this.estado.cartasFase.armados.has(o.id) &&
      (autonoma || !this.estado.construtoresUsados.has(o.id)));
    const fichas = tipo === "operarios" ? `<div class="cidade-operarios-disponiveis" role="img"
      aria-label="${operariosVisiveis.length} ${operariosVisiveis.length === 1 ? "operário na cidade" : "operários na cidade"}">
      ${operariosVisiveis.map(o => `<svg class="cidade-operario-ficha${this.operariosEmTransitoNaCidade.has(o.id) ? " aguardando-operario" : ""}" data-operario-${this.estado.construtoresUsados.has(o.id) ? "retorno" : "disponivel"}="${o.id}"
        viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-operario"/></svg>`).join("")}
      </div>` : "";
    const alocados = obras.filter(obra => obra.operario);
    if (selecionada) for (const operario of this.equipesDeObra.get(tipo) || []) alocados.push({ operario });
    const operariosDaObra = alocados.length ? `<span class="cidade-operarios-em-obra" aria-hidden="true">${alocados.map(({ operario }) =>
      `<svg class="cidade-operario-ficha${this.operariosEmTransitoNaCidade.has(operario.id) ? " aguardando-operario" : ""}"
        data-operario-obra="${operario.id}" viewBox="0 0 40 40"><use href="#ic-operario"/></svg>`).join("")}</span>` : "";
    let controles = "";
    if (mostrarLote) {
      controles = `<span class="cidade-lote-rotulo" aria-hidden="true">${acao}</span>`;
    } else if (this.modoCidade === "recrutamento" && !vazio) {
      const selecionadas = treinos.map(({ id }) => this.vagasDeTreinoSelecionadas.get(id)).filter(Boolean);
      if (selecionadas.length) {
        const { custo } = this.estado.avaliarRecrutamento(selecionadas);
        controles = `<div class="cidade-custo-recrutar"><span class="somente-leitor">Subtotal · ${nome}</span>${iconesDoCusto(custo)}</div>`;
      }
    }
    if (selecionada || (evolucao && this.tiposSelecionadosNaCompra.has(tipo))) {
      const { custo } = this.estado.avaliarSelecaoDeCompra(this.modoCidade, [tipo], false, evolucao ? null : this.equipesDeObra);
      const subtotal = `<div class="cidade-custo-recrutar"><span class="somente-leitor">Subtotal · ${nome}</span>${iconesDoCusto(custo)}</div>`;
      if (evolucao) controles = subtotal;
      else controles += subtotal;
    }
    const evoluiu = !this.modoCidade && this.estado.fase === "compra" &&
      jogador.id === this.estado.jogadorAtual.id && this.estado.tiposEvoluidosNaCompra.has(tipo);
    const brasao = evoluiu ? `<span class="cidade-evolucao-brasao evolucao-confirmada" role="img"
      aria-label="${EDIFICIOS_DA_CIDADE[tipo].unidade} evoluiu para o nível ${nivelDaTropa}">
      <svg class="cidade-evolucao-ficha" viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, nivelDaTropa)}"/></svg>
      <span class="cidade-evolucao-nivel">Nv. ${nivelDaTropa}</span>
      <span class="cidade-evolucao-estado" aria-hidden="true">${this.simboloDoProgresso("pronto")}</span>
    </span>` : "";
    const reservado = vazio && !mostrarLote && !evolucao && !evoluiu;
    const classe = reservado ? " lote-reservado" : vazio ? " lote-em-potencial" : "";
    const figura = vazio && mostrarLote && !imediata
      ? this.clareiraDaCidade(tipo) : this.figuraDoEdificio(arte, imediata || (tipo !== "operarios" && nivel > 0));
    const nevoa = obras.some(obra => obra.autonoma)
      ? '<span class="nevoa-obra" aria-hidden="true"><i></i><i></i><i></i></span>' : "";
    const imagem = `${figura}${nevoa}${operariosDaObra}${visto}${brasao}`;
    const visual = concluir || mostrarLote
      ? `<button class="cidade-predio-visual" type="button" ${atributos} ${imediata ? "data-previa-imediata" : ""} title="${rotulo}" aria-label="${rotulo}${imediata ? " · Construção imediata" : ""}">${imagem}</button>`
      : `<div class="cidade-predio-visual">${imagem}</div>`;
    return `<div class="cidade-predio${classe}" data-tipo-edificio="${tipo}"${reservado ? " inert" : ""}>
      ${fichas}
      ${evolucao ? this.cartaoDaEvolucao(tipo, jogador, imagem) : visual}
      ${identificacao}
      <div class="cidade-predio-vagas" role="group" aria-label="Vagas de treino · ${nome}">${vagas.join("")}</div>
      <div class="cidade-linha-treino">${controles}</div>
    </div>`;
  }

  vagaNaCidade(tipo, { id, treino, pesquisa, disponivel, colocavel }, indice, nivelDaTropa) {
    const ordem = `Vaga ${indice + 1}`;
    const simbolo = tipo === "operarios" ? "operario" : tipo;
    const icone = TD.iconeDaMiniatura(simbolo, treino ? nivelDaTropa : null);
    const carta = '<span class="sorteio-verso mini-carta-pesquisa" aria-hidden="true"></span>';
    if (pesquisa) return `<span class="cidade-vaga pesquisa-pendente" data-estado="em-treino" role="img"
      aria-label="Carta em pesquisa" title="Pesquisa de Feitiços em andamento">${carta}
      <span class="cidade-vaga-progresso" aria-hidden="true">${this.simboloDoProgresso("treino")}</span></span>`.repeat(pesquisa);
    const ficha = `<svg class="cidade-vaga-unidade" viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>`;
    if (!treino) {
      const rotulo = `${ordem} livre`;
      if (this.modoCidade !== "recrutamento" || !disponivel)
        return `<span class="cidade-vaga" data-estado="livre" title="${rotulo}">${ficha}</span>`;
      const escolha = this.vagasDeTreinoSelecionadas.get(id);
      const botao = (classe, arte, acao, habilitado, pergaminho) => {
        const marcada = escolha?.tipo === classe && (!pergaminho || escolha.pergaminhos.has(pergaminho));
        const visto = marcada ? `<span class="cidade-vaga-progresso cidade-vaga-marcada" aria-hidden="true">${this.simboloDoProgresso("pronto")}</span>` : "";
        const pesquisaAttr = pergaminho ? `data-pesquisa="${pergaminho}"` : "";
        return `<button type="button" class="cidade-vaga" data-estado="livre" data-vaga-treino="${id}"
          data-tipo-vaga="${classe}" ${pesquisaAttr} title="${acao}" aria-label="${acao}" aria-pressed="${marcada}"
          ${habilitado ? "" : "disabled"}>${arte}${visto}</button>`;
      };
      if (tipo === "operarios" && this.estado.pesquisas) {
        return botao(tipo, ficha, "Treinar operário", this.estado.podeTreinarOperario()) +
          [1, 2].map(n => botao("pesquisa", carta,
            "Pesquisar 1 carta · 1 ouro",
            escolha?.pergaminhos?.has(n) || this.estado.podePesquisar((escolha?.quantidade || 0) + 1), n)).join("");
      }
      return botao(tipo, ficha, `${ordem} · Selecionar ${this.nomeDaFichaDeTreino(tipo)}`, true);
    }
    const pronto = treino.turnoDisponivel <= this.estado.turno;
    const estado = pronto ? "pronta" : "em-treino";
    const rotulo = pronto ? `${ordem} com reforço pronto` : `${ordem} em treino até o turno ${treino.turnoDisponivel}`;
    const icones = `${ficha}<span class="cidade-vaga-progresso" aria-hidden="true">${this.simboloDoProgresso(pronto && colocavel ? "pronto" : "treino")}</span>`;
    const acao = `Colocar ${this.nomeDaFichaDeTreino(tipo)} · ${ordem}`;
    return colocavel ? `<button type="button" class="cidade-vaga" data-estado="${estado}" data-colocar-reforco="${id}"
        data-tipo-vaga="${tipo}" title="${acao}" aria-label="${acao}">${icones}</button>`
      : `<span class="cidade-vaga" data-estado="${estado}" title="${rotulo}">${icones}</span>`;
  }

  nomeDaFichaDeTreino(tipo) {
    return tipo === "operarios" ? "operário" : TD.Combate.nomeDaUnidade(tipo).toLowerCase();
  }

  simboloDoProgresso(tipo) {
    return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${SIMBOLOS_DE_PROGRESSO[tipo]}</svg>`;
  }

  configurarGestosDaPlanta() {
    const { vistaPlanta, dialogo } = this.cartao;
    const ponteiros = new Map();
    let ultimoToque, toque;
    let referencia;
    let ignorarClique = false;
    const ativa = () => vistaPlanta.hasAttribute("data-zoom-ativo");
    const posicao = e => ({ x: e.clientX, y: e.clientY });
    const medir = () => {
      const [primeiro, segundo] = ponteiros.values();
      if (!segundo) return primeiro;
      return {
        x: (primeiro.x + segundo.x) / 2,
        y: (primeiro.y + segundo.y) / 2,
        distancia: Math.max(1, Math.hypot(primeiro.x - segundo.x, primeiro.y - segundo.y))
      };
    };
    const iniciarArraste = () => {
      ignorarClique = true;
      vistaPlanta.setAttribute("data-arrastando", "");
      for (const id of ponteiros.keys()) vistaPlanta.setPointerCapture(id);
    };
    const encerrar = e => {
      if (!ponteiros.delete(e.pointerId)) return;
      if (toque && !toque.duplo && !ignorarClique && e.type === "pointerup" &&
          e.timeStamp - toque.inicio <= 300 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 7) {
        ultimoToque = { ...toque, fim: e.timeStamp };
      }
      toque = null;
      referencia = medir();
      if (!ponteiros.size) vistaPlanta.removeAttribute("data-arrastando");
    };
    vistaPlanta.addEventListener("wheel", e => {
      if (!ativa() || !e.deltaY) return;
      e.preventDefault();
      this.atualizarZoomDaCidade(this.zoomDaCidade - Math.sign(e.deltaY) * 10, e.clientX);
    }, { passive: false });
    vistaPlanta.addEventListener("keydown", e => {
      if (!ativa() || !["+", "-", "0"].includes(e.key)) return;
      e.preventDefault();
      this.atualizarZoomDaCidade(e.key === "0" ? 100 : this.zoomDaCidade + (e.key === "+" ? 10 : -10));
    });
    vistaPlanta.addEventListener("pointerdown", e => {
      if (!ativa() || e.button !== 0 || ponteiros.size === 2 || (ponteiros.size && e.pointerType !== "touch")) return;
      if (!ponteiros.size) ignorarClique = false;
      toque = !ponteiros.size && e.pointerType === "touch" ? {
        ...posicao(e), inicio: e.timeStamp, zoom: this.zoomDaCidade,
        duplo: ultimoToque && e.timeStamp - ultimoToque.fim <= 350 &&
          Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) <= 30
      } : null;
      ultimoToque = null;
      ponteiros.set(e.pointerId, posicao(e));
      referencia = medir();
      if (ponteiros.size === 2) iniciarArraste();
    });
    vistaPlanta.addEventListener("pointermove", e => {
      if (!ativa() || !ponteiros.has(e.pointerId)) return;
      ponteiros.set(e.pointerId, posicao(e));
      const atual = medir();
      const deslocamento = referencia.x - atual.x;
      const vertical = referencia.y - atual.y;
      if (toque?.duplo && !ignorarClique && Math.hypot(deslocamento, vertical) >= 7 &&
          (e.timeStamp - toque.inicio < 200 || Math.abs(vertical) < Math.abs(deslocamento))) toque.duplo = false;
      if (toque?.duplo) {
        const dy = atual.y - toque.y;
        if (!ignorarClique && Math.hypot(atual.x - toque.x, dy) < 7) return;
        if (!ignorarClique) iniciarArraste();
        this.atualizarZoomDaCidade(toque.zoom * 2 ** (dy / 180), toque.x, 0, toque.y);
        return;
      }
      if (ponteiros.size === 2) {
        this.atualizarZoomDaCidade(this.zoomDaCidade * atual.distancia / referencia.distancia,
          referencia.x, deslocamento, referencia.y, vertical);
      } else {
        if (!ignorarClique && Math.hypot(deslocamento, vertical) < 5) return;
        if (!ignorarClique) iniciarArraste();
        if (vistaPlanta.hasAttribute("data-ampliada")) vistaPlanta.scrollBy(deslocamento, vertical);
        else dialogo.scrollTop += vertical;
      }
      referencia = atual;
    });
    for (const evento of ["pointerup", "pointercancel"]) vistaPlanta.addEventListener(evento, encerrar);
    vistaPlanta.addEventListener("lostpointercapture", e => {
      if (e.target === vistaPlanta) encerrar(e);
    });
    vistaPlanta.addEventListener("pointerleave", e => {
      if (!vistaPlanta.hasPointerCapture(e.pointerId)) encerrar(e);
    });
    vistaPlanta.addEventListener("click", e => {
      if (!ativa() || !ignorarClique || e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
      ignorarClique = false;
    }, true);
    dialogo.addEventListener("close", () => {
      ponteiros.clear();
      ultimoToque = toque = null;
      vistaPlanta.removeAttribute("data-arrastando");
    });
    vistaPlanta.addEventListener("scroll", () => this.sincronizarTerrenoDaCidade());
    window.addEventListener("resize", () => {
      if (dialogo.open && vistaPlanta.style.blockSize) this.reservarAlturaDaPlantaAmpliada();
      if (dialogo.open) this.sincronizarTerrenoDaCidade();
    });
  }

  sincronizarTerrenoDaCidade() {
    const { vistaPlanta } = this.cartao;
    const ficha = vistaPlanta.closest(".cidade-ficha");
    const escala = Number(vistaPlanta.style.getPropertyValue("--zoom-cidade")) || 1;
    if (escala === 1) {
      ficha.style.removeProperty("background-size");
      ficha.style.removeProperty("background-position");
      return;
    }
    const planta = vistaPlanta.getBoundingClientRect();
    const base = ficha.getBoundingClientRect();
    const x = (planta.left - base.left - ficha.clientLeft) * (1 - escala) - vistaPlanta.scrollLeft;
    const y = (planta.top - base.top - ficha.clientTop) * (1 - escala) - vistaPlanta.scrollTop;
    const altura = ficha.clientHeight * escala;
    ficha.style.backgroundSize = `100% 100%, calc(var(--largura-campo, 100%) * ${escala}) calc(${altura}px * var(--altura-campo, 1))`;
    ficha.style.backgroundPosition = `0 0, ${x}px ${y}px`;
  }

  reservarAlturaDaPlantaAmpliada() {
    const { vistaPlanta } = this.cartao;
    const ampliada = vistaPlanta.hasAttribute("data-ampliada");
    const { scrollLeft, scrollTop } = vistaPlanta;
    vistaPlanta.removeAttribute("data-ampliada");
    vistaPlanta.style.removeProperty("block-size");
    vistaPlanta.style.blockSize = `${vistaPlanta.getBoundingClientRect().height}px`;
    if (ampliada) {
      vistaPlanta.setAttribute("data-ampliada", "");
      vistaPlanta.scrollTo(scrollLeft, scrollTop);
    }
  }

  atualizarZoomDaCidade(nivel = this.zoomDaCidade, x, deslocamento = 0, y, vertical = 0) {
    const { vistaPlanta } = this.cartao;
    const anterior = Number(vistaPlanta.style.getPropertyValue("--zoom-cidade")) || 1;
    this.zoomDaCidade = Math.max(100, Math.min(250, nivel));
    const escala = vistaPlanta.hasAttribute("data-zoom-ativo") ? this.zoomDaCidade / 100 : 1;
    const manterAltura = escala > 1;
    if (manterAltura && !vistaPlanta.style.blockSize) this.reservarAlturaDaPlantaAmpliada();
    else if (!manterAltura) vistaPlanta.style.removeProperty("block-size");
    if (escala === anterior && !deslocamento && !vertical) return;
    const ancoraY = y === undefined ? vistaPlanta.clientHeight / 2 : y - vistaPlanta.getBoundingClientRect().top;
    const topo = (vistaPlanta.scrollTop + ancoraY) * escala / anterior - ancoraY + vertical;
    const ancora = x === undefined ? vistaPlanta.clientWidth / 2 : x - vistaPlanta.getBoundingClientRect().left;
    const posicao = (vistaPlanta.scrollLeft + ancora) * escala / anterior - ancora + deslocamento;
    vistaPlanta.toggleAttribute("data-ampliada", escala > 1);
    vistaPlanta.style.setProperty("--zoom-cidade", escala > 1 ? escala : "");
    vistaPlanta.scrollLeft = posicao;
    vistaPlanta.scrollTop = topo;
    this.sincronizarTerrenoDaCidade();
  }

  atualizarModosDaCidade(vez) {
    const { dialogo, painelConstruir, construirForte, painelEvoluir, totalCompra,
      modoRecrutamento, acoesPlanta, encerrarTurno, edificiosPorTipo, orientacao, vistaPlanta } = this.cartao;
    const { estado } = this;
    const compra = vez && estado.fase === "compra";
    const compraConfirmada = compra && Boolean(estado.opcaoCompraAtual);
    const continuarObras = compra && estado.opcaoCompraAtual === "construcao";
    const escolhendoCompra = compra && !compraConfirmada;
    const podeConstruir = escolhendoCompra || continuarObras;
    const colocacao = vez && estado.fase === "colocar-em-jogo";
    const { acao, jogador } = this.cidadeAberta;
    const colocandoReforcos = colocacao && acao !== "obras" && this.destinosDisponiveis(jogador.id).size > 0;
    const concluindoObras = colocacao && acao !== "reforcos" && estado.obrasDaCidadeParaConcluir().length > 0;
    const forte = podeConstruir && estado.locaisParaConstruirForte().length > 0;
    const consultarCusto = podeConstruir && estado.podeConsultarCustoDeConstrucao();
    const consultarForte = consultarCusto && estado.operariosAptosParaForte().length > 0;
    if (continuarObras) this.modoCidade = "construcao";
    else if (!escolhendoCompra) this.modoCidade = null;
    const construindo = this.modoCidade === "construcao";
    const evoluindo = this.modoCidade === "evolucao";
    const recrutando = this.modoCidade === "recrutamento";
    if (!recrutando) this.vagasDeTreinoSelecionadas.clear();
    if (!construindo && !evoluindo) this.limparTiposDaCompra();
    if (!evoluindo) this.evolucaoConsultada = null;

    painelConstruir.hidden = !escolhendoCompra && !(continuarObras && (this.tiposSelecionadosNaCompra.size || this.fortesMarcados.length));
    painelEvoluir.hidden = !escolhendoCompra;
    modoRecrutamento.hidden = !escolhendoCompra;
    const colocacaoFinalizada = colocacao && !estado.obrasDaCidadeParaConcluir().length &&
      !estado.fortesParaConcluir().length && !this.destinosDisponiveis(jogador.id).size;
    acoesPlanta.hidden = !compra && !colocacaoFinalizada;
    encerrarTurno.hidden = this.pesquisaPendente || !colocacaoFinalizada && !(compraConfirmada && painelConstruir.hidden);
    encerrarTurno.textContent = "Passar";
    encerrarTurno.setAttribute("aria-label", (colocacao ? "Passar — Encerrar Colocar em Jogo" : "Passar — Encerrar Fortalecimento"));
    acoesPlanta.classList.toggle("continuar-obras", continuarObras);
    dialogo.classList.toggle("cidade-em-fortalecimento", compra);
    if (construindo && !construirForte.querySelector(".clareira-cidade")) {
      construirForte.insertAdjacentHTML("afterbegin", this.clareiraDaCidade("forte"));
    }
    totalCompra.hidden = !escolhendoCompra && !construindo;
    orientacao.hidden = !compra && !colocacao;
    const marcados = this.fortesMarcados;
    const existentes = estado.fortesDoJogador(jogador.id).filter(f => !marcados.some(m => m.substituirId === f.id));
    const lista = [...existentes, ...marcados];
    const adicionar = construindo && forte && this.operariosLivresParaForte(marcados).length;
    construirForte.hidden = !existentes.length && !adicionar && !consultarForte;
    construirForte.disabled = !construindo || (!adicionar && !consultarForte);
    construirForte.classList.toggle("com-fortes", Boolean(existentes.length));
    const desenho = construirForte.querySelector("svg:not(.clareira-cidade)");
    desenho.setAttribute("viewBox", "0 0 " + (40 * Math.max(1, existentes.length)) + " 40");
    desenho.innerHTML = existentes.length ? existentes.map((f, i) =>
      `<use href="#ic-forte" width="40" height="40" x="${40*i}"/>`).join("") : '<use href="#ic-forte"/>';
    const legendaForte = construirForte.querySelector(".cidade-lote-rotulo");
    legendaForte.textContent = !lista.length ? "Construir Forte" : adicionar ? (lista.length === 1 ? "+ Forte" : "Substituir") : existentes.length === 1 ? "Forte" : "Fortes";
    construirForte.title = existentes.map(f => this.nomeDoCampo(f.territorioId) + (estado.obraEmAndamento(f) ? " · em construção" : "")).join("\n");
    for (const anterior of this.cartao.fortesCidade.querySelectorAll("[data-retirar-forte], .subtotal-fortes")) anterior.remove();
    marcados.forEach((f, i) => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.dataset.retirarForte = i;
      botao.title = "Cancelar forte · " + this.nomeDoCampo(f.territorioId) + " (" + f.territorioId + ")";
      botao.setAttribute("aria-label", botao.title);
      botao.setAttribute("aria-pressed", "true");
      botao.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><use class="forte-marcado" href="#ic-forte' + (f.equipe.length === 2 ? "" : "-em-obras") + '"/></svg>';
      this.cartao.fortesCidade.insertBefore(botao, construirForte);
    });
    if (marcados.length) {
      const { custo } = estado.avaliarSelecaoDeCompra("construcao", [], false, null, marcados);
      const destino = marcados.length === 1 ? this.cartao.fortesCidade.querySelector("[data-retirar-forte]") : this.cartao.fortesCidade;
      destino.insertAdjacentHTML("beforeend",
        '<span class="cidade-custo-recrutar subtotal-fortes">' + iconesDoCusto(custo) + '</span>');
    }
    construirForte.toggleAttribute("data-construcao-bloqueada", consultarForte);
    edificiosPorTipo.classList.toggle("cidade-em-compra", compra);
    edificiosPorTipo.classList.toggle("construcao-ativa", construindo);
    edificiosPorTipo.classList.toggle("recrutamento-ativo", recrutando);
    edificiosPorTipo.classList.toggle("colocacao-ativa", colocandoReforcos);
    edificiosPorTipo.classList.toggle("obras-ativas", concluindoObras);
    const consultando = !this.modoCidade && !colocandoReforcos && !concluindoObras;
    vistaPlanta.toggleAttribute("data-zoom-ativo", consultando);
    if (consultando) vistaPlanta.tabIndex = 0;
    else vistaPlanta.removeAttribute("tabindex");
    this.atualizarZoomDaCidade();
  }

  mostrarImpedimentoDaConstrucao(tipo) {
    const { estado } = this;
    const jogador = this.cidadeAberta?.jogador;
    if (!jogador || jogador !== estado.jogadorAtual || this.modoCidade !== "construcao") return;
    const motivo = tipo && estado.impedimentoParaConstruirEdificio(tipo);
    const avisos = [avisoDeRecursosEmFalta(estado.recursosQueFaltamParaConstruir())];
    if (motivo === "limite") avisos.push("Limite de construções desta classe atingido.");
    if (motivo === "operario") avisos.push("É preciso ter um operário disponível na cidade.");
    this.atualizarOrientacaoDaCidade(jogador, avisos.filter(Boolean).join(" "));
    this.cartao.requisitoEvolucao.scrollIntoView({ block: "nearest" });
  }

  atualizarOrientacaoDaCidade(jogador, aviso = "") {
    const { edificiosPorTipo, construirForte, destinosDosFortes, requisitoEvolucao } = this.cartao;
    const controles = [...edificiosPorTipo.querySelectorAll("[data-consulta-evolucao]")];
    const selecionado = controles.find(botao => botao.dataset.consultaEvolucao === this.evolucaoConsultada);
    if (!selecionado) this.evolucaoConsultada = null;
    for (const botao of controles) botao.setAttribute("aria-expanded", String(botao === selecionado));
    const semObras = this.modoCidade === "construcao" && construirForte.hidden &&
      !edificiosPorTipo.querySelector("[data-construir-edificio]");
    const colocacao = edificiosPorTipo.querySelector("[data-colocar-reforco]") && (destinosDosFortes.hidden
      ? "Arraste ou clique numa ficha para colocá-la na cidade."
      : "Arraste a ficha até a cidade ou um forte. Você também pode selecionar a ficha e escolher o destino.");
    const obras = edificiosPorTipo.querySelector("[data-concluir-obra]") && "Clique nas obras destacadas para concluí-las.";
    const acao = this.cidadeAberta.acao;
    const mensagemDeFim = acao === "obras" ? "Nenhuma obra disponível para finalizar."
      : acao === "reforcos" ? "Nenhuma unidade disponível para colocar." : "";
    let orientacaoRacial = "";
    if (this.modoCidade === "construcao" && jogador === this.estado.jogadorAtual) {
      if (this.estado.habilidadeRacial("mortos-vivos")) {
        orientacaoRacial = "O operário fica livre. A obra termina na próxima fase Colocar em Jogo.";
      } else if (this.estado.habilidadeRacial("azul") && !this.estado.opcaoCompraAtual) {
        const imediata = [...this.equipesDeObra.values()].some(equipe => equipe.length === 2);
        orientacaoRacial = imediata ? "Construção imediata · 3 de ouro e 3 de madeira por dupla. Toque de novo para cancelar."
          : "Toque novamente para construir de imediato com 2 operários, 3 de ouro e 3 de madeira.";
      }
    }
    const orientacao = semObras ? "Nenhuma obra disponível neste Fortalecimento."
      : orientacaoRacial || [obras, colocacao].filter(Boolean).join(" ") || MODOS_DA_CIDADE[this.modoCidade]?.orientacao ||
        (this.estado.fase === "colocar-em-jogo" ? mensagemDeFim : "");
    const confirmacao = !this.cartao.encerrarTurno.hidden && this.estado.fase === "compra" &&
      CONFIRMACOES_DA_COMPRA[this.estado.opcaoCompraAtual];
    const mensagem = aviso || confirmacao || (selecionado
      ? selecionado.dataset.descricao || this.requisitosDaEvolucao(selecionado.dataset.tipoEvolucao, jogador)
      : orientacao);
    if (requisitoEvolucao.textContent !== mensagem) {
      requisitoEvolucao.textContent = mensagem;
      requisitoEvolucao.scrollTop = 0;
    }
  }

  cartaoDaEvolucao(tipo, jogador, imagem) {
    const perfil = this.estado.perfilUnidade(tipo, jogador.id);
    const { unidade, classe } = EDIFICIOS_DA_CIDADE[tipo];
    const disponivel = this.estado[`podeEvoluir${classe}`]();
    const marcada = disponivel && this.tiposSelecionadosNaCompra.has(tipo);
    const nivel = marcada ? perfil.nivel + 1 : perfil.nivel;
    const exibido = marcada ? this._faccao(jogador.faccao)[`niveis${classe}`][perfil.nivel] : perfil;
    const habilidade = this.habilidadeDaUnidade(exibido);
    const selos = (habilidade ? this.seloDeHabilidade(`evolucao-${tipo}-habilidade`, habilidade, { naCidade: true }) : "") +
      this.seloDeVitoria(`evolucao-${tipo}-vitoria`, exibido.pontosVitoria, true);
    const rotulo = disponivel ? `Evoluir ${unidade.toLowerCase()} para o nível ${perfil.nivel + 1}` : `Ver requisitos de evolução de ${unidade.toLowerCase()}`;
    const acao = disponivel ? `data-evoluir aria-pressed="${marcada}"`
      : `data-consulta-evolucao="${tipo}" aria-controls="cidade-evolucao-requisito" aria-expanded="false"`;
    const progresso = marcada ? "pronto" : disponivel ? "evoluir" : "bloqueado";
    const descricao = `cidade-evolucao-perfil-${tipo}`;
    return `<div class="cidade-predio-visual cidade-evolucao-visual">
      ${imagem}
      <button class="cidade-evolucao-brasao" type="button" data-tipo-evolucao="${tipo}" ${acao}
        aria-label="${rotulo}" aria-describedby="${descricao}" title="${rotulo}">
        <svg class="cidade-evolucao-ficha" viewBox="0 0 40 40" aria-hidden="true"><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel)}"/></svg>
        <span class="cidade-evolucao-nivel" aria-hidden="true">Nv. ${perfil.nivel}${marcada ? ` → ${nivel}` : ""}</span>
        <span class="cidade-evolucao-estado" aria-hidden="true">${this.simboloDoProgresso(progresso)}</span>
      </button>
      <span id="${descricao}" class="somente-leitor">Nível atual ${perfil.nivel}.${marcada ? ` Prévia do nível ${nivel}.` : ""}</span>
    </div>
    <h4 class="cidade-evolucao-nome">${unidade}</h4>
    ${selos ? `<div class="perfil-selos cidade-evolucao-selos">${selos}</div>` : ""}`;
  }

  rotuloDoNivelDaUnidade(tipo, jogador, { nivel }) {
    const { classe } = EDIFICIOS_DA_CIDADE[tipo];
    const maximo = this._faccao(jogador.faccao)?.[`niveis${classe}`]?.length || nivel;
    return `Nível ${nivel} de ${maximo}`;
  }

  forcaVisualDaUnidade({ forca }) {
    return `<div class="perfil-unidade-forca"><span>Força</span><strong>${forca}</strong></div>`;
  }

  perfilVisualDaUnidade(tipo, jogador, perfil, { consulta = "", selos = "" } = {}) {
    const { unidade } = EDIFICIOS_DA_CIDADE[tipo];
    const rotulo = `${unidade} · ${this.rotuloDoNivelDaUnidade(tipo, jogador, perfil)}`;
    return `<div class="perfil-unidade">
      <div class="perfil-unidade-dados"${consulta}>
        <svg class="perfil-unidade-ficha" viewBox="0 0 40 40" role="img" aria-label="${rotulo}"><title>${rotulo}</title><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel, jogador.faccao)}"/></svg>
        ${this.forcaVisualDaUnidade(perfil)}
      </div>
      <div class="perfil-selos">${selos}</div>
    </div>`;
  }

  seloDeHabilidade(id, habilidade, { descricao = habilidade.descricao, valor = "", aplicada = false, naCidade = false } = {}) {
    const { nome, icone } = habilidade;
    return this.seloDoPerfil(id, nome, `${nome} · ${descricao}`, `ic-habilidade-${icone}`, `habilidade-${icone}${aplicada ? " aplicada" : ""}`, valor, naCidade);
  }

  seloDeVitoria(id, pontos, naCidade = false) {
    if (!pontos) return "";
    const nome = `+${pontos} ${pontos === 1 ? "ponto" : "pontos"} de vitória`;
    return this.seloDoPerfil(id, nome, `${nome} pela evolução da unidade.`, "ic-pontos-vitoria", "selo-vitoria", `+${pontos}`, naCidade);
  }

  seloDoPerfil(id, nome, descricao, icone, classe, valor, naCidade) {
    const consulta = naCidade
      ? `data-consulta-evolucao="${id}" data-descricao="${descricao}" aria-controls="cidade-evolucao-requisito" aria-expanded="false" title="${nome}"`
      : `data-consulta-batalha="${id}" data-descricao="${descricao}" aria-controls="batalha-descricao-habilidade" aria-expanded="false"`;
    return `<button type="button" class="perfil-selo ${classe}" ${consulta} aria-label="${nome}">
      ${icone ? `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>` : iconeVetorialDeMagia(nome) || "✦"}${valor}
    </button>`;
  }

  requisitosDaEvolucao(tipo, jogador) {
    const estado = this.estado;
    const { unidade, listarProntos } = EDIFICIOS_DA_CIDADE[tipo];
    const perfil = estado.perfilUnidade(tipo, jogador.id);
    const requisito = perfil.quarteisParaEvoluir ?? perfil.edificiosParaEvoluir;
    if (!requisito) return `${unidade} · Nível máximo alcançado.`;

    const requisitos = [];
    if (estado.tiposEvoluidosNaCompra.has(tipo)) requisitos.push("Esta classe já evoluiu neste Fortalecimento.");
    const categoria = { treino: "treinar", construcao: "construir" }[estado.opcaoCompraAtual];
    if (categoria) requisitos.push(`Você escolheu ${categoria} neste Fortalecimento.`);
    if (estado[listarProntos](jogador.id).length < requisito) {
      requisitos.push(`Requer ${this.nomeDoEdificio(tipo, jogador, requisito)} no nível ${requisito}.`);
    }
    const saldo = jogador.recursos;
    const faltam = ["madeira", "ouro"].filter(recurso => saldo[recurso] < TD.Combate.custoEvolucao[recurso])
      .map(recurso => `${TD.Combate.custoEvolucao[recurso] - saldo[recurso]} de ${recurso}`);
    if (faltam.length) requisitos.push(`Para pagar a evolução, obtenha mais ${faltam.join(" e ")}.`);
    return `${unidade} · ${requisitos.join(" ")}`;
  }

  habilidadeDaUnidade(perfil) {
    return Object.entries(HABILIDADES_UNIDADE).find(([tipo]) => perfil[tipo])?.[1];
  }

  acoesDeColocacao(jogadorId) {
    return {
      colocar: this.destinosDisponiveis(jogadorId).size > 0,
      concluir: this.estado.obrasDaCidadeParaConcluir().length > 0
    };
  }

  avisoDaCidade(jogador, compra) {
    if (!jogador.ehHumano) return compra ? "O computador está no Fortalecimento." : "O computador está na colocação.";
    if (this.escolhendoForte) return this.estado.operariosParaConstruirForte().some(o => this.estado.podeCooperar(o.territorioId))
      ? "Com dois operários, toque outra vez para concluir de imediato e mais uma para cancelar. Volte por Fortalecer."
      : "Toque no operário para marcar ou desmarcar um forte. Volte por Fortalecer.";
    if (compra) {
      if (this.estado.podeFortalecerNaCidade()) return "";
      return this.estado.podeConsultarCustoDeConstrucao() ? "Abra sua cidade para consultar o custo das obras."
        : "Nenhuma ação de Fortalecimento disponível.";
    }
    const { colocar, concluir } = this.acoesDeColocacao(jogador.id);
    if (this.estado.fortesParaConcluir().length) return "Clique em um forte destacado para concluir a obra.";
    if (concluir) return "Abra sua cidade para concluir a construção.";
    if (colocar) {
      return "Toque em “Colocar unidades” e escolha um ícone no mapa ou abra a cidade.";
    }
    const treino = this.estado.treinoAtual;
    if (!treino) return "Nenhum operário pronto para colocar.";
    return !this.estado.podeColocarOperario() ? "O operário continua em treino até que haja espaço na cidade." : "";
  }

  avisoDeFasePulada() {
    const estado = this.estado;
    const { jogadorAtual, fase } = estado;
    if (!jogadorAtual.ehHumano || fase === "fim" || estado.cartasFase.pendente || this.escolhaCartaNoMapa ||
        estado.cartasFase.podeUsarRecursos(jogadorAtual.id) || estado.cartasFase.podeUsarApeloDoTurno(jogadorAtual.id) ||
        estado.cartasFase.locaisParaRuina(jogadorAtual.id).length) return "";
    if (fase === "movimento") {
      const temMovimento = estado.estruturasElficas().length || estado.pecasEmJogo.some(peca => estado.destinosDaPeca(peca).length > 0);
      return !estado.opcoesPacto() && !estado.opcoesBesouro() && !estado.opcoesFenix() && !estado.opcoesTeleporte() && !temMovimento && !estado.cartasFase.adversariosDaSentinela(jogadorAtual.id).length && !estado.cartasFase.locaisDeRapidez(jogadorAtual.id).length &&
        !estado.cartasFase.opcoesPortal(jogadorAtual.id).length && estado.podeEncerrarMovimento() && !estado.movimentosDaVez.length &&
        !estado.camposDeBatalha().length && !estado.temIndefesos()
        ? "Movimento pulado · sem movimentos disponíveis" : "";
    }
    if (fase === "recolha") {
      return estado.podeEncerrarRecolha() && !estado.territoriosRecolhidos.size && !estado.cartasFase.florestasParaRevigorar(jogadorAtual.id).length
        ? "Coleta pulada · sem recursos para coletar" : "";
    }
    if (fase === "colocar-em-jogo") {
      if (estado.auraPesquisa || estado.cartasPesquisaPendentes.length || estado.pesquisas?.get(jogadorAtual.id)) return "";
      const { colocar, concluir } = this.acoesDeColocacao(jogadorAtual.id);
      return !estado.locaisDoHeroi().length && !colocar && !concluir && !estado.fortesParaConcluir().length
        ? "Colocar em Jogo pulado · sem reforços ou obras disponíveis" : "";
    }

    return fase === "compra" && !estado.podeFortalecerNaCidade()
      ? "Fortalecimento pulado · sem ações disponíveis" : "";
  }

  agendarFimDaFase() {
    const { estado } = this;
    const { fase } = estado;
    if (!["colocar-em-jogo", "compra"].includes(fase)) return;
    TD.relogio.cancelar(this.temporizadorFimDaFase);
    const { jogadorAtual, turno } = estado;
    this.temporizadorFimDaFase = TD.relogio.agendar(() => {
      if (estado.fase !== fase || estado.jogadorAtual !== jogadorAtual ||
          estado.turno !== turno || !this.avisoDeFasePulada()) return;
      if (this.cartao.dialogo.open) this.cartao.dialogo.close();
      if (this.cartaoForte.dialogo.open) this.cartaoForte.dialogo.close();
      this.encerrarParticipacao();
    }, 680);
  }

  async apresentarFimDaPartida(resultado, vencedores, motivo) {
    const painel = document.createElement("dialog");
    painel.className = "carta-no-tabuleiro fim-partida fim-" + resultado;
    painel.setAttribute("aria-label", "Fim de partida");
    const emblema = resultado === "vitoria"
      ? '<use href="#ic-pontos-vitoria" width="40" height="40"/>'
      : '<path d="M20 3 35 8v10q0 11-15 19Q5 29 5 18V8Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="m23 4-8 14h9l-7 17" fill="none" stroke="currentColor" stroke-width="3"/>';
    painel.innerHTML = `<small>Fim de partida</small><svg viewBox="0 0 40 40">${emblema}</svg>
      <strong>${resultado === "vitoria" ? "Vitória!" : "Derrota"}</strong><b></b><span></span>
      <form method="dialog"><button>Ver mapa</button><a href="index.html">Voltar ao menu</a></form>`;
    painel.querySelector("b").textContent = (resultado === "vitoria" ? "" : "Vitória de ") + vencedores;
    painel.querySelector("span").textContent = motivo;
    document.body.append(painel);
    try {
      painel.showModal();
      this.somDaPartida.efeito("fim-" + resultado);
      await new Promise(resolve => painel.addEventListener("close", resolve, { once: true }));
    } finally {
      painel.remove();
    }
  }

  dispensarEscolha(painel, fechar) {
    const botao = document.createElement("button");
    botao.className = "dispensar-escolha";
    botao.textContent = "×";
    botao.setAttribute("aria-label", "Dispensar ação");
    botao.onclick = fechar;
    painel.append(botao);
    return botao;
  }

  focarEscolhaNoMapa(elemento, painel, origem = null, centralizar = false) {
    if (!elemento) return;
    const render = this.renderTabuleiro, area = this.el.tabuleiro.parentElement;
    const vista = area.getBoundingClientRect(), alvo = elemento.getBoundingClientRect();
    const x = alvo.left + alvo.width / 2, y = alvo.top + alvo.height / 2;
    let direita = vista.right, fundo = Math.min(innerHeight, vista.bottom);
    const topo = Math.max(vista.top, parseFloat(getComputedStyle(area).paddingTop) || 0);
    if (painel) {
      const p = painel.getBoundingClientRect();
      if (p.left > vista.left + vista.width / 2) direita = Math.min(direita, p.left);
      else fundo = Math.min(fundo, p.top);
      const coberto = alvo.right > p.left && alvo.left < p.right && alvo.bottom > p.top && alvo.top < p.bottom;
      render.cancelarCamera?.();
      if (!centralizar && !coberto && alvo.left >= vista.left && alvo.right <= vista.right &&
          alvo.top >= topo && alvo.bottom <= Math.min(innerHeight, vista.bottom)) return;
    }
    let centroX = x, centroY = y;
    if (origem) {
      // Mantém as duas pontas do raio à vista quando couberem no zoom atual.
      const r = origem.getBoundingClientRect();
      const dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y;
      const livreX = Math.max(0, direita - vista.left - alvo.width - 24);
      const livreY = Math.max(0, fundo - topo - alvo.height - 24);
      centroX += Math.max(-livreX, Math.min(livreX, dx)) / 2;
      centroY += Math.max(-livreY, Math.min(livreY, dy)) / 2;
    }
    return render._deslizarCamera({
      left: area.scrollLeft + centroX - (vista.left + direita) / 2,
      top: area.scrollTop + centroY - (topo + fundo) / 2
    });
  }

  iniciarEscolhaNoMapa(painel, selecionar) {
    this.renderTabuleiro.cancelarCamera?.();
    const area = this.el.tabuleiro.parentElement;
    const bloqueados = [...area.parentElement.children].filter(el => el !== area && !el.inert);
    for (const el of bloqueados) el.inert = true;
    const eventos = ["click", "dblclick", "pointerdown", "keydown"];
    for (const tipo of eventos) area.addEventListener(tipo, selecionar, true);
    area.classList.add("escolha-no-mapa");
    document.body.append(painel);
    const reposicionar = () => {
      const r = area.getBoundingClientRect();
      painel.style.setProperty("--centro-mapa", (r.left + r.width / 2) + "px");
      painel.style.setProperty("--largura-mapa", r.width + "px");
      painel.style.setProperty("--base-mapa", Math.max(0, window.innerHeight - r.bottom) + "px");
    };
    const observador = new ResizeObserver(reposicionar);
    observador.observe(area);
    reposicionar();
    return () => {
      observador.disconnect();
      for (const tipo of eventos) area.removeEventListener(tipo, selecionar, true);
      for (const el of bloqueados) el.inert = false;
      area.classList.remove("escolha-no-mapa");
    };
  }

  oferecerAltarDeChamas(alvoIA, resultadoIA) {
    const estado = this.estado;
    const alvos = alvoIA ? [alvoIA] : estado.alvosDoAltar();
    const esperar = ms => new Promise(resolve => TD.relogio.agendar(resolve, ms));
    if (!alvos.length || document.querySelector(".altar-decisao[open]")) return;
    const painel = document.createElement("dialog");
    painel.className = "altar-decisao";
    painel.innerHTML = "<h2>Altar de Chamas</h2><p>Com 1 ou 2, converta a tropa.</p><div></div><footer></footer>";
    const lista = painel.querySelector("div");
    const sair = document.createElement("button");
    sair.hidden = true;
    sair.onclick = () => painel.close();
    painel.querySelector("footer").append(sair);
    if (alvoIA) {
      painel.querySelector("h2").textContent = "Altar de Chamas · IA";
      painel.querySelector("p").textContent = "Tentativa de conversão";
      painel.querySelector("footer").hidden = true;
      painel.oncancel = e => e.preventDefault();
    }
    const mapa = this.el.tabuleiro;
    const destaque = document.createElementNS(mapa.namespaceURI, "g");
    destaque.setAttribute("class", "selecao-altar");
    destaque.setAttribute("pointer-events", "none");
    destaque.setAttribute("aria-hidden", "true");
    destaque.innerHTML = `
      <circle r="21" fill="none" stroke="#241807" stroke-width="6"/>
      <circle r="21" fill="none" stroke="#ffdc66" stroke-width="3.5"/>
      <circle cx="15" cy="-15" r="9" fill="#ffdc66" stroke="#241807" stroke-width="1.5"/>
      <path d="M10.5 -15l3 3 6-7" fill="none" stroke="#241807" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    const ficha = u => mapa.querySelector('[data-unidade-id="' + u.id + '"]');
    const opcoes = new Map();
    const selecionar = e => {
      if (!mapa.contains(e.target)) return;
      if (e.type === "keydown" && !["Enter", " "].includes(e.key)) return;
      const unidade = e.target.closest("[data-unidade-id]");
      if (e.type === "pointerdown" && !unidade) return;
      e.stopPropagation();
      if (e.type === "click" || e.type === "keydown") {
        e.preventDefault();
        if (!alvoIA && rolar.isConnected) opcoes.get(unidade?.dataset.unidadeId)?.click();
      }
    };
    const restaurarMapa = this.iniciarEscolhaNoMapa(painel, selecionar);
    painel.onclose = () => {
      estado.altarResolvido = true;
      mapa.querySelectorAll(".alvo-altar").forEach(f => f.classList.remove("alvo-altar", "classe-alvo"));
      destaque.remove();
      restaurarMapa();
      painel.remove();
    };
    const rolar = document.createElement("button");
    rolar.textContent = "Converter";
    const fechar = this.dispensarEscolha(painel, () => painel.close());
    fechar.hidden = !!alvoIA;
    rolar.disabled = true;
    sair.after(rolar);
    for (const alvo of alvos) {
      const botao = document.createElement("button");
      const t = estado.tabuleiro.obter(alvo.territorioId);
      const local = t.id === estado.altarDeChamas ? "Altar" : t.tipo === "vazio" ? "Campo" : TD.TERRENOS[t.tipo].curto;
      botao.setAttribute("aria-label", TD.Combate.nomeDaUnidade(alvo.tipo) + " " + alvo.numero + " · " + local + " " + t.id);
      const jogador = estado.jogadores.find(j => j.id === alvo.jogadorId);
      const icone = this.iconeDaTropa(alvo, jogador, estado.perfilUnidade(alvo.tipo, jogador.id).nivel);
      botao.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#' + icone + '"/></svg>';
      botao.setAttribute("aria-pressed", "false");
      botao.onclick = () => {
        lista.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
        botao.setAttribute("aria-pressed", "true");
        mapa.querySelector(".classe-alvo")?.classList.remove("classe-alvo");
        const atual = ficha(alvo);
        destaque.remove();
        if (atual) {
          atual.classList.add("classe-alvo");
          this.focarEscolhaNoMapa(atual, painel);
          const { x, y, width, height } = atual.getBBox();
          destaque.setAttribute("transform", `translate(${x + width / 2} ${y + height / 2}) scale(${Math.max(width, height) / 40})`);
          atual.parentElement.append(destaque);
        }
        const topo = botao.getBoundingClientRect().top - lista.getBoundingClientRect().top + lista.scrollTop;
        if (topo < lista.scrollTop || topo + botao.offsetHeight > lista.scrollTop + lista.clientHeight) {
          lista.scrollTop = topo - (lista.clientHeight - botao.offsetHeight) / 2;
        }
        rolar.disabled = false;
        rolar.onclick = tentar;
      };
      const tentar = async () => {
        painel.oncancel = e => e.preventDefault();
        const resultado = resultadoIA || estado.tentarConversao(alvo);
        rolar.remove();
        fechar.remove();
        if (!resultado) return painel.close();
        this.somDaPartida.rolar();
        const dado = document.createElement("span");
        dado.className = "dado-batalha";
        botao.disabled = true;
        lista.replaceChildren(botao, dado);
        lista.scrollTop = 0;
        painel.querySelector("p").textContent = alvoIA ? "A IA está rolando o dado…" : "Rolando…";
        sair.disabled = true;
        await girarDado(dado, 0, 760);
        if (!painel.open) return;
        sair.disabled = false;
        dado.innerHTML = faceDoDado(resultado.dado);
        dado.classList.toggle("acerto", Boolean(resultado.converter));
        painel.querySelector("p").textContent = "Dado " + resultado.dado +
          (resultado.converter ? (alvoIA ? " · A IA conseguiu!" : " · Sucesso") : " · Falha");
        if (alvoIA) {
          await esperar(resultado.converter ? 950 : 1500);
          if (!resultado.converter) return painel.close();
        }
        if (!resultado.converter) {
          sair.hidden = false;
          sair.textContent = "Continuar";
          return;
        }
        if (!alvoIA) await esperar(600);
        const animar = !TD.animacoesReduzidas;
        destaque.remove();
        const antiga = ficha(alvo);
        const nova = resultado.converter();
        const chegada = nova && ficha(nova);
        const retrato = botao.querySelector("use");
        if (nova) {
          this.somDaPartida.magia("Conversão do Altar");
          const dono = estado.jogadorAtual;
          const nivel = estado.perfilUnidade(nova.tipo, dono.id).nivel;
          const convertido = retrato.cloneNode(false);
          convertido.setAttribute("href", "#" + this.iconeDaTropa(nova, dono, nivel));
          retrato.before(convertido);
          botao.setAttribute("aria-label", estado.rotuloDaTropa(nova, nivel));
          if (!animar || !antiga || !chegada) retrato.remove();
        }
        if (animar && antiga && chegada) {
          painel.querySelector("p").textContent = "Convertendo…";
          const duracao = 1150;
          const cor = chegada.getAttribute("color");
          const origem = antiga.getAttribute("color");
          const transicao = { duration: duracao, easing: "ease-in-out" };
          const efeitos = [chegada.animate([
            { color: origem, filter: "brightness(1)" },
            { color: "#ffca68", filter: "brightness(1.2) drop-shadow(0 0 3px #ffbd50)" },
            { color: cor, filter: "brightness(1)" }
          ], { ...transicao, id: "altar-conversao" })];
          efeitos.push(retrato.animate([{ opacity: 1 }, { opacity: 0 }],
            { ...transicao, id: "altar-retrato", fill: "forwards" }));
          // Se os níveis diferirem, dissolva a antiga divisa sobre a nova.
          let divisa;
          if (antiga.getAttribute("href") !== chegada.getAttribute("href")) {
            divisa = chegada.cloneNode(false);
            divisa.removeAttribute("data-unidade-id");
            divisa.setAttribute("href", antiga.getAttribute("href"));
            divisa.setAttribute("color", origem);
            divisa.setAttribute("pointer-events", "none");
            chegada.after(divisa);
            efeitos.push(divisa.animate([{ opacity: 1 }, { opacity: 0 }], { ...transicao, fill: "forwards" }));
          }
          await Promise.allSettled(efeitos.map(efeito => efeito.finished));
          retrato.remove();
          divisa?.remove();
        }
        if (alvoIA) {
          painel.querySelector("p").textContent = "Tropa convertida pela IA.";
          await esperar(700);
        } else if (nova) {
          painel.querySelector("p").textContent = "Tropa convertida.";
          await esperar(500);
        }
        this.atualizarJogadores();
        this.atualizarTurno();
        painel.close();
      };
      lista.append(botao);
      opcoes.set(alvo.id, botao);
      ficha(alvo)?.classList.add("alvo-altar");
    }
    painel.show();
    lista.firstElementChild.click();
    if (alvoIA) {
      lista.firstElementChild.disabled = true;
      const fechado = new Promise(resolve => painel.addEventListener("close", resolve, { once: true }));
      return esperar(1250).then(() => rolar.onclick()).then(() => fechado);
    }
  }

  async mostrarRetornoDoAltar() {
    const retorno = this.retornoDoAltar;
    if (retorno.animando) return;
    const { heroi, destino, turno } = retorno;
    const mesmaVez = () => this.estado.turno === turno && this.estado.fase === "colocar-em-jogo" &&
      this.estado.altarDoJogador() === heroi && heroi.territorioId === destino;
    retorno.animando = true;
    try {
      if (mesmaVez()) await this.ressurgirNoMapa(heroi, destino);
    } finally {
      if (this.retornoDoAltar === retorno) {
        this.retornoDoAltar = null;
        if (retorno.passar && mesmaVez()) {
          TD.relogio.cancelar(this.temporizadorFimDaFase);
          this.encerrarParticipacao();
        }
      }
    }
  }

  async ressurgirNoMapa(heroi, destino) {
    const r = this.renderTabuleiro;
    r.enquadrarTerritorio(destino, r.zoom);
    if (TD.animacoesReduzidas) return;
    const ficha = r.svg.querySelector(`.ficha-combate[data-unidade-id="${heroi.id}"]`);
    if (!ficha) return;
    const { jogadorAtual, turno } = this.estado;
    TD.relogio.cancelar(this.temporizadorFimDaFase);
    const { x, y, width, height } = ficha.getBBox();
    const luz = document.createElementNS(r.svg.namespaceURI, "g");
    luz.setAttribute("transform", `translate(${x + width/2} ${y + height/2}) scale(${width/40})`);
    luz.setAttribute("pointer-events", "none");
    luz.setAttribute("aria-hidden", "true");
    luz.innerHTML = `<defs><linearGradient id="luz-retorno-cidade" x2="0" y2="1">
      <stop stop-color="#ffdb74" stop-opacity="0"/><stop offset="1" stop-color="#fff7bd"/>
      </linearGradient></defs>
      <ellipse cy="15" rx="24" ry="8" fill="#ffcd5466" stroke="#fff5ac" stroke-width="2"/>
      <path d="M-22 -96H22L13 15H-13Z M-6 -96H6L4 15H-4Z" fill="url(#luz-retorno-cidade)"/>
      <g fill="#fff9ce"><path d="M-21 -16l2 6 4 2-4 1-2 6-1-6-5-1 5-2Z M18 -32l2 7 5 2-5 1-2 7-2-7-5-1 5-2Z"/></g>`;
    r.svg.append(luz);
    const tempo = {duration:1150, easing:"ease-in-out"};
    luz.animate([{opacity:0},{opacity:1,offset:.32},{opacity:0}],tempo);
    luz.querySelector("ellipse").animate([
      {scale:"0", transformOrigin:"0px 15px"}, {scale:"1.45", transformOrigin:"0px 15px"}
    ],tempo);
    luz.querySelector("g").animate([{translate:"0 24px"},{translate:"0 -25px"}],tempo);
    try {
      await ficha.animate([
        {opacity:0, translate:"0 10px", filter:"brightness(4)"},
        {opacity:1, translate:"0 -4px", filter:"brightness(2) drop-shadow(0 0 5px gold)", offset:.56},
        {opacity:1, translate:"0 0", filter:"brightness(1)"}
      ], {...tempo, id:"ressurreicao-na-cidade"}).finished.catch(() => {});
    } finally {
      luz.remove();
      if (this.estado.fase === "colocar-em-jogo" && this.estado.jogadorAtual === jogadorAtual &&
          this.estado.turno === turno) this.agendarFimDaFase();
    }
  }

  escolherCasaDoHeroi(locais) {
    if (!locais.length) return;
    const e = this.estado, h = e.altarDoJogador();
    const cidade = e._cidadeDoJogador(e.jogadorAtual)?.territorio;
    if (locais.length === 1) {
      if (!e.colocarHeroi(locais[0])) return false;
      void this.ressurgirNoMapa(h, locais[0]);
      return true;
    }
    const destinos = locais.map(id => ({ id, nome: id === cidade ? "Cidade" : "Forte " + id }));
    const painel = document.createElement("dialog");
    painel.className = "painel-herois painel-teleporte mapa-retorno";
    painel.setAttribute("aria-label", "Retorno de " + h.nome);
    painel.innerHTML = `<h2><span class="retrato-heroi" style="background-position:${TD.Herois.posicaoRetrato(e.herois.get(h.jogadorId))}"></span>Retorno do herói</h2>
      ${this.mapaTeleporte(null, destinos)}
      <footer><button>Voltar</button><button disabled>Confirmar</button></footer>`;
    const [voltar, confirmar] = painel.querySelectorAll("footer button");
    const casas = painel.querySelectorAll(".destino-teleporte");
    let escolha;
    casas.forEach((casa, i) => {
      casa.onclick = () => {
        escolha = destinos[i];
        casas.forEach(c => c.setAttribute("aria-pressed", String(c === casa)));
        painel.querySelector(".previa-retorno")?.remove();
        painel.querySelectorAll(".vaga-retorno[transform]").forEach(g => g.removeAttribute("transform"));
        const r = this.renderTabuleiro, fichas = casa.querySelectorAll(".vaga-retorno");
        const vagas = r._posicoesEmFileiras(fichas.length + 1);
        const centro = vaga => ({
          x: Number(casa.dataset.x) + vaga.dx * r.raio,
          y: Number(casa.dataset.y) + vaga.dy * r.raio
        });
        // Redistribui apenas as cópias do painel, preservando as rotações das peças.
        fichas.forEach((grupo, indice) => {
          const caixa = grupo.getBBox(), vaga = vagas[indice + 1];
          const { x, y } = centro(vaga);
          const escala = vaga.tamanho * r.raio / Math.max(caixa.width, caixa.height, 1);
          grupo.setAttribute("transform", `translate(${x} ${y}) scale(${escala}) translate(${-caixa.x - caixa.width / 2} ${-caixa.y - caixa.height / 2})`);
        });
        const lado = vagas[0].tamanho * r.raio;
        const { x, y } = centro(vagas[0]);
        casa.insertAdjacentHTML("beforeend", `<use class="previa-retorno" aria-hidden="true"
          href="#${TD.iconeDaMiniatura("heroi", h.nivel)}" color="${e.jogadorAtual.cor}"
          x="${x - lado / 2}" y="${y - lado / 2}" width="${lado}" height="${lado}"/>`);
        painel.querySelector("output").textContent = escolha.id === cidade ? "Cidade · " + this.nomeDoCampo(cidade) : escolha.nome;
        confirmar.disabled = false;
      };
      casa.onkeydown = evento => {
        if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          casa.onclick();
        }
      };
    });
    voltar.onclick = () => painel.close();
    confirmar.onclick = () => {
      if (!escolha || !e.colocarHeroi(escolha.id)) return;
      painel.close();
      void this.ressurgirNoMapa(h, escolha.id);
      if (!TD.animacoesReduzidas) {
        this.renderTabuleiro.svg.animate([
          { clipPath: "inset(0 44% round 14px)", opacity: .65 },
          { clipPath: "inset(0 0% round 0px)", opacity: 1 }
        ], { duration: 360, easing: "ease-out", id: "abrir-mapa-retorno" });
      }
    };
    painel.onclose = () => painel.remove();
    document.body.append(painel);
    painel.showModal();
  }

  mapaTeleporte(h, destinos, tropas, terremoto) {
    const r = this.renderTabuleiro;
    const retorno = !h;
    const locais = destinos.map(d => d.id);
    if (!retorno) locais.unshift(h.territorioId);
    const centros = locais.map(id => r._centro(this.estado.tabuleiro.obter(id)));
    const xs = centros.map(c => c.x), ys = centros.map(c => c.y);
    const margem = r.raio * (retorno ? 1.7 : 1.18);
    const x = Math.min(...xs) - margem, y = Math.min(...ys) - margem;
    const w = Math.max(...xs) + margem - x, altura = Math.max(...ys) + margem - y;
    const terreno = [...this.estado.tabuleiro.todos()].map(t => {
      const c = r._centro(t);
      if (c.x < x - margem || c.x > x + w + margem || c.y < y - margem || c.y > y + altura + margem) return "";
      return r.ilustrarTerritorio(t, c, r.raio, r.vertical).outerHTML;
    }).join("");
    const casas = locais.map((id, i) => {
      const t = this.estado.tabuleiro.obter(id);
      const {x, y} = centros[i];
      const fichas = [...r.svg.querySelectorAll(`[data-territorio-id="${id}"]`)].map(f => {
        const copia = f.cloneNode(true);
        copia.removeAttribute("tabindex");
        copia.removeAttribute("role");
        return retorno ? `<g class="vaga-retorno">${copia.outerHTML}</g>` : copia.outerHTML;
      }).join("");
      const nome = this.nomeDoCampo(id);
      const destino = retorno || i > 0;
      const acao = destino ? `role="button" tabindex="0" aria-pressed="false" aria-label="${retorno ? destinos[i].nome + " · " : ""}${nome}${terremoto || retorno ? "" : " · " + destinos[i-1].vagas + " vagas"}"` : "";
      return `<g class="${destino ? "destino-teleporte" : "origem-teleporte"}" ${acao} data-casa="${id}" data-x="${x}" data-y="${y}">
        <title>${nome}</title>${r.ilustrarTerritorio(t, centros[i], r.raio, r.vertical).outerHTML}
        ${fichas}<polygon class="borda-portal" points="${r._pontos(r._vertices(t))}"/>
        ${destino ? `<polygon class="aura-destino" points="${r._pontos(r._vertices(t))}"/>` : ""}
        </g>`;
    }).join("");
    const mapa = `<p>${terremoto ? "Toque na casa que deseja atingir" : "Toque no hexágono de destino"}</p>
      <div class="janela-teleporte"><svg class="mapa-teleporte" viewBox="${x} ${y} ${w} ${altura}" role="group" aria-label="${retorno ? "Locais de retorno" : terremoto ? "Alvos do Terremoto" : "Destinos do teleporte"}">
        <g opacity=".32">${terreno}</g>${casas}</svg></div>
      <output class="local-teleporte"></output>`;
    if (retorno) return mapa;
    if (terremoto) return mapa + '<div class="alvos-terremoto"></div>';
    return mapa + `<div class="grupo-teleporte">${[h, ...tropas].map(u => {
        const nivel = u.heroi ? u.nivel : this.estado.perfilUnidade(u.tipo, u.jogadorId).nivel;
        const icone = u.heroi ? null : this.iconeDaTropa(u, this.estado.jogadorAtual, nivel);
        const nome = u.heroi ? h.nome : this.estado.rotuloDaTropa(u, nivel) + (u.numero == null ? "" : " #" + u.numero);
        return `<label title="${nome}">${u.heroi ? "" : '<input type="checkbox" aria-label="' + nome + '">'}
          ${u.heroi ? `<span class="retrato-heroi" style="background-position:${TD.Herois.posicaoRetrato("arquimago")}"></span>`
            : `<svg viewBox="0 0 40 40" color="${this.estado.jogadorAtual.cor}"><use href="#${icone}"/></svg>`}
          <small>${nome}</small></label>`;
      }).join("")}</div>`;
  }

  async animarTeleporte(origem, destino, partida, ids, companhia) {
    const r = this.renderTabuleiro, mapa = r.svg;
    const app = document.getElementById("app");
    const zoom = r.zoom;
    if (TD.animacoesReduzidas) {
      r.enquadrarTerritorio(destino, zoom);
      return;
    }
    const chegada = ids.map(id => mapa.querySelector(`.ficha-combate[data-unidade-id="${id}"]`)).filter(Boolean);
    const camada = document.createElementNS(mapa.namespaceURI, "g");
    camada.setAttribute("class", "efeito-teleporte");
    camada.style.pointerEvents = "none";
    const bloqueado = app.inert;
    const restantes = [...mapa.querySelectorAll(`[data-territorio-id="${origem}"]`)];
    const ocultas = [...chegada, ...restantes];
    const anteriores = ocultas.map(f => f.style.visibility);
    const quadro = () => new Promise(resolve => TD.relogio.quadro(resolve));
    const portal = async (id, fichas, entrada) => {
      r.enquadrarTerritorio(id, Math.max(zoom, 265));
      const { x, y } = r._centro(this.estado.tabuleiro.obter(id));
      const efeitos = [];
      camada.replaceChildren();
      if (!entrada) camada.append(...companhia);
      const viajantes = fichas.map(f => {
        f.removeAttribute("tabindex");
        f.removeAttribute("data-unidade-id");
        f.style.visibility = "visible";
        const g = document.createElementNS(mapa.namespaceURI, "g");
        g.setAttribute("class", "viajante-teleporte");
        if (entrada) g.style.opacity = "0";
        g.append(f);
        camada.append(g);
        const b = g.getBBox();
        g.style.transformOrigin = `${b.x + b.width / 2}px ${b.y + b.height / 2}px`;
        return g;
      });
      await quadro();
      await quadro();
      for (let k = 0; k < 3; k++) {
        const anel = document.createElementNS(mapa.namespaceURI, "circle");
        anel.setAttribute("cx", x);
        anel.setAttribute("cy", y);
        anel.setAttribute("r", r.raio * .8);
        anel.setAttribute("class", "anel-teleporte");
        camada.append(anel);
        efeitos.push(anel.animate([
          { transform: "scale(.05) rotate(0deg)", opacity: 0 },
          { opacity: 1, offset: .45 },
          { transform: "scale(1.3) rotate(180deg)", opacity: 0 }
        ], { duration: 920, delay: k * 105, direction: entrada ? "normal" : "reverse", fill: "both" }));
      }
      for (const [i, f] of viajantes.entries()) {
        const b = f.getBBox();
        const dx = x - b.x - b.width / 2, dy = y - b.y - b.height / 2;
        efeitos.push(f.animate([
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(1.2)", opacity: 1, filter: "brightness(1.6) drop-shadow(0 0 5px cyan)", offset: .32 },
          { transform: `translate(${dx}px,${dy}px) scale(.08)`, filter: "brightness(5)", opacity: 0 }
        ], { duration: 830, delay: 95 + i * 65, direction: entrada ? "reverse" : "normal", fill: "both" }));
      }
      await Promise.allSettled(efeitos.map(a => a.finished));
    };
    try {
      app.inert = true;
      mapa.append(camada);
      for (const f of ocultas) f.style.visibility = "hidden";
      await portal(origem, partida.filter(Boolean), false);
      await portal(destino, chegada.map(f => f.cloneNode(true)), true);
    } finally {
      camada.remove();
      ocultas.forEach((f,i) => f.style.visibility = anteriores[i]);
      app.inert = bloqueado;
      r.enquadrarTerritorio(destino, zoom);
    }
  }

  async animarTerremoto(painel) {
    if (TD.animacoesReduzidas) return;
    const alvo = painel.querySelector('.alvos-terremoto [aria-pressed="true"]');
    const cena = document.createElement("div");
    cena.className = "queda-terremoto";
    cena.style.color = alvo.style.color;
    cena.innerHTML = '<div class="obra-terremoto"></div><strong></strong>';
    cena.lastElementChild.textContent = alvo.textContent;
    const obra = cena.firstElementChild;
    for (const corte of ["0 0, 38% 0, 30% 40%, 43% 55%, 32% 100%, 0 100%",
      "38% 0, 69% 0, 59% 55%, 73% 72%, 68% 100%, 32% 100%, 43% 55%, 30% 40%",
      "69% 0, 100% 0, 100% 100%, 68% 100%, 73% 72%, 59% 55%"]) {
      const parte = alvo.querySelector("svg").cloneNode(true);
      parte.style.clipPath = "polygon(" + corte + ")";
      obra.append(parte);
    }
    painel.oncancel = e => e.preventDefault();
    painel.replaceChildren(painel.querySelector("h2"), cena);
    const tremor = obra.animate([0,-5,6,-8,8,-4,0].map(x => ({ transform: "translateX(" + x + "px)" })),
      { duration: 220, iterations: 2 });
    const quedas = [...obra.children].map((parte,i) => {
      const lado = i - 1;
      return parte.animate([
        { transform: "none", opacity: 1 },
        { transform: `translate(${lado * 12}px, -5px) rotate(${lado * 8}deg)`, opacity: 1, offset: .25 },
        { transform: `translate(${lado * 32}px, 75px) rotate(${lado * 42}deg)`, opacity: 0 }
      ], { delay: 360 + i * 45, duration: 640, easing: "ease-in", fill: "forwards" });
    });
    for (let i = 0; i < 14; i++) {
      const poeira = document.createElement("i");
      obra.append(poeira);
      quedas.push(poeira.animate([
        { opacity: 0, transform: "scale(.2)" },
        { opacity: .85, offset: .35 },
        { opacity: 0, transform: `translate(${(i-6.5)*15}px, -${24+i%4*13}px) scale(2)` }
      ], { delay: 700 + i%3*40, duration: 680, fill: "both" }));
    }
    await Promise.allSettled([tremor, ...quedas].map(a => a.finished));
  }

  oferecerMagiaMapa({ h, poder, mao, destinos, tropas, terremoto, reencarnacao }) {
    const painel = document.createElement("dialog");
    painel.className = "painel-herois pagamento-mana painel-besouro";
    painel.innerHTML = `<h2>${iconeDeMagia(poder.nome)} ${poder.nome}</h2>
      ${destinos ? this.mapaTeleporte(h, destinos, tropas, terremoto)
      : reencarnacao ? `<span class="retrato-heroi" style="display:block;width:68px;height:68px;margin:auto;background-position:${TD.Herois.posicaoRetrato("tauren")}"></span>
        <p>Chefe Tauren · Ferimento fatal</p><strong>Recuperar toda a vida · ${"❤️".repeat(h.vida)}</strong>`
      : poder.fenix ? `<svg width="58" height="58" viewBox="0 0 40 40"><use href="#ic-inv-fenix"/></svg>
        <p>Infantaria · Força 4 · 2 dados</p>` : `<p>Besouros · ${h.besouros || 0}/3 → ${(h.besouros || 0) + 1}/3</p>`}
      <p>Escolha cartas para pagar ${poder.custo} de mana.</p>
      <div class="cartinhas-mana"></div>
      <footer><button>Passar</button><span class="reserva-mana" role="img"></span><button hidden></button></footer>`;
    const [passar, usar] = painel.querySelectorAll("button");
    if (reencarnacao) {
      painel.classList.add("painel-reencarnacao");
      usar.dataset.acaoMana = "Reviver";
    }
    if (destinos) usar.dataset.acaoMana = "Confirmar";
    const lista = painel.querySelector(".cartinhas-mana");
    const indices = () => [...lista.querySelectorAll("input:checked")].map(el => Number(el.value));
    const atualizar = (origem, valor) => {
      const total = indices().reduce((s, i) => s + TD.Experiencia.mana(mao[i]), 0);
      for (const el of lista.querySelectorAll("input")) el.disabled = !el.checked && total >= poder.custo;
      mostrarMana(usar, total, poder.custo, origem, valor);
    };
    this.montarCartasDeMana(lista, mao, atualizar);
    atualizar(null, 0);
    let destino, alvoTerremoto;
    const caixas = [...painel.querySelectorAll(".grupo-teleporte input")];
    const grupo = () => tropas.filter((u, i) => caixas[i].checked);
    if (destinos) {
      painel.classList.add("painel-teleporte");
      usar.disabled = true;
      const casas = painel.querySelectorAll(".destino-teleporte");
      const limitar = () => {
        if (terremoto) {
          const lista = painel.querySelector(".alvos-terremoto");
          lista.replaceChildren();
          const alvos = terremoto.alvos.filter(a => a.local === destino?.id);
          painel.querySelector(".local-teleporte").textContent = destino
            ? this.nomeDoCampo(destino.id) + " · Escolha o que destruir" : "Dourado · Vidente　 Azul · Alvos";
          alvoTerremoto = null;
          usar.disabled = true;
          for (const alvo of alvos) {
            const dono = this.estado.jogadores.find(j => j.id === alvo.jogadorId);
            const edificio = alvo.obra.territorioId ? null : EDIFICIOS_DA_CIDADE[alvo.obra.tipo || "infantaria"];
            const botao = document.createElement("button");
            botao.type = "button";
            botao.style.color = dono.cor;
            botao.innerHTML = `<svg viewBox="0 0 ${edificio ? "120 72" : "40 40"}"><use href="#ic-${edificio ? "edificio-" + edificio.icone : "forte"}"/></svg><span></span>`;
            const nome = edificio ? edificio.nomes[dono.faccao] + " " + alvo.quantidade + " → " + (alvo.quantidade - 1) : "Forte";
            botao.lastElementChild.textContent = nome + " · " + dono.nome;
            botao.onclick = () => {
              alvoTerremoto = alvo;
              painel.querySelector(".local-teleporte").textContent = "Alvo · " + botao.lastElementChild.textContent;
              for (const b of lista.children) b.setAttribute("aria-pressed", String(b === botao));
              usar.disabled = false;
            };
            lista.append(botao);
          }
          if (alvos.length === 1) lista.firstChild.click();
          return;
        }
        const cheio = !destino || grupo().length >= destino.vagas;
        for (const c of caixas) c.disabled = !c.checked && cheio;
        painel.querySelector(".local-teleporte").textContent = destino
          ? this.nomeDoCampo(destino.id) + " · Tropas " + grupo().length + "/" + destino.vagas
          : "Dourado · Origem　 Azul · Destinos";
      };
      for (const [i, casa] of casas.entries()) {
        casa.onclick = () => {
          destino = destinos[i];
          for (const el of casas) el.setAttribute("aria-pressed", String(el === casa));
          if (!terremoto && grupo().length > destino.vagas) for (const c of caixas) c.checked = false;
          usar.disabled = false;
          limitar();
        };
        casa.onkeydown = e => {
          if (["Enter", " "].includes(e.key)) { e.preventDefault(); casa.onclick(); }
        };
      }
      for (const c of caixas) c.onchange = limitar;
      limitar();
    }
    passar.onclick = () => painel.close();
    usar.onclick = async () => {
      if (reencarnacao) {
        reencarnacao.resolve({ alvo: reencarnacao.alvo, indices: indices() });
        painel.close();
        return;
      }
      if (terremoto) {
        if (alvoTerremoto) {
          const pagamento = indices();
          await this.animarTerremoto(painel);
          terremoto.resolve({ alvo: alvoTerremoto, indices: pagamento });
          painel.close();
        }
        return;
      }
      if (!destinos) {
        if (poder.fenix ? this.estado.invocarFenixNoMapa(indices()) : this.estado.invocarBesouroNoMapa(indices())) painel.close();
        return;
      }
      const escolhidas = grupo(), origem = h.territorioId;
      const ids = [h, ...escolhidas].map(u => u.id);
      // Preserve a disposição original das peças até o portal fechar.
      const locais = [...this.renderTabuleiro.svg.querySelectorAll(`[data-territorio-id="${origem}"]`)];
      const partida = locais.filter(f => ids.includes(f.dataset.unidadeId)).map(f => f.cloneNode(true));
      const companhia = locais.filter(f => !ids.includes(f.dataset.unidadeId)).map(f => f.cloneNode(true));
      if (!destino || !this.estado.teleportar(destino.id, escolhidas, indices())) return;
      painel.close();
      await this.animarTeleporte(origem, destino.id, partida, ids, companhia);
    };
    painel.onclose = () => { painel.remove(); (terremoto || reencarnacao)?.resolve({}); };
    document.body.append(painel);
    painel.showModal();
  }

  pactoDisponivel() {
    const e = this.estado;
    if (e.jogadorAtual?.ehHumano && !e.combateEmResolucao && !e.batalhaAtual) return e.opcoesPacto();
  }

  async animarPacto(painel, origem) {
    const gota = painel.querySelector(".gota-pacto .cheia");
    const vida = painel.querySelector(".vida-heroi");
    const feridas = vida.querySelector(".ferimentos");
    const coracao = document.createElement("span");
    coracao.textContent = "♥";
    feridas.textContent = feridas.textContent.slice(1);
    feridas.prepend(coracao);
    const centro = el => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const [x, y] = centro(gota);
    const [a, b] = centro(origem);
    const [c, d] = centro(coracao);
    origem.animate([{ transform: "scale(1)" },
      { transform: `translate(${x-a}px,${y-b}px) scale(.15)`, opacity: 0 }],
      { duration: 280, easing: "ease-in", fill: "forwards" });
    await gota.animate([
      { clipPath: "inset(100% 0 0)", opacity: 1 },
      { clipPath: "inset(0)", opacity: 1 }
    ], { duration: 160, delay: 200, fill: "both" }).finished;
    await gota.animate([
      { transform: "scale(1.15)" },
      { transform: `translate(${c-x}px,${d-y}px) scale(.45)`, opacity: 0 }
    ], { duration: 240, easing: "ease-in-out", fill: "forwards" }).finished;
    coracao.style.color = "#ff8686";
    await coracao.animate([{ transform: "scale(1.65)", textShadow: "0 0 8px #ff4760" },
      { transform: "scale(1)", textShadow: "none" }], { duration: 180 }).finished;
  }

  oferecerPacto({ h, tropas }) {
    const painel = document.createElement("dialog");
    painel.className = "painel-herois painel-pacto";
    painel.setAttribute("aria-labelledby", "titulo-pacto");
    painel.innerHTML = `<h2 id="titulo-pacto">${iconeDeMagia("Pacto da Morte")} Pacto da Morte</h2>
      <div class="cura-pacto"><span class="retrato-heroi" style="background-position:${TD.Herois.posicaoRetrato("cavaleiro")}"></span>
        <span>Cavaleiro da Morte<br>${TD.Herois.vidaVisual(h)} → ${TD.Herois.vidaVisual({ vida: h.vida, ferimentos: h.ferimentos - 1 })}</span></div>
      <div class="gota-pacto" aria-hidden="true">${gotaMana(false)}${gotaMana()}</div>
      <div class="escolhas-pacto">
        <fieldset><legend>Escolha a tropa a sacrificar</legend>
          <div class="cartinhas-mana">${tropas.map((u,i) => {
            const nivel = this.estado.perfilUnidade(u.tipo, u.jogadorId).nivel;
            const icone = this.iconeDaTropa(u, this.estado.jogadorAtual, nivel);
            return `<label><input type="radio" name="tropa" value="${i}">
              <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>
              ${this.estado.rotuloDaTropa(u, nivel)}${u.numero == null ? "" : " #" + u.numero}</label>`;
          }).join("")}</div>
        </fieldset>
      </div>
      <footer><button>Passar</button><button disabled>Sacrificar e curar</button></footer>`;
    const [passar, usar] = painel.querySelectorAll("button");
    painel.onchange = () => { usar.disabled = !painel.querySelector("input:checked"); };
    passar.onclick = () => painel.close();
    usar.onclick = async () => {
      const tropa = painel.querySelector("input:checked");
      try {
        if (!tropa || !this.estado.usarPacto(tropas[tropa.value])) return;
        this.atualizarJogadores();
        if (!TD.animacoesReduzidas) {
          painel.inert = true;
          await this.animarPacto(painel, tropa.nextElementSibling);
        }
      } catch (erro) {
        if (erro.name !== "AbortError") throw erro;
      } finally {
        painel.close();
      }
    };
    painel.onclose = () => painel.remove();
    document.body.append(painel);
    painel.showModal();
  }

  dispensarAvisoDeFase() {
    TD.relogio.cancelar(this.temporizadorAviso);
    this.liberarAviso?.();
    this.liberarAviso = null;
    this.avisoCentralAtivo = false;
    this.el.vezNoCentro.hidden = true;
    this.anuncioAtual = null;
    this.avancoAutomaticoPendente = false;
  }

  async animarRaioDoCranio(ficha) {
    if (!ficha || TD.animacoesReduzidas) return;
    const mapa = this.el.tabuleiro;
    const origem = this.renderTabuleiro._centro(this.estado.tabuleiro.obter(this.estado.tabuleiro.mapa.santuario));
    const caixa = ficha.getBoundingClientRect();
    const destino = new DOMPoint(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
      .matrixTransform(mapa.getScreenCTM().inverse());
    const dx = destino.x - origem.x, dy = destino.y - origem.y;
    const distancia = Math.hypot(dx, dy);
    if (!distancia) return;
    const efeito = document.createElementNS(mapa.namespaceURI, "g");
    efeito.setAttribute("class", "descarga-cranio");
    efeito.setAttribute("pointer-events", "none");
    efeito.setAttribute("aria-hidden", "true");
    const ponto = (t, desvio) => (origem.x + t * dx - dy * desvio / distancia) + " " +
      (origem.y + t * dy + dx * desvio / distancia);
    const passos = Math.max(10, Math.round(distancia / 15));
    const pontos = Array.from({ length: passos + 1 }, (_, i) =>
      ponto(i / passos, i && i < passos ? (i % 2 ? 1 : -1) * (2 + Math.random() * 9) : 0));
    const trilha = "M" + pontos.join(" L");
    const ramos = [0.3, 0.62].map((t, i) => {
      const lado = i ? -1 : 1;
      return "M" + pontos[Math.round(t * passos)] + " L" + ponto(t + .07, 19 * lado) +
        " L" + ponto(t + .12, 15 * lado) + " L" + ponto(t + .18, 37 * lado);
    }).join(" ");
    efeito.innerHTML = `
      <circle cx="${origem.x}" cy="${origem.y}" r="16" fill="#edffff" stroke="#65cfff" stroke-width="5"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="${trilha}" stroke="#327aff" stroke-width="16" opacity=".48"/>
        <path d="${trilha}" stroke="#66eaff" stroke-width="8"/>
        <path d="${trilha}" stroke="white" stroke-width="3.5"/>
        <path d="${ramos}" stroke="#bdfbff" stroke-width="2.5"/>
      </g>
      <g transform="translate(${destino.x} ${destino.y})">
        <circle r="24" fill="#9dfaff" fill-opacity=".5" stroke="white" stroke-width="3"/>
        <path d="M0 -38L6 -7 30 -20 10 0 36 10 7 9 0 35 -6 10 -33 18 -9 0 -29 -23 -6 -9Z" fill="white"/>
      </g>`;
    mapa.append(efeito);
    try {
      for (const linha of efeito.querySelectorAll("g:first-of-type path")) {
        const comprimento = linha.getTotalLength();
        linha.style.strokeDasharray = comprimento;
        linha.animate([{ strokeDashoffset: comprimento }, { strokeDashoffset: 0 }],
          { delay: 140, duration: 220, fill: "backwards" });
      }
      efeito.lastElementChild.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 0 }],
        { delay: 345, duration: 430, fill: "both" });
      await efeito.animate([{ opacity: 0 }, { opacity: 1, offset: .17 },
        { opacity: 1, offset: .6 }, { opacity: 0 }], 820).finished.catch(() => {});
    } finally {
      efeito.remove();
    }
  }

  async mostrarImpactoDoRaio(alvo, botao, anterior, sobreviveu) {
    const efeito = document.createElement("div");
    efeito.className = "impacto-do-raio";
    efeito.setAttribute("role", "status");
    efeito.setAttribute("aria-label", botao.title + (sobreviveu ? "" : " · Baixa"));
    const figura = alvo.heroi ? document.createElement("span") : botao.querySelector("svg").cloneNode(true);
    if (alvo.heroi) {
      figura.className = "retrato-heroi";
      figura.style.backgroundPosition = TD.Herois.posicaoRetrato(this.estado.herois.get(alvo.jogadorId));
    }
    efeito.append(figura);
    const coracoes = document.createElement("div");
    if (alvo.heroi) {
      for (let i = 0; i < alvo.vida; i++) {
        const coracao = document.createElement("i");
        coracao.textContent = i < anterior ? "♥" : "♡";
        coracoes.append(coracao);
      }
      efeito.append(coracoes);
    }
    document.body.append(efeito);
    try {
      const reduzido = TD.animacoesReduzidas;
      if (!reduzido) figura.animate([{ filter: "brightness(2.5)" }, { filter: "brightness(1)" }], 280);
      if (alvo.heroi) {
        const perdido = coracoes.children[anterior - 1];
        if (!reduzido) await perdido.animate([
          { transform: "scale(1)" }, { transform: "scale(1.5)", color: "white", offset: .45 },
          { transform: "scale(.4)", opacity: 0 }
        ], 600).finished.catch(() => {});
        perdido.textContent = "♡";
      }
      if (!sobreviveu) {
        if (reduzido) figura.style.filter = "grayscale(1)";
        else await figura.animate([
          { filter: "brightness(1.8)" }, { filter: "grayscale(1)", offset: .45 },
          { transform: "scale(.35)", opacity: 0 }
        ], { duration: 1100, fill: "forwards" }).finished.catch(() => {});
      }
      if (sobreviveu || reduzido) await new Promise(resolve => TD.relogio.agendar(resolve, reduzido ? 1100 : 650));
    } finally {
      efeito.remove();
    }
  }

  async oferecerRaios() {
    const e = this.estado, atacante = e.jogadorAtual;
    const op = e.opcoesDeRaios();
    if (!op) return;
    const painel = document.createElement("dialog");
    painel.className = "altar-decisao painel-raios";
    painel.setAttribute("aria-label", "Crânio das Tempestades");
    painel.innerHTML = "<h2>⚡ Crânio das Tempestades</h2><p role='status'></p><div></div><footer></footer>";
    painel.oncancel = evento => evento.preventDefault();
    const texto = painel.querySelector("p"), lista = painel.querySelector("div"), rodape = painel.querySelector("footer");
    const mapa = this.el.tabuleiro;
    const botoes = new Map();
    const nome = u => u.heroi ? u.nome : e.rotuloDaTropa(u) + (u.numero == null ? "" : " #" + u.numero);
    const ficha = u => mapa.querySelector('[data-unidade-id="' + u.id + '"]');
    const hex = id => mapa.querySelector('.territorio[data-id="' + id + '"]');
    const acao = (label, fn) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = fn;
      rodape.append(b);
      return b;
    };
    const retrato = u => {
      const b = document.createElement("button");
      const dono = e.jogadores.find(j => j.id === u.jogadorId);
      const icone = u.heroi ? TD.iconeDaMiniatura("heroi", u.nivel) :
        this.iconeDaTropa(u, dono, e.perfilUnidade(u.tipo, dono.id).nivel);
      b.title = nome(u) + " · " + u.territorioId + (u.heroi ? " · Vida " + (u.vida - u.ferimentos) : "");
      b.setAttribute("aria-label", b.title);
      b.innerHTML = `<svg viewBox="0 0 40 40" color="${dono.cor}" aria-hidden="true"><use href="#${icone}"/></svg>`;
      if (u.heroi) b.dataset.vida = "♥ " + (u.vida - u.ferimentos);
      botoes.set(u.id, b);
      lista.append(b);
      return b;
    };
    let escolherCasa, selecionada;
    const selecionar = id => {
      selecionada = id;
      mapa.querySelector(".raio-selecionado")?.classList.remove("raio-selecionado");
      hex(id).classList.add("raio-selecionado");
      for (const [local, tropas] of op.alvos) for (const u of tropas) {
        botoes.get(u.id).setAttribute("aria-pressed", String(local === id));
        ficha(u)?.classList.toggle("classe-alvo", local === id);
      }
    };
    const toque = ev => {
      if (!mapa.contains(ev.target) || (ev.type === "keydown" && !["Enter", " "].includes(ev.key))) return;
      const unidade = ev.target.closest("[data-unidade-id]");
      if (ev.type === "pointerdown" && !unidade) return;
      ev.stopPropagation();
      if (ev.type === "click" || ev.type === "keydown") {
        ev.preventDefault();
        const id = ev.target.closest(".territorio")?.dataset.id;
        if (unidade) botoes.get(unidade.dataset.unidadeId)?.click();
        else if (op.alvos.has(id)) escolherCasa?.(id);
      }
    };
    const restaurarMapa = this.iniciarEscolhaNoMapa(painel, toque);
    try {
      for (const [id, tropas] of op.alvos) {
        hex(id).classList.add("alvo-raio");
        for (const u of tropas) {
          ficha(u)?.classList.add("alvo-altar");
          const b = retrato(u);
          b.disabled = !atacante.ehHumano;
          b.onclick = () => escolherCasa?.(id, u);
        }
      }
      const quantidade = op.quantidade === 1 ? "1 dado" : op.quantidade + " dados";
      const instrucao = quantidade + " · Acerto com 1 ou 2";
      texto.textContent = "Escolha o alvo · " + instrucao;
      const cranio = hex(e.tabuleiro.mapa.santuario);
      // Reserve a vez dos raios antes da câmera para adiar os avisos de pontos.
      painel.style.visibility = "hidden";
      painel.show();
      const mostrarEscolha = async () => {
        // A troca de turno também pode iniciar o retorno da câmera da IA.
        await new Promise(resolve => TD.relogio.quadro(resolve));
        await this.focarEscolhaNoMapa(cranio, painel, null, true);
        painel.style.visibility = "";
      };
      if (atacante.ehHumano) {
        const confirmacao = new Promise(resolve => {
          this.dispensarEscolha(painel, () => resolve(false));
          const rolar = acao("Lançar raios", () => resolve(true));
          rolar.disabled = true;
          escolherCasa = (id, unidade, inicial = false) => {
            selecionar(id);
            if (!inicial) this.focarEscolhaNoMapa(unidade ? ficha(unidade) : hex(id), painel);
            texto.textContent = id + " · " + instrucao;
            rolar.disabled = false;
          };
          if (op.alvos.size === 1) escolherCasa(op.alvos.keys().next().value, null, true);
        });
        await mostrarEscolha();
        const confirmado = await confirmacao;
        painel.querySelector(".dispensar-escolha").remove();
        escolherCasa = null;
        if (!confirmado) return void e.invocarRaios(null);
      } else {
        const id = TD.IA.alvoDosRaios(e);
        if (!id) return void e.invocarRaios(null);
        selecionar(id);
        texto.textContent = "IA · " + id + " · " + instrucao;
        await mostrarEscolha();
        await new Promise(resolve => TD.relogio.agendar(resolve, TD.animacoesReduzidas ? 300 : 1100));
      }
      rodape.replaceChildren();
      const ataque = e.invocarRaios(selecionada);
      if (!ataque) return;
      const defensor = e.jogadores.find(j => j.id === ataque.alvos[0].jogadorId);
      for (const [id, tropas] of op.alvos) {
        hex(id).classList.remove("alvo-raio");
        for (const u of tropas) {
          const b = botoes.get(u.id);
          if (id !== selecionada) b.remove();
          b.disabled = true;
          b.removeAttribute("aria-pressed");
          ficha(u)?.classList.remove("alvo-altar");
        }
      }
      texto.textContent = "Rolando " + quantidade + "…";
      this.somDaPartida.rolar();
      const dados = document.createElement("section");
      dados.className = "dados-raios";
      lista.prepend(dados);
      lista.scrollTop = 0;
      await Promise.all(ataque.dados.map(async (valor, i) => {
        const dado = document.createElement("span");
        dado.className = "dado-batalha";
        dados.append(dado);
        await girarDado(dado, i, 760, i * 70);
        dado.innerHTML = faceDoDado(valor);
        dado.setAttribute("aria-label", "Dado " + valor);
        dado.classList.toggle("acerto", valor <= 2);
      }));
      await new Promise(resolve => TD.relogio.agendar(resolve, 450));
      dados.remove();
      painel.style.visibility = "hidden";
      while (ataque.restantes) {
        let alvo;
        if (ataque.alvos.length === 1) alvo = ataque.alvos[0];
        else if (!defensor.ehHumano) alvo = TD.IA.baixaDosRaios(e, ataque.alvos);
        else {
          texto.textContent = "Escolha quem recebe o dano";
          painel.style.visibility = "";
          alvo = await new Promise(resolve => {
            for (const u of ataque.alvos) {
              const b = botoes.get(u.id);
              b.disabled = false;
              b.onclick = () => resolve(u);
            }
          });
          painel.style.visibility = "hidden";
        }
        for (const botao of botoes.values()) botao.disabled = true;
        const atingida = ficha(alvo);
        await this.focarEscolhaNoMapa(atingida, null, cranio);
        this.somDaPartida.magia("Raio do Crânio");
        await this.animarRaioDoCranio(atingida);
        const anterior = alvo.heroi ? alvo.vida - alvo.ferimentos : 1;
        if (!ataque.aplicar(alvo)) break;
        const sobreviveu = ataque.alvos.includes(alvo);
        const b = botoes.get(alvo.id);
        if (sobreviveu) {
          b.dataset.vida = "♥ " + (anterior - 1);
          b.setAttribute("aria-label", b.title = nome(alvo) + " · Vida " + (anterior - 1));
        } else b.remove();
        await this.mostrarImpactoDoRaio(alvo, b, anterior, sobreviveu);
      }
      this.atualizarJogadores();
    } finally {
      for (const el of mapa.querySelectorAll(".alvo-raio, .raio-selecionado, .alvo-altar, .classe-alvo"))
        el.classList.remove("alvo-raio", "raio-selecionado", "alvo-altar", "classe-alvo");
      painel.close();
      restaurarMapa();
      painel.remove();
    }
  }

  async anunciarVez() {
    this.dispensarAvisoDeFase();
    const anuncio = this.anuncioAtual = {};
    if (this.renderTabuleiro.exibindoDestruicoes) {
      await this.renderTabuleiro.exibindoDestruicoes;
      if (this.anuncioAtual !== anuncio) return;
    }
    const { jogadorAtual, fase, turno } = this.estado;
    const [tituloFase] = FASES_DA_PARTIDA[fase];
    const estado = this.estado;
    const nomeDaFase = fase === "colocar-em-jogo" && estado.pesquisas?.has(jogadorAtual.id)
      ? tituloFase + " · Pesquisa de Feitiços" : tituloFase;
    const raios = fase === "recolha" && jogadorAtual.ehHumano && estado.opcoesDeRaios();
    if (raios) {
      if (this.maosPendentes) await TD.Interface.passarCelular(jogadorAtual, "Coleta · Crânio das Tempestades");
      await this.oferecerRaios();
      if (this.anuncioAtual !== anuncio) return;
    }
    if (this.maosPendentes && this.podeColetarAutomaticamente()) {
      // Aguarda os demais ouvintes da troca de turno antes de avançar novamente.
      await Promise.resolve();
      if (estado.fase !== fase || estado.turno !== turno || estado.jogadorAtual !== jogadorAtual) return;
      if (estado.recolherRecursos(jogadorAtual.id, undefined, true)) return;
    }
    const avisoDeAvanco = this.avisoDeFasePulada();
    const revelar = fase === "movimento" && turno === 1 && this.maosPendentes?.has(jogadorAtual.faccao);
    const passagem = !raios && fase !== "fim" && (!avisoDeAvanco || revelar) && jogadorAtual.ehHumano && this.maosPendentes;
    if (passagem) {
      await this.filaDePontos;
      if (this.anuncioAtual !== anuncio) return;
      await TD.Interface.passarCelular(jogadorAtual, revelar ? "Cartas iniciais e movimento" : nomeDaFase, estado.resumosColeta.get(jogadorAtual.id));
      estado.resumosColeta.delete(jogadorAtual.id);
      this.atualizarTurno();
      this.renderTabuleiro.enquadrarCidadeInicial(jogadorAtual, this.renderTabuleiro.zoom);
      if (revelar) await this.apresentarMao(jogadorAtual);
    }
    if (this.anuncioAtual !== anuncio) return;
    if (estado.altarDeChamas && fase === "movimento" && jogadorAtual.ehHumano) this.oferecerAltarDeChamas();
    if (estado.auraPesquisa) this.escolherBrilhantismo(estado.auraPesquisa);
    this.avancoAutomaticoPendente = Boolean(avisoDeAvanco);
    const mostrarAviso = !passagem || Boolean(avisoDeAvanco);
    const vencedor = this.estado.vencedor;
    const vencedores = vencedor && this.estado.jogadores.filter(j => this.estado.saoAliados(j.id, vencedor.id))
      .map(j => this.nomeDoJogador(j.id)).join(" e ");
    const resultado = vencedor && this.estado.jogadores.some(j => j.ehHumano && this.estado.saoAliados(j.id, vencedor.id))
      ? "vitoria" : "derrota";
    this.el.mensagemVez.textContent = this.estado.fase === "fim"
      ? (vencedor ? (resultado === "vitoria" ? "Vitória · " : "Derrota · Vitória de ") + vencedores : "Fim sem vencedor")
      : this._faccao(jogadorAtual.faccao)?.nome || jogadorAtual.nome;
    if (fase !== "fim") this.el.mensagemVez.prepend(TD.brasao(jogadorAtual.faccao));
    this.atualizarTurno();
    const vitoriaPorPontos = this.estado.vitoriaPorPontos;
    this.el.faseNoCentro.textContent = vitoriaPorPontos
      ? vitoriaPorPontos.motivo || (estado.altarDeChamas ? "Vitória no Altar de Chamas" : `${vitoriaPorPontos.total} pontos de vitória`)
      : estado.altarDeChamas && turno === 1 && fase === "movimento" ? "Termine o turno com 3 unidades no altar" : avisoDeAvanco || nomeDaFase;

    if (fase === "fim") {
      if (vencedor && !this.fimApresentado) {
        this.fimApresentado = true;
        const motivo = estado.elementos?.motivo || estado.dragoes?.motivo || (vitoriaPorPontos ? this.el.faseNoCentro.textContent : "Vitória por eliminação");
        this.filaDePontos = this.filaDePontos.then(() =>
          this.apresentarFimDaPartida(resultado, vencedores, motivo)).catch(erro => console.error(erro));
      }
      return;
    }
    if (!mostrarAviso) return this.agendarPesquisa();
    // Reserve a posição do aviso antes de aguardar cartas, pontos e resultados.
    const anterior = this.filaDePontos;
    const fim = new Promise(resolve => { this.liberarAviso = resolve; });
    this.filaDePontos = anterior.then(() => fim);
    this.agendarPesquisa();
    await anterior;
    if (this.anuncioAtual !== anuncio) return;
    this.avisoCentralAtivo = true;
    this.atualizarCentro();
    this.temporizadorAviso = TD.relogio.agendar(() => {
      this.dispensarAvisoDeFase();
      if (avisoDeAvanco && this.estado.fase === fase && this.estado.turno === turno &&
          this.estado.jogadorAtual === jogadorAtual && this.avisoDeFasePulada() && this.encerrarParticipacao()) return;
      this.atualizarCentro();
      if (fase === "recolha" && estado.fase === fase && estado.turno === turno &&
          estado.jogadorAtual === jogadorAtual && this.podeColetarAutomaticamente()) this.recolherTodosOsTerritorios();
    }, avisoDeAvanco ? 1400 : 900);
  }

  atualizarAvisoRuina() {
    const { fase, turno, jogadorAtual, cartasFase, combateEmResolucao } = this.estado;
    const aviso = document.getElementById("aviso-ruina");
    const mapa = this.el.tabuleiro;
    if (fase !== "movimento" || combateEmResolucao || !jogadorAtual.ehHumano ||
        !cartasFase.enraizadas.size || jogadorAtual !== this.jogadorHumano) {
      if (aviso.open) aviso.close();
      mapa.classList.remove("aguardando-raizes");
      return;
    }
    const chave = turno + "-" + jogadorAtual.id;
    if (this.ultimaRuina === chave || this.agendouRuina) return;
    mapa.classList.add("aguardando-raizes");
    this.agendouRuina = true;
    TD.relogio.quadro(async () => {
      let fila;
      do {
        fila = this.filaDePontos;
        await fila;
      } while (fila !== this.filaDePontos);
      this.agendouRuina = false;
      if (this.estado.turno !== turno || this.estado.jogadorAtual !== jogadorAtual || this.estado.fase !== fase ||
          !cartasFase.enraizadas.size || this.estado.combateEmResolucao ||
          !this.el.vezNoCentro.hidden) return;
      const dialogo = document.querySelector("dialog[open]");
      if (dialogo) {
        dialogo.addEventListener("close", () => this.atualizarAvisoRuina(), { once: true });
        return;
      }
      this.ultimaRuina = chave;
      const dono = this.estado.jogadores.find(j => j.faccao === "mortos-vivos");
      const efeitoRecebido = this.estado.tronoGelado
        ? "Movimento das suas tropas bloqueado neste hexágono até o fim da fase."
        : "Suas peças neste hexágono perdem 1 passo nesta fase.";
      this.preencherCartaJogada(aviso, { jogadorId: dono.id, nome: "Raiz da Ruína", efeitoRecebido });
      aviso.onclick = () => aviso.close();
      aviso.showModal();
      this.filaDePontos = new Promise(resolve => aviso.addEventListener("close", resolve, { once: true }));
      aviso.addEventListener("close", async () => {
        if (!mapa.classList.contains("aguardando-raizes")) return;
        await this.renderTabuleiro.enquadrarRaizes();
        if (this.ultimaRuina !== chave) return;
        mapa.classList.remove("aguardando-raizes");
        this.somDaPartida.raizes();
        this.animarRaizes();
      }, { once: true });
    });
  }

  animarRaizes() {
      if (!TD.animacoesReduzidas) {
        for (const caminho of this.el.tabuleiro.querySelectorAll(".raiz-ativa path")) {
          const comprimento = caminho.getTotalLength();
          caminho.animate([
            { strokeDasharray: String(comprimento), strokeDashoffset: String(comprimento), opacity: 0 },
            { strokeDasharray: String(comprimento), strokeDashoffset: "0", opacity: 1 }
          ], { duration: 1300, easing: "ease-out" });
        }
      }
  }

  atualizarCentro() {
    const estado = this.estado;
    const jogadorId = estado.jogadorAtual.id;
    const podeMover = estado.fase === "movimento" && (estado.estruturasElficas().length || estado.cartasFase.adversariosDaSentinela(jogadorId).length || estado.cartasFase.locaisDeRapidez(jogadorId).length > 0 ||
      estado.pecasEmJogo.some(peca => !peca.moveu && estado.destinosDaPeca(peca).length > 0));
    const destacar = !this.avancoAutomaticoPendente && !this.cartaAguardandoDecisao && !this.el.botao.disabled && !podeMover &&
      !estado.podeColocarOperario() && !estado.podeFortalecerNaCidade() && !estado.fortesParaConcluir().length &&
      !estado.cartasFase.podeUsarRecursos(jogadorId) && !estado.cartasFase.podeUsarApeloDoTurno(jogadorId) && !estado.cartasFase.locaisParaRuina(jogadorId).length && !estado.cartasFase.opcoesPortal(jogadorId).length &&
      !Object.values(this.acoesDeColocacao(jogadorId)).some(Boolean);
    this.el.botao.classList.toggle("em-destaque", destacar);
    this.el.vezNoCentro.hidden = !this.avisoCentralAtivo || estado.camposParaEscolher().length > 0;
    this.atualizarAvisoRuina();
  }

  async recolherTerritorio(id, prepararDados = true) {
    try {
      const produtor = this.estado.territoriosParaRecolher().find(p => p.territorio.id === id);
      const usarTrio = produtor?.trio && !this.recolhendoTudo
        ? await this.escolherHabilidade("Coleta dos Mortos-Vivos",
          this.estado.reservasNaturais ? "Três unidades corpo a corpo podem coletar até 2 de madeira." :
          "Três unidades corpo a corpo nesta floresta podem rolar um dado extra de madeira. A floresta pode se esgotar.",
          produtor.quantidade > 1 ? "Só os operários" : "Pular esta floresta", "Usar as unidades corpo a corpo")
        : true;
      if (usarTrio === null) return false;
      return await this.estado.recolherTerritorio(id, resultado => this.apresentarRolagens(resultado, prepararDados), undefined, usarTrio);
    } catch (erro) {
      console.error(erro);
      this.territorioDoDado = id;
      this.el.textoRecolha.textContent = "Não foi possível concluir a rolagem. Tente novamente.";
      this.el.resultado.hidden = false;
      this.posicionarDado();
      return false;
    }
  }

  podeColetarAutomaticamente() {
    const e = this.estado;
    const j = e.jogadorAtual;
    return this.coletaLocalAutomatica && e.fase === "recolha" && j.ehHumano &&
      !e.recolhaEmAndamento && !e.territoriosRecolhidos.size && !e.ganhosDaColetaAutomatica &&
      !e.cartasFase.pendente && !e.cartasFase.florestasParaRevigorar(j.id).length &&
      !e.territoriosParaRecolher().some(p => p.trio);
  }

  async recolherTodosOsTerritorios() {
    const { estado } = this;
    const { recolherTudo } = this.el;
    if (recolherTudo.disabled || !estado.iniciarColetaAutomatica()) return;
    const focavaColeta = document.activeElement === recolherTudo;
    const { jogadorAtual, turno } = estado;
    const produtores = estado.territoriosParaRecolher();
    this.recolhendoTudo = true;
    {
      const painel = document.createElement("div");
      painel.className = estado.reservasNaturais ? "coleta-central" : "coleta-central coleta-dados";
      painel.innerHTML = '<div class="lote-coleta" role="status"></div><small>Toque para acelerar</small>';
      // Reservar as posições evita deslocar os ganhos anteriores a cada terreno.
      const vagas = estado.reservasNaturais ? produtores.reduce((soma, p) =>
        soma + estado.coletaFixa(p.territorio.id, p.quantidade).total, 0) : 0;
      painel.firstElementChild.innerHTML = '<div class="fundo-lote-coleta" aria-hidden="true"></div>' +
        '<span aria-hidden="true"></span>'.repeat(vagas);
      painel.addEventListener("click", () => {
        this.coletaRapida = true;
        painel.querySelector("small").textContent = "Coleta acelerada";
        for (const efeito of painel.getAnimations({ subtree: true })) efeito.updatePlaybackRate(4);
      }, { once: true });
      document.body.append(painel);
      this.painelColeta = painel;
    }
    this.atualizarTurno();
    try {
      for (const [indice, { territorio }] of produtores.entries()) {
        if (estado.fase !== "recolha" || estado.jogadorAtual !== jogadorAtual || estado.turno !== turno) break;
        if (!await this.recolherTerritorio(territorio.id, indice === 0)) break;
      }
      if (this.painelColeta && estado.fase === "recolha" && estado.jogadorAtual === jogadorAtual && estado.turno === turno) {
        // Dar tempo para ver o conjunto apenas depois do último terreno.
        if (!TD.animacoesReduzidas) {
          await this.efeitoColeta(this.painelColeta.firstElementChild, [], 300);
        }
        const estoque = this.el.jogadores.querySelector(".recursos");
        const faixa = estoque.getBoundingClientRect();
        if (faixa.top < 0 || faixa.bottom > innerHeight) {
          this.el.estoqueDestinoColeta.append(estoque.cloneNode(true));
          this.el.estoqueDestinoColeta.hidden = false;
        }
        const voos = ["ouro", "madeira"].map(recurso => this.enviarLoteColeta(recurso));
        if (!TD.animacoesReduzidas) {
          const fundo = this.painelColeta.querySelector(".fundo-lote-coleta");
          const duracao = Math.max(0, ...this.painelColeta.getAnimations({ subtree: true })
            .filter(a => a.playState === "running" && a.effect.target.matches("svg"))
            .map(a => a.effect.getComputedTiming().endTime));
          if (duracao) voos.push(this.efeitoColeta(fundo, [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(.72, .9)", opacity: 1, offset: .55 },
            { transform: "scale(.08, .2)", opacity: 0 }
          ], duracao));
        }
        await Promise.all(voos);
        this.ganhosExibidos = estado.ganhosDaColetaAutomatica;
        if (!TD.animacoesReduzidas) {
          await this.efeitoColeta(this.painelColeta, [{ opacity: 1 }, { opacity: 0 }], 180);
        }
      }
    } finally {
      if (this.painelColeta) {
        this.el.estoqueDestinoColeta.hidden = true;
        this.el.estoqueDestinoColeta.querySelector(".recursos")?.remove();
        this.painelColeta.remove();
        this.painelColeta = null;
        this.atualizarJogadores();
      }
      this.coletaRapida = false;
      this.recolhendoTudo = false;
      this.atualizarTurno();
      if (focavaColeta && (document.activeElement === document.body || document.activeElement === recolherTudo) &&
          estado.jogadorAtual === jogadorAtual) {
        recolherTudo.focus({ preventScroll: true });
      }
    }
    if (estado.jogadorAtual === jogadorAtual && estado.turno === turno) await this.concluirColetaAutomatica();
  }

  atualizarColetaAutomatica(ganhos, temTerritoriosParaColetar) {
    const { cartaoColeta, recolherTudo } = this.el;
    const podeConcluir = Boolean(ganhos && !this.recolhendoTudo && this.estado.podeEncerrarRecolha());
    const rotulo = podeConcluir ? "Concluir" : "Coletar tudo";
    if (recolherTudo.textContent !== rotulo) recolherTudo.textContent = rotulo;
    recolherTudo.classList.toggle("em-destaque", podeConcluir);
    recolherTudo.hidden = (!temTerritoriosParaColetar && !ganhos) ||
      (!podeConcluir && (this.recolhendoTudo || this.podeColetarAutomaticamente()));
    recolherTudo.disabled = (!temTerritoriosParaColetar && !podeConcluir) || this.recolhendoTudo ||
      this.transferindoColeta || this.estado.recolhaEmAndamento;
    cartaoColeta.hidden = !ganhos || ganhos === this.ganhosExibidos || Boolean(this.painelColeta) || Boolean(this.estado.reservasNaturais);
    if (cartaoColeta.hidden) return;
    for (const [recurso, ganho] of Object.entries(ganhos)) {
      if (this.painelColeta?.querySelector(`[data-recurso="${recurso}"]`)) continue;
      const valor = cartaoColeta.querySelector(`[data-ganho-coleta="${recurso}"] strong`);
      if (valor.textContent !== String(ganho)) valor.textContent = ganho;
    }
  }

  async concluirColetaAutomatica() {
    const { estado } = this;
    const { jogadorAtual, turno, ganhosDaColetaAutomatica: ganhos } = estado;
    if (this.el.recolherTudo.disabled || this.el.recolherTudo.hidden ||
        this.transferindoColeta || !ganhos || !estado.podeEncerrarRecolha()) return;
    this.transferindoColeta = true;
    this.ocultarResultadoColeta();
    this.atualizarTurno();
    try {
      if (ganhos !== this.ganhosExibidos && !estado.reservasNaturais && !TD.animacoesReduzidas) {
        await this.animarRecursosAoEstoque(ganhos);
      }
    } finally {
      this.transferindoColeta = false;
      if (estado.jogadorAtual === jogadorAtual && estado.turno === turno && estado.ganhosDaColetaAutomatica === ganhos) {
        estado.encerrarRecolha(jogadorAtual.id);
      }
    }
  }

  async animarRecursosAoEstoque(ganhos) {
    const { cartaoColeta, estoqueDestinoColeta, jogadores } = this.el;
    const estoque = jogadores.querySelector(".recursos");
    if (!estoque) return;
    const faixa = estoque.getBoundingClientRect();
    const foraDaTela = faixa.top < 0 || faixa.bottom > window.innerHeight;
    if (foraDaTela) {
      estoqueDestinoColeta.appendChild(estoque.cloneNode(true));
      estoqueDestinoColeta.hidden = false;
    }
    const destino = foraDaTela ? estoqueDestinoColeta : estoque;
    const saidas = [cartaoColeta, ...(foraDaTela ? [estoqueDestinoColeta] : [])].map(elemento =>
      elemento.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: 390, duration: 220, easing: "ease-out", fill: "forwards"
      }));
    try {
      await Promise.allSettled(Object.entries(ganhos).filter(([, ganho]) => ganho > 0).map(async ([recurso]) => {
        const origem = cartaoColeta.querySelector(`[data-ganho-coleta="${recurso}"]`);
        const chegada = destino.querySelector(`[data-estoque="${recurso}"]`).getBoundingClientRect();
        const partida = origem.getBoundingClientRect();
        const ficha = origem.cloneNode(true);
        ficha.classList.add("recurso-em-voo");
        ficha.setAttribute("aria-hidden", "true");
        ficha.style.left = `${partida.left}px`;
        ficha.style.top = `${partida.top}px`;
        ficha.style.width = `${partida.width}px`;
        document.body.appendChild(ficha);
        origem.style.visibility = "hidden";
        const x = chegada.left + (chegada.width - partida.width) / 2 - partida.left;
        const y = chegada.top + (chegada.height - partida.height) / 2 - partida.top;
        try {
          await ficha.animate([
            { transform: "translate(0, 0)" },
            { transform: `translate(${x * .55}px, ${y * .55 - 22}px)`, offset: .55 },
            { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 }
          ], { duration: 620, easing: "ease-in-out" }).finished;
        } finally {
          ficha.remove();
          origem.style.visibility = "";
        }
      }));
    } finally {
      for (const saida of saidas) saida.cancel();
      if (foraDaTela) {
        estoqueDestinoColeta.hidden = true;
        destino.querySelector(".recursos").remove();
      }
    }
  }

  ocultarResultadoColeta() {
    TD.relogio.cancelar(this.temporizadorResultadoColeta);
    this.saidaColetaManual?.cancel();
    this.saidaColetaManual = null;
    this.territorioDoDado = null;
    this.el.resultado.hidden = true;
    this.el.dado.classList.remove("ganho-por-icones");

    this.el.textoRecolha.classList.remove("somente-leitor");
  }

  posicionarDado() {
    if (!this.territorioDoDado || this.el.resultado.hidden) return;
    const hexagono = this.el.tabuleiro.querySelector(`.territorio[data-id="${this.territorioDoDado}"] polygon`);
    if (!hexagono) return;
    const { top, left, width } = hexagono.getBoundingClientRect();
    const margem = this.el.resultado.offsetWidth / 2 + 17;
    const centro = Math.min(Math.max(left + width / 2, margem), window.innerWidth - margem);
    this.el.resultado.style.left = `${centro}px`;
    const limite = this.painelColeta?.classList.contains("coleta-dados")
      ? this.painelColeta.firstElementChild.getBoundingClientRect().top - 24 : Infinity;
    this.el.resultado.style.top = `${Math.max(Math.min(top - 5, limite), this.el.resultado.offsetHeight + 12)}px`;
  }

  mostrarGanho(valor, recurso) {
    this.el.dado.textContent = String(valor);
    this.el.textoRecolha.innerHTML = `
      <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${recurso}"/></svg>
      <span class="somente-leitor">${valor} de ${recurso}</span>`;
  }

  efeitoColeta(elemento, quadros, duracao, atraso = 0) {
    const efeito = elemento.animate(quadros, { duration: duracao, delay: atraso, fill: "both", easing: "ease-in-out" });
    if (this.coletaRapida) efeito.playbackRate = 4;
    return efeito.finished;
  }

  async reunirColeta(territorio, recurso, total, animar, dado) {
    const lote = this.painelColeta.firstElementChild;
    const origem = dado ?? this.el.tabuleiro.querySelector(`.territorio[data-id="${territorio.id}"] polygon`)?.getBoundingClientRect();
    // Nos dados o tamanho do lote só é conhecido após cada rolagem.
    const anteriores = animar && !this.estado.reservasNaturais
      ? [...lote.querySelectorAll("svg")].map(el => [el, el.getBoundingClientRect()]) : [];
    const caixaAntes = anteriores.length && lote.getBoundingClientRect();
    const primeiro = !lote.querySelector("svg");
    for (const vaga of [...lote.querySelectorAll("span")].slice(0, total)) vaga.remove();
    const icones = `<svg data-recurso="${recurso}" viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${recurso}"/></svg>`.repeat(total);
    const vaga = lote.querySelector("span");
    if (vaga) vaga.insertAdjacentHTML("beforebegin", icones);
    else lote.insertAdjacentHTML("beforeend", icones);
    const ouro = lote.querySelectorAll('[data-recurso="ouro"]').length;
    const reunidos = [...lote.querySelectorAll("svg")];
    lote.setAttribute("aria-label", `${ouro} de ouro e ${reunidos.length - ouro} de madeira`);
    this.somDaPartida.coletar(recurso);
    if (caixaAntes) {
      const caixa = lote.getBoundingClientRect();
      this.efeitoColeta(lote.querySelector(".fundo-lote-coleta"), [
        { transform: `scale(${caixaAntes.width / caixa.width}, ${caixaAntes.height / caixa.height})` },
        { transform: "none" }
      ], 240);
    }
    for (const [el, antes] of anteriores) {
      const depois = el.getBoundingClientRect();
      this.efeitoColeta(el, [
        { transform: `translate(${antes.left - depois.left}px, ${antes.top - depois.top}px)` },
        { transform: "none" }
      ], 240);
    }
    const novos = reunidos.slice(-total);
    if (primeiro && animar) this.efeitoColeta(lote, [{ opacity: 0 }, { opacity: 1 }], 180);
    if (animar && origem) {
      // Manter o ritmo de chegada na fila mesmo quando a câmera muda de terreno.
      const passo = dado ? 85 : 155;
      const anterior = reunidos.at(-total - 1)?.getAnimations()[0];
      const restante = anterior ? anterior.effect.getComputedTiming().endTime - anterior.currentTime : 0;
      const ateChegar = dado ? 460 : anterior ? Math.max(320, restante + passo) : 650;
      const duracao = Math.min(650, ateChegar);
      const atraso = ateChegar - duracao;
      // O fundo acompanha a fila sem mover os destinos dos ícones.
      if (primeiro && this.estado.reservasNaturais) {
        const fundo = lote.querySelector(".fundo-lote-coleta");
        const caixa = lote.getBoundingClientRect();
        const vagas = [...lote.children].slice(1);
        const colunas = vagas.filter(el => el.offsetTop === vagas[0].offsetTop).length;
        const margem = 2 * parseFloat(getComputedStyle(lote).paddingLeft);
        const lado = parseFloat(getComputedStyle(vagas[0]).width);
        const quadros = [{ width: "0px", height: "0px", opacity: 0, easing: "ease-out" }];
        for (let n = 1; n <= vagas.length; n++) {
          quadros.push({
            width: `${n >= colunas ? caixa.width : margem + n * lado}px`,
            height: `${Math.min(caixa.height, margem + Math.ceil(n / colunas) * lado)}px`,
            opacity: 1
          });
        }
        const crescer = fundo.animate(quadros, {
          delay: ateChegar - 75 - passo, duration: vagas.length * passo, fill: "both"
        });
        if (this.coletaRapida) crescer.playbackRate = 4;
      }
      const voos = novos.map((icone, i) => {
        const alvo = icone.getBoundingClientRect();
        const x = origem.left + origem.width / 2 - alvo.left - alvo.width / 2;
        const y = origem.top + origem.height / 2 - alvo.top - alvo.height / 2;
        return this.efeitoColeta(icone, [
          { transform: `translate(${x}px, ${y}px) scale(.55)`, opacity: 0 },
          dado
            ? { transform: `translate(${x * .56 + (i % 2 ? 16 : -16)}px, ${y * .56 - 22}px) scale(1.12)`, opacity: 1, offset: .42 }
            : { transform: `translate(${x}px, ${y - 20}px)`, opacity: 1, offset: .22 },
          { transform: "scale(1.08)", offset: 1 - 75 / duracao },
          { transform: "none", opacity: 1 }
        ], duracao, atraso + i * passo);
      });
      // Liberar a câmera quando o último ícone já saiu do terreno.
      // Antes da contagem final, aguardar também os voos dos terrenos anteriores.
      if (vaga) await this.efeitoColeta(this.painelColeta, [], atraso + 20 + (total - 1) * passo);
      else await Promise.all([...voos, ...lote.getAnimations({ subtree: true }).map(a => a.finished)]);
    }
    if (!animar) await this.efeitoColeta(lote, [], 450);
  }

  async enviarLoteColeta(recurso) {
    const lote = this.painelColeta.firstElementChild;
    const icones = [...lote.querySelectorAll(`[data-recurso="${recurso}"]`)];
    if (!icones.length) return;
    const painel = this.el.estoqueDestinoColeta.hidden ? this.el.jogadores : this.el.estoqueDestinoColeta;
    const estoque = painel.querySelector(`[data-estoque="${recurso}"] strong`);
    const destino = estoque.getBoundingClientRect();
    const saldo = this.estado.jogadorAtual.recursos[recurso];
    const final = this.estado.ganhosDaColetaAutomatica[recurso];
    if (!TD.animacoesReduzidas && destino.width && destino.top < innerHeight && destino.bottom > 0) {
      await Promise.all(icones.map(async (icone, i) => {
        const origem = icone.getBoundingClientRect();
        const x = destino.left + destino.width / 2 - origem.left - origem.width / 2;
        const y = destino.top + destino.height / 2 - origem.top - origem.height / 2;
        await this.efeitoColeta(icone, [
          { transform: "none", opacity: 1 },
          { transform: `translate(${x * .5}px, ${y * .5 - 32}px) scale(.9)`, opacity: 1, offset: .55 },
          { transform: `translate(${x}px, ${y}px) scale(.45)`, opacity: 0 }
        ], 560, i * Math.min(100, 600 / icones.length));
        const recebido = final - icones.length + i + 1;
        estoque.textContent = saldo + recebido;
      }));
    }
  }
  async apresentarRolagens({ territorio, recurso, rolagens, total }, prepararDados) {
    const espera = ms => new Promise(concluir => TD.relogio.agendar(concluir, ms));
    const animar = !TD.animacoesReduzidas;
    if (this.recolhendoTudo) {
      this.el.resultado.hidden = true;
      if (!this.coletaRapida) await this.renderTabuleiro.acompanharColeta(territorio);
      if (this.painelColeta && !rolagens.length && total > 0) return this.reunirColeta(territorio, recurso, total, animar);
    }
    this.territorioDoDado = territorio.id;
    const porIcones = !rolagens.length && total > 0;
    this.el.dado.classList.toggle("ganho-por-icones", porIcones);
    this.el.textoRecolha.classList.toggle("somente-leitor", porIcones);
    if (porIcones) {
      this.el.dado.innerHTML = Array.from({ length: total }, (_, i) =>
        `<svg viewBox="0 0 40 40" style="animation-delay:${i * Math.min(65, 180 / total)}ms"><use href="#ic-recurso-${recurso}"/></svg>`
      ).join("");
      this.el.textoRecolha.textContent = `${total} de ${recurso}`;
    } else {
      this.el.dado.textContent = "?";
      this.el.textoRecolha.textContent = "";
    }
    this.el.resultado.hidden = false;
    this.posicionarDado();

    if (!rolagens.length) {
      if (!porIcones) this.mostrarGanho("+" + total, recurso);
      await espera(animar ? 420 : 300);
      return;
    }
    const duracao = this.recolhendoTudo ? 240 : 320;
    const tempoResultado = this.recolhendoTudo ? 190 : 260;
    for (const [indice, valor] of rolagens.entries()) {
      this.somDaPartida.rolar(prepararDados && indice === 0);
      if (animar) {
        this.el.dado.textContent = "?";
        this.el.textoRecolha.textContent = "";
        const giro = this.el.dado.animate([
          { transform: "rotate(-22deg) scale(.8)" },
          { transform: "rotate(165deg) scale(1.2)", offset: 0.55 },
          { transform: "rotate(360deg) scale(1)" }
        ], { duration: duracao, easing: "ease-out" });
        if (this.coletaRapida) giro.playbackRate = 4;
        await giro.finished;
      }
      this.mostrarGanho(valor, recurso);
      if (rolagens.length > 1) await espera(tempoResultado);
    }
    if (rolagens.length > 1) this.mostrarGanho(`+${total}`, recurso);
    if (this.painelColeta && total > 0) {
      await this.efeitoColeta(this.painelColeta, [], 240);
      const dado = this.el.resultado.getBoundingClientRect();
      this.ocultarResultadoColeta();
      await this.reunirColeta(territorio, recurso, total, animar, dado);
    }
  }

  configurarConsultasMobile() {
    const celular = matchMedia("(max-width: 760px), (max-width: 1000px) and (max-height: 500px)");
    this.telaCompacta = celular;
    const dialogo = document.getElementById("consulta-cartas");
    const placar = this.el.jogadores.closest(".painel");

    const botoes = document.querySelector(".consultas-mobile");
    const menu = document.querySelector(".menu-mobile");
    const opcoes = document.getElementById("opcoes-partida");
    const ajustes = document.getElementById("ajustes-partida");
    document.getElementById("abrir-opcoes").onclick = () => ajustes.showModal();
    ajustes.querySelector("header button").onclick = () => ajustes.close();
    const miniaturas = document.getElementById("miniaturas-partida");
    const mostrarMiniaturas = () => {
      miniaturas.textContent = "Miniaturas em campo · " + (TD.usarFiguras ? "Figuras" : "Ícones");
    };
    mostrarMiniaturas();
    miniaturas.onclick = () => {
      TD.usarFiguras = !TD.usarFiguras;
      mostrarMiniaturas();
      for (const ficha of document.querySelectorAll("[data-icone-campo]")) {
        ficha.setAttribute("href", TD.usarFiguras ? ficha.dataset.figuraCampo : ficha.dataset.iconeCampo);
        if (ficha.dataset.rotacaoIcone) ficha.setAttribute("transform", TD.usarFiguras ? "rotate(0)" : ficha.dataset.rotacaoIcone);
      }
      try { localStorage.setItem("td.miniaturas", TD.usarFiguras ? "figuras" : "icones"); } catch { /* Vale nesta partida. */ }
    };
    const animacoes = document.getElementById("animacoes-partida");
    const mostrarAnimacoes = () => {
      animacoes.textContent = TD.animacoesReduzidas ? "Animações reduzidas" : "Animações completas";
      animacoes.setAttribute("aria-pressed", !TD.animacoesReduzidas);
    };
    mostrarAnimacoes();
    animacoes.onclick = () => {
      const valor = TD.animacoesReduzidas ? "completas" : "reduzidas";
      TD.aplicarAnimacoes(valor);
      mostrarAnimacoes();
      try { localStorage.setItem("td.animacoes", valor); } catch { /* Vale nesta partida. */ }
    };
    ajustes.onkeydown = evento => evento.stopPropagation();
    ajustes.onclick = evento => {
      evento.stopPropagation();
      if (evento.target !== ajustes) return;
      const area = ajustes.getBoundingClientRect();
      if (evento.clientX < area.left || evento.clientX > area.right ||
          evento.clientY < area.top || evento.clientY > area.bottom) ajustes.close();
    };
    const emMenu = ".menu-mobile, #opcoes-partida, #ajustes-partida, #tela-salvamentos, #confirmar-partida, .painel-herois";
    const atualizarPausa = () => TD.relogio.pausar(menu.getAttribute("aria-expanded") === "true" ||
      !!document.querySelector("#ajustes-partida[open], #tela-salvamentos[open], #confirmar-partida[open], .painel-herois[open]"));
    new MutationObserver(atualizarPausa).observe(menu, { attributeFilter: ["aria-expanded"] });
    document.addEventListener("close", evento => {
      if (TD.relogio.pausado && evento.target.matches(emMenu)) atualizarPausa();
    }, true);
    const fecharMenu = () => menu.setAttribute("aria-expanded", "false");
    menu.addEventListener("click", () => {
      menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
    });
    document.addEventListener("click", evento => {
      if (menu.getAttribute("aria-expanded") !== "true" || menu.contains(evento.target)) return;
      if (!opcoes.contains(evento.target) || evento.target.closest('[aria-controls="tela-salvamentos"]')) fecharMenu();
    });
    document.addEventListener("keydown", evento => {
      if (evento.key !== "Escape" || menu.getAttribute("aria-expanded") !== "true") return;
      evento.preventDefault();
      fecharMenu();
      menu.focus();
    });
    // O primeiro toque fora fecha o menu sem acionar o tabuleiro.
    document.addEventListener("click", evento => {
      if (menu.getAttribute("aria-expanded") !== "true" || evento.target.closest(emMenu)) return;
      evento.preventDefault();
      evento.stopPropagation();
      fecharMenu();
    }, true);
    const ajustar = () => {
      fecharMenu();
      if (!celular.matches) dialogo.close();
    };
    botoes.before(placar);
    celular.addEventListener("change", ajustar);
    ajustar();
    dialogo.addEventListener("click", evento => {
      // Os botões da mão já têm ações próprias.
      if (!evento.target.closest("button")) dialogo.close();
    });
    botoes.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-consulta]");
      if (!botao || this.escolhaCartaNoMapa) return;
      const painel = document.getElementById(botao.dataset.consulta).closest(".painel");
      const lugar = document.createComment("posição da consulta");
      painel.before(lugar);
      dialogo.append(painel);
      dialogo.setAttribute("aria-labelledby", painel.getAttribute("aria-labelledby"));
      dialogo.addEventListener("close", () => {
        if (this.cartaConsultada) this.fecharConsultaDeCarta();
        lugar.replaceWith(painel);
      }, { once: true });
      dialogo.showModal();
    });
  }

  mostrarElementos(li, jogador) {
    const e = this.estado;
    const tropas = e.unidadesDeCombate.filter(u => u.jogadorId === jogador.id);
    const lista = document.createElement("div");
    lista.className = "elementos-topo";
    for (const [nome, poder] of Object.entries(TD.poderesElementos)) {
      const ativo = tropas.some(u => e.temElemento(u, nome));
      const vinculo = e.elementos.vinculos?.[nome];
      const local = tropas.filter(u => u.territorioId === e.elementos.casas[nome]);
      const portador = vinculo !== null && (local.find(u => u.id === vinculo) || local.find(u => u.heroi) || local[0]);
      if (!ativo && !portador) continue;
      const botao = document.createElement("button");
      botao.type = "button";
      const titulo = nome + " · " + poder.nome;
      const situacao = ativo ? "Poder ativo até o fim do turno." : "A unidade precisa começar e terminar o Movimento com este elemento.";
      botao.title = titulo + " · " + poder.descricao;
      botao.setAttribute("aria-label", titulo + " · " + situacao);
      botao.setAttribute("aria-haspopup", "dialog");
      botao.classList.toggle("poder-ativo", ativo);
      botao.innerHTML = simboloElemento(nome);
      botao.onclick = ev => {
        ev.stopPropagation();
        const painel = document.createElement("dialog");
        painel.className = "escolha-lista escolta-dragao transporte-elementos";
        painel.style.setProperty("--elemento", TD.simbolosElementos[nome][0]);
        painel.innerHTML = '<h2>'+titulo+'</h2><figure>'+simboloElemento(nome)+
          '<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-'+poder.icone+'"/></svg></figure>'+
          '<strong>'+poder.descricao+'</strong><p>'+situacao+'</p><section><button>Fechar</button></section>';
        painel.querySelector("button").onclick = () => painel.close();
        painel.onclose = () => painel.remove();
        document.body.append(painel);
        painel.showModal();
      };
      lista.append(botao);
    }
    if (lista.childElementCount) li.querySelector(".recursos").prepend(lista);
  }

  atualizarJogadores() {
    this.verificarConquistas();
    const atual = this.estado.fase === "fim" ? this.estado.vencedor : this.estado.jogadorAtual;
    const jogador = this.estado.jogadorLocal;
    this.el.jogadores.innerHTML = "";
    if (!jogador) return;

    this.el.tituloFaccao.textContent = this.nomeDoJogador(jogador.id);
    // O estoque já mostra a coleta, mas o estado só credita os ganhos em Concluir.
    const ganhosVisiveis = (this.estado.reservasNaturais || this.ganhosExibidos === this.estado.ganhosDaColetaAutomatica) && this.estado.fase === "recolha" &&
      jogador === this.estado.jogadorAtual && !this.painelColeta && this.estado.ganhosDaColetaAutomatica;
    const recursos = Object.entries(jogador.recursos).map(([chave, valor]) => {
      const nome = this.config.recursos[chave]?.nome || chave;
      return `<span title="${nome}" data-estoque="${chave}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${chave}"/></svg>
        <span class="somente-leitor">${nome}</span> <strong>${valor + (ganhosVisiveis?.[chave] ?? 0)}</strong>
      </span>`;
    }).join("");
    const li = document.createElement("li");
    li.className = "jogador" + (jogador === atual ? " ativo" : "");
    li.style.setProperty("--cor", jogador.cor);
    const estado = this.estado;
    const total = estado.porEquipes ? estado.pontosDaEquipe(jogador.id) : estado.pontuacaoDoJogador(jogador.id).total;
    li.innerHTML = `<button type="button" class="jogador-pontos" aria-haspopup="dialog" aria-controls="classificacao"
      title="Ver classificação" aria-label="Ver classificação, ${total} de ${estado.metaDeVitoria} ${estado.altarDeChamas ? "unidades no altar" : "pontos"}">
      <span class="jogador-pontos-valor">🏆 <strong>${total}</strong> / ${estado.metaDeVitoria}</span>
      <span>${estado.altarDeChamas ? "no altar" : estado.porEquipes ? "pontos da equipe" : "pontos de vitória"}</span></button>
      <div class="recursos recursos-com-icones">${recursos}</div>
      ${this.estado.operariosEmTreino.has(jogador.id) ? '<div class="jogador-faccao">1 operário em treino</div>' : ""}`;
    if (estado.elementos) this.mostrarElementos(li, jogador);
    if (estado.bosque) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label","Nordrassil · Progresso do ritual e do cerco");
      botao.innerHTML = '<span class="jogador-pontos-valor">🌳 ' + estado.bosque.ritual + '/8</span><span>Cerco ' + estado.bosque.cerco + '/2</span>';
    }
    if (estado.marcha) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label","Condições de vitória · Marcha dos Necromantes");
      const n = estado.operarios.filter(o => o.necromante).length;
      const locais = ["A","B","C"].filter(l => estado.marcha.locais[l]).length;
      botao.innerHTML = '<span class="jogador-pontos-valor">☠ ' + n + '/2</span><span>Criptas ' + locais + '/3</span>';
    }
    if (estado.prisioneiros) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label", "Condições de vitória · Os Prisioneiros");
      botao.innerHTML = '<span class="jogador-pontos-valor">🏆 Resgate</span><span>' +
        (estado.resgatado(jogador) ? "Na cidade" : "Em disputa") + "</span>";
    }
    if (estado.tabuleiro.mapa.portal) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label", "Condições de vitória · Portal Élfico");
      botao.innerHTML = '<span class="jogador-pontos-valor">🏆 Portal</span><span>' +
        (estado.situacaoPortal(jogador.id).ocupa ? "Ocupado" : "Disputa") + "</span>";
    }
    if (estado.elementos) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label", "Condições de vitória · Batalha dos Elementos");
      botao.innerHTML = '<span class="jogador-pontos-valor">🏆 ' + estado.elementosControlados(jogador.id).length + '/3</span><span>Elementos</span>';
    }
    if (estado.dragoes) {
      const botao = li.querySelector(".jogador-pontos");
      botao.setAttribute("aria-label", "Condições de vitória · Ascensão dos Dragões");
      botao.innerHTML = '<span class="jogador-pontos-valor">🏆 ' + (jogador.equipe === "rubra" ? "Escolta" : "Caça") + "</span><span>Objetivo</span>";
    }
    const painel = document.getElementById("classificacao");
    li.querySelector("button").onclick = () => {
      this.atualizarClassificacao();
      painel.scrollTop = 0;
      painel.onclick = evento => {
        if (evento.target !== painel) return;
        const r = painel.getBoundingClientRect();
        if (evento.clientX < r.left || evento.clientX > r.right ||
            evento.clientY < r.top || evento.clientY > r.bottom) painel.close();
      };
      painel.showModal();
    };
    this.el.jogadores.appendChild(li);

    if (painel.open) this.atualizarClassificacao();
    this.atualizarCartasUnidades(this.el.cartasUnidades, jogador);
    document.querySelector('[data-consulta="cartas-unidades"]')?.classList.toggle("nivel-disponivel",
      !!this.estado.podeEvoluirPelaFicha(this.estado.altarDoJogador()));
    this.atualizarExperiencia(jogador);
  }

  atualizarExperiencia(jogador) {
    const { mao, compra, reveladas } = this.estado.experiencia.get(jogador.id);
    const { resumoExperiencia, maoExperiencia, usoExperiencia } = this.el;
    const cartas = this.estado.cartasFase;
    const portalSolicitado = cartas.portalSolicitadoPor === jogador.id;
    const resumo = `Mão ${mao.length} · Baralho ${compra.length} · Pontos revelados ${reveladas.length}`;
    if (resumoExperiencia.textContent !== resumo) resumoExperiencia.textContent = resumo;

    const contagem = new Map();
    for (const nome of mao) contagem.set(nome, (contagem.get(nome) || 0) + 1);
    const lista = [...contagem].map(([nome, quantidade]) => {
      const portalSolicitavel = nome === "Portal de Cidade" && (portalSolicitado || cartas.podeSolicitarPortal(jogador.id));
      const disponivel = portalSolicitavel || this.podeUsarCartaDaFase(nome, jogador.id);
      const preparado = nome === "Portal de Cidade" && portalSolicitado;
      return `<li><button class="carta-na-mao" type="button" data-carta-mao="${nome}"
        aria-expanded="false" aria-controls="escolha-carta-mapa"${disponivel ? " data-carta-disponivel" : ""}${preparado ? " data-portal-preparado" : ""}>${rotuloDaCarta(nome, quantidade)}</button></li>`;
    }).join("");
    if (this.listaDeExperienciaAnterior !== lista) {
      const foco = maoExperiencia.contains(document.activeElement) && document.activeElement.dataset.cartaMao;
      this.listaDeExperienciaAnterior = lista;
      maoExperiencia.innerHTML = lista;
      // Reservar a maior explicação da mão, incluindo a ação quando disponível.
      document.getElementById("medidas-efeitos-mao").replaceChildren(
        ...Array.from(maoExperiencia.querySelectorAll("[data-carta-mao]"), carta => {
          const medida = document.createElement("p");
          medida.textContent = efeitoDaCarta(carta.dataset.cartaMao);
          medida.classList.toggle("com-acao", carta.matches("[data-carta-disponivel]:not([data-portal-preparado])"));
          return medida;
        })
      );
      if (foco) this.focarCartaNaMao(foco);
    }
    const consultada = this.cartaConsultada;
    if (consultada && !contagem.has(consultada)) this.fecharConsultaDeCarta();
    this.atualizarConsultaDeCarta();
    const ultima = cartas.ultimoRegistro;
    const texto = portalSolicitado ? "Portal preparado para o fim do Movimento adversário."
      : ultima ? `${this.nomeDoJogador(ultima.jogadorId)} · ${ultima.nome} · ${ultima.detalhe}` : "";
    this.el.cancelarPortal.hidden = !portalSolicitado;
    usoExperiencia.hidden = !texto;
    if (usoExperiencia.textContent !== texto) usoExperiencia.textContent = texto;
  }

  podeUsarCartaDaFase(nome, jogadorId) {
    const estado = this.estado;
    if (estado.fase === "fim" || estado.jogadoresEliminados.has(jogadorId)) return false;
    if (nome === TD.Experiencia.cartaDeVitoria) return true;
    if (nome === "Recursos") return estado.cartasFase.podeUsarRecursos(jogadorId);
    if (nome === "Sentinela") return estado.cartasFase.adversariosDaSentinela(jogadorId).length > 0;
    if (nome === "Rapidez") return estado.cartasFase.locaisDeRapidez(jogadorId).length > 0;
    if (nome === "Revigorar Floresta") return estado.cartasFase.florestasParaRevigorar(jogadorId).length > 0;
    if (nome === "Raiz da Ruína") return estado.cartasFase.ruinaAntecipada
      ? estado.cartasFase.locaisParaRuina(jogadorId).length > 0 : this.cartaAguardandoDecisao?.tipo === "ruina";
    if (nome === "Obra Espectral") return estado.cartasFase.tiposParaObraEspectral(jogadorId).length > 0;
    if (nome === "Portal de Cidade") return estado.cartasFase.opcoesPortal(jogadorId).length > 0;
    return nome === "Apelo às Armas" && (estado.cartasFase.podeUsarApeloDoTurno(jogadorId) || this.cartaAguardandoDecisao?.tipo === "apelo");
  }

  fecharConsultaDeCarta() {
    const nome = this.cartaConsultada;
    this.cartaConsultada = null;
    this.atualizarConsultaDeCarta();
    if (nome) this.focarCartaNaMao(nome);
  }

  usarCartaConsultada() {
    const nome = this.cartaConsultada;
    const carta = this.el.maoExperiencia.querySelector(`[data-carta-mao="${nome}"][data-carta-disponivel]`);
    if (!carta) return;
    this.fecharConsultaDeCarta();
    this.abrirCartaDaMao(carta);
  }

  atualizarConsultaDeCarta() {
    const { maoExperiencia, escolhaCartaMapa, nomeCartaMapa, efeitoCartaMapa, instrucaoCartaMapa } = this.el;
    const escolha = this.escolhaCartaNoMapa;
    const nome = escolha?.nome ?? this.cartaConsultada;
    const iconeMao = document.querySelector('[data-consulta="mao-experiencia"]');
    const destaque = !escolha && maoExperiencia.querySelector(
      '[data-carta-mao="Raiz da Ruína"][data-carta-disponivel], [data-carta-mao="Apelo às Armas"][data-carta-disponivel]');
    iconeMao.classList.toggle("ruina-disponivel", Boolean(destaque));
    iconeMao.setAttribute("aria-label", destaque ? "Cartas de experiência · " + destaque.dataset.cartaMao + " disponível" : "Cartas de experiência");
    const carta = maoExperiencia.querySelector(`[data-carta-mao="${nome}"]`);
    const aberta = maoExperiencia.querySelector('[aria-expanded="true"]');
    if (aberta !== carta) {
      aberta?.setAttribute("aria-expanded", "false");
      carta?.setAttribute("aria-expanded", "true");
    }
    escolhaCartaMapa.hidden = !nome;
    const usar = document.getElementById("usar-carta-consultada");
    usar.textContent = nome === TD.Experiencia.cartaDeVitoria ? "Revelar" : "Usar";
    usar.hidden = Boolean(escolha) ||
      !carta?.matches("[data-carta-disponivel]:not([data-portal-preparado])");
    escolhaCartaMapa.toggleAttribute("data-escolhendo-alvo", Boolean(escolha));
    const ruina = escolha?.nome === "Raiz da Ruína";
    const oferta = Boolean(escolha?.ofertaRuina);
    if (nome) escolhaCartaMapa.style.setProperty("--cor-dono", this.jogadorHumano.cor);
    if (oferta) {
      escolhaCartaMapa.querySelector(".dono-ruina").replaceChildren(TD.brasao(this.jogadorHumano.faccao));
    }
    escolhaCartaMapa.classList.toggle("ruina-oferta", oferta);
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="usar-ruina"]').hidden = !oferta;
    escolhaCartaMapa.classList.toggle("ruina-mapa", ruina);
    const mini = escolhaCartaMapa.querySelector("#mini-ruina");
    mini.hidden = !ruina;
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="recolher"]').hidden = !ruina || oferta;
    if (!oferta) escolhaCartaMapa.classList.remove("ruina-detalhes");
    if (ruina && !oferta && !escolhaCartaMapa.classList.contains("ruina-aberta")) mini.setAttribute("aria-expanded", "false");
    if (!ruina) {
      escolhaCartaMapa.classList.remove("ruina-aberta");
      mini.setAttribute("aria-expanded", "false");
    }
    if (!nome) return;

    const mana = this.estado.herois.size && TD.Experiencia.mana(nome);
    const tituloCarta = mana ? `${nome} · ${mana} mana` : nome;
    if (nomeCartaMapa.textContent !== tituloCarta || ruina) {
      nomeCartaMapa.textContent = tituloCarta;
      efeitoCartaMapa.textContent = efeitoDaCarta(nome);
    }
    const cancelar = escolhaCartaMapa.querySelector('[data-carta-mapa-acao="cancelar"]');
    cancelar.hidden = !escolha;
    cancelar.textContent = oferta ? "Passar" : "Cancelar";
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="voltar"]').hidden = !escolha?.origem;
    escolhaCartaMapa.querySelector('[data-carta-mapa-acao="confirmar"]').hidden = !escolha?.plano || Boolean(escolha.unidade);
    const instrucao = escolha?.instrucao || "";
    instrucaoCartaMapa.hidden = !instrucao;
    if (instrucaoCartaMapa.textContent !== instrucao) instrucaoCartaMapa.textContent = instrucao;
    this.posicionarConsultaDeCarta();
  }

  posicionarConsultaDeCarta() {
    const { escolhaCartaMapa: painel, maoExperiencia: mao } = this.el;
    if (painel.classList.contains("ruina-mapa")) {
      const mapa = document.getElementById("area-tabuleiro").getBoundingClientRect();
      painel.style.setProperty("--ruina-direita", Math.max(10, innerWidth - mapa.right + 10) + "px");
      painel.style.setProperty("--ruina-base", Math.max(10, innerHeight - mapa.bottom + 10) + "px");
      return;
    }
    if (!this.escolhaCartaNoMapa || painel.hidden || painel.closest("#consulta-cartas") ||
        this.telaCompacta?.matches) return;

    const margem = 8;
    const { clientWidth: largura, clientHeight: altura } = document.documentElement;
    const limites = mao.closest(".lateral-conteudo").getBoundingClientRect();
    const carta = mao.querySelector('[aria-expanded="true"]')?.getBoundingClientRect();
    const topo = Math.max(0, limites.top);
    const fundo = Math.min(altura, limites.bottom);
    const ancoraVisivel = carta && carta.bottom > topo && carta.top < fundo;
    const maximoY = altura - painel.offsetHeight - margem;
    const maximoX = largura - painel.offsetWidth - margem;
    const maoNaTela = mao.getBoundingClientRect();
    const abaixo = ancoraVisivel ? Math.min(carta.bottom, fundo) + margem : maximoY;
    const acima = ancoraVisivel ? Math.max(carta.top, topo) - painel.offsetHeight - margem : maximoY;
    let y = abaixo <= maximoY ? abaixo : acima;
    let x = maoNaTela.right - painel.offsetWidth;
    let cobreMao = false;
    let acoesAcima = false;
    if (!this.escolhaCartaNoMapa) {
      const acimaDaMao = Math.max(topo, maoNaTela.top) - painel.offsetHeight - margem;
      const abaixoDaMao = Math.min(fundo, maoNaTela.bottom) + margem;
      const esquerdaDaMao = maoNaTela.left - painel.offsetWidth - margem;
      const direitaDaMao = maoNaTela.right + margem;
      if (abaixoDaMao <= maximoY) y = abaixoDaMao;
      else if (acimaDaMao >= margem) y = acimaDaMao;
      else if (esquerdaDaMao >= margem) x = esquerdaDaMao;
      else if (direitaDaMao <= maximoX) x = direitaDaMao;
      else {
        cobreMao = true;
        const espacoAcima = Math.max(topo, maoNaTela.top);
        const espacoAbaixo = altura - Math.min(fundo, maoNaTela.bottom);
        acoesAcima = espacoAcima >= espacoAbaixo;
        y = acoesAcima ? margem : maximoY;
      }
    }
    painel.toggleAttribute("data-sobre-mao", cobreMao);
    painel.toggleAttribute("data-acoes-acima", acoesAcima);
    painel.style.setProperty("--carta-painel-x", `${Math.max(margem, Math.min(x, maximoX))}px`);
    painel.style.setProperty("--carta-painel-y", `${Math.max(margem, Math.min(y, maximoY))}px`);
  }

  abrirCartaDaMao(carta) {
    const nome = carta.dataset.cartaMao;
    const jogador = this.jogadorHumano;
    if (!jogador || this.cartaAguardandoDecisao?.tipo === "portal") return;
    const cartas = this.estado.cartasFase;
    if (nome === "Portal de Cidade" && cartas.podeSolicitarPortal(jogador.id)) {
      cartas.alternarSolicitacaoDoPortal(jogador.id);
      return;
    }
    if (!this.podeUsarCartaDaFase(nome, jogador.id)) return;
    this.fecharEscolhaCartaNoMapa();
    if (nome === TD.Experiencia.cartaDeVitoria) {
      this.estado.revelarPontoDeVitoria(jogador.id);
    } else if (nome === "Apelo às Armas" && this.estado.tronoGelado) {
      document.getElementById("consulta-cartas").close();
      this.estado.limparSelecao();
      cartas.usarApeloDoTurno(jogador.id);
    } else if (CARTAS_COM_JANELA_DE_ESCOLHA.has(nome) || (nome === "Raiz da Ruína" && this.estado.tronoGelado)) {
      this.cartaConsultada = null;
      this.atualizarConsultaDeCarta();
      this.cartaDaFaseAberta = nome;
      this.atualizarCartaoExperiencia();
    } else this.iniciarEscolhaCartaNoMapa(nome);
  }

  verificarConquistas() {
    const jogador = this.jogadorHumano;
    const estado = this.estado;
    if (!jogador || estado.combateEmResolucao || estado.fase === "fim") return;
    const anteriores = this.terrenosPontuados;
    const atuais = new Set();
    const inimigos = new Set();
    for (const unidade of estado.unidadesDeCombate) {
      const id = unidade.territorioId;
      if (!estado.saoAliados(jogador.id, unidade.jogadorId)) inimigos.add(id);
      else if (!estado.criaturas.has(id) && estado.pontosDoTerritorio(estado.tabuleiro.obter(id))) atuais.add(id);
    }
    const proprios = new Set(estado.unidadesDeCombate.filter(u => u.jogadorId === jogador.id).map(u => u.territorioId));
    for (const cidade of estado.tabuleiro.cidades.values()) {
      const dono = estado.jogadores.find(j => j.faccao === cidade.faccao);
      if (dono && estado.saoAliados(jogador.id, dono.id)) atuais.delete(cidade.territorio);
    }
    for (const id of atuais) {
      // Defender um terreno já controlado não concede pontos extras.
      if (inimigos.has(id) && !anteriores?.has(id)) atuais.delete(id);
    }
    this.terrenosPontuados = atuais;
    if (!anteriores) return; // Primeira leitura, inclusive ao carregar uma partida.
    for (const id of atuais) {
      if (proprios.has(id) && !anteriores.has(id)) this.anunciarPontos(estado.tabuleiro.obter(id));
    }
  }

  anunciarResgate(jogador) {
    const aviso = document.createElement("div");
    aviso.className = "aviso-resgate";
    aviso.innerHTML = `<svg aria-hidden="true" viewBox="0 0 48 48">
      <path d="M15 22V15a10 10 0 0 1 20 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
      <rect x="8" y="21" width="32" height="24" rx="5" fill="currentColor"/>
      <path d="m17 33 5 5 10-11" fill="none" stroke="#39220d" stroke-width="4"/>
    </svg><strong>Prisioneiro libertado!</strong><span></span>`;
    aviso.lastElementChild.textContent = jogador.ehHumano
      ? "Agora, escolte-o até sua cidade."
      : TD.CONFIG.faccoes[jogador.faccao].nome + " iniciaram o resgate.";
    this.el.avisoCartaJogada.textContent = aviso.textContent.trim();
    document.querySelector(".aviso-resgate")?.remove();
    document.body.append(aviso);
    if (!TD.animacoesReduzidas) {
      aviso.animate([
        {opacity:0, transform:"translateY(12px) scale(.9)"},
        {opacity:1, transform:"none", offset:.12},
        {opacity:1, offset:.88},
        {opacity:0}
      ], {duration:3000, easing:"ease-out", fill:"forwards"});
      aviso.firstElementChild.animate([{transform:"rotate(-18deg)"},{transform:"rotate(8deg)"},{transform:"none"}],
        {duration:520, easing:"ease-out"});
    }
    TD.relogio.agendar(() => aviso.remove(), 3000);
  }

  anunciarPontos(territorio) {
    if (this.estado.bosque || this.estado.marcha || this.estado.prisioneiros || this.estado.tabuleiro.mapa.portal || this.estado.elementos || this.estado.altarDeChamas || this.estado.dragoes) return;
    this.filaDePontos = this.filaDePontos.then(async () => {
      const raios = document.querySelector(".painel-raios[open]");
      if (raios) await new Promise(resolve => raios.addEventListener("close", resolve, { once: true }));
      if (territorio && !this.terrenosPontuados.has(territorio.id)) return;
      return this.apresentarPontos(territorio);
    }).catch(erro => console.error(erro));
  }

  async apresentarPontos(territorio) {
    const aviso = this.el.avisoCartaJogada;
    const valor = territorio ? this.estado.pontosDoTerritorio(territorio) : 1;
    const mensagem = "+" + valor + (valor === 1 ? " ponto de vitória" : " pontos de vitória");
    const painel = document.createElement("div");
    painel.className = "carta-no-tabuleiro" + (territorio ? " conquista-terreno" : "");
    painel.setAttribute("aria-hidden", "true");
    if (territorio) {
      const arte = this.renderTabuleiro.ilustrarTerritorio(territorio, { x: 50, y: 50 }, 48, true);
      painel.innerHTML = `<svg viewBox="0 0 100 100">
        <path d="M2 50 26 8.43H74L98 50 74 91.57H26Z" fill="none"
          stroke="#ffe18a" stroke-width="2.4" stroke-linejoin="round"/>
      </svg>`;
      painel.firstElementChild.prepend(arte);
    } else {
      painel.innerHTML = '<div class="carta-na-mao">' + rotuloDaCarta(TD.Experiencia.cartaDeVitoria, 1) + '</div>';
    }
    const efeito = document.createElement("strong");
    efeito.className = "efeito-carta-no-tabuleiro";
    efeito.textContent = mensagem;
    painel.append(efeito);
    document.body.append(painel);
    try {
      if (painel.showPopover) {
        painel.popover = "manual";
        painel.showPopover();
      }
      aviso.textContent = (territorio ? "Terreno conquistado. " : "Carta revelada. ") + mensagem;
      if (!territorio) this.somDaPartida.efeito("revelar-carta");
      else this.somDaPartida.efeito("pontos-vitoria");
      const animar = painel.animate && !TD.animacoesReduzidas;
      if (animar) {
        if (territorio) efeito.style.opacity = "0";
        await painel.firstElementChild.animate([
          { opacity: 0, transform: territorio ? "translateY(18px) scale(.6)" : "perspective(500px) rotateY(-85deg) scale(.55)" },
          { opacity: 1, transform: "scale(1.08)", offset: .76 },
          { transform: "scale(1)" }
        ], { duration: territorio ? 340 : 450, easing: "ease-out" }).finished;
        if (territorio) efeito.style.opacity = "";
        efeito.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
          { duration: 200, easing: "ease-out" });
      }
      if (!territorio) {
        if (!animar) await new Promise(resolve => TD.relogio.agendar(resolve, 240));
        this.somDaPartida.efeito("pontos-vitoria");
      }
      await new Promise(resolve => TD.relogio.agendar(resolve, territorio ? 850 : 1200));
      if (animar) await painel.animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-50%, -80%) scale(.7)" }],
        { duration: 240, easing: "ease-in" }).finished;
    } finally {
      painel.remove();
      aviso.textContent = "";
    }
  }

  focarCartaNaMao(nome) {
    const { maoExperiencia, resumoExperiencia } = this.el;
    const carta = maoExperiencia.querySelector(`[data-carta-mao="${nome}"]`);
    (carta || resumoExperiencia).focus({ preventScroll: true });
  }

  cancelarPortalPreparado() {
    const cartas = this.estado.cartasFase;
    const jogadorId = this.jogadorHumano?.id;
    if (cartas.portalSolicitadoPor !== jogadorId) return false;
    cartas.alternarSolicitacaoDoPortal(jogadorId);
    this.focarCartaNaMao("Portal de Cidade");
    return true;
  }

  fecharCartaDaFase() {
    const nome = this.cartaDaFaseAberta;
    this.cartaDaFaseAberta = null;
    const { dialogo } = this.cartaoExperiencia;
    if (dialogo.open) {
      dialogo.close();
      if (nome) this.focarCartaNaMao(nome);
    }
  }

  confirmarCartaDaFase(botao) {
    const nome = this.cartaDaFaseAberta;
    if (!nome || !botao) return;
    const id = this.jogadorHumano.id;
    const { cartasFase } = this.estado;
    if (nome === "Raiz da Ruína") {
      const alvoId = Number(botao.value);
      if (!cartasFase.adversariosDaRuina(id).some(j => j.id === alvoId)) return;
      this.fecharCartaDaFase();
      this.iniciarEscolhaCartaNoMapa(nome, alvoId);
      return;
    }
    if (nome === "Sentinela") {
      const rival = Number(botao.value);
      const mao = cartasFase.usarSentinela(id, rival);
      if (!mao) return;
      const { dialogo, descricao, conteudo } = this.cartaoExperiencia;
      this.cartaDaFaseAberta = nome;
      descricao.textContent = this.nomeDoJogador(rival) + " · Só você pode ver";
      conteudo.innerHTML = '<div class="opcoes-carta-experiencia mao-sentinela">' +
        (mao.map(c => '<div class="carta-na-mao">' + rotuloDaCarta(c, 1) + '<strong>' +
          TD.Experiencia.mana(c) + ' mana</strong></div>').join("") || "Mão vazia") +
        '</div><footer class="acoes-experiencia"><button class="btn-avancar" data-fechar-carta autofocus>Fechar</button></footer>';
      if (!dialogo.open) dialogo.showModal();
      conteudo.querySelector("button").focus();
      return;
    }
    const usou = nome === "Obra Espectral" ? cartasFase.usarObraEspectral(id, botao.value)
      : cartasFase.usarRecursos(id, botao.value);
    if (usou) {
      this.fecharCartaDaFase();
    } else {
      this.cartaoExperiencia.conteudo.querySelector("[data-erro-carta]").textContent = "Esta carta não está disponível agora.";
    }
  }

  atualizarCartaoExperiencia() {
    const { dialogo, titulo, icone, descricao, conteudo } = this.cartaoExperiencia;
    const nome = this.cartaDaFaseAberta;
    const jogadorId = this.jogadorHumano?.id;
    if (!nome || !this.podeUsarCartaDaFase(nome, jogadorId)) {
      this.fecharCartaDaFase();
      return;
    }
    let escolhas = "";
    if (nome === "Recursos") {
      escolhas = [["madeira", "Madeira"], ["ouro", "Ouro"]].map(([recurso, rotulo]) => `
        <button type="submit" class="opcao-carta-recurso" value="${recurso}" aria-label="Ganhar 2 de ${recurso}">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-recurso-${recurso}"/></svg>
          <span>${rotulo}</span><strong>+2</strong>
        </button>`).join("");
    } else if (nome === "Raiz da Ruína") {
      escolhas = this.estado.cartasFase.adversariosDaRuina(jogadorId).map(j =>
        `<button type="submit" class="opcao-carta-obra alvo-ruina" value="${j.id}">${TD.brasao(j.faccao).outerHTML}${this.nomeDoJogador(j.id)}</button>`).join("");
    } else if (nome === "Sentinela") {
      escolhas = this.estado.cartasFase.adversariosDaSentinela(jogadorId).map(j =>
        `<button type="submit" class="opcao-carta-obra" value="${j.id}">${this.nomeDoJogador(j.id)}</button>`).join("");
    } else if (nome === "Obra Espectral") {
      const { custoEmOuro, custoEmMadeira } = TD.Construcoes;
      escolhas = this.estado.cartasFase.tiposParaObraEspectral(jogadorId).map(tipo =>
        `<button type="submit" class="opcao-carta-obra" value="${tipo}">${acaoComCusto(this.nomeDoEdificio(tipo, this.jogadorHumano), custoEmOuro, custoEmMadeira)}</button>`).join("");
    }
    titulo.textContent = nome;
    icone.innerHTML = iconeDaCarta(nome);
    descricao.textContent = nome === "Raiz da Ruína" ? "Escolha a raça inimiga que deseja imobilizar." :
      nome === "Recursos" ? "Escolha o recurso que deseja adicionar ao estoque." : efeitoDaCarta(nome);
    conteudo.innerHTML = `<form class="acao-carta">
      ${escolhas ? `<div class="opcoes-carta-experiencia">${escolhas}</div>` : ""}
      <p class="erro-carta" data-erro-carta role="alert"></p>
      <footer class="acoes-experiencia">
        <button type="button" class="btn-avancar botao-secundario-carta" data-fechar-carta autofocus>Cancelar</button>
      </footer>
    </form>`;
    if (!dialogo.open) dialogo.showModal();
  }

  iniciarEscolhaCartaNoMapa(nome, alvoId = null) {
    this.cancelarEstrutura();
    if (this.cartaConsultada) this.fecharConsultaDeCarta();
    document.getElementById("consulta-cartas").close();
    this.cartaConsultada = null;
    this.escolhaCartaNoMapa = { nome, alvoId, origem: null, destino: null, para: {} };
    if (nome === "Raiz da Ruína" && this.cartaAguardandoDecisao?.tipo === "ruina") {
      this.escolhaCartaNoMapa.ofertaRuina = true;
    }
    this.atualizarEscolhaCartaNoMapa(true);
  }

  atualizarEscolhaCartaNoMapa(focar = false) {
    const escolha = this.escolhaCartaNoMapa;
    const jogadorId = this.jogadorHumano.id;
    if (!this.podeUsarCartaDaFase(escolha.nome, jogadorId)) {
      this.cancelarEscolhaCartaNoMapa();
      return;
    }
    const cartas = this.estado.cartasFase;
    let instrucao;
    let marcados = [];
    if (escolha.nome === "Rapidez") {
      escolha.locais = cartas.locaisDeRapidez(jogadorId);
      instrucao = "Escolha um hexágono destacado.";
    } else if (escolha.nome === "Revigorar Floresta") {
      escolha.locais = cartas.florestasParaRevigorar(jogadorId);
      instrucao = this.estado.reservasNaturais ? "Escolha uma floresta para adicionar 10 de madeira." :
        this.estado.tronoGelado ? "Escolha uma floresta para reduzir a exaustão em um grau." : "Escolha uma floresta exausta para restaurar.";
    } else if (escolha.nome === "Raiz da Ruína") {
      if (escolha.ofertaRuina) {
        escolha.locais = [];
        this.atualizarConsultaDeCarta();
        if (focar) document.getElementById("mini-ruina").focus({ preventScroll: true });
        return;
      }
      escolha.locais = cartas.locaisParaRuina(jogadorId, escolha.alvoId);
      instrucao = this.estado.tronoGelado ? this.nomeDoJogador(escolha.alvoId) + " · Escolha um hexágono para bloquear o próximo movimento." : "Escolha um hexágono para reduzir o alcance das peças inimigas.";
    } else if (escolha.nome === "Apelo às Armas") {
      escolha.locais = [this.cartaAguardandoDecisao.territorioId];
      instrucao = "Clique no hexágono destacado para armar os operários.";
    } else {
      ({ instrucao, marcados } = this.prepararEscolhaDoPortal(escolha, cartas.opcoesPortal(jogadorId)));
    }

    escolha.instrucao = instrucao;
    this.atualizarConsultaDeCarta();
    this.estado.eventos.emit("carta-mapa:alvos", { locais: escolha.locais, marcados, acao: escolha.nome });
    if (focar) {
      const painel = this.el.escolhaCartaMapa;
      const confirmar = painel.querySelector('[data-carta-mapa-acao="confirmar"]');
      const alvo = confirmar.hidden ? this.el.tabuleiro.querySelector('[data-alvo-carta="sim"]') : confirmar;
      alvo?.focus();
    }
  }

  prepararEscolhaDoPortal(escolha, rotas) {
    if (!rotas.some(rota => rota.origem === escolha.origem)) escolha.origem = null;
    const plano = rotas.find(rota => rota.origem === escolha.origem && rota.destino === escolha.destino);
    escolha.plano = plano;
    escolha.unidade = null;
    if (!plano) {
      escolha.destino = null;
      escolha.para = {};
      if (!escolha.origem) {
        escolha.locais = [...new Set(rotas.map(rota => rota.origem))];
        return { instrucao: "Escolha o hexágono de origem.", marcados: [] };
      }
      escolha.locais = rotas.filter(rota => rota.origem === escolha.origem).map(rota => rota.destino);
      return { instrucao: "Escolha a cidade ou o forte de destino.", marcados: [escolha.origem] };
    }
    const cartas = this.estado.cartasFase;
    if (plano.vagasCentrais < plano.unidades.length) {
      if (!cartas.completarDistribuicaoDoPortal(plano, escolha.para)) escolha.para = {};
      escolha.unidade = plano.unidades.find(u => !Object.hasOwn(escolha.para, u.id));
    }
    const marcados = [plano.origem, plano.destino, ...Object.values(escolha.para)];
    if (escolha.unidade) {
      const { id } = escolha.unidade;
      escolha.locais = Object.keys(plano.capacidade).filter(local =>
        cartas.completarDistribuicaoDoPortal(plano, { ...escolha.para, [id]: local }));
      const etapa = Object.keys(escolha.para).length + 1;
      return { instrucao: `Escolha onde colocar ${this.estado.rotuloDaTropa(escolha.unidade)} (${etapa}/${plano.unidades.length}).`, marcados };
    }
    escolha.locais = [];
    return { instrucao: this.cartaAguardandoDecisao ? "Confirme a rota." : "Abrir o portal encerra seu Movimento.", marcados };
  }

  escolherAlvoNoMapa(id) {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha?.locais.includes(id)) return;
    const jogadorId = this.jogadorHumano.id;
    const cartas = this.estado.cartasFase;
    if (escolha.nome === "Portal de Cidade") {
      if (!escolha.origem) escolha.origem = id;
      else if (!escolha.destino) escolha.destino = id;
      else if (escolha.unidade) escolha.para[escolha.unidade.id] = id;
      this.atualizarEscolhaCartaNoMapa(true);
      return;
    }
    this.fecharEscolhaCartaNoMapa();
    if (escolha.nome === "Rapidez") cartas.usarRapidez(jogadorId, id);
    else if (escolha.nome === "Revigorar Floresta") cartas.revigorarFloresta(jogadorId, id);
    else if (escolha.nome === "Raiz da Ruína") {
      if (cartas.ruinaAntecipada) cartas.prepararRuina(jogadorId, id, escolha.alvoId);
      else cartas.decidirRuina(jogadorId, id);
    }
    else if (this.cartaAguardandoDecisao?.territorioId === id) cartas.decidirApelo(jogadorId, true);
    if (!this.combate.dialogo.open && !this.escolhaCartaNoMapa) this.focarCartaNaMao(escolha.nome);
  }

  voltarEscolhaDoPortal() {
    const escolha = this.escolhaCartaNoMapa;
    if (escolha?.nome !== "Portal de Cidade") return;
    const ultima = Object.keys(escolha.para).at(-1);
    if (ultima) delete escolha.para[ultima];
    else if (escolha.destino) escolha.destino = null;
    else escolha.origem = null;
    this.atualizarEscolhaCartaNoMapa(true);
  }

  usarPortalNoMapa() {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha?.plano || escolha.unidade) return;
    const { plano, origem, destino } = escolha;
    const cartas = this.estado.cartasFase;
    const para = cartas.completarDistribuicaoDoPortal(plano, escolha.para);
    if (!para) return;
    this.fecharEscolhaCartaNoMapa();
    const usou = this.cartaAguardandoDecisao
      ? cartas.decidirPortal(this.jogadorHumano.id, origem, destino, para)
      : this.estado.avancarTurno({ portal: { origem, destino, para } });
    if (!usou) {
      this.escolhaCartaNoMapa = { nome: escolha.nome, origem: null, destino: null, para: {} };
      this.atualizarEscolhaCartaNoMapa(true);
    } else if (!this.estado.combateEmResolucao) this.focarCartaNaMao(escolha.nome);
  }

  cancelarEscolhaCartaNoMapa() {
    const pendente = this.cartaAguardandoDecisao;
    const portalEmReacao = this.escolhaCartaNoMapa?.nome === "Portal de Cidade" && pendente?.tipo === "portal";
    const ruinaEmReacao = this.escolhaCartaNoMapa?.nome === "Raiz da Ruína" && pendente?.tipo === "ruina";
    this.fecharEscolhaCartaNoMapa(!portalEmReacao && !ruinaEmReacao);
    if (portalEmReacao) this.estado.cartasFase.decidirPortal(pendente.jogadorId);
    if (ruinaEmReacao) this.estado.cartasFase.decidirRuina(pendente.jogadorId);
  }

  fecharEscolhaCartaNoMapa(focarMao = false) {
    const escolha = this.escolhaCartaNoMapa;
    if (!escolha) return;
    this.escolhaCartaNoMapa = null;
    this.atualizarConsultaDeCarta();
    this.estado.eventos.emit("carta-mapa:alvos", null);
    if (focarMao) this.focarCartaNaMao(escolha.nome);
  }

  condicoesDeVitoria() {
    const { altarDeChamas, metaDeVitoria, porEquipes, jogadores, tabuleiro } = this.estado;
    if (altarDeChamas) {
      return `Termine o turno com pelo menos ${metaDeVitoria} unidades no Altar de Chamas ou elimine o adversário. Heróis contam. Operários ficam de fora.`;
    }
    if (this.estado.bosque) return tabuleiro.mapa.regraBosque + " Todos começam no nível máximo. Só há movimento e combate. Tropas comuns dos Mortos-Vivos retornam na rodada seguinte se houver vagas nas bases livres.";
    if (this.estado.marcha) return tabuleiro.mapa.regraMarcha + " Na Coleta, cada Cripta com um necromante invoca uma tropa da classe indicada (infantaria, ataque à distância ou voadora). No Fortalecimento, cada Templo com um necromante evolui uma das classes de menor nível.";
    if (tabuleiro.mapa.prisioneiros) return tabuleiro.mapa.regraResgate;
    if (tabuleiro.mapa.portal) return tabuleiro.mapa.regraPortal;
    if (this.estado.elementos) return "Termine o turno com tropas em casas que somem 3 elementos ou vença quando o jogador à sua esquerda perder a cidade. Os elementos acompanham a tropa automaticamente, com preferência pelo herói. Toque no símbolo para soltar até o próximo Movimento ou vincular à tropa selecionada. Se começar e terminar o Movimento com o mesmo elemento, ganha seu poder até o fim do turno.";
    if (this.estado.dragoes) {
      return "Orcs e Mortos-Vivos vencem se o filhote A terminar o turno junto da mãe em B, ambos vivos. Humanos e Elfos Noturnos vencem ao matar qualquer dragão. As tropas rivais combatem primeiro. Eliminar um adversário também garante a vitória.";
    }
    if (tabuleiro.mapa.santuario) {
      return "Termine o turno na liderança com pelo menos 13 pontos ou elimine o adversário. Só voadoras atravessam a água. Na Coleta, cada 3 de força no crânio dão um dado contra uma casa fora das cidades. Cada 1 ou 2 causa uma baixa à escolha do defensor.";
    }
    if (jogadores.length === 2 || tabuleiro.mapa.vitoriaNaPropriaCompra) {
      const rivais = jogadores.length === 2 ? "o adversário" : "todos os adversários";
      return `Termine seu Fortalecimento com pelo menos ${metaDeVitoria} pontos ou elimine ${rivais}.`;
    }
    const disputa = porEquipes
      ? "Sua equipe vence se eliminar a equipe adversária ou terminar o turno na liderança"
      : "Você vence se eliminar todos os adversários ou terminar o turno na liderança";
    return `${disputa} com pelo menos ${metaDeVitoria} pontos. Se houver empate na liderança, a partida continua.`;
  }

  atualizarClassificacao() {
    document.getElementById("regra-vitoria").textContent = this.condicoesDeVitoria();
    const estado = this.estado;
    const meta = estado.metaDeVitoria;
    const lista = document.querySelector("#classificacao section");
    const abertos = new Set([...lista.querySelectorAll("details[open]")].map(d => d.dataset.id));
    const grupos = new Map();
    for (const jogador of estado.jogadores) {
      const id = estado.equipeDe(jogador.id);
      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id).push(jogador);
    }
    const linhas = [...grupos].map(([id, membros]) => {
      const ativo = membros.find(j => !estado.jogadoresEliminados.has(j.id));
      const total = !ativo ? -1 : estado.porEquipes ? estado.pontosDaEquipe(ativo.id)
        : estado.pontuacaoDoJogador(ativo.id).total;
      return { id, membros, total };
    }).sort((a, b) => b.total - a.total);
    lista.replaceChildren();
    for (const { id, membros, total } of linhas) {
      const item = document.createElement("details");
      item.dataset.id = id;
      item.open = abertos.has(String(id));
      const resumo = document.createElement("summary");
      const nomes = document.createElement("span");
      for (const j of membros) {
        const linha = document.createElement("span");
        linha.className = "faccao-placar";
        linha.append(TD.brasao(j.faccao), this.nomeDoJogador(j.id));
        nomes.append(linha);
      }
      resumo.append(nomes);
      const valor = document.createElement("b");
      if (estado.dragoes) {
        valor.textContent = id === "rubra" ? "Escolta" : "Caça";
        resumo.prepend(valor);
        item.append(resumo);
        const texto = document.createElement("p");
        texto.textContent = id === "rubra" ? "Mova uma tropa que esteja com o filhote e escolha levá-lo. Os dragões permitem sua passagem." :
          "Filhote · 2 de vida, força 2, 1 dado. Mãe · 4 de vida, força 5, 4 dados. Derrote um deles em uma batalha. Sobreviventes recuperam toda a vida.";
        item.append(texto);
        lista.append(item);
        continue;
      }
      if (estado.bosque) {
        const b = estado.bosque;
        valor.textContent = id === "rubra" ? "Cerco " + b.cerco + "/2" : "Ritual " + b.ritual + "/8";
        resumo.prepend(valor);
        const texto = document.createElement("p");
        texto.textContent = id === "rubra" ? "Aguardando retorno · " + b.baixas.length :
          "Protejam a Árvore central e a cidade dos Elfos Noturnos.";
        item.append(resumo,texto);
        lista.append(item);
        continue;
      }
      if (estado.marcha) {
        const mortos = membros[0].id === estado.marcha.id;
        valor.textContent = mortos ? "Invocar" : "Destruir";
        resumo.prepend(valor);
        const texto = document.createElement("p");
        texto.textContent = mortos ? "Os necromantes andam até duas casas e não podem ficar juntos. A Necrópolis não produz tropas nem recursos." :
          "Ocupe uma Cripta ou um Templo com tropas para destruir a construção. Só as Criptas contam para a vitória. A mina e a floresta junto ao Castelo não se esgotam.";
        item.append(resumo,texto);
        lista.append(item);
        continue;
      }
      if (estado.prisioneiros) {
        const j = membros[0];
        const local = estado.prisioneiros[j.faccao];
        valor.textContent = total < 0 ? "Eliminado" : estado.resgatado(j) ? "Na cidade" :
          estado.unidadesDeCombate.some(u => u.jogadorId === j.id && u.territorioId === local) ? "Com escolta" : "Preso";
        resumo.prepend(valor);
        item.append(resumo);
        const texto = document.createElement("p");
        texto.textContent = "Procure o cadeado da sua cor. Apenas tropas e heróis podem escoltar o prisioneiro.";
        item.append(texto);
        lista.append(item);
        continue;
      }
      if (estado.tabuleiro.mapa.portal) {
        const { ocupa, inimigos } = estado.situacaoPortal(membros[0].id);
        valor.textContent = total < 0 ? "Eliminado" : ocupa ? "No portal" : "Fora";
        resumo.prepend(valor);
        item.append(resumo);
        const texto = document.createElement("p");
        texto.textContent = "Inimigos ao redor do portal · " + inimigos;
        item.append(texto);
        lista.append(item);
        continue;
      }
      valor.textContent = total < 0 ? "Eliminado" : total + " / " + meta;
      resumo.prepend(valor);
      const barra = document.createElement("progress");
      barra.max = meta;
      barra.value = Math.max(0, total);
      barra.style.accentColor = membros[0].cor;
      resumo.append(barra);
      item.append(resumo);
      if (total === meta - 1) item.className = "quase-vitoria";
      for (const j of membros) {
        const p = estado.pontuacaoDoJogador(j.id);
        const texto = document.createElement("p");
        texto.style.borderColor = j.cor;
        texto.textContent = (estado.porEquipes ? this.nomeDoJogador(j.id) + " · " : "") +
          (estado.jogadoresEliminados.has(j.id) ? "Eliminado" :
          estado.elementos ? (estado.elementosControlados(j.id).join(", ") || "Nenhum elemento") +
          " · À esquerda → " + this.nomeDoJogador(estado.jogadores[(estado.jogadores.indexOf(j)+1)%4].id) :
          estado.altarDeChamas ? "Unidades no altar · " + p.total + " de " + meta + ". Quem ocupa o altar pode tentar converter uma tropa no início do Movimento." :
          `Cidades ${p.cidades} · Objetivos ${p.objetivos} · Evoluções ${p.evolucao} · Cartas reveladas ${p.experiencia}`);
        item.append(texto);
      }
      lista.append(item);
    }
    if (estado.elementos) lista.insertAdjacentHTML("beforeend","<small>Fogo · Sede de Sangue<br>Terra · Erguer Caídos<br>Água · Cura<br>Ar · Peçonha Lenta</small>");
    if (estado.dragoes) {
      const { filhote, mae } = estado.dragoes;
      const info = document.createElement("small");
      info.textContent = estado.dragoes.motivo || (filhote.territorioId === mae.territorioId ? "O filhote chegou ao ninho. Proteja os dois até o fim do turno." :
        "Filhote A · " + filhote.territorioId + "   |   Ninho B · " + mae.territorioId);
      lista.append(info);
    } else if (estado.porEquipes && !estado.bosque) lista.insertAdjacentHTML("beforeend", "<small>Territórios compartilhados contam uma só vez por equipe.</small>");
  }

  placarDoJogador(jogador) {
    if (this.estado.jogadoresEliminados.has(jogador.id)) return '<div class="jogador-tipo">Eliminado</div>';
    if (this.estado.elementos) return this.estado.elementosControlados(jogador.id).length + " / 3 elementos";
    if (this.estado.dragoes) return jogador.equipe === "rubra" ? "Escoltar o filhote" : "Caçar os dragões";
    if (this.estado.porEquipes) {
      const pontos = this.estado.pontosDaEquipe(jogador.id);
      return `<div class="jogador-pontos"><span class="jogador-pontos-valor"><strong>${pontos}</strong> / ${this.estado.metaDeVitoria}</span>
        <span>pontos da equipe</span></div>`;
    }
    const { total, cidades, objetivos, evolucao, experiencia } = this.estado.pontuacaoDoJogador(jogador.id);
    if (this.estado.altarDeChamas) return `<div class="jogador-pontos"><strong>${total} / 3</strong> no altar</div>`;
    return `<div class="jogador-pontos" title="Cidades ${cidades} · Objetivos ${objetivos} · Evolução ${evolucao} · Experiência ${experiencia}">
      <span class="jogador-pontos-valor"><strong>${total}</strong> / ${this.estado.metaDeVitoria}</span>
      <span>pontos de vitória</span>
    </div>`;
  }

  resumoDoJogador(jogador) {
    const recursos = Object.entries(jogador.recursos).map(([chave, valor]) => {
      const r = this.config.recursos[chave] || { nome: chave, cor: "#ccc" };
      return `<span title="${r.nome}" data-estoque="${chave}"><span class="amostra redonda" style="background:${r.cor}"></span>${r.nome}: <strong>${valor}</strong></span>`;
    }).join("");
    const eliminado = this.estado.jogadoresEliminados.has(jogador.id);
    return `<div class="jogador-nome">
      <span>${jogador.nome}</span>
      <span class="jogador-tipo">${eliminado ? "Eliminado" : `${jogador.rotuloTipo} · ID ${jogador.id}`}</span>
    </div>
    <div class="recursos">${recursos}</div>
    ${eliminado ? "" : this.placarDoJogador(jogador)}
    ${this.estado.operariosEmTreino.has(jogador.id) ? '<div class="jogador-faccao">1 operário em treino</div>' : ""}`;
  }

  brasaoDaUnidade(jogador) {
    if (this.estado.fichasHerois?.some(h => h.jogadorId === jogador.id && h.metamorfose))
      return '<span class="brasao-unidade" role="img" aria-label="Metamorfose"><svg class="brasao" viewBox="0 0 40 40"><use href="#ic-metamorfose"/></svg></span>';
    if (this.estado.fichasHerois?.some(h => h.jogadorId === jogador.id && h.avatar))
      return '<span class="brasao-unidade" role="img" aria-label="Avatar"><svg class="brasao" viewBox="0 0 40 40"><use href="#ic-avatar"/></svg></span>';
    const nome = this._faccao(jogador.faccao)?.nome || jogador.nome;
    return `<span class="brasao-unidade" role="img" aria-label="${nome}" title="${nome}">${TD.brasao(jogador.faccao).outerHTML}</span>`;
  }

  fichaVisualHeroi(h, jogador, emLista = false) {
    const f = TD.Herois.carta(jogador, this.estado.herois.get(jogador.id));
    const imagem = `<span class="retrato-heroi" style="${h.metamorfose ? estiloMetamorfose : h.avatar ? estiloAvatar : `background-position:${TD.Herois.posicaoRetrato(f.id)}`}"></span>`;
    const situacao = h.turnoDisponivel ? "Em treino no altar" : h.territorioId == null ? "Fora de combate" : f.tipo;
    const evoluir = this.estado.podeEvoluirPelaFicha(h)
      ? `<button type="button" data-evoluir-heroi aria-label="Evoluir ${h.nome} por 2 XP">↑ Evoluir${emLista ? ` · ${h.xp} XP` : ""}</button>`
      : "";
    const vida = TD.Herois.vidaVisual(h);
    const acaoMapa = this.pactoDisponivel()?.h === h ? "pacto" :
      this.estado.jogadorAtual?.ehHumano && this.estado.opcoesFenix()?.h === h ? "fenix" :
      this.estado.jogadorAtual?.ehHumano && this.estado.opcoesBesouro()?.h === h ? "besouro" :
      this.estado.jogadorAtual?.ehHumano && this.estado.opcoesTeleporte()?.h === h ? "teleporte" : null;
    if (emLista) return `<div class="carta-unidade-ilustracao">${imagem}<span class="carta-divisa" aria-hidden="true"></span></div>
      <div class="carta-unidade-dados">
        <strong class="carta-unidade-tipo">${h.nome}</strong>
        <small>${situacao}<br>Nv. ${h.nivel} · ${evoluir || h.xp + " XP"}</small>
        <div class="atributos-heroi">Força ${h.forca} ${vida}</div>
        ${this.magiasDoCartao(h, acaoMapa)}
      </div>`;
    const tipo = { infantaria: "Corpo a corpo", distancia: "À distância", voadora: "Aérea" }[h.tipo];
    const mostrarXP = !this.estado.batalhaAtual && !this.estado.combateEmResolucao && h.nivel < 3;
    const experiencia = mostrarXP ? `<span class="xp-heroi" role="img" aria-label="${h.xp} XP" title="${h.xp} XP">
      ${[1, 2].map(n => `<i class="${h.xp >= n ? "preenchido" : ""}"></i>`).join("")}
      ${h.xp > 2 ? `+${h.xp - 2}` : ""}
    </span>` : "";
    return `<div class="perfil-heroi">
      <div class="mini-unidade-identificacao">
        <div class="coluna-heroi">
          <div class="mini-retrato-tropa" role="img" aria-label="Nível ${h.nivel}, força ${h.forca}">
            ${imagem}
            ${h.nivel > 1 ? `<svg class="graduacao-heroi" viewBox="0 0 40 40" aria-hidden="true"><use href="#divisa-retrato-${h.nivel}" y="-4"/></svg>` : ""}
            <b>${h.forca}</b>
          </div>
          ${experiencia}
        </div>
        <div><strong>${h.nome}</strong>
          <small class="mini-tipo-tropa"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${h.tipo}"/></svg>${tipo}</small>
          ${vida}
        </div>${this.brasaoDaUnidade(jogador)}
      </div>
      ${h.turnoDisponivel || h.territorioId == null ? `<small>${situacao}</small>` : ""}
      ${mostrarXP ? evoluir : ""}
      ${this.magiasDoCartao(h, acaoMapa)}</div>`;
  }

  static ativarConsultaMagias() {
    if (this.consultaAtiva) return;
    this.consultaAtiva = true;
    const fecharMagia = () => {
      const aberta = document.querySelector(".descricao-magia:popover-open");
      if (!aberta) return;
      aberta.previousElementSibling.setAttribute("aria-expanded", "false");
      aberta.hidePopover();
    };
    document.addEventListener("pointerdown", e => {
      if (!e.target.closest("[data-magia-heroi], .descricao-magia")) fecharMagia();
    }, true);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && document.querySelector(".descricao-magia:popover-open")) {
        e.preventDefault();
        e.stopPropagation();
        fecharMagia();
      }
    }, true);
    document.addEventListener("scroll", e => {
      const aberta = document.querySelector(".descricao-magia:popover-open");
      if (aberta && e.target.contains(aberta.previousElementSibling)) fecharMagia();
    }, true);
    document.addEventListener("close", fecharMagia, true);
    window.addEventListener("resize", fecharMagia);
    document.addEventListener("click", e => {
      const consulta = e.target.closest("[data-magia-heroi]");
      if (consulta?.matches("[data-abrir-pacto], [data-abrir-besouro], [data-abrir-fenix], [data-abrir-teleporte]")) {
        fecharMagia();
        return;
      }
      if (consulta) {
        const painel = consulta.nextElementSibling;
        const abrir = !painel.matches(":popover-open");
        fecharMagia();
        if (abrir) {
          const r = consulta.closest(".magias-heroi").getBoundingClientRect();
          const acima = r.top - 16, abaixo = innerHeight - r.bottom - 16;
          painel.style.maxHeight = Math.max(acima, abaixo) + "px";
          painel.showPopover();
          painel.scrollTop = 0;
          const x = r.left + r.width / 2 - painel.offsetWidth / 2;
          painel.style.left = Math.max(8, Math.min(x, innerWidth - painel.offsetWidth - 8)) + "px";
          painel.style.top = (abaixo >= painel.offsetHeight || abaixo >= acima
            ? r.bottom + 8 : r.top - painel.offsetHeight - 8) + "px";
          consulta.setAttribute("aria-expanded", "true");
        }
        return;
      }
    });
  }

  magiasDoCartao(h, acaoMapa) {
    return Interface.magiasDoHeroi(this.estado.herois.get(h.jogadorId), h, acaoMapa);
  }

  static magiasDoHeroi(chave, h, acaoMapa, previa = false) {
    const poderes = [...(TD.Herois.poderes[chave] || [])];
    const gratis = { arquimago: "Aura de Brilhantismo", sacerdotisa: "Exploração", vidente: "Visão Distante", demonios: "Queima de Mana" };
    if (gratis[chave]) poderes.unshift({ nome: gratis[chave] });
    const area = TD.Herois.areaDoHeroi(chave, 2);
    if (area) poderes.push({ nome: area, nivel: 2 });
    const efeitos = {
      "Caminhar no Vento": "Mova o Mestre das Lâminas para uma casa permitida às unidades corpo a corpo. Ele pode mudar de flanco ou sair da batalha.",
      "Raízes Enredantes": "Escolha uma tropa inimiga que não seja herói. Ela não ataca nem usa habilidades nesta rodada, mas ainda pode sofrer baixas.",
      "Aura de Brilhantismo": "Com o Arquimago em campo, nas compras de início de batalha e de vitória, escolha uma entre duas cartas. Devolva a outra ao topo ou ao fundo.",
      "Nevasca": "Escolha o campo ou um flanco. Role um dado por ficha, inclusive aliados e o Arquimago. Cada 1 ou 2 causa uma baixa.",
      "Onda de Cura": textoCuraDefensiva,
      "Corrente de Raios": "Escolha um inimigo no campo e em cada flanco ocupado por inimigos. Role um dado por alvo. Cada 1 ou 2 causa uma baixa.",
      "Aura de Resistência": "Concede Sede de Sangue. A facção ganha um dado extra por etapa de ataque, sem acumular com a mesma habilidade.",
      "Golpe Flamejante": "Role um dado por unidade no campo ou em um flanco, exceto o Mago. Cada 1 causa uma baixa.",
      "Luz Sagrada": textoCuraDefensiva,
      "Espiral da Morte": textoCuraDefensiva,
      "Banimento": "Escolha um inimigo, inclusive herói. Ele não ataca nesta rodada, mas pode usar habilidades e sofrer baixas.",
      "Sifão de Mana": "O adversário escolhe uma carta da mão. Use a mana dela em uma magia nesta batalha. No fim da batalha, a carta vai para o descarte dele, mesmo sem uso.",
      ...descricoesHumanos3,
      "Escudo Divino": "O Paladino não sofre baixas até o final desta rodada.",
      "Aura Profana": "Tropas que começam o movimento na casa do Cavaleiro podem andar até duas casas, respeitando os obstáculos.",
      "Pacto da Morte": "Se o Cavaleiro estiver ferido, antes de mover qualquer peça, sacrifique uma tropa sua na mesma casa para curar 1 ferimento. Uma vez por turno.",
      "Aura Vampírica": "Antes das baixas, role um dado por acerto seu nesta etapa. Cada 1 evita uma baixa sua.",
      "Translocação": "Mova até três casas. Pode passar por inimigos e criaturas e atravessar montanhas e água, sem parar nesses terrenos.",
      "Evasão": "Role um dado por baixa atribuída ao Caçador. Com 1, ignore a baixa.",
      "Aura de Espinhos": "No fim do corpo a corpo, role um dado por baixa sofrida por seu exército nessa etapa. Cada 1 causa uma baixa ao atacante.",
      "Carapaça Espinhosa": "Para cada baixa atribuída ao herói, role um dado. Com 1, 2 ou 3, o atacante sofre uma baixa.",
      "Besouro Carniceiro": "Invoque um besouro de infantaria com força 1 e 4 dados no início de cada rodada de combate. Até 3 acompanham o herói entre batalhas. Cada um morre ao sofrer uma baixa ou se o herói morrer.",
      "Aura de Devoção": "O Paladino concede Cura. Um 1 natural no ataque evita uma baixa, no máximo uma por etapa.",
      "Sono": "Escolha uma tropa ou herói inimigo. Nesta rodada, o alvo não ataca nem usa habilidades, mas pode sofrer baixas.",
      "Hex": "Impeça uma tropa inimiga de atacar nesta rodada. Não afeta heróis.",
      "Exploração": "Antes da primeira rodada, consulte a mão do adversário.",
      "Flechas Ardentes": "A Sacerdotisa ataca com três dados até o fim da batalha. A Aura de Precisão vale para cada dado.",
      "Nova Congelante": "Escolha o campo ou um flanco. Role um dado por ficha, inclusive aliados. Cada 1 causa uma baixa. Na próxima rodada os sobreviventes atacam na fase de combate corpo a corpo.",
      "Ritual Sombrio": "Uma vez por batalha, ao pagar outra magia, sacrifique uma tropa sua na batalha para reduzir o custo em 4 manas. A baixa não pode ser evitada. O desconto não se acumula.",
      "Armadura de Gelo": "Some 1 aos dados de ataque inimigos nesta rodada.",
      "Terremoto": "Ao terminar o movimento, destrua um forte concluído ou um edifício adicional concluído de uma cidade a até duas casas, incluindo a unidade em treino. Não afeta edifícios iniciais nem o altar.",
      "Reencarnação": "Ao sofrer o ferimento fatal, pague 4 mana para recuperar toda a vida e permanecer em batalha.",
      "Visão Distante": "Após mover, espie uma criatura a até duas casas. O Vidente também pode entrar em batalha a até duas casas.",
      "Queima de Mana": "Antes da primeira rodada, o adversário escolhe e descarta uma carta da própria mão, se tiver alguma."
    };
    const etapas = { "fim-movimento": "Fim do movimento", reacao: "Ao morrer", mover: "Início do movimento", passiva: "Reação automática", inicio: "Início da batalha", permanente: "Permanente", rodada: "Início da rodada", "fim-rodada": "Fim da rodada", defesa: "Defesa", martelo: "Antes do ataque" };
    poderes.sort(porNivelDeMagia);
    const botoes = poderes.filter(p => previa || (p.nivel || 1) <= h.nivel).map(p => {
        const nivel = p.nivel || 1;
        const custo = p.nome === "Pacto da Morte" ? "1 tropa · 0 mana" : p.desconto ? "Ao pagar uma magia" : p.custo ? `<b role="img" aria-label="${p.custo} mana">${gotaMana()}${p.custo}</b>` : "Grátis";
        const texto = p.nome === area ? HABILIDADES_UNIDADE.ataqueDeArea.descricao
          : efeitos[p.nome] ?? perfilCartaCombate({ ...p, heroi: h }).texto;
        const acao = acaoMapa === "fenix" && p.fenix
          ? `data-abrir-fenix="${h.id}" aria-haspopup="dialog"` : acaoMapa === "teleporte" && p.teleporte
          ? `data-abrir-teleporte="${h.id}" aria-haspopup="dialog"` : acaoMapa === "pacto" && p.nome === "Pacto da Morte"
          ? `data-abrir-pacto="${h.id}" aria-haspopup="dialog"` : acaoMapa === "besouro" && p.besouro
          ? `data-abrir-besouro="${h.id}" aria-haspopup="dialog"` : 'aria-expanded="false"';
        return `<button type="button" data-magia-heroi aria-label="${p.nome}" title="${p.nome}" ${acao}${previa && nivel > h.nivel ? ` data-nivel-futuro="${nivel}" aria-description="Desbloqueia no nível ${nivel}"` : ""}>
          ${iconeDeMagia(p.nome) || "★"}<span>${p.nome}</span></button>
          <div class="descricao-magia" popover="manual" role="status"><strong>${p.nome}</strong><small>Nível ${nivel} · ${custo}${etapas[p.etapa] ? " · " + etapas[p.etapa] : ""}</small>${texto || ""}</div>`;
      }).join("");
    return botoes ? `<div class="magias-heroi">${botoes}</div>` : "";
  }

  atualizarCartasUnidades(cartas, jogador) {
    const presentes = new Set(this.estado.unidadesDeCombate
      .filter(unidade => !unidade.heroi && unidade.jogadorId === jogador.id)
      .map(unidade => unidade.tipo));
    const classes = Object.entries(EDIFICIOS_DA_CIDADE)
      .filter(([tipo, edificio]) => presentes.has(tipo) || this.estado[edificio.listarProntos](jogador.id).length);
    const tipos = classes.map(([tipo]) => tipo).join(" ");
    if (cartas.dataset.cartasJogador !== String(jogador.id) || cartas.dataset.tipos !== tipos) {
      cartas.replaceChildren();
      cartas.dataset.cartasJogador = jogador.id;
      cartas.dataset.tipos = tipos;
      cartas.style.setProperty("--cor-carta", jogador.cor);
    }

    const heroi = this.estado.fichasHerois?.find(h => h.jogadorId === jogador.id);
    let ficha = cartas.querySelector(".carta-heroi");
    if (heroi) {
      if (!ficha) {
        ficha = document.createElement("article");
        ficha.className = "carta-unidade carta-heroi";
        cartas.prepend(ficha);
      }
      const html = this.fichaVisualHeroi(heroi, jogador, true);
      if (ficha.conteudoHeroi !== html) {
        ficha.innerHTML = html;
        ficha.conteudoHeroi = html;
      }
    } else ficha?.remove();
    const painel = cartas.nextElementSibling;
    const efeitos = [];
    let mudou = !classes.length && painel.childElementCount > 0;
    for (const [tipo, { unidade: nome }] of classes) {
      const anterior = cartas.querySelector(`[data-classe-unidade="${tipo}"]`);
      const perfil = this.estado.perfilUnidade(tipo, jogador.id);
      const habilidade = this.habilidadeDaUnidade(perfil);
      const idEfeito = `${painel.id}-${tipo}`;
      if (habilidade) efeitos.push({ idEfeito, habilidade });
      if (Number(anterior?.dataset.nivel) === perfil.nivel) continue;

      mudou = true;
      const carta = this.cartaDeUnidade(tipo, nome, jogador, perfil, Boolean(anterior), habilidade, idEfeito);
      if (anterior) anterior.outerHTML = carta;
      else cartas.insertAdjacentHTML("beforeend", carta);
    }
    if (mudou) {
      const aberta = cartas.querySelector('[aria-expanded="true"]')?.getAttribute("aria-controls");
      painel.replaceChildren(...efeitos.map(({ idEfeito, habilidade }) => {
        const p = document.createElement("p");
        p.id = idEfeito;
        p.textContent = habilidade.nome + " — " + habilidade.descricao;
        p.setAttribute("aria-hidden", String(idEfeito !== aberta));
        return p;
      }));
    }
  }

  cartaDeUnidade(tipo, classe, jogador, perfil, evoluiu, habilidade, idEfeito) {
    const nome = this.config.nomesDasUnidades?.[jogador.faccao]?.[tipo]?.[perfil.nivel - 1] || classe;
    const nivel = this.rotuloDoNivelDaUnidade(tipo, jogador, perfil);
    return `<article class="carta-unidade${evoluiu ? " carta-evoluida" : ""}" data-classe-unidade="${tipo}" data-nivel="${perfil.nivel}">
      <div class="carta-unidade-ilustracao">
        <svg viewBox="0 0 40 40" role="img" aria-label="${nivel}"><title>${nivel}</title><use href="#${TD.iconeDaMiniatura(tipo, perfil.nivel, jogador.faccao)}"/></svg>
        <span class="carta-divisa" aria-hidden="true">${"<i></i>".repeat(Math.max(0, perfil.nivel - 1))}</span>
      </div>
      <div class="carta-unidade-dados">
        <strong class="carta-unidade-tipo" title="${classe}">${nome}</strong>
        ${this.forcaVisualDaUnidade(perfil)}
        ${habilidade ? `<button type="button" class="carta-unidade-habilidade habilidade-${habilidade.icone}"
          data-habilidade-unidade="${habilidade.icone}" aria-expanded="false" aria-controls="${idEfeito}"
          aria-label="${nome} · ${habilidade.nome}">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${habilidade.icone}"/></svg>
        </button>` : ""}
      </div>
    </article>`;
  }

  atualizarInfo() {
    this.el.miniCartaoUnidade.hidden = true;
    this.el.botaoForteMapa.hidden = true;
    if (this.operarioParaForte) {
      const operario = this.estado.operariosParaConstruirForte().find(o => o.id === this.operarioParaForte);
      if (operario) {
        this.el.painelTerritorio.hidden = true;
        this.el.botaoForteMapa.hidden = false;
        this.posicionarBotaoForteNoMapa();
        return;
      }
      this.operarioParaForte = null;
    }
    const peca = this.estado.pecaSelecionada;
    const grupo = this.estado.grupoSelecionado;
    if (grupo.length) {
      const abandonaObra = this.estado.fortes.some(forte => grupo.includes(forte.operario));
      const temRuina = grupo.some(peca => this.estado.cartasFase.enraizadas.has(peca));
      this.el.tituloInfoHex.textContent = peca.tipo ? "Grupo de combate" : "Grupo de operários";
      this.el.infoHex.innerHTML = `<p class="territorio-resumo">${grupo.length} fichas selecionadas.</p>
        ${abandonaObra ? '<p class="territorio-resumo">Mover o grupo abandona a obra do forte.</p>' : ""}
        ${temRuina ? '<p class="territorio-resumo">O grupo inclui fichas com alcance reduzido por Raiz da Ruína.</p>' : ""}
        ${!this.estado.destinosDaSelecao().length ? '<p class="territorio-resumo">Sem destinos em comum.</p>' : ""}`;
      this.el.painelTerritorio.hidden = false;
      return;
    }
    const unidade = this.estado.unidadesDeCombate.find(u => u.id === this.unidadeConsultada) ||
      [...this.estado.criaturas.values()].find(c => c.revelada && c.id === this.unidadeConsultada);
    if (unidade || peca?.tipo) {
      this.el.painelTerritorio.hidden = true;
      if (unidade) this.mostrarUnidade(unidade);
      return;
    }
    const operario = this.estado.operariosNoTabuleiro.find(o => o.id === this.unidadeConsultada);
    if (operario) {
      const jogador = this.estado.jogadores.find(j => j.id === operario.jogadorId);
      const cartao = this.el.miniCartaoUnidade;
      const icone = TD.iconeDaMiniatura("operario", null, jogador.faccao);
      cartao.style.setProperty("--cor-perfil", jogador.cor);
      cartao.innerHTML = `
        <div class="mini-unidade-identificacao">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${icone}"/></svg>
          <div><strong>Operário ${operario.numero}</strong></div>${this.brasaoDaUnidade(jogador)}
        </div>`;
      cartao.hidden = false;
      this.posicionarMiniCartaoUnidade();
    }
    const territorio = this.estado.territorioSelecionado;
    this.el.painelTerritorio.hidden = !territorio;
    if (!territorio) {
      this.el.infoHex.innerHTML = "";
      return;
    }

    const cidade = this.estado.tabuleiro.cidades.get(territorio.cidade);
    const terreno = TD.aparenciaDoTerritorio(this.estado, territorio);
    const nome = cidade?.nome || terreno.curto;
    const quantidade = this.estado.operariosEm(territorio.id).length;
    const emObra = this.estado.fortes.some(f => f.operario === peca);
    const semDestinos = !this.estado.destinosDaPeca(peca).length;

    this.el.tituloInfoHex.textContent = "Território selecionado";
    this.el.infoHex.innerHTML = `
      <div class="info-titulo">${this._amostra(terreno)}<strong>${nome}</strong></div>
      <p class="territorio-resumo">Operário ${peca.numero} selecionado · ${quantidade} no terreno</p>
      ${emObra ? '<p class="territorio-resumo">Mover este operário abandona a obra do forte.</p>' : ""}
      ${this.avisoDeRuinaNaFicha(peca)}
      ${semDestinos ? '<p class="territorio-resumo">Sem destinos válidos.</p>' : ""}`;
  }

  mostrarUnidade(unidade) {
    const cartao = this.el.miniCartaoUnidade;
    const semDestinos = this.estado.pecaSelecionada === unidade && !this.estado.destinosDaPeca(unidade).length;
    this.preencherMiniCartaoUnidade(cartao, unidade, { semDestinos });
    cartao.hidden = false;
    this.posicionarMiniCartaoUnidade();
  }

  preencherMiniCartaoUnidade(cartao, unidade, { semDestinos = false, transformada = false } = {}) {
    if (unidade.jogadorId === 0) {
      const { nome, imagem } = TD.retratoCriatura(unidade);
      cartao.style.setProperty("--cor-perfil", "#b5ca75");
      cartao.innerHTML = `<div class="perfil-criatura">
        <div class="mini-retrato-criatura">
          <img src="${imagem}" alt="" width="48" height="48">
          <b role="img" aria-label="Força ${unidade.forca}">${unidade.forca}</b>
        </div>
        <strong>${nome}</strong>
        <span><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${unidade.tipo}"/></svg>
          ${unidade.dragao ? "❤️ " + (unidade.id === "filhote" ? (unidade.ferido ? "1/2" : "2/2") : unidade.dados + "/4") : TD.Combate.nomeDaUnidade(unidade.tipo)}</span>
      </div>`;
      return;
    }
    const jogador = this.estado.jogadores.find(j => j.id === unidade.jogadorId);
    if (unidade.heroi) {
      cartao.style.setProperty("--cor-perfil", jogador.cor);
      cartao.innerHTML = this.fichaVisualHeroi(unidade, jogador);
      return;
    }
    const perfil = this.estado.perfilUnidade(unidade.tipo, jogador.id);
    const nivel = this.rotuloDoNivelDaUnidade(unidade.tipo, jogador, perfil);
    const efeito = transformada ? "Polimorfo" : unidade.armado ? "Apelo às Armas" : this.estado.cartasFase.rapidas.has(unidade) ? "Rapidez" : "";
    const icone = this.iconeDaTropa(unidade, jogador, perfil.nivel, transformada);
    const nome = this.estado.rotuloDaTropa(unidade, perfil.nivel).replace(/ nível [0-9]+$/, "");
    const tipo = { infantaria: "Corpo a corpo", distancia: "À distância", voadora: "Aérea" }[unidade.tipo];
    const divisa = perfil.nivel > 1 && !unidade.armado && !transformada && !icone.includes("-nivel-");
    cartao.style.setProperty("--cor-perfil", jogador.cor);
    cartao.innerHTML = `
      <div class="mini-unidade-identificacao">
        <div class="mini-retrato-tropa">
          <svg viewBox="0 0 40 40" role="img" aria-label="${nivel}"><title>${nivel}</title>
            <use href="#${icone}"/>${divisa ? `<use href="#divisa-retrato-${perfil.nivel}" y="-4"/>` : ""}
          </svg>
          <b role="img" aria-label="Força ${perfil.forca}">${perfil.forca}</b>
        </div>
        <div><strong>${nome}</strong>
          <small class="mini-tipo-tropa"><svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-${unidade.tipo}"/></svg>${tipo}</small>
        </div>${this.brasaoDaUnidade(jogador)}
      </div>
      ${efeito ? `<p class="mini-unidade-efeito" data-efeito-carta="${efeito}">${iconeDaCarta(efeito)} ${efeito}</p>` : ""}
      ${this.avisoDeRuinaNaFicha(unidade)}
      ${this.painelHabilidades(perfil)}
      ${semDestinos ? '<p class="territorio-resumo">Sem destinos válidos.</p>' : ""}`;
  }

  avisoDeRuinaNaFicha(peca) {
    const passos = this.estado.cartasFase.enraizadas.get(peca);
    if (!passos) return "";
    const alcancePerdido = passos === 1 ? "1 passo" : `${passos} passos`;
    return `<p class="mini-unidade-efeito" data-efeito-carta="Raiz da Ruína">${iconeDaCarta("Raiz da Ruína")} Raiz da Ruína</p>
      <p class="territorio-resumo">${this.estado.tronoGelado ? "Não pode se mover nesta fase." : "Perde " + alcancePerdido + " de alcance neste Movimento."}</p>`;
  }

  fecharMiniCartaoUnidade() {
    this.unidadeConsultada = null;
    this.el.miniCartaoUnidade.hidden = true;
  }

  posicionarMiniCartaoUnidade() {
    const { tabuleiro, miniCartaoUnidade: cartao } = this.el;
    if (cartao.hidden) return;
    const ficha = tabuleiro.querySelector(`.ficha-combate[data-unidade-id="${this.unidadeConsultada}"], .ficha-operario[data-operario-id="${this.unidadeConsultada}"]`);
    if (!ficha) {
      this.fecharMiniCartaoUnidade();
      return;
    }
    this.posicionarElementoJuntoDaFicha(cartao, ficha);
  }

  fecharBotaoForteNoMapa() {
    this.operarioParaForte = null;
    this.el.botaoForteMapa.hidden = true;
  }

  posicionarBotaoForteNoMapa() {
    const { tabuleiro, botaoForteMapa } = this.el;
    if (botaoForteMapa.hidden) return;
    const ficha = tabuleiro.querySelector(`.ficha-construtora[data-operario-id="${this.operarioParaForte}"]`);
    if (ficha) this.posicionarElementoJuntoDaFicha(botaoForteMapa, ficha);
    else this.fecharBotaoForteNoMapa();
  }

  posicionarElementoJuntoDaFicha(cartao, ficha, area = this.el.tabuleiro.parentElement) {
    const borda = area.getBoundingClientRect();
    const alvo = ficha.getBoundingClientRect();
    const margem = 6;
    const largura = cartao.offsetWidth;
    const altura = cartao.offsetHeight;
    const centro = (alvo.left + alvo.right) / 2 - borda.left;
    const esquerda = Math.max(margem, Math.min(area.clientWidth - largura - margem, centro - largura / 2));
    const acima = alvo.top - borda.top - altura - margem;
    const abaixo = alvo.bottom - borda.top + margem;
    const limite = cartao.querySelector(".perfil-heroi") && area.closest("#cartao-combate");
    const base = limite ? Math.min(innerHeight, limite.getBoundingClientRect().bottom) - borda.top : area.clientHeight;
    const topo = acima >= margem ? acima : Math.max(margem, Math.min(abaixo, base - altura - margem));
    cartao.style.left = `${esquerda + area.scrollLeft}px`;
    cartao.style.top = `${topo + area.scrollTop}px`;
    cartao.style.setProperty("--ponteiro-unidade", `${Math.max(10, Math.min(largura - 10, centro - esquerda))}px`);
    cartao.classList.toggle("abaixo-da-unidade", acima < margem);
  }

  painelHabilidades(perfil) {
    const habilidade = this.habilidadeDaUnidade(perfil);
    if (!habilidade) return "";
    const { icone, nome, descricao } = habilidade;
    return `<div class="info-habilidade habilidade-${icone}">
        <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#ic-habilidade-${icone}"/></svg>
        <div>
          <strong>${nome}</strong>
          <p>${descricao}</p>
        </div>
    </div>`;
  }
};
