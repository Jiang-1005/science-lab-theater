/* Exact-event classroom model for two carts on one frictionless track. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else { const api=factory(); root.CollisionCartCore=api; root.CartCollisionCore=api; }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const obj=v=>v!==null&&typeof v==='object'&&Object.prototype.toString.call(v)==='[object Object]';
  const defaults=freeze({massA:1,massB:1,vA:1,vB:0,gap:2,e:1});
  const bounds=freeze({massA:freeze([.1,3]),massB:freeze([.1,3]),vA:freeze([-2,2]),vB:freeze([-2,2]),
    gap:freeze([.5,5]),e:freeze([0,1]),time:freeze([0,8]),series:freeze([2,501])});
  const constants=freeze({cartLength:1.2,track:freeze([-7,7]),maxTime:8});
  const units=freeze({x:'m',gap:'m',v:'m/s',mass:'kg',time:'s',momentum:'kg·m/s',kinetic:'J'});
  const labels={massA:'小车甲质量',massB:'小车乙质量',vA:'小车甲初速度',vB:'小车乙初速度',gap:'初始车头空隙',e:'恢复系数'};
  const fields=Object.keys(defaults);
  const abs=v=>v<0n?-v:v;
  const ten=n=>10n**BigInt(n);
  function r(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;while(b)[a,b]=[b,a%b];
    return {n:n/a,d:d/a};
  }
  const ZERO=r(0n),ONE=r(1n),TWO=r(2n),MAX=r(8n),LEN=r(6n,5n),LEFT=r(-7n),RIGHT=r(7n);
  const plus=(a,b)=>r(a.n*b.d+b.n*a.d,a.d*b.d);
  const minus=(a,b)=>r(a.n*b.d-b.n*a.d,a.d*b.d);
  const times=(a,b)=>r(a.n*b.n,a.d*b.d);
  const over=(a,b)=>r(a.n*b.d,a.d*b.n);
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const order=(a,b)=>{const diff=cmp(a,b);return diff<0n?-1:diff>0n?1:0;};
  const min=(a,b)=>cmp(a,b)<0n?a:b;
  const neg=a=>r(-a.n,a.d);
  const bad=(field,code,message)=>freeze({ok:false,field,code,message});
  function quantity(raw,time=false){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const s=String(raw).trim();
    if(s.length> (time?806:75))return null;
    if(time){
      const f=/^([+-]?\d{1,400})\s*\/\s*([+-]?\d{1,400})$/.exec(s);
      if(f){const d=BigInt(f[2]);return d===0n?null:r(BigInt(f[1]),d);}
    }
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(s);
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
    const p=Math.max(twos,fives);
    if(rest!==1n||p>60)return n+'/'+d;
    const s=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  function num(a){
    if(a.n===0n)return 0;
    const n=abs(a.n),p=22+String(a.d).length-String(n).length;
    const x=p>=0?n*ten(p):n,y=p>=0?a.d:a.d*ten(-p);
    return Number((a.n<0n?'-':'')+((x+y/2n)/y)+'e'+(-p));
  }
  const exactBounds=Object.fromEntries(fields.map(k=>[k,bounds[k].map((v)=>quantity(v))]));
  function parameters(o){
    if(!obj(o))return bad('params','invalid-params','请填写两车的虚拟条件。');
    for(const k of Object.keys(o))if(!fields.includes(k))return bad(k,'unknown-param','这个条件不在该教具模型中。');
    const raw={},params={},paramsExact={};
    for(const k of fields){
      const q=quantity(own(o,k)?o[k]:defaults[k]);
      if(!q)return bad(k,'invalid-number','请输入有效的'+labels[k]+'。');
      const [lo,hi]=exactBounds[k];
      if(cmp(q,lo)<0n||cmp(q,hi)>0n)return bad(k,'out-of-range',labels[k]+'需在 '+bounds[k][0]+' 到 '+bounds[k][1]+' 之间。');
      raw[k]=q;params[k]=num(q);paramsExact[k]=exact(q);
    }
    return {ok:true,raw,params:freeze(params),paramsExact:freeze(paramsExact)};
  }
  function clock(value,field){
    const v=quantity(value,true);
    if(!v)return bad(field,'invalid-time','请输入有效的模型秒数。');
    if(cmp(v,ZERO)<0n||cmp(v,MAX)>0n)return bad(field,'time-out-of-range','观测窗口是 0 至 8 秒。');
    return {ok:true,time:v};
  }
  function firstEnd(x,v){
    if(v.n===0n)return null;
    const left=v.n<0n;
    return {time:over(minus(left?LEFT:RIGHT,x),v),side:left?'left':'right'};
  }
  function endWindow(a,b,since){
    const A=a===null?null:plus(since,a.time),B=b===null?null:plus(since,b.time);
    const time=min(min(MAX,A===null?MAX:A),B===null?MAX:B);
    const ends=freeze({a:A!==null&&cmp(A,time)===0n?a.side:null,b:B!==null&&cmp(B,time)===0n?b.side:null});
    return {time,descriptor:freeze({time:num(time),timeExact:exact(time),reason:ends.a!==null||ends.b!==null?'track-end':'horizon',
      ends,atHorizon:cmp(time,MAX)===0n})};
  }
  const position=(x,v,t)=>plus(x,times(v,t));
  const energy=(m,v)=>over(times(m,times(v,v)),TWO);
  function system(mA,mB,vA,vB,xA,xB){
    const pA=times(mA,vA),pB=times(mB,vB),kA=energy(mA,vA),kB=energy(mB,vB);
    const p=plus(pA,pB),k=plus(kA,kB);
    const car=(m,v,x,p,k)=>freeze({mass:num(m),x:num(x),xExact:exact(x),v:num(v),vExact:exact(v),
      momentum:num(p),momentumExact:exact(p),kinetic:num(k),kineticExact:exact(k)});
    return {a:car(mA,vA,xA,pA,kA),b:car(mB,vB,xB,pB,kB),total:freeze({momentum:num(p),momentumExact:exact(p),
      kinetic:num(k),kineticExact:exact(k)}),k};
  }
  const publicSystem=s=>freeze({a:s.a,b:s.b,total:s.total});
  function plan(input){
    const c=parameters(input);
    if(!c.ok)return c;
    const {massA,massB,vA,vB,gap,e}=c.raw;
    const xB=over(plus(gap,LEN),TWO),xA=neg(xB);
    const pre=endWindow(firstEnd(xA,vA),firstEnd(xB,vB),ZERO);
    const close=minus(vA,vB);
    const contact=close.n>0n?over(gap,close):null;
    const knownContact=contact!==null&&cmp(contact,pre.time)<=0n?contact:null;
    if(knownContact===null||cmp(contact,pre.time)===0n){
      const noCollisionReason=knownContact!==null?'terminal-touch':
        close.n===0n?'equal-speed':close.n<0n?'separating':'window-before-contact';
      return {...c,xA,xB,end:pre,contact:knownContact,post:null,noCollisionReason};
    }
    // The impulse exchanges momentum between the carts only; conservation
    // plus the relative restitution condition gives the two exact velocities.
    const xAt=position(xA,vA,contact),xBt=position(xB,vB,contact);
    const relativeChange=times(plus(ONE,e),close),M=plus(massA,massB);
    const newA=minus(vA,over(times(massB,relativeChange),M));
    const newB=plus(vB,over(times(massA,relativeChange),M));
    const end=endWindow(firstEnd(xAt,newA),firstEnd(xBt,newB),contact);
    return {...c,xA,xB,end,contact,post:{vA:newA,vB:newB,xA:xAt,xB:xBt},noCollisionReason:null};
  }
  function at(p,requested){
    const time=min(requested,p.end.time),ended=cmp(time,p.end.time)===0n;
    const {massA,massB,vA,vB}=p.raw;
    const gapSide=p.contact===null?-1:order(time,p.contact);
    const phase=gapSide<0?'pre':gapSide===0?'contact':'post';
    let posA,posB,s,collision=null;
    if(phase==='post'){
      const period=minus(time,p.contact),after=p.post;
      posA=position(after.xA,after.vA,period);posB=position(after.xB,after.vB,period);
      s=system(massA,massB,after.vA,after.vB,posA,posB);
      const prior=system(massA,massB,vA,vB,after.xA,after.xB);
      const next=system(massA,massB,after.vA,after.vB,after.xA,after.xB);
      const loss=minus(prior.k,next.k);
      collision=freeze({time:num(p.contact),timeExact:exact(p.contact),observed:true,touchOnly:false,
        before:publicSystem(prior),after:publicSystem(next),kineticLoss:num(loss),kineticLossExact:exact(loss)});
    }else{
      posA=position(p.xA,vA,time);posB=position(p.xB,vB,time);
      s=system(massA,massB,vA,vB,posA,posB);
      if(phase==='contact')collision=freeze({time:num(time),timeExact:exact(time),observed:false,
        touchOnly:ended,before:null,after:null,kineticLoss:null,kineticLossExact:null});
    }
    const distance=minus(minus(posB,posA),LEN);
    return freeze({ok:true,params:p.params,paramsExact:p.paramsExact,constants,units,
      requestedTime:num(requested),requestedTimeExact:exact(requested),time:num(time),timeExact:exact(time),phase,ended,
      touching:distance.n===0n,gap:num(distance),gapExact:exact(distance),carts:freeze({a:s.a,b:s.b}),
      total:s.total,observedCollision:phase==='post',collision,
      terminal:ended?freeze({...p.end.descriptor,noCollisionReason:p.noCollisionReason}):null});
  }
  function solve(input=defaults,time=0){
    const c=plan(input);
    if(!c.ok)return c;
    const t=clock(time,'time');
    return t.ok?at(c,t.time):t;
  }
  function series(input=defaults,settings={}){
    if(!obj(settings)||Object.keys(settings).some((k)=>!['until','count'].includes(k)))
      return bad('series','invalid-series','曲线只接收截至时刻及取样点数。');
    const count=own(settings,'count')?settings.count:81;
    if(!Number.isInteger(count)||count<bounds.series[0]||count>bounds.series[1])
      return bad('count','invalid-count','取样点数须是 2 到 501 的整数。');
    const c=plan(input);
    if(!c.ok)return c;
    const t=clock(own(settings,'until')?settings.until:0,'until');
    if(!t.ok)return t;
    const stop=min(t.time,c.end.time),points=new Map();
    const include=q=>{if(q!==null&&cmp(q,stop)<=0n)points.set(exact(q),q);};
    for(let i=0;i<count;i++)include(times(stop,r(BigInt(i),BigInt(count-1))));
    include(c.contact);
    // Resolve the ideal velocity discontinuity without sampling a future time.
    if(c.contact!==null&&cmp(c.contact,stop)<0n)
      include(plus(c.contact,over(minus(stop,c.contact),r(1000000n))));
    const frames=freeze([...points.values()].sort(order).map((v)=>at(c,v)));
    return freeze({ok:true,params:c.params,paramsExact:c.paramsExact,requestedUntil:num(t.time),
      until:num(stop),untilExact:exact(stop),frames,terminal:frames.at(-1).terminal});
  }
  return freeze({defaults,limits:bounds,constants,units,solve,series});
});
