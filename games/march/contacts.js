/* Contact composition: fixed normal scene sizes, never size figures to reach.
   Only translation varies with the action. No limb warping. */
(function () {
  'use strict';
  const heroine = {
    hand: { pose: 'hand', point: [267, 250] },
    stroke: { pose: 'stroke-head', point: [270, 82] },
    comb: { pose: 'comb', point: [230, 218] }
  };
  // Horse points are on the lowered-head (happy) sprites, in 800×540 pixels.
  const horses = {
    1: { hand: [243, 278], stroke: [221, 179], comb: [190, 285] },
    2: { hand: [245, 280], stroke: [223, 181], comb: [191, 287] },
    3: { hand: [245, 282], stroke: [223, 181], comb: [190, 287] },
    4: { hand: [245, 283], stroke: [223, 183], comb: [194, 289] },
    5: { hand: [247, 278], stroke: [225, 180], comb: [199, 286] }
  };
  function layout(width, height, horseID, actionID, mobile = width <= 600) {
    const hero = heroine[actionID], target = horses[horseID][actionID];
    const horseScale = height * (mobile ? .65 : .77) / 540;
    const scale = height * (mobile ? .54 : .64) / 510;
    const horse = { x: width * .26, y: height * (mobile ? .24 : .16), scale: horseScale };
    // A tiny breathing gap at the muzzle, not an arm intersecting the face.
    const gap = actionID === 'hand' ? 13 * scale + 2 : 0;
    const person = { x: horse.x + target[0] * horseScale - hero.point[0] * scale - gap,
      y: horse.y + target[1] * horseScale - hero.point[1] * scale, scale };
    return { horse, hero: person, pose: hero.pose, point: hero.point, target, gap };
  }
  function create(scene, hero, horse) {
    let active = null;
    function reset() {
      active = null;
      delete scene.dataset.contact;
      for (const image of [hero, horse])
        for (const property of ['left', 'top', 'bottom', 'width', 'height']) image.style.removeProperty(property);
    }
    function position() {
      if (!active || !scene.clientWidth) return;
      const result = layout(scene.clientWidth, scene.clientHeight, active.horse, active.action, innerWidth <= 600);
      for (const [image, transform, size] of [[hero, result.hero, [320, 510]], [horse, result.horse, [800, 540]]]) {
        image.style.left = `${transform.x}px`; image.style.top = `${transform.y}px`;
        image.style.bottom = 'auto';
        image.style.width = `${size[0] * transform.scale}px`;
        image.style.height = `${size[1] * transform.scale}px`;
      }
    }
    new ResizeObserver(position).observe(scene);
    function apply(horseID, actionID) {
      reset();
      if (!heroine[actionID]) return null;
      active = { horse: horseID, action: actionID };
      scene.dataset.contact = actionID;
      position();
      return heroine[actionID].pose;
    }
    return Object.freeze({ reset, apply });
  }
  window.YilkiContacts = Object.freeze({ create, layout });
})();
