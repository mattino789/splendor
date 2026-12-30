import {
  STANDARD_GEMS,
  ALL_GEMS,
  GEM_SUPPLY_BY_PLAYERS,
  GOLD_SUPPLY,
  MAX_TOKENS,
  MAX_RESERVED,
  TARGET_POINTS,
  VISIBLE_PER_TIER,
  PLAYER_COLORS,
  AI_PERSONAS,
} from './constants.js';
import { createFullDeck, createNobles, createSeededRng, shuffle } from './cards.js';

export function emptyGemMap(includeGold = true) {
  const map = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
  if (includeGold) map.gold = 0;
  return map;
}

export function getTotalTokens(tokens) {
  let sum = 0;
  for (const gem of ALL_GEMS) {
    sum += tokens[gem] || 0;
  }
  return sum;
}

export function getPlayerBonuses(player) {
  const bonuses = emptyGemMap(false);
  for (const card of player.cards) {
    bonuses[card.bonus] += 1;
  }
  return bonuses;
}

export function getPlayerPoints(player) {
  let pts = 0;
  for (const card of player.cards) pts += card.points;
  for (const noble of player.nobles) pts += noble.points;
  return pts;
}

/**
 * Calculates exact gem tokens and minimum gold tokens needed for `player` to buy `card`.
 */
export function getEffectiveCost(player, card) {
  const bonuses = getPlayerBonuses(player);
  const payment = emptyGemMap(true);
  let goldNeeded = 0;

  for (const gem of STANDARD_GEMS) {
    const raw = card.cost[gem] || 0;
    const afterDiscount = Math.max(0, raw - bonuses[gem]);
    const payGem = Math.min(afterDiscount, player.tokens[gem]);
    payment[gem] = payGem;
    goldNeeded += afterDiscount - payGem;
  }

  const canAfford = goldNeeded <= player.tokens.gold;
  payment.gold = canAfford ? goldNeeded : player.tokens.gold;
  const missing = Math.max(0, goldNeeded - player.tokens.gold);

  return { payment, goldNeeded, missing, canAfford };
}

export function createGame({
  playerCount = 2,
  difficulty = 'medium',
  humanName = 'Ty',
  allAI = false,
  seed = null,
} = {}) {
  const count = Math.min(4, Math.max(2, Number(playerCount) || 2));
  const rng = seed != null ? createSeededRng(seed) : Math.random;

  const fullDeck = createFullDeck();
  const decks = {
    1: shuffle(fullDeck.filter((c) => c.tier === 1), rng),
    2: shuffle(fullDeck.filter((c) => c.tier === 2), rng),
    3: shuffle(fullDeck.filter((c) => c.tier === 3), rng),
  };

  const board = { 1: [], 2: [], 3: [] };
  for (const tier of [1, 2, 3]) {
    for (let i = 0; i < VISIBLE_PER_TIER; i++) {
      board[tier].push(decks[tier].pop() || null);
    }
  }

  const nobles = shuffle(createNobles(), rng).slice(0, count + 1);

  const gemPerColor = GEM_SUPPLY_BY_PLAYERS[count];
  const bank = {
    white: gemPerColor,
    blue: gemPerColor,
    green: gemPerColor,
    red: gemPerColor,
    black: gemPerColor,
    gold: GOLD_SUPPLY,
  };

  const players = [];
  for (let i = 0; i < count; i++) {
    const isAI = allAI || i > 0;
    const persona = AI_PERSONAS[(i - (allAI ? 0 : 1) + AI_PERSONAS.length) % AI_PERSONAS.length];
    players.push({
      id: i,
      name: isAI ? (allAI ? `AI ${i + 1} (${persona.name})` : persona.name) : humanName,
      isAI,
      difficulty,
      color: PLAYER_COLORS[i],
      tokens: emptyGemMap(true),
      cards: [],
      reserved: [],
      nobles: [],
      points: 0,
    });
  }

  return {
    players,
    bank,
    decks,
    board,
    nobles,
    currentPlayer: 0,
    round: 1,
    turnNumber: 1,
    phase: 'action', // 'action' | 'discard' | 'noble' | 'gameover'
    pendingNobles: [],
    finalRound: false,
    finalRoundTriggeredBy: null,
    winners: [],
    log: [],
    lastAction: null,
  };
}

function pushLog(state, entry) {
  state.log.unshift({
    round: state.round,
    turn: state.turnNumber,
    ...entry,
  });
  if (state.log.length > 80) state.log.length = 80;
}

export function getQualifyingNobles(state, player) {
  const bonuses = getPlayerBonuses(player);
  return state.nobles.filter((noble) =>
    STANDARD_GEMS.every((gem) => bonuses[gem] >= (noble.requirements[gem] || 0))
  );
}

export function computeWinners(state) {
  let maxPts = -1;
  for (const p of state.players) {
    if (p.points > maxPts) maxPts = p.points;
  }
  const topByPts = state.players.filter((p) => p.points === maxPts);
  let minCards = Infinity;
  for (const p of topByPts) {
    if (p.cards.length < minCards) minCards = p.cards.length;
  }
  return topByPts.filter((p) => p.cards.length === minCards).map((p) => p.id);
}

function finishTurnAfterAction(state) {
  const player = state.players[state.currentPlayer];

  // 1. Check 10-token limit first
  if (getTotalTokens(player.tokens) > MAX_TOKENS) {
    state.phase = 'discard';
    return;
  }

  resolveNoblesAndAdvance(state);
}

function resolveNoblesAndAdvance(state) {
  const player = state.players[state.currentPlayer];
  const qualifying = getQualifyingNobles(state, player);

  if (qualifying.length === 1) {
    grantNoble(state, player, qualifying[0].id);
  } else if (qualifying.length > 1) {
    state.phase = 'noble';
    state.pendingNobles = qualifying.map((n) => n.id);
    return;
  }

  advanceTurn(state);
}

function grantNoble(state, player, nobleId) {
  const idx = state.nobles.findIndex((n) => n.id === nobleId);
  if (idx === -1) return null;
  const [noble] = state.nobles.splice(idx, 1);
  player.nobles.push(noble);
  player.points = getPlayerPoints(player);
  pushLog(state, {
    type: 'noble',
    playerId: player.id,
    playerName: player.name,
    nobleId: noble.id,
    nobleNamePl: noble.namePl,
    nobleNameEn: noble.nameEn,
  });
  return noble;
}

function advanceTurn(state) {
  const player = state.players[state.currentPlayer];
  player.points = getPlayerPoints(player);

  if (!state.finalRound && player.points >= TARGET_POINTS) {
    state.finalRound = true;
    state.finalRoundTriggeredBy = player.id;
    pushLog(state, {
      type: 'final_round',
      playerId: player.id,
      playerName: player.name,
      points: player.points,
    });
  }

  const isLastInRound = state.currentPlayer === state.players.length - 1;
  if (state.finalRound && isLastInRound) {
    state.phase = 'gameover';
    state.winners = computeWinners(state);
    return;
  }

  state.currentPlayer = (state.currentPlayer + 1) % state.players.length;
  if (state.currentPlayer === 0) {
    state.round += 1;
  }
  state.turnNumber += 1;
  state.phase = 'action';
  state.pendingNobles = [];
}

/**
 * Validates taking gems:
 * - Either 2 of the same standard color (requires >= 4 in bank)
 * - Or up to 3 distinct standard colors (must be 3 if >= 3 colors exist in bank;
 *   if fewer than 3 colors have stock > 0, player may take all available distinct colors)
 */
export function validateTakeGems(state, colors) {
  if (state.phase !== 'action') {
    return { ok: false, error: 'Wrong phase for taking gems.' };
  }
  if (!Array.isArray(colors) || colors.length === 0 || colors.length > 3) {
    return { ok: false, error: 'Must select between 1 and 3 gem tokens.' };
  }
  for (const c of colors) {
    if (!STANDARD_GEMS.includes(c)) {
      return { ok: false, error: `Invalid gem color: ${c}` };
    }
  }

  // Case A: 2 of the same color
  if (colors.length === 2 && colors[0] === colors[1]) {
    const color = colors[0];
    if (state.bank[color] < 4) {
      return { ok: false, error: 'Need at least 4 tokens in bank to take 2 of the same color.' };
    }
    return { ok: true, mode: 'two_same' };
  }

  // Case B: Distinct colors
  const unique = new Set(colors);
  if (unique.size !== colors.length) {
    return { ok: false, error: 'Cannot mix duplicate and distinct gem selections.' };
  }
  for (const c of unique) {
    if (state.bank[c] < 1) {
      return { ok: false, error: `No ${c} tokens left in bank.` };
    }
  }
  const availableColorsCount = STANDARD_GEMS.filter((g) => state.bank[g] > 0).length;
  const requiredCount = Math.min(3, availableColorsCount);
  if (unique.size < requiredCount) {
    return { ok: false, error: `Must select ${requiredCount} distinct gem colors.` };
  }

  return { ok: true, mode: 'distinct' };
}

export function takeGems(state, colors) {
  const check = validateTakeGems(state, colors);
  if (!check.ok) return check;

  const player = state.players[state.currentPlayer];
  const taken = {};
  for (const c of colors) {
    state.bank[c] -= 1;
    player.tokens[c] += 1;
    taken[c] = (taken[c] || 0) + 1;
  }

  state.lastAction = { type: 'take', playerId: player.id, gems: taken };
  pushLog(state, {
    type: 'take',
    playerId: player.id,
    playerName: player.name,
    gems: taken,
  });

  finishTurnAfterAction(state);
  return { ok: true };
}

export function canReserveCard(state, player, { tier, index = null, blind = false } = {}) {
  if (state.phase !== 'action') return { ok: false, error: 'Wrong phase.' };
  if (player.reserved.length >= MAX_RESERVED) {
    return { ok: false, error: 'Maximum of 3 reserved cards reached.' };
  }
  if (![1, 2, 3].includes(tier)) return { ok: false, error: 'Invalid tier.' };
  if (blind) {
    if (state.decks[tier].length === 0) return { ok: false, error: 'Deck is empty.' };
    return { ok: true };
  }
  if (index == null || index < 0 || index >= VISIBLE_PER_TIER || !state.board[tier][index]) {
    return { ok: false, error: 'No card at that board slot.' };
  }
  return { ok: true };
}

export function reserveCard(state, { tier, index = null, blind = false }) {
  const player = state.players[state.currentPlayer];
  const check = canReserveCard(state, player, { tier, index, blind });
  if (!check.ok) return check;

  let card;
  if (blind) {
    card = state.decks[tier].pop();
  } else {
    card = state.board[tier][index];
    state.board[tier][index] = state.decks[tier].pop() || null;
  }

  player.reserved.push({ ...card, reservedBlind: Boolean(blind) });

  let gotGold = false;
  if (state.bank.gold > 0) {
    state.bank.gold -= 1;
    player.tokens.gold += 1;
    gotGold = true;
  }

  state.lastAction = { type: 'reserve', playerId: player.id, tier, blind: Boolean(blind), gotGold, cardId: card.id };
  pushLog(state, {
    type: 'reserve',
    playerId: player.id,
    playerName: player.name,
    tier,
    blind: Boolean(blind),
    gotGold,
  });

  finishTurnAfterAction(state);
  return { ok: true, card, gotGold };
}

export function canBuyCard(state, player, { from, tier, index, cardId } = {}) {
  if (state.phase !== 'action') return { ok: false, error: 'Wrong phase.' };

  let card = null;
  if (from === 'board') {
    if (![1, 2, 3].includes(tier) || index == null || index < 0 || index >= VISIBLE_PER_TIER) {
      return { ok: false, error: 'Invalid board coordinates.' };
    }
    card = state.board[tier][index];
  } else if (from === 'reserved') {
    card = player.reserved.find((c) => c.id === cardId) || null;
  } else {
    return { ok: false, error: 'Invalid purchase source.' };
  }

  if (!card) return { ok: false, error: 'Card not found.' };
  const costInfo = getEffectiveCost(player, card);
  if (!costInfo.canAfford) return { ok: false, error: 'Not enough gems to purchase this card.' };

  return { ok: true, card, costInfo };
}

export function buyCard(state, { from, tier, index, cardId }) {
  const player = state.players[state.currentPlayer];
  const check = canBuyCard(state, player, { from, tier, index, cardId });
  if (!check.ok) return check;

  const { card, costInfo } = check;
  for (const gem of ALL_GEMS) {
    const pay = costInfo.payment[gem] || 0;
    if (pay > 0) {
      player.tokens[gem] -= pay;
      state.bank[gem] += pay;
    }
  }

  if (from === 'board') {
    state.board[tier][index] = state.decks[tier].pop() || null;
  } else {
    const idx = player.reserved.findIndex((c) => c.id === card.id);
    if (idx !== -1) player.reserved.splice(idx, 1);
  }

  const purchased = {
    id: card.id,
    tier: card.tier,
    bonus: card.bonus,
    points: card.points,
    cost: card.cost,
    motif: card.motif,
  };
  player.cards.push(purchased);
  player.points = getPlayerPoints(player);

  state.lastAction = {
    type: 'buy',
    playerId: player.id,
    cardId: card.id,
    bonus: card.bonus,
    points: card.points,
    fromReserved: from === 'reserved',
  };
  pushLog(state, {
    type: 'buy',
    playerId: player.id,
    playerName: player.name,
    bonus: card.bonus,
    points: card.points,
    fromReserved: from === 'reserved',
  });

  resolveNoblesAndAdvance(state);
  return { ok: true, card: purchased };
}

export function discardTokens(state, toDiscard) {
  if (state.phase !== 'discard') {
    return { ok: false, error: 'Not in discard phase.' };
  }
  const player = state.players[state.currentPlayer];
  const currentTotal = getTotalTokens(player.tokens);
  const needed = currentTotal - MAX_TOKENS;

  let discardTotal = 0;
  for (const gem of ALL_GEMS) {
    const qty = toDiscard[gem] || 0;
    if (qty < 0 || !Number.isInteger(qty) || qty > player.tokens[gem]) {
      return { ok: false, error: `Invalid discard count for ${gem}.` };
    }
    discardTotal += qty;
  }

  if (discardTotal !== needed) {
    return { ok: false, error: `Must discard exactly ${needed} token(s).` };
  }

  const discarded = {};
  for (const gem of ALL_GEMS) {
    const qty = toDiscard[gem] || 0;
    if (qty > 0) {
      player.tokens[gem] -= qty;
      state.bank[gem] += qty;
      discarded[gem] = qty;
    }
  }

  pushLog(state, {
    type: 'discard',
    playerId: player.id,
    playerName: player.name,
    gems: discarded,
  });

  resolveNoblesAndAdvance(state);
  return { ok: true };
}

export function chooseNoble(state, nobleId) {
  if (state.phase !== 'noble') {
    return { ok: false, error: 'Not in noble selection phase.' };
  }
  if (!state.pendingNobles.includes(nobleId)) {
    return { ok: false, error: 'Selected noble is not available to claim.' };
  }
  const player = state.players[state.currentPlayer];
  grantNoble(state, player, nobleId);
  advanceTurn(state);
  return { ok: true };
}

/**
 * Enumerates all legal actions for the active player in the current phase.
 */
export function getLegalActions(state) {
  if (state.phase === 'gameover') return [];
  const player = state.players[state.currentPlayer];

  if (state.phase === 'noble') {
    return state.pendingNobles.map((nobleId) => ({ type: 'noble', nobleId }));
  }

  if (state.phase === 'discard') {
    const excess = getTotalTokens(player.tokens) - MAX_TOKENS;
    return [{ type: 'discard', excess }];
  }

  const actions = [];

  // 1. Buy board cards
  for (const tier of [1, 2, 3]) {
    for (let index = 0; index < VISIBLE_PER_TIER; index++) {
      const card = state.board[tier][index];
      if (card && getEffectiveCost(player, card).canAfford) {
        actions.push({ type: 'buy', from: 'board', tier, index, card });
      }
    }
  }

  // 2. Buy reserved cards
  for (const card of player.reserved) {
    if (getEffectiveCost(player, card).canAfford) {
      actions.push({ type: 'buy', from: 'reserved', cardId: card.id, card });
    }
  }

  // 3. Take 2 of the same gem
  for (const gem of STANDARD_GEMS) {
    if (state.bank[gem] >= 4) {
      actions.push({ type: 'take', colors: [gem, gem] });
    }
  }

  // 4. Take 3 distinct gems (or fewer if bank has < 3 colors available)
  const avail = STANDARD_GEMS.filter((g) => state.bank[g] > 0);
  if (avail.length >= 3) {
    for (let a = 0; a < avail.length; a++) {
      for (let b = a + 1; b < avail.length; b++) {
        for (let c = b + 1; c < avail.length; c++) {
          actions.push({ type: 'take', colors: [avail[a], avail[b], avail[c]] });
        }
      }
    }
  } else if (avail.length > 0) {
    actions.push({ type: 'take', colors: avail.slice() });
  }

  // 5. Reserve cards
  if (player.reserved.length < MAX_RESERVED) {
    for (const tier of [1, 2, 3]) {
      for (let index = 0; index < VISIBLE_PER_TIER; index++) {
        const card = state.board[tier][index];
        if (card) {
          actions.push({ type: 'reserve', tier, index, blind: false, card });
        }
      }
      if (state.decks[tier].length > 0) {
        actions.push({ type: 'reserve', tier, blind: true });
      }
    }
  }

  return actions;
}

export function applyAction(state, action) {
  if (!action) return { ok: false, error: 'Missing action.' };
  switch (action.type) {
    case 'take':
      return takeGems(state, action.colors);
    case 'buy':
      return buyCard(state, action);
    case 'reserve':
      return reserveCard(state, action);
    case 'discard':
      return discardTokens(state, action.toDiscard);
    case 'noble':
      return chooseNoble(state, action.nobleId);
    default:
      return { ok: false, error: `Unknown action type: ${action.type}` };
  }
}
