/* Runs in either the real page or an offline Edge fixture. */
function testMayEngine(w = window) {
  const E = w.MayEngine, P = E.level();
  let assertions = 0;
  const assert = (value, label) => { assertions++; if (!value) throw Error(label); };
  const advance = (s, seconds, right = false) => {
    for (let i = 0; i < Math.ceil(seconds * 120); i++) E.update(s, { right }, 1 / 120, P);
  };
  const s = E.initial();
  advance(s, 20);
  assert(s.x === 110 && s.y === 520 && s.pose === 'sit', 'No automatic movement or falling while resting');
  advance(s, .2, true);
  assert(s.x > 150 && s.pose.startsWith('run-'), 'Right input starts running');
  const x = s.x;
  advance(s, .05);
  assert(s.x === x && s.pose === 'brake', 'Release stops immediately and plays braking pose');
  advance(s, .3); assert(s.pose === 'brake', 'Braking stays visible long enough to recognize');
  advance(s, .3); assert(s.pose === 'stand', 'Side standing pose after stopping');
  advance(s, 1); assert(s.pose === 'sit', 'Front-facing seated rest');
  const back = E.initial();
  for (let i = 0; i < 24; i++) E.update(back, { left: true }, 1 / 120, P);
  assert(back.x < 110 && back.facing === -1, 'Left arrow moves left and turns the cat');
  for (let i = 0; i < 600; i++) E.update(back, { left: true }, 1 / 120, P);
  assert(back.x === 55 && back.grounded, 'Left boundary is safe');
  const still = back.x;
  advance(back, .4);
  assert(back.x === still && back.pose === 'brake', 'Backward run stops immediately with a readable braking pose');
  E.update(back, { left: true, right: true }, 1 / 120, P);
  assert(back.x === still && !back.moving, 'Opposing directions cancel');
  const stair = P.find(p => p.stairs), [lower, upper] = E.surfaces(stair);
  const down = E.initial(); down.x = upper.x + 20; down.y = upper.y;
  for (let i = 0; i < 30; i++) E.update(down, { left: true }, 1 / 120, P);
  assert(down.grounded && Math.abs(down.y - lower.y) < 1, 'Stairs can be descended when returning left');
  E.requestJump(s); advance(s, 1 / 120);
  assert(s.pose === 'prepare' && s.jumps === 1, 'Anticipation precedes first jump');
  advance(s, .13); assert(s.y < 520 && s.pose === 'jump', 'First upward jump');
  E.requestJump(s); advance(s, 1 / 120);
  assert(s.jumps === 2 && s.pose === 'double', 'Second press creates double jump');
  const vy = s.vy;
  E.requestJump(s); advance(s, 1 / 120);
  assert(s.jumps === 2 && s.vy > vy, 'Third press cannot create a third jump');
  const airborne = new Set();
  for (let i = 0; i < 250; i++) { E.update(s, { right: false }, 1 / 120, P); airborne.add(s.pose); }
  assert(s.grounded && s.y === 520 && s.jumps === 0, 'Jump lands and resets airborne presses');
  for (const pose of ['apex', 'fall', 'land', 'compress']) assert(airborne.has(pose), `Pose used: ${pose}`);
  const fallen = E.initial(); fallen.x = 650; fallen.y = 820; fallen.grounded = false;
  advance(fallen, 1 / 120);
  assert(fallen.falls === 1 && fallen.grounded && fallen.x === 90 && fallen.pose === 'mishap', 'Fall is a gentle checkpoint return');
  const saved = E.initial(); saved.checkpoint = 8; saved.x = 11200; saved.y = 820; saved.grounded = false;
  advance(saved, 1 / 120);
  assert(saved.x === E.SEGMENT * 8 + 90 && saved.y === 520, 'Checkpoint belongs to the reached district');
  const complete = E.initial(), seen = new Set(['sit', 'stand', 'brake', 'double', 'mishap']);
  let frames = 0;
  while (!complete.won && frames < 30000) {
    const platform = P.find(p => E.surfaces(p).some(top => complete.x >= top.x - 18 && complete.x <= top.x + top.width + 18 && Math.abs(complete.y - top.y) < 1));
    if (complete.grounded && platform && complete.x > platform.x + platform.width - 45) E.requestJump(complete);
    E.update(complete, { right: true }, 1 / 120, P);
    seen.add(complete.pose); frames++;
  }
  assert(complete.won && complete.visited === 15, 'Entire fifteen-scene route is completable');
  assert(complete.falls === 0, 'Every gap and elevation is reachable without a fall');
  assert(complete.checkpoint === 14, 'All district checkpoints can be reached');
  assert(seen.size === 15, 'All fifteen supplied poses have gameplay roles');
  const finishX = complete.x;
  advance(complete, 3, true);
  assert(complete.x === finishX && complete.pose === 'sit' && complete.winTime >= 2.5, 'Final rest before completion overlay');
  return { passed: true, assertions, routeSeconds: Math.round(frames / 120), poses: seen.size, scenes: 15 };
}
