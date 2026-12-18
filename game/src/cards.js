// Card pool for Emberfall Duels. Four suits, told apart by colour and shape:
// Ember (triangle, red), Tide (circle, blue), Thorn (diamond, green), Star (star, violet).
// Every card is original: names, art glyphs and rules text were written for this game.

export const SUITS = {
  ember: { label: 'Ember', glyph: '▲', hue: '#e5484d' },
  tide: { label: 'Tide', glyph: '●', hue: '#3e8ef7' },
  thorn: { label: 'Thorn', glyph: '◆', hue: '#46a758' },
  star: { label: 'Star', glyph: '★', hue: '#8e6fd8' },
};

// kind: 'minion' | 'spell'. fx runs when the card is played (battlecry / spell effect).
// Keywords: guard (must be attacked first), rush (can attack at once),
// shield (ignores the first damage it takes).
export const CARDS = [
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', kind: 'minion', cost: 1, atk: 2, hp: 1, art: '♞', text: 'Rush. A spark with opinions.', rush: true },
  { id: 'ash-squire', name: 'Ash Squire', suit: 'ember', kind: 'minion', cost: 2, atk: 2, hp: 3, art: '♟', text: 'Battlecry: deal 1 damage to the enemy hero.', fx: { kind: 'heroDamage', amount: 1 } },
  { id: 'magma-brute', name: 'Magma Brute', suit: 'ember', kind: 'minion', cost: 5, atk: 6, hp: 5, art: '♜', text: 'Slow, loud, and mostly lava.' },
  { id: 'phoenix-warden', name: 'Phoenix Warden', suit: 'ember', kind: 'minion', cost: 6, atk: 5, hp: 7, art: '♛', text: 'Guard. Shield.', guard: true, shield: true },
  { id: 'tide-sprite', name: 'Tide Sprite', suit: 'tide', kind: 'minion', cost: 1, atk: 1, hp: 2, art: '♙', text: 'Battlecry: draw a card.', fx: { kind: 'draw', amount: 1 } },
  { id: 'reef-knight', name: 'Reef Knight', suit: 'tide', kind: 'minion', cost: 3, atk: 3, hp: 4, art: '♘', text: 'Guard.', guard: true },
  { id: 'storm-herald', name: 'Storm Herald', suit: 'tide', kind: 'minion', cost: 4, atk: 4, hp: 4, art: '♗', text: 'Battlecry: deal 2 damage to a random enemy minion.', fx: { kind: 'randomEnemyDamage', amount: 2 } },
  { id: 'abyss-leviathan', name: 'Abyss Leviathan', suit: 'tide', kind: 'minion', cost: 8, atk: 8, hp: 9, art: '♚', text: 'The deep sends its regards.' },
  { id: 'briar-cub', name: 'Briar Cub', suit: 'thorn', kind: 'minion', cost: 2, atk: 3, hp: 2, art: '♞', text: 'All thorns, no patience.' },
  { id: 'grove-mender', name: 'Grove Mender', suit: 'thorn', kind: 'minion', cost: 3, atk: 2, hp: 4, art: '♝', text: 'Battlecry: restore 4 health to your hero.', fx: { kind: 'heal', amount: 4 } },
  { id: 'thornback', name: 'Thornback Elder', suit: 'thorn', kind: 'minion', cost: 5, atk: 4, hp: 8, art: '♜', text: 'Guard.', guard: true },
  { id: 'wildwood-champion', name: 'Wildwood Champion', suit: 'thorn', kind: 'minion', cost: 7, atk: 7, hp: 7, art: '♛', text: 'Battlecry: your other minions gain +1/+1.', fx: { kind: 'buffBoard', amount: 1 } },
  { id: 'star-acolyte', name: 'Star Acolyte', suit: 'star', kind: 'minion', cost: 2, atk: 2, hp: 2, art: '♟', text: 'Shield.', shield: true },
  { id: 'void-duelist', name: 'Void Duelist', suit: 'star', kind: 'minion', cost: 4, atk: 5, hp: 3, art: '♘', text: 'Rush.', rush: true },
  { id: 'comet-sage', name: 'Comet Sage', suit: 'star', kind: 'minion', cost: 5, atk: 4, hp: 6, art: '♗', text: 'Battlecry: draw 2 cards.', fx: { kind: 'draw', amount: 2 } },
  { id: 'ember-bolt', name: 'Ember Bolt', suit: 'ember', kind: 'spell', cost: 2, art: '✦', text: 'Deal 3 damage to any character.', fx: { kind: 'targetDamage', amount: 3 }, needsTarget: true },
  { id: 'tidal-surge', name: 'Tidal Surge', suit: 'tide', kind: 'spell', cost: 3, art: '≈', text: 'Deal 2 damage to all enemy minions.', fx: { kind: 'aoeEnemy', amount: 2 } },
  { id: 'second-dawn', name: 'Second Dawn', suit: 'star', kind: 'spell', cost: 2, art: '☀', text: 'Restore 6 health. Draw a card.', fx: { kind: 'healDraw', amount: 6 } },
  { id: 'thorn-armor', name: 'Thorn Armor', suit: 'thorn', kind: 'spell', cost: 2, art: '❧', text: 'Give a friendly minion +2/+3 and Guard.', fx: { kind: 'buffTarget', atk: 2, hp: 3 }, needsTarget: 'friendly' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 24-card duelling deck: two copies of twelve cards, curve 1..8.
export const DECK_RECIPE = [
  'cinder-imp', 'tide-sprite', 'ash-squire', 'briar-cub', 'star-acolyte',
  'reef-knight', 'grove-mender', 'storm-herald', 'void-duelist',
  'magma-brute', 'thornback', 'comet-sage',
  'cinder-imp', 'tide-sprite', 'ash-squire', 'briar-cub', 'star-acolyte',
  'ember-bolt', 'tidal-surge', 'second-dawn', 'thorn-armor',
  'phoenix-warden', 'wildwood-champion', 'abyss-leviathan',
];
