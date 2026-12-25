/* Ideal 2D geometric optics; no laser control, measured glass, energy or time-of-flight. */
(function(root,factory){
  if(typeof module==='object'&&module&&module.exports)module.exports=factory();
  else root.DispersionCore=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const plain=o=>o!==null&&typeof o==='object'&&Object.prototype.toString.call(o)==='[object Object]';
  const defaults=freeze({i:57,a:1.75,b:.012,d:0});
  const limits=freeze({i:freeze([30,78]),a:freeze([1.35,1.82]),b:freeze([0,.025]),d:freeze([-30,90])});
  const names={i:'入射角',a:'柯西参数 A',b:'柯西参数 B',d:'屏面位移'};
  const keys=Object.keys(limits), saved=new WeakSet();
  const pow=n=>10n**BigInt(n), inputPlaces=60,Q=pow(inputPlaces), S=pow(120);
  const pi=BigInt('3141592653589793238462643383279502884197169399375105820974944592307816406286208998628034825342117067982148086513282306647');
  const abs=a=>a<0n?-a:a, point=(x,y)=>freeze([x,y]);
  const DEG=Math.PI/180, millimetres=25, root3=Math.sqrt(3);
  const leftX=1.9/root3, radius=3.3/root3;
  const vertices=freeze([point(0,2.05),point(-radius,-1.25),point(radius,-1.25)]);
  const entry=point(-leftX,.15), extraBefore=4.17;
  const norm=point(Math.cos(40*DEG),-Math.sin(40*DEG)), tangent=point(-norm[1],norm[0]);
  const baseCenter=point(4.9,-3.95),lo=-1.05,hi=2.65,z=.77;
  const allWaves=freeze(Array.from({length:61},(_,j)=>400+5*j));
  const plus=(a,b,k=1)=>point(a[0]+b[0]*k,a[1]+b[1]*k),diff=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const vector=angle=>point(Math.cos(angle*DEG),Math.sin(angle*DEG));
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const faces=freeze(vertices.map((from,j)=>{
    const to=vertices[(j+1)%3],t=diff(to,from),length=Math.hypot(...t);
    return freeze({id:['left','base','right'][j],from,to,normal:point(t[1]/length,-t[0]/length)});
  }));

  function parse(raw){
    if(typeof raw!=='string'&&typeof raw!=='number'||typeof raw==='number'&&!Number.isFinite(raw))return null;
    const txt=String(raw);
    if(txt.length>96)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,2}))?$/i.exec(txt.trim());
    if(!m)return null;
    const [a,b='']=m[2].split('.'),e=Number(m[3]||0);
    if(Math.abs(e)>inputPlaces||a.length+b.length>72)return null;
    let k=BigInt(a+b),p=b.length-e;
    if(!k)return 0n;
    while(p>0&&k%10n===0n){k/=10n;p--;}
    if(p>inputPlaces)return null;
    return (m[1]==='-'?-k:k)*pow(inputPlaces-p);
  }
  function decimal(k){
    const x=String(abs(k)).padStart(inputPlaces+1,'0');
    const tail=x.slice(-inputPlaces).replace(/0+$/,'');
    return (k<0n?'-':'')+x.slice(0,-inputPlaces)+(tail?'.'+tail:'');
  }
  const ranges=Object.fromEntries(keys.map(key=>[key,limits[key].map(parse)]));
  function input(raw){
    if(!plain(raw))return err('params','invalid-input','请填写一组色散实验参数。');
    for(const key of Object.keys(raw))if(!keys.includes(key))return err('params','unknown-field','含本棱镜模型不支持的参数。');
    const integers={},params={},paramsExact={};
    for(const key of keys){
      const k=parse(own(raw,key)?raw[key]:defaults[key]);
      if(k===null)return err(key,'invalid-number',names[key]+'须为有效十进制数，最多60位小数。');
      const [low,high]=ranges[key];
      if(k<low||k>high)return err(key,'out-of-range',names[key]+'须介于 '+limits[key][0]+' 与 '+limits[key][1]+' 之间（含端点）。');
      integers[key]=k;paramsExact[key]=decimal(k);params[key]=Number(paramsExact[key]);
    }
    return {ok:true,integers,params:freeze(params),paramsExact:freeze(paramsExact)};
  }

  const fixed=x=>x*S/Q, addFixed=(x,y)=>[x[0]+y[0],x[1]+y[1]], subFixed=(x,y)=>[x[0]-y[0],x[1]-y[1]];
  const mul=(x,y)=>x*y/S, div=(x,y)=>x*S/y, scale=(x,k)=>[mul(x[0],k),mul(x[1],k)];
  const dotFixed=(x,y)=>mul(x[0],y[0])+mul(x[1],y[1]), real=x=>Number(x)/Number(S);
  // 120 decimal places with conservative error bounds; ties within the
  // analytic enclosure are shown as unresolved, not a made-up ray or hit.
  function isqrt(y){
    if(y<2n)return y<0n?0n:y;
    let q=1n<<BigInt(Math.ceil(y.toString(2).length/2));
    let next=(q+y/q)>>1n;
    while(next<q){q=next;next=(q+y/q)>>1n;}
    return q;
  }
  function trig(theta,offset){
    const x=theta*pi/(180n*Q),sq=x*x,ss=S*S;
    let t=offset===1n?x:S,a=t;
    for(let j=1n;j<=160n;j++){
      t=t*sq/(ss*(2n*j)*(2n*j+offset));
      if(!t)break;
      a+=(j%2n===0n?t:-t);
    }
    return a;
  }
  const S3=isqrt(3n*S*S), S40=trig(40n*Q,1n), C40=trig(40n*Q,-1n);
  const normalFine=[C40,-S40], tangentFine=[S40,C40];
  const lowFine=fixed(parse(lo)), highFine=fixed(parse(hi));
  const trigError=512n, screenError=pow(66); // ±10^-54 world units, allowing the near-grazing sqrt conditioning.
  const fixedCoord=a=>a.map(x=>fixed(parse(x)));
  const centerFine=fixedCoord(baseCenter), heightFine=fixed(parse(.15)), faceConstant=fixed(parse(1.9));

  function mapScreen(d){
    const center=plus(baseCenter,norm,d/millimetres);
    const low=plus(center,tangent,lo),high=plus(center,tangent,hi);
    return freeze({center,normal:norm,tangent,lo,hi,low,high,z,widthMM:(hi-lo)*millimetres});
  }

  // The lit optical plane is at z=0. These three opaque fixtures
  // cross it; feet, fasteners and the sideposts are out of that plane.
  function detectorSolids(s){
    const span=s.hi-s.lo,top=(s.hi+s.lo)*.5;
    return [
      {name:'physical-screen-backing',x:.107,y:top,dx:.159,dy:span+.21,dz:s.z*2+.17},
      {name:'back-of-screen-inset',x:.213,y:top,dx:.044,dy:span-.28,dz:s.z*2-.14},
      {name:'screen-analysis-handle',x:.205,y:s.hi+.121,dx:.40,dy:.248,dz:1.12}
    ];
  }

  function frameContact(origin,axis,screen,solids,limit){
    const rel=diff(origin,screen.center),p=[dot(rel,screen.normal),dot(rel,screen.tangent)],
      d=[dot(axis,screen.normal),dot(axis,screen.tangent)];
    let first=null;
    for(const b of solids){
      let enter=-Infinity,leave=limit;
      const rect=[[b.x,b.dx],[b.y,b.dy]];
      for(let k=0;k<2;k++){
        const [mid,span]=rect[k],lo=mid-span*.5,hi=mid+span*.5;
        if(Math.abs(d[k])<1e-14){if(p[k]<lo||p[k]>hi)enter=Infinity;continue;}
        const a=(lo-p[k])/d[k],z=(hi-p[k])/d[k];
        enter=Math.max(enter,Math.min(a,z));leave=Math.min(leave,Math.max(a,z));
      }
      if(enter>1e-7&&leave>=enter&&(!first||enter<first.distance))
        first=freeze({part:b.name,point:plus(origin,axis,enter),distance:enter});
    }
    return first;
  }

  function physicalSegments(ray){
    if(!ray?.apparatusStop)return ray?.segments??[];
    const source=ray.segments,tail=source.at(-1);
    return [...source.slice(0,-1),{...tail,to:ray.apparatusStop.point,clippedBy:ray.apparatusStop.part}];
  }

  function nextFace(origin,direction,skip){
    let nearest=null;
    for(const face of faces){
      if(face.id===skip)continue;
      const edge=diff(face.to,face.from),rel=diff(face.from,origin),den=cross(direction,edge);
      if(Math.abs(den)<1e-14)continue;
      const t=cross(rel,edge)/den,k=cross(rel,direction)/den;
      if(t<=1e-12||k < -1e-12||k > 1+1e-12)continue;
      if(nearest===null||t<nearest.distance)nearest={face,at:plus(origin,direction,t),distance:t};
    }
    return nearest;
  }

  function opticalIndex(integers,w){
    const ww=BigInt(w*w);
    return {p:integers.a*ww+integers.b*1000000n,q:Q*ww};
  }

  function discriminate(k,n,precise,i){
    const approximate=3*n*n-4*(k*k+k+1);
    if(Math.abs(approximate)>1e-11)return {value:approximate,sign:Math.sign(approximate)};
    const ss=S*S, nterm=3n*i.p*i.p*ss, mterm=4n*i.q*i.q;
    const at=x=>nterm-mterm*(x*x+x*S+ss);
    const lower=at(precise+trigError),upper=at(precise-trigError);
    const center=at(precise);
    const value=real(center/(S*i.q*i.q));
    return {value,sign:lower>0n?1:upper<0n?-1:0};
  }

  function fineScreen(index,kFine,dUnits,physicalDiscriminant){
    const n=index.p*S/index.q;
    const r=isqrt(n*n-kFine*kFine);
    const t=div(mul(kFine,S3)-r,mul(r,S3)+kFine);
    const ex=div(faceConstant,S3);
    const x=div(faceConstant-mul(ex,t),S3+t),y=heightFine+mul(x+ex,t);
    const ei=(mul(S3,r)-kFine)/2n;
    let ec=isqrt(S*S-ei*ei);
    // The sign of true discriminant is decided separately; if a computed
    // fine grazing leaf has indistinguishable cosine, keep its true boundary unresolved.
    if(physicalDiscriminant.sign<0&&ei>=S)ec=0n;
    const direction=[(mul(S3,ec)+ei)/2n,(ec-mul(S3,ei))/2n];
    const screen=addFixed(centerFine,scale(normalFine,dUnits*S/(Q*25n)));
    const offset=subFixed(screen,[x,y]);
    const distance=div(dotFixed(offset,normalFine),dotFixed(direction,normalFine));
    return dotFixed(subFixed(addFixed([x,y],scale(direction,distance)),screen),tangentFine);
  }

  function hitOnScreen(screen,exit,direction,index,iFine,shift,critical){
    const dotN=dot(direction,screen.normal);
    if(Math.abs(dotN)<1e-14)return {status:'screen-parallel',screenHit:null,planeHit:null,mm:null,distance:null};
    const distance=dot(diff(screen.center,exit),screen.normal)/dotN;
    if(!(distance>0))return {status:'screen-behind',screenHit:null,planeHit:null,mm:null,distance:null};
    const projected=plus(exit,direction,distance),along=dot(diff(projected,screen.center),screen.tangent);
    let cls=along<lo||along>hi?'off-screen':'hit',local=along,mm=(along-lo)*millimetres;
    let edgeClearanceMM=Math.min(along-lo,hi-along)*millimetres;
    if(Math.min(Math.abs(along-lo),Math.abs(along-hi))<1e-10){
      const actual=fineScreen(index,iFine,shift,critical);
      const a=actual-lowFine,b=actual-highFine;
      local=real(actual);mm=real(a)*millimetres;edgeClearanceMM=real(a< -b?a:-b)*millimetres;
      cls=a < -screenError||b > screenError?'off-screen':a>screenError&&b< -screenError?'hit':'screen-edge';
    }
    return {status:cls,planeHit:projected,screenHit:cls==='hit'?plus(screen.center,screen.tangent,local):null,
      mm:cls==='hit'?mm:null,distance,along:local,edgeClearanceMM:cls==='screen-edge'?null:edgeClearanceMM};
  }

  const segment=(from,to,kind,medium)=>freeze({from,to,kind,medium});
  function trace(args,w){
    const {params,integers,k,kFine,source,screen,solids,incident}=args;
    const index=opticalIndex(integers,w),n=params.a+params.b/(w/1000)**2;
    const s1=k/n,r1=Math.asin(s1)/DEG,inside=vector(r1-30),r2=60-r1;
    const boundary=nextFace(entry,inside,'left');
    const segments=[segment(source,entry,'incident','air')];
    if(!boundary)return freeze({w,n,r1,r2,e:null,deviation:null,start:source,entry,exit:null,exitFace:null,
      exitDirection:null,status:'boundary-unresolved',screenHit:null,screenMM:null,mm:null,planeHit:null,
      refracted:false,segments:freeze(segments)});
    const {at:exit,face}=boundary;
    segments.push(segment(entry,exit,'internal','glass'));
    const core={w,n,r1,r2,start:source,entry,exit,exitFace:face.id,
      incidentDirection:incident,internalDirection:inside,exitNormal:face.normal};
    // On the supported domain the internal ray always meets the right face.
    // The named angle convention would not describe another face accurately.
    if(face.id!=='right')return freeze({...core,status:'boundary-unresolved',e:null,deviation:null,exitDirection:null,
      screenHit:null,screenMM:null,mm:null,planeHit:null,refracted:false,segments:freeze(segments)});
    const discriminant=discriminate(k,n,kFine,index);
    if(discriminant.sign>=0){
      let nextBoundary=null,grazingDirection=null;
      if(discriminant.sign>0){
        const reflected=plus(inside,face.normal,-2*dot(inside,face.normal));
        const next=nextFace(exit,reflected,face.id);
        if(next){segments.push(segment(exit,next.at,'reflected','glass'));nextBoundary=freeze({face:next.face.id,point:next.at});}
      }else grazingDirection=vector(-60);
      return freeze({...core,status:discriminant.sign>0?'tir':'grazing',e:null,deviation:null,
        exitDirection:null,grazingDirection,nextBoundary,screenHit:null,screenMM:null,mm:null,planeHit:null,
        refracted:false,segments:freeze(segments)});
    }
    const rootTerm=Math.sqrt(3*(n*n-k*k));
    const distanceToCritical=-discriminant.value/(2*(rootTerm+k+2));
    const emergenceSin=1-distanceToCritical,emergenceCos=Math.sqrt(distanceToCritical*(2-distanceToCritical));
    const e=Math.atan2(emergenceSin,emergenceCos)/DEG;
    const out=point((root3*emergenceCos+emergenceSin)*.5,(emergenceCos-root3*emergenceSin)*.5);
    const observation=hitOnScreen(screen,exit,out,index,kFine,integers.d,discriminant),
      apparatusStop=observation.status==='off-screen'?frameContact(exit,out,screen,solids,9):null;
    if(observation.screenHit)segments.push(segment(exit,observation.screenHit,'emergent','air'));
    // An infinite construction plane does not absorb a ray which misses the
    // actual receiving surface. Give such a ray the existing finite visual
    // extent. Both renderers and the cursor use physicalSegments separately.
    else if(observation.status==='off-screen')segments.push(segment(exit,plus(exit,out,9),'emergent','air'));
    else if(observation.planeHit)segments.push(segment(exit,observation.distance<=9?observation.planeHit:plus(exit,out,9),'emergent','air'));
    else segments.push(segment(exit,plus(exit,out,3),'emergent','air')); // finite visible part, no fake intersection
    return freeze({...core,status:observation.status,e,emergenceSin,emergenceCos,refracted:true,
      deviation:params.i+e-60,exitDirection:out,screenHit:observation.screenHit,planeHit:observation.planeHit,
      mm:observation.mm,screenMM:observation.mm,screenAlong:observation.along??null,edgeClearanceMM:observation.edgeClearanceMM??null,
      distance:observation.distance,segments:freeze(segments),...(apparatusStop?{apparatusStop}:{})});
  }

  function solve(raw=defaults){
    const checked=input(raw);
    if(!checked.ok)return checked;
    const {params,paramsExact,integers}=checked;
    const incident=vector(params.i-30),source=plus(entry,incident,-extraBefore),screen=mapScreen(params.d);
    const k=Math.sin(params.i*DEG),kFine=trig(integers.i,1n);
    const geometry=freeze({unitMM:millimetres,vertices,faces,entry,source,screen});
    const solids=detectorSolids(screen),rays=freeze(allWaves.map(w=>trace({params,integers,k,kFine,incident,source,screen,solids},w)));
    const red=rays.at(-1),violet=rays[0];
    const gap=red.screenHit&&violet.screenHit?red.screenMM-violet.screenMM:null;
    let angularGap=null;
    if(red.refracted&&violet.refracted){
      // Stable even when both indices become the same Float. Half-angle:
      // tan((ev−er)/2) = (sin ev−sin er)/(cos ev+cos er).
      const nd=Number(integers.b)*1000000*(700*700-400*400)/(Number(Q)*400*400*700*700);
      const rootSum=Math.sqrt(3*(red.n*red.n-k*k))+Math.sqrt(3*(violet.n*violet.n-k*k));
      const sinDelta=3*nd*(red.n+violet.n)/(2*rootSum);
      angularGap=2*Math.atan2(sinDelta,red.emergenceCos+violet.emergenceCos)/DEG;
    }
    const q=freeze({ok:true,params,paramsExact,geometry,rays,red,violet,gap,angularGap,
      gapResolution:gap===null?'unavailable':!integers.b?'coincident':Math.abs(gap)<1e-11?'below-resolution':'resolved',
      materialDispersion:integers.b?'positive':'none'});
    saved.add(q);
    return q;
  }
  function commit(previous,patch){
    if(!saved.has(previous))return freeze({...err('params','invalid-previous','当前没有可保留的有效色散参数。'),solution:null});
    if(!plain(patch))return freeze({...err('params','invalid-input','请填写一组色散实验参数。'),solution:previous});
    const next=solve({...previous.paramsExact,...patch});
    return next.ok?freeze({ok:true,solution:next}):freeze({...next,solution:previous});
  }
  return freeze({defaults,limits,wavelengths:allWaves,solve,commit,detectorSolids,physicalSegments});
});
