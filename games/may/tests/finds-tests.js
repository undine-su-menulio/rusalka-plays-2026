function testMayFinds(w = window) {
  const E = w.MayEngine, F = w.MayFinds, P = E.level();
  let assertions = 0;
  const assert = (value, message) => { assertions++; if (!value) throw Error(message); };
  const f = F.create(P, 42), cat = E.initial();
  const expected = Object.fromEntries(F.kinds.map(kind => [kind, f.items.filter(i => i.kind === kind).length]));
  assert(f.items.length >= 29 && f.items.length <= 31 && f.total === 0, 'Sparse randomized discoveries with small groups');
  for (const kind of F.kinds) assert(expected[kind] >= 5, `Every walk includes ${kind} discoveries`);
  assert(JSON.stringify(f) === JSON.stringify(F.create(P, 42)), 'Seeded layout is reproducible for diagnostics');
  const sequence = finds => finds.items.slice().sort((a, b) => a.x - b.x).map(i => i.kind).join(',');
  assert(sequence(f) !== sequence(F.create(P, 7)), 'New seeds change the encounter order');
  assert(f.items.some(i => i.facing === -1) && f.items.some(i => i.facing === 1), 'Creatures face both directions');
  for (const kind of ['pigeon', 'butterfly']) assert(f.items.some(i => i.kind === kind && f.items.some(j => j.id !== i.id && j.kind === kind && j.scene === i.scene && Math.abs(j.x - i.x) <= 45 && j.facing !== i.facing)), `Opposite-facing ${kind} group`);
  const districts = Array.from({ length: 15 }, (_, scene) => f.items.filter(i => i.scene === scene).length);
  assert(districts.filter(n => n === 0).length === 3 && new Set(districts).size >= 4, 'Quiet districts and varied clusters, not a repeated platform pattern');
  const emptyPlatforms = P.filter(p => !f.items.some(i => i.x >= p.x && i.x <= p.x + p.width));
  assert(emptyPlatforms.length > P.length / 2, 'Most platforms have no discoveries');
  assert(f.items.some(i => !P.some(p => i.x >= p.x && i.x <= p.x + p.width)), 'Some airborne finds lie above gaps');
  for (let i = 0; i < 1200; i++) F.update(f, cat, 1 / 120);
  assert(f.total === 0 && cat.x === 110, 'Resting at the start does not collect or move the cat');
  const remote = F.create(P, 7);
  const pigeon = remote.items.find(i => i.kind === 'pigeon');
  remote.items = [pigeon];
  cat.x = pigeon.x; cat.y = pigeon.y - 500;
  F.update(remote, cat, 1 / 120);
  assert(remote.total === 0, 'Passing far above a pigeon does not trigger it');
  cat.y = pigeon.y; cat.x = pigeon.x - 40;
  F.update(remote, cat, 1 / 120);
  assert(remote.counts.pigeon === 1 && pigeon.collected, 'Nearby pigeon takes off once');
  const flight = F.position(pigeon, remote.time + .8);
  assert(flight.x > pigeon.x && flight.y < pigeon.y, 'Pigeon flies up and away, not into the cat');
  F.update(remote, cat, .1);
  assert(remote.total === 1, 'Returning to a pigeon cannot duplicate its discovery');
  assert(F.appearance(pigeon, pigeon.collectedAt + 2.1, false) === null, 'Pigeon leaves cleanly');
  const seen = new Set();
  for (const item of f.items) {
    const at = F.position(item, f.time);
    cat.x = at.x; cat.y = item.kind === 'pigeon' || item.kind === 'sunlight' ? at.y : at.y + 62;
    cat.mishap = 0; cat.won = false;
    F.update(f, cat, 1 / 120);
    const total = f.total;
    F.update(f, cat, 1 / 120);
    assert(f.total === total && item.collected, `Discovery ${item.id} is collected once`);
    for (let n = 0; n < 100; n++) {
      const copy = { ...item, collected: false };
      const view = F.appearance(copy, n / 50, false);
      seen.add(`${item.kind}-${view.frame}`);
    }
    for (const t of [.03, .2, .34, .55]) {
      const view = F.appearance(item, item.collectedAt + t, false);
      seen.add(`${item.kind}-${view.frame}`);
    }
  }
  assert(f.total === f.items.length && F.kinds.every(kind => f.counts[kind] === expected[kind]), 'All types can be discovered');
  assert(seen.size === 24, 'All twenty-four supplied frames have animation roles');
  assert(F.create(P).total === 0 && F.create(P).items.every(i => !i.collected), 'A new walk resets discoveries');
  const firstKinds = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const sample = F.create(P, seed);
    firstKinds.add(sample.items[0].kind);
    assert(sample.items.length >= 29 && sample.items.length <= 31, `Sparse count for seed ${seed}`);
    for (const item of sample.items.filter(i => i.kind === 'pigeon' || i.kind === 'sunlight')) {
      const support = P.find(p => p.id === item.platformId);
      assert(E.surfaces(support).some(top => item.x >= top.x && item.x <= top.x + top.width && Math.abs(item.y - top.y) <= 2.1), `Grounded discovery has real support: seed ${seed}, item ${item.id}`);
    }
    F.update(sample, E.initial(), 1 / 120);
    assert(sample.total === 0, `No automatic starting pickup for seed ${seed}`);
  }
  assert(firstKinds.size === 4, 'The first discovery is not always the same species');
  const winning = E.initial(), empty = F.create(P);
  winning.x = E.END + 165; winning.y = 520;
  E.update(winning, {}, 1 / 120, P); F.update(empty, winning, 1 / 120);
  assert(winning.won && empty.total === 0, 'Completion never requires collecting anything');
  return { passed: true, assertions, items: f.items.length, frames: seen.size };
}
