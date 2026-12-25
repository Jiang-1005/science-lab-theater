(function expose(factory){
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  else globalThis.PendulumPeriodCore=core;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  const DEFAULTS=freeze({lengthA:.25,lengthB:1,massA:.1,massB:.1});
  const LIMITS=freeze({lengthA:freeze([.2,1.2]),lengthB:freeze([.2,1.2]),massA:freeze([.05,.5]),massB:freeze([.05,.5])});
  const MODEL=freeze({kind:'ideal-small-angle',physicalDevice:false,damping:false,gravityMeasured:false,
    countDirection:'positive-x to negative-x',lengthMeasurement:'pivot to center',ratioDefinition:'T_B/T_A'});
  const FINITE_MODEL=freeze({...MODEL,kind:'ideal-finite-angle'});
  const G=9.8,ANGLE_DEG=5,ANGLE_RAD=ANGLE_DEG*Math.PI/180,CYCLES=10,KEYS=freeze(Object.keys(DEFAULTS));
  const snapshots=new WeakSet(),error=(field,code,message)=>freeze({ok:false,field,code,message});
  const plain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  const abs=n=>n<0n?-n:n;
  function rat(n,d=1n){
    let a=abs(n),b=d;
    while(b){const t=a%b;a=b;b=t;}
    return {n:n/a,d:d/a};
  }
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  function toDecimal(a){
    const n=abs(a.n);let out=(a.n<0n?'-':'')+String(n/a.d),r=n%a.d;
    if(r){out+='.';while(r){r*=10n;out+=String(r/a.d);r%=a.d;}}
    return out;
  }
  function parse(x){
    if(typeof x!=='string'&&typeof x!=='number')return null;
    if(typeof x==='number'&&!Number.isFinite(x))return null;
    const s=String(x).trim();
    if(!s||s.length>72)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/u.exec(s);
    if(!m)return null;
    const d=m[2]===undefined?m[4]:(m[3]||''),e=Number(m[5]||0);
    if(Math.abs(e)>40)return null;
    const a=BigInt((m[2]||'0')+d)*(m[1]==='-'?-1n:1n),scale=d.length-e;
    return scale>=0?rat(a,10n**BigInt(scale)):rat(a*10n**BigInt(-scale));
  }
  const bounds=Object.fromEntries(KEYS.map(k=>[k,LIMITS[k].map(parse)]));
  const timeBound=rat(BigInt(Number.MAX_SAFE_INTEGER));
  // Separation of variables with sin(theta/2) = k cos(phi).
  // Fixed 8-point Gauss-Legendre quadrature is ample for k<=sin(7.5°).
  const nodes=freeze([.1834346424956498,.525532409916329,.7966664774136267,.9602898564975363]);
  const weights=freeze([.362683783378362,.3137066458778873,.2223810344533745,.1012285362903763]);
  const HALF_PI=Math.PI/2;
  const density=(k2,phi)=>1/Math.sqrt(1-k2*Math.cos(phi)**2);
  function integral(k2,phi){
    const h=phi/2;let y=0;
    for(let i=0;i<nodes.length;i++)y+=weights[i]*(density(k2,h*(1-nodes[i]))+density(k2,h*(1+nodes[i])));
    return h*y;
  }
  function station(id,L,m,angle=null){
    const omega=Math.sqrt(G/L),k=angle===null?null:Math.sin(angle*Math.PI/360),
      K=k===null?null:integral(k*k,HALF_PI);
    const period=K===null?2*Math.PI*Math.sqrt(L/G):4*K/omega;
    const finite=K===null?{}:{angleDeg:angle,k,K,omega};
    return freeze({id,length:L,mass:m,period,startSec:.25*period,endSec:(CYCLES+.25)*period,elapsedSec:CYCLES*period,...finite});
  }
  // Keep the legacy three-argument contract, including A=5° and the
  // previous small-angle default. Independent finite release angles are
  // an explicit separate entry, using the same station/integral and clock.
  function solve(input={},compareAngles=false,angleB=15){
    return solveWithAngles(input,compareAngles,ANGLE_DEG,angleB);
  }
  function solveIndependent(input={},angleA=5,angleB=15){
    return solveWithAngles(input,true,angleA,angleB);
  }
  function solveWithAngles(input,compareAngles,angleA,angleB){
    if(typeof compareAngles!=='boolean')return error('comparison','invalid-comparison','请选择小角度或有限角度。');
    if(compareAngles&&(!Number.isInteger(angleA)||angleA<5||angleA>15))return error('angleA','angle-range','A 释放角应为 5 至 15 的整数度。');
    if(compareAngles&&(!Number.isInteger(angleB)||angleB<5||angleB>15))return error('angleB','angle-range','B 释放角应为 5 至 15 的整数度。');
    if(!plain(input))return error(null,'invalid-input','请给出两组摆长和摆球质量。');
    const alien=Reflect.ownKeys(input).find(k=>typeof k!=='string'||!Object.hasOwn(DEFAULTS,k));
    if(alien!==undefined)return error(String(alien),'unknown-field','相机、播放倍率和固定重力不是此计算的控制量。');
    const raw={...DEFAULTS,...input},parameters={},rawExact={};
    for(const k of KEYS){
      const value=parse(raw[k]),[lo,hi]=bounds[k];
      if(!value||cmp(value,lo)<0||cmp(value,hi)>0){
        const length=k.startsWith('length');
        return error(k,length?'length-range':'mass-range',
          length?'摆长应在 0.20 至 1.20 m，指支点至球心。':'摆球质量应在 0.05 至 0.50 kg。');
      }
      rawExact[k]=toDecimal(value);parameters[k]=Number(rawExact[k]);
    }
    const params=freeze(parameters),paramsExact=freeze(rawExact),a=station('A',params.lengthA,params.massA,compareAngles?angleA:null),
      b=station('B',params.lengthB,params.massB,compareAngles?angleB:null);
    const q=freeze({ok:true,params,paramsExact,model:compareAngles?FINITE_MODEL:MODEL,g:G,angleDeg:ANGLE_DEG,count:CYCLES,
      a,b,ratio:compareAngles?b.period/a.period:Math.sqrt(params.lengthB/params.lengthA)});
    snapshots.add(q);return q;
  }
  const nearTolerance=n=>Math.min(2e-12,8*Number.EPSILON*Math.max(1,Math.abs(n)));
  function tick(st,t){
    const phase=t/st.period, since=phase-.25,gi=Math.round(since),tol=nearTolerance(phase);
    const clock=Math.abs(since-gi)<=tol?gi:since;
    const started=clock>=0,done=clock>=CYCLES,k=started?Math.min(CYCLES,Math.floor(clock)):0;
    const countedElapsed=started?done?st.elapsedSec:clock<=0?0:clock*st.period:null;

    // Obtain the actual continuing position from time, not the timer state.
    // Reducing in seconds also avoids large arguments to the sin/cos calls.
    const frac=(t%st.period)/st.period,nearest=Math.round(4*frac),discrete=Math.abs(frac-nearest/4)<=tol;
    const quarter=discrete?(nearest%4):null,f=quarter===null?2*Math.PI*frac:null;
    const sin=quarter===null?Math.sin(f):[0,1,0,-1][quarter],
      cos=quarter===null?Math.cos(f):[1,0,-1,0][quarter];
    let thetaRad=ANGLE_RAD*cos,angularVelocity=sin===0?0:-ANGLE_RAD*(2*Math.PI/st.period)*sin;
    if(st.K!==undefined){
      const j=quarter===null?Math.floor(frac*4):quarter,
        u=quarter===null?frac*4-j:0, target=(j%2===0?u:1-u)*st.K;
      let phi;
      if(target===0)phi=0;
      else if(target===st.K)phi=HALF_PI;
      else{
        phi=HALF_PI*target/st.K;
        for(let i=0;i<4;i++)phi=Math.max(0,Math.min(HALF_PI,phi-(integral(st.k*st.k,phi)-target)/density(st.k*st.k,phi)));
      }
      thetaRad=phi===HALF_PI?0:2*Math.asin(st.k*Math.cos(phi))*(j===1||j===2?-1:1);
      angularVelocity=phi===0?0:2*st.k*st.omega*Math.sin(phi)*(j<2?-1:1);
    }
    const crossing=quarter===1?'timing-direction':quarter===3?'opposite-direction':null;
    return freeze({id:st.id,length:st.length,mass:st.mass,thetaRad,xM:st.length*Math.sin(thetaRad),
      downM:st.length*Math.cos(thetaRad),angularVelocityRadSec:angularVelocity,
      count:st.K===undefined?k:(k||0),elapsedSec:countedElapsed,started,done,timing:!started?'waiting':done?'done':'active',crossing});
  }
  function sample(q,time){
    if(!snapshots.has(q))return error('solution','invalid-solution','没有已校验的理想摆快照。');
    const t=parse(time);
    if(!t||t.n<0n||cmp(t,timeBound)>0)return error('t','time-range','模型时间必须是安全的非负秒数。');
    const numeric=typeof time==='number'?time:Number(time.trim());
    const stamp=numeric===0?0:numeric;
    return freeze({ok:true,t:stamp,a:tick(q.a,stamp),b:tick(q.b,stamp)});
  }
  return freeze({DEFAULTS,LIMITS,MODEL,solve,solveIndependent,sample});
});

