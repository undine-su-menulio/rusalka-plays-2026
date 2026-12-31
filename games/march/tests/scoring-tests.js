/* Shared by real file:// Edge smoke and the browser suite. */
function testMarchScoring(w = window) {
  const { YilkiEngine: engine, YILKI_DATA: data } = w;
  const d = w.document, $ = id => d.getElementById(id);
  let assertions = 0;
  const assert = (value, label) => { assertions++; if (!value) throw Error(label); };
  const action = id => data.actions.find(item => item.id === id);
  // Deterministic fixtures only for tests; production coats have no personality.
  const personalities = [
    { favorite: 'comb', hated: 'carrot' }, { favorite: 'sit', hated: 'stroke' },
    { favorite: 'carrot', hated: 'comb' }, { favorite: 'call', hated: 'apple' },
    { favorite: 'stroke', hated: 'call' }
  ];
  const pairs = new Set();
  for (let f = 0; f < data.actions.length; f++) {
    for (let h = 0; h < data.actions.length - 1; h++) {
      const draws = [(f + .5) / 7, (h + .5) / 6];
      const p = engine.personality(data.actions, () => draws.shift());
      assert(p.favorite !== p.hated, 'Random preferences always distinct');
      pairs.add(`${p.favorite}/${p.hated}`);
    }
  }
  assert(pairs.size === 42, 'Every ordered preference pair can be drawn');
  assert(data.horses.every(h => !('favorite' in h) && !('hated' in h)), 'Coats do not fix preferences');
  const horse = { favorite: 'stroke', hated: 'comb' };
  let state = engine.initial();
  const play = id => { const result = engine.play(state, horse, action(id)); state = result.state; return result; };
  assert(play('comb').delta === -4, 'Hated early contact stacks to -4');
  assert(play('comb').delta === -4, 'First repetition keeps both negative penalties');
  const repeated = play('comb');
  assert(repeated.delta === -3, 'Step three: hated and repeated penalties stack, no early penalty');
  assert(state.trust === -11, 'No zero floor');
  assert(!repeated.reasons.some(reason => reason.code === 'early'), 'Contact allowed on step three');
  assert(play('apple').delta === 1, 'Changing action resets repeat');
  assert(play('apple').delta === 0, 'First repeat yields zero');
  assert(play('apple').delta === -1 && play('apple').delta === -1, 'All further consecutive repeats yield -1');
  assert(play('stroke').delta === 2, 'Favorite contact now allowed');
  assert(play('stroke').delta === 0, 'Favorite repeated: no positive reward');
  assert(play('stroke').delta === -1, 'Favorite third consecutive: -1');
  const early = engine.play(engine.initial(), horse, action('stroke'));
  assert(early.delta === -2, 'Early favorite has no positive bonus');
  assert(early.reasons.some(reason => reason.code === 'favorite' && reason.points === 0), 'Suppressed favorite bonus explained');
  assert(early.reasons.some(reason => reason.code === 'early'), 'Early contact explained');
  const before = JSON.stringify(state);
  engine.play(state, horse, action('sit'));
  assert(JSON.stringify(state) === before, 'Engine does not mutate previous state');

  // UI checks: visible separate reasons, live region, reactions, reset and victory.
  if (!$('meeting').hidden) $('change-horse').click();
  if (!$('welcome-screen').hidden) $('welcome-start').click();
  const start = (id, preferences = personalities[id - 1]) => {
    if (!$('meeting').hidden) $('change-horse').click();
    d.querySelector(`[name=horse][value="${id}"]`).click();
    const p = preferences;
    const favoriteIndex = data.actions.findIndex(a => a.id === p.favorite);
    const hatedIndex = data.actions.filter(a => a.id !== p.favorite).findIndex(a => a.id === p.hated);
    const random = w.Math.random;
    const draws = [.1, (favoriteIndex + .5) / 7, (hatedIndex + .5) / 6];
    w.Math.random = () => draws.length ? draws.shift() : .1;
    $('horse-name').value = 'Искра'; $('name-form').requestSubmit();
    w.Math.random = random;
    assert($('trust').textContent.includes('0 / 10'), 'New meeting resets trust');
    assert($('finish').hidden, 'Finish reset');
    assert(!$('finish').open && !d.body.classList.contains('finish-open'), 'Modal and scroll lock reset');
    assert(!$('action-history').children.length, 'History resets with each meeting');
  };
  const click = id => d.querySelector(`#actions [data-action="${id}"]`).click();
  const hasReason = code => !!d.querySelector(`#feedback-reasons [data-reason="${code}"]`);
  start(2);
  assert(!d.querySelector('.rules'), 'No advance disclosure of scoring rules');
  assert(!$('feedback').textContent.includes('шага 3'), 'No early-contact spoiler on meeting start');
  assert($('welcome-screen').textContent.includes('10 баллов доверия') && $('welcome-screen').textContent.includes('обнять'), 'Goal on welcome panel');
  assert(action('stroke').text === 'Погладить мордочку', 'Renamed face-stroking action');
  click('stroke');
  assert(hasReason('hated') && hasReason('early'), 'Both stacked deductions displayed');
  assert($('feedback-reasons').textContent.replace(/\u00a0/g, ' ').includes('Слишком рано! Лошадь к вам ещё не привыкла. Вы убираете руку и даёте ей пространство.'), 'Exact premature-contact hint');
  assert(parseFloat(w.getComputedStyle($('feedback')).fontSize) >= 18, 'Larger hint font');
  assert(parseFloat(w.getComputedStyle($('scene-caption')).fontSize) >= 18, 'Larger in-scene emotion caption');
  assert($('show-actions').getAttribute('aria-controls') === 'actions', 'Visible action guide has a target');
  assert($('feedback-reasons').textContent.includes('к\u00a0вам'), 'Dynamic hints bind prepositions');
  assert($('welcome-screen').textContent.includes('и\u00a0обнять'), 'Welcome binds conjunctions');
  assert(parseFloat(w.getComputedStyle($('feedback')).paddingLeft) >= 16, 'Feedback text has space from left border');
  assert($('feedback-summary').textContent.includes('−4'), 'Total -4 displayed');
  assert($('trust').textContent.includes('-4 / 10'), 'Negative trust displayed');
  assert($('horse-effects').dataset.mood === 'angry' && $('horse-effects').dataset.intensity === '2', 'Penalty drives stronger lightning');
  click('stroke'); assert(hasReason('repeat'), 'First consecutive repeat explained');
  click('stroke'); assert(hasReason('repeated') && !hasReason('early'), 'Third step no premature warning');
  start(1); click('comb');
  assert(hasReason('favorite') && hasReason('early'), 'Premature favorite explains both factors');
  assert($('feedback-summary').textContent.includes('−2'), 'No favorite reward for early contact');
  click('sit'); click('comb');
  assert(hasReason('favorite') && !hasReason('early'), 'Favorite permitted on third step');
  assert($('feedback-summary').textContent.includes('+2'), 'Favorite bonus displayed');
  assert($('horse-effects').dataset.mood === 'happy' && $('horse-effects').dataset.intensity === '2', 'Bonus drives stronger rainbow');
  click('comb'); assert(hasReason('repeat') && hasReason('favorite'), 'Repeated favorite explains lost bonus');
  assert($('feedback').getAttribute('aria-live') === 'polite', 'Accessible feedback');

  start(1);
  assert($('trust').closest('#scene'), 'Trust badge overlays scene');
  click('sit');
  assert($('scene').dataset.pose === 'curious', 'First accepted action shows interest');
  const sprite = $('horse').getAttribute('src');
  click('sit');
  assert($('horse').getAttribute('src') === sprite, 'Zero-point repeat leaves horse pose unchanged');
  assert($('horse-effects').dataset.active === 'false', 'Zero-point repeat has no effects');
  click('call');
  assert($('scene').dataset.pose === 'happy', 'Next accepted action shows pleasure');
  click('sit');
  assert($('scene').dataset.pose === 'curious', 'Accepted reactions alternate, repeats do not consume a turn');
  assert($('action-history').children.length === 4, 'Every action, including repeats, recorded');
  assert($('action-history').textContent.includes('+1') && $('action-history').textContent.includes('0'), 'History includes score changes');
  assert(!/обычное|ненавистное|любимое|слишком раннее/iu.test($('action-history').textContent), 'History contains no rule labels');

  start(4); click('apple');
  assert($('feedback-summary').textContent.includes('−2'), 'First meeting dislikes apples');
  start(4, { favorite: 'call', hated: 'carrot' }); click('apple');
  assert($('feedback-summary').textContent.includes('+1'), 'Same coat can like apples in a new meeting');
  click('call'); click('apple');
  assert($('feedback-summary').textContent.includes('+1'), 'Preferences stay fixed throughout a meeting');

  for (const h of data.horses) {
    const p = personalities[h.id - 1];
    start(h.id);
    const background = $('landscape').getAttribute('src');
    const safe = data.actions.filter(item => !item.close && item.id !== p.hated && item.id !== p.favorite);
    let turns = 0;
    while (!$('trust').textContent.includes('10 / 10') && turns < 30) {
      const nativeTimeout = w.setTimeout;
      // Advance only the end-pose hold in this synchronous scoring fixture.
      w.setTimeout = (callback, delay, ...args) => delay === 2500
        ? (callback(...args), 0) : nativeTimeout.call(w, callback, delay, ...args);
      try {
        click(safe[turns++ % 2].id);
      } finally { w.setTimeout = nativeTimeout; }
    }
    assert(turns === 10, 'Every horse can reach target with alternating ordinary actions');
    assert($('trust').textContent.includes('10 / 10'), 'Victory at ten');
    assert([...$('actions').children].every(button => button.disabled), 'No more actions after win');
    const feedback = $('feedback').textContent;
    click(safe[0].id);
    assert($('feedback').textContent === feedback, 'Finished round unchanged');
    assert($('finish-text').textContent.includes('Искра'), 'Horse name in ending');
    assert($('finish').open && $('finish').matches(':modal'), 'Completion opens above the game as a native modal');
    assert(w.getComputedStyle($('finish')).position === 'fixed', 'Ending stays in viewport rather than below history');
    assert(d.activeElement === $('finish-title'), 'Completion heading receives focus');
    assert(d.body.classList.contains('finish-open') && $('meeting').classList.contains('is-finishing'), 'Scene fades and page scrolling is locked');
    assert(!$('finish-art').hidden && $('finish-hug').getAttribute('src') === h.endingImage, 'Matching real embrace shown for each coat');
    const rect = $('finish').getBoundingClientRect();
    assert(rect.top >= -1 && rect.left >= -1 && rect.bottom <= w.innerHeight + 1, 'Completion overlay fits visible viewport');
    assert($('landscape').getAttribute('src') === background, 'Same background through victory');
    const won = { ...engine.initial(), won: true };
    assert(engine.play(won, h, action('sit')) === null, 'Engine refuses completed rounds');
  }
  $('finish-again').click();
  assert(!$('setup').hidden && $('meeting').hidden, 'New meeting button works');
  assert(!$('finish').open && !d.body.classList.contains('finish-open'), 'Leaving completion restores scrolling');
  return { assertions, horses: data.horses.length, passed: true };
}
