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
    #tocando = new Set();

    constructor(botoes) {
      if (typeof Audio !== "function") return;
      const audio = new Audio();
      if (audio.canPlayType("audio/mpeg")) {
        this.#preparo = carregar("preparando-dados.mp3");
        this.#rolagem = carregar("rolando-dados.mp3");
      }
      if (audio.canPlayType("audio/wav")) this.#selecaoNoFortalecimento = carregar("marcar-recrutamento.wav");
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
