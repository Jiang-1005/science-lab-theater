/* Read the same solved state and sampled bob positions as the 3D stage. In this view y points down. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PendulumPeriodEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const W=360,H=344,PIVOT_Y=53,PIXELS_PER_M=195;
  const xs={a:112,b:248},NUM=Number.isFinite,INK='#203d43';
  let seq=0;
  const num=x=>Number(x.toFixed(5));
  const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function decode(q,f){
    if(q?.ok!==true||f?.ok===false||!f||!NUM(f.t)||f.t<0||q.count!==10||q.angleDeg!==5)return null;
    const finite=q.model?.kind==='ideal-finite-angle';
    if(finite&&[q.a?.angleDeg,q.b?.angleDeg].some(a=>!Number.isInteger(a)||a<5||a>15))return null;
    const sampled={};
    for(const k of ['a','b']){
      const source=q[k],s=f[k];
      if(!s||!source||s.id!==k.toUpperCase()||s.id!==source.id||s.length!==source.length||s.mass!==source.mass
        ||!NUM(s.length)||s.length<.2||s.length>1.2||!NUM(s.mass)||s.mass<.05||s.mass>.5
        ||!NUM(s.xM)||!NUM(s.downM)||s.downM<=0||Math.abs(Math.hypot(s.xM,s.downM)-s.length)>2e-11
        ||!Number.isInteger(s.count)||s.count<0||s.count>q.count||typeof s.started!=='boolean'||typeof s.done!=='boolean'
        ||s.done!==(s.count===q.count)||s.done&&!s.started)return null;
      const time=s.started?s.elapsedSec:null;
      if(s.started&&(!NUM(time)||time<0)||!s.started&&(s.count!==0||s.elapsedSec!=null))return null;
      sampled[k]={...s,releaseAngle:finite?source.angleDeg:5,display:time===null?'—':time.toFixed(2)};
    }
    return sampled;
  }
  function reading(q,f){
    const v=decode(q,f);
    return v?{a:v.a.display,b:v.b.display}:{a:'—',b:'—'};
  }
  function linear(id,c1,c2,c3){
    return '<linearGradient id="'+id+'" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="'+c1+'"/><stop offset=".54" stop-color="'+c2+'"/><stop offset="1" stop-color="'+c3+'"/></linearGradient>';
  }
  function metal(id,c1,c2,c3){
    return '<radialGradient id="'+id+'" cx="33%" cy="28%" r="68%"><stop stop-color="'+c1+'"/><stop offset=".46" stop-color="'+c2+'"/><stop offset="1" stop-color="'+c3+'"/></radialGradient>';
  }
  function speak(v){
    return v.id+' 摆，摆长 '+v.length+' 米。'
      +(v.started?(v.done?'10 次合计 '+v.display+' 秒，计时已锁定。':'已完成 '+v.count+' 次，累计 '+v.display+' 秒。'):'还未同向经过计时门。');
  }
  function one(k,v,q,p){
    const a=k==='a',extra=q.a?.angleDeg>5?44:0,x=xs[k]+(extra?(a?4:40):0), y=PIVOT_Y;
    // Only the loci and ruler offsets are computed here, never the motion itself.
    const lengthPx=v.length*PIXELS_PER_M,reach=v.releaseAngle*Math.PI/180,
      xmax=num(lengthPx*Math.sin(reach)),lower=num(y+lengthPx*Math.cos(reach)),gateY=num(y+lengthPx);
    const bx=num(x+v.xM*PIXELS_PER_M),by=num(y+v.downM*PIXELS_PER_M),r=num(5.6+7.8*Math.cbrt(v.mass/.5));
    const mode=v.done?'done':v.started?'active':'waiting';
    const crossing=v.crossing==='timing-direction'?'forward':v.crossing==='opposite-direction'?'return':'none';
    const arrowY=num(gateY+19),left=num(x-14),right=num(x+13);
    const badge=a?'<circle cx="'+x+'" cy="23" r="9.3" fill="#f9fff7" stroke="#547273" stroke-width="1.15"/>':
      '<rect x="'+num(x-8.9)+'" y="14.1" width="17.8" height="17.8" rx="2.5" fill="#fffaf0" stroke="#547273" stroke-width="1.15"/>';
    return '<g data-pendulum-bay="'+k+'" data-pendulum-count="'+v.count+'" data-pendulum-timing="'+mode+'" data-pendulum-crossing="'+crossing+'">'
      +'<g data-pendulum-gate="'+k+'" data-direction="-x" data-gate-y="'+gateY+'">'
      +'<path d="M'+x+' 61V'+num(gateY+2)+'" fill="none" stroke="#638384" stroke-width=".95" stroke-dasharray="2.1 3.15"/>'
      +'<path d="M'+right+' '+arrowY+'H'+left+'m0 0 4.7-3.6m-4.7 3.6 4.7 3.6" fill="none" stroke="#315f67" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<circle cx="'+x+'" cy="'+gateY+'" r="2.45" fill="#f8fffc" stroke="#4d7478" stroke-width="1.2"'
      +(crossing==='forward'&&!v.done?' data-timing-crossing="true"':'')+'/></g>'
      +'<path data-pendulum-arc="'+k+'" d="M'+num(x-xmax)+' '+lower+' A'+num(lengthPx)+' '+num(lengthPx)+' 0 0 0 '+num(x+xmax)+' '+lower+'" fill="none"'
      +' stroke="#758d8c" stroke-width="1" stroke-linecap="round"/>'
      +'<circle data-pendulum-pivot="'+k+'" cx="'+x+'" cy="'+y+'" r="4.1" fill="#476771" stroke="#35555d" stroke-width="1.05"/>'
      +'<line data-pendulum-rod="'+k+'" x1="'+x+'" y1="'+y+'" x2="'+bx+'" y2="'+by+'" stroke="#455f65" stroke-width="2.1"/>'
      +'<line x1="'+num(x-.32)+'" y1="'+y+'" x2="'+num(bx-.32)+'" y2="'+by+'" stroke="#eef4ec" stroke-width=".57" opacity=".77"/>'
      +'<g data-pendulum-bob="'+k+'" data-x-m="'+v.xM+'" data-down-m="'+v.downM+'" transform="translate('+bx+' '+by+')">'
      +'<circle r="'+r+'" fill="url(#'+p+(a?'-left':'-right')+')" stroke="'+(a?'#355861':'#77583e')+'" stroke-width=".95"/>'
      +'<path d="M'+num(-r*.56)+' '+num(-r*.43)+'q'+num(r*.31)+' '+num(-r*.31)+' '+num(r*.61)+' '+num(-r*.18)+'" fill="none"'
      +' stroke="#fff7de" stroke-width="1.1" opacity=".8" stroke-linecap="round"/>'
      +'<circle data-pendulum-center="'+k+'" r="2.2" fill="#f6fff7" stroke="#314d50" stroke-width=".8"/></g>'
      +badge+'<text x="'+x+'" y="26.9" font-size="11.9" font-weight="780" text-anchor="middle">'+v.id+'</text></g>';
  }
  function support(id,x,p){
    // The schematic stand must clear the largest legal silhouette. Do not
    // shorten the measured arc or shrink the 0.50kg bob to avoid the post.
    return '<g data-pendulum-stand-support="'+id+'">'
      +'<rect x="'+x+'" y="47" width="12" height="270" fill="url(#'+p+'-dark)" stroke="#6f9299" stroke-width="1.3"/>'
      +'<rect x="'+(x+4.4)+'" y="48" width="12.6" height="267" fill="url(#'+p+'-beam)" stroke="#75959a" stroke-width="1.15"/>'
      +'<path d="M'+(x+10.5)+' 58v247" stroke="#567b81" stroke-width="1.1"/>'
      +'<rect x="'+(x+1)+'" y="307" width="20" height="9" rx="1" fill="#547780"/>'
      +'</g>';
  }
  const attrs=(a,b,width=W)=>' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+H+'" role="img" aria-label="'+ESC(a)+'" data-pendulum-evidence="'+b+'"';
  function renderDiagram(q,frame){
    const d=decode(q,frame);
    if(!d)return '<svg'+attrs('暂无当前模型读数。','invalid')+'><title>暂无当前模型读数</title><rect x="3" y="5" width="354" height="334" rx="14" fill="#f4f8ef"/></svg>';
    const p='period-e-'+ ++seq,extra=q.a?.angleDeg>5?44:0;
    const name='虚拟双摆同向计时。从右向左经过支点正下方，才通过计时门；反向通过不计。'+speak(d.a)+speak(d.b);
    const defs=linear(p+'-room','#fefff8','#f8fcf5','#e7f1ea')
      +linear(p+'-beam','#f0f8f4','#b4cccb','#8ea9ad')
      +linear(p+'-dark','#8faeb1','#729297','#52747e')
      +linear(p+'-wood','#e8cba5','#dbbd92','#bc9367')
      +metal(p+'-left','#edfbef','#8daeb0','#527781')
      +metal(p+'-right','#fff7d7','#c9a474','#997650');
    return '<svg'+attrs(name,'ready',W+extra)+'><title>'+ESC(name)+'</title><defs>'+defs+'</defs>'
      +'<rect x="3" y="5" width="'+(354+extra)+'" height="334" rx="14" fill="url(#'+p+'-room)" stroke="#a2b6a9" stroke-width="1.15"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="'+INK+'">'
      +'<path d="M15 321h'+(330+extra)+'" stroke="#76958b" opacity=".19" stroke-width="9" stroke-linecap="round"/>'
      +'<path d="M12 313h'+(336+extra)+'l4 10H8Z" fill="url(#'+p+'-wood)" stroke="#b49574" stroke-width="1"/>'
      +'<path d="M8 323h'+(344+extra)+'v5H8Z" fill="#ad8b67" stroke="#a58365" stroke-width="1"/>'
      +'<path d="M13 321.9h'+(334+extra)+'" stroke="#fff2cc" stroke-width="1.3" opacity=".83"/>'
      +support('left',21,p)+support('right',327+extra,p)
      +'<path d="M21 46.5l7-8h'+(309+extra)+'l7 8-7 7H28Z" fill="url(#'+p+'-dark)" stroke="#557981" stroke-width="1.15"/>'
      +'<rect x="21" y="41.2" width="'+(323+extra)+'" height="12.75" rx="3" fill="url(#'+p+'-beam)" stroke="#6a929a" stroke-width="1.25"/>'
      +'<path d="M29 44.8h'+(305+extra)+'" stroke="#effbf0" stroke-width="1.1"/>'
      +'<path d="M'+(100+(extra?4:0))+' 48h24v9h-24zm'+(136+(extra?36:0))+' 0h24v9h-24z" fill="#70919a" stroke="#557980" stroke-width="1"/>'
      +'<circle cx="29" cy="47.5" r="1.8" fill="#597b82"/><circle cx="'+(336+extra)+'" cy="47.5" r="1.8" fill="#597b82"/>'
      +one('a',d.a,q,p)+one('b',d.b,q,p)+'</g></svg>';
  }
  return Object.freeze({renderDiagram,reading});
});
