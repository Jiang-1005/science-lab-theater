(function expose(factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.DoubleSlitCore=api;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  const defaults=freeze({wavelengthNm:600,screenDistanceM:1,slitGapMm:.30,leftMm:-2,rightMm:2,intervals:2});
  const LIMIT_SCREEN=15,STEPS_PER_MM=20;
  const screen=freeze({minMm:-LIMIT_SCREEN,maxMm:LIMIT_SCREEN,rulerStepMm:.05,profilePoints:601,paraxialLimit:.02});
  const limits=freeze({wavelengthNm:freeze([450,532,600,650]),screenDistanceM:freeze([.75,1,1.25,1.5]),
    slitGapMm:freeze([.20,.30,.40,.50]),leftMm:freeze([-LIMIT_SCREEN,LIMIT_SCREEN]),
    rightMm:freeze([-LIMIT_SCREEN,LIMIT_SCREEN]),intervals:freeze([1,12])});
  const model=freeze({kind:'ideal-paraxial-two-slit',intensity:'normalized-cos-squared',singleSlitEnvelope:false,physicalDevice:false,color:'illustrative'});
  const KEYS=freeze(Object.keys(defaults)),cache=new Map(),solved=new WeakMap(),filters=new WeakMap();
  const PASS=[100,50,25,0].map(n=>[n,{n:BigInt(n),d:1n}]);
  const singleWidths=freeze([.05,.08,.12]),finiteVariants=new WeakMap();
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const plain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);return p===null||Object.getPrototypeOf(p)===null;
  };
  const abs=n=>n<0n?-n:n;
  function rational(n,d=1n){
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;
    while(b){const t=a%b;a=b;b=t;}
    return {n:n/a,d:d/a};
  }
  const mul=(a,b)=>rational(a.n*b.n,a.d*b.d);
  const div=(a,b)=>rational(a.n*b.d,a.d*b.n);
  const sub=(a,b)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  const absv=a=>a.n<0n?{n:-a.n,d:a.d}:a;
  const number=a=>Number(a.n)/Number(a.d);
  const exact=a=>a.d===1n?String(a.n):a.n+'/'+a.d;
  function decimal(a){
    const n=abs(a.n),sign=a.n<0n?'-':'';
    let out=sign+String(n/a.d),r=n%a.d;
    if(r>0n){out+='.';while(r){r*=10n;out+=String(r/a.d);r%=a.d;}}
    return out;
  }
  function parse(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    if(typeof raw==='number'&&!Number.isFinite(raw))return null;
    const s=String(raw).trim();if(!s||s.length>72)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/u.exec(s);
    if(!m)return null;
    const fraction=m[2]===undefined?m[4]:(m[3]||'');
    const exponent=Number(m[5]||0);if(Math.abs(exponent)>40)return null;
    const scale=fraction.length-exponent;
    const coefficient=BigInt((m[2]||'0')+fraction)*(m[1]==='-'?-1n:1n);
    return scale<0?rational(coefficient*10n**BigInt(-scale)):rational(coefficient,10n**BigInt(scale));
  }
  const tables=Object.fromEntries(['wavelengthNm','screenDistanceM','slitGapMm'].map(k=>[k,limits[k].map(parse)]));
  const maxX=rational(BigInt(LIMIT_SCREEN)),grid=rational(BigInt(STEPS_PER_MM)),thousand=rational(1000n);
  const within=x=>cmp(absv(x),maxX)<=0;
  function strength(spacing,x){
    const den=x.d*spacing.n,raw=x.n*spacing.d%den;
    const r=abs(raw);
    if(r===0n)return 1;
    if(2n*r===den)return 0;
    // Symmetry reduction leaves the argument in [0,pi/2]; exact peaks or
    // centers of dark stripes never become a rounding artifact.
    const reduced=r*2n>den?den-r:r;
    return Math.cos(Math.PI*(Number(reduced)/Number(den)))**2;
  }
  function geometry(wavelength,distance,gap){
    const key=[wavelength,distance,gap].map(exact).join('|');
    if(cache.has(key))return cache.get(key);
    const spacing=div(mul(wavelength,distance),mul(gap,thousand));
    const count=Number((maxX.n*spacing.d)/(maxX.d*spacing.n)),privatePeaks=[];
    for(let k=-count;k<=count;k++){
      const pos=mul(spacing,rational(BigInt(k)));
      privatePeaks.push({order:k===0?0:k,pos});
    }
    const peaks=freeze(privatePeaks.map(({order,pos})=>freeze({order,xMm:number(pos),xMmExact:exact(pos),intensity:1})));
    const edgeTick=LIMIT_SCREEN*STEPS_PER_MM,profile=freeze(Array.from({length:edgeTick*2+1},(_,k)=>{
      const x=rational(BigInt(k-edgeTick),BigInt(STEPS_PER_MM));
      return freeze({xMm:number(x),intensity:strength(spacing,x)});
    }));
    const cap=rational(1n,10n),scale=mul(spacing,rational(2n,25n)),tol=cmp(cap,scale)<0?cap:scale;
    const result={spacing,peaks,profile,privatePeaks,tol};
    cache.set(key,result);return result;
  }
  function line(geom,x){
    let nearest=null,minimum=null,tied=false;
    for(const p of geom.privatePeaks){
      const d=absv(sub(x,p.pos)),c=minimum===null?-1:cmp(d,minimum);
      if(c<0){nearest=p;minimum=d;tied=false;}
      else if(c===0){tied=true;if(Math.abs(p.order)<Math.abs(nearest.order))nearest=p;}
    }
    return freeze({xMm:number(x),nearestOrder:nearest.order,peakMm:number(nearest.pos),peakMmExact:exact(nearest.pos),
      errorMm:number(minimum),errorMmExact:exact(minimum),onPeak:cmp(minimum,geom.tol)<=0,nearestTie:tied});
  }
  function filtered(optics,percent){
    if(percent===100)return optics;
    if(!filters.has(optics))filters.set(optics,new Map());
    const variants=filters.get(optics);
    if(variants.has(percent))return variants.get(percent);
    const a=Math.sqrt(percent/100),min=(1-a)**2/4,max=(1+a)**2/4;
    const filter=freeze({percent,side:'source-negative-slot',min,max,visibility:(max-min)/(max+min)});
    const intensity=v=>v===1?max:min+a*v;
    const entry={...optics,filter,intensity,peaks:freeze(percent===0?[]:optics.peaks.map(p=>freeze({...p,intensity:max}))),
      profile:freeze(optics.profile.map(p=>freeze({xMm:p.xMm,intensity:intensity(p.intensity)})))};
    variants.set(percent,entry);return entry;
  }
  // Optional finite aperture: this is a separate normalized Fraunhofer
  // observation, not a way to infer a wavelength from two-slit orders.
  function singleDiffraction(optics,width,wavelength,distance,gap){
    let variants=finiteVariants.get(optics);
    if(!variants){variants=new Map();finiteVariants.set(optics,variants);}
    if(variants.has(width))return variants.get(width);
    const L=distance*1000,lambda=wavelength/1e6,center=gap/2,
      firstSin=lambda/width,first=L*firstSin/Math.sqrt(1-firstSin*firstSin);
    const minima=freeze([center-first,center+first]),intensity=x=>{
      const dx=number(x)-center,beta=Math.PI*width*dx/(lambda*Math.hypot(dx,L));
      return Math.abs(beta)<1e-8?1:(Math.sin(beta)/beta)**2;
    };
    const diffraction=freeze({widthMm:width,centerMm:center,firstMinimaMm:minima,
      firstMinimaOnScreen:freeze(minima.filter(x=>Math.abs(x)<=LIMIT_SCREEN)),
      centralWidthMm:2*first,normalization:'single-slit-peak'});
    const entry={...optics,filter:freeze({...optics.filter,min:null,max:null,visibility:null}),diffraction,intensity,profile:freeze(optics.profile.map((p,i)=>
      freeze({xMm:p.xMm,intensity:intensity(rational(BigInt(i-LIMIT_SCREEN*STEPS_PER_MM),BigInt(STEPS_PER_MM)))})))};
    variants.set(width,entry);return entry;
  }
  function solve(raw){
    if(!plain(raw))return err(null,'invalid-input','请一次提交波长、屏距、缝距、两条标线及区间数。');
    const extra=Reflect.ownKeys(raw).find(k=>typeof k!=='string'||!Object.hasOwn(defaults,k)&&k!=='filterPercent'&&k!=='singleWidthMm');
    if(extra!==undefined)return err(String(extra),'unknown-field','这不是双缝模型的可调量。');
    const missing=KEYS.find(k=>!Object.hasOwn(raw,k));
    if(missing)return err(missing,'missing-field','设定必须齐全；不从旧标线或旧波长自动补。');
    const pass=Object.hasOwn(raw,'filterPercent')?parse(raw.filterPercent):parse(100);
    const percent=pass&&PASS.find(([,v])=>cmp(v,pass)===0)?.[0];
    if(typeof percent!=='number')return err('filterPercent','optical-choice','单侧减光片透过率只支持 100、50、25 或 0%。');
    const widthInput=Object.hasOwn(raw,'singleWidthMm')?parse(raw.singleWidthMm):parse(0);
    const width=widthInput&&[0,...singleWidths].find(v=>cmp(parse(v),widthInput)===0);
    if(typeof width!=='number'||width>0&&percent!==0)
      return err('singleWidthMm','single-aperture-choice','单缝宽度只在一侧完全遮挡时可用。');
    const values=Object.fromEntries(KEYS.map(k=>[k,parse(raw[k])]));
    for(const k of ['wavelengthNm','screenDistanceM','slitGapMm']){
      if(!values[k]||!tables[k].some(x=>cmp(x,values[k])===0))
        return err(k,'optical-choice','请选择台上标出的合法光学档位，不会自动取近似档。');
    }
    for(const k of ['leftMm','rightMm']){
      const x=values[k];
      if(!x||!within(x))return err(k,'screen-range','标线必须在 −15 至 +15 mm 的屏内。');
      if(mul(x,grid).d!==1n)return err(k,'ruler-step','标线必须落在 0.05 mm 的实际刻度上。');
    }
    const {leftMm:lo,rightMm:hi,intervals:steps,wavelengthNm:wavelength,screenDistanceM:distance,slitGapMm:gap}=values;
    if(cmp(lo,hi)>=0)return err('rightMm','marker-order','左标必须严格在右标左边；不会交换或移动标线。');
    if(!steps||steps.d!==1n||steps.n<1n||steps.n>12n)return err('intervals','interval-range','填写 1 至 12 个间隔。数相邻亮纹之间的空档，亮纹本身不算间隔。');
    const extraParams={...(percent===100?{}:{filterPercent:percent}),...(width?{singleWidthMm:width}:{})};
    const params=freeze({...Object.fromEntries(KEYS.map(k=>[k,number(values[k])])),...extraParams}),
      paramsExact=freeze({...Object.fromEntries(KEYS.map(k=>[k,decimal(values[k])])),...(percent===100?{}:{filterPercent:String(percent)}),
        ...(width?{singleWidthMm:String(width)}:{})}),
      base=filtered(geometry(wavelength,distance,gap),percent),
      optics=width?singleDiffraction(base,width,number(wavelength),number(distance),number(gap)):base,blocked=percent===0;
    // One illuminated opening leaves no bright-fringe orders in this model.
    // Preserve the calipers, but do not turn their distance into a wavelength.
    const noLine=x=>freeze({xMm:number(x),nearestOrder:null,peakMm:null,peakMmExact:null,
      errorMm:null,errorMmExact:null,onPeak:false,nearestTie:false});
    const left=blocked?noLine(lo):line(optics,lo),right=blocked?noLine(hi):line(optics,hi),
      separation=sub(hi,lo),estimate=blocked?null:div(mul(mul(separation,gap),thousand),mul(distance,steps));
    const aligned=left.onPeak&&right.onPeak;
    const actualIntervals=aligned?right.nearestOrder-left.nearestOrder:null;
    const reason=blocked?'no-fringes':!aligned?'off-peak':actualIntervals===0?'same-peak':actualIntervals!==params.intervals?'wrong-intervals':'ok';
    const reliable=reason==='ok';
    const messages={
      'no-fringes':'一条缝被挡住，没有双缝条纹，不能测波长。',
      'off-peak':'至少一条标线没对准屏内亮纹。算式仍能给估计，但还不能采信。',
      'same-peak':'两条标线对应同一道亮纹，没有跨越一个有效间隔。',
      'wrong-intervals':'卡尺对准了亮纹，但区间数填错。两道亮纹之间只算一个间隔。',
      ok:'两标线均在容差内，间隔数与亮纹一致；这是模型内的近似读数，不是实测。'
    };
    const measured=freeze({left,right,separationMm:number(separation),separationMmExact:exact(separation),
      toleranceMm:blocked?null:number(optics.tol),toleranceMmExact:blocked?null:exact(optics.tol),inputIntervals:params.intervals,actualIntervals,
      actualPeakCount:aligned?actualIntervals+1:null,reliable,reason,estimateNm:estimate?number(estimate):null,estimateNmExact:estimate?exact(estimate):null,
      usableEstimateNm:reliable?number(estimate):null,message:messages[reason]});
    const q=freeze({ok:true,params,paramsExact,model:optics.filter?freeze({...model,intensity:width?"single-slit-fraunhofer":blocked?"single-beam-uniform-ideal":"two-beam-neutral-attenuation",singleSlitEnvelope:!!width}):model,screen,spacingMm:blocked?null:number(optics.spacing),spacingMmExact:blocked?null:exact(optics.spacing),
      peaks:optics.peaks,profile:optics.profile,measurement:measured,...(optics.filter?{filter:optics.filter}:{}),...(optics.diffraction?{diffraction:optics.diffraction}:{})});
    solved.set(q,optics);return q;
  }
  const initial=()=>solve(defaults);
  function intensityAt(q,xMm){
    const optics=solved.get(q);
    let x=parse(xMm);
    // Query helpers also accept the core's exact rational coordinate output.
    // The editable ruler still only accepts the stated decimal tick lattice.
    if(!x&&typeof xMm==='string'){
      const r=/^(-?\d{1,12})\/([1-9]\d{0,11})$/u.exec(xMm.trim());
      if(r)x=rational(BigInt(r[1]),BigInt(r[2]));
    }
    if(!optics||!x||!within(x))return null;
    if(optics.diffraction)return optics.intensity(x);
    const y=strength(optics.spacing,x);return optics.intensity?optics.intensity(y):y;
  }
  function capture(q){
    if(!solved.has(q))return err('snapshot','invalid-snapshot','请先完成一次有效的屏上设置。');
    return freeze({ok:true,record:q,eligible:q.measurement.reliable});
  }
  return freeze({defaults,limits,screen,model,singleWidths,solve,initial,intensityAt,capture});
});

