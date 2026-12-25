(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StirDissolveCore=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const DEFAULTS=Object.freeze({stirA:0,stirB:2});
  const LIMITS=Object.freeze({stir:Object.freeze([0,3]),timeSec:Object.freeze([0,60])});
  const MODEL=Object.freeze({
    massUnit:'g',timeUnit:'simulated s',kUnit:'per simulated s',
    assumptions:'same virtual substance, vessel, water amount and temperature; the equal 10 g loads are below assumed saturation',
    boundary:'illustrative rates only, not empirical speeds, recipes, or a real measurement'
  });
  const totalG=10,limitSec=60,thresholdG=9;
  const DECIMAL=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;
  const fail=(field,message)=>Object.freeze({ok:false,field,message});
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function parseText(raw){
    if(typeof raw!=='string'||raw.length>96)return null;
    const m=DECIMAL.exec(raw.trim());
    if(!m)return null;
    const fractional=m[3]??m[4]??'';
    const digits=(m[2]??'0')+fractional;
    if(digits.length>80)return null;
    const numerator=(m[1]==='-'?-1n:1n)*BigInt(digits);
    return {numerator,denominator:10n**BigInt(fractional.length),value:numerator===0n?0:Number(raw)};
  }
  function parseStir(raw){
    if(typeof raw==='number')return Number.isInteger(raw)&&raw>=0&&raw<=3?(raw===0?0:raw):null;
    const d=parseText(raw);
    if(!d||d.numerator<0n||d.numerator>3n*d.denominator||d.numerator%d.denominator!==0n)return null;
    return Number(d.numerator/d.denominator);
  }
  function parseTime(raw){
    if(typeof raw==='number')return Number.isFinite(raw)&&raw>=0&&raw<=limitSec?{value:raw===0?0:raw}:null;
    const d=parseText(raw);
    return d&&d.numerator>=0n&&d.numerator<=60n*d.denominator?d:null;
  }

  // ln(10) lies strictly between these adjacent 110-place rationals.
  // Accepted decimal times have <=80 fractional places; multiplying by k/1000
  // cannot land strictly inside this enclosure. At the crossing binary64
  // denominators are at most 2^49, also far too coarse to land inside.
  const LN10_DEN=10n**110n;
  const LN10_LOWER=230258509299404568401799145468436420760110148862877297603332790096757260967735248023599720508959829834196778404n;
  const LN10_UPPER=LN10_LOWER+1n;
  const buf=new DataView(new ArrayBuffer(8));
  function bits(x){buf.setFloat64(0,x);return buf.getBigUint64(0);}
  function value(b){buf.setBigUint64(0,b);return buf.getFloat64(0);}
  function atThreshold(n,d,kMilli){
    const scaled=n*BigInt(kMilli)*LN10_DEN;
    const other=d*1000n;
    if(scaled>=LN10_UPPER*other)return true;
    if(scaled<=LN10_LOWER*other)return false;
    throw new Error('threshold enclosure does not resolve supplied model input');
  }
  function byBits(b,kMilli){
    const exp=Number((b>>52n)&2047n)-1023-52;
    const mantissa=(b&((1n<<52n)-1n))|(1n<<52n);
    return exp>=0?atThreshold(mantissa<<BigInt(exp),1n,kMilli):atThreshold(mantissa,1n<<BigInt(-exp),kMilli);
  }
  function firstTime(kMilli){
    let b=bits(Math.log(10)/(kMilli/1000));
    while(!byBits(b,kMilli))b++;
    while(byBits(b-1n,kMilli))b--;
    return value(b);
  }
  const intervalData=Array.from({length:4},(_,stir)=>{
    const kMilli=60+45*stir;
    return Object.freeze({stir,k:kMilli/1000,kMilli,hitSec:firstTime(kMilli)});
  });

  function group(id,stir){
    const {k,hitSec}=intervalData[stir];
    return Object.freeze({id,stir,k,hitSec});
  }

  function solve(input={}){
    if(input===null||typeof input!=='object'||Array.isArray(input))return fail('input','请选择甲、乙两组的搅拌档位。');
    const sA=parseStir(own(input,'stirA')?input.stirA:DEFAULTS.stirA);
    if(sA===null)return fail('stirA','甲组搅拌档位应为 0、1、2 或 3。');
    const sB=parseStir(own(input,'stirB')?input.stirB:DEFAULTS.stirB);
    if(sB===null)return fail('stirB','乙组搅拌档位应为 0、1、2 或 3。');
    return Object.freeze({
      ok:true,params:Object.freeze({stirA:sA,stirB:sB}),totalG,limitSec,thresholdG,
      a:group('a',sA),b:group('b',sB)
    });
  }

  function sampleGroup(stir,id,time){
    const {k,kMilli,hitSec}=intervalData[stir];
    const x=k*time.value;
    // Keep the component nearer zero well conditioned. Derive the larger
    // component from the common ledger, without rounding either for display.
    let solidG,dissolvedG;
    if(x<=Math.LN2){
      dissolvedG=x<Number.EPSILON?(totalG*k)*time.value:-totalG*Math.expm1(-x);
      solidG=totalG-dissolvedG;
    }else{
      solidG=totalG*Math.exp(-x);
      dissolvedG=totalG-solidG;
    }
    const reached=time.numerator===undefined?time.value>=hitSec:atThreshold(time.numerator,time.denominator,kMilli);
    return Object.freeze({id,stir,solidG,dissolvedG,progress:dissolvedG/totalG,reached,complete:false});
  }

  function sample(q,t){
    const a=q?.params?.stirA,b=q?.params?.stirB;
    function consistent(side,id,setting){
      return Number.isInteger(setting)&&setting>=0&&setting<=3&&side?.id===id&&side.stir===setting&&
        side.k===intervalData[setting].k&&side.hitSec===intervalData[setting].hitSec;
    }
    if(q?.ok!==true||q.totalG!==totalG||q.limitSec!==limitSec||q.thresholdG!==thresholdG||!consistent(q.a,'a',a)||!consistent(q.b,'b',b))
      return fail('model','请先选择两组有效档位，再读取模拟时间。');
    const time=parseTime(t);
    if(time===null)return fail('t','模拟时间必须是 0 至 60 秒之间的有效数值。');
    return Object.freeze({ok:true,t:time.value,a:sampleGroup(a,'a',time),b:sampleGroup(b,'b',time)});
  }

  return Object.freeze({DEFAULTS,LIMITS,MODEL,solve,sample});
});
