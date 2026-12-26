/* The dissolved and residual masses, threshold and timing come only from StirDissolveCore. */
(function(root,make){
  'use strict';
  const api=make(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StirDissolveEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  // The mass bar is linear in residual grams, not a count of grains.
  // Sixteen diagram pixels at 10 g register the full-size bed's measured
  // top near the original physical floor: the real paddle stays above it.
  // Keep the old trace mass threshold, not its former display height.
  const W=360,H=247,INK='#274748',FLOOR=190,LAYER=16,TRACE=1.25*LAYER/28;
  const NUM=Number.isFinite,inRange=(v,min,max)=>NUM(v)&&v>=min&&v<=max;
  const n=x=>Number(x.toFixed(6));
  const ESC=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  let seq=0;
  function fmt(value,other,isDissolved,reached){
    if(value>0&&value<.1)return '＜0.1';
    const label=value.toFixed(1);
    // The other mass is checked even when the binary representation rounds value to ten.
    if(other>0&&label==='10.0')return '＜10.0';
    if(isDissolved&&!reached&&label==='9.0')return '＜9.0';
    return label;
  }
  function read(q,frame){
    if(q?.ok!==true||frame?.ok!==true||q.totalG!==10||q.limitSec!==60||q.thresholdG!==9||!inRange(frame.t,0,60))return null;
    const out={};
    for(const k of ['a','b']){
      const s=frame[k],p=q[k];
      if(!s||!p||s.id!==k||s.id!==p.id||s.stir!==p.stir||!Number.isInteger(s.stir)||!inRange(s.stir,0,3)
        ||!inRange(s.solidG,0,10)||!inRange(s.dissolvedG,0,10)||Math.abs(s.solidG+s.dissolvedG-q.totalG)>1e-10
        ||!inRange(s.progress,0,1)||typeof s.reached!=='boolean'||s.complete!==false||s.solidG<=0)return null;
      const height=LAYER*s.solidG/q.totalG;
      out[k]={...s,height,trace:height<TRACE,display:{
        solid:fmt(s.solidG,s.dissolvedG,false,s.reached),
        dissolved:fmt(s.dissolvedG,s.solidG,true,s.reached)
      }};
    }
    return {...out,time:frame.t};
  }
  function reading(q,f){
    const r=read(q,f);
    return r?{a:r.a.display,b:r.b.display}:{a:{dissolved:'—',solid:'—'},b:{dissolved:'—',solid:'—'}};
  }
  const OUTER='M-59 59h108c7 0 11 3 10 9l-6 112c-.4 13-9 17-20 19l-66 0c-13-1.5-19-6-20-17l-5-103c-.3-8-5-13-12-17v-3Z';
  const INNER='M-48 66H49L43 181c0 5-3 8.5-8 9H-34c-5 0-9-2.5-9-9Z';
  const WATER='M-48 104q48 7 97 0L45 180q0 12-12 13H-34q-12 0-12-13Z';
  function gradient(id,c1,c2,c3,h=false){
    return '<linearGradient id="'+id+'" x1="0%" y1="0%" x2="'+(h?'100%':'0%')+'" y2="'+(h?'0%':'100%')+'">'
      +'<stop stop-color="'+c1+'"/><stop offset=".50" stop-color="'+c2+'"/><stop offset="1" stop-color="'+c3+'"/></linearGradient>';
  }
  function observedTool(v,side,time){
    // The teaching diagram follows the real motor-driven assembly's pose:
    // gear alters only the rotation, never the rod's tilt or immersion.
    // CommonJS/headless rendering uses the same independent Stage helper.
    const stage=root.StirDissolveStage||(typeof module==='object'&&module.exports&&typeof require==='function'
      ?require('./stir-dissolve-stage.js'):null);
    const pose=stage?.frontToolProjection?.(v.stir,time);
    const frame='<g data-stir-wand="'+side+'" data-gear="'+v.stir+'">';
    if(!pose)return frame+'<line data-stir-shaft="true" x1="0" y1="48" x2="0" y2="158" stroke="#5c8582" stroke-width="4.5" stroke-linecap="round"/></g>';
    const px=(FLOOR-104)/(pose.waterLevel-pose.floor),Y=y=>n(FLOOR-(y-pose.floor)*px),X=x=>n(x*px),
      shaft=pose.shaft,paddle=pose.paddle,journal=pose.journal,w=pose.paddleWidth;
    return frame+
      '<line data-stir-shaft="true" x1="0" y1="'+Y(shaft.y+shaft.height/2)+'" x2="0" y2="'+Y(shaft.y-shaft.height/2)+'" stroke="#5c8582" stroke-width="'+X(2*shaft.radius)+'"/>'+
      '<line x1="-1" y1="'+Y(shaft.y+shaft.height/2)+'" x2="-1" y2="'+Y(shaft.y-shaft.height/2)+'" stroke="#edf9ef" stroke-width="1.05" opacity=".88"/>'+
      '<rect data-stir-paddle="true" data-width-world="'+n(w)+'" x="'+X(-w/2)+'" y="'+Y(paddle.y+paddle.height/2)+'" width="'+X(w)+'" height="'+X(paddle.height)+'" rx="'+X(Math.min(paddle.round,w/3))+'" fill="#739a88" stroke="#486f66" stroke-width=".8"/>'+
      '<rect x="'+X(-journal.radius)+'" y="'+Y(journal.y+journal.height/2)+'" width="'+X(journal.radius*2)+'" height="'+X(journal.height)+'" rx="1.3" fill="#b99b62" stroke="#826844" stroke-width=".75"/></g>';
  }
  function cup(v,side,cx,p,time){
    const a=side==='a',y=n(FLOOR-v.height),clip=p+'-cup-'+side;
    const badge=a?'<circle cx="0" cy="25" r="10.2" fill="#fbfff4" stroke="#476b68" stroke-width="1.3"/>':
      '<rect x="-9.2" y="15.8" width="18.4" height="18.4" rx="2.6" fill="#fbfff4" stroke="#476b68" stroke-width="1.3"/>';
    const marker=v.trace
      ?'<g data-stir-trace="'+side+'" data-ignore-as-quantity="true"><path d="M0 193v20" stroke="#75593b" stroke-width="1.25" stroke-dasharray="1.7 2.2"/>'
        +'<path d="M0 211l5 5-5 5-5-5Z" fill="#fff1cc" stroke="#725337" stroke-width="1.2"/>'
        +'<text x="10" y="220.5" font-size="11.6" font-weight="710" fill="#634933">微量</text></g>':'';
    const cap=observedTool(v,side,time);
    return '<g data-stir-beaker="'+side+'" data-stir-state="'+v.stir+'" transform="translate('+cx+' 0)">'
      +'<defs><clipPath id="'+clip+'"><path d="'+INNER+'"/></clipPath></defs>'
      +'<ellipse cx="0" cy="203.8" rx="57" ry="4.2" fill="#416567" opacity=".18"/>'
      +'<path d="'+OUTER+'" fill="url(#'+p+'-glass)" stroke="#5b8282" stroke-width="1.65" stroke-linejoin="round"/>'
      +'<g clip-path="url(#'+clip+')">'
      +'<path data-stir-water="'+side+'" data-level-y="104" d="'+WATER+'" fill="url(#'+p+'-water)"/>'
      +'<path d="M-47 104q47 7 96 0" fill="none" stroke="#559998" stroke-width="1.13"/>'
      +'<path d="M-45 107q46 6.4 92 0" fill="none" stroke="#ecfff3" stroke-width="1.06" opacity=".88"/>'
      +'<path d="M-39 113v62M41 114l-3 62" fill="none" stroke="#e4faf0" stroke-width="2.05" opacity=".68"/>'
      +'<rect data-stir-solid="'+side+'" data-grams="'+v.solidG+'" data-height-per-10g="'+LAYER+'" x="-43.5" y="'+y+'" width="87" height="'+n(v.height)+'"'
      +' fill="url(#'+p+'-bed)"/>'
      +(v.trace?'':'<path d="M-42 '+n(y+.5)+'h84" stroke="#7b593e" stroke-width=".6" opacity=".72"/>')
      +'</g>'+cap
      +'<path d="M-52 74l6 105c0 5 2 9 6 12M52 80l-4 94c0 8-2 14-7 17" fill="none" stroke="#f4fff4" stroke-width="2.35"'
      +' stroke-linecap="round" opacity=".86"/>'
      +'<path d="M-50 183q6 11 19 12h64q12-1 17-11" fill="none" stroke="#699092" stroke-width="1.12" opacity=".7"/>'
      +'<path d="M-59 62Q-1 71 56 63" fill="none" stroke="#456d6d" stroke-width="1.15"/>'
      +'<path d="M-58 59Q-1 55 54 59" fill="none" stroke="#ddeee6" stroke-width="1.1"/>'
      +'<path d="M-54 65Q-2 71 54 65" fill="none" stroke="#f3fff7" stroke-width="1.4" opacity=".88"/>'
      +marker+badge+'<text x="0" y="29" text-anchor="middle" font-size="12.45" font-weight="800">'+v.id.toUpperCase()+'</text></g>';
  }
  const name=r=>r.id.toUpperCase()+'：已溶 '+r.display.dissolved.replace('＜','低于 ')+' 克，剩余固体 '+r.display.solid.replace('＜','低于 ')+' 克。';
  const svg=(label,v)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+ESC(label)+'" data-stir-evidence="'+v+'">';
  function renderDiagram(q,f){
    const m=read(q,f);
    if(!m)return svg('暂无当前模型数据。','invalid')+'<rect width="'+W+'" height="'+H+'" rx="14" fill="#f3f8ef"/></svg>';
    const p='stir-dissolve-e-'+ ++seq,title='等量液体的虚拟双杯。底层高度表示剩余固体质量；纹理不是粒数。'+name(m.a)+name(m.b)
      +(m.a.trace||m.b.trace?'微量标记表示残留仍大于零，不表示更厚的底层。':'');
    const defs=gradient(p+'-room','#fefff7','#f5faef','#e9f4ea')
      +gradient(p+'-glass','#a9d2cc','#f5fff4','#a7c9ca',true)
      +gradient(p+'-water','#d8eae5','#b8ddd8','#a3ccc8')
      +gradient(p+'-stand','#e2efe4','#d0e5d7','#b1c9bb')
      +'<pattern id="'+p+'-bed" patternUnits="userSpaceOnUse" width="4.5" height="4.5"><rect width="4.5" height="4.5" fill="#ddbd88"/>'
      +'<path d="M-1 1l2-2M0 4.5 4.5 0M3.5 5.5l2-2" fill="none" stroke="#957950" stroke-width=".55" opacity=".85"/></pattern>';
    return svg(title,'ready')+'<title>'+ESC(title)+'</title><defs>'+defs+'</defs>'
      +'<rect x="3" y="6" width="354" height="231" rx="14" fill="url(#'+p+'-room)" stroke="#a3b9a8" stroke-width="1.15"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="'+INK+'" style="font-variant-numeric:tabular-nums">'
      +'<path d="M30 194h300l12 14H19Z" fill="url(#'+p+'-stand)" stroke="#a1b8a7" stroke-width="1.04"/>'
      +'<path d="M19 208h323v7H19Z" fill="#a8c0ad" stroke="#9cb5a3" stroke-width="1"/>'
      +'<path d="M27 210H333" stroke="#f0f7e6" stroke-width="1.2"/>'
      +cup(m.a,'a',96,p,m.time)+cup(m.b,'b',267,p,m.time)+'</g></svg>';
  }
  return Object.freeze({renderDiagram,reading});
});
