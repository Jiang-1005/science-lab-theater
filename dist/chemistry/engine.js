/* Ideal dilute aqueous acetic acid / sodium acetate at 25 °C. No apparatus or preparation advice. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AcetateLab=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const PKA=4.76, KA=10**-PKA, KW=1e-14;
  const FIELDS=Object.freeze({acidV:Object.freeze([0,160]),saltV:Object.freeze([0,160]),waterV:Object.freeze([0,180]),acidC:Object.freeze([0,.100]),saltC:Object.freeze([0,.100])});
  function solve(q){
    if(!q)return {ok:false,reason:'invalid'};
    for(const [key,[min,max]] of Object.entries(FIELDS)){
      if(!Number.isFinite(q[key])||q[key]<min||q[key]>max)return {ok:false,reason:key};
    }
    const v=q.acidV+q.saltV+q.waterV;
    if(v===0)return {ok:false,reason:'empty',v};
    const acidMol=q.acidV/1000*q.acidC,saltMol=q.saltV/1000*q.saltC;
    const Ct=(acidMol+saltMol)/(v/1000),Na=saltMol/(v/1000);
    const species=h=>{
      const A=Ct*KA/(KA+h),HA=Ct*h/(KA+h),OH=KW/h;
      return {A,HA,OH};
    };
    const f=p=>{const h=10**-p,{A,OH}=species(h);return (h+Na)-(A+OH)};
    // Charge residual is strictly decreasing in pH, so bisection is unique and robust at extreme dilution.
    let lo=0,hi=14;
    if(f(lo)<0||f(hi)>0)return {ok:false,reason:'bracket',v};
    for(let i=0;i<78;i++){const p=(lo+hi)/2;if(f(p)>0)lo=p;else hi=p}
    const pH=(lo+hi)/2,H=10**-pH,{A,HA,OH}=species(H);
    return {ok:true,pH,H,OH,A,HA,Na,Ct,v,acidMol,saltMol,
      residual:(H+Na)-(A+OH),massResidual:(A+HA)-Ct,
      fracA:Ct?A/Ct:null,fracHA:Ct?HA/Ct:null};
  }
  return Object.freeze({solve,PKA,KA,KW,FIELDS});
});
