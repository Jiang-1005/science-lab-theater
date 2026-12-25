(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CondensationCupCore=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const DEFAULTS=Object.freeze({airC:24,rhPct:55,wallAC:8,wallBC:24});
 const LIMITS=Object.freeze({
  airC:Object.freeze([10,36]),rhPct:Object.freeze([20,100]),
  wallAC:Object.freeze([2,36]),wallBC:Object.freeze([2,36])
 });
 const EPSILON_C=1e-7;
 const MODEL=Object.freeze({
  formula:'water-phase Magnus approximation, near constant surface pressure',
  boundary:'prediction of conditions for new condensation on the outside; no drop count, timing, frost or observations',
  wmo:'https://www.weather.gov/media/epz/mesonet/CWOP-WMO8.pdf#page=119',
  nws:'https://www.weather.gov/arx/why_dewpoint_vs_humidity'
 });
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const decimal=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;
 function token(raw,[lo,hi]){
  if(typeof raw==='number'&&!Number.isFinite(raw))return null;
  if(typeof raw!=='string'&&typeof raw!=='number')return null;
  const s=String(raw).trim();
  if(s.length>88)return null;
  const m=decimal.exec(s);
  if(!m)return null;
  const f=m[3]??m[4]??'',digits=(m[2]??'0')+f;
  if(digits.length>76)return null;
  const places=f.length,den=10n**BigInt(places),n=(m[1]==='-'?-1n:1n)*BigInt(digits);
  if(n<BigInt(lo)*den||n>BigInt(hi)*den)return null;
  return {n,den,places,v:Number(s)};
 }
 const numeric=(n,p)=>n===0n?0:Number(n.toString()+'e-'+p);
 function diff(a,b){
  const places=Math.max(a.places,b.places), den=10n**BigInt(places);
  return numeric(a.n*(den/a.den)-b.n*(den/b.den),places);
 }
 function error(field,message){return Object.freeze({ok:false,error:message,field});}

 // Annex 4.B uses ew(t)=6.112*exp(17.62*t/(243.12+t)); at the same
 // approximate pressure the shared enhancement factor cancels in RH.
 const A=17.62,B=243.12;
 function depression(air,rh){
  const deficit=numeric(100n*rh.den-rh.n,rh.places)/100;
  // Algebraically T−Td, rearranged so a tiny RH deficit cannot cancel.
  const L=-Math.log1p(-deficit),sum=B+air.v;
  return (sum*L)/(A*B/sum+L);
 }
 // The threshold endpoints can both round into the same JS Number as a
 // neighboring input. Refine only these uncommon comparisons using original
 // decimal operands and 105-place fixed-point atanh for -ln(rh/100).
 const PLACES=105,P=10n**BigInt(PLACES),PA=1762n*P/100n,PB=24312n*P/100n;
 const PEPS=P/10000000n;
 const exact=(x)=>(x.n*(P/x.den));
 function preciseDepression(air,rh){
  const temperature=exact(air),percent=exact(rh);
  const z=(100n*P-percent)*P/(100n*P+percent),z2=z*z/P;
  let power=z,sum=0n;
  for(let i=0;power>0n&&i<360;i++){
   sum+=power/BigInt(2*i+1);
   power=power*z2/P;
  }
  const L=2n*sum,base=PB+temperature;
  return (base*L)/(PA*PB/base+L);
 }
 function classify(x,epsilon){return x<=-epsilon?'droplets':x>=epsilon?'dry':'threshold';}

 function solve(input={}){
  if(input===null||typeof input!=='object'||Array.isArray(input))return error('input','请输入室温、相对湿度和两只杯子的外壁温度。');
  const fields={
   airC:'室温应在 10 至 36 ℃ 之间。',rhPct:'相对湿度应在 20% 至 100% 之间。',
   wallAC:'A 杯外壁温度应在 2 至 36 ℃ 之间。',wallBC:'B 杯外壁温度应在 2 至 36 ℃ 之间。'
  };
  const v={};
  for(const [key,message] of Object.entries(fields)){
   v[key]=token(own(input,key)?input[key]:DEFAULTS[key],LIMITS[key]);
   if(!v[key])return error(key,message);
  }
  const {airC,rhPct,wallAC,wallBC}=v,isSaturated=rhPct.n===100n*rhPct.den;
  const d=isSaturated?0:depression(airC,rhPct);
  const dew=airC.v-d;
  let precise;
  function cup(id,wall){
   let gap=diff(wall,airC)+d,state;
   if(isSaturated||Math.abs(Math.abs(gap)-EPSILON_C)<1e-10){
    if(precise===undefined)precise=isSaturated?0n:preciseDepression(airC,rhPct);
    const g=exact(wall)-exact(airC)+precise;
    state=classify(g,PEPS);
    gap=numeric(g,PLACES);
   }else state=classify(gap,EPSILON_C);
   return Object.freeze({id,wallC:wall.v,state,gapC:gap===0?0:gap});
  }
  return Object.freeze({
   ok:true,airC:airC.v,rhPct:rhPct.v,dewC:dew===0?0:dew,
   cups:Object.freeze([cup('A',wallAC),cup('B',wallBC)])
  });
 }
 return Object.freeze({DEFAULTS,LIMITS,EPSILON_C,MODEL,solve});
});
