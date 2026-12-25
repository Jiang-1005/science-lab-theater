/* Orthographic drawing and accessible readings from one CircleRollCore snapshot. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CircleRollEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const W=360,H=268,SCALE=8.2,FLOOR=169,X0=21,X1=338,MAX_TRAVEL=115;
  const OVERVIEW_X=28,OVERVIEW_END=332,ink='#224248';
  const NUM=Number.isFinite, inc=(x,l,h)=>NUM(x)&&x>=l&&x<=h;
  const xy=p=>p&&NUM(p.x)&&NUM(p.y);
  const n=x=>Number(x.toFixed(5));
  const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const capital={roll:'沿轨滚动',spin:'原地转动'};
  let prefix=0;
  function read(q){
    if(q?.ok!==true||!Object.hasOwn(capital,q.params?.mode)||!inc(q.params?.diameterCm,6,18)||!inc(q.angleDeg,0,720)
      ||q.params.angleDeg!==q.angleDeg||!Number.isInteger(q.laps)||q.laps<0||q.laps>2||typeof q.complete!=='boolean'
      ||![null,'spin','partial'].includes(q.reason)||!xy(q.centerCm)||!xy(q.rimMarkCm)||!xy(q.contactCm)
      ||q.radiusCm!==q.params.diameterCm/2||q.centerCm.y!==q.radiusCm||q.contactCm.y!==0
      ||q.contactCm.x!==q.centerCm.x||q.centerCm.x!==q.travelCm||!inc(q.travelCm,0,MAX_TRAVEL))return null;
    const delta=Math.hypot(q.rimMarkCm.x-q.centerCm.x,q.rimMarkCm.y-q.centerCm.y);
    if(Math.abs(delta-q.radiusCm)>1e-8)return null;
    const spin=q.params.mode==='spin';
    if(spin&&(q.travelCm!==0||q.reason!=='spin')||!spin&&q.reason==='spin')return null;
    const scored=!spin&&q.complete&&q.reason===null&&inc(q.reportCm,1,MAX_TRAVEL)&&inc(q.ratio,1,9);
    if(!scored&&(q.reportCm!==null||q.ratio!==null||q.reason===null))return null;
    return {q,scored};
  }
  const fmt=(v,k)=>v>0&&Number(v.toFixed(k))===0?'＜'+(.1**k).toFixed(k):v.toFixed(k);
  function reference(q){
    const m=read(q);
    // Even at two complete turns, the fixed marker represents ONE circumference.
    return m?.scored?Object.freeze({diameterCm:q.params.diameterCm,reportCm:q.reportCm,ratio:q.ratio}):null;
  }
  function reading(q){
    const m=read(q);
    return m?{travel:fmt(q.travelCm,2),report:m.scored?fmt(q.reportCm,2):'—',ratio:m.scored?fmt(q.ratio,3):'—'}
      :{travel:'—',report:'—',ratio:'—'};
  }
  function renderTable(q){
    const m=read(q);
    if(!m)return '<p>暂无模型记录。</p>';
    const r=reading(q);
    return '<table data-circle-roll-readings="true" style="width:100%;table-layout:fixed;text-align:left">'
      +'<caption style="text-align:left">本次模型读数</caption><thead><tr><th scope="col">直径 / cm</th><th scope="col">距起点 / cm</th><th scope="col">一圈 / cm</th><th scope="col">周长÷直径</th></tr></thead>'
      +'<tbody><tr><td>'+ESC(q.params.diameterCm)+'</td><td>'+ESC(r.travel)+'</td><td>'+ESC(r.report)+'</td><td>'+ESC(r.ratio)+'</td></tr></tbody></table>'
      +'<p data-circle-roll-reading-limits="true">'+(m.scored?'一圈读数不等于两圈合计。':q.params.mode==='spin'?'原地转不记录周长。':'沿轨恰好滚满一圈或两圈，才记一圈。')+'</p>';
  }
  const GR=(id,cs,rx=false)=>rx?
    '<radialGradient id="'+id+'" cx="35%" cy="27%" r="70%">'+cs.map(([a,b])=>'<stop offset="'+a+'" stop-color="'+b+'"/>').join('')+'</radialGradient>':
    '<linearGradient id="'+id+'" x1="0%" y1="0%" x2="0%" y2="100%">'+cs.map(([a,b])=>'<stop offset="'+a+'" stop-color="'+b+'"/>').join('')+'</linearGradient>';
  const svg=(label,v)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+ESC(label)+'" data-circle-roll-evidence="'+v+'">';
  function sourceFrame(q){
    // Camera tracking only: one immutable calibration for all wheel diameters and states.
    const left=Math.max(-12,q.centerCm.x-19.4),xAt=v=>n(X0+(v-left)*SCALE);
    return {left,xAt,right:left+(X1-X0)/SCALE};
  }
  function nearRuler(q,v){
    const first=Math.max(0,Math.ceil(v.left)),last=Math.min(MAX_TRAVEL,Math.floor(v.right)),draw=[];
    for(let i=first;i<=last;i++){
      const x=v.xAt(i),major=i%5===0;
      draw.push('<path data-circle-roll-cm="'+i+'" d="M'+x+' 174v'+(major?10:5.2)+'" stroke="#4f6867" stroke-width="'+(major?'1.15':'.8')+'"/>');
      if(major)draw.push('<text x="'+x+'" y="198" text-anchor="middle" font-size="12.6" font-weight="700">'+i+'</text>');
    }
    const start=Math.max(X0,v.xAt(0)),end=Math.min(X1,v.xAt(MAX_TRAVEL)),contact=v.xAt(q.contactCm.x);
    const span=q.travelCm>0?'<path data-circle-roll-footprint="true" d="M'+start+' '+FLOOR+'H'+contact+'" stroke="#1d695e" stroke-width="3.3" stroke-linecap="round"/>':'';
    return '<g data-circle-roll-near-ruler="cm" data-cm-per-division="1" data-px-per-cm="'+SCALE+'" data-window-left-cm="'+v.left+'">'
      +'<path d="M'+X0+' '+FLOOR+'H'+X1+'" stroke="#5a7774" stroke-width="1.1"/>'
      +'<path d="M'+start+' 174H'+end+'" stroke="#8c9d91" stroke-width=".75"/>'
      +span+(q.travelCm>0&&v.left>0?'<path d="M'+(X0+8)+' 165l-6 4 6 4" stroke="#1d695e" stroke-width="1.35" fill="none" stroke-linecap="round" stroke-linejoin="round"/>':'')
      +'<g fill="'+ink+'">'+draw.join('')+'</g>'
      +'<text x="17" y="214" font-size="11.7" font-weight="690">近尺 · 1 cm/格</text></g>';
  }
  function fullRuler(q,reference){
    const xAt=x=>n(OVERVIEW_X+(OVERVIEW_END-OVERVIEW_X)*x/MAX_TRAVEL);
    const labels=[0,20,40,60,80,100,115],ticks=labels.map(x=>'<path d="M'+xAt(x)+' 238v5" stroke="#52746c" stroke-width="1.05"/>'
      +'<text x="'+xAt(x)+'" y="256" text-anchor="middle" font-size="11.5" font-weight="700">'+x+'</text>').join('');
    const p=xAt(q.travelCm), r=reference?.reportCm;
    const ref=inc(r,1,MAX_TRAVEL)?'<path data-circle-roll-reference-cursor="cm" data-reference-cm="'+r+'" d="M'+xAt(r)+' 238l4 7h-8Z" fill="#347991" stroke="#174c62" stroke-width=".8"/>':'';
    return '<g data-circle-roll-full-ruler="cm" data-range="0,115" data-travel-cm="'+q.travelCm+'">'
      +'<text x="17" y="228" font-size="11.7" font-weight="690">全程尺 · cm</text>'
      +'<path d="M'+OVERVIEW_X+' 238H'+OVERVIEW_END+'" stroke="#8fa99c" stroke-width="2"/>'
      +(q.travelCm?'<path data-circle-roll-progress="true" d="M'+OVERVIEW_X+' 238H'+p+'" stroke="#246d60" stroke-width="3"/>':'')
      +ticks+ref+'<path data-circle-roll-cursor="full" d="M'+n(p-3.65)+' 230.8h7.3v4.4l-3.65 4-3.65-4Z" fill="#f9fdf3" stroke="#285b54" stroke-width="1.1"/></g>';
  }
  function wheel(q,v,p){
    const cx=v.xAt(q.centerCm.x),cy=n(FLOOR-q.centerCm.y*SCALE),r=q.radiusCm*SCALE;
    const mx=v.xAt(q.rimMarkCm.x),my=n(FLOOR-q.rimMarkCm.y*SCALE);
    const ix=(cx-mx)/r,iy=(cy-my)/r; // from actual mark toward hub
    const step=(depth,across)=>n(mx+ix*depth-iy*across)+' '+n(my+iy*depth+ix*across);
    const d=Math.min(10,r*.29),w=Math.min(5.5,r*.17);
    const bolts=Array.from({length:5},(_,i)=>'<circle cy="'+n(-r*.27)+'" r="'+n(Math.max(1.2,r*.037))+'" fill="#485f63" stroke="#b1c3bd" stroke-width=".55" transform="rotate('+i*72+')"/>').join('');
    const spines=Array.from({length:5},(_,i)=>'<path d="M'+n(-r*.073)+' '+n(-r*.27)+' L'+n(-r*.126)+' '+n(-r*.69)
      +' Q0 '+n(-r*.77)+' '+n(r*.126)+' '+n(-r*.69)+'L'+n(r*.073)+' '+n(-r*.27)+'Z" fill="url(#'+p+'-spoke)" stroke="#518181" stroke-width=".7" transform="rotate('+i*72+')"/>').join('');
    return '<g data-circle-roll-wheel="true" data-center-cm-x="'+q.centerCm.x+'" data-center-cm-y="'+q.centerCm.y+'" data-radius-cm="'+q.radiusCm+'">'
      +'<defs><clipPath id="'+p+'-wheel-clip"><circle cx="'+cx+'" cy="'+cy+'" r="'+n(r)+'"/></clipPath></defs>'
      +'<g transform="translate('+cx+' '+cy+')">'
      +'<circle r="'+n(r-.5)+'" fill="url(#'+p+'-rubber)" stroke="#1d3338" stroke-width="1"/>'
      +'<circle r="'+n(r*.92)+'" fill="none" stroke="#74888b" stroke-width="1.1"/>'
      +'<circle r="'+n(r*.855)+'" fill="#325158" stroke="#1c393d" stroke-width="1"/>'
      +'<circle r="'+n(r*.79)+'" fill="url(#'+p+'-anodized)" stroke="#799595" stroke-width="1.15"/>'
      +'<circle r="'+n(r*.71)+'" fill="#485f63" stroke="#93a9a4" stroke-width=".9"/>'
      +'<g data-circle-roll-spokes="true" transform="rotate('+q.angleDeg+')">'+spines+bolts+'</g>'
      +'<circle r="'+n(r*.215)+'" fill="url(#'+p+'-core)" stroke="#557876" stroke-width="1.05"/>'
      +'<circle r="'+n(r*.123)+'" fill="#658a88" stroke="#d8e6d9" stroke-width="1"/>'
      +'</g><line data-circle-roll-radius-line="true" x1="'+cx+'" y1="'+cy+'" x2="'+mx+'" y2="'+my+'" clip-path="url(#'+p+'-wheel-clip)"'
      +' stroke="#fff9dd" stroke-width="1.3" stroke-dasharray="2.5 3.4" opacity=".88"/>'
      +'<path data-circle-roll-rim-mark="true" data-x-cm="'+q.rimMarkCm.x+'" data-y-cm="'+q.rimMarkCm.y+'" data-tip-x="'+mx+'" data-tip-y="'+my+'"'
      +' d="M'+step(0,0)+'L'+step(d,-w)+' '+step(d,w)+'Z" clip-path="url(#'+p+'-wheel-clip)" fill="#ffd475" stroke="#473d35" stroke-width="1.05" stroke-linejoin="round"/>'
      +'<circle data-circle-roll-center="true" cx="'+cx+'" cy="'+cy+'" r="2.25" fill="#f5f8ee" stroke="#354e4f" stroke-width=".8"/>'
      +'<path data-circle-roll-contact="true" data-x-cm="'+q.contactCm.x+'" data-y-cm="0" d="M'+n(cx-2.65)+' 170.4h5.3" stroke="#244c47" stroke-width="1.45" stroke-linecap="round"/></g>';
  }
  // Front projection of the two coaxial stands: the back pair lies behind
  // the front pair. The lower scale still measures axle travel, not spin.
  function spinStand(q,v){
    if(q.params.mode!=='spin')return '';
    const r=q.radiusCm,yy=y=>n(FLOOR-y*SCALE),y=yy(r);
    const legs=[-1,1].map(k=>{
      const a=v.xAt(k*1.10),b=v.xAt(k*.085*r),h=yy(r*(1-.095));
      return '<path d="M'+a+' '+yy(-.205)+'L'+b+' '+h+'" stroke="#4d7168" stroke-width="2.1"/>'
        +'<path d="M'+(a-2.3)+' '+yy(-.378)+'h4.6" stroke="#3c5854" stroke-width="1.9"/>';
    }).join('');
    return '<g data-circle-roll-spin-stand="true" aria-label="轴承架固定轮心，车轮仍可转动">'+legs
      +'<circle data-circle-roll-journal="fixed" cx="'+v.xAt(0)+'" cy="'+y+'" r="'+n(.129*r*SCALE)+'" fill="none" stroke="#496d65" stroke-width="'+n(.046*r*SCALE)+'"/>'
      +'<circle cx="'+v.xAt(0)+'" cy="'+y+'" r="'+n(.0885*r*SCALE)+'" fill="none" stroke="#bb914e" stroke-width="'+n(.035*r*SCALE)+'"/></g>';
  }
  function renderDiagram(q,reference=null){
    const m=read(q);
    if(!m)return svg('暂无可用模型。','invalid')+'<rect x="2" y="3" width="356" height="262" rx="13" fill="#f5f8ef"/></svg>';
    const p='circle-roll-e-'+ ++prefix,r=reading(q),v=sourceFrame(q);
    const label=capital[q.params.mode]+'，直径 '+q.params.diameterCm+' 厘米，模型距起点 '+r.travel.replace('＜','不足 ')+' 厘米。'
      +(m.scored?'这一圈 '+r.report+' 厘米。':q.params.mode==='spin'?'原地转不能求周长。':'未在整圈处，不能记周长。')
      +'近尺每格一厘米；下方的全程尺从零到一百一十五厘米。'
      +(inc(reference?.reportCm,1,MAX_TRAVEL)?'蓝标是一圈对照：直径 '+reference.diameterCm+' 厘米，周长 '+fmt(reference.reportCm,2)+' 厘米。':'');
    const defs=GR(p+'-room',[['0%','#fdfef7'],['100%','#eaf2e7']])
      +GR(p+'-ruler',[['0%','#f3ebd0'],['55%','#f2ecd6'],['100%','#e4d4b3']])
      +GR(p+'-rubber',[['0%','#67858a'],['68%','#354e54'],['100%','#253b43']],true)
      +GR(p+'-anodized',[['0%','#f9fff2'],['48%','#c3d9d2'],['100%','#749994']],true)
      +GR(p+'-spoke',[['0%','#e0eee5'],['64%','#9dbab7'],['100%','#6c9491']])
      +GR(p+'-core',[['0%','#fcffef'],['55%','#a6c4be'],['100%','#72948f']],true);
    return svg(label,'ready')+'<title>'+ESC(label)+'</title><defs>'+defs+'</defs>'
      +'<rect x="2" y="3" width="356" height="262" rx="13" fill="url(#'+p+'-room)" stroke="#9eb6a5" stroke-width="1.1"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="'+ink+'" style="font-variant-numeric:tabular-nums">'
      +'<path d="M22 166h315l9 9v25H13v-25Z" fill="url(#'+p+'-ruler)" stroke="#9da894" stroke-width="1.1"/>'
      +'<path d="M13 200h333v5H13Z" fill="#b4af93" stroke="#9da087" stroke-width=".8"/><path d="M19 202h322" stroke="#ede7c6" stroke-width="1.1"/>'
      +'<path d="M24 167h310" stroke="#fff8dd" stroke-width="1.2" opacity=".9"/>'
      +nearRuler(q,v)+wheel(q,v,p)+spinStand(q,v)+fullRuler(q,reference)+'</g></svg>';
  }
  return Object.freeze({renderDiagram,reading,renderTable,reference});
});
