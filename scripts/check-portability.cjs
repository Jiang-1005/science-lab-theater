'use strict';
// Public portability regression: real local source/model consumers, minimal DOM hosts for SVG serialization.
const path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const D=path.join(__dirname,'..','dist'),load=p=>require(path.join(D,p));
const host=()=>({tagName:'DIV',clientWidth:800,innerHTML:'',querySelector:()=>null,getBoundingClientRect:()=>({width:800,height:640})});
const cases={
 'biology/circulation-coach.js':p=>Object.keys(load(p).create()).sort(),
 'biology/circulation-evidence.js':p=>{const c=load('biology/circulation-core.js');const m=load(p).model({solution:c.solve()});return {ok:m.ok,keys:Object.keys(m).sort()};},
 'chemistry/acetate-free-core.js':p=>{const c=load(p),m=c.solve(c.defaults);return{ok:m.ok,pH:m.pH,keys:Object.keys(m).sort()};},
 'chemistry/acetate-free-evidence.js':p=>{const c=load('chemistry/acetate-free-core.js'),q=c.solve(c.defaults),params={...c.defaults,waterV:40},r=c.solve(params),m=load(p).model({solution:r,params,baseline:q,baselineParams:c.defaults});return{keys:Object.keys(m).sort(),comparison:!!m.comparison||!!m.delta||!!m.chart};},
 'information/sensor-sample-evidence.js':p=>{const c=load('information/sensor-sample-core.js'),m=load(p).model({solution:c.create()});return{ok:m.ok,keys:Object.keys(m).sort()};},
 'math/linear-function-diagram.js':p=>{const c=load('math/linear-function-core.js'),q=c.solve(c.defaults),h=host();const v=load(p).render(h,{mode:'coefficients',solution:q,reference:{k:1,b:0}});return{model:q.ok,render:!!v,bytes:h.innerHTML.length,sha:crypto.createHash('sha256').update(h.innerHTML).digest('hex')};},
 'math/secant-stage.js':p=>{const c=load('math/secant-core.js'),q=c.solve(c.defaults),h=host();const v=load(p).render(h,{solution:q});return{model:q.ok,render:!!v,valid:!h.innerHTML.includes('未画出有效坐标')&&!h.innerHTML.includes('请先应用有效的函数与位置'),bytes:h.innerHTML.length};},
 'optical/bench-orbit.js':p=>Object.keys(load(p)).sort(),
 'optical/double-slit-evidence.js':p=>{const c=load('optical/double-slit-core.js'),q=c.solve(c.defaults),m=load(p).model({solution:q});return {ok:m.ok,keys:Object.keys(m).sort()};},
 'primary/digestive-route-proof.js':p=>{const c=load('primary/digestive-route-core.js'),v=load(p).render(c.buildModel(),{t:.5});return{body:v.includes('data-digestive-proof="ready"'),food:v.includes('data-digestive-food="true"'),bytes:v.length};}
};

for(const [file,test] of Object.entries(cases)){
 const v=test(file);
 assert(v!==null&&v!==undefined,file);
 if(file.includes('circulation-coach')) assert.deepEqual(v,['attempt','check','reset']);
 if(file.includes('circulation-evidence')||file.includes('sensor-sample-evidence')||file.includes('double-slit-evidence')) assert(v.ok,file);
 if(file.includes('acetate-free-core')) assert(v.ok&&v.pH>4&&v.pH<5,file);
 if(file.includes('acetate-free-evidence')) assert(v.comparison,file);
 if(file.includes('linear-function-diagram')) assert(v.model&&v.render&&v.bytes>9500,file);
 if(file.includes('secant-stage')) assert(v.model&&v.render&&v.valid,file);
 if(file.includes('digestive-route-proof')) assert(v.body&&v.food,file);
}
console.log('PASS: '+Object.keys(cases).length+' local CommonJS consumer/diagram checks');
