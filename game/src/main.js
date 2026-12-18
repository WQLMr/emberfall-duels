// Emberfall Duels entry point: input, the rival's turn loop, sound, and the
// deterministic ?shot=title|battle|victory|defeat scenes used for screenshots.
// Shot scenes stage real game state through the same engine the player uses.

import { CARD_BY_ID } from './cards.js';
import {
  aiChooseAttack, aiChoosePlay, attack, attackTargets, canAttack, canPlay,
  createGame, endTurn, log, makeMinion, playCard, startDuel,
} from './engine.js';
import { createUI } from './ui.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
let state = createGame(seed);
const view = { selectedUid: null, pendingIndex: null, targetUids: new Set(), heroTarget: false, message: '', dealtIndex: null };

let audio = null;
function tone(freq, ms = 90, type = 'triangle') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
    osc.connect(gain).connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + ms / 1000);
  } catch { /* sound is decoration; silence is fine */ }
}

function refreshTargets() {
  view.targetUids = new Set();
  view.heroTarget = false;
  if (view.pendingIndex !== null) {
    const def = CARD_BY_ID[state.player.hand[view.pendingIndex]];
    if (def && def.needsTarget === true) {
      for (const m of state.enemy.board) view.targetUids.add(m.uid);
      view.heroTarget = true;
    } else if (def && def.needsTarget === 'friendly') {
      for (const m of state.player.board) view.targetUids.add(m.uid);
    }
  } else if (view.selectedUid !== null) {
    for (const t of attackTargets(state, 'player')) {
      if (t === 'hero') view.heroTarget = true;
      else view.targetUids.add(t.uid);
    }
  }
}

const render = createUI({
  onHandCard(index) {
    if (state.phase !== 'playing' || state.active !== 'player') return;
    if (view.pendingIndex === index) { view.pendingIndex = null; view.message = ''; refreshTargets(); render(state, view); return; }
    if (!canPlay(state, 'player', index)) {
      const def = CARD_BY_ID[state.player.hand[index]];
      view.message = def && def.cost > state.player.energy
        ? `Not enough ember for ${def.name} (needs ${def.cost}).`
        : 'That card cannot be played now.';
      tone(160, 120, 'square');
      render(state, view);
      return;
    }
    const def = CARD_BY_ID[state.player.hand[index]];
    view.selectedUid = null;
    if (def.needsTarget) {
      view.pendingIndex = index;
      view.message = def.needsTarget === 'friendly'
        ? `Choose a friendly minion for ${def.name}.`
        : `Choose a target for ${def.name} — a rival minion or the rival hero.`;
      tone(520);
    } else {
      view.pendingIndex = null;
      playCard(state, 'player', index);
      view.message = '';
      tone(def.kind === 'spell' ? 720 : 440, 130);
    }
    refreshTargets();
    render(state, view);
  },

  onBoardMinion(side, uid) {
    if (state.phase !== 'playing' || state.active !== 'player') return;
    const minion = state[side].board.find((m) => m.uid === uid);
    if (!minion) return;
    if (view.pendingIndex !== null) {
      const def = CARD_BY_ID[state.player.hand[view.pendingIndex]];
      const okSide = def.needsTarget === 'friendly' ? side === 'player' : side === 'enemy';
      if (!okSide) { view.message = 'That is not a legal target.'; render(state, view); return; }
      const index = view.pendingIndex;
      view.pendingIndex = null;
      playCard(state, 'player', index, minion);
      view.message = '';
      tone(760, 140);
      refreshTargets(); render(state, view);
      return;
    }
    if (side === 'player') {
      if (canAttack(state, 'player', minion)) {
        view.selectedUid = view.selectedUid === uid ? null : uid;
        view.message = view.selectedUid
          ? `${minion.name} ready — choose a target${state.enemy.board.some((m) => m.guard) ? ' (the Guard blocks the hero)' : ''}.`
          : '';
        tone(500);
      } else {
        view.message = minion.exhausted
          ? `${minion.name} is exhausted this turn.`
          : `${minion.name} cannot attack yet.`;
      }
      refreshTargets(); render(state, view);
      return;
    }
    if (view.selectedUid !== null) {
      const attacker = state.player.board.find((m) => m.uid === view.selectedUid);
      if (attacker && attack(state, 'player', attacker, minion)) {
        view.selectedUid = null; view.message = ''; tone(220, 160, 'sawtooth');
      } else {
        view.message = 'A Guard blocks that attack — clear it first.';
        tone(160, 120, 'square');
      }
      refreshTargets(); render(state, view);
    }
  },

  onHero(side) {
    if (state.phase !== 'playing' || state.active !== 'player' || side !== 'enemy') return;
    if (view.pendingIndex !== null) {
      const def = CARD_BY_ID[state.player.hand[view.pendingIndex]];
      if (def.needsTarget !== true) return;
      const index = view.pendingIndex;
      view.pendingIndex = null;
      playCard(state, 'player', index, 'hero');
      view.message = ''; tone(760, 140);
      refreshTargets(); render(state, view);
      return;
    }
    if (view.selectedUid !== null) {
      const attacker = state.player.board.find((m) => m.uid === view.selectedUid);
      if (attacker && attack(state, 'player', attacker, 'hero')) {
        view.selectedUid = null; view.message = ''; tone(200, 180, 'sawtooth');
      } else {
        view.message = 'A Guard blocks the hero — clear it first.';
        tone(160, 120, 'square');
      }
      refreshTargets(); render(state, view);
    }
  },

  onEndTurn() {
    if (state.phase !== 'playing' || state.active !== 'player') return;
    view.selectedUid = null; view.pendingIndex = null; view.message = '';
    endTurn(state);
    tone(340, 120);
    refreshTargets(); render(state, view);
    if (state.phase === 'playing') setTimeout(rivalStep, 800);
  },

  onOverlayButton() {
    if (state.phase === 'over') state = createGame(Math.floor(Math.random() * 1e9));
    view.selectedUid = null; view.pendingIndex = null; view.message = '';
    startDuel(state);
    tone(660, 160);
    refreshTargets(); render(state, view);
  },
});

function rivalStep() {
  if (state.phase !== 'playing' || state.active !== 'enemy') { render(state, view); return; }
  const play = aiChoosePlay(state);
  if (play) {
    playCard(state, 'enemy', play.index, play.target);
    tone(300, 110);
    render(state, view);
    if (state.phase === 'playing') setTimeout(rivalStep, 850);
    return;
  }
  const atk = aiChooseAttack(state);
  if (atk) {
    attack(state, 'enemy', atk.minion, atk.target);
    tone(210, 150, 'sawtooth');
    render(state, view);
    if (state.phase === 'playing') setTimeout(rivalStep, 850);
    return;
  }
  endTurn(state);
  view.message = '';
  tone(560, 120);
  refreshTargets(); render(state, view);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && state.phase !== 'playing') { document.getElementById('overlay-button')?.click(); return; }
  if (state.phase !== 'playing' || state.active !== 'player') return;
  if (e.key === ' ' || e.key.toLowerCase() === 'e') { e.preventDefault(); document.getElementById('end-turn').click(); }
  else if (e.key === 'Escape') {
    view.selectedUid = null; view.pendingIndex = null; view.message = '';
    refreshTargets(); render(state, view);
  } else if (/^[1-8]$/.test(e.key)) {
    const index = Number(e.key) - 1;
    if (index < state.player.hand.length) {
      document.querySelector(`[data-hand-index="${index}"]`)?.click();
    }
  }
});

// ---- screenshot scenes ------------------------------------------------------

function stageMinion(id, { ready = true, hp = null, exhausted = false } = {}) {
  const m = makeMinion(id, ready);
  if (hp !== null) m.hp = hp;
  m.exhausted = exhausted;
  m.justPlayed = false;
  return m;
}

function stageBattle() {
  state.phase = 'playing';
  state.turn = 6;
  state.active = 'player';
  state.player.hp = 16; state.enemy.hp = 13;
  state.player.energy = 6; state.player.maxEnergy = 6;
  state.enemy.energy = 5; state.enemy.maxEnergy = 6;
  state.player.deck = state.player.deck.slice(0, 11);
  state.enemy.deck = state.enemy.deck.slice(0, 12);
  state.player.hand = ['magma-brute', 'ember-bolt', 'tide-sprite', 'comet-sage', 'second-dawn'];
  state.enemy.hand = ['thornback', 'void-duelist', 'ember-bolt', 'grove-mender', 'cinder-imp'];
  state.player.board = [
    stageMinion('reef-knight'),
    stageMinion('void-duelist'),
    stageMinion('grove-mender', { hp: 3, exhausted: true }),
  ];
  state.enemy.board = [
    stageMinion('storm-herald', { hp: 3 }),
    stageMinion('star-acolyte'),
    stageMinion('briar-cub', { hp: 1 }),
  ];
  state.log = [];
  log(state, 'Rival plays Storm Herald — the storm clips Grove Mender.');
  log(state, 'You play Void Duelist. Rush: it can attack at once.');
  log(state, 'Your turn 6. Ember refills to 6.');
  const duelist = state.player.board[1];
  view.selectedUid = duelist.uid;
  view.message = 'Void Duelist ready — choose a target, or strike the rival hero.';
}

const shot = params.get('shot');
if (shot === 'battle') {
  stageBattle();
} else if (shot === 'title') {
  stageBattle();
  view.selectedUid = null; view.message = '';
  state.phase = 'title';
} else if (shot === 'victory') {
  stageBattle();
  view.selectedUid = null; view.message = '';
  state.enemy.hp = 0; state.player.hp = 11; state.turn = 8;
  state.phase = 'over'; state.winner = 'player';
  log(state, 'Void Duelist strikes the rival hero for 5. Victory!');
} else if (shot === 'defeat') {
  stageBattle();
  view.selectedUid = null; view.message = '';
  state.player.hp = 0; state.enemy.hp = 6; state.turn = 9;
  state.phase = 'over'; state.winner = 'enemy';
  log(state, 'Abyss Leviathan strikes your hero for 8. Defeat.');
}

refreshTargets();
render(state, view);
