/* 用两只表测未知电阻 — 证据展示，不做接线、代算或存档。
 * 学生手存 / 核查均由 ResistanceMeasureCore；投影图只接受已手存的 U-X/I-X。
 * 候选为虚拟教学模型；不陈述实测精度，也不给实体接线操作。
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(typeof define==='function'&&define.amd)define([],()=>api);
  if(root)root.ResistanceMeasureEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const finite=Number.isFinite;
  const knownId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(id);
  const sampleName=id=>id==='x1'?'样品甲':id==='x2'?'样品乙':id==='x3'?'样品丙':'样品 '+id;
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const open='<span aria-label="没有有效读数">—</span>';
  const source='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=40';
  const ohm='https://openstax.org/books/university-physics-volume-2/pages/9-4-ohms-law';
  const rendered=new WeakMap(),graphViews=new WeakMap();

  function display(x,digits){
    if(!finite(x))return '—';
    if(x===0)return '0';
    const unit=10**-digits;
    if(Math.abs(x)<unit)return x>0?'＜'+unit.toFixed(digits):'略小于 0';
    return Number(x.toFixed(digits)).toString().replace('-', '−');
  }

  function safeExact(n,s){
    // Core canonical decimals can project to Float64 through BigInt division
    // a ULP apart from decimal parsing. They still describe distinct stimuli.
    if(typeof s!=='string'||s.length>65||!/^(?:0|[1-9]\d*)(?:\.\d*[1-9])?$/.test(s)||
      Math.abs(Number(s)-n)>4*Number.EPSILON*Math.max(1,Math.abs(n)))return finite(n)?String(n):null;
    return s;
  }

  const cfg={
    open:['开关未合','这还不是一次读数，不能保存。'],
    protected:['模型保护','保护已阻断供电，没有可保存的读数。'],
    'both-unwired':['两只表还没有接好','先确认两只表都在量同一个样品。'],
    'a-unwired':['电流表没有有效读数','先找通过样品的电流。'],
    'v-unwired':['电压表没有有效读数','先找样品两端的电压。'],
    'wrong-current':['电流表量错对象','表读出的电流不等于通过样品的电流。'],
    'wrong-voltage':['电压表量错对象','表可能有读数，但它没有量样品两个节点之间的压降。'],
    'across-source':['伏表跨了整组','现在量的是整组电压，不是样品本身。两次算得一致也不能存。'],
    'zero-current':['样品没有电流','电流为 0，不能用电压除以电流。'],
    'target-undetermined':['样品读数未定','样品没有得到可用的同轮读数，不能按零写入。'],
    'target-short':['样品被旁路','电流可绕过样品，不能用两表判断它的电阻。'],
    'limiter-path':['参照件不在样品的串联支路','这一轮不符合对照实验设置，不能作为样品观测。'],
    'a-indeterminate':['电流表读数未定','两表接好不等于各自得到有效数值，不能填 0。'],
    'zero-voltage':['样品电压为零','没有一轮有效的非零激励读数，不能记成 0 Ω。'],
    reversed:['表的正负接反','这个读数不接受为样品观测。'],
    overload:['超出量程','没有可保存的读数，不以最大刻度顶替。'],
    floating:['测点悬空','没有可保存的读数，不以 0 顶替。'],
    placement:['两表并非都在量样品','只接受样品两端电压和通过它的电流。'],
    recordable:['可留这一轮','只保存同一轮两只表的读数；请先读针。'],
    invalid:['暂无有效状态','不能计算或补写不存在的读数。']
  };

  function status(q){
    if(!q?.ok||!q?.experiment)return 'invalid';
    if(q.closed!==true)return 'open';
    const A=q.devices?.A, V=q.devices?.V, exp=q.experiment;
    const code=exp.code;
    const any=test=>[A,V].some(x=>x&&test(x));
    if(any(d=>d.overload===true||d.status==='overload')||q.safety==='overload'||code==='overrange'||code==='overload')return 'overload';
    if(q.energized!==true||q.safety!=='ok')return 'protected';
    if(code==='meter-reversed'||any(d=>d.reversed===true||d.status==='reversed'))return 'reversed';
    if(code==='target-shorted'||q.target?.status==='shorted')return 'target-short';
    if(code==='unwired-meter')return A?.wired===false&&V?.wired===false?'both-unwired':A?.wired===false?'a-unwired':'v-unwired';
    if(code==='target-floating'||q.target?.status==='floating')return 'target-undetermined';
    if(code==='ammeter-indeterminate'||A?.status==='indeterminate')return 'a-indeterminate';
    if(code==='floating-meter'||any(d=>d.status==='floating'))return 'floating';
    if(exp.recordable===true&&finite(A?.value)&&A.value>0&&finite(V?.value)&&V.value>0)return 'recordable';
    if(code==='zero-current'||(q.target?.current===0&&A?.value===0))return 'zero-current';
    if(code==='limiter-not-series')return 'limiter-path';
    if(code==='ammeter-wrong-branch')return 'wrong-current';
    if(code==='voltmeter-wrong-nodes')return V?.placement==='source'?'across-source':'wrong-voltage';
    if(code==='zero-target-voltage')return 'zero-voltage';
    if(!finite(A?.value))return 'a-unwired';
    if(!finite(V?.value))return 'v-unwired';
    return 'placement';
  }

  function normalizeRow(r){
    if(!r||!knownId(r.sampleId)||!finite(r.volts)||r.volts<1.5||r.volts>6||!finite(r.voltage)||r.voltage<=0||r.voltage>6||
      !finite(r.current)||r.current<=0||r.current>.6)return null;
    const limiterOhms=r.limiterOhms??10;
    if(![5,10,30].includes(limiterOhms))return null;
    return {sampleId:r.sampleId,volts:r.volts,stimulus:safeExact(r.volts,r.voltsExact),limiterOhms,voltage:r.voltage,current:r.current,
      displayVoltage:r.displayVoltage,displayCurrent:r.displayCurrent,
      rangeV:r.voltagePort==='V15'?15:r.voltagePort==='V3'?3:null,
      rangeA:r.currentPort==='A06'?.6:r.currentPort==='A3'?3:null};
  }
  const key=r=>r.sampleId+'@'+r.stimulus+'/'+r.limiterOhms;

  function model(args={}){
    const q=args.solution,kind=status(q),sample=knownId(q?.sampleId)?q.sampleId:null;
    const [title,caption]=cfg[kind];
    const s=knownId(sample)&&finite(q?.volts)&&q.volts>=0?q.volts:null;
    const stimulus=s===null?null:safeExact(s,q.voltsExact);
    const rows=new Map();
    for(const r of Array.isArray(args.records)?args.records:[]){
      const value=normalizeRow(r);
      if(value&&!rows.has(key(value)))rows.set(key(value),value);
    }
    const all=[...rows.values()];
    const current=sample===null?[]:all.filter(r=>r.sampleId===sample);
    const archived=sample===null?[]:all.filter(r=>r.sampleId!==sample);
    // Core's explicit verification must refer to the current log, not merely
    // a possibly stale boolean/result from an earlier sample.
    const v=args.verification, verifiedRows=Array.isArray(v?.records)?v.records.map(normalizeRow):[];
    const canVerify=sample!==null&&current.length>=2;
    const matches=verifiedRows.length>=2&&new Set(verifiedRows.filter(Boolean).map(key)).size>=2&&
      verifiedRows.every(r=>r!==null&&r.sampleId===sample&&
        current.some(c=>key(c)===key(r)&&c.current===r.current&&c.voltage===r.voltage));
    const answer=v?.ok===true&&canVerify&&matches&&(v.sampleId==null||v.sampleId===sample)&&finite(v.resistance)&&v.resistance>0
      ? v.resistance:null;
    const reading=kind!=='protected'&&kind!=='open'&&kind!=='invalid'&&q?.energized===true&&q.safety==='ok'&&args.showReadings===true;
    const values=reading?{A:finite(q.devices?.A?.value)?q.devices.A.value:null,V:finite(q.devices?.V?.value)?q.devices.V.value:null}:null;
    const displayValues=values?{A:q.devices?.A?.displayValue??values.A,V:q.devices?.V?.displayValue??values.V}:null;
    const notice=typeof args.notice==='string'?args.notice.slice(0,180):null;
    const voltsLabel=s===null?null:display(s,3)==='6'&&stimulus!=='6'?'略低于 6':
      display(s,3)==='1.5'&&stimulus!=='1.5'?'略高于 1.5':display(s,3);
    const focus=Number.isInteger(args.focus)&&current[args.focus]?args.focus:null;
    return {focus,canRestore:q?.closed===false&&!args.dirty,kind,title,caption,sample,volts:s,voltsLabel,stimulus,limiterOhms:q?.limiter?.resistance??10,current,archived,canVerify,answer,values,displayValues,notice,
      attempted:v!=null,showGraph:args.showGraph===true,showMethod:args.showMethod===true};
  }

  const css='<style>'+
    '.rme{container-type:inline-size;--ink:#15393a;--mute:#395d65;--a:#145f63;--b:#7b411a;--line:#cfe3e3;--paper:#fbfefd;color:var(--ink);font:inherit;font-variant-numeric:tabular-nums;min-width:0}'+
    '.rme *{box-sizing:border-box}.rme h3,.rme p{margin:0}.rme p{line-height:1.46}.rme h3{font-size:1rem;line-height:1.4}'+
    '.rme-top{display:grid;grid-template-columns:auto 1fr;align-items:start;gap:10px;padding:12px 14px;border:1px solid var(--line);border-radius:16px;background:#eef7f6}.rme-top[data-valid=false]{background:#fff8ee;border-color:#ecd5b7}'+
    '.rme-icon{display:grid;place-items:center;width:29px;height:29px;border:2px solid currentColor;border-radius:50%;font-size:1rem;line-height:1;color:var(--a);font-weight:850}.rme-top[data-valid=false] .rme-icon{color:var(--b);border-radius:7px}'+
    '.rme-title{display:flex;align-items:baseline;gap:.35rem .75rem;flex-wrap:wrap}.rme-tag{font-size:.78rem;color:var(--mute);word-break:break-all}.rme-note{font-size:.86rem;color:var(--mute);margin-top:2px!important}'+
    '.rme-live{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}.rme-live>div{border:1px solid var(--line);border-radius:12px;padding:8px 10px;background:var(--paper);min-width:0}.rme-live span{font-size:.77rem}.rme-live strong{font-size:1.24rem;display:block;line-height:1.35;overflow-wrap:anywhere}'+
    '.rme-log{margin-top:12px;border:1px solid var(--line);border-radius:16px;background:var(--paper);padding:10px 12px;min-width:0}.rme-head{display:flex;gap:5px 8px;align-items:baseline;justify-content:space-between;flex-wrap:wrap;margin-bottom:4px}.rme-head small,.rme-zero{font-size:.81rem;color:var(--mute)}'+
    '.rme table{border-collapse:collapse;table-layout:fixed;width:100%;font-size:.84rem;line-height:1.35}.rme th,.rme td{text-align:left;padding:6px 4px;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}.rme th{color:var(--mute);font-size:.76rem}.rme tr:last-child td{border-bottom:0}.rme th:first-child,.rme td:first-child{width:37%}.rme th:not(:first-child),.rme td:not(:first-child){text-align:right}.rme-letter{display:inline-grid;place-items:center;width:1.15rem;height:1.15rem;border:1px solid #7e9a9b;border-radius:50%;font-size:.72rem;color:var(--ink);margin-right:4px;font-weight:720}'+
    '.rme-condition{display:block;margin-left:1.4rem;color:var(--mute)}.rme-old{margin-top:8px;font-size:.79rem;color:var(--mute)}.rme-old summary{cursor:pointer;text-underline-offset:.15em}.rme-old summary:focus-visible,.rme a:focus-visible{outline:2px solid var(--a);outline-offset:3px;border-radius:3px}.rme-old ol{padding-inline-start:1.45em;margin:.3em 0 0}.rme-old li{padding:2px 0;overflow-wrap:anywhere}'+
    '.rme-chart{margin-top:10px;border:1px solid var(--line);border-radius:14px;padding:6px 6px 8px;background:#fcfefd}.rme-chart svg{display:block;width:100%;height:auto;max-height:285px}.rme-chart p{text-align:center}.rme-answer{margin-top:10px;background:#e9f7ef;border:1px solid #b8e0ce;border-radius:13px;padding:9px 12px}.rme-answer strong{display:block;font-size:1.35rem;color:#164d40}.rme-answer p,.rme-method p{font-size:.83rem}.rme-method{margin-top:8px;font-size:.79rem;color:var(--mute)}.rme-method a{color:#14595e;overflow-wrap:anywhere}.rme-method p+p{margin-top:4px}.rme-notice{margin-top:8px!important;color:#77411b;font-size:.83rem}'+
    '.rme-range{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap;margin:3px 2px 7px}.rme-range button{min-height:44px;font:inherit;font-size:.84rem;padding:.3rem .55rem;border:1px solid #a7c9c7;border-radius:7px;background:#f4faf8;color:#145f63}.rme-range small{font-size:.78rem;color:#395d65;overflow-wrap:anywhere}.rme-log button{font-size:.84rem;padding:.2rem .4rem;min-height:36px;min-width:36px;margin:2px 0}.rme-log button[aria-pressed=true]{background:#8b4617;color:#fff}.rme-log td{vertical-align:middle}.rme-log tr:has(button[aria-pressed=true]){background:#fff3dd}'+
    '@container (max-width:345px){.rme-top{padding:9px 9px;gap:8px}.rme-title{gap:.15rem .6rem}.rme-log{padding:8px 8px}.rme th,.rme td{padding-inline:3px}.rme-live strong{font-size:1.1rem}}</style>';

  function pointsCrowd(rows,scale=null,step=11){
    const cells=new Map();
    for(const r of rows){
      const x=261*r.current/(scale?.I??.6),y=136*r.voltage/(scale?.U??6),cx=Math.floor(x/step),cy=Math.floor(y/step);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const p=cells.get((cx+i)+','+(cy+j));
        if(p&&p.some(([a,b])=>Math.hypot(x-a,y-b)<step))return true;
      }
      const id=cx+','+cy;
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push([x,y]);
    }
    return false;
  }

  // Only offer a second zero-based scale if the actual retained points
  // really separate. A visually rounded axis cannot authorize new data.
  function detailScale(rows){
    if(rows.length<2||!pointsCrowd(rows))return null;
    const axis=(peak,limit)=>{
      if(!(peak>0&&peak<=limit))return limit;
      const target=peak*1.08/3,order=10**Math.floor(Math.log10(target));
      const step=[1,2,2.5,3,5,6,10].map(n=>n*order).find(n=>n>=target);
      const max=Math.min(limit,Number((3*(step??target)).toPrecision(10)));
      return max>=peak?max:limit;
    };
    const I=axis(rows.reduce((m,r)=>Math.max(m,r.current),0),.6);
    const U=axis(rows.reduce((m,r)=>Math.max(m,r.voltage),0),6);
    const scale={I,U};
    // Leave extra space for the existing focused ring, not just the glyphs.
    return (I<.6||U<6)&&!pointsCrowd(rows,scale,16)?scale:null;
  }

  function graphMarkup(input,focus=null,requestedScale=null){
    const rows=Array.isArray(input)?input.filter(r=>finite(r?.current)&&r.current>0&&r.current<=.6&&finite(r.voltage)&&r.voltage>0&&r.voltage<=6):[];
    const W=338,H=205,left=54,right=315,top=25,bottom=161;
    const zoom=finite(requestedScale?.I)&&requestedScale.I>0&&requestedScale.I<=.6&&
      finite(requestedScale?.U)&&requestedScale.U>0&&requestedScale.U<=6&&
      rows.every(r=>r.current<=requestedScale.I&&r.voltage<=requestedScale.U)?requestedScale:null;
    const maxI=zoom?.I??.6,maxU=zoom?.U??6;
    const X=n=>left+(right-left)*n/maxI,Y=n=>bottom-(bottom-top)*n/maxU;
    const num=x=>+x.toFixed(6);
    const text=(x,y,v,a='start',weight=560)=>'<text x="'+num(x)+'" y="'+num(y)+'" text-anchor="'+a+'" fill="#395d65" font-size="12.75" font-weight="'+weight+'">'+esc(v)+'</text>';
    const line=(x1,y1,x2,y2,style)=>'<line x1="'+num(x1)+'" y1="'+num(y1)+'" x2="'+num(x2)+'" y2="'+num(y2)+'" '+style+'/>';
    const plot=rows.map((r,index)=>{
      const x=num(X(r.current)),y=num(Y(r.voltage));
      const shape=index%2===0?'<circle cx="'+x+'" cy="'+y+'" r="4.35"/>':
        '<path d="M'+x+' '+num(y-5.3)+'L'+num(x+5.3)+' '+y+'L'+x+' '+num(y+5.3)+'L'+num(x-5.3)+' '+y+'Z"/>';
      return '<g data-resistance-point="'+(index+1)+'" data-current="'+r.current+'" data-voltage="'+r.voltage+
        '" data-stimulus="'+esc(r.stimulus)+'" data-limiter-ohms="'+(r.limiterOhms??10)+'" fill="'+(index%2?'#165d61':'#287977')+'" stroke="#fff" stroke-width="1.4">'+
        '<title>第 '+(index+1)+' 笔：I '+esc(display(r.displayCurrent??r.current,4))+' A，U '+esc(display(r.displayVoltage??r.voltage,4))+' V</title>'+shape+'</g>';
    });
    let svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" xmlns="http://www.w3.org/2000/svg" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" aria-label="以样品电流为横轴、样品电压为纵轴。仅有 '+rows.length+' 个留存点，不补零，不连线。'+
      (zoom?'从零开始，放大已留数据范围。':'')+'"'+(zoom?' data-resistance-max-current="'+maxI+'" data-resistance-max-voltage="'+maxU+'"':'')+'>'+
      '<rect x="'+left+'" y="'+top+'" width="'+(right-left)+'" height="'+(bottom-top)+'" rx="1" fill="#f0f8f7"/>'+
      text(7,16,'电压 U / V','start',750)+text(right,H-6,'电流 I / A','end',750);
    for(let i=0;i<=3;i++){
      const u=maxU*i/3,I=maxI*i/3;
      if(i>0){
        svg+=line(left,Y(u),right,Y(u),'stroke="#d2e5e5" stroke-width="1"');
        svg+=line(X(I),top,X(I),bottom,'stroke="#d2e5e5" stroke-width="1"');
      }
      svg+=text(left-9,Y(u)+4,display(u,3),'end')+text(X(I),bottom+18,display(I,3),'middle');
    }
    svg+=line(left,top,left,bottom,'stroke="#537377" stroke-width="1.35" data-resistance-y-axis="voltage"')+
      line(left,bottom,right,bottom,'stroke="#537377" stroke-width="1.35" data-resistance-x-axis="current"')+plot.join('');
    const pick=rows[focus];
    if(pick){
      const x=num(X(pick.current)),y=num(Y(pick.voltage));
      const dash='stroke="#9a4d13" stroke-width="1.5" stroke-dasharray="4 3"';
      svg+='<g data-resistance-focus="'+(focus+1)+'" pointer-events="none">'+
        line(left,y,x,y,dash)+line(x,y,x,bottom,dash)+
        '<circle cx="'+x+'" cy="'+y+'" r="7.4" fill="none" stroke="#9a4d13" stroke-width="2"/></g>';
    }
    if(!rows.length)svg+=text((left+right)/2,(top+bottom)/2,'手留读数后，点才会出现','middle',680);
    return svg+'</svg>';
  }

  function logMarkup(m){
    const scale=(v,unit)=>v?'<small style="display:block;color:#395d65">'+v+' '+unit+' 档</small>':'';
    const active=m.current.map((r,i)=>{
      const sameDisplayed=m.current.some(other=>other!==r&&display(r.volts,3)===display(other.volts,3)&&r.stimulus!==other.stimulus);
      const visible=sameDisplayed?r.stimulus:display(r.volts,3);
      return '<tr data-resistance-record="'+esc(r.sampleId)+'" data-stimulus="'+esc(r.stimulus)+'" data-limiter-ohms="'+r.limiterOhms+'" data-voltage="'+r.voltage+'" data-current="'+r.current+'">'+
        '<td><button type="button" data-rm-locate="'+i+'" aria-label="定位第 '+(i+1)+' 组 U–I 点" aria-pressed="'+(m.showGraph&&m.focus===i)+'">'+(i+1)+'</button> <span title="'+esc(r.stimulus)+' V">'+esc(visible)+'</span>'+
        (m.current.some(x=>x.limiterOhms!==10)?'<small class="rme-condition">串联 '+r.limiterOhms+' Ω</small>':'')+
        '<button type="button" data-rm-restore="'+i+'" aria-label="断电复接第 '+(i+1)+' 组" '+(m.canRestore?'':'disabled')+'>复接</button></td>'+
        '<td>'+esc(display(r.displayVoltage??r.voltage,4))+scale(r.rangeV,'V')+'</td>'+
        '<td>'+esc(display(r.displayCurrent??r.current,4))+scale(r.rangeA,'A')+'</td></tr>';
    }).join('');
    const other=m.archived.length===0?'':'<details class="rme-old"><summary>其他样品 '+m.archived.length+' 笔，不参与本次核查</summary><ol>'+
      m.archived.map(r=>'<li data-resistance-archived="'+esc(r.sampleId)+'">'+esc(sampleName(r.sampleId))+' · '+esc(r.stimulus)+' V 激励'+(r.limiterOhms!==10?' · 串联 '+r.limiterOhms+' Ω':'')+' · '+esc(display(r.displayVoltage??r.voltage,4))+' V / '+esc(display(r.displayCurrent??r.current,4))+' A</li>').join('')+
      '</ol></details>';
    return '<section class="rme-log" aria-label="手动留存的有效读数"><div class="rme-head"><h3>手留读数</h3><small>'+m.current.length+' 笔 · 同一样品</small></div>'+
      (active?'<p class="rme-zero">点序号定位图上的读数。断电后可复接该组导线和设置。</p><table aria-label="当前样品的实际留存读数"><thead><tr><th scope="col">激励 / V</th><th scope="col">样品 U / V</th><th scope="col">样品 I / A</th></tr></thead>'+
       '<tbody>'+active+'</tbody></table>':'<p class="rme-zero">还没有记录。两表量对同一个样品后，手动留一组。</p>')+other+'</section>';
  }

  function rangeMarkup(m){
    if(!m.rangeAvailable)return '';
    const range=m.graphScale,active=!!range;
    return '<div class="rme-range"><button type="button" data-rm-graph-range aria-pressed="'+active+
      '" title="只调整这张记录图的坐标范围，零点不变">'+(active?'恢复全量程':'按本组读数放大')+'</button>'+
      '<small>'+ (active?'零点不变 · 横轴 0–'+range.I+' A / 纵轴 0–'+range.U+' V':'统一全量程 · 0–0.6 A / 0–6 V')+
      '</small></div>';
  }

  function markup(m){
    const ok=m.kind==='recordable';
    return css+'<section class="rme" aria-label="未知电阻的证据">'+
      '<section class="rme-top" data-resistance-state="'+m.kind+'" data-valid="'+ok+'"><span class="rme-icon" aria-hidden="true">'+(ok?'✓':'!')+
      '</span><div><div class="rme-title"><h3>'+esc(m.title)+'</h3>'+(m.sample===null?'':'<span class="rme-tag" data-resistance-sample="'+esc(m.sample)+'">'+esc(sampleName(m.sample))+(m.volts===null?'':' · 激励 '+esc(m.voltsLabel)+' V')+(m.limiterOhms!==10?' · 串联 '+esc(m.limiterOhms)+' Ω':'')+'</span>')+
      '</div><p class="rme-note">'+esc(m.caption)+'</p></div></section>'+
      (m.values?'<section class="rme-live" aria-label="两只表的当前模型读数，不等于已留存"><div><span>'+(ok?'样品两端 · 伏表':'电压表 · 本轮不合格')+'</span>'+
      '<strong data-resistance-live="voltage">'+(m.values.V===null?open:esc(display(m.displayValues?.V??m.values.V,4))+' V')+'</strong></div><div><span>'+
      (ok?'通过样品 · 安培表':'电流表 · 本轮不合格')+'</span><strong data-resistance-live="current">'+(m.values.A===null?open:esc(display(m.displayValues?.A??m.values.A,4))+' A')+'</strong></div></section>':'')+
      (m.notice?'<p class="rme-notice" role="status">'+esc(m.notice)+'</p>':'')+
      logMarkup(m)+(m.showGraph?'<section class="rme-chart" aria-label="当前样品 U 与 I 的手留点">'+rangeMarkup(m)+graphMarkup(m.current,m.focus,m.graphScale)+
        (m.focus===null?'':'<p aria-live="polite"><strong>第 '+(m.focus+1)+' 组　'+
          display(m.current[m.focus].displayCurrent??m.current[m.focus].current,4)+' A　'+
          display(m.current[m.focus].displayVoltage??m.current[m.focus].voltage,4)+' V</strong></p>')+
        '<p class="rme-zero">'+(m.graphScale?'按本组真实手留点缩小坐标范围，零点与单位不变。恢复全量程可按统一刻度比较。':pointsCrowd(m.current)?'有两个点在图上很近，以表格读数为准。':'只画本样品的手留点。模型读数，不是仪表精度。')+'</p></section>':'')+
      (m.answer!==null?'<section class="rme-answer" data-resistance-answer="'+m.answer+'" role="status"><strong>'+esc(display(m.answer,4))+' Ω</strong><p>本虚拟样品的模型电阻。核查至少两组不同激励下同一样品的读数；表格中的 U、I 已舍入。</p></section>':
      m.attempted?'<p class="rme-notice" role="status">'+(m.canVerify?'这两次记录尚未得到核查结果。':'还不能核查：先为同一样品留两组不同激励的有效读数。')+'</p>':'')+
      (m.showMethod?'<section class="rme-method" aria-label="核查方法"><p>每一轮都用同一对象的 U 和非零 I，不能跨轮搭配。即便两个商一样，也先核对表到底量了什么。</p><p>理想恒温教材模型。<a href="'+source+'" target="_blank" rel="noopener noreferrer">实验目录第 64 项</a> · <a href="'+ohm+'" target="_blank" rel="noopener noreferrer">欧姆定律</a></p></section>':'')+
      '</section>';
  }

  function render(host,opts={}){
    if(!host||typeof host!=='object')return null;
    const m=model(opts),scale=m.showGraph?detailScale(m.current):null;
    const state=graphViews.get(host)??{active:false};
    if(state.records!==opts.records||state.sample!==m.sample||!m.showGraph||!scale)state.active=false;
    Object.assign(state,{records:opts.records,sample:m.sample,opts,scale,showGraph:m.showGraph});
    graphViews.set(host,state);
    const html=markup({...m,rangeAvailable:!!scale,graphScale:state.active?scale:null});
    if(rendered.get(host)!==html){
      const find=sel=>host.querySelector?.(sel);
      const active=host.ownerDocument?.activeElement;
      const previous=find('.rme-old');
      const oldWasOpen=previous?.open===true;
      const focusedSummary=active&&active===find('.rme-old summary');
      host.innerHTML=html;rendered.set(host,html);
      if(oldWasOpen&&find('.rme-old'))find('.rme-old').open=true;
      if(focusedSummary)find('.rme-old summary')?.focus({preventScroll:true});
      const range=find('[data-rm-graph-range]');
      range?.addEventListener('click',()=>{
        const live=graphViews.get(host);
        if(!live?.showGraph||!live.scale||!host.contains(range))return;
        live.active=!live.active;render(host,live.opts);
        host.querySelector('[data-rm-graph-range]')?.focus({preventScroll:true});
      });
    }
    return m;
  }
  return Object.freeze({render,model,markup,graphMarkup,display});
});
