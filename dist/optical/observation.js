/* Optical workbench compact evidence. Read-only: no trace, camera, DOM events or teaching-card changes. */
(function expose(root, make) {
  'use strict';
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) root.OpticalObservation = api;
})(typeof globalThis === 'object' ? globalThis : this, function build() {
  'use strict';
  const finite = Number.isFinite;
  const rad = Math.PI / 180;
  const normTol = 1e-7; // Axial-setup test, not a tolerance for optical values.
  const minus = '−';
  const dot = ' · ';
  const result = (kind, text) => ({kind, text});
  const warning = text => result('warning', text);
  const pending = text => result('pending', text);
  const issueText = {
    'overlapping-media':'玻璃件相接或重叠，分开放置再读数。',
    'no-source':'台面没有光源。',
    'outside-source':'有取样光线从台外发出；先把光源移回台内。',
    'boundary-source':'光源恰在玻璃表面；移入玻璃或移到空气中。',
    'coincident':'光线同时碰到多个元件；错开后再读。',
    'corner':'光线打在棱角，法线不唯一。',
    'undefined-medium':'光线贴着介质边界；略移器材再读。',
    'immersed-lens':'薄透镜处于玻璃中，当前模型不给有效读数。',
    'nonparaxial':'光线偏离近轴范围，暂不用作薄透镜证据。',
    'limit':'光线达到追踪上限，当前记录不完整。'
  };
  const angle = x => (Math.abs(x) < .05 && x !== 0 ? String(x.toPrecision(2)) : x.toFixed(1))
    .replace(/-/g, minus) + '°';
  function position(x) {
    const abs = Math.abs(x);
    let magnitude = abs.toFixed(2);
    if (abs !== 0 && Number(magnitude) === 0) magnitude = String(Number(abs.toPrecision(2))).replace(/-/g, minus);
    return (x < 0 ? minus : x > 0 ? '+' : '') + magnitude + ' cm';
  }
  const length = x => x > 0 && x.toFixed(2) === '0.00' ? '＜0.01 cm' : x.toFixed(2) + ' cm';
  const cardinal = (list, selected, source = v => v.source) => {
    const scoped = selected?.type === 'source' ? list.filter(v => source(v) === selected.id) : list;
    return {scoped, ambiguous: new Set(scoped.map(source)).size > 1};
  };
  const known = (objects, id, types = []) => objects.find(o => o.id === id && (!types.length || types.includes(o.type)));
  const last = segments => segments[segments.length - 1];
  const point = p => Array.isArray(p) && p.length === 2 && p.every(finite);

  function dispersion(q, {screen, selected, objects}) {
    if (!screen) return pending('台面没有光屏，不能读红紫落点。');
    const {scoped, ambiguous} = cardinal(q.hits.filter(h => h.id === screen.id && finite(h.offset)), selected);
    if (ambiguous) return pending('多盏光源落在这块屏上；先选一盏白光光源。');
    if (!scoped.length) return pending('当前光屏没有这组光的落点。');
    if (known(objects, scoped[0].source, ['source'])?.mode !== 'white')
      return pending('当前是单色光；改用同一盏白光，再比较红紫落点。');
    const violets = scoped.filter(h => h.nm === 400);
    const reds = scoped.filter(h => h.nm === 700);
    if (violets.length > 1 || reds.length > 1) return pending('同波长出现多个落点；先把光路分开。');
    if (!violets.length || !reds.length) return pending('400 nm 与 700 nm 没有同时落在这块屏上。');
    const v = violets[0].offset, r = reds[0].offset;
    return result('dispersion','400 nm ' + position(v) + dot + '700 nm ' + position(r) + dot + '间距 ' + length(Math.abs(v-r)));
  }

  function focus(q, {screen, selected, objects}) {
    if (!screen) return pending('台面没有光屏，不能比较落点宽度。');
    const lenses = objects.filter(o => o.type === 'lens');
    const lens = selected?.type === 'lens' ? selected : lenses.length === 1 ? lenses[0] : null;
    if (!lenses.length) return pending('台面没有透镜，不能做单透镜聚焦对照。');
    if (!lens) return pending('台面有多片透镜；先选要观察的透镜。');
    const hitting = q.rays.filter(r => Array.isArray(r.segments) && last(r.segments)?.event === 'screen'
      && last(r.segments).id === screen.id && finite(last(r.segments).offset));
    const {scoped} = cardinal(hitting, selected);
    if (!scoped.length) return pending('当前光屏没有这组光的落点。');
    const singleLensHits = scoped.filter(r => {
      // A transmitted ray is clipped by the slit but is not bent there.
      // Do not count that straight-through enclosure as another optic.
      const interactions = r.segments.slice(0,-1).filter(s => s.event !== 'slit-pass');
      return interactions.length === 1 && interactions[0].event === 'lens' && interactions[0].id === lens.id;
    });
    // Separate optical paths may legitimately share one receiver. Test
    // source ambiguity only among the rays admitted by this lens.
    if (new Set(singleLensHits.map(r => r.source)).size > 1)
      return pending(lenses.length === 1 ? '多盏光源经过这片透镜并落屏；先选一盏。' :
        '多盏光源经过这片透镜并落屏；先把其中一束移开。');
    if (singleLensHits.length < 2) return pending('经过这片透镜并落屏的取样光线不足两条。');
    if (new Set(singleLensHits.map(r => r.nm)).size !== 1)
      return pending('当前落点混有不同波长；先用一组同色平行光比较。');
    const direction = s => {
      if (!point(s.a) || !point(s.b)) return null;
      const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx,dy);
      return L <= 0 ? null : [dx/L, dy/L];
    };
    const dirs = singleLensHits.map(r => direction(r.segments[0]));
    const first = dirs[0];
    if (!first || dirs.some(d => !d || d[0]*first[0] + d[1]*first[1] < 0 || Math.abs(d[0]*first[1]-d[1]*first[0]) > normTol))
      return pending('这组入射光不是平行的；用平行光做找焦点对照。');
    const offsets = singleLensHits.map(r=>last(r.segments).offset);
    const spread = Math.max(...offsets) - Math.min(...offsets);
    const source = singleLensHits[0].source;
    const count = q.rays.filter(r => r.source === source).length;
    const scope = scoped.some(r => r.source !== source) ? '只看此透镜 · ' : '';
    const width = ((singleLensHits.length < count) ? '屏上部分落点宽 ' : '落点宽 ') + length(spread);
    const delta = [screen.x-lens.x, screen.y-lens.y];
    const theta = lens.angle*rad, normal = [Math.cos(theta), Math.sin(theta)];
    if (!delta.every(finite) || !finite(theta) || !finite(screen.angle)) return result('focus', scope + width);
    if (Math.abs(delta[1]*normal[0]-delta[0]*normal[1]) > normTol)
      return result('focus', scope + width + dot + '屏中心偏离光轴');
    if (Math.abs(Math.sin((screen.angle-lens.angle)*rad)) > normTol)
      return result('focus', scope + width + dot + '光屏未垂直光轴');
    if (Math.abs(first[1]*normal[0]-first[0]*normal[1]) > normTol)
      return result('focus', scope + width + dot + '入射光斜交光轴');
    // A single-port fan can be nearly parallel numerically, but does
    // not physically sample independent parallel launch positions.
    const starts = new Set(singleLensHits.map(r=>r.segments[0].a.join(',')));
    const facing = Math.sign(first[0]*normal[0] + first[1]*normal[1]);
    const axial = facing * (delta[0]*normal[0] + delta[1]*normal[1]);
    const focalOffset = axial - lens.f;
    const gapText = Math.abs(focalOffset) < .01 ? '＜0.01 cm' : length(Math.abs(focalOffset));
    const focalSide = starts.size < 2 || singleLensHits.length !== count || !(lens.f > 0) || !(axial > 0) ? '' :
      focalOffset === 0 ? '位于模型焦面' :
      '模型焦面' + (focalOffset < 0 ? '前 ' : '后 ') + gapText;
    return result('focus', scope + '光心至屏 ' + length(Math.hypot(...delta)) + dot + width +
      (focalSide ? dot + focalSide : ''));
  }

  function firstHits(q, selected, pick) {
    const {scoped, ambiguous} = cardinal(q.rays
      .flatMap(r => {
        const segment = Array.isArray(r.segments) ? r.segments.find(pick) : null;
        return segment ? [{source:r.source, nm:r.nm, segment}] : [];
      }), selected);
    return {scoped, ambiguous};
  }
  const common = (events, first, props) => events.every(e => props.every(k => {
    const a = e.segment[k], b = first[k];
    return typeof a === 'number' && typeof b === 'number' ? Math.abs(a-b) < 1e-8 : a === b;
  }));

  function reflection(q, {selected, objects}) {
    const mirrors = objects.filter(o => o.type === 'mirror');
    const mirror = selected?.type === 'mirror' ? selected : mirrors.length === 1 ? mirrors[0] : null;
    if (!mirrors.length) return pending('台面没有平面镜。');
    if (!mirror) return pending('先选要读角度的平面镜。');
    const {scoped, ambiguous} = firstHits(q, selected, s => s.id === mirror.id && s.event === 'reflection');
    if (ambiguous) return pending('多盏光源照到这面镜；先选一盏。');
    if (!scoped.length) {
      const grazing=cardinal((q.events||[]).filter(e=>e.id===mirror.id&&e.event==='mirror-grazing'),selected).scoped;
      return pending(grazing.length?'光线与镜面重合，不读反射角。':'没有光线打到这面镜，暂无反射角。');
    }
    const e = scoped[0].segment;
    if (!finite(e.inc) || !finite(e.out)) return pending('这次反射尚无一对可读角度。');
    if (!common(scoped,e,['inc','out'])) return pending('这面镜有不同方向的入射光；用单一方向比较双角。');
    const shown=x=>x<90&&x.toFixed(1)==='90.0'?'略小于 90°':angle(x);
    return result('reflection','入射 ' + shown(e.inc) + dot + '反射 ' + shown(e.out) + '（均相对法线）');
  }

  function tir(q, {selected, objects}) {
    const dielectrics = ['glass','prism'];
    if (!objects.some(o=>dielectrics.includes(o.type))) return pending('台面没有玻璃件。');
    const id = dielectrics.includes(selected?.type) ? selected.id : null;
    const {scoped, ambiguous} = firstHits(q, selected, s => (id == null || s.id === id)
      && (s.event === 'tir' || s.event === 'refraction') && s.side === '出玻璃'
      && finite(s.n1) && finite(s.n2) && s.n1 > s.n2);
    if (ambiguous) return pending('多盏光源遇到由高到低折射率的界面；先选一盏。');
    if (!scoped.length) return pending('尚无光线从高折射率侧射向低折射率侧。');
    const e = scoped[0].segment;
    if (!finite(e.inc) || !finite(e.critical)) return pending('这次界面没有可比较的入射角和临界角。');
    if (!common(scoped,e,['id','event','inc','critical'])) return pending('不同取样线的首个出射界面或角度不同；先用单一方向的单色光。');
    // Show the actual traced event. Rounded angles never decide which side of the boundary it took.
    const incident = angle(e.inc), critical = angle(e.critical);
    const roundedTie = incident === critical && e.inc !== e.critical;
    return result('tir',(e.event === 'tir'?'全反射':'折射出射') + dot + '入射 ' + incident + dot + '临界 ' + critical
      + (roundedTie ? '（取近似后相同）' : ''));
  }

  // Read only an unobstructed entry and exit through the two broad,
  // parallel faces of the same glass block. Glass depth is its normal span.
  function parallelGlass(q,selected){
    if(!q?.scene||!Array.isArray(q.rays)||q.issues?.length)return null;
    const glass=q.scene.objects.filter(o=>o.type==='glass'),
      plate=selected?.type==='glass'?glass.find(o=>o.id===selected.id):glass.length===1?glass[0]:null;
    if(!plate)return null;
    const rays=selected?.type==='source'?q.rays.filter(r=>r.source===selected.id):q.rays;
    if(rays.length!==1)return null;
    const chain=rays[0].segments;
    const contacts=chain.map((v,i)=>[v,i]).filter(([v])=>v.id===plate.id&&v.event==='refraction');
    if(contacts.length!==2)return null;
    const [[first,i],[second,j]]=contacts,next=chain[j+1];
    if(j!==i+1||!next||first.side!=='入玻璃'||second.side!=='出玻璃'||
      ![first.a,first.b,second.b,next.b].every(point)||!finite(plate.thickness))return null;
    // A prior fold or obstruction is not an unmodified incoming reference.
    if(chain.slice(0,i).some(s=>s.event!=='slit-pass'))return null;
    const A=first.b,B=second.b,theta=plate.angle*rad,n=[Math.cos(theta),Math.sin(theta)];
    const product=(u,v)=>u[0]*v[0]+u[1]*v[1], cross=(u,v)=>u[0]*v[1]-u[1]*v[0];
    const minus=(u,v)=>[u[0]-v[0],u[1]-v[1]], h=plate.thickness*.5;
    const local=p=>product(minus(p,[plate.x,plate.y]),n),la=local(A),lb=local(B);
    if(Math.abs(Math.abs(la)-h)>normTol||Math.abs(la+lb)>normTol)return null;
    const unit=p=>{const mag=Math.hypot(...p);return mag>normTol?p.map(x=>x/mag):null;};
    const dir=unit(minus(A,first.a)),out=unit(minus(next.b,B));
    if(!dir||!out||product(dir,out)<0||Math.abs(cross(dir,out))>normTol)return null;
    const delta=minus(B,A),shift=Math.abs(cross(delta,dir));
    if(![first.inc,first.out,second.out].every(finite))return null;
    const dist=product(delta,dir),plus=(p,l)=>[p[0]+dir[0]*l,p[1]+dir[1]*l],
      foot=plus(A,dist);
    // Place the measure on the common direction a little downstream,
    // never beyond the next actual obstacle or the model extent.
    const stand=Math.min(2.0,Math.hypot(...minus(next.b,B))*.5),
      referenceEnd=plus(foot,stand),actualPoint=plus(B,stand);
    return {angles:[first.inc,first.out,second.out],shift:shift>1e-12?shift:0,
      entry:A,exit:B,referenceEnd,actualPoint,source:rays[0].source,medium:plate.id};
  }
  function slab(q,{selected}){
    const e=parallelGlass(q,selected);
    if(!e)return pending('只用一束单色光，依次穿过同一玻璃的两个平行大面，再比较出射。');
    const a=e.angles.map(x=>x.toFixed(2)+'°').join(' → ');
    return result('slab','入射 → 玻璃内 → 出射 '+a+dot+'横向偏移 '+length(e.shift)+
      (e.shift>1e-12?'（相对虚线直行参照）':'（方向不变，光线共线）'));
  }

  const branches = Object.freeze({dispersion,focus,reflection,tir,slab});
  function describe(input = {}) {
    if (!input || typeof input !== 'object') return pending('光路尚未计算。');
    const q = input.result;
    if (!q || !Array.isArray(q.scene?.objects) || !Array.isArray(q.rays) || !Array.isArray(q.hits) || !Array.isArray(q.issues))
      return pending('光路尚未计算。');
    if (q.issues.length) {
      // The single-ray glass lesson asks about the first interface, not the
      // eventual path. Keep that actual event when only later tracing stopped.
      if (input.preset === 'tir' && q.rays.length === 1 && q.rays[0].status === 'limit'
        && q.issues.every(issue => issue?.code === 'limit')) {
        const objects = q.scene.objects;
        const selected = known(objects,input.selectedId);
        const first = q.rays[0].segments?.[0];
        if (first?.event === 'tir' && first.side === '出玻璃'
          && (selected?.type === 'source' ? selected.id === q.rays[0].source
            : !['glass','prism'].includes(selected?.type) || selected.id === first.id)) {
          const read = tir(q,{objects,selected});
          if (read.kind === 'tir') return warning('首个界面：' + read.text + dot + '后续光路达到追踪上限');
        }
      }
      const code = q.issues[0]?.code;
      return warning(Object.hasOwn(issueText,code) ? issueText[code] : '当前光路有异常，先查看台面警告。');
    }
    const objects = q.scene.objects;
    const read = Object.hasOwn(branches,input.preset) ? branches[input.preset] : null;
    if (!read) return pending('这组没有预设简读；可在展开光屏查看当前记录。');
    return read(q,{objects,screen:known(objects,input.screenId,['screen']),selected:known(objects,input.selectedId)});
  }
  function render(node,input) {
    const line = describe(input);
    if (node) {
      if (node.textContent !== line.text) node.textContent = line.text;
      if (node.dataset && node.dataset.observationKind !== line.kind) node.dataset.observationKind = line.kind;
    }
    return line;
  }
  return Object.freeze({describe,render,parallelGlass});
});
