/* DOM adapter for locked-point observations in the existing acetate experiment.
 * No pH solver, recipe, timers or production-side state. All observations are
 * explicit snapshots from the experiment controller. */
(function(root,factory){
  const node=typeof module==='object'&&module.exports;
  const core=()=>{
    if(root.AcetateFreeCore)return root.AcetateFreeCore;
    if(node)for(const file of ['./acetate-free-core.js']){
      try{return require(file);}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
    }
    return null;
  };
  const api=factory(node?require('./acetate-material.svg.js'):root.AcetateMaterialEvidence,core);
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.AcetateFreeEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(M,getCore){
  'use strict';
  const fields=['acidV','acidC','saltV','saltC','waterV'];
  const stockFields=fields.slice(0,-1);
  const labels={acidV:'乙酸体积',acidC:'乙酸浓度',saltV:'乙酸钠体积',saltC:'乙酸钠浓度',waterV:'水量'};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nf=Number.isFinite;
  const moduleID=new WeakMap();
  let seq=0;

  function decimal(x){
    if((typeof x!=='string'&&typeof x!=='number')||typeof x==='number'&&!nf(x))return null;
    const s=String(x).trim();
    if(s.length>100)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,3}))?$/i.exec(s);
    if(!m)return null;
    const [a,b='']=m[2].split('.'),p=Number(m[3]||0)-b.length;
    if(Math.abs(p)>100)return null;
    let n=BigInt((a||'0')+b)*(m[1]==='-'?-1n:1n),d=1n;
    if(p<0)d=10n**BigInt(-p);else n*=10n**BigInt(p);
    return {n,d};
  }
  function cmp(a,b){return a.n*b.d-b.n*a.d;}
  const eq=(a,b)=>a&&b&&cmp(a,b)===0n;
  const mul=(a,b)=>a&&b?{n:a.n*b.n,d:a.d*b.d}:null;
  const sub=(a,b)=>({n:a.n*b.d-b.n*a.d,d:a.d*b.d});
  const add=(a,b)=>({n:a.n*b.d+b.n*a.d,d:a.d*b.d});
  const val=a=>Number(a.n)/Number(a.d);
  const DEC80=decimal(80);
  function normalize(src,params){
    const q=src?.solution??src?.result??src?.reading??src?.r??src;
    const x=src?.params??src?.q??params??q?.params;
    const ex=q?.paramsExact??src?.paramsExact??null;
    const read=M?.read(q)??null;
    let parsed=null, parsedDef=false;
    if(ex||x){
      parsed=Object.fromEntries(fields.map(k=>[k,decimal(ex?.[k]??x?.[k])]));
      parsedDef=fields.every(k=>parsed[k]&&parsed[k].n>=0n);
    }
    let consistent=!!read&&parsedDef;
    if(consistent){
      const close=(a,b)=>Math.abs(a-b)<=Math.max(Number.MIN_VALUE*16,Math.max(Math.abs(a),Math.abs(b))*2e-11);
      const acid=DecimalAsMol(mul(parsed.acidV,parsed.acidC)),salt=DecimalAsMol(mul(parsed.saltV,parsed.saltC));
      consistent=close(acid,read.acidInputMol)&&close(salt,read.saltInputMol)&&
        close(val(add(add(parsed.acidV,parsed.saltV),parsed.waterV)),read.volumeMl);
    }
    const empty=(q?.reason==='empty'||q?.status==='empty'||q?.hasLiquid===false)&&q?.reason!=='invalid';
    return {q,read,parsed,consistent,empty};
  }
  const DecimalAsMol=x=>val(x)/1000;

  function neutralText(record){
    const r=record.read,q=record.q;
    if(!r)return '';
    const state=q?.neutrality??q?.neutralityStatus??q?.acidBase??q?.acidBaseStatus??q?.pHState??q?.side??q?.phClass;
    const pure=r.conc.total===0;
    if(pure)return '纯水模型 · 中性';
    if(state==='neutral')return '中性（模型）';
    if(state==='unresolved'||state==='near-neutral'||state==='precision-limit')return '接近中性，方向低于模型分辨率';
    const s=state==='acidic'||state==='acid'||q?.neutralitySign<0?'酸性':
      state==='basic'||state==='alkaline'||state==='base'||q?.neutralitySign>0?'碱性':r.pH<7?'酸性':r.pH>7?'碱性':null;
    if(s&&r.pH.toFixed(2)==='7.00')return '接近中性，仍在'+s+'一侧';
    if(s)return s;
    return '接近中性，方向低于模型分辨率';
  }

  function compare(before,after){
    if(!before.read||!after.read)return {kind:'not-readable',sameInputs:false,waterOnly:false,stockChanged:null,deltaPH:null,water:null};
    let kind='unverified',sameInputs=false,waterOnly=false,stockChanged=null,change=[],water=null;
    if(before.consistent&&after.consistent){
      change=fields.filter(k=>!eq(before.parsed[k],after.parsed[k]));
      sameInputs=change.length===0;
      stockChanged=change.some(k=>stockFields.includes(k));
      water=sub(after.parsed.waterV,before.parsed.waterV);
      kind=stockChanged?'different-stock':sameInputs?'same':water.n>0n?'dilution':'less-water';
      waterOnly=kind==='dilution';
    }
    let deltaPH=after.read.pH-before.read.pH,trend=null,resolution=null;
    const C=getCore();
    const q=C?.compare&&before.q.paramsExact&&after.q.paramsExact?C.compare(before.q,after.q):null;
    if(q&&q.ok!==false&&q.kind!=='no-reading'&&('pHDelta' in q)){
      deltaPH=nf(q.pHDelta)?q.pHDelta:null;
      trend=q.pHTrend??null;
      resolution=q.pHDeltaResolution??null;
    }
    return {kind,sameInputs,waterOnly,stockChanged,change,deltaPH,trend,resolution,water};
  }
  const observation=(d,x,y)=>{
    if(!nf(d.deltaPH)){
      if(d.kind==='not-readable')return 'ND';
      const arrow=['up','increase','increasing','rises','higher',1].includes(d.trend)?'略升；':
        ['down','decrease','decreasing','falls','lower',-1].includes(d.trend)?'略降；':'';
      return arrow+'低于当前模型显示分辨率';
    }
    if(d.deltaPH!==0)return M.signed(d.deltaPH);
    if(d.resolution==='exact-zero'||d.sameInputs||x.read?.conc.total===0&&y.read?.conc.total===0)return '0（同一模型平衡读数）';
    return '低于当前模型显示分辨率';
  };

  function model({solution,baseline,params,baselineParams,showClassroom=false,classroom=null}={}){
    const now=normalize(solution,params),seed=baseline?normalize(baseline,baselineParams):null;
    const d=seed?compare(seed,now):null;
    let chart=null;
    if(seed?.read&&now.read){
      chart=M.model({before:seed.q,after:now.q});
      if(chart.ok) {
        chart.sameStock=d.stockChanged===false;
        chart.waterOnly=d.waterOnly;
        // Don't replace a nonzero delta by the separately rounded pH labels.
        // For Float-identical, different cases avoid the 0 footer on an unknown small change.
        chart.deltaPH=d.deltaPH;
        if(d.deltaPH===0&&d.resolution!=='exact-zero'&&!d.sameInputs&&!(seed.read.conc.total===0&&now.read.conc.total===0))chart.deltaPH=null;
      }
    }
    return {now,seed,d,chart,showClassroom,classroom};
  }

  function info(d,x,y){
    if(!d)return y?.read?'锁定起点，再改一个变量。':'先取得有效的液体读数，再锁定起点。';
    if(d.kind==='not-readable')return '两轮都要有液体，才可比较 pH。';
    if(d.kind==='dilution')return '只增加加水量（＋'+M.num(val(d.water))+' mL）。输入的乙酸和乙酸钠未变。';
    if(d.kind==='same')return '当前参数与锁定起点一致。';
    if(d.kind==='less-water')return '回看设定水量更少的状态，不是在倒掉现有液体。';
    if(d.kind==='different-stock')return '改变了 '+d.change.map(k=>labels[k]).join('、')+'。不是只加水，不能把 ΔpH 归因于稀释。';
    return '只有模型读数，没核到两组输入；不能归因于只加水。';
  }
  const ph=(x)=>{
    if(!x.read)return 'ND';
    const n=M.num(x.read.pH,7);
    if(n==='7'&&x.read.conc.total>0){
      const label=neutralText(x);
      if(label.includes('酸性'))return '略低于 7';
      if(label.includes('碱性'))return '略高于 7';
    }
    return n;
  };
  const concentration=(x)=>x.read?M.num(x.read.conc.total)+' mol/L':'ND';
  const amount=(x)=>x.read?M.num(x.read.amount.total)+' mmol':'ND';
  const ratio=(x)=>x.read?x.read.fracA===null?'不适用（无乙酸系）':M.num(x.read.fracA*100)+'%':'ND';
  function readCard(m,title){
    const detail=(n,v)=>'<dt style="color:#456671">'+esc(n)+'</dt><dd style="margin:0;min-width:0;overflow-wrap:anywhere;font-weight:700">'+esc(v)+'</dd>';
    return '<div style="min-width:0;padding:.58em .62em;background:#f3faf9;border:1px solid #c0dada;border-radius:.66em" data-acetate-role="'+title+'">'+
      '<b>'+title+'</b><br><strong style="font-variant-numeric:tabular-nums">pH '+esc(ph(m))+'</strong>'+
      '<small style="display:block;color:#37606a">'+esc(m.read?neutralText(m):m.empty?'空杯无 pH 读数':'没有有效读数')+'</small>'+
      '<dl style="margin:.45em 0 0;display:grid;gap:.08em">'+detail('每杯乙酸系',amount(m))+detail('乙酸系总浓度',concentration(m))+
      detail('乙酸根份额',ratio(m))+'</dl></div>';
  }

  function sameInitial(x,y){
    if(!x.consistent||!y.consistent)return false;
    const sx=add(add(x.parsed.acidV,x.parsed.saltV),x.parsed.waterV),sy=add(add(y.parsed.acidV,y.parsed.saltV),y.parsed.waterV);
    const total=x=>add(mul(x.parsed.acidV,x.parsed.acidC),mul(x.parsed.saltV,x.parsed.saltC));
    const acid=x=>mul(x.parsed.acidV,x.parsed.acidC),salt=x=>mul(x.parsed.saltV,x.parsed.saltC);
    return eq(sx,sy)&&eq(total(x),total(y))&&acid(x).n>0n&&salt(x).n===0n&&acid(y).n>0n&&eq(acid(y),salt(y));
  }
  function classroomModel(classroom){
    const obj=classroom??{}, w=obj.weak??{},b=obj.buffer??{};
    const stage=obj.phase??obj.status??'idle';
    const group=g=>{const before=normalize(g.before,g.beforeParams),after=normalize(g.after,g.afterParams);return {before,after,d:compare(before,after)};};
    const weak=group(w),buffer=group(b);
    const supplied=!!w.before&&!!b.before&&!!w.after&&!!b.after;
    const base=sameInitial(weak.before,buffer.before);
    const dw=weak.d.water,db=buffer.d.water;
    if(!supplied)return {kind:'awaiting',stage};
    if(!base||!dw||!db||weak.d.stockChanged!==false||buffer.d.stockChanged!==false||!eq(dw,db)||
      dw.n<0n||cmp(dw,DEC80)>0n)return {kind:'not-comparable',stage};
    if(eq(dw,DEC80)&&weak.d.waterOnly&&buffer.d.waterOnly){
      const x=weak.d.deltaPH,y=buffer.d.deltaPH;
      return {kind:'ready',stage,weak,buffer,wider:!nf(x)||!nf(y)?'unresolved':Math.abs(x)===Math.abs(y)?null:Math.abs(x)>Math.abs(y)?'weak':'buffer'};
    }
    return {kind:'partial',stage,waterMl:val(dw)};
  }

  function classroomMarkup(obj){
    const q=classroomModel(obj);
    const wrapper=s=>'<div data-acetate-classroom="'+q.kind+'" style="margin-top:.55em;padding:.65em;background:#f5faf8;border:1px solid #c2dbd8;border-radius:.65em">'+s+'</div>';
    if(q.kind==='awaiting')return wrapper('<strong>同加 80 mL 水</strong><p>先预测，再读两杯完整的模型记录。</p>');
    if(q.kind==='not-comparable')return wrapper('<strong>这两杯暂不能对比</strong><p>需要同初始体积、同乙酸系总量、相同加水量；两杯各自只改水。</p>');
    if(q.kind==='partial')return wrapper('<strong>'+(q.stage==='paused'?'已暂停':'尚未到 80 mL')+'</strong><p>两杯当前各加 '+esc(M.num(q.waterMl))+' mL。到 80 mL 再核对，不显示未来读数。</p>');
    const row=(label,x)=>'<div style="margin:.28em 0;overflow-wrap:anywhere">'+label+'：pH '+esc(ph(x.before))+' → '+esc(ph(x.after))+
      '（ΔpH '+esc(observation(x.d,x.before,x.after))+'）</div>';
    const conclusion=q.wider==='weak'?'这次仅乙酸杯的 pH 变化更大。缓冲杯仍有微变。':q.wider==='buffer'?'这次缓冲杯的 pH 变化更大；此结论只适用于这两份记录。':q.wider==='unresolved'?'有一组变化太小，模型未能量化两组差值。':'本次两组的 ΔpH 大小在模型显示上相同。';
    return wrapper('<strong>同加 80 mL 水 · 同样起点浓度与总体积</strong>'+row('仅乙酸',q.weak)+row('等量缓冲液',q.buffer)+
      '<p style="margin:.45em 0 0">'+conclusion+' 这是稀释对照，不是酸或碱冲击的容量试验。</p>');
  }

  function render(host,args={}){
    if(!host||!M)return false;
    const m=model(args??{}), {now,seed,d,chart}=m;
    if(!moduleID.has(host))moduleID.set(host,'acetate-free-'+ ++seq);
    const p='<p data-acetate-comparison="'+(d?.kind??'unlocked')+'" style="margin:.45em 0;color:#365965">'+esc(info(d,seed,now))+'</p>';
    const rows='<div style="display:grid;grid-template-columns:'+ (seed?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)')+';gap:.55em">'+
      (seed?readCard(seed,'锁定起点'):'')+readCard(now,'当前读数')+'</div>';
    const delta=d?'<p data-acetate-delta style="margin:.48em 0;font-weight:750;overflow-wrap:anywhere">ΔpH '+esc(observation(d,seed,now))+'</p>':'';
    const svg=chart?.ok?M.asSvg(chart,{prefix:moduleID.get(host),hideConclusion:true}).replace('<svg ','<svg style="display:block;width:100%;height:auto;max-width:580px" '):'';
    const html='<section aria-label="现有酸碱平衡读数对照" style="color:#214752;line-height:1.45;min-width:0">'+rows+p+delta+svg+
      (m.showClassroom?classroomMarkup(m.classroom):'')+'</section>';
    if(host.innerHTML!==html)host.innerHTML=html;
    return true;
  }
  function renderClassroom(host,args){
    if(!host||!M)return false;
    const html=classroomMarkup(args);
    if(host.innerHTML!==html)host.innerHTML=html;
    return true;
  }
  return Object.freeze({normalize,neutralText,compare,model,classroomModel,classroomMarkup,render,renderClassroom});
});
