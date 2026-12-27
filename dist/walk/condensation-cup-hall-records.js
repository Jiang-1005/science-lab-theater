/* In-session virtual model-comparison records. Not real measurements,
 * droplet count, speed, amount, or actual experiment observations. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCondensationCupHallRecords=api;})(globalThis,function(){
'use strict';
const MAX=6,labels={dry:'未达结露条件',droplets:'有外壁水珠',threshold:'刚到露点'},temp=n=>String(Number(n.toFixed(1)))+' °C';
const key=q=>[q.airC,q.rhPct,q.cups[0].wallC,q.cups[1].wallC].map(String).join('|');
function wallLabel(s,i){const q=s.q,k=i?'wallBC':'wallAC',n=q.cups[i].wallC;return s.references[k]===n&&Math.abs(n-Math.round(n*10)/10)>1e-9?'≈'+n.toFixed(2)+' °C':temp(n);}
function evidenceLabel(c,q){const tie=c.state!=='threshold'&&c.wallC.toFixed(2)===q.dewC.toFixed(2),mag=Math.abs(c.gapC),amount=(mag<.01?'<0.01':mag.toFixed(2))+' °C';return (tie?(c.state==='dry'?'略高于露点':'略低于露点'):labels[c.state])+(c.state==='threshold'?'':' · '+(c.state==='droplets'?'低 ':'高 ')+amount);}
function create(){let rows=Object.freeze([]);
 const reason=s=>!s?.q?.ok||!s.revealed?'先显示结果':rows.some(r=>r.key===key(s.q))?'当前模型条件已记录':rows.length>=MAX?'已记满 6 组':'记一组当前模型条件';
 function save(s,proof,seq){
  if(reason(s)!=='记一组当前模型条件'||!Number.isSafeInteger(seq)||seq<0||!proof?.a||!proof?.b)return false;
  const q=s.q;
  const hitOk=(h,c)=>h.id===c.id&&typeof h.name==='string'&&h.name.startsWith('condensation-cup-')&&Array.isArray(h.point)&&h.point.length===3&&h.point.every(Number.isFinite)&&(c.state!=='droplets'||h.wallDrop===true);
  if(!hitOk(proof.a,q.cups[0])||!hitOk(proof.b,q.cups[1]))return false;
  const evidence=Object.freeze([proof.a,proof.b].map(h=>Object.freeze({id:h.id,name:h.name,point:Object.freeze([...h.point]),wallDrop:h.wallDrop===true})));
  rows=Object.freeze([...rows,Object.freeze({number:rows.length+1,key:key(q),q,wallLabels:Object.freeze(q.cups.map((_,i)=>wallLabel(s,i))),resultLabels:Object.freeze(q.cups.map(c=>evidenceLabel(c,q))),evidence,frame:seq})]);return true;
 }
 function clear(){if(!rows.length)return false;rows=Object.freeze([]);return true;}
 return Object.freeze({reason,save,clear,get rows(){return rows;},get max(){return MAX;}});
}
function build({doc,panel,actions,store,save,clear,onReview}={}){
 if(!doc?.createElement||!panel?.append||!actions?.append||!store?.save||typeof save!=='function'||typeof clear!=='function')return null;
 function n(tag,id,text){const x=doc.createElement(tag);if(id)x.id=id;if(text!=null)x.textContent=text;return x;}
 const button=n('button','cold-hall-save-record','记一组');button.type='button';button.disabled=true;button.setAttribute('aria-label','记录一组当前可见的虚拟模型条件');actions.append(button);
 const details=n('details','cold-hall-records');details.hidden=true;details.className='cold-hall-records';const summary=n('summary',null,'记录0'),drawer=n('div');drawer.className='cold-record-drawer';
 const list=n('ol','cold-hall-record-list');list.setAttribute('aria-label','已保存的虚拟模型条件，不是真实测量记录');const heading=n('div',null,'模型记录 · 非实测');heading.className='cold-record-heading';
 const clearButton=n('button','cold-hall-clear-records','清空');clearButton.type='button';clearButton.setAttribute('aria-label','清空本次所有模型记录');clearButton.disabled=true;heading.append(clearButton);drawer.append(heading,list);details.append(summary,drawer);panel.append(details);
 let previous=null,shown=false;
 function redraw(){const a=store.rows;if(previous===a)return;previous=a;summary.textContent='记录'+a.length;summary.setAttribute('aria-label','模型记录 '+a.length+' / '+store.max+' 组');
  const nodes=a.map(r=>{const li=n('li'),line=n('div',null,'第 '+r.number+' 组 · 室温 '+temp(r.q.airC)+' · '+r.q.rhPct+'% · 露点 '+r.q.dewC.toFixed(2)+' °C');line.className='cold-record-ambient';li.append(line);
   for(const [i,c] of r.q.cups.entries()){const x=n('div',null,c.id+' '+r.wallLabels[i]+' · '+r.resultLabels[i]);x.setAttribute('data-state',c.state);x.className='cold-record-cup';li.append(x);}return li;});list.replaceChildren(...nodes);
 }
 details.addEventListener('toggle',()=>{redraw();if(!details.hidden)onReview?.();});
 button.addEventListener('click',()=>{if(!button.disabled&&shown&&!actions.hidden&&panel.querySelector('#cold-hall-onset')?.open!==true){save();redraw();}});clearButton.addEventListener('click',()=>{if(!clearButton.disabled&&shown&&!details.hidden&&details.open){clear();redraw();}});
 function paint({visible=false,revealed=false,ready=false,reason='先呈现双杯模型',clearReady=false}={}){shown=!!visible;button.disabled=!shown||!ready;button.title=reason;button.setAttribute('aria-label',reason+'；已记 '+store.rows.length+' 组');details.hidden=!shown||!revealed||store.rows.length===0;if(details.hidden)details.open=false;clearButton.disabled=!clearReady||!store.rows.length||!details.open;redraw();}
 paint();return Object.freeze({button,details,paint,dispose(){button.remove();details.remove();}});
}
return Object.freeze({create,build});
});
