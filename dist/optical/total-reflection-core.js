/* Virtual, lossless dielectric interface. No real optics equipment controls. */
(function(root,factory){
  if(typeof module==='object'&&module&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.TotalReflectionCore=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults=freeze({n1:1.5,n2:1,angle:35,mode:'manual'});
  const limits=freeze({n1:freeze([1,2.5]),n2:freeze([1,2.5]),angle:freeze([0,89.9])});
  const modes=freeze(['manual','critical','below','above','brewster']);
  const polarizations=freeze(['mixed','s','p']);
  const visualPowerFloor=5e-5;
  const names={n1:'介质1折射率',n2:'介质2折射率',angle:'距法线的入射角'};
  const RAD=Math.PI/180,DEG=1/RAD,physicalKeys=Object.keys(limits);
  const normal=freeze([0,1,0]),tangent=freeze([1,0,0]);
  const solved=new WeakSet();
  const dark=freeze({R:1,T:0,Rs:1,Rp:1,Ts:0,Tp:0});
  const clear=freeze({R:0,T:1,Rs:0,Rp:0,Ts:1,Tp:1});
  const abs=n=>n<0n?-n:n,ten=n=>10n**BigInt(n);
  function r(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;while(b)[a,b]=[b,a%b];
    return {n:n/a,d:d/a};
  }
  const ONE=r(1n),ZERO=r(0n);
  const mul=(a,b)=>r(a.n*b.n,a.d*b.d),div=(a,b)=>r(a.n*b.d,a.d*b.n);
  const sub=(a,b)=>r(a.n*b.d-b.n*a.d,a.d*b.d),cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const bad=(field,code,message)=>freeze({ok:false,field,code,message});
  function parse(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const t=String(raw).trim();if(t.length>75)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(t);
    if(!m)return null;
    const a=m[2]||'0',b=m[3]||m[4]||'',ex=+(m[5]||0);
    if(a.length+b.length>65||Math.abs(ex)>60)return null;
    let n=BigInt(a+b)*(m[1]==='-'?-1n:1n),p=b.length-ex;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>60)return null;
    return p>=0?r(n,ten(p)):r(n*ten(-p));
  }
  function exact({n,d}){
    if(d===1n)return String(n);
    let rest=d,twos=0,fives=0;
    while(rest%2n===0n){rest/=2n;twos++;}
    while(rest%5n===0n){rest/=5n;fives++;}
    if(rest!==1n)return n+'/'+d;
    const p=Math.max(twos,fives),s=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  function num(a){
    if(a.n===0n)return 0;
    const n=abs(a.n),p=22+String(a.d).length-String(n).length;
    const x=p>=0?n*ten(p):n,y=p>=0?a.d:a.d*ten(-p);
    return Number((a.n<0n?'-':'')+((x+y/2n)/y)+'e'+(-p));
  }
  const bounds=Object.fromEntries(physicalKeys.map(key=>[key,limits[key].map(parse)]));
  const top=bounds.angle[1],topMinusOne=parse(88.9);

  // 110 decimal places of fixed-point arithmetic, with a conservative
  // several-hundred-tick enclosure for truncation and the alternating tail.
  // Each Taylor term propagates less than half the prior term's error on
  // this domain; floor of the angle and pi approximation cost under two
  // more ticks. Manual equality remaining in the enclosure is not claimed.
  const precision=110,scale=ten(precision),scale2=scale*scale,error=512n;
  const pi='1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679821480865132823';
  const piFloor=3n*scale+BigInt(pi.slice(0,precision));
  function sinOf(angle){
    if(angle.n===0n)return {center:0n,low:0n,high:0n};
    const a=piFloor*angle.n/(180n*angle.d),a2=a*a;
    let term=a,center=a;
    for(let i=1n;i<=140n;i++){
      term=term*a2/(scale2*(2n*i)*(2n*i+1n));
      if(term===0n)break;
      center+=(i%2n===0n?term:-term);
    }
    return {center,low:center<error?0n:center-error,high:center+error>scale?scale:center+error};
  }
  const maxSin=sinOf(top),nearMaxSin=sinOf(topMinusOne);
  function compareSnell(n1,n2,s){
    const factor=n1.n*n2.d, right=n2.n*n1.d*scale;
    if(factor*s.low>right)return 1;
    if(factor*s.high<right)return -1;
    return 0;
  }
  function inputOf(input){
    if(input===null||typeof input!=='object'||Object.prototype.toString.call(input)!=='[object Object]')
      return bad('params','invalid-params','请填写这个虚拟界面的折射率和入射角。');
    for(const key of Object.keys(input))if(!physicalKeys.includes(key)&&key!=='mode'&&key!=='polarization')
      return bad(key,'unknown-param','该条件不属于本单界面模型。');
    const exactInput={},params={},paramsExact={};
    for(const k of physicalKeys){
      const v=parse(own(input,k)?input[k]:defaults[k]);
      if(!v)return bad(k,'invalid-number','请输入有效的'+names[k]+'。');
      const [lo,hi]=bounds[k];
      if(cmp(v,lo)<0n||cmp(v,hi)>0n)return bad(k,'out-of-range',names[k]+'须在 '+limits[k][0]+' 到 '+limits[k][1]+' 之间。');
      exactInput[k]=v;params[k]=num(v);paramsExact[k]=exact(v);
    }
    const mode=own(input,'mode')?input.mode:defaults.mode;
    if(!modes.includes(mode))return bad('mode','invalid-mode','请选择手动、精确临界、临界前1°、临界后1°或布儒斯特角。');
    const polarization=own(input,'polarization')?input.polarization:'mixed';
    if(!polarizations.includes(polarization))return bad('polarization','invalid-polarization','请选择非偏振光、s 或 p 偏振光。');
    params.mode=mode;paramsExact.mode=mode;
    if(polarization!=='mixed'){params.polarization=polarization;paramsExact.polarization=polarization;}
    return {ok:true,exactInput,params:freeze(params),paramsExact:freeze(paramsExact),mode,polarization};
  }
  const direction=(x,y)=>freeze([x===0?0:x,y===0?0:y,0]);
  function brewsterResidual(n1,n2,sin){
    const i=n1.n*n2.d,j=n2.n*n1.d,I=i*i,J=j*j;
    return num(r(J*scale2-sin*sin*(I+J),J*scale2));
  }
  function fresnel(n1,n2,s1,c1,c2,n1SqMinusN2Sq,polarization,nearBrewster){
    const sd=(n1*c1+n2*c2)**2,pd=(n2*c1+n1*c2)**2;
    // Calculate transmitted power directly. Close to grazing, 1-R would erase
    // a physically positive transmitted fraction. The factored amplitude
    // also keeps weak reflection with almost matched refractive indices.
    const scaling=4*n1*n2*c1*c2;
    const rs=(n1SqMinusN2Sq/sd)**2;
    let factor=1-s1*s1*(1+(n1/n2)**2);
    if(nearBrewster&&Math.abs(factor)<1e-8)factor=nearBrewster();
    const rp=(n1SqMinusN2Sq*factor/pd)**2;
    const ts=scaling/sd,tp=scaling/pd;
    const Ss=rs+ts,Sp=rp+tp;
    const Rs=rs/Ss,Rp=rp/Sp,Ts=ts/Ss,Tp=tp/Sp;
    return freeze({R:polarization==='s'?Rs:polarization==='p'?Rp:(Rs+Rp)/2,
      T:polarization==='s'?Ts:polarization==='p'?Tp:(Ts+Tp)/2,Rs,Rp,Ts,Tp});
  }
  function solve(raw=defaults){
    const input=inputOf(raw);
    if(!input.ok)return input;
    const {params,paramsExact,mode,exactInput,polarization}=input;
    const {n1,n2}=exactInput;
    const relation=cmp(n1,n2),indexRelation=relation===0n?'equal':relation>0n?'higher-to-lower':'lower-to-higher';
    const ratio=relation>0n?div(n2,n1):null;
    let criticalAngle=null,criticalSin=null,criticalCos=null;
    if(ratio!==null){
      const k=num(sub(ONE,ratio));
      criticalSin=num(ratio);criticalCos=Math.sqrt(k*(2-k));
      criticalAngle=Math.atan2(criticalSin,criticalCos)*DEG;
    }
    const available=freeze({brewster:relation!==0n,critical:ratio!==null&&compareSnell(n1,n2,maxSin)>0,
      below:ratio!==null,above:ratio!==null&&compareSnell(n1,n2,nearMaxSin)>0});
    if(mode!=='manual'&&!available[mode]){
      if(mode==='brewster')return bad('mode','matched-index','两侧折射率相同，所有角度都没有反射，无法单独选出布儒斯特角。');
      const out=bad('mode',ratio===null?'no-critical-angle':'mode-out-of-range',ratio===null?
        '仅从折射率较大的介质入射，才有可用的临界角。':'这个参考角超出本模型 0 至 89.9° 的范围，不改成边界角。');
      return freeze({...out,criticalAngle,available});
    }
    let angle=params.angle,s1,c1,margin,snellArgument,regime,nearBrewster;
    if(mode==='manual'){
      const sn=sinOf(exactInput.angle);
      nearBrewster=()=>brewsterResidual(n1,n2,sn.center);
      s1=num(r(sn.center,scale));c1=Math.cos(angle*RAD);
      const wave=div(mul(n1,r(sn.center,scale)),n2);
      snellArgument=num(wave);margin=num(sub(ONE,wave));
      const side=relation<=0n?-1:compareSnell(n1,n2,sn);
      regime=relation===0n?'matched-index':side<0?'refraction':side>0?'total-reflection':'threshold-unresolved';
    }else if(mode==='brewster'){
      // tan(i) = n2/n1. Use the complementary unit directions directly,
      // never re-enter through the rounded value displayed on the dial.
      const norm=Math.hypot(params.n1,params.n2);
      s1=params.n2/norm;c1=params.n1/norm;
      angle=Math.atan2(s1,c1)*DEG;
      snellArgument=c1;margin=1-c1;regime='refraction';
      nearBrewster=()=>0;
    }else if(mode==='critical'){
      angle=criticalAngle;s1=criticalSin;c1=criticalCos;margin=0;snellArgument=1;regime='critical';
    }else{
      const displacement=mode==='below'?-1:1,c=Math.cos(RAD),s=displacement*Math.sin(RAD);
      s1=criticalSin*c+criticalCos*s;c1=criticalCos*c-criticalSin*s;
      angle=criticalAngle+displacement;
      // 1 − y computed from the angular offset, with a stable 1−cos term.
      margin=2*Math.sin(RAD/2)**2-(criticalCos/criticalSin)*s;
      snellArgument=1-margin;
      regime=mode==='below'?'refraction':'total-reflection';
    }
    const nearThreshold=relation>0n&&(regime==='threshold-unresolved'||Math.abs(margin)<1e-8);
    let energy=null,transmittedCos=null,transmittedAngle=null,theta2GapTo90=null,transmitted=null;
    if(regime==='matched-index'){
      transmittedCos=c1;transmittedAngle=angle;theta2GapTo90=90-angle;
      transmitted=direction(s1,c1);energy=clear;
    }else if(regime==='critical'||regime==='total-reflection'){
      energy=dark;
      if(regime==='critical'){transmittedCos=0;transmittedAngle=90;theta2GapTo90=0;}
    }else if(regime==='refraction'){
      transmittedCos=mode==='brewster'?s1:Math.sqrt(margin*(2-margin));
      const s2=snellArgument;
      transmittedAngle=Math.atan2(s2,transmittedCos)*DEG;
      theta2GapTo90=Math.atan2(transmittedCos,s2)*DEG;
      transmitted=direction(s2,transmittedCos);
      energy=fresnel(params.n1,params.n2,s1,c1,transmittedCos,num(sub(mul(n1,n1),mul(n2,n2))),polarization,nearBrewster);
    }
    const rays=freeze({incident:direction(s1,c1),reflected:regime==='matched-index'||(mode==='brewster'&&polarization==='p')?null:direction(s1,-c1),
      transmitted,tangent:regime==='critical'?tangent:null});
    const result=freeze({ok:true,params,paramsExact,mode,polarization,angle,reflectionAngle:angle,criticalAngle,transmittedAngle,
      transmittedCos,theta2GapTo90,regime,nearThreshold,indexRelation,available,normal,rays,energy,snellArgument,
      snellMargin:regime==='threshold-unresolved'?null:margin,
      thresholdMessage:regime==='threshold-unresolved'?'这个手动角与临界过于接近，不能用舍入值判定。可用“精确临界”对照。':null});
    solved.add(result);return result;
  }
  // A grid point is above Brewster incidence iff n1 sin(g) > n2 cos(g).
  // Evaluate both sides with the input decimals and the existing bounded
  // sine, even when the two indices have become the same JS Number.
  function compareBrewsterGrid(q,grid){
    if(!solved.has(q)||q.mode!=='brewster'||!Number.isInteger(grid)||grid<0||grid>8990)return 0;
    const n1=parse(q.paramsExact.n1),n2=parse(q.paramsExact.n2);
    const a=n1.n*n2.d,b=n2.n*n1.d;
    const s=sinOf(r(BigInt(grid),100n)),c=sinOf(r(BigInt(9000-grid),100n));
    if(a*s.low>b*c.high)return 1;
    if(a*s.high<b*c.low)return -1;
    // Two 60-place inputs can give a ratio closer than the sine bounds.
    // Multiply both angles by m so the grid maps to a multiple of pi.
    // In this tiny interval m <= 18000 cannot wrap the difference. The
    // sign of tan(m * Brewster) follows from (a + ib)^m in integers.
    let u=18000,v=grid;
    while(v)[u,v]=[v,u%v];
    const product=([x,y],[w,z])=>[x*w-y*z,x*z+y*w];
    const power=m=>{
      if(m===1)return [a,b];
      const h=power(Math.floor(m/2)),sq=product(h,h);
      return m%2?product(sq,[a,b]):sq;
    };
    const [x,y]=power(18000/u);
    return y===0n?0:(x<0n)===(y<0n)?-1:1;
  }
  function sameIndexRatio(a,b){
    if(!solved.has(a)||!solved.has(b))return false;
    const x=a.paramsExact,y=b.paramsExact;
    return cmp(mul(parse(x.n2),parse(y.n1)),mul(parse(y.n2),parse(x.n1)))===0n;
  }
  function swap(raw=defaults){
    const q=solved.has(raw)?raw:solve(raw);
    if(!q.ok)return q;
    return solve({n1:q.paramsExact.n2,n2:q.paramsExact.n1,angle:q.mode==='manual'?q.paramsExact.angle:q.angle,mode:'manual',polarization:q.polarization});
  }
  return freeze({defaults,limits,modes,polarizations,visualPowerFloor,normal,solve,swap,sameIndexRatio,compareBrewsterGrid});
});
