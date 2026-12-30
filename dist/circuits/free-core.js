/* Separate leads and apparatus. Positions never determine electrical connectivity. */
(function (root, build) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = build(require('./circuit.js'));
  else root.DCBuilder = build(root.ScienceCircuitCore);
})(globalThis, function (core) {
  'use strict';
  const names = Object.freeze({E:'电池', R:'电阻', L:'灯泡', S:'开关', A:'电流表', V:'电压表', W:'导线'});
  const defaults = {E:6, R:6, L:12};
  const slots = 20, maxWires = 48;
  const blank = () => ({items:[], wires:[]});
  const pins = p => [p.id+'.a', p.id+'.b'];
  const validPin = (s,id) => s.items.some(p=>pins(p).includes(id));
  const free = (s,slot) => Number.isInteger(slot) && slot>=0 && slot<slots && !s.items.some(p=>p.slot===slot);
  const get = (s,id) => s.items.find(p=>p.id===id)||s.wires.find(w=>w.id===id);
  const interval = t => t==='E'?[core.sourceVoltage.min,core.sourceVoltage.max]:[1,1000000];
  function createId(s,t) {
    let n=1;
    while(get(s,t+n))n++;
    return t+n;
  }
  function apparatus(s,t,slot){
    const p={id:createId(s,t),t,slot};
    if(defaults[t])p.value=defaults[t];
    if(t==='S')p.closed=false;
    return p;
  }
  // Each edit returns a new snapshot or the *same* untouched snapshot with an error.
  function edit(s,op) {
    const reject = error=>({state:s,error});
    const item = get(s,op.id);
    const update = changes=>({state:{...s,items:s.items.map(p=>p===item?{...p,...changes}:p)},id:item.id});
    if (op.kind==='place') {
      if(!Object.hasOwn(names,op.t)||op.t==='W')return reject('请选择器材');
      if(s.items.length>=slots)return reject('台面已满，请先移除器材');
      if(!free(s,op.slot))return reject('请点一个空位');
      const p=apparatus(s,op.t,op.slot);
      return {state:{...s,items:[...s.items,p]},id:p.id};
    }
    if (op.kind==='wire'||op.kind==='replug') {
      // Moving an endpoint is one immutable edit, even on a full board.
      const moving=op.kind==='replug';
      if(moving&&(item?.t!=='W'||(item.a!==op.from&&item.b!==op.from)))return reject('请先选中要改接的线端');
      const a=moving?(op.from===item.a?op.to:item.a):op.a;
      const b=moving?(op.from===item.b?op.to:item.b):op.b;
      if(!validPin(s,a)||!validPin(s,b))return reject('接线柱不存在');
      if(a===b)return reject('请选择另一个接线柱');
      if(s.wires.some(w=>(!moving||w!==item)&&(w.a===a&&w.b===b||w.a===b&&w.b===a)))return reject('两端已连接，无需重复接线');
      if(moving){
        if(op.from===op.to)return {state:s,id:item.id};
        return {state:{...s,wires:s.wires.map(w=>w===item?{...w,a,b}:w)},id:item.id};
      }
      if(s.wires.length>=maxWires)return reject('已达 48 根，请先拆线');
      const w={id:createId(s,'W'),t:'W',a,b};
      return {state:{...s,wires:[...s.wires,w]},id:w.id};
    }
    if(!item)return reject('请先选择器材或导线');
    if(op.kind==='replace'&&item.t!=='W'){
      if(!Object.hasOwn(names,op.t)||op.t==='W')return reject('请选择两端器材');
      if(op.t===item.t)return {state:s,id:item.id};
      const p=apparatus(s,op.t,item.slot);
      const [a,b]=pins(item);
      const transfer=id=>id===a?p.id+'.a':id===b?p.id+'.b':id;
      return {state:{items:s.items.map(x=>x===item?p:x),
        wires:s.wires.map(w=>({...w,a:transfer(w.a),b:transfer(w.b)}))},id:p.id};
    }
    if(op.kind==='remove') {
      const ends=pins(item);
      return {state:{items:s.items.filter(p=>p!==item),wires:s.wires.filter(w=>w!==item&&!ends.includes(w.a)&&!ends.includes(w.b))}};
    }
    // One explicit exchange of seating positions. Terminal identity stays
    // with each instrument, so the graph and all component settings are
    // unchanged, even on a full bench. Ordinary move remains empty-only.
    if(op.kind==='swap-position'&&item.t!=='W'){
      const other=get(s,op.with);
      if(!other||other.t==='W'||other===item||other.slot===item.slot)return reject('请选择另一件器材');
      return {state:{...s,items:s.items.map(p=>p===item?{...p,slot:other.slot}:p===other?{...p,slot:item.slot}:p)},id:item.id};
    }
    if(op.kind==='move'&&item.t!=='W') {
      if(item.slot===op.slot)return {state:s,id:item.id};
      if(!free(s,op.slot))return reject('此处已有器材，请改选空位');
      return update({slot:op.slot});
    }
    if(op.kind==='toggle'&&item.t==='S')return update({closed:!item.closed});
    if(op.kind==='value'&&Object.hasOwn(defaults,item.t)) {
      const [lo,hi]=interval(item.t),v=op.value;
      if(!Number.isFinite(v)||v<lo||v>hi)return reject('请输入 '+lo+' 至 '+hi+(item.t==='E'?' V':' Ω'));
      return item.value===v?{state:s,id:item.id}:update({value:v});
    }
    return reject('当前操作不适用');
  }
  function branch(p) {
    const [a,b]=pins(p);
    // The ideal ammeter has the exact constraints and cut-current rules of a wire.
    // The ideal voltmeter draws no current and needs a shared solved reference.
    if(p.t==='A')return {id:p.id,t:'W',a,b};
    if(p.t==='V')return {id:p.id,t:'S',a,b,closed:false};
    if(p.t==='L'||p.t==='R')return {id:p.id,t:'R',a,b,r:p.value};
    if(p.t==='S')return {id:p.id,t:'S',a,b,closed:p.closed};
    return {id:p.id,t:'E',a,b,v:p.value};
  }
  function path(edges,from,to,exclude) {
    const seen=new Set([from]);
    for(const k of seen)for(const e of edges){
      if(e===exclude)continue;
      if(e.a===k)seen.add(e.b);
      if(e.b===k)seen.add(e.a);
    }
    return seen.has(to);
  }
  function solve(s) {
    const battery=s.items.find(p=>p.t==='E');
    const nodes=s.items.flatMap(p=>pins(p).map(id=>({id})));
    const parts=[...s.items.map(branch),...s.wires];
    const graph={nodes,parts,ground:battery?pins(battery)[1]:nodes[0]?.id};
    const data=core.solve(graph);
    const metal=parts.filter(p=>p.t==='W'||p.t==='S'&&p.closed);
    const live=parts.filter(p=>p.t!=='S'||p.closed);
    const faults=new Set(data.problems.filter(d=>d.status!=='float'&&!d.partial).flatMap(d=>d.nodes));
    const readings={};
    for(const p of parts) {
      const raw=data.ans[p.id];
      const m=readings[p.id]={...raw};
      // Do not relabel an unconstrained voltage as zero or present a fictitious
      // reading on the metal that directly shorted an ideal voltage source.
      if(faults.has(p.a)||faults.has(p.b)){
        m.i=m.v=m.w=null;
        continue;
      }
      // Zero current follows from the topology for a branch with no return path.
      if(live.includes(p)&&Number.isFinite(m.i)&&!path(live,p.a,p.b,p)){
        m.i=0;m.w=0;if(p.t==='R')m.v=0;
      }
    }
    const source=battery&&readings[battery.id];
    const out={graph,readings,source,battery,raw:data};
    const status=(code,message,level='normal')=>({...out,code,message,level});
    if(!s.items.length)return status('blank','自由搭建');
    const has=t=>data.problems.some(k=>k.status===t);
    if(has('short')){
      const meter=s.items.find(p=>p.t==='A'&&parts.some(e=>e.t==='E'&&path(metal,e.a,e.b)&&!path(metal,e.a,e.b,parts.find(t=>t.id===p.id))));
      return status('short',meter?'短路 · '+meter.id+' 应串联，先拆线':'短路 · 请拆除跨接电源的通路','danger');
    }
    if(has('conflict'))return status('conflict','电源电压或极性冲突，请断开','danger');
    if(has('singular'))return status('singular','重复电源约束 · 分流未定','warn');
    if(!battery)return status('unpowered','尚未接入电池');
    const resistor=parts.find(p=>p.t==='R'&&path(metal,p.a,p.b));
    if(resistor){
      const meter=s.items.find(p=>p.t==='A'&&!path(metal,resistor.a,resistor.b,parts.find(t=>t.id===p.id)));
      return status('bypass',meter?meter.id+' 旁路了 '+resistor.id+'，请串联':resistor.id+' 被短接，支路无压降','warn');
    }
    if(Object.values(readings).some(m=>m.status==='loop'))return status('loop','导线成环 · 单条电流未定','warn');
    const sources=parts.filter(p=>p.t==='E');
    const open=sources.every(p=>!path(live,p.a,p.b,p));
    const voltmeters=s.items.filter(p=>p.t==='V');
    if(open){
      const acrossSource=voltmeters.some(p=>sources.some(e=>{
        const [a,b]=pins(p);
        return path(metal,a,e.a)&&path(metal,b,e.b)||path(metal,a,e.b)&&path(metal,b,e.a);
      }));
      if(acrossSource)return status('open','空载测压 · 电源无输出电流','warn');
      const seriesMeter=voltmeters.some(p=>sources.some(e=>
        path([...live,{a:p.id+'.a',b:p.id+'.b'}],e.a,e.b,e)));
      if(seriesMeter)return status('open','开路 · 电压表应并联测量','warn');
      return status('open',s.items.some(p=>p.t==='S'&&!p.closed)?'开路 · 检查开关和接线':'开路 · 尚无闭合回路','warn');
    }
    if(voltmeters.some(p=>readings[p.id].v===null))return status('floating','电压表两端缺少共同参考','warn');
    if(s.items.some(p=>pins(p).some(pin=>!s.wires.some(w=>w.a===pin||w.b===pin))))return status('loose','有未接线的端子','warn');
    return status('closed','回路已接通');
  }
  // Examples are edits over the same two-terminal graph, with detachable wires.
  function example(name) {
    if(name==='blank')return blank();
    const layouts={
      series:[['E',0],['R',1,6],['R',2,3],['S',5,true]],
      parallel:[['E',0],['R',4,6],['R',7,3],['S',8,true]],
      bridge:[['E',1],['R',3,6],['R',6,6],['R',5,6],['R',8,6],['S',4,true]]
    };
    const leads={
      series:['E1a R1a','R1b R2a','R2b S1a','S1b E1b'],
      parallel:['E1a R1a','R1a R2a','R1b E1b','R2b S1a','S1b R1b'],
      bridge:['E1a R1a','R1a R3a','R1b R2a','R3b R4a','R2b E1b','R2b R4b','R1b S1a','R3b S1b']
    };
    if(!layouts[name])return blank();
    let s=blank();
    for(const [t,slot,value] of layouts[name]){
      const action=edit(s,{kind:'place',t,slot});s=action.state;
      if(value)s=edit(s,{kind:t==='S'?'toggle':'value',id:action.id,value}).state;
    }
    for(const line of leads[name]){
      const [a,b]=line.split(' ').map(x=>x.slice(0,-1)+'.'+x.slice(-1));
      s=edit(s,{kind:'wire',a,b}).state;
    }
    return s;
  }
  // Presentation floor only. Never round the matrix, graph or signed raw data.
  const displayZero=1e-12;
  function format(n,digits=3){
    if(!Number.isFinite(n))return '—';
    if(n===0)return '0';
    if(Math.abs(n)<displayZero)return '≈0';
    return Math.abs(n)<.001||Math.abs(n)>=1e5?n.toExponential(2):String(Number(n.toFixed(digits)));
  }
  return Object.freeze({blank,edit,solve,example,pins,interval,get,names,slots,displayZero,format});
});
