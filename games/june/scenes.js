/* Coordinates describe the supplied illustrations, not arbitrary screen areas.
 * Each anchor is the centre-bottom of a subject, in scene proportions.
 * Jitter is intentionally small around tables, seats and waterfront ledges.
 * Anchors: [x, footY, facing, depth]. Depth runs from 0 (far) to 1 (near).
 * Shore facing: -1 toward water on the left, +1 right, including the far bank.
 */
window.JUNE_SCENES = [
  {
    id: 1, name: 'Берег Босфора',
    water: [[.19,.55],[.37,.53],[.53,.49],[.25,.64],[.49,.59]],
    cargo: [[.22,.51],[.40,.50],[.54,.48]],
     shore: [[.24,.79,-1],[.39,.73,-1],[.53,.65,-1],[.66,.60,-1],[.72,.56,-1]],
    ground: [[.44,.88],[.57,.80],[.68,.74],[.75,.87],[.65,.96],[.83,.96]],
    table: [[.884,.795],[.932,.604],[.883,.545]],
     perch: [[.13,.81],[.27,.78],[.35,.75],[.45,.72],[.51,.68],[.58,.64],[.65,.62],[.71,.59],[.78,.57],[.85,.54]],
    hanging: [[.90,.29],[.967,.42],[.82,.39],[.87,.22]],
    air: [[.20,.20],[.39,.25],[.58,.18],[.66,.30]],
  },
  {
    id: 2, name: 'У Галатского моста',
    water: [[.16,.53],[.34,.50],[.52,.48],[.69,.46]],
    cargo: [[.22,.47],[.41,.47],[.59,.455]],
     shore: [[.23,.79,-1],[.45,.68,-1],[.61,.61,-1],[.72,.56,-1]],
    ground: [[.37,.91],[.53,.84],[.69,.78],[.64,.95],[.81,.91]],
    table: [[.903,.758],[.945,.643],[.896,.563]],
     perch: [[.10,.71],[.14,.69],[.30,.65],[.41,.61],[.50,.58],[.59,.55],[.68,.53],[.77,.51],[.84,.49]],
    hanging: [[.954,.30],[.885,.38],[.955,.45],[.83,.34]],
    air: [[.31,.23],[.49,.18],[.65,.23],[.78,.17]],
  },
  {
    id: 3, name: 'Ортакёй',
     water: [[.35,.51],[.41,.54],[.51,.53],[.59,.56],[.69,.54],[.78,.57],[.89,.61],[.93,.55]],
     cargo: [[.42,.48],[.53,.48],[.65,.48],[.77,.48],[.89,.49]],
     shore: [[.35,.66,1],[.49,.71,1],[.65,.76,1],[.84,.87,1]],
    ground: [[.27,.85],[.40,.91],[.56,.88],[.72,.95],[.47,.79]],
    table: [[.105,.840],[.076,.705],[.125,.601]],
     perch: [[.25,.56],[.30,.58],[.37,.59],[.45,.62],[.53,.65],[.61,.68],[.70,.70],[.78,.74],[.85,.79],[.94,.83]],
    hanging: [[.039,.48],[.09,.37],[.15,.45],[.047,.60]],
    air: [[.43,.20],[.61,.27],[.78,.17],[.87,.29]],
  },
  {
    id: 4, name: 'Эминёню · Новая мечеть',
     water: [[.72,.58],[.86,.61],[.94,.68],[.79,.65],[.92,.54],[.96,.76]],
     cargo: [[.82,.48],[.94,.49],[.87,.53],[.85,.56]],
     shore: [[.35,.65,1],[.47,.74,1],[.61,.85,1],[.78,.94,1]],
    ground: [[.30,.87],[.43,.92],[.40,.79],[.54,.96],[.25,.72]],
    table: [[.118,.827],[.14,.610],[.157,.558]],
     perch: [[.28,.55],[.34,.57],[.40,.59],[.46,.63],[.52,.68],[.58,.72],[.65,.76],[.71,.80],[.77,.83],[.88,.90],[.95,.94]],
    hanging: [[.04,.44],[.08,.33],[.16,.40],[.052,.57]],
    air: [[.46,.20],[.61,.25],[.78,.17],[.87,.30]],
  },
  {
    id: 5, name: 'Саладжак · Девичья башня',
     water: [[.10,.59],[.22,.57],[.34,.55],[.47,.57],[.58,.51],[.19,.65],[.36,.63],[.50,.62],[.64,.54]],
     cargo: [[.10,.50],[.24,.49],[.41,.48],[.57,.48],[.68,.47]],
     shore: [[.22,.82,-1],[.38,.75,-1],[.53,.67,-1],[.66,.61,-1],[.73,.57,-1]],
    ground: [[.45,.89],[.59,.81],[.70,.75],[.73,.93],[.55,.97]],
    table: [[.905,.798],[.952,.614],[.887,.556]],
     perch: [[.11,.82],[.26,.80],[.34,.77],[.44,.73],[.51,.69],[.58,.65],[.64,.62],[.70,.60],[.79,.57],[.85,.54]],
    hanging: [[.90,.29],[.967,.43],[.83,.38],[.87,.22]],
    air: [[.20,.22],[.39,.25],[.56,.18],[.65,.31]],
  },
];

// Additional hand-picked distant supports. Tiny people and birds may stand on
// the opposite bank; desserts stay on cafe tables, not on arbitrary scenery.
const distantSupports = [
  { shore:[[.16,.407,1,.08],[.48,.405,1,.08]], perch:[[.10,.405,0,.08],[.43,.405,0,.08]], ground:[[.785,.53,0,.18]], table:[[.825,.505,0,.12]], hanging:[[.805,.47,0,.12]], water:[[.12,.445,0,.12],[.45,.44,0,.12]], cargo:[[.13,.445,0,.1],[.47,.44,0,.1]] },
  { shore:[[.15,.398,1,.08],[.51,.40,1,.08]], perch:[[.12,.40,0,.08],[.48,.402,0,.08]], ground:[[.81,.50,0,.18]], table:[[.85,.52,0,.12]], hanging:[[.82,.46,0,.12]], water:[[.13,.43,0,.12],[.53,.435,0,.12]], cargo:[[.13,.43,0,.1],[.56,.43,0,.1]] },
  { shore:[[.48,.423,-1,.08],[.80,.43,-1,.08]], perch:[[.46,.425,0,.08],[.84,.43,0,.08]], ground:[[.24,.565,0,.18]], table:[[.215,.55,0,.12]], hanging:[[.225,.50,0,.12]], water:[[.43,.46,0,.12],[.83,.465,0,.12]], cargo:[[.38,.455,0,.1],[.84,.455,0,.1]] },
  { shore:[[.49,.412,-1,.08],[.82,.408,-1,.08]], perch:[[.47,.413,0,.08],[.87,.41,0,.08]], ground:[[.235,.55,0,.18]], table:[[.215,.53,0,.12]], hanging:[[.22,.43,0,.12]], water:[[.66,.46,0,.12],[.94,.445,0,.12]], cargo:[[.64,.455,0,.1],[.95,.44,0,.1]] },
  { shore:[[.10,.408,1,.08],[.48,.403,1,.08]], perch:[[.09,.407,0,.08],[.46,.405,0,.08]], ground:[[.79,.525,0,.18]], table:[[.83,.51,0,.12]], hanging:[[.805,.47,0,.12]], water:[[.12,.45,0,.12],[.46,.445,0,.12]], cargo:[[.12,.45,0,.1],[.46,.44,0,.1]] },
];
window.JUNE_SCENES.forEach((scene,index)=>{
  for (const zone of ['water','cargo','shore','ground','table','perch','hanging','air']) {
    scene[zone]=scene[zone].map(anchor=>{
      // Flying birds use altitude only as a compositional depth cue. Wall-hung
      // objects sit on the near facade even when high within the picture.
      const depth=zone==='hanging' ? .9 : zone==='air' ? .35+(anchor[0] % .35)*1.8
        : Math.max(.35,Math.min(1,(anchor[1]-.40)/.45));
      return [anchor[0],anchor[1],anchor[2] || 0,depth];
    });
    scene[zone].push(...(distantSupports[index][zone] || []));
  }
});
// Lampposts and distant railings provide separated flag/nazar attachment points.
window.JUNE_SCENES[0].hanging.push([.71,.515,0,.18]);
window.JUNE_SCENES[1].hanging.push([.67,.44,0,.18]);
window.JUNE_SCENES[2].hanging.push([.46,.45,0,.18]);
window.JUNE_SCENES[3].hanging.push([.49,.43,0,.18]);
window.JUNE_SCENES[4].hanging.push([.73,.52,0,.18]);
window.JUNE_SCENES[0].hanging.push([.58,.62,0,.35]);
window.JUNE_SCENES[1].hanging.push([.59,.54,0,.3]);
window.JUNE_SCENES[2].hanging.push([.70,.68,0,.4]);
window.JUNE_SCENES[3].hanging.push([.70,.76,0,.5]);
window.JUNE_SCENES[4].hanging.push([.58,.63,0,.35]);
// Different apparent distances in open sky, with room between paired birds.
window.JUNE_SCENES.forEach(scene=>{
  scene.air.push([.28,.16,0,.12],[.74,.26,0,.9]);
});
window.JUNE_SCENES[0].ground.push([.73,.58,0,.25],[.82,.55,0,.2]);
window.JUNE_SCENES[1].ground.push([.74,.57,0,.25],[.86,.53,0,.2]);
window.JUNE_SCENES[2].ground.push([.30,.60,0,.25],[.36,.62,0,.3]);
window.JUNE_SCENES[3].ground.push([.29,.60,0,.25],[.35,.64,0,.3]);
window.JUNE_SCENES[4].ground.push([.72,.59,0,.25],[.85,.55,0,.2]);
window.JUNE_SCENES.forEach(scene=>{
  for(const zone of ['water','cargo']){
    for(const anchor of scene[zone])if(anchor[3]<.2)anchor[3]=.05;
  }
});
window.JUNE_SCENES[2].water.push([.52,.475,0,.05],[.65,.46,0,.05],[.94,.48,0,.05]);
window.JUNE_SCENES[3].water.push([.76,.50,0,.05],[.88,.49,0,.05],[.97,.52,0,.05]);
window.JUNE_SCENES[4].water.push([.06,.47,0,.05],[.36,.47,0,.05],[.55,.46,0,.05],[.65,.46,0,.05]);

// Reviewed against the full-size artwork after the readability increase.
// A vessel's entire rotated bounding box must fit the water polygon, not just
// its anchor. Shorelines, mosque/pavilion walls and the Maiden's Tower are land.
const reviewedWater = [
  { area:[[.005,.432],[.70,.432],[.70,.47],[.60,.51],[.40,.59],[.20,.65],[.005,.68]], xs:[.10,.25,.40,.55], rows:[[.50,.35],[.55,.60],[.60,.90]] },
  { area:[[.005,.44],[.66,.44],[.66,.47],[.52,.51],[.37,.565],[.20,.605],[.005,.64]], xs:[.10,.25,.40,.55], rows:[[.50,.35],[.55,.60],[.60,.90]] },
  { area:[[.33,.495],[.43,.48],[.48,.448],[.938,.448],[.938,.63],[.85,.612],[.65,.585],[.49,.565],[.33,.531]], xs:[.38,.46,.54,.60,.70,.78,.86,.91], rows:[[.505,.05],[.53,.10],[.54,.35],[.57,.65],[.60,.95]] },
  { area:[[.52,.535],[.78,.51],[.79,.425],[.998,.425],[.998,.735],[.90,.69],[.80,.655],[.70,.62],[.59,.58],[.52,.55]], xs:[.56,.62,.68,.74,.80,.86,.92,.96], rows:[[.48,.05],[.53,.15],[.57,.40],[.60,.65],[.64,.85],[.68,.95],[.71,1]] },
  { area:[[.005,.435],[.70,.435],[.70,.49],[.60,.53],[.50,.58],[.40,.61],[.30,.65],[.20,.69],[.005,.735]], xs:[.07,.15,.39,.47,.55,.63], rows:[[.49,.05],[.54,.35],[.59,.70],[.64,.95]], obstacles:[[.145,.16,.35,.468]] },
];
window.JUNE_SCENES.forEach((scene,index)=>{
  const water=reviewedWater[index];
  scene.waterArea=water.area;
  scene.waterObstacles=water.obstacles || [];
  scene.water=water.xs.flatMap(x=>water.rows.map(([y,depth])=>[x,y,0,depth]));
  scene.cargo=scene.water.map(anchor=>[...anchor]);
  // Opposite-bank people use separately reviewed shore supports and scale.
  scene.shore=scene.shore.filter(anchor=>anchor[3]>=.35);
  scene.perch=scene.perch.filter(anchor=>anchor[3]>=.35);
});
// The inlet below the pavilion is narrow: use measured rows between its base
// and the near railing, rather than the coarse rectangular grid alone.
const inletAnchors=[[.56,.555,0,.05],[.62,.55,0,.05],[.68,.575,0,.05],[.70,.595,0,.65],[.82,.64,0,.85],[.94,.60,0,.75],[.94,.49,0,.05],[.96,.49,0,.05],[.94,.665,0,.95]];
window.JUNE_SCENES[3].water.push(...inletAnchors);
window.JUNE_SCENES[3].cargo.push(...inletAnchors.map(anchor=>[...anchor]));
window.JUNE_SCENES[2].table=window.JUNE_SCENES[2].table.filter(anchor=>anchor[3]>=.35);
window.JUNE_SCENES[2].table.push([.161,.548,0,.12]);
const reviewedFarShore=[
  [[.10,.412,1,.08],[.40,.410,1,.08]],
  [[.10,.416,1,.08],[.28,.416,1,.08]],
  [[.58,.434,-1,.08],[.82,.434,-1,.08]],
  [[.85,.411,-1,.08],[.96,.411,-1,.08]],
  [[.10,.414,1,.08],[.45,.414,1,.08]],
];
window.JUNE_SCENES.forEach((scene,index)=>scene.shore.push(...reviewedFarShore[index]));
