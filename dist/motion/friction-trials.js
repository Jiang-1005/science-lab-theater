(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.FrictionTrials=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const minDuration=.55, maxHistory=.7, minSpeed=.08, maxGap=.18, tolerance=.12;
  const finite=s=>s&&['t','v','pull','friction','normal','mass'].every(k=>Number.isFinite(s[k]));
  function measure(samples){
    if(!Array.isArray(samples)||!samples.length)return null;
    const last=samples.at(-1);
    if(!finite(last))return null;
    let first=last,n=0, sumF=0,sumV=0,sumK=0,minV=Infinity,maxV=-Infinity;
    for(let i=samples.length-1;i>=0;i--){
      const s=samples[i];
      if(!finite(s)||s.t>first.t||first.t-s.t>maxGap||last.t-s.t>maxHistory||
        s.mode!=='sliding'||s.v<minSpeed||s.pull<0||s.friction>0||s.normal<=0||
        s.surface!==last.surface||s.mass!==last.mass||Math.abs(s.normal-last.normal)>1e-6)break;
      if((s.t===first.t&&n)||Math.abs(s.pull+s.friction)>.18)break;
      sumF+=s.pull;sumV+=s.v;sumK-=s.friction;
      minV=Math.min(minV,s.v);maxV=Math.max(maxV,s.v);first=s;n++;
    }
    const duration=last.t-first.t;
    if(n<4||duration<minDuration-1e-9)return null;
    const meanPull=sumF/n,meanSpeed=sumV/n,meanFriction=sumK/n;
    if(maxV-minV>Math.max(.025,meanSpeed*.10)||Math.abs(meanPull-meanFriction)>tolerance)return null;
    return {duration,meanPull,meanSpeed,meanFriction,normal:last.normal,mass:last.mass,surface:last.surface};
  }
  function compare(a,b){
    const sameMass=a.mass===b.mass,sameSurface=a.surface===b.surface;
    return sameMass?(sameSurface?'repeat':'surface'):(sameSurface?'pressure':'mixed');
  }
  return Object.freeze({measure,compare,minDuration,minSpeed});
});
