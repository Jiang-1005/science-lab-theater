'use strict';
const A=require('node:assert/strict'),P=require('./physics.js'),M=require('./measurements.js'),R=require('./vendor/rapier.js');
(async()=>{
 await R.init();A.equal(R.version(),'0.19.3');
 const AScene=P.presets('bounce'),BScene=structuredClone(AScene);BScene.nodes[1].e=M.BOUNCE.high;
 const both=structuredClone(BScene);both.nodes[1].e=M.BOUNCE.low;A.deepEqual(both,AScene);
 for (const [group,scene,shouldCross] of [['A',AScene,false],['B',BScene,true]]){
  const {w,all}=P.build(R,P.sanitize(scene)),plate=all.get(M.BOUNCE.plate),ball=all.get(M.BOUNCE.ball),p=M.newProbe();
  try{
   for(let i=1;i<=Math.ceil(M.BOUNCE.autoStop/P.DT)&&!p.done;i++){
    w.step();let hit=false;
    w.contactPair(plate.collider(0),ball.collider(0),m=>{if(m.numSolverContacts()>0)hit=true});
    const q=ball.translation(),at=i*P.DT;
    M.observeProbe(p,at,q.y,ball.linvel().y,hit,q.x,q.z)
   }
   A.ok(p.contactAt>.80&&p.contactAt<.87);A.ok(p.done&&p.peakAt>p.contactAt);A.equal(p.cleared,shouldCross);
   A.ok(Math.abs(p.max-(shouldCross?3.26844:1.37529))<.01);
   console.log(JSON.stringify({group,e:scene.nodes[1].e,release_center_m:scene.nodes[1].p[1],gate_m:M.BOUNCE.gate,contact_t_s:p.contactAt,first_peak_center_m:p.max,peak_at_s:p.peakAt,cleared:p.cleared,pass:true}));
  }finally{w.free()}
 }
 const a={id:2,trace:[{id:2,t:0,y:3.85}]},b=[{id:2,t:.5,y:2.5},{id:3,t:.5,y:.2}];
 A.deepEqual(M.chooseSeries(a,b,3),{a:[],b:[b[1]]});A.deepEqual(M.chooseSeries(a,b,2),{a:a.trace,b:[b[0]]});
 const list=Array.from({length:9000},(_,i)=>({t:i/30,v:i===6732?34:1+i%4}));
 const short=M.samplesForPlot(list,'v');A.ok(short.length<=360);A.ok(short.every((x,i)=>!i||x.t>short[i-1].t));A.equal(Math.max(...short.map(x=>x.v)),34);
 const z=M.seriesBounds([[{t:0,y:3.85}],[{t:.5,y:-2.5}]],'y',M.BOUNCE.gate);A.ok(z.min<=-2.5&&z.max>=3.85);
 console.log(JSON.stringify({name:'A/B对象隔离、共享量程、长曲线抽点保峰',pass:true}));
})().catch(e=>{console.error(e);process.exitCode=1});
