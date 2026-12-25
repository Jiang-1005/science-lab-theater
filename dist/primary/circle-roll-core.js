(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CircleRollCore=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';

  const DEFAULTS=Object.freeze({diameterCm:10,mode:'roll',angleDeg:0});
  const LIMITS=Object.freeze({diameterCm:Object.freeze([6,18]),angleDeg:Object.freeze([0,720])});
  const MODEL=Object.freeze({
    distanceUnit:'cm', angleUnit:'degree', coordinateSystem:'x-right/y-up',
    assumption:'ideal circle, straight level track, no slip only in roll mode',
    boundary:'virtual rolling distance is not an empirical wheel or gear measurement'
  });
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const integer=(n,p=0)=>Number(n.toString()+'e-'+p);
  const zero=(x)=>x===0?0:x;
  const DECIMAL=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;

  function exactText(n,places){
    if(n===0n)return '0';
    const sign=n<0n?'-':'';
    const digits=(n<0n?-n:n).toString().padStart(places+1,'0');
    if(!places)return sign+digits;
    return sign+digits.slice(0,-places)+'.'+digits.slice(-places);
  }

  function parse(raw,range){
    const typed=typeof raw;
    if(typed==='number'&&!Number.isFinite(raw))return null;
    if(typed!=='number'&&typed!=='string')return null;
    const text=typed==='string'?raw.trim():String(raw);
    if(text.length>96)return null;
    const m=DECIMAL.exec(text);
    if(!m||(typed==='string'&&m[5]!==undefined))return null;
    const fractional=m[3]??m[4]??'';
    const digits=(m[2]??'0')+fractional;
    if(typed==='string'&&digits.length>80)return null;
    let places=fractional.length-(m[5]===undefined?0:Number(m[5]));
    let n=(m[1]==='-'?-1n:1n)*BigInt(digits);
    if(places<0){n*=10n**BigInt(-places);places=0;}
    if(n===0n)places=0;
    while(places>0&&n%10n===0n){n/=10n;places--;}
    const denominator=10n**BigInt(places);
    if(n<BigInt(range[0])*denominator||n>BigInt(range[1])*denominator)return null;
    const canonical=exactText(n,places);
    return {n,places,denominator,canonical,value:typed==='number'?zero(raw):Number(canonical)};
  }

  function frontMark(angle,radius){
    const p=angle.n%(360n*angle.denominator);
    // Relative to the exact nearest cardinal point. This avoids cancellation both
    // near a full turn and in 1-cos(small angle), without using near-equality to certify a turn.
    const quarter=Number((p+45n*angle.denominator)/(90n*angle.denominator));
    const residual=p-BigInt(quarter)*90n*angle.denominator;
    const rad=integer(residual,angle.places)*Math.PI/180;
    const s=Math.sin(rad),c=Math.cos(rad);
    let sin, height;
    switch(quarter%4){
      case 0: sin=s; height=2*radius*Math.sin(rad/2)**2; break;
      case 1: sin=c; height=radius*(1+s); break;
      case 2: sin=-s; height=radius*(1+c); break;
      case 3: sin=-c; height=radius*(1-s); break;
    }
    return {dx:zero(-radius*sin),y:zero(height)};
  }

  const failure=(field,message)=>Object.freeze({ok:false,field,message});
  function solve(input={}){
    if(input===null||typeof input!=='object'||Array.isArray(input))return failure('input','请输入圆的直径、转角和运动方式。');
    const get=(k)=>own(input,k)?input[k]:DEFAULTS[k];
    const diameter=parse(get('diameterCm'),LIMITS.diameterCm);
    if(!diameter)return failure('diameterCm','直径必须是 6 至 18 厘米之间的有效数值。');
    const mode=get('mode');
    if(mode!=='roll'&&mode!=='spin')return failure('mode','请选择沿尺滚动或原地转动。');
    const angle=parse(get('angleDeg'),LIMITS.angleDeg);
    if(!angle)return failure('angleDeg','转角必须是 0 至 720 度之间的有效数值。');
    const radiusCm=diameter.value/2;
    const laps=Number(angle.n/(360n*angle.denominator));
    const complete=laps>0&&angle.n% (360n*angle.denominator)===0n;
    const travelCm=mode==='roll'?radiusCm*(angle.value/180)*Math.PI:0;
    const centerCm=Object.freeze({x:travelCm,y:radiusCm});
    const mark=frontMark(angle,radiusCm);
    const rimMarkCm=Object.freeze({x:zero(centerCm.x+mark.dx),y:mark.y});
    const reason=mode==='spin'?'spin':complete?null:'partial';
    const reportCm=reason===null?travelCm/laps:null;
    return Object.freeze({
      ok:true,
      params:Object.freeze({diameterCm:diameter.value,mode,angleDeg:angle.value}),
      paramsExact:Object.freeze({diameterCm:diameter.canonical,angleDeg:angle.canonical}),
      radiusCm,travelCm,centerCm,rimMarkCm,
      contactCm:Object.freeze({x:centerCm.x,y:0}),
      angleDeg:angle.value,laps,complete,reportCm,ratio:reportCm===null?null:reportCm/diameter.value,reason
    });
  }

  return Object.freeze({DEFAULTS,LIMITS,MODEL,solve});
});
