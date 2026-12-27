(() => {
  // Mantém a preferência salva pelo controle original dos dados.
  const chave = "td.som-dos-dados";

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
        for (const nome of ["cartas", "revelar-carta", "pontos-vitoria", "fim-vitoria", "fim-derrota", "ataque-distancia", "ataque-voadora", "ataque-infantaria"]) {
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
            for (const nome of ["revelar-carta", "pontos-vitoria", "fim-vitoria", "fim-derrota"]) {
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
