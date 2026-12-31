/* Deterministic side-scrolling physics. No rendering, timers or automatic motion. */
(function (root) {
  'use strict';
  const SEGMENT = 1300, COUNT = 15, END = SEGMENT * COUNT;
  const SPEED = 265, GRAVITY = 1350, JUMP = 565, DOUBLE = 605;
  const names = ['Крыши Плаки', 'Анафиотика', 'Античные Афины', 'Монастираки',
    'Булочная с тиропитой', 'Церковный двор', 'Тишина храма', 'Афинский университет',
    'Университетские ступени', 'Вход в метро', 'Афинское метро', 'Порт Пирея',
    'Море и Микролимано', 'Улицы у моря', 'Дорога домой'];
  function level() {
    const platforms = [];
    for (let scene = 0; scene < COUNT; scene++) {
      const base = scene * SEGMENT;
      const heights = scene % 3 === 0 ? [520, 450, 395, 470]
        : scene % 3 === 1 ? [520, 465, 500, 430] : [520, 470, 410, 465];
      for (const [i, x, width] of [[0, 0, 285], [1, 385, 220], [2, 735, 245], [3, 1100, 200]]) {
        platforms.push({ id: platforms.length, scene, x: base + x, y: heights[i], width,
          stairs: scene === 8 && i === 1,
          art: scene === 8 && i === 1 ? 7 : i === 0 ? 2 : i === 1 ? 1 : i === 2 ? 4 : 5 });
      }
    }
    // Last roof is broad enough to stop, sit, then celebrate.
    platforms.push({ id: platforms.length, scene: 14, x: END, y: 520, width: 650, art: 8 });
    return platforms;
  }
  function initial() {
    return { x: 110, y: 520, vy: 0, grounded: true, jumps: 0, jumpBuffer: 0,
      coyote: .1, moving: false, pose: 'sit', poseTime: 0, idle: 2,
      time: 0, checkpoint: 0, visited: 1, falls: 0, won: false, winTime: 0,
      landing: 0, prep: 0, mishap: 0, braking: 0, facing: 1 };
  }
  function requestJump(s) { if (!s.won) s.jumpBuffer = .13; }
  function surfaces(p) {
    if (!p.stairs) return [p];
    const split = p.width * .485;
    return [{ ...p, width: split, y: p.y + 62 * p.width / 371 },
      { ...p, x: p.x + split, width: p.width - split }];
  }
  function jump(s) {
    if (s.grounded || s.coyote > 0) {
      s.vy = -JUMP; s.jumps = 1; s.prep = .1;
    } else if (s.jumps < 2) {
      s.vy = -DOUBLE; s.jumps = 2; s.prep = 0;
    } else return false;
    s.grounded = false; s.coyote = 0; s.landing = 0; s.jumpBuffer = 0;
    return true;
  }
  function respawn(s, platforms) {
    const roof = platforms[s.checkpoint * 4];
    s.x = roof.x + 90; s.y = roof.y; s.vy = 0; s.grounded = true;
    s.jumps = 0; s.jumpBuffer = 0; s.prep = 0; s.mishap = .65;
    s.falls++; s.idle = 0; s.moving = false;
  }
  function update(s, input, dt, platforms) {
    dt = Math.min(Math.max(dt, 0), 1 / 60);
    s.time += dt; s.poseTime += dt;
    if (s.won) {
      s.winTime += dt; s.moving = false; pose(s, 'sit'); return;
    }
    const direction = Number(!!input.right) - Number(!!input.left);
    const moving = direction !== 0 && s.mishap <= 0;
    if (s.moving && (!moving || direction !== s.facing) && s.grounded) s.braking = .55;
    if (moving) s.facing = direction;
    s.moving = moving;
    s.idle = moving ? 0 : s.idle + dt;
    for (const key of ['jumpBuffer', 'landing', 'mishap', 'braking']) s[key] = Math.max(0, s[key] - dt);
    s.coyote = s.grounded ? .1 : Math.max(0, s.coyote - dt);
    if (s.jumpBuffer > 0 && s.mishap <= 0) jump(s);
    const oldY = s.y;
    if (s.prep > 0) s.prep = Math.max(0, s.prep - dt);
    else {
      if (moving) s.x = Math.max(55, s.x + direction * SPEED * dt);
      if (!s.grounded) { s.vy += GRAVITY * dt; s.y += s.vy * dt; }
    }
    if (s.grounded) {
      // The supplied two-step asset has two real top surfaces. A low step is
      // climbed naturally rather than letting paws pass through its riser.
      for (const p of platforms.filter(p => p.stairs)) {
        const [lower, upper] = surfaces(p);
        if (moving && direction > 0 && Math.abs(s.y - lower.y) < 1 && s.x + 18 >= upper.x
          && s.x < upper.x + upper.width) s.y = upper.y;
        if (moving && direction < 0 && Math.abs(s.y - upper.y) < 1
          && s.x + 18 < upper.x && s.x >= lower.x - 18) s.y = lower.y;
      }
      const under = platforms.some(p => surfaces(p).some(top => s.x + 18 >= top.x
        && s.x - 18 <= top.x + top.width && Math.abs(s.y - top.y) < 1));
      if (!under) { s.grounded = false; s.jumps = 1; }
    }
    if (!s.grounded && s.vy >= 0) {
      const landed = platforms.flatMap(surfaces).filter(p => s.x + 18 > p.x && s.x - 18 < p.x + p.width
        && oldY <= p.y + 1 && s.y >= p.y).sort((a, b) => a.y - b.y)[0];
      if (landed) {
        s.y = landed.y; s.vy = 0; s.grounded = true; s.jumps = 0; s.coyote = .1;
        s.landing = .32;
        if (landed.id % 4 === 0) s.checkpoint = Math.max(s.checkpoint, Math.min(14, landed.scene));
      }
    }
    s.visited = Math.max(s.visited, Math.min(COUNT, Math.floor(s.x / SEGMENT) + 1));
    if (s.y > 810) respawn(s, platforms);
    if (s.x >= END + 160 && s.grounded) { s.won = true; s.winTime = 0; }
    if (s.mishap > 0) pose(s, 'mishap');
    else if (s.prep > 0) pose(s, 'prepare');
    else if (!s.grounded) pose(s, s.vy < -150 ? (s.jumps === 2 ? 'double' : 'jump') : s.vy < 130 ? 'apex' : 'fall');
    else if (s.landing > .18) pose(s, 'land');
    else if (s.landing > 0) pose(s, 'compress');
    else if (s.braking > 0) pose(s, 'brake');
    else if (moving) pose(s, `run-${Math.floor(s.time * 7) % 4 + 1}`);
    else pose(s, s.idle > 1.25 ? 'sit' : 'stand');
  }
  function pose(s, value) { if (s.pose !== value) { s.pose = value; s.poseTime = 0; } }
  root.MayEngine = Object.freeze({ SEGMENT, COUNT, END, SPEED, GRAVITY, JUMP, DOUBLE,
    names, level, surfaces, initial, requestJump, update });
})(typeof window === 'undefined' ? globalThis : window);
