/* 单界面虚拟光路，2D依核心光线与功率；虚线几何参考绝不冒充透射。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.TotalReflectionEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const source='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=65';
  const textbook='https://openstax.org/books/university-physics-volume-3/pages/1-4-total-internal-reflection';
  const valid=new Set(['matched-index','refraction','critical','total-reflection','threshold-unresolved']);
  const states={'matched-index':'折射率相同，光直行','refraction':'实线穿过界面','critical':'刚到临界，只有沿界的几何参考',
    'total-reflection':'全反射，没有跨界透射','threshold-unresolved':'太接近边界，数值未判定'};
  const stages=['refraction','critical','total-reflection'];
  const stageNames={'refraction':'临界前','critical':'临界点','total-reflection':'临界后'};
  const dataMemo=new WeakMap(),renderMemo=new WeakMap(),diagramMemo=new WeakMap();
  const finite=Number.isFinite;
  const polarizationNames={mixed:'非偏振',s:'s 偏振',p:'p 偏振'};
  const degrees=v=>finite(v)?String(+v.toFixed(3)):'—';
  const subMillidegreeAngle=v=>finite(v)&&v>0&&v<.001?'＜0.001°':null;
  const vec=r=>Array.isArray(r)&&r.length>=2&&r.slice(0,2).every(x=>finite(x)&&Math.abs(x)<=1+1e-10)?
    Object.freeze([r[0],r[1]]):null;
  const tidy=(v,s)=>typeof s==='string'&&s.length<=79&&/^(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)?s:String(v);
  function read(q){
    if(q&&typeof q==='object'&&dataMemo.has(q))return dataMemo.get(q);
    if(!q?.ok||!valid.has(q.regime)||!q.params||!finite(q.angle)||q.angle<0||q.angle>89.9||
      !finite(q.params.n1)||!finite(q.params.n2)||q.params.n1<=0||q.params.n2<=0||
      !finite(q.reflectionAngle)||!q.rays)return null;
    const regime=q.regime,direct=regime==='refraction'||regime==='matched-index',critical=regime==='critical',unclear=regime==='threshold-unresolved';
    const incident=vec(q.rays.incident),refl=vec(q.rays.reflected),trans=vec(q.rays.transmitted),tangent=vec(q.rays.tangent);
    if(!incident||incident[0]<0||incident[1]<=0||refl&&(refl[0]<0||refl[1]>=0)||
      direct&&(!trans||trans[0]<0||trans[1]<=0||!finite(q.transmittedAngle)||!finite(q.transmittedCos)||q.transmittedCos<=0)||
      !direct&&trans||critical&&(!tangent||tangent[0]<=0||tangent[1]!==0)||!critical&&tangent)return null;
    const E=q.energy;
    if(!unclear&&(!E||!finite(E.R)||!finite(E.T)||E.R<0||E.T<0||E.R>1+1e-12||E.T>1+1e-12||
      Math.abs(E.R+E.T-1)>1e-9||!direct&&E.T!==0||direct&&E.T<=0))return null;
    if((critical&&q.mode!=='critical')||(unclear&&E!==null))return null;
    const n1=tidy(q.params.n1,q.paramsExact?.n1),n2=tidy(q.params.n2,q.paramsExact?.n2),
      manualAngle=q.mode==='manual'&&typeof q.paramsExact?.angle==='string'?tidy(q.angle,q.paramsExact.angle):null;
    const polarization=Object.hasOwn(polarizationNames,q.polarization)?q.polarization:'mixed';
    const mediumKey=JSON.stringify([n1,n2]);
    const data=Object.freeze({regime,direct,critical,unclear,angle:q.angle,reflect:q.reflectionAngle,refract:q.transmittedAngle,
      cosine:q.transmittedCos,gapToRight:q.theta2GapTo90,crit:q.criticalAngle,mode:q.mode,
      n1,n2,indexRelation:q.indexRelation,manualAngle,polarization,mediumKey,key:mediumKey+'|'+polarization,near:q.nearThreshold===true,
      incident,refl,trans,tangent,energy:E?Object.freeze({R:E.R,T:E.T}):null});
    if(Object.isFrozen(q)&&Object.isFrozen(q.params)&&Object.isFrozen(q.rays))dataMemo.set(q,data);
    return data;
  }
  const pick=o=>read(o?.snapshot??o?.solution??o?.result??o);
  const sources={section:'二维剖面模型',gaugeChart:'二维模型光路图 · 量角盘机位',chart:'二维模型光路图',
    gauge:'量角盘模型读数',model:'模型读数'};
  function journalEntry(o){
    const entry=pick(o);
    return entry&&Object.hasOwn(sources,o?.modelSource)?{...entry,source:sources[o.modelSource]}:entry;
  }
  const span=(q,notes)=>{
    if(!q||!finite(q.crit))return false;
    const seen=new Set(notes.filter(n=>n.key===q.key).map(n=>n.regime));
    return stages.every(s=>seen.has(s));
  };
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const notes=Array.isArray(args.records)?args.records.map(journalEntry).filter(n=>n&&!n.unclear):[];
    const canCheck=span(q,notes);
    const guessed=args.prediction==='transmit'||args.prediction==='reflect';
    return {ok:true,q,notes,canCheck,showAngles:args.showAngles!==false,showPower:args.showPower===true,showMethod:args.showMethod===true,
      feedback:guessed&&args.checked===true?canCheck?(args.prediction==='reflect'?'correct':'explain'):'pending':null};
  }
  function incidence(q){
    const v=degrees(q.angle);
    if(q.mode==='brewster')return v+'°（布儒斯特角）';
    if(!q.critical&&finite(q.crit)&&v===degrees(q.crit)){
      if(q.regime==='refraction')return '略低于临界角';
      if(q.regime==='total-reflection')return '略高于临界角';
      if(q.unclear)return v+'°（边界待判）';
    }
    return subMillidegreeAngle(q.angle)??v+'°';
  }
  function emergence(q){
    if(q.critical)return '90°（沿界参照）';
    if(!q.direct)return q.unclear?'边界待判':'—';
    if(degrees(q.refract)==='90'&&q.cosine>0)return '略低于 90°';
    return subMillidegreeAngle(q.refract)??degrees(q.refract)+'°';
  }
  const indexBrief=s=>s.length>8?'约 '+degrees(Number(s)):s;
  // Keep both visible labels short, but never let the drawing's rounding
  // claim two accepted, different indices are equal. The comparison comes
  // from the exact model, not from the two rounded or JS Number values.
  function mediaLabelPair(data){
    const keys=['n1','n2'],symbols=['n₁','n₂'],full=keys.map(k=>data[k]),
      numbers=full.map(Number),fromExact=data.indexRelation,
      order=fromExact==='higher-to-lower'?1:fromExact==='lower-to-higher'?-1:
        fromExact==='equal'?0:Math.sign(numbers[0]-numbers[1]);
    const words=p=>numbers.map(n=>String(Number(n.toFixed(p))));
    let p=4,shown=words(p);
    if(order)while(shown[0]===shown[1]&&p<6)shown=words(++p);
    const relationOnly=!!order&&shown[0]===shown[1],simple=full.map(indexBrief),
      diagramCollision=!!order&&Number(simple[0].replace(/^约 /,''))===Number(simple[1].replace(/^约 /,''));
    return Object.fromEntries(keys.map((k,i)=>{
      const arrow=(i===0?order:-order)>0?'>':'<',word=shown[i],
        approximate=word!==full[i],role=symbols[i],relation=role+' '+arrow+' '+symbols[1-i],
        value=(approximate?'≈':'')+word;
      return [k,{stage:relationOnly?relation:p>4?value:role+' '+value,
        diagram:relationOnly?relation:role+' '+(diagramCollision?(approximate?'约 ':'')+word:simple[i]),
        precise:full[i],rounded:approximate,compact:p>4}];
    }));
  }
  const labelMedia=solution=>{const data=read(solution);return data?mediaLabelPair(data):null;};
  const powerFloor=()=>globalThis.TotalReflectionCore?.visualPowerFloor??5e-5;
  // The same display floor as the 3D beams, not a change to model power or angle.
  const weakTransmission=q=>q.direct&&q.energy.T<=powerFloor();
  const weakTransmissionText='极弱透射，图中省略';
  const c={ink:'#214d5a',axis:'#5e8390',outer:'#f5fafc',one:'#e8f3f8',two:'#ecf8f4',incoming:'#9b581d',
    // Same identities as the physical 3D stage: green returns, blue crosses.
    reflect:'#166d57',transit:'#1a697b',reflectFill:'#5da591',transitFill:'#5d8ca2',tan:'#72518e'};
  const F=n=>Object.is(n,-0)?'0':String(n);
  const localNumber=(v)=>+v.toFixed(7);
  function diagram(m){
    if(!m?.ok)return '';
    const q=m.q,W=342,H=249,OX=152,OY=119,left=16,right=326,top=38,bottom=208,media=mediaLabelPair(q);
    const rayLimit=(dx,dy)=>{
      const x=dx>0?(right-OX-2)/dx:dx<0?(left-OX+2)/dx:Infinity;
      const y=dy>0?(bottom-OY-3)/dy:dy<0?(top-OY+3)/dy:Infinity;
      return Math.min(x,y);
    };
    const line=(x,y,xx,yy,attrs)=>'<line x1="'+F(x)+'" y1="'+F(y)+'" x2="'+F(xx)+'" y2="'+F(yy)+'" '+attrs+'/>';
    const rect=(x,y,w,h,a)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" '+a+'/>';
    const text=(x,y,t,a='start',size=12.6,w=660)=>'<text x="'+x+'" y="'+y+'" fill="'+c.ink+'" text-anchor="'+a+
      '" font-size="'+size+'" font-weight="'+w+'">'+esc(t)+'</text>';
    function trace(kind,vec,color,width,incoming=false,dash=false){
      if(!vec)return '';
      const dx=incoming?-vec[0]:vec[0],dy=incoming?-vec[1]:vec[1],L=rayLimit(dx,dy);
      if(!finite(L)||L<=0)return '';
      const X=dx*L,Y=dy*L;
      const attrs='stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"'+
        (dash?' stroke-dasharray="7 5"':'')+' data-ti-ray="'+kind+'" data-normal="'+F(vec[1])+'"';
      let s=incoming?line(X,Y,0,0,attrs):line(0,0,X,Y,attrs);
      // Keep a visually almost tangent beam's arrowhead inside its medium.
      const at=incoming?.71:.69,ax=X*at,ay=Y*at;
      if(!dash&&L>22&&Math.abs(ay)>5){
        const u=vec[0],v=vec[1],size=5.9,base=[ax-u*size,ay-v*size],nx=-v*3.35,ny=u*3.35;
        s+='<path d="M'+localNumber(base[0]+nx)+' '+localNumber(base[1]+ny)+'L'+localNumber(ax)+' '+localNumber(ay)+'L'+
          localNumber(base[0]-nx)+' '+localNumber(base[1]-ny)+'" fill="none" stroke="'+color+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
      }
      return s;
    }
    const selective=q.polarization!=='mixed',floor=powerFloor(),
      showR=q.refl&&(!q.energy||q.energy.R>floor),
      weakR=!!q.refl&&q.energy?.R>0&&!showR,
      weakT=weakTransmission(q),showT=q.direct&&!weakT,
      beamWidth=(power,fallback)=>selective?+(.72+2.6*Math.pow(power,.34)).toFixed(4):fallback;
    const aria=(selective?polarizationNames[q.polarization]+'。':'')+'从法线量角。入射侧 n1 '+q.n1+'，另一侧 n2 '+q.n2+'。'+(weakT?weakTransmissionText:states[q.regime])+'。入射角 '+incidence(q)+'。'+
      (q.direct?'透射角 '+emergence(q)+'。':q.critical?'虚线沿界面，不表示透过功率。':'')+
      (weakR?'极弱反射，图中省略。':'');
    let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-ti-diagram="'+q.regime+
      '" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" aria-label="'+esc(aria)+'"><title>'+esc(aria)+'</title>'+
      rect(1,1,W-2,H-2,'rx="14" fill="'+c.outer+'" stroke="#cce1e6"')+
      rect(left,top,right-left,OY-top,'fill="'+c.one+'"')+rect(left,OY,right-left,bottom-OY,'fill="'+c.two+'"')+
      line(left,OY,right,OY,'stroke="'+c.axis+'" stroke-width="1.4" data-ti-interface="true"')+
      line(OX,top,OX,bottom,'stroke="'+c.axis+'" stroke-width="1.25" stroke-dasharray="5 4" data-ti-normal="true"')+
      text(19,26,'入射侧  '+media.n1.diagram,'start',12.2,750)+
      (weakR?text(right,26,'极弱反射，图中省略','end',10.6,680):'')+text(19,232,'另一侧  '+media.n2.diagram,'start',12.2,750)+
      text(OX+6,top+12,'法线','start',10.6,680)+text(right-3,OY-7,'界面','end',10.8,675)+
      '<defs><clipPath id="ti-evidence-medium-two"><rect x="'+(left-OX)+'" y="0" width="'+(right-left)+'" height="'+(bottom-OY)+'"/></clipPath></defs>'+
      '<g transform="translate('+OX+' '+OY+')">';
    s+=trace('incident',q.incident,c.incoming,2.8,true);
    if(showR)s+=trace('reflected',q.refl,c.reflect,beamWidth(q.energy?.R??.47,1.9));
    if(showT)s+='<g clip-path="url(#ti-evidence-medium-two)">'+trace('transmitted',q.trans,c.transit,beamWidth(q.energy.T,2.2))+'</g>';
    if(m.showAngles&&q.mode==='brewster'&&showR&&showT){
      const a=q.refl,b=q.trans,k=15;
      const point=(x,y)=>localNumber(x*k)+' '+localNumber(y*k);
      s+='<path data-ti-right-angle="true" d="M'+point(...a)+' L'+point(a[0]+b[0],a[1]+b[1])+' L'+point(...b)+'" fill="none" stroke="#884b28" stroke-width="1.7"/>';
    }
    if(q.critical)s+=trace('tangent',q.tangent,c.tan,2.15,false,true);

    function arc(label,theta,start,stop,r,color){
      if(!m.showAngles||!finite(theta)||theta<=.03||Math.abs(stop-start)<1e-7)return '';
      const pos=a=>[localNumber(r*Math.cos(a)),localNumber(r*Math.sin(a))];
      const [x,y]=pos(start),[xx,yy]=pos(stop);
      return '<path d="M'+x+' '+y+' A'+r+' '+r+' 0 0 '+(stop>=start?'1':'0')+' '+xx+' '+yy+'" fill="none" stroke="'+color+
        '" stroke-width="1.2" data-ti-angle="'+label+'" data-degrees="'+theta+'"/>';
    }
    const ar=q.angle*Math.PI/180,rr=q.reflect*Math.PI/180,tr=q.direct?Math.atan2(q.trans[0],q.trans[1]):0;
    s+=arc('incident',q.angle,-Math.PI/2,-Math.PI/2-ar,31,c.incoming);
    if(showR)s+=arc('reflection',q.reflect,-Math.PI/2,-Math.PI/2+rr,38,c.reflect);
    if(q.direct)s+=arc('refraction',q.refract,Math.PI/2,Math.PI/2-tr,32,c.transit);
    s+='<circle cx="0" cy="0" r="2.4" fill="#325b68"/></g>';
    s+=q.critical?text(right-2,232,'虚线：沿界面参考','end',11.0):
      text(right-2,232,q.unclear?'边界未判，先不画透过线':q.direct?(weakT?weakTransmissionText:emergence(q)==='略低于 90°'?'近乎贴面，仍可透射':'折射实线跨界'):'没有透过线','end',10.9);
    return s+'</svg>';
  }

  const css='<style>'+
    '.tre{min-width:0;color:#214d5a;font-variant-numeric:tabular-nums}.tre h3,.tre p{margin:0;line-height:1.42}.tre h3{font-size:1rem}.tre-board{display:grid;gap:8px}.tre-board svg{display:block;width:100%;height:auto;max-width:560px;margin-inline:auto}.tre-card,.tre-log,.tre-feedback{border:1px solid #cee4e8;border-radius:13px;padding:8px 10px;background:#fbfefe;min-width:0}.tre-card p,.tre-log p,.tre-feedback,.tre-method{font-size:.84rem;overflow-wrap:anywhere}.tre-card .tre-line{margin-top:3px}.tre-card h3{margin-bottom:3px}.tre-card strong{font-weight:770}.tre-power{margin-top:8px;padding-top:6px;border-top:1px solid #dcebef}.tre-power svg{height:15px;width:100%;margin:5px 0}.tre-pct{display:flex;flex-wrap:wrap;gap:3px 10px;font-size:.81rem}.tre-pct span{min-width:0}.tre-log{margin-top:8px}.tre-log ol{list-style:none;padding:0;margin:0}.tre-log li{padding-top:5px;margin-top:5px;border-top:1px solid #e0edf0}.tre-log .tre-replay{min-height:44px;max-width:100%;white-space:normal;color:#214d5a;background:#f5fafc;border-color:#c3d9e0;font-size:.82rem;text-align:left}.tre-steps{display:flex;flex-wrap:wrap;gap:3px 5px;margin:4px 0}.tre-steps span{border:1px solid #c3d9e0;border-radius:6px;padding:1px 5px;font-size:.76rem}.tre-steps span[data-seen=true]{background:#ebf7f2;color:#255d52;border-color:#9dcdc0}.tre-dim,.tre-method{color:#426571}.tre-feedback{margin-top:7px;background:#edf8f3;border-color:#bfded2}.tre-feedback[data-ti-feedback=pending]{background:#fff8ec;border-color:#ecd7b6}.tre-method{margin-top:6px!important}.tre-method a{color:#166674}@media(min-width:850px){.tre-board{grid-template-columns:minmax(304px,1fr) minmax(0,1fr);align-items:center}}'+
    '</style>';
  function pct(v,other){
    if(v===0)return '0%';
    if(v*100<.001)return '＜0.001%';
    if(other>0&&+(v*100).toFixed(3)>=100)return '略低于 100%';
    return String(+(v*100).toFixed(3))+'%';
  }
  function power(q){
    if(!q.energy)return '<p class="tre-power tre-dim">暂不提供透射功率。</p>';
    const {R,T}=q.energy,wR=R*110,wT=T*110;
    return '<section class="tre-power" aria-label="虚拟模型的反射与跨界透射功率比例"><p>虚拟功率比例'+(q.polarization!=='mixed'?' · '+polarizationNames[q.polarization]:'')+'</p>'+
      '<svg viewBox="0 0 110 10" role="img" aria-label="反射 '+esc(pct(R,T))+'，跨界透射 '+esc(pct(T,R))+'">'+
      '<rect x="0" y="0" width="'+wR+'" height="10" fill="'+c.reflectFill+'" data-ti-power-segment="R" data-fraction="'+R+'"/>'+
      (T>0?'<rect x="'+wR+'" y="0" width="'+wT+'" height="10" fill="'+c.transitFill+'" data-ti-power-segment="T" data-fraction="'+T+'"/>':'')+
      '<rect x=".5" y=".5" width="109" height="9" rx="2.3" fill="none" stroke="#284d60" stroke-width="1"/></svg>'+
      '<div class="tre-pct"><span data-ti-power-value="R" data-fraction="'+R+'">反射 '+esc(pct(R,T))+'</span><span data-ti-power-value="T" data-fraction="'+T+'">跨界透射 '+esc(pct(T,R))+'</span></div></section>';
  }
  function readings(m){
    const q=m.q;
    return '<section class="tre-card" data-ti-regime="'+q.regime+'"><h3>'+(weakTransmission(q)?weakTransmissionText:states[q.regime])+'</h3>'+
      '<p class="tre-line">入射 <strong data-ti-reading="incident">'+esc(incidence(q))+'</strong>'+
      (q.refl&&(!q.energy||q.energy.R>0)?' · 反射同入射':'')+'</p>'+
      '<p class="tre-line">折射 <strong data-ti-reading="refraction">'+esc(emergence(q))+'</strong></p>'+
      (q.unclear?'<p class="tre-line tre-dim">用「到临界」选择模型精确的边界。</p>':
        '<p class="tre-line tre-dim">所有角从法线量；虚线不表示照入另一侧。</p>')+
      (m.showPower?power(q):'')+'</section>';
  }
  function journal(m){
    const q=m.q,seen=new Set(m.notes.filter(r=>r.key===q.key&&finite(r.crit)).map(r=>r.regime));
    const chips=stages.map(k=>'<span data-ti-observed="'+k+'" data-seen="'+seen.has(k)+'">'+(seen.has(k)?'✓ ':'○ ')+stageNames[k]+'</span>').join('');
    return '<h3>手记 <small>· 同序两折射率、同偏振</small></h3><div class="tre-steps" aria-label="临界前、中、后取证">'+chips+'</div>'+
      (m.notes.length?'<ol>'+m.notes.map((r,i)=>'<li data-ti-record="'+r.regime+'" data-same="'+(r.key===q.key)+'"><p><button type="button" class="tre-replay" data-ti-replay="'+
      esc([r.n1,r.n2,r.mode,r.mode==='manual'?r.manualAngle:'preset',r.polarization].join('|'))+'"><strong>回用第 '+(i+1)+' 笔 · '+
      (r.regime==='refraction'&&!finite(r.crit)?'折射 · 无临界角':stageNames[r.regime]??'同折射率')+'</strong></button>'+(r.source?' · '+esc(r.source):'')+' · n₁ '+esc(r.n1)+' / n₂ '+esc(r.n2)+
      ((q.polarization!=='mixed'||r.polarization!=='mixed')?' · '+polarizationNames[r.polarization]:'')+
      (r.key!==q.key?(r.mediumKey!==q.mediumKey?' · 另一组介质，不参与这轮核对':' · 不同偏振，不参与这轮核对'):'')+'</p><p>入射 '+esc(r.manualAngle===null?incidence(r):r.manualAngle+'°')+' · 折射 '+esc(emergence(r))+
      (m.showPower&&r.energy?' · 反射 '+esc(pct(r.energy.R,r.energy.T))+' · 跨界透射 '+esc(pct(r.energy.T,r.energy.R)):'')+'</p></li>').join('')+'</ol>':
      '<p class="tre-dim">改变角度后手动留下一笔。交换介质后的观察另记，不代替原组。</p>');
  }
  function reply(m){
    if(!m.feedback)return '';
    const txt=m.feedback==='pending'?'保持入射侧和另一侧的折射率与偏振不变，分别手存临界前、临界点和临界后三笔。':
      (m.feedback==='correct'?'<strong>猜对了。</strong> ':'<strong>再读三笔观察。</strong> ')+
      '在这组从高折射率射向低折射率的介质中，超过临界角只剩反射。恰在临界时，沿界虚线不是进入另一侧的光功率。';
    return '<div class="tre-feedback" role="status" data-ti-feedback="'+m.feedback+'">'+txt+'</div>';
  }
  function renderDiagram(host,args={}){
    if(!host||typeof host!=='object')return false;
    const m=model(args),v=diagram(m);
    if(diagramMemo.get(host)!==v){host.innerHTML=v;diagramMemo.set(host,v);}
    return m.ok;
  }
  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';renderMemo.delete(host);return m;}
    const inner=css+'<section class="tre" aria-label="两侧介质的光路观察"><div class="tre-board"><div data-tre-slot="diagram"></div><div data-tre-slot="readings"></div></div>'+
      '<section class="tre-log" data-tre-slot="journal"></section><div data-tre-slot="reply"></div><div data-tre-slot="method"></div></section>';
    const parts={diagram:diagram(m),readings:readings(m),journal:journal(m),reply:reply(m),method:m.showMethod?
      '<p class="tre-method">虚拟单界面，不是真实光强测量。<a href="'+source+'" target="_blank" rel="noopener noreferrer">实验目录第50项</a> · <a href="'+textbook+'" target="_blank" rel="noopener noreferrer">临界角原理</a></p>':''};
    let record=renderMemo.get(host);
    if(!record||!host.querySelector?.('[data-tre-slot]')){record={};host.innerHTML=inner;renderMemo.set(host,record);}
    if(!host.querySelector?.('[data-tre-slot]')){
      host.innerHTML=inner.replace(/(data-tre-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+parts[k]+b);
      return m;
    }
    for(const [k,v] of Object.entries(parts))if(record[k]!==v){
      const el=host.querySelector('[data-tre-slot="'+k+'"]');
      if(el){el.innerHTML=v;record[k]=v;}
    }
    return m;
  }
  return Object.freeze({model,render,renderDiagram,diagram,labelMedia,subMillidegreeAngle,canCheck:(q,notes)=>span(read(q),Array.isArray(notes)?notes.map(pick).filter(Boolean):[])});
});
