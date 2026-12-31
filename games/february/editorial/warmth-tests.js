/* Run testFebruaryWarmth() after loading the current February game. */
function testFebruaryWarmth() {
  const assert = (value, label) => { if (!value) throw new Error(label); };
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:-10000px;top:0;width:360px;height:480px';
  document.body.append(canvas);
  const painter = new FebruaryAtmosphere(canvas);
  painter.configure({ enabled: false, active: false });
  function render(progress, time = 0) {
    painter.clear();
    painter.current.warm = progress;
    painter.drawWarmth(0, time);
    return painter.context.getImageData(0, 0, canvas.width, canvas.height).data;
  }
  function alpha(bytes) {
    let total = 0, maximum = 0;
    for (let index = 3; index < bytes.length; index += 4) {
      total += bytes[index]; maximum = Math.max(maximum, bytes[index]);
    }
    return { total, maximum };
  }
  try {
    assert(!('snow' in painter) && !('drawSnow' in painter), 'No snow renderer or particles');
    assert(!('cold' in painter.target) && !('cold' in painter.current), 'No cold state');
    assert(alpha(render(0)).total === 0, 'White starting scene has no light overlay');
    const first = render(.2), later = render(.2, 1);
    assert(alpha(first).total > 0, 'Subtle ambient light exists');
    assert(later.some((value, index) => value !== first[index]), 'Light still gently flickers');
    const peak = alpha(render(1, 1)), low = alpha(render(1, 3));
    assert(peak.maximum <= 60, 'Peak light opacity stays below 24 percent');
    assert(peak.total > low.total && peak.total < low.total * 4, 'Gentle breathing, not a dramatic fade');
    painter.setTarget({ cold: 1, warm: .4 });
    assert(JSON.stringify(painter.target) === '{"warm":0.4}', 'Obsolete cold input cannot enable snow');
    painter.reset();
    assert(alpha(painter.context.getImageData(0, 0, canvas.width, canvas.height).data).total === 0, 'Reset clears light');
    return { passed: true, peak, low, snow: false, moving: true };
  } finally {
    painter.configure({ active: false }); painter.observer.disconnect(); canvas.remove();
  }
}
window.testFebruaryWarmth = testFebruaryWarmth;
