/* 光学工作台 · 纯几何光学求解器 (cm, degree, nm)
 * Ray direction and flat-part normal are both (cos θ, sin θ).
 * All light paths lie on one plane. The 3D shell must render (not replace)
 * these segments and surface intersections. No external dependencies.
 */
(function attach(root,factory){
  const engine=factory();
  if(typeof module==='object'&&module.exports)module.exports=engine;
  if(root)root.OpticalEngine=engine;
})(typeof window!=='undefined'?window:null,function engineFactory(){
  'use strict';
  const DEG=Math.PI/180, EPS=1e-7, TIE=1e-6;
  const bounds=Object.freeze({minX:-24,maxX:24,minY:-16,maxY:16});
  const limits=Object.freeze({objects:40,events:40,size:[.5,22],focalNear:1,focalFar:24});
  const number=(x,fallback)=>typeof x==='number'&&Number.isFinite(x)?x:fallback;
  const clip=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const constrain=(x,fallback,lo,hi)=>clip(number(x,fallback),lo,hi);
  const isId=id=>Number.isSafeInteger(id)&&id>0;
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const mag=a=>Math.hypot(a[0],a[1]);
  const unit=a=>{const m=mag(a);return [a[0]/m,a[1]/m];};
  const perpendicular=a=>[-a[1],a[0]];
  const opposite=a=>[-a[0],-a[1]];
  const direction=deg=>[Math.cos(deg*DEG),Math.sin(deg*DEG)];
  const degrees=radians=>radians/DEG;
  const angleOf=(d,n)=>degrees(Math.acos(clip(Math.abs(dot(d,n)),0,1)));
  const coordinate=o=>[o.x,o.y];
  const custom=(type,label,defaults,description)=>Object.freeze({
    type,label,defaults:Object.freeze({type,x:0,y:0,angle:0,...defaults}),description
  });
  const parts=Object.freeze({
    source:custom('source','光源',{size:3,mode:'white',nm:550,spread:0},'白光分七条波长代表线；光束提供五条可设张角的同色光。'),
    lens:custom('lens','薄透镜',{size:8,f:6},'近轴理想薄透镜；焦距为正则会聚，负则发散。'),
    prism:custom('prism','等边三棱镜',{size:8,index:1.785,dispersion:.012},'位置是截面重心。边长可调；玻璃折射率按波长变化。'),
    glass:custom('glass','平行玻璃块',{size:12,thickness:8,index:1.5,dispersion:.004},'size 沿表面切线，thickness 沿法线，玻璃是矩形截面。'),
    mirror:custom('mirror','平面镜',{size:10},'两面均作理想镜面；入射角和反射角相等。'),
    screen:custom('screen','观测屏',{size:12},'截住光线并记录落点；屏上坐标沿切线正方向。'),
    slit:custom('slit','光阑/狭缝',{size:10,aperture:2},'开口透过几何光线；挡板之外的光不受影响，不模拟衍射。')
  });
  const WHITE=Object.freeze([400,450,500,550,600,650,700]);
  const FANS=Object.freeze([-1,-.5,0,.5,1]);
  const MODE=new Set(['white','red','violet','fan']);
  function normalize(input){
    const raw=input&&typeof input==='object'?input:{};
    const list=(Array.isArray(raw.objects)?raw.objects:[]).filter(o=>o&&typeof o==='object'&&typeof o.type==='string'&&Object.hasOwn(parts,o.type)).slice(0,limits.objects);
    const reserved=new Set(list.filter(o=>isId(o.id)).map(o=>o.id)), used=new Set();
    let replacement=1;
    function idOf(id){
      if(isId(id)&&!used.has(id)){used.add(id);return id;}
      while(reserved.has(replacement)||used.has(replacement))replacement++;
      used.add(replacement);
      return replacement++;
    }
    const objects=list.map(o=>{
      const d=parts[o.type].defaults;
      const a=number(o.angle,d.angle);
      // Already-canonical headings used in the precise reflection controls
      // need no modulo: adding 540 would turn e.g. 2.49 into 2.490000000000009.
      const direct=(o.type==='mirror'||o.type==='source'||o.type==='screen')&&a>=-180&&a<180;
      const item={id:idOf(o.id),type:o.type,x:constrain(o.x,d.x,bounds.minX,bounds.maxX),
        y:constrain(o.y,d.y,bounds.minY,bounds.maxY),angle:direct?a:((a%360+540)%360)-180,
        size:constrain(o.size,d.size,...limits.size)};
      if(o.type==='source'){
        item.mode=MODE.has(o.mode)?o.mode:d.mode;
        item.nm=constrain(o.nm,d.nm,400,700);
        item.spread=constrain(o.spread,d.spread,0,110);
      }
      if(o.type==='lens'){
        const f=number(o.f,d.f);
        item.f=(f<0?-1:1)*clip(Math.abs(f),limits.focalNear,limits.focalFar);
      }
      if(o.type==='prism'||o.type==='glass'){
        item.index=constrain(o.index,d.index,1.01,2.15);
        item.dispersion=constrain(o.dispersion,d.dispersion,0,.025);
        if(o.type==='glass')item.thickness=constrain(o.thickness,d.thickness,.5,18);
      }
      if(o.type==='slit')item.aperture=constrain(o.aperture,d.aperture,0,item.size);
      return item;
    });
    return {version:1,objects,
      ...(typeof raw.title==='string'?{title:raw.title.slice(0,100)}:{}),
      ...(typeof raw.description==='string'?{description:raw.description.slice(0,320)}:{})};
  }
  function frame(o){
    const d=direction(o.angle);
    return {n:d,t:perpendicular(d),c:coordinate(o)};
  }
  function outline(o){
    if(!o||!Object.hasOwn(parts,o.type))return [];
    const {n,t,c}=frame(o), local=(x,y)=>add(add(c,n,x),t,y), h=o.size/2;
    switch(o.type){
      case 'source':return [];
      case 'prism':{
        const altitude=Math.sqrt(3)*h;
        return [local(0,2*altitude/3),local(-h,-altitude/3),local(h,-altitude/3)];
      }
      case 'glass':{
        const thick=number(o.thickness,parts.glass.defaults.thickness)/2;
        return [local(-thick,-h),local(thick,-h),local(thick,h),local(-thick,h)];
      }
      default:return [local(0,-h),local(0,h)];
    }
  }
  // An optical aperture is the **clear** throat. A single cross-section
  // supplies both geometric ray stops and the visible 2D/3D walls (cm).
  function slitPanels(o){
    const size=constrain(o.size,parts.slit.defaults.size,...limits.size);
    const half=size*.5,clear=constrain(o.aperture,parts.slit.defaults.aperture,0,size)*.5;
    if(clear===half)return [];
    const rim=Math.min(half,clear+.08),panels=[];
    // The adjoining wall and brass do not overlap and fight for the same face.
    if(rim<half)panels.push({kind:'wall',depth:.19,lo:-half,hi:-rim},{kind:'wall',depth:.19,lo:rim,hi:half});
    panels.push({kind:'rim',depth:.26,lo:-rim,hi:-clear},{kind:'rim',depth:.26,lo:clear,hi:rim});
    return panels;
  }
  function interval(p,d,lo,hi){
    if(Math.abs(d)<32*Number.EPSILON)return p<lo||p>hi?null:[-Infinity,Infinity];
    const a=(lo-p)/d,b=(hi-p)/d;
    return [Math.min(a,b),Math.max(a,b)];
  }
  function intersectSlit(a,d,flat){
    const v=sub(a,flat.c),x=dot(v,flat.n),y=dot(v,flat.t);
    const dx=dot(d,flat.n),dy=dot(d,flat.t);
    let nearest=null;
    for(const {depth,lo,hi} of flat.panels){
      const axial=interval(x,dx,-depth*.5,depth*.5),cross=interval(y,dy,lo,hi);
      if(!axial||!cross)continue;
      const first=Math.max(axial[0],cross[0],0),last=Math.min(axial[1],cross[1]);
      if(first<=last&&(!nearest||first<nearest.t))
        nearest={t:first,where:add(a,d,first),blocked:true};
    }
    // For a genuinely clear ray keep the original nominal mid-plane event;
    // no change to its direction, emitter, downstream intersections or readouts.
    return nearest||intersectRay(a,d,...flat.line);
  }
  // Finite metalwork at the optical height. The mounted lens is still
  // an ideal thin optic; the actual double collars and lips can stop it.
  function lensHousing(o){
    const radius=o.size*.5,half=clip(o.size*.097,.16,.88),wall=clip(radius*.024,.035,.12),
      axial=(o.f<0?half:half*(1-.79))+.36*wall,
      shoulder=radius+.32*wall,inner=radius+.30*wall,outer=radius+1.74*wall,
      tubeSegments=10,aroundSegments=72,sections=[];
    for(const side of [-1,1])for(const end of [-1,1]){
      const x=side*axial;
      sections.push({side,points:Array.from({length:tubeSegments},(_,i)=>{
        const angle=i*2*Math.PI/tubeSegments;
        return [x+wall*Math.sin(angle),end*(shoulder+wall*Math.cos(angle))];
      })});
      sections.push({side,points:[[x,end*inner],[x,end*outer]]});
    }
    return {radius,half,wall,axial,shoulder,inner,outer,tubeSegments,aroundSegments,sections};
  }
  function intersectLens(a,d,flat){
    const take=intersectRay(a,d,...flat.line),v=sub(a,flat.c),p=[dot(v,flat.n),dot(v,flat.t)],
      axis=[dot(d,flat.n),dot(d,flat.t)],h=flat.housing,
      axial=interval(p[0],axis[0],-h.axial-h.wall,h.axial+h.wall);
    if(!axial||axial[1]<0||axial[0]>(take?.t??Infinity))return take;
    let nearest=take;
    for(const end of [-1,1]){
      const inner=h.shoulder-h.wall,radial=interval(p[1],axis[1],end<0?-h.outer:inner,end<0?-inner:h.outer);
      if(!radial||Math.max(radial[0],axial[0],0)>Math.min(radial[1],axial[1],nearest?.t??Infinity))continue;
      for(const {points} of h.sections){
        if(points[0][1]*end<0)continue;
        // A ray launched inside a solid shoulder cannot come out through it.
        let inside=points.length>2,sign=0;
        for(let i=0;i<points.length;i++){
          const u=points[i],w=points[(i+1)%points.length],e=sub(w,u);
          if(inside){const side=Math.sign(cross(e,sub(p,u)));if(sign&&side&&side!==sign)inside=false;else sign||=side;}
          const hit=intersectRay(p,axis,u,w);
          if(hit&&(!nearest||hit.t<nearest.t))nearest={t:hit.t,where:add(a,d,hit.t),lensRim:true};
        }
        if(inside)return {t:0,where:a,lensRim:true};
      }
    }
    return nearest;
  }
  const isDielectric=o=>o.type==='prism'||o.type==='glass';
  function refractiveIndex(o,nm){
    if(!o)return 1;
    const lambda=nm/1000;
    // Cauchy normal dispersion, with index specified at 589 nm.
    return o.index+o.dispersion*(1/lambda**2-1/.589**2);
  }
  function boundaries(poly){
    return poly.map((p,j)=>{
      const q=poly[(j+1)%poly.length],e=sub(q,p);
      return {p,q,normal:unit([e[1],-e[0]])};
    });
  }
  function pointClassification(p,edges){
    const distances=edges.map(edge=>dot(sub(p,edge.p),edge.normal));
    if(distances.some(d=>d>EPS))return -1;  // outside
    if(distances.some(d=>Math.abs(d)<=EPS))return 0; // surface
    return 1; // inside
  }
  function touchOrOverlap(a,b){
    // Convex separating axis. Touching solids are also explicitly rejected;
    // no implicit two-material interface or rounding away a shared face.
    for(const {normal} of a.edges.concat(b.edges)){
      const ra=a.poly.map(p=>dot(p,normal)),rb=b.poly.map(p=>dot(p,normal));
      if(Math.max(...ra)<Math.min(...rb)-TIE||Math.max(...rb)<Math.min(...ra)-TIE)return false;
    }
    return true;
  }
  function insideBounds(p){return p[0]>=bounds.minX-EPS&&p[0]<=bounds.maxX+EPS&&p[1]>=bounds.minY-EPS&&p[1]<=bounds.maxY+EPS;}
  function escapeT(a,d){
    let xt=Infinity,yt=Infinity;
    if(d[0]>EPS)xt=(bounds.maxX-a[0])/d[0];
    else if(d[0]<-EPS)xt=(bounds.minX-a[0])/d[0];
    if(d[1]>EPS)yt=(bounds.maxY-a[1])/d[1];
    else if(d[1]<-EPS)yt=(bounds.minY-a[1])/d[1];
    return Math.max(0,Math.min(xt,yt));
  }
  function intersectRay(a,d,p,q){
    const e=sub(q,p),den=cross(d,e);
    if(Math.abs(den)<EPS)return null;
    const v=sub(p,a),t=cross(v,e)/den,u=cross(v,d)/den;
    if(t<=EPS||u<-EPS||u>1+EPS)return null;
    return {t,u,where:add(a,d,t)};
  }
  // A finite, ideal double-sided mirror has one optical surface. Only
  // floating-point roundoff (not the generic intersection epsilon) is
  // enough to identify a truly coincident ray instead of near-grazing.
  function intersectMirror(a,d,{c,n,t,o}){
    const rel=sub(a,c),parallel=dot(d,n),normalDistance=dot(rel,n),h=o.size/2,along=dot(rel,t);
    const roundoff=32*Number.EPSILON;
    if(Math.abs(parallel)>roundoff){
      const at=-normalDistance/parallel;
      if(at<=EPS)return null;
      const u=(along+at*dot(d,t)+h)/o.size;
      if(u<-EPS||u>1+EPS)return null;
      return {t:at,u,where:add(a,d,at)};
    }
    if(Math.abs(normalDistance)>roundoff*Math.max(1,mag(rel),o.size))return null;
    const motion=dot(d,t),first=(-h-along)/motion,last=(h-along)/motion;
    if(Math.max(first,last)<0)return null;
    const at=Math.max(0,Math.min(first,last));
    return {t:at,where:add(a,d,at),grazing:true};
  }
  function reflect(d,n){return unit(add(d,n,-2*dot(d,n)));}
  function refract(d,front,n1,n2){
    // front is unit normal pointing into the incident medium.
    const c=clip(-dot(d,front),0,1), ratio=n1/n2;
    const s2=ratio*ratio*(1-c*c);
    // A resolvable above-critical ray must reflect; do not create a
    // tangent transmission by swallowing it in a coarse fixed tolerance.
    if(s2>1+16*Number.EPSILON)return null;
    return unit(add(add([0,0],d,ratio),front,ratio*c-Math.sqrt(Math.max(0,1-s2))));
  }
  function launched(o){
    const {n,t,c}=frame(o);
    if(o.mode==='white')return WHITE.map(nm=>({nm,p:c,d:n}));
    if(o.mode==='fan')return FANS.map(q=>o.spread>EPS?
      {nm:o.nm,p:c,d:direction(o.angle+q*o.spread/2)}:
      {nm:o.nm,p:add(c,t,q*o.size/2),d:n});
    return [{nm:o.mode==='red'?700:400,p:c,d:n}];
  }

  const noSourceLaunches=Object.freeze([]);
  // Expose the same launch geometry for views, not a second emitter or a propagation result.
  function sourceLaunches(rawSource){
    if(!rawSource||typeof rawSource!=='object'||Array.isArray(rawSource))return noSourceLaunches;
    const source=normalize({objects:[rawSource]}).objects[0];
    if(source?.type!=='source')return noSourceLaunches;
    return Object.freeze(launched(source).map(q=>{
      Object.freeze(q.p);Object.freeze(q.d);return Object.freeze(q);
    }));
  }

  function trace(input,{sourceContact,mountedLensRims=false}={}){
    const scene=normalize(input),rays=[],hits=[],events=[],issues=[],out={rays,hits,events,issues,bounds,scene};
    const sourced=scene.objects.filter(o=>o.type==='source');
    const solids=scene.objects.filter(isDielectric).map(o=>{const poly=outline(o);return {o,poly,edges:boundaries(poly)};});
    // The mathematical thin lens has no housing. Only the free workbench
    // owns these mounted rims, shared by its 3D scene and its 2D section.
    const flats=scene.objects.filter(o=>o.type!=='source'&&!isDielectric(o)).map(o=>(
      {o,...frame(o),line:outline(o),...(o.type==='slit'?{panels:slitPanels(o)}:
        mountedLensRims===true&&o.type==='lens'?{housing:lensHousing(o)}:{})}));
    const issueSet=new Set();
    function issue(code,ids,message){
      const sorted=ids.slice().sort((a,b)=>a-b),key=code+':'+sorted.join('-');
      if(!issueSet.has(key)){issueSet.add(key);issues.push({code,ids:sorted,message});}
    }
    for(let i=0;i<solids.length;i++)for(let j=i+1;j<solids.length;j++){
      if(touchOrOverlap(solids[i],solids[j]))issue('overlapping-media',[solids[i].o.id,solids[j].o.id],'两个玻璃件接触或重叠。请拉开后重算；不假定接触面材质。');
    }
    if(issues.length)return out;
    if(!sourced.length)issue('no-source',[],'请放入至少一个光源。');

    for(const source of sourced){
      for(const emission of launched(source)){
        const {nm}=emission;
        let p=emission.p,d=emission.d,medium=null,status='limit',pathTurned=false;
        const ray={source:source.id,nm,segments:[],status};
        rays.push(ray);
        if(!insideBounds(p)){
          ray.status='outside-source';issue(ray.status,[source.id],'一部分光源从工作台范围之外发射，已跳过。');continue;
        }
        const atSurface=solids.find(s=>pointClassification(p,s.edges)===0);
        if(atSurface){ray.status='boundary-source';issue(ray.status,[source.id,atSurface.o.id],'光源正压在玻璃边界上；移入玻璃或移到空气中。');continue;}
        medium=solids.find(s=>pointClassification(p,s.edges)===1)||null;
        ray.startIndex=refractiveIndex(medium?.o,nm);

        for(let step=0;step<limits.events;step++){
          const endT=escapeT(p,d),candidates=[];
          for(const solid of solids)for(const edge of solid.edges){
            const h=intersectRay(p,d,edge.p,edge.q);
            if(h&&h.t<=endT+EPS)candidates.push({...h,solid,normal:edge.normal,o:solid.o});
          }
          for(const flat of flats){
            const h=flat.o.type==='mirror'?intersectMirror(p,d,flat):
              flat.o.type==='slit'?intersectSlit(p,d,flat):flat.housing?intersectLens(p,d,flat):intersectRay(p,d,...flat.line);
            if(h&&h.t<=endT+EPS)candidates.push({...h,flat,normal:flat.n,o:flat.o});
          }
          // A new ray leaves its own opening unobstructed, and other
          // lamps can stop it from the start. Once an optical surface turns
          // it, its original housing is a real obstacle too (also for TIR).
          if(sourceContact){
            const block=sourceContact(p,d,endT,pathTurned?null:source.id),o=block&&sourced.find(q=>q.id===block.id);
            if(o&&Number.isFinite(block.t)&&block.t>EPS&&block.t<=endT+EPS)
              candidates.push({t:block.t,where:add(p,d,block.t),sourceStop:true,o});
          }
          if(!candidates.length){
            if(endT>EPS)ray.segments.push({a:p,b:add(p,d,endT),event:'escape',id:null});
            status='escape';break;
          }
          candidates.sort((a,b)=>a.t-b.t||a.o.id-b.o.id);
          const hit=candidates[0],q=hit.where,o=hit.o,normal=hit.normal;
          const touched=candidates.filter(h=>h.t-hit.t<=TIE);
          const ids=Array.from(new Set(touched.map(h=>h.o.id)));
          let event,dd=d,nextMedium=medium,stay=true,detail=hit.grazing||hit.sourceStop||hit.lensRim?{}:{inc:angleOf(d,normal)};
          if(ids.length>1){
            event='coincident';stay=false;
            issue(event,ids,'多个元件命中同一点。请错开元件，避免不明确的相互作用顺序。');
          }else if(hit.sourceStop){
            event='source-block';stay=false;
          }else if(hit.lensRim){
            event='lens-rim-block';stay=false;
          }else if(hit.solid){
            const into=dot(d,normal)<0;
            const directionConsistent=into?!medium:medium===hit.solid;
            if(touched.length>1||hit.u<EPS||hit.u>1-EPS){
              event='corner';stay=false;
              issue(event,[o.id],'光线刚好命中棱角，法线不唯一；调整角度再观察。');
            }else if(!directionConsistent){
              event='undefined-medium';stay=false;
              issue(event,[o.id],'光线在几何容差内贴着材料表面。请略微调整角度或位置。');
            }else{
              nextMedium=into?hit.solid:null;
              const n1=refractiveIndex(medium?.o,nm),n2=refractiveIndex(nextMedium?.o,nm);
              const front=into?normal:opposite(normal), bent=refract(d,front,n1,n2);
              detail={...detail,n1,n2,...(n1>n2?{critical:degrees(Math.asin(n2/n1))}:{}),side:into?'入玻璃':'出玻璃'};
              if(!bent){event='tir';dd=reflect(d,normal);nextMedium=medium;}
              else {event='refraction';dd=bent;}
              detail.out=angleOf(dd,normal);
            }
          }else if(hit.flat){
            const {c,t,n}=hit.flat,offset=dot(sub(q,c),t);
            detail.offset=offset;
            switch(o.type){
              case 'lens':{
                // Signed paraxial transfer: tan(theta_out)=tan(theta_in)-y/f.
                // The positive axial direction is whichever side the ray came from.
                // Loose slopes remain bounded and are flagged as model extrapolation.
                const axis=dot(d,n)<0?opposite(n):n,
                      inSlope=dot(d,t)/Math.abs(dot(d,n)),
                      outSlope=inSlope-offset/o.f;
                if(medium){
                  event='immersed-lens';stay=false;
                  issue(event,[o.id,medium.o.id],'理想薄透镜只在空气中标定。请移出玻璃块。');
                }else{
                  dd=unit(add(axis,t,outSlope));event='lens';
                  if(Math.abs(inSlope)>Math.tan(30*DEG)||Math.abs(outSlope)>Math.tan(30*DEG))issue('nonparaxial',[o.id],'部分光线偏离轴线超过 30°。薄透镜只作近轴示意。');
                  detail.out=angleOf(dd,normal);detail.f=o.f;
                }
                break;
              }
              case 'mirror':
                if(hit.grazing){event='mirror-grazing';stay=false;}
                else{event='reflection';dd=reflect(d,normal);detail.out=angleOf(dd,normal);}
                break;
              case 'screen':event='screen';stay=false;hits.push({id:o.id,source:source.id,nm,x:q[0],y:q[1],offset});break;
              case 'slit':{
                const pass=!hit.blocked;
                event=pass?'slit-pass':'slit-block';stay=pass;
                if(pass)detail.out=detail.inc;
                break;
              }
            }
          }
          const data={id:o.id,nm,source:source.id,event,x:q[0],y:q[1],...detail};
          events.push(data);if(hit.t>EPS)ray.segments.push({a:p,b:q,event,id:o.id,...detail});
          if(!stay){status=event;break;}
          if(dd!==d&&(Math.abs(dd[0]-d[0])>32*Number.EPSILON||Math.abs(dd[1]-d[1])>32*Number.EPSILON))
            pathTurned=true;
          p=q;d=dd;medium=nextMedium;
        }
        ray.status=status;
        if(status==='limit')issue(status,[source.id],'光线达到反射/折射步数上限，已停止继续追踪。');
      }
    }
    return out;
  }

  function scene(title,description,objects){
    return normalize({version:1,title,description,objects:objects.map((o,i)=>({...o,id:i+1}))});
  }
  const presets=Object.freeze({
    dispersion(){
      return scene('棱镜色散','把棱镜从 0° 转到 −5°，比较同一观测屏上红紫两端的间距。玻璃的折射率随波长改变。',[
        {type:'source',x:2*(-1.9/Math.sqrt(3)-4.17*Math.cos(27*DEG)),y:2*(.15-4.17*Math.sin(27*DEG)),angle:27,mode:'white'},
        {type:'prism',x:0,y:-.3,size:4*3.3/Math.sqrt(3),angle:0},
        {type:'screen',x:2*(4.9+.8*Math.sin(40*DEG)),y:2*(-3.95+.8*Math.cos(40*DEG)),angle:-40,size:7.4}
      ]);
    },
    focus(){
      return scene('薄透镜聚焦','先预测：观测屏应放在凸透镜右侧多远？透镜位置 x=-2，焦距 f=+6 cm。拖屏到 x=4 cm，找光斑最窄处。',[
        {type:'source',x:-14,y:0,mode:'fan',angle:0,nm:525,size:5,spread:0},
        {type:'lens',x:-2,y:0,angle:0,f:6,size:9},
        {type:'screen',x:7,y:0,angle:0,size:11}
      ]);
    },
    slab(){
      return scene('平行玻璃折射','只改玻璃块厚度或入射角。比较真实的两次折转与假想的直行线。',[
        {type:'source',x:-12,y:-4,angle:30,mode:'red'},
        {type:'glass',x:0,y:0,angle:0,index:1.5,dispersion:0,size:16,thickness:6},
        {type:'screen',x:15,y:5,angle:0,size:22}
      ]);
    },
    reflection(){
      return scene('平面镜反射','角度都相对法线。把平面镜的角度从 45° 改为 40°，看屏上的光斑往哪边移动。',[
        {type:'source',x:-13,y:0,angle:0,mode:'red'},
        {type:'mirror',x:-2,y:0,angle:45,size:10},
        {type:'screen',x:-2,y:-8,angle:90,size:10}
      ]);
    },
    tir(){
      return scene('玻璃全反射','从玻璃内部发光。光源角度从 54° 改为 38°，只比较撞上右侧面时的第一条记录。',[
        {type:'source',x:0,y:-3,mode:'red',angle:54},
        {type:'glass',x:0,y:0,angle:0,index:1.5,dispersion:.004,size:12,thickness:8},
        {type:'screen',x:-5.4,y:10,angle:90,size:11},
        {type:'screen',x:9,y:7.8,angle:0,size:16.4}
      ]);
    }
  });
  const stops=[[400,175,119,255],[450,114,137,255],[500,50,231,224],[550,115,246,126],[600,255,196,83],[650,255,115,73],[700,255,92,109]];
  function color(nm){
    const l=constrain(nm,550,400,700),j=Math.max(1,stops.findIndex(k=>k[0]>=l)),a=stops[j-1],b=stops[j],f=(l-a[0])/(b[0]-a[0]);
    return '#'+a.slice(1).map((v,k)=>Math.round(v+(b[k+1]-v)*f).toString(16).padStart(2,'0')).join('');
  }
  return Object.freeze({trace,sourceLaunches,slitPanels,lensHousing,presets,normalize,parts,outline,color,bounds,limits});
});
