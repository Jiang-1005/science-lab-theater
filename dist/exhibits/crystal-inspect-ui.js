/* Display-only controls; all lattice and distance data come from CrystalInspectCore. */
(function(root){
'use strict';
const C=root.CrystalInspectCore;
const $=id=>document.getElementById(id);
const symbol={Cl:'Cl⁻',Na:'Na⁺',X:'X'};
const place={corner:'顶点',edge:'棱心',face:'面心',body:'体心'};
const ink={Cl:'#459e90',Na:'#db955d',X:'#779dcc'};
const fixed=x=>Number.isFinite(x)?Number(x.toFixed(4)).toString():'—';
function create({state,changed,block,home}){
 if(!C||!$('crystal-studio'))return null;
 const db=document.body;
 let current='whole',fullCell=false,preferredSite='',axis='x',depth=50,keep='low',last='',view=null,drawKey='',optionsKey='';
 const showReadings = on=>{
   db.dataset.crystalReadings=on?'open':'closed';
   $('studio-ledger').setAttribute('aria-expanded',String(on));
 };
 let pointA=null,pointB=null,pairKind='',pairMessage='';
 function checkPair(q){
   if(!q.sites.some(s=>s.id===pointA)){pointA=null;pointB=null;}
   if(!q.sites.some(s=>s.id===pointB))pointB=null;
 }
 function assignEndpoint(which,id){
   if(current!=='pair')return;
   const q=state().solution;if(id&&!q.sites.some(s=>s.id===id))return;
   pairMessage='';
   if(which==='a'){pointA=id||null;if(!pointA||pointB===pointA)pointB=null;}
   else if(!pointA){if(id)pointA=id;}
   else if(id===pointA)pairMessage='A 和 B 需为不同格点';
   else pointB=id||null;
   last='';changed(false);
 }
 const choosePair=id=>assignEndpoint(pointA?'b':'a',id);
 $('pair-start').onchange=e=>assignEndpoint('a',e.target.value);
 $('pair-end').onchange=e=>assignEndpoint('b',e.target.value);
 $('pair-clear').onclick=()=>assignEndpoint('a','');
 function pairValues(q,scene){
   checkPair(q);
   if(pairKind!==q.structure){pairKind=q.structure;
     for(const key of ['pair-start','pair-end']){
       const options=q.sites.map(s=>{const o=document.createElement('option');o.value=s.id;
         o.textContent=(symbol[s.element]||s.element)+' ('+s.grid.map(k=>['0','½','1'][k]).join(',')+')';return o;});
       const no=document.createElement('option');no.value='';no.textContent='点选格点';
       $(key).replaceChildren(no,...options);
     }
   }
   $('pair-start').value=pointA||'';$('pair-end').value=pointB||'';$('pair-end').disabled=!pointA;$('pair-clear').disabled=!pointA;
   const a=q.sites.find(s=>s.id===pointA)||null,b=q.sites.find(s=>s.id===pointB)||null;
   const m=a&&b?C.centerPair(q,a.id,b.id):null;
   note('studio-reading',m?.ok?'A–B 球心距 '+fixed(m.distanceNm)+' nm':a?'已定 A · 点选终点 B':'点选起点 A，再点终点 B');
   note('studio-supplement',pairMessage||(m?.ok?'d/a = '+m.ratio+(scene?' · 刻线 0.05 nm':'')+' · 尺线不是化学键':a?'只选当前晶胞内另一个粒子':'可点模型，也可按格点坐标选择'));
   return Object.freeze({mode:'pair',a,b,measurement:m?.ok?m:null});
 }
 const clear=()=>{current='whole';fullCell=false;last='';view=null;};
 function setMode(m){
   current=m;fullCell=m==='whole';
   last='';changed(true);
 }
 function restore(){clear();pointA=pointB=null;pairMessage='';axis='x';depth=50;keep='low';preferredSite='';last='';}
 function retainCoordinationCenter(next){
   if(current!=='coord')return;
   const previous=view?.center?.primarySiteId;
   // Site IDs are the physical half-grid tuple, not a species label. Keep
   // the inspected location when occupied, otherwise choose a real corner.
   preferredSite=next.sites.some(s=>s.id===previous)?previous:next.samples.corner;
   last='';
 }
 function chooseSite(id){
   if(current!=='coord'||!state().solution.sites.some(s=>s.id===id))return;
   preferredSite=id;last='';changed(false);
 }
 for(const m of ['whole','slice','coord','pair'])$('studio-'+m).onclick=()=>setMode(m);
 $('studio-block').onclick=()=>block();
 $('studio-home').onclick=()=>home();
 $('studio-ledger').onclick=()=>{showReadings(db.dataset.crystalReadings!=='open');update();};
 $('slice-axis').onchange=e=>{axis=e.target.value;last='';changed(false);};
 function changeDepth(raw,source){
   const t=String(raw).trim(), input=$('slice-depth-num');
   const valid=/^(?:\d{1,3}(?:\.(?:0+|50*))?|\.50*)$/.test(t)&&Number(t)<=100;
   if(!valid){if(source==='number')input.setAttribute('aria-invalid','true');return;}
   input.removeAttribute('aria-invalid');
   const n=Number(t);
   depth=n;last='';changed(false,source);
 }
 $('slice-depth').oninput=e=>changeDepth(e.target.value,'range');
 $('slice-depth-num').oninput=e=>changeDepth(e.target.value,'number');
 $('slice-depth-num').onchange=e=>{
   changeDepth(e.target.value,'number');
   e.target.value=String(depth);
   e.target.removeAttribute('aria-invalid');
 };
 $('slice-side').onclick=()=>{keep=keep==='low'?'high':'low';last='';changed(false);};
 $('coord-site').onchange=e=>chooseSite(e.target.value);
 showReadings(false);
 db.dataset.crystalStudio='ready';
 $('crystal-studio').hidden=$('studio-ribbon').hidden=false;
 function note(id,value){const node=$(id);if(node.textContent!==value)node.textContent=value;}
 function options(candidate,selected){
   const key=candidate.structure;
   if(optionsKey!==key){
     optionsKey=key;
     const counter={};
     $('coord-site').replaceChildren(...candidate.sites.map(s=>{
       const type=s.element+' / '+s.kind, count=counter[type]=(counter[type]||0)+1;
       const o=document.createElement('option');o.value=s.id;
       o.textContent=(symbol[s.element]||s.element)+' · '+place[s.kind]+(s.kind==='body'?'':' '+count);
       return o;
     }));
   }
   $('coord-site').value=selected;
 }
 const formatCounts=q=>q.structure==='nacl'?'Na⁺ '+q.totals.Na+' · Cl⁻ '+q.totals.Cl:'X '+q.totals.X;
 function update(source,force=false){
   const {solution:q,neighbor,mode,phase,scene}=state();
   const lessonNeighbor=current==='whole'&&neighbor==='block'&&phase<5&&db.dataset.crystalReadings==='open';
   const key=JSON.stringify([current,pointA,pointB,pairMessage,q.structure,q.aExact,neighbor,mode,phase,lessonNeighbor,preferredSite,axis,depth,keep,!!scene]);
   if (key===last&&!force)return view;
   last=key;view=null;
   db.dataset.crystalInspection=current;
   for(const m of ['whole','slice','coord','pair'])$('studio-'+m).setAttribute('aria-pressed',String(m===current));
   $('studio-block').setAttribute('aria-pressed',String(neighbor==='block'));
   $('studio-home').hidden=!scene;
   $('studio-slice-controls').hidden=current!=='slice';$('studio-coord-controls').hidden=current!=='coord';
   $('studio-pair-controls').hidden=current!=='pair';
   const layout=neighbor==='block'?'block':'single';
   if(current==='pair'){view=pairValues(q,scene);}
   else if(current!=='whole'){
     const selected=q.sites.find(s=>s.id===preferredSite)??q.sites.find(s=>s.kind==='body')??q.sites.find(s=>s.kind==='corner');
     options(q,selected?.id);
     const out=C.inspect(q,{axis,offset:depth/100,keep,siteId:selected?.id,layout});
     if(out?.ok){
       if(current==='slice'){
         if(source!=='range')$('slice-depth').value=String(depth);
         if(source!=='number')$('slice-depth-num').value=String(depth);
         $('slice-axis').value=axis;
         note('slice-side',keep==='low'?'保留低侧':'保留高侧');
         const centers=out.points.filter(p=>p.cut==='on-plane'&&p.primary);
         note('studio-reading',axis.toUpperCase()+' 截面 '+fixed(out.slice.offsetNm)+' nm · 本格球心 '+centers.length);
         note('studio-supplement','距选中晶胞负轴面 '+depth+'% · 只数本格落在截面的球心，不数被截到的球壳');
         view=Object.freeze({mode:current,axis,axisIndex:out.slice.axisIndex,offset:depth/100,plane:out.slice.plane,keep,
           countedCenterIds:Object.freeze(centers.map(p=>p.id))});
       }else if(out.coordination?.ok){
         const cn=out.coordination;
         const center={...cn.center,primarySiteId:selected.id};
         const nearest=cn.nearest.map(p=>({...p,primarySiteId:q.sites.find(s=>s.position.every((v,i)=>v===p.position[i]))?.id}));
         const across=nearest.filter(s=>s.position.some(v=>v<-.5||v>.5)).length;
         note('studio-reading',symbol[selected.element]+' · '+cn.count+' 个最近邻 · '+fixed(cn.distanceNm)+' nm');
         const nearestIons=q.structure==='nacl'?Object.keys(cn.elementCounts).map(el=>symbol[el]??el).join('、'):'';
         note('studio-supplement',(across?across+' 个在选中晶胞之外 · ':'')+
           (nearestIons?'最近邻：'+nearestIons+' · ':'')+'d/a = '+cn.distanceOverAExact+' · 连线只标最近邻距离');
         view=Object.freeze({mode:current,center,nearest});
       }
     }
   }else{
     const blockReadout='2 × 2 × 2'+(lessonNeighbor?'':' · 本晶胞 '+formatCounts(q));
     note('studio-reading',neighbor==='block'?blockReadout:q.model.symbol+' · a '+fixed(q.a)+' nm');
     note('studio-supplement',neighbor==='block'?'只计亮框内的选中晶胞':'');
   }
   // Keep the same staged cue if the teacher briefly switches from a
   // shared site to the surrounding cells; never reveal the answer for them.
   if(current==='whole'&&(mode==='share'||lessonNeighbor)){
      const item=q.ledger[phase-1];
      if(item?.count)note('studio-reading',item.label+' · 每处 '+item.fraction.text);
   }
   if(current!=='whole'&&!view){
     note('studio-reading','当前观测参数未就绪');note('studio-supplement','');
   }
   return view;
 }
 function svgNode(name,attributes={},string){
   const n=document.createElementNS('http://www.w3.org/2000/svg',name);
   for(const [k,v] of Object.entries(attributes))n.setAttribute(k,String(v));
   if(string)n.textContent=string;return n;
 }
 function fallback(svg,q,layout,display={}){
   if(!view)return;
   const size=Number.isFinite(display.ballScale)?Math.max(.7,Math.min(1.3,display.ballScale)):1;
   const safe=(value,base)=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value)?value:base;
   const colors={Cl:safe(display.colorCl,ink.Cl),Na:safe(display.colorNa,ink.Na),X:ink.X};
   const dk=JSON.stringify([view,q.structure,q.aExact,layout,size,colors]);if(drawKey===dk)return;drawKey=dk;
   const labels=[],back=svgNode('rect',{x:0,y:0,width:360,height:300,fill:'#eef6f6'}), pieces=[back];
   function dot(x,y,el,r=12){
     return svgNode('circle',{cx:x,cy:y,r,fill:colors[el]||ink.X,stroke:'#385d64','stroke-width':1.2});
   }
   if(view.mode==='pair'){
     // One orthographic camera for every lattice and both selected sites.
     // Avoid the nearly coincident 3×3×3 half-grid centers in the old oblique view.
     const yaw=28.5*Math.PI/180,pitch=12.5*Math.PI/180,
       sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),
       right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp],towards=[sy*cp,sp,cy*cp],
       dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],scale=176;
     const project=p=>[180+scale*dot3(p,right),145-scale*dot3(p,up)];
     const line=(s,t,co,stroke,dash)=>{const a=project(s),b=project(t);const ln=svgNode('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:co,'stroke-width':stroke,'pointer-events':'none'});if(dash)ln.setAttribute('stroke-dasharray',dash);return ln;};
     for(let i=0;i<3;i++)for(const a of[-.5,.5])for(const b of[-.5,.5]){const p=[0,0,0];p[i]=-.5;p[(i+1)%3]=a;p[(i+2)%3]=b;const r=p.slice();r[i]=.5;pieces.push(line(p,r,'#93aeab',1.5));}
     const sorted=q.sites.slice().sort((a,b)=>dot3(a.position,towards)-dot3(b.position,towards));
     for(const s of sorted){const [x,y]=project(s.position),point=dot(x,y,s.element,((s.id===view.a?.id||s.id===view.b?.id)?7.7:4.8)*size);
       point.setAttribute('data-crystal-pair-site',s.id);point.style.cursor='pointer';pieces.push(point);}
     if(view.a&&view.b)pieces.push(line(view.a.position,view.b.position,'#835a32',2,'5 4'));
     for(const [s,tag,col]of[[view.a,'A','#08685e'],[view.b,'B','#9c4e25']])if(s){const[x,y]=project(s.position);
       pieces.push(svgNode('circle',{cx:x,cy:y,r:10*size,fill:'none',stroke:col,'stroke-width':2.3,'pointer-events':'none'}),svgNode('text',{x:x+13,y:y-9,fill:col,'font-size':14,'pointer-events':'none'},tag));}
     labels.push('二维投影 · 读数取三维球心距');
   }else
if(view.mode==='slice'){
     const a=view.axisIndex,u=(a+1)%3,v=(a+2)%3;
     const lx=p=>180+p[u]*224,ly=p=>150-p[v]*224;
     pieces.push(svgNode('rect',{x:68,y:38,width:224,height:224,fill:'#fbfdff',stroke:'#705aa5','stroke-width':2}));
     // Only the reference cell is plotted in the 2D fallback. Non-central
     // cross-sections of a sphere still appear, but don't add to its center count.
     for(const s of q.sites){
       const r=({Cl:.154,Na:.104,X:.135})[s.element]*size,delta=s.position[a]-view.plane;
       if(Math.abs(delta)<r){
          const rr=Math.sqrt(r*r-delta*delta)*224;
          const point=dot(lx(s.position),ly(s.position),s.element,rr);
          if(Math.abs(delta)>1e-12)point.setAttribute('fill-opacity','.44');
          pieces.push(point);
       }
     }
     const axes=['X','Y','Z'];
     labels.push(view.axis.toUpperCase()+' 截面 · '+axes[u]+' / '+axes[v]+' · 选中晶胞');
   }else{
     const unit=90;
     const proj=p=>[180+((p[0]-view.center.position[0])*.86-(p[2]-view.center.position[2])*.54)*unit,
                     150+(-(p[1]-view.center.position[1])*.97+(p[2]-view.center.position[2])*.36+(p[0]-view.center.position[0])*.14)*unit];
     const origin=proj(view.center.position);
     for(const s of view.nearest){const p=proj(s.position);pieces.push(svgNode('line',{x1:origin[0],y1:origin[1],x2:p[0],y2:p[1],stroke:'#42667a','stroke-width':2}));}
     for(const s of [view.center,...view.nearest]){const p=proj(s.position);pieces.push(dot(...p,s.element,(s===view.center?16:12)*size));}
     labels.push('二维投影 · 点击控制区可改中心');
   }
   pieces.push(svgNode('text',{x:180,y:287,'text-anchor':'middle','font-size':13,fill:'#315760'},labels[0]));
   svg.replaceChildren(...pieces);
 }
 return Object.freeze({setGripDepth:v=>{if(current==='slice')changeDepth(v,'grip');},chooseSite,choosePair,retainCoordinationCenter,setMode,clear,restore,update,fallback,mode:()=>current,model:()=>view,full:()=>fullCell});
}
root.CrystalInspectUI=Object.freeze({create});
})(globalThis);
