/* Virtual classroom model: two separate inverted cups, at ideal equilibrium. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.TrappedAirCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze = Object.freeze, own = (o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults = freeze({height:8,diameter:5,depth:12,pressure:101.325});
  const limits = freeze({height:freeze([5,16]),diameter:freeze([2,10]),depth:freeze([0,45]),pressure:freeze([50,120])});
  const units = freeze({height:'模型 cm',diameter:'模型 cm',depth:'模型 cm',pressure:'模型 kPa',volume:'模型 cm³',area:'模型 cm²'});
  const constants = freeze({gravity:9.81,liquidDensity:1000,pressurePerCm:.0981,externalSurfaceDepth:0});
  const names = {height:'杯内高',diameter:'杯内径',depth:'倒扣口的水下深度',pressure:'环境压强'};
  const fields = Object.keys(defaults);
  const abs = n=>n<0n?-n:n;
  const ten = scale=>10n**BigInt(scale);
  function rational(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let x=abs(n),y=d;while(y)[x,y]=[y,x%y];
    return {n:n/x,d:d/x};
  }
  const minus = (a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
  const div = (a,b)=>rational(a.n*b.d,a.d*b.n);
  const cmp = (a,b)=>a.n*b.d-b.n*a.d;
  function quantity(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim();
    if(text.length>74)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(text);
    if(!m)return null;
    const a=m[2]||'0',b=m[3]||m[4]||'',ex=+(m[5]||0);
    if(a.length+b.length>65||Math.abs(ex)>60)return null;
    let n=BigInt(a+b)*(m[1]==='-'?-1n:1n),places=b.length-ex;
    while(places>0&&n%10n===0n){n/=10n;places--;}
    if(places>60)return null;
    return places>=0?rational(n,ten(places)):rational(n*ten(-places));
  }
  function decimal(fraction){
    const {n,d}=fraction;
    if(d===1n)return String(n);
    let rest=d,two=0,five=0;
    while(rest%2n===0n){rest/=2n;two++;}
    while(rest%5n===0n){rest/=5n;five++;}
    if(rest!==1n)return n+'/'+d;
    const p=Math.max(two,five),digits=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+digits.slice(0,-p)+'.'+digits.slice(-p);
  }
  function num(fraction){
    if(fraction.n===0n)return 0;
    const n=abs(fraction.n),d=fraction.d;
    const place=22+String(d).length-String(n).length;
    const a=place>=0?n*ten(place):n,b=place>=0?d:d*ten(-place);
    return Number((fraction.n<0n?'-':'')+((a+b/2n)/b)+'e'+(-place));
  }
  const exactLimits = Object.fromEntries(fields.map((k)=>[k,limits[k].map(quantity)]));
  const error = (field,code,message)=>freeze({ok:false,field,code,message});
  function parse(o){
    if(o===null||typeof o!=='object'||Object.prototype.toString.call(o)!=='[object Object]')
      return error('params','invalid-params','请填写这两只虚拟杯共用的条件。');
    for(const key of Object.keys(o))if(!fields.includes(key))return error(key,'unknown-param','这不是本模型的可调条件。');
    const values={},params={},paramsExact={};
    for(const key of fields){
      const x=quantity(own(o,key)?o[key]:defaults[key]);
      if(!x)return error(key,'invalid-number','请输入有效的'+names[key]+'。');
      const [min,max]=exactLimits[key];
      if(cmp(x,min)<0n||cmp(x,max)>0n)return error(key,'out-of-range',names[key]+'应在 '+limits[key][0]+' 到 '+limits[key][1]+' '+units[key]+'。');
      values[key]=x;params[key]=num(x);paramsExact[key]=decimal(x);
    }
    return {ok:true,values,params:freeze(params),paramsExact:freeze(paramsExact)};
  }
  function solve(input=defaults){
    const checked=parse(input);
    if(!checked.ok)return checked;
    const {values,params,paramsExact}=checked;
    const {height:H,diameter:d,depth:D,pressure:p0}=params;
    const k=constants.pressurePerCm,area=Math.PI*(d/2)**2,totalVolume=area*H;
    const atRim=values.depth.n===0n;
    const exactTopDepth=minus(values.depth,values.height);
    const geometry=freeze({area,totalVolume,mouthDepth:D,topDepth:num(exactTopDepth),topDepthExact:decimal(exactTopDepth)});
    // Isothermal trapped gas: (p0 + k(D-h))(H-h) = p0 H.
    // The small quadratic root is rationalized; even tiny positive D has
    // a tiny positive water height, rather than cancellation to zero.
    const sum=p0/k+D+H;
    const waterH=atRim?0:2*D*H/(sum+Math.sqrt(sum*sum-4*D*H));
    const airH=H-waterH,interfaceDepth=D-waterH;
    const dg=k*interfaceDepth,waterVolume=area*waterH,airVolume=area*airH;
    const sealed=freeze({
      waterHeight:waterH,airHeight:airH,waterVolume,airVolume,
      waterFraction:waterH/H,airFraction:airH/H,
      interfaceDepth,waterBoundaryDepth:interfaceDepth,
      airPressure:p0+dg,gaugePressure:dg,topContact:false,status:atRim?'dry':'partial',
      gasBalance:freeze({initialProduct:p0*totalVolume,currentProduct:(p0+dg)*airVolume})
    });
    const full=exactTopDepth.n>=0n;
    const openH=full?values.height:values.depth;
    const openAir=minus(values.height,openH),openWater=num(openH),openAirH=num(openAir);
    const open=freeze({
      waterHeight:openWater,waterHeightExact:decimal(openH),airHeight:openAirH,airHeightExact:decimal(openAir),
      waterVolume:area*openWater,airVolume:area*openAirH,
      waterFraction:num(div(openH,values.height)),airFraction:num(div(openAir,values.height)),
      interfaceDepth:full?null:0,waterBoundaryDepth:full?geometry.topDepth:0,
      airPressure:full?null:p0,gaugePressure:full?null:0,topContact:full,status:full?'full':atRim?'dry':'partial',
      gasBalance:null
    });
    return freeze({ok:true,params,paramsExact,constants,units,geometry,sealed,open,vented:open});
  }
  return freeze({defaults,limits,constants,units,solve});
});
