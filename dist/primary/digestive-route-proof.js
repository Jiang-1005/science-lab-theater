/* One front, orthographic view of the same education model and bolus source as 3D. */
(function(root,make){
  'use strict';
  const api=make(function getCore(){
    if(root.DigestiveRouteCore)return root.DigestiveRouteCore;
    if(typeof module==='object'&&module.exports){
      for(const path of ['./digestive-route-core.js']){
        try{return require(path);}catch(err){if(err.code!=='MODULE_NOT_FOUND')throw err;}
      }
    }
    return null;
  });
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DigestiveRouteProof=api;
})(typeof globalThis==='object'?globalThis:this,function make(getCore){
  'use strict';
  const W=360,H=382,INK='#393e3b';
  const NUM=Number.isFinite, ID=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,31}$/i.test(s);
  const XYZ=p=>Array.isArray(p)&&p.length===3&&p.every(v=>NUM(v)&&Math.abs(v)<100);
  const R=p=>NUM(p)&&p>0&&p<=6;
  const num=x=>Number(x.toFixed(5));
  const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const label=s=>typeof s==='string'&&s.length>0&&s.length<=22&&!/[\u0000-\u001f]/u.test(s);
  const color=s=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s)?s:Number.isInteger(s)&&s>=0&&s<=0xffffff?
    '#'+s.toString(16).padStart(6,'0'):null;
  const axial=p=>[num(p[0]),num(p[1])].join(' ');
  const norm=k=>k.toLowerCase().replace(/[-_]/g,'');
  let seq=0;
  const cached=new WeakMap();
  function geometry(q){
    if(!q||!Array.isArray(q.organs)||!Array.isArray(q.helpers)||!Array.isArray(q.route)||!Array.isArray(q.stops))return null;
    if(q.organs.length!==6||q.helpers.length!==2||q.route.length<6||q.route.length>1024||q.route.some(p=>!XYZ(p)))return null;
    if(cached.has(q))return cached.get(q);
    const organs=q.organs,helpers=q.helpers,limits={x1:Infinity,y1:Infinity,x2:-Infinity,y2:-Infinity};
    const seen=new Set(),layers=[];
    const bounds=(x,y,h,k)=>{
      limits.x1=Math.min(limits.x1,x-h);limits.y1=Math.min(limits.y1,y-k);
      limits.x2=Math.max(limits.x2,x+h);limits.y2=Math.max(limits.y2,y+k);
    };
    for(const a of organs){
      if(!a||!ID(a.id)||seen.has(a.id)||!label(a.label)||!color(a.color)||!R(a.radius)||!Array.isArray(a.points)
        ||a.points.length<2||a.points.length>256||a.points.some(p=>!XYZ(p)))return null;
      seen.add(a.id);for(const p of a.points)bounds(p[0],p[1],a.radius,a.radius);
      if(a.ellipsoids!==undefined){
        if(!Array.isArray(a.ellipsoids)||a.ellipsoids.length>8||a.ellipsoids.some(e=>!e||!XYZ(e.center)||!XYZ(e.size)||!e.size.every(R)))return null;
        for(const e of a.ellipsoids)bounds(e.center[0],e.center[1],e.size[0],e.size[1]);
      }
      layers.push({...a,color:color(a.color),key:norm(a.id),kind:'route',z:a.points.reduce((z,p)=>z+p[2],0)/a.points.length});
    }
    for(const a of helpers){
      if(!a||!ID(a.id)||seen.has(a.id)||!label(a.label)||!color(a.color)||!XYZ(a.center)||!XYZ(a.size)||!a.size.every(R))return null;
      seen.add(a.id);bounds(a.center[0],a.center[1],a.size[0],a.size[1]);
      layers.push({...a,color:color(a.color),key:norm(a.id),kind:'helper',z:a.center[2]});
    }
    if(q.stops.some(s=>!s||!ID(s.id)||!organs.some(o=>o.id===s.id)||!NUM(s.at)||s.at<0||s.at>1))return null;
    for(const r of q.route)bounds(r[0],r[1],0,0);
    const scale=Math.min((W-61)/(limits.x2-limits.x1),(H-44)/(limits.y2-limits.y1));
    if(!NUM(scale)||scale<=0)return null;
    const ox=(W-scale*(limits.x2+limits.x1))/2,oy=(H+scale*(limits.y2+limits.y1))/2;
    const result={layers:layers.sort((a,b)=>a.z-b.z),scale,ox,oy,project:p=>[num(ox+p[0]*scale),num(oy-p[1]*scale)]};
    // The controller can request a number of frames during one trip. Static
    // geometry is projected and compressed once, not on each food update.
    for(const a of result.layers)if(a.kind==='route'){
      a.paintedPoints=a.points.map(result.project);
      a.paintedLine=polyline(reduce(a.paintedPoints));
      if(/large|colon/.test(a.key))a.paintedFolds=folds(a.paintedPoints,a.radius*scale);
    }
    cached.set(q,result);
    return result;
  }
  function tint(hex,t){
    const b=[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16));
    return '#'+b.map(x=>Math.round(x+(t>0?255-x:x)*t).toString(16).padStart(2,'0')).join('');
  }
  function gradient(o,p){
    const k=p+'-organ-'+o.id,a=tint(o.color,-.37),b=tint(o.color,.42),c=tint(o.color,.16),d=tint(o.color,-.12);
    return '<linearGradient id="'+k+'" x1="0%" y1="0%" x2="100%" y2="31%"><stop stop-color="'+a+'"/>'
      +'<stop offset=".26" stop-color="'+b+'"/><stop offset=".57" stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient>';
  }
  function polyline(p){return 'M'+p.map(axial).join('L');}
  function reduce(points){
    // Only reduce duplicate drawing instructions (0.22 SVG unit orthographic
    // error). The food marker is still always the full precision Core sample.
    const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
    while(stack.length){
      const [i,j]=stack.pop(),a=points[i],b=points[j],x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y;
      let far=-1,worst=.22**2;
      for(let k=i+1;k<j;k++){
        const p=points[k],u=p[0]-a[0],v=p[1]-a[1],g=l?Math.min(1,Math.max(0,(x*u+y*v)/l)):0;
        const err=(u-x*g)**2+(v-y*g)**2;
        if(err>worst){worst=err;far=k;}
      }
      if(far>=0){keep.add(far);stack.push([i,far],[far,j]);}
    }
    return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
  }
  function folds(points,r){
    let strokes='',remaining=10;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
      if(!l)continue;
      const x=dx/l,y=dy/l,step=Math.max(10,r*1.63);
      while(remaining<l){
        const px=a[0]+x*remaining,py=a[1]+y*remaining,k=r*.76;
        strokes+='M'+num(px+y*k)+' '+num(py-x*k)+'Q'+num(px+x*r*.42)+' '+num(py+y*r*.42)+' '+num(px-y*k)+' '+num(py+x*k);
        remaining+=step;
      }
      remaining-=l;
    }
    return strokes;
  }
  function group(o,selected){
    const text=o.label;
    return '<g class="digestive-organ" data-organ="'+o.id+'" data-organ-type="'+o.kind+'" aria-label="'+ESC(text)+'" role="button" tabindex="0" aria-pressed="'
      +(selected?'true':'false')+'"><title>'+ESC(text)+'</title>';
  }
  function tube(o,geo,p,selected){
    const d=o.paintedLine,r=o.radius*geo.scale,dia=2*r,stroke=selected?'#345d62':tint(o.color,-.47);
    const scallop=/large|colon/.test(o.key),long=/small|jejun|ileum/.test(o.key);
    let contour='';
    if(scallop){
      const f=o.paintedFolds;
      if(f)contour='<path data-digestive-surface="folds" d="'+f+'" stroke="'+tint(o.color,-.33)+'" stroke-width=".95" opacity=".44" fill="none"/>';
    }else if(o.key==='stomach'){
      contour='<path d="'+d+'" stroke="'+tint(o.color,.7)+'" stroke-width="'+num(Math.max(1,r*.2))+'" opacity=".3" transform="translate(-1.3 -2)" fill="none"/>';
    }
    const envelope=(o.ellipsoids??[]).map((e,i)=>{
      const [cx,cy]=geo.project(e.center),rx=num(e.size[0]*geo.scale),ry=num(e.size[1]*geo.scale);
      return '<ellipse data-digestive-stomach-envelope="'+i+'" cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="url(#'+p+'-organ-'+o.id+')" stroke="'
        +tint(o.color,-.24)+'" stroke-width=".8"/>';
    }).join('');
    return group(o,selected)+envelope
      +'<path d="'+d+'" stroke="'+tint(o.color,-.25)+'" stroke-width="'+num(dia+.88)+'" opacity=".25" transform="translate(1.15 1.8)" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<path class="digestive-target" data-digestive-centerline="'+o.id+'" data-radius-world="'+o.radius+'" d="'+d+'" stroke="'+stroke+'" stroke-width="'+num(dia+(selected?2.4:0))
      +'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<path d="'+d+'" stroke="url(#'+p+'-organ-'+o.id+')" stroke-width="'+num(Math.max(dia-1.28,1))+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      +'<path d="'+d+'" stroke="'+tint(o.color,.67)+'" stroke-width="'+num(Math.max(r*.27,1))+'" opacity="'+(long?'.28':'.45')
      +'" transform="translate(-.76 -1.02)" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+contour+'</g>';
  }
  // The silhouettes are original teaching symbols, scaled within each Core
  // helper's own planar envelope. They are not additional route geometry.
  const LIVER='M-.99-.18C-.89-.62-.61-.92-.28-.93C.11-.94.44-.81.86-.62C.94-.58 1.00-.51.99-.42C.95-.22.72-.07.47.01C.28.08.18.22.05.41C-.12.65-.41.86-.76.91C-.90.92-.96.78-.97.60Z';
  const PANCREAS='M-.97 .26C-.91-.16-.74-.45-.58-.43C-.40-.59-.24-.44-.03-.58C.15-.71.40-.78.69-.76C.85-.77.96-.82.99-.66C.99-.53.79-.42.54-.30C.32-.18.30-.02.10.01C-.12.04-.14.29-.36.33C-.51.38-.54.61-.72.66C-.87.65-.99.48-.97 .26Z';
  function helper(o,geo,p,selected){
    const [cx,cy]=geo.project(o.center),sx=num(o.size[0]*geo.scale),sy=num(o.size[1]*geo.scale);
    const liver=o.key==='liver',shape=liver?LIVER:PANCREAS,contour=selected?'#365e61':tint(o.color,-.43),t=liver?'broad-wedge':'long-lobed';
    return group(o,selected)+'<g data-digestive-helper-shape="'+t+'" data-helper-x="'+o.center[0]+'" data-helper-y="'+o.center[1]+'" transform="translate('+cx+' '+cy+') scale('+sx+' '+sy+')">'
      +'<path d="'+shape+'" fill="'+tint(o.color,-.20)+'" opacity=".21" transform="translate(.028 .11)"/>'
      +'<path class="digestive-target" d="'+shape+'" fill="url(#'+p+'-organ-'+o.id+')" stroke="'+contour+'" stroke-width="'+(selected?'2.1':'1.2')+'" vector-effect="non-scaling-stroke"/>'
      +(liver?'<path d="M-.86-.20C-.67-.52-.31-.73 .05-.73Q.42-.68.75-.57" fill="none" stroke="'+tint(o.color,.66)
        +'" stroke-width="1.55" opacity=".76" vector-effect="non-scaling-stroke"/>':
        '<path data-digestive-surface="pancreas-grain" d="M-.76 .37q.07-.39.26-.49M-.46 .22q.05-.40.25-.58M-.18 .16q.11-.33.30-.50M.12-.04q.12-.35.35-.51M.40-.33q.13-.22.32-.26" fill="none" stroke="'
        +tint(o.color,-.34)+'" stroke-width="1.18" opacity=".71" vector-effect="non-scaling-stroke"/>')
      +'</g></g>';
  }
  function posterior(geo,selected){
    const gland=geo.layers.find(a=>a.kind==='helper'&&a.key==='pancreas');
    if(!gland)return '';
    const [x,y]=geo.project(gland.center),rx=num(gland.size[0]*geo.scale),ry=num(gland.size[1]*geo.scale);
    return '<g data-digestive-posterior-outline="'+gland.id+'" pointer-events="none" aria-hidden="true" transform="translate('+x+' '+y+') scale('+rx+' '+ry+')">'
      +'<path d="'+PANCREAS+'" fill="none" stroke="#fff9ec" stroke-width="2.25" stroke-dasharray="2.6 2.2" vector-effect="non-scaling-stroke" opacity=".80"/>'
      +'<path d="'+PANCREAS+'" fill="none" stroke="'+(selected===gland.id?'#254f50':'#6c493d')+'" stroke-width="1.12" '
      +'stroke-dasharray="2.6 2.2" vector-effect="non-scaling-stroke" opacity=".93"/></g>';
  }
  function food(q,shape,t,p){
    const core=getCore();
    if(!NUM(t)||t<0||t>1||typeof core?.sample!=='function')return '';
    const s=core.sample(q,t);
    if(!s||!XYZ(s.point)||!q.organs.some(o=>o.id===s.organId))return '';
    const [x,y]=shape.project(s.point);
    // Take one actual slider step along the route. A long chord can
    // point through the next fold, backwards from the food at this point.
    const forward=t<1,step=forward?Math.min(1,t+.0001):1-.0001,f=core.sample(q,step),p1=XYZ(f?.point)?f.point:s.point;
    const sign=forward?1:-1,dx=sign*(p1[0]-s.point[0]),dy=sign*(s.point[1]-p1[1]),dz=p1[2]-s.point[2];
    const projected=Math.hypot(dx,dy),distance=Math.hypot(projected,dz);
    // Near motion into the frontal diagram, a tiny XY drift does not
    // warrant a vertical/lateral arrow. The marker position stays exact.
    const directionVisible=distance>0&&projected>=.08*distance;
    const row=q.organs.find(a=>a.id===s.organId),text=t===1?'出口':row.label,w=Math.min(93,15+Array.from(text).length*13.1);
    const tx=num(x<=W/2?Math.min(x+13,W-w-9):Math.max(x-13-w,9)),ty=num(Math.max(8,Math.min(y-8,H-26)));
    const glyph=!directionVisible?'': '<path data-digestive-food-arrow="true" d="M-2.8-2.7 3.4 0-2.8 2.7-1.4 0Z" fill="#673b24" transform="rotate('+num(Math.atan2(dy,dx)*180/Math.PI)+')"/>';
    return '<g data-digestive-food="true" data-organ-id="'+s.organId+'" data-x="'+s.point[0]+'" data-y="'+s.point[1]+'" data-z="'+s.point[2]
      +'" data-px="'+x+'" data-py="'+y+'" pointer-events="none">'
      +'<g transform="translate('+x+' '+y+')"><circle r="7.25" fill="#fff8d8" stroke="#563d2e" stroke-width="1.35"/>'
      +'<circle r="4.85" fill="url(#'+p+'-food)"/>'+glyph+'</g>'
      +'<g data-digestive-current-label="true" transform="translate('+tx+' '+ty+')">'
      +'<rect width="'+num(w)+'" height="18" rx="7" fill="#fffaf0" stroke="#aa8664" stroke-width=".9"/>'
      +'<text x="'+num(w/2)+'" y="12.6" text-anchor="middle" font-weight="720" font-size="11.75">'+ESC(text)+'</text></g></g>';
  }
  function render(model,state={}){
    const g=geometry(model),base='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="group"';
    if(!g)return base+' aria-label="暂无消化路线模型。" data-digestive-proof="invalid"><rect width="360" height="382" rx="15" fill="#f4f5eb"/></svg>';
    const p='dig-proof-'+ ++seq,selected=ID(state?.guess)?state.guess:null;
    return base+' aria-label="消化路线正视示意，可选器官。虚线勾出后方被挡的轮廓。" data-digestive-proof="ready"><title>消化路线正视示意</title>'
      +'<defs><linearGradient id="'+p+'-paper" x2="0%" y2="100%"><stop stop-color="#fcfff5"/><stop offset="1" stop-color="#edf3e9"/></linearGradient>'
      +'<radialGradient id="'+p+'-food" cx="28%" cy="26%" r="74%"><stop stop-color="#fff2b5"/><stop offset="1" stop-color="#e49a4e"/></radialGradient>'
      +g.layers.map(a=>gradient(a,p)).join('')+'</defs>'
      +'<style>.digestive-organ{cursor:pointer}.digestive-organ:focus-visible>.digestive-target,.digestive-organ:focus-visible .digestive-target{stroke:#254956;stroke-dasharray:2 2}</style>'
      +'<rect x="4" y="6" width="352" height="370" rx="16" fill="url(#'+p+'-paper)" stroke="#a9b9ac" stroke-width="1.12"/>'
      +'<g data-digestive-projection="x-right-y-up" data-scale="'+g.scale+'" data-ox="'+g.ox+'" data-oy="'+g.oy+'"'
      +' font-family="Noto Sans CJK SC,system-ui,sans-serif" fill="'+INK+'">'
      +g.layers.map(o=>o.kind==='helper'?helper(o,g,p,o.id===selected):tube(o,g,p,o.id===selected)).join('')
      +posterior(g,selected)+food(model,g,state?.t,p)+'</g></svg>';
  }
  return Object.freeze({render});
});
