/* Geometry and reading aid for the equilateral-prism lesson. The SVG only
   renders paths and spots that exist in DispersionCore. Colors do not encode
   power or measurements. One metric ruler, with its 0 fixed to the screen. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./dispersion-core.js'):root.DispersionCore);
  if(typeof module==='object'&&module.exports) module.exports=api;
  if(root) root.DispersionEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(modelCore){
  'use strict';
  const C={ink:'#244753',muted:'#496973',line:'#7fa1a9',paper:'#f4fafa',r:'#aa4a29',v:'#5d4190',input:'#245b69',body:'#acdce0',ref:'#526c74'};
  const H=394,W=610, S=30, OX=210, OY=115, rL=44,rR=337;
  const nf=Number.isFinite;
  const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const names={tir:'全反射',critical:'临界 · 沿界面参考',parallel:'出射方向与屏平行',edge:'擦过屏缘，未判作落屏',behind:'出射方向未朝向屏',miss:'出射但越出屏边',unresolved:'临界附近未判定',screen:'已落屏',emerged:'已出射'};
  const memo=new WeakMap(), painted=new WeakMap(), uid=new WeakMap(), diagrams=new WeakMap();
  let ns=0;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pos=p=>Array.isArray(p)&&p.length>=2&&nf(p[0])&&nf(p[1])&&Math.abs(p[0])<1e10&&Math.abs(p[1])<1e10?[p[0],p[1]]:null;
  const tidy=n=>{const v=+n.toFixed(5);return Object.is(v,-0)?0:v;};
  const point=p=>[tidy(OX+S*p[0]),tidy(OY-S*p[1])];
  const path=(a,b)=>'M'+point(a).join(' ')+'L'+point(b).join(' ');
  const angle=n=>nf(n)?fmt(n)+'°':'—';
  const mm=n=>nf(n)?fmt(n)+' mm':'—';
  // Keep positive, sub-tenth-micron separations distinct from exact B=0.
  // The displayed limit is not the precision of the optical model or a real ruler.
  const formatSmallGap=n=>nf(n)&&n>0&&n<.01?(n<.0001?'<0.1 µm':(n*1e3).toFixed(1)+' µm'):null;
  const exact=(v,n)=>typeof v==='string'&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(v)&&v.length<=90?v:String(n);
  function fmt(x){
    if(!nf(x)) return '—';
    if(x===0) return '0';
    const a=Math.abs(x);
    if(a<.005 || a>=1e5){
      const [m,p]=x.toExponential(2).split('e');
      return String(+m)+' × 10'+p.replace(/[+-]/g,c=>c==='-'?'⁻':'').replace(/\d/g,c=>SUP[+c]);
    }
    return String(+x.toFixed(2));
  }
  const same=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];

  // The binding to the core contract lives here. Rendering never infers a screen
  // intersection from the line's endpoint nor a deflection from its apparent slope.
  function parse(q){
    if(!q||q.ok!==true) return null;
    if(memo.has(q)) return memo.get(q);
    const p=q.params,g=q.geometry;
    if(!p||!g||!['i','a','b','d'].every(k=>nf(p[k]))) return null;
    const prism=(g.vertices??g.prism?.vertices??g.prism)?.map?.(pos);
    const screen=g.screen;
    const zero=pos(screen?.zero??screen?.low??screen?.start??screen?.base), end=pos(screen?.end??screen?.high??screen?.top);
    const length=screen?.widthMM??screen?.lengthMm??screen?.spanMm??g.screenLengthMm;
    if(!prism||prism.length!==3||prism.some(v=>!v)||!zero||!end||same(zero,end)||!nf(length)||length<=0)return null;
    const source=pos(g.start??g.source??q.start), entry=pos(g.entry??q.entry);
    const faceNormals=Object.fromEntries((g.faces??[]).flatMap(f=>['left','right'].includes(f.id)&&pos(f.normal)?[[f.id,pos(f.normal)]]:[]));
    const readRay=x=>{
      if(!x)return null;
      const w=x.wavelength??x.wavelengthNm??x.w;
      if(!nf(w)||w<400||w>700)return null;
      const physical=modelCore?.physicalSegments?.(x)??x.segments;
      const segments=(Array.isArray(physical)?physical:[]).flatMap(z=>{
        const start=pos(z.from??z.start),end=pos(z.to??z.end);
        return start&&end?[{start,end,kind:z.kind,medium:z.medium,clippedBy:z.clippedBy??null}]:[];
      });
      const screen=x.screenHit;
      const hit=pos(screen?.point??screen?.position??screen);
      const at=x.screenMM??x.screenMm??x.positionMm??x.mm??screen?.mm;
      const valid=hit&&nf(at)&&at>=0&&at<=length;
      const dev=x.deviationDeg??x.deviation??x.delta;
      const regime=x.status??x.regime;
      return {w,segments,hit:valid?hit:null,at:valid?at:null,dev:nf(dev)?dev:null,regime,
        actual:typeof x.refracted==='boolean'?x.refracted:nf(dev),n:x.n??x.index,exit:pos(x.exit),
        exitNormal:pos(x.exitNormal),grazing:pos(x.grazingDirection),frameStop:x.apparatusStop?.part??null};
    };
    const rays=(Array.isArray(q.rays)?q.rays:[]).map(readRay).filter(Boolean);
    const red=readRay(q.red??q.r)??rays.find(n=>n.w===700), violet=readRay(q.violet??q.v)??rays.find(n=>n.w===400);
    if(!red||red.w!==700||!violet||violet.w!==400)return null;
    const e=q.paramsExact||{}, zeroDispersion=q.noDispersion===true||q.gapResolution==='coincident'||p.b===0;
    const gapResolution=q.gapResolution??null;
    const gap=q.screenGapMm??q.screenSeparationMm??q.screenGap??q.gap??q.comparison?.screenGapMm;
    const angular=q.angularGapDeg??q.angularSeparationDeg??q.angularGap??q.comparison?.angularGapDeg;
    let data={p,exact:Object.fromEntries(['i','a','b','d'].map(k=>[k,exact(e[k],p[k])])),
      prism,zero,end,length,source,entry,faceNormals,rays,red,violet,screen,gap:nf(gap)&&red.hit&&violet.hit?(zeroDispersion?0:Math.abs(gap)):null,
      angular:nf(angular)&&red.actual&&violet.actual?Math.abs(angular):null,zeroDispersion,gapResolution};
    if(Object.isFrozen(q))memo.set(q,data);
    return data;
  }

  const sameMaterial=(a,b)=>a.exact.a===b.exact.a&&a.exact.b===b.exact.b;
  const fixedScreen=(a,b)=>a.exact.d===b.exact.d&&same(a.zero,b.zero)&&same(a.end,b.end);
  function compare(current,reference){
    const q=parse(current),ref=parse(reference);
    if(!q||!ref)return null;
    const commonScreen=fixedScreen(q,ref),commonMaterial=sameMaterial(q,ref),sameI=q.exact.i===ref.exact.i;
    const onlyI=commonScreen&&commonMaterial&&!sameI;
    return {q,ref,commonScreen,commonMaterial,sameI,onlyI,deltaMm:onlyI&&q.gap!==null&&ref.gap!==null&&q.gapResolution!=='below-resolution'&&ref.gapResolution!=='below-resolution'?q.gap-ref.gap:null};
  }

  function status(r){
    if(r.hit)return names.screen;
    if(r.frameStop)return '未落屏，光止于屏框';
    const k=String(r.regime??'');
    if(/unresolved|uncertain/.test(k))return names.unresolved;
    if(/tir|total/.test(k))return names.tir;
    if(/critical|graz/.test(k))return names.critical;
    if(/parallel/.test(k))return names.parallel;
    if(/behind|away|backward/.test(k))return names.behind;
    if(/edge/.test(k))return names.edge;
    if(/off|miss|outside/.test(k))return names.miss;
    return r.actual?names.emerged:'没有有效出射';
  }
  const gapText=q=>q.gap===null?'不可读（红、紫需都在同一屏上）':q.gapResolution==='below-resolution'?'小于模型分辨率':
    (q.gapResolution==='resolved'?formatSmallGap(q.gap):null)??mm(q.gap);
  const angleGapText=q=>q.angular===null?'不可比':q.angular===0&&!q.zeroDispersion?'显示精度内重合':angle(q.angular);
  function summary(q){
    return '红光 '+status(q.red)+(q.red.at===null?'':'，'+mm(q.red.at))+'；紫光 '+status(q.violet)+(q.violet.at===null?'':'，'+mm(q.violet.at))+
      '。'+(q.gap===null?'没有可比的屏上间距。':'两光斑屏上间距 '+gapText(q)+'。');
  }
  const id=(node)=>{ if(!uid.has(node))uid.set(node,'disp-e-'+ ++ns);return uid.get(node);};
  function finish(svg,{viewBox,aria,html}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    if(!html){svg.innerHTML='';svg.setAttribute('aria-label',aria);painted.delete(svg);return false;}
    const old=painted.get(svg);
    if(old?.html!==html||old.viewBox!==viewBox||old.aria!==aria) {
      svg.setAttribute('viewBox',viewBox);svg.setAttribute('role','img');svg.setAttribute('aria-label',aria);
      svg.innerHTML=html;painted.set(svg,{html,viewBox,aria});
    }
    return true;
  }

  const mark=(x,y,type,r=5,detail='')=>type==='red'?
    '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#fffdfa" stroke="'+C.r+'" stroke-width="2.4" '+detail+'/>' :
    '<path d="M'+x+' '+(y-r)+'L'+(x+r)+' '+y+'L'+x+' '+(y+r)+'L'+(x-r)+' '+y+'Z" fill="#fff" stroke="'+C.v+'" stroke-width="2.2" '+detail+'/>';
  const spectral=w=>{const hue=w<470?264-(w-400)*.75:w<550?210-(w-470)*1.25:w<645?109-(w-550)*.98:16-(w-645)*.25;return 'hsl('+tidy(hue)+',63%,44%)';};
  function arrow(a,b,p=.50, color=C.input,size=6) {
    const [x,y]=point(a),[u,v]=point(b),d=Math.hypot(u-x,v-y);
    if(d<20)return '';
    const dx=(u-x)/d,dy=(v-y)/d,tx=x+(u-x)*p,ty=y+(v-y)*p;
    return '<path d="M'+tidy(tx-dx*size+dy*size*.55)+' '+tidy(ty-dy*size-dx*size*.55)+'L'+tidy(tx)+' '+tidy(ty)+'L'+tidy(tx-dx*size-dy*size*.55)+' '+tidy(ty-dy*size+dx*size*.55)+'" fill="none" stroke="'+color+'" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  const add=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t];
  function normalPath(p,n,kind,label) {
    if(!p||!n)return '';
    const [x,y]=point(add(p,n,1.18));
    return '<path d="'+path(add(p,n,-.94),add(p,n,1.07))+'" stroke="#365e72" stroke-width="1.7" fill="none" stroke-dasharray="3 3" data-dispersion-normal="'+kind+'"/>'+
      (label?'<text x="'+x+'" y="'+y+'" fill="#365e72" font-size="18" font-weight="800" paint-order="stroke" stroke="#f4fafa" stroke-width="3">'+label+'</text>':'');
  }
  function diagramMarkup(q,{showPaths=true,pairOnly=false,showNormals=false,reference=null,prefix='disp-e'}={}){
    if(!q||!/^[\w-]+$/.test(prefix))return '';
    const ref=reference&&fixedScreen(q,reference)?reference:null;
    const stroke=(z,c,w,more='')=>'<path d="'+path(z.start,z.end)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+more+
      (z.clippedBy?' data-dispersion-stop="'+esc(z.clippedBy)+'"':'')+'/>';
    const crossed=new Set();
    if(showPaths){
      for(const ray of [...(pairOnly?[q.red,q.violet]:q.rays),...(ref?[ref.red,ref.violet]:[])])
        if(ray.frameStop)crossed.add(ray.frameStop);
    }
    let frame='';
    if(crossed.size&&q.screen?.center&&q.screen.normal&&q.screen.tangent){
      const s=q.screen;
      for(const b of modelCore.detectorSolids(s)){
        if(!crossed.has(b.name))continue;
        const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
          point(add(add(s.center,s.normal,b.x+u*b.dx*.5),s.tangent,b.y+v*b.dy*.5)).join(',')).join(' ');
        frame+='<polygon points="'+points+'" fill="#b9cbca" stroke="#647f80" stroke-width="1.15" data-dispersion-opaque-part="'+b.name+'"/>';
      }
    }
    const [sx,sy]=point(q.zero),[tx,ty]=point(q.end),[mx,my]=point(q.prism[0]);
    const triangle=q.prism.map(p=>point(p).join(',')).join(' ');
    const mid=[(sx+tx)/2,(sy+ty)/2];
    let lights='',background='';
    let normals=showNormals?normalPath(q.entry,q.faceNormals.left,'first','n₁')+normalPath(q.red.exit,q.red.exitNormal??q.faceNormals.right,'second-red','n₂')+(q.zeroDispersion?'':normalPath(q.violet.exit,q.violet.exitNormal??q.faceNormals.right,'second-violet','')):'';
    const incident=z=>z.kind==='incident'||z.kind==='input'||(q.source&&q.entry&&same(z.start,q.source)&&same(z.end,q.entry));
    const endpoints=[[q.red,'red'],[q.violet,'violet']];
    if(showPaths) {
      if(ref)for(const r of [ref.red,ref.violet])for(const z of r.segments)if(!incident(z))
        background+=stroke(z,C.ref,1.7,'stroke-dasharray="3 6" opacity=".75" data-dispersion-reference="'+r.w+'"');
      if(q.source&&q.entry) lights+=stroke({start:q.source,end:q.entry},C.input,3.6,'data-dispersion-segment="incident"')+arrow(q.source,q.entry,.52);
      if(!pairOnly&&!q.zeroDispersion)for(const r of q.rays){
        if(r.w===400||r.w===700)continue;
        for(const z of r.segments)if(!incident(z))
          lights+=stroke(z,spectral(r.w),1.4,'opacity=".55" data-dispersion-wave="'+r.w+'"');
      }
      for(const [r,kind] of (q.zeroDispersion?[[q.red,'overlap']]:endpoints)){
        const colors=kind==='red'?C.r:kind==='violet'?C.v:C.input;
        const dotted=kind==='violet'?'stroke-dasharray="5 4" ':'';
        const relevant=r.segments.filter(z=>!incident(z));
        for(const z of relevant) {
          const flag=typeof z.kind==='string'?esc(z.kind):'path';
          lights+=stroke(z,colors,2.8,dotted+'data-dispersion-wave="'+(kind==='overlap'?'both':r.w)+'" data-dispersion-segment="'+flag+'"');
        }
        const outgoing=relevant.at(-1);
        if(outgoing)lights+=arrow(outgoing.start,outgoing.end,.56,colors,kind==='violet'?5:6);
        if(r.grazing&&r.exit)lights+=stroke({start:r.exit,end:add(r.exit,r.grazing,1.05)},colors,1.7,
          'stroke-dasharray="2 4" data-dispersion-segment="grazing-reference"');
      }
    }
    let dots='';
    if(showPaths){
      const simultaneous=q.red.hit&&q.violet.hit&&same(q.red.hit,q.violet.hit);
      for(const [r,kind] of endpoints)if(r.hit){
        const [x,y]=point(r.hit);
        dots+=mark(x,y,kind,simultaneous?(kind==='red'?8:3.5):5.5,
          'data-dispersion-hit="'+r.w+'" data-mm="'+r.at+'"');
      }
    }
    const key='<g font-size="22" font-weight="700"><path d="M38 367h34" stroke="'+C.input+'" stroke-width="3"/><path d="m64 361 8 6-8 6" fill="none" stroke="'+C.input+'" stroke-width="2"/><text x="81" y="374">入射</text>'+
      '<path d="M194 367h34" stroke="'+C.r+'" stroke-width="3"/>'+mark(211,367,'red',4)+'<text x="238" y="374">红 700 nm</text>'+
      '<path d="M393 367h34" stroke="'+C.v+'" stroke-width="3" stroke-dasharray="5 4"/>'+mark(410,367,'violet',4)+'<text x="437" y="374">紫 400 nm</text></g>';
    return '<defs><pattern id="'+prefix+'-pattern" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 22V0h22" fill="none" stroke="#e2eded"/></pattern>'+
      '<linearGradient id="'+prefix+'-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#effcfa"/><stop offset=".53" stop-color="#c0e8ec"/><stop offset="1" stop-color="#eaf9fb"/></linearGradient><clipPath id="'+prefix+'-window"><rect x="20" y="36" width="570" height="295"/></clipPath></defs>'+
      '<rect width="'+W+'" height="'+H+'" rx="13" fill="'+C.paper+'"/><rect x="12" y="12" width="586" height="332" rx="12" fill="url(#'+prefix+'-pattern)" stroke="#dce9e8"/>'+
      '<g font-family="system-ui,sans-serif" fill="'+C.ink+'">'+
      '<text x="31" y="43" font-size="24" font-weight="800">光路剖面</text>'+
      '<text x="579" y="43" font-size="23" font-weight="720" text-anchor="end">入射角 '+angle(q.p.i)+'</text>'+
      '<path d="M'+(mx-69)+' '+(point(q.prism[1])[1]+2)+'h138" stroke="#9bbec1" stroke-width="5" stroke-linecap="round"/>'+
      '<polygon points="'+triangle+'" fill="url(#'+prefix+'-glass)" stroke="#487f8b" stroke-width="2.7" data-dispersion-prism="true"/>'+
      frame+'<path d="'+path(q.zero,q.end)+'" stroke="#427786" stroke-width="9" stroke-linecap="round" data-dispersion-screen="true"/>'+
      '<path d="'+path(q.zero,q.end)+'" stroke="#f7faf2" stroke-width="4" stroke-linecap="round"/>'+
      '<circle cx="'+sx+'" cy="'+sy+'" r="4" fill="#244753" data-dispersion-zero="true"/>'+
      '<g clip-path="url(#'+prefix+'-window)" stroke-linejoin="round" stroke-linecap="round">'+background+normals+lights+dots+'<g data-dispersion-pulse-layer="true" aria-hidden="true"></g></g>'+
      '<text x="'+mx+'" y="'+(my-10)+'" text-anchor="middle" font-size="21" font-weight="750" paint-order="stroke" stroke="'+C.paper+'" stroke-width="4">60° 棱镜</text>'+
      '<text x="'+(mid[0]+14)+'" y="'+(mid[1]+4)+'" font-size="21" font-weight="750" paint-order="stroke" stroke="'+C.paper+'" stroke-width="4">屏</text>'+
      '<text x="'+(sx-12)+'" y="'+(sy+8)+'" text-anchor="end" font-size="20" paint-order="stroke" stroke="'+C.paper+'" stroke-width="4">0</text>'+
      (q.zeroDispersion&&showPaths?'<text x="35" y="329" font-size="21" font-weight="700">红、紫路径重合 · 不是少画了一条光</text>':ref&&showPaths?'<text x="35" y="329" font-size="21" font-weight="700">细点线：'+angle(ref.p.i)+' 对照</text>':'')+
      key+'</g>';
  }

  function pulseMarkup(q,pulse){
    if(!q||!pulse)return '';
    const on=(p,r)=>r.segments.some(z=>{
      const dx=z.end[0]-z.start[0],dy=z.end[1]-z.start[1];
      const d2=dx*dx+dy*dy;
      if(d2===0)return same(p,z.start);
      const t=((p[0]-z.start[0])*dx+(p[1]-z.start[1])*dy)/d2;
      return t>=-1e-7&&t<=1+1e-7&&Math.hypot(p[0]-z.start[0]-t*dx,p[1]-z.start[1]-t*dy)<1e-6;
    });
    let out='';
    const pr=pos(pulse.red),pv=pos(pulse.violet);
    const overlap=pr&&pv&&Math.hypot(pr[0]-pv[0],pr[1]-pv[1])<1e-8;
    for(const [p,r,kind] of [[pr,q.red,'red'],[pv,q.violet,'violet']])if(p&&on(p,r)){
      const [x,y]=point(p);
      out+=mark(x,y,kind,overlap?(kind==='red'?7.3:3):6.5,'data-dispersion-pulse="'+r.w+'"');
    }
    return out;
  }

  function renderDiagram(svg,{solution,reference,showPaths=true,pairOnly=false,showNormals=false,pulse=null}={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const q=parse(solution),ref=parse(reference);
    if(!q){
      diagrams.delete(svg);
      return finish(svg,{viewBox:'0 0 '+W+' '+H,aria:'没有可用光路',html:null});
    }
    const before=diagrams.get(svg);
    if(!before||before.q!==q||before.ref!==ref||before.showPaths!==showPaths||before.pairOnly!==pairOnly||before.showNormals!==showNormals){
      finish(svg,{viewBox:'0 0 '+W+' '+H,aria:'三棱镜同尺度光路。'+(showPaths?summary(q):'光路未打开。')+(showNormals?'已显示两面法线。':''),
        html:diagramMarkup(q,{showPaths,pairOnly,showNormals,reference:ref,prefix:id(svg)})});
      diagrams.set(svg,{q,ref,showPaths,pairOnly,showNormals});
    }
    const layer=svg.querySelector?.('[data-dispersion-pulse-layer]');
    if (layer) {
      const html=showPaths?pulseMarkup(q,pulse):'';
      if (layer.innerHTML!==html) layer.innerHTML=html;
    }
    return true;
  }

  function rulerMarkup(q,ref){
    if(!q)return '';
    const H=ref?145:109,W=356,aY=49,bY=85,axisY=ref?112:76;
    const len=q.length,xAt=mm=>tidy(rL+(rR-rL)*mm/len);
    let tick='';
    const step=len<=48?10:15;
    for(let v=0;v<=len;v+=step){
      const x=xAt(v);
      tick+='<path d="M'+x+' '+axisY+'v7" stroke="#597984" stroke-width="1.4"/><text x="'+x+'" y="'+(axisY+24)+'" text-anchor="middle">'+v+'</text>';
    }
    const row=(data,y,label,group)=>{
      const atRed=data.red.at,atViolet=data.violet.at;
      const got=atRed!==null&&atViolet!==null, near=got&&Math.abs(xAt(atRed)-xAt(atViolet))<11;
      let pair='';
      if(got&&data.gap>0) pair='<path d="M'+xAt(atRed)+' '+y+'H'+xAt(atViolet)+'" stroke="#56747c" stroke-width="3.8" data-mm-gap="'+data.gap+'"/>';
      for(const [r,which] of [[data.red,'red'],[data.violet,'violet']])if(r.at!==null){
        const x=xAt(r.at);
        pair+=mark(x,y,which,near?(which==='red'?7.2:3):5.8,'data-ruler-wavelength="'+r.w+'" data-ruler-group="'+group+'" data-mm="'+r.at+'"');
      }
      return '<text x="4" y="'+(y+5)+'" font-weight="700">'+label+'</text>'+
        '<path d="M'+rL+' '+y+'H'+rR+'" stroke="#bfd3d6" stroke-width="1.6"/>'+pair+
        (atRed===null&&atViolet===null?'<text x="'+(rL+6)+'" y="'+(y-7)+'" font-size="13">两端均未落屏</text>':'');
    };
    return '<rect width="'+W+'" height="'+H+'" rx="10" fill="#f5fafb"/>'+
      '<g fill="'+C.ink+'" font-family="system-ui,sans-serif" font-size="13.5"><text x="8" y="19" font-size="15" font-weight="800">屏上读数 · mm</text>'+
      '<text x="346" y="19" text-anchor="end">圆：红 　菱形：紫</text>'+
      '<path d="M'+rL+' 33V'+(axisY+7)+'" stroke="#557c85" stroke-width="1.6" data-ruler-zero="true"/>'+
      row(q,aY,'当前','current')+(ref?row(ref,bY,'对照','reference'):'')+
      '<path d="M'+rL+' '+axisY+'H'+rR+'" stroke="#557c85" stroke-width="1.5"/>'+tick+'</g>';
  }
  function renderRuler(svg,{solution,reference}={}){
    const q=parse(solution), candidate=parse(reference), ref=q&&candidate&&q.length===candidate.length?candidate:null;
    return finish(svg,{viewBox:'0 0 356 '+(ref?145:109),
      aria:q?'毫米尺。零在屏下端，随屏一起移动。当前：'+summary(q)+(ref?'对照：'+summary(ref):''):'没有可用屏上读数',
      html:q?rulerMarkup(q,ref):null});
  }

  function render(host,{solution,reference,showTheory=false}={}){
    if(!host)return false;
    const q=parse(solution), what=compare(solution,reference);
    if(!q){host.innerHTML='';return false;}
    const cell=r=>'<div style="padding:.6em;background:#f3f9fa;border:1px solid #c6dddd;border-radius:.7em"><strong>'+(r.w===700?'圆　红 700 nm':'菱形　紫 400 nm')+'</strong><br>'+esc(status(r))+
      (r.at===null?'':' · '+esc(mm(r.at)))+'<br>偏向 '+esc(angle(r.dev))+'</div>';
    let lesson='';
    if(what){
      if(what.onlyI&&what.deltaMm!==null) {
        const s=what.deltaMm===0?'间距不变':(what.deltaMm>0?'增大 ':'缩小 ')+mm(Math.abs(what.deltaMm));
        lesson='同材料、同一屏，只变入射角：'+angle(what.ref.p.i)+' → '+angle(q.p.i)+'，间距 '+mm(what.ref.gap)+' → '+mm(q.gap)+'（'+s+'）。';
      } else if(!what.commonScreen||!what.commonMaterial){
        lesson=(!what.commonMaterial?'材料变了。':'')+(!what.commonScreen?'屏位与零点位置变了。':'')+'可以分别读数，不能当作只改入射角。';
      } else if(what.sameI) lesson='两组的材料、角度与屏位相同。';
      else if(q.gap!==null&&what.ref.gap!==null) lesson='条件相同，只改入射角；至少一组的间距小于模型分辨率，不报差值。';
      else lesson='条件相同，只改入射角；至少一组缺落屏点，不比较红紫间距。';
    }
    const blur=q.zeroDispersion?'此模型的 B = 0，两端折射路径重合。':'';
    const explanation=showTheory?'屏上间距和偏向角是两种读数。全反射不产生透射屏点；颜色只用于认路径，不代表实际光强。':'';
    const html='<div style="font:inherit;line-height:1.5;color:#244753"><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55em">'+cell(q.red)+cell(q.violet)+'</div>'+
       '<p style="margin:.55em 0">屏上间距：<strong>'+esc(gapText(q))+'</strong>。偏向角差：'+esc(angleGapText(q))+'。</p>'+
       (lesson?'<p style="margin:.45em 0" data-dispersion-comparison="'+(what.onlyI?'only-angle':'not-only-angle')+'">'+esc(lesson)+'</p>':'')+
       (blur?'<p style="margin:.45em 0">'+esc(blur)+'</p>':'')+
       (explanation?'<p style="margin:.45em 0">'+esc(explanation)+'</p>':'')+'</div>';
    if(host.innerHTML!==html)host.innerHTML=html;
    return true;
  }
  return Object.freeze({parse,compare,summary,formatSmallGap,renderDiagram,renderRuler,render,diagramMarkup,rulerMarkup,pulseMarkup,
    geometry:Object.freeze({width:W,height:H,pixelsPerWorld:S,origin:[OX,OY],rulerLeft:rL,rulerRight:rR})});
});
