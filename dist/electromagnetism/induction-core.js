/* Ideal, normalized on-axis point-dipole demonstration.
 * Relative flux and its time derivative, not volts, amperes, or calibration.
 * Only axial motion is simulated. Changing the parameter switches chooses
 * a new static setup; model does not simulate transients from changing them.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.InductionCore=factory();
})(typeof globalThis==='object'?globalThis:this,function inductionFactory(){
  'use strict';
  const freeze=Object.freeze;
  const defaults=freeze({distance:9,speed:0,radius:3,turns:30,polarity:1});
  const limits=freeze({distance:freeze([1,25]),speed:freeze([-20,20]),radius:freeze([1,6]),
    turns:freeze([1,120]),polarity:freeze([-1,1]),seconds:freeze([0,60])});
  const keys=Object.keys(defaults),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const names={distance:'轴向距离',speed:'请求速度',radius:'线圈半径',turns:'线圈匝数',polarity:'极性'};
  const exactByParams=new WeakMap();
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const zero=freeze({n:0n,e:0});
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});

  function decimal(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    return e < -80 ? null : {n,e};
  }
  const number=x=>x.n?Number(x.n.toString()+'e'+x.e):0;
  const scale=(n,e)=>n*10n**BigInt(e);
  function plus(a,b){
    const e=Math.min(a.e,b.e);
    return {n:scale(a.n,a.e-e)+scale(b.n,b.e-e),e};
  }
  const minus=(a,b)=>plus(a,{n:-b.n,e:b.e});
  const cmp=(a,b)=>minus(a,b).n;
  const bounds=Object.fromEntries(Object.entries(limits).map(([k,ends])=>[k,ends.map(decimal)]));
  function normalize(exact){
    const params=freeze(Object.fromEntries(keys.map(k=>[k,number(exact[k])])));
    exactByParams.set(params,exact);
    return params;
  }

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return fail('invalid-parameters','params','请填写虚拟电磁感应参数。');
    if(exactByParams.has(input))return freeze({ok:true,params:input});
    for(const k of Object.keys(input))if(!own(defaults,k))
      return fail('unknown-parameter',k,'这个参数不在轴向理想感应模型里。');
    const exact={};
    for(const k of keys){
      const value=decimal(own(input,k)?input[k]:defaults[k]);
      if(!value)return fail('invalid-number',k,`请输入${names[k]}的有效数字。`);
      if(k==='polarity'&&cmp(value,bounds.polarity[0])!==0n&&cmp(value,bounds.polarity[1])!==0n)
        return fail('invalid-polarity',k,'极性只接受 +1 或 −1。');
      if(k==='turns'&&value.e<0)return fail('invalid-turns',k,'线圈匝数须是整数。');
      if(cmp(value,bounds[k][0])<0n||cmp(value,bounds[k][1])>0n)
        return fail('out-of-range',k,`${names[k]}须在 ${limits[k][0]} 到 ${limits[k][1]} 之间。`);
      exact[k]=value;
    }
    return freeze({ok:true,params:normalize(exact)});
  }

  function evaluate(params,motion){
    const {distance,speed,radius,turns,polarity}=params,exact=exactByParams.get(params);
    const boundary=cmp(exact.distance,bounds.distance[0])===0n?'near':
      cmp(exact.distance,bounds.distance[1])===0n?'far':null;
    const blocked=(boundary==='near'&&speed<0)||(boundary==='far'&&speed>0);
    const effectiveSpeed=blocked?0:speed,status=blocked?'blocked':speed===0?'still':'moving';
    const x=distance/radius,s=Math.hypot(1,x);
    const perTurnFlux=polarity/(s**3),linkedFlux=turns*perTurnFlux;
    // -N (dΦ/dd) (dd/dt), same fixed reference direction for both signs.
    const reading=effectiveSpeed===0?0:3*turns*polarity*effectiveSpeed*x/(radius*s**5);
    return freeze({ok:true,params,perTurnFlux,linkedFlux,reading,effectiveSpeed,status,boundary,
      ...(motion?{motion}: {})});
  }

  // Compare the exact validated decimal settings, not their rounded
  // public numbers or the spelling used in the parameter form.
  function sameSettings(a,b,only=null){
    const A=exactByParams.get(a),B=exactByParams.get(b);
    if(!A||!B)return false;
    const fields=only===null?keys:keys.includes(only)?[only]:[];
    return fields.length>0&&fields.every(k=>cmp(A[k],B[k])===0n);
  }

  function solve(input){
    const check=validate(input);
    return check.ok?evaluate(check.params):check;
  }

  function advance(input,seconds){
    const check=validate(input);
    if(!check.ok)return check;
    const dt=decimal(seconds),[lo,hi]=bounds.seconds;
    if(!dt)return fail('invalid-time','seconds','请输入有效的模型经过时间。');
    if(cmp(dt,lo)<0n||cmp(dt,hi)>0n)return fail('time-out-of-range','seconds','单次推进须在 0 到 60 秒之间。');
    const exact=exactByParams.get(check.params),now=evaluate(check.params);
    const requested=number(dt);
    if(now.status==='blocked'||now.status==='still'){
      return evaluate(check.params,freeze({requested,elapsed:0,stoppedAt:now.status==='blocked'?now.boundary:null}));
    }
    if(!dt.n)return evaluate(check.params,freeze({requested,elapsed:0,stoppedAt:null}));

    const next=plus(exact.distance,{n:exact.speed.n*dt.n,e:exact.speed.e+dt.e});
    const [near,far]=bounds.distance;
    const side=exact.speed.n<0n&&cmp(next,near)<=0n?'near':exact.speed.n>0n&&cmp(next,far)>=0n?'far':null;
    const at=side==='near'?near:side==='far'?far:next;
    const elapsed=side?number(minus(at,exact.distance))/check.params.speed:requested;
    const params=normalize({...exact,distance:at});
    return evaluate(params,freeze({requested,elapsed,stoppedAt:side}));
  }

  return freeze({defaults,limits,validate,solve,advance,sameSettings});
});
