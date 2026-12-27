/* Real controls for the existing original guided salt macro lesson. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceSaltPorcelainUI=a;})(globalThis,function(){'use strict';
const F=Object.freeze;
function create({document:d,root,client,core,returnFocus}={}){
 if(!d||!root||!client?.read||!client?.snapshot||!client?.action||!client?.interrupt||!core?.defaults||typeof returnFocus!=='function')return null;
 const n=(tag,id,text)=>{const x=d.createElement(tag);if(id)x.id=id;if(text!==undefined)x.textContent=text;return x;};
 const panel=n('section','left-salt-panel');panel.className='left-porcelain-panel left-salt-panel';panel.hidden=true;panel.setAttribute('aria-label','盐水配制虚拟模型');
 let epoch=null,last=null,phase=null,detail=false,dead=false,resetPending=null,notice='',noticeKey=null;const fields={};
 const active=()=>{const s=client.snapshot();return !dead&&s.phase==='active'&&s.slot==='salt'&&s.epoch===epoch;};
 const text=(o,s)=>{if(o.textContent!==s)o.textContent=s;};
 // Same original lesson rounding for the quantities shown here, including
 // nonzero below printed resolution and undefined empty-cup fraction.
 function printed(value,percent=false){if(!Number.isFinite(value))return '—';const ticks=value*(percent?10000:100),half=Math.round(ticks*2)/2,exact=Math.abs(ticks-half)<1e-8?half:ticks,rounded=Math.round(exact);if(!percent&&value>0&&rounded===0)return '＜0.01 g';return (rounded/100).toFixed(exact%10===0?1:2)+(percent?'%':' g');}
 const g=x=>printed(x),pct=x=>printed(x,true);
 const head=n('div');head.className='left-salt-row';const title=n('strong',null,'盐水配制'),status=n('small','left-salt-status','等待当前模型画面');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 // Initial masses are on a tenth-gram grid; equal division and the original
 // quarter-gram withdrawals put the displayed B remainder on a 0.05 g grid.
 // Normalise only that mathematically exact grid within the floating-point
 // roundoff budget, never a display-sized tolerance or the stored state.
 function remainingLabel(r){const v=r.maxB;if(!(v>0))return 0;
  const n=Math.round(v*20)/20,err=512*Number.EPSILON*Math.max(1,r.state?.stock?.mass??v);
  return n>0&&Math.abs(v-n)<=err?n:v;}
 function clearNotice(){if(noticeKey)fields[noticeKey]?.removeAttribute('aria-invalid');notice='';noticeKey=null;}
 function action(req){if(!active())return null;const r=client.read();if(!r||r.busy)return null;
  // Explicitly entering the entire currently shown remainder uses the
  // exact current authorised B mass; the model's existing rule is unchanged.
  if(req.kind==='decant'&&req.amount===remainingLabel(r))req={...req,amount:r.maxB};
  const q=client.action('salt',r,req);clearNotice();
  if(q?.ok){last=null;if(req.kind==='reset'||req.kind==='compare-reset')resetPending=req.kind;text(status,'等待模型画面');}
  else {notice='当前操作未应用';if(q?.code==='invalid'){
    if(req.kind==='draft'){noticeKey=req.key;notice='请输入 0–'+core.limits[req.key+'Max']+' g，步长 0.1 g';}
    else if(req.kind==='decant'){noticeKey='amount-b';notice='按 0.25 g 倍数或当前剩余全部倒出';}
    else if(req.kind==='water'){noticeKey='amount-a';notice='请输入合法 0.5 g 加水档位';}
   }if(noticeKey)fields[noticeKey]?.setAttribute('aria-invalid','true');text(status,notice);}return q;}
 function button(id,label,fn){const x=n('button','left-salt-'+id,label);x.type='button';x.addEventListener('click',()=>{if(active()&&!x.disabled)fn();});return x;}
 const ret=button('exit','回原台',()=>{client.interrupt('return-salt');returnFocus();});
 const near=button('near','双表近读',()=>{if(!active())return;const previous=detail;
   // Expose the actual small return control before resolving the near
   // projection, and restore ordinary layout if the model rejects the view.
   if(previous){const r=client.action('salt',null,{kind:'whole'});if(r?.ok){detail=false;panel.removeAttribute('data-near');last=null;}returnFocus();return;}
   detail=true;panel.setAttribute('data-near','true');const r=action({kind:'near'});if(!r?.ok){detail=false;panel.removeAttribute('data-near');}returnFocus();});
 head.append(title,near,ret);
 const values=n('output','left-salt-reading','—');values.setAttribute('aria-live','polite');
 const weigh=n('div');weigh.className='left-salt-row';const compare=n('div');compare.className='left-salt-row';const prepare=n('div');prepare.className='left-salt-row';const bottom=n('div');bottom.className='left-salt-row';
 function field(k,label,min,max,step,start){const x=n('input','left-salt-'+k);x.type='number';x.inputMode='decimal';x.min=String(min);x.max=String(max);x.step=String(step);x.value=String(start);x.setAttribute('aria-label',label);fields[k]=x;x.addEventListener('input',()=>{if(noticeKey===k)clearNotice();});return x;}
 const salt=field('salt','称盐质量（g）',0,20,.1,10),water=field('water','称水质量（g）',0,180,.1,90);
 const weighSalt=button('weigh-salt','称盐',()=>action({kind:'draft',key:'salt',value:salt.valueAsNumber})),weighWater=button('weigh-water','称水',()=>action({kind:'draft',key:'water',value:water.valueAsNumber}));
 weigh.append(salt,weighSalt,water,weighWater);
 const mix=button('mix','混合搅匀',()=>action({kind:'mix'})),split=button('split','等质量分杯',()=>action({kind:'split'}));prepare.append(mix,split);
 const amountA=field('amount-a','A 杯加水质量（g）',.5,90,.5,25),amountB=field('amount-b','B 杯倒出质量（g）',.25,100,.25,25);
 const add=button('add','A 加水',()=>action({kind:'water',amount:amountA.valueAsNumber})),decant=button('decant','B 倒出',()=>action({kind:'decant',amount:amountB.valueAsNumber}));compare.append(amountA,add,amountB,decant);
 const restore=button('compare-reset','恢复等分',()=>action({kind:'compare-reset'})),reset=button('reset','重做',()=>action({kind:'reset'}));bottom.append(restore,reset,status);
 panel.append(head,values,weigh,prepare,compare,bottom);root.append(panel);
 function setMode(p){phase=p;weigh.hidden=p!=='weigh';compare.hidden=p!=='compare';prepare.hidden=p==='compare';mix.hidden=p!=='weigh';split.hidden=p!=='prepared';restore.hidden=p!=='compare';}
 function print(s){if(s.phase==='weigh')return '盐 '+g(s.draft.salt)+' · 水 '+g(s.draft.water);if(s.phase==='prepared')return g(s.stock.mass)+' · '+pct(s.stock.fraction);return 'A '+g(s.a.mass)+' / '+pct(s.a.fraction)+'（盐 '+g(s.a.salt)+'，水 '+g(s.a.water)+'）\nB '+g(s.b.mass)+' / '+pct(s.b.fraction)+'（盐 '+g(s.b.salt)+'，水 '+g(s.b.water)+'）';}
 function paint(r){const s=client.snapshot();if(dead||s.phase!=='active'||s.slot!=='salt'){park();return;}if(epoch!==s.epoch){epoch=s.epoch;last=null;phase=null;detail=false;resetPending=null;clearNotice();panel.removeAttribute('data-near');salt.value=String(core.defaults.salt);water.value=String(core.defaults.water);amountA.value=amountB.value='25';}
  panel.hidden=false;const valid=r?.virtualModel===true&&r.measurement===false&&r.state&&Array.isArray(r.lcd)&&r.lcd.length===2;last=valid?r:null;
  const ready=!!last&&!r.busy&&!r.near;
  if(valid){detail=r.near;panel.toggleAttribute('data-near',detail);if(phase!==r.state.phase){setMode(r.state.phase);if(phase==='weigh'){salt.value=String(r.state.draft.salt);water.value=String(r.state.draft.water);}if(phase==='compare'){amountA.value=String(Math.min(25,r.maxA));amountB.value=String(Math.min(25,remainingLabel(r)));}}
    if(ready&&resetPending){if(resetPending==='reset'){salt.value=String(r.state.draft.salt);water.value=String(r.state.draft.water);amountA.value=amountB.value='25';}else{amountA.value=String(Math.min(25,r.maxA));amountB.value=String(Math.min(25,remainingLabel(r)));}resetPending=null;}
    if(!r.near&&r.busy){text(values,'—');text(status,({mix:'混合中',split:'分杯中',water:'加水中',decant:'倒出中'})[r.kind]??'操作中');}
    else {text(values,r.near?'双表原墨迹':print(r.state));text(status,notice||r.state.phase==='weigh'&&!core.prepare(r.state.draft.salt,r.state.draft.water)&&'模型配方：水>0、盐≤水/5'||'模型计算 · 非实测');status.title='课堂模型配方边界，不是饱和点；所有读数均为模型计算，液面仅定性示意。';}
    amountA.max=String(r.maxA);const b=remainingLabel(r);amountB.max=String(b);amountB.min=String(Math.min(.25,b));amountB.step=Number.isInteger(b*4)?'.25':'any';amountB.title='0.25 g 的倍数，或当前剩余全部';if(phase==='compare'){if(amountA.valueAsNumber>r.maxA)amountA.value=String(r.maxA);if(amountB.valueAsNumber>b)amountB.value=String(b);}
  }else {text(values,'—');text(status,'等待当前模型画面');}
  near.textContent=detail?'回全景':'双表近读';near.disabled=!detail&&!ready;weighSalt.disabled=weighWater.disabled=salt.disabled=water.disabled=!ready;
  mix.disabled=!ready||!core.prepare(r?.state?.draft.salt,r?.state?.draft.water);split.disabled=restore.disabled=reset.disabled=!ready;add.disabled=amountA.disabled=!ready||r.maxA<.5;decant.disabled=amountB.disabled=!ready||!(r.maxB>0);
 }
 function park(){epoch=null;last=null;detail=false;resetPending=null;clearNotice();panel.hidden=true;panel.removeAttribute('data-near');text(values,'—');}
 function key(e,k){if(!active()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return false;if(k==='escape'){e.preventDefault();if(detail)near.click();else ret.click();return true;}return false;}
 function dispose(){if(dead)return false;park();dead=true;panel.remove();return true;}
 setMode('weigh');return F({element:panel,paint,park,key,dispose,ownsTarget:t=>panel.contains(t)});
}
return F({create});});
