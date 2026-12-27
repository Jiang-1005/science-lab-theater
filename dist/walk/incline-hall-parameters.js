/* Original exact incline solver input/readout adapter: classroom prediction
 * before any release. No elapsed motion or observational records. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallParameters=api;})(globalThis,function(){
'use strict';
const F=Object.freeze,fields=F({angle:['倾角 θ · °','0.1'],mass:['质量 m · kg','0.1'],ms:['静摩擦 μₛ','0.01'],mk:['动摩擦 μₖ','0.01'],g:['重力 g · m/s²','0.1']});
const loads=F([F(['mass:1','空箱 1 kg','1']),F(['mass:2','加配重 2 kg（共）','2']),F(['mass:3','加配重 3 kg（共）','3'])]);
function create({d,core,parent,getQ,canEdit,request}={}){
 if(!d?.createElement||!core?.commit||!parent?.append||typeof getQ!=='function'||typeof canEdit!=='function'||typeof request!=='function')return null;
 const el=(tag,id,t)=>{const n=d.createElement(tag);if(id)n.id=id;if(t!=null)n.textContent=t;return n;},put=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
 const root=el('div','incline-hall-parameters');root.hidden=true;
 const form=el('form','incline-hall-form'),sel=el('select','incline-hall-field'),val=el('input','incline-hall-value'),apply=el('button','incline-hall-apply','应用');
 sel.setAttribute('aria-label','模型参数');val.type='text';val.setAttribute('inputmode','decimal');val.setAttribute('aria-label','精确参数值');apply.type='submit';form.noValidate=true;
 for(const [k,[name]] of Object.entries(fields)){const n=el('option',null,name);n.value=k;sel.append(n);if(k==='mass')for(const [id,label] of loads){const o=el('option',null,label);o.value=id;sel.append(o);}}sel.value='angle';
 const read=el('output','incline-hall-readings','—'),setup=el('output','incline-hall-setup','—'),msg=el('small','incline-hall-parameter-message','');msg.setAttribute('role','status');form.append(sel,val,apply);root.append(setup,form,read,msg);parent.append(root);
 let draft=false,requested=null,message='',displayed=null;
 const fmt=v=>Number.isFinite(v)?(v===0?'0':Math.abs(v)<.0005?v.toExponential(2):v.toFixed(3).replace(/\.?0+$/,'')):'—';
 function setupText(q){const p=q.paramsExact;return 'θ '+p.angle+'° · m '+p.mass+' kg · μₛ '+p.ms+' · μₖ '+p.mk+' · g '+p.g;}
 function readText(q,frame){return (frame&&frame.stage!=='ready'?'当前松手后模型 · ':'松手后模型预测 · ')+(q.slides?'下滑':'静止')+'｜G '+fmt(q.G)+' N · N支 '+fmt(q.N)+' N · G∥ '+fmt(q.par)+' N '+q.comparison+' fₛ,max '+fmt(q.fmax)+' N · f '+fmt(q.F)+' N · F合 '+fmt(q.net)+' N · a '+fmt(q.a)+' m/s²';}
 function current(frame){return !!frame&&displayed===frame&&!root.hidden&&getQ()===frame.solution&&setup.textContent===setupText(frame.solution)&&read.textContent===readText(frame.solution,frame);}
 const known=()=>Object.hasOwn(fields,sel.value),value=()=>getQ().paramsExact[sel.value];
 function updateInput(){if(!known())sel.value='angle';val.value=value();val.removeAttribute('aria-invalid');}
 updateInput();
 function edit(){if(!known()||!canEdit()||!draft||requested)return false;const q=getQ(),patch={[sel.value]:val.value},next=core.commit(q,patch);
   if(!next.ok){val.setAttribute('aria-invalid','true');message=next.message;return false;}
   val.removeAttribute('aria-invalid');if(Object.keys(q.paramsExact).every(k=>q.paramsExact[k]===next.solution.paramsExact[k])){draft=false;message='参数未变';updateInput();return true;}
   if(!request(next.solution)){message='未应用；请先看到板与木箱';return false;}
   requested=next.solution;message='等待新模型画面';return true;}
 sel.addEventListener('change',()=>{if(!requested){const load=loads.find(v=>v[0]===sel.value);if(load){sel.value='mass';draft=true;message='输入未应用';updateInput();val.value=load[2];}else{draft=false;message='';updateInput();}}});
 val.addEventListener('input',()=>{if(!requested){draft=true;message='输入未应用';val.removeAttribute('aria-invalid');}});
 form.addEventListener('submit',e=>{e.preventDefault();edit();});
 // The controlled DOM harness also dispatches click; prevent default so a
 // real browser cannot submit twice from the same click.
 apply.addEventListener('click',e=>{e.preventDefault();edit();});
 function sync(visible,observed,pending,frame=null){root.hidden=!visible;const q=getQ();
   if(requested&&!pending){const yes=q===requested;draft=!yes;message=yes?'参数已更新':'新画面未提交；保留上一组';requested=null;if(yes)updateInput();}
   if(!draft&&!requested&&val.value!==value())updateInput();
   displayed=visible&&observed&&!pending?frame:null;put(setup,setupText(q));put(read,observed?readText(q,frame):'— 未见当前板与木箱');
   sel.disabled=val.disabled=!visible||!!requested;apply.disabled=!visible||!observed||!draft||!!requested||!canEdit();put(msg,message);}
 function cancel(){if(requested){requested=null;draft=false;message='新画面未提交；保留上一组';updateInput();}}
 return F({root,sync,cancel,current,get draft(){return draft;},get requested(){return requested;}});
}
return F({create});
});
