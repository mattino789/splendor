import { STANDARD_GEMS } from './constants.js';

/**
 * Generates the official 90-card Splendor development deck:
 * - Tier 1: 40 cards (8 per gem color)
 * - Tier 2: 30 cards (6 per gem color)
 * - Tier 3: 20 cards (4 per gem color)
 *
 * Uses exact cyclic color symmetry across the 5 standard gems
 * (white, blue, green, red, black) matching the official distribution.
 */
export function createFullDeck() {
  const cards = [];
  let seq = 1;

  const colorAt = (baseIdx, offset) => STANDARD_GEMS[(baseIdx + offset) % 5];

  const addCard = (tier, bonus, points, costEntries, motif) => {
    const cost = {};
    for (const [gem, amount] of costEntries) {
      if (amount > 0) cost[gem] = amount;
    }
    cards.push({
      id: `c${tier}_${seq++}`,
      tier,
      bonus,
      points,
      cost,
      motif,
    });
  };

  for (let i = 0; i < 5; i++) {
    const own = colorAt(i, 0);
    const c1 = colorAt(i, 1);
    const c2 = colorAt(i, 2);
    const c3 = colorAt(i, 3);
    const c4 = colorAt(i, 4);

    // Tier 1 (8 cards per color = 40 total)
    addCard(1, own, 0, [[c1, 3]], 'mine');
    addCard(1, own, 0, [[c2, 2], [c4, 1]], 'cart');
    addCard(1, own, 0, [[c1, 2], [c4, 2]], 'ship');
    addCard(1, own, 0, [[c1, 1], [c2, 1], [c3, 1], [c4, 1]], 'caravan');
    addCard(1, own, 0, [[c1, 1], [c2, 2], [c3, 1], [c4, 1]], 'market');
    addCard(1, own, 0, [[c1, 2], [c2, 2], [c4, 1]], 'workshop');
    addCard(1, own, 0, [[own, 1], [c1, 3], [c2, 1]], 'vault');
    addCard(1, own, 1, [[c2, 4]], 'jeweler');

    // Tier 2 (6 cards per color = 30 total)
    addCard(2, own, 1, [[c2, 3], [c3, 2], [c4, 2]], 'guild');
    addCard(2, own, 1, [[own, 2], [c1, 3], [c3, 3]], 'exchange');
    addCard(2, own, 2, [[c3, 5]], 'bank');
    addCard(2, own, 2, [[c3, 5], [c4, 3]], 'harbor');
    addCard(2, own, 2, [[c1, 1], [c2, 4], [c3, 2]], 'atelier');
    addCard(2, own, 3, [[own, 6]], 'cathedral');

    // Tier 3 (4 cards per color = 20 total)
    addCard(3, own, 3, [[c1, 3], [c2, 3], [c3, 5], [c4, 3]], 'palace');
    addCard(3, own, 4, [[c4, 7]], 'crown');
    addCard(3, own, 4, [[own, 3], [c3, 3], [c4, 6]], 'citadel');
    addCard(3, own, 5, [[own, 3], [c4, 7]], 'imperial');
  }

  return cards;
}

/**
 * Generates the official 10 Renaissance Noble tiles (each worth 3 prestige points):
 * - 5 nobles requiring 4 + 4 bonuses
 * - 5 nobles requiring 3 + 3 + 3 bonuses
 */
export function createNobles() {
  return [
    {
      id: 'n1',
      namePl: 'Izabela Kastylijska',
      nameEn: 'Isabella of Castile',
      points: 3,
      requirements: { black: 4, white: 4 },
      crest: 'crown',
    },
    {
      id: 'n2',
      namePl: 'Karol V Habsburg',
      nameEn: 'Charles V',
      points: 3,
      requirements: { black: 3, red: 3, white: 3 },
      crest: 'eagle',
    },
    {
      id: 'n3',
      namePl: 'Sulejman Wspaniały',
      nameEn: 'Suleiman the Magnificent',
      points: 3,
      requirements: { blue: 4, green: 4 },
      crest: 'crescent',
    },
    {
      id: 'n4',
      namePl: 'Katarzyna Medycejska',
      nameEn: 'Catherine de’ Medici',
      points: 3,
      requirements: { green: 3, blue: 3, red: 3 },
      crest: 'fleur',
    },
    {
      id: 'n5',
      namePl: 'Henryk VIII Tudor',
      nameEn: 'Henry VIII',
      points: 3,
      requirements: { black: 4, red: 4 },
      crest: 'rose',
    },
    {
      id: 'n6',
      namePl: 'Franciszek I Walezjusz',
      nameEn: 'Francis I of France',
      points: 3,
      requirements: { black: 3, red: 3, green: 3 },
      crest: 'salamander',
    },
    {
      id: 'n7',
      namePl: 'Anna Bretońska',
      nameEn: 'Anne of Brittany',
      points: 3,
      requirements: { white: 3, blue: 3, green: 3 },
      crest: 'ermine',
    },
    {
      id: 'n8',
      namePl: 'Maria Stuart',
      nameEn: 'Mary Stuart',
      points: 3,
      requirements: { red: 4, green: 4 },
      crest: 'thistle',
    },
    {
      id: 'n9',
      namePl: 'Machiavelli',
      nameEn: 'Niccolò Machiavelli',
      points: 3,
      requirements: { blue: 4, white: 4 },
      crest: 'lion',
    },
    {
      id: 'n10',
      namePl: 'Elżbieta Habsburżanka',
      nameEn: 'Elisabeth of Austria',
      points: 3,
      requirements: { white: 3, blue: 3, black: 3 },
      crest: 'star',
    },
  ];
}

export function createSeededRng(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng = Math.random) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
