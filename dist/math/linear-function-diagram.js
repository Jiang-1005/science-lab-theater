/* A square-scale Cartesian drawing. Intersections/clips and readings come
 * from LinearFunctionCore; the artwork maps those coordinates without
 * snapping an off-window observation to a border or re-solving a slope. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LinearFunctionDiagram=api;
})(globalThis,function build(root){
  'use strict';
  const NS='http://www.w3.org/2000/svg',FONTS='system-ui, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const bounds=Object.freeze({xMin:-6,xMax:6,yMin:-6,yMax:6});
  const format={wide:{w:744,h:625,x:121,y:58,s:500,font:15,step:1},compact:{w:424,h:432,x:47,y:49,s:338,font:15,step:2}};
  const narrowDx='图上横向差太小，Δx 仍非零',narrowDy='图上纵向差太小，Δy 仍非零';
  function pointResolution(note,scaleX,scaleY){
    const smallX=note.dx*scaleX<1,smallY=!note.horizontal&&note.dy*scaleY<1;
    return {caption:smallX&&smallY?'图上两点难分，Δx、Δy 都非零':smallX?
      (note.horizontal?'水平常函数；图上 Δx 难分':narrowDx):smallY?narrowDy:note.ordinary,
      helper:!note.horizontal&&!smallX&&!smallY};
  }
  const palette={ink:'#294f55',muted:'#527375',hair:'#e7eee5',major:'#d0e1d9',steel:'#7e9c93',
    current:'#1e7480',reference:'#a85f39',solution:'#286f82',vertical:'#8d566c',dotA:'#276f81',dotB:'#a75f3a'};
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const attr=(k,v)=>` ${k}="${safe(v)}"`,n=x=>Number(x.toFixed(10));
  const numerical=x=>typeof x==='number'?x:Number.isFinite(x?.value)?x.value:NaN;
  const display=x=>x?.exact??(Number.isFinite(numerical(x))?String(numerical(x)):'—');
  const readable=x=>typeof x==='string'?x:x?.decimal??x?.exact??numerical(x);
  // Only shorten the footer. The plot, accessible description and evidence
  // keep their source coordinates. Use decimal digits, not the plotting double:
  // rounding 5.999… to 6 would move the annotation onto the window boundary.
  function axisCaption(x,compact){
    const text=String(display(x));
    if(text.length<=(compact?32:50))return 'x = '+text;
    const m=/^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
    if(!m)return 'x = '+text;
    const digits=m[2]+(m[3]??''),first=digits.search(/[1-9]/);
    if(first<0)return 'x = 0';
    const exponent=m[2].length-first-1,significant=digits.slice(first),head=significant.slice(0,6);
    const value=(m[1]?'−':'')+head[0]+(head.length>1?'.'+head.slice(1):'');
    const superscript=c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)];
    const scale=exponent?'×10'+[...String(exponent)].map(superscript).join(''):'';
    return 'x '+(significant.length>6?'≈':'=')+' '+value+scale;
  }
  const uid=new WeakMap(),originCandidates=new WeakMap(),pointInkCache=new Map();let next=0;
  // Measure only the two existing uppercase point letters, in the same
  // font as the SVG. No solution is consulted until it has been revealed.
  // A missing canvas or uncertain font measurement leaves the old layout.
  function pointInk(letter,size){
    const rawRatio=Number(root.devicePixelRatio),ratio=Number.isFinite(rawRatio)&&rawRatio>0?rawRatio:1,scale=Math.min(6,Math.max(3,Math.ceil(ratio*3)));
    const font='790 '+size+'px '+FONTS,key=[font,letter,ratio].join('|');
    if(pointInkCache.has(key))return pointInkCache.get(key);
    let result=null;
    try{
      const side=Math.ceil(size*3*scale),x=side/(2*scale),y=side*2/(3*scale),canvas=root.document?.createElement?.('canvas');
      if(canvas){
        canvas.width=canvas.height=side;const c=canvas.getContext?.('2d',{willReadFrequently:true});
        if(c){
          c.setTransform(scale,0,0,scale,0,0);c.font=font;
          c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle='#000';
          const m=c.measureText(letter);
          if(Number.isFinite(m.width)&&m.width>size*.15&&m.width<size*1.7){
            c.fillText(letter,x,y);const data=c.getImageData(0,0,side,side).data,points=[];
            let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
            for(let j=0;j<side;j++)for(let i=0;i<side;i++)if(data[(j*side+i)*4+3]>=96){
              const u=(i+.5)/scale-x,v=(j+.5)/scale-y;
              left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);points.push(u,v);
            }
            if(points.length>=12&&left>-size&&right<size&&top>-size*1.2&&bottom<size*.3)
              result={points:new Float32Array(points),left,right,top,bottom};
          }
        }
      }
    }catch(_){}
    if(pointInkCache.size>=12)pointInkCache.delete(pointInkCache.keys().next().value);
    pointInkCache.set(key,result);
    return result;
  }
  function exact(x){
    try{
      if(x&&x.numerator!==undefined&&x.denominator!==undefined){
        const n=BigInt(x.numerator),d=BigInt(x.denominator);if(d>0n)return [n,d];
      }
    }catch(_){}
    return null;
  }
  function cmp(x,y){
    const a=exact(x),b=exact(y);
    if(a&&b)return Math.sign(Number(a[0]*b[1]-b[0]*a[1]));
    if(a&&Number.isInteger(y))return Math.sign(Number(a[0]-BigInt(y)*a[1]));
    if(b&&Number.isInteger(x))return Math.sign(Number(BigInt(x)*b[1]-b[0]));
    return Math.sign(numerical(x)-numerical(y));
  }
  function within(x,y){
    if(!Number.isFinite(numerical(x))||!Number.isFinite(numerical(y)))return false;
    return cmp(x,bounds.xMin)>=0&&cmp(x,bounds.xMax)<=0&&cmp(y,bounds.yMin)>=0&&cmp(y,bounds.yMax)<=0;
  }
  function svgText(x,y,s,opt={}){
    return `<text x="${n(x)}" y="${n(y)}" fill="${opt.color||palette.ink}" font-weight="${opt.weight||650}" font-size="${opt.size||16}" text-anchor="${opt.anchor||'middle'}"${opt.data||''}>${safe(s)}</text>`;
  }
  function pickLayout(host,o){
    if(typeof o.compact==='boolean')return o.compact?format.compact:format.wide;
    const w=host.clientWidth||host.parentElement?.clientWidth;
    return Number.isFinite(w)&&w>0&&w<590?format.compact:format.wide;
  }
  function core(){
    if(root.LinearFunctionCore)return root.LinearFunctionCore;
    if(typeof require==='function')try{return require('./linear-function-core.js');}catch(_){}
    return null;
  }
  function model(q){return q?.ok?q:q?.solution?.ok?q.solution:null;}
  function baseline(C,o,mode){
    const current=model(o.current)||model(o.live)||model(o.solution)||model(o.model),
      points=model(o.solution)||model(o.current)||model(o.live)||model(o.model),
      src=model(o.reference)||model(o.saved),q=mode==='points'?points:current;
    let ref=src;
    if(!ref&&o.reference&&C?.solve){
      const k=readable(o.reference.k),b=readable(o.reference.b),x=readable(q?.probe?.x??0);
      if(Number.isFinite(numerical(o.reference.k))&&Number.isFinite(numerical(o.reference.b))){const r=C.solve({mode:'coefficients',k,b,x});ref=model(r);}
    }
    const probe=o.probe??q?.probe,
      x=probe?.x,y=probe?.y??(cmp(x,q?.probe?.x)===0?q?.probe?.y:undefined);
    let related=probe?.referenceY??o.referenceY;
    if(related===undefined&&ref?.probe&&cmp(ref.probe.x,x)===0)related=ref.probe.y;
    if(related===undefined&&ref&&Number.isFinite(numerical(x))&&C?.solve){
      const at=C.solve({mode:'coefficients',k:readable(ref.k),b:readable(ref.b),x:readable(x)});
      if(at?.ok)related=at.probe?.y;
    }
    let pts=o.points??q?.points;
    if(pts&&!Array.isArray(pts))pts=[pts.p1??pts.a,pts.p2??pts.b].filter(Boolean);
    return{q,ref,points:Array.isArray(pts)?pts.slice(0,2):[],probe:mode==='points'?null:{x,y,related}};
  }
  function tree(o,a,id){
    const C=core(),small=a===format.compact,unit=a.s/(bounds.xMax-bounds.xMin),xy={};
    xy.x=t=>a.x+(numerical(t)-bounds.xMin)*unit;
    xy.y=t=>a.y+(bounds.yMax-numerical(t))*unit;
    const x0=xy.x(0),y0=xy.y(0),L=a.x,R=a.x+a.s,T=a.y,B=a.y+a.s;
    const active=o.mode??o.current?.mode??o.live?.mode??o.solution?.mode;
    const mode=active==='points'?'points':'coefficients',shown=o.revealed===true&&mode==='points';
    const state=baseline(C,o,mode);
    const titleParts=[mode==='points'?'两点位置图。':'同单位的一次函数坐标图。'];
    let pointNote=null;
    const distinctLines=mode==='coefficients'&&state.q?.k&&state.q?.b&&state.ref?.k&&state.ref?.b&&
      (cmp(state.q.k,state.ref.k)!==0||cmp(state.q.b,state.ref.b)!==0);
    let html=`<defs>
      <clipPath id="${id}-plot"><rect x="${L}" y="${T}" width="${a.s}" height="${a.s}"/></clipPath>
      <linearGradient id="${id}-paper" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fffdf5"/><stop offset="1" stop-color="#eef6ed"/></linearGradient>
      </defs><rect x="1" y="1" width="${a.w-2}" height="${a.h-2}" rx="${small?13:20}" fill="url(#${id}-paper)" stroke="#dce9de"/>
      <rect data-plot="equal-unit" data-unit="${unit}" data-x-min="-6" data-x-max="6" data-y-min="-6" data-y-max="6" x="${L}" y="${T}" width="${a.s}" height="${a.s}" fill="#fcfdf6" stroke="#94b2a4" stroke-width="1.3"/>`;
    html+=`<g aria-hidden="true" stroke-linecap="round">`;
    for(let t=-6;t<=6;t++){
      const x=xy.x(t),y=xy.y(t),period=t%2===0;
      if(t!==0&&t!==-6&&t!==6){
        html+=`<line data-grid-x="${t}" x1="${n(x)}" x2="${n(x)}" y1="${T}" y2="${B}" stroke="${period?palette.major:palette.hair}" stroke-width="${period?1.13:.89}"/>
          <line data-grid-y="${t}" x1="${L}" x2="${R}" y1="${n(y)}" y2="${n(y)}" stroke="${period?palette.major:palette.hair}" stroke-width="${period?1.13:.89}"/>`;
      }
      if(t!==0&&t%a.step===0){
        const tick=small?4:5.8;
        html+=`<line x1="${n(x)}" x2="${n(x)}" y1="${B}" y2="${B+tick}" stroke="${palette.steel}"/>
          <line x1="${L-tick}" x2="${L}" y1="${n(y)}" y2="${n(y)}" stroke="${palette.steel}"/>`;
        html+=svgText(x,B+(small?21.5:25),t,{size:a.font,color:palette.muted});
        html+=svgText(L-12,y+(small?5:5),t,{size:a.font,color:palette.muted,anchor:'end'});
      }
    }
    const arrowX=R+8,arrowY=T-8;
    html+=`<line data-axis="x" x1="${L}" x2="${arrowX}" y1="${n(y0)}" y2="${n(y0)}" stroke="#496a67" stroke-width="1.88"/>
       <line data-axis="y" x1="${n(x0)}" x2="${n(x0)}" y1="${arrowY}" y2="${B}" stroke="#496a67" stroke-width="1.88"/>
       <path d="M${arrowX-7} ${n(y0-4)}L${arrowX} ${n(y0)}L${arrowX-7} ${n(y0+4)} M${n(x0-4)} ${arrowY+7}L${n(x0)} ${arrowY}L${n(x0+4)} ${arrowY+7}" stroke="#496a67" stroke-width="1.79" fill="none"/>
     </g>`;
    html+=svgText(arrowX+(small?7:15),y0-5,'x',{size:small?15:20,color:palette.ink,weight:760});
    html+=svgText(x0+11,arrowY-4,'y',{size:small?15:20,color:palette.ink,weight:760});
    // The zero tick belongs to the coordinate axes, not the movable points.
    // Keep its ordinary lower-left position unless the real mark (including
    // the wider square/diamond rim) would obscure it. The exact data, axes
    // and point centres are never moved.
    // The real intercept control is painted after the origin. Calculate its
    // existing geometry once so the earlier 0 can avoid its ink and grip.
    const intercept=mode==='coefficients'&&state.q?.ok&&within(0,state.q.b)?(()=>{
      const {x,y,related}=state.probe,X=xy.x(0),Y=xy.y(state.q.b),marker=small?4.6:5.5,probeRadius=small?7.7:9;
      const observations=[y,related].filter(v=>within(x,v)).map(v=>[xy.x(x),xy.y(v)]);
      // Keep the old probe precedence and the old farther-side b label.
      const crowded=observations.some(([px,py])=>Math.hypot(px-X,py-Y)<=marker+probeRadius+3);
      const labelW=30,labelH=24,ly=Math.max(T+labelH/2,Math.min(B-labelH/2,Y));
      const choices=[X+36,X-36],score=lx=>observations.length?Math.min(...observations.map(([px,py])=>Math.hypot(lx-px,ly-py))):Infinity;
      const lx=score(choices[1])>score(choices[0])?choices[1]:choices[0];
      return {X,Y,marker,crowded,labelW,labelH,lx,ly,interactive:o.interactiveIntercept===true};
    })():null;
    const markerBounds=[],interceptBounds=[];
    const boundMarker=(x,y,r,into=markerBounds)=>{
      if(within(x,y)){const X=xy.x(x),Y=xy.y(y);
        into.push({left:X-r,right:X+r,top:Y-r,bottom:Y+r});}
    };
    if(mode==='points'){
      for(const [j,p] of state.points.entries())if(p)
        boundMarker(p.x,p.y,(small?5.1:7.1)+(j===1?1.5+2.15/2:2.6/2)+1);
    }else{
      const {x,y,related}=state.probe,r=small?5.7:7;
      boundMarker(x,related,r+2+2.2/2+1);boundMarker(x,y,r+2.3/2+1);
      if(intercept){
        const {marker,crowded}=intercept;
        if(!crowded)boundMarker(0,state.q.b,marker+2,interceptBounds);
      }
    }
    const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    const zeroFont=small?13:17,zeroPad=small?7:10,zeroBase=small?15:19;
    const originAt=(side,lower,ring,vertical=ring)=>{
      const x=x0+side*zeroPad*ring,y=y0+(lower?zeroBase:-zeroPad)*vertical,anchor=side<0?'end':'start';
      return {x,y,anchor,box:{left:x-(side<0?zeroFont*.72:0)-1,
        right:x+(side>0?zeroFont*.72:0)+1,top:y-zeroFont*.87-1,bottom:y+zeroFont*.22+1}};
    };
    // The numeral is drawn before the function lines. Keep the same
    // existing candidate positions, but avoid a later opaque curve through
    // its ink when one of those positions is clear. Use the exact same
    // clipped endpoints and stroke widths as the actual function artwork.
    const originLines=[];
    function avoidLine(q,width){
      if(!q?.ok||!C?.clip)return;
      const p=C.clip(q,bounds);
      if(!p?.visible||p.points?.length!==2)return;
      const [a,b]=p.points;
      if(![a.x,a.y,b.x,b.y].every(v=>Number.isFinite(numerical(v))))return;
      originLines.push({x1:xy.x(a.x),y1:xy.y(a.y),x2:xy.x(b.x),y2:xy.y(b.y),pad:width/2+.6});
    }
    if(mode==='coefficients'){avoidLine(state.ref,4.5);avoidLine(state.q,3.1);}
    else if(shown&&state.q?.kind!=='coincident')avoidLine(state.q,3.1);
    // A conservative segment vs expanded label rectangle test. Continuous
    // strokes also bound dashed reference/vertical strokes, and rounded caps.
    function lineTouches(box,line){
      let low=0,high=1;
      for(const [start,delta,min,max] of [
        [line.x1,line.x2-line.x1,box.left-line.pad,box.right+line.pad],
        [line.y1,line.y2-line.y1,box.top-line.pad,box.bottom+line.pad]]){
        if(Math.abs(delta)<1e-12){if(start<min||start>max)return false;continue;}
        const a=(min-start)/delta,b=(max-start)/delta;
        low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));
        if(low>high)return false;
      }
      return true;
    }
    let origin=originAt(-1,true,1),markerOnly=null;
    outer:for(const ring of [1,1.5,2,3])for(const [side,lower] of [[-1,true],[1,true],[-1,false],[1,false]]){
      const p=originAt(side,lower,ring);
      if(markerBounds.some(b=>overlaps(b,p.box)))continue;
      if(!markerOnly)markerOnly=p;
      if(!originLines.some(line=>lineTouches(p.box,line))){origin=p;markerOnly=null;break outer;}
    }
    if(markerOnly)origin=markerOnly;
    // Keep the original placement except where the actual b control would
    // cover it. Both real ink and the active hit rectangle are reserved.
    function meetsIntercept(p,lx){
      const {X,Y,ly,labelW,labelH,interactive}=intercept;
      const dx=interactive?18:labelW/2+.65,dy=interactive?17:labelH/2+.65;
      return interceptBounds.some(b=>overlaps(b,p.box))||
        overlaps({left:lx-dx,right:lx+dx,top:ly-dy,bottom:ly+dy},p.box)||
        lineTouches(p.box,{x1:X,y1:Y,x2:lx-Math.sign(lx-X)*labelW/2,y2:ly,pad:1.15/2+.6});
    }
    if(intercept&&meetsIntercept(origin,intercept.lx)){
      const strokeTouches=(box,line)=>{
        if(!lineTouches(box,line))return false;
        if(lineTouches(box,{...line,pad:0}))return true;
        const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dx=line.x2-line.x1,dy=line.y2-line.y1,d2=dx*dx+dy*dy;
        const end=(x,y)=>Math.hypot(x-clamp(x,box.left,box.right),y-clamp(y,box.top,box.bottom));
        let min=Math.min(end(line.x1,line.y1),end(line.x2,line.y2));
        for(const x of [box.left,box.right])for(const y of [box.top,box.bottom]){
          const t=d2?clamp(((x-line.x1)*dx+(y-line.y1)*dy)/d2,0,1):0;
          min=Math.min(min,Math.hypot(x-line.x1-t*dx,y-line.y1-t*dy));
        }
        return min<=line.pad;
      };
      // The two authored plot layouts have fixed origins and font sizes.
      // Cache only these exact candidate rectangles, never trial data.
      let candidates=originCandidates.get(a);
      if(!candidates){
        candidates=[];
        for(const horizontal of [1,1.1,1.2,1.3,1.4,1.5,1.75,2,2.25,2.5,2.75,3,3.1,3.2,3.3,3.4,3.5])
          for(const vertical of [.85,.9,1,1.1,1.2,1.3,1.4,1.5,1.75,2,2.25,2.5,2.75,3])
            for(const [side,lower] of [[-1,true],[1,true],[-1,false],[1,false]]){
              const p=originAt(side,lower,horizontal,vertical),d=Math.hypot(p.x-x0,p.y-y0);
              // This is the isolated numeral 0, not a descender-bearing
              // string. Leave a full pixel plus overshoot below its baseline.
              p.box.bottom=p.y+zeroFont*.04+1;
              p.box.top=p.y-zeroFont*.82-1;
              if(side<0)p.box.left=p.x-zeroFont*.67-1;else p.box.right=p.x+zeroFont*.67+1;
              candidates.push({p,d});
            }
        // Stable equal-distance order preserves the original candidate order.
        candidates.sort((a,b)=>a.d-b.d);originCandidates.set(a,candidates);
      }
      const nearby=(lx,limit=Infinity)=>{
        let fallback=null;
        for(const {p,d} of candidates){
          if(d>limit)break;
          if(markerBounds.some(b=>overlaps(b,p.box))||meetsIntercept(p,lx))continue;
          if(!fallback)fallback=p;
          if(!originLines.some(line=>strokeTouches(p.box,line)))return {choice:p,fallback,best:d};
        }
        return {choice:null,fallback,best:Infinity};
      };
      const initial=intercept.lx,base=nearby(initial);
      let result=base;
      // Only a crowded origin that otherwise leaves its own unit may move
      // the existing b tag. Move it farther to its original side, away from
      // the shared-x observation. Its true point, size and y stay fixed.
      if(base.best>unit){
        for(const shift of [6,12,18]){
          const lx=initial+Math.sign(initial-intercept.X)*shift;
          if(lx-18<L||lx+18>R)continue;
          const next=nearby(lx,unit);
          if(next.choice&&next.best<=unit){intercept.lx=lx;result=next;break;}
        }
      }
      if(result.choice||result.fallback)origin=result.choice||result.fallback;
    }
    html+=svgText(origin.x,origin.y,'0',{size:zeroFont,color:palette.ink,anchor:origin.anchor});
    function drawLine(q,id){
      if(!q?.ok||!C?.clip)return '';
      const p=C.clip(q,bounds);
      if(!p?.visible||p.points?.length!==2)return '';
      const [a,b]=p.points;
      if(![a.x,a.y,b.x,b.y].every(v=>Number.isFinite(numerical(v))))return '';
      const style=id==='reference'?' stroke-dasharray="8 5"':id==='vertical'?' stroke-dasharray="10 5 2 5"':'',
        width=id==='reference'?4.5:3.1;
      return `<line data-function-line="${id}" data-kind="${q.kind}" data-x1="${numerical(a.x)}" data-y1="${numerical(a.y)}" data-x2="${numerical(b.x)}" data-y2="${numerical(b.y)}" x1="${n(xy.x(a.x))}" x2="${n(xy.x(b.x))}" y1="${n(xy.y(a.y))}" y2="${n(xy.y(b.y))}" stroke="${palette[id]}" stroke-width="${width}" stroke-linecap="round"${style}/>`;
    }
    if(mode==='coefficients'){
      html+=`<g clip-path="url(#${id}-plot)">`+drawLine(state.ref,'reference')+drawLine(state.q,'current')+'</g>';
      const {x,y,related}=state.probe;
      if(Number.isFinite(numerical(x))&&(cmp(x,bounds.xMin)>=0&&cmp(x,bounds.xMax)<=0)){
        const X=xy.x(x);
        html+=`<line data-probe-guide="same-x" data-world-x="${numerical(x)}" x1="${n(X)}" x2="${n(X)}" y1="${T}" y2="${B}" stroke="#4d8e8b" opacity=".52" stroke-width="1.2" stroke-dasharray="4 4"/>`;
      }
      if(intercept){
        const {X,Y,marker,crowded,labelW,labelH,lx,ly,interactive}=intercept;
        const grip=kind=>interactive?' data-intercept-grip="'+kind+'" style="cursor:ns-resize;touch-action:none"':' pointer-events="none"';
        const ink=palette.current;
        html+=`<g data-intercept-point="b" data-world-x="0" data-world-y="${numerical(state.q.b)}" aria-hidden="true">`;
        html+=`<line x1="${n(X)}" y1="${n(Y)}" x2="${n(lx-Math.sign(lx-X)*labelW/2)}" y2="${n(ly)}" stroke="${ink}" stroke-width="1.15" opacity=".65" pointer-events="none"/>`;
        if(!crowded)html+=`<circle cx="${n(X)}" cy="${n(Y)}" r="${marker}" fill="#fffdf0" stroke="${ink}" stroke-width="2"${grip('center')}/>`;
        html+=`<g${grip('label')}><rect data-intercept-hit="label" x="${n(lx-18)}" y="${n(ly-17)}" width="36" height="34" rx="5" fill="transparent" pointer-events="${interactive?'all':'none'}"/><rect x="${n(lx-labelW/2)}" y="${n(ly-labelH/2)}" width="${labelW}" height="${labelH}" rx="5" fill="#fffdf0" stroke="${ink}" stroke-width="1.3"/>${svgText(lx,ly+5,'b',{size:16,color:ink,weight:760,data:' pointer-events="none"'})}<title>截距 b；拖动或在原输入框设置精确数值</title></g></g>`;
        titleParts.push(`当前直线截距 b=${display(state.q.b)}。`);
      }
      const outside=[];
      function probe(name,v,ref){
        if(!Number.isFinite(numerical(v))||!Number.isFinite(numerical(x)))return;
        if(!within(x,v)){outside.push(name);return;}
        const X=xy.x(x),Y=xy.y(v),r=small?5.7:7.0,rim=ref?'reference':'current';
        html+=`<g data-probe="${rim}" data-world-x="${numerical(x)}" data-world-y="${numerical(v)}">`;
        if(ref)html+=`<path d="M${n(X)} ${n(Y-r-2)}L${n(X+r+2)} ${n(Y)}L${n(X)} ${n(Y+r+2)}L${n(X-r-2)} ${n(Y)}Z" stroke="${palette.reference}" stroke-width="2.2" fill="none"/>`;
        else html+=`<circle cx="${n(X)}" cy="${n(Y)}" r="${r}" fill="#fffdf0" stroke="${palette.current}" stroke-width="2.3"/><circle cx="${n(X)}" cy="${n(Y)}" r="${r*.47}" fill="${palette.current}"/>`;
        html+='</g>';
        titleParts.push(`${name}线 x=${display(x)} 时 y=${display(v)}。`);
      }
      probe('参考',related,true);probe('当前',y,false);
      if(outside.length){
        titleParts.push(`${outside.join('和')}探针在图窗外。`);
        html+=svgText(a.w*.5,a.h-10,`${outside.join(' / ')}探针：在图窗外`,{size:small?15:19,color:'#825941',data:attr('data-offscreen',outside.join(','))});
      }else if(Number.isFinite(numerical(x)))html+=svgText(a.w*.5,a.h-10,`${axisCaption(x,small)}  ·  ${state.ref?'同 x 比较':'探针读数'}`,{size:small?15:19,color:palette.muted});
    }else{
      if(shown){
        if(state.q?.kind==='vertical')html+=`<g clip-path="url(#${id}-plot)">`+drawLine(state.q,'vertical')+'</g>';
        else if(state.q?.kind!=='coincident')html+=`<g clip-path="url(#${id}-plot)">`+drawLine(state.q,'solution')+'</g>';
        if(state.points.length===2&&['linear','constant'].includes(state.q?.kind)&&state.points.every(p=>within(p.x,p.y))){
          const [a1,b1]=state.points,horizontal=state.q.kind==='constant';
          const P=[n(xy.x(a1.x)),n(xy.y(a1.y))],Q=[n(xy.x(b1.x)),n(xy.y(b1.y))];
          pointNote={dx:Math.abs(P[0]-Q[0]),dy:Math.abs(P[1]-Q[1]),horizontal,
            ordinary:horizontal?'水平直线：常函数':'同一条线通过 A、B'};
          const native=pointResolution(pointNote,1,1);
          pointNote.caption=native.caption;
          // A zero rise has no triangle. A positive, subpixel projected leg
          // still contributes to k, but cannot justify a drawn right angle.
          if(!horizontal){
            html+=`<path data-two-point-helper="right-angle" visibility="${native.helper?'visible':'hidden'}" d="M${P[0]} ${P[1]}H${Q[0]}V${Q[1]}" fill="none" stroke="#628988" stroke-width="1.5" opacity=".64" stroke-dasharray="4 4"/>`;
            // The two signed displacements travel from A to the elbow and
            // then to B. Add a small direction marker only where real screen
            // extent and the existing point/letter positions allow it.
            pointNote.directions={P,Q,axes:[x0,y0],plot:{left:L,right:R,top:T,bottom:B},blockers:[]};
            for(const axis of ['x','y'])html+=`<path data-two-point-direction="${axis}" d="" visibility="hidden" fill="#557c78" stroke="#557c78" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".88" pointer-events="none" aria-hidden="true"/>`;
          }
        }
      }
      const near=state.points.length>1&&Math.hypot(xy.x(state.points[0].x)-xy.x(state.points[1].x),xy.y(state.points[0].y)-xy.y(state.points[1].y))<(small?30:42);
      const outside=[],labels=[],grips=[],fs=small?18:22,half=fs*.49,ceil=fs*.81,floor=fs*.24;
      const legal=(v,l,r)=>Math.min(r,Math.max(l,v));
      function inkMeetsLine(ink,tx,ty){
        if(!ink)return false;
        const box={left:tx+ink.left,right:tx+ink.right,top:ty+ink.top,bottom:ty+ink.bottom};
        return originLines.some(line=>{
          const pad=Math.max(0,line.pad-.25);
          if(!lineTouches(box,{...line,pad}))return false;
          const dx=line.x2-line.x1,dy=line.y2-line.y1,d2=dx*dx+dy*dy;
          for(let i=0;i<ink.points.length;i+=2){
            const x=tx+ink.points[i],y=ty+ink.points[i+1],t=d2?Math.max(0,Math.min(1,((x-line.x1)*dx+(y-line.y1)*dy)/d2)):0;
            if((x-line.x1-t*dx)**2+(y-line.y1-t*dy)**2<=pad*pad)return true;
          }
          return false;
        });
      }
      function placeLetter(x,y,j,occupied=labels,ink=null){
        const lr=x>R-26||near&&j===0?-1:1,ud=y<T+20?1:-1,pad=small?13:17;
        const vertical=near&&j===1&&y>=T+20&&y<=B-20?[20,ud*pad]:[ud*pad,-ud*pad];
        const tries=[[lr*pad,vertical[0]],[lr*pad,vertical[1]],[-lr*pad,vertical[0]],[-lr*pad,vertical[1]]];
        for(const off of [2,3,4])for(const s of [lr,-lr])for(const v of vertical){tries.push([s*pad*off,v],[s*pad,v*off]);}
        for(const [dx,dy] of tries){
          const tx=legal(x+dx,L+half+3,R-half-3),ty=legal(y+dy,T+ceil+3,B-floor-3);
          const avoidsLetters=occupied.every(a=>Math.abs(a.x-tx)>2*half+3||Math.abs(a.y-ty)>ceil+floor+3);
          const labelBox={left:tx-half,right:tx+half,top:ty-ceil,bottom:ty+floor};
          const avoidsMarkers=markerBounds.every(m=>!overlaps(m,labelBox));
          if(avoidsLetters&&avoidsMarkers&&!overlaps(origin.box,labelBox)){
            if(ink&&inkMeetsLine(ink,tx,ty))continue;
            if(!ink)labels.push({x:tx,y:ty});
            return [tx,ty];}
        }
        // Keep the original position if no existing alternate is clear.
        if(ink)return null;
        // The grid is much larger than two labels, even at compact scale.
        // The fallback is used only if every nearby side is blocked.
        const tx=legal(x+lr*pad*4,L+half+3,R-half-3),ty=j===0?T+ceil+3:B-floor-3;
        labels.push({x:tx,y:ty});return[tx,ty];
      }
      // Lay out both letters exactly as before. A later reveal may move
      // only an intersecting glyph, and must reserve the other letter's
      // already-valid original position.
      const positions=new Map();
      for(const [j,p] of state.points.entries())if(p&&within(p.x,p.y)){
        const x=xy.x(p.x),y=xy.y(p.y),labelIndex=labels.length,xyLabel=placeLetter(x,y,j);
        positions.set(j,{x,y,labelIndex,xyLabel});
      }
      if(shown&&originLines.length)for(const [j,p] of positions){
        const ink=pointInk(j===0?'A':'B',fs);
        if(!ink||!inkMeetsLine(ink,...p.xyLabel))continue;
        const next=placeLetter(p.x,p.y,j,labels.filter((_,i)=>i!==p.labelIndex),ink);
        if(next){p.xyLabel=next;labels[p.labelIndex]={x:next[0],y:next[1]};}
      }
      for(const [j,p] of state.points.entries()){
        const k=j===0?'a':'b',name=k.toUpperCase(),color=j===0?palette.dotA:palette.dotB;
        if(!p||!Number.isFinite(numerical(p.x))||!Number.isFinite(numerical(p.y)))continue;
        titleParts.push(`${name}点(${display(p.x)},${display(p.y)})。`);
        if(!within(p.x,p.y)){outside.push(name);continue;}
        const x=xy.x(p.x),y=xy.y(p.y),r=small?5.1:7.1;
        html+=`<g data-point="${k}" data-world-x="${numerical(p.x)}" data-world-y="${numerical(p.y)}">`;
        if(j===1)html+=`<rect x="${n(x-r-1.5)}" y="${n(y-r-1.5)}" width="${n((r+1.5)*2)}" height="${n((r+1.5)*2)}" rx="1.4" fill="none" stroke="${color}" stroke-width="2.15"/>`;
        else html+=`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#fff9e5" stroke="${color}" stroke-width="2.6"/><circle cx="${n(x)}" cy="${n(y)}" r="${r*.39}" fill="${color}"/>`;
        const [tx,ty]=positions.get(j).xyLabel;
        html+=svgText(tx,ty,name,{size:fs,color,weight:790,data:attr('data-point-label',k)});
        html+='</g>';
        if(o.interactivePoints===true)grips.push({k,x,y,tx,ty,half,ceil,floor});
      }
      if(pointNote?.directions)pointNote.directions.blockers=[...markerBounds,origin.box,
        ...labels.map(z=>({left:z.x-half,right:z.x+half,top:z.y-ceil,bottom:z.y+floor}))];
      // The visible mathematical points stay unchanged. Invisible, real
      // pointer hit areas use CSS pixels, and the separated A/B letter
      // handles allow the two points to be pulled apart even at coincidence.
      if(grips.length){
        html+='<g aria-hidden="true" data-point-handles="true">';
        const target=(k,kind,x,y)=>'<circle data-point-grip="'+k+'" data-grip-kind="'+kind+'" cx="'+n(x)+'" cy="'+n(y)+'" r=".01" fill="transparent" stroke="transparent" stroke-width="44" vector-effect="non-scaling-stroke" pointer-events="all"/>';
        for(const p of grips)html+=target(p.k,'marker',p.x,p.y);
        for(const p of grips)html+=target(p.k,'label',p.tx,p.ty-(p.ceil-p.floor)/2);
        html+='</g>';
      }
      const ordinary=state.q?.kind==='constant'?'水平直线：常函数':'同一条线通过 A、B';
      const msg=outside.length?`${outside.join(' / ')} 点在图窗外`:!shown?'先观察 A、B 两点':
        state.q?.kind==='vertical'?'竖直线：不能表示为 y = f(x)':state.q?.kind==='coincident'?'两点重合：不能确定唯一一条直线':
          pointNote?.caption??ordinary;
      if(pointNote)pointNote.prefix=titleParts.join('');
      titleParts.push(msg+'。');
      html+=svgText(a.w*.5,a.h-10,msg,{size:small?15:19,color:outside.length?'#825941':palette.muted,
        data:outside.length?attr('data-offscreen',outside.join(',')):(shown?attr('data-revealed-kind',state.q?.kind??'none'):'')});
    }
    const labelX=small?52:132;
    if(mode==='coefficients'){
      html+=`<path d="M${labelX} 23 h${small?15:26}" stroke="${palette.current}" stroke-width="3.1" stroke-linecap="round"/>`;
      html+=svgText(labelX+(small?22:33),28,'当前',{size:small?15:18,anchor:'start',color:palette.current});
      if(state.ref){
        const xx=labelX+(small?77:99);
        html+=`<path d="M${xx} 23 h${small?15:26}" stroke="${palette.reference}" stroke-width="3.5" stroke-dasharray="5 3" stroke-linecap="round"/>`;
        html+=svgText(xx+(small?22:33),28,'参考',{size:small?15:18,anchor:'start',color:palette.reference});
      }
    }else{
      html+=svgText(labelX,28,'两点定位',{size:small?15:18,anchor:'start',color:palette.ink});
    }
    html+=svgText(R,28,'每小格 1',{size:small?15:18,anchor:'end',color:palette.muted});
    return{html,title:titleParts.join(''),mode,shown,unit,pointNote,distinctLines};
  }
  function paintPointDirections(root,note,scaleX,scaleY,helper){
    const info=note.directions;if(!info)return;
    const {P,Q,axes,plot,blockers}=info,scales=[scaleX,scaleY],lo=[plot.left,plot.top],hi=[plot.right,plot.bottom];
    const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    for(const [axis,j] of [['x',0],['y',1]]){
      const path=root.querySelector?.('[data-two-point-direction="'+axis+'"]');if(!path)continue;
      path.setAttribute('visibility','hidden');path.setAttribute('d','');
      const start=j===0?P:[Q[0],P[1]],end=j===0?[Q[0],P[1]]:Q,k=1-j,
        delta=end[j]-start[j],sign=Math.sign(delta),length=Math.abs(delta)*scales[j];
      if(!helper||!sign||length<24)continue;
      // A marker is always on its own leg. Keep the complete arrow within
      // the plot even on the extreme ticks; move just along this same leg
      // if a real A/B grip, letter or the origin's ink occupies the middle.
      for(const t of [.5,.4,.6,.3,.7,.23,.77]){
        if(length*t<11||length*(1-t)<11)continue;
        const mid=[...start];mid[j]+=delta*t;
        // Avoid the perpendicular coordinate-axis crossing, not the leg
        // itself when a displacement happens to run along an axis.
        if(Math.abs(mid[j]-axes[j])*scales[j]<7.2)continue;
        const tip=mid.slice(),left=mid.slice(),right=mid.slice();
        tip[j]+=4*sign/scales[j];left[j]-=4*sign/scales[j];right[j]=left[j];
        left[k]=Math.max(lo[k],mid[k]-3.8/scales[k]);
        right[k]=Math.min(hi[k],mid[k]+3.8/scales[k]);
        const points=[tip,left,right],padX=1.3/scaleX,padY=1.3/scaleY,
          box={left:Math.min(...points.map(p=>p[0]))-padX,right:Math.max(...points.map(p=>p[0]))+padX,
            top:Math.min(...points.map(p=>p[1]))-padY,bottom:Math.max(...points.map(p=>p[1]))+padY};
        if(blockers.some(b=>overlap(b,box)))continue;
        path.setAttribute('d',`M${n(tip[0])} ${n(tip[1])}L${n(left[0])} ${n(left[1])}L${n(right[0])} ${n(right[1])}Z`);
        path.setAttribute('visibility','visible');break;
      }
    }
  }
  function measurePointDrawing(root,layout,note){
    if(!root||!note)return;
    let scaleX,scaleY;
    try{
      const rect=root.getBoundingClientRect?.(),matrix=root.getScreenCTM?.();
      if(rect&&!(rect.width>0&&rect.height>0))return;
      // Use each projected screen axis, including viewBox letterboxing.
      const uniform=rect?Math.min(rect.width/layout.w,rect.height/layout.h):NaN;
      scaleX=matrix?Math.hypot(matrix.a,matrix.b):uniform;
      scaleY=matrix?Math.hypot(matrix.c,matrix.d):uniform;
    }catch(_){return;}
    if(![scaleX,scaleY].every(v=>Number.isFinite(v)&&v>0))return;
    const {caption,helper}=pointResolution(note,scaleX,scaleY);
    root.querySelector?.('[data-two-point-helper]')?.setAttribute?.('visibility',helper?'visible':'hidden');
    paintPointDirections(root,note,scaleX,scaleY,helper);
    if(caption===note.caption)return;
    const mark=root.querySelector?.('[data-revealed-kind]');
    if(!mark)return;
    mark.textContent=caption;
    root.setAttribute?.('aria-label',note.prefix+caption+'。');
  }
  // Two mathematically distinct finite lines may have identical plotted
  // endpoints, especially through the same intercept. Screen resolution
  // cannot establish coincidence. Compare the actual projected segments,
  // including their clipped ends and any viewBox/CSS transform.
  function unresolvedLines(root,distinct){
    if(!distinct||!root)return false;
    try{
      const m=root.getScreenCTM?.(),box=root.getBoundingClientRect?.();
      if(!m||!box||!(box.width>0&&box.height>0)||
        ![m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite)||Math.abs(m.a*m.d-m.b*m.c)<1e-12)return false;
      const projected=name=>{
        const line=root.querySelector('[data-function-line="'+name+'"]');
        if(!line)return null;
        const point=i=>{
          const x=Number(line.getAttribute('x'+i)),y=Number(line.getAttribute('y'+i));
          return [m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
        };
        return [point(1),point(2)];
      };
      const a=projected('current'),b=projected('reference');
      if(!a||!b||![...a.flat(),...b.flat()].every(Number.isFinite))return false;
      const distance=([x,y],[u,v],[r,s])=>{
        const dx=r-u,dy=s-v,d=dx*dx+dy*dy;
        const t=d?Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/d)):0;
        return Math.hypot(x-u-t*dx,y-v-t*dy);
      };
      return Math.max(...a.map(p=>distance(p,...b)),...b.map(p=>distance(p,...a)))<1;
    }catch(_){return false;}
  }
  function render(host,o={}){
    if(!host||typeof host!=='object')return null;
    const a=pickLayout(host,o),svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS;
    let id=uid.get(host);if(!id){id='linearf-'+(++next);uid.set(host,id);}
    const d=tree(o,a,id),attributes={viewBox:`0 0 ${a.w} ${a.h}`,role:'img','aria-label':d.title,preserveAspectRatio:'xMidYMid meet',
      'font-family':FONTS,'data-mode':d.mode,'data-revealed':String(d.shown),'data-unit':d.unit};
    if(svg){for(const [key,v] of Object.entries(attributes))host.setAttribute?.(key,v);host.innerHTML=d.html;}
    else host.innerHTML=`<svg xmlns="${NS}"${Object.entries(attributes).map(([k,v])=>attr(k,v)).join('')}>${d.html}</svg>`;
    const figure=svg?host:host.querySelector?.('svg');
    if(d.pointNote)measurePointDrawing(figure,a,d.pointNote);
    const linesUnresolved=unresolvedLines(figure,d.distinctLines);
    if(linesUnresolved)figure.setAttribute?.('aria-label',d.title+'图上两线难分，精确系数不同。');
    return{mode:d.mode,unit:d.unit,bounds,layout:a===format.compact?'compact':'wide',linesUnresolved};
  }
  return Object.freeze({render});
});
