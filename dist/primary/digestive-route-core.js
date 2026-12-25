(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DigestiveRouteCore=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';

  const MODEL=Object.freeze({
    axes:'+x viewer right, +y upward, +z front in an anterior view',
    progress:'normalized path arc length, not transit time',
    content:'one virtual food bolus route and non-transit helper organs',
    boundary:'the rectum is the final large-intestine section, a separate internal learning stop; t=1 illustrates exit, not a new organ'
  });
  const DIVISIONS=8;
  const ROLES=[
    {id:'mouth',label:'口腔',color:'#d88a83',radius:.14,
      anchors:[[0,2.56,.56],[0,2.56,.42],[0,2.54,.24],[0,2.49,.08],[0,2.36,-.015]]},
    {id:'esophagus',label:'食管',color:'#c38480',radius:.10,
      anchors:[[0,2.36,-.015],[0,2.20,-.05],[.012,1.88,-.075],[.01,1.53,-.092],
        [0,1.22,-.084],[.03,.97,-.075],[.08,.76,-.065],[.22,.61,-.035]]},
    {id:'stomach',label:'胃',color:'#d68b81',radius:.20,
      anchors:[[.22,.61,-.035],[.38,.49,-.033],[.62,.41,-.024],[.78,.31,-.006],
        [.82,.11,.024],[.72,-.085,.041],[.54,-.23,.067],[.34,-.30,.112],[.15,-.36,.185]],
      ellipsoids:[
        {center:[.67,.38,-.029],size:[.54,.46,.26]},
        {center:[.55,-.11,.055],size:[.42,.32,.255]}
      ]},
    {id:'small',label:'小肠',color:'#cc986d',radius:.089,
      anchors:[[.15,-.36,.185],[-.08,-.37,.16],[-.36,-.43,.07],[-.52,-.55,.03],[-.51,-.70,.045],
        [-.37,-.77,.075],[-.09,-.76,.126],[.27,-.75,.235],[.55,-.80,.32],[.65,-.92,.35],
        [.55,-1.04,.34],[.29,-1.055,.32],[-.13,-1.036,.30],[-.47,-1.05,.265],[-.72,-1.12,.245],
        [-.73,-1.25,.24],[-.57,-1.33,.205],[-.24,-1.32,.16],[.19,-1.32,.155],[.52,-1.34,.19],
        [.68,-1.44,.22],[.62,-1.56,.235],[.40,-1.645,.195],[.06,-1.64,.175],[-.29,-1.64,.18],
        [-.60,-1.65,.195],[-.81,-1.71,.17],[-1.015,-1.755,.145],[-1.09,-1.755,.13]]},
    {id:'large',label:'大肠',color:'#ad7787',radius:.158,
      anchors:[[-1.09,-1.755,.13],[-1.18,-1.67,.13],[-1.24,-1.40,.115],[-1.25,-1.04,.105],[-1.24,-.66,.12],
        [-1.22,-.32,.15],[-1.17,-.08,.20],[-1.07,.035,.27],[-.86,.02,.34],[-.55,-.075,.43],
        [-.23,-.18,.544],[.125,-.205,.566],[.46,-.162,.555],[.76,-.08,.494],[1.00,.035,.39],
        [1.14,-.015,.30],[1.20,-.23,.18],[1.215,-.56,.136],[1.205,-.91,.13],[1.16,-1.27,.14],
        [1.09,-1.57,.172],[.978,-1.77,.092],[.79,-1.80,-.092],[.60,-1.70,-.199],[.43,-1.73,-.225],
        [.25,-1.90,-.198],[.09,-1.985,-.125]]},
    {id:'rectum',label:'直肠',color:'#9d617a',radius:.106,
      anchors:[[.09,-1.985,-.125],[.025,-2.092,-.163],[0,-2.225,-.17],[0,-2.36,-.122],[0,-2.47,-.07]]}
  ];
  const HELPERS=[
    {id:'liver',label:'肝脏',color:'#a36363',center:[-.72,.50,.02],size:[.60,.409,.31]},
    {id:'pancreas',label:'胰腺',color:'#d3a776',center:[.04,-.27,-.39],size:[.67,.119,.17]}
  ];

  function freeze3(x){return Object.freeze(x.map(v=>v===0?0:v))}
  function same(a,b){return a.every((x,i)=>x===b[i])}
  function curve(p0,p1,p2,p3,t){
    const t2=t*t,t3=t2*t;
    return p1.map((p,i)=>
      .5*((2*p)+(-p0[i]+p2[i])*t+
        (2*p0[i]-5*p+4*p2[i]-p3[i])*t2+
        (-p0[i]+3*p-3*p2[i]+p3[i])*t3)
    );
  }
  function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}

  function initialize(){
    const anchors=[],spans=[];
    for(const role of ROLES){
      const start=anchors.length===0?0:anchors.length-1;
      if(anchors.length!==0&&!same(anchors.at(-1),role.anchors[0]))
        throw new Error('unjoined lumen at '+role.id);
      anchors.push(...role.anchors.slice(anchors.length===0?0:1));
      spans.push({role,start:start*DIVISIONS,end:(anchors.length-1)*DIVISIONS});
    }
    const route=[freeze3(anchors[0])];
    for(let j=0;j<anchors.length-1;j++){
      // Sample one continuous curve before cutting the organ meshes at shared
      // endpoints. The exported polyline is the common geometric authority.
      const p1=anchors[j],p2=anchors[j+1],p0=anchors[j-1]||p1,p3=anchors[j+2]||p2;
      for(let k=1;k<=DIVISIONS;k++){
        route.push(freeze3(k===DIVISIONS?p2:curve(p0,p1,p2,p3,k/DIVISIONS)));
      }
    }
    Object.freeze(route);
    const arc=[0],owner=[];
    for(let i=1;i<route.length;i++){
      const d=dist(route[i-1],route[i]);
      if(!(d>0&&Number.isFinite(d)))throw new Error('nonpositive centreline segment');
      arc.push(arc.at(-1)+d);
    }
    const total=arc.at(-1),axis=arc.map(l=>l/total);
    const organs=Object.freeze(spans.map(({role,start,end})=>{
      for(let i=start;i<end;i++)owner[i]=role.id;
      const tube={id:role.id,label:role.label,color:role.color,radius:role.radius,
        points:Object.freeze(route.slice(start,end+1))};
      if(role.ellipsoids)tube.ellipsoids=Object.freeze(role.ellipsoids.map(g=>Object.freeze({center:freeze3(g.center),size:freeze3(g.size)})));
      return Object.freeze(tube);
    }));
    const stops=Object.freeze(spans.map(({role,start,end},i)=>Object.freeze({
      id:role.id,label:role.label,at:i===0?0:(arc[start]+arc[end])/(2*total)
    })));
    const helpers=Object.freeze(HELPERS.map(h=>Object.freeze({id:h.id,label:h.label,color:h.color,center:freeze3(h.center),size:freeze3(h.size)})));
    return {model:Object.freeze({organs,route,stops,helpers}),axis:Object.freeze(axis),owner:Object.freeze(owner)};
  }
  const data=initialize();
  const buildModel=()=>data.model;

  function progress(t){
    if(typeof t==='string'){
      if(t.length>96)return null;
      const u=t.trim(),m=/^(\+|-)?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(u);
      if(!m)return null;
      const integer=(m[2]??'0').replace(/^0+/,'')||'0',fraction=m[3]??m[4]??'';
      if(integer.length!==1||integer>'1'||(integer==='1'&&/[1-9]/.test(fraction))||
        (m[1]==='-'&&(integer!=='0'||/[1-9]/.test(fraction))))return null;
      t=Number(u);
      // A representable preview just inside the final ring is not a completed route.
      if(t===1&&integer==='0')t=1-Number.EPSILON/2;
    }
    return typeof t==='number'&&Number.isFinite(t)&&t>=0&&t<=1?(t===0?0:t):null;
  }
  function position(point,organId){
    return Object.freeze({point,organId});
  }
  function sample(model,t){
    const percent=progress(t);
    if(model!==data.model||percent===null)return null;
    const {route}=model, {axis,owner}=data;
    if(percent===0)return position(route[0],owner[0]);
    if(percent===1)return position(route.at(-1),owner.at(-1));
    let lo=0,hi=axis.length-1;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(axis[mid]<=percent)lo=mid;else hi=mid;
    }
    const w=(percent-axis[lo])/(axis[hi]-axis[lo]);
    const start=route[lo],end=route[hi];
    const point=w===0?start:freeze3(start.map((v,i)=>v+w*(end[i]-v)));
    return position(point,owner[lo]);
  }
  function step(model,t,delta){
    const percent=progress(t);
    if(model!==data.model||percent===null||(delta!==1&&delta!==-1))return null;
    if(delta===1)return model.stops.find(s=>s.at>percent)?.at??1;
    for(let i=model.stops.length-1;i>=0;i--)if(model.stops[i].at<percent)return model.stops[i].at;
    return 0;
  }
  function assess(model,t,id){
    const percent=progress(t);
    if(model!==data.model||percent===null)return 'not-next';
    const next=model.stops.find(s=>s.at>percent);
    if(!next)return 'finished';
    if(model.helpers.some(h=>h.id===id))return 'helper';
    return next.id===id?'correct':'not-next';
  }

  // Logical commands shared by both renderers; the caller owns presentation and timing.
  function routeCommand(model,t,action,value){
    if(model!==data.model||typeof t!=='number'||progress(t)===null)return null;
    const plan=(target,guess=null,comment='',animate=false)=>Object.freeze({target,guess,comment,animate});
    if(action==='seek')return typeof value==='string'&&/^[0-9]{1,5}$/.test(value)&&Number(value)<=10000
      ?plan(Number(value)/10000):null;
    if(action==='reset')return plan(0);
    if(action!=='step'&&action!=='pick')return null;
    const here=sample(model,t).organId,current=model.stops.find(o=>o.id===here);
    const basis=t===1?1:current?.at??t;
    if(action==='step')return value===1||value===-1?plan(step(model,basis,value),null,'',true):null;
    const helper=model.helpers.find(o=>o.id===value);
    const organ=helper||model.organs.find(o=>o.id===value);
    if(!organ)return null;
    if(t===1)return plan(t,null,'已经走完了，可以从头走。');
    if(helper)return plan(t,value,value==='liver'?'肝会送来消化液，食物不进肝。':'胰会送来消化液，食物不进胰。');
    if(current?.id==='rectum')return plan(t,value,'已经到了直肠。再往下走，就是出口。');
    if(assess(model,basis,value)==='correct'){
      const dest=model.stops.find(o=>o.id===value).at;
      return plan(dest,value,dest===1?'对，经过直肠，从肛门排出。':'对，下一站是'+organ.label+'。',true);
    }
    return plan(t,value,here===value?'食团已经在'+organ.label+'。接下来会去哪？':'下一站不是'+organ.label+'。再沿着通道找找。');
  }
  return Object.freeze({MODEL,buildModel,sample,step,assess,routeCommand});
});
