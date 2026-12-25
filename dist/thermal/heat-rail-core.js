(function expose(factory){
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  else globalThis.HeatRailCore=core;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  const MATERIALS=freeze({
    copper:freeze({id:'copper',label:'铜',alpha:1.1e-4}),
    steel:freeze({id:'steel',label:'钢',alpha:4e-6}),
    aluminum:freeze({id:'aluminum',label:'铝',alpha:8.4e-5})
  });
  const DEFAULTS=freeze({materialA:'copper',materialB:'steel',distA:.06,distB:.06,bathC:65,startC:20,targetC:35});
  const LIMITS=freeze({distA:freeze([.02,.18]),distB:freeze([.02,.18]),bathC:freeze([40,80]),startC:freeze([20,30]),time:freeze([0,120])});
  const LIMIT=120,LENGTH=.22,TARGETS=freeze([35,40,45]);
  // The contact is a point at x=0. Resolve the steep initial gradient
  // with quarter-millimetre steps for the first 5 mm; retain the probe
  // grid and use the same analytical temperature at every position.
  const POSITIONS=freeze([...Array.from({length:20},(_,i)=>i/4000),
    ...Array.from({length:44},(_,i)=>(i+1)/200)]);
  const MODEL=freeze({
    kind:'ideal-semi-infinite-1d-step',physicalDevice:false,reflectiveEnd:false,empiricalMaterials:false,
    alphaUnit:'m²/s',temperatureUnit:'°C',alphaMeaning:'thermal conductivity divided by volumetric heat capacity',
    fixedCoefficients:true,noContactResistance:true,thresholdMeaning:'35°C within the visible 120 s only'
  });
  const targetModels=freeze(Object.fromEntries(TARGETS.map(v=>[v,v===35?MODEL:freeze({...MODEL,thresholdMeaning:v+'°C within the visible 120 s only'})])));
  const snapshots=new WeakSet(),KEYS=freeze(Object.keys(DEFAULTS));
  const error=(field,code,message)=>freeze({ok:false,field,code,message});
  const plain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  const abs=n=>n<0n?-n:n;
  function rat(n,d=1n){
    let a=abs(n),b=d;
    while(b){const t=a%b;a=b;b=t;}return {n:n/a,d:d/a};
  }
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  function parse(x){
    if(typeof x!=='string'&&typeof x!=='number')return null;
    if(typeof x==='number'&&!Number.isFinite(x))return null;
    const s=String(x).trim();
    if(!s||s.length>72)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/u.exec(s);
    if(!m)return null;
    const f=m[2]===undefined?m[4]:(m[3]||''),e=Number(m[5]||0);
    if(Math.abs(e)>40)return null;
    const n=BigInt((m[2]||'0')+f)*(m[1]==='-'?-1n:1n),scale=f.length-e;
    return scale>=0?rat(n,10n**BigInt(scale)):rat(n*10n**BigInt(-scale));
  }
  function decimal(a){
    const n=abs(a.n);let s=(a.n<0n?'-':'')+String(n/a.d),r=n%a.d;
    if(r){s+='.';while(r){r*=10n;s+=String(r/a.d);r%=a.d;}}
    return s;
  }
  const NUMERIC=freeze(['distA','distB','bathC','startC']);
  const bounds=Object.fromEntries([...NUMERIC,'time'].map(k=>[k,LIMITS[k].map(parse)]));
  const inBounds=(r,k)=>!!r&&cmp(r,bounds[k][0])>=0&&cmp(r,bounds[k][1])<=0;

  const SQRT_PI=Math.sqrt(Math.PI),SPLIT=1.25;
  // NIST DLMF 7.9.1: positive continued fraction for scaled erfc.
  // Alternate truncations bracket the mathematical tail; evaluating adjacent
  // approximants to machine agreement avoids subtracting the tail from one.
  // https://dlmf.nist.gov/7.9.E1
  function tail(z){
    const square=z*z,base=z*Math.exp(-square)/SQRT_PI;
    let f=square,c=f,d=0,previous=base/f,result=previous;
    for(let i=1;i<=256;i++){
      const a=i/2,b=i%2?1:square;
      d=1/(b+a*d);c=b+a/c;f*=c*d;result=base/f;
      if(Math.abs(result-previous)<=2*Number.EPSILON*Math.max(result,Number.MIN_VALUE))
        return previous+(result-previous)/2;
      previous=result;
    }
    return result;
  }
  const SPLIT_VALUE=tail(SPLIT);
  function erfc(z){
    if(typeof z!=='number'||Number.isNaN(z))return NaN;
    if(z<0)return 2-erfc(-z);
    if(z===0)return 1;
    if(z>=28)return 0; // Below the smallest positive binary64 number.
    if(z>=SPLIT)return Math.max(0,Math.min(SPLIT_VALUE,tail(z)));
    // DLMF 7.6.1: alternating series, with truncation bounded by the
    // next term once decreasing, and compensated accumulation.
    // https://dlmf.nist.gov/7.6.E1
    const square=z*z;
    let term=z,sum=z,compensation=0;
    for(let n=1;n<=160;n++){
      term*=(-square/n)*((2*n-1)/(2*n+1));
      const y=term-compensation,next=sum+y;
      compensation=(next-sum)-y;sum=next;
      if(Math.abs(term)<1e-18)break;
    }
    // Both sides use the common boundary value to avoid a one-ulp jump
    // in the wrong direction at the algorithm handoff.
    return Math.min(1,Math.max(SPLIT_VALUE,1-2*sum/SQRT_PI));
  }

  function response(x,t,alpha){
    if(x===0)return 1;
    if(t===0)return 0;
    return erfc(x/(2*Math.sqrt(alpha*t)));
  }
  function temperature(x,t,alpha,bath,start){
    if(x===0)return bath;
    if(t===0)return start;
    return start+(bath-start)*response(x,t,alpha);
  }
  function crossing(dist,alpha,bath,start,targetC){
    if(targetC>=bath)return null; // Interior probes approach but never equal the source at finite time.
    // Both source and threshold are strictly above the allowed uniform
    // initial temperature. Changing it does not change alpha or probe x.
    const target=(targetC-start)/(bath-start);
    if(response(dist,LIMIT,alpha)<target)return null;
    // Monotone in time at every allowed nonzero probe position. 'hi'
    // always satisfies the same normalized-threshold predicate.
    let lo=0,hi=LIMIT;
    for(let i=0;i<64;i++){
      const mid=lo+(hi-lo)/2;
      if(mid===lo||mid===hi)break;
      if(response(dist,mid,alpha)>=target)hi=mid;
      else lo=mid;
    }
    return hi;
  }
  function makeProbe(id,material,dist,bath,start,targetC){
    const {alpha}=MATERIALS[material];
    return freeze({id,material,alpha,dist,hitSec:crossing(dist,alpha,bath,start,targetC)});
  }
  function solve(input={}){
    if(!plain(input))return error(null,'invalid-input','请为两根虚拟导热杆分别提供材料和探头距离。');
    const extra=Reflect.ownKeys(input).find(k=>typeof k!=='string'||!Object.hasOwn(DEFAULTS,k));
    if(extra!==undefined)return error(String(extra),'unknown-field','相机、真实处理条件和材料参数不是本模型的可调量。');
    const src={...DEFAULTS,...input},values={},exact={};
    for(const key of ['materialA','materialB']){
      if(typeof src[key]!=='string'||!Object.hasOwn(MATERIALS,src[key]))return error(key,'material-choice','请选择铜、钢或铝的虚拟代表档。');
      values[key]=exact[key]=src[key];
    }
    const rational={};
    for(const key of NUMERIC){
      const value=parse(src[key]);rational[key]=value;
      if(!inBounds(value,key)){
        if(key==='bathC')return error(key,'bath-range','共同虚拟温端范围为 40 至 80°C。');
        if(key==='startC')return error(key,'start-range','两轨的共同起始温度应在 20 至 30°C。');
        return error(key,'distance-range','探头距温端应在 0.02 至 0.18 m。');
      }
      exact[key]=decimal(value);values[key]=Number(exact[key]);
    }
    const rawTarget=parse(src.targetC),targetC=TARGETS.find(v=>rawTarget&&cmp(rawTarget,parse(v))===0);
    if(targetC===undefined)return error('targetC','target-choice','请选择共同目标温度 35、40 或 45°C。');
    values.targetC=targetC;exact.targetC=String(targetC);
    const params=freeze(values),paramsExact=freeze(exact);
    const {bathC,startC}=params;
    const a=makeProbe('A',params.materialA,params.distA,bathC,startC,targetC),b=makeProbe('B',params.materialB,params.distB,bathC,startC,targetC);
    const q=freeze({ok:true,params,paramsExact,baseC:startC,limitSec:LIMIT,thresholdC:targetC,lengthM:LENGTH,
      positions:POSITIONS,a,b,sameDistance:cmp(rational.distA,rational.distB)===0,model:targetModels[targetC]});
    snapshots.add(q);return q;
  }
  function sample(q,time){
    if(!snapshots.has(q))return error('solution','invalid-solution','请先使用一组合法的虚拟导热条件。');
    const raw=parse(time);
    if(!inBounds(raw,'time'))return error('t','time-range','模型读数只显示 0 至 120 秒。');
    const stamp=typeof time==='number'?time:Number(time.trim()),t=stamp===0?0:stamp,bath=q.params.bathC,start=q.baseC;
    // Same material uses the same immutable profile, not merely the same color scale.
    const profiles=new Map();
    function at(probe){
      const {id,dist:xM,alpha,hitSec}=probe;
      let profile=profiles.get(alpha);
      if(!profile){profile=freeze(POSITIONS.map(x=>temperature(x,t,alpha,bath,start)));profiles.set(alpha,profile);}
      return freeze({id,tempC:temperature(xM,t,alpha,bath,start),xM,status:hitSec!==null&&t>=hitSec?'reached':'below',profile});
    }
    return freeze({ok:true,t,a:at(q.a),b:at(q.b)});
  }
  return freeze({DEFAULTS,MATERIALS,POSITIONS,LIMITS,MODEL,TARGETS,solve,sample,erfc});
});

