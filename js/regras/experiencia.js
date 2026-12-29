/** Compra e revelação de cartas de experiência (Manual.pdf, pp. 3, 8–9 e 12). */
window.TD = window.TD || {};

const cartaDeVitoria = "Pontos de Vitória";
const cartasComuns = [
  [cartaDeVitoria, 3], ["Recursos", 4], ["Rapidez", 3], ["Portal de Cidade", 3]
];
const cartasExclusivas = {
  azul: ["Apelo às Armas", "Dispersar Magia", "Invisibilidade", "Polimorfo"],
  rubra: ["Devorar", "Prender", "Lanças Envenenadas", "Pilhagem"],
  elfos: ["Brasa Arcana", "Mira Certeira", "Gume Lunar", "Revigorar Floresta"],
  "mortos-vivos": ["Raiz da Ruína", "Selo Funesto", "Obra Espectral", "Teia Funesta"]
};

// Só as facções com a folha conferida substituem o baralho do Reino.
const baralhosDoTrono = {
  azul: [
    ["Recursos", 3], ["Dispersar Magia", 2], ["Fogo Interior", 2],
    ["Apelo às Armas", 2], ["Invisibilidade", 3], ["Martelos da Tempestade", 2],
    ["Defender", 3], ["Portal de Cidade", 2], ["Rapidez", 3],
    [cartaDeVitoria, 4], ["Polimorfo", 3], ["Nuvem", 1]
  ]
};

function embaralharExperiencia(cartas) {
  for (let i = cartas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }
  return cartas;
}

TD.Experiencia = {
  cartaDeVitoria,

  // Mana impressa nas cartas da expansão.
  mana(nome) {
    return ({
      "Recursos": 1, "Rapidez": 1, "Portal de Cidade": 2, [cartaDeVitoria]: 3,
      "Apelo às Armas": 2, "Dispersar Magia": 2, "Invisibilidade": 1, "Polimorfo": 1,
      "Fogo Interior": 2, "Martelos da Tempestade": 2, "Defender": 1, "Nuvem": 3,
      "Devorar": 2, "Prender": 1, "Lanças Envenenadas": 2, "Pilhagem": 2,
      "Brasa Arcana": 2, "Mira Certeira": 2, "Gume Lunar": 2, "Revigorar Floresta": 3,
      "Teia Funesta": 1
    })[nome] || 0;
  },

  pagarMana(baralho, indices, custo) {
    if (!Array.isArray(indices) || !Number.isInteger(custo) || custo < 1 ||
        new Set(indices).size !== indices.length || indices.some(i =>
          !Number.isInteger(i) || !this.mana(baralho.mao[i]))) return false;
    const total = indices.reduce((s, i) => s + this.mana(baralho.mao[i]), 0);
    if (total < custo) return false;
    for (const i of [...indices].sort((a, b) => b - a)) baralho.descarte.push(...baralho.mao.splice(i, 1));
    return true;
  },

  efeitos: {
    "Fogo Interior": "No início de uma etapa de ataque, ganhe 1 dado e tire 1 dado de um adversário em cada etapa até o fim da rodada. Só afeta quem ataca.",
    "Martelos da Tempestade": "No início da etapa aérea, cada uma das suas unidades voadoras ataca com 2 dados nesta rodada.",
    "Defender": "Após os ataques, role 1 dado por acerto recebido nesta etapa. Cada 1 ou 2 evita uma baixa.",
    "Nuvem": "No início da rodada, pule a etapa de ataques à distância para todos os participantes desta rodada.",
    "Recursos": "Em qualquer momento da sua vez, ganhe 2 de ouro ou 2 de madeira.",
    "Rapidez": "Durante seu Movimento, aumente para até 3 passos o alcance das peças de um hexágono que ainda não se moveram.",
    "Portal de Cidade": "Leve as tropas de um hexágono para sua cidade ou forte antes dos combates.",
    "Apelo às Armas": "Operários alcançados por uma tropa inimiga lutam como unidades corpo a corpo até o fim desse Movimento.",
    "Dispersar Magia": "Cancele o efeito de uma carta de batalha antes de ele acontecer.",
    "Invisibilidade": "Evite uma baixa da sua facção antes da primeira retirada da etapa.",
    "Polimorfo": "Impeça uma tropa de atacar nesta rodada. Ela ainda pode usar habilidades e sofrer baixas.",
    "Devorar": "Tire uma unidade corpo a corpo ou à distância da batalha até seu desfecho.",
    "Prender": "Permita que voadoras inimigas sofram baixas no corpo a corpo pelo resto da batalha.",
    "Lanças Envenenadas": "Role de novo os dados que errarem nesta etapa e mantenha o segundo resultado.",
    "Pilhagem": "Após uma baixa inimiga, tome até o custo da ficha em ouro e madeira do adversário.",
    "Brasa Arcana": "Reduza em 1 o valor dos seus dados na etapa de combate.",
    "Mira Certeira": "Escolha a próxima baixa inimiga entre as unidades que podem ser retiradas.",
    "Gume Lunar": "Depois do seu ataque, faça uma rolagem adicional para cada baixa que o ataque causou.",
    "Revigorar Floresta": "No início da Coleta, restaure uma floresta parcial ou totalmente exausta.",
    "Raiz da Ruína": "No início do Movimento inimigo, reduza em um passo o alcance das peças inimigas no hexágono escolhido.",
    "Selo Funesto": "Depois do ataque inimigo, role um dado por acerto. Cada resultado de 1 a 3 evita uma baixa.",
    "Obra Espectral": "Durante o Fortalecimento, inicie uma obra na cidade sem alocar um operário.",
    "Teia Funesta": "No início do corpo a corpo, permita retirar voadoras inimigas como baixas pelo resto da batalha."
  },

  sortearMaoNovamente({ mao, compra }) {
    const quantidade = mao.length;
    compra.push(...mao);
    embaralharExperiencia(compra);
    mao.splice(0, quantidade, ...compra.splice(-quantidade));
  },

  preparar(faccao, { edicao = "reino", maoExclusiva = false } = {}) {
    const exclusivas = cartasExclusivas[faccao];
    const trono = edicao === "trono" && baralhosDoTrono[faccao];
    const composicao = trono || [...cartasComuns, ...exclusivas.map(nome => [nome, 2])];
    // A mão dirigida da batalha teste retira uma cópia de cada exclusiva.
    const cartas = composicao.flatMap(([nome, quantidade]) =>
      Array(quantidade - Number(maoExclusiva && exclusivas.includes(nome))).fill(nome));
    const compra = embaralharExperiencia(cartas);
    return { mao: maoExclusiva ? [...exclusivas] : compra.splice(-3), compra, descarte: [], reveladas: [] };
  },

  comprar(baralho) {
    if (!baralho.compra.length) this._reciclarDescarte(baralho);
    const carta = baralho.compra.pop();
    if (!carta) return false;
    baralho.mao.push(carta);
    if (!baralho.compra.length) this._reciclarDescarte(baralho);
    return true;
  },

  _reciclarDescarte(baralho) {
    baralho.compra.push(...embaralharExperiencia(baralho.descarte));
    baralho.descarte.length = 0;
  },

  revelarPonto(baralho) {
    const indice = baralho.mao.indexOf(this.cartaDeVitoria);
    if (indice < 0) return false;
    baralho.reveladas.push(...baralho.mao.splice(indice, 1));
    return true;
  },

  descartar(baralho, nome) {
    const indice = baralho.mao.indexOf(nome);
    if (indice < 0) return false;
    baralho.descarte.push(...baralho.mao.splice(indice, 1));
    return true;
  }
};
