/* North-up orthographic evidence from the exact DayShadowCore shadow tip. No solar position is recomputed here. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DayShadowEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const W=360,H=233,X=180,Y=146,S=2.63,DX=60,YN=30,YS=-10;
  const INK='#28464e',NUM=Number.isFinite,inRange=(v,lo,hi)=>NUM(v)&&v>=lo&&v<=hi;
  const n=x=>Number(x.toFixed(5)), east=x=>n(X+x*S),north=y=>n(Y-y*S);
  const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let id=0;
  function read(q){
    const p=q?.params,u=q?.sun,d=q?.shadow;
    if(q?.ok!==true||!p||!u||!d||!Number.isInteger(p.minutes)||!inRange(p.minutes,480,960)
      ||!inRange(p.latitudeDeg,20,50)||!inRange(p.rodCm,6,20)
      ||!inRange(u.altitudeDeg,0,90)||!inRange(u.up,0,1)||u.up===0
      ||!inRange(d.eastCm,-DX,DX)||!inRange(d.northCm,0,YN)||!inRange(d.lengthCm,0,65)||d.lengthCm===0
      ||!inRange(d.bearingDeg,0,360)||!['正北','西北','东北'].includes(d.direction)
      ||typeof q.timeLabel!=='string'||!/^\d{2}:\d{2}$/.test(q.timeLabel)
      ||Math.abs(Math.hypot(d.eastCm,d.northCm)-d.lengthCm)>1e-9)return null;
    // The core already provides clockwise bearings. Name the measured
    // offset from north rather than leaving every morning at “northwest”.
    const direction=d.direction==='正北'?'正北':d.direction==='西北'
      ? '北偏西 '+(360-d.bearingDeg).toFixed(1)+'°'
      : '北偏东 '+d.bearingDeg.toFixed(1)+'°';
    return {
      p,u,d,time:q.timeLabel,length:d.lengthCm.toFixed(2),altitude:u.altitudeDeg.toFixed(1),direction
    };
  }
  function reading(q){
    const doc=read(q);
    return doc?{length:doc.length,altitude:doc.altitude,direction:doc.direction}:{length:'—',altitude:'—',direction:'—'};
  }
  const box=(label,state)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+ESC(label)+'" data-day-shadow-evidence="'+state+'">';
  function linear(id,a,b,c){
    return '<linearGradient id="'+id+'" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="'+a+'"/><stop offset=".52" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
  }
  function grid(){
    let minor='',major='';
    for(let i=-DX;i<=DX;i+=5){
      const v='M'+east(i)+' '+north(YN)+'V'+north(YS);
      if(i%10)minor+=v;else major+=v;
    }
    for(let i=YS;i<=YN;i+=5){
      const h='M'+east(-DX)+' '+north(i)+'H'+east(DX);
      if(i%10)minor+=h;else major+=h;
    }
    return '<g data-day-shadow-grid="5cm" data-svg-units-per-cm="'+S+'" data-origin-x="'+X+'" data-origin-y="'+Y+'">'
      +'<rect x="'+east(-DX)+'" y="'+north(YN)+'" width="'+n(2*DX*S)+'" height="'+n((YN-YS)*S)+'" rx="2" fill="#f8f7ed" stroke="#8da6a3" stroke-width="1.15"/>'
      +'<path d="'+minor+'" fill="none" stroke="#d1dfd8" stroke-width=".73"/>'
      +'<path d="'+major+'" fill="none" stroke="#a4b9b0" stroke-width=".86"/>'
      +'<path d="M'+X+' '+north(YN)+'V'+north(YS)+'M'+east(-DX)+' '+Y+'H'+east(DX)+'" fill="none" stroke="#829d95" stroke-width="1.12"/>'
      +'<rect x="'+east(-DX)+'" y="'+north(YN)+'" width="'+n(2*DX*S)+'" height="'+n((YN-YS)*S)+'" rx="2" fill="none" stroke="#829d95" stroke-width=".97"/></g>';
  }
  function compass(){
    return '<g data-day-shadow-compass="fixed" font-size="13.4" font-weight="760">'
      +'<text data-day-shadow-cardinal="north" x="180" y="30" text-anchor="middle">北</text>'
      +'<path d="M180 37l-4.2 7.8h8.4Z" fill="#315c64"/><path d="M180 44v18" stroke="#315c64" stroke-width="1.15"/>'
      +'<text data-day-shadow-cardinal="west" x="12" y="149.5" text-anchor="middle">西</text>'
      +'<text data-day-shadow-cardinal="east" x="348" y="149.5" text-anchor="middle">东</text>'
      +'<text data-day-shadow-cardinal="south" x="180" y="197.5" text-anchor="middle">南</text></g>';
  }
  function scale(){
    const xx=25,yy=211,dx=30;
    let marks='';
    for(let i=0;i<=dx;i+=5){
      const x=n(xx+i*S),main=i%10===0;
      marks+='<path data-day-shadow-scale-cm="'+i+'" d="M'+x+' '+yy+'v'+(main?'5':'3.6')+'" stroke="#496965" stroke-width="1"/>';
      if(main)marks+='<text x="'+x+'" y="227" text-anchor="middle" font-size="11.1" font-weight="690">'+i+'</text>';
    }
    return '<g data-day-shadow-ruler="cm" data-svg-units-per-cm="'+S+'">'
      +'<path d="M'+xx+' '+yy+'h'+n(dx*S)+'" stroke="#496965" stroke-width="1.2"/>'
      +marks+'<text x="115" y="226.8" font-size="11.5" font-weight="640">cm</text>'
      +'<text x="204" y="226.7" font-size="11.5" font-weight="650">每格 5 cm</text></g>';
  }
  function ray(m){
    const x=east(m.d.eastCm),y=north(m.d.northCm),dx=x-X,dy=y-Y,l=Math.hypot(dx,dy);
    const u=dx/l,v=dy/l,len=Math.min(7,l*.42),half=Math.min(3.8,l*.22);
    // The pointer encroaches toward the foot only. Its apex is the actual tip.
    const point=(k,a)=>n(x-u*k-v*a)+' '+n(y-v*k+u*a);
    return '<g data-day-shadow-shape="true">'
      +'<line data-day-shadow-segment="true" x1="'+X+'" y1="'+Y+'" x2="'+x+'" y2="'+y+'" stroke="#344a50" stroke-width="3.05" stroke-linecap="butt"'
      +' stroke-dasharray="'+n(l-len*.7)+' '+n(l+2)+'"/>'
      +'<path data-day-shadow-tip="true" data-east-cm="'+m.d.eastCm+'" data-north-cm="'+m.d.northCm+'" data-svg-x="'+x+'" data-svg-y="'+y+'"'
      +' d="M'+point(0,0)+'L'+point(len,-half)+' '+point(len,half)+'Z" fill="#263f47"/>'
      +'<circle data-day-shadow-foot="true" data-east-cm="0" data-north-cm="0" cx="'+X+'" cy="'+Y+'" r="2.85" fill="#fcfff2" stroke="#233e43" stroke-width="1.12"/>'
      +'<circle cx="'+X+'" cy="'+Y+'" r="1.18" fill="#315b61"/></g>';
  }
  function renderDiagram(q){
    const m=read(q);
    if(!m)return box('暂无当前模型数据。','invalid')+'<rect width="'+W+'" height="'+H+'" rx="14" fill="#f3f7f0"/></svg>';
    const p='sun-shadow-e-'+ ++id;
    const name='虚拟平面杆影，北在上，东在右，方格 5 厘米。当地真太阳时 '+m.time+'，太阳高度 '+m.altitude+' 度。'
      +'杆脚在原点，影向'+m.direction+'，模型影长 '+m.length+' 厘米。';
    return box(name,'ready')+'<title>'+ESC(name)+'</title><defs>'
      +linear(p+'-room','#fdfef6','#f8faf2','#edf4ea')
      +linear(p+'-frame','#d7e8df','#c2d9d0','#a7c0b8')+'</defs>'
      +'<rect x="3" y="5" width="354" height="224" rx="13" fill="url(#'+p+'-room)" stroke="#9eb4a5" stroke-width="1.14"/>'
      +'<g font-family="Noto Sans CJK SC,system-ui,sans-serif" fill="'+INK+'" style="font-variant-numeric:tabular-nums">'
      +'<path d="M17 63h326l5 6v109l-6 7H17l-5-6V69Z" fill="url(#'+p+'-frame)" stroke="#93a9a3" stroke-width="1.05"/>'
      +'<path d="M17 65h325M17 181h325" fill="none" stroke="#eff9ed" stroke-width="1.02" opacity=".96"/>'
      +grid()+ray(m)+compass()+scale()+'</g></svg>';
  }
  return Object.freeze({renderDiagram,reading});
});
