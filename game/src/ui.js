// Emberfall Duels rendering: hero panels, hands, boards, log and overlays.
// All art is CSS gradients + glyphs, so the game loads nothing over the network.

import { CARD_BY_ID, SUITS } from './cards.js';
import { canAttack, canPlay } from './engine.js';

const $ = (id) => document.getElementById(id);

function keywordLine(def) {
  const words = [];
  if (def.guard) words.push('Guard');
  if (def.rush) words.push('Rush');
  if (def.shield) words.push('Shield');
  return words.join(' · ');
}

/** HTML for one face-up card. `minion` is set when it sits on the board. */
export function cardHtml(cardId, { minion = null, classes = '', keyNum = null } = {}) {
  const def = CARD_BY_ID[cardId];
  const suit = SUITS[def.suit];
  const atk = minion ? minion.atk : def.atk;
  const hp = minion ? minion.hp : def.hp;
  const hurt = minion && minion.hp < minion.maxHp;
  const stats = def.kind === 'minion'
    ? `<div class="card-stats"><span class="stat atk" title="Attack">⚔ ${atk}</span>` +
      `<span class="keywords">${keywordLine(def)}</span>` +
      `<span class="stat hp${hurt ? ' hurt' : ''}" title="Health">♥ ${hp}</span></div>`
    : `<div class="card-stats"><span class="keywords">✦ Spell</span><span class="keywords">${suit.label}</span></div>`;
  const badges =
    (minion && minion.guard ? '<span class="guard-badge">⛨ GUARD</span>' : '') +
    (minion && minion.shield ? '<span class="shield-badge">◈ SHIELD</span>' : '');
  return `<article class="card ${def.suit} ${def.kind} ${classes}" data-uid="${minion ? minion.uid : ''}" data-card="${def.id}">` +
    badges +
    `<div class="card-head"><span class="cost-gem" title="Ember cost">${def.cost}</span>` +
    `<span class="card-name">${def.name}</span><span class="suit-glyph" title="${suit.label}">${suit.glyph}</span></div>` +
    `<div class="card-art">${def.art}</div>` +
    `<div class="card-text">${def.text}</div>` +
    stats +
    (keyNum ? `<span class="key-num">${keyNum}</span>` : '') +
    `</article>`;
}

function heroHtml(state, side) {
  const s = state[side];
  const isRival = side === 'enemy';
  const pips = Array.from({ length: s.maxEnergy }, (_, i) =>
    `<span class="${i < s.energy ? '' : 'spent'}">▲</span>`).join('');
  return `<div class="hero-top">` +
    `<div class="portrait">${isRival ? '♛' : '♞'}</div>` +
    `<div><div class="hero-name">${s.hero}</div>` +
    `<div class="hero-sub">${isRival ? 'RIVAL HERO' : 'YOUR HERO'} · deck ${s.deck.length} · hand ${s.hand.length}</div></div>` +
    `<div class="hp-orb" title="Hero health">${s.hp}</div></div>` +
    `<div class="hp-bar"><div class="hp-fill" style="width:${Math.max(0, (s.hp / s.maxHp) * 100)}%"></div></div>` +
    `<div class="hero-meta"><span>Health ${s.hp} / ${s.maxHp}</span>` +
    `<span class="ember-pips" title="Ember">${pips || '—'} ${s.energy}/${s.maxEnergy}</span></div>`;
}

function boardHtml(state, side, view) {
  const board = state[side].board;
  if (!board.length) return '<div class="empty-slot">✧</div>'.repeat(3);
  return board.map((m) => {
    const classes = [];
    if (side === 'player' && canAttack(state, 'player', m) && view.selectedUid !== m.uid) classes.push('ready');
    if (view.selectedUid === m.uid) classes.push('selected');
    if (view.targetUids.has(m.uid)) classes.push('targetable');
    if (m.exhausted && state.phase === 'playing') classes.push('exhausted');
    if (m.guard) classes.push('guard');
    if (m.justPlayed) classes.push('slammed');
    return cardHtml(m.cardId, { minion: m, classes: classes.join(' ') });
  }).join('');
}

function overlayHtml(state) {
  if (state.phase === 'title') {
    const fan = ['phoenix-warden', 'abyss-leviathan', 'wildwood-champion']
      .map((id) => cardHtml(id)).join('');
    return `<div class="panel">
      <p class="kicker">A CARD BATTLER OF EMBER &amp; TIDE</p>
      <h2>EMBERFALL<br>DUELS</h2>
      <p class="tagline">Build a board, break the rival hero. First hero to 0 health falls.</p>
      <div class="fan">${fan}</div>
      <div class="rules">
        <div><b>▲ Spend ember</b>Your ember grows by 1 every turn. Play minions and spells from your hand.</div>
        <div><b>⚔ Attack</b>Ready minions glow green. Click one, then a target — Guards must be cleared first.</div>
        <div><b>★ Combine suits</b>Shields, Rush, storms and second dawns: every hand is a decision.</div>
      </div>
      <button class="big-button" id="overlay-button" type="button">▶ Start Duel</button>
    </div>`;
  }
  if (state.phase === 'over') {
    const won = state.winner === 'player';
    const fan = (won ? ['phoenix-warden', 'comet-sage', 'wildwood-champion'] : ['abyss-leviathan', 'void-duelist', 'storm-herald'])
      .map((id) => cardHtml(id)).join('');
    return `<div class="panel">
      <p class="kicker">${won ? 'THE RIVAL HERO FALLS' : 'YOUR HERO FALLS'}</p>
      <h2 class="${won ? '' : 'defeat'}">${won ? '★ VICTORY ★' : 'DEFEAT'}</h2>
      <p class="tagline">${won
        ? 'Ember wins the day. Vesper bows beneath a rain of sparks.'
        : 'The tide closes over the table. Shuffle up and take revenge.'}</p>
      <div class="fan">${fan}</div>
      <p class="final-score">Final health — You ${Math.max(0, state.player.hp)} ♥ · Rival ${Math.max(0, state.enemy.hp)} ♥ · ${state.turn} turns</p>
      <button class="big-button" id="overlay-button" type="button">↻ Duel Again</button>
    </div>`;
  }
  return '';
}

/** Wire DOM events once; handlers decide what clicks mean. */
export function createUI(handlers) {
  $('player-hand').addEventListener('click', (e) => {
    const el = e.target.closest('[data-hand-index]');
    if (el) handlers.onHandCard(Number(el.dataset.handIndex));
  });
  for (const side of ['player', 'enemy']) {
    $(`${side}-board`).addEventListener('click', (e) => {
      const el = e.target.closest('[data-uid]');
      if (el && el.dataset.uid) handlers.onBoardMinion(side, Number(el.dataset.uid));
    });
    $(`${side}-hero`).addEventListener('click', () => handlers.onHero(side));
  }
  $('end-turn').addEventListener('click', () => handlers.onEndTurn());
  $('overlay').addEventListener('click', (e) => {
    if (e.target.id === 'overlay-button') handlers.onOverlayButton();
  });

  return function render(state, view) {
    $('enemy-hero').innerHTML = heroHtml(state, 'enemy');
    $('player-hero').innerHTML = heroHtml(state, 'player');
    $('enemy-hero').classList.toggle('targetable', !!view.heroTarget);
    $('player-hero').classList.remove('targetable');

    $('enemy-hand').innerHTML =
      state.enemy.hand.map(() => '<div class="card-back">▲</div>').join('') +
      `<span class="hand-count">${state.enemy.hand.length} cards</span>`;

    $('enemy-board').innerHTML = boardHtml(state, 'enemy', view);
    $('player-board').innerHTML = boardHtml(state, 'player', view);

    $('player-hand').innerHTML = state.player.hand.map((id, i) => {
      const playable = canPlay(state, 'player', i);
      const classes = [
        playable ? 'playable' : 'unplayable',
        view.pendingIndex === i ? 'pending' : '',
        view.dealtIndex === i ? 'dealt' : '',
      ].join(' ');
      return cardHtml(id, { classes, keyNum: i + 1 }).replace(
        '<article ', `<article data-hand-index="${i}" `);
    }).join('');

    const banner = $('turn-banner');
    if (state.phase === 'playing') {
      banner.textContent = state.active === 'player' ? `YOUR TURN · ${state.turn}` : 'RIVAL TURN';
      banner.classList.toggle('rival-turn', state.active !== 'player');
    } else {
      banner.textContent = state.phase === 'title' ? 'READY TO DUEL' : 'DUEL OVER';
      banner.classList.remove('rival-turn');
    }
    $('end-turn').disabled = !(state.phase === 'playing' && state.active === 'player');
    $('message').textContent = view.message || state.lastEvent || 'Welcome to Emberfall.';
    $('log').innerHTML = state.log.slice(-6).map((line) => `<div>${line}</div>`).join('');
    $('overlay').innerHTML = overlayHtml(state);
    $('status').textContent = view.message || state.lastEvent || '';
  };
}
