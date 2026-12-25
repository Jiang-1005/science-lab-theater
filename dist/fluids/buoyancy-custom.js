/* 可调矩形水槽与直立悬挂块。仅计算静止后状态；均匀不可压缩液体，不触底、
 * 不接触槽壁、不过顶、不松线，忽略空气浮力、绳体积、液面张力和流动。
 * 长度 cm，质量 g，液体密度 kg/m³，重力场 N/kg，力 N。
 */
(function attach(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof define === 'function' && define.amd) define([], () => api);
  if (root) root.BuoyancyCustom = api;
})(typeof globalThis === 'object' ? globalThis : this, function customFactory() {
  'use strict';
  const defaults = Object.freeze({
    width: 12, depth: 12, height: 12, blockWidth: 4, blockDepth: 5, blockHeight: 4,
    initialWaterline: 8, mass: 160, density: 1000, g: 9.8, bottom: 10
  });
  const clearance = 0.25;
  const limits = Object.freeze(Object.fromEntries(Object.entries({
    width:[6,30], depth:[6,30], height:[6,30],
    blockWidth:[1,20], blockDepth:[1,20], blockHeight:[1,20],
    initialWaterline:[0.5,30], mass:[1,20000], density:[100,3000], g:[1,30], bottom:[clearance,30]
  }).map(([key, range]) => [key, Object.freeze(range)])));
  const fields = Object.freeze({
    width: ['槽内宽','cm'], depth: ['槽内深','cm'], height: ['槽内高','cm'],
    blockWidth: ['试块宽','cm'], blockDepth: ['试块深','cm'], blockHeight: ['试块高','cm'],
    initialWaterline: ['初始液面','cm'], mass: ['试块质量','g'], density: ['液体密度','kg/m³'],
    g: ['重力场强度','N/kg'], bottom: ['试块底面距槽底','cm']
  });
  const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
  const decimal = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const ZERO=[0n,0], tenth=p=>10n**BigInt(p);
  // Compare the entered decimal volume, not a rounded quotient or a fixed
  // epsilon. The comparator is only for the sign at the rim; the scene and
  // equilibrium still use their established continuous numeric model.
  const exactFields=['width','depth','height','blockWidth','blockDepth','blockHeight','initialWaterline','mass','density'];
  function decimalParts(raw){
    const text=String(raw).trim(), m=decimal.exec(text);
    if(!m||text.length>192)return null;
    const tail=m[3]??m[4]??'', pow=Number(m[5]??0)-tail.length;
    if(!Number.isInteger(pow)||Math.abs(pow)>512)return null;
    const n=BigInt((m[2]??'0')+tail)*(m[1]==='-'?-1n:1n);
    return n===0n?ZERO:[n,pow];
  }
  function decimalCmp([a,u],[b,v]){
    if(u<v)b*=tenth(v-u);else if(v<u)a*=tenth(u-v);
    return a<b?-1:a>b?1:0;
  }
  function decimalMinus([a,u],[b,v]){
    return u<v?[a-b*tenth(v-u),u]:[a*tenth(u-v)-b,v];
  }
  function decimalTimes(...args){return args.reduce(([a,u],[b,v])=>[a*b,u+v],[1n,0]);}
  const fail = (code,message,field,details) => Object.freeze({ok:false,code,message,
    ...(field ? {field} : {}), ...(details ? {details:Object.freeze(details)} : {})});

  function read(input, field) {
    const value = typeof input === 'string' && decimal.test(input.trim()) ? Number(input) : input;
    const [label,unit] = fields[field], [min,max] = limits[field];
    if (!Number.isFinite(value))
      return fail('invalid-number',label+'要填写有限数字。',field,{unit});
    // Bottom's upper stop moves with the tank. Use its own travel diagnostic below.
    if (field !== 'bottom' && (value < min || value > max))
      return fail('outside-control',label+'的可调范围是 '+min+'–'+max+' '+unit+'。',field,{value,min,max,unit});
    return value;
  }

  function prepare(input, checkBottom) {
    const raw = input === undefined ? {} : input;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      return fail('invalid-params','参数要按容器、试块与液体分别填写。');
    const p = {}, exact = {};
    for (const field of Object.keys(defaults)) {
      if (!checkBottom && field === 'bottom') continue;
      const original=own(raw,field)?raw[field]:defaults[field];
      const value = read(original,field);
      if (typeof value !== 'number') return value;
      p[field] = value;
      if(exactFields.includes(field)) {
        const dec=decimalParts(original);
        if(!dec)return fail('invalid-number',fields[field][0]+'的数字过长，请缩短。',field,{unit:fields[field][1]});
        exact[field]=dec;
      }
    }
    const {width,depth,height,blockWidth,blockDepth,blockHeight,initialWaterline,mass,density} = p;
    if (blockWidth >= width)
      return fail('wall-contact','试块宽须小于槽内宽，两侧要留空。','blockWidth',{blockWidth,width});
    if (blockDepth >= depth)
      return fail('wall-contact','试块深须小于槽内深，前后要留空。','blockDepth',{blockDepth,depth});
    if (decimalCmp(exact.initialWaterline,exact.height)>=0)
      return fail('initially-full','未放入试块时液面就已到槽沿，没留排液空间。','initialWaterline',{initialWaterline,height});

    const tankArea = width * depth, blockArea = blockWidth * blockDepth;
    const blockVolume = blockArea * blockHeight, initialVolume = tankArea * initialWaterline;
    const freeFraction = (tankArea - blockArea) / tankArea;
    const spare=decimalTimes(exact.width,exact.depth,decimalMinus(exact.height,exact.initialWaterline));
    const solid=decimalTimes(exact.blockWidth,exact.blockDepth,exact.blockHeight);
    const rimOrder=decimalCmp(solid,spare);
    const measuredLine=initialWaterline+blockVolume/tankArea;
    if (rimOrder>0)
      return fail('would-overflow','试块全浸会让液体溢出。可降低初始液面、减小试块或换大槽。','initialWaterline',
        {fullWaterline:measuredLine,height,fullDisplacement:blockVolume,highestInitialWaterline:height-blockVolume/tankArea});
    // Roundoff must not paint a ruled-safe surface over the rim. Pin exact
    // equality to the edge, not the one-ULP high/low sum.
    const fullWaterline = rimOrder===0?height:Math.min(height,measuredLine);

    const lowest = clearance, highest = height;
    const fullBoundary = fullWaterline - blockHeight;
    const air = Math.min(highest, initialWaterline + 2);
    const half = initialWaterline - freeFraction * (blockHeight / 2);
    if (fullBoundary <= lowest)
      return fail('too-shallow','液体太浅：在悬空范围内不能保留两个完全浸没位置。可提高初始液面或缩短试块。','initialWaterline',
        {lowest,fullBoundary,minimumInitialWaterlineExclusive:lowest+blockHeight*freeFraction});
    if (!(air > initialWaterline && initialWaterline > half && half > fullBoundary))
      return fail('unresolved-positions','试块几乎堵满槽口，三种状态的高度无法分辨。请给槽壁多留一点空间。','blockWidth',
        {air,half,fullBoundary});

    const [displacedDigits,displacedPower]=decimalTimes(exact.density,solid,[1n,-3]);
    const fullDisplacedMass=Number(displacedDigits+'e'+displacedPower);
    const [reserveDigits,reservePower]=decimalMinus(exact.mass,[displacedDigits,displacedPower]);
    if (reserveDigits<=0n)
      return fail('would-slacken','试块全浸会浮起或让细线松弛。可增加质量、减小试块或降低液体密度。','mass',
        {mass,fullDisplacedMass,requiredMassExclusive:fullDisplacedMass});
    // Preserve real decimal reserve when the two displayed masses coincide.
    // A JS number already represents a binary quantity, so keep its positive
    // difference where resolvable (e.g. the next Number above a whole gram).
    const numericReserve=mass-fullDisplacedMass;
    const fullMassReserve=typeof (own(raw,'mass')?raw.mass:defaults.mass)==='number'&&numericReserve>0
      ?numericReserve:Number(reserveDigits+'e'+reservePower);
    if (!(fullMassReserve*p.g/1000>0))
      return fail('unresolved-tension','试块全浸的拉力小到模型无法读出，请稍增加质量或降低液体密度。','mass');
    if (checkBottom && (p.bottom < lowest || p.bottom > highest))
      return fail('out-of-travel','底面超出可调行程。请让试块悬在槽底上方，最高到槽沿。','bottom',
        {bottom:p.bottom,lowest,highest});

    const geometry = Object.freeze({tankArea,blockArea,blockVolume,initialVolume,freeFraction,
      fullWaterline,fullDisplacedMass,fullMassReserve,lowest,highest,fullBoundary,air,half,full:fullBoundary});
    return Object.freeze({ok:true,code:'ok',message:'可以完成空气中、半浸和全浸对照。',params:Object.freeze(p),geometry});
  }

  function validate(params) {
    return prepare(params,true);
  }

  function solve(params) {
    const v = validate(params);
    if (!v.ok) return v;
    const p = v.params, d = v.geometry;
    const mode = p.bottom >= p.initialWaterline ? 'air' : p.bottom <= d.fullBoundary ? 'submerged' : 'partial';
    const immersed = mode === 'air' ? 0 : mode === 'submerged' ? p.blockHeight :
      p.bottom === d.half ? p.blockHeight / 2 :
      Math.min(p.blockHeight, Math.max(0, (p.initialWaterline - p.bottom) / d.freeFraction));
    const volume = d.blockArea * immersed;
    const waterline = mode==='submerged'?d.fullWaterline:
      Math.min(d.fullWaterline,p.initialWaterline+volume/d.tankArea);
    const displacedMass = mode==='submerged'?d.fullDisplacedMass:p.density*volume/1000;
    const weight = p.mass * p.g / 1000;
    const buoyancy = displacedMass * p.g / 1000;
    // Weight of the reserve at full immersion plus the buoyancy missing from
    // any dry portion. This never subtracts nearly equal rounded forces.
    const supportedMass=mode==='air'?p.mass:d.fullMassReserve+p.density*d.blockArea*(p.blockHeight-immersed)/1000;
    const tension = supportedMass * p.g / 1000;
    return Object.freeze({ok:true,...p,immersed,volume,waterline,weight,buoyancy,tension,mode,
      displacedMass,tankArea:d.tankArea,blockArea:d.blockArea,blockVolume:d.blockVolume,
      initialVolume:d.initialVolume,lowest:d.lowest,highest:d.highest,fullBoundary:d.fullBoundary});
  }

  function presets(params) {
    // A geometry change can invalidate only the old bottom coordinate. Permit
    // the UI to offer exact valid positions, never change the caller's input.
    const v = prepare(params,false);
    if (!v.ok) return v;
    const {air,half,full,lowest,highest,fullBoundary} = v.geometry;
    return Object.freeze({ok:true,air,half,full,lowest,highest,fullBoundary});
  }

  return Object.freeze({defaults,limits,clearance,validate,solve,presets});
});
