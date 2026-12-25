(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DayShadowCore=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';

  const DEFAULTS=Object.freeze({latitudeDeg:30,rodCm:10,minutes:540});
  const LIMITS=Object.freeze({
    latitudeDeg:Object.freeze([20,50]),
    rodCm:Object.freeze([6,20]),
    minutes:Object.freeze([480,960])
  });
  const MODEL=Object.freeze({
    time:'local true solar time, not civil clock time',
    conditions:'equinox only; northern mid-latitudes, vertical rod, horizontal plane, parallel light',
    units:'centimeters; degrees from geographic north clockwise',
    direction:'north/west or north/east describe the actual quadrant; only zero east is due north',
    boundary:'ideal geometry, not measured solar positions, local date, weather, or longitude lookup'
  });
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const INTEGER_DECIMAL=/^[+-]?\d+(?:\.0*)?$/;
  const fail=(field,message)=>Object.freeze({ok:false,field,message});
  function int(raw,[lo,hi]){
    if(typeof raw==='string'){
      if(raw.length>96||!INTEGER_DECIMAL.test(raw.trim()))return null;
      raw=Number(raw);
    }
    if(typeof raw!=='number'||!Number.isInteger(raw)||raw<lo||raw>hi)return null;
    return raw;
  }

  function solve(input={}){
    if(input===null||typeof input!=='object'||Array.isArray(input))return fail('input','请输入纬度、杆高与当地真太阳时。');
    const get=(k)=>own(input,k)?input[k]:DEFAULTS[k];
    const latitudeDeg=int(get('latitudeDeg'),LIMITS.latitudeDeg);
    if(latitudeDeg===null)return fail('latitudeDeg','纬度须为北纬 20 至 50 度的整数。');
    const rodCm=int(get('rodCm'),LIMITS.rodCm);
    if(rodCm===null)return fail('rodCm','杆高须为 6 至 20 厘米的整数。');
    const minutes=int(get('minutes'),LIMITS.minutes);
    if(minutes===null)return fail('minutes','当地真太阳时须在 08:00 至 16:00 之间，以整分钟输入。');

    const latitude=latitudeDeg*Math.PI/180, offset=minutes-720;
    // Share the calculation for symmetric moments; give the east component its
    // physical sign only after computing the common magnitude.
    const hourAbs=Math.abs(offset)*Math.PI/720;
    const cosHour=Math.cos(hourAbs), sinHour=Math.sin(hourAbs);
    const east=offset===0?0:offset<0?sinHour:-sinHour;
    const north=-Math.sin(latitude)*cosHour;
    const up=Math.cos(latitude)*cosHour;
    const altitudeDeg=offset===0?90-latitudeDeg:Math.asin(up)*180/Math.PI;
    const eastCm=offset===0?0:-rodCm*east/up;
    // Equivalent to -rodCm*north/up. Eliminating the common hour factor keeps
    // the north coordinate strictly identical across the entire equinox day.
    const northCm=rodCm*Math.tan(latitude);
    const lengthCm=Math.hypot(eastCm,northCm);
    const angle=Math.atan2(eastCm,northCm)*180/Math.PI;
    const bearingDeg=angle<0?360+angle:angle;
    const direction=offset===0?'正北':eastCm<0?'西北':'东北';
    const timeLabel=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');

    return Object.freeze({
      ok:true,
      params:Object.freeze({latitudeDeg,rodCm,minutes}),
      sun:Object.freeze({east,north,up,altitudeDeg}),
      shadow:Object.freeze({eastCm,northCm,lengthCm,bearingDeg,direction}),
      timeLabel
    });
  }

  return Object.freeze({DEFAULTS,LIMITS,MODEL,solve});
});
