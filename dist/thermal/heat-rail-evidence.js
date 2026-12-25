/* The temperatures and thresholds come from HeatRailCore snapshots. This file only draws and formats them. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.HeatRailEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function buildEvidence(){
  'use strict';
  const W=360,H=251,X0=53,X1=330,L=.22,Y={a:76,b:129};
  const BASE=20,TOP=80,TARGETS=[35,40,45];
  const hexes=['#173b50','#285f68','#447879','#698e79','#99a579','#d0be79','#f9df80'];
  const palette=hexes.map(h=>[1,3,5].map(offset=>Number.parseInt(h.slice(offset,offset+2),16)));
  const NUM=Number.isFinite, inRange=(x,l,h)=>NUM(x)&&x>=l&&x<=h;
  const ESC=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nx=x=>Number(x.toFixed(5));
  const px=x=>nx(X0+(X1-X0)*(x/L));
  const numstr=x=>String(Number(x.toFixed(3)));
  let sequence=0;
  function thermalColor(tempC){
    if(!NUM(tempC))return '#647b83';
    const v=(Math.min(TOP,Math.max(BASE,tempC))-BASE)/10;
    if(Number.isInteger(v))return hexes[v];
    const index=Math.floor(v),f=v-index;
    return '#'+palette[index].map((a,i)=>Math.round(a+(palette[index+1][i]-a)*f).toString(16).padStart(2,'0')).join('');
  }
  function val(v,target){
    const shown=v.tempC.toFixed(1);
    // The current core status decides the target event, not the formatted number.
    if(v.status==='below'&&Number(shown)>=target)return '＜'+target.toFixed(1);
    return shown;
  }
  function read(q,frame){
    if(q?.ok!==true||frame?.ok!==true||!inRange(frame.t,0,120)||!inRange(q.baseC,BASE,30)||q.params?.startC!==q.baseC||q.limitSec!==120||!TARGETS.includes(q.thresholdC)||(q.params?.targetC??35)!==q.thresholdC
      ||q.lengthM!==L||typeof q.sameDistance!=='boolean'||!inRange(q.params?.bathC,40,TOP))return null;
    const x=q.positions;
    if(!Array.isArray(x)||x.length<2||x[0]!==0||x.at(-1)!==L||x.some((v,i)=>!inRange(v,0,L)||(i>0&&v<=x[i-1])))return null;
    const res={};
    for(const k of ['a','b']){
      const s=frame[k],source=q[k];
      if(!s||!source||s.id!==k.toUpperCase()||s.id!==source.id||s.xM!==source.dist||!inRange(s.xM,.02,.18)
        ||!inRange(s.tempC,q.baseC,q.params.bathC)
        ||!['below','reached'].includes(s.status)||!Array.isArray(s.profile)||s.profile.length!==x.length
        ||s.profile[0]!==q.params.bathC||s.profile.some(t=>!inRange(t,q.baseC,q.params.bathC)))return null;
      res[k]={...s,label:val(s,q.thresholdC)};
    }
    return {a:res.a,b:res.b,positions:x,paired:q.sameDistance,t:frame.t};
  }
  function reading(q,f){
    const d=read(q,f);
    return d?{a:d.a.label,b:d.b.label}:{a:'—',b:'—'};
  }
  function gradient(p,c1,c2,c3,horizontal=false){
    return '<linearGradient id="'+p+'" x1="0%" y1="0%" x2="'+(horizontal?'100%':'0%')+'" y2="'+(horizontal?'0%':'100%')+'"><stop stop-color="'+c1+'"/><stop offset=".57" stop-color="'+c2+'"/><stop offset="1" stop-color="'+c3+'"/></linearGradient>';
  }
  function peg(x,y){
    return '<g transform="translate('+x+' '+y+')"><circle r="2.8" fill="#bdcdcd" stroke="#5b7979" stroke-width=".8"/><path d="M-1.4 1.1l2.8-2.2" stroke="#637b7e" stroke-width=".8"/></g>';
  }
  function stem(k,s,p,coldStart,positions){
    const y=Y[k],x=px(s.xM),mark=k==='a'?'A':'B';
    const layers=s.profile.map((temp,i)=>{
      // Use halfway boundaries between neighboring model positions,
      // including the finer samples next to the isothermal contact.
      const at=positions[i],lo=i===0?0:(at+positions[i-1])/2,
        hi=i===positions.length-1?L:(at+positions[i+1])/2;
      // The fixed-temperature boundary has zero extent in the initially cold rail.
      const painted=coldStart&&i===0?s.profile[1]:temp;
      return '<rect data-heat-sample="'+i+':'+temp+'" x="'+px(lo)+'" y="'+(y-5.5)
        +'" width="'+nx(px(hi)-px(lo))+'" height="11" fill="'+thermalColor(painted)+'"/>';
    }).join('');
    const a=k==='a',badge=a?'<circle cx="21" cy="'+y+'" r="9.2" fill="#f8fdf6" stroke="#45666a" stroke-width="1.35"/>':
      '<rect x="12.2" y="'+(y-8.8)+'" width="17.6" height="17.6" rx="2.2" fill="#f8fdf6" stroke="#45666a" stroke-width="1.35"/>';
    return '<g data-heat-rail="'+k+'">'
      +'<path d="M'+X0+' '+(y-9)+'h277l6 4v15l-6 4H'+X0+'Z" fill="url(#'+p+'-metal)" stroke="#67858a" stroke-width="1.25"/>'
      +'<path d="M'+X0+' '+(y+5)+'h277l6-4v9l-6 4H'+X0+'Z" fill="url(#'+p+'-side)" stroke="#628088" stroke-width=".9"/>'
      +'<path d="M'+X0+' '+(y-7.1)+'H328" stroke="#f3faf1" stroke-width="1.15"/>'
      +'<g data-heat-profile="'+k+'" shape-rendering="crispEdges">'+layers+'</g>'
      +'<path data-heat-boundary-c="'+s.profile[0]+'" d="M'+X0+' '+(y-5.5)+'v11" stroke="'+thermalColor(s.profile[0])+'" stroke-width="1"/>'
      +'<path d="M'+X1+' '+(y-6.1)+'l5 2v12l-5 3Z" fill="#c5d1ce" stroke="#6f8c8b" stroke-width="1"/>'
      +'<g data-heat-clip="'+k+'" data-x-m="'+s.xM+'" data-temp-c="'+s.tempC+'" data-status="'+s.status+'" transform="translate('+x+' '+y+')">'
      +'<path d="M-5.5 6v6h11v-6m-9.5-13v-5h8v5" fill="none" stroke="#294e52" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<path d="M0-14v9M0 5v9" stroke="#fffdf5" stroke-width="2.1"/>'
      +(a?'<circle data-heat-contact="a" r="3.05" fill="#fcfff4" stroke="#213f45" stroke-width="1.15"/>':
        '<rect data-heat-contact="b" x="-2.85" y="-2.85" width="5.7" height="5.7" rx=".7" fill="#fcfff4" stroke="#213f45" stroke-width="1.15"/>')
      +'</g>'+badge+'<text x="21" y="'+(y+4.05)+'" text-anchor="middle" font-size="12.4" font-weight="800">'+mark+'</text></g>';
  }
  function ruler(){
    const ticks=Array.from({length:23},(_,i)=>{
      const major=[0,2,6,10,14,18,22].includes(i),x=px(i/100);
      return '<path data-heat-cm="'+i+'" d="M'+x+' 176v'+(major?8:4.6)+'" stroke-width="'+(major?'1.05':'.7')+'"/>';
    }).join('');
    const labels=[0,2,6,10,14,18,22].map(i=>'<text x="'+px(i/100)+'" y="197" text-anchor="middle" font-weight="690">'+i+'</text>').join('');
    return '<g data-heat-ruler="cm"><path d="M53 176h277" fill="none" stroke="#557578" stroke-width="1.1"/>'
      +'<g fill="none" stroke="#5a7776">'+ticks+'</g>'
      +'<g font-size="11.8">'+labels+'<text x="33" y="197" text-anchor="end" font-weight="630">cm</text></g></g>';
  }
  function scale(p){
    const z=64,span=257,values=[20,35,50,65,80],items=values.map((temp,i)=>{
      const x=nx(z+i*span/4),label=i===4?'80 °C':String(temp);
      return '<path d="M'+x+' 225v4" stroke="#395e60" stroke-width="1.05"/>'
        +'<text data-heat-legend-value="'+temp+'" x="'+x+'" y="241" font-size="11.8" font-weight="720" text-anchor="middle">'+label+'</text>';
    }).join('');
    return '<g data-heat-legend="absolute-20-80-c"><rect x="'+z+'" y="214" width="'+span+'" height="11" rx="1.3" fill="url(#'+p+'-thermal)" stroke="#657a72" stroke-width=".75"/>'+items+'</g>';
  }
  const name=(r,target)=>r.id+'：距起点 '+numstr(r.xM*100)+' 厘米，'+r.label.replace('＜','略低于 ')+' 摄氏度，'+(r.status==='reached'?'模型已到 ':'尚未到 ')+target+' °C。';
  const svg=(label,state)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+ESC(label)+'" data-heat-evidence="'+state+'">';
  function renderDiagram(q,f){
    const m=read(q,f);
    if(!m)return svg('暂无当前模型读数。','invalid')+'<rect width="'+W+'" height="'+H+'" rx="12" fill="#f2f8f1"/></svg>';
    const p='heat-rail-e-'+ ++sequence,LABEL='虚拟导热双轨，绝对温标 20 至 80 摄氏度。轨面显示模型温度，热端附近加密取样。'
      +(m.paired?'两枚探夹同距。':'两枚探夹不同距。')+name(m.a,q.thresholdC)+name(m.b,q.thresholdC);
    const defs=gradient(p+'-cover','#fbfff9','#f4faf3','#e9f2ec')
      +gradient(p+'-metal','#f1f7ef','#bcceca','#9eb5b5')
      +gradient(p+'-side','#a1b9b5','#9db6af','#789598')
      +gradient(p+'-dock','#9fbabb','#729492','#678a87',true)
      +gradient(p+'-platform','#e9efdc','#dbdfc7','#c6d0b5')
      +'<linearGradient id="'+p+'-thermal" color-interpolation="sRGB" x1="0%" x2="100%" y1="0%" y2="0%">'
      +hexes.map((h,i)=>'<stop offset="'+nx(i/(hexes.length-1))+'" stop-color="'+h+'"/>').join('')+'</linearGradient>';
    return svg(LABEL,'ready')+'<title>'+ESC(LABEL)+'</title><defs>'+defs+'</defs>'
      +'<rect x="3" y="5" width="354" height="240" rx="14" fill="url(#'+p+'-cover)" stroke="#a2b8ad" stroke-width="1.18"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="#26494b" style="font-variant-numeric:tabular-nums">'
      +'<path d="M32 161h305l8 6H24Z" fill="url(#'+p+'-platform)" stroke="#a0b6a1" stroke-width="1.1"/>'
      +'<path d="M24 167h321v6H24Z" fill="#afc2ac" stroke="#95ad9b" stroke-width=".95"/>'
      +'<path d="M35 169h301" stroke="#eef6e6" stroke-width="1.1"/>'
      +'<path d="M302 88h11v76h-11zm-211 0h11v76H91z" fill="url(#'+p+'-side)" stroke="#809b98" stroke-width=".9"/>'
      +'<path d="M32 32l6-8h18l7 8v119l-7 7H38l-6-7Z" fill="url(#'+p+'-metal)" stroke="#648888" stroke-width="1.4"/>'
      +'<rect x="31" y="33" width="27" height="117" rx="5" fill="url(#'+p+'-dock)" stroke="#567d7b" stroke-width="1.15"/>'
      +'<path d="M36 41v97M49 45v92" stroke="#c6d8cc" stroke-width="1.2" opacity=".79"/>'
      +peg(45,47)+peg(45,144)
      +(m.paired?'<path data-heat-aligned="true" d="M'+px(m.a.xM)+' 58V185" fill="none" stroke="#3c6569" stroke-width="1.15" stroke-dasharray="3 3"/>':'')
      +stem('a',m.a,p,m.t===0,m.positions)+stem('b',m.b,p,m.t===0,m.positions)+ruler()+scale(p)+'</g></svg>';
  }
  return Object.freeze({renderDiagram,reading,thermalColor});
});
