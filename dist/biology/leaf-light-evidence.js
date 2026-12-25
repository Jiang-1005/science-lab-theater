/* LeafLightCore owns all classifications. This native fallback paints only its existing planar geometry and results. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LeafLightEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const W=360,H=202,SPOT_RADIUS=.135;
  const LEAF='M-1 .012C-.93 .122-.86 .223-.73 .303C-.66 .353-.57 .386-.48 .402C-.36 .439-.25 .432-.14 .427C.05 .437 .22 .397 .36 .364C.52 .325 .65 .245 .78 .175C.89 .116 .969 .073 1.035 .014C.963-.023 .899-.085 .81-.144C.693-.232 .578-.3 .436-.346C.294-.394 .143-.406-.009-.425C-.165-.435-.313-.445-.451-.407C-.595-.375-.767-.289-.884-.198C-.952-.138-.981-.06-1 .012Z';
  const STEM='M-1 .011C-1.06-.037-1.124-.022-1.19-.063C-1.202-.079-1.18-.096-1.167-.084C-1.11-.056-1.025-.071-.98-.021Z';
  const MID='M-1.015.008C-.69-.022-.35-.024-.045.004C.224.029.56.037.98.022';
  const contour={
    top:[[-.82,.17],[-.72,.29],[-.53,.368],[-.28,.406],[-.015,.403],[.25,.36],[.505,.286],[.735,.175]],
    bottom:[[-.832,-.154],[-.734,-.239],[-.553,-.351],[-.311,-.403],[-.04,-.395],[.215,-.36],[.472,-.271],[.712,-.173]]
  };
  const axis=[-.88,-.715,-.547,-.371,-.181,.019,.236,.46];
  const reasons=new Set([null,'unknown-start','different-leaves','same-light','edge']);
  const conclusions=new Set(['hidden','uncontrolled','no-contrast','supports']);
  const signals=new Set(['hidden','detected','not-detected','unknown']);
  let sequence=0;
  const enter=Number.isFinite;
  const style={ink:'#263e3f'};
  const clean=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=x=>Number(x.toFixed(5));
  function read(q){
    const state=q?.state,mask=q?.mask,samples=q?.samples;
    if(q?.ok===false||!state||!mask||!Array.isArray(samples)||samples.length!==2
      ||!['same','different'].includes(state.mode)||!['matched','unknown'].includes(state.start)||typeof state.revealed!=='boolean'
      ||!conclusions.has(q.conclusion)||!reasons.has(q.reason))return null;
    const goodPair=v=>v&&enter(v.x)&&enter(v.y)&&Math.abs(Math.hypot(v.x,v.y)-1)<1e-8;
    if(!goodPair(mask.normal)||!goodPair(mask.tangent)||Math.abs(mask.normal.x*mask.tangent.x+mask.normal.y*mask.tangent.y)>1e-8
      ||!enter(mask.offset)||Math.abs(mask.offset)>.691||Math.abs(mask.halfWidth-.19)>1e-8
      ||!enter(mask.halfWidth))return null;
    const a=samples.find(s=>s?.id==='A'),b=samples.find(s=>s?.id==='B');
    const goodSample=s=>s&&enter(s.x)&&enter(s.y)&&Math.abs(s.x)<=.85&&Math.abs(s.y)<=.4&&[true,false,null].includes(s.covered)
      &&/^(leaf-1|leaf-A|leaf-B)$/.test(s.specimenId)&&signals.has(s.signal)&&(state.revealed?s.signal!=='hidden':s.signal==='hidden');
    if(!goodSample(a)||!goodSample(b)||(!state.revealed&&q.conclusion!=='hidden'))return null;
    return {state,mask,a,b,conclusion:q.conclusion,reason:q.reason};
  }
  const signalText={
    hidden:'未揭晓',detected:'检出', 'not-detected':'未检出',unknown:'未能判定'
  };
  function sampleText(s,m){
    if(s.signal!=='unknown')return signalText[s.signal];
    if(s.covered===null)return '在遮光边缘，不判';
    return m.state.start==='unknown'?'起始不明，不判':signalText.unknown;
  }
  function leafReadout(q){
    const m=read(q);
    if(!m)return {a:'—',b:'—',headline:'暂无可读结果。'};
    let headline='结果尚未揭晓。';
    if(m.state.revealed){
      if(m.conclusion==='supports')headline='同一片叶的结果支持光照会影响本次淀粉检出。';
      else if(m.reason==='unknown-start')headline='起始状态不明，不能把结果归因于光照。';
      else if(m.reason==='different-leaves')headline='两点来自不同叶片，不能把差异只归因于光照。';
      else if(m.reason==='edge')headline='取样点在遮光边缘，不能作这次对照。';
      else if(m.reason==='same-light')headline='两点光照条件相同，不能作对照。';
      else headline='本次不能下结论。';
    }
    return {a:sampleText(m.a,m),b:sampleText(m.b,m),headline};
  }
  function veins(){
    let v='',h='';
    for(let i=0;i<axis.length;i++)for(const side of ['top','bottom']){
      const from=axis[i],[x,y]=contour[side][i],dir=side==='top'?1:-1,grow=.045+i*.011;
      const sy=from*.018,dx=x-from;
      v+='M'+num(from)+' '+num(sy)+'Q'+num(from+dx*.56)+' '+num(y*.49)+' '+num(x)+' '+num(y);
      const ca=from+dx*.44,ya=y*.45;
      h+='M'+num(ca)+' '+num(ya)+'q'+num(grow*.7)+' '+num(dir*.007)+' '+num(grow*1.35)+' '+num(dir*.034);
      if(i>0&&i<axis.length-1)
        h+='M'+num(from+dx*.66)+' '+num(y*.63)+'q'+num(-grow*.22)+' '+num(dir*.041)+' '+num(grow*.29)+' '+num(dir*.077);
    }
    return {v,h};
  }
  const veining=veins();
  function surface(p){
    return '<linearGradient id="'+p+'-leaf" x1="18%" y1="6%" x2="65%" y2="100%"><stop stop-color="#345d46"/><stop offset=".28" stop-color="#4d7a55"/><stop offset=".66" stop-color="#81a262"/><stop offset="1" stop-color="#b2c276"/></linearGradient>'
      +'<radialGradient id="'+p+'-lit" cx="53%" cy="57%" r="65%"><stop stop-color="#dbe394" stop-opacity=".33"/><stop offset=".74" stop-color="#e6e9a4" stop-opacity=".1"/><stop offset="1" stop-color="#f1f1b4" stop-opacity="0"/></radialGradient>'
      +'<linearGradient id="'+p+'-cover" x1="5%" y1="0%" x2="86%" y2="100%"><stop stop-color="#333e3b"/><stop offset=".52" stop-color="#303a39"/><stop offset="1" stop-color="#4a5144"/></linearGradient>'
      +'<linearGradient id="'+p+'-room" x2="0%" y2="100%"><stop stop-color="#fefff8"/><stop offset="1" stop-color="#e9f2e8"/></linearGradient>';
  }
  function detectedPattern(p){
    return '<pattern id="'+p+'-hit" patternUnits="userSpaceOnUse" width="4.2" height="4.2"><rect width="4.2" height="4.2" fill="#516286"/><path d="M-1 1l2-2M0 4.2L4.2 0M3.2 5.2l2-2" stroke="#28334f" stroke-width="1.45"/></pattern>';
  }
  function maskShape(mask){
    const n=mask.normal,t=mask.tangent,k=mask.offset,h=mask.halfWidth;
    const point=(along,across)=>[num(n.x*(k+across)+t.x*along),num(n.y*(k+across)+t.y*along)].join(' ');
    const border='M'+point(-1.8,-h)+'L'+point(1.8,-h)+' '+point(1.8,h)+' '+point(-1.8,h)+'Z';
    const rim='M'+point(-1.8,h-.015)+'L'+point(1.8,h-.015);
    const shade='M'+point(-1.8,-h+.01)+'L'+point(1.8,-h+.01);
    return {border,rim,shade};
  }
  function visibleDye(m,frame,p,mask){
    const found=[m.a,m.b].filter(s=>s.signal==='detected'&&s.specimenId===frame.specimen);
    if(!found.length)return '';
    const id=p+'-free-'+frame.key,k=frame.size;
    // Actual leaf layer, below the opaque sleeve and excluded from its strip.
    return '<clipPath id="'+id+'"><path clip-rule="evenodd" d="M-1.1 -.51H1.1V.51H-1.1Z '+mask.border+'"/></clipPath>'
      +'<g clip-path="url(#'+id+')">'+found.map(s=>'<g transform="translate('+s.x+' '+s.y+') scale('+num(1/k)+' '+num(-1/k)+')">'
      +'<circle data-leaf-detected-paint="'+s.id+'" r="'+num(k*SPOT_RADIUS)+'" fill="url(#'+p+'-hit)"/></g>').join('')+'</g>';
  }
  function iodineWash(m,frame,p,mask){
    const negative=[m.a,m.b].filter(s=>s.signal==='not-detected'&&s.specimenId===frame.specimen);
    if(!negative.length)return '';
    const id=p+'-previously-covered-'+frame.key;
    return '<clipPath id="'+id+'"><path d="'+mask.border+'"/></clipPath><g clip-path="url(#'+id+')">'
      +negative.map(s=>'<circle data-leaf-iodine-paint="'+s.id+'" cx="'+s.x+'" cy="'+s.y+'" r="'+SPOT_RADIUS+'" fill="#b47d34"/>').join('')+'</g>';
  }
  function blade(m,frame,p,inspection){
    const pLeaf=p+'-blade-'+frame.key,mask=maskShape(m.mask),scale=frame.size;
    return '<g data-leaf-evidence-specimen="'+frame.specimen+'" transform="translate('+frame.cx+' '+frame.cy+') scale('+scale+' '+(-scale)+')">'
      +'<path d="'+LEAF+'" transform="translate(.016 -.055)" fill="#355646" opacity=".125"/>'
      +'<path d="'+STEM+'" fill="#759050" stroke="#3f603b" stroke-width=".009"/>'
      +'<path d="'+LEAF+'" fill="url(#'+p+'-leaf)" stroke="#315740" stroke-width=".014"/>'
      +'<clipPath id="'+pLeaf+'"><path d="'+LEAF+'"/></clipPath>'
      +'<g clip-path="url(#'+pLeaf+')">'
      +'<path d="'+LEAF+'" fill="url(#'+p+'-lit)"/>'
      +'<path d="M-1 .014C-.62.52-.2.51 .34.365C.59.319.9.14 1.01.023" fill="none" stroke="#dce6ab" stroke-width=".022" opacity=".57"/>'
      +'<path d="'+veining.v+'" fill="none" stroke="#315541" stroke-width=".016" opacity=".45" transform="translate(.004 -.005)"/>'
      +'<path d="'+veining.v+'" fill="none" stroke="#ccda9e" stroke-width=".010" opacity=".73"/>'
      +'<path d="'+veining.h+'" fill="none" stroke="#d0db9d" stroke-width=".006" opacity=".53"/>'
      +'<path d="'+MID+'" fill="none" stroke="#3f603f" stroke-width=".023" opacity=".52"/>'
      +'<path d="'+MID+'" fill="none" stroke="#c6d49a" stroke-width=".013" opacity=".9"/>'
      +visibleDye(m,frame,p,mask)
      +(inspection?iodineWash(m,frame,p,mask):'<g data-leaf-mask="'+frame.key+'" data-offset="'+m.mask.offset+'" data-nx="'+m.mask.normal.x+'" data-ny="'+m.mask.normal.y+'" data-half-width="'+m.mask.halfWidth+'">'
      +'<path d="'+mask.border+'" fill="url(#'+p+'-cover)" stroke="#26322f" stroke-width=".002"/>'
      +'<path d="'+mask.shade+'" stroke="#1f2b29" stroke-width=".012" opacity=".92"/>'
      +'<path d="'+mask.rim+'" stroke="#7c8271" stroke-width=".009" opacity=".78"/></g>')+'</g>'
      +'<path d="'+LEAF+'" fill="none" stroke="#284c3d" stroke-width=".008"/></g>';
  }
  function stamp(m,s,frame){
    const x=num(frame.cx+s.x*frame.size),y=num(frame.cy-s.y*frame.size);
    const kind=s.signal,cover=s.covered===null?'edge':s.covered?'covered':'lit';
    const title=s.id+'。'+sampleText(s,m);
    return '<g data-leaf-sample="'+s.id+'" data-leaf-signal="'+kind+'" data-leaf-cover="'+cover
      +'" data-leaf-sample-specimen="'+s.specimenId+'" data-sample-x="'+s.x+'" data-sample-y="'+s.y+'" transform="translate('+x+' '+y+')"><title>'+clean(title)+'</title>'
      +'<path data-leaf-sample-patch="'+s.id+'" d="M-3 0h6M0-3v6" fill="none" stroke="#fbf5de" stroke-width="2.7"/>'
      +'<path d="M-3 0h6M0-3v6" fill="none" stroke="#46635a" stroke-width="1.15"/>'
      +'<path d="M0 10.9v7.1" fill="none" stroke="#fafdee" stroke-width="3.1"/>'
      +'<path d="M0 11.7v6.6" fill="none" stroke="#233f38" stroke-width="1.1"/>'
      +'<path d="M-9 18.5h18v15h-18z" fill="#fcfff5" stroke="#35544b" stroke-width="1.1"/>'
      +'<text y="29.9" text-anchor="middle" font-size="11.6" font-weight="780">'+s.id+'</text></g>';
  }
  const size=s=>' viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+clean(s)+'"';
  function renderLeafEvidence(q,inspectAssay=false){
    const m=read(q);
    if(!m)return '<svg'+size('暂无可用模型图。')+' data-leaf-evidence="invalid"><rect width="360" height="202" rx="15" fill="#f2f7eb"/></svg>';
    const p='leaf-ev-'+ ++sequence;
    const inspection=m.state.revealed&&inspectAssay===true;
    const split=m.state.mode==='different';
    const frames=split?[{cx:97,cy:101,size:72,key:'a-leaf',specimen:m.a.specimenId},{cx:273,cy:101,size:72,key:'b-leaf',specimen:m.b.specimenId}]:
      [{cx:191,cy:101,size:143,key:'same',specimen:m.a.specimenId}];
    const text=leafReadout(q);
    const describe=(inspection?'遮片已取下，查看原曝光后的取样组织。':'')+(split?'两片不同叶上的 A 和 B。':'同一片叶上的 A 和 B。')
      +(m.state.revealed?'A '+text.a+'，B '+text.b+'。'+text.headline:'观察遮光条和 A、B 的位置，结果未揭晓。');
    const dye=[m.a,m.b].some(s=>s.signal==='detected')?detectedPattern(p):'';
    return '<svg'+size(describe)+' data-leaf-evidence="'+(split?'different':'same')+'"><title>'+clean(describe)+'</title>'
      +'<defs>'+surface(p)+dye+'</defs>'
      +'<rect x="4" y="11" width="352" height="180" rx="15" fill="url(#'+p+'-room)" stroke="#9db3a3" stroke-width="1.4"/>'
      +'<path d="M19 18h322M20 184h320" stroke="#fffef5" stroke-width="1.4" stroke-linecap="round"/>'
      +(split?'<path d="M180 46v110" stroke="#839e8a" stroke-width="1.2" stroke-dasharray="3 4"/>':'')
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="'+style.ink+'">'
      +frames.map(f=>blade(m,f,p,inspection)).join('')
      +stamp(m,m.a,frames[0])+stamp(m,m.b,frames.at(-1))
      +'</g></svg>';
  }
  return Object.freeze({renderLeafEvidence,leafReadout});
});
