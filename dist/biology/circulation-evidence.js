/* Normal circulation schematic, for teaching direction and relative oxygen.
   Fixed graph locations; no anatomy measurements or clinical output. */
(function(root,factory){
  const js=typeof module==='object'&&module.exports;
  const getCore=()=>{
    if(root.CirculationCore)return root.CirculationCore;
    if(js)for(const name of ['./circulation-core.js']){
      try {return require(name);}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
    }
    return null;
  };
  const api=factory(getCore);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.CirculationEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(getCore){
  'use strict';
  const visits=['venaCavae','rightAtrium','rightVentricle','pulmonaryArteries','lungCapillaries','pulmonaryVeins','leftAtrium','leftVentricle','aorta','bodyCapillaries'];
  const spec={
    venaCavae:['腔静脉',50,309,76,'low'],
    rightAtrium:['右心房',108,167,82,'low'],
    rightVentricle:['右心室',108,231,82,'low'],
    pulmonaryArteries:['肺动脉',63,108,78,'low'],
    lungCapillaries:['肺毛细血管',175,60,112,'exchange'],
    pulmonaryVeins:['肺静脉',282,108,78,'high'],
    leftAtrium:['左心房',240,167,82,'high'],
    leftVentricle:['左心室',240,231,82,'high'],
    aorta:['主动脉',282,309,78,'high'],
    bodyCapillaries:['组织毛细血管',175,365,125,'exchange']
  };
  // Paths start/end at the named node boxes; the narrow overpass at screen
  // left keeps the pulmonary outflow and venous inflow visibly separate.
  const routeShapes=[
    ['M12 309H9V166H67','low','systemic'],
    ['M108 183V215','low','connector','三尖瓣',108,198],
    ['M67 231H39V137H63V124','low','pulmonary','肺动脉瓣',53,210],
    ['M80 92V60H119','low','pulmonary'],
    ['M231 60H267V92','high','pulmonary'],
    ['M282 124V138H304V167H281','high','pulmonary'],
    ['M240 183V215','high','connector','二尖瓣',240,198],
    ['M240 247V272H282V293','high','systemic','主动脉瓣',262,270],
    ['M282 325V365H237.5','high','systemic'],
    ['M112.5 365H50V325','low','systemic']
  ];
  const gates=[
    {id:'pulmonaryArteries',name:'肺动脉',heart:'离心',oxygen:'少',arrow:'右心室 → 肺'},
    {id:'pulmonaryVeins',name:'肺静脉',heart:'回心',oxygen:'多',arrow:'肺 → 左心房'},
    {id:'aorta',name:'主动脉',heart:'离心',oxygen:'多',arrow:'左心室 → 全身'},
    {id:'venaCavae',name:'腔静脉',heart:'回心',oxygen:'少',arrow:'全身 → 右心房'}
  ];
  const teaching=[
    {id:'pulmonary',label:'肺循环',nodes:['rightVentricle','pulmonaryArteries','lungCapillaries','pulmonaryVeins','leftAtrium']},
    {id:'systemic',label:'体循环',nodes:['leftVentricle','aorta','bodyCapillaries','venaCavae','rightAtrium']}
  ];
  const C={paper:'#f6fafb',ink:'#254953',dim:'#31515a',low:'#375e8a',high:'#9f4134',exchange:'#22584f',focus:'#063d56',reference:'#566f75'};
  const W=350,H=439,H_VALVES=476;
  const valveBadges={
    1:['A','三尖瓣',87,197],2:['B','肺动脉瓣',54,209],
    6:['C','二尖瓣',261,197],7:['D','主动脉瓣',304,275]
  };
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valid=id=>typeof id==='string'&&Object.hasOwn(spec,id);
  const nodeOf=o=>typeof o==='string'?o:o?.id??o?.nodeId;
  const endpoint=(o,k)=>nodeOf(o?.[k]??o?.[k==='from'?'source':'target']);
  const hasOne=(list,from,to)=>list.some(e=>endpoint(e,'from')===from&&endpoint(e,'to')===to);
  const mapView=s=>s==='pulmonary'||s==='systemic'?s:'whole';
  const stepId=(x,seq)=>Number.isInteger(x)&&x>=0?seq[x%seq.length]:null;

  function model(state={}){
    const q=state.solution,C0=getCore(),g=state.graph??q?.graph??C0;
    if(q?.ok===false) return {ok:false};
    const rawNodes=state.graph?.nodes??q?.nodes??g?.nodes,rawEdges=state.graph?.edges??q?.edges??g?.edges,rawRoute=state.graph?.route??q?.route??g?.route;
    if(rawRoute!==undefined&&!Array.isArray(rawRoute))return {ok:false};
    const route=Array.isArray(rawRoute)?rawRoute.map(nodeOf):visits.slice();
    const offset=visits.indexOf(route[0]);
    if(offset<0||route.length!==visits.length||!route.every((id,i)=>id===visits[(i+offset)%visits.length]))return {ok:false};
    if(rawNodes!==undefined&&(!Array.isArray(rawNodes)||rawNodes.length!==visits.length||
      visits.some(id=>!rawNodes.some(n=>nodeOf(n)===id))))return {ok:false};
    if(rawEdges!==undefined&&(!Array.isArray(rawEdges)||rawEdges.length!==visits.length||
      !visits.every((id,i)=>hasOne(rawEdges,id,visits[(i+1)%visits.length]))))return {ok:false};
    if(rawNodes&&C0?.nodes&&C0.nodes.some(w=>{
      const actual=rawNodes.find(n=>nodeOf(n)===w.id);
      return ['type','side','oxygen','direction'].some(k=>actual?.[k]!==w[k])||
        (w.exchange&&['from','to','oxygenTransfer'].some(k=>actual?.exchange?.[k]!==w.exchange[k]));
    }))return {ok:false};
    if(rawEdges&&C0?.edges&&C0.edges.some(w=>{
      const actual=rawEdges.find(e=>endpoint(e,'from')===w.from&&endpoint(e,'to')===w.to);
      return ['oxygen','circuit','valve','oneWay'].some(k=>actual?.[k]!==w[k]);
    }))return {ok:false};
    const edgeStyles=visits.map((id,i)=>{
      const from=rawEdges?.find?.(x=>endpoint(x,'from')===id&&endpoint(x,'to')===visits[(i+1)%visits.length]);
      const [,oxygen,circuit]=routeShapes[i];
      if(from?.oneWay===false)return null;
      return {oxygen:from?.oxygen==='lower'?'low':from?.oxygen==='higher'?'high':oxygen,
        circuit:from?.circuit==='heart'?'connector':from?.circuit==='pulmonary'||from?.circuit==='systemic'?from.circuit:circuit,
        valveCode:from?.valve??null};
    });
    if(edgeStyles.some(x=>!x))return {ok:false};
    const vessels=gates.map(r=>{
      const n=rawNodes?.find?.(x=>nodeOf(x)===r.id);
      return {...r,heart:n?.direction==='away'?'离心':n?.direction==='toward'?'回心':r.heart,
        oxygen:n?.oxygen==='higher'?'多':n?.oxygen==='lower'?'少':r.oxygen};
    });
    let current=nodeOf(state.highlight??q?.current??q?.node??q?.nodeId);
    if(!valid(current))current=stepId(q?.step??q?.params?.step,route);
    const z=state.view??q?.view??q?.params?.view;
    const showValves=state.showValves??q?.showValves??q?.params?.showValves??false;
    const view=mapView(z),nodeInView=view==='whole'||teaching.find(t=>t.id===view).nodes.includes(current);
    return {ok:true,current:valid(current)?current:null,nodeInView,view,showValves:!!showValves,
      checked:state.checked===true,showOxygen:state.showOxygen!==false,route,edgeStyles,vessels};
  }

  function diagram(m,prefix='cv-e'){
    if(!m?.ok||!/^[-\w]+$/.test(prefix))return '';
    const dim=id=>m.view!=='whole'&&!teaching.find(t=>t.id===m.view).nodes.includes(id);
    const color=t=>m.showOxygen?C[t]:C.dim;
    const selected=(id)=>id===m.current&&m.nodeInView;
    const viewText=m.view==='pulmonary'?'聚焦肺循环':m.view==='systemic'?'聚焦体循环':'肺循环 · 体循环';
    const leader=(meta,i)=>{
      const [d]=meta, {oxygen,circuit:loop}=m.edgeStyles[i];
      const inFocus=m.view==='whole'||m.view===loop, ink=inFocus?color(oxygen):C.reference;
      const markerId=inFocus?(m.showOxygen?oxygen:'neutral'):'reference';
      const key=i===2?'<path d="'+d+'" fill="none" stroke="'+C.paper+'" stroke-width="7" stroke-linejoin="round"/>':'';
      const badge=valveBadges[i];
      const tag=badge&&m.showValves?'<g data-circulation-valve="'+esc(badge[1])+'" data-valve-letter="'+badge[0]+'">'+
        '<circle cx="'+badge[2]+'" cy="'+badge[3]+'" r="8.5" fill="#fff" stroke="'+C.dim+'" stroke-width="1.35"/>'+
        '<text x="'+badge[2]+'" y="'+(badge[3]+4)+'" text-anchor="middle" font-size="12" font-weight="820" fill="'+C.ink+'">'+badge[0]+'</text></g>':'';
      return key+'<path d="'+d+'" fill="none" stroke="'+ink+'" stroke-width="'+(inFocus?3.05:2.25)+'" stroke-linecap="'+(m.showOxygen&&oxygen==='low'?'butt':'round')+'" stroke-linejoin="round" '+(m.showOxygen&&oxygen==='low'?'stroke-dasharray="5 3" ':'')+
        'marker-end="url(#'+prefix+'-'+markerId+')" data-circulation-edge="'+visits[i]+'→'+visits[(i+1)%visits.length]+'"'+(!inFocus?' data-circulation-reference="true"':'')+'/>'+tag;
    };
    const nodes=visits.map(id=>{
      const [name,x,y,w,tone]=spec[id], box=tone==='exchange';
      const inFocus=!dim(id)||selected(id), stroke=selected(id)?C.focus:inFocus?color(tone):C.reference;
      return '<g data-circulation-node="'+id+'"'+(selected(id)?' data-current="true"':'')+'>'+
        '<rect x="'+(x-w/2)+'" y="'+(y-16)+'" width="'+w+'" height="32" rx="'+(box?13:8)+'" fill="'+(selected(id)?'#e0f1f0':'#fff')+'" stroke="'+stroke+'" stroke-width="'+(selected(id)?2.65:1.35)+'"/>'+
        '<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="16" font-weight="'+(selected(id)?850:740)+'" fill="'+(inFocus?C.ink:C.dim)+'">'+name+'</text></g>';
    }).join('');
    const marker=(id,fill)=>'<marker id="'+prefix+'-'+id+'" viewBox="0 0 9 9" refX="9" refY="4.5" markerWidth="6" markerHeight="6" orient="auto" markerUnits="strokeWidth"><path d="M0 0L9 4.5 0 9 2.3 4.5Z" fill="'+fill+'"/></marker>';
    const legend=m.showValves?'<g font-size="13" font-weight="710" data-circulation-valve-key="true">'+
      Object.values(valveBadges).map(([letter,name],i)=>'<text x="'+(i%2?186:21)+'" y="'+(448+(i>=2?17:0))+'">'+letter+'　'+name+'</text>').join('')+'</g>':'';
    return '<defs>'+marker('low',C.low)+marker('high',C.high)+marker('neutral',C.dim)+marker('reference',C.reference)+'</defs>'+
      '<rect width="'+W+'" height="'+(m.showValves?H_VALVES:H)+'" rx="12" fill="'+C.paper+'"/><g font-family="system-ui,sans-serif" fill="'+C.ink+'">'+
      '<text x="14" y="22" font-size="16" font-weight="850">'+viewText+' · 线路示意</text>'+
      '<text x="175" y="40" text-anchor="middle" font-size="12" font-weight="720" fill="'+C.exchange+'">'+(m.showOxygen?'肺循环 · 血液在肺部获得氧':'肺循环 · 肺部气体交换')+'</text>'+
      '<rect x="62" y="140" width="226" height="122" rx="17" fill="#e7f2f3" stroke="#bed7da"/>'+
      '<path d="M175 147V254" stroke="#8facb4" stroke-dasharray="3 4"/>'+
      '<text x="108" y="261" font-size="12" font-weight="720" text-anchor="middle" fill="'+C.dim+'">人体右侧</text>'+
      '<text x="207" y="261" font-size="12" font-weight="720" text-anchor="middle" fill="'+C.dim+'">人体左侧</text>'+
      routeShapes.map(leader).join('')+nodes+
      '<text x="175" y="392" text-anchor="middle" font-size="12" font-weight="720" fill="'+C.exchange+'">'+(m.showOxygen?'体循环 · 血液向全身组织供氧':'体循环 · 组织气体交换')+'</text>'+
      (m.showOxygen?'<path d="M21 410h23" stroke="'+C.low+'" stroke-dasharray="5 3" stroke-width="2.5"/><text x="50" y="414" font-size="12">虚线：氧相对少</text>'+
         '<path d="M188 410h23" stroke="'+C.high+'" stroke-width="2.5"/><text x="217" y="414" font-size="12">实线：氧相对多</text>':'')+
      '<text x="175" y="432" text-anchor="middle" font-size="12" fill="'+C.dim+'">沿箭头走一圈；线交叉不相通。</text>'+legend+'</g>';
  }

  const routeText=t=>t.nodes.map(id=>spec[id][0]).join(' → ');
  const heartLinks=visits.flatMap((id,i)=>{
    const next=visits[(i+1)%visits.length];
    return id.endsWith('Atrium')&&next.endsWith('Ventricle')?[spec[id][0]+' → '+spec[next][0]]:[];
  }).join('；');
  function diagramLabel(m){
    if(!m.ok)return '没有可用的循环线路。';
    const shown=m.view==='whole'?teaching:teaching.filter(x=>x.id===m.view);
    return shown.map(t=>t.label+'：'+routeText(t)).join('。')+'。'+
      '心内连接：'+heartLinks+'。两段连成同一圈。'+
      '从人体正面观察：图左为人体右侧。血液沿箭头方向走。'+
      (m.current?'观察点：'+spec[m.current][0]+'。':'')+
      (m.view!=='systemic'?'肺动脉包括肺动脉干及分支。':'')+
      (m.view!=='pulmonary'?'上、下腔静脉在这里合并示意。':'')+
      (m.showValves?'瓣膜标牌：'+Object.values(valveBadges).map(([id,name])=>id+' '+name).join('，')+'。':'');
  }
  const ids=new WeakMap(),drawn=new WeakMap();
  let next=0;
  function renderDiagram(svg,state={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    if(!ids.has(svg))ids.set(svg,'cv-e'+ ++next);
    const m=model(state),key=JSON.stringify([m.current,m.nodeInView,m.view,m.showValves,m.showOxygen,m.ok,m.edgeStyles]);
    if(drawn.get(svg)===key)return m.ok;
    svg.setAttribute('viewBox','0 0 '+W+' '+(m.showValves?H_VALVES:H));
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',diagramLabel(m));
    svg.innerHTML=diagram(m,ids.get(svg));
    drawn.set(svg,key);
    return m.ok;
  }

  function evidence(m){
    if(!m?.ok)return '<p>没有可用的循环线路。</p>';
    const when=m.current?'<p style="margin:.3em 0">观察点：<strong>'+esc(spec[m.current][0])+'</strong></p>':'';
    const routes=teaching.map(t=>'<div style="margin:.36em 0;overflow-wrap:anywhere" data-circulation-route="'+t.id+'"><b>'+t.label+'：</b>'+esc(routeText(t))+'</div>').join('');
    const checks=m.checked?'<div style="margin:.5em 0;padding:.45em .62em;border:1px solid #cce0e1;border-radius:.6em"><b>看血管朝哪里，不按含氧高低命名</b>'+
      '<dl style="margin:.4em 0 .15em"><div style="display:grid;gap:.18em">'+m.vessels.map(r=>'<div data-flow-gate="'+r.id+'" style="border-top:1px solid #dbe9e9;padding:.25em 0"><dt style="display:inline;font-weight:760">'+r.name+'</dt><dd style="display:inline;margin:0 .4em">· '+r.heart+' · 氧相对'+r.oxygen+'<br>'+r.arrow+'</dd></div>').join('')+'</div></dl>'+
      '<p style="margin:.3em 0">肺动脉、主动脉都离心，含氧情况却不同。氧在肺部毛细血管进入血液；血液不流进肺泡空气。</p></div>':
      '<p style="margin:.48em 0">先沿箭头追一点：哪条从心脏出去？哪条回心？再核对含氧是否相同。</p>';
    const links='<div style="margin:.36em 0;overflow-wrap:anywhere" data-circulation-heart-links><b>心内连接：</b>'+esc(heartLinks)+'，两段连成同一圈。</div>';
    const valves=m.showValves?'<div style="margin:.42em 0"><b>四瓣只标单向连接</b><div>右房 → 三尖瓣 → 右室</div><div>右室 → 肺动脉瓣 → 肺动脉</div>'+
      '<div>左房 → 二尖瓣 → 左室</div><div>左室 → 主动脉瓣 → 主动脉</div></div>':'';
    return '<div style="font:inherit;line-height:1.48;color:#244854;min-width:0">'+when+routes+links+checks+valves+
      '<p style="margin:.4em 0;color:#46656c">播放速度只改变观察节奏；走一步或一圈不等于心跳一次。每搏输出量未建模，不能从这张图求心输出量。</p></div>';
  }
  function render(host,state={}){
    if(!host)return false;
    const m=model(state), html=evidence(m);
    if(host.innerHTML!==html)host.innerHTML=html;
    return m.ok;
  }
  return Object.freeze({model,diagram,diagramLabel,renderDiagram,evidence,render,visits:Object.freeze(visits),geometry:Object.freeze({width:W,height:H,heightWithValves:H_VALVES})});
});
