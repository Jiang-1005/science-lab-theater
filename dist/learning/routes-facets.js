/* Navigation only. The published route IDs, sequence, entries, and links stay in routes-data.js. */
((root, define) => {
  const catalog = define();
  if (typeof module === 'object' && module?.exports) module.exports = catalog;
  else root.LabRouteFacets = catalog;
})(globalThis, () => {
  'use strict';
  const freeze = Object.freeze;
  const table = (entries, keys) => freeze(entries.map(row =>
    freeze(Object.fromEntries(row.map((value, i) => [keys[i], value])))));
  const stages = table([['primary', '小学'], ['middle', '初中'], ['high', '高中']], ['id', 'label']);
  const subjects = table([
    ['science', '科学'], ['math', '数学'], ['physics', '物理'], ['chemistry', '化学'],
    ['biology', '生物'], ['geography', '地理'], ['information', '信息科技'],
    ['technology', '通用技术'], ['method', '实验方法']
  ], ['id', 'label']);
  const grades = table([
    ['1', '一年级', 'primary'], ['2', '二年级', 'primary'], ['3', '三年级', 'primary'],
    ['4', '四年级', 'primary'], ['5', '五年级', 'primary'], ['6', '六年级', 'primary'],
    ['7', '七年级', 'middle'], ['8', '八年级', 'middle'], ['9', '九年级', 'middle'],
    ['10', '高一', 'high'], ['11', '高二', 'high'], ['12', '高三', 'high']
  ], ['id', 'label', 'stage']);
  const P = 'primary', M = 'middle', H = 'high';
  const tag = (subject, stages, grades = []) => freeze({subject, stages: freeze(stages), grades: freeze(grades)});
  // Grade anchors apply to a verified textbook edition, not a nationwide schedule.
  // A section spanning grades or labelled merely "必修 / 选必" stays stage-only.
  const routes = freeze(Object.assign(Object.create(null), {
    optics: tag('physics', [M], ['8']),
    'high-ray-optics': tag('physics', [H]),
    'middle-thermal': tag('physics', [M]),
    'high-quantum': tag('physics', [H]),
    motion: tag('physics', [M, H]),
    'high-momentum': tag('physics', [H]),
    'middle-measurement': tag('physics', [M], ['8']),
    'primary-forces': tag('science', [P]),
    'primary-math': tag('math', [P], ['1']),
    'primary-measurement': tag('math', [P]),
    'primary-life': tag('science', [P]),
    'primary-air': tag('science', [P]),
    'primary-astronomy': tag('science', [P]),
    'primary-computing': tag('information', [P]),
    'middle-math': tag('math', [M], ['8']),
    'high-math': tag('math', [H]),
    electricity: tag('physics', [M, H]),
    solutions: tag('chemistry', [M, H]),
    'high-molecules': tag('chemistry', [H]),
    'high-electrochemistry': tag('chemistry', [H]),
    'high-titration': tag('chemistry', [H]),
    biology: tag('biology', [M], ['7']),
    'middle-leaf': tag('biology', [M]),
    'middle-breathing': tag('biology', [M]),
    'high-biology': tag('biology', [H]),
    'middle-geography': tag('geography', [M]),
    'high-geography': tag('geography', [H]),
    'high-technology': tag('technology', [H]),
    method: tag('method', [P, M, H])
  }));
  // Edition-scoped lab entries, not proof of every step in their parent route.
  const nodeGrades = freeze({
    motion: freeze({
      'liquid-pressure': freeze({
        grade:'8', title:'液体压强', edition:'人教版',
        sourceUrl:'https://www.pep.com.cn/products/jc/czjks/201510/t20151026_1250712.shtml',
        reference:'人教版物理八年级下册，第9章第2节；ISBN 9787107253232'
      })
    }),
    electricity: freeze({
      'resistance-measure': freeze({
        grade:'9', title:'伏安法测电阻', edition:'人教版',
        sourceUrl:'https://www.pep.com.cn/products/jc/czjks/201510/t20151026_1250693.shtml',
        reference:'人教版物理九年级全一册，第17章第3节；ISBN 9787107262173'
      })
    })
  });
  const getNodeGrade = (routeId, nodeId) => {
    if (typeof routeId !== 'string' || typeof nodeId !== 'string' || !Object.hasOwn(nodeGrades, routeId)) return null;
    const entries = nodeGrades[routeId];
    return Object.hasOwn(entries, nodeId) ? entries[nodeId] : null;
  };
  // Same-stage suggestions inside mixed-stage paths. These are existing
  // available benches, not exact-grade claims or edits to the path start.
  const stageBenches = freeze({
    motion: freeze({middle:'friction-measure'}),
    electricity: freeze({high:'induction-direction'}),
    solutions: freeze({high:'weak-acid-dilution'})
  });
  const getStageBench = (routeId, stage) => {
    if (!Object.hasOwn(stageBenches, routeId)) return null;
    const entries = stageBenches[routeId];
    return Object.hasOwn(entries, stage) ? entries[stage] : null;
  };
  // Direct entrances to already existing exhibits, without grading a route
  // or presenting a recommended grade band as a verified textbook chapter.
  const gradeBandBenches = freeze([
    freeze({
      id:'day-shadow', stage:P, subject:'science', grades:freeze(['3','4']),
      title:'一天中，影子怎么变？', bandLabel:'课标建议学段·3–4年级',
      href:'../primary/day-shadow-lab.html',
      sourceUrl:'https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=18',
      reference:'《中小学实验教学基本目录（2023年版）》小学科学第88项'
    }),
    freeze({
      id:'condensation-cup', stage:P, subject:'science', grades:freeze(['5','6']),
      title:'冷杯外的水珠从哪来？', bandLabel:'课标建议学段·5–6年级',
      href:'../primary/condensation-cup-lab.html',
      sourceUrl:'https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=10',
      reference:'《中小学实验教学基本目录（2023年版）》小学科学第19项（凝结部分）'
    }),
    freeze({
      id:'heat-rail', stage:P, subject:'science', grades:freeze(['5','6']),
      title:'热沿着材料传过去', bandLabel:'课标建议学段·5–6年级',
      href:'../thermal/heat-rail-lab.html',
      sourceUrl:'https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=15',
      reference:'《中小学实验教学基本目录（2023年版）》小学科学第62项（观察热传导现象）'
    }),
    freeze({
      id:'filtration-primary', stage:P, subject:'science', grades:freeze(['3','4']),
      title:'用过滤观察混合物分离', bandLabel:'课标建议学段·3–4年级（仅过滤）',
      href:'../chemistry/filtration-lab.html',
      sourceUrl:'https://jyt.hunan.gov.cn/jyt/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html',
      reference:'《中小学实验教学基本目录（2023年版）》小学科学第7项（过滤部分）'
    })
  ]);
  // A new/unclassified route remains reachable in the unfiltered list; it
  // must never borrow a subject, grade, or coverage claim from its ID.
  const fallback = tag(null, []);
  const get = routeId => typeof routeId === 'string' && Object.hasOwn(routes, routeId) ? routes[routeId] : fallback;
  const gradeStage = Object.fromEntries(grades.map(g => [g.id, g.stage]));
  const stageIds = new Set(stages.map(s => s.id));
  // Keep exact grade results distinguishable from lower-confidence
  // same-stage results; never broaden an explicit different grade.
  function match(routeId, {subject = 'all', grade = 'all'} = {}) {
    const r = get(routeId);
    if (subject !== 'all' && (r === fallback || subject !== r.subject)) return null;
    if (grade === 'all') return r === fallback ? 'unclassified' : 'all';
    if (stageIds.has(grade)) return r.stages.includes(grade) ? 'stage' : null;
    if (typeof grade !== 'string' || !Object.hasOwn(gradeStage, grade)) return null;
    if (r.grades.includes(grade)) return 'exact';
    const stage = gradeStage[grade];
    return r.stages.includes(stage) && !r.grades.some(id => gradeStage[id] === stage) ? 'stage-only' : null;
  }
  return freeze({subjects, grades, routes, stages, fallback, get, match, getNodeGrade, getStageBench, gradeBandBenches});
});
