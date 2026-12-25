/* Crystal inspection extends the frozen conventional-cell model. No material compression, bonding energy or density solver. */
(function install(root,create) {
  'use strict';
  if(typeof module==='object'&&module.exports){
    let base;
    try{base=require('./crystal-free-core.js');}
    catch(error){if(error.code!=='MODULE_NOT_FOUND'||!error.message.includes("'./crystal-free-core.js'"))throw error;}
    module.exports=base?create(base):Object.freeze({withCore:create});
  }else root.CrystalInspectCore=create(root.CrystalFreeCore);
})(typeof globalThis==='object'?globalThis:this,function makeInspect(Base){
  'use strict';
  const freeze=Object.freeze;
  if(!Base?.layout||!Base?.solve||!Base?.share)throw new TypeError('Load CrystalFreeCore before CrystalInspectCore.');
  const axes=freeze(['x','y','z']),sides=freeze(['low','high']);
  const defaults=freeze({axis:'z',offset:.5,keep:'low',siteId:null,layout:'single'});
  const limits=freeze({axes,sides,offset:freeze([0,1]),layout:Base.layoutModes});
  const referenceCellId='0,0,0';
  const precision=60,Q=10n**60n;
  const cache=new WeakMap(),knownInspections=new WeakSet();
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const vector=v=>freeze(v);
  const idOf=k=>'point-'+k.join(',');
  const same=(a,b)=>a.every((x,i)=>x===b[i]);
  const isObject=x=>x!==null&&typeof x==='object'&&Object.prototype.toString.call(x)==='[object Object]';

  function parseOffset(raw) {
    if(typeof raw!=='number'&&typeof raw!=='string'||typeof raw==='number'&&!Number.isFinite(raw))return null;
    const t=String(raw).trim();
    if(t.length>96)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,2}))?$/i.exec(t);
    if(!m)return null;
    const [integer,f='']=m[2].split('.'),expo=Number(m[3]||0);
    if(integer.length+f.length>72||Math.abs(expo)>precision)return null;
    let n=BigInt(integer+f),p=f.length-expo;
    if(n===0n)return 0n;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>precision)return null;
    return (m[1]==='-'?-n:n)*10n**BigInt(precision-p);
  }
  function decimal(n,p=precision){
    if(n===0n)return '0';
    const negative=n<0n, raw=String(negative?-n:n);
    if(!p)return (negative?'-':'')+raw;
    const s=raw.padStart(p+1,'0'),tail=s.slice(-p).replace(/0+$/,'');
    return (negative?'-':'')+s.slice(0,-p)+(tail?'.'+tail:'');
  }
  const scaled=(a,b)=>decimal(a*b,precision*2);
  function records(q){
    if(!q||typeof q!=='object')return null;
    if(cache.has(q))return cache.get(q);
    // CrystalFreeCore's WeakSet is the provenance gate, not a type-shaped imitation.
    const layout=Base.layout(q,'single');
    if(!layout?.ok)return null;
    const aUnits=parseOffset(q.aExact);
    const sitesByGrid=new Map(q.sites.map(site=>[idOf(site.grid),site]));
    const ref=freeze({cellId:referenceCellId,siteCount:q.sites.length,ledger:q.ledger,totals:q.totals,total:q.total,
      formulaUnits:q.formulaUnits,a:q.a,aExact:q.aExact,volumeNm3:q.volumeNm3,volumeExact:q.volumeExact});
    const refs=freeze(q.sites.map(s=>freeze({siteId:s.id,element:s.element,kind:s.kind,grid:s.grid,
      position:s.position,positionNm:s.positionNm,fromCellOrigin:vector(s.grid.map(x=>x*.5))})));
    const rec={q,aUnits,ref,refs,sitesByGrid,layouts:new Map([['single',layout]]),shells:new Map(),cloud:null};
    cache.set(q,rec);
    return rec;
  }
  function layoutFor(r,mode) {
    if(!r.layouts.has(mode))r.layouts.set(mode,Base.layout(r.q,mode));
    return r.layouts.get(mode);
  }
  function shellCloud(r) {
    if(r.cloud)return r.cloud;
    const seen=new Map();
    // Repeat the actual occupied positions from the existing cell into its 26 closest translations.
    // A reference center is inside [0,2]^3 half-cell units; a point outside the tiled
    // [-2,4]^3 grid is strictly more than a away along at least one coordinate.
    // Every supported lattice has a neighbor no farther than a, hence the first shell is complete.
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
      for(const s of r.q.sites){
        const g=[s.grid[0]+2*x,s.grid[1]+2*y,s.grid[2]+2*z],id=idOf(g);
        if(!seen.has(id))seen.set(id,{grid:g,element:s.element});
        else if(seen.get(id).element!==s.element)throw new Error('Frozen cell repeats inconsistently.');
      }
    }
    r.cloud=[...seen.values()].sort((u,v)=>u.grid[0]-v.grid[0]||u.grid[1]-v.grid[1]||u.grid[2]-v.grid[2]);
    return r.cloud;
  }
  function owners(grid){
    const opts=grid.map(g=>g%2===0?[g/2-1,g/2]:[Math.floor(g/2)]);
    return freeze(opts[0].flatMap(x=>opts[1].flatMap(y=>opts[2].map(z=>[x,y,z].join(',')))));
  }
  function point(r,p){
    const grid=vector([...p.grid]),id=idOf(grid), pos=vector(grid.map(g=>(g-1)*.5));
    const cellIds=owners(grid),primary=r.sitesByGrid.get(id)??null;
    return freeze({id,pointId:id,siteId:primary?.id??null,primarySiteId:primary?.id??null,
      element:p.element,species:p.element,grid,position:pos,positionNm:vector(pos.map(x=>x*r.q.a)),
      positionNmExact:vector(grid.map(g=>decimal(r.aUnits*BigInt(g-1)*5n,precision+1))),
      fromCellOrigin:vector(grid.map(g=>g*.5)),
      fromCellOriginNm:vector(grid.map(g=>g*.5*r.q.a)),
      fromCellOriginNmExact:vector(grid.map(g=>decimal(r.aUnits*BigInt(g)*5n,precision+1))),
      insideReference:cellIds.includes(referenceCellId),cellIds});
  }
  // Distances between the chosen occupied sites in this displayed reference cell.
  // No periodic/minimum-image wrapping: opposite corners are deliberately distinct.
  function centerPair(q,idA,idB){
    const r=records(q);if(!r)return err('q','invalid-solution','请先应用晶胞参数。');
    const a=q.sites.find(s=>s.id===idA),b=q.sites.find(s=>s.id===idB);
    if(!a||!b)return err('site','missing-site','请选择本晶胞内的两个格点。');
    const delta=vector(b.grid.map((g,i)=>g-a.grid[i])),d2=delta.reduce((n,x)=>n+x*x,0);
    if(!d2)return err('site','same-site','两个端点需为不同格点。');
    const out=describeDistance(d2,q.a,r);
    let square=1,radicand=d2;for(let k=2;k*k<=radicand;k++)while(radicand%(k*k)===0){square*=k;radicand/=k*k;}
    const factor=square%2?1:2,den=2/factor,num=square/factor;
    const radical=radicand===1?String(num):(num===1?'':String(num))+'√'+radicand;
    return freeze({...out,ok:true,a,b,deltaHalfGrid:delta,ratio:radical+(den===1?'':'/'+den),directCenterSeparation:true});
  }
  function describeDistance(d2,a,r){
    const root=Math.sqrt(d2);
    const distanceOverA=root*.5;
    const exact=Number.isInteger(root)?(root%2?root+'/2':String(root/2)):('√'+d2+'/2');
    return {
      distanceNm:a*distanceOverA,distanceOverA,distanceOverAExact:exact,
      distanceSquaredHalfGrid:d2,distanceSquaredNmExact:decimal(r.aUnits**2n*BigInt(d2)*25n,precision*2+2)
    };
  }
  const defaultSite=q=>q.samples.body??q.samples.corner??q.sites[0]?.id??null;
  function getShell(r,siteId){
    const id=siteId===null||siteId===undefined?defaultSite(r.q):siteId;
    if(typeof id!=='string'||!r.q.sites.some(s=>s.id===id))
      return err('siteId','invalid-site','请选择本晶胞内确有占据的格点。');
    if(r.shells.has(id))return r.shells.get(id);
    const centerSite=r.q.sites.find(s=>s.id===id),center=point(r,centerSite);
    let minD2=Infinity,nearestSite=[];
    for(const p of shellCloud(r)){
      if(same(p.grid,center.grid))continue;
      const distanceSquared=p.grid.reduce((s,x,i)=>s+(x-center.grid[i])**2,0);
      if(distanceSquared<minD2){minD2=distanceSquared;nearestSite=[];}
      if(distanceSquared===minD2)nearestSite.push(p);
    }
    const distance=describeDistance(minD2,r.q.a,r),elementCounts={};
    const nearest=freeze(nearestSite.map(p=>{
      const rPoint=point(r,p);
      elementCounts[p.element]=(elementCounts[p.element]||0)+1;
      return freeze({...rPoint,deltaHalfGrid:vector(p.grid.map((g,i)=>g-center.grid[i])),distanceNm:distance.distanceNm,
        distanceSquaredHalfGrid:minD2});
    }));
    const outsideReferenceCount=nearest.filter(n=>!n.insideReference).length;
    const q=freeze({ok:true,siteId:id,center,nearest,count:nearest.length,elementCounts:freeze(elementCounts),...distance,
      insideReferenceCount:nearest.length-outsideReferenceCount,outsideReferenceCount,
      method:'periodic-nearest-geometric-shell',isChemicalBondModel:false});
    r.shells.set(id,q);
    return q;
  }
  function coordination(q,siteId){
    const r=records(q);
    return r?getShell(r,siteId):err('q','invalid-solution','请先应用现有晶胞模型。');
  }
  function references(q){
    const r=records(q);
    return r?r.refs:err('q','invalid-solution','请先应用现有晶胞模型。');
  }
  function referencePlane(index,v){
    const others=[0,1,2].filter(i=>i!==index);
    return freeze([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(pair=>{
      const xyz=[0,0,0];xyz[index]=v;xyz[others[0]]=pair[0];xyz[others[1]]=pair[1];return vector(xyz);
    }));
  }
  function inspect(q,input={}){
    const r=records(q);
    if(!r)return err('q','invalid-solution','请先应用现有晶胞模型。');
    if(!isObject(input))return err('params','invalid-input','请选择剖面和参考格点。');
    const unexpected=Object.keys(input).find(k=>!Object.hasOwn(defaults,k));
    if(unexpected!==undefined)return err(unexpected,'unknown-field','此项不是剖面、格点或观察参数。');
    const p={...defaults,...input};
    if(!axes.includes(p.axis))return err('axis','invalid-axis','请选择 x、y 或 z 作为剖面法向轴。');
    if(!sides.includes(p.keep))return err('keep','invalid-side','请选择靠负轴侧或靠正轴侧。');
    if(!Base.layoutModes.includes(p.layout))return err('layout','invalid-layout','请选择单胞、六面邻格或 2×2×2。');
    const raw=parseOffset(p.offset);
    if(raw===null)return err('offset','invalid-number','切面位置需为有效十进制比例。');
    if(raw<0n||raw>Q)return err('offset','out-of-range','切面比例应在 0 至 1（含两端），未更改上次位置。');
    if(p.siteId===undefined)return err('siteId','invalid-site','请选择本晶胞的占据格点。');
    const coord=getShell(r,p.siteId);
    if(!coord.ok)return coord;
    const axisIndex=axes.indexOf(p.axis),offsetExact=decimal(raw),planeUnits=raw-Q/2n,planeExact=decimal(planeUnits),
      plane=Number(planeExact),layout=layoutFor(r,p.layout);
    const normal=vector([0,1,2].map(i=>+(i===axisIndex)));
    const cut=g=>{
      const d=BigInt(g[axisIndex])*Q-raw*2n;
      if(d===0n)return 'on-plane';
      return (p.keep==='low'?d<0n:d>0n)?'kept':'removed';
    };
    const points=freeze(layout.sites.map(x=>freeze({...x,cut:cut(x.grid),insideReference:x.primary})));
    const counts=freeze(points.reduce((n,x)=>{n[x.cut]++;return n;},{kept:0,'on-plane':0,removed:0}));
    const slice=freeze({axis:p.axis,axisIndex,offset:Number(offsetExact),offsetExact,
      offsetNm:Number(scaled(raw,r.aUnits)),offsetNmExact:scaled(raw,r.aUnits),
      plane,planeExact,planeNm:Number(scaled(planeUnits,r.aUnits)),planeNmExact:scaled(planeUnits,r.aUnits),
      normal,keptSideNormal:vector(normal.map(x=>x===0?0:p.keep==='low'?-x:x)),keep:p.keep,
      referencePolygon:referencePlane(axisIndex,plane),counts});
    const shellCuts=freeze({center:cut(coord.center.grid),nearest:freeze(coord.nearest.map(x=>freeze({
      id:x.id,cut:cut(x.grid),visibleInLayout:layout.sites.some(s=>s.id===x.id)
    })))});
    const result=freeze({ok:true,base:q,params:freeze({...p,offset:Number(offsetExact),siteId:coord.siteId}),
      paramsExact:freeze({...p,offset:offsetExact,siteId:coord.siteId}),slice,layout,points,
      reference:r.ref,references:r.refs,coordination:coord,shellCuts});
    knownInspections.add(result);
    return result;
  }
  function commit(previous,options){
    if(!knownInspections.has(previous))
      return freeze({...err('previous','invalid-snapshot','没有可保留的检查快照。'),solution:null});
    if(!isObject(options))return freeze({...err('params','invalid-input','请选择剖面和参考格点。'),solution:previous});
    const next=inspect(previous.base,{...previous.paramsExact,...options});
    return next.ok?freeze({ok:true,solution:next}):freeze({...next,solution:previous});
  }
  return freeze({withCore:makeInspect,inspect,solve:inspect,commit,coordination,centerPair,references,defaults,limits});
});
