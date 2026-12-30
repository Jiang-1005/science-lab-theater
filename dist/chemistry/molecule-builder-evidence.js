/* 浏览器无3D时的确定性连接图和验收证据。只引用已核典型坐标，不将图面投影宽度当键长。 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.MoleculeBuilderEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const diatomics=Object.freeze({
    hydrogen:Object.freeze({element:'H',order:1,formula:'H2',display:'H₂'}),
    oxygen:Object.freeze({element:'O',order:2,formula:'O2',display:'O₂'}),
    nitrogen:Object.freeze({element:'N',order:3,formula:'N2',display:'N₂'})
  });
  const orderName=['','单键','双键','三键'];
  const accepted=new Set(['water','ammonia','methane','carbon-dioxide','acetylene',...Object.keys(diatomics)]);
  const elements={H:['#f7fbfd','#60727f','#334650'],C:['#728895','#475d68','#fff'],N:['#a6cdf7','#356789','#123d65'],O:['#f7b3a4','#a25544','#6f3027']};
  const statusName={empty:'先添加原子',disconnected:'还有原子没有连起来',incomplete:'这个连接还没搭完整',unknown:'这是可编辑的连接草图',matched:'符合一种典型结构'};
  const shapeNames={water:'折线形',ammonia:'三角锥形',methane:'正四面体', 'carbon-dioxide':'直线形',acetylene:'直线形',
    hydrogen:'双原子',oxygen:'双原子',nitrogen:'双原子'};
  const zhNames={water:'水',ammonia:'氨',methane:'甲烷','carbon-dioxide':'二氧化碳',acetylene:'乙炔',
    hydrogen:'氢气',oxygen:'氧气',nitrogen:'氮气'};
  const pair=['water','carbon-dioxide'];
  const currentMemo=new WeakMap(),renderMemo=new WeakMap(),diagramMemo=new WeakMap(),referenceMemo=new WeakMap();
  const official='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=71';
  const textbook='https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity';
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
  const idok=x=>(typeof x==='string'||typeof x==='number')&&/^[a-zA-Z0-9_-]{1,30}$/.test(String(x));
  const vecOk=x=>Array.isArray(x)&&x.length===3&&x.every(y=>Number.isFinite(y)&&Math.abs(y)<100);
  const num=x=>+x.toFixed(5),degText=x=>+x.toFixed(2);
  const three=a=>a.map(x=>x*1);
  const sx=(a,b)=>a.map((x,i)=>x-b[i]);
  const plus=(a,b)=>a.map((x,i)=>x+b[i]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const length=a=>Math.hypot(...a);
  const unit=a=>{const l=length(a);return l>1e-9?a.map(x=>x/l):null;};

  function read(q){
    if(q&&typeof q==='object'&&currentMemo.has(q))return currentMemo.get(q);
    if(!q?.ok||!own(statusName,q.status)||!Array.isArray(q.atoms)||q.atoms.length>8||
      !Array.isArray(q.bonds)||!q.positions)return null;
    const atoms=[],bonds=[],byId=new Map(),bPairs=new Set();
    for(const a of q.atoms){
      if(!idok(a?.id)||!own(elements,a.element)||byId.has(String(a.id))||!vecOk(q.positions[a.id]))return null;
      const obj=Object.freeze({id:String(a.id),element:a.element,p:Object.freeze(three(q.positions[a.id]))});
      atoms.push(obj);byId.set(obj.id,obj);
    }
    for(const b of q.bonds){
      const A=String(b?.a),B=String(b?.b),key=[A,B].sort().join(':');
      if(A===B||!byId.has(A)||!byId.has(B)||bPairs.has(key)||![1,2,3].includes(b.order))return null;
      bPairs.add(key);bonds.push(Object.freeze({id:idok(b.id)?String(b.id):key,a:A,b:B,order:b.order}));
    }
    if((q.status==='empty')!==(atoms.length===0))return null;
    let molecule=null;
    if(q.status==='matched'){
      const info=q.model, id=info?.id;
      if(!accepted.has(id)||q.matched!==id||q.complete!==true||q.connected!==true||q.positionMode!=='reference'||!Array.isArray(info.angles)||!Array.isArray(info.centers))return null;
      const two=own(diatomics,id)?diatomics[id]:null;
      // Empty angle/centre arrays are meaningful ONLY for the three exact
      // diatomic reference graphs. Never allow a fabricated centre or angle
      // to turn one homonuclear bond into the original comparison.
      if(two){
        if(info.diatomic!==true||info.bondOrder!==two.order||info.reference!==true||info.shape!=='linear'||
          info.positionUnits!=='relative'||q.formula!==two.formula||q.formulaDisplay!==two.display||
          info.formula!==two.formula||info.formulaDisplay!==two.display||
          info.angles.length||info.centers.length||!Array.isArray(info.lonePairDomains)||info.lonePairDomains.length||
          atoms.length!==2||atoms.some(a=>a.element!==two.element)||
          bonds.length!==1||bonds[0].order!==two.order||
          !atoms.every(a=>a.p[1]===0&&a.p[2]===0&&vecOk(info.positions?.[a.id])&&a.p.every((v,i)=>v===info.positions[a.id][i]))||
          atoms.map(a=>a.p[0]).sort((a,b)=>a-b).some((v,i)=>v!==[-.5,.5][i]))return null;
      }else if(!info.angles.length||!info.centers.length)return null;
      const angles=info.angles.map(i=>Object.freeze({a:String(i.a),b:String(i.b),center:String(i.center),degrees:i.degrees}));
      if(angles.some(v=>v.a===v.b||
        !bPairs.has([v.a,v.center].sort().join(':'))||!bPairs.has([v.b,v.center].sort().join(':'))||
        !Number.isFinite(v.degrees)||v.degrees<=0||v.degrees>180))return null;
      const centers=info.centers.map(c=>{
        const id=String(c.id),a=byId.get(id),actual=bonds.filter(o=>o.a===id||o.b===id).length;
        if(!a||c.neighborCount!==actual||c.lonePairs<0||!Number.isInteger(c.lonePairs))return null;
        return Object.freeze({id,element:a.element,n:c.neighborCount,lone:c.lonePairs});
      });
      if(centers.some(x=>x===null)||angles.some(x=>!centers.some(c=>c.id===x.center)))return null;
      const domains=(Array.isArray(info.lonePairDomains)?info.lonePairDomains:[]).filter(x=>byId.has(String(x.center))&&vecOk(x.direction))
        .map(x=>Object.freeze({center:String(x.center),v:Object.freeze(three(x.direction))}));
      molecule=Object.freeze({id,name:zhNames[id],shape:shapeNames[id],angles:Object.freeze(angles),
        centers:Object.freeze(centers),domains:Object.freeze(domains),...(two?{diatomic:true,bondOrder:two.order}:{})});
    }
    const f=q.formulaDisplay??q.formula;
    const safeFormula=typeof f==='string'&&f.length<32&&/^[HCON0-9₀-₉]*$/.test(f)?f:'';
    const state=Object.freeze({atoms:Object.freeze(atoms),bonds:Object.freeze(bonds),status:q.status,molecule,formula:safeFormula});
    if(Object.isFrozen(q)&&Object.isFrozen(q.atoms)&&Object.isFrozen(q.bonds)&&Object.isFrozen(q.positions))currentMemo.set(q,state);
    return state;
  }
  const pick=o=>read(o?.snapshot??o?.solution??o?.result??o);
  const enough=(q,notes)=>!!q?.molecule&&!q.molecule.diatomic&&pair.every(key=>notes.some(r=>r.molecule?.id===key));
  function model(args={}){
    const q=read(args.solution);
    if(!q)return {ok:false};
    const notes=Array.isArray(args.records)?args.records.map(pick).filter(r=>r?.molecule):[];
    const canCheck=enough(q,notes),validGuess=args.prediction==='same'||args.prediction==='different';
    const all=args.selected instanceof Set?[...args.selected]:Array.isArray(args.selected)?args.selected:args.selected==null?[]:[args.selected];
    return {ok:true,q,notes,canCheck,selected:new Set(all.filter(idok).map(String)),showDomains:args.showDomains===true&&!!q.molecule&&!q.molecule.diatomic,
      showMethod:args.showMethod===true,referenceExternal:args.referenceExternal===true,recallRecords:args.recallRecords===true,feedback:args.checked===true&&validGuess?
      canCheck?(args.prediction==='different'?'correct':'explain'):'pending':null};
  }

  function physicalPlane(q){
    const known=q.molecule;
    if(!known)return [[1,0,0],[0,1,0]];
    if(known.diatomic){
      const x=unit(sx(q.atoms[1].p,q.atoms[0].p)),y=unit(cross([0,0,1],x));
      return [x,y];
    }
    const pts=new Map(q.atoms.map(a=>[a.id,a.p]));
    const v=known.angles[0],base=pts.get(v.center),d1=unit(sx(pts.get(v.a),base)),d2=unit(sx(pts.get(v.b),base));
    if(known.id==='water'&&d1&&d2){
      const y=unit(plus(d1,d2)),x=unit(sx(d2,d1));
      if(x&&y)return [x,y]; // real H–O–H plane, H atoms below O in SVG.
    }
    if(known.id==='carbon-dioxide'||known.id==='acetylene'){
      const x=d1??[1,0,0],y=unit(cross([0,0,1],x))??unit(cross([0,1,0],x));
      return [x,y??[0,1,0]];
    }
    let score=-1,best=[[1,0,0],[0,1,0]];
    for(const d of [[1,.35,.91],[.6,-.1,1],[.32,1,1.6],[.85,.6,1.1],[.3,1,.92],[-.88,.5,1.1],[-.5,.18,1],[-1,.92,.45]]){
      const x=unit(cross([0,-1,0],d)),y=unit(cross(d,x));
      if(!x||!y)continue;
      const locations=q.atoms.map(a=>[dot(a.p,x),dot(a.p,y)]);
      let nearest=100;
      for(const [i,a] of locations.entries())for(const b of locations.slice(i+1))nearest=Math.min(nearest,Math.hypot(a[0]-b[0],a[1]-b[1]));
      if(nearest>score){best=[x,y];score=nearest;}
    }
    return best;
  }

  function project(m){
    const [X,Y]=physicalPlane(m.q),map=a=>[dot(a,X),dot(a,Y)];
    const entries=m.q.atoms.map(a=>({...a,xy:map(a.p)}));
    const minx=Math.min(0,...entries.map(a=>a.xy[0])),maxx=Math.max(0,...entries.map(a=>a.xy[0]));
    const miny=Math.min(0,...entries.map(a=>a.xy[1])),maxy=Math.max(0,...entries.map(a=>a.xy[1]));
    const z=Math.min(64,265/Math.max(1,maxx-minx),112/Math.max(1,maxy-miny));
    const p=v=>[num(171+(v[0]-(minx+maxx)/2)*z),num(105+(v[1]-(miny+maxy)/2)*z)];
    return {placements:new Map(entries.map(a=>[a.id,p(a.xy)])),at:v=>p(map(v)),sc:z,dirs:map};
  }

  function diagram(m){
    if(!m?.ok)return '';
    const q=m.q,k=q.molecule,W=342,H=219;
    const {placements,dirs}=project(m);
    const txt=(x,y,t,align='start',size=12.4,weight=660)=>'<text x="'+num(x)+'" y="'+num(y)+'" fill="#244856" text-anchor="'+align+
      '" font-size="'+size+'" font-weight="'+weight+'">'+esc(t)+'</text>';
    const line=(x,y,xx,yy,plus)=>'<line x1="'+num(x)+'" y1="'+num(y)+'" x2="'+num(xx)+'" y2="'+num(yy)+'" '+plus+'/>';
    const aria=k?(k.diatomic?k.name+'，'+q.formula+'，双原子，'+orderName[k.bondOrder]+'；没有中心键角。':
      m.referenceExternal?'典型空间模型，'+k.shape+'。':k.name+'，'+(q.formula?q.formula+'，':'')+k.shape+'，参考键角约 '+degText(k.angles[0].degrees)+'°。')+'球棍投影不是键长标尺。'+
      (m.showDomains?'虚线轮廓是孤对电子域示意，不表示静止粒子。':''):
      '当前为'+(q.status==='empty'?'空白台':'连接草图')+'；有 '+q.atoms.length+' 个原子与 '+q.bonds.length+' 处连接。此图不提供可靠空间构型或键角。';
    let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" data-molecule-builder-diagram="'+(k?'reference':'schematic')+
      '" aria-label="'+esc(aria)+'" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif"><title>'+esc(aria)+'</title>'+
      '<rect x="1" y="1" width="340" height="217" rx="15" fill="#fbfefe" stroke="#cfe1e7"/>'+
      '<rect x="10" y="33" width="322" height="153" rx="13" fill="#f0f8fa"/>'+
      txt(15,23,k?'典型空间模型的投影':'连接草图 · 不代表空间位置','start',13.3,760);
    if(!q.atoms.length)out+=txt(171,113,'先添加原子','middle',16,760);
    if(m.showDomains){
      const glyphs=new Map();
      for(const d of k.domains){
        const center=placements.get(d.center),a=dirs(d.v),L=Math.hypot(...a);
        if(!center||L<.10)continue; // end-on projection should not fake another direction.
        const [x,y]=center,u=a[0]/L,v=a[1]/L;
        const cx=num(x+u*30),cy=num(y+v*30),angle=num(Math.atan2(v,u)*180/Math.PI);
        const key=[d.center,cx,cy,angle].join(':');
        if(glyphs.has(key)){glyphs.get(key).n++;continue;}
        glyphs.set(key,{id:d.center,cx,cy,angle,n:1});
      }
      for(const {id,cx,cy,angle,n} of glyphs.values()){
        out+='<ellipse cx="'+cx+'" cy="'+cy+'" rx="13" ry="6.5" transform="rotate('+angle+' '+cx+' '+cy+')" fill="#eee5f4" fill-opacity=".85" stroke="#7f5897" stroke-width="1.25" stroke-dasharray="3 2" data-molecule-domain="'+esc(id)+'" data-domain-count="'+n+'"/>';
        if(n>1)out+=txt(cx+11,cy+4,'×'+n+' 同投影','start',10.7,720);
      }
    }
    for(const b of q.bonds){
      const [x,y]=placements.get(b.a),[xx,yy]=placements.get(b.b),dx=xx-x,dy=yy-y;
      const L=Math.hypot(dx,dy),n=L>1e-7?[-dy/L,dx/L]:[0,1];
      const offs=b.order===3?[-5,0,5]:b.order===2?[-3,3]:[0];
      out+='<g data-molecule-bond="'+esc(b.id)+'" data-order="'+b.order+'" data-a="'+b.a+'" data-b="'+b.b+'">'+
        offs.map(o=>line(x+n[0]*o,y+n[1]*o,xx+n[0]*o,yy+n[1]*o,'stroke="#405d6a" stroke-width="'+(b.order===1?'4':'2.75')+'" stroke-linecap="round"')).join('')+'</g>';
    }
    if(k&&pair.includes(k.id)){
      const a=k.angles[0],orig=placements.get(a.center),A=placements.get(a.a),B=placements.get(a.b);
      const R=Math.min(27,Math.hypot(A[0]-orig[0],A[1]-orig[1])*.38,Math.hypot(B[0]-orig[0],B[1]-orig[1])*.38);
      const alpha=Math.atan2(A[1]-orig[1],A[0]-orig[0]),beta=Math.atan2(B[1]-orig[1],B[0]-orig[0]);
      let phi=((beta-alpha+3*Math.PI)%(2*Math.PI))-Math.PI;
      if(k.id==='carbon-dioxide'&&Math.sin(alpha+phi/2)<0)phi=-phi;
      const dot=t=>[num(orig[0]+R*Math.cos(t)),num(orig[1]+R*Math.sin(t))];
      const [x,y]=dot(alpha),[xx,yy]=dot(alpha+phi),mid=alpha+phi/2;
      out+='<path d="M'+x+' '+y+' A'+num(R)+' '+num(R)+' 0 0 '+(phi>0?'1':'0')+' '+xx+' '+yy+'" fill="none" stroke="#976235" stroke-width="1.65" data-molecule-angle="reference" data-degrees="'+a.degrees+'"/>'+
        (m.referenceExternal?'':txt(orig[0]+Math.cos(mid)*(R+16),orig[1]+Math.sin(mid)*(R+16)+4,'约 '+degText(a.degrees)+'°','middle',12.5,750));
    }
    for(const a of q.atoms){
      const [x,y]=placements.get(a.id),[fill,stroke,letter]=elements[a.element],r=a.element==='H'?12:16;
      const marked=m.selected.has(a.id);
      if(marked)out+='<circle cx="'+x+'" cy="'+y+'" r="'+(r+4)+'" fill="none" stroke="#226e78" stroke-width="2" stroke-dasharray="4 2"/>';
      out+='<g data-molecule-atom="'+a.id+'" data-element="'+a.element+'" data-x="'+x+'" data-y="'+y+'" data-selected="'+marked+'">'+
        '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.6"/>'+
        '<text x="'+x+'" y="'+num(y+4.7)+'" fill="'+letter+'" text-anchor="middle" font-size="13.2" font-weight="830">'+a.element+'</text>'+
        '<title>'+a.element+' '+a.id+'</title></g>';
    }
    out+=txt(15,207,k?(k.diatomic?'双原子 · '+orderName[k.bondOrder]+' · 无中心键角':
      m.showDomains?(k.domains.length?'虚线轮廓：孤对电子域示意':'所选中心没有孤对电子域'):'参照构型，不以屏上长度作测量'):'只显示实际连接；单双三线表示键级','start',11.5,620);
    return out+'</svg>';
  }

  const css='<style>'+
    '.mbe{min-width:0;color:#244856}.mbe p,.mbe h3{margin:0;line-height:1.46}.mbe svg{display:block;width:100%;height:auto;max-width:560px;margin-inline:auto}.mbe-stack{display:grid;gap:8px;min-width:0}.mbe-info,.mbe-log{padding:8px 10px;border:1px solid #cedfe5;border-radius:13px;background:#fbfefe;min-width:0}.mbe-info h3,.mbe-log h3{font-size:1rem}.mbe-info p,.mbe-log p,.mbe-method{font-size:.83rem;overflow-wrap:anywhere}.mbe-info[data-state=matched]{background:#eef8f6}.mbe-info strong{font-weight:780}.mbe-info p+p{margin-top:3px}.mbe-log{margin-top:8px}.mbe-log ol{list-style:none;margin:0;padding:0}.mbe-log li{padding-top:5px;margin-top:5px;border-top:1px solid #dcebee}.mbe-feedback{margin-top:8px;padding:8px 10px;border:1px solid #c3dfd7;background:#edf8f2;border-radius:12px;font-size:.85rem}.mbe-feedback[data-molecule-feedback=pending]{background:#fff8ed;border-color:#ead6b6}.mbe-method{margin-top:5px!important;color:#395f6a}.mbe-method a{color:#196871}@media(min-width:850px){.mbe-stack{grid-template-columns:minmax(305px,1fr) minmax(0,1fr);align-items:center}}'+
    '</style>';
  function summary(m){
    const q=m.q,k=q.molecule;
    if(!k){
      const caption=q.status==='empty'?'从空白开始，按需添加原子和键。':
        '这组连接先作为草图。原子个数不能证明空间结构，不标可靠键角。';
      return '<section class="mbe-info" data-state="'+q.status+'"><h3>'+statusName[q.status]+'</h3><p>'+caption+'</p></section>';
    }
    if(k.diatomic)return '<section class="mbe-info" data-state="matched" data-molecule-model="'+k.id+'">'+
      (m.referenceExternal?'':'<h3>'+esc(k.name+' '+q.formula)+'</h3>')+
      '<p>两个原子 · '+orderName[k.bondOrder]+'；没有中心键角。</p></section>';
    const cs=k.centers.map(v=>v.element+' 有 '+v.n+' 个相连原子').join('；');
    const lone=m.showDomains?k.centers.map(v=>v.element+' 中心孤对域 '+v.lone+' 个').join('；'):'';
    if(m.referenceExternal)return '<section class="mbe-info" data-state="matched"><p>'+esc(k.shape+' · '+cs)+'。'+
      (lone?' '+esc(lone)+'（仅示意）。':'')+'</p></section>';
    return '<section class="mbe-info" data-state="matched" data-molecule-model="'+k.id+'"><h3>'+esc(k.name+' '+q.formula)+'</h3>'+
      '<p>'+esc(k.shape)+' · 参考键角 <strong>约 '+degText(k.angles[0].degrees)+'°</strong></p><p>'+esc(cs)+'。'+
      (lone?' '+esc(lone)+'（仅示意）。':'')+'</p></section>';
  }
  function journal(m){
    const intro='<h3>手记 <small>· 只存已核结构</small></h3>';
    return intro+(m.notes.length?'<ol>'+m.notes.map((v,i)=>{
      const k=v.molecule,c=k.centers[0];
      if(k.diatomic)return '<li data-molecule-record="'+k.id+'"><p><strong>第 '+(i+1)+' 笔 · '+esc(k.name+' '+v.formula)+
        '</strong> · 双原子 · '+orderName[k.bondOrder]+' · 无键角</p>'+
        (m.recallRecords?'<button type="button" class="mbe-recall" data-molecule-recall="'+esc(k.id)+'" aria-label="复看 '+esc(k.name+' '+v.formula)+' 手记">复看这组</button>':'')+'</li>';
      return '<li data-molecule-record="'+k.id+'"><p><strong>第 '+(i+1)+' 笔 · '+esc(k.name+' '+v.formula)+
        '</strong> · '+esc(k.shape)+' · '+esc(c.element)+' 中心 '+c.n+' 个邻居 · 参考角约 '+degText(k.angles[0].degrees)+'°</p>'+
        (m.recallRecords?'<button type="button" class="mbe-recall" data-molecule-recall="'+esc(k.id)+'" aria-label="复看 '+esc(k.name+' '+v.formula)+' 手记">复看这组</button>':'')+'</li>';
    }).join('')+'</ol>':'<p>没有预填结果。搭完整并匹配后，再保存你的观察。</p>');
  }
  function feedback(m){
    if(!m.feedback)return '';
    let html='请先完成并手存水和二氧化碳两种典型结构。当前若是草图，先把图搭完整。';
    if(m.feedback!=='pending')html=(m.feedback==='correct'?'<strong>猜对了。</strong> ':'<strong>再看两份手记。</strong> ')+
      '中心都连着两个邻居，二氧化碳是直线，水是折线。同一对原子的双键仍只算一个方向；水的氧中心还有两个孤对电子域。';
    return '<div class="mbe-feedback" role="status" data-molecule-feedback="'+m.feedback+'">'+html+'</div>';
  }

  function renderReference(host,args={}){
    if(!host||typeof host!=='object')return false;
    const q=read(args.solution),k=q?.molecule,shown=!!k&&args.shown===true;
    const value=shown?'<span data-molecule-model="'+k.id+'"><b>'+esc(k.name+' '+q.formula)+'</b>'+
      (k.diatomic?'<span>双原子 · <strong>'+orderName[k.bondOrder]+'</strong> · 无键角</span>':
        '<span>参考键角 <strong>约 '+degText(k.angles[0].degrees)+'°</strong></span>')+'</span>':
      q&&q.status!=='matched'?(q.status==='empty'?'未开始搭建':'草图 · '+esc(statusName[q.status])):'';
    if(referenceMemo.get(host)!==value){host.innerHTML=value;referenceMemo.set(host,value);}
    if(host.hidden===shown)host.hidden=!shown;
    return shown;
  }

  function renderDiagram(host,args={}){
    if(!host||typeof host!=='object')return false;
    const q=model(args),v=diagram(q);
    if(diagramMemo.get(host)!==v){host.innerHTML=v;diagramMemo.set(host,v);}
    return q.ok;
  }
  function render(host,args={}){
    if(!host||typeof host!=='object')return null;
    const m=model(args);
    if(!m.ok){host.innerHTML='';renderMemo.delete(host);return m;}
    const structure=css+'<section class="mbe" aria-label="分子连接及构型的观察证据"><div class="mbe-stack"><div data-mbe-slot="diagram"></div><div data-mbe-slot="summary"></div></div>'+
      '<section class="mbe-log" data-mbe-slot="journal"></section><div data-mbe-slot="feedback"></div><div data-mbe-slot="method"></div></section>';
    const parts={diagram:diagram(m),summary:summary(m),journal:journal(m),feedback:feedback(m),method:m.showMethod?
      '<p class="mbe-method">键级上限仅作课堂建模，不能判断任意物质是否存在。<a href="'+official+'" target="_blank" rel="noopener noreferrer">实验目录第47项</a> · <a href="'+textbook+'" target="_blank" rel="noopener noreferrer">分子空间结构</a></p>':''};
    let state=renderMemo.get(host);
    if(!state||!host.querySelector?.('[data-mbe-slot]')){state={};host.innerHTML=structure;renderMemo.set(host,state);}
    if(!host.querySelector?.('[data-mbe-slot]')){
      host.innerHTML=structure.replace(/(data-mbe-slot="([a-z]+)"[^>]*>)(<\/(?:div|section)>)/g,(_,a,k,b)=>a+parts[k]+b);
      return m;
    }
    for(const [k,v] of Object.entries(parts))if(state[k]!==v){
      const el=host.querySelector('[data-mbe-slot="'+k+'"]');
      if(el){el.innerHTML=v;state[k]=v;}
    }
    return m;
  }
  return Object.freeze({render,renderDiagram,renderReference,model,diagram,canCheck:(q,r)=>enough(read(q),Array.isArray(r)?r.map(pick).filter(Boolean):[])});
});
