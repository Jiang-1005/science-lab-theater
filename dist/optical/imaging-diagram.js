/* 光具座的正侧与两个同尺正面窗。绘图不改薄透镜的像距、倍率和视窗裁切。 */
(function attach(root, make) {
  const api=make();
  if (typeof module==='object'&&module.exports)module.exports=api;
  if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root){root.ImagingDiagram=api;root.ImagingCustomDiagram=api;}
})(typeof globalThis==='object'?globalThis:this,function make(){
  'use strict';
  const NS='http://www.w3.org/2000/svg', H=302;
  const left=-21.2,right=25.3,ceiling=7.25,floor=-6.26;
  const aperture=4,screenHalf=5.5,supportHalfPx=2.45,eps=32*Number.EPSILON*screenHalf;
  // Same normalized profile as the extruded source. (0,1) is the sampled
  // point on its top stroke. A real image rotates this profile 180 degrees.
  const profile=[[-.405,0],[-.16,0],[-.16,.39],[.25,.39],[.25,.60],
    [-.16,.60],[-.16,.78],[.405,.78],[.405,1],[-.405,1]];
  const c={ink:'#153b48',muted:'#4a6772',lens:'#176477',obj:'#aa3916',scr:'#244f70',
    axis:'#6c8b94',hi:'#fbfeff',red:'#cc451d',focus:'#175948',
    parallel:'#b74412',chief:'#1764b4'};
  const infos=new WeakMap();
  let serial=0;
  const valid=Number.isFinite, round=v=>Number(v.toFixed(7));
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const n=(v,d=2)=>String(Number(v.toFixed(d))).replace('-','−');
  const straight=r=>Array.isArray(r)&&r.length===2&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(valid));
  const finiteCase=q=>q&&valid(q.f)&&q.f>0&&q.f<=9&&valid(q.h)&&q.h>0&&q.h<=4&&
    valid(q.u)&&q.u>=3&&q.u<=20&&valid(q.s)&&q.s>=2&&q.s<=24&&
    ['real','parallel','virtual'].includes(q.kind)&&typeof q.focus==='boolean'&&
    ['on-stage','beyond','virtual','parallel'].includes(q.reach)&&
    (q.kind==='parallel'?q.v===null&&q.height===null&&q.m===null&&!q.focus:
      valid(q.v)&&valid(q.height)&&valid(q.m)&&(q.kind==='real'?q.v>0&&q.height<0:q.v<0&&q.height>0&&!q.focus))&&
    Array.isArray(q.rays)&&q.rays.length===2&&q.rays.every(r=>r&&straight(r.incoming)&&straight(r.outgoing)&&
      (q.kind==='virtual'?straight(r.virtual):r.virtual===null));
  function dragDelta(svg,fromX,toX){
    const l=infos.get(svg),r=svg?.getBoundingClientRect?.();
    if(!l||!r||!valid(fromX)||!valid(toX))return null;
    const scale=Math.min(r.width/l.W,r.height/H);
    return valid(scale)&&scale>0?(toX-fromX)/(scale*l.cm):null;
  }
  // Clip in centimetres, before converting to coordinates or adding markers.
  function clip(segment,bounds=[left,right,floor,ceiling]){
    if(!straight(segment))return null;
    const [[x0,y0],[x1,y1]]=segment;
    let lo=0,hi=1;
    const [xmin,xmax,ymin,ymax]=bounds;
    for(const [a,b,min,max] of [[x0,x1,xmin,xmax],[y0,y1,ymin,ymax]]){
      const d=b-a;
      if(!d){if(a<min||a>max)return null;continue;}
      const p=(min-a)/d,q=(max-a)/d;
      lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));
      if(hi<=lo)return null;
    }
    return [lo,hi].map(t=>[x0+t*(x1-x0),y0+t*(y1-y0)]);
  }

  // Exact central cross-sections (z=0) of the existing receiving hardware
  // in imaging-stage, relative to the film's x=0. The bends of the extruded
  // receiver and foot are the original three bevel facets, not a pixel
  // width. The rounded horizontal saddle has a quadratic silhouette.
  const rect=(w,a,b)=>[[-w,a],[w,a],[w,b],[-w,b]];
  function bevelSection(x,y,w,h,r){
    const out=[];
    for(const [sx,sy,start] of [[1,-1,-.5],[1,1,0],[-1,1,.5],[-1,-1,1]])
      for(let i=0;i<=3;i++){
        const a=(start+i/6)*Math.PI;
        out.push([x+sx*(w*.5-r)+r*Math.cos(a),y+sy*(h*.5-r)+r*Math.sin(a)]);
      }
    return out;
  }
  const saddleQuadrant=[
    [.71499997,.00666155],[.71232557,.03073139],[.70229852,.05412791],
    [.68412793,.07229849],[.66073138,.08232557],[.63666153,.085]
  ];
  const saddle=[];
  for(const [sx,sy] of [[1,1],[-1,1],[-1,-1],[1,-1]])
    for(const [a,b] of sx*sy>0?saddleQuadrant:[...saddleQuadrant].reverse())
      saddle.push([sx*a,-5.885+sy*b]);
  const receiverSections=[
    {kind:'stand',id:'foot',face:bevelSection(0,-6.09,1.69,.34,.045),color:'#31596a'},
    {kind:'stand',id:'saddle',face:saddle,color:'#517686'},
    {kind:'stand',id:'lower-collar',face:rect(.52,-5.811,-5.661),color:'#7293a1'},
    {kind:'stand',id:'upper-collar',face:rect(.43,-5.662,-5.552),color:'#426575'},
    {kind:'rim',id:'backing',face:bevelSection(.172,0,.27,11.5,.058),color:'#426475'},
    {kind:'rim',id:'frame',face:bevelSection(.057,0,.103,11.34,.022),color:'#527784'},
    {kind:'rim',id:'film-bed',face:bevelSection(.045,0,.086,11.095,.021),color:'#7e9aa3'}
  ];
  function solidFirstContact(a,b,section,screenX){
    const px=a[0]-screenX,py=a[1],dx=b[0]-a[0],dy=b[1]-a[1];
    let entry=0,exit=1;
    for(let i=0;i<section.length;i++){
      const u=section[i],v=section[(i+1)%section.length],ex=v[0]-u[0],ey=v[1]-u[1];
      const inside=ex*(py-u[1])-ey*(px-u[0]),velocity=ex*dy-ey*dx;
      if(Math.abs(velocity)<1e-14){if(inside<-eps)return null;continue;}
      const t=-inside/velocity;
      if(velocity>0)entry=Math.max(entry,t);else exit=Math.min(exit,t);
      if(exit<entry-eps)return null;
    }
    return entry;
  }
  function firstReceiver(a,b,s){
    const dx=b[0]-a[0],dy=b[1]-a[1],at=(s-a[0])/dx,atY=a[1]+at*dy;
    const film=at>=0&&at<=1&&Math.abs(atY)<=screenHalf+eps;
    let hit=film?{t:at,kind:'surface'}:null;
    // The three rear attachments on either side never precede these
    // opaque sections in z=0 for the original descending sampled rays.
    for(const p of receiverSections){
      const t=solidFirstContact(a,b,p.face,s),y=t===null?0:a[1]+dy*t;
      if(t!==null&&y>=floor-eps&&(!hit||t<hit.t-eps))hit={t,kind:p.kind};
    }
    if(!hit)return null;
    return {kind:hit.kind,point:[hit.kind==='surface'?s:a[0]+dx*hit.t,
      hit.kind==='surface'?clamp(atY,-screenHalf,screenHalf):a[1]+dy*hit.t]};
  }

  function render(svg,setup={}){
    if(!svg?.ownerDocument?.createElementNS||typeof svg.replaceChildren!=='function')return;
    const q=setup.solution,ready=finiteCase(q),lit=ready&&setup.evidence===true,guide=lit&&setup.guides===true;
    const width=svg.clientWidth||850,height=svg.clientHeight||0;
    const ratio=height>0?width/height:width>=650?2.05:1.30;
    const wide=width>=630&&ratio>=1.55;
    const W=wide?clamp(Math.round(H*ratio),600,840):clamp(Math.round(H*ratio),372,520);
    const bell=right-left,cm=round(wide?Math.min(9.65,(W-49)/(bell+11)):Math.min(8.6,(W-32)/bell));
    const spread=bell*cm, face=2*screenHalf*cm;
    const x0=wide?(W-(spread+face+29))/2:(W-spread)/2,
      x1=x0+spread, cm0=round(x0-left*cm), axis=wide?154:84.5;
    const X=x=>round(cm0+x*cm), Y=y=>round(axis-y*cm);
    const rail=Y(floor)+5;
    const id=infos.get(svg)?.id||'optical-reading-'+(++serial)+'-';
    const attr=(e,attrs)=>{for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
    const el=(g,t,attrs={},s)=>{
      const e=attr(svg.ownerDocument.createElementNS(NS,t),attrs);
      if(s!==undefined)e.textContent=String(s);
      if(g)g.appendChild(e);
      return e;
    };
    const box=(g,x,y,w,h,r,fill,extra={})=>el(g,'rect',{x:round(x),y:round(y),width:round(w),height:round(h),rx:r,fill,...extra});
    const line=(g,x,y,z,v,stroke,sw=1,extra={})=>el(g,'line',{x1:round(x),y1:round(y),x2:round(z),y2:round(v),stroke,'stroke-width':sw,...extra});
    const dot=(g,x,y,r,fill,extra={})=>el(g,'circle',{cx:round(x),cy:round(y),r,fill,...extra});
    const path=(g,d,fill,extra={})=>el(g,'path',{d,fill,...extra});
    const text=(g,x,y,s,size=13,fill=c.ink,extra={})=>el(g,'text',{x:round(x),y:round(y),
      'text-anchor':'middle','font-size':size,'font-weight':660,fill,...extra},s);
    const labelHalo={stroke:'#fbfeff','stroke-width':3.35,'paint-order':'stroke fill'};
    const paint=s=>'url(#'+id+s+')';
    const board=el(null,'g',{'font-family':'Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif',
      'stroke-linejoin':'round','stroke-linecap':'round',style:'font-variant-numeric:tabular-nums;user-select:none',
      'pointer-events':'none','aria-hidden':'true'});
    attr(svg,{viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',role:'img',
      'data-cm-scale':cm,'data-origin-x':cm0,'data-axis-y':axis});
    if(!ready){
      infos.delete(svg);
      text(board,W/2,H/2,'当前数据不能绘制光具座',16);
      svg.setAttribute('aria-label','当前数据不能绘制光具座');
      svg.replaceChildren(board);return;
    }
    infos.set(svg,{id,W,cm});
    const ox=X(-q.u),sx=X(q.s),floorY=Y(floor),xL=X(left),xR=X(right);
    const screen=setup.screen;
    // A standalone diagram caller may still provide solution alone; use the
    // same numerical definition, never the broader ruler-reading flag.
    const exact=typeof screen?.exactPlane==='boolean'?screen.exactPlane:
      q.kind==='real'&&q.reach==='on-stage'&&Math.abs(q.s-q.v)<=8*Number.EPSILON*Math.max(1,Math.abs(q.s),Math.abs(q.v));
    const placement=screen?.placement??(q.kind==='real'?(exact?'at':q.s<q.v?'before':'after'):'none');
    const nearPlane=screen?.status==='near-image-plane'||(!screen&&q.kind==='real'&&!exact&&q.focus);
    const cropped=exact&&(screen?.frame?.cropped??Math.abs(q.height)>screenHalf+eps);
    const desc=()=> {
      if(q.kind==='parallel')return '出射光平行，无有限像。';
      if(q.kind==='virtual')return guide?'虚线是反向延长线，右侧光屏接不到虚像。':'右侧光屏接不到虚像。';
      if(q.reach==='beyond')return '倒立实像在导轨外，不是虚像。';
      if(nearPlane)return '光屏在读尺容差内，但不在精确像面。';
      if(!exact)return placement==='before'?'光屏位于理论实像面之前。':'光屏越过理论实像面。';
      return cropped?'光屏已对焦，但像的一部分超出十一乘十一厘米接收面。':'光屏已对准实像面。';
    };
    const spoken='光具座正侧，横纵同为厘米。焦距 '+n(q.f)+'，物距 '+n(q.u)+'，物高 '+n(q.h)+
      '，光屏距透镜 '+n(q.s)+'。下方是物体和光屏正视，同一比例。'+(lit?desc():'');
    svg.setAttribute('aria-label',spoken.replace('下方是',wide?'右侧是':'下方是'));
    const defs=el(board,'defs');
    function shade(name,colors,vertical=false){
      const node=el(defs,'linearGradient',{id:id+name,x2:vertical?'0%':'100%',y2:vertical?'100%':'0%'});
      colors.forEach((k,i)=>el(node,'stop',{offset:i/(colors.length-1),'stop-color':k}));
    }
    shade('day',['#edf7f9','#fbfeff','#eff7f8'],true);
    shade('glass',['#6bc2cf','#ddfcff','#efffff','#a8e0e9','#66b7ce']);
    shade('aluminium',['#658b98','#d6ebf0','#79a0ad']);
    shade('screen',['#fcfeff','#eff6f8','#d7e7ee'],true);
    shade('rail',['#e3eff2','#c5d9df','#edf8f9'],true);
    box(board,0,0,W,H,0,paint('day'));
    const bed=el(board,'g',{'data-layer':'bench'});
    const talc=Y(ceiling);
    box(bed,xL,talc,xR-xL,floorY-talc,4,'#f9fdfd',{stroke:'#dcebef','stroke-width':.85});
    for(let i=-20;i<=24;i++){
      if(i%5!==0&&!wide)continue;
      line(bed,X(i),talc,X(i),floorY,i%5===0?'#d6e7ea':'#e5eff3',.85);
    }
    for(const h of [-6,-4,-2,2,4,6])line(bed,xL,Y(h),xR,Y(h),'#e3eef1',.8);
    line(bed,xL,axis,xR,axis,c.axis,1.55,{'data-role':'axis'});
    path(bed,'M'+(xR-6)+' '+(axis-3)+'L'+xR+' '+axis+'L'+(xR-6)+' '+(axis+3)+'Z',c.axis);

    const ruler=el(board,'g',{'data-layer':'ruler'});
    box(ruler,xL,floorY,xR-xL,rail-floorY,2,paint('rail'),{stroke:'#8aaab3','stroke-width':.85});
    line(ruler,X(-20),rail,X(24),rail,'#66828c',1.3);
    for(let j=-40;j<=48;j++){
      if(!wide&&j%2)continue;
      const k=j/2,x=X(k),major=j%10===0||j===48;
      line(ruler,x,rail+1,x,rail+(major?9:j%2?3.1:5.8),k===0?c.focus:'#537682',major?1.55:1.05,
        {'data-tick-cm':k,'data-major':major});
      if(major){
        text(ruler,x+(j===48?4:0),rail+22,String(k).replace('-','−'),12.4,k===0?c.focus:c.muted,
          {...labelHalo,'data-ruler-label':k});
      }
    }
    text(ruler,xL+2,rail+34,'cm',10.9,c.muted,{'text-anchor':'start',...labelHalo});
    const main=el(board,'g',{'data-layer':'apparatus'});
    function support(part,x,y,accent){
      const g=el(main,'g',{'data-part':part});
      if(part!=='screen')box(g,x-supportHalfPx,y,2*supportHalfPx,Math.max(1,floorY-y),1.4,
        paint('aluminium'),{stroke:'#71939e','stroke-width':.75});
      box(g,x-11,floorY-2,22,5.4,2.2,'#527581');
      path(g,'M'+(x-4.4)+' '+(floorY-.3)+'h8.8l-4.4 6.9Z',accent,{stroke:'#f6feff','stroke-width':.86});
      return g;
    }
    const obj=support('object',ox,axis,c.obj);
    const len=support('lens',cm0,Y(-aperture),c.lens);
    const scr=support('screen',sx,Y(-screenHalf),c.scr);
    const ly=Y(aperture),lb=Y(-aperture);
    path(len,'M'+X(0)+' '+ly+'Q'+X(-1.55)+' '+axis+' '+X(0)+' '+lb+
      'Q'+X(1.55)+' '+axis+' '+X(0)+' '+ly+'Z',paint('glass'),{stroke:'#17899d','stroke-width':1.65});
    path(len,'M'+X(-.10)+' '+Y(3.25)+'Q'+X(-1.13)+' '+axis+' '+X(-.10)+' '+Y(-3.25),
      'none',{stroke:'#fff','stroke-width':1.8});
    line(len,cm0,ly+1,cm0,lb-1,'#237385',.85,{'stroke-dasharray':'2 3'});
    const top=Y(screenHalf),bottom=Y(-screenHalf);
    for(const p of receiverSections){
      const shape=p.face.map(([x,y],i)=>(i?'L':'M')+X(q.s+x)+' '+Y(y)).join('');
      path(scr,shape+'Z',p.color,{'data-receiver-section':p.id});
    }
    box(scr,sx,top,.065*cm,2*screenHalf*cm,0,paint('aluminium'),{'data-screen-edge':'true'});
    line(scr,sx,top,sx,bottom,'#285f7f',1.7);

    // Real/virtual image arrows belong to their true x planes; a full F
    // is only shown in the front-facing comparison windows, never stretched
    // along the optical axis. The bars are sample-height markers, not lamps.
    function heightArrow(g,x,level,kind){
      const foot=axis,tip=Y(clamp(level,floor,ceiling)),dir=Math.sign(level);
      const style=kind==='virtual'?'#924c32':kind==='theoretical'?c.focus:c.obj;
      const extra=kind==='virtual'||kind==='theoretical'?{'stroke-dasharray':'4 3'}:{};
      const sub=el(g,'g',{'data-height-marker':kind,'data-height-cm':level,
        ...(kind==='virtual'?{'data-image':'virtual'}:{})});
      line(sub,x,foot,x,tip,style,kind==='object'?2.4:1.7,extra);
      // An off-frame true tip must not produce a fake end marker at the clip.
      if(level<floor||level>ceiling)return;
      const w=Math.min(4.4,Math.abs(foot-tip)*.26),depth=Math.min(7.2,Math.abs(foot-tip)*.47);
      path(sub,'M'+x+' '+tip+'L'+(x-w)+' '+(tip+dir*depth)+'H'+(x+w)+'Z',
        kind==='virtual'?'#fff6ef':style,{stroke:style,'stroke-width':kind==='virtual'?.85:.45});
    }
    heightArrow(obj,ox,q.h,'object');
    const hits=[];
    if(lit){
      const beam=el(board,'g',{'data-layer':'rays'});
      function draw(segment,key,phase,stop=null){
        const ends=clip(segment);if(!ends)return;
        const [[a,b],[d,e]]=ends;
        const x=X(a),y=Y(b),xx=X(d),yy=Y(e),dx=xx-x,dy=yy-y;
        const ink=key==='parallel'?c.parallel:c.chief;
        const rev=phase==='reverse';
        if(!rev)line(beam,x,y,xx,yy,'#fff',wide?4.5:3.65,{opacity:.88});
        line(beam,x,y,xx,yy,ink,rev?1.35:wide?2.15:1.8,{'data-ray':rev?'virtual':'propagating','data-ray-phase':phase,
          'data-ray-id':key,...(stop?{'data-ray-stop':stop}:{}),...(rev?{'stroke-dasharray':'5 4',opacity:.84}:{})});
        if(rev||Math.hypot(dx,dy)<14)return;
        const aSize=clamp(Math.hypot(dx,dy)/60,.51,1),tan=round(Math.atan2(dy,dx)*180/Math.PI);
        path(beam,'M5.8 0L-5.4 -3.5L-3.3 0L-5.4 3.5Z',ink,{
          transform:'translate('+round(x+dx*.58)+' '+round(y+dy*.58)+') rotate('+tan+') scale('+round(aSize)+')'});
      }
      for(const r of q.rays){
        const key=r.id==='parallel'?'parallel':'chief';
        if(guide&&q.kind==='virtual')draw(r.virtual,key,'reverse');
        draw(r.incoming,key,'incoming');
        const [a,b]=r.outgoing,contact=firstReceiver(a,b,q.s);
        draw(contact?[a,contact.point]:r.outgoing,key,'outgoing',contact?.kind);
        if(contact?.kind==='surface')hits.push({y:contact.point[1],ink:c[key],key});
      }
      if(guide&&q.kind==='real'&&q.reach==='on-stage'&&!exact&&placement==='after')
        heightArrow(beam,X(q.v),q.height,'theoretical');
      if(guide&&q.kind==='virtual'&&q.v>=left&&q.v<0)
        heightArrow(beam,X(q.v),q.height,'virtual');
      // These are two sample intersections, not screen illuminance. No
      // rim hit is drawn as a bright spot or as an invented sharp outline.
      if(hits.length){
        const cut=el(defs,'clipPath',{id:id+'screen-height',clipPathUnits:'userSpaceOnUse'});
        box(cut,0,top,W,bottom-top,0,'#fff');
        const marks=el(beam,'g',{'clip-path':paint('screen-height')});
        if(exact&&hits.length===q.rays.length){
          const mean=(hits[0].y+hits[1].y)/2;
          dot(marks,sx,Y(mean),2.5,'#16806a',{stroke:'#fff','stroke-width':1,'data-screen-hit':'focus'});
        }else for(const hit of hits)
          dot(marks,sx,Y(hit.y),2.6,hit.ink,{stroke:'#fff','stroke-width':.95,'data-screen-hit':hit.key});
      }
    }
    const labels=el(board,'g',{'data-layer':'labels'});
    dot(labels,cm0,axis,2.8,'#fff',{stroke:c.lens,'stroke-width':1.45});
    text(labels,cm0+1,axis+15,'O',12.4,c.lens,labelHalo);
    if(guide){
      for(const [idp,k,s] of [['2F',-2*q.f,'2F'],['F',-q.f,'F'],['Fprime',q.f,'F′'],['2Fprime',2*q.f,'2F′']]){
        const x=X(k);
        dot(labels,x,axis,2.7,'#206e58',{stroke:'#fcffff','stroke-width':.9,'data-foci':idp,'data-position-cm':k});
        text(labels,x,axis+(k<0?16:-9),s,12.85,c.focus,labelHalo);
      }
    }
    const labelY=Math.min(wide?48:23,talc-8);
    const objectLabel=xL+40,screenLabel=xR-41, lensLabel=cm0;
    for(const [tag,x,b,y,name,color] of [['object',ox,objectLabel,Y(q.h),'发光物体',c.obj],
      ['lens',cm0,lensLabel,ly,'凸透镜',c.lens],['screen',sx,screenLabel,top,'光屏',c.scr]]){
      const g=el(labels,'g',{'data-part':tag});
      box(g,b-34,labelY-14,68,18,7,'#fbfeff',{stroke:'#d5e7ec','stroke-width':.75});
      text(g,b,labelY,name,wide?14.25:13.45,color);
      const land=Math.max(labelY+5,y-3);
      path(g,'M'+b+' '+(labelY+5)+'L'+x+' '+Math.min(land,labelY+18)+'V'+land,'none',
        {stroke:color,'stroke-width':1.1,opacity:.57});
    }
    if(lit){
      const compactCaption=q.kind==='parallel'?'平行出射 · 无有限像':q.kind==='virtual'
        ?guide?(q.v>=left&&q.height<=ceiling?'虚线交点 · 虚像':'反向延长 · 虚像在图外'):'光屏接不到虚像'
        :q.reach==='beyond'?'倒立实像 · 在导轨外':cropped?'已对焦 · 像超出屏面':exact?'光屏已对焦':
          nearPlane?'接近像面 · 未精确对准':placement==='before'?'光屏在像面前':'光屏越过像面';
      text(labels,wide?(xL+xR)/2:W/2,wide?rail+47:H-7,compactCaption,wide?13.25:12.1,
        q.reach==='beyond'||cropped?'#814b14':c.ink,{'data-image-status':q.reach,
          'data-screen-status':screen?.status??(exact?(cropped?'focused-cropped':'focused-whole'):nearPlane?'near-image-plane':q.reach==='on-stage'?'out-of-focus':q.reach)});
    }

    // The right/bottom inserts use the exact same cm scale as the side rail.
    // In the receiving plane horizontal z is perpendicular to the optical
    // axis. Clipping the polygon, rather than re-scaling its height, preserves
    // the observable cropped outline and both inversions.
    const pc1=wide?xR+21+face/2:W*.275, pc2=wide?pc1:W*.725;
    const py1=wide?29:190, py2=wide?py1+face+29:py1;
    const cuts=el(defs,'clipPath',{id:id+'screen-face',clipPathUnits:'userSpaceOnUse','data-role':'screen-clip'});
    box(cuts,pc2-face/2,py2,face,face,0,'#fff',{'data-span-cm':11});
    function front(x,y,which,title){
      const a=el(board,'g',{'data-front':which});
      const px=x-face/2;
      text(a,x,y-9,title,wide?13:12.2,c.ink,{'data-front-title':which});
      box(a,px-2.25,y-2.25,face+4.5,face+4.5,5.2,which==='screen'?'#82a1af':'#d8c1af',{stroke:'#527884','stroke-width':.8});
      box(a,px,y,face,face,1.3,paint(which==='screen'?'screen':'day'),{stroke:'#a8c2cd','stroke-width':.7});
      const mid=y+face/2;
      const tickColor='#6b8996';
      for(const d of [-5,0,5]){
        line(a,px,y+face/2+d*cm,px+3.0,y+face/2+d*cm,tickColor,.8);
        line(a,px+face-3,y+face/2+d*cm,px+face,y+face/2+d*cm,tickColor,.8);
      }
      line(a,px+3,mid,px+face-3,mid,'#9aaeb9',.75,{'stroke-dasharray':'3 3'});
      return {a,mid};
    }
    function F(parent,cx,cy,h,which){
      const sy=h<0?1:-1,sz=h<0?-1:1,s=Math.abs(h)*cm;
      const d=profile.map(([z,y],i)=>(i?'L':'M')+round(z*s)+' '+round(y*s)).join('')+'Z';
      const t=el(parent,'g',{'data-image':which,'data-height-cm':h,
        transform:'translate('+round(cx)+' '+round(cy)+') scale('+sz+' '+sy+')'});
      path(t,d,c.red,{'data-role':'f-profile','data-width-cm':round(.81*Math.abs(h))});
    }
    const objFace=front(pc1,py1,'object','物体正面');
    F(objFace.a,pc1,objFace.mid,q.h,'object');
    const screenFace=front(pc2,py2,'screen','屏面 11 × 11 cm');
    if(lit&&(exact||hits.length)){
      const cut=el(screenFace.a,'g',{'clip-path':paint('screen-face'),...(exact?{'data-cropped':cropped}:{})});
      if(exact)F(cut,pc2,screenFace.mid,q.height,'real');
      else for(const hit of hits)dot(cut,pc2,screenFace.mid-hit.y*cm,2,hit.ink,{'data-role':'sample-hit'});
    }
    if(!wide&&!lit&&py1+face+17<H){
      text(objFace.a,pc1,py1+face+15,'物高 '+n(q.h)+' cm',11.4,c.muted);
      text(screenFace.a,pc2,py2+face+15,lit&&!exact&&hits.length?'点是光线样本':'与光具座同尺',11.4,c.muted);
    }

    // Labels are explicit, separate pick zones even if u=3 and s=2.
    // Geometry zone extensions stop at their midpoint to avoid stealing taps.
    const split=(ox+sx)/2;
    for(const [tag,x,b,y] of [['object',ox,objectLabel,Y(q.h)],['screen',sx,screenLabel,top]]){
      const g=el(board,'g',{'data-part':tag});
      const start=tag==='object'?x-27:Math.max(x-27,split);
      const end=tag==='object'?Math.min(x+27,split):x+27;
      box(g,start,y-4,Math.max(1,end-start),Math.max(15,rail-y+19),4,'none',
        {'pointer-events':'all',cursor:'ew-resize','data-drag-zone':'apparatus'});
      box(g,b-29,Math.max(0,labelY-23),58,56,4,'none',
        {'pointer-events':'all',cursor:'ew-resize','data-drag-zone':'label'});
    }
    svg.replaceChildren(board);
  }
  return Object.freeze({render,dragDelta});
});
