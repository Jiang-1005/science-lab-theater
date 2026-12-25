/* Two exact operations: enter coefficients, or infer them from two points.
 * Read.value is a finite plotting approximation; Read.exact is display math.
 * The viewport never clamps a probe or changes the underlying function.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.LinearFunctionCore=factory();
})(typeof globalThis==='object'?globalThis:this,function linearFactory(){
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),empty=freeze([]);
  const defaults=freeze({mode:'coefficients',k:2,b:1,x:2});
  const pointDefaults=freeze({mode:'points',p1:freeze({x:-2,y:5}),p2:freeze({x:2,y:-3}),x:2});
  const viewport=freeze({xMin:-6,xMax:6,yMin:-6,yMax:6});
  const limits=freeze({k:freeze([-4,4]),b:freeze([-6,6]),x:freeze([-6,6]),point:freeze([-6,6])});
  const names={k:'斜率 k',b:'截距 b',x:'探针横坐标'};
  const VKeys=Object.keys(viewport);
  const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const qZero=freeze({n:0n,d:1n}),priv=new WeakMap(),rational=new WeakMap();
  const abs=n=>n<0n?-n:n, sign=n=>n<0n?-1:n>0n?1:0,pow=e=>10n**BigInt(e);
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});

  function gcd(n,d){
    n=abs(n);
    while(d)[n,d]=[d,n%d];
    return n;
  }
  function Q(n,d=1n){
    if(!n)return qZero;
    if(d<0n){n=-n;d=-d;}
    const g=gcd(n,d);
    return {n:n/g,d:d/g};
  }
  function parse(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const fraction=m[3]??m[4]??'',exponent=Number(m[5]??0);
    if(Math.abs(exponent)>80)return null;
    let n=BigInt((m[2]??'0')+fraction)*(m[1]==='-'?-1n:1n),e=exponent-fraction.length;
    if(!n)return qZero;
    while(n%10n===0n){n/=10n;e++;}
    if(e < -80)return null;
    return e>=0?Q(n*pow(e)):Q(n,pow(-e));
  }
  const plus=(a,b)=>Q(a.n*b.d+b.n*a.d,a.d*b.d);
  const sub=(a,b)=>Q(a.n*b.d-b.n*a.d,a.d*b.d);
  const times=(a,b)=>Q(a.n*b.n,a.d*b.d);
  const divide=(a,b)=>Q(a.n*b.d,a.d*b.n);
  const order=(a,b)=>sign(a.n*b.d-b.n*a.d);
  const bounds=Object.fromEntries(Object.entries(limits).map(([k,value])=>[k,value.map(parse)]));
  const baseViewport=Object.fromEntries(VKeys.map(k=>[k,parse(viewport[k])]));
  const inside=(x,lower,upper)=>order(x,lower)>=0&&order(x,upper)<=0;

  function finiteValue(x){
    if(!x.n)return 0;
    if(x.d===1n)return Number(x.n);
    const n=abs(x.n),e=21+x.d.toString().length-n.toString().length;
    const num=e>=0?n*pow(e):n,den=e>=0?x.d:x.d*pow(-e);
    const digits=(num+den/2n)/den;
    return Number((x.n<0n?'-':'')+digits+'e'+(-e));
  }
  function terminating(x){
    if(x.d===1n)return x.n.toString();
    let d=x.d,two=0,five=0;
    while(d%2n===0n){d/=2n;two++;}
    while(d%5n===0n){d/=5n;five++;}
    if(d!==1n)return null;
    const places=Math.max(two,five), digits=(abs(x.n)*pow(places)/x.d).toString().padStart(places+1,'0');
    return (x.n<0n?'-':'')+digits.slice(0,-places)+'.'+digits.slice(-places);
  }
  function read(x){
    const decimal=terminating(x), numerator=x.n.toString(),denominator=x.d.toString();
    const fraction=x.d===1n?numerator:numerator+'/'+denominator;
    const result=freeze({value:finiteValue(x),exact:decimal??fraction,fraction,decimal,numerator,denominator});
    rational.set(result,x);
    return result;
  }

  function check(raw,key,field=key,label=names[key],allowRead=false){
    const q=(allowRead?rational.get(raw):null)??parse(raw);
    if(!q)return fail('invalid-number',field,`请输入${label}的有限十进制数。`);
    const [lo,hi]=bounds[key];
    if(!inside(q,lo,hi))
      return fail('out-of-range',field,`${label}须在 ${limits[key][0]} 到 ${limits[key][1]} 之间。`);
    return {ok:true,q};
  }

  function point(raw,which){
    if(!record(raw)||Object.keys(raw).some(k=>k!=='x'&&k!=='y'))
      return fail('invalid-point',which,'请填写这个点的横纵坐标。');
    const x=check(raw.x,'point',which+'.x',which+' 的横坐标');
    if(!x.ok)return x;
    const y=check(raw.y,'point',which+'.y',which+' 的纵坐标');
    if(!y.ok)return y;
    return {ok:true,q:{x:x.q,y:y.q}};
  }
  const pointRead=p=>freeze({x:read(p.x),y:read(p.y)});
  const yAt=(fit,x)=>plus(times(fit.k,x),fit.b);

  function snapshot(fit){
    const {mode,kind,k,b,x,points,dx,dy,verticalX}=fit;
    const y=k===null?null:yAt(fit,x);
    const probe=freeze({x:read(x),y:y===null?null:read(y),
      inViewport:y===null?null:inside(x,baseViewport.xMin,baseViewport.xMax)&&inside(y,baseViewport.yMin,baseViewport.yMax)});
    const result=freeze({ok:true,mode,kind,k:k===null?null:read(k),b:b===null?null:read(b),probe,
      points:points.length?freeze(points.map(pointRead)):empty,
      dx:dx===null?null:read(dx),dy:dy===null?null:read(dy),verticalX:verticalX===null?null:read(verticalX)});
    priv.set(result,fit);
    return result;
  }

  function solve(input={}){
    if(!record(input))return fail('invalid-parameters','params','请选择一种方式，再输入数学数据。');
    const mode=own(input,'mode')?input.mode:'coefficients';
    if(mode!=='coefficients'&&mode!=='points')
      return fail('invalid-mode','mode','请选择改系数或用两点定直线。');
    const allowed=mode==='coefficients'?['mode','k','b','x']:['mode','p1','p2','x'];
    for(const key of Object.keys(input))if(!allowed.includes(key))
      return fail('invalid-mode-field',key,'这个输入不属于当前模式。');
    const probe=check(own(input,'x')?input.x:defaults.x,'x');
    if(!probe.ok)return probe;
    const x=probe.q;
    if(mode==='coefficients'){
      const a=check(own(input,'k')?input.k:defaults.k,'k');
      if(!a.ok)return a;
      const c=check(own(input,'b')?input.b:defaults.b,'b');
      if(!c.ok)return c;
      return snapshot({mode,kind:a.q.n?'linear':'constant',k:a.q,b:c.q,x,points:empty,dx:null,dy:null,verticalX:null});
    }
    const a=point(own(input,'p1')?input.p1:pointDefaults.p1,'p1');
    if(!a.ok)return a;
    const c=point(own(input,'p2')?input.p2:pointDefaults.p2,'p2');
    if(!c.ok)return c;
    const points=[a.q,c.q],dx=sub(c.q.x,a.q.x),dy=sub(c.q.y,a.q.y);
    if(!dx.n)return snapshot({mode,kind:dy.n?'vertical':'coincident',k:null,b:null,x,points,dx,dy,
      verticalX:dy.n?a.q.x:null});
    const k=divide(dy,dx),b=sub(a.q.y,times(k,a.q.x));
    return snapshot({mode,kind:k.n?'linear':'constant',k,b,x,points,dx,dy,verticalX:null});
  }

  const fromPoints=(p1,p2,x=pointDefaults.x)=>solve({mode:'points',p1,p2,x});
  const noFunction=kind=>fail(kind==='vertical'?'vertical':'coincident','line',
    kind==='vertical'?'竖直线不是 y=f(x)，没有该函数读数。':'两点重合，不能确定唯一的函数读数。');

  function fitted(input){
    if(priv.has(input))return {ok:true,f:priv.get(input)};
    if(!record(input))return fail('invalid-solution','line','请先设置要核对的直线。');
    const s=solve(input);
    return s.ok?{ok:true,f:priv.get(s)}:s;
  }

  function evaluate(input,x,ordinaryX){
    if(arguments.length===3){
      const s=solve({mode:'coefficients',k:input,b:x});
      return s.ok?evaluate(s,ordinaryX):s;
    }
    const a=fitted(input);
    if(!a.ok)return a;
    if(a.f.k===null)return noFunction(a.f.kind);
    const probe=x===undefined?{ok:true,q:a.f.x}:check(x,'x','x',names.x,true);
    if(!probe.ok)return probe;
    const y=yAt(a.f,probe.q);
    return freeze({ok:true,kind:a.f.kind,x:read(probe.q),y:read(y),
      inViewport:inside(y,baseViewport.yMin,baseViewport.yMax)});
  }

  function compare(current,reference,x){
    const a=fitted(current),b=fitted(reference);
    if(!a.ok)return a;if(!b.ok)return b;
    if(a.f.k===null)return noFunction(a.f.kind);
    if(b.f.k===null)return noFunction(b.f.kind);
    const probe=x===undefined?{ok:true,q:a.f.x}:check(x,'x','x',names.x,true);
    if(!probe.ok)return probe;
    const p=yAt(a.f,probe.q),q=yAt(b.f,probe.q);
    return freeze({ok:true,x:read(probe.q),current:read(p),reference:read(q),delta:read(sub(p,q))});
  }

  function clip(solution,window=viewport){
    const checked=fitted(solution);
    if(!checked.ok)return checked;
    if(!record(window)||Object.keys(window).some(k=>!VKeys.includes(k)))
      return fail('invalid-viewport','viewport','请填写图窗四条有限边界。');
    const v=Object.fromEntries(VKeys.map(k=>[k,parse(window[k])]));
    if(VKeys.some(k=>!v[k])||order(v.xMin,v.xMax)>=0||order(v.yMin,v.yMax)>=0)
      return fail('invalid-viewport','viewport','图窗的每一边须是有限数，且最小值小于最大值。');
    const f=checked.f,seen=new Map();
    const add=(x,y)=>{
      if(inside(x,v.xMin,v.xMax)&&inside(y,v.yMin,v.yMax))
        seen.set(x.n+'/'+x.d+'|'+y.n+'/'+y.d,{x,y});
    };
    if(f.kind==='vertical'){
      add(f.verticalX,v.yMin);add(f.verticalX,v.yMax);
    }else if(f.k!==null){
      for(const x of [v.xMin,v.xMax])add(x,yAt(f,x));
      if(f.k.n)for(const y of [v.yMin,v.yMax])add(divide(sub(y,f.b),f.k),y);
    }
    const points=freeze([...seen.values()].sort((a,b)=>order(a.x,b.x)||order(a.y,b.y)).map(pointRead));
    return freeze({ok:true,visible:points.length>0,points});
  }

  return freeze({defaults,pointDefaults,viewport,limits,solve,fromPoints,evaluate,compare,clip});
});
