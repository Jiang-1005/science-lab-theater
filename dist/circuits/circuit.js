(()=>{
'use strict';
// Solve DC networks with ideal wires. No UI/DOM dependency in solve().
const TYPES={R:'电阻',S:'开关',W:'导线',E:'电源'};
const sourceVoltage=Object.freeze({min:.5,max:24});
const validSourceVoltage=v=>Number.isFinite(v)&&v>=sourceVoltage.min&&v<=sourceVoltage.max;
const dot=(xs,ys)=>xs.reduce((n,x,j)=>n+x*ys[j],0);
function gaussian(m,b){
  const n=b.length,a=m.map((r,i)=>[...r,b[i]]),pivots=[],eps=1e-10;
  let k=0;
  for(let j=0;j<n&&k<n;j++){
    let i=k;for(let r=k+1;r<n;r++)if(Math.abs(a[r][j])>Math.abs(a[i][j]))i=r;
    if(Math.abs(a[i][j])<eps)continue;
    [a[i],a[k]]=[a[k],a[i]];
    const div=a[k][j];for(let s=j;s<=n;s++)a[k][s]/=div;
    for(let r=0;r<n;r++){if(r===k)continue;const f=a[r][j];if(Math.abs(f)<eps)continue;for(let s=j;s<=n;s++)a[r][s]-=f*a[k][s];}
    pivots.push(j);k++;
  }
  if(a.slice(k).some(r=>Math.abs(r[n])>eps))return {status:'conflict'};
  if(k<n)return {status:'singular'};
  const x=Array(n).fill(0);pivots.forEach((j,i)=>x[j]=a[i][n]);return {status:'ok',x};
}
// Compare only exact parallel voltage constraints at the *electrically*
// collapsed terminals, with a common polarity. No tolerance can turn two
// distinct prescribed voltages into the same ideal source.
function parallelConstraints(sources,find){
  const pairs=new Map(),keep=[],shared=new Set(),families=[];
  for(const [i,p] of sources.entries()){
    const a=find(p.a),b=find(p.b),forward=a<b,lo=forward?a:b,hi=forward?b:a;
    if(!pairs.has(lo))pairs.set(lo,new Map());
    const row=pairs.get(lo),known=row.get(hi),signed=forward?p.v:-p.v;
    if(!known){row.set(hi,{i,signed});keep.push(i);continue;}
    if(signed!==known.signed)return {conflict:true};
    if(!known.members){known.members=[known.i];families.push(known.members);}
    known.members.push(i);shared.add(known.i);shared.add(i);
  }
  return {keep,shared,families};
}
// The virtual source's accepted Number is presented and edited as its
// canonical decimal value (0.5–24 V, step=any). Check exact KVL on every
// source-only loop after collapsing ideal conductors, before numerical
// elimination can confuse a tiny contradiction with a redundant equation.
// Resistive paths are not voltage constraints and do not participate.
function conflictingSourceCycle(sources,find){
  if(sources.length<3||!sources.every(p=>validSourceVoltage(p.v)))return false;
  const digits=sources.map(p=>String(p.v).split('.'));
  const places=Math.max(...digits.map(([,f])=>f?.length??0));
  const graph=new Map();
  function edge(from,to,change){
    if(!graph.has(from))graph.set(from,[]);
    graph.get(from).push({to,change});
  }
  for(const [i,p] of sources.entries()){
    const a=find(p.a),b=find(p.b),[whole,frac='']=digits[i],
      volts=BigInt(whole+frac.padEnd(places,'0'));
    edge(a,b,-volts);edge(b,a,volts);
  }
  const volts=new Map();
  for(const origin of graph.keys()){
    if(volts.has(origin))continue;
    const queue=[origin];volts.set(origin,0n);
    for(let i=0;i<queue.length;i++){
      const a=queue[i];
      for(const {to,change} of graph.get(a)){
        const expected=volts.get(a)+change;
        if(volts.has(to)){if(volts.get(to)!==expected)return true;}
        else{volts.set(to,expected);queue.push(to);}
      }
    }
  }
  return false;
}
function solve({nodes,parts,ground}){
  const id=nodes.map(n=>n.id),parent=new Map(id.map(k=>[k,k]));
  const find=k=>{while(parent.get(k)!==k){parent.set(k,parent.get(parent.get(k)));k=parent.get(k);}return k};
  const liveShort=p=>p.t==='W'||p.t==='S'&&p.closed;
  const shorts=parts.filter(liveShort), links=parts.filter(p=>p.t==='E'||p.t==='R');
  shorts.forEach(p=>{parent.set(find(p.a),find(p.b))});
  const reduced=[...new Set(id.map(find))],adj=new Map(reduced.map(k=>[k,new Set()]));
  links.forEach(p=>{const a=find(p.a),b=find(p.b);adj.get(a).add(b);adj.get(b).add(a)});
  // A disconnected island has an internal voltage datum, not a voltage relative to global 0 V.
  const seen=new Set(),v={},relative={},domain={},ans={},sys={},problems=[],partialNets=new Map();
  const ref=ground?find(ground):null;
  for(const g of reduced){
    if(seen.has(g))continue;
    const comp=new Set([g]),queue=[g]; seen.add(g);
    for(let i=0;i<queue.length;i++)for(const q of adj.get(queue[i]))if(!seen.has(q)){seen.add(q);comp.add(q);queue.push(q)}
    const grounded=comp.has(ref),base=grounded?ref:g;
    const xs=[...comp].filter(x=>x!==base),lookup=new Map(xs.map((q,j)=>[q,j]));
    const work=links.filter(p=>comp.has(find(p.a))),sources=work.filter(p=>p.t==='E');
    const dim=xs.length+sources.length,m=Array.from({length:dim},()=>Array(dim).fill(0)),rhs=Array(dim).fill(0);
    let shorted=false;
    for(const p of work){
      const a=lookup.get(find(p.a)),b=lookup.get(find(p.b));
      if(p.t==='R'){
        const k=1/p.r;
        if(a!==undefined)m[a][a]+=k;
        if(b!==undefined)m[b][b]+=k;
        if(a!==undefined&&b!==undefined){m[a][b]-=k;m[b][a]-=k;}
      }else{
        if(find(p.a)===find(p.b))shorted=true;
        const i=xs.length+sources.indexOf(p);
        if(a!==undefined){m[a][i]+=1;m[i][a]+=1}
        if(b!==undefined){m[b][i]-=1;m[i][b]-=1}
        rhs[i]=p.v;
      }
    }
    const paired=shorted?null:parallelConstraints(sources,find);
    const r=shorted?{status:'short'}:paired.conflict||conflictingSourceCycle(sources,find)?{status:'conflict'}:gaussian(m,rhs);
    let x=r.x,partial=false,retained=null;
    if(r.status==='singular'&&paired.shared.size){
      // Strip only identical redundant constraints. The full network still
      // has undetermined current sharing between those identical sources.
      // Do not display ANY reduced values unless the remaining system is unique.
      const indices=[...xs.map((_,i)=>i),...paired.keep.map(i=>xs.length+i)];
      const reduced=gaussian(indices.map(i=>indices.map(j=>m[i][j])),indices.map(i=>rhs[i]));
      if(reduced.status==='ok'){
        x=reduced.x;partial=true;
        retained=new Map(paired.keep.map((sourceIndex,i)=>[sourceIndex,xs.length+i]));
        // The reduced source supplies only the family TOTAL, never an
        // individual share. Keep the physical pre-collapse pin of each source.
        const families=paired.families.map(ids=>{
          const first=ids[0],positive=find(sources[first].a);
          return {total:x[retained.get(first)],pins:ids.map(i=>({a:sources[i].a,b:sources[i].b,
            sign:find(sources[i].a)===positive?1:-1}))};
        });
        partialNets.set(base,{local:grounded?'ok':'float',families});
      }
    }
    const solved=r.status==='ok'||partial,local=grounded?'ok':'float',status=r.status==='ok'?local:r.status;
    const members=id.filter(q=>comp.has(find(q)));
    if(status!=='ok')problems.push(partial?{status,nodes:members,partial:true}:{status,nodes:members});
    for(const a of members){
      sys[a]=status;
      domain[a]=solved?base:null;
      relative[a]=solved?(find(a)===base?0:x[lookup.get(find(a))]):null;
      v[a]=grounded?relative[a]:null;
    }
    for(const p of work){
      const volt=solved?relative[p.a]-relative[p.b]:null,source=p.t==='E'?sources.indexOf(p):-1,
        unknown=partial&&source>=0&&paired.shared.has(source);
      const amp=volt===null||unknown?null:p.t==='R'?volt/p.r:x[partial?retained.get(source):xs.length+source];
      ans[p.id]={v:volt,i:amp,w:amp===null?null:volt*amp,status:solved&&!unknown?local:status};
    }
  }
  // Recover currents through a wire/closed switch only if that edge is a bridge in its ideal-metal group.
  // Cutting a non-bridge leaves an ideal loop, for which individual currents are undetermined.
  const injections=Object.fromEntries(id.map(k=>[k,0]));
  for(const p of links){const i=ans[p.id].i;if(i!==null){injections[p.a]-=i;injections[p.b]+=i;}}
  for(const p of shorts){
    const status=sys[p.a],partial=partialNets.get(domain[p.a]);
    let amp=null,s=status;
    if(status==='ok'||status==='float'||partial){
      const queue=[p.a],seen=new Set(queue);
      for(let j=0;j<queue.length;j++)for(const k of shorts){
        if(k===p)continue;
        const next=k.a===queue[j]?k.b:k.b===queue[j]?k.a:null;
        if(next!==null&&!seen.has(next)){seen.add(next);queue.push(next);}
      }
      if(seen.has(p.b))s='loop';else{
        amp=queue.reduce((n,k)=>n+injections[k],0);
        if(partial){
          s=partial.local;
          for(const {pins,total} of partial.families){
            // Sum current entering this side of the cut. A family's
            // unknown division cancels only if ALL its members enter
            // with the same coefficient (including zero).
            const factor=k=>k.sign*(Number(seen.has(k.b))-Number(seen.has(k.a))),c=factor(pins[0]);
            if(pins.some(k=>factor(k)!==c)){amp=null;s='singular';break;}
            amp+=c*total;
          }
        }
      }
    }
    // In a solved ideal-conductor cycle I is not unique, but every
    // finite solution still has U=0 and therefore P=0. A contradictory
    // network has no valid solution and must not acquire this reading.
    ans[p.id]={v:0,i:amp,w:amp!==null||s==='loop'||partial?0:null,status:s};
  }
  // Current in an open switch is zero; its terminal voltage needs a common solved datum.
  for(const p of parts)if(p.t==='S'&&!p.closed){
    const same=domain[p.a]!==null&&domain[p.a]===domain[p.b];
    ans[p.id]={v:same?relative[p.a]-relative[p.b]:null,i:0,w:0,status:'open'};
  }
  // The original bridge admits a direct balanced/null calculation. Avoid
  // subtracting rounded node values or residual KCL currents at its null.
  const bridge=originalBridge(parts),center=ans.S1;
  if(bridge&&center&&(center.status==='open'?Number.isFinite(center.v):Number.isFinite(center.i))){
    if(center.status==='open')center.v=bridge.openV;
    else center.i=bridge.closedI;
    center.bridgeDirection=Math.sign(center.i);
  }
  return {v,ans,sys,problems};
}
const N=(id,x,y,name)=>({id,x,y,name});
const R=(id,a,b,r)=>({id,a,b,r,t:'R'}),E=(id,a,b,v)=>({id,a,b,v,t:'E'}),S=(id,a,b,closed)=>({id,a,b,closed,t:'S'}),W=(id,a,b)=>({id,a,b,t:'W'});
function preset(key){
  if(key==='series')return {
    ground:'A',nodes:[N('A',180,357,'A'),N('B',180,123,'B'),N('C',465,123,'C'),N('D',750,123,'D'),N('E',750,357,'E')],
    parts:[E('E1','B','A',6),R('R1','B','C',6),R('R2','C','D',3),S('S1','D','E',true),W('W1','E','A')]};
  if(key==='parallel')return {
    ground:'A',nodes:[N('A',150,377,'A'),N('B',150,93,'B'),N('C',415,93,'C'),N('D',752,93,'D'),N('E',752,377,'E'),N('F',415,377,'F'),N('G',752,253,'G')],
    parts:[E('E1','B','A',6),W('W1','B','C'),W('W2','C','D'),W('W3','E','F'),W('W4','F','A'),R('R1','C','F',6),R('R2','D','G',3),S('S1','G','E',true)]};
  if(key==='bridge')return {
    ground:'A',nodes:[N('A',125,398,'A'),N('B',125,83,'B'),N('C',527,83,'C'),N('D',350,240,'D'),N('E',704,240,'E'),N('F',527,398,'F')],
    parts:[E('E1','B','A',6),W('W1','B','C'),W('W2','F','A'),R('R1','C','D',6),R('R2','D','F',6),R('R3','C','E',6),R('R4','E','F',6),S('S1','D','E',true)]};
  return {ground:'A',nodes:[N('A',210,334,'A'),N('B',210,146,'B'),N('C',510,146,'C'),N('D',713,334,'D')],parts:[]};
}
function originalBridge(parts){
  if(parts.length!==8)return null;
  const index=Object.fromEntries(parts.map(p=>[p.id,p]));
  const reversed=index.E1?.a==='A'&&index.E1?.b==='B';
  const centreReversed=index.S1?.a==='E'&&index.S1?.b==='D';
  // Swapping just the preset source's two terminals reverses the drive
  // while leaving the exact arms and the equivalent resistance unchanged.
  // Moving either terminal to another node still uses the general solver.
  if(!preset('bridge').parts.every(orig=>{
    const p=index[orig.id];return p?.t===orig.t&&((p.a===orig.a&&p.b===orig.b)||(orig.id==='E1'&&reversed)||(orig.id==='S1'&&centreReversed));
  }))return null;
  const rs=['R1','R2','R3','R4'].map(id=>index[id].r),supply=index.E1.v;
  if(!rs.every(r=>Number.isFinite(r)&&r>=1&&r<=1e6)||!validSourceVoltage(supply))return null;
  const decimal=rs.map(r=>String(r).split('.')),places=Math.max(...decimal.map(([,f])=>f?.length??0));
  const [a,b,c,d]=decimal.map(([whole,frac=''])=>BigInt(whole+frac.padEnd(places,'0')));
  // Compare the Decimal resistor ratios before division. Source polarity
  // changes the physical drive; swapping only the switch's role labels
  // changes its local A → B sign, not the physical bridge or resistance.
  const orientation=(reversed?-1:1)*(centreReversed?-1:1);
  const drive=Number(b*c-a*d)*supply*orientation/10**(2*places)||0;
  const [r1,r2,r3,r4]=rs,l=r1+r2,r=r3+r4;
  return {openV:drive/(l*r),closedI:drive/(r1*r2*r+r3*r4*l),
    centreResistance:r1*r2/l+r3*r4/r};
}
// Data-only first native slice: world, renderer and UI remain owned by
// their host. A view may act only on the exact model/answer pair it drew.
function createSwitchSession(key='series'){
  if(!['series','parallel','bridge'].includes(key))return null;
  const freezeTree=value=>{
    if(value&&typeof value==='object'&&!Object.isFrozen(value)){
      for(const part of Object.values(value))freezeTree(part);
      Object.freeze(value);
    }
    return value;
  };
  let active=false,rev=0,receipt=null;
  const publish=(model,answer=solve(model))=>Object.freeze({
    revision:++rev,model:freezeTree(model),answer:freezeTree(answer)
  });
  let frame=publish(preset(key));
  function setActive(on){
    if(typeof on!=='boolean')return null;
    if(on!==active){active=on;receipt=null;frame=publish(frame.model,frame.answer);}
    return frame;
  }
  function confirmDraw(shown){
    if(!active||shown!==frame)return null;
    if(!receipt)receipt=Object.freeze({revision:frame.revision});
    return receipt;
  }
  function setClosed(drawn,id,closed){
    if(!receipt||drawn!==receipt||typeof closed!=='boolean')return null;
    const {model}=frame,p=model.parts.find(x=>x.id===id);
    if(p?.t!=='S')return null;
    if(p.closed!==closed){
      frame=publish({...model,parts:model.parts.map(x=>x===p?{...x,closed}:x)});
      receipt=null;
    }
    return frame;
  }
  function setSourceVoltage(drawn, volts){
    if(key!=='series'||!active||!receipt||drawn!==receipt||!validSourceVoltage(volts))return null;
    const {model}=frame,source=model.parts.find(p=>p.id==='E1'&&p.t==='E');
    if(!source)return null;
    if(source.v!==volts){
      frame=publish({...model,parts:model.parts.map(p=>p===source?{...p,v:volts}:p)});
      receipt=null;
    }
    return frame;
  }
  return Object.freeze({getFrame:()=>frame,setActive,confirmDraw,setClosed,setSourceVoltage});
}
// A net can contain several junctions joined by ideal wires. Count only
// the actual leads on this post, before those wires are collapsed.
function junction(model,solution,id){
  const rows=[];
  for(const p of model.parts){
    if(p.a!==id&&p.b!==id)continue;
    const current=solution.ans[p.id]?.i;
    const signed=Number.isFinite(current)?(p.a===p.b?0:p.b===id?current:-current):null;
    rows.push({id:p.id,other:p.a===id?p.b:p.a,inward:signed===0?0:signed});
  }
  const known=rows.every(x=>x.inward!==null);
  const sum=direction=>known?rows.reduce((total,r)=>total+Math.max(0,direction*r.inward),0):null;
  return {rows,incoming:sum(1),outgoing:sum(-1)};
}
const circuitApi=Object.freeze({solve,preset,gaussian,createSwitchSession,sourceVoltage,junction});
if(typeof module!=='undefined')module.exports=circuitApi;
else globalThis.ScienceCircuitCore=circuitApi;

// A model host can provide a partial document for canvas resources. Mount
// only when real lookups are available and the standalone circuit tools exist.
if(typeof document!=='undefined'&&typeof document?.getElementById==='function'&&
   document.getElementById('circuit-view-switch')&&document.getElementById('board'))(()=>{
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const boards={
  series:['串联：只有一条路','按范例断开 S1，电源电流会变成多少？',['0 A','0.667 A','2 A'],0,'串联只有一条通路。断开后没有闭合回路，点编辑台的开关，观察模拟读数。'],
  parallel:['并联：电流从节点分岔','按范例断开右支路，电源电流从 3 A 变成多少？',['0 A','1 A','2 A'],1,'右支路原来 2 A，断开后左支路仍是 1 A。请开关 S1，看两条支路的变化。'],
  bridge:['电桥：接通也不一定有电流','电桥平衡时，S1 闭合却没有电流，为什么？',['S1 故障','电源没输出','S1 两端等电位'],2,'两个中点等电位（电压差为 0 V），闭合中线没有净电流。改一只电阻，再看中线的模拟电流。'],
  blank:['自由接线：从一张空图开始','有 6 V 电源和一只 3 Ω 电阻，闭合回路后会是多少？',['0 A','0.5 A','2 A'],2,'I = 6 V ÷ 3 Ω = 2 A。自己接两只元件到同一对节点验证。']
};
let design='series',state=preset(design),selected='S1',data=solve(state);
let joining=null,endpointA=null,endpointB=null,drag=null,guess=null,repaintToken=null,diagramKnife=null;
let workbench=null,viewMode='diagram',available=false,wantsPhysical=true,pageAway=false;
const inputActive=()=>!pageAway&&!document.hidden&&document.visibilityState!=='hidden';
const node=id=>state.nodes.find(n=>n.id===id),part=id=>state.parts.find(p=>p.id===id);
const sameWireJack=(p,side,target)=>p?.t==='W'&&target===p[side==='a'?'b':'a'];
const wireJackHint='一根导线需要两个不同的接线柱，已保留原连接。';
const DISPLAY_ZERO=1e-9;
const fixed=(n,k=3,tiny=false)=>{if(n===null||n===undefined||!Number.isFinite(n))return '—';if(n===0)return '0';if(!tiny&&Math.abs(n)<DISPLAY_ZERO)return '≈0';if(Math.abs(n)<.001)return n.toExponential(1);return String(Number(n.toFixed(k)));};
const phys=(v,unit,tiny=false)=>v===null||v===undefined?'—':fixed(v,3,tiny)+' '+unit;
const sourceDirectionVisible=m=>[m?.i,m?.w].some(n=>Number.isFinite(n)&&Math.abs(n)>=DISPLAY_ZERO);
const branchTiny=(m,p)=>m.bridgeDirection!==undefined||(p?.t==='E'&&sourceDirectionVisible(m));
// A visibly open, otherwise solvable conducting branch has no alternative
// return path. KCL therefore makes its current and power exactly zero
// (and a resistor's voltage zero). This is a graph proof for the display,
// not a tolerance-based change to the solved circuit or its direction.
const conducting=p=>p.t==='R'||p.t==='E'||p.t==='W'||p.t==='S'&&p.closed;
function displayBranchValue(p,m,key,n=m?.[key]){
  if(!p||!Number.isFinite(n)||n===0||Math.abs(n)>=DISPLAY_ZERO||
     !['ok','float'].includes(m?.status)||!conducting(p)||
     (key!=='i'&&key!=='w'&&!(p.t==='R'&&key==='v')))return n;
  const seen=new Set([p.a]),queue=[p.a];
  for(let i=0;i<queue.length&&!seen.has(p.b);i++)for(const edge of state.parts){
    if(edge===p||!conducting(edge))continue;
    const next=edge.a===queue[i]?edge.b:edge.b===queue[i]?edge.a:null;
    if(next!==null&&!seen.has(next)){seen.add(next);queue.push(next);}
  }
  return seen.has(p.b)?n:0;
}
const branchRead=(m,k,unit,p)=>{
  const n=displayBranchValue(p,m,k);
  // A positive modeled resistor loss below the normal display floor is
  // unresolved by this display, not a power-free closed resistor.
  if(p?.t==='R'&&k==='w'&&n>0&&n<DISPLAY_ZERO)return '＜1 nW';
  return phys(n,unit,branchTiny(m,p));
};
const cue=m=>m.bridgeDirection??(Number.isFinite(m.i)&&Math.abs(m.i)>1e-8?Math.sign(m.i):0);
const statusText={ok:'已解算',float:'浮空，节点对基准的电压未定',short:'理想电源两端被短接',conflict:'理想电压约束互相矛盾',singular:'理想源约束重复，电流解不唯一',loop:'理想导线成环，单条电流未定',open:'断开，电流为 0'};
const label=(p,formal=false)=>p.id+(p.t==='R'?' · '+p.r+' Ω':p.t==='E'?' · '+p.v+' V':p.t==='S'?' · '+(p.closed?'闭合':'断开'):formal?' · 导线':'');
const cap=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const path=ps=>ps.map((xy,i)=>(i?'L':'M')+xy.join(',')).join(' ');
const line=(ps,cls='trace')=>'<path class="'+cls+'" d="'+path(ps)+'"/>';
function gpart(p){
 const a=node(p.a),b=node(p.b),dist=Math.hypot(b.x-a.x,b.y-a.y),out=data.ans[p.id],flow=cue(out);
 const vx=dist?(b.x-a.x)/dist:1,vy=dist?(b.y-a.y)/dist:0,nx=-vy,ny=vx,mid=dist*.5;
 const sim=state.parts.filter(q=>(q.a===p.a&&q.b===p.b)||(q.a===p.b&&q.b===p.a));
 const lane=(sim.indexOf(p)-(sim.length-1)/2)*(p.a<=p.b?1:-1);
 const lift=cap(lane*55,-85,85),h=Math.min(dist*.24,33);
 const f=(s,bump=0)=>{const z=bump+lift*(dist?Math.min(1,(s/(dist*.24)),((dist-s)/(dist*.24))):0);return [+(a.x+s*vx+z*nx).toFixed(1),+(a.y+s*vy+z*ny).toFixed(1)];};
 const text=(s,ofs,body,cls='')=>{const [x,y]=f(s,ofs);return '<text class="part-label '+cls+'" x="'+x+'" y="'+y+'">'+body+'</text>';};
 const poly=(ps,cls)=>'<polygon class="'+cls+'" points="'+ps.map(x=>x.join(',')).join(' ')+'"/>';
 let drawing='',extra='';
 if(dist<7){
   const cx=a.x+8+Math.min(sim.indexOf(p),3)*12,cy=a.y-9;
   return '<g class="svg-branch" data-part="'+p.id+'"><circle class="chip" cx="'+cx+'" cy="'+cy+'" r="21"/><text class="part-label" x="'+cx+'" y="'+cy+'">'+p.id+'</text></g>';
 }
 if(p.t==='W'){
    drawing=line([f(0),f(dist*.26),f(dist*.74),f(dist)]);
    if(selected===p.id&&dist>40)extra+=text(mid,24,p.id,'wire');
 }else if(p.t==='R'){
    drawing=line([f(0),f(Math.min(dist*.26,mid-h)),f(mid-h)])+poly([f(mid-h,-13),f(mid+h,-13),f(mid+h,13),f(mid-h,13)],'chip')+line([f(mid+h),f(Math.max(dist*.74,mid+h)),f(dist)]);
 }else if(p.t==='E'){
    const g=Math.min(7,dist*.12);
    drawing=line([f(0),f(dist*.26),f(mid-g)])+line([f(mid-g,-23),f(mid-g,23)])+line([f(mid+g,-13),f(mid+g,13)])+line([f(mid+g),f(dist*.74),f(dist)]);
    if(dist>85)extra+=text(mid-g-15,26,'+','polar');
 }else{
    const l=Math.min(dist*.22,40),left=f(mid-l),right=f(mid+l);
    const tip=p.closed?right:f(mid+l*.8,-Math.min(22,dist*.22));
    drawing=line([f(0),f(Math.min(dist*.26,mid-l)),left])+line([right,f(Math.max(dist*.74,mid+l)),f(dist)]);
    if(!joining&&dist>=34){
      // Only the moving blade operates the switch; its circles, nearby
      // conductors and reconnection handles retain their own hit targets.
      const along=t=>[left[0]+(tip[0]-left[0])*t,left[1]+(tip[1]-left[1])*t];
      drawing+='<path class="svg-knife-hit" data-diagram-knife="'+p.id+'" d="'+path([along(.20),along(.80)])+'"><title>拨杆：点击'+(p.closed?'断开':'闭合')+'</title></path>';
    }
    drawing+=line([left,tip],'trace svg-knife-blade');
    for(const v of [left,right])drawing+='<circle class="chip" cx="'+v[0]+'" cy="'+v[1]+'" r="5"/>';
 }
 if(p.t!=='W'&&dist>30){
   // Keep labels on the upper/right side by default and outside dense bridge center if needed.
   const sign=(Math.abs(ny)>.57?(ny<0?1:-1):nx<0?-1:1);
   const shift=dist<108?27:36;
   const [lx,ly]=f(mid,sign*shift);
   extra+='<text class="part-label" x="'+lx+'" y="'+ly+'">'+esc(label(p))+'</text>';
   if(dist>107)extra+='<text class="part-label detail" x="'+lx+'" y="'+(ly+(Math.abs(vx)>.65?-22:23))+'">'+phys(out.i===null?null:Math.abs(out.i),'A',branchTiny(out,p))+'</text>';
 }
 if(flow&&dist>65){
    const d=flow, at=dist*(d>0?.83:.17),a1=f(at+d*9),r2=f(at-d*7,5),r3=f(at-d*7,-5);
    extra+=poly([a1,r2,r3],'current');
 }
 let handles='';
 if(selected===p.id){
   for(const [which,t] of [['a',.25],['b',.75]]){
     const pos=f(dist*t),[cx,cy]=pos;
     handles+='<g class="port" data-port="'+which+'" data-edge="'+p.id+'"><circle cx="'+cx+'" cy="'+cy+'" r="23" fill="transparent"/><circle cx="'+cx+'" cy="'+cy+'" r="7"/><text x="'+(cx+10)+'" y="'+(cy+5)+'">'+which.toUpperCase()+'</text></g>';
   }
 }
 const cls=selected===p.id?' is-selected':p.t==='S'&&!p.closed?' is-open':'';
 return {base:'<g class="svg-branch'+cls+(flow?' on-current':'')+'" data-part="'+p.id+'"><path d="'+path([f(0),f(dist*.26),f(dist*.74),f(dist)])+'" stroke="transparent" stroke-width="32" fill="none"/>'+drawing+extra+'</g>',handles};
}
function gnode(n){
 const selectedClass=selected===n.id?' is-selected':'',status=data.sys[n.id],target=drag&&drag.kind==='port'&&drag.target===n.id?' is-target':'';
 const go=endpointA===n.id||endpointB===n.id?' is-target':'';
 const stateClass=status==='float'?' is-floating':status!=='ok'?' is-invalid':'';
 const a=n.x>816?-1:1, vert=n.y<74?1:-1,anchor=a<0?'end':'start';
 const ref=state.ground===n.id,letter=n.name+(ref?' · 基准':'');
 const ring=ref?'<circle class="reference-datum" r="16.5"/>':'';
 return '<g class="node'+selectedClass+stateClass+target+go+'" data-node="'+n.id+'"'+(ref?' data-node-reference="true"':'')+' transform="translate('+n.x+' '+n.y+')">'+ring+
 '<circle r="23" fill="transparent"/><circle class="node-halo" r="13"/><circle class="pin-core" r="7.5"/><text class="node-tag" text-anchor="'+anchor+'" x="'+a*15+'" y="'+vert*14+'">'+letter+'</text><text class="node-tag node-voltage" text-anchor="'+anchor+'" x="'+a*15+'" y="'+(vert<0?23:34)+'">'+phys(data.v[n.id],'V')+'</text></g>';
}
function refreshBoard(){
 const records=state.parts.map(gpart),base=records.map(d=>d.base||d).join(''),handles=records.map(d=>d.handles||'').join('');
 let dashed='';
 if(drag&&drag.kind==='port'){
   const q=part(drag.id),other=q&&node(q[drag.port==='a'?'b':'a']);
   if(other)dashed='<path d="M'+other.x+','+other.y+'L'+drag.x+','+drag.y+'" stroke="#ffc789" stroke-width="3" stroke-dasharray="6 8" fill="none" pointer-events="none"/>';
 }
 $('schematic').innerHTML=base+dashed+state.nodes.map(gnode).join('')+handles;
 if(viewMode==='physical')workbench?.render(state,data,{selected,joining,endpointA,endpointB,drag});
}
function refreshReads(){
 const sources=state.parts.filter(p=>p.t==='E'),s=sources[0],a=s&&data.ans[s.id];
 // Convert the passive-sign branch readings into the source tile's
 // directional quantities whenever either quantity is visible on that tile.
 // An unrelated absolute power cutoff must not call absorption 'output'.
 const directional=sourceDirectionVisible(a);
 const absorbs=directional&&Number.isFinite(a?.w)&&a.w>0;
 const oriented=(key,u)=>{const n=displayBranchValue(s,a,key);return phys(n===null?null:absorbs?n:-n,u,directional);};
 const items=s?[[s.id+' 端电压',phys(a.v,'V')],[s.id+(absorbs?' 吸收电流':' 输出电流'),oriented('i','A')],[s.id+(absorbs?' 吸收功率':' 输出功率'),oriented('w','W')]]:[['电压','—'],['输出电流','—'],['输出功率','—']];
 $('gauges').innerHTML=items.map(([k,v])=>'<div class="tile"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
 const probs=data.problems,d=$('diagnostic');d.hidden=probs.length===0;
 if(probs.length){
   const map=new Map();
   for(const x of probs){
     const key=x.partial?'partial':x.status;
     if(!map.has(key))map.set(key,[]);
     map.get(key).push(...x.nodes);
   }
   d.innerHTML=[...map.entries()].map(([status,members])=>'<div><strong>'+statusText[status==='partial'?'singular':status]+'</strong> · '+members.map(n=>node(n)?.name||n).join('、')+'. '+(status==='float'?'节点对基准的电压未定；同一连通电路内的端电压和支路电流仍可独立解算。':status==='short'?'移走并接的导线或打开开关；不会显示无穷大电流。':status==='partial'?'同向等压的重复理想源：能确定的端电压和负载读数仍显示，各重复源分流与功率未定。只限虚拟模型。':'检查重复或冲突的理想电源。')+'</div>').join('');
 }
 $('table').innerHTML='<div class="node-readout">'+state.nodes.map(n=>n.name+(n.id===state.ground?'（基准）':'')+'：'+phys(data.v[n.id],'V')).join('　')+'</div><table><thead><tr><th>支路</th><th>电压</th><th>电流</th><th>功率</th><th>状态</th></tr></thead><tbody>'+state.parts.map(p=>{const r=data.ans[p.id];return '<tr><td>'+p.id+' '+p.a+'→'+p.b+'</td><td>'+branchRead(r,'v','V',p)+'</td><td>'+branchRead(r,'i','A',p)+'</td><td>'+branchRead(r,'w','W',p)+'</td><td>'+statusText[r.status]+'</td></tr>'}).join('')+'</tbody></table>';
}
const opts=(arr,v)=>arr.map(([x,n])=>'<option value="'+x+'"'+(v===x?' selected':'')+'>'+n+'</option>').join('');
const nodeopts=(val)=>opts(state.nodes.map(n=>[n.id,n.name+(n.id===state.ground?'（基准）':'')]),val);
function sourceReference(p){
 const volts=6;
 if(p.t!=='E'||p.v===volts||!Number.isFinite(data.ans[p.id]?.i)||state.parts.some(q=>q.t==='E'&&q!==p))return null;
 // Re-solve only this source's voltage. There is no second live circuit,
 // and the reference is never written to a component or a saved preset.
 const i=solve({...state,parts:state.parts.map(q=>q===p?{...q,v:volts}:q)}).ans[p.id]?.i;
 return Number.isFinite(i)?{volts,amps:-i}:null;
}
function sourceLoad(p){
 const m=data.ans[p.id];
 if(state.parts.some(q=>q!==p&&q.t==='E')||!['ok','float'].includes(m?.status)||
    !Number.isFinite(m.v)||!(m.v>0)||!Number.isFinite(m.i))return null;
 // Determine an open load from actual external path connectivity, not
 // the rounded current display or cancellation noise on dangling arms.
 const path=state.parts.filter(q=>q.t==='W'||q.t==='R'||q.t==='S'&&q.closed),
   queue=[p.a],seen=new Set(queue);
 for(let i=0;i<queue.length&&!seen.has(p.b);i++)for(const q of path){
   const next=q.a===queue[i]?q.b:q.b===queue[i]?q.a:null;
   if(next!==null&&!seen.has(next)){seen.add(next);queue.push(next);}
 }
 if(!seen.has(p.b))return {kind:'open'};
 if(!(m.i<0))return null;
 const ohms=m.v/-m.i;
 return Number.isFinite(ohms)&&ohms>0?{kind:'connected',ohms}:null;
}
function sourceLoadCaption(load){
 if(!load)return '';
 const prefix='<p id="source-load" class="quick-caption" data-model-source-load="'+load.kind+'"';
 if(load.kind==='open')return prefix+'>外部等效电阻（模型）：开路，无有限值。</p>';
 const rounded=Number(load.ohms.toFixed(3));
 const estimate=Math.abs(load.ohms-rounded)>Number.EPSILON*8*Math.max(1,load.ohms)?'约 ':'';
 return prefix+' data-ohms="'+load.ohms+'">外部等效电阻（端压 ÷ 输出电流）：'+estimate+phys(load.ohms,'Ω')+'</p>';
}
function bridgeSwitchReference(p){
 if(design!=='bridge'||p.id!=='S1'||data.ans[p.id]?.bridgeDirection===undefined)return null;
 const bridge=originalBridge(state.parts);
 if(!bridge)return null;
 // The ideal source is suppressed for this teaching equivalent; no new
 // resistor or virtual measurement has been inserted into the board.
 const model='从两中点看入电桥：等效电阻 '+phys(bridge.centreResistance,'Ω')+'（模型）。';
 const other=solve({...state,parts:state.parts.map(q=>q===p?{...q,closed:!p.closed}:q)}).ans[p.id];
 if(p.closed&&other?.status==='open'&&Number.isFinite(other.v))
   return model+'只断开中线时，'+p.a+' 相对 '+p.b+'：'+branchRead(other,'v','V');
 // The arbitrary global 0 V datum can sit on an isolated node. A solved
 // floating bridge still has a unique internal branch current.
 if(!p.closed&&['ok','float'].includes(other?.status)&&Number.isFinite(other.i))
   return model+'只闭合中线时，'+p.a+' → '+p.b+' 电流：'+branchRead(other,'i','A');
 return null;
}
// A newer wiring action owns the circuit. A held port may not commit
// against changed terminals or a replacement component with the same ID.
function cancelPortDrag(){
 workbench?.cancelPort?.();
 if(drag?.kind!=='port'||drag.physical)return;
 const pointer=drag.pointer;drag=null;
 try{if(board.hasPointerCapture?.(pointer))board.releasePointerCapture(pointer);}catch{}
}
function junctionReadout(n){
 const j=junction(state,data,n.id);
 if(!j.rows.length)return '';
 const lines=j.rows.map(({id,other,inward})=>{
   const branch=part(id),m=data.ans[id],visible=displayBranchValue(branch,m,'i',inward);
   // The arrow cutoff is visual only. Use the signed reading after the
   // same open-path zero proof used by the branch inspector.
   const dir=visible===null?'未定':visible===0?'无方向':visible>0?other+' → '+n.id:n.id+' → '+other;
   const value=visible===null?'—':phys(Math.abs(visible),'A',branchTiny(m,branch));
   return '<button type="button" data-junction-part="'+id+'"><b>'+id+'</b><span>'+dir+'</span><strong>'+value+'</strong></button>';
 }).join('');
 const totals=j.incoming===null?'支路电流未定，无法分别求和。':
   '流入 '+phys(j.incoming,'A')+'　流出 '+phys(j.outgoing,'A');
 return '<div class="junction" aria-label="接线柱 '+n.id+' 的电流"><output>'+totals+'</output>'+lines+'</div>';
}
function renderInspector(preserve=''){
 const p=part(selected),n=node(selected),old=preserve||document.activeElement?.id;
 let s='<label>选中对象<select id="selected"><option value="">— 选中元件或节点 —</option><optgroup label="元件">'+opts(state.parts.map(x=>[x.id,TYPES[x.t]+' '+label(x,true)]),selected)+'</optgroup><optgroup label="节点">'+nodeopts(selected)+'</optgroup></select></label>';
 if(p){
   const m=data.ans[p.id];
   $('inspect-title').textContent=p.id+' · '+TYPES[p.t];
   s+='<div class="values"><span>端电压<b>'+branchRead(m,'v','V',p)+'</b></span><span>电流<b>'+branchRead(m,'i','A',p)+'</b></span><span>功率<b>'+branchRead(m,'w','W',p)+'</b></span></div>';
   const flow=Math.sign(displayBranchValue(p,m,'i')??0),actual=flow>0?p.a+' → '+p.b:p.b+' → '+p.a;
   s+='<div class="quick-caption">'+statusText[m.status]+' · 正向 '+p.a+' → '+p.b+
     (flow?' · <strong data-branch-flow="'+flow+'">电流 '+actual+'</strong>':'')+'</div>';
   if(p.t==='R'||p.t==='E'){
     const isR=p.t==='R',key=isR?'r':'v',reference=sourceReference(p);
     s+='<label id="be-label" for="value">'+(isR?'电阻（Ω）':'理想电源设定（V）')+'<input id="value" type="number" min="'+(isR?1:sourceVoltage.min)+'" max="'+(isR?1000000:sourceVoltage.max)+'" step="any" value="'+p[key]+'"'+(reference?' aria-describedby="source-reference"':'')+'></label>';
     if(reference)s+='<p id="source-reference" class="quick-caption">同一接法，'+reference.volts+' V 时的输出电流：'+phys(displayBranchValue(p,m,'i',reference.amps),'A')+'</p>';
     if(!isR)s+=sourceLoadCaption(sourceLoad(p));
   }
   if(p.t==='S'){
     const reference=bridgeSwitchReference(p);
     s+='<div class="switch-row"><button type="button" id="switch" class="emphasis" aria-pressed="'+p.closed+'">'+(p.closed?'当前闭合 · 点击断开':'当前断开 · 点击闭合')+'</button></div>';
     if(reference)s+='<p id="bridge-switch-reference" class="quick-caption">'+esc(reference)+'</p>';
   }
   s+='<div class="formrow"><label>A 端<select id="endA">'+nodeopts(p.a)+'</select></label><label>B 端<select id="endB">'+nodeopts(p.b)+'</select></label></div>';
   const rewireHelp=sameWireJack(p,'a',p.a)?'两端在同一接线柱；换任一端可恢复导线。':'拖图中橙色 A / B 圆柄也能改接。';
   s+='<p class="quick-caption">'+rewireHelp+'</p><div class="actions"><button type="button" id="remove" class="remove">删除元件</button>'+(p.t==='E'?'<button type="button" id="swap">反转极性</button>':'')+'</div>';
 }else if(n){
   $('inspect-title').textContent=n.name+(state.ground===n.id?' · 基准节点':' · 节点');
   s+='<div class="values"><span>相对基准电压<b>'+phys(data.v[n.id],'V')+'</b></span><span>连接元件数<b>'+state.parts.filter(p=>p.a===n.id||p.b===n.id).length+'</b></span></div><div class="quick-caption">'+statusText[data.sys[n.id]]+'</div>';
   s+=junctionReadout(n);
   s+='<div class="actions"><button type="button" id="ground" '+(state.ground===n.id?'disabled':'')+' title="只改变读数参照，不改变接线">设为 0 V 基准</button><button type="button" id="remove" class="remove" '+(state.nodes.length<=2?'disabled':'')+'>删除节点</button></div>';
 }else{
   $('inspect-title').textContent='观察与接线';
   s+='<div class="quick-caption">点图里的圆点选节点，点元件看端电压和支路电流。可从下面添加元件并选两端。</div>';
 }
 $('inspector').innerHTML=s;
 $('selected').onchange=e=>{selected=e.target.value;refresh('selected')};
 if(p){
   if($('value'))$('value').onchange=e=>{const t=e.target;if(!t.checkValidity()||t.value===''){t.reportValidity();t.value=p[p.t==='R'?'r':'v'];return;}p[p.t==='R'?'r':'v']=Number(t.value);refresh('value')};
   if($('switch'))$('switch').onclick=()=>{p.closed=!p.closed;refresh('switch')};
   for(const side of ['a','b']){
     const id='end'+side.toUpperCase();
     $(id).onchange=e=>{
       const control=e.target,target=control.value;
       if(sameWireJack(p,side,target)){control.value=p[side];$('hint').textContent=wireJackHint;return;}
       if(p[side]!==target)cancelPortDrag();
       p[side]=target;refresh(id);
       if(p.t==='W')$('hint').textContent='已将 '+p.id+' 的 '+side.toUpperCase()+' 端接到 '+target+'。';
     };
   }
   if($('swap'))$('swap').onclick=()=>{if(p.a!==p.b)cancelPortDrag();[p.a,p.b]=[p.b,p.a];refresh('swap')};
   $('remove').onclick=()=>{cancelPortDrag();state.parts=state.parts.filter(q=>q!==p);selected='';refresh('selected')};
 }else if(n){
   for(const b of $('inspector').querySelectorAll('[data-junction-part]'))b.onclick=()=>{selected=b.dataset.junctionPart;refresh('selected');};
   $('ground').onclick=()=>{state.ground=n.id;refresh('selected')};
   $('remove').onclick=()=>{cancelPortDrag();state.nodes=state.nodes.filter(q=>q!==n);state.parts=state.parts.filter(q=>q.a!==n.id&&q.b!==n.id);if(state.ground===n.id)state.ground=state.nodes[0].id;selected='';if(joining)cancelJoin();refresh('selected')};
 }
 if(old&&$('inspector').contains($(old)))$(old).focus({preventScroll:true});
}
// Keep the original preset's title and questions separate from a teacher's
// edited virtual circuit. Ordinary switch operation, node layout and the
// chosen voltage datum are still part of the original teaching exercise.
function presetContext(){
 const title=boards[design][0];
 if(design==='blank')return {title,altered:false};
 const original=preset(design).parts,byId=new Map(state.parts.map(p=>[p.id,p]));
 const rewired=state.parts.length!==original.length||original.some(p=>{
   const live=byId.get(p.id);return !live||live.t!==p.t||live.a!==p.a||live.b!==p.b;
 });
 const changed=!rewired&&original.some(p=>p.t==='R'?byId.get(p.id).r!==p.r:p.t==='E'&&byId.get(p.id).v!==p.v);
 const altered=rewired||changed;
 return {title:altered?title.split('：')[0]+'范例 · '+(rewired?'接线已修改':'参数已修改'):title,altered};
}
function renderChallengeText(){
 const d=boards[design],c=presetContext();
 const write=(id,text)=>{const n=$(id);if(n.textContent!==text)n.textContent=text;};
 write('mode-title',c.title);
 write('question',c.altered?'原范例：'+d[1].replace(/^按范例/,''):d[1]);
 // The edited model is not the original exercise. Do not invite a
 // teacher to act on the edited apparatus to verify the original answer.
 const explanation=c.altered?{
   series:'串联只有一条通路。断开后没有闭合回路。',
   parallel:'右支路原来 2 A，断开后左支路仍是 1 A。',
   bridge:'两个中点等电位（电压差为 0 V），闭合中线没有净电流。'
 }[design]:d[4];
 write('feedback',guess===null?'':guess===d[3]?(c.altered?'原范例判断正确。':'正确。')+explanation:(c.altered?'再检查原范例：':'再检查：')+explanation);
}
function renderChallenge(){
 const d=boards[design];renderChallengeText();
 $('guesses').innerHTML=d[2].map((g,i)=>'<button type="button" data-guess="'+i+'" aria-pressed="'+(guess===i)+'">'+g+'</button>').join('');
 $('guesses').querySelectorAll('button').forEach(b=>b.onclick=()=>{const index=Number(b.dataset.guess);guess=index;renderChallenge();$('guesses').children[index].focus({preventScroll:true});});
}
function refresh(preserve=''){
 data=solve(state);refreshBoard();refreshReads();renderInspector(preserve);renderChallengeText();
}
function initialize(key){
 workbench?.cancel();dropDiagramKnife();design=key;state=preset(key);selected=key==='blank'?'':'S1';guess=null;drag=null;cancelJoin();
 $('mode-title').textContent=boards[key][0];document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset===key)));refresh();renderChallenge();
 if(viewMode==='physical')workbench?.present?.();
}
function completePart(){
 const type=joining,a=endpointA,b=endpointB;
 if(!type||!a||!b||a===b)return;
 if(state.parts.length>=32){$('hint').textContent='最多 32 个元件。删除一个后再添加。';return;}
 cancelPortDrag();
 let num=1;while(part(type+num))num++;const id=type+num;
 state.parts.push(type==='R'?R(id,a,b,6):type==='E'?E(id,a,b,6):type==='S'?S(id,a,b,false):W(id,a,b));
 selected=id;cancelJoin();refresh();$('hint').textContent='已将 '+id+' 接在 '+a+' → '+b+'。';
}
function setJoin(a,b){
 endpointA=a;endpointB=b;
 $('connect-a').innerHTML='<option value="">— 选起点 —</option>'+nodeopts(endpointA);
 $('connect-b').innerHTML='<option value="">— 选终点 —</option>'+nodeopts(endpointB);
 $('make').disabled=!a||!b||a===b;refreshBoard();
}
function beginJoin(type){
 workbench?.cancelNode?.();dropDiagramKnife();cancelPortDrag();joining=type;$('connect').hidden=false;
 $('connectLabel').textContent='新建'+TYPES[type]+'：图中依次点两个节点，或在下方选。';
 $('hint').textContent='接线模式：请选择两个节点，先 A 端，再 B 端。';
 document.querySelectorAll('[data-add]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.add===type)));
 setJoin(null,null);$('connect-a').focus({preventScroll:true});
}
function cancelJoin(){
 workbench?.cancelNode?.();
 joining=null;endpointA=null;endpointB=null;$('connect').hidden=true;
 document.querySelectorAll('[data-add]').forEach(b=>b.setAttribute('aria-pressed','false'));
 $('hint').textContent=viewMode==='physical'?'拖空白转动 · 拖接柱改位置 · 点拨杆可开合。':'点拨杆开合 · 拖动圆点改布局。';
}
function newNode(){
 if(state.nodes.length>=20){$('hint').textContent='最多 20 个节点。删除一个后再添加。';return;}
 let i=0;while(node(String.fromCharCode(65+i)))i++;
 const k=String.fromCharCode(65+i),grid=[];
 for(let x=110;x<=810;x+=99)for(let y=82;y<430;y+=80)grid.push([x,y]);
 const near=([x,y])=>Math.min(...state.nodes.map(n=>Math.hypot(n.x-x,n.y-y)));
 const [x,y]=grid.reduce((best,o)=>near(o)>near(best)?o:best,grid[0]);
 cancelPortDrag();state.nodes.push(N(k,x,y,k));selected=k;refresh();if(joining)setJoin(endpointA,endpointB);$('hint').textContent='已添加节点 '+k+'，拖动圆点可改变位置。';
}
function worldPoint(e){const q=new DOMPoint(e.clientX,e.clientY).matrixTransform($('board').getScreenCTM().inverse());return [q.x,q.y];}
function closest(x,y){
 let d=42,k=null;for(const n of state.nodes){const dist=Math.hypot(x-n.x,y-n.y);if(dist<d){k=n.id;d=dist;}}return k;
}
const board=$('board');
const bladeId=target=>target?.closest?.('[data-diagram-knife]')?.dataset.diagramKnife;
const diagramTapSlop=8;
function dropDiagramKnife(){
 if(!diagramKnife)return;
 const pointer=diagramKnife.pointer;diagramKnife=null;
 try{if(board.hasPointerCapture?.(pointer))board.releasePointerCapture(pointer);}catch{}
}
function retireDiagram(){
 dropDiagramKnife();
 if(!drag||drag.physical)return;
 const pointer=drag.pointer;drag=null;
 try{if(board.hasPointerCapture?.(pointer))board.releasePointerCapture(pointer);}catch{}
 refreshBoard();
}
const ownsDiagram=id=>inputActive()&&viewMode==='diagram'&&board.hasPointerCapture?.(id)!==false;
board.onpointerdown=e=>{
 if(!inputActive())return;
 if(diagramKnife){if(e.pointerId!==diagramKnife.pointer)dropDiagramKnife();return;}
 if(e.button!==0||drag)return;
 const port=e.target.closest('[data-port]'),nd=e.target.closest('[data-node]'),pt=e.target.closest('[data-part]');
 const knife=part(bladeId(e.target));
 if(!port&&!nd&&!joining&&viewMode==='diagram'&&knife?.t==='S'&&e.isPrimary!==false){
   diagramKnife={knife,closed:knife.closed,a:knife.a,b:knife.b,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
   try{board.setPointerCapture(e.pointerId);}catch{}
   if(!ownsDiagram(e.pointerId)){dropDiagramKnife();return;}
   // A vertical drag remains available to the original input handling.
   // Do not actuate from pointerdown, even before a touch starts moving.
   return;
 }
 if(nd&&joining){
   const id=nd.dataset.node; if(!endpointA)setJoin(id,null);else if(endpointA!==id){setJoin(endpointA,id);completePart();}return;
 }
 if(port&&!joining){e.preventDefault();const [x,y]=worldPoint(e);drag={kind:'port',id:port.dataset.edge,port:port.dataset.port,pointer:e.pointerId,x,y,target:null};}
 else if(nd){e.preventDefault();const id=nd.dataset.node;selected=id;drag={kind:'node',id,pointer:e.pointerId};refresh();} 
 else if(pt){selected=pt.dataset.part;refresh();return;}else return;
 try{board.setPointerCapture(e.pointerId);}catch{}
 if(!ownsDiagram(e.pointerId)){retireDiagram();return;}
 board.focus({preventScroll:true});
};
board.onpointermove=e=>{
 if(diagramKnife?.pointer===e.pointerId){
   if(!ownsDiagram(e.pointerId)){dropDiagramKnife();return;}
   if(Math.hypot(e.clientX-diagramKnife.x,e.clientY-diagramKnife.y)>diagramTapSlop)diagramKnife.moved=true;
   return;
 }
 if(!drag||drag.pointer!==e.pointerId)return;
 if(!ownsDiagram(e.pointerId)){retireDiagram();return;}
 const [x,y]=worldPoint(e);
 if(drag.kind==='node'){const n=node(drag.id);n.x=Math.round(cap(x,35,883));n.y=Math.round(cap(y,50,417));}
 else{drag.x=x;drag.y=y;drag.target=closest(x,y);}
 if(repaintToken===null)repaintToken=requestAnimationFrame(()=>{repaintToken=null;refreshBoard()});
};
board.onpointerup=e=>{
 if(diagramKnife?.pointer===e.pointerId){
   const owned=ownsDiagram(e.pointerId),{knife,closed,a,b,x,y,moved}=diagramKnife;dropDiagramKnife();
   if(!owned)return;
   const hit=bladeId(document.elementFromPoint?.(e.clientX,e.clientY));
   if(!moved&&Math.hypot(e.clientX-x,e.clientY-y)<=diagramTapSlop&&viewMode==='diagram'&&!joining&&!drag&&
      hit===knife.id&&part(knife.id)===knife&&knife.closed===closed&&knife.a===a&&knife.b===b){
     selected=knife.id;knife.closed=!closed;refresh();
     $('hint').textContent=knife.closed?'开关已闭合。':'开关已断开。';
   }
   return;
 }
 if(!drag||drag.pointer!==e.pointerId)return;
 if(!ownsDiagram(e.pointerId)){retireDiagram();return;}
 const k=drag;drag=null;
 if(k.kind==='port'){
   const [x,y]=worldPoint(e),target=closest(x,y),p=part(k.id);
   const same=target&&sameWireJack(p,k.port,target);
   if(target&&p&&!same)p[k.port]=target;
   $('hint').textContent=same?wireJackHint:target?'已将 '+k.id+' 的 '+k.port.toUpperCase()+' 端接到 '+target+'。':'未接到节点，保持原连接。';
 }
 refresh();
};
board.onpointercancel=board.onlostpointercapture=e=>{if(e.type==='lostpointercapture'&&board.hasPointerCapture?.(e.pointerId))return;if(diagramKnife?.pointer===e.pointerId)dropDiagramKnife();if(drag&&drag.pointer===e.pointerId){drag=null;refresh()}};
board.onkeydown=e=>{
 const n=node(selected),step=e.shiftKey?18:5,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
 if(n&&delta){e.preventDefault();n.x=cap(n.x+delta[0],35,883);n.y=cap(n.y+delta[1],50,417);refreshBoard();}
 if(e.key==='Escape')retireDiagram();
 if(e.key==='Escape'&&joining){cancelJoin();refreshBoard();}
};
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>initialize(b.dataset.preset));
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>beginJoin(b.dataset.add));
$('connect-a').onchange=e=>setJoin(e.target.value,endpointB);
$('connect-b').onchange=e=>setJoin(endpointA,e.target.value);
$('make').onclick=completePart;
$('cancel').onclick=()=>{cancelJoin();refreshBoard()};
$('add-node').onclick=newNode;
$('reset').onclick=()=>initialize(design);
function changeView(next,restoreFocus=false){
 const target=next==='physical'&&available?'physical':'diagram';
 workbench?.setActive(false);
 if(target!==viewMode)dropDiagramKnife();
 // Changing surfaces is not an unfinished diagram gesture's drop.
 if(target!==viewMode&&drag&&!drag.physical){
   const pointer=drag.pointer;drag=null;
   try{if(board.hasPointerCapture?.(pointer))board.releasePointerCapture(pointer);}catch{}
   refreshBoard();
 }
 viewMode=target;
 if(target==='physical')board.setAttribute('hidden','');else board.removeAttribute('hidden');
 board.setAttribute('tabindex',target==='physical'?'-1':'0');
 const g=$('circuit-3d'),stage=$('stage');
 if(g)g.hidden=target!=='physical';stage?.setAttribute('data-circuit-mode',target);
 const housing=$('circuit-view-switch');if(housing)housing.hidden=!available;
 document.querySelectorAll('[data-circuit-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.circuitView===target)));
 if(!joining)$('hint').textContent=target==='physical'?'拖空白转动 · 拖接柱改位置 · 点拨杆可开合。':'点拨杆开合 · 拖动圆点改布局。';
 if(target==='physical'){workbench.render(state,data,{selected,joining,endpointA,endpointB,drag});workbench.setActive(true);}
 if(restoreFocus)(target==='physical'?$('circuit-physical-canvas'):board).focus({preventScroll:true});
}
function physicalTap(hit){
 if(hit.key==='node'){
   if(joining){if(!endpointA)setJoin(hit.id,null);else if(endpointA!==hit.id){setJoin(endpointA,hit.id);completePart();}}
   else {selected=hit.id;refresh();}
   return;
 }
 if(hit.key!=='part'||joining)return;
 const p=part(hit.id);if(!p)return;
 selected=p.id;
 if(p.t==='S'&&hit.operateSwitch===true){p.closed=!p.closed;$('hint').textContent=p.closed?'开关已闭合。':'开关已断开。';}
 refresh();
}
// Own just the existing status area, without replacing a subsequent
// connection, mode, or context-loss message supplied by its controller.
const nodeSpaceHints={
 blocked:'此处器材会相互穿过，已保留上一个位置。拖到空处可继续。',
 stopped:'此处空间不足，已保留上一个位置。'
};
let nodeSpaceHintBefore=null;
function physicalNodeConstraint(status){
 const hint=$('hint');if(!hint)return;
 const own=hint.textContent===nodeSpaceHints.blocked||hint.textContent===nodeSpaceHints.stopped;
 if(Object.hasOwn(nodeSpaceHints,status)){
   if(!own)nodeSpaceHintBefore=hint.textContent;
   hint.textContent=nodeSpaceHints[status];
 }else{
   if(own&&nodeSpaceHintBefore!==null)hint.textContent=nodeSpaceHintBefore;
   nodeSpaceHintBefore=null;
 }
}
function physicalDrag(phase,hit,p){
 if(phase==='start'){
   if(!p||joining)return;
   if(hit.key==='node'){drag={kind:'node',id:hit.id,physical:true};selected=hit.id;refresh();}
   else if(hit.key==='port')drag={kind:'port',id:hit.id,port:hit.at,physical:true,...p};
   return;
 }
 if(!drag?.physical)return;
 if(phase==='move'&&p){
   if(drag.kind==='node'){const n=node(drag.id);if(n){n.x=Math.round(p.x);n.y=Math.round(p.y);}}
   else {drag.x=p.x;drag.y=p.y;drag.target=p.target??null;}
   if(repaintToken===null)repaintToken=requestAnimationFrame(()=>{repaintToken=null;refreshBoard();});
   return;
 }
 const k=drag;
 if(k.kind==='node'){
   const n=node(k.id),terminal=phase==='end'&&p&&n;
   const x=terminal?Math.round(p.x):n?.x,y=terminal?Math.round(p.y):n?.y;
   if(n&&(repaintToken!==null||x!==n.x||y!==n.y)){
     // Consume the accepted terminal coordinate in the original held
     // layout, before retiring drag. The physical seating planner can then
     // preserve its last collision-constrained pin and connected leads.
     if(repaintToken!==null){cancelAnimationFrame(repaintToken);repaintToken=null;}
     n.x=x;n.y=y;refreshBoard();
   }
 }
 drag=null;
 if(phase==='end'&&k.kind==='port'){
   const n=p?.target,q=part(k.id);
   if(n&&q&&q[k.port==='a'?'b':'a']!==n){q[k.port]=n;$('hint').textContent='已将 '+q.id+' 的 '+k.port.toUpperCase()+' 端接到 '+n+'。';}
   else $('hint').textContent='保持原连接。';
 }
 refresh();
}
initialize('series');
const physicalCanvas=$('circuit-physical-canvas');
if(physicalCanvas&&globalThis.CircuitPhysical){
 try{workbench=globalThis.CircuitPhysical.create({
  canvas:physicalCanvas,inputActive,onTap:physicalTap,onDrag:physicalDrag,onNodeConstraint:physicalNodeConstraint,
  onMove:()=>{if(joining){cancelJoin();refreshBoard();}},
  onLost:()=>{available=false;changeView('diagram',document.activeElement===physicalCanvas);$('hint').textContent='实物视图暂不可用，已保留原理图和当前接线。';},
  onRestored:()=>{available=true;changeView(wantsPhysical?'physical':'diagram');}
 });}catch{workbench=null;}
 available=!!workbench;
 if(available){
  try{changeView('physical');}
  catch{workbench?.destroy?.();workbench=null;available=false;changeView('diagram');}
 }
 if(!available)$('hint').textContent='当前无法显示实物视图；仍可用原理图接线和读数。';
 document.querySelectorAll('[data-circuit-view]').forEach(b=>b.onclick=()=>{
  wantsPhysical=b.dataset.circuitView==='physical';changeView(b.dataset.circuitView);
 });
}
// Leaving an apparatus retires its unfinished connection, not its solved circuit.
board.addEventListener('blur',retireDiagram);
physicalCanvas?.addEventListener('blur',()=>workbench?.cancel());
const retireInput=()=>{workbench?.cancel();retireDiagram();};
globalThis.addEventListener?.('blur',retireInput);
document.addEventListener?.('visibilitychange',()=>{if(!inputActive())retireInput();});
globalThis.addEventListener?.('pagehide',()=>{pageAway=true;retireInput();});
globalThis.addEventListener?.('pageshow',()=>{pageAway=false;});
})();
})();
