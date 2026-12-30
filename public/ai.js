import { STANDARD_GEMS, ALL_GEMS, MAX_TOKENS, TARGET_POINTS, VISIBLE_PER_TIER } from './constants.js';
import {
  emptyGemMap,
  getEffectiveCost,
  getLegalActions,
  getPlayerBonuses,
  getTotalTokens,
} from './engine.js';

function getBoardCards(state) {
  const cards = [];
  for (const tier of [1, 2, 3]) {
    for (let index = 0; index < VISIBLE_PER_TIER; index++) {
      const card = state.board[tier][index];
      if (card) cards.push({ card, tier, index, from: 'board' });
    }
  }
  return cards;
}

/**
 * Computes how much each gem color helps toward remaining nobles on the board.
 */
function getNobleDemand(state, bonuses) {
  const demand = emptyGemMap(false);
  for (const noble of state.nobles) {
    let totalMissing = 0;
    for (const gem of STANDARD_GEMS) {
      const req = noble.requirements[gem] || 0;
      totalMissing += Math.max(0, req - bonuses[gem]);
    }
    if (totalMissing === 0) continue;
    const urgency = 1 / totalMissing;
    for (const gem of STANDARD_GEMS) {
      const req = noble.requirements[gem] || 0;
      if (req > bonuses[gem]) {
        demand[gem] += urgency * 3;
      }
    }
  }
  return demand;
}

function scoreCardTarget(card, player, state, bonuses, nobleDemand, difficulty) {
  const { missing, goldNeeded } = getEffectiveCost(player, card);
  const rawCost = STANDARD_GEMS.reduce((s, g) => s + (card.cost[g] || 0), 0);
  const discountedCost = STANDARD_GEMS.reduce(
    (s, g) => s + Math.max(0, (card.cost[g] || 0) - bonuses[g]),
    0
  );

  // Early game values cheap engine cards; late game values points heavily
  const lateFactor = Math.min(1, player.points / 10);
  const engineWeight = difficulty === 'hard' ? 2.8 - lateFactor * 1.6 : 1.8 - lateFactor * 0.8;
  const pointWeight = difficulty === 'hard' ? 3.2 + lateFactor * 2.5 : 2.6 + lateFactor * 1.5;

  let score = card.points * pointWeight + engineWeight;
  score += (nobleDemand[card.bonus] || 0) * (difficulty === 'hard' ? 2.2 : 1.2);

  // Bonus if buying this card immediately triggers 15+ points
  if (player.points + card.points >= TARGET_POINTS && missing === 0) {
    score += 40;
  }

  // Prefer cards that are closer to being affordable
  score -= missing * (difficulty === 'hard' ? 1.85 : 1.4);
  score -= discountedCost * 0.25;
  score -= goldNeeded * 0.25;
  if (rawCost <= 4 && player.cards.length < 5) score += 0.9;

  return score;
}

function chooseBestTargets(state, player, difficulty) {
  const bonuses = getPlayerBonuses(player);
  const nobleDemand = getNobleDemand(state, bonuses);
  const candidates = [
    ...player.reserved.map((card) => ({ card, from: 'reserved', reservedBonus: 1.5 })),
    ...getBoardCards(state).map((entry) => ({ ...entry, reservedBonus: 0 })),
  ];

  candidates.sort((a, b) => {
    const sa =
      scoreCardTarget(a.card, player, state, bonuses, nobleDemand, difficulty) + a.reservedBonus;
    const sb =
      scoreCardTarget(b.card, player, state, bonuses, nobleDemand, difficulty) + b.reservedBonus;
    return sb - sa;
  });

  return { candidates, bonuses, nobleDemand };
}

/**
 * Checks if any opponent is about to buy a high-point card (for Hard AI denial).
 */
function findThreatCard(state, player) {
  const boardCards = getBoardCards(state);
  let bestThreat = null;
  let bestThreatScore = 0;

  for (const opp of state.players) {
    if (opp.id === player.id) continue;
    for (const entry of boardCards) {
      if (entry.card.points < 2) continue;
      const { missing } = getEffectiveCost(opp, entry.card);
      const winsGame = opp.points + entry.card.points >= TARGET_POINTS;
      if (missing === 0 && (winsGame || entry.card.points >= 3)) {
        const threat = (winsGame ? 30 : 0) + entry.card.points * 4 + opp.points * 0.5;
        if (threat > bestThreatScore) {
          bestThreatScore = threat;
          bestThreat = { ...entry, threat };
        }
      }
    }
  }
  return bestThreat;
}

function chooseDiscard(state, player, difficulty, rng) {
  const excess = getTotalTokens(player.tokens) - MAX_TOKENS;
  const toDiscard = emptyGemMap(true);

  if (excess <= 0) return { type: 'discard', toDiscard };

  const { candidates, bonuses } = chooseBestTargets(state, player, difficulty);
  const topTargets = candidates.slice(0, 3);

  // Measure how needed each gem color is for our top targets
  const gemNeed = emptyGemMap(true);
  gemNeed.gold = 100; // Almost never discard gold
  for (let i = 0; i < topTargets.length; i++) {
    const weight = 3 - i;
    const card = topTargets[i].card;
    for (const gem of STANDARD_GEMS) {
      const need = Math.max(0, (card.cost[gem] || 0) - bonuses[gem]);
      gemNeed[gem] += need * weight;
    }
  }

  let remaining = excess;
  const pool = { ...player.tokens };

  while (remaining > 0) {
    const available = ALL_GEMS.filter((g) => pool[g] > 0);
    if (available.length === 0) break;

    if (difficulty === 'easy' && rng() < 0.45) {
      const nonGold = available.filter((g) => g !== 'gold');
      const pickPool = nonGold.length > 0 ? nonGold : available;
      const g = pickPool[Math.floor(rng() * pickPool.length)];
      pool[g] -= 1;
      toDiscard[g] += 1;
      remaining -= 1;
      continue;
    }

    // Discard the gem with lowest need (tie-break: highest surplus held)
    available.sort((a, b) => {
      const diff = gemNeed[a] - gemNeed[b];
      if (Math.abs(diff) > 0.01) return diff;
      return pool[b] - pool[a];
    });

    const chosen = available[0];
    pool[chosen] -= 1;
    toDiscard[chosen] += 1;
    remaining -= 1;
  }

  return { type: 'discard', toDiscard };
}

function chooseNobleAction(state, player, rng) {
  // All nobles are worth 3 points; pick first (or random for easy)
  const idx = player.difficulty === 'easy' ? Math.floor(rng() * state.pendingNobles.length) : 0;
  return { type: 'noble', nobleId: state.pendingNobles[idx] };
}

export function chooseAIAction(state, rng = Math.random) {
  const player = state.players[state.currentPlayer];
  const difficulty = player.difficulty || 'medium';

  if (state.phase === 'discard') {
    return chooseDiscard(state, player, difficulty, rng);
  }
  if (state.phase === 'noble') {
    return chooseNobleAction(state, player, rng);
  }

  const legal = getLegalActions(state);
  if (legal.length === 0) return null;

  const { candidates, bonuses, nobleDemand } = chooseBestTargets(state, player, difficulty);
  const topTargets = candidates.slice(0, difficulty === 'hard' ? 4 : 3);

  // Desired gem weights based on top target cards
  const gemWeights = emptyGemMap(false);
  for (let i = 0; i < topTargets.length; i++) {
    const weight = topTargets.length - i;
    const card = topTargets[i].card;
    for (const gem of STANDARD_GEMS) {
      const afterBonus = Math.max(0, (card.cost[gem] || 0) - bonuses[gem]);
      const shortfall = Math.max(0, afterBonus - player.tokens[gem]);
      if (shortfall > 0) {
        gemWeights[gem] += shortfall * weight * 1.4;
      }
    }
  }
  // Slight baseline preference for gems that are scarce in bank or noble-related
  for (const gem of STANDARD_GEMS) {
    gemWeights[gem] += (nobleDemand[gem] || 0) * 0.25;
  }

  const currentTokens = getTotalTokens(player.tokens);
  const threat = difficulty === 'hard' ? findThreatCard(state, player) : null;

  const scored = legal.map((action) => {
    let score = 0;

    if (action.type === 'buy') {
      const card = action.card;
      const base = scoreCardTarget(card, player, state, bonuses, nobleDemand, difficulty);
      score = 22 + base;
      if (action.from === 'reserved') score += 2.5;

      // Check if buying completes a noble this turn
      const nextBonuses = { ...bonuses, [card.bonus]: bonuses[card.bonus] + 1 };
      const unlocksNoble = state.nobles.some((n) =>
        STANDARD_GEMS.every((g) => nextBonuses[g] >= (n.requirements[g] || 0))
      );
      if (unlocksNoble) score += 14;

      if (player.points + card.points + (unlocksNoble ? 3 : 0) >= TARGET_POINTS) {
        score += 60;
      }
    } else if (action.type === 'take') {
      const colors = action.colors;
      let gain = 0;
      const tempTokens = { ...player.tokens };
      for (const c of colors) {
        tempTokens[c] += 1;
        gain += gemWeights[c] + 1.1;
      }
      // Bonus if taking these gems lets us afford a top target next turn
      for (const entry of topTargets.slice(0, 2)) {
        const fakePlayer = { ...player, tokens: tempTokens };
        if (getEffectiveCost(fakePlayer, entry.card).canAfford) {
          gain += 4.5 + entry.card.points * 1.2;
          break;
        }
      }
      // Penalize going over 10 tokens (wasted effort)
      const overflow = Math.max(0, currentTokens + colors.length - MAX_TOKENS);
      gain -= overflow * 2.4;

      // Slight bonus for 3 gems over 2 gems unless 2-same strongly targets a card
      if (colors.length === 3) gain += 1.4;
      score = 8 + gain;
    } else if (action.type === 'reserve') {
      const getsGold = state.bank.gold > 0 ? 1 : 0;
      if (action.blind) {
        // Blind reserve is mostly a fallback or gold-grab when bank is dry
        score = getsGold ? 2.5 : -5;
      } else {
        const card = action.card;
        const { missing } = getEffectiveCost(player, card);
        score = getsGold * 3.5 + card.points * 1.8 - missing * 1.2;

        // Hard AI: reserve high-value card if close to buying or to deny a lethal opponent
        if (threat && threat.card.id === card.id) {
          score += 18 + threat.threat * 0.5;
        }
        if (missing <= 2 && card.points >= 2 && getsGold) {
          score += 6;
        }
        if (player.reserved.length >= 2) {
          score -= 4;
        }
      }
      const overflow = Math.max(0, currentTokens + getsGold - MAX_TOKENS);
      score -= overflow * 2.0;
    }

    // Add difficulty-controlled noise
    if (difficulty === 'easy') {
      score += (rng() - 0.5) * 14;
    } else if (difficulty === 'medium') {
      score += (rng() - 0.5) * 3.5;
    } else {
      score += (rng() - 0.5) * 0.4;
    }

    return { action, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].action;
}
