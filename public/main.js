import {
  STANDARD_GEMS,
  ALL_GEMS,
  MAX_TOKENS,
  MAX_RESERVED,
  VISIBLE_PER_TIER,
  I18N,
} from './constants.js';
import {
  createGame,
  emptyGemMap,
  getEffectiveCost,
  getPlayerBonuses,
  getTotalTokens,
  validateTakeGems,
  takeGems,
  reserveCard,
  buyCard,
  discardTokens,
  chooseNoble,
} from './engine.js';
import { chooseAIAction } from './ai.js';
import {
  isSoundEnabled,
  setSoundEnabled,
  playGemClick,
  playTakeGems,
  playBuyCard,
  playReserveCard,
  playNobleVisit,
  playVictory,
} from './audio.js';
import { loadStats, recordGameResult, resetStats } from './stats.js';

const LANG_KEY = 'splendor_lang_v1';

let lang = 'pl';
try {
  const savedLang = localStorage.getItem(LANG_KEY);
  if (savedLang === 'en' || savedLang === 'pl') lang = savedLang;
} catch {
  // Ignore
}

let setupPlayers = 2;
let setupDifficulty = 'medium';
let state = null;
let selectedGems = [];
let discardDraft = emptyGemMap(true);
let aiTimer = null;
let recordedCurrentGame = false;

const $ = (id) => document.getElementById(id);

function t() {
  return I18N[lang];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatGemList(gemMap) {
  const dict = t().gems;
  const parts = [];
  for (const gem of ALL_GEMS) {
    const qty = gemMap[gem] || 0;
    if (qty > 0) parts.push(`${qty}× ${dict[gem]}`);
  }
  return parts.join(', ');
}

function startNewGame() {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
  selectedGems = [];
  discardDraft = emptyGemMap(true);
  recordedCurrentGame = false;
  state = createGame({
    playerCount: setupPlayers,
    difficulty: setupDifficulty,
    humanName: t().you,
  });
  closeAllModals();
  renderAll();
  scheduleAIIfNeeded();
}

function closeAllModals() {
  for (const id of ['modal-setup', 'modal-discard', 'modal-noble', 'modal-gameover', 'modal-rules', 'modal-stats']) {
    $(id).classList.add('hidden');
  }
}

function isHumanTurn() {
  return Boolean(state && state.phase !== 'gameover' && !state.players[state.currentPlayer].isAI);
}

function handleGemChipClick(gem) {
  if (!isHumanTurn() || state.phase !== 'action') return;
  if (!STANDARD_GEMS.includes(gem)) return;
  if (state.bank[gem] <= 0) return;

  const countInSelection = selectedGems.filter((g) => g === gem).length;
  const uniqueCount = new Set(selectedGems).size;

  if (countInSelection === 0) {
    // Adding a new color: allowed only if we don't already have a pair and < 3 selected
    if (selectedGems.length === 2 && uniqueCount === 1) {
      // Switching from 2-same to fresh selection of this color
      selectedGems = [gem];
    } else if (selectedGems.length < 3) {
      selectedGems.push(gem);
    } else {
      return;
    }
  } else if (countInSelection === 1) {
    // Clicking the same gem a second time -> take 2 of same if only this gem is selected and bank >= 4
    if (selectedGems.length === 1 && state.bank[gem] >= 4) {
      selectedGems.push(gem);
    } else {
      // Otherwise deselect it
      selectedGems = selectedGems.filter((g) => g !== gem);
    }
  } else {
    // Already 2 of this gem -> deselect all
    selectedGems = [];
  }

  playGemClick();
  renderBank();
}

function handleTakeGems() {
  if (!isHumanTurn() || state.phase !== 'action') return;
  const prevNobles = state.players[0].nobles.length;
  const res = takeGems(state, selectedGems);
  if (!res.ok) return;
  selectedGems = [];
  playTakeGems();
  if (state.players[0].nobles.length > prevNobles) playNobleVisit();
  afterStateMutation();
}

function handleBuyCard(params) {
  if (!isHumanTurn() || state.phase !== 'action') return;
  const prevNobles = state.players[0].nobles.length;
  const res = buyCard(state, params);
  if (!res.ok) return;
  selectedGems = [];
  playBuyCard();
  if (state.players[0].nobles.length > prevNobles) playNobleVisit();
  afterStateMutation();
}

function handleReserveCard(params) {
  if (!isHumanTurn() || state.phase !== 'action') return;
  const prevNobles = state.players[0].nobles.length;
  const res = reserveCard(state, params);
  if (!res.ok) return;
  selectedGems = [];
  playReserveCard();
  if (state.players[0].nobles.length > prevNobles) playNobleVisit();
  afterStateMutation();
}

function handleConfirmDiscard() {
  if (!isHumanTurn() || state.phase !== 'discard') return;
  const prevNobles = state.players[0].nobles.length;
  const res = discardTokens(state, discardDraft);
  if (!res.ok) return;
  discardDraft = emptyGemMap(true);
  $('modal-discard').classList.add('hidden');
  playGemClick();
  if (state.players[0].nobles.length > prevNobles) playNobleVisit();
  afterStateMutation();
}

function handleChooseNoble(nobleId) {
  if (!isHumanTurn() || state.phase !== 'noble') return;
  const res = chooseNoble(state, nobleId);
  if (!res.ok) return;
  $('modal-noble').classList.add('hidden');
  playNobleVisit();
  afterStateMutation();
}

function afterStateMutation() {
  if (state.phase === 'discard' && isHumanTurn()) {
    discardDraft = emptyGemMap(true);
  }
  renderAll();
  if (state.phase === 'gameover') {
    onGameOver();
    return;
  }
  scheduleAIIfNeeded();
}

function onGameOver() {
  if (!recordedCurrentGame) {
    recordedCurrentGame = true;
    const human = state.players[0];
    const won = state.winners.includes(0);
    recordGameResult({
      won,
      score: human.points,
      rounds: state.round,
    });
    playVictory(won);
  }
  renderGameOverModal();
}

function scheduleAIIfNeeded() {
  if (!state || state.phase === 'gameover') return;
  const active = state.players[state.currentPlayer];
  if (!active.isAI) return;

  if (aiTimer) clearTimeout(aiTimer);
  aiTimer = setTimeout(() => {
    aiTimer = null;
    if (!state || state.phase === 'gameover') return;
    const current = state.players[state.currentPlayer];
    if (!current.isAI) return;

    const action = chooseAIAction(state);
    if (!action) return;

    const prevNobles = current.nobles.length;
    if (action.type === 'take') {
      takeGems(state, action.colors);
      playTakeGems();
    } else if (action.type === 'buy') {
      buyCard(state, action);
      playBuyCard();
    } else if (action.type === 'reserve') {
      reserveCard(state, action);
      playReserveCard();
    } else if (action.type === 'discard') {
      discardTokens(state, action.toDiscard);
    } else if (action.type === 'noble') {
      chooseNoble(state, action.nobleId);
    }

    if (current.nobles.length > prevNobles) {
      playNobleVisit();
    }

    renderAll();
    if (state.phase === 'gameover') {
      onGameOver();
    } else {
      scheduleAIIfNeeded();
    }
  }, 550);
}

/* Rendering */
function renderStaticLabels() {
  const dict = t();
  document.documentElement.lang = lang;
  $('app-title').textContent = dict.title;
  $('app-subtitle').textContent = dict.subtitle;
  $('btn-new-game').textContent = dict.newGame;
  $('btn-rules').textContent = dict.rules;
  $('btn-stats').textContent = dict.stats;
  $('btn-sound').textContent = isSoundEnabled() ? dict.soundOn : dict.soundOff;
  $('btn-sound').setAttribute('aria-pressed', String(isSoundEnabled()));
  $('btn-lang').textContent = lang === 'pl' ? 'EN' : 'PL';

  $('nobles-heading').textContent = dict.noblesTitle;
  $('cards-heading').textContent = dict.cardsTitle;
  $('bank-heading').textContent = dict.bankTitle;
  $('reserved-heading').textContent = dict.reservedTitle;
  $('opponents-heading').textContent = dict.opponentsTitle;
  $('log-heading').textContent = dict.logTitle;

  $('btn-take-gems').textContent = dict.takeGemsBtn;
  $('btn-clear-gems').textContent = dict.clearSelectionBtn;

  $('setup-title').textContent = dict.newGame;
  $('setup-players-label').textContent = dict.playersLabel;
  $('setup-diff-label').textContent = dict.difficultyLabel;
  $('btn-setup-cancel').textContent = dict.cancel;
  $('btn-setup-start').textContent = dict.startGame;

  const diffBtns = $('setup-diff-group').querySelectorAll('.seg-btn');
  diffBtns[0].textContent = dict.diffEasy;
  diffBtns[1].textContent = dict.diffMedium;
  diffBtns[2].textContent = dict.diffHard;

  $('discard-title').textContent = dict.discardTitle;
  $('btn-discard-confirm').textContent = dict.discardConfirm;
  $('noble-modal-title').textContent = dict.nobleChoiceTitle;
  $('noble-modal-prompt').textContent = dict.nobleChoicePrompt;
  $('rules-title').textContent = dict.rules;
  $('btn-rules-ok').textContent = dict.close;
  $('stats-title').textContent = dict.stats;
  $('btn-stats-reset').textContent = dict.statsReset;
  $('btn-stats-ok').textContent = dict.close;
  $('btn-gameover-again').textContent = dict.playAgain;

  if (state && state.players[0] && !state.players[0].isAI) {
    state.players[0].name = dict.you;
  }
}

function renderHeaderStatus() {
  const dict = t();
  $('round-badge').textContent = dict.round(state.round);
  const active = state.players[state.currentPlayer];
  const turnBadge = $('turn-badge');
  if (state.phase === 'gameover') {
    turnBadge.textContent = dict.defeatTitle;
    turnBadge.className = 'pill pill-muted';
  } else if (!active.isAI) {
    turnBadge.textContent = dict.yourTurn;
    turnBadge.className = 'pill pill-active';
  } else {
    turnBadge.textContent = dict.aiTurn(active.name);
    turnBadge.className = 'pill pill-ai';
  }

  const banner = $('final-round-banner');
  if (state.finalRound && state.phase !== 'gameover') {
    banner.textContent = dict.finalRoundBanner;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

function buildNobleNode(noble, humanBonuses) {
  const tile = el('div', 'noble-tile');
  let missingSum = 0;
  for (const gem of STANDARD_GEMS) {
    const req = noble.requirements[gem] || 0;
    missingSum += Math.max(0, req - (humanBonuses[gem] || 0));
  }
  if (missingSum <= 2) tile.classList.add('noble-close');

  const top = el('div', 'noble-top');
  top.appendChild(el('span', 'noble-points', String(noble.points)));
  top.appendChild(el('span', 'noble-name', lang === 'pl' ? noble.namePl : noble.nameEn));
  tile.appendChild(top);

  const reqs = el('div', 'noble-reqs');
  for (const gem of STANDARD_GEMS) {
    const req = noble.requirements[gem] || 0;
    if (req <= 0) continue;
    const sq = el('span', `req-square gem-${gem}`, String(req));
    if ((humanBonuses[gem] || 0) >= req) sq.classList.add('met');
    sq.title = `${t().gems[gem]}: ${req}`;
    reqs.appendChild(sq);
  }
  tile.appendChild(reqs);
  return tile;
}

function renderNobles() {
  const container = $('nobles-row');
  container.textContent = '';
  const humanBonuses = getPlayerBonuses(state.players[0]);
  for (const noble of state.nobles) {
    container.appendChild(buildNobleNode(noble, humanBonuses));
  }
}

function renderMarket() {
  const dict = t();
  const container = $('market-grid');
  container.textContent = '';

  const human = state.players[0];
  const humanBonuses = getPlayerBonuses(human);
  const canAct = isHumanTurn() && state.phase === 'action';
  const canReserve = canAct && human.reserved.length < MAX_RESERVED;

  for (const tier of [3, 2, 1]) {
    const row = el('div', 'tier-row');

    // Deck pile
    const deckCount = state.decks[tier].length;
    const deck = el('div', `deck-card deck-tier-${tier}`);
    deck.appendChild(el('div', 'deck-roman', tier === 3 ? 'III' : tier === 2 ? 'II' : 'I'));

    const dots = el('div', 'deck-dots');
    for (let d = 0; d < tier; d++) dots.appendChild(el('span', 'deck-dot'));
    deck.appendChild(dots);

    deck.appendChild(el('div', 'deck-count', dict.deckLeft(deckCount)));

    const blindBtn = el('button', 'deck-reserve-btn', dict.reserveBlind);
    blindBtn.type = 'button';
    blindBtn.disabled = !canReserve || deckCount === 0;
    blindBtn.addEventListener('click', () => handleReserveCard({ tier, blind: true }));
    deck.appendChild(blindBtn);

    row.appendChild(deck);

    // 4 Visible Cards
    for (let index = 0; index < VISIBLE_PER_TIER; index++) {
      const card = state.board[tier][index];
      if (!card) {
        row.appendChild(el('div', 'dev-card empty-slot'));
        continue;
      }

      const costInfo = getEffectiveCost(human, card);
      const cardEl = el('article', `dev-card dev-card-tint-${card.bonus}`);
      if (canAct && costInfo.canAfford) cardEl.classList.add('affordable');

      const head = el('div', 'card-head');
      head.appendChild(el('span', 'card-points', card.points > 0 ? String(card.points) : ''));
      const bonusGem = el('span', `card-bonus-gem gem-${card.bonus}`);
      bonusGem.title = dict.gems[card.bonus];
      head.appendChild(bonusGem);
      cardEl.appendChild(head);

      const mid = el('div', 'card-mid');

      const costs = el('div', 'card-costs');
      for (const gem of STANDARD_GEMS) {
        const req = card.cost[gem] || 0;
        if (req <= 0) continue;
        const pip = el('span', `cost-pip gem-${gem}`, String(req));
        if (humanBonuses[gem] >= req) pip.classList.add('covered');
        pip.title = `${dict.gems[gem]}: ${req}`;
        costs.appendChild(pip);
      }
      mid.appendChild(costs);

      const actions = el('div', 'card-actions');
      const buyBtn = el('button', 'card-btn card-btn-buy', dict.buyBtn);
      buyBtn.type = 'button';
      buyBtn.disabled = !canAct || !costInfo.canAfford;
      buyBtn.title = costInfo.canAfford ? dict.buyBtn : dict.cantAfford;
      buyBtn.addEventListener('click', () => handleBuyCard({ from: 'board', tier, index }));
      actions.appendChild(buyBtn);

      const resBtn = el('button', 'card-btn card-btn-reserve', dict.reserveBtn);
      resBtn.type = 'button';
      resBtn.disabled = !canReserve;
      resBtn.title = human.reserved.length >= MAX_RESERVED ? dict.reservedFull : dict.reserveBtn;
      resBtn.addEventListener('click', () => handleReserveCard({ tier, index, blind: false }));
      actions.appendChild(resBtn);

      mid.appendChild(actions);
      cardEl.appendChild(mid);
      row.appendChild(cardEl);
    }

    container.appendChild(row);
  }
}

function renderBank() {
  const dict = t();
  const container = $('bank-tokens');
  container.textContent = '';

  const canAct = isHumanTurn() && state.phase === 'action';

  for (const gem of ALL_GEMS) {
    const count = state.bank[gem];
    const selectedQty = selectedGems.filter((g) => g === gem).length;
    const isGold = gem === 'gold';

    const btn = el('button', 'bank-chip');
    btn.type = 'button';
    btn.dataset.gem = gem;
    if (selectedQty > 0) btn.classList.add('selected');
    btn.disabled = isGold || !canAct || count <= 0;
    btn.title = isGold ? dict.goldHint : `${dict.gems[gem]} (${count})`;

    const disc = el('span', `chip-disc gem-${gem}`, String(count));
    btn.appendChild(disc);
    btn.appendChild(el('span', 'chip-label', dict.gemsShort[gem]));

    if (selectedQty > 0) {
      btn.appendChild(el('span', 'chip-badge', `+${selectedQty}`));
    }

    if (!isGold) {
      btn.addEventListener('click', () => handleGemChipClick(gem));
    }

    container.appendChild(btn);
  }

  const check = canAct ? validateTakeGems(state, selectedGems) : { ok: false };
  $('btn-take-gems').disabled = !check.ok;
  $('btn-clear-gems').disabled = selectedGems.length === 0;

  if (selectedGems.length > 0) {
    const summary = {};
    for (const g of selectedGems) summary[g] = (summary[g] || 0) + 1;
    $('bank-hint').textContent = `${dict.takeGemsSelected(formatGemList(summary))}`;
  } else {
    $('bank-hint').textContent = dict.takeGemsHint;
  }
}

function buildPlayerTableau(player, isActive) {
  const dict = t();
  const bonuses = getPlayerBonuses(player);
  const totalTokens = getTotalTokens(player.tokens);

  const frag = document.createDocumentFragment();

  const head = el('div', 'player-head');
  const nameRow = el('div', 'player-name-row');
  nameRow.appendChild(el('span', `player-dot player-dot-${player.id}`));
  nameRow.appendChild(el('span', 'player-name', player.name));
  head.appendChild(nameRow);
  head.appendChild(el('span', 'player-score-pill', `${player.points} ${dict.pointsShort}`));
  frag.appendChild(head);

  const meta = el('div', 'player-meta-row');
  meta.appendChild(el('span', '', dict.tokensCount(totalTokens)));
  meta.appendChild(el('span', '', `${player.cards.length} ${dict.cardsShort}`));
  meta.appendChild(el('span', '', `${player.reserved.length}/${MAX_RESERVED} ${dict.reservedShort}`));
  if (player.nobles.length > 0) {
    meta.appendChild(el('span', '', `${player.nobles.length} ${dict.noblesShort}`));
  }
  frag.appendChild(meta);

  const grid = el('div', 'tableau-grid');
  for (const gem of ALL_GEMS) {
    const col = el('div', 'tableau-col');
    if (gem !== 'gold') {
      const bVal = bonuses[gem];
      const bNode = el('span', `bonus-card-mini gem-${gem}${bVal === 0 ? ' zero' : ''}`, String(bVal));
      bNode.title = `${dict.gems[gem]} (bonus)`;
      col.appendChild(bNode);
    } else {
      const spacer = el('span', 'bonus-card-mini zero', '★');
      spacer.title = dict.gems.gold;
      col.appendChild(spacer);
    }
    const tVal = player.tokens[gem];
    const tNode = el('span', `token-mini gem-${gem}${tVal === 0 ? ' zero' : ''}`, String(tVal));
    tNode.title = `${dict.gems[gem]} (żetony)`;
    col.appendChild(tNode);
    grid.appendChild(col);
  }
  frag.appendChild(grid);

  if (isActive) {
    // Active highlight handled on parent container
  }
  return frag;
}

function renderPlayers() {
  const human = state.players[0];
  const humanPanel = $('human-panel');
  humanPanel.textContent = '';
  humanPanel.classList.toggle('active-turn', state.currentPlayer === 0 && state.phase !== 'gameover');
  humanPanel.appendChild(buildPlayerTableau(human, state.currentPlayer === 0));

  const oppList = $('opponents-list');
  oppList.textContent = '';
  for (let i = 1; i < state.players.length; i++) {
    const opp = state.players[i];
    const card = el('div', 'opponent-card');
    if (state.currentPlayer === i && state.phase !== 'gameover') {
      card.classList.add('active-turn');
    }
    card.appendChild(buildPlayerTableau(opp, state.currentPlayer === i));
    oppList.appendChild(card);
  }
}

function renderReserved() {
  const dict = t();
  const human = state.players[0];
  const humanBonuses = getPlayerBonuses(human);
  const canAct = isHumanTurn() && state.phase === 'action';

  $('reserved-count').textContent = `${human.reserved.length} / ${MAX_RESERVED}`;
  const container = $('reserved-list');
  container.textContent = '';

  if (human.reserved.length === 0) {
    container.appendChild(el('div', 'reserved-empty', '—'));
    return;
  }

  for (const card of human.reserved) {
    const costInfo = getEffectiveCost(human, card);
    const node = el('div', `reserved-card dev-card-tint-${card.bonus}`);
    if (canAct && costInfo.canAfford) node.classList.add('affordable');

    const head = el('div', 'card-head');
    head.appendChild(el('span', 'card-points', card.points > 0 ? String(card.points) : ''));
    head.appendChild(el('span', `card-bonus-gem gem-${card.bonus}`));
    node.appendChild(head);

    const costs = el('div', 'reserved-costs');
    for (const gem of STANDARD_GEMS) {
      const req = card.cost[gem] || 0;
      if (req <= 0) continue;
      const pip = el('span', `cost-pip gem-${gem}`, String(req));
      if (humanBonuses[gem] >= req) pip.classList.add('covered');
      costs.appendChild(pip);
    }
    node.appendChild(costs);

    const buyBtn = el('button', 'card-btn card-btn-buy', dict.buyBtn);
    buyBtn.type = 'button';
    buyBtn.disabled = !canAct || !costInfo.canAfford;
    buyBtn.addEventListener('click', () => handleBuyCard({ from: 'reserved', cardId: card.id }));
    node.appendChild(buyBtn);

    container.appendChild(node);
  }
}

function renderLog() {
  const dict = t();
  const list = $('game-log');
  list.textContent = '';

  for (const entry of state.log.slice(0, 25)) {
    const li = el('li', 'log-item');
    li.appendChild(el('span', 'log-round', `R${entry.round}`));

    const player = state.players[entry.playerId];
    const pName = player ? player.name : entry.playerName;
    const isHuman = Boolean(player && !player.isAI);

    let msg = '';
    if (entry.type === 'take') {
      msg = dict.logTake(pName, formatGemList(entry.gems), isHuman);
    } else if (entry.type === 'buy') {
      msg = dict.logBuy(pName, dict.gems[entry.bonus], entry.points, entry.fromReserved, isHuman);
    } else if (entry.type === 'reserve') {
      msg = dict.logReserve(pName, entry.tier, entry.blind, entry.gotGold, isHuman);
    } else if (entry.type === 'discard') {
      msg = dict.logDiscard(pName, formatGemList(entry.gems), isHuman);
    } else if (entry.type === 'noble') {
      msg = dict.logNoble(pName, lang === 'pl' ? entry.nobleNamePl : entry.nobleNameEn, isHuman);
    } else if (entry.type === 'final_round') {
      msg = dict.logFinalRound(pName, entry.points, isHuman);
    }

    li.appendChild(document.createTextNode(msg));
    list.appendChild(li);
  }
}

function renderDiscardModal() {
  const modal = $('modal-discard');
  if (!isHumanTurn() || state.phase !== 'discard') {
    modal.classList.add('hidden');
    return;
  }

  const dict = t();
  const human = state.players[0];
  const excess = getTotalTokens(human.tokens) - MAX_TOKENS;
  const chosenCount = getTotalTokens(discardDraft);

  $('discard-prompt').textContent = dict.discardPrompt(excess);
  const grid = $('discard-grid');
  grid.textContent = '';

  for (const gem of ALL_GEMS) {
    const held = human.tokens[gem];
    if (held <= 0) continue;
    const sel = discardDraft[gem] || 0;

    const item = el('div', 'discard-item');
    item.appendChild(el('span', `chip-disc gem-${gem}`, String(held)));
    item.appendChild(el('span', 'chip-label', dict.gems[gem]));

    const ctrls = el('div', 'discard-controls');
    const minus = el('button', 'discard-step', '−');
    minus.type = 'button';
    minus.disabled = sel <= 0;
    minus.addEventListener('click', () => {
      discardDraft[gem] = Math.max(0, sel - 1);
      renderDiscardModal();
    });

    const val = el('span', '', String(sel));

    const plus = el('button', 'discard-step', '+');
    plus.type = 'button';
    plus.disabled = sel >= held || chosenCount >= excess;
    plus.addEventListener('click', () => {
      discardDraft[gem] = sel + 1;
      renderDiscardModal();
    });

    ctrls.appendChild(minus);
    ctrls.appendChild(val);
    ctrls.appendChild(plus);
    item.appendChild(ctrls);
    grid.appendChild(item);
  }

  $('btn-discard-confirm').disabled = chosenCount !== excess;
  modal.classList.remove('hidden');
}

function renderNobleChoiceModal() {
  const modal = $('modal-noble');
  if (!isHumanTurn() || state.phase !== 'noble') {
    modal.classList.add('hidden');
    return;
  }

  const list = $('noble-choice-list');
  list.textContent = '';
  const humanBonuses = getPlayerBonuses(state.players[0]);

  for (const nobleId of state.pendingNobles) {
    const noble = state.nobles.find((n) => n.id === nobleId);
    if (!noble) continue;
    const btn = el('button', 'noble-choice-btn');
    btn.type = 'button';
    btn.appendChild(buildNobleNode(noble, humanBonuses));
    btn.addEventListener('click', () => handleChooseNoble(noble.id));
    list.appendChild(btn);
  }

  modal.classList.remove('hidden');
}

function renderGameOverModal() {
  const dict = t();
  const modal = $('modal-gameover');
  const winnerPlayers = state.winners.map((id) => state.players[id]);
  const humanWon = state.winners.includes(0);

  if (state.winners.length > 1) {
    $('gameover-title').textContent = dict.drawTitle;
    $('gameover-summary').textContent = dict.drawText(
      winnerPlayers.map((p) => p.name).join(' & '),
      winnerPlayers[0].points,
      winnerPlayers[0].cards.length
    );
  } else {
    $('gameover-title').textContent = humanWon ? dict.victoryTitle : dict.defeatTitle;
    $('gameover-summary').textContent = dict.winnerText(
      winnerPlayers[0].name,
      winnerPlayers[0].points,
      winnerPlayers[0].cards.length
    );
  }

  $('gameover-tiebreak').textContent = dict.tiebreakNote;

  const ranked = state.players.slice().sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return a.cards.length - b.cards.length;
  });

  const standings = $('gameover-standings');
  standings.textContent = '';
  for (const p of ranked) {
    const row = el('div', `standing-row${state.winners.includes(p.id) ? ' winner' : ''}`);
    row.appendChild(el('strong', '', p.name));
    row.appendChild(
      el(
        'span',
        '',
        `${p.points} ${dict.pointsShort} · ${p.cards.length} ${dict.cardsShort} · ${p.nobles.length} ${dict.noblesShort}`
      )
    );
    standings.appendChild(row);
  }

  modal.classList.remove('hidden');
}

function openRulesModal() {
  const body = $('rules-body');
  body.textContent = '';
  for (const line of t().rulesBody) {
    body.appendChild(el('p', '', line));
  }
  $('modal-rules').classList.remove('hidden');
}

function openStatsModal() {
  const dict = t();
  const s = loadStats();
  const winRate = s.played > 0 ? `${Math.round((s.won / s.played) * 100)}%` : '—';
  const fastest = s.fastestWinRounds != null ? `${s.fastestWinRounds} ${dict.roundsUnit}` : '—';

  const body = $('stats-body');
  body.textContent = '';

  const items = [
    [dict.statsPlayed, String(s.played)],
    [dict.statsWon, String(s.won)],
    [dict.statsWinRate, winRate],
    [dict.statsBestScore, `${s.bestScore} ${dict.pointsShort}`],
    [dict.statsFastestWin, fastest],
  ];

  for (const [label, value] of items) {
    const box = el('div', 'stat-box');
    box.appendChild(el('div', 'stat-value', value));
    box.appendChild(el('div', 'stat-label', label));
    body.appendChild(box);
  }

  $('modal-stats').classList.remove('hidden');
}

function renderAll() {
  renderStaticLabels();
  renderHeaderStatus();
  renderNobles();
  renderMarket();
  renderBank();
  renderPlayers();
  renderReserved();
  renderLog();
  renderDiscardModal();
  renderNobleChoiceModal();
}

function bindEvents() {
  $('btn-new-game').addEventListener('click', () => {
    $('modal-setup').classList.remove('hidden');
  });
  $('btn-setup-close').addEventListener('click', () => $('modal-setup').classList.add('hidden'));
  $('btn-setup-cancel').addEventListener('click', () => $('modal-setup').classList.add('hidden'));
  $('btn-setup-start').addEventListener('click', startNewGame);

  $('setup-players-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setupPlayers = Number(btn.dataset.players);
    for (const b of $('setup-players-group').querySelectorAll('.seg-btn')) {
      b.classList.toggle('active', b === btn);
    }
  });

  $('setup-diff-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    setupDifficulty = btn.dataset.diff;
    for (const b of $('setup-diff-group').querySelectorAll('.seg-btn')) {
      b.classList.toggle('active', b === btn);
    }
  });

  $('btn-take-gems').addEventListener('click', handleTakeGems);
  $('btn-clear-gems').addEventListener('click', () => {
    selectedGems = [];
    renderBank();
  });

  $('btn-discard-confirm').addEventListener('click', handleConfirmDiscard);

  $('btn-rules').addEventListener('click', openRulesModal);
  $('btn-rules-close').addEventListener('click', () => $('modal-rules').classList.add('hidden'));
  $('btn-rules-ok').addEventListener('click', () => $('modal-rules').classList.add('hidden'));

  $('btn-stats').addEventListener('click', openStatsModal);
  $('btn-stats-close').addEventListener('click', () => $('modal-stats').classList.add('hidden'));
  $('btn-stats-ok').addEventListener('click', () => $('modal-stats').classList.add('hidden'));
  $('btn-stats-reset').addEventListener('click', () => {
    resetStats();
    openStatsModal();
  });

  $('btn-sound').addEventListener('click', () => {
    setSoundEnabled(!isSoundEnabled());
    renderStaticLabels();
  });

  $('btn-lang').addEventListener('click', () => {
    lang = lang === 'pl' ? 'en' : 'pl';
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Ignore
    }
    renderAll();
  });

  $('btn-gameover-again').addEventListener('click', () => {
    $('modal-gameover').classList.add('hidden');
    $('modal-setup').classList.remove('hidden');
  });
}

bindEvents();
startNewGame();
