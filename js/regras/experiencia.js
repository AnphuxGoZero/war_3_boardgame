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
  "mortos-vivos": [
    ["Recursos", 3], ["Teia Funesta", 3], ["Portal de Cidade", 2], ["Frenesi Profano", 2],
    ["Possessão", 1], ["Nuvem de Doença", 3], ["Escudo Antimagia", 2], ["Maldição", 2],
    [cartaDeVitoria, 4], ["Rapidez", 3], ["Sopro Congelante", 2], ["Raiz da Ruína", 3]
  ],
  elfos: [
    ["Gume Lunar", 2], ["Sentinela", 3], ["Rapidez", 3], ["Rugido", 3],
    [cartaDeVitoria, 4], ["Recursos", 3], ["Portal de Cidade", 2], ["Ciclone", 3],
    ["Mira Certeira", 2], ["Revigorar Floresta", 1], ["Brasa Arcana", 2], ["Abolir Magia", 2]
  ],
  rubra: [
    ["Lanças Envenenadas", 2], ["Pilhagem", 2], ["Escudo Elétrico", 3],
    ["Tambores de Guerra", 3], ["Força Berserker", 1], ["Prender", 3],
    ["Expurgar", 2], ["Recursos", 3], [cartaDeVitoria, 4],
    ["Devorar", 2], ["Portal de Cidade", 2], ["Rapidez", 3]
  ],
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
      "Escudo Elétrico": 1, "Tambores de Guerra": 1, "Força Berserker": 3, "Expurgar": 2,
      "Devorar": 2, "Prender": 1, "Lanças Envenenadas": 2, "Pilhagem": 2,
      "Sentinela": 1, "Rugido": 1, "Ciclone": 1, "Abolir Magia": 2,
      "Brasa Arcana": 2, "Mira Certeira": 2, "Gume Lunar": 2, "Revigorar Floresta": 3,
      "Frenesi Profano": 2, "Possessão": 3, "Nuvem de Doença": 1, "Escudo Antimagia": 2,
      "Maldição": 2, "Sopro Congelante": 2, "Raiz da Ruína": 1, "Teia Funesta": 1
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
    "Escudo Elétrico": "No fim da rodada, escolha uma unidade sua. Role um dado por inimigo no mesmo hexágono. Cada 1 causa uma baixa na unidade correspondente.",
    "Tambores de Guerra": "No início da rodada, conceda ataque de área às suas unidades até o fim da rodada.",
    "Força Berserker": "No início do corpo a corpo, suas unidades corpo a corpo atacam com dois dados. Sofra duas baixas extras ao final da etapa.",
    "Expurgar": "Cancele uma carta de batalha ou habilidade de herói antes que seu efeito seja resolvido.",
    "Devorar": "Tire uma unidade corpo a corpo ou à distância da batalha até seu desfecho.",
    "Prender": "Voadoras inimigas podem sofrer baixas no corpo a corpo pelo resto da batalha. No Trono Gelado, também perdem o ataque aéreo desta rodada.",
    "Lanças Envenenadas": "Role de novo os dados que errarem nesta etapa e mantenha o segundo resultado.",
    "Pilhagem": "Após uma baixa inimiga, tome até o custo da ficha em ouro e madeira do adversário.",
    "Sentinela": "No início do seu Movimento, escolha um adversário para consultar em segredo a mão dele.",
    "Rugido": "No início da rodada, suas unidades ganham ataque de área até o fim da rodada.",
    "Ciclone": "No início da rodada, escolha uma unidade que não seja herói. Ela não pode atacar nem sofrer baixas nesta rodada, mas mantém as habilidades.",
    "Abolir Magia": "Cancele uma carta de batalha ou habilidade de herói antes da resolução do efeito.",
    "Brasa Arcana": "Reduza em 1 o valor dos seus dados na etapa de combate.",
    "Mira Certeira": "Escolha a próxima baixa inimiga entre as unidades que podem ser retiradas.",
    "Gume Lunar": "Depois do seu ataque, faça uma rolagem adicional para cada baixa que o ataque causou.",
    "Revigorar Floresta": "No início da Coleta, restaure uma floresta parcial ou totalmente exausta.",
    "Frenesi Profano": "No início da etapa à distância, suas unidades à distância atacam com dois dados. Sofra uma baixa adicional no fim da etapa.",
    "Possessão": "No início da rodada, elimine uma unidade inimiga que não seja herói. Se houver uma unidade do mesmo tipo na sua reserva, coloque-a no local.",
    "Nuvem de Doença": "No fim da batalha, role um dado por unidade inimiga participante. Cada 1 causa uma baixa na unidade correspondente.",
    "Escudo Antimagia": "Cancele uma carta de batalha ou habilidade de herói antes da resolução do efeito.",
    "Maldição": "Após os ataques, role um dado por acerto recebido. Cada 1 ou 2 evita uma baixa.",
    "Sopro Congelante": "No início da Compra de um adversário, faça-o pular essa fase.",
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
    const trono = edicao === "trono" && baralhosDoTrono[faccao];
    const exclusivas = trono && faccao === "mortos-vivos"
      ? ["Raiz da Ruína", "Maldição", "Escudo Antimagia", "Teia Funesta"] : cartasExclusivas[faccao];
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
