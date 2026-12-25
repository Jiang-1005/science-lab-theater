(function (g) {
  'use strict';
  function create(core) {
    if (!core || typeof core.solve !== 'function' || typeof core.commit !== 'function' ||
        typeof core.physicalSegments !== 'function') throw new TypeError('Prism session requires the original DispersionCore.');
    const base=Object.freeze({i:57,d:0});
    let solution=core.solve(base), mode='white', state=null;
    if(!solution.ok) throw new Error('Original prism baseline could not be solved.');
    function publish(error=null) {
      const {red,violet,params}=solution;
      const rays=mode==='pair'?Object.freeze([red,violet]):solution.rays;
      state=Object.freeze({
        incidence:params.i, screenShift:params.d, mode,
        redStatus:red.status,violetStatus:violet.status,
        redMM:red.screenHit?red.screenMM:null,violetMM:violet.screenHit?violet.screenMM:null,
        gapMM:solution.gap,gapResolution:solution.gapResolution,
        hitCount:rays.filter(r=>r.status==='hit').length,
        allHitCount:solution.rays.filter(r=>r.status==='hit').length,
        solution,rays,error
      });
      return state;
    }
    function reject(field,code) {
      return publish(Object.freeze({field,code}));
    }
    function set(name,raw,min,max) {
      // This compact migration exposes the original classroom sliders
      // only (incidence and screen both use integral step 1).
      const value=typeof raw==='number'?raw:
        typeof raw==='string'&&/^[+-]?\d+$/.test(raw.trim())?Number(raw.trim()):NaN;
      if(!Number.isSafeInteger(value)||value<min||value>max) return reject(name,'outside-classroom-control');
      const key=name==='incidence'?'i':'d';
      if(solution.params[key]===value) return state.error?publish():state;
      const next=core.commit(solution,{[key]:value});
      if(!next.ok)return reject(name,next.code);
      solution=next.solution;
      return publish();
    }
    function dispatch(type,value) {
      switch(type) {
        case 'incidence': return set(type,value,56,72);
        case 'screen': return set(type,value,core.limits.d[0],core.limits.d[1]);
        case 'mode':
          if(value!=='white'&&value!=='pair') return reject(type,'unknown-dispersion-mode');
          if(mode===value) return state.error?publish():state;
          mode=value;return publish();
        case 'reset':
          if(solution.params.i===base.i&&solution.params.d===base.d&&mode==='white')
            return state.error?publish():state;
          solution=core.solve(base);mode='white';return publish();
        default: return state;
      }
    }
    publish();
    return Object.freeze({getState:()=>state,dispatch,physicalSegments:ray=>core.physicalSegments(ray)});
  }
  const api=Object.freeze({create});
  if(typeof module==='object'&&module.exports) module.exports=api;
  else g.ScienceLivePrismSession=api;
})(globalThis);
