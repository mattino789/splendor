export const STANDARD_GEMS = ['white', 'blue', 'green', 'red', 'black'];
export const ALL_GEMS = ['white', 'blue', 'green', 'red', 'black', 'gold'];

export const GEM_SUPPLY_BY_PLAYERS = {
  2: 4,
  3: 5,
  4: 7,
};

export const GOLD_SUPPLY = 5;
export const MAX_TOKENS = 10;
export const MAX_RESERVED = 3;
export const TARGET_POINTS = 15;
export const VISIBLE_PER_TIER = 4;

export const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const PLAYER_COLORS = ['#d4a438', '#3c8ce7', '#2fa86b', '#d9534f'];

export const AI_PERSONAS = [
  { name: 'Lorenzo', titlePl: 'Kupiec z Florencji', titleEn: 'Merchant of Florence' },
  { name: 'Isabella', titlePl: 'Złotniczka z Wenecji', titleEn: 'Jeweler of Venice' },
  { name: 'Cosimo', titlePl: 'Bankier z Genui', titleEn: 'Banker of Genoa' },
];

export const I18N = {
  pl: {
    title: 'Splendor',
    subtitle: 'Renesansowy handel klejnotami',
    newGame: 'Nowa gra',
    rules: 'Zasady',
    stats: 'Statystyki',
    soundOn: 'Dźwięk: Wł.',
    soundOff: 'Dźwięk: Wył.',
    playersLabel: 'Liczba graczy',
    playersCount: (n) => `${n} graczy`,
    difficultyLabel: 'Poziom AI',
    diffEasy: 'Łatwy',
    diffMedium: 'Średni',
    diffHard: 'Trudny',
    startGame: 'Rozpocznij grę',
    cancel: 'Anuluj',
    close: 'Zamknij',
    you: 'Ty',
    round: (r) => `Runda ${r}`,
    yourTurn: 'Twoja tura',
    aiTurn: (name) => `Tura: ${name}`,
    finalRoundBanner: 'Ostatnia runda! Ktoś osiągnął 15+ punktów prestiżu.',
    noblesTitle: 'Arystokraci',
    bankTitle: 'Skarbiec klejnotów',
    cardsTitle: 'Karty rozwoju',
    reservedTitle: 'Twoje zarezerwowane karty',
    opponentsTitle: 'Rywale',
    logTitle: 'Dziennik gry',
    tierLabel: (t) => (t === 3 ? 'Poziom III' : t === 2 ? 'Poziom II' : 'Poziom I'),
    deckLeft: (n) => `Talia: ${n}`,
    reserveBlind: 'Rezerwuj w ciemno',
    takeGemsBtn: 'Weź wybrane klejnoty',
    clearSelectionBtn: 'Wyczyść',
    takeGemsHint: 'Wybierz 3 różne klejnoty lub kliknij dwukrotnie 1 kolor (min. 4 w banku).',
    takeGemsSelected: (n) => `Wybrano: ${n}`,
    buyBtn: 'Kup',
    reserveBtn: 'Rezerwuj',
    cantAfford: 'Za mało klejnotów',
    reservedFull: 'Maks. 3 rezerwacje',
    goldHint: 'Złoto (joker) zdobywasz tylko przez rezerwację karty.',
    tokensCount: (n) => `${n} / ${MAX_TOKENS} żetonów`,
    pointsShort: 'pkt',
    cardsShort: 'kart',
    reservedShort: 'rez.',
    noblesShort: 'aryst.',
    discardTitle: 'Limit 10 żetonów',
    discardPrompt: (excess) => `Masz za dużo żetonów. Odrzuć dokładnie ${excess}, aby wrócić do limitu 10.`,
    discardConfirm: 'Odrzuć wybrane',
    nobleChoiceTitle: 'Wizyta Arystokraty',
    nobleChoicePrompt: 'Spełniasz wymagania więcej niż jednego arystokraty. Wybierz jednego (3 pkt prestiżu):',
    claimNoble: 'Zaproś (+3 pkt)',
    victoryTitle: 'Zwycięstwo!',
    defeatTitle: 'Koniec gry',
    drawTitle: 'Remis!',
    winnerText: (names, pts, cards) => `${names} wygrywa z wynikiem ${pts} pkt (${cards} kart)!`,
    drawText: (names, pts, cards) => `Remis: ${names} — ${pts} pkt (${cards} kart).`,
    tiebreakNote: 'Przy remisie punktowym wygrywa gracz z mniejszą liczbą kupionych kart.',
    playAgain: 'Zagraj ponownie',
    statsPlayed: 'Rozegrane gry',
    statsWon: 'Wygrane',
    statsWinRate: 'Skuteczność',
    statsBestScore: 'Najlepszy wynik',
    statsFastestWin: 'Najszybsza wygrana',
    statsReset: 'Resetuj statystyki',
    roundsUnit: 'rund',
    gems: {
      white: 'Diament',
      blue: 'Szafir',
      green: 'Szmaragd',
      red: 'Rubin',
      black: 'Onyks',
      gold: 'Złoto',
    },
    gemsShort: {
      white: 'Dia',
      blue: 'Sza',
      green: 'Szm',
      red: 'Rub',
      black: 'Ony',
      gold: 'Zł',
    },
    logTake: (name, list, isHuman) =>
      isHuman ? `Bierzesz klejnoty: ${list}.` : `${name} bierze klejnoty: ${list}.`,
    logBuy: (name, bonus, pts, fromReserved, isHuman) =>
      isHuman
        ? `Kupujesz ${fromReserved ? 'zarezerwowaną ' : ''}kartę (${bonus}${pts > 0 ? `, +${pts} pkt` : ''}).`
        : `${name} kupuje ${fromReserved ? 'zarezerwowaną ' : ''}kartę (${bonus}${pts > 0 ? `, +${pts} pkt` : ''}).`,
    logReserve: (name, tier, blind, gotGold, isHuman) =>
      isHuman
        ? `Rezerwujesz kartę poz. ${tier}${blind ? ' (w ciemno)' : ''}${gotGold ? ' + 1 Złoto' : ''}.`
        : `${name} rezerwuje kartę poz. ${tier}${blind ? ' (w ciemno)' : ''}${gotGold ? ' + 1 Złoto' : ''}.`,
    logDiscard: (name, list, isHuman) =>
      isHuman ? `Odrzucasz nadmiarowe żetony: ${list}.` : `${name} odrzuca nadmiarowe żetony: ${list}.`,
    logNoble: (name, nobleName, isHuman) =>
      isHuman
        ? `Zyskujesz wizytę: ${nobleName} (+3 pkt)!`
        : `${name} zyskuje wizytę: ${nobleName} (+3 pkt)!`,
    logFinalRound: (name, pts, isHuman) =>
      isHuman
        ? `Osiągasz ${pts} pkt — rozpoczyna się ostatnia runda!`
        : `${name} osiąga ${pts} pkt — rozpoczyna się ostatnia runda!`,
    rulesBody: [
      'Cel gry: Jako pierwszy zdobądź co najmniej 15 punktów prestiżu. Gdy gracz osiągnie 15 pkt, runda dogrywana jest do końca, aby każdy miał równą liczbę tur. Przy remisie wygrywa gracz z mniejszą liczbą kupionych kart.',
      'W swojej turze wykonaj dokładnie jedną akcję:',
      '• Weź 3 różne żetony klejnotów ze skarbca (lub mniej, jeśli w banku zostało mniej niż 3 kolory).',
      '• Weź 2 żetony tego samego koloru — tylko jeśli w skarbcu są co najmniej 4 żetony tego koloru.',
      '• Zarezerwuj 1 kartę rozwoju (odkrytą lub w ciemno z wierzchu talii) i weź 1 żeton Złota (joker), jeśli jest dostępny. Możesz mieć maksymalnie 3 zarezerwowane karty.',
      '• Kup 1 odkrytą kartę ze stołu lub własną kartę zarezerwowaną. Stałe bonusy z już posiadanych kart trwale obniżają koszt przyszłych zakupów, a Złoto zastępuje dowolny klejnot.',
      'Limit żetonów: Na koniec tury możesz mieć maksymalnie 10 żetonów — nadmiar musisz zwrócić do skarbca.',
      'Arystokraci: Jeśli Twoje stałe bonusy z kart spełniają wymagania Arystokraty, odwiedza Cię on automatycznie (+3 pkt). W jednej turze możesz przyjąć maksymalnie jednego Arystokratę.',
    ],
  },
  en: {
    title: 'Splendor',
    subtitle: 'Renaissance Gem Trading',
    newGame: 'New Game',
    rules: 'Rules',
    stats: 'Stats',
    soundOn: 'Sound: On',
    soundOff: 'Sound: Off',
    playersLabel: 'Players',
    playersCount: (n) => `${n} Players`,
    difficultyLabel: 'AI Difficulty',
    diffEasy: 'Easy',
    diffMedium: 'Medium',
    diffHard: 'Hard',
    startGame: 'Start Game',
    cancel: 'Cancel',
    close: 'Close',
    you: 'You',
    round: (r) => `Round ${r}`,
    yourTurn: 'Your Turn',
    aiTurn: (name) => `${name}'s Turn`,
    finalRoundBanner: 'Final Round! A merchant has reached 15+ prestige points.',
    noblesTitle: 'Nobles',
    bankTitle: 'Gem Bank',
    cardsTitle: 'Development Cards',
    reservedTitle: 'Your Reserved Cards',
    opponentsTitle: 'Opponents',
    logTitle: 'Game Log',
    tierLabel: (t) => (t === 3 ? 'Tier III' : t === 2 ? 'Tier II' : 'Tier I'),
    deckLeft: (n) => `Deck: ${n}`,
    reserveBlind: 'Reserve Blind',
    takeGemsBtn: 'Take Selected Gems',
    clearSelectionBtn: 'Clear',
    takeGemsHint: 'Pick 3 different gems, or click 1 color twice (needs 4+ in bank).',
    takeGemsSelected: (n) => `Selected: ${n}`,
    buyBtn: 'Buy',
    reserveBtn: 'Reserve',
    cantAfford: 'Cannot afford',
    reservedFull: 'Max 3 reserved',
    goldHint: 'Gold (wildcard) is only gained by reserving a card.',
    tokensCount: (n) => `${n} / ${MAX_TOKENS} tokens`,
    pointsShort: 'pts',
    cardsShort: 'cards',
    reservedShort: 'res.',
    noblesShort: 'nobles',
    discardTitle: '10-Token Limit',
    discardPrompt: (excess) => `You hold too many tokens. Discard exactly ${excess} to return to 10.`,
    discardConfirm: 'Discard Selected',
    nobleChoiceTitle: 'Noble Visit',
    nobleChoicePrompt: 'You qualify for multiple nobles. Choose one to visit you (+3 prestige):',
    claimNoble: 'Invite (+3 pts)',
    victoryTitle: 'Victory!',
    defeatTitle: 'Game Over',
    drawTitle: 'Draw!',
    winnerText: (names, pts, cards) => `${names} wins with ${pts} prestige (${cards} cards)!`,
    drawText: (names, pts, cards) => `Tie: ${names} — ${pts} prestige (${cards} cards).`,
    tiebreakNote: 'Ties are broken by fewest development cards purchased.',
    playAgain: 'Play Again',
    statsPlayed: 'Games Played',
    statsWon: 'Wins',
    statsWinRate: 'Win Rate',
    statsBestScore: 'Best Score',
    statsFastestWin: 'Fastest Win',
    statsReset: 'Reset Stats',
    roundsUnit: 'rounds',
    gems: {
      white: 'Diamond',
      blue: 'Sapphire',
      green: 'Emerald',
      red: 'Ruby',
      black: 'Onyx',
      gold: 'Gold',
    },
    gemsShort: {
      white: 'Dia',
      blue: 'Sap',
      green: 'Eme',
      red: 'Rub',
      black: 'Ony',
      gold: 'Gld',
    },
    logTake: (name, list, isHuman) =>
      isHuman ? `You take gems: ${list}.` : `${name} takes gems: ${list}.`,
    logBuy: (name, bonus, pts, fromReserved, isHuman) =>
      isHuman
        ? `You buy ${fromReserved ? 'a reserved ' : 'a '}card (${bonus}${pts > 0 ? `, +${pts} pts` : ''}).`
        : `${name} buys ${fromReserved ? 'a reserved ' : 'a '}card (${bonus}${pts > 0 ? `, +${pts} pts` : ''}).`,
    logReserve: (name, tier, blind, gotGold, isHuman) =>
      isHuman
        ? `You reserve a Tier ${tier} card${blind ? ' (blind)' : ''}${gotGold ? ' + 1 Gold' : ''}.`
        : `${name} reserves a Tier ${tier} card${blind ? ' (blind)' : ''}${gotGold ? ' + 1 Gold' : ''}.`,
    logDiscard: (name, list, isHuman) =>
      isHuman ? `You discard excess tokens: ${list}.` : `${name} discards excess tokens: ${list}.`,
    logNoble: (name, nobleName, isHuman) =>
      isHuman
        ? `You are visited by ${nobleName} (+3 pts)!`
        : `${name} is visited by ${nobleName} (+3 pts)!`,
    logFinalRound: (name, pts, isHuman) =>
      isHuman
        ? `You reach ${pts} pts — final round triggered!`
        : `${name} reaches ${pts} pts — final round triggered!`,
    rulesBody: [
      'Goal: Be the first to reach 15+ prestige points. Once triggered, finish the current round so all players have equal turns. Ties are broken by fewest purchased cards.',
      'On your turn, perform exactly one action:',
      '• Take 3 different gem tokens from the bank (or fewer if less than 3 colors remain).',
      '• Take 2 gem tokens of the same color — only if at least 4 tokens of that color are in the bank.',
      '• Reserve 1 development card (face-up or top of any tier deck) and receive 1 Gold wildcard if available. Max 3 reserved cards.',
      '• Purchase 1 face-up card or one of your reserved cards. Permanent card bonuses reduce future costs; Gold substitutes for any gem.',
      'Token Limit: You may hold at most 10 tokens at the end of your turn — discard any excess back to the bank.',
      'Nobles: If your permanent card bonuses meet a Noble’s requirements, they visit automatically (+3 pts). At most 1 Noble per turn.',
    ],
  },
};
