(function(g){
 'use strict';
 const F=Object.freeze, ids='ABCDEF';
 const preset=F([[0,0],[0,-1],[-1,0],[1,0],[0,1],[0,2]].map(([x,y],i)=>F({id:ids[i],x,y})));
 const grid=3,limit=6;
 const signature=faces=>faces.map(f=>f.id+':'+f.x+','+f.y).join(';');
 const integer=v=>typeof v==='string'&&/^(?:0|[1-9]\d?)$/.test(v)?Number(v):v;
 function create(core,evidence=g.CubeNetEvidence){
  if(!core||typeof core.pose!=='function'||typeof core.analyze!=='function')
   throw new TypeError('Original CubeNetCore is required.');
  const analysis=core.analyze(preset,'A');
  if(!analysis.ok||!analysis.valid||analysis.rootId!=='A'||analysis.hinges.length!==5)
   throw new Error('Original cross preset was not verified by CubeNetCore.');
  let demo,work=null,mode='demo';
  function at(degrees){
   const pose=core.pose(preset,degrees,'A');
   if(!pose.ok||!pose.valid||pose.angleDeg!==degrees||pose.rootId!=='A'||pose.faces.length!==6)
    throw new Error('Original cube pose rejected this classroom angle.');
   const status=degrees===0?'flat':degrees===90?'closed':'between';
   return F({angleDegrees:degrees,pose,status,hinges:analysis.hinges});
  }
  demo=at(0);
  const savedNumbers=new Map();
  const empty=F([]);
  function newWork(){
   const pose=core.pose(preset,0,'A');
   return F({mode:'workshop',angleDegrees:0,status:'flat',faces:preset,analysis,pose,hinges:analysis.hinges,
     edit:'place',tile:null,selected:empty,prediction:null,checked:false,history:empty,message:''});
  }
  function update(patch){work=F({...work,...patch});return work;}
  function reflow(faces,message=''){
   const a=core.analyze(faces,'A'),p=core.pose(a.faces,0,'A');
   if(!a.ok||a.faces.length!==6||a.rootId!=='A'||!p.ok)return work;
   return update({faces:a.faces,analysis:a,pose:p,angleDegrees:0,status:'flat',hinges:a.hinges,checked:false,prediction:null,selected:empty,tile:null,message});
  }
  function diagnostic(){
   const a=work.analysis;
   if(a.valid)return '六个方片可折成正方体。';
   if(a.reason==='overlap')return '折后面位冲突：'+a.overlaps.map(p=>p.faceIds.join('、')).join('；')+'。';
   if(a.reason==='disconnected')return '方片未沿边连成一片。';
   if(a.reason==='cycle'||a.reason==='hole')return '平面连接有闭环或空格。';
   return '先检查方片位置。';
  }
  function dispatch(type,value){
   if(type==='mode'){
    if(value==='demo'){mode='demo';return demo;}
    if(value==='workshop'){mode='workshop';if(!work)work=newWork();return work;}
    return mode==='demo'?demo:work;
   }
   if(mode==='demo'){
    if(type!=='angle')return demo;
    const deg=integer(value);
    if(!Number.isInteger(deg)||deg<0||deg>90||deg===demo.angleDegrees)return demo;
    demo=at(deg);return demo;
   }
   if(type==='angle'){
    const deg=integer(value);
    if(!Number.isInteger(deg)||deg<0||deg>90||deg===work.angleDegrees||!work.analysis.valid)return work;
    const pose=core.pose(work.faces,deg,'A');if(!pose.ok||!pose.valid||pose.angleDeg!==deg)return work;
    return update({angleDegrees:deg,pose,status:deg===0?'flat':deg===90?'closed':'between',tile:null,checked:false,message:''});
   }
   if(type==='edit'){
    if(value!=='place'&&value!=='mark'||value===work.edit||value==='place'&&work.angleDegrees!==0)return work;
    return update({edit:value,tile:null,message:''});
   }
   if(type==='tile'){
    if(work.angleDegrees!==0||work.edit!=='place')return work;
    // The explicit neutral option is different from tapping a face.
    if(value===null)return work.tile===null?work:update({tile:null,message:''});
    if(typeof value!=='string'||value.length!==1||!ids.slice(1).includes(value))return work;
    return update({tile:work.tile===value?null:value,message:''});
   }
   if(type==='swap'){
    if(work.angleDegrees!==0||work.edit!=='place'||!value||typeof value!=='object'||work.tile!==value.from)return work;
    const {from,to}=value;
    if(typeof from!=='string'||typeof to!=='string'||from.length!==1||to.length!==1||from==='A'||to==='A'||from===to||!ids.slice(1).includes(from)||!ids.slice(1).includes(to))return work;
    const a=work.faces.find(f=>f.id===from),b=work.faces.find(f=>f.id===to);
    if(!a||!b)return work;
    // Only an explicitly selected existing label changes places. The six
    // occupied squares, fixed center A, Core and immutable records stay the same.
    return reflow(work.faces.map(f=>f.id===from?{id:from,x:b.x,y:b.y}:f.id===to?{id:to,x:a.x,y:a.y}:f),'已交换 '+from+' 与 '+to+'。');
   }
   if(type==='move'){
    if(work.angleDegrees!==0||work.edit!=='place'||!value||typeof value!=='object')return work;
    const {id,x,y}=value,old=work.faces.find(p=>p.id===id);
    if(!old||id==='A'||!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>grid||Math.abs(y)>grid||
       (old.x===x&&old.y===y)||work.faces.some(p=>p.x===x&&p.y===y))return work;
    return reflow(work.faces.map(p=>p.id===id?{id,x,y}:p));
   }
   if(type==='reset-layout'){
    return reflow(preset,'已恢复十字布局。');
   }
   if(type==='mark'){
    if(work.edit!=='mark'||typeof value!=='string'||value.length!==1||!ids.includes(value))return work;
    const selected=F(work.selected.includes(value)?work.selected.filter(id=>id!==value):work.selected.length===2?[value]:[...work.selected,value]);
    return update({selected,checked:false,prediction:null,message:''});
   }
   if(type==='pair'){
    if(work.edit!=='mark'||!Array.isArray(value)||value.length>2||new Set(value).size!==value.length||
       !value.every(x=>typeof x==='string'&&x.length===1&&ids.includes(x)))return work;
    if(value.join('')===work.selected.join(''))return work;
    return update({selected:F([...value]),checked:false,prediction:null,message:''});
   }
   if(type==='prediction'){
    if(work.selected.length!==2||!['adjacent','opposite'].includes(value)||value===work.prediction)return work;
    return update({prediction:value,checked:false,message:''});
   }
   if(type==='check'){
    if(!work.analysis.valid)return update({checked:false,message:diagnostic()});
    if(work.angleDegrees!==90)return update({checked:false,message:'折到 90° 再检查。'});
    if(work.selected.length!==2||!work.prediction)return update({checked:false,message:'六个面各占一个面位。选两面并预测，可留下对照。'});
    if(!evidence?.model)return work;
    const e=evidence.model({analysis:{...work.analysis,faces:work.pose.faces},selected:work.selected,prediction:work.prediction,revealed:true,foldAngle:90,foldReached:true});
    if(!['adjacent','opposite'].includes(e.verdict))return work;
    return update({checked:true,message:'折后'+(e.verdict==='adjacent'?'相邻':'相对')+'。'});
   }
   if(type==='save'){
    if(!work.checked||work.angleDegrees!==90||!work.analysis.valid||work.selected.length!==2||!work.prediction||!evidence?.model)return work;
    const e=evidence.model({analysis:{...work.analysis,faces:work.pose.faces},selected:work.selected,prediction:work.prediction,revealed:true,foldAngle:90,foldReached:true});
    if(!['adjacent','opposite'].includes(e.verdict))return work;
    const key=signature(work.faces),pair=F([...work.selected]),comparable=[...pair].sort().join(''),oldNumber=savedNumbers.get(key);
    if(work.history.some(v=>v.layoutNumber===oldNumber&&[...v.pair].sort().join('')===comparable&&v.prediction===work.prediction&&v.verdict===e.verdict))
      return update({message:'这组观察已保存。'});
    if(work.history.length>=limit)return update({message:'手记已有 6 笔，请先清空再存。'});
    if(!savedNumbers.has(key))savedNumbers.set(key,savedNumbers.size+1);
    const row=F({layoutNumber:savedNumbers.get(key),faces:work.faces,pair,prediction:work.prediction,verdict:e.verdict,verified:true,angle:90});
    return update({history:F([row,...work.history]),message:'已保存这组实际布局与折叠观察。'});
   }
   if(type==='clear-history'){savedNumbers.clear();return update({history:empty,message:'已清空手记。'});}
   return work;
  }
  return F({getState:()=>mode==='demo'?demo:work,dispatch});
 }
 const api=F({create});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else g.ScienceLiveCubeSession=api;
})(globalThis);
