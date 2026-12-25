/* Browser evidence gate for two explicitly saved workshop runs.
 * Physical setup snapshots are compared; camera and playback are not conditions.
 * No engine, clock, DOM, data writes or current-run promotion. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.SandboxObservations=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const num=Number.isFinite, int=Number.isSafeInteger;
  const typeNode=new Set(['ramp','plate','ball','block','domino','peg','beam','cylinder']);
  const typeLink=new Set(['rope','spring','hinge']);
  const vec=x=>Array.isArray(x)&&x.length===3&&[0,1,2].every(k=>num(x[k]));
  const numberFields=(o,fields)=>fields.every(k=>num(o?.[k]));
  const record=(kind,reason,delta)=>num(delta)?{kind,reason,delta}:{kind,reason};
  const scalars=['id','type','mass','mu','e','fixed'], vectors=['s','p','r','v'];
  const linkScalars=['type','a','b','length','k','d'],linkVectors=['anchorA','anchorB'];
  const sameVector=(a,b)=>a.every((n,i)=>n===b[i]);
  const same=(a,b,fields,arrays)=>fields.every(k=>a[k]===b[k])&&arrays.every(k=>sameVector(a[k],b[k]));

  function validScene(x){
    if(!x||(x.version!==undefined&&x.version!==1)||!num(x.g)||!Array.isArray(x.nodes)||!Array.isArray(x.links)||
      x.nodes.length===0||x.nodes.length>100||x.links.length>120)return false;
    const ids=new Set();
    for(const n of x.nodes){
      if(!n||!int(n.id)||n.id<1||ids.has(n.id)||!typeNode.has(n.type)||typeof n.fixed!=='boolean'||
         !numberFields(n,['mass','mu','e'])||!vectors.every(k=>vec(n[k])))return false;
      ids.add(n.id);
    }
    for(const l of x.links)if(!l||!typeLink.has(l.type)||!ids.has(l.a)||!ids.has(l.b)||l.a===l.b||
      !numberFields(l,['length','k','d'])||!linkVectors.every(k=>vec(l[k])))return false;
    return true;
  }

  function validTrace(r){
    const t=r.trace;
    if(!Array.isArray(t)||t.length<2||t[0]?.t!==0)return false;
    let last=-Infinity;
    for(const p of t) {
      if(!p||p.id!==r.id||!num(p.t)||!num(p.y)||p.t<=last)return false;
      last=p.t;
    }
    return true;
  }

  function peak(r) {
    const p=r.probe;
    if(!p||p.done!==true||p.rising!==true||!numberFields(p,['contactAt','peakAt','max'])||p.contactAt<0||
      p.peakAt<=p.contactAt||p.peakAt>r.trace.at(-1).t+1e-10)return null;
    return p.max;
  }

  function compare(a,b){
    if(!a)return record('no-a','save-a');
    if(!b)return record('no-b','save-b');
    if(!int(a.run)||!int(b.run)||a.run<1||b.run<1)return record('different-setup','run-unverified');
    if(a.run===b.run)return record('same-run','distinct-run-required');
    if(!int(a.id)||!int(b.id)||a.id!==b.id)return record('different-target','selected-object-changed');
    if(!validScene(a.scene)||!validScene(b.scene))return record('different-setup','scene-unverified');
    const x=a.scene,y=b.scene;
    const aObj=x.nodes.find(n=>n.id===a.id),bObj=y.nodes.find(n=>n.id===b.id);
    if(!aObj||!bObj||aObj.type!==bObj.type)return record('different-target','selected-object-changed');
    if(!validTrace(a)||!validTrace(b))return record('different-setup','trace-window-unverified');
    if(a.meta?.restitution!==undefined&&a.meta.restitution!==aObj.e||
      b.meta?.restitution!==undefined&&b.meta.restitution!==bObj.e)return record('different-setup','record-inconsistent');
    if(x.g!==y.g||x.nodes.length!==y.nodes.length||x.links.length!==y.links.length||
      !x.links.every((l,i)=>same(l,y.links[i],linkScalars,linkVectors)))return record('different-setup','scene-fields-changed');
    const ball=aObj.type==='ball'&&!aObj.fixed;
    for(let i=0;i<x.nodes.length;i++){
      const n=x.nodes[i],m=y.nodes[i];
      const fields=ball&&n.id===a.id?scalars.filter(k=>k!=='e'):scalars;
      if(!same(n,m,fields,vectors))return record('different-setup','scene-fields-changed');
    }
    if(aObj.e===bObj.e)return record('same-conditions','repeated-conditions');
    // The only unchecked physical field above was this freely moving ball's e.
    const ha=peak(a),hb=peak(b),delta=ha!==null&&hb!==null?hb-ha:null;
    return record('only-restitution',num(delta)?'first-peaks':'peak-unavailable',delta);
  }

  function describe(result,b){
    const q=arguments.length>1?compare(result,b):result;
    switch(q?.kind) {
      case 'no-a': return '先运行并保存 A 组。';
      case 'no-b': return '另起一轮并保存 B 组，才能比较。';
      case 'same-run': return '两份来自同一轮，不算独立对照。';
      case 'different-target': return '两轮观测的器材不同，不作对照。';
      case 'same-conditions': return '两轮设置相同，这是重复观察。';
      case 'only-restitution': {
        if(!num(q.delta))return '只改了同一球的恢复系数；没有两次完整回弹首峰，不比较峰高。';
        const d=q.delta;
        if(d===0)return '只改了同一球的恢复系数；两轮的模型首峰高度相同。';
        const f=Math.abs(d)<.005?'不到 0.01':Math.abs(d).toFixed(2);
        return '只改了同一球的恢复系数；B 组回弹首峰比 A 组'+(d>0?'高':'低')+' '+f+' m。';
      }
      case 'different-setup':
        if(q.reason==='trace-window-unverified')return '没有两份从起点保存的同对象轨迹，不能作这个对照。';
        if(q.reason==='scene-unverified'||q.reason==='run-unverified'||q.reason==='record-inconsistent')return '原场景或记录条件无法核对，不能把差异归给某一项。';
        return '还改了其他场景条件，不能把差异归给球的恢复系数。';
      default:return '没有可核对的两轮记录。';
    }
  }
  return Object.freeze({compare,describe});
});
