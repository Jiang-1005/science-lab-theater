/* Evidence from the same horizontal lever solution, not from a 3D angle or animation. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.LeverBalanceEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function leverBalanceEvidence(){
  'use strict';
  const cache=new WeakMap(),saved=new WeakSet(),empty=Object.freeze([]);
  const ids=['a','b','c'],sideIds=['left','right','pivot'];
  const labels={left:'负刻度侧',right:'正刻度侧',pivot:'支点'};
  const ink={body:'#294853',quiet:'#4e6870',line:'#d1dfe0',left:'#185f80',right:'#88461c',tone:'#54427c'};
  const pattern=/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i,superDigits='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const finite=Number.isFinite,f=(x,l,h)=>finite(x)&&x>=l&&x<=h;
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const cap=x=>x.toUpperCase(),freeze=Object.freeze;
  const close=(a,b,scale)=>Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b),scale??0)*32*Number.EPSILON;
  function parsed(value){
    if(typeof value!=='string'||value.length>350)return null;
    const m=pattern.exec(value);if(!m)return null;
    const exponent=Number(m[4]??0);
    if(!Number.isInteger(exponent)||Math.abs(exponent)>300)return null;
    const frac=m[3]??'',p=BigInt(m[2]+frac)*(m[1]? -1n:1n),e=exponent-frac.length;
    return {p,e};
  }
  function cmp(a,b,absolute=false){
    const x=parsed(a),y=parsed(b);
    if(!x||!y)return undefined;
    const e=Math.min(x.e,y.e),p=(absolute&&x.p<0n?-x.p:x.p)*10n**BigInt(x.e-e),
      q=(absolute&&y.p<0n?-y.p:y.p)*10n**BigInt(y.e-e);
    return p>q?1:p<q?-1:0;
  }
  function exact(value,hint){
    if(!finite(value))return null;
    const s=typeof hint==='string'?hint:String(value),q=parsed(s);
    return q&&close(Number(s),value)&&cmp(s,'0')===Math.sign(value)?s:null;
  }
  function load(q,p,id){
    if(!q||q.id!==id||!f(q.mass,0,500)||!f(q.position,-30,30)||
      !f(q.armMeters,0,.3)||!f(q.weight,0,10)||!f(q.torque,-3,3)||
      !close(q.armMeters,Math.abs(q.position)/100)||
      !close(q.forceY,-q.weight))return null;
    const mass=exact(q.mass,p?.mass),position=exact(q.position,p?.position),torque=exact(q.torque,q.torqueExact),
      weightExact=exact(q.weight,q.weightExact);
    if(!mass||!position||!torque||!weightExact)return null;
    const side=cmp(position,'0')<0?'left':cmp(position,'0')>0?'right':'pivot';
    if((side==='pivot'||cmp(mass,'0')===0)&&cmp(torque,'0')!==0)return null;
    if(q.weight>0&&side!=='pivot'&&cmp(torque,'0')!==(side==='left'?1:-1))return null;
    return freeze({id,mass,position,weight:q.weight,weightExact,torque,torqueValue:q.torque,side,arm:q.armMeters});
  }
  function snapshot(sol){
    const p=sol?.params,g=exact(p?.g,sol?.paramsExact?.g);
    if(sol?.ok!==true||!g||!f(p.g,1,20)||!sol.loads||!p.loads||
      ![-1,0,1].includes(sol.sign)||sol.balanced!==(sol.sign===0))return null;
    const net=exact(sol.net,sol.netExact);
    if(!net||cmp(net,'0')!==sol.sign)return null;
    const a=load(sol.loads.a,sol.paramsExact?.loads?.a,'a'),b=load(sol.loads.b,sol.paramsExact?.loads?.b,'b');
    const c=sol.loads.c==null?null:load(sol.loads.c,sol.paramsExact?.loads?.c,'c');
    if(!a||!b||(sol.loads.c!=null&&!c))return null;
    const loads=freeze({a,b,c}),side={};
    if(ids.some(id=>loads[id]?(p.loads[id]?.mass!==sol.loads[id].mass||p.loads[id]?.position!==sol.loads[id].position):p.loads[id]!=null))return null;
    for(const k of sideIds){
      const own=sol.sides?.[k],present=Object.values(loads).filter(l=>l?.side===k);
      const value=exact(own?.torque,own?.torqueExact);
      if(!value||!Array.isArray(own.ids)||own.ids.length!==present.length||new Set(own.ids).size!==own.ids.length||
         !present.every(l=>own.ids.includes(l.id)))return null;
      if(!close(own.torque,present.reduce((acc,l)=>acc+l.torqueValue,0)))return null;
      side[k]=value;
    }
    if(!close(sol.net,Object.values(loads).reduce((acc,l)=>acc+(l?.torqueValue??0),0),Math.max(
      ...Object.values(loads).map(l=>Math.abs(l?.torqueValue??0)))))return null;
    if(sol.tendency!==(sol.sign===0?'balanced':sol.sign===1?'left-down':'right-down'))return null;
    const answer=sol.sign===0?'balanced':sol.sign===1?'left':'right';
    return freeze({g,loads,side:freeze(side),net,answer});
  }
  function predictionValue(p){
    if(p==='left'||p==='left-down')return 'left';
    if(p==='right'||p==='right-down')return 'right';
    if(p==='balanced'||p==='balance')return 'balanced';
    return null;
  }
  function changed(left,right){
    const out=[];
    if(cmp(left.g,right.g)!==0)out.push({id:'g',label:'重力场 g'});
    for(const id of ids){
      const a=left.loads[id],b=right.loads[id],which=cap(id);
      if(!!a!==!!b)out.push({id:id+'-present',label:which+' 是否挂上'});
      if(!a||!b)continue;
      if(cmp(a.mass,b.mass)!==0)out.push({id:id+'-mass',label:which+' 的质量'});
      if(cmp(a.position,b.position)!==0)out.push({id:id+'-position',label:which+' 的挂点'});
    }
    return out;
  }
  const details=(m,p)=>freeze({ok:true,correct:p===m.answer,answer:m.answer,g:m.g,loads:m.loads,net:m.net,side:m.side});
  function create(){
    let slots=[null,null];
    const getRecords=()=>Object.freeze(slots.filter(Boolean));
    function record(solution,{prediction,expanded=false,slot}={}){
      const s=snapshot(solution),guess=predictionValue(prediction),before=getRecords();
      if(!s)return freeze({ok:false,code:'invalid',entries:before});
      if(!guess||expanded!==true)return freeze({ok:false,code:'not-checked',entries:before});
      if(before.some(other=>changed(other,s).length===0))return freeze({ok:false,code:'duplicate',entries:before});
      const index=slot===undefined?slots.indexOf(null):slot===1?0:slot===2?1:-2;
      if(index<0)return freeze({ok:false,code:index===-1?'full':'invalid-slot',entries:before});
      const entry=freeze({slot:index+1,...details(s,guess)});
      saved.add(entry);
      slots[index]=entry;
      return freeze({ok:true,entry,entries:getRecords()});
    }
    function clear(slot){
      if(slot===undefined){const old=getRecords().length;slots=[null,null];return old;}
      if(slot!==1&&slot!==2)return 0;
      const old=slots[slot-1]?1:0;slots[slot-1]=null;return old;
    }
    return freeze({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  function model({solution,prediction,expanded=false,records,showMethod=false}={}){
    const s=snapshot(solution);
    if(!s)return {ok:false};
    const guess=predictionValue(prediction),shown=expanded===true&&!!guess;
    const groups=[],used=new Set();
    for(const entry of Array.isArray(records)?records:[]){
      if(!entry||!saved.has(entry)||used.has(entry.slot))continue;
      used.add(entry.slot);groups.push(entry);
    }
    groups.sort((a,b)=>a.slot-b.slot);
    const changes=groups.length===2?changed(groups[0],groups[1]):null;
    return {ok:true,expanded:shown,prediction:guess,given:{g:s.g},answer:shown?details(s,guess):null,
      records:groups,changes,showMethod:shown&&showMethod===true};
  }

  const textLine='margin:4px 0 0;color:'+ink.quiet+';line-height:1.45';
  const paper='min-width:0;border:1px solid '+ink.line+';border-radius:11px;background:#fbfefd;padding:8px 10px;overflow-wrap:anywhere';
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px';
  const verdict={left:'负刻度端起初向下',right:'正刻度端起初向下',balanced:'此刻净力矩为零'};
  const compact={left:'负刻度端先向下',right:'正刻度端先向下',balanced:'净力矩为零'};
  const power=x=>String(x).replace('-', '⁻').replace(/\d/g,k=>superDigits[+k]);
  function format(s,{signed=false,absolute=false}={}){
    const x=Number(s),n=Math.abs(x),head=absolute?'':x<0?'−':signed&&x>0?'+':'';
    if(x===0)return '0';
    if(n<.001){
      const [m,e]=n.toExponential(3).split('e');return head+Number(m)+'×10'+power(+e);
    }
    return head+Number(n.toPrecision(6)).toLocaleString('en-US',{maximumFractionDigits:9,useGrouping:false});
  }
  function number(s,{signed=false,absolute=false,attr=''}={}){
    const shown=format(s,{signed,absolute});
    return '<span '+attr+' title="'+esc(s)+'" style="font-variant-numeric:tabular-nums">'+esc(shown).replace('×','<wbr>×')+'</span>';
  }
  function sideRounding(a){
    // Use the same displayed magnitudes as the two side totals. Only a
    // nonzero exact moment that *looks* cancelled needs a precision cue.
    return a.answer!=='balanced'&&format(a.side.left,{absolute:true})===format(a.side.right,{absolute:true})
      ? '<span data-lever-side-rounding="true">（显示值舍入后看似抵消）</span>' : '';
  }
  function currentNote(a){
    const loads=Object.values(a.loads).filter(l=>l&&cmp(l.mass,'0')===1);
    const pivot=loads.some(l=>l.side==='pivot');
    const nonpivot=loads.filter(l=>l.side!=='pivot');
    const notes=[];
    if(pivot)notes.push('支点上的砝码仍有重力，力臂为 0，所以它的力矩为 0。');
    if(nonpivot.length===2){
      const [x,y]=nonpivot,opposite=x.side!==y.side,m=cmp(x.mass,y.mass),l=cmp(x.position,y.position,true);
      if(a.answer==='balanced'&&opposite&&m*l<0)notes.push('重的挂得近，轻的挂得远，两个力矩方向相反、大小相等。');
      else if(m===0&&l!==0&&opposite&&a.answer!=='balanced')notes.push('两块一样重，但力臂不同，所以没有抵消。');
      else if(!opposite)notes.push('两块在同一侧，力矩同向相加。');
    }
    return notes.join(' ');
  }
  function ledger(q){
    const a=q.answer;
    const cols=['码','质量 g','挂点 cm','重力 N','力矩 N·m'];
    const head='<thead><tr>'+cols.map((t,i)=>'<th scope="col" style="padding:4px 2px;'+(i===0?'text-align:left':'text-align:right')+'">'+t+'</th>').join('')+'</tr></thead>';
    const body=Object.values(a.loads).filter(Boolean).map(l=>{
      const attrs='data-lever-force-row="'+l.id+'" data-lever-position="'+esc(l.position)+'" data-lever-weight="'+l.weight+
        '" data-lever-torque="'+esc(l.torque)+'" data-lever-side="'+l.side+'"';
      const align='padding:4px 2px;text-align:right;vertical-align:middle;border-top:1px solid #e2ecec';
      const at=l.side==='pivot'?'支点 · 0':format(l.position,{signed:true});
      return '<tr '+attrs+'><th scope="row" style="'+align+';text-align:left">'+cap(l.id)+'</th><td style="'+align+'">'+number(l.mass)+'</td>'+
        '<td style="'+align+'" title="'+esc(l.position)+' cm">'+esc(at)+'</td><td style="'+align+'">'+number(l.weightExact)+'</td><td style="'+align+'">'+number(l.torque,{signed:true})+'</td></tr>';
    }).join('');
    const sums=sideIds.filter(s=>s!=='pivot'||Object.values(a.loads).some(l=>l?.side==='pivot')).map(k=>
      labels[k]+' '+number(a.side[k],{signed:true,attr:'data-lever-side-sum="'+k+'" data-lever-side-exact="'+esc(a.side[k])+'"'}));
    const note=currentNote(a);
    // x = −net/totalWeight; both quantities are for the applied weights only.
    // Use the exact-signed net rather than subtract nearly equal displayed moments.
    const total=Object.values(a.loads).reduce((w,l)=>w+(l?.weight??0),0);
    const resultant=total>0?number(String(-100*Number(a.net)/total),
      {signed:true,attr:'data-lever-resultant-position="true"'})+' cm':'无砝码重力，不给作用点';
    return '<div data-lever-verdict="'+a.answer+'" data-lever-prediction-match="'+a.correct+'" style="'+paper+';background:#eff7f8">'+
      '<div style="display:flex;justify-content:space-between;gap:3px 12px;flex-wrap:wrap"><strong>'+verdict[a.answer]+'</strong><span style="color:'+ink.quiet+
      ';font-size:.86em">'+(a.correct?'预测相符':'预测不同')+'</span></div>'+
      '<div style="color:'+ink.tone+';font-size:clamp(15px,2.7vw,21px);font-weight:790">净力矩 '+number(a.net,{signed:true,attr:'data-lever-net-exact="'+esc(a.net)+'"'})+' N·m</div>'+
      '<table aria-label="水平杠杆上每个砝码的力矩账" style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:.86em;line-height:1.45">'+head+'<tbody>'+body+'</tbody></table>'+
      '<p style="'+textLine+';font-size:.85em">同侧合计：'+sums.join('；')+' N·m'+sideRounding(a)+'。重力向下，正力矩使负刻度端先下。</p>'+
      '<p data-lever-resultant="true" style="'+textLine+';font-size:.85em">砝码合重力作用点（不含杆重）：'+resultant+'。</p>'+
      (note?'<p data-lever-condition="true" style="'+textLine+'">'+note+'</p>':'')+
      '<p style="'+textLine+';font-size:.85em">这是水平释放瞬间的理想模型，不估最终角度；是否为零按未舍入的值。</p>'+
      (q.showMethod?'<p data-lever-method="true" style="'+textLine+'">重力 = 质量（kg）× g；每块力矩 = −重力 × 有符号挂点 x（m），最后按正负相加。</p>':'')+'</div>';
  }
  function savedHtml(q){
    if(!q.records.length)return '<p data-lever-record-count="0" style="'+textLine+';font-size:.88em">核对后可手存两组。未保存的状态不会进入对照。</p>';
    const cards=q.records.map(s=>{
      const loads=Object.values(s.loads).filter(Boolean).map(l=>cap(l.id)+' '+format(l.mass)+' g · '+(l.side==='pivot'?'支点':format(l.position,{signed:true})+' cm')).join('；');
      const sides=['left','right'].map(k=>labels[k]+' '+number(s.side[k],{signed:true,attr:'data-lever-record-'+k+'="'+esc(s.side[k])+'"'}));
      return '<div data-lever-record-slot="'+s.slot+'" style="'+paper+'"><strong>对照 '+s.slot+'</strong> <span style="font-size:.85em;color:'+ink.quiet+'">g = '+
        number(s.g)+' m/s²</span><p style="'+textLine+';font-size:.84em">'+esc(loads)+'</p>'+
        '<p style="'+textLine+';font-size:.84em">'+sides.join(' · ')+' N·m'+sideRounding(s)+'</p>'+
        '<p style="'+textLine+'">'+compact[s.answer]+'，'+number(s.net,{signed:true,attr:'data-lever-record-net="'+esc(s.net)+'"'})+' N·m</p></div>';
    }).join('');
    const d=q.changes,kind=!d?null:d.length===1?'single':d.length>1?'multiple':'same';
    const summary=!kind?'':kind==='single'?'这两次只改了'+d[0].label+'。'+(d[0].id==='g'?'重力和力矩同比变化，平衡与否、转向都不变。':''):
      kind==='multiple'?'这两次改了多项：'+d.map(item=>item.label).join('、')+'。不能把变化归给一个量。':
        '原参数相同，不能作为单变量对照。';
    return '<div style="margin-top:8px" data-lever-record-count="'+q.records.length+'"><div style="'+grid+'">'+cards+'</div>'+
      (kind?'<p data-lever-comparison="'+kind+'" data-lever-changes="'+esc(d.map(item=>item.id).join(','))+'" style="'+textLine+'">'+esc(summary)+'</p>':'')+'</div>';
  }
  function markup(q){
    if(!q.ok)return '<p role="status" data-lever-evidence="invalid">还没有可核对的杠杆数据。</p>';
    return '<section aria-label="杠杆力矩账与已保存对照" data-lever-evidence="'+(q.expanded?'expanded':'awaiting')+
      '" style="min-width:0;color:'+ink.body+';font-size:clamp(13px,2.1vw,15px);line-height:1.43">'+
      (q.expanded?ledger(q):'<p style="'+textLine+'">先猜水平释放时哪一端会先下，再点「展开力矩账」。</p>')+savedHtml(q)+'</section>';
  }
  function render(host,opts){
    const q=model(opts);
    if(!host||typeof host.setAttribute!=='function')return q;
    const html=markup(q);
    if(cache.get(host)!==html){host.innerHTML=html;cache.set(host,html);}
    return q;
  }
  const formatMoment=s=>typeof s==='string'&&exact(Number(s),s)!==null?format(s,{signed:true}):'—';
  return freeze({create,model,render,formatMoment});
});
