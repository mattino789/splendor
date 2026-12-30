import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDARD_GEMS, ALL_GEMS, MAX_TOKENS } from '../public/constants.js';
import { createFullDeck, createNobles, createSeededRng } from '../public/cards.js';
import {
  createGame,
  getEffectiveCost,
  getTotalTokens,
  takeGems,
  reserveCard,
  buyCard,
  discardTokens,
  chooseNoble,
  applyAction,
} from '../public/engine.js';
import { chooseAIAction } from '../public/ai.js';

test('official 90-card deck and 10 nobles invariants', () => {
  const deck = createFullDeck();
  assert.equal(deck.length, 90);
  assert.equal(deck.filter((c) => c.tier === 1).length, 40);
  assert.equal(deck.filter((c) => c.tier === 2).length, 30);
  assert.equal(deck.filter((c) => c.tier === 3).length, 20);

  for (const gem of STANDARD_GEMS) {
    assert.equal(deck.filter((c) => c.tier === 1 && c.bonus === gem).length, 8);
    assert.equal(deck.filter((c) => c.tier === 2 && c.bonus === gem).length, 6);
    assert.equal(deck.filter((c) => c.tier === 3 && c.bonus === gem).length, 4);
  }

  const nobles = createNobles();
  assert.equal(nobles.length, 10);
  for (const n of nobles) {
    assert.equal(n.points, 3);
    const totalReq = STANDARD_GEMS.reduce((s, g) => s + (n.requirements[g] || 0), 0);
    assert.ok(totalReq === 8 || totalReq === 9, `unexpected noble requirement sum ${totalReq}`);
  }
});

test('game setup scales gem supply and noble count by player count', () => {
  for (const [players, expectedGems, expectedNobles] of [
    [2, 4, 3],
    [3, 5, 4],
    [4, 7, 5],
  ]) {
    const state = createGame({ playerCount: players, seed: 42 });
    assert.equal(state.players.length, players);
    assert.equal(state.nobles.length, expectedNobles);
    assert.equal(state.bank.gold, 5);
    for (const g of STANDARD_GEMS) {
      assert.equal(state.bank[g], expectedGems);
    }
    assert.equal(state.board[1].length, 4);
    assert.equal(state.board[2].length, 4);
    assert.equal(state.board[3].length, 4);
  }
});

test('taking gems enforces 3-distinct and 2-same (>=4 in bank) rules', () => {
  const state = createGame({ playerCount: 2, seed: 10 });
  // 2-player game starts with 4 of each gem -> taking 2 white is legal
  assert.equal(takeGems(state, ['white', 'white']).ok, true);
  assert.equal(state.bank.white, 2);
  assert.equal(state.players[0].tokens.white, 2);
  assert.equal(state.currentPlayer, 1);

  // Now bank.white === 2 (< 4) -> taking 2 white must fail
  assert.equal(takeGems(state, ['white', 'white']).ok, false);

  // Taking only 2 distinct when 5 colors are available must fail
  assert.equal(takeGems(state, ['blue', 'green']).ok, false);

  // Taking 3 distinct succeeds
  assert.equal(takeGems(state, ['blue', 'green', 'red']).ok, true);
  assert.equal(state.players[1].tokens.blue, 1);
  assert.equal(state.players[1].tokens.green, 1);
  assert.equal(state.players[1].tokens.red, 1);
});

test('reserving cards grants gold if available, respects 3-card limit, and refills board', () => {
  const state = createGame({ playerCount: 2, seed: 7 });
  const originalCard = state.board[1][0];
  const deckBefore = state.decks[1].length;

  const r1 = reserveCard(state, { tier: 1, index: 0, blind: false });
  assert.equal(r1.ok, true);
  assert.equal(r1.gotGold, true);
  assert.equal(state.players[0].reserved.length, 1);
  assert.equal(state.players[0].reserved[0].id, originalCard.id);
  assert.equal(state.players[0].tokens.gold, 1);
  assert.equal(state.bank.gold, 4);
  assert.equal(state.decks[1].length, deckBefore - 1);
  assert.notEqual(state.board[1][0].id, originalCard.id);

  // Advance back to player 0 and fill reserved to 3
  state.currentPlayer = 0;
  assert.equal(reserveCard(state, { tier: 2, blind: true }).ok, true);
  state.currentPlayer = 0;
  assert.equal(reserveCard(state, { tier: 3, blind: true }).ok, true);
  state.currentPlayer = 0;
  assert.equal(reserveCard(state, { tier: 1, index: 1, blind: false }).ok, false);
});

test('buying cards applies permanent discounts and wildcard gold tokens', () => {
  const state = createGame({ playerCount: 2, seed: 11 });
  const p0 = state.players[0];
  const card = {
    id: 'test_card',
    tier: 2,
    bonus: 'blue',
    points: 2,
    cost: { white: 3, red: 2 },
    motif: 'bank',
  };
  state.board[2][0] = card;

  // Give player 1 white bonus, 1 white token, 2 red tokens, and 1 gold token
  p0.cards.push({ id: 'b1', tier: 1, bonus: 'white', points: 0, cost: {} });
  p0.tokens.white = 1;
  p0.tokens.red = 2;
  p0.tokens.gold = 1;
  state.bank.white -= 1;
  state.bank.red -= 2;
  state.bank.gold -= 1;

  const costInfo = getEffectiveCost(p0, card);
  assert.equal(costInfo.canAfford, true);
  assert.equal(costInfo.payment.white, 1);
  assert.equal(costInfo.payment.red, 2);
  assert.equal(costInfo.payment.gold, 1);

  const res = buyCard(state, { from: 'board', tier: 2, index: 0 });
  assert.equal(res.ok, true);
  assert.equal(p0.points, 2);
  assert.equal(p0.tokens.white, 0);
  assert.equal(p0.tokens.red, 0);
  assert.equal(p0.tokens.gold, 0);
});

test('10-token hand limit triggers discard phase and returns tokens to bank', () => {
  const state = createGame({ playerCount: 2, seed: 12 });
  const p0 = state.players[0];
  p0.tokens = { white: 2, blue: 2, green: 2, red: 2, black: 1, gold: 0 }; // 9 tokens
  state.bank = { white: 2, blue: 2, green: 2, red: 2, black: 3, gold: 5 };

  // Taking 3 distinct gems brings total to 12 -> must discard 2
  assert.equal(takeGems(state, ['white', 'blue', 'green']).ok, true);
  assert.equal(state.phase, 'discard');
  assert.equal(getTotalTokens(p0.tokens), 12);

  // Discarding wrong count fails
  assert.equal(discardTokens(state, { white: 1 }).ok, false);
  // Discarding exact 2 succeeds and advances turn
  assert.equal(discardTokens(state, { white: 1, blue: 1 }).ok, true);
  assert.equal(getTotalTokens(p0.tokens), MAX_TOKENS);
  assert.equal(state.phase, 'action');
  assert.equal(state.currentPlayer, 1);
});

test('multiple qualifying nobles trigger noble choice phase and allow at most 1 per turn', () => {
  const state = createGame({ playerCount: 2, seed: 13 });
  state.nobles = [
    { id: 'na', namePl: 'A', nameEn: 'A', points: 3, requirements: { white: 1 } },
    { id: 'nb', namePl: 'B', nameEn: 'B', points: 3, requirements: { white: 1 } },
  ];
  state.board[1][0] = { id: 'cheap', tier: 1, bonus: 'white', points: 0, cost: { blue: 1 } };
  state.players[0].tokens.blue = 1;

  assert.equal(buyCard(state, { from: 'board', tier: 1, index: 0 }).ok, true);
  assert.equal(state.phase, 'noble');
  assert.deepEqual(state.pendingNobles, ['na', 'nb']);

  assert.equal(chooseNoble(state, 'nb').ok, true);
  assert.equal(state.players[0].nobles.length, 1);
  assert.equal(state.players[0].nobles[0].id, 'nb');
  assert.equal(state.players[0].points, 3);
  assert.equal(state.nobles.length, 1);
  assert.equal(state.currentPlayer, 1);
});

test('final round completes equal turns and breaks ties by fewest purchased cards', () => {
  const state = createGame({ playerCount: 2, seed: 14 });
  state.nobles = [];
  // P0 has 4 cards totaling 14 pts; P1 has 2 cards totaling 14 pts
  state.players[0].cards = [
    { id: 'p0a', tier: 3, bonus: 'white', points: 4, cost: {} },
    { id: 'p0b', tier: 3, bonus: 'blue', points: 4, cost: {} },
    { id: 'p0c', tier: 2, bonus: 'green', points: 3, cost: {} },
    { id: 'p0d', tier: 2, bonus: 'red', points: 3, cost: {} },
  ];
  state.players[0].points = 14;
  state.players[0].tokens.white = 1;

  state.players[1].cards = [
    { id: 'p1a', tier: 3, bonus: 'white', points: 5, cost: {} },
    { id: 'p1b', tier: 3, bonus: 'blue', points: 5, cost: {} },
    { id: 'p1c', tier: 3, bonus: 'green', points: 4, cost: {} },
  ];
  state.players[1].points = 14;
  state.players[1].tokens.blue = 1;

  state.board[1][0] = { id: 'win0', tier: 1, bonus: 'black', points: 1, cost: { white: 1 } };
  state.board[1][1] = { id: 'win1', tier: 1, bonus: 'black', points: 1, cost: { blue: 1 } };

  // P0 buys win0 -> reaches 15 pts (5 cards), triggers final round, turn passes to P1
  assert.equal(buyCard(state, { from: 'board', tier: 1, index: 0 }).ok, true);
  assert.equal(state.finalRound, true);
  assert.equal(state.phase, 'action');
  assert.equal(state.currentPlayer, 1);

  // P1 buys win1 -> also reaches 15 pts (4 cards < 5 cards) -> P1 wins tiebreak!
  assert.equal(buyCard(state, { from: 'board', tier: 1, index: 1 }).ok, true);
  assert.equal(state.phase, 'gameover');
  assert.deepEqual(state.winners, [1]);
});

test('full AI-vs-AI simulations complete cleanly with token conservation across 2, 3, and 4 players', () => {
  for (const playerCount of [2, 3, 4]) {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      const seed = playerCount * 100 + difficulty.length;
      const rng = createSeededRng(seed);
      const state = createGame({ playerCount, difficulty, allAI: true, seed });

      const initialTotals = {};
      for (const gem of ALL_GEMS) initialTotals[gem] = state.bank[gem];

      let steps = 0;
      while (state.phase !== 'gameover' && steps < 400) {
        const action = chooseAIAction(state, rng);
        assert.ok(action, `AI returned null action at step ${steps}`);
        const res = applyAction(state, action);
        assert.equal(res.ok, true, `AI produced illegal action: ${JSON.stringify(action)} (${res.error})`);

        // Verify strict token conservation at every step
        for (const gem of ALL_GEMS) {
          const sum =
            state.bank[gem] + state.players.reduce((acc, p) => acc + p.tokens[gem], 0);
          assert.equal(sum, initialTotals[gem], `Token conservation failed for ${gem}`);
        }
        steps += 1;
      }

      assert.equal(state.phase, 'gameover', `Game did not finish for ${playerCount}p ${difficulty}`);
      assert.ok(state.winners.length >= 1, 'Must have at least one winner');
      const maxPts = Math.max(...state.players.map((p) => p.points));
      assert.ok(maxPts >= 15, `Winner should have >= 15 points, got ${maxPts}`);
    }
  }
});
