/* A virtual camera: exact input/branch decisions, ideal thin-lens ray geometry in cm. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports=factory();
  else root.CameraTransferCore=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const object=o=>o!==null&&typeof o==='object'&&Object.prototype.toString.call(o)==='[object Object]';
  const defaults=freeze({u:30,s:7.5,f:6,a:1.3});
  const limits=freeze({u:freeze([3,36]),s:freeze([6,17]),f:freeze([5,8]),a:freeze([.5,1.7])});
  const targetMark=freeze({y:1.26,z:1.30,radius:.15}); // painted orange circle; probe treats its centre as a point
  const keys=Object.keys(limits), names={u:'物距',s:'感光面距',f:'焦距',a:'入瞳半径'};
  const uMin=3,uMax=36,sMin=6,sMax=17,fMin=5,fMax=8,aMin=.5,aMax=1.7;
  const focusTolerance=.05,screenHalf=3.6,targetHalf=1.7;
  const abs=n=>n<0n?-n:n,pow=n=>10n**BigInt(n),places=60,Q=pow(places);
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const live=new WeakMap();

  function fromDecimal(raw){
    if((typeof raw!=='number'&&typeof raw!=='string')||typeof raw==='number'&&!Number.isFinite(raw))return null;
    const text=String(raw);
    if(text.length>96)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,2}))?$/i.exec(text.trim());
    if(!m)return null;
    const [whole,frac='']=m[2].split('.'),exp=Number(m[3]||0);
    if(Math.abs(exp)>places||whole.length+frac.length>72)return null;
    let n=BigInt(whole+frac), p=frac.length-exp;
    if(n===0n)return 0n;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>places)return null;
    return (m[1]==='-'?-n:n)*pow(places-p);
  }

  function ratio(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let x=abs(n),y=d;
    while(y)[x,y]=[y,x%y];
    return {n:n/x,d:d/x};
  }
  const plus=(a,b)=>ratio(a.n*b.d+b.n*a.d,a.d*b.d);
  const minus=(a,b)=>ratio(a.n*b.d-b.n*a.d,a.d*b.d);
  const times=(a,b)=>ratio(a.n*b.n,a.d*b.d);
  const magnitude=a=>({n:abs(a.n),d:a.d});
  const compare=(a,b)=>a.n*b.d-b.n*a.d;
  const nOf=a=>Number(a.n)/Number(a.d); // Reduced results passed here have numerator and denominator < 10^250.
  function textOf(a){
    if(a.d===1n)return String(a.n);
    let d=a.d,twos=0,fives=0;
    while(d%2n===0n){d/=2n;twos++;}
    while(d%5n===0n){d/=5n;fives++;}
    if(d!==1n)return a.n+'/'+a.d;
    const p=Math.max(twos,fives),s=String(abs(a.n)*pow(p)/a.d).padStart(p+1,'0');
    return (a.n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  const bound=Object.fromEntries(keys.map(key=>[key,limits[key].map(fromDecimal)]));
  const railLow=ratio(6n),railHigh=ratio(17n),half=ratio(18n,5n),cardHalf=ratio(17n,10n),tolerance=ratio(1n,20n);
  const readout=a=>a===null?null:nOf(a);
  const exact=a=>a===null?null:textOf(a);
  const zero=ratio(0n), markY=ratio(fromDecimal(targetMark.y),Q), markZ=ratio(fromDecimal(targetMark.z),Q);
  const positive=x=>x.n>0n?x:zero, square=x=>times(x,x);
  function markedFootprint(scale,radius){
    const y=times(scale,markY),z=times(scale,markZ);
    const dy=positive(minus(magnitude(y),half)),dz=positive(minus(magnitude(z),half));
    const distanceSq=plus(square(dy),square(dz)), hit=compare(square(radius),distanceSq);
    const edge=compare(plus(compare(magnitude(y),magnitude(z))>0n?magnitude(y):magnitude(z),radius),half);
    const status=hit<0n?'outside':hit===0n&&distanceSq.n>0n?'tangent':edge>0n?'clipped':edge===0n?'edge-touch':'fits';
    let receivedY=null;
    if(status==='tangent'){
      const contact=Math.max(-screenHalf,Math.min(screenHalf,nOf(y)));
      receivedY=freeze([contact,contact]);
    }else if(status!=='outside'){
      // The view is a projection, not a cut through the sensor's centre.
      // Clip the disk in both axes before painting its surviving vertical span.
      // Factor the square difference so near-side contact retains a tiny chord.
      const available=Math.sqrt(nOf(minus(radius,dz))*nOf(plus(radius,dz)));
      receivedY=freeze([Math.max(-screenHalf,nOf(y)-available),Math.min(screenHalf,nOf(y)+available)]);
    }
    const sideGap=compare(magnitude(z),half);
    return freeze({centerY:nOf(y),centerZ:nOf(z),status,receivedY,meridianOnSensor:sideGap<=0n});
  }

  function solve(input=defaults){
    if(!object(input))return err('params','invalid-input','请填写一组照相机参数。');
    for(const key of Object.keys(input))if(!keys.includes(key))return err('params','unknown-field','含本相机模型不支持的参数。');
    const raw={},p={},pExact={};
    for(const key of keys){
      const q=fromDecimal(own(input,key)?input[key]:defaults[key]);
      if(q===null)return err(key,'invalid-number',names[key]+'须输入有效十进制数，最多保留60位小数。');
      if(q<bound[key][0]||q>bound[key][1])return err(key,'out-of-range',names[key]+'须介于 '+limits[key][0]+' 与 '+limits[key][1]+' cm 之间（含端点）。');
      raw[key]=q;pExact[key]=textOf(ratio(q,Q));p[key]=Number(pExact[key]);
    }
    const {u,s,f,a}=raw;
    const gap=u-f;
    const kind=gap===0n?'parallel':gap>0n?'real':'virtual';
    const v=gap===0n?null:ratio(f*u,gap*Q),m=gap===0n?null:ratio(-f,gap);
    const railPosition=kind!=='real'?null:compare(v,railLow)<0n?'before':compare(v,railHigh)>0n?'beyond':'within';
    const reach=kind!=='real'?kind:railPosition==='within'?'in-range':'out-of-range';
    const sensorOffset=kind==='real'?minus(ratio(s,Q),v):null;
    const defocus=sensorOffset===null?null:magnitude(sensorOffset);
    const exactFocus=sensorOffset!==null&&sensorOffset.n===0n;
    const focus=railPosition==='within'&&compare(defocus,tolerance)<=0n;
    const screenSide=sensorOffset===null?null:sensorOffset.n<0n?'before':sensorOffset.n>0n?'after':'on';
    // Paraxial ray slope leaving height p is (p−h)/u−p/f. At s the chief-ray
    // height is −s h/u, and a whole pupil disk scales by the signed pupil gain.
    // This remains finite at infinity or virtual focus, unlike computing from v.
    const projectionScale=ratio(-s,u),pupilGain=ratio(f*u+f*s-s*u,f*u);
    const pupil=ratio(a,Q),blurRadius=times(pupil,magnitude(pupilGain));
    const halfExtent=plus(times(magnitude(projectionScale),cardHalf),blurRadius);
    const clipping=compare(halfExtent,half);
    const frame=freeze({targetHalf,screenHalf,halfExtent:nOf(halfExtent),halfExtentExact:textOf(halfExtent),
      clipped:clipping>0n,status:clipping>0n?'clipped':clipping===0n?'edge-touch':'fits'});
    const result=freeze({ok:true,params:freeze(p),paramsExact:freeze(pExact),...p,
      v:readout(v),vExact:exact(v),m:readout(m),mExact:exact(m),kind,railPosition,reach,focus,exactFocus,screenSide,
      defocus:readout(defocus),defocusExact:exact(defocus),sensorOffset:readout(sensorOffset),sensorOffsetExact:exact(sensorOffset),
      projectionScale:nOf(projectionScale),projectionScaleExact:textOf(projectionScale),
      pupilGain:nOf(pupilGain),pupilGainExact:textOf(pupilGain),
      blurRadius:nOf(blurRadius),blurRadiusExact:textOf(blurRadius),frame,markedPoint:markedFootprint(projectionScale,blurRadius)});
    live.set(result,{raw,projectionScale,pupilGain,blurRadius});
    return result;
  }

  // One millimetre of sensor travel or pupil radius. Retain any exact
  // sub-mark offset the teacher entered, even after many round trips.
  function nextMark(result,key,direction){
    const model=live.get(result);
    if(!model||(key!=='a'&&key!=='s')||(direction!==-1&&direction!==1))return null;
    const [low,high]=bound[key],n=model.raw[key]+BigInt(direction)*Q/10n;
    return textOf(ratio(n<low?low:n>high?high:n,Q));
  }
  function commit(previous,patch){
    if(!live.has(previous))return freeze({...err('params','invalid-previous','当前没有可保留的有效相机参数。'),solution:null});
    if(!object(patch))return freeze({...err('params','invalid-input','请填写一组照相机参数。'),solution:previous});
    const next=solve({...previous.paramsExact,...patch});
    return next.ok?freeze({ok:true,solution:next}):freeze({...next,solution:previous});
  }

  // Project one marked point on the fixed target's vertical cross section.
  // Positive y is up and positive x points towards the sensor; the ray list
  // uses actual pupil samples at −a, 0, +a, not only sorted landing positions.
  function project(result,height=0){
    const model=live.get(result);
    if(!model)return err('params','invalid-solution','请先应用一组有效相机参数。');
    const h=fromDecimal(height);
    if(h===null)return err('height','invalid-number','请输入有效的目标点高度。');
    const H=ratio(h,Q);
    if(compare(magnitude(H),cardHalf)>0n)return err('height','out-of-range','目标点须落在物标上下 ±1.7 cm 内。');
    const {raw,projectionScale,pupilGain,blurRadius}=model, {u,s,f,a}=raw;
    const center=times(projectionScale,H),lower=minus(center,blurRadius),upper=plus(center,blurRadius);
    const negativeHalf=ratio(-18n,5n);
    const clipping=compare(lower,negativeHalf)<0n||compare(upper,half)>0n;
    const touching=compare(lower,negativeHalf)===0n||compare(upper,half)===0n;
    const entirelyOutside=compare(upper,negativeHalf)<0n||compare(lower,half)>0n;
    const rays=freeze([-a,0n,a].map(mark=>{
      const y=ratio(mark,Q), landing=plus(center,times(y,pupilGain));
      const slope=ratio((mark-h)*f-mark*u,u*f);
      return freeze({pupilHeight:nOf(y),sensorHeight:nOf(landing),sensorHeightExact:textOf(landing),
        transmittedSlope:nOf(slope),transmittedSlopeExact:textOf(slope)});
    }));
    return freeze({ok:true,height:nOf(H),heightExact:textOf(H),
      center:nOf(center),centerExact:textOf(center),radius:result.blurRadius,radiusExact:result.blurRadiusExact,
      lower:nOf(lower),lowerExact:textOf(lower),upper:nOf(upper),upperExact:textOf(upper),
      clipped:clipping,screenHalf,status:entirelyOutside?'outside':clipping?'clipped':touching?'edge-touch':'fits',rays});
  }

  return freeze({defaults,limits,uMin,uMax,sMin,sMax,fMin,fMax,aMin,aMax,screenHalf,targetHalf,targetMark,
    focusTolerance,solve,commit,project,nextMark});
});
