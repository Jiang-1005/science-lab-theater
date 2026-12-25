// Verifies solver math independently from the SVG, via Node with no packages.
'use strict';
const assert=require('node:assert/strict'),{solve,preset}=require('./circuit.js');
const approx=(a,b)=>assert(a!==null&&Math.abs(a-b)<1e-8, 'found '+a+' ≠ '+b);
const fixture=(ids,parts,ground=ids[0])=>({nodes:ids.map(id=>({id})),parts,ground});
const R=(id,a,b,r)=>({id,a,b,r,t:'R'}),E=(id,a,b,v)=>({id,a,b,v,t:'E'}),W=(id,a,b)=>({id,a,b,t:'W'}),S=(id,a,b,closed)=>({id,a,b,closed,t:'S'});
const check=(s,id,voltage,amps,watts)=>{
 const a=solve(s).ans[id];
 approx(a.v,voltage);approx(a.i,amps);approx(a.w,watts);
};
check(preset('series'),'E1',6,-2/3,-4);
check(preset('series'),'R1',4,2/3,8/3);
check(preset('series'),'R2',2,2/3,4/3);
check(preset('series'),'S1',0,2/3,0);
const seriesOpen=preset('series');seriesOpen.parts.find(p=>p.id==='S1').closed=false;
check(seriesOpen,'S1',6,0,0);check(seriesOpen,'E1',6,0,0);
const parallel=preset('parallel');
check(parallel,'E1',6,-3,-18);check(parallel,'R1',6,1,6);check(parallel,'R2',6,2,12);
parallel.parts.find(p=>p.id==='S1').closed=false;
check(parallel,'E1',6,-1,-6);check(parallel,'R1',6,1,6);check(parallel,'R2',0,0,0);
const bridge=preset('bridge');
check(bridge,'S1',0,0,0);
bridge.parts.find(p=>p.id==='R1').r=3;
check(bridge,'S1',0,.2,0);
bridge.parts.find(p=>p.id==='S1').closed=false;
check(bridge,'S1',1,0,0);
const shorted=solve(fixture(['A','B'],[E('E1','B','A',6),W('W1','A','B')]));
assert.equal(shorted.ans.E1.i,null);assert.equal(shorted.ans.E1.status,'short');
const floating=solve(fixture(['A','B','C'],[R('R1','B','C',3)]));
assert.equal(floating.v.B,null);assert.equal(floating.v.C,null);assert.equal(floating.problems[0].status,'float');
approx(floating.ans.R1.v,0);approx(floating.ans.R1.i,0);approx(floating.ans.R1.w,0);
// Moving only the numerical datum must never change a solvable local branch.
for(const key of ['series','parallel','bridge']){
 for(const closed of [false,true]){
   const n=preset(key);n.parts.find(p=>p.id==='S1').closed=closed;
   const grounded=solve(n),base=n.ground;
   n.nodes.push({id:'J'});n.ground='J';
   const floating=solve(n);
   assert.equal(floating.v.J,0);assert.equal(floating.v[base],null);
   for(const p of n.parts)for(const k of ['v','i','w']){
     if(grounded.ans[p.id][k]===null)assert.equal(floating.ans[p.id][k],null);
     else approx(floating.ans[p.id][k],grounded.ans[p.id][k]);
   }
 }
}
const islandsParts=[
 E('E1','B','A',6),W('W1','B','F'),R('R1','F','A',6),
 E('E2','D','C',10),W('W2','D','G'),R('R2','G','C',5),S('S1','F','G',false)
];
for(const g of ['A','B','C','D','E']){
 const s=solve(fixture(['A','B','C','D','E','F','G'],islandsParts,g));
 assert.equal(s.v[g],0);
 assert.equal(s.v[g==='A'||g==='B'?'C':'A'],null);
 approx(s.ans.R1.i,1);approx(s.ans.W1.i,1);approx(s.ans.E1.i,-1);
 approx(s.ans.R2.i,2);approx(s.ans.W2.i,2);approx(s.ans.E2.i,-2);
 assert.deepEqual(s.ans.S1,{v:null,i:0,w:0,status:'open'});
}
const floatingShort=solve(fixture(['A','B','J'],[E('E1','B','A',6),W('W1','A','B')],'J'));
assert.equal(floatingShort.ans.E1.i,null);assert.equal(floatingShort.ans.E1.status,'short');
assert.equal(floatingShort.v.A,null);assert.equal(floatingShort.v.J,0);
const conflict=solve(fixture(['A','B'],[E('E1','B','A',6),E('E2','B','A',3)]));
assert.equal(conflict.problems[0].status,'conflict');assert.equal(conflict.ans.E1.i,null);
const redundant=solve(fixture(['A','B'],[E('E1','B','A',6),E('E2','B','A',6)]));
assert.equal(redundant.problems[0].status,'singular');assert.equal(redundant.ans.E1.i,null);
for(const ground of ['A','J']){
 const loop=solve(fixture(['A','B','C','D','J'],[E('E1','B','A',6),W('W1','B','C'),W('W2','C','D'),W('W3','B','D'),R('R1','D','A',12)],ground));
 assert.equal(loop.ans.W1.status,'loop');assert.equal(loop.ans.W1.i,null);approx(loop.ans.E1.i,-.5);
}
const multi=fixture(['A','B','C','D'],[E('E1','B','A',6),E('E2','D','A',12),R('R1','B','C',4),R('R2','D','C',4),R('R3','C','A',4)]);
approx(solve(multi).v.C,6);check(multi,'E1',6,0,0);check(multi,'E2',12,-1.5,-18);
// Randomized passive meshes: Kirchhoff currents and sum of signed powers, plus max principle.
let seed=0xAE55D09;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let run=0;run<80;run++){
 const ids=['A','B','C','D','E','F','G','H'];
 const battery=3+rand()*20,parts=[E('E1','B','A',battery)];
 const add=(a,b)=>parts.push(R('R'+parts.length,a,b,2+rand()*5000));
 for(let i=1;i<ids.length;i++)add(ids[i],ids[Math.floor(rand()*i)]);
 for(let i=0;i<22;i++){
   const a=Math.floor(rand()*ids.length),b=Math.floor(rand()*ids.length);
   if(a!==b)add(ids[a],ids[b]);
 }
 const ret=solve(fixture(ids,parts));assert.equal(ret.problems.length,0);
 for(const n of ids){
   let net=0;for(const p of parts){if(p.a===n)net+=ret.ans[p.id].i;if(p.b===n)net-=ret.ans[p.id].i;}
   approx(net,0);assert(ret.v[n]>=-1e-8&&ret.v[n]<=battery+1e-8);
 }
 approx(Object.values(ret.ans).reduce((s,e)=>s+e.w,0),0);
}
console.log('PASS: series & open, parallel & open, balanced/detuned bridge, shorted source, floating islands, common datum independent of branch readings, conflicting/redundant sources, wire loop, two-source network, 80 deterministic Kirchhoff/energy/max-principle circuits.');
