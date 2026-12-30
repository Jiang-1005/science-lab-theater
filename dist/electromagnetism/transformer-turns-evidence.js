/* TransformerTurnsCore is the only reading/experiment source. Diagram depicts an ideal low-voltage AC model. */
(function(root,make){
  'use strict';
  const api=make();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TurnsRatioEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const W=360,H=315;
  const colors={ink:'#213c45'};
  const ESC=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isTurns=n=>Number.isInteger(n)&&n>=100&&n<=400&&n%50===0;
  const validExact=/^(?:0|[1-9]\d{0,4})(?:\/([1-9]\d{0,4}))?$/;
  const ids=new WeakMap(),rendered=new WeakMap();
  let nextId=0;
  const stateNames={turns:'匝数对照',voltage:'输入电压对照',unpowered:'含断电记录',unchanged:'设置相同',multiple:'多项条件变化'};
  function volt(v,exact){
    if(!Number.isFinite(v)||v<0||v>24||typeof exact!=='string'||!validExact.test(exact))return null;
    const parts=exact.split('/').map(Number),exactNumber=parts[0]/(parts[1]??1);
    if(Math.abs(exactNumber-v)>2*Number.EPSILON*Math.max(1,v))return null;
    const rounded=Number(v.toFixed(2));
    const approximate=rounded!==exactNumber;
    const visual=(approximate?'≈ ':'')+String(rounded);
    return {value:v,exact,visual,spoken:approximate?'约 '+rounded+' 伏，模型精确值 '+exact+' 伏':rounded+' 伏',approximate};
  }
  function read(q){
    const p=q?.params;
    if(q?.ok!==true||!isTurns(p?.n1)||!isTurns(p?.n2)||![2,4,6].includes(p.u1)||typeof p.powered!=='boolean')return null;
    const t=q.turns;
    if(t?.primaryGroups!==p.n1/25||t?.secondaryGroups!==p.n2/25)return null;
    const primary=volt(q.primaryRms,q.primaryRmsExact),secondary=volt(q.secondaryRms,q.secondaryRmsExact);
    if(!primary||!secondary||primary.value!==(p.powered?p.u1:0)||(!p.powered&&secondary.value!==0)
      ||(p.powered&&(secondary.value<.5||secondary.value>24)))return null;
    const key=[p.n1,p.n2,p.u1,p.powered,primary.exact,secondary.exact].join('|');
    return {
      key,powered:p.powered,supply:p.u1,
      primary:{...primary,turns:p.n1,groups:t.primaryGroups,label:'原线圈',symbol:'U₁'},
      secondary:{...secondary,turns:p.n2,groups:t.secondaryGroups,label:'副线圈',symbol:'U₂'}
    };
  }
  function asRecord(raw){
    if(raw?.record&&raw.ok!==true)return null;
    return read(raw?.record??raw);
  }
  function comparisonModel(observed,raw,sourceRecords,comparisonIndices){
    if(raw?.ok!==true||!Object.hasOwn(stateNames,raw.kind))return null;
    const ref=asRecord(raw.reference),cur=asRecord(raw.current);
    if(!ref||!cur)return null;
    let start=-1,end=-1;
    // The explicitly chosen historical row must be exactly the stored snapshot,
    // even if a different later row used identical settings. Existing adjacent
    // comparison callers still use their original matching semantics.
    if(comparisonIndices!==null&&comparisonIndices!==undefined){
      if(!Array.isArray(comparisonIndices)||comparisonIndices.length!==2||sourceRecords.length!==observed.length)return null;
      [start,end]=comparisonIndices;
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>=sourceRecords.length||
        (sourceRecords[start]?.record??sourceRecords[start])!==raw.reference||
        (sourceRecords[end]?.record??sourceRecords[end])!==raw.current||observed[start].key!==ref.key||observed[end].key!==cur.key)return null;
    }else{
      // A later replicated setting is still a later observation. The same single row cannot count twice.
      for(let i=observed.length-1;i>=0&&end<0;i--){
        if(observed[i].key!==cur.key)continue;
        for(let j=i-1;j>=0;j--)if(observed[j].key===ref.key){start=j;end=i;break;}
      }
    }
    if(start<0||end<0)return null;
    const one=(code)=>raw.changed?.length===1&&raw.changed[0]===code&&raw.variable===code;
    const powerContext=ref.powered&&cur.powered;
    let subtitle=null;
    if(raw.kind==='turns'&&raw.eligibleForTurnsEvidence===true&&powerContext){
      if(one('n2')&&ref.primary.turns===cur.primary.turns&&ref.supply===cur.supply&&ref.secondary.turns!==cur.secondary.turns)
        subtitle='原线圈匝数、输入电压不变。只改副线圈 '+ref.secondary.turns+' → '+cur.secondary.turns+' 匝。';
      if(one('n1')&&ref.secondary.turns===cur.secondary.turns&&ref.supply===cur.supply&&ref.primary.turns!==cur.primary.turns)
        subtitle='副线圈匝数、输入电压不变。只改原线圈 '+ref.primary.turns+' → '+cur.primary.turns+' 匝。';
      if(!subtitle)return null;
    }else if(raw.kind==='voltage'&&powerContext){
      if(ref.primary.turns!==cur.primary.turns||ref.secondary.turns!==cur.secondary.turns||ref.supply===cur.supply)return null;
      subtitle='两组匝数不变。这次只改输入电压，不能检验匝数。';
    }else if(raw.kind==='unpowered'&&!powerContext){
      subtitle='断电时两表读 0 V；这种记录不用于比较匝数。';
    }else if(raw.kind==='unchanged'&&ref.key===cur.key){
      subtitle='两次设置相同，不能检验改变匝数的效果。';
    }else if(raw.kind==='multiple'){
      subtitle='不止一个条件变了，不能把读数变化只归因于匝数。';
    }else return null;
    return {kind:raw.kind,label:stateNames[raw.kind],subtitle,recordNumbers:[start+1,end+1],
      secondary:raw.kind==='turns'||raw.kind==='voltage'?[ref.secondary,cur.secondary]:null};
  }
  function model(args={}){
    const v=read(args?.solution);
    if(!v)return {ok:false};
    const sourceRecords=Array.isArray(args.records)?args.records:[],records=sourceRecords.map(asRecord).filter(Boolean);
    return {ok:true,...v,records,comparison:comparisonModel(records,args.comparison,sourceRecords,args.comparisonIndices)};
  }
  const round=n=>Number(n.toFixed(3));
  const gradient=(id,stops,x='0%',y='100%')=>'<linearGradient id="'+id+'" x1="0%" y1="0%" x2="'+x+'" y2="'+y+'">'+stops.map(
    ([offset,color])=>'<stop offset="'+offset+'" stop-color="'+color+'"/>').join('')+'</linearGradient>';
  function winding(side,cx,v,p){
    const moves=Array.from({length:v.groups},(_,i)=>{
      const y=round(167+(i-(v.groups-1)/2)*5.05);
      return '<path data-turns-group="'+(i+1)+'" d="M-28 '+y+' q5 4 13 4 h30 q10 0 13-4"/>';
    }).join('');
    return '<g data-turns-winding="'+side+'" data-turns-count="'+v.turns+'" transform="translate('+cx+' 0)">'
      +'<path d="M-29 120h58v96h-58z" fill="url(#'+p+'-bobb)"/>'
      +'<path d="M28 122l8-5v96l-8 5z" fill="#67574a"/>'
      +'<g fill="none" stroke="url(#'+p+'-'+side+')" stroke-width="3.6" stroke-linecap="round">'+moves+'</g>'
      +'<path d="M-36 115h61l11-6h-61z M-36 217h61l11-6h-61z" fill="#897d6f" stroke="#5b5046"/>'
      +'<path d="M-36 115h62v7h-62z M-36 217h62v7h-62z" fill="#544e48" stroke="#443e37"/>'
      +'<path d="M26 115l10-6v7l-10 6z M26 217l10-6v7l-10 6z" fill="#6d6257" stroke="#443e37"/></g>';
  }
  function meter(side,x,v,p,powered){
    const a=side==='primary',badge=a?'<circle cx="14" cy="16" r="7.1" fill="#fffef7" stroke="#385c64" stroke-width="1.2"/>':
      '<rect x="7.3" y="9.3" width="13.4" height="13.4" rx="1.4" fill="#fffef7" stroke="#385c64" stroke-width="1.2"/>';
    return '<g data-turns-meter="'+side+'" transform="translate('+x+' 16)">'
      +'<path d="M3 17L14 7h116l12 8v55l-12 8H4Z" fill="#8fabae" stroke="#526e72"/>'
      +'<rect width="132" height="75" rx="10" fill="url(#'+p+'-enclosure)" stroke="#516d73" stroke-width="1.5"/>'
      +'<rect x="7" y="28" width="118" height="37" rx="3.8" fill="url(#'+p+(powered?'-on':'-off')+')" stroke="#5c8078"/>'
      +badge+'<text x="14" y="19.2" text-anchor="middle" font-size="10" font-weight="800">'+(a?'1':'2')+'</text>'
      +'<text x="26" y="20" font-size="14.4" font-weight="720">'+v.label+'</text>'
      +'<text x="116" y="20" text-anchor="end" font-size="13.5" font-weight="720">'+v.symbol+'</text>'
      +'<text data-turns-readout="'+side+'" data-turns-exact="'+v.exact+'" x="66" y="55" text-anchor="middle" font-size="23" font-weight="780">'
      +ESC(v.visual)+' <tspan font-size="15.5" font-weight="700">V</tspan></text></g>';
  }
  function duct(x){
    return '<path d="M'+x+' 91v12" stroke="#879da0" stroke-width="6" stroke-linecap="round"/>'
      +'<path d="M'+x+' 92v9" stroke="#fbfffa" stroke-width="1.45" stroke-linecap="round"/>';
  }
  const name=m=>'变压器：原线圈 '+m.primary.turns+' 匝，'+m.primary.spoken+'；副线圈 '+m.secondary.turns+' 匝，'+m.secondary.spoken
    +'。'+(m.powered?'供电已开。':'供电已关，输入设定仍为 '+m.supply+' 伏。')+'读数为模型交流有效值，每条示意绕组表示 25 匝。';
  function diagram(m,p='turns-proof'){
    if(!m?.ok||!/^[-\w]+$/.test(p))return '';
    const def=[
      gradient(p+'-room',[['0%','#fcfffb'],['75%','#eff5f1'],['100%','#e7efeb']]),
      gradient(p+'-bed',[['0%','#cfe3df'],['50%','#e2eee8'],['100%','#b6d0cc']],'100%','100%'),
      gradient(p+'-enclosure',[['0%','#fbfefc'],['100%','#c8dddd']]),
      gradient(p+'-on',[['0%','#f0fbec'],['100%','#daefdd']]),
      gradient(p+'-off',[['0%','#f2f7f6'],['100%','#d9e2e0']]),
      gradient(p+'-steel',[['0%','#8da1a7'],['12%','#dce7e8'],['62%','#b7c9cd'],['100%','#829ba4']]),
      gradient(p+'-bobb',[['0%','#453a30'],['45%','#614533'],['100%','#2f2b29']],'100%','0%'),
      gradient(p+'-primary',[['0%','#db9b63'],['26%','#f1b777'],['68%','#e6a06b'],['100%','#c17a48']],'100%','0%'),
      gradient(p+'-secondary',[['0%','#c99560'],['26%','#f2c38b'],['66%','#dca876'],['100%','#bd8453']],'100%','0%')
    ].join('');
    const coreFront='M78 102H263Q275 102 275 114V231Q275 241 264 241H78Q66 241 66 230V114Q66 102 78 102Z '
      +'M116 133H225Q234 133 234 143V202Q234 211 225 211H116Q107 211 107 202V143Q107 133 116 133Z';
    const circle=m.powered?'<circle cx="104" cy="300" r="4.7" fill="#3a6960" stroke="#244d44" stroke-width="1.4"/>':
      '<circle cx="104" cy="300" r="4.7" fill="none" stroke="#244d44" stroke-width="1.55"/>';
    return '<title>'+ESC(name(m))+'</title><defs>'+def+'</defs>'
      +'<rect width="360" height="315" rx="14" fill="url(#'+p+'-room)"/>'
      +'<g font-family="Noto Sans CJK SC, system-ui, sans-serif" fill="'+colors.ink+'" style="font-variant-numeric:tabular-nums">'
      +'<path d="M47 222H314l31 25H18Z" fill="url(#'+p+'-bed)" stroke="#90aeac" stroke-width="1.3"/>'
      +'<path d="M18 247h327v11H18z" fill="#9bbab7" stroke="#799c9b" stroke-width="1.1"/>'
      +'<path d="M28 249h306" stroke="#eff8f5" opacity=".9"/><path d="M78 238q91 16 220 0" stroke="#73928f" opacity=".36" stroke-width="8" stroke-linecap="round"/>'
      +'<path d="M68 234h38v12H68zm166 0h38v12h-38z" fill="#637d84" stroke="#4a666e"/>'
      // Both windings share one closed core. Steel thickness is drawn behind its front face.
      +'<path d="'+coreFront+'" transform="translate(12 -8)" fill="#607983" stroke="#536b74" stroke-width="2.2" fill-rule="evenodd"/>'
      +'<path d="M68 109l12-7 184 1 11 6 12-7-12-7H84Z M263 241l13-10v-118l11-8v118l-12 10Z" fill="#9aafb3" stroke="#657e85" stroke-width="1"/>'
      +'<path d="'+coreFront+'" fill="url(#'+p+'-steel)" stroke="#516d75" stroke-width="1.8" fill-rule="evenodd"/>'
      +'<g fill="none" stroke="#66818b" stroke-width=".85" opacity=".76">'
      +'<path d="M80 107H261q8 0 8 8V228q0 6-6 6H79q-7 0-7-7V115q0-8 8-8z"/>'
      +'<path d="M81 111h178q7 0 7 6v109q0 5-6 5H81q-6 0-6-6V117q0-6 6-6z"/>'
      +'<path d="M116 129h109q12 0 12 12v62q0 12-12 12H116q-12 0-12-12v-62q0-12 12-12z"/></g>'
      +'<path d="M119 137h104m-103 70h103" stroke="#eff7f6" stroke-width="1.12" opacity=".94"/>'
      +winding('primary',88,m.primary,p)+winding('secondary',255,m.secondary,p)
      +duct(88)+duct(255)+meter('primary',20,m.primary,p,m.powered)+meter('secondary',187,m.secondary,p,m.powered)
      +'<g font-size="14.7" font-weight="750">'
      +'<text x="95" y="279" text-anchor="middle" data-turns-label="primary">'+m.primary.turns+' 匝</text>'
      +'<text x="259" y="279" text-anchor="middle" data-turns-label="secondary">'+m.secondary.turns+' 匝</text></g>'
      +'<text x="180" y="279" font-size="12.6" font-weight="640" fill="#304f55" text-anchor="middle">每条示意 25 匝</text>'
      +'<g data-turns-power="'+(m.powered?'on':'off')+'">'+circle
      +'<text x="180" y="305" text-anchor="middle" font-size="13.7" font-weight="630">'+(m.powered?'供电开':'供电关')+' · 交流有效值</text></g></g>';
  }
  function set(el,attrs){for(const k of Object.keys(attrs))el.setAttribute(k,attrs[k]);}
  function renderDiagram(svg,args={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model({solution:args?.solution});
    if(!ids.has(svg))ids.set(svg,'turns-e-'+ ++nextId);
    const key=m.ok?m.key:'invalid';
    if(rendered.get(svg)===key)return m.ok;
    rendered.set(svg,key);
    set(svg,{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':m.ok?name(m):'模型读数暂不可用。','data-turns-diagram':m.ok?'ready':'invalid'});
    svg.innerHTML=m.ok?diagram(m,ids.get(svg)):'<title>模型读数暂不可用</title><rect width="360" height="315" rx="14" fill="#f3f8f4"/><text x="180" y="150" text-anchor="middle" font-size="19" fill="#284750">模型读数暂不可用</text>';
    return m.ok;
  }
  function voltageCell(v){
    return '<td data-turns-record-voltage="'+ESC(v.exact)+'" style="white-space:nowrap"><span aria-label="'+ESC(v.spoken)+'">'+ESC(v.visual)+'</span></td>';
  }
  function table(m){
    if(!m.records.length)return '<p data-turns-empty="true">还没有手记。固定输入电压和原线圈匝数，先记一组。</p>';
    const n=m.records.length,c=m.comparison;
    const rows=m.records.map((v,i)=>'<tr data-turns-record="'+(i+1)+'" data-turns-record-power="'+(v.powered?'on':'off')+'">'
      +'<th scope="row">'+(i+1)+(!v.powered?' <small>断电<br>设定 '+v.supply+' V</small>':'')+'</th>'
      +'<td>'+v.primary.turns+'</td><td>'+v.secondary.turns+'</td>'+voltageCell(v.primary)+voltageCell(v.secondary)+'</tr>');
    const proof=c?'<p data-turns-comparison="'+c.kind+'"><strong>'+c.label+'</strong> · 第 '+c.recordNumbers[0]+'、'+c.recordNumbers[1]+' 条。'+c.subtitle
      +(c.secondary?' 副线圈读数 '+ESC(c.secondary[0].visual)+' → '+ESC(c.secondary[1].visual)+' V。':'')+'</p>':'';
    return '<table style="width:100%;table-layout:fixed;font-variant-numeric:tabular-nums;text-align:center"><caption style="text-align:left">手记 '+n+' 条 · 模型有效值</caption>'
      +'<thead><tr><th scope="col">次</th><th scope="col" title="原线圈匝数">N₁／匝</th><th scope="col" title="副线圈匝数">N₂／匝</th>'
      +'<th scope="col" title="原线圈交流有效电压">U₁／V</th><th scope="col" title="副线圈交流有效电压">U₂／V</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+proof;
  }
  function render(host,args={}){
    if(!host||typeof host.setAttribute!=='function')return false;
    const m=model(args);
    set(host,{'data-turns-evidence':m.ok?'ready':'invalid'});
    host.innerHTML=m.ok?table(m):'<p>模型读数暂不可用。</p>';
    return m.ok;
  }
  return Object.freeze({model,diagram,renderDiagram,render});
});
