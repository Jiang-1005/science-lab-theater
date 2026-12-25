'use strict';
const assert=require('node:assert/strict');
const {solve,KA,PKA,KW}=require('./engine.js');
const q=(acidV,saltV,waterV,acidC=.050,saltC=.050)=>({acidV,saltV,waterV,acidC,saltC});
const H=C=>(Math.sqrt(KA*KA+4*KA*C)-KA)/2;
const B=C=>(Math.sqrt((KW/KA)**2+4*(KW/KA)*C)-KW/KA)/2;
const near=(a,b,t)=>assert(Math.abs(a-b)<=t,Math.abs(a-b)+' > '+t);
assert.equal(solve(q(0,0,0)).reason,'empty');
assert.equal(solve(q(-1,1,0)).reason,'acidV');
assert.equal(solve(q(161,0,0)).reason,'acidV');
assert.equal(solve(q(0,161,0)).reason,'saltV');
assert.equal(solve(q(0,0,181)).reason,'waterV');
assert.equal(solve(q(1,0,1,NaN)).reason,'acidC');
assert.equal(solve(q(1,0,1,Infinity)).reason,'acidC');
assert.equal(solve(q(1,0,1,.12)).reason,'acidC');
assert.equal(solve({...q(1,0,1),acidV:'1'}).reason,'acidV');
assert.equal(solve(null).reason,'invalid');
const water=solve(q(0,0,120));
near(water.pH,7,1e-11);near(water.H,1e-7,1e-12);assert.equal(water.fracA,null);
const weak=solve(q(160,0,0)),base=solve(q(0,160,0)),buffer=solve(q(80,80,0));
near(weak.H,H(.05),1e-10);near(base.OH,B(.05),1e-8);near(buffer.pH,PKA,.001);
assert(weak.pH<buffer.pH&&buffer.pH<7&&7<base.pH);
const weak2=solve(q(160,0,80)),buffer2=solve(q(80,80,80));
assert(weak2.pH-weak.pH>.08);
assert(buffer2.pH-buffer.pH<.001&&buffer2.pH-buffer.pH>0);
near(buffer2.Ct/buffer.Ct,2/3,1e-13);
assert(solve(q(0,160,80)).pH<base.pH);
near(solve(q(100,100,1,1e-18,1e-18)).pH,7,1e-10);
let sweeps=0;
for(const a of [0,1,22,80,160])for(const b of [0,1,22,80,160])for(const w of [0,1,22,80,180])for(const C of [0,.001,.05,.1])for(const D of [0,.005,.099]){
  const r=solve(q(a,b,w,C,D));if(a+b+w===0){assert(!r.ok);continue;}
  assert(r.ok);assert(Number.isFinite(r.pH));assert(r.pH>=0&&r.pH<=14);
  assert(r.H>=0&&r.HA>=0&&r.A>=0&&r.OH>=0&&r.Na>=0);
  near(r.residual,0,4e-16);near(r.massResidual,0,8e-17);near(r.H*r.OH,KW,1e-27);
  if(r.Ct){near(r.fracA+r.fracHA,1,1e-12);near(r.H*r.A/r.HA,KA,2e-19);}
  sweeps++;
}
console.log('Passed '+sweeps+' electrolyte cases, independently calculated weak acid and sodium acetate references, neutral water, dilution checks and invalid controls.');
