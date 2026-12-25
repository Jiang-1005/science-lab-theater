/* Conventional cubic lattices; geometric scaling and sharing, not compression or materials simulation. */
(function(root,factory){
  if(typeof module==='object'&&module&&module.exports)module.exports=factory();
  else root.CrystalFreeCore=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze,own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  const plain=v=>v!==null&&typeof v==='object'&&Object.prototype.toString.call(v)==='[object Object]';
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const defaults=freeze({structure:'nacl',a:.564});
  const structures=freeze({
    nacl:freeze({id:'nacl',label:'氯化钠',symbol:'NaCl',elements:freeze(['Cl','Na'])}),
    sc:freeze({id:'sc',label:'简单立方',symbol:'SC',elements:freeze(['X'])}),
    bcc:freeze({id:'bcc',label:'体心立方',symbol:'BCC',elements:freeze(['X'])}),
    fcc:freeze({id:'fcc',label:'面心立方',symbol:'FCC',elements:freeze(['X'])})
  });
  const limits=freeze({a:freeze([.42,.80]),structure:freeze(Object.keys(structures))});
  const sitesByKind=freeze(['corner','edge','face','body']);
  const labels=freeze({corner:'顶点',edge:'棱心',face:'面心',body:'体心'});
  const layoutModes=freeze(['single','neighbors','block']);
  const known=new WeakSet(),pow=n=>10n**BigInt(n);
  const precision=60,Q=pow(precision);
  const pos=xyz=>freeze(xyz),minusHalf=.5,vector=(x,y,z)=>pos([x,y,z]);
  const xyz=k=>pos(k.map(v=>(v-1)*.5));
  const cKey=k=>k.join(','),siteId=k=>'site-'+k.join(''),occurrenceId=k=>'point-'+cKey(k);
  const samples=freeze({corner:siteId([0,0,0]),edge:siteId([0,1,0]),face:siteId([1,1,0]),body:siteId([1,1,1])});

  function parse(raw){
    if(typeof raw!=='number'&&typeof raw!=='string'||typeof raw==='number'&&!Number.isFinite(raw))return null;
    const t=String(raw);if(t.length>96)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,2}))?$/i.exec(t.trim());
    if(!m)return null;
    const [i,f='']=m[2].split('.'),e=Number(m[3]||0);
    if(i.length+f.length>72||Math.abs(e)>precision)return null;
    let n=BigInt(i+f),places=f.length-e;
    if(n===0n)return 0n;
    while(places>0&&n%10n===0n){n/=10n;places--;}
    if(places>precision)return null;
    return (m[1]==='-'?-n:n)*pow(precision-places);
  }
  function text(n,places=precision){
    const val=String(n<0n?-n:n).padStart(places+1,'0'),tail=val.slice(-places).replace(/0+$/,'');
    return (n<0n?'-':'')+val.slice(0,-places)+(tail?'.'+tail:'');
  }
  function fraction(n,d=1){
    let a=n,b=d;
    while(b)[a,b]=[b,a%b];
    const numerator=n/a,denominator=d/a;
    return freeze({numerator,denominator,text:denominator===1?String(numerator):numerator+'/'+denominator,value:numerator/denominator});
  }
  const allowedMin=parse(limits.a[0]),allowedMax=parse(limits.a[1]);
  const zero=vector(0,0,0);
  const oneCell=freeze([zero]);
  const neighborCells=freeze([zero,vector(-1,0,0),vector(1,0,0),vector(0,-1,0),vector(0,1,0),vector(0,0,-1),vector(0,0,1)]);
  const cubes=values=>values.flatMap(x=>values.flatMap(y=>values.map(z=>vector(x,y,z))));
  const blockCells=freeze(cubes([0,1]));
  const allLocalGrid=freeze(cubes([0,1,2]));
  const corners=freeze(cubes([-.5,.5]));
  const edges=freeze(corners.flatMap((a,i)=>corners.filter((b,j)=>j>i&&a.filter((x,k)=>x!==b[k]).length===1).map(b=>freeze([a,b]))));

  function elementAt(structure,boundaries){
    if(structure==='nacl')return boundaries%2?'Cl':'Na';
    if(structure==='sc')return boundaries===3?'X':null;
    if(structure==='bcc')return boundaries===3||boundaries===0?'X':null;
    return boundaries===3||boundaries===1?'X':null;
  }

  function solve(input=defaults){
    if(!plain(input))return err('params','invalid-input','请填写一个常规立方晶胞模型。');
    for(const k of Object.keys(input))if(k!=='a'&&k!=='structure')return err('params','unknown-field','仅支持结构类型与教学边长，不设粒子直径、压力或物性。');
    const structure=own(input,'structure')?input.structure:defaults.structure;
    if(typeof structure!=='string'||!own(structures,structure))return err('structure','invalid-structure','请选择 NaCl、简单立方、体心立方或面心立方。');
    const edge=own(input,'a')?input.a:defaults.a,units=parse(edge);
    if(units===null)return err('a','invalid-number','边长需为有效十进制数（最多60位小数）。');
    if(units<allowedMin||units>allowedMax)return err('a','out-of-range','模型边长须介于 0.42 与 0.80 nm 之间（含端点）。');
    const aExact=text(units),a=Number(aExact),volumeExact=text(units**3n,precision*3),volume=Number(volumeExact);
    const model=structures[structure],sites=[];
    for(const grid of allLocalGrid){
      const boundary=grid.filter(x=>x!==1).length,element=elementAt(structure,boundary);
      if(element===null)continue;
      const position=xyz(grid),phase=4-boundary,kind=sitesByKind[phase-1],weight=fraction(1,2**boundary);
      sites.push(freeze({id:siteId(grid),element,species:element,kind,phase,grid,position,positionNm:pos(position.map(x=>x*a)),
        boundaryAxes:pos(grid.map((x,i)=>x===1?null:i).filter(x=>x!==null)),fraction:weight}));
    }
    const totals=Object.fromEntries(model.elements.map(e=>[e,0]));
    const ledger=freeze(sitesByKind.map((kind,j)=>{
      const group=sites.filter(p=>p.kind===kind),count=group.length,sharedBy=2**(3-j);
      const weight=fraction(1,sharedBy), contribution=fraction(count,sharedBy);
      const element=group[0]?.element??null;
      if(element!==null)totals[element]+=contribution.value;
      return freeze({kind,phase:j+1,label:labels[kind],element,count,fraction:weight,contribution,siteIds:freeze(group.map(p=>p.id))});
    }));
    const primarySamples=freeze(Object.fromEntries(sitesByKind.map(k=>[k,sites.some(s=>s.id===samples[k])?samples[k]:null])));
    const geometry=freeze({edgeNm:a,min:vector(-.5,-.5,-.5),max:vector(.5,.5,.5),corners,edges});
    const q=freeze({ok:true,version:1,structure,model,a,aExact,edgeNm:a,volume,volumeNm3:volume,volumeExact,
      params:freeze({structure,a}),paramsExact:freeze({structure,a:aExact}),geometry,sites:freeze(sites),samples:primarySamples,ledger,
      totals:freeze(totals),total:Object.values(totals).reduce((x,y)=>x+y,0),formulaUnits:structure==='nacl'?Math.min(totals.Cl,totals.Na):null});
    known.add(q);
    return q;
  }

  function commit(previous,patch){
    if(!known.has(previous))return freeze({...err('params','invalid-previous','没有可保留的已应用晶胞。'),solution:null});
    if(!plain(patch))return freeze({...err('params','invalid-input','请填写一个常规立方晶胞模型。'),solution:previous});
    const next=solve({...previous.paramsExact,...patch});
    return next.ok?freeze({ok:true,solution:next}):freeze({...next,solution:previous});
  }

  function cell(offset){
    return freeze({id:cKey(offset),offset,center:offset,primary:offset.every(x=>x===0),
      min:pos(offset.map(x=>x-minusHalf)),max:pos(offset.map(x=>x+minusHalf))});
  }
  function layout(q,mode='single'){
    if(!known.has(q))return err('params','invalid-solution','请选择已应用晶胞。');
    if(!layoutModes.includes(mode))return err('mode','invalid-layout','请选择单胞、相邻六面或2×2×2。');
    const offsets=mode==='single'?oneCell:mode==='neighbors'?neighborCells:blockCells, cells=freeze(offsets.map(cell));
    const locations=new Map();
    for(const c of cells){
      for(const site of q.sites){
        const grid=site.grid.map((v,j)=>v+2*c.offset[j]),id=occurrenceId(grid);
        if(!locations.has(id))locations.set(id,{id,grid:pos(grid),element:site.element,species:site.element,cellIds:[],primarySiteId:null});
        const item=locations.get(id);
        if(item.element!==site.element)throw new Error('inconsistent periodic site');
        item.cellIds.push(c.id);
        if(c.primary)item.primarySiteId=site.id;
      }
    }
    const sites=freeze([...locations.values()].map(g=>{
      const position=xyz(g.grid);
      return freeze({...g,cellIds:freeze(g.cellIds),position,positionNm:pos(position.map(x=>x*q.a)),
        primary:g.primarySiteId!==null});
    }));
    const bounds=freeze({min:pos([0,1,2].map(j=>Math.min(...cells.map(c=>c.min[j])))),
      max:pos([0,1,2].map(j=>Math.max(...cells.map(c=>c.max[j]))))});
    return freeze({ok:true,mode,referenceCellId:'0,0,0',cells,sites,bounds,visibleSiteCount:sites.length,
      referenceSiteCount:q.sites.length,ledger:q.ledger,totals:q.totals,total:q.total});
  }

  function share(q,id){
    if(!known.has(q))return err('params','invalid-solution','请选择已应用晶胞。');
    if(typeof id!=='string')return err('site','invalid-site','请选择本晶胞的真实格点。');
    const site=q.sites.find(s=>s.id===id);
    if(!site)return err('site','invalid-site','当前结构在该位置没有格点。');
    const axisChoices=site.grid.map(g=>g===0?[-1,0]:g===2?[0,1]:[0]);
    const offsets=axisChoices[0].flatMap(x=>axisChoices[1].flatMap(y=>axisChoices[2].map(z=>vector(x,y,z))));
    const pieces=freeze(offsets.map(offset=>{
      const owner=cell(offset),side=pos(site.grid.map((g,j)=>g===1?0:offset[j]>site.position[j]?1:-1));
      return freeze({cellId:owner.id,offset,primary:owner.primary,side,min:owner.min,max:owner.max,cell:owner,fraction:site.fraction});
    }));
    return freeze({ok:true,site,pieces,cells:freeze(pieces.map(p=>p.cell)),referenceFraction:site.fraction,
      referencePiece:pieces.find(p=>p.primary),referenceCellId:'0,0,0'});
  }
  return freeze({defaults,limits,structures,layoutModes,solve,commit,layout,share});
});
