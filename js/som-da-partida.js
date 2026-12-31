(() => {
  // Mantém a preferência salva pelo controle original dos dados.
  const chave = "td.som-dos-dados";
  const familias = new Map();
  for (const [tipo, nomes] of Object.entries({
    conversao: ["Conversão do Altar"],
    cranio: ["Raio do Crânio"],
    cura: ["Cura", "Luz Sagrada", "Onda de Cura", "Ressurreição", "Reencarnação", "Tranquilidade"],
    fogo: ["Golpe Flamejante", "Imolação", "Flechas Ardentes", "Inferno", "Fênix", "Queima de Mana"],
    gelo: ["Nevasca", "Nova Congelante", "Armadura de Gelo"],
    raio: ["Corrente de Raios", "Trovoada", "Martelo da Tempestade"],
    invocacao: ["Elemental de Água", "Besouro Carniceiro", "Imagem Espelhada", "Espírito Feral",
      "Totem da Serpente", "Força da Natureza", "Animar Mortos", "Vingança"],
    sombra: ["Ritual Sombrio", "Sono", "Hex", "Espiral da Morte", "Morte e Decomposição",
      "Golpe Sombrio", "Enxame de Carniça", "Enxame de Gafanhotos", "Selo Funesto"]
  })) for (const nome of nomes) familias.set(nome, tipo);

  function carregar(arquivo) {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = `assets/sons/${arquivo}`;
    return audio;
  }

  TD.SomDaPartida = class {
    #ativo = true;
    #preparo;
    #rolagem;
    #selecaoNoFortalecimento;
    #efeitos = new Map();
    #tocando = new Set();
    #contexto;
    #sonsPreparados = new Map();

    constructor(botoes) {
      if (typeof Audio !== "function") return;
      const audio = new Audio();
      if (audio.canPlayType("audio/mpeg")) {
        this.#preparo = carregar("preparando-dados.mp3");
        this.#rolagem = carregar("rolando-dados.mp3");
      }
      if (audio.canPlayType("audio/wav")) {
        this.#selecaoNoFortalecimento = carregar("marcar-recrutamento.wav");
        for (const nome of ["cartas", "revelar-carta", "madeira", "pontos-vitoria", "fim-vitoria", "fim-derrota", "ataque-distancia", "ataque-voadora", "ataque-infantaria"]) {
          this.#efeitos.set(nome, carregar(`${nome}.wav`));
        }
      }
      if (!this.#rolagem && !this.#selecaoNoFortalecimento) return;
      try {
        this.#ativo = localStorage.getItem(chave) !== "desligado";
      } catch {
        // A preferência continua disponível nesta página quando o armazenamento está bloqueado.
      }
      const atualizar = () => {
        for (const botao of botoes) {
          botao.hidden = false;
          botao.setAttribute("aria-pressed", this.#ativo);
          botao.title = this.#ativo ? "Silenciar sons da partida" : "Ativar sons da partida";
        }
      };
      // A conquista pode vir depois do combate, fora do gesto que iniciou a ação.
      const Contexto = window.AudioContext || window.webkitAudioContext;
      const vitoria = this.#efeitos.get("pontos-vitoria");
      if (Contexto) {
        const preparar = () => {
          if (!this.#ativo) return;
          try {
            this.#contexto ??= new Contexto();
            if (this.#contexto.state !== "running") this.#contexto.resume().catch(() => {});
            if (!vitoria || location.protocol === "file:") return;
            for (const nome of ["revelar-carta", "madeira", "pontos-vitoria", "fim-vitoria", "fim-derrota"]) {
              if (this.#sonsPreparados.has(nome)) continue;
              this.#sonsPreparados.set(nome, fetch(this.#efeitos.get(nome).src)
                .then(resposta => resposta.arrayBuffer())
                .then(dados => this.#contexto.decodeAudioData(dados))
                .catch(() => null));
            }
          } catch { /* Mantém a reprodução pelo elemento de áudio. */ }
        };
        document.addEventListener("click", preparar, true);
        document.addEventListener("touchend", preparar, { passive: true });
      }
      for (const botao of botoes) {
        botao.addEventListener("click", () => {
          this.#ativo = !this.#ativo;
          if (!this.#ativo) {
            for (const audio of this.#tocando) audio.pause();
            this.#tocando.clear();
          }
          atualizar();
          try {
            localStorage.setItem(chave, this.#ativo ? "ligado" : "desligado");
          } catch {
            // O controle continua utilizável sem armazenamento.
          }
        });
      }
      atualizar();
    }

    rolar(comPreparo = false) {
      this.#tocar(this.#rolagem, 1);
      if (comPreparo) this.#tocar(this.#preparo, .5);
    }

    coletar(recurso) {
      const ctx = this.#contexto;
      if (!this.#ativo || document.hidden || ctx?.state !== "running") return;
      const ouro = recurso === "ouro";
      // Duas moedas tilintando ou dois golpes secos em madeira.
      for (const [i, hz] of (ouro ? [1318, 1760] : [340, 255]).entries()) {
        const inicio = ctx.currentTime + i * .075;
        const fim = inicio + (ouro ? .18 : .09);
        const nota = ctx.createOscillator();
        const volume = ctx.createGain();
        nota.type = ouro ? "sine" : "triangle";
        nota.frequency.setValueAtTime(hz, inicio);
        if (!ouro) nota.frequency.exponentialRampToValueAtTime(hz * .55, inicio + .035);
        volume.gain.setValueAtTime(0, inicio);
        volume.gain.linearRampToValueAtTime(ouro ? .08 : .21, inicio + .003);
        volume.gain.exponentialRampToValueAtTime(.0001, fim);
        nota.connect(volume).connect(ctx.destination);
        nota.start(inicio);
        nota.stop(fim);
      }
    }

    magia(nome) {
      const tipo = familias.get(nome);
      const ctx = this.#contexto;
      if (!tipo || ctx?.state !== "running") return this.efeito("revelar-carta");
      if (!this.#ativo || document.hidden) return;
      const agora = ctx.currentTime;
      const pulso = (onda, hz, final, atraso, duracao, nivel) => {
        const inicio = agora + atraso, fim = inicio + duracao;
        const fonte = ctx.createOscillator(), volume = ctx.createGain();
        fonte.type = onda;
        fonte.frequency.setValueAtTime(hz, inicio);
        fonte.frequency.exponentialRampToValueAtTime(final, fim);
        volume.gain.setValueAtTime(0, inicio);
        volume.gain.linearRampToValueAtTime(nivel, inicio + Math.min(.025, duracao * .08));
        volume.gain.exponentialRampToValueAtTime(.0001, fim);
        fonte.connect(volume).connect(ctx.destination);
        const controle = { pause: () => fonte.stop() };
        this.#tocando.add(controle);
        fonte.onended = () => this.#tocando.delete(controle);
        fonte.start(inicio);
        fonte.stop(fim);
      };
      switch (tipo) {
        case "cranio":
          for (let i = 0; i < 6; i++) pulso("sawtooth", 1180 + i * 151, 85, .12 + i * .037, .09, .032);
          pulso("triangle", 174, 38, .32, .72, .19);
          pulso("sine", 96, 44, .39, .78, .14);
          break;
        case "conversao":
          pulso("triangle", 110, 610, 0, .78, .14);
          pulso("sine", 310, 930, .11, .82, .105);
          pulso("sine", 1280, 880, .4, .62, .075);
          break;
        case "cura":
          pulso("sine", 540, 880, 0, .64, .09);
          pulso("sine", 1120, 1340, .11, .66, .045);
          break;
        case "gelo":
          [1840, 2710, 2250, 3260].forEach((hz, i) => pulso("sine", hz, hz * .94, i * .046, .34, .035));
          break;
        case "raio":
          for (let i = 0; i < 4; i++) pulso("sawtooth", 1480 - i * 250, 65, i * .052, .095, .045);
          pulso("triangle", 155, 42, .14, .35, .13);
          break;
        case "fogo":
          pulso("triangle", 210, 46, 0, .62, .14);
          for (let i = 0; i < 8; i++) pulso("sawtooth", 260 + i * 83, 70, i * .037, .12, .022);
          break;
        case "invocacao":
          pulso("triangle", 92, 560, 0, .7, .14);
          pulso("sine", 180, 720, .12, .58, .08);
          break;
        case "sombra":
          pulso("triangle", 248, 49, 0, .82, .105);
          pulso("triangle", 257, 68, .035, .76, .09);
          break;
      }
    }

    efeito(nome) {
      const preparado = this.#sonsPreparados.get(nome);
      if (preparado && this.#ativo && !document.hidden && this.#contexto?.state === "running") {
        preparado.then(som => {
          if (!this.#ativo || document.hidden) return;
          if (!som || this.#contexto.state !== "running") {
            this.#tocar(this.#efeitos.get(nome), .55);
            return;
          }
          const fonte = this.#contexto.createBufferSource();
          const ganho = this.#contexto.createGain();
          fonte.buffer = som;
          ganho.gain.value = .55;
          fonte.connect(ganho).connect(this.#contexto.destination);
          const controle = { pause: () => fonte.stop() };
          this.#tocando.add(controle);
          fonte.onended = () => this.#tocando.delete(controle);
          fonte.start();
        });
        return;
      }
      this.#tocar(this.#efeitos.get(nome), nome === "pontos-vitoria" || nome.startsWith("fim-") ? .55 : .35);
    }

    async raizes() {
      if (!this.#ativo || document.hidden) return;
      const ctx = this.#contexto;
      const madeira = await this.#sonsPreparados.get("madeira");
      if (!this.#ativo || document.hidden) return;
      if (!madeira || ctx?.state !== "running") return this.efeito("madeira");
      // Os estalos acompanham o crescimento das raízes durante 1,3 s.
      const inicio = ctx.currentTime;
      for (const [atraso, velocidade, volume] of [
        [0, .39, .23], [.14, .74, .12], [.29, .51, .16], [.55, .83, .12], [.67, .56, .19]
      ]) {
        const fonte = ctx.createBufferSource(), ganho = ctx.createGain();
        fonte.buffer = madeira;
        fonte.playbackRate.value = velocidade;
        ganho.gain.value = volume;
        fonte.connect(ganho).connect(ctx.destination);
        const controle = { pause: () => fonte.stop() };
        this.#tocando.add(controle);
        fonte.onended = () => this.#tocando.delete(controle);
        fonte.start(inicio + atraso);
      }
    }

    serrarMadeira() {
      const ctx = this.#contexto;
      if (!this.#ativo || document.hidden || !ctx || ctx.state === "closed") return;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      // A velocidade dos dentes cresce no meio de cada passada e cai na inversão.
      const taxa = ctx.sampleRate;
      const amostra = ctx.createBuffer(1, Math.ceil(taxa * .94), taxa);
      const onda = amostra.getChannelData(0);
      let fase = 0, anterior = 0, corpo = 0, semente = 181;
      for (let i = 0; i < onda.length; i++) {
        const tempo = i / taxa;
        const volta = tempo >= .49;
        const progresso = (tempo - (volta ? .49 : 0)) / (volta ? .43 : .46);
        if (progresso >= 1) continue;
        const velocidade = Math.sin(Math.PI * progresso);
        fase += (65 + velocidade * (volta ? 148 : 195)) / taxa;
        semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
        const ruido = semente / 2147483648 - 1;
        const dentes = Math.exp(-6 * (fase % 1));
        corpo += (ruido - corpo) * (1 - Math.exp(-9500 / taxa));
        anterior += (corpo - anterior) * (1 - Math.exp(-2500 / taxa));
        onda[i] = Math.sqrt(velocidade) * (volta ? .82 : 1) *
          ((corpo - anterior) * (.65 + dentes) + .13 * (dentes - .166));
      }
      const fonte = ctx.createBufferSource();
      fonte.buffer = amostra;
      fonte.connect(ctx.destination);
      const controle = { pause: () => fonte.stop() };
      this.#tocando.add(controle);
      fonte.onended = () => this.#tocando.delete(controle);
      fonte.start();
    }

    marcarOpcaoDeFortalecimento() {
      this.#tocar(this.#selecaoNoFortalecimento, .55);
    }

    #tocar(amostra, volume) {
      if (!this.#ativo || document.hidden || !amostra) return;
      const audio = amostra.cloneNode();
      audio.volume = volume;
      this.#tocando.add(audio);
      const liberar = () => this.#tocando.delete(audio);
      audio.addEventListener("ended", liberar, { once: true });
      audio.addEventListener("error", liberar, { once: true });
      audio.play().catch(liberar);
    }
  };
})();
