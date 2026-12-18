// Emberfall Duels rules engine: turns, energy, combat, spells and the AI opponent.
// Pure state transitions — the UI renders state and forwards clicks here.

import { CARD_BY_ID, DECK_RECIPE } from './cards.js';

export const HERO_HP = 20;
export const BOARD_MAX = 5;
export const HAND_MAX = 8;

let uidCounter = 1;

/** Deterministic RNG (mulberry32) so screenshot scenes are stable per seed. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rng) {
  const deck = [...ids];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function newSide(name, hero, rng) {
  return {
    name, hero, hp: HERO_HP, maxHp: HERO_HP,
    energy: 0, maxEnergy: 0, fatigue: 0,
    deck: shuffled(DECK_RECIPE, rng), hand: [], board: [],
  };
}

export function createGame(seed = Math.floor(Math.random() * 1e9)) {
  const rng = makeRng(seed);
  const state = {
    rng, seed, phase: 'title', turn: 0, active: 'player',
    player: newSide('You', 'Kael, Ember Knight', rng),
    enemy: newSide('Rival', 'Vesper, Tide Witch', rng),
    log: [], winner: null, lastEvent: '',
  };
  for (let i = 0; i < 4; i++) { drawCard(state, 'player', true); drawCard(state, 'enemy', true); }
  return state;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
  state.lastEvent = text;
}

export function drawCard(state, side, silent = false) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    s.hp -= s.fatigue;
    if (!silent) log(state, `${s.name} is out of cards and takes ${s.fatigue} fatigue.`);
    checkWinner(state);
    return null;
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_MAX) {
    if (!silent) log(state, `${s.name}'s hand is full — ${CARD_BY_ID[id].name} burns away.`);
    return null;
  }
  s.hand.push(id);
  return id;
}

export function startDuel(state) {
  state.phase = 'playing';
  state.turn = 1;
  beginTurn(state, 'player');
  log(state, 'The duel begins. Spend ember, play cards, break the rival hero.');
}

export function beginTurn(state, side) {
  const s = state[side];
  state.active = side;
  s.maxEnergy = Math.min(10, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const m of s.board) m.exhausted = false;
  if (state.turn > 1 || side === 'enemy') drawCard(state, side);
}

export function makeMinion(cardId, ready = false) {
  const def = CARD_BY_ID[cardId];
  return {
    uid: uidCounter++, cardId, name: def.name, suit: def.suit, art: def.art,
    atk: def.atk, hp: def.hp, maxHp: def.hp, cost: def.cost,
    guard: !!def.guard, shield: !!def.shield,
    exhausted: !(ready || def.rush), justPlayed: true,
  };
}

function damageMinion(state, side, minion, amount, source) {
  if (amount <= 0) return;
  if (minion.shield) {
    minion.shield = false;
    log(state, `${minion.name}'s shield shatters, ignoring ${source}.`);
    return;
  }
  minion.hp -= amount;
}

function sweepDead(state) {
  for (const side of ['player', 'enemy']) {
    const dead = state[side].board.filter((m) => m.hp <= 0);
    for (const m of dead) log(state, `${m.name} falls.`);
    state[side].board = state[side].board.filter((m) => m.hp > 0);
  }
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.hp <= 0 && state.player.hp > 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'enemy';
  if (state.winner) {
    state.phase = 'over';
    log(state, state.winner === 'player' ? 'Victory! The rival hero falls.' : 'Defeat. Your hero falls.');
  }
  return state.winner;
}

function applyFx(state, side, fx, target) {
  const s = state[side];
  const foe = state[other(side)];
  switch (fx.kind) {
    case 'heroDamage':
      foe.hp -= fx.amount;
      log(state, `${foe.name} hero takes ${fx.amount}.`);
      break;
    case 'draw':
      for (let i = 0; i < fx.amount; i++) drawCard(state, side);
      break;
    case 'heal':
      s.hp = Math.min(s.maxHp, s.hp + fx.amount);
      log(state, `${s.name} hero restores ${fx.amount} health.`);
      break;
    case 'healDraw':
      s.hp = Math.min(s.maxHp, s.hp + fx.amount);
      drawCard(state, side);
      log(state, `Second Dawn restores ${fx.amount} and draws a card.`);
      break;
    case 'randomEnemyDamage': {
      if (foe.board.length) {
        const m = foe.board[Math.floor(state.rng() * foe.board.length)];
        damageMinion(state, other(side), m, fx.amount, 'the storm');
        log(state, `Storm strikes ${m.name} for ${fx.amount}.`);
      }
      break;
    }
    case 'aoeEnemy':
      for (const m of [...foe.board]) damageMinion(state, other(side), m, fx.amount, 'the surge');
      log(state, `Tidal Surge hits every rival minion for ${fx.amount}.`);
      break;
    case 'buffBoard':
      for (const m of s.board) { m.atk += fx.amount; m.hp += fx.amount; m.maxHp += fx.amount; }
      log(state, 'The Wildwood roars: friendly minions gain +1/+1.');
      break;
    case 'targetDamage':
      if (target === 'hero') { foe.hp -= fx.amount; log(state, `Ember Bolt hits the rival hero for ${fx.amount}.`); }
      else if (target) { damageMinion(state, other(side), target, fx.amount, 'the bolt'); log(state, `Ember Bolt hits ${target.name} for ${fx.amount}.`); }
      break;
    case 'buffTarget':
      if (target) {
        target.atk += fx.atk; target.hp += fx.hp; target.maxHp += fx.hp; target.guard = true;
        log(state, `${target.name} grows thorn armor (+${fx.atk}/+${fx.hp}, Guard).`);
      }
      break;
  }
  sweepDead(state);
  checkWinner(state);
}

/** Can `side` play hand[index] right now (ignoring target choice)? */
export function canPlay(state, side, index) {
  const s = state[side];
  const def = CARD_BY_ID[s.hand[index]];
  if (!def || state.phase !== 'playing' || state.active !== side) return false;
  if (def.cost > s.energy) return false;
  if (def.kind === 'minion' && s.board.length >= BOARD_MAX) return false;
  if (def.needsTarget === 'friendly' && s.board.length === 0) return false;
  return true;
}

/** Play a card. target: null, 'hero' (enemy hero), or a minion object. Returns true if played. */
export function playCard(state, side, index, target = null) {
  if (!canPlay(state, side, index)) return false;
  const s = state[side];
  const def = CARD_BY_ID[s.hand[index]];
  s.hand.splice(index, 1);
  s.energy -= def.cost;
  if (def.kind === 'minion') {
    const minion = makeMinion(def.id);
    s.board.push(minion);
    log(state, `${s.name} plays ${def.name} (${def.atk}/${def.hp}).`);
    if (def.fx) applyFx(state, side, def.fx, target);
  } else {
    log(state, `${s.name} casts ${def.name}.`);
    if (def.fx) applyFx(state, side, def.fx, target);
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}

/** Legal attack targets for a minion: enemy minions (guards first if any) plus 'hero'. */
export function attackTargets(state, side) {
  const foe = state[other(side)];
  const guards = foe.board.filter((m) => m.guard);
  if (guards.length) return guards;
  return [...foe.board, 'hero'];
}

export function canAttack(state, side, minion) {
  return state.phase === 'playing' && state.active === side && !minion.exhausted && minion.atk > 0;
}

/** Attack with a minion. target: 'hero' or an enemy minion object. */
export function attack(state, side, minion, target) {
  if (!canAttack(state, side, minion)) return false;
  const foeSide = other(side);
  const foe = state[foeSide];
  const legal = attackTargets(state, side);
  if (!legal.includes(target)) return false;
  minion.exhausted = true;
  if (target === 'hero') {
    foe.hp -= minion.atk;
    log(state, `${minion.name} strikes the rival hero for ${minion.atk}.`);
  } else {
    damageMinion(state, foeSide, target, minion.atk, minion.name);
    damageMinion(state, side, minion, target.atk, target.name);
    log(state, `${minion.name} clashes with ${target.name}.`);
  }
  sweepDead(state);
  checkWinner(state);
  return true;
}

export function endTurn(state) {
  if (state.phase !== 'playing') return;
  const next = other(state.active);
  if (next === 'player') state.turn += 1;
  for (const m of state.player.board.concat(state.enemy.board)) m.justPlayed = false;
  beginTurn(state, next);
  log(state, next === 'player' ? `Your turn ${state.turn}. Ember refills.` : 'Rival turn. Watch the board.');
}

// ---- AI opponent: readable, counterable choices ----------------------------
// Plays its most expensive affordable card first, uses removal on the biggest
// threat, trades when it kills and survives (or must clear a guard), else goes face.

export function aiChoosePlay(state) {
  const s = state.enemy;
  let best = -1;
  let bestScore = -1;
  s.hand.forEach((id, i) => {
    if (!canPlay(state, 'enemy', i)) return;
    const def = CARD_BY_ID[id];
    let score = def.cost * 2;
    if (def.kind === 'minion') score += def.atk + def.hp;
    if (def.id === 'ember-bolt') {
      const threat = state.player.board.some((m) => m.atk >= 4 && m.hp <= 3);
      score += threat ? 8 : -4;
    }
    if (def.id === 'tidal-surge') score += state.player.board.length >= 2 ? 8 : -4;
    if (def.id === 'second-dawn') score += s.hp <= 12 ? 6 : -4;
    if (def.id === 'thorn-armor') score += s.board.length ? 4 : -99;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  if (best < 0 || bestScore < 0) return null;
  const def = CARD_BY_ID[s.hand[best]];
  let target = null;
  if (def.needsTarget === true) {
    const killable = state.player.board.filter((m) => m.hp <= 3).sort((a, b) => b.atk - a.atk)[0];
    target = killable || 'hero';
  } else if (def.needsTarget === 'friendly') {
    target = [...s.board].sort((a, b) => b.hp - a.hp)[0] || null;
    if (!target) return null;
  }
  return { index: best, target };
}

export function aiChooseAttack(state) {
  const s = state.enemy;
  const ready = s.board.filter((m) => canAttack(state, 'enemy', m));
  if (!ready.length) return null;
  const legal = attackTargets(state, 'enemy');
  const minionTargets = legal.filter((t) => t !== 'hero');
  for (const m of ready) {
    // Favourable trade: kills the target and survives, biggest threat first.
    const trades = minionTargets
      .filter((t) => m.atk >= t.hp && (t.atk < m.hp || m.shield))
      .sort((a, b) => b.atk - a.atk);
    if (trades.length) return { minion: m, target: trades[0] };
  }
  const guards = minionTargets.filter((t) => t.guard);
  if (guards.length) {
    const m = ready.sort((a, b) => b.atk - a.atk)[0];
    return { minion: m, target: guards.sort((a, b) => a.hp - b.hp)[0] };
  }
  // Lethal or pressure: send the biggest attacker face.
  const m = ready.sort((a, b) => b.atk - a.atk)[0];
  return { minion: m, target: 'hero' };
}
