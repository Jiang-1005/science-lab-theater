/* Virtual strong-acid/strong-base classroom graph; curves are model, not laboratory acquisitions. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.TitrationEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze, own=(o,k)=>!!o&&Object.hasOwn(o,k), MAX_RECORDS=16;
  const G=f({w:400,h:220,l:41,r:376,t:24,b:178}), REL=f({'acid-excess':'酸过量',equivalence:'恰好等当','base-excess':'碱过量'});
  const AP=f({clear:'无色',colorless:'无色',transition:'进入变色范围',faint:'进入变色范围',pink:'显粉色',none:'未添加指示剂'});
  const ZERO=f({n:0n,d:1n,text:'0'}),MAX=f({n:60n,d:1n,text:'60'});
  const num=x=>typeof x==='number'&&Number.isFinite(x);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ownRows=new WeakSet();
  function rational(raw){
    if(raw&&typeof raw==='object')raw=raw.exact??raw.value;
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    const text=String(raw);
    if(text.length>1005)return null;
    const frac=/^([+-]?\d{1,500})\/(\d{1,500})$/.exec(text);
    if(frac){const d=BigInt(frac[2]);return d>0n?f({n:BigInt(frac[1]),d,text}):null;}
    const m=/^([+-]?)(?:(\d{1,180})(?:\.(\d{0,180}))?|\.(\d{1,180}))(?:e([+-]?\d{1,3}))?$/i.exec(text);
    if(!m)return null;
    const d=m[3]??m[4]??'',sc=d.length-Number(m[5]??0);
    if(Math.abs(sc)>250)return null;
    let n=BigInt((m[2]??'')+d)*(m[1]==='-'?-1n:1n),den=1n;
    if(sc>=0)den=10n**BigInt(sc);else n*=10n**BigInt(-sc);
    return f({n,d:den,text});
  }
  const cmp=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  function approximate(r){
    if(r.n===0n)return 0;
    const n=String(r.n<0n?-r.n:r.n),d=String(r.d),a=n.slice(0,16),b=d.slice(0,16);
    return Number(a)/Number(b)*10**(n.length-a.length-d.length+b.length)*(r.n<0n?-1:1);
  }
  function reading(value,raw){
    if(value&&typeof value==='object'){raw=value.exact??raw;value=value.value??value.volume;}
    const x=rational(raw??value);
    if(!x)return null;
    const p=approximate(x),v=num(value)?value:p;
    if(!num(v)||x.n===0n&&v!==0||x.n!==0n&&v===0||Math.abs(p-v)>3e-12*Math.max(Math.abs(p),Math.abs(v)))return null;
    return f({v,exact:x});
  }
  const pct=(x,min,max)=>num(x)&&x>=min&&x<=max;
  const inWindow=r=>cmp(r.exact,ZERO)>=0&&cmp(r.exact,MAX)<=0;
  function settings(q){
    if(!q.params)return null;
    const p={},names={vA:'acidVolume',cA:'acidConcentration',cB:'baseConcentration'};
    for(const [k,field] of Object.entries(names)){
      const r=reading(q.params[field]??q.params[k],q.paramsExact?.[field]??q.paramsExact?.[k]);
      if(!r||r.v<=0)return null;
      p[k]=r;
    }
    return f({...p,key:Object.keys(names).map(k=>p[k].exact.text).join('|')});
  }
  function indicator(q,force){
    if(force===false||q.params?.indicator==='none'||q.params?.indicator===false||q.indicator?.enabled===false)return f({state:'none',colored:false,level:0,start:null});
    const source=q.indicator;
    const raw=typeof source==='string'?source:source?.phase??source?.state??source?.status??source?.color??q.indicatorState;
    const state=raw==='colourless'?'colorless':raw==='off'?'none':raw;
    const rawLevel=source?.level??source?.fraction??source?.strength??source?.pinkFraction??q.pinkFraction;
    if(!own(AP,state))return null;
    const level=pct(rawLevel,0,1)?rawLevel:state==='none'||state==='clear'||state==='colorless'?0:1;
    const boundary=source?.start,start=boundary?.inWindow===true?reading(boundary.volume,boundary.exact):null;
    return f({state,colored:(state==='pink'||state==='transition'||state==='faint')&&level>0,level,
      start:start&&inWindow(start)?start:null});
  }
  function snapshot(q,force){
    const status=q?.status??q?.relation;
    if(!q||q.ok!==true||!own(REL,status)||!pct(q.pH,0,14))return null;
    const conf=settings(q),v=reading(q.addedVolume??q.params?.vB??q.vB,q.addedVolumeExact??q.paramsExact?.vB??q.vBExact),col=indicator(q,force);
    const data=q.equivalence??q.eq;
    const eq=reading(data?.volume??data?.value??q.equivalenceVolume??q.vEq,data?.exact??data?.volumeExact??q.equivalenceVolumeExact??q.vEqExact);
    const reachable=data?.inWindow??q.equivalenceInWindow??q.eqInWindow;
    if(!conf||!v||!eq||!col||typeof reachable!=='boolean'||!inWindow(v)||reachable!==inWindow(eq))return null;
    const relation=cmp(v.exact,eq.exact);
    if((relation===0?'equivalence':relation<0?'acid-excess':'base-excess')!==status)return null;
    if(relation===0?q.pH!==7:relation<0?q.pH>7:q.pH<7)return null;
    const amounts=q.amounts??q;
    const acid=reading(amounts.acidMmol??q.acidMmol,amounts.acidMmolExact??q.acidMmolExact),
      base=reading(amounts.baseMmol??q.baseMmol,amounts.baseMmolExact??q.baseMmolExact);
    return f({ok:true,conf,v,eq,reachable,relation:status,sign:relation,pH:q.pH,color:col,acid,base,
      key:conf.key+'|'+v.exact.text+'|'+col.state});
  }
  const cache=new WeakMap();
  function seriesData(raw){
    if(!raw||raw.ok!==true||raw.theoretical!==true||typeof raw!=='object')return null;
    if(cache.has(raw))return cache.get(raw);
    const conf=settings(raw);
    const points=raw.points??raw.samples??raw.rows;
    if(!conf||!Array.isArray(points)||points.length<2||points.length>4096)return null;
    const out=[];
    let previous;
    for(const entry of points){
      const v=reading(entry?.addedVolume??entry?.vB??entry?.volume??entry?.params?.vB,
        entry?.addedVolumeExact??entry?.vBExact??entry?.volumeExact??entry?.paramsExact?.vB);
      const ph=entry?.pH??entry?.ph;
      if(!v||!inWindow(v)||!pct(ph,0,14)||previous&&(cmp(previous.v.exact,v.exact)>=0||ph+1e-12<previous.pH))return null;
      out.push(f({v,pH:ph}));
      previous=out.at(-1);
    }
    if(cmp(out[0].v.exact,ZERO)!==0||cmp(out.at(-1).v.exact,MAX)!==0)return null;
    const value=f({points:f(out),conf,raw});
    if(Object.isFrozen(raw)&&Object.isFrozen(points)&&points.every(Object.isFrozen))cache.set(raw,value);
    return value;
  }
  function colorText(c){
    if(c.state==='none')return AP.none;
    if(c.state==='transition'||c.state==='faint')return c.colored?'进入模型色变范围（颜色可能极浅）':'刚到模型色变范围';
    return AP[c.state];
  }
  function phText(q){
    const number=Number(q.pH.toFixed(3));
    if(number===7&&q.sign!==0)return q.sign<0?'略低于 7':'略高于 7';
    return String(number);
  }
  function volumeText(r,digits=4){
    if(r.v>0&&r.v<10**(-digits))return '＜'+String(10**(-digits));
    return String(Number(r.v.toFixed(digits)));
  }
  const volumeLabel=(r,d=4)=>Number(r.v.toFixed(d))===60&&cmp(r.exact,MAX)<0?'接近 60 mL':volumeText(r,d)+' mL';
  function eqLabel(q){
    if(!q.reachable&&Number(q.eq.v.toFixed(4))===60)return '在 60 mL 之外（只略超）';
    const label=volumeLabel(q.eq),shown=rational(volumeText(q.eq));
    return label==='接近 60 mL'||!shown||cmp(shown,q.eq.exact)===0?label:'≈'+label;
  }
  function colorReadings(q,records){
    // Handwritten volumes are ordered by amount, never by order of entry. A
    // colourless/no-indicator comparison aliquot isn't a source observation.
    let clear=null,pink=null,equiv=null;
    if(!q||q.color.state==='none'||!Array.isArray(records))return {clear,pink,equiv};
    for(const entry of records){
      if(!entry||!ownRows.has(entry))continue;
      const s=entry.snap;
      if(s.conf.key!==q.conf.key||s.color.state==='none')continue;
      if(s.sign===0)equiv=s;
      if(s.color.colored&&s.sign>0){
        if(!pink||cmp(s.v.exact,pink.v.exact)<0)pink=s;
      }else if(!s.color.colored){
        if(!clear||cmp(s.v.exact,clear.v.exact)>0)clear=s;
      }
    }
    return {clear,pink,equiv};
  }
  function observedColorBracket(source,records){
    const q=snapshot(source);
    const {clear,pink}=colorReadings(q,records);
    if(!clear||!pink||cmp(clear.v.exact,pink.v.exact)>=0)return null;
    const a=clear.v,b=pink.v;
    // Compact decimals for ordinary readings; use the actually stored text
    // (even an exact fraction) if two labels round to the same instrument reading.
    const label=r=>volumeLabel(r,5);
    let low=label(a),high=label(b);
    if(low===high){
      if(a.exact.text.length<=23&&b.exact.text.length<=23){low=a.exact.text+' mL';high=b.exact.text+' mL';}
      else{low='约 '+low+'（较低）';high='约 '+high+'（较高）';}
    }
    return f({clear,pink,low,high});
  }
  function stampPair(q,records){
    const {equiv,pink:colored}=colorReadings(q,records);
    return equiv&&colored?f({equiv,colored}):null;
  }
  function judgment(q,opts,pair,notes){
    const pick=opts.prediction;
    if(opts.checked!==true||pick!=='same'&&pick!=='different')return null;
    if(q.color.state==='none')return f({result:'neutral',text:'这一组没有加指示剂，当前不能用颜色比较。'});
    const earlier=notes.map(r=>r.snap).filter(r=>r.conf.key===q.conf.key&&r.sign>0&&r.color.colored).at(-1);
    const pink=pair?.colored??(q.sign>0&&q.color.colored?q:earlier);
    if(!pink)return f({result:'neutral',text:'请先观察一条显粉且有真实 pH 和加入量的读数，再核对是否等当。'});
    return f({result:'different',correct:pick==='different',text:'模型开始显粉时，读数已经是碱过量。当前或手记中的一条粉色读数不能定位变色起点。'});
  }
  function model(opts={}){
    if(!opts||typeof opts!=='object')return f({ok:false});
    const q=snapshot(opts.solution??opts.result,opts.indicatorEnabled);
    if(!q)return f({ok:false});
    const raw=seriesData(opts.series??opts.curve);
    const series=raw?.conf.key===q.conf.key?raw:null;
    const notes=f(Array.isArray(opts.records)?opts.records.filter(x=>x&&ownRows.has(x)).slice(0,MAX_RECORDS):[]);
    const pair=stampPair(q,notes);
    const observed=reading(opts.observedThrough??q.v.v,opts.observedThrough===undefined?q.v.exact.text:undefined);
    const stop=observed&&inWindow(observed)?observed:q.v;
    const zoom=opts.zoom===true&&q.reachable;
    return f({...q,series,notes,pair,observed:stop,showTheory:opts.showTheory===true,showMethod:opts.showMethod===true,
      zoom,feedback:judgment(q,opts,pair,notes)});
  }

  const pos=n=>Number(n.toFixed(7)), Y=pH=>pos(G.b-(G.b-G.t)*pH/14);
  function range(q){
    const less=q.zoom?Math.max(0,q.eq.v-.5):0,more=q.zoom?Math.min(60,q.eq.v+.5):60;
    const round=x=>Number(x.toFixed(6));
    // Coordinates retain the original Float64 plot scale. Membership in
    // the zoom window is different: its ends are the exact equivalence
    // volume ± 1/2, clipped to the instrument's exact accepted range.
    // Otherwise equivalent 5/6 may be hidden against 1/3 + .5, or a truly
    // outside hand reading may acquire a false marker at the rounded edge.
    const offset=(sign)=>f({n:2n*q.eq.exact.n+sign*q.eq.exact.d,d:2n*q.eq.exact.d});
    const lo=q.zoom?offset(-1n):ZERO,hi=q.zoom?offset(1n):MAX;
    const minExact=cmp(lo,ZERO)<0?ZERO:lo,maxExact=cmp(hi,MAX)>0?MAX:hi;
    return f({min:less,max:more,minExact,maxExact,text:round(less)+'–'+round(more),zoom:q.zoom});
  }
  const X=(box,v)=>pos(G.l+(G.r-G.l)*(v-box.min)/(box.max-box.min));
  const visible=(box,r)=>cmp(r.exact,box.minExact)>=0&&cmp(r.exact,box.maxExact)<=0;
  function roundedEdge(box,r){
    if(!box.zoom)return false;
    const displayed=Number(r.v.toFixed(4)),lo=Number(box.min.toFixed(4)),hi=Number(box.max.toFixed(4));
    if(displayed!==lo&&displayed!==hi)return false;
    const rounded=rational(String(displayed)),edge=displayed===lo?box.minExact:box.maxExact;
    return cmp(rounded,r.exact)!==0||cmp(rounded,edge)!==0;
  }
  const edgeNote='显示值有舍入，按原精确量判断窗内外。';
  const indexAfter=(points,p)=>{let i=0,j=points.length;while(i<j){const m=(i+j)>>1;if(cmp(points[m].v.exact,p)<1)i=m+1;else j=m;}return i;};
  const paths=new WeakMap();
  function entryPoints(s,box){
    if(!s)return null;
    let map=paths.get(s);
    if(!map){map=new Map();paths.set(s,map);}
    const key=box.min+'/'+box.max;
    if(!map.has(key)){
      const parts=[],ends=[];let path='';
      for(const point of s.points){
        const bit=(parts.length?' L':'M')+X(box,point.v.v)+','+Y(point.pH);
        path+=bit;parts.push(bit);ends.push(path.length);
      }
      map.set(key,f({path,ends:f(ends),parts:f(parts)}));
    }
    return map.get(key);
  }
  function buildPaths(q,box){
    const data=entryPoints(q.series,box);
    if(!data)return f({solid:'',dashed:''});
    const pts=q.series.points,e=indexAfter(pts,q.observed.exact),last=e?pts[e-1]:null;
    let solid=last?data.path.slice(0,data.ends[e-1]):'';
    if(cmp(q.observed.exact,q.v.exact)===0&&(!last||cmp(last.v.exact,q.v.exact)!==0))
      solid+=(solid?' L':'M')+X(box,q.v.v)+','+Y(q.pH);
    return f({solid,dashed:q.showTheory?data.path:''});
  }
  function axisTicks(box){
    const xs=box.zoom?Array.from({length:5},(_,i)=>box.min+(box.max-box.min)*i/4):[0,10,20,30,40,50,60];
    return xs.map(v=>{
      const x=X(box,v);
      return '<path d="M'+x+' '+G.t+'V'+G.b+'" stroke="#e0eaea"/><text x="'+x+'" y="196" text-anchor="middle" font-size="12" fill="#416576">'+
        Number(v.toFixed(box.zoom?3:0))+'</text>';
    }).join('')+[0,2,4,6,8,10,12,14].map(v=>{
      const y=Y(v);
      return '<path d="M'+G.l+' '+y+'H'+G.r+'" stroke="#dceaea"/><text x="33" y="'+pos(y+4)+'" text-anchor="end" font-size="11.8" fill="#416576">'+v+'</text>';
    }).join('');
  }
  const markerPath='M0 -5L5 0L0 5L-5 0Z';
  // A truly saved current reading keeps its own diamond outside the
  // current circle. Limit the radius at the left scale; the datum is unchanged.
  function recordMark(same,x){
    if(!same)return markerPath;
    const r=pos(Math.min(8.2,7.0+x-G.l));
    const h=pos(8.2+(8.2-r)*.9);
    return 'M0 -'+h+'L'+r+' 0L0 '+h+'L-'+r+' 0Z';
  }
  function remembered(q,box){
    const used=new Set();
    let svg='';
    // Reserve the ten graph slots for the current recipe and visible window,
    // not for later unrelated or out-of-window observations in the journal.
    for(const r of q.notes.filter(r=>r.snap.conf.key===q.conf.key&&visible(box,r.snap.v)).slice(-10)){
      const p=r.snap;
      if(p.conf.key!==q.conf.key||used.has(p.v.exact.text)||!visible(box,p.v))continue;
      used.add(p.v.exact.text);
      svg+='<g data-titration-point="record" data-volume="'+esc(p.v.exact.text)+'" transform="translate('+X(box,p.v.v)+' '+Y(p.pH)+')">'+
        '<path d="'+recordMark(cmp(p.v.exact,q.v.exact)===0,X(box,p.v.v))+'" fill="#fffdf9" stroke="#563783" stroke-width="1.65"/><title>手动记录 '+esc(volumeLabel(p.v)+'，pH '+phText(p))+'</title></g>';
    }
    return svg;
  }
  const graphLabel=(q,box)=>'初始配方的滴定模型，横轴加入碱量 '+box.text+' 毫升，纵轴 pH 0 到 14。实际当前 '+volumeLabel(q.v)+'，pH '+phText(q)+'，'+REL[q.relation]+
    (visible(box,q.v)?'。':'，当前点在这个放大窗之外。')+(roundedEdge(box,q.v)?edgeNote:'');
  function svg(q,id){
    const box=range(q),trace=buildPaths(q,box),clip=id+'-crop',inView=visible(box,q.v),mx=X(box,q.v.v),my=Y(q.pH);
    const showEq=q.showTheory&&q.reachable&&visible(box,q.eq),ex=X(box,q.eq.v);
    const onset=q.showTheory&&q.color.start&&visible(box,q.color.start)?q.color.start:null;
    return '<svg data-titration-chart="true" viewBox="0 0 '+G.w+' '+G.h+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(graphLabel(q,box))+'">'+
      '<defs><clipPath id="'+clip+'" clipPathUnits="userSpaceOnUse"><rect x="'+G.l+'" y="'+(G.t-2)+'" width="'+(G.r-G.l)+'" height="'+(G.b-G.t+4)+'"/></clipPath></defs>'+
      '<rect width="'+G.w+'" height="'+G.h+'" rx="13" fill="#f8fcfc"/><g font-family="system-ui,-apple-system,Microsoft YaHei,sans-serif">'+axisTicks(box)+
      '<path d="M'+G.l+' '+G.t+'V'+G.b+'H'+G.r+'" stroke="#8ca8b4" fill="none"/><text x="15" y="15" font-size="11" fill="#345c6c">pH</text>'+
      '<text x="376" y="211" text-anchor="end" font-size="11" fill="#345c6c">加入碱体积（mL）</text>'+
      '<g clip-path="url(#'+clip+')">'+(trace.dashed?'<path data-titration-theory-path="true" d="'+trace.dashed+
      '" fill="none" stroke="#807292" stroke-width="2" stroke-dasharray="6 4"/>':'')+
      '<path data-titration-observed-path="true" d="'+trace.solid+'" fill="none" stroke="#126f77" stroke-width="2.7" stroke-linejoin="round"/>'+
      (showEq?'<path data-titration-equivalence-reference="'+esc(q.eq.exact.text)+'" d="M'+ex+' '+G.t+'V'+G.b+
        '" fill="none" stroke="#594087" stroke-width="1.35" stroke-dasharray="2.8 3"/><circle cx="'+ex+'" cy="'+Y(7)+
        '" r="4.2" fill="#fff" stroke="#594087" stroke-width="1.4"><title>等当参考，不是手动观测</title></circle>':'')+
      (onset?'<g data-titration-indicator-reference="'+esc(onset.exact.text)+'" transform="translate('+X(box,onset.v)+' '+Y(8.2)+
        ')"><path d="M0 -5L5 4H-5Z" fill="#fff" stroke="#9b4562" stroke-width="1.5"/><title>参考模型色变范围起点，不是实测显粉</title></g>':'')+'</g>'+
      remembered(q,box)+
      '<g data-titration-cursor="'+esc(q.v.exact.text)+'" transform="translate('+mx+' 0)"'+(inView?'':' style="display:none"')+
      '><path d="M0 '+G.t+'V'+G.b+'" stroke="#237778" stroke-opacity=".72" stroke-dasharray="3 3" fill="none"/></g>'+
      '<g data-titration-point="current" data-volume="'+esc(q.v.exact.text)+'" data-ph="'+q.pH+'" data-relation="'+q.relation+
      '" transform="translate('+mx+' '+my+')"'+(inView?'':' style="display:none"')+'><circle cx="0" cy="0" r="5.5" fill="#fff" stroke="#126f77" stroke-width="2.25"/>'+
      '<circle cx="0" cy="0" r="2.35" fill="#126f77"/></g></g></svg>';
  }

  const STYLE='<style>'+
    '[data-titration-evidence]{min-width:0;overflow-wrap:anywhere;color:#234353;line-height:1.43}'+
    '[data-titration-evidence] p{margin:.24rem 0}'+
    '[data-titration-evidence] .ti-e-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:.45rem}'+
    '@media(min-width:850px){[data-titration-evidence] .ti-e-layout{grid-template-columns:minmax(0,1.32fr) minmax(0,.68fr)}}'+
    '[data-titration-evidence] svg{display:block;width:100%;height:auto}'+
    '[data-titration-evidence] .ti-e-graph,[data-titration-evidence] .ti-e-current{min-width:0}'+
    '[data-titration-evidence] .ti-e-note{font-size:.79rem;color:#426173}'+
    '[data-titration-evidence] .ti-e-axis-key{display:flex;flex-wrap:wrap;gap:.13rem .55rem;font-size:.77rem;color:#416475}'+
    '[data-titration-evidence] .ti-e-current{padding:.39rem .46rem;border:1px solid #d0e5e9;background:#f1f8fa;border-radius:9px}'+
    '[data-titration-evidence] .ti-e-current strong{display:block;font-size:.92rem;color:#205768}'+
    '[data-titration-evidence] dl{display:grid;grid-template-columns:1fr 1fr;gap:.21rem .35rem;margin:.32rem 0}'+
    '[data-titration-evidence] dl div{min-width:0;padding:.26rem .35rem;background:#fff;border:1px solid #d9e7eb;border-radius:7px}'+
    '[data-titration-evidence] dt{font-size:.78rem;color:#436273}[data-titration-evidence] dd{margin:0;font-weight:800;font-size:1rem;font-variant-numeric:tabular-nums;color:#234b5a}'+
    '[data-titration-evidence] .ti-e-result{margin:.43rem 0;padding:.34rem .46rem;border-left:3px solid #268278;background:#eff8f2;border-radius:6px;font-size:.84rem}'+
    '[data-titration-evidence] .ti-e-history{border-top:1px solid #dce8ea;margin-top:.45rem;padding-top:.32rem;font-size:.82rem}'+
    '[data-titration-evidence] .ti-e-history ol{padding-inline-start:1.4rem;margin:.18rem 0}[data-titration-evidence] .ti-e-history li{margin:.21rem 0}'+
    '[data-titration-evidence] .ti-e-method a{color:#176179;text-underline-offset:3px}'+
    '</style>';
  const conditionText=q=>'初始酸 '+volumeLabel(q.conf.vA)+'，酸 '+volumeText(q.conf.cA,6)+' mol/L，碱 '+volumeText(q.conf.cB,6)+' mol/L';
  const ionText=q=>{
    if(!q.acid||!q.base)return '';
    const a=volumeText(q.acid,8),b=volumeText(q.base,8);
    return '模型计量：投入酸 '+a+' mmol；已加碱 '+b+' mmol。'+(a===b&&q.sign!==0?'显示值可能相同，判断用未舍入量。':'');
  };
  function summary(q){
    return '<div class="ti-e-current"><strong>当前模型读数</strong><p data-titration-relation="'+q.relation+'">'+REL[q.relation]+'</p>'+
      '<dl><div><dt>已加碱体积</dt><dd data-titration-volume>'+esc(volumeLabel(q.v))+'</dd></div><div><dt>pH</dt><dd data-titration-ph>'+phText(q)+'</dd></div></dl>'+
      '<p data-titration-color="'+q.color.state+'">'+colorText(q.color)+'</p>'+
      '<p class="ti-e-note" data-titration-amounts>'+esc(ionText(q))+'</p>'+
      '<p class="ti-e-note">'+esc(conditionText(q))+'</p></div>';
  }
  function chartNote(q){
    const box=range(q);
    return (box.zoom?'局部放大 '+box.text+' mL，纵轴仍是 pH 0–14。 ':'')+
      (!visible(box,q.v)?'当前点不在放大窗。 ':'')+(roundedEdge(box,q.v)?edgeNote+' ':'')+
      (q.showTheory?'虚线是模型全程，不是观测数据。':'实线是按已加入量截取的模型轨迹，不是逐滴记录。')+
      (cmp(q.observed.exact,q.v.exact)!==0?' 当前点与已展示轨迹分开。':'')+
      (!q.series?' 未取得同配方曲线，只显示当前点。':'');
  }
  function eqNote(q,allowSeek=false){
    if(!q.showTheory)return '';
    const label=esc(eqLabel(q));
    const reference=q.reachable&&allowSeek?
      '模型等当参考：<button type="button" data-titration-eq-seek="'+esc(q.eq.exact.text)+'" disabled aria-label="精确定位到模型等当点，不自动记录">'+label+' · 定位</button>。手记仍需手动保存。':
      '模型预计恰好等当：'+label+'。只有亲自到这个条件才算观察。';
    return '<p class="ti-e-note" data-titration-equivalence-window="'+q.reachable+'">'+
      (q.reachable?reference:
        '模型等当量 '+label+'；本轮量程内达不到，不能把图右端当等当。')+'</p>';
  }
  function pairVolumeDigits(a,b){return volumeLabel(a.v)===volumeLabel(b.v)?5:4;}
  function pairText(pair){
    const a=pair.equiv,b=pair.colored,digits=pairVolumeDigits(a,b);
    return '同一配方：'+volumeLabel(a.v,digits)+' 时等当，pH '+phText(a)+'，'+colorText(a.color)+'；'+
      volumeLabel(b.v,digits)+' 时 pH '+phText(b)+'，'+colorText(b.color)+'，已碱过量。';
  }
  function interpretation(q){
    const v=q.feedback;
    if(!v)return '';
    return '<div class="ti-e-result" data-titration-feedback="'+v.result+'" data-correct="'+(v.correct===undefined?'not-testable':v.correct)+'" role="status"><strong>'+
      (v.correct===undefined?'这条还不能核对。':v.correct?'预测与读数一致。':'再把颜色和等量分开看。')+'</strong> '+esc(v.text)+
      (v.result==='different'&&q.pair?'<p data-titration-paired-proof="true">'+esc(pairText(q.pair))+'</p>':
        v.result==='different'?'<p>要对照先后，手动记下同配方的等当与显粉两条。</p>':'')+'</div>';
  }
  function history(q){
    // Keep the two different model volumes distinguishable in the saved rows
    // as well as the prediction proof, including after changing the recipe.
    const precise=new Set();
    for(const {snap:a} of q.notes)if(a.sign===0&&a.color.state!=='none'){
      for(const {snap:b} of q.notes)if(b.conf.key===a.conf.key&&b.sign>0&&b.color.colored&&pairVolumeDigits(a,b)===5){
        precise.add(a);precise.add(b);
      }
    }
    return '<section class="ti-e-history" aria-label="手动观察"><strong>我的取证</strong>'+
      (q.notes.length?'<ol>'+q.notes.map((r,i)=>{
        const s=r.snap;
        return '<li data-titration-record="'+(i+1)+'" data-relation="'+s.relation+'" data-volume="'+esc(s.v.exact.text)+'"><b>'+
          esc(volumeLabel(s.v,precise.has(s)?5:4))+' · pH '+phText(s)+'</b> · '+REL[s.relation]+' · '+colorText(s.color)+
          '<br><span class="ti-e-note">'+(s.conf.key===q.conf.key?'同当前配方：':'另一配方，仅独立保存：')+esc(conditionText(s))+'</span></li>';
      }).join('')+'</ol>':'<p class="ti-e-note">还没有手动记录。</p>')+'</section>';
  }
  const METHOD='<p class="ti-e-note ti-e-method">本页只模拟 25°C 的强一元酸与强一元碱。示意颜色是模型分段，不是实物的可见色阈；等当用酸、碱参与反应的量判断，不用粉色作等号。<br>'+
    '<a href="https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations" target="_blank" rel="noopener noreferrer">理论滴定曲线和指示剂终点</a> · '+
    '<a href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html" target="_blank" rel="noopener noreferrer">高中化学实验目录第 37 项</a></p>';
  const seen=new WeakMap(),sourceIds=new WeakMap();let serial=0,generation=0;
  const set=(node,key,value)=>{const v=String(value);if(node.getAttribute(key)!==v)node.setAttribute(key,v);};
  const txt=(node,v)=>{if(node.textContent!==v)node.textContent=v;};
  function structural(q){
    const raw=q.series?.raw;
    if(raw&&!sourceIds.has(raw))sourceIds.set(raw,++generation);
    // Moving the current point should not redraw the axes.
    return [q.conf.key,q.showTheory,q.showMethod,q.zoom,q.color.state==='none',raw?sourceIds.get(raw):0,q.feedback?.result,q.feedback?.correct,q.feedback?.text,
      q.pair?.equiv.key,q.pair?.colored.key,...q.notes.map(x=>x.key)].join('|');
  }
  function patch(host,q){
    const find=s=>host.querySelector(s),plot=find('[data-titration-chart]'),track=find('[data-titration-observed-path]'),
      cursor=find('[data-titration-cursor]'),point=find('[data-titration-point="current"]'),read=find('[data-titration-volume]'),
      ph=find('[data-titration-ph]'),title=find('[data-titration-relation]'),color=find('[data-titration-color]'),
      ions=find('[data-titration-amounts]'),note=find('[data-titration-chart-note]');
    if(!plot||!track||!cursor||!point||!read||!ph||!title||!color||!ions||!note)return false;
    const box=range(q),x=X(box,q.v.v),v=visible(box,q.v);
    set(plot,'aria-label',graphLabel(q,box));set(track,'d',buildPaths(q,box).solid);
    set(cursor,'data-titration-cursor',q.v.exact.text);set(cursor,'transform','translate('+x+' 0)');set(cursor,'style',v?'':'display:none');
    set(point,'transform','translate('+x+' '+Y(q.pH)+')');set(point,'style',v?'':'display:none');
    set(point,'data-volume',q.v.exact.text);set(point,'data-ph',q.pH);set(point,'data-relation',q.relation);
    // The chart is patched in place during a manual move. Restore every
    // other existing mark immediately, checking the same exact saved amount.
    if(typeof host.querySelectorAll!=='function')return false;
    for(const mark of host.querySelectorAll('[data-titration-point="record"]')){
      const amount=rational(mark.getAttribute('data-volume')),path=mark.querySelector('path');
      if(!amount||!path)return false;
      set(path,'d',recordMark(cmp(amount,q.v.exact)===0,x));
    }
    set(title,'data-titration-relation',q.relation);txt(title,REL[q.relation]);
    set(color,'data-titration-color',q.color.state);txt(color,colorText(q.color));
    txt(read,volumeLabel(q.v));txt(ph,phText(q));txt(ions,ionText(q));txt(note,chartNote(q));
    return true;
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host))return false;
    const q=model(opts),previous=seen.get(host),id=previous?.id??'titration-path-'+(++serial),key=q.ok?structural(q)+(opts?.eqSeek===true?'|seek-eq':''):'invalid';
    if(q.ok&&previous?.key===key&&typeof host.querySelector==='function'&&patch(host,q))return true;
    const body=q.ok?'<section data-titration-evidence><div class="ti-e-layout"><div class="ti-e-graph">'+svg(q,id)+
      '<div class="ti-e-axis-key"><span>● 当前模型点</span><span>◇ 同配方窗内最近10条手记</span>'+(q.showTheory?'<span>虚线 · 理论参考</span>'+
        (q.reachable?'<span>○ 等当参考</span>':'')+(q.color.start?'<span>△ 色变范围参考起点</span>':''):'')+'</div>'+
      '<p class="ti-e-note" data-titration-chart-note>'+esc(chartNote(q))+'</p>'+eqNote(q,opts?.eqSeek===true)+'</div>'+summary(q)+'</div>'+
      interpretation(q)+(q.showMethod?METHOD:'')+history(q)+'</section>':
      '<section data-titration-evidence data-titration-invalid="true"><p>还没有有效滴定读数。</p></section>';
    if(previous?.body!==body){host.innerHTML=STYLE+body;seen.set(host,{key,body,id});}
    return q.ok;
  }

  function create(){
    const entries=[],keys=new Set();
    function record(solution,options={}){
      const snap=snapshot(solution,options?.indicatorEnabled);
      if(!snap)return f({ok:false,code:'invalid'});
      if(keys.has(snap.key))return f({ok:false,code:'duplicate'});
      if(entries.length>=MAX_RECORDS)return f({ok:false,code:'full'});
      const entry=f({key:snap.key,snap});entries.push(entry);keys.add(entry.key);ownRows.add(entry);
      return f({ok:true,record:entry});
    }
    const getRecords=()=>f(entries.slice());
    const clear=()=>{const n=entries.length;entries.length=0;keys.clear();return n;};
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,create,observedColorBracket,MAX_RECORDS});
});
