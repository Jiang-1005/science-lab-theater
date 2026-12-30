/* Earth-facing orthographic moon disk. The illuminated path is literal spherical geometry. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.MoonPhaseEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function moonPhaseEvidence(){
  'use strict';
  const cache=new WeakMap(),saved=new WeakSet(),empty=Object.freeze([]);
  const D=Object.freeze({x:160,y:132,r:92,w:320,h:272});
  const phases={new:'新月',crescent:'月牙',quarter:'半月',gibbous:'凸月',full:'满月',
    'waxing-crescent':'眉月','first-quarter':'上弦月','waxing-gibbous':'盈凸月',
    'waning-gibbous':'亏凸月','last-quarter':'下弦月','third-quarter':'下弦月','waning-crescent':'残月'};
  const ink={ink:'#213e56',quiet:'#4a6374',line:'#cbdbe5',accent:'#5b4c89'};
  const supers='⁰¹²³⁴⁵⁶⁷⁸⁹',numberRe=/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i;
  const fin=Number.isFinite,inRange=(n,a,b)=>fin(n)&&n>=a&&n<=b;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  let serial=0;
  function parse(s){
    if(typeof s!=='string'||s.length>210||!numberRe.test(s))return null;
    const [base,power]=s.toLowerCase().split('e'),[w,f='']=base.split('.'),e=Number(power??0);
    if(Math.abs(e)>180)return null;
    return {n:BigInt(w+f),e:e-f.length};
  }
  function exactSame(a,b,to=null){
    const A=parse(a),B=parse(b);if(!A||!B)return false;
    const e=Math.min(A.e,B.e,0),n=A.n*10n**BigInt(A.e-e),m=B.n*10n**BigInt(B.e-e);
    return to===null?n===m:n+m===BigInt(to)*10n**BigInt(-e);
  }
  function shape(solution,mirror=false){
    const s=solution,v=s?.view,a=s?.params?.angle;
    if(s?.ok!==true||!inRange(a,0,360)||!parse(s.angleExact)||Number(s.angleExact)!==a||
      !inRange(s.visibleFraction,0,1)||!inRange(s.darkFraction,0,1)||
      Math.abs(s.visibleFraction+s.darkFraction-1)>2e-14||s.surfaceLitFraction!==.5||
      !v||!['left','right','none'].includes(v.brightSide))return null;
    const isNew=v.isNew??s.phase==='new',isFull=v.isFull??s.phase==='full';
    if(typeof isNew!=='boolean'||typeof isFull!=='boolean'||isNew&&isFull||
      (isNew!==((exactSame(s.angleExact,'0')||exactSame(s.angleExact,'360'))))||
      (isFull!==exactSame(s.angleExact,'180')))return null;
    if(isNew||isFull){
      if(v.terminator!==null||v.brightSide!=='none'||
        (isNew?(s.visibleFraction!==0||s.darkFraction!==1):(s.visibleFraction!==1||s.darkFraction!==0)))return null;
    }else if(!inRange(v.terminator,-1,1)||v.brightSide==='none'||!(s.visibleFraction>0&&s.darkFraction>0)||
      Math.abs((1-(v.brightSide==='right'?1:-1)*v.terminator)/2-s.visibleFraction)>2e-14)return null;
    const side=v.brightSide==='none'?'none':mirror===true?(v.brightSide==='left'?'right':'left'):v.brightSide;
    const phase=Object.hasOwn(phases,s.phase)?s.phase:isFull?'full':isNew?'new':
      s.visibleFraction===.5?'quarter':s.visibleFraction<.5?'crescent':'gibbous';
    return Object.freeze({angle:s.angleExact,projectedAngle:a,phase,lit:s.visibleFraction,dark:s.darkFraction,
      surface:s.surfaceLitFraction,side,physicalSide:v.brightSide,
      terminator:v.terminator===null?null:v.terminator*(mirror===true?-1:1),isNew,isFull,mirror:mirror===true});
  }

  const p=n=>String(Object.is(n,-0)?0:n);
  function lighting(q){
    if(q.isNew)return null;
    if(q.isFull)return {tag:'circle',attrs:'cx="'+D.x+'" cy="'+D.y+'" r="'+D.r+'"',d:null};
    // y is perpendicular to the projected light direction. At each y the
    // apparent limb is ±sqrt(r²−y²); the terminator is the same with the
    // horizontal factor returned by the core. Its two axes share that y.
    const top=D.y-D.r,bottom=D.y+D.r,outer=q.side==='right'?1:0,inner=q.terminator>0?0:1;
    const rx=Math.abs(q.terminator)*D.r;
    const d='M'+D.x+' '+top+' A'+D.r+' '+D.r+' 0 0 '+outer+' '+D.x+' '+bottom+
      (rx===0?' L'+D.x+' '+top:' A'+p(rx)+' '+D.r+' 0 0 '+inner+' '+D.x+' '+top)+' Z';
    return {tag:'path',attrs:'d="'+d+'"',d};
  }
  function geometry(solution,{mirror=false}={}){
    const q=shape(solution,mirror);if(!q)return null;
    return Object.freeze({...q,disk:D,light:lighting(q)});
  }
  function guess(x){return x==='shadow'||x==='view'?x:null;}
  function create(){
    let slots=[null,null];
    function getRecords(solution){
      const all=slots.filter(Boolean);
      if(solution===undefined)return Object.freeze(all);
      const q=shape(solution);return Object.freeze(q?all.filter(r=>exactSame(r.angle,q.angle)):[]);
    }
    function record(solution,{mirror=false,slot}={}){
      const q=shape(solution,mirror),old=getRecords();
      if(!q)return Object.freeze({ok:false,code:'invalid',entries:old});
      if(old.some(r=>exactSame(r.angle,q.angle)&&r.mirror===q.mirror))return Object.freeze({ok:false,code:'duplicate',entries:old});
      const i=slot===undefined?slots.indexOf(null):slot===1?0:slot===2?1:-2;
      if(i<0)return Object.freeze({ok:false,code:i===-1?'full':'invalid-slot',entries:old});
      const entry=Object.freeze({...q,slot:i+1});saved.add(entry);slots[i]=entry;
      return Object.freeze({ok:true,entry,entries:getRecords()});
    }
    function clear(slot){
      if(slot===undefined){const n=getRecords().length;slots=[null,null];return n;}
      if(slot!==1&&slot!==2)return 0;
      const had=!!slots[slot-1];slots[slot-1]=null;return had?1:0;
    }
    return Object.freeze({record,getRecords,clear,render:(host,opt={})=>render(host,{...opt,records:getRecords()})});
  }
  function model({solution,mirror=false,prediction,checked=false,records,showMethod=false}={}){
    const q=shape(solution,mirror);
    if(!q)return {ok:false};
    const p=guess(prediction),revealed=checked===true&&p!==null;
    const seen=new Set(),notes=[];
    for(const r of Array.isArray(records)?records:[]){
      if(!r||!saved.has(r)||seen.has(r.slot))continue;
      seen.add(r.slot);notes.push(r);
    }
    notes.sort((a,b)=>a.slot-b.slot);
    let contrast=null;
    if(notes.length===2){
      const [a,b]=notes;
      const sameAngle=exactSame(a.angle,b.angle),sameArea=sameAngle||exactSame(a.angle,b.angle,360);
      const opposite=a.side!=='none'&&b.side!=='none'&&a.side!==b.side;
      contrast={sameAngle,sameArea,opposite,bothSameMirror:a.mirror===b.mirror};
    }
    return {ok:true,q,prediction:p,checked:revealed,correct:revealed?p==='view':null,
      records:notes,contrast,showMethod:revealed&&showMethod===true};
  }

  const power=e=>String(e).replace('-','⁻').replace(/\d/g,i=>supers[+i]);
  function percentage(f){
    const pct=f*100;
    if(pct===0)return '0%';
    if(pct<.001){
      const [n,e]=pct.toExponential(3).split('e');
      return Number(n)+'×10'+power(+e)+'%';
    }
    return Number(pct.toPrecision(5))+'%';
  }
  function visible(q){
    const lit=percentage(q.lit);
    if(!q.isFull&&lit==='100%')return '接近 100%';
    if(lit==='50%'&&q.terminator){
      // Raw angle preserves the sign even when the fraction rounds to one
      // half. Mirroring reverses both the bright side and the terminator.
      const belowHalf=q.side==='right'?q.terminator>0:q.terminator<0;
      return belowHalf?'略低于 50%':'略高于 50%';
    }
    return lit;
  }
  function shortAngle(q){
    const n=q.projectedAngle;
    if(q.angle===String(n))return q.angle;
    if(n>0&&n<.001){const [m,e]=n.toExponential(3).split('e');return Number(m)+'×10'+power(+e);}
    return '约 '+Number(n.toPrecision(7));
  }
  function sideName(q){
    return q.isNew?'无亮面投影':q.isFull?'整个视盘亮':q.side==='right'?'亮在右侧':'亮在左侧';
  }
  // Project orthographic sphere normals into the very same classroom light as
  // the physical model. Nx is encoded in R as (Nx+1)/2, Nz in G as Nz.
  // This is a teaching light law, not a photometric forecast of the real Moon.
  // Nothing in this mask decides the terminator, a reading or record authority.
  function sphereLight(q,id){
    const {x,y,r}=D,box=' x="'+(x-r)+'" y="'+(y-r)+'" width="'+(2*r)+'" height="'+(2*r)+'"';
    // q.terminator retains the sign even at fractions that round to 0.5.
    const sx=(q.side==='left'?-1:1)*2*Math.sqrt(q.lit)*Math.sqrt(q.dark),
      sz=q.isFull?1:(q.side==='left'?1:-1)*q.terminator,
      mask=id+'incidence',filter=id+'normal-dot-sun';
    return {
      defs:'<filter id="'+filter+'" filterUnits="userSpaceOnUse"'+box+' color-interpolation-filters="sRGB">'+
        '<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  '+p(2*sx)+' '+p(sz)+' 0 0 '+p(-sx)+'"/>'+
        '<feComponentTransfer><feFuncA type="gamma" amplitude="-1" exponent=".58" offset="1"/></feComponentTransfer></filter>'+
        '<mask id="'+mask+'" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse"'+box+' style="mask-type:alpha">'+
        '<image href="../astronomy/moon-phase-normal-basis.png"'+box+' preserveAspectRatio="none" filter="url(#'+filter+')"/></mask>',
      shade:'<rect'+box+' fill="#536371" opacity=".86" mask="url(#'+mask+')" pointer-events="none"/>'
    };
  }
  function svg(q,id,small=false,sphericalLight=false){
    const {x,y,r,w,h}=D,g=lighting(q),ref=k=>'url(#'+id+k+')';
    const surface=g&&sphericalLight===true?sphereLight(q,id):null;
    const disk='<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
    const basic=g?'<'+g.tag+' '+g.attrs+'/>':'';
    const cxform=q.mirror?' transform="translate(320 0) scale(-1 1)"':'';
    // The lunar surface is synchronously rotated in the original 3D stage.
    // Orthographic albedo of that same local +Z face (model right = local +X).
    // The original analytic lighting paths, not the terrain, determine the phase.
    const terrain='<image href="../astronomy/moon-phase-nearside.png" x="'+(x-r)+'" y="'+(y-r)+'" width="'+(2*r)+'" height="'+(2*r)+'" preserveAspectRatio="none" opacity=".76"/>';
    const text=(x,y,label,size,color,align='start')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+
      '" text-anchor="'+align+'" font-weight="690">'+esc(label)+'</text>';
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+w+' '+h+'" aria-label="地球视窗，'+sideName(q)+'，可见亮面 '+visible(q)+
      (q.mirror?'，已镜像':'')+'" data-moon-earth-view="true" data-moon-angle="'+esc(q.angle)+'" data-moon-side="'+q.side+
      '" data-moon-physical-side="'+q.physicalSide+'" data-moon-fraction="'+q.lit+'" data-moon-dark-fraction="'+q.dark+'" data-moon-phase="'+q.phase+
      '" data-moon-mirror="'+q.mirror+'" data-moon-full="'+q.isFull+'" data-moon-new="'+q.isNew+
      '" data-moon-disk-radius="'+r+'" style="display:block;width:100%;height:auto;max-width:'+(small?220:440)+'px;margin-inline:auto;font-family:Noto Sans CJK SC,Microsoft YaHei,sans-serif">'+
      '<defs><linearGradient id="'+id+'paper" x2="0" y2="100%"><stop stop-color="#fcfeff"/><stop offset="1" stop-color="#e8f1f8"/></linearGradient>'+
      '<radialGradient id="'+id+'dark" cx="38%" cy="34%" r="74%"><stop stop-color="#4d687d"/><stop offset="1" stop-color="#2d435c"/></radialGradient>'+
      '<radialGradient id="'+id+'light" cx="44%" cy="39%" r="70%"><stop stop-color="#fffcee"/><stop offset="1" stop-color="#eadcb6"/></radialGradient>'+
      '<clipPath id="'+id+'disk">'+disk+'</clipPath>'+(g?'<clipPath id="'+id+'lit">'+basic+'</clipPath>':'')+(surface?surface.defs:'')+'</defs>'+
      '<g aria-hidden="true"><rect x=".5" y=".5" width="319" height="271" rx="13" fill="'+ref('paper')+'" stroke="#cbdde8"/>'+
      '<circle cx="'+x+'" cy="'+y+'" r="99" fill="none" stroke="#d0dde9" stroke-width="1" stroke-dasharray="2 4"/>'+
      '<circle data-moon-disk="true" cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+ref('dark')+'" stroke="#375265" stroke-width=".8"/>'+
      '<g clip-path="'+ref('disk')+'"><g color="#051d36"'+cxform+'>'+terrain+'</g></g>'+
      (g?'<'+g.tag+' '+g.attrs+' fill="'+(surface?'#fff5db':ref('light'))+'" data-moon-lit="true"'+(q.terminator===null?'':' data-moon-terminator="'+p(q.terminator)+'"')+'/>'+
        '<g clip-path="'+ref('lit')+'">'+(surface?surface.shade:'')+'<g color="#86745c"'+cxform+'>'+terrain+'</g></g>':'')+
      text(13,24,'地球视窗',15,ink.ink)+text(307,23,shortAngle(q)+'°',12,ink.quiet,'end')+
      text(14,253,sideName(q),12,ink.ink)+text(306,253,q.mirror?'镜像 · 只改朝向':'↑ 模型上方',11,ink.quiet,'end')+'</g></svg>';
  }
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,143px),1fr));gap:8px';
  const panel='min-width:0;box-sizing:border-box;border:1px solid '+ink.line+';border-radius:10px;background:#fbfdff;padding:8px 10px;overflow-wrap:anywhere';
  const note='margin:4px 0 0;color:'+ink.quiet+';line-height:1.45';
  function readings(q){
    const tiny=!q.isFull&&!q.isNew&&2*Math.min(q.lit,q.dark)*D.r<1;
    return '<div style="'+grid+'"><div style="'+panel+'" data-moon-surface-lit="0.5"><small>月球整个表面</small><div style="font-size:1.18em;font-weight:760">一半受光</div></div>'+
      '<div style="'+panel+'" data-moon-earth-lit="'+q.lit+'"><small>地球所见月盘 · '+esc(phases[q.phase])+'</small><div style="font-size:1.22em;font-weight:780;color:'+ink.accent+'">'+
      visible(q)+'</div></div></div>'+
      (tiny?'<p data-moon-subpixel="true" style="'+note+';font-size:.84em">'+(q.lit<q.dark?
        '亮缘很细，视窗里可能看不清，但亮面并非零。':'还剩很细的暗缘，不能看成整圆都亮。暗面约 '+percentage(q.dark)+'。')+'</p>':'')+
      '<p style="'+note+';font-size:.85em">暗面轮廓特意可见，供对照，不表示肉眼一定看得见。</p>';
  }
  function explanation(m,nativeObserverGuide=false){
    if(!m.checked)return '';
    return '<div data-moon-explanation="'+(m.correct?'matches':'rethink')+'" style="'+panel+';margin:7px 0">'+
      '<strong>'+(m.correct?'预测相符。':'这次要换一种解释。')+'</strong><p style="'+note+'">普通月相模型中，太阳照亮月球的一半（不含月食）。月球位置改变时，地球看见的受光面份额不同，不是地球挡光。</p>'+
      (m.showMethod?'<p style="'+note+'" data-moon-method="true">转到 90° 和 270° 对照：都是半亮，却亮在不同侧。'+(nativeObserverGuide?'蓝虚箭是地球看月球的方向，不是太阳光。':'也可关掉全景中的地球外观，视窗比例不会变。')+'这里只模拟普通月相，不解释日月食。</p>':'')+'</div>';
  }
  function recordsHtml(m,id,review,sphericalLight){
    if(!m.records.length)return '<p data-moon-record-count="0" style="'+note+';font-size:.86em">记录区没有预填。可亲手留下两个想比较的角度。</p>';
    const o=m.contrast;
    let comparison='';
    if(o?.sameAngle&&!o.bothSameMirror)comparison='只换了镜像：亮面大小不变；有方向时，左右会互换。';
    else if(o?.sameArea&&!o.bothSameMirror&&!o.opposite&&m.records.every(r=>r.physicalSide!=='none')&&m.records[0].physicalSide!==m.records[1].physicalSide)
      comparison='亮面比例相同，实际亮侧相反；镜像不同，所以图示亮侧同向。';
    else if(o?.sameArea&&o.opposite)comparison='这两次亮面比例相同，亮的位置在相反侧。';
    else if(o?.sameArea)comparison='这两次亮面比例相同。';
    else if(o)comparison='这两次月球表面的受光份额都还是一半，再比较地球看见的比例。';
    return '<div data-moon-record-count="'+m.records.length+'" style="margin-top:8px"><div style="'+grid+'">'+m.records.map(q=>
      '<div style="'+panel+'" data-moon-record-slot="'+q.slot+'"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px">'+
      (typeof review==='boolean'?'<button type="button" data-moon-review-slot="'+q.slot+'" data-moon-review-angle="'+esc(q.angle)+'" data-moon-review-mirror="'+q.mirror+'"'+(review?'':' disabled')+' style="font-size:inherit;font-weight:700;padding:0 4px;min-height:44px;border:0;background:transparent;color:#206388;text-decoration:underline;text-underline-offset:2px">回看记录 '+q.slot+'</button>':'<strong>记录 '+q.slot+'</strong>')+
      '<span style="color:'+ink.accent+'">亮 '+visible(q)+'</span></div>'+
      svg(q,id+'r'+q.slot+'-',true,sphericalLight)+'</div>').join('')+'</div>'+
      (comparison?'<p data-moon-contrast="true" style="'+note+'">'+comparison+'</p>':'')+'</div>';
  }
  function render(host,opts){
    const m=model(opts);if(!host||typeof host.setAttribute!=='function')return m;
    const old=cache.get(host),id=old?.id??'moon-view-'+(++serial)+'-';
    const html=!m.ok?'<p data-moon-evidence="invalid" role="status">当前没有可核对的月相数据。</p>':
      '<section aria-label="月相地球视窗与记录" data-moon-evidence="'+(m.checked?'checked':'observing')+
      '" style="min-width:0;color:'+ink.ink+';font-size:clamp(13px,2.2vw,15px);line-height:1.42">'+
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,263px),1fr));align-items:center;gap:8px">'+
      svg(m.q,id+'current-',false,opts?.sphericalLight)+'<div>'+readings(m.q)+'</div></div>'+explanation(m,opts?.nativeObserverGuide===true)+recordsHtml(m,id,opts?.review,opts?.sphericalLight)+'</section>';
    if(old?.html!==html){host.innerHTML=html;cache.set(host,{id,html});}
    return m;
  }
  return Object.freeze({model,geometry,render,create});
});
