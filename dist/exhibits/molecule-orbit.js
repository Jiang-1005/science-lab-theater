/* Shared rotate-in-place state for the existing two-molecule comparison.
 * Angles are radians. This changes viewpoint only, not a molecule's geometry. */
(function (root,factory) {
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoleculeOrbit=api;
})(globalThis,function(){
  'use strict';
  const TAU=2*Math.PI;
  const FRONT=Object.freeze({yaw:0,pitch:0});
  const DEFAULT=Object.freeze({yaw:-.25,pitch:.13});
  const FACE_MS=210;
  const FRAME=Object.freeze({width:4.05,height:4.10,centerY:.47});
  const finite=(n,f=0)=>Number.isFinite(n)?n:f;
  const wrap=input=>{
    const v=finite(input)%TAU;
    const short=v>=Math.PI?v-TAU:v< -Math.PI?v+TAU:v;
    return short===0?0:short;
  };
  function normalize(s=DEFAULT){
    return {yaw:wrap(finite(s?.yaw,DEFAULT.yaw)),pitch:wrap(finite(s?.pitch,DEFAULT.pitch))};
  }
  function turn(s,dyaw=0,dpitch=0){
    const q=normalize(s);
    return {yaw:wrap(q.yaw+wrap(dyaw)),pitch:wrap(q.pitch+wrap(dpitch))};
  }
  function project(s,vector){
    const {yaw,pitch}=normalize(s),[x,y,z]=vector;
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
    const yp=y*cp-z*sp,zp=y*sp+z*cp;
    return [x*cy+zp*sy,yp,zp*cy-x*sy];
  }
  function apply(s,group){
    if(!group?.rotation?.set||typeof group.updateMatrixWorld!=='function')return false;
    const {yaw,pitch}=normalize(s);
    group.rotation.set(pitch,yaw,0,'YXZ');
    group.updateMatrixWorld(true);
    return true;
  }
  function facePlan(s,{animated=true,reducedMotion=false}={}){
    const from=Object.freeze(normalize(s));
    const delta=Object.freeze({yaw:from.yaw===0?0:-from.yaw,pitch:from.pitch===0?0:-from.pitch});
    // In the no-roll YX surface the two angular tangent axes are perpendicular.
    // The independent shortest equivalent changes, with a shared eased clock,
    // never wind around either axis; z remains zero throughout the return.
    const durationMs=animated&&!reducedMotion&&(delta.yaw!==0||delta.pitch!==0)?FACE_MS:0;
    return Object.freeze({from,delta,durationMs});
  }
  function faceAt(plan,elapsedMs,{reducedMotion=false}={}){
    if(!plan||plan.durationMs<=0||reducedMotion||elapsedMs>=plan.durationMs)return {...FRONT,done:true};
    const t=Math.max(0,Math.min(1,finite(elapsedMs)/plan.durationMs));
    const ease=1-(1-t)**3;
    return {...turn(plan.from,plan.delta.yaw*ease,plan.delta.pitch*ease),done:false};
  }

  // Orthographic CSS pixels per model unit. Share a single scalar even when
  // responsive rounding gives the two cards different widths. Width/height,
  // pivot and world extents can drive both WebGL and the reading SVG alike.
  // Published apparatus fits within radius 1.79, including both C=O ends.
  function fitPair(sizes){
    if(!Array.isArray(sizes)||!sizes.length||sizes.some(v=>!v||!Number.isFinite(v.width)||
        !Number.isFinite(v.height)||v.width<=0||v.height<=0))return null;
    const scale=Math.min(...sizes.map(({width,height})=>Math.min(width/FRAME.width,height/FRAME.height)));
    if(!Number.isFinite(scale)||scale<=0)return null;
    const frames=sizes.map(({width,height})=>{
      const centerX=width*.5,centerY=height*FRAME.centerY;
      return {width,height,centerX,centerY,left:-centerX/scale,right:(width-centerX)/scale,
        top:centerY/scale,bottom:-(height-centerY)/scale};
    });
    return {scale,frames};
  }
  return Object.freeze({FRONT,DEFAULT,FACE_MS,FRAME,normalize,turn,project,apply,facePlan,faceAt,fitPair});
});
