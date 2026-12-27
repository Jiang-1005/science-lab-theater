/* Classroom 2D cold-front model. The front locator and the parcel endpoint
 * consume one Core snapshot. No clouds, rainfall, field forecast or
 * extrapolation beyond the idealised common-lift comparison. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ColdFrontDiagram=api;
})(globalThis,function build(){
  'use strict';
  const NS='http://www.w3.org/2000/svg',font='system-ui, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const layouts={wide:{w:836,h:584,L:73,R:733,gT:70,gB:185,sT:283,sB:494,fs:17},compact:{w:426,h:545,L:47,R:348,gT:61,gB:157,sT:253,sB:463,fs:14.3}};
  const colors={ink:'#2b4b56',mute:'#516d73',cold:'#3c719c',edge:'#39729c',warmer:'#a25c41',
    up:'#a5543c',neutral:'#739394',one:'#296975',two:'#915538',paper:'#fbfcf3'};
  const ids=new WeakMap();let next=0;
  const n=x=>Number(x.toFixed(10)),safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const att=(k,v)=>` ${k}="${safe(v)}"`,clamp=(a,b,c)=>Math.min(c,Math.max(b,a)),fin=x=>typeof x==='number'&&Number.isFinite(x);
  const number=x=>fin(x)?String(Number(x.toPrecision(9))):'—';
  const given=(x,force=false)=>(force||fin(x)&&Number(number(x))!==x?'≈ ':'')+number(x);
  function text(x,y,s,p={}){
    return `<text x="${n(x)}" y="${n(y)}" text-anchor="${p.anchor||'middle'}" font-size="${p.size||17}" font-weight="${p.weight||620}" fill="${p.color||colors.ink}"${p.data||''}>${safe(s)}</text>`;
  }
  function line(x1,y1,x2,y2,o={}){
    return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"${att('stroke',o.color||colors.neutral)}${att('stroke-width',o.width||1.1)} stroke-linecap="round"${o.dash?att('stroke-dasharray',o.dash):''}${o.data||''}/>`;
  }
  const ppoints=p=>p.map(([x,y])=>`${n(x)},${n(y)}`).join(' ');
  function arrow(x1,y1,x2,y2,hue,spec){
    const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
    if(!len)return'';
    const ux=dx/len,uy=dy/len,vx=-uy,vy=ux,s=Math.min(spec.head,len*.32),w=Math.min(spec.width,len*.13),sw=Math.min(spec.shaft,len*.075);
    const at=(q,l)=>[x1+ux*q+vx*l,y1+uy*q+vy*l];
    return `<polygon points="${ppoints([at(0,-sw),at(len-s,-sw),at(len-s,-w),[x2,y2],at(len-s,w),at(len-s,sw),at(0,sw)])}" fill="${hue}"${spec.data||''}/>`;
  }
  function validate(q){return q?.ok&&fin(q.params?.front)&&fin(q.params?.lift)&&q.viewport?.xMinKm===0&&q.viewport?.xMaxKm===60&&q.viewport?.heightMinM===0&&q.viewport?.heightMaxM===2000;}
  function layout(host,o){
    if(typeof o.compact==='boolean')return o.compact?layouts.compact:layouts.wide;
    const w=host.clientWidth||host.parentElement?.clientWidth;
    return fin(w)&&w>0&&w<595?layouts.compact:layouts.wide;
  }
  function drawing(o,a,id){
    const q=o.solution??o.model??o.live,ok=validate(q),revealed=ok&&o.revealed===true,small=a===layouts.compact;
    const {w,h,L,R,gT,gB,sT,sB,fs}=a,C=colors,span=R-L;
    const name=small?18.4:24;
    const x=k=>L+span*k/60,y=z=>sB-(sB-sT)*z/2000;
    if(!ok)return{html:`<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="16" fill="${C.paper}" stroke="#dfe9e0"/>`+text(w*.5,h*.48,'请先应用有效条件',{size:name,color:C.mute}),description:'没有可画的有效条件',revealed:false,front:null,lift:null};
    const F=q.params.front,H=q.params.lift,X=x(F),tipX=x(F+1.7-7.6*H/2000),tipY=y(H),leftTop=x(F-7.6),startX=x(F+1.7);
    const thermalAlias=['a','b'].some(k=>q.groups?.[k]?.lcl>0&&number(q.params.temperature)===number(q.groups[k].dewPoint));
    const subject=`地面俯视和剖面共用横轴 0 到 60 公里。冷锋在 ${number(F)} 公里，蓝色三角朝右侧暖气团。`+
      (H===0?'本题未抬升。':`同一暖空气团名义抬升到 ${given(H)} 米，指向上方和冷侧；剖面的竖向被夸张。`);
    let html=`<defs>
      <linearGradient id="${id}-cold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#edf6fa"/><stop offset="1" stop-color="#c1dde9"/></linearGradient>
      <linearGradient id="${id}-warm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff5df"/><stop offset="1" stop-color="#f4d3b5"/></linearGradient>
      <linearGradient id="${id}-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffef4"/><stop offset="1" stop-color="#f0f7ee"/></linearGradient>
      <pattern id="${id}-soil" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-2 8L8 -2M2 12L12 2" stroke="#af977a" opacity=".32" stroke-width=".7"/></pattern>
      <clipPath id="${id}-section-air"><rect x="${L}" y="${sT}" width="${span}" height="${sB-sT}"/></clipPath>
      </defs><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="${small?13:18}" fill="url(#${id}-paper)" stroke="#dbe9e0"/>`;
    html+=text(L,small?33:39,'地面俯视',{size:name,weight:800,anchor:'start'});
    html+=text(R,small?33:39,`锋线 ${number(F)} km`,{size:small?16:20,weight:720,anchor:'end',color:C.edge,data:att('data-front-readout','km')});
    html+=`<g data-panel="ground" data-front-x="${n(X)}"><rect data-cold-side="left" x="${L}" y="${gT}" width="${n(X-L)}" height="${gB-gT}" fill="url(#${id}-cold)"/>
      <rect data-warm-side="right" x="${n(X)}" y="${gT}" width="${n(R-X)}" height="${gB-gT}" fill="url(#${id}-warm)"/>
      <rect x="${L}" y="${gT}" width="${R-L}" height="${gB-gT}" fill="none" stroke="#99b3ae" stroke-width="1.12"/>`;
    // The small steel/amber labels describe sides, not moving measured wind.
    const coldName=small&&F<13?'冷侧':'冷气团',warmName=small&&F>47?'暖侧':'暖气团';
    html+=text((L+X)*.5,gT+(small?30:37),coldName,{size:small?16.5:20.5,color:C.cold,weight:750});
    html+=text((X+R)*.5,gT+(small?30:37),warmName,{size:small?16.5:20.5,color:C.warmer,weight:750});
    html+=line(X,gT,X,gB,{color:C.edge,width:small?2.45:3.22,data:att('data-front','ground')+att('data-front-km',F)});
    for(const [,dy] of [0,1,2,3].entries()){
      const basey=gT+(gB-gT)*(.16+dy*.215),hh=small?5.2:6.8,tip=X+(small?9.4:13.0);
      html+=`<polygon data-triangle="${dy}" data-front-x="${n(X)}" data-tip-x="${n(tip)}" points="${ppoints([[X,basey-hh],[tip,basey],[X,basey+hh]])}" fill="${C.cold}"/>`;
    }
    const cLeft=x(Math.max(2,F-15)),cRight=x(F-2.6),cy=gB-(small?30:35);
    html+=arrow(cLeft,cy,cRight,cy,C.cold,{head:small?10:13,width:small?5:6.5,shaft:small?1.45:1.75,data:att('data-advance','conceptual')});
    if(!small||F>16)html+=text((cLeft+cRight)*.5,cy+19,'锋面推进',{size:small?12.5:15.5,color:C.cold});
    html+='</g>';
    const tickPad=small?20:23,locatorNearTick=Math.abs(F-Math.round(F/10)*10)<=1;
    for(let km=0;km<=60;km+=10){
      const P=x(km);
      html+=line(P,gB,P,gB+6,{data:att('data-ground-km',km)});
      html+=text(P,gB+tickPad,km,{size:fs,color:C.mute});
    }
    html+=text(R+(small?29:40),gB+tickPad,'km',{size:fs,color:C.mute});
    const labelY=small?213:239,subtitleY=small?234:262;
    // Keep the shared x and original dashed phase; clip only the short
    // numeral band, without painting over the axis or using a glyph mask.
    if(locatorNearTick)html+=`<defs><clipPath id="${id}-locator-clearance" clipPathUnits="userSpaceOnUse"><rect x="0" y="${n(gB+tickPad+3.5)}" width="${w}" height="${n(h-gB-tickPad-3.5)}"/></clipPath></defs>`;
    html+=line(X,gB+7,X,labelY-14,{color:'#7a9a9f',dash:'4 4',width:1.22,data:att('data-shared-front-locator','same-x')+(locatorNearTick?att('clip-path',`url(#${id}-locator-clearance)`):'')});
    html+=text(L,labelY,'锋面剖面',{size:name,weight:800,anchor:'start'});
    html+=text(R,labelY,`竖向夸张`,{size:small?15.2:19,weight:760,anchor:'end',color:C.mute,data:att('data-vertical-exaggeration','true')});
    // Keep the common-lift reading beside the section heading, not over
    // the warm-air name or the parcel itself. The moving geometry still
    // ends at the exact plotted height, even when the two are very close.
    html+=text(L,subtitleY,H===0?'共同抬升 0 m':`共同抬升 ${given(H)} m`,
      {size:small?13.3:16.9,anchor:'start',color:C.up,weight:750,data:att('data-lift-label','m')});
    // Compact header: place T between the title and scale cue, so even
    // a long precise lift datum can use the entire next line.
    html+=text(small?(L+R)*.5:R,small?labelY:subtitleY,`T ${given(q.params.temperature,thermalAlias)} °C`,
      {size:small?13.7:16.9,anchor:small?'middle':'end',color:C.warmer,weight:720});
    html+=`<g data-panel="section" data-front-x="${n(X)}" data-km-per-svg-unit="${60/span}" data-metres-per-svg-unit="${2000/(sB-sT)}">
      <rect x="${L}" y="${sT}" width="${span}" height="${sB-sT}" fill="url(#${id}-warm)"/>
      <polygon data-region="cold-wedge" data-ground-x="${n(X)}" data-top-x="${n(leftTop)}" points="${ppoints([[L,sT],[leftTop,sT],[X,sB],[L,sB]])}" fill="url(#${id}-cold)"/>
      <rect x="${L}" y="${sB}" width="${span}" height="${small?10:12}" fill="#e7dac0"/>
      <rect x="${L}" y="${sB}" width="${span}" height="${small?10:12}" fill="url(#${id}-soil)"/>`;
    for(const m of [0,500,1000,1500,2000]){
      const Y=y(m);
      html+=line(L,Y,R,Y,{color:m===0?'#796a54':'#86a6a5',width:m===0?1.45:.8,dash:m===0?null:'3 4',data:att('data-grid-m',m)});
      html+=line(L-5,Y,L,Y,{color:'#718a89'});
      html+=text(L-9,Y+(small?4:5),m,{size:fs,color:C.mute,anchor:'end'});
    }
    html+=text(L-8,sT-(small?8:10),'m',{size:fs,color:C.mute,anchor:'end'});
    html+=`<path data-front="section" data-ground-x="${n(X)}" data-top-x="${n(leftTop)}" data-ground-y="${sB}" data-top-y="${sT}" d="M${n(X)} ${sB}L${n(leftTop)} ${sT}" stroke="${C.edge}" stroke-width="${small?2.6:3.4}" fill="none"/>`;
    html+=line(X,sB-12,X,sB+13,{color:'#397184',width:1.35,dash:'3 3',data:att('data-ground-projection','true')});
    html+=`<circle cx="${n(X)}" cy="${sB}" r="${small?3.2:4.3}" fill="${C.edge}"/>`;
    // The shared surface x is not the width of the cold wedge higher up.
    // Keep the whole label in the cold side at the top of its glyph box.
    const coldSize=small?15.9:20.7,coldHalf=coldName.length*coldSize/2+(small?3:4);
    const slope=(X-leftTop)/(sB-sT),room=sT+coldSize+(2*coldHalf-(leftTop-L))/slope;
    const coldY=clamp(Math.max(sT+70,room),sT,sB-10);
    const coldEdge=leftTop+slope*(coldY-coldSize-sT);
    const coldX=clamp(L+(X-L)*.40,L+coldHalf,coldEdge-coldHalf);
    html+=text(coldX,coldY,coldName,{size:coldSize,color:C.cold,weight:750,data:att('data-section-region-label','cold')});
    html+=text(R-(R-X)*.43,sT+(small?70:70),small&&F>47?'暖侧':'暖气团',{size:small?15.9:20.7,color:C.warmer,weight:750});
    // A short ideal path at fixed offset on the warm side of the inclined
    // boundary. Endpoint follows exact H, not the two condensation estimates.
    html+=`<g clip-path="url(#${id}-section-air)">`;
    if(H>0){
      html+=`<g data-lift="warm-air" data-start-x="${n(startX)}" data-start-y="${sB}" data-tip-x="${n(tipX)}" data-tip-y="${n(tipY)}" data-lift-m="${H}">`;
      if(Math.hypot(tipX-startX,tipY-sB)>=1.5){
        html+=arrow(startX,sB,tipX,tipY,C.up,{head:small?13:19,width:small?6.7:8.5,shaft:small?1.8:2.4,data:att('data-lift-arrow','true')});
      }
      html+='</g>';
    }
    html+=`<circle data-parcel-end="${H===0?'at-ground':'lifted'}" data-lift-m="${H}" cx="${n(tipX)}" cy="${n(tipY)}" r="${small?3.1:4.0}" fill="#fff7e2" stroke="${C.up}" stroke-width="1.42"/></g>`;
    html+=`<rect x="${L}" y="${sT}" width="${span}" height="${sB-sT}" fill="none" stroke="#94aca4" stroke-width="1.12"/>
      </g>`;
    for(const t of [0,30,60]){
      const Xk=x(t),v=small?12.0:14.5;
      html+=text(Xk,sB+(small?23:27),t===60?'60 km':t,{size:v,color:C.mute,data:att('data-section-km',t)});
    }
    const records=[];
    if(revealed){
      const aX=R+(small?15:25),bX=R+(small?36:56),summary=h-15;
      const groupMap=[['a','A',aX,C.one],['b','B',bX,C.two]];
      for(const [i,[group,label,Xr,hue]] of groupMap.entries()){
        const v=q.groups?.[group];if(!v||!fin(v.lcl))continue;
        // Core resolves the original decimal before Float64 display.  A
        // threshold just above the frame must not be called exactly 2000 m.
        const beyond=!v.lclInView&&Number(number(v.lcl))<=2000;
        const labelValue=beyond?'略高于 2000 m':`${number(v.lcl)} m${v.lclInView?'':' · 图外'}`;
        records.push(beyond?`${label}组近似凝结高度略高于 2000 米，超过图窗上限`:
          `${label}组近似凝结高度 ${number(v.lcl)} 米${v.lclInView?'':'，高于图窗'}`);
        html+=`<g data-lcl="${group}" data-lcl-m="${v.lcl}" data-in-view="${String(v.lclInView===true)}"${beyond?att('data-lcl-display','just-above-frame'):''}>`;
        if(v.lclInView===true){
          const yy=y(v.lcl);
          html+=line(R+1,yy,Xr,yy,{color:hue,width:.92,dash:'3 3',data:att('data-lcl-level','true')});
          if(group==='a')html+=`<circle data-lcl-mark="${group}" cx="${Xr}" cy="${n(yy)}" r="${small?4.1:5.5}" fill="#fdfbf2" stroke="${hue}" stroke-width="1.95"/>`;
          else html+=`<path data-lcl-mark="${group}" d="M${Xr} ${n(yy-5)}L${Xr+5} ${n(yy)}L${Xr} ${n(yy+5)}L${Xr-5} ${n(yy)}Z" fill="#fdfbf2" stroke="${hue}" stroke-width="1.95"/>`;
        }
        // A compact row has two equal-width columns, each with its own
        // leading glyph. Keep the precise numeric string and off-scale cue
        // inside its column instead of starting the B label at 2/3 width.
        const cx=small?(i===0?14:w*.5+7):w*(i===0?.18:.665),cy=summary-5;
        if(group==='a')html+=`<circle cx="${n(cx)}" cy="${cy}" r="4" fill="#fdfbf2" stroke="${hue}" stroke-width="1.7"/>`;
        else html+=`<path d="M${n(cx)} ${cy-4}l4 4l-4 4l-4 -4Z" fill="#fdfbf2" stroke="${hue}" stroke-width="1.7"/>`;
        html+=text(cx+(small?9:12),summary,`${label} ${labelValue}`,{anchor:'start',size:small?(beyond?13.5:14.3):18.1,color:hue,weight:740});
        html+='</g>';
      }
      html+=text(w*.5,h-(small?39:39),'近似凝结高度，不是降雨预测',{size:small?13.7:17.0,color:C.mute,weight:650});
    }else{
      html+=text(w*.5,h-(small?24:24),'先比较两组，再核对近似凝结高度',{size:small?14.4:18.1,color:C.mute,weight:650});
    }
    return{html,description:subject+(records.length?records.join('；')+'。此模型不预测降雨。':''),revealed,front:F,lift:H};
  }
  function render(host,o={}){
    if(!host||typeof host!=='object')return null;
    const a=layout(host,o),svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS;
    let ref=ids.get(host);if(!ref){ref='coldfront-'+(++next);ids.set(host,ref);}
    const d=drawing(o,a,ref);
    const at={viewBox:`0 0 ${a.w} ${a.h}`,preserveAspectRatio:'xMidYMid meet','font-family':font,role:'img','aria-label':d.description,
      'data-lcl-revealed':String(d.revealed),'data-unit-x':'km','data-unit-y':'m','data-front-km':d.front??'','data-lift-m':d.lift??''};
    if(svg){for(const [k,v] of Object.entries(at))host.setAttribute?.(k,v);host.innerHTML=d.html;}
    else host.innerHTML=`<svg xmlns="${NS}"${Object.entries(at).map(([k,v])=>att(k,v)).join('')}>${d.html}</svg>`;
    return a===layouts.compact?'compact':'wide';
  }
  return Object.freeze({render});
});
