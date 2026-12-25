/* Native classroom observation ledger for the existing idealized heat rail.
 * No hardware/model parameter additions. Host owns actual presented-frame and visibility leases. */
(function(g){
 'use strict';
 const freeze=Object.freeze,limit=24,keys=freeze(['materialA','materialB','distA','distB','bathC','startC','targetC']),issued=new WeakSet();
 const same=(a,b)=>a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
 const finite=a=>a.every(Number.isFinite);
 function capture(stage,state,evidence){
  const q=state?.solution,f=state?.frame,read=state?.reading;
  if(!stage?.root?.isGroup||q?.ok!==true||q.model?.physicalDevice!==false||f?.ok!==true||state.params!==q.params||
     f.t!==state.t||!Number.isFinite(state.t)||!Object.isFrozen(q)||!Object.isFrozen(f)||!Object.isFrozen(state)||
     typeof evidence?.reading!=='function'||!keys.every(k=>typeof q.paramsExact?.[k]==='string'))return null;
  const v=evidence.reading(q,f);if(!v||v.a==='—'||v.b==='—'||v.a!==read.a||v.b!==read.b)return null;
  const own=n=>{for(let p=n;p;p=p.parent)if(p===stage.root)return true;return false;};
  const visible=n=>{for(let p=n;p;p=p.parent)if(!p.visible)return false;return true;};
  const probes={};
  for(const k of ['A','B']){
   const d=f[k.toLowerCase()],n=stage.probeRoots?.[k],gauge=stage.anchors?.['readout-'+k],tip=stage.anchors?.['contact-'+k];
   const rail=stage.root.getObjectByName('heat-rail-metal-'+k),material=q.params['material'+k];
   if(!d||!n?.isGroup||!gauge?.isMesh||!tip?.isMesh||!tip.userData.isContactTip||rail?.userData.materialId!==material||
      ![n,gauge,tip,rail].every(x=>own(x)&&visible(x))||gauge.userData.id!==k||
      ![n,gauge].every(x=>x.userData.xM===d.xM&&x.userData.tempC===d.tempC&&x.userData.status===d.status)||
      d.xM!==q.params['dist'+k]||!gauge.material?.map?.image)return null;
   const pose=freeze([n,gauge,tip,rail].map(x=>freeze([...x.matrixWorld.toArray(),...x.position.toArray(),...x.quaternion.toArray(),...x.scale.toArray()])));
   if(!pose.every(finite))return null;
   probes[k]=freeze({node:n,gauge,tip,rail,pose,material,texture:gauge.material.map,texVersion:gauge.material.map.version,xM:d.xM,tempC:d.tempC,status:d.status,label:v[k.toLowerCase()]});
  }
  const boundary=stage.anchors?.boundary;
  if(!boundary?.isMesh||!own(boundary)||!visible(boundary)||boundary.userData.bathC!==q.params.bathC)return null;
  const pose=freeze(boundary.matrixWorld.toArray()),w=freeze({stage,state,solution:q,frame:f,probes:freeze(probes),boundary,pose,bathC:q.params.bathC});
  if(!finite(pose))return null;issued.add(w);return w;
 }
 function sameWitness(previous,stage,state,evidence){
  if(!issued.has(previous)||previous.stage!==stage||previous.state!==state)return false;
  const now=capture(stage,state,evidence);if(!now||now.solution!==previous.solution||now.frame!==previous.frame||
     now.boundary!==previous.boundary||!same(now.pose,previous.pose))return false;
  return ['A','B'].every(k=>{
   const a=now.probes[k],b=previous.probes[k];
   return a.node===b.node&&a.gauge===b.gauge&&a.tip===b.tip&&a.rail===b.rail&&a.texture===b.texture&&a.texVersion===b.texVersion&&a.pose.every((p,i)=>same(p,b.pose[i]));
  });
 }
 function frozenObservation(w,seq,id){
  const q=w.solution,f=w.frame,sides={};
  for(const k of ['A','B']){
   const p=w.probes[k],v=q[k.toLowerCase()];
   sides[k]=freeze({material:p.material,distanceM:p.xM,temperatureC:p.tempC,status:p.status,display:p.label,
    reachedAtSec:p.status==='reached'?v.hitSec:null});
  }
  const key=JSON.stringify([...keys.map(k=>q.paramsExact[k]),String(f.t)]);
  return freeze({id,kind:'ideal-model-observation',key,timeSec:f.t,source:q,frame:f,renderFrame:seq,
   exactSetup:q.paramsExact,pairedDistance:q.sameDistance,observations:freeze(sides)});
 }
 function create(evidence){
  if(typeof evidence?.reading!=='function')throw new TypeError('Original HeatRailEvidence required.');
  let rows=freeze([]),owner=null,message='',serial=0;
  function sync(state){if(owner!==state){owner=state;message='';}}
  // A host lease is granted only after its real scene, frame, geometry and visibility checks.
  // This module still checks the original immutable state and actual specimen identity.
  function valid(state,lease){return !!(!state?.running&&lease&&lease.state===state&&lease.witness?.state===state&&Number.isSafeInteger(lease.renderFrame)&&lease.renderFrame>=0&&
   sameWitness(lease.witness,lease.witness.stage,state,evidence));}
  function save(state,lease){
   sync(state);if(!valid(state,lease)){message='待两轨读数当前画面';return false;}
   const row=frozenObservation(lease.witness,lease.renderFrame,serial+1);
   if(rows.some(old=>old.key===row.key)){message='这组条件同一时刻已记录。';return false;}
   if(rows.length>=limit){message='已满24条，请先清空。';return false;}
   rows=freeze([...rows,row]);serial++;message='已记 '+rows.length+'/24（模型观察）';return true;
  }
  function status(state,lease){sync(state);const ready=valid(state,lease);if(ready&&message==='待两轨读数当前画面')message='';return freeze({ready,rows,message,limit});}
  function clear(){rows=freeze([]);message='已清空记录。';}
  return freeze({save,status,clear,getRows:()=>rows});
 }
 const api=freeze({capture,sameWitness,create,limit});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceHeatRailRecords=api;
})(globalThis);
