/* Candle Crypt: Melt — © 2026 Zengrove Games. All rights reserved.
   Achievements and flame colours. Everything is worked out from the save, nothing is counted twice.
   The flame colours are the same as in Candle Crypt. */
const Ach = (() => {
  const FLAMES = [
    { id: 'orange', name: 'Orange', o: '#ff8a1e', i: '#ffe38a' },
    { id: 'white', name: 'White', o: '#e8eeff', i: '#ffffff' },
    { id: 'blue', name: 'Blue', o: '#3d8bff', i: '#c4e6ff' },
    { id: 'purple', name: 'Purple', o: '#a25cff', i: '#ecd2ff' },
    { id: 'red', name: 'Red', o: '#e3262f', i: '#ffb38a' },
    { id: 'green', name: 'Green', o: '#38c964', i: '#d8ffcc' },
    { id: 'gold', name: 'Gold', o: '#ffc21a', i: '#fff4b8' },
    { id: 'black', name: 'Black', o: '#160c1c', i: '#6a46b8', halo: '#8a63d8' },
    { id: 'rainbow', name: 'Rainbow', o: null, i: null }
  ];
  const flames = l => Store.get('flames')[l.id] || 0, stat = k => () => Store.get('stats')[k] || 0;
  const by = look => CHAPTERS.find(c => c.look === look), solved = look => () => by(look).levels.filter(l => flames(l) & 1).length;
  const with_ = bit => () => LEVELS.filter(l => flames(l) & bit).length;
  const total = () => LEVELS.reduce((n, l) => n + [1, 2, 4].filter(b => flames(l) & b).length, 0);
  // the best times of these levels together, or null while one of them has no time yet
  const clock = ls => { const t = Store.get('time'); return ls.every(l => t[l.id]) ? ls.reduce((n, l) => n + t[l.id], 0) : null; };
  const under = (ls, max) => { const t = clock(ls); return t !== null && t < max; };

  const all = LEVELS.length, flamesAll = all * 3, part = n => Math.round(flamesAll * n / 4); // the goals follow the number of levels; the ids stay as they were
  const longest = Math.max(...CHAPTERS.map(c => c.levels.length)), CHAPTER = longest * 15, GAME = all * 18; // seconds
  const chapter = (id, name, flame) => [id, name, `Solve every level of ${by(id).name}`, by(id).levels.length, solved(id), flame]; // the id is the look of the chapter

  // value() counts up to goal; with a flame, the colour is the reward
  const DEFS = [
    chapter('crypt', 'Out of the Crypt'),
    chapter('caverns', 'Past the Roots'),
    chapter('crystal', 'Through the Crystal', 'blue'),
    chapter('magma', 'Fireproof', 'red'),
    chapter('hollow', 'In One Side, Out the Other'),
    chapter('wind', 'Against the Wind'),
    chapter('core', 'The Heart Burns Again', 'gold'),
    ['flames30', 'Warm Glow', `Collect ${part(1)} flames`, part(1), total, 'white'],
    ['flames60', 'Bright Hall', `Collect ${part(2)} flames`, part(2), total, 'purple'],
    ['flames90', 'Bonfire', `Collect ${part(3)} flames`, part(3), total, 'green'],
    ['flames120', 'It Never Went Out', `Collect all ${flamesAll} flames`, flamesAll, total, 'rainbow'],
    ['ember1', 'First Ember', 'Carry an ember out of a level', 1, with_(2)],
    ['ember20', 'Ember Keeper', `Carry the ember out of ${all / 2} levels`, all / 2, with_(2)],
    ['ember40', 'Every Last Ember', `Carry the ember out of all ${all} levels`, all, with_(2)],
    ['steps10', 'Not a Step Wasted', 'Solve 10 levels in the fewest steps', 10, with_(4)],
    ['triple', 'Three at Once', 'Earn all three flames of a level in one go', 1, stat('triple')],
    ['thread', 'By a Thread', 'Reach the stairs with 1 wax left', 1, stat('thread')],
    ['spare', 'Wax to Spare', 'Reach the stairs with 8 wax or more', 1, stat('spare')],
    ['sure', 'Sure-Footed', 'Solve 10 levels without a single undo', 10, with_(8)],
    ['own', 'On Your Own', 'Solve 20 levels without ever using a hint there', 20, with_(16)],
    ['quick', 'Quick Wick', 'Solve a level in under 10 seconds', 1, () => LEVELS.some(l => (Store.get('time')[l.id] || 99) < 10) ? 1 : 0],
    ['race', 'Race the Dark', `Best times of one chapter under ${UI.clock(CHAPTER)} together`, 1, () => CHAPTERS.some(c => under(c.levels, CHAPTER)) ? 1 : 0],
    ['sunset', 'Faster Than the Sunset', `Best times of all ${all} levels under ${UI.clock(GAME)} together`, 1, () => under(LEVELS, GAME) ? 1 : 0],
    ['sealed', 'Nothing Left Sealed', `Solve all ${ROOMS.length} Sealed Rooms`, ROOMS.length, () => ROOMS.filter(l => flames(l) & 1).length, 'black'],
    ['burnt', 'Burnt Out', 'Run out of wax for the first time', 1, stat('burnt')],
    ['lamps', 'Lamplighter', 'Light 50 torches', 50, stat('torch')],
    ['walk', 'The Long Walk', 'Take 1,000 steps', 1000, stat('steps')]
  ].map(([id, name, text, goal, value, flame]) => ({ id, name, text, goal, value, flame }));

  return {
    DEFS, FLAMES, total, clock,
    embers: with_(2), // levels whose ember was carried out: they are counted, never spent
    // marks what was just earned and returns it
    check() {
      const got = Store.get('got'), fresh = DEFS.filter(d => !got[d.id] && d.value() >= d.goal);
      for (const d of fresh) got[d.id] = 1;
      if (fresh.length) Store.save();
      return fresh;
    },
    has: id => id === 'orange' || !!Store.get('kept')[id] || DEFS.some(d => d.flame === id && Store.get('got')[d.id]),
    source: id => DEFS.find(d => d.flame === id),
    flame: id => FLAMES.find(f => f.id === id) || FLAMES[0]
  };
})();
