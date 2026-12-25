const R=require('./vendor/rapier.js'),P=require('./physics.js'),assert=require('node:assert/strict');
const {make,presets,DT,V}=P;
const test=(name,s,n,check)=>{const {w,all}=P.build(R,P.sanitize(s));let values;for(let i=0;i<n;i++)w.step();try{values=check(all);console.log(JSON.stringify({name,seconds:n*DT,...values,pass:true}));}finally{w.free()}};
const define=(nodes,links=[],g=9.81)=>({version:1,g,nodes,links});
const magn=v=>Math.hypot(v.x,v.y,v.z);
(async()=>{await R.init();assert.equal(R.version(),'0.19.3');
 test('自由落体，0.5s',define([make(1,'ball',[0,10,0])]),60,a=>{
   const b=a.get(1),expected=10-.5*9.81*.5**2;
   const y=b.translation().y,v=b.linvel().y;assert.ok(Math.abs(y-expected)<.025);assert.ok(Math.abs(v+4.905)<.008);return {y_m:y,ideal_y_m:expected,vy_m_s:v};
 });
 test('无地面接触的等质量一维弹性碰撞',define([make(1,'ball',[-1,3,0],{v:[2,0,0],mu:0,e:1}),make(2,'ball',[1,3,0],{mu:0,e:1})],[],0),120,a=>{
   const u=a.get(1).linvel().x,v=a.get(2).linvel().x;
   assert.ok(Math.abs(u)<.04);assert.ok(Math.abs(v-2)<.05);
   return {after_m_s:[u,v],pError:Math.abs(u+v-2),relativeKEError:Math.abs((u*u+v*v)/4-1)};
 });
 const slope=(angle)=>{const r=-angle*Math.PI/180;
 const p=[-1.5*Math.cos(r)-.469*Math.sin(r),3-1.5*Math.sin(r)+.469*Math.cos(r),0];
 return define([make(1,'ramp',[0,3,0],{s:[8,.18,2],r:[0,0,-angle],mu:.45}),make(2,'block',p,{r:[0,0,-angle],mu:.45})]);};
 test('同一摩擦系数，20° 静止',slope(20),90,a=>{const speed=magn(a.get(2).linvel());assert.ok(speed<.04);return {speed};});
 test('同一摩擦系数，35° 滑动',slope(35),90,a=>{const speed=magn(a.get(2).linvel()),expected=9.81*(Math.sin(35*Math.PI/180)-.45*Math.cos(35*Math.PI/180))*.75;assert.ok(Math.abs(speed-expected)<.16);return {speed,ideal_speed:expected};});
 test('绳摆约束',presets('pendulum'),60,a=>{const u=a.get(1).translation(),v=a.get(2).translation();const L=Math.hypot(u.x-v.x,u.y-v.y,u.z-v.z);assert.ok(Math.abs(L-Math.hypot(1.7,2.45))<.06);return {L_m:L,swing_x_m:v.x};});
 test('弹簧阻尼后静平衡 y=4.55−1.50−mg/k',define([make(1,'peg',[0,4.55,0]),make(2,'block',[0,2.3,0],{mass:1.25})],[{type:'spring',a:1,b:2,length:1.5,k:37,d:3,anchorA:[0,0,0],anchorB:[0,0,0]}]),1400,a=>{const y=a.get(2).translation().y,expected=4.55-1.5-1.25*9.81/37;assert.ok(Math.abs(y-expected)<.08);return {y_m:y,ideal_y_m:expected,v_m_s:magn(a.get(2).linvel())};});
 const intact=presets('chain'),gap=presets('chain');gap.nodes=gap.nodes.filter(n=>n.id!==7&&n.id!==8);
 test('同一个场景，七张骨牌连着摆',intact,500,a=>{const z=Math.abs(a.get(9).rotation().z);assert.ok(z>.45);return {end_domino_qz:z};});
 test('只移除末端前两张，末端骨牌保持直立',gap,500,a=>{const z=Math.abs(a.get(9).rotation().z);assert.ok(z<.05);return {end_domino_qz:z};});
 test('铰链锚点保持重合',define([make(1,'peg',[0,4,0]),make(2,'beam',[1.45,4,0])],[{type:'hinge',a:1,b:2,length:1.5,anchorA:[0,0,0],anchorB:[-1.45,0,0]}]),80,a=>{
 const body=a.get(2),p=body.translation(),q=body.rotation(),x=p.x-1.45*(1-2*(q.y*q.y+q.z*q.z)),y=p.y-1.45*2*(q.x*q.y+q.z*q.w);
 const anchorError=Math.hypot(x,y-4);assert.ok(anchorError<.04);assert.ok(Math.abs(p.y-4)>.2);return {anchorError_m:anchorError};
 });
})().catch(e=>{console.error(e);process.exitCode=1});
