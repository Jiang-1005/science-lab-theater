/* Equal-unit Cartesian art for the separate observed secant/theoretical
 * tangent records. No dragging, data mutation, or inferred zero-step line. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SecantStage=api;
})(globalThis,function build(root){
  'use strict';
  const NS='http://www.w3.org/2000/svg',fonts='system-ui, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const sizes={wide:{w:736,h:688,L:157,T:58,u:69},compact:{w:424,h:606,L:45,T:56,u:59.4}};
  const pane=Object.freeze({xMin:-3,xMax:3,yMin:-1,yMax:7});
  const C={ink:'#2e4e55',quiet:'#536f70',rule:'#92afa4',grid:'#deebe0',axis:'#77958b',
    curve:'#236f78',secant:'#a95d3a',tangent:'#746187',a:'#286f77',b:'#986137'};
  const ids=new WeakMap();let serial=0;
  const nearCaption='图上两点挨近，精确坐标仍不同',observedCaption='每小格 1；A、B 按实际坐标显示';
  const safe=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),
    at=(k,v)=>` ${k}="${safe(v)}"`,n=x=>Number(x.toFixed(9)),fin=x=>typeof x==='number'&&Number.isFinite(x),
    v=x=>fin(x)?x:x?.value,clamp=(p,a,b)=>Math.max(a,Math.min(b,p));
  function core(){
    if(root.SecantCore)return root.SecantCore;
    if(typeof require==='function')try{return require('./secant-core.js');}catch(_){}
    return null;
  }
  function label(x,y,s,o={}){
    return `<text x="${n(x)}" y="${n(y)}" text-anchor="${o.anchor||'middle'}" font-size="${o.size||16}" font-weight="${o.weight||650}" fill="${o.color||C.ink}"${o.data||''}>${safe(s)}</text>`;
  }
  function line(x1,y1,x2,y2,o={}){
    return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${o.color||C.rule}" stroke-width="${o.width||1.04}" stroke-linecap="round"${o.dash?at('stroke-dasharray',o.dash):''}${o.data||''}/>`;
  }
  function exactCmp(r,b){
    if(r&&Number.isInteger(b)&&r.numerator!==undefined&&r.denominator!==undefined)try{
      const x=BigInt(r.numerator)-BigInt(b)*BigInt(r.denominator);return x<0n?-1:x>0n?1:0;
    }catch(_){}
    return Math.sign(v(r)-b);
  }
  function zero(r){return exactCmp(r,0)===0;}
  function inside(p){return !!p&&fin(v(p.x))&&fin(v(p.y))&&exactCmp(p.x,pane.xMin)>=0&&exactCmp(p.x,pane.xMax)<=0&&
    exactCmp(p.y,pane.yMin)>=0&&exactCmp(p.y,pane.yMax)<=0;}
  function suit(host,o){
    if(typeof o.compact==='boolean')return o.compact?sizes.compact:sizes.wide;
    const w=host.clientWidth||host.parentElement?.clientWidth;
    return fin(w)&&w>0&&w<590?sizes.compact:sizes.wide;
  }
  function diagram(o,d,id,clientScale){
    const small=d===sizes.compact,{w,h,L,T,u}=d,R=L+6*u,B=T+8*u,x=t=>L+(v(t)+3)*u,y=t=>T+(7-v(t))*u;
    const c=core(),q=o.solution??o.live??o.model,requested=o.showTheory===true,
      th=requested&&o.theory?.ok&&o.theory.kind===q?.params?.kind&&o.theory.a?.exact===q?.params?.a?.exact?o.theory:null;
    const x0=x(0),y0=y(0),font=small?14.6:17.5;
    const parts=[];
    let svg=`<defs><linearGradient id="${id}-paper" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fffef6"/><stop offset="1" stop-color="#eef7eb"/></linearGradient>
      <clipPath id="${id}-window"><rect x="${L-1.6}" y="${T-1.6}" width="${6*u+3.2}" height="${8*u+3.2}"/></clipPath></defs>
      <rect x="1" y="1" width="${w-2}" height="${h-2}" rx="${small?12:17}" fill="url(#${id}-paper)" stroke="#dfe9df"/>`;
    if(!q?.ok||!c){return{svg:svg+label(w*.5,h*.5,'请先应用有效的函数与位置',{size:small?19:25}),title:'未画出有效坐标',shown:false,secant:false};}
    if(q.params?.kind!=='square'&&q.params?.kind!=='absolute'){return{svg,title:'尚无可绘制的函数',shown:false,secant:false};}
    const kind=q.params.kind,abs=kind==='absolute',p=q.points.a,b=q.points.b,degenerate=!q.secant?.exists&&zero(q.params.h);
    parts.push(`同一单位的坐标图，横轴 −3 至 3，纵轴 −1 至 7。曲线${abs?'绝对值':'平方函数'}。`);
    svg+=`<rect data-plot="equal-unit" x="${L}" y="${T}" width="${6*u}" height="${8*u}" data-unit="${u}" data-x-min="-3" data-x-max="3" data-y-min="-1" data-y-max="7" fill="#fcfdf5" stroke="#a1b9ab" stroke-width="1.3"/>`;
    for(let j=-3;j<=3;j++){
      const X=x(j);
      if(j!==0&&j!==-3&&j!==3)svg+=line(X,T,X,B,{color:C.grid,width:1.05,data:at('data-grid-x',j)});
      svg+=line(X,B,X,B+5,{color:C.axis,data:at('data-x-tick',j)});
      svg+=label(X,B+(small?18:21),j,{size:font,color:C.quiet});
    }
    for(let j=-1;j<=7;j++){
      const Y=y(j);
      if(j!==0&&j!==-1&&j!==7)svg+=line(L,Y,R,Y,{color:C.grid,width:1.05,data:at('data-grid-y',j)});
      svg+=line(L-4.5,Y,L,Y,{color:C.axis,data:at('data-y-tick',j)});
      svg+=label(L-8,Y+5,j,{size:font,color:C.quiet,anchor:'end'});
    }
    svg+=line(L,y0,R+6,y0,{color:'#527571',width:1.83,data:at('data-axis','x')});
    svg+=line(x0,T-7,x0,B,{color:'#527571',width:1.83,data:at('data-axis','y')});
    svg+=`<path d="M${n(R+.1)} ${n(y0-3.9)}L${n(R+6)} ${n(y0)}L${n(R+.1)} ${n(y0+3.9)} M${n(x0-3.5)} ${n(T-.8)}L${n(x0)} ${T-7}L${n(x0+3.5)} ${n(T-.8)}" fill="none" stroke="#527571" stroke-width="1.78"/>`;
    svg+=label(R+11,y0-6,'x',{size:small?14.5:18.2,weight:750});
    svg+=label(x0+12,T-11,'y',{size:small?14.5:18.2,weight:750});
    // O belongs to the axes, never to A/B. The circular dot and the
    // diamond's actual rim can obscure it near x=0. Retain the usual
    // lower-left notation whenever clear, otherwise select the closest
    // free lower-side position. The curve and mathematical centres stay put.
    const markerBounds=[],dotSize=small?5.7:7.2;
    for(const [i,z] of [p,b].entries())if(inside(z)){
      const X=x(z.x),Y=y(z.y),r=dotSize+(i===0?2.35/2:1.9+2.04/2)+1;
      markerBounds.push({left:X-r,right:X+r,top:Y-r,bottom:Y+r});
    }
    const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    const originFont=small?13:16.2;
    const originAt=(side,ring)=>{
      const X=x0+side*9*ring,Y=y0+14*ring;
      return {x:X,y:Y,anchor:side<0?'end':'start',box:{
        left:X-(side<0?originFont*.86:0)-1,right:X+(side>0?originFont*.86:0)+1,
        top:Y-originFont*.89-1,bottom:Y+originFont*.22+1}};
    };
    let origin=originAt(-1,1);
    originPosition:for(const ring of [1,1.5,2,3])for(const side of [-1,1]){
      const z=originAt(side,ring);
      if(!markerBounds.some(b=>overlap(b,z.box))){origin=z;break originPosition;}
    }
    const originAtInk=svg.length,originInk=label(origin.x,origin.y,'O',{size:originFont,weight:710,color:C.quiet,anchor:origin.anchor});
    svg+=originInk;
    const pts=c.curve(kind);
    if(Array.isArray(pts)&&pts.length>=2){
      let path;
      if(abs)path=pts.map((a,i)=>`${i===0?'M':'L'}${n(x(a.x))} ${n(y(a.y))}`).join('');
      else{
        // For an exact y=x², a quadratic Bézier with endpoints a,b has
        // midpoint x control and ab for its y control. This is a true
        // parabolic path, using the two actual Core clip-edge endpoints.
        const a=pts[0],b=pts.at(-1),cap=Math.sqrt(pane.yMax),lo=Math.max(a.x,-cap),hi=Math.min(b.x,cap),
          ly=lo===a.x?a.y:pane.yMax,hy=hi===b.x?b.y:pane.yMax;
        path=`M${n(x(lo))} ${n(y(ly))}Q${n(x((lo+hi)*.5))} ${n(y(lo*hi))} ${n(x(hi))} ${n(y(hy))}`;
      }
      svg+=`<g clip-path="url(#${id}-window)"><path data-curve="${kind}" d="${path}" fill="none" stroke="${C.curve}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="${abs?'miter':'round'}"/></g>`;
    }
    function segment(which,def){
      if(!Array.isArray(def)||def.length!==2)return '';
      const [p,b]=def;if(!inside(p)||!inside(b))return '';
      const style=which==='tangent'?{color:C.tangent,width:3.2,dash:'7 5'}:{color:C.secant,width:2.75};
      return `<g clip-path="url(#${id}-window)">`+line(x(p.x),y(p.y),x(b.x),y(b.y),{...style,data:at('data-line',which)+
        at('data-x1',v(p.x))+at('data-y1',v(p.y))+at('data-x2',v(b.x))+at('data-y2',v(b.y))+at(which==='tangent'?'data-tangent-line':'data-secant-line','true')})+'</g>';
    }
    const observed=q.secant?.exists?segment('secant',q.secant.segment):'';
    const theory=th?.exists?segment('tangent',th.tangent?.segment):'';
    svg+=observed+theory;
    const entries=[['A',p,C.a],['B',b,C.b]],markers=entries.filter(([,p])=>inside(p)).map(([,p])=>[x(p.x),y(p.y)]),off=[];
    // Use a real filled hit disk. Some browsers miss the hollow diamond
    // through a tiny circle with a thick, non-scaling transparent stroke.
    const hitDisk=`r="${n(22/clientScale)}" fill="transparent" pointer-events="fill"`;
    const drawnLabels=[],grips=[],fs=small?16.8:20,half=fs*.52,asc=fs*.83,desc=fs*.22;
    // Leave the real curve and currently visible line strokes clear of the
    // letter ink, without moving the points or changing their graph data.
    const traces=[observed?q.secant.segment:null,theory?th.tangent.segment:null].filter(Boolean)
      .map(([a,b])=>[[x(a.x),y(a.y)],[x(b.x),y(b.y)]]);
    function crossesTrace(box){
      const pad=2.2,l=box.left-pad,r=box.right+pad,t=box.top-pad,b=box.bottom+pad;
      const lo=Math.max(pane.xMin,(l-L)/u-3),hi=Math.min(pane.xMax,(r-L)/u-3),f=z=>abs?Math.abs(z):z*z;
      if(lo<=hi){
        const low=lo<=0&&hi>=0?0:Math.min(f(lo),f(hi)),high=Math.max(f(lo),f(hi));
        if(y(high)<=b&&y(low)>=t)return true;
      }
      return traces.some(([[ax,ay],[bx,by]])=>{
        let start=0,end=1;
        for(const [p,q,lower,upper] of [[ax,bx,l,r],[ay,by,t,b]]){
          const d=q-p;
          if(!d){if(p<lower||p>upper)return false;continue;}
          const s=(lower-p)/d,e=(upper-p)/d;
          start=Math.max(start,Math.min(s,e));end=Math.min(end,Math.max(s,e));
          if(start>end)return false;
        }
        return true;
      });
    }
    function place(X,Y,index){
      const size=small?13:17,right=X>R-25?-1:1,up=Y<T+28?1:-1;
      const shifts=[[right*size,up*size],[-right*size,up*size],[right*size,-up*size],[-right*size,-up*size]];
      for(const j of [2,3,4])for(const k of [right,-right])shifts.push([k*size*j,up*size],[k*size,up*size*j]);
      // Keep the old first safe position whenever no stroke crosses it.
      // If it does, consider additional nearby sides before moving farther.
      for(const i of [-2,-1,1,2])for(const j of [-2,-1,1,2])shifts.push([i*size,j*size]);
      let firstClear=null,alternate=null,best=Infinity;
      for(const [U,V] of shifts){
        const a=clamp(X+U,L+half+3,R-half-3),b=clamp(Y+V,T+asc+3,B-desc-3);
        if(drawnLabels.some(([l,t])=>Math.abs(a-l)<half*2+2&&Math.abs(b-t)<asc+desc+2))continue;
        const labelBox={left:a-half,right:a+half,top:b-asc,bottom:b+desc};
        if(markers.some(([xx,yy])=>xx+7>=a-half&&xx-7<=a+half&&yy+7>=b-asc&&yy-7<=b+desc)||overlap(origin.box,labelBox))continue;
        if(!firstClear){
          firstClear=[a,b];
          if(!crossesTrace(labelBox)){drawnLabels.push(firstClear);return firstClear;}
        }
        if(crossesTrace(labelBox)||markerBounds.some(m=>overlap(m,labelBox)))continue;
        const distance=(a-X)**2+(b-Y)**2;
        if(distance<best){alternate=[a,b];best=distance;}
      }
      if(alternate||firstClear){const pos=alternate||firstClear;drawnLabels.push(pos);return pos;}
      const a=clamp(X+right*size*4,L+half+3,R-half-3),b=index===0?T+asc+3:B-desc-3;
      drawnLabels.push([a,b]);return[a,b];
    }
    for(const [i,[k,z,hue]] of entries.entries()){
      if(!z||!fin(v(z.x))||!fin(v(z.y)))continue;
      if(!inside(z)){off.push(k);continue;}
      const X=x(z.x),Y=y(z.y),s=small?5.7:7.2,[U,V]=place(X,Y,i);
      svg+=`<g data-point="${k}" data-world-x="${v(z.x)}" data-world-y="${v(z.y)}" data-exact-x="${safe(z.x.exact??v(z.x))}" data-exact-y="${safe(z.y.exact??v(z.y))}">`;
      if(i===0)svg+=`<circle cx="${n(X)}" cy="${n(Y)}" r="${s}" fill="#fffbe6" stroke="${hue}" stroke-width="2.35"/><circle cx="${n(X)}" cy="${n(Y)}" r="${s*.37}" fill="${hue}"/>`;
      else svg+=`<path d="M${n(X)} ${n(Y-s-1.9)}l${n(s+1.9)} ${n(s+1.9)}l${n(-s-1.9)} ${n(s+1.9)}l${n(-s-1.9)} ${n(-s-1.9)}Z" fill="none" stroke="${hue}" stroke-width="2.04"/>`;
      svg+=label(U,V,k,{size:fs,weight:800,color:hue,data:at('data-point-label',k)});
      if(i===1)svg+=`<circle data-b-grip="${degenerate?'coincident':'true'}"${o.interactiveBase===true?' data-grip-kind="marker"':''} cx="${n(X)}" cy="${n(Y)}" ${hitDisk} aria-hidden="true"/>`;
      if(o.interactiveBase===true){
        if(i===0)svg+=`<circle data-a-grip="true" data-grip-kind="marker" cx="${n(X)}" cy="${n(Y)}" ${hitDisk} aria-hidden="true"/>`;
        grips.push({k,U,V});
      }
      svg+='</g>';
      parts.push(`${k} 点 (${z.x.exact??v(z.x)}, ${z.y.exact??v(z.y)})在图窗中。`);
    }
    // Keep the original A/B label placement and hit targets. The O
    // notation is still painted in its old layer, but when a later line
    // crosses it choose another existing lower-side origin candidate
    // that avoids the actual drawn paths *and* the placed A/B labels.
    function originLineCrosses(box){
      const pad=2.2,l=box.left-pad,r=box.right+pad,t=box.top-pad,b=box.bottom+pad;
      return traces.some(([[ax,ay],[bx,by]])=>{
        let start=0,end=1;
        for(const [p,q,lower,upper] of [[ax,bx,l,r],[ay,by,t,b]]){
          const d=q-p;
          if(!d){if(p<lower||p>upper)return false;continue;}
          const s=(lower-p)/d,e=(upper-p)/d;
          start=Math.max(start,Math.min(s,e));end=Math.min(end,Math.max(s,e));
          if(start>end)return false;
        }
        return true;
      });
    }
    if(originLineCrosses(origin.box)){
      const letterBoxes=drawnLabels.map(([a,b])=>({left:a-fs*.45,right:a+fs*.45,top:b-asc,bottom:b+desc}));
      clearOrigin:for(const ring of [1,1.5,2,3])for(const side of [-1,1]){
        const z=originAt(side,ring);
        if(markerBounds.some(b=>overlap(b,z.box))||letterBoxes.some(b=>overlap(b,z.box))||crossesTrace(z.box))continue;
        const ink=label(z.x,z.y,'O',{size:originFont,weight:710,color:C.quiet,anchor:z.anchor});
        svg=svg.slice(0,originAtInk)+ink+svg.slice(originAtInk+originInk.length);
        break clearOrigin;
      }
    }
    // The existing A/B visible marks stay exactly where the mathematical
    // coordinates put them. Separate transparent label handles let A and
    // B be selected individually even at h=0 without inventing a gap.
    if(grips.length){
      svg+='<g data-secant-letter-grips="true" aria-hidden="true">';
      for(const {k,U,V} of grips)svg+=`<circle data-${k.toLowerCase()}-grip="label" data-grip-kind="label" cx="${n(U)}" cy="${n(V-(asc-desc)/2)}" ${hitDisk}/>`;
      svg+='</g>';
    }
    const pointsInView=!degenerate&&inside(p)&&inside(b),
      spacing=pointsInView?Math.hypot(x(p.x)-x(b.x),y(p.y)-y(b.y)):Infinity,
      distance=spacing*clientScale,near=distance<3.5;
    const baseCaption=off.length?`${off.join(' / ')} 点在图窗外`:degenerate?'h = 0：两点重合，没有割线':near?nearCaption:observedCaption;
    const titleHead=parts.join('');
    svg+=label(w*.5,h-(th?30:17),baseCaption,{size:small?14.9:18,color:C.quiet,
      data:off.length?at('data-offscreen',off.join(',')):near?at('data-near-coincident','true')+at('data-centres-css-px',distance):
        (degenerate?at('data-exact-coincident','true'):at('data-observed-caption','true'))});
    // Coincident mathematical lines and distinct lines that are too close
    // to resolve at this actual SVG scale are not the same observation.
    const sameLine=!!(observed&&theory&&q.secant.slope.exact===th.tangent.slope.exact&&q.secant.intercept.exact===th.tangent.intercept.exact);
    const inkSegment=s=>s.map(z=>[n(x(z.x)),n(y(z.y))]);
    function gap(p,a,b){
      const dx=b[0]-a[0],dy=b[1]-a[1],length=dx*dx+dy*dy;
      const t=length?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length,0,1):0;
      return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
    }
    let lineGap=Infinity;
    if(observed&&theory&&!sameLine){
      const [a,b]=inkSegment(q.secant.segment),[c,d]=inkSegment(th.tangent.segment);
      lineGap=Math.max(gap(a,c,d),gap(b,c,d),gap(c,a,b),gap(d,a,b));
    }
    const theoryNoteFor=scale=>!th?'':!th.exists?'左、右斜率不同，不存在共同切线':
      sameLine?'割线与理论切线重合，来源不同':lineGap*scale<1?'两线图上难分，精确斜率不同':'虚线是理论切线，不是已观测割线';
    const theoryNote=theoryNoteFor(clientScale);
    if(th)svg+=label(w*.5,h-10,theoryNote,{size:small?13.3:16.6,color:C.tangent,data:at('data-theory-caption','revealed')});
    const fontKey=small?14.2:18,ix=L;
    svg+=line(ix,30,ix+(small?16:24),30,{color:C.curve,width:3.2});
    svg+=label(ix+(small?22:31),35,abs?'y = |x|':'y = x²',{size:fontKey,anchor:'start',color:C.curve});
    const sx=ix+(small?114:165);
    if(observed){svg+=line(sx,30,sx+(small?14:22),30,{color:C.secant,width:2.75});svg+=label(sx+(small?19:28),35,'割线',{size:fontKey,anchor:'start',color:C.secant});}
    if(theory){const x=sx+(small?88:132);svg+=line(x,30,x+(small?15:22),30,{color:C.tangent,width:2.75,dash:'6 4'});
      svg+=label(x+(small?21:27),35,'理论切线',{size:fontKey,anchor:'start',color:C.tangent});}
    const titleFor=(s,note=theoryNote)=>titleHead+s+'。'+(note?note+'。':'');
    return{svg,title:titleFor(baseCaption),titleFor,theoryNoteFor,spacing,shown:!!th,secant:!!observed};
  }
  function draw(host,o={}){
    if(!host||typeof host!=='object')return null;
    const d=suit(host,o),svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS,
      viewBox=`0 0 ${d.w} ${d.h}`,viewport=()=>svg?host:host.querySelector?.('svg');
    let ref=ids.get(host);if(!ref){ref='secantplot-'+(++serial);ids.set(host,ref);}
    function fit(el){
      if(el?.getAttribute?.('viewBox')!==viewBox)return null;
      const box=el.getBoundingClientRect?.();
      // meet uses the lesser viewport ratio. Letterbox offsets cancel in the centre distance.
      return box?.width>0&&box?.height>0?Math.min(box.width/d.w,box.height/d.h):null;
    }
    const width=host.clientWidth||host.parentElement?.clientWidth,scale=fin(width)&&width>0?width/d.w:1,
      ownHeight=svg&&host.clientHeight>0?host.clientHeight/d.h:scale,measured=fit(viewport());
    let applied=measured??Math.min(scale,ownHeight);
    const r=diagram(o,d,ref,applied),a={viewBox,preserveAspectRatio:'xMidYMid meet',role:'img','aria-label':r.title,'font-family':fonts,
      'data-unit':d.u,'data-theory-visible':String(r.shown),'data-sec-visible':String(r.secant)};
    if(svg){for(const [k,v] of Object.entries(a))host.setAttribute?.(k,v);host.innerHTML=r.svg;}
    else host.innerHTML=`<svg xmlns="${NS}"${Object.entries(a).map(([k,v])=>at(k,v)).join('')}>${r.svg}</svg>`;
    function refreshCaption(){
      const el=viewport(),next=fit(el);
      if(next===null||next===applied)return;
      applied=next;
      // Keep 44 CSS pixels across on a resize, including a true h=0.
      for(const disk of el.querySelectorAll?.('[data-a-grip],[data-b-grip]')??[])
        disk.setAttribute('r',String(n(22/next)));
      if(!fin(r.spacing))return;
      const mark=el.querySelector?.('[data-near-coincident]')??el.querySelector?.('[data-observed-caption]');
      if(!mark)return;
      const distance=r.spacing*next,near=distance<3.5,caption=near?nearCaption:observedCaption;
      const theoryMark=el.querySelector?.('[data-theory-caption]'),note=r.theoryNoteFor(next);
      let changed=false;
      if(mark.textContent!==caption){mark.textContent=caption;changed=true;}
      if(theoryMark&&theoryMark.textContent!==note){theoryMark.textContent=note;changed=true;}
      if(changed)el.setAttribute('aria-label',r.titleFor(caption,note));
      if(near){
        mark.setAttribute('data-near-coincident','true');
        mark.setAttribute('data-centres-css-px',String(distance));
        mark.removeAttribute('data-observed-caption');
      }else{
        mark.setAttribute('data-observed-caption','true');
        mark.removeAttribute('data-near-coincident');
        mark.removeAttribute('data-centres-css-px');
      }
    }
    if(measured===null)refreshCaption();
    return{info:{layout:d===sizes.compact?'compact':'wide',unit:d.u,viewport:pane},refreshCaption};
  }
  function render(host,o){return draw(host,o)?.info??null;}
  function mount(host){
    let frame=null,last=null;
    // The graph can be much narrower than the viewport (two-column class
    // layout or fullscreen parent). Re-select the actual graph layout only
    // when its host crosses the size boundary; otherwise keep its nodes.
    const refresh=()=>{
      if(!frame||!last)return;
      const layout=suit(host,last)===sizes.compact?'compact':'wide';
      if(frame.info.layout!==layout)frame=draw(host,last);
      else frame.refreshCaption();
    };
    const observer=host?.nodeType===1&&typeof root.ResizeObserver==='function'?
      new root.ResizeObserver(refresh):null;
    observer?.observe(host);
    if(!observer)root.addEventListener?.('resize',refresh);
    return Object.freeze({render:payload=>{
      last=payload??{};frame=draw(host,last);return frame?.info??null;
    },destroy:()=>{
      observer?.disconnect();
      if(!observer)root.removeEventListener?.('resize',refresh);
      frame=null;last=null;if(host)host.innerHTML='';
    }});
  }
  return Object.freeze({render,mount});
});
