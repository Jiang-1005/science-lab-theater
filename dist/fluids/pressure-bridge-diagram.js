/* A common-scale section, not a third 3D experiment. Depths and force
 * magnitudes are Core values, never reconstructed from the artwork. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PressureBridgeDiagram=api;
})(globalThis,function build(){
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  const placements={wide:{w:840,h:507,cm:15.8,c:[247,617],depth0:104,title:38,details:70,tagGap:23,tank:18,fa:9.4,limit:85},
    compact:{w:428,h:342,cm:8.83,c:[125,322],depth0:85,title:28,details:58,tagGap:17,tank:17.5,fa:5.2,limit:53}};
  const fonts='system-ui, -apple-system, BlinkMacSystemFont, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const ink='#28444a',muted='#506e6b',teal='#236a77',tealFill='#247283',waterline='#247f8a',ochre='#aa5136',netInk='#7047a0';
  const memory=new WeakMap();let serial=0;
  const safe=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const attr=(key,value)=>` ${key}="${safe(value)}"`;
  const n=x=>Number(x.toFixed(9));
  const finite=x=>typeof x==='number'&&Number.isFinite(x);
  const formatted=(v,p=4)=>Number.isFinite(v)?String(Number(v.toPrecision(p))):'—';
  // The admitted model reaches millinewtons. Preserve actual differing
  // values (e.g. 0.0012 vs 0.0024 N), rather than two identical thresholds.
  const displayForce=v=>formatted(v,4);
  // Four significant digits are ordinarily enough. For a true positive
  // displacement the two printed labels can accidentally be identical,
  // although both depths and both force magnitudes increased. Spend up to
  // two additional significant digits only in that case. If the graph's
  // label budget (or Number projection) still cannot separate the values,
  // mark the new readout approximate; do not invent a visible displacement.
  function pairedLabel(before,after,moved){
    const first=formatted(before),last=formatted(after);
    if(!moved||first!==last)return {before:first,after:last,unresolved:false};
    for(let p=5;p<=6;p++){
      const a=formatted(before,p),b=formatted(after,p);
      if(a!==b)return {before:(Number(a)===before?'':'≈')+a,
        after:(Number(b)===after?'':'≈')+b,unresolved:false};
    }
    return {before:(Number(first)===before?'':'≈')+first,after:'≈'+last,unresolved:true};
  }
  function t(x,y,value,o={}){
    return `<text x="${n(x)}" y="${n(y)}" fill="${o.color||ink}" font-size="${o.size||16}" font-weight="${o.weight||600}" text-anchor="${o.anchor||'middle'}"${o.attrs||''}>${safe(value)}</text>`;
  }
  function layout(host,o){
    if(typeof o.compact==='boolean')return o.compact?placements.compact:placements.wide;
    const w=host.clientWidth||host.parentElement?.clientWidth;
    return finite(w)&&w>0&&w<590?placements.compact:placements.wide;
  }
  function valid(s){
    const z=s?.tankDepth,mm=s?.params;
    if(!s?.ok||!finite(z)||z<=0||!finite(mm?.area)||mm.area<=0)return false;
    return [s.before,s.after].every(o=>o&&[o.topDepth,o.bottomDepth,o.topForceN,o.bottomForceN].every(finite)&&o.topDepth>=0&&
      o.bottomDepth>=o.topDepth&&o.bottomDepth<=z&&o.topForceN>=0&&o.bottomForceN>=0);
  }
  function solveScale(q,a){
    const H=q.tankDepth,forces=[q.before,q.after];
    const max=Math.max(...forces.flatMap(x=>[x.bottomForceN,x.topForceN]));
    if(!max)return a.fa;
    // The arrow is a vector glyph whose tail is the application point, not
    // a path in the liquid. A shallow sample may use the clear 6/9-unit
    // annotation gutter above the datum without touching headings.
    const vectorGutter=a===placements.compact?6:9;
    const room=forces.flatMap(x=>[x.topForceN>0?(.87*(H-x.topDepth)*a.cm)/x.topForceN:Infinity,
      x.bottomForceN>0?(.90*x.bottomDepth*a.cm+vectorGutter)/x.bottomForceN:Infinity]);
    // Tiny models still get visible arrows by changing the shared scale,
    // not by imposing a false minimum length on individual arrows.
    const low=a===placements.compact?25:44;
    return Math.min(Math.max(a.fa,low/max),a.limit/max,...room);
  }
  function referenceTally(max,scale,compact){
    if(!max||!scale)return 1;
    const target=(compact?13:20)/scale,n0=Math.floor(Math.log10(target));
    const nice=[n0-1,n0,n0+1].flatMap(log=>[1,2,5].map(x=>x*10**log)).filter(x=>x<=max);
    return nice.length?nice.sort((x,y)=>Math.abs(x-target)-Math.abs(y-target))[0]:max;
  }
  function forceArrow(key,origin,cx,factor,p,compact,halfLane){
    const magnitude=key==='top'?p.topForceN:p.bottomForceN;
    const direction=key==='top'?1:-1,length=magnitude*factor,tip=origin+direction*length,color=key==='top'?ochre:tealFill;
    // Keep opposing arrowheads in separate lanes on even the narrowest block.
    // The application points, force scale and vector lengths stay unchanged.
    const head=Math.min(compact?8.3:11.5,length*.31),rx=Math.min(compact?5.0:6.3,length*.45,halfLane),shaft=Math.min(compact?1.7:2.45,length*.19,rx*.45),seek=tip-head*direction;
    const vertices=[[-shaft,origin],[shaft,origin],[shaft,seek],[rx,seek],[0,tip],[-rx,seek],[-shaft,seek]];
    const asPoints=v=>v.map(([x,y])=>`${n(cx+x)},${n(y)}`).join(' ');
    let segment='';
    if(key==='bottom'&&finite(p.buoyantForceN)&&p.buoyantForceN>0&&p.buoyantForceN<=magnitude){
      // Crop the existing polynomial arrow silhouette rather than add a
      // separate arrow. The coloured terminal length is the true net force.
      const len=p.buoyantForceN*factor,cut=tip+len,poly=[];
      for(let i=0;i<vertices.length;i++){
        const a=vertices[i],b=vertices[(i+1)%vertices.length],inside=a[1]<=cut,next=b[1]<=cut;
        if(inside)poly.push(a);
        if(inside!==next)poly.push([a[0]+(b[0]-a[0])*(cut-a[1])/(b[1]-a[1]),cut]);
      }
      if(poly.length>=3)segment=`<polygon data-net-force-n="${p.buoyantForceN}" data-net-length="${n(len)}" points="${asPoints(poly)}" fill="${netInk}"/>`;
    }
    return `<g data-force="${key}" data-force-n="${magnitude}" data-start-y="${n(origin)}" data-tip-y="${n(tip)}" data-px-per-n="${factor}" aria-hidden="true"><polygon points="${asPoints(vertices)}" fill="${color}"/>${segment}</g>`;
  }
  function chamber(C,i,read,q,a,id,revealed,k,compact,labels){
    const side=i===0?'before':'after',name=i===0?'下移前':'下移后',w=a.tank*a.cm,
      X=C-w*.5,R=C+w*.5,D=a.depth0,Y0=D+q.tankDepth*a.cm;
    const yt=D+read.topDepth*a.cm,yb=D+read.bottomDepth*a.cm;
    const size=Math.sqrt(q.params.area)*a.cm,xb=C-size*.5,xe=C+size*.5,H=yb-yt;
    const tagX=R+(compact?12:20), minY=D+(compact?19:23),maxY=Y0-(compact?6:8),
      M=Math.max(minY+a.tagGap*.5,Math.min(maxY-a.tagGap*.5,(yt+yb)*.50)),
      spread=Math.max(a.tagGap*.5,Math.min((yb-yt)*.50,M-minY,maxY-M));
    const tagTop=Math.min(yt,M-spread),tagBot=Math.max(yb,M+spread);
    const lineX=R-(compact?4:7),font=compact?14:19;
    let s=`<g data-tank="${side}" data-top-depth="${read.topDepth}" data-bottom-depth="${read.bottomDepth}" data-common-depth-scale="${a.cm}">`;
    s+=t(C,a.title,name,{size:compact?25:31,weight:760});
    const topText=labels.topDepth[side],bottomText=labels.bottomDepth[side];
    const detailStyle={size:compact?15.9:19,color:muted,weight:650};
    // An alias can require more digits than the original single-line slot
    // accommodates. Keep the same readable font and split only that existing
    // depth caption inside the header, rather than clip or shrink a value.
    if(compact&&topText.length+bottomText.length>10&&
      (topText!==formatted(read.topDepth)||bottomText!==formatted(read.bottomDepth))){
      s+=t(C,a.details-9,`顶 ${topText} cm`,{...detailStyle,attrs:attr('data-depth-caption','top')});
      s+=t(C,a.details+8,`底 ${bottomText} cm`,{...detailStyle,attrs:attr('data-depth-caption','bottom')});
    }else s+=t(C,a.details,`顶 ${topText}   ·   底 ${bottomText} cm`,detailStyle);
    const bg=`M${n(X)} ${D-12}V${n(Y0-5)}Q${n(X)} ${n(Y0)} ${n(X+5)} ${n(Y0)}H${n(R-5)}Q${n(R)} ${n(Y0)} ${n(R)} ${n(Y0-5)}V${D-12}`;
    const outer=`M${n(X-2.75)} ${D-12}V${n(Y0-5)}Q${n(X-2.75)} ${n(Y0+2.75)} ${n(X+5)} ${n(Y0+2.75)}H${n(R-5)}Q${n(R+2.75)} ${n(Y0+2.75)} ${n(R+2.75)} ${n(Y0-5)}V${D-12}`;
    s+=`<path d="${bg}Z" fill="#fcfdf6"/><rect data-water="${side}" x="${n(X)}" y="${D}" width="${n(w)}" height="${n(Y0-D)}" fill="url(#${id}-water)"/>`;
    s+=`<path d="${outer}" fill="none" stroke="#b7ceca" stroke-width="4.4" stroke-linecap="round"/>
      <path d="${bg}" fill="none" stroke="#74a4a5" stroke-width="1.6" stroke-linecap="round"/>
      <line x1="${n(X)}" x2="${n(R)}" y1="${D}" y2="${D}" stroke="#288090" stroke-width="1.9"/>
      <line data-tank-floor="${side}" x1="${n(X)}" x2="${n(R)}" y1="${n(Y0)}" y2="${n(Y0)}" stroke="#5e8d94" stroke-width="1.55"/>`;
    for(let level=2;level<q.tankDepth;level+=2){
      const y=n(D+level*a.cm);
      s+=`<line x1="${n(X+1)}" x2="${n(X+(compact?6:12))}" y1="${y}" y2="${y}" stroke="#4e949b" stroke-width="1" opacity=".55"/>`;
    }
    s+=`<rect data-block="${side}" data-area-cm2="${q.params.area}" x="${n(xb)}" y="${n(yt)}" width="${n(size)}" height="${n(H)}" fill="url(#${id}-body)" stroke="${teal}" stroke-width="${compact?1.35:1.65}"/>
      <line data-surface="top" x1="${n(xb)}" x2="${n(xe)}" y1="${n(yt)}" y2="${n(yt)}" stroke="#344f56" stroke-width="2.08"/>
      <line data-surface="bottom" x1="${n(xb)}" x2="${n(xe)}" y1="${n(yb)}" y2="${n(yb)}" stroke="#344f56" stroke-width="2.08"/>`;
    // Leader endpoints stay at the actual top/bottom surfaces; only labels
    // may fan out to clear each other on a half-centimetre-thick block.
    for(const [d,label,real,tag] of [['top','顶',yt,tagTop],['bottom','底',yb,tagBot]]){
      const circle=d==='top'?`<circle cx="${n(lineX)}" cy="${n(real)}" r="2.2" fill="#35686e"/>`:
        `<rect x="${n(lineX-2.05)}" y="${n(real-2.05)}" width="4.1" height="4.1" fill="#35686e"/>`;
      s+=`<path data-depth-tick="${d}" data-surface-y="${n(real)}" d="M${n(xe)} ${n(real)}H${n(lineX-1.5)}L${n(tagX-4)} ${n(tag)}" stroke="#548486" stroke-width="1.05" fill="none" stroke-linejoin="round"/>${circle}`;
      s+=t(tagX,tag+(compact?4.8:6.3),label,{size:font,color:'#315c62',weight:750,attrs:attr('data-face-tag',d)});
    }
    if(revealed){
      const halfLane=size*.18-(compact?.75:1);
      s+=forceArrow('top',yt,C-size*.18,k,read,compact,halfLane)+forceArrow('bottom',yb,C+size*.18,k,read,compact,halfLane);
      const lower=Y0+(compact?37:41);
      s+=t(C,lower,`顶 ↓ ${labels.topForceN[side]} N`,{size:compact?15.2:19,color:ochre,weight:730,attrs:attr('data-vector-caption','top')});
      s+=t(C,lower+(compact?22:27),`底 ↑ ${labels.bottomForceN[side]} N`,{size:compact?15.2:19,color:tealFill,weight:730,attrs:attr('data-vector-caption','bottom')});
    }
    return s+'</g>';
  }
  function diagram(o,a,prefix){
    const q=o.solution,shown=o.revealed===true,small=a===placements.compact;
    const fill='#f8fbf3',Y=a.depth0;
    if(!valid(q))return {description:'尚无可绘制的有效模型参数',data:'',html:
      `<rect x="1" y="1" width="${a.w-2}" height="${a.h-2}" rx="16" fill="${fill}" stroke="#d9e7de"/>`+t(a.w*.5,a.h*.5,'参数未应用',{size:small?19:23,color:muted})};
    const F=Y+q.tankDepth*a.cm,scale=shown?solveScale(q,a):0,distanceMarkX=a.c[0]-a.tank*a.cm*.5-13,
      minX=a.c[0]-a.tank*a.cm*.5,maxX=a.c[1]+a.tank*a.cm*.5;
    const moved=q.params.lowering>0;
    const labels=Object.fromEntries(['topDepth','bottomDepth','topForceN','bottomForceN'].map(k=>
      [k,pairedLabel(q.before[k],q.after[k],moved)]));
    const unresolved=labels.topDepth.unresolved||labels.bottomDepth.unresolved||
      (shown&&(labels.topForceN.unresolved||labels.bottomForceN.unresolved));
    const description=`同一液面以下的深度。下移前顶 ${labels.topDepth.before}、底 ${labels.bottomDepth.before} 厘米。下移后顶 ${labels.topDepth.after}、底 ${labels.bottomDepth.after} 厘米。`+
      (unresolved?'实际下移量非零；标示约值不代表两个条件相等，图示有有限精度。':'')+
      (shown?`顶面压力向下、底面压力向上；底面整根箭表示底面压力，紫色末段表示净向上力。箭长表示力的大小，不是移动路径。前后浮力分别是 ${displayForce(q.before.buoyantForceN)} 和 ${displayForce(q.after.buoyantForceN)} 牛。`:'还没有揭晓压力箭头。');
    let html=`<defs><linearGradient id="${prefix}-water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#dff4ee"/><stop offset="1" stop-color="#bbdfdc"/></linearGradient>
      <linearGradient id="${prefix}-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fcf4da"/><stop offset=".68" stop-color="#f1e7ca"/><stop offset="1" stop-color="#dfd7bd"/></linearGradient></defs>
      <rect x="1" y="1" width="${a.w-2}" height="${a.h-2}" rx="${small?12:17}" fill="${fill}" stroke="#d9e7de"/>`;
    html+=`<line data-water-datum="y" x1="${n(minX)}" x2="${n(maxX)}" y1="${Y}" y2="${Y}" stroke="#5b9e9c" stroke-width="1.35" stroke-dasharray="4 4"/>
      <line data-shared-depth-ruler="cm" x1="${n(distanceMarkX)}" x2="${n(distanceMarkX)}" y1="${Y}" y2="${n(F)}" stroke="#70918e" stroke-width="1.35"/>`;
    for(let i=0;i<=q.tankDepth;i+=(small?3:2)){
      const y=n(Y+i*a.cm),w=small?5:7;
      html+=`<line data-depth-cm="${i}" x1="${n(distanceMarkX-w)}" x2="${n(distanceMarkX)}" y1="${y}" y2="${y}" stroke="#70918e" stroke-width="1.21"/>`;
      html+=t(distanceMarkX-w-3,y+(small?4:5),i,{size:small?11.9:14.3,color:'#46635f',anchor:'end',weight:650});
    }
    html+=t(distanceMarkX-6,Y-12,'cm',{size:small?11.6:14,color:'#46635f',weight:670});
    html+=chamber(a.c[0],0,q.before,q,a,prefix,shown,scale,small,labels)+chamber(a.c[1],1,q.after,q,a,prefix,shown,scale,small,labels);
    html+=t((a.c[0]+a.c[1])*.5,Y-9,'同一液面',{size:small?10.9:14.1,color:waterline,weight:680});
    if(shown){
      const max=Math.max(q.before.bottomForceN,q.after.bottomForceN),ref=referenceTally(max,scale,small),
        L=ref*scale,x=small?21:50,y=a.h-(small?15:17);
      html+=`<line data-force-scale-n="${ref}" data-px-per-n="${scale}" x1="${x}" x2="${n(x+L)}" y1="${y-5}" y2="${y-5}" stroke="${tealFill}" stroke-width="2.5"/>`;
      for(const tick of [x,x+L])html+=`<line x1="${n(tick)}" x2="${n(tick)}" y1="${y-8}" y2="${y-2}" stroke="${tealFill}" stroke-width="1.35"/>`;
      html+=t(x+Math.max(L+7,17),y,`${formatted(ref)} N`,{size:small?13:17,color:teal,anchor:'start'});
      html+=t(a.w*.78,y,'同尺 · 紫段＝净向上力',{size:small?13:16,color:muted});
    }else{
      html+=t(a.w*.5,F+(small?49:46),'按同一液面和深度刻度比较',{size:small?17:23,color:'#315e62'});
      html+=t(a.w*.5,F+(small?72:73),'方形顶、底面积相同',{size:small?14.5:17,color:muted});
    }
    return{description,html,data:attr('data-force-revealed',shown?'true':'false')+attr('data-cm-scale',a.cm)+attr('data-depth-zero',Y)+
      (shown?attr('data-px-per-n',scale):'')};
  }
  function render(host,o={}){
    if(!host||typeof host!=='object')return null;
    const a=layout(host,o),svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS;
    let id=memory.get(host);if(!id){id='hydrobridge-'+(++serial);memory.set(host,id);}
    const q=diagram(o,a,id),common=attr('role','img')+attr('aria-label',q.description)+attr('viewBox',`0 0 ${a.w} ${a.h}`)+
      attr('preserveAspectRatio','xMidYMid meet')+attr('font-family',fonts)+q.data;
    if(svg){
      for(const [k,v] of Object.entries({role:'img','aria-label':q.description,viewBox:`0 0 ${a.w} ${a.h}`,
        preserveAspectRatio:'xMidYMid meet','font-family':fonts,'data-cm-scale':a.cm,'data-depth-zero':a.depth0,
        'data-force-revealed':valid(o.solution)&&o.revealed===true?'true':'false'}))host.setAttribute?.(k,v);
      if(valid(o.solution)&&o.revealed===true)host.setAttribute?.('data-px-per-n',solveScale(o.solution,a));else host.removeAttribute?.('data-px-per-n');
      host.innerHTML=q.html;
    }else host.innerHTML=`<svg xmlns="${NS}"${common}>${q.html}</svg>`;
    return a===placements.compact?'compact':'wide';
  }
  return Object.freeze({render});
});
