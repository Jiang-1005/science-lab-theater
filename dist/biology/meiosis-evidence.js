/* MeiosisEvidence — classroom counting of stable model cells; no life-science procedures. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.MeiosisEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const PHASE=Object.freeze({
    'before-copy':Object.freeze({label:'复制前',ids:['center'],factor:2,copies:1,available:0,active:null}),
    'division-i':Object.freeze({label:'复制完成',ids:['center'],factor:2,copies:2,available:1,active:'i'}),
    'division-ii':Object.freeze({label:'第一次分裂完成',ids:['left','right'],factor:1,copies:2,available:2,active:'ii'}),
    complete:Object.freeze({label:'第二次分裂完成',ids:['left-1','left-2','right-1','right-2'],factor:1,copies:1,available:2,active:null})
  });
  const NAMES=Object.freeze({
    center:'中央细胞',left:'左侧细胞',right:'右侧细胞',
    'left-1':'左侧 ①','left-2':'左侧 ②','right-1':'右侧 ①','right-2':'右侧 ②'
  });
  const ROUNDS=Object.freeze({
    i:Object.freeze({number:1,name:'第一次分裂',answer:'homologs',text:'同源染色体分别去两侧，姐妹染色单体仍连在一起。'}),
    ii:Object.freeze({number:2,name:'第二次分裂',answer:'sisters',text:'各细胞中，原来相连的姐妹染色单体分开，去往不同的子细胞。'})
  });
  const CHOICES=Object.freeze({homologs:'同源染色体',sisters:'姐妹染色单体'});
  const CHILD_PARENT=Object.freeze({'left-1':'left','left-2':'left','right-1':'right','right-2':'right'});
  const REJECTIONS=Object.freeze({
    'separate-sisters-first':'这一步不能单独移动一份姐妹。两份相连时是一个整体。',
    'homolog-conflict':'同一对的另一条已经在这个目标格，不能把这对的两条放在一起。',
    'wrong-parent':'目标格属于另一细胞。回到原细胞所属的两个终点选一个。',
    'sister-conflict':'这两份来自同一条复制后的染色体，不能分进同一个终点。',
    'incomplete-round':'还有待分配的单位，先完成这一轮。',
    'invalid-unit':'选中的单位不在当前操作区，请重新选。',
    'invalid-target':'这个位置不是当前操作的目标格，请重新选。',
    'wrong-phase':'当前阶段还不能这样操作。'
  });
  const KIND=Object.freeze({observation:'稳定读数',rejection:'操作反例'});
  const EXAMPLES=Object.freeze([
    Object.freeze({kind:'homologs',label:'同源染色体',ids:'第 1 对 A + 第 1 对 B',description:'同一对中，来源标记不同的两条。'}),
    Object.freeze({kind:'sisters',label:'姐妹染色单体',ids:'第 1 对 A① + 第 1 对 A②',description:'同一条染色体复制后的两份。'})
  ]);
  const MAX_RECORDS=16, own=(o,k)=>!!o&&Object.hasOwn(o,k);
  const validUnit=(id,n,split)=>typeof id==='string'&&
    (split?/^p[1-3]-[AB]-[12]$/:/^p[1-3]-[AB]$/).test(id)&&+id[1]<=n;
  const phaseDef=p=>own(PHASE,p)?PHASE[p]:null;
  const catalogLink='https://www.ncet.edu.cn/u/cms/www/202311/241430136xjv.pdf#page=74';
  const knowledgeLink='https://www.moe.gov.cn/srcsite/A06/s3732/202507/W020250701322477404120.pdf#page=67';
  const mechanismLink='https://www.genome.gov/Pages/Careers/EducationalPrograms/ShortCourse/2016ShortCourse/2016-08-03ShortCourseGeneticsandGenomicsPrimer_BW.pdf#page=39';

  function readSolution(q){
    if(!q||q.ok!==true||(q.n!==2&&q.n!==3)) return null;
    const rule=phaseDef(q.phase);
    if(!rule||!Array.isArray(q.stableCells)||q.stableCells.length!==rule.ids.length||!q.totals) return null;
    const rows=[], seen=new Set(), sisterSide=new Map();
    const n=q.n, per=n*rule.factor, copies=per*rule.copies, complete=q.phase==='complete';
    for(const id of rule.ids){
      const cell=q.stableCells.find(x=>x&&x.id===id);
      if(!cell||!Array.isArray(cell.unitIds)||cell.unitIds.length!==cell.chromosomeCount||
        cell.chromosomeCount!==per||cell.chromatidCount!==copies) return null;
      const pairs=new Set();
      for(const unit of cell.unitIds){
        if(!validUnit(unit,n,complete)||seen.has(unit)) return null;
        if(rule.available===2){
          if(pairs.has(unit[1])) return null;
          pairs.add(unit[1]);
        }
        if(complete){
          const base=unit.slice(0,-2),side=id.split('-')[0];
          if(sisterSide.has(base)&&sisterSide.get(base)!==side) return null;
          sisterSide.set(base,side);
        }
        seen.add(unit);
      }
      rows.push(Object.freeze({
        id,label:NAMES[id],chromosomeCount:cell.chromosomeCount,chromatidCount:cell.chromatidCount,
        unitIds:Object.freeze(cell.unitIds.slice().sort())
      }));
    }
    if(q.totals.chromosomeCount!==rows.length*per||q.totals.chromatidCount!==rows.length*copies) return null;
    return Object.freeze({n,phase:q.phase,label:rule.label,rows:Object.freeze(rows),
      totals:Object.freeze({chromosomeCount:q.totals.chromosomeCount,chromatidCount:q.totals.chromatidCount})});
  }

  function readRejection(info,phase,n){
    if(!info||info.ok!==false||!own(REJECTIONS,info.code)||(info.phase!==undefined&&info.phase!==phase)||
      (info.state&&(info.state.phase!==phase||info.state.n!==n))) return null;
    const first=info.code==='separate-sisters-first'||info.code==='homolog-conflict';
    const second=info.code==='wrong-parent'||info.code==='sister-conflict';
    if((first&&phase!=='division-i')||(second&&phase!=='division-ii')) return null;
    return Object.freeze({code:info.code,message:REJECTIONS[info.code]});
  }
  function crossParentAttempt(unitId,target,stable){
    if(stable.phase!=='division-ii'||!validUnit(unitId,stable.n,true)||typeof target!=='string'||!own(CHILD_PARENT,target)) return null;
    const parentId=unitId.slice(0,-2);
    const source=stable.rows.find(c=>c.unitIds.includes(parentId))?.id;
    return source&&source!==CHILD_PARENT[target]?Object.freeze({unitId,target,source}):null;
  }
  function executedAttempt(info,stable,rejection){
    // Only preserve a concrete attempted route for the actual wrong-parent
    // event. The stable count snapshot is still the last confirmed split.
    if(rejection?.code!=='wrong-parent'||info.phase!==stable.phase||!info.state||!Object.isFrozen(info.state)) return null;
    const {roundOne}=info.state;
    if(!roundOne||typeof roundOne!=='object'||!Object.isFrozen(roundOne)||
      !stable.rows.every(cell=>cell.unitIds.every(id=>own(roundOne,id)&&roundOne[id]===cell.id))) return null;
    return crossParentAttempt(info.id,info.target,stable);
  }
  function feedback(stable,opts){
    const phase=phaseDef(stable.phase);
    const round=opts.feedbackRound===undefined?phase.active:opts.feedbackRound;
    if(!own(ROUNDS,round)||ROUNDS[round].number>phase.available||
      !own(opts.checkedByRound,round)||opts.checkedByRound[round]!==true||
      !own(opts.predictionByRound,round)) return null;
    const prediction=opts.predictionByRound[round];
    if(!own(CHOICES,prediction)) return null;
    const data=ROUNDS[round];
    return Object.freeze({round,name:data.name,matched:prediction===data.answer,prediction:CHOICES[prediction],answer:CHOICES[data.answer],text:data.text});
  }
  function stableKey(stable){
    return stable.n+'|'+stable.phase+'|'+stable.rows.map(x=>x.id+':'+x.unitIds.join(',')).join('|');
  }
  function recordKey(kind,stable,rejection,attempt){
    return kind+'|'+stableKey(stable)+(rejection?'|'+rejection.code:'')+
      (attempt?'|'+attempt.unitId+'|'+attempt.target:'');
  }
  function asStable(record){
    return readSolution({
      ok:true,n:record.n,phase:record.phase,
      stableCells:record.rows,totals:record.totals
    });
  }
  function readRecords(source){
    if(!Array.isArray(source)) return [];
    const out=[],seen=new Set();
    for(const rec of source.slice(0,MAX_RECORDS)){
      if(!rec||!own(KIND,rec.kind)) continue;
      const stable=asStable(rec);
      if(!stable) continue;
      const rejection=rec.kind==='rejection'?readRejection({ok:false,code:rec.code},stable.phase,stable.n):null;
      if(rec.kind==='rejection'&&!rejection) continue;
      const attempt=rejection?.code==='wrong-parent'&&rec.attempt?
        crossParentAttempt(rec.attempt.unitId,rec.attempt.target,stable):null;
      const key=recordKey(rec.kind,stable,rejection,attempt);
      if(seen.has(key)) continue;
      seen.add(key);
      out.push(Object.freeze({number:out.length+1,kind:rec.kind,key,...stable,rejection,...(attempt?{attempt}:{})}));
    }
    return out;
  }
  function model(opts={}){
    if(!opts||typeof opts!=='object') return Object.freeze({ok:false});
    const stable=readSolution(opts.solution);
    if(!stable) return Object.freeze({ok:false});
    return Object.freeze({ok:true,...stable,
      activeRound:PHASE[stable.phase].active,
      feedback:feedback(stable,opts),
      rejection:readRejection(opts.lastRejection,stable.phase,stable.n),
      records:Object.freeze(readRecords(opts.records)),
      showMethod:opts.showMethod===true
    });
  }

  const style='<style>'+
    '[data-meiosis-evidence-panel]{color:#183547;min-inline-size:0;overflow-wrap:anywhere;font:inherit;line-height:1.5}'+
    '[data-meiosis-evidence-panel] p{margin:.35rem 0}'+
    '[data-meiosis-evidence-panel] .me-e-top{display:flex;align-items:center;justify-content:space-between;gap:.3rem .8rem;flex-wrap:wrap}'+
    '[data-meiosis-evidence-panel] .me-e-title{font-weight:800;font-size:1.02rem;color:#182d40}'+
    '[data-meiosis-evidence-panel] .me-e-n{font-weight:700;font-size:.8rem;white-space:nowrap;color:#125e57;background:#edf9f4;border:1px solid #b9ddd0;border-radius:50px;padding:.08rem .48rem}'+
    '[data-meiosis-evidence-panel] .me-e-scale{font-size:.84rem;color:#3f5b6f}'+
    '[data-meiosis-evidence-panel] table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:.83rem;margin:.25rem 0}'+
    '[data-meiosis-evidence-panel] th,[data-meiosis-evidence-panel] td{text-align:left;padding:.3rem .38rem;border-bottom:1px solid #dbe8ed;vertical-align:middle}'+
    '[data-meiosis-evidence-panel] thead{background:#edf5fa;color:#25475b}'+
    '[data-meiosis-evidence-panel] thead th{font-weight:720}'+
    '[data-meiosis-evidence-panel] th small{display:block;font-size:.73rem;color:#486071;font-weight:600}'+
    '[data-meiosis-evidence-panel] td{font-variant-numeric:tabular-nums;color:#203647;font-weight:800;font-size:1.08rem}'+
    '[data-meiosis-evidence-panel] td small{font-weight:650;font-size:.75rem;padding-inline-start:.16rem;color:#476272}'+
    '[data-meiosis-evidence-panel] .me-e-callout{margin:.45rem 0;padding:.32rem .48rem;border-left:3px solid #188172;background:#edf9f3;border-radius:.24rem;font-size:.86rem}'+
    '[data-meiosis-evidence-panel] .me-e-rejected{border-color:#9a5913;background:#fff6e6;color:#64410e}'+
    '[data-meiosis-evidence-panel] .me-e-pair{margin:.28rem 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(8.5rem,100%),1fr));gap:.3rem}'+
    '[data-meiosis-evidence-panel] .me-e-example{border:1px solid #cfdde7;border-radius:.38rem;background:#f6fafe;padding:.35rem .44rem;font-size:.8rem;color:#264555}'+
    '[data-meiosis-evidence-panel] .me-e-example strong,[data-meiosis-evidence-panel] .me-e-example b{display:block}'+
    '[data-meiosis-evidence-panel] .me-e-history{border-top:1px solid #d2e3e9;margin-top:.5rem;padding-top:.38rem;font-size:.83rem}'+
    '[data-meiosis-evidence-panel] .me-e-history ol{padding-inline-start:1.55rem;margin:.22rem 0}'+
    '[data-meiosis-evidence-panel] .me-e-history li{margin-bottom:.22rem}'+
    '[data-meiosis-evidence-panel] .me-e-origin-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(9.6rem,100%),1fr));gap:.05rem .65rem;margin:.12rem 0 .28rem;padding:0;list-style:none;font-size:.77rem;color:#32566a}'+
    '[data-meiosis-evidence-panel] .me-e-origin-list li{margin:0}'+
    '[data-meiosis-evidence-panel] .me-e-origin-list strong{white-space:nowrap}'+
    '[data-meiosis-evidence-panel] .me-e-sources a{color:#185b78;text-decoration:underline;text-underline-offset:.13rem}'+
    '[data-meiosis-evidence-panel] .me-e-sources a:focus-visible{outline:2px solid #185b78;outline-offset:3px}'+
    '</style>';

  function textRows(q){
    return q.rows.map(c=>'<tr data-meiosis-cell="'+c.id+'" data-meiosis-chromosome-count="'+c.chromosomeCount+
      '" data-meiosis-chromatid-count="'+c.chromatidCount+'"><th scope="row">'+c.label+'</th>'+
      '<td data-meiosis-count="chromosome">'+c.chromosomeCount+'<small aria-hidden="true">条</small></td>'+
      '<td data-meiosis-count="chromatid">'+c.chromatidCount+'<small aria-hidden="true">份</small></td></tr>').join('');
  }
  function htmlFeedback(f){
    if(!f) return '';
    return '<div class="me-e-callout" data-meiosis-feedback="'+f.round+'" data-meiosis-match="'+f.matched+'" role="status"><strong>'+
    f.name+' · '+(f.matched?'与预测一致':'与预测不同')+'</strong><p>'+f.text+'</p></div>';
  }
  function htmlRejection(r){
    if(!r) return '';
    return '<div class="me-e-callout me-e-rejected" data-meiosis-rejection="'+r.code+'" role="status"><strong>这次没放进去</strong><p>'+
      r.message+' 原来位置和计数不变。</p></div>';
  }
  const hasOriginSplit=rec=>rec.kind==='observation'&&(rec.phase==='division-ii'||rec.phase==='complete');
  function htmlOrigins(rec){
    if(!hasOriginSplit(rec))return '';
    const sister={1:'①',2:'②'};
    return '<ul class="me-e-origin-list" aria-label="本次各格的来源标记">'+rec.rows.map(row=>{
      const labels=row.unitIds.map(id=>id[1]+id[3]+(sister[id[5]]||'')).join(' ');
      return '<li data-meiosis-origin-cell="'+row.id+'">'+row.label+' <strong>'+labels+'</strong></li>';
    }).join('')+'</ul>';
  }
  function htmlAttempt(attempt){
    if(!attempt) return '';
    const {unitId,source,target}=attempt,sister=unitId[5]==='1'?'①':'②';
    return '<span data-meiosis-rejection-attempt="true">第二轮尝试：第 '+unitId[1]+' 对 '+unitId[3]+sister+
      '（'+NAMES[source]+'） → '+NAMES[target]+'。</span> ';
  }
  function htmlRecords(records){
    const items=records.map(rec=>{
      const first=rec.rows[0],reject=rec.rejection;
      return '<li data-meiosis-record="'+rec.number+'" data-meiosis-record-kind="'+rec.kind+'" data-meiosis-record-phase="'+rec.phase+'"><strong>n = '+rec.n+
      ' · '+rec.label+(reject?' · 操作反例':'')+'</strong><br>'+rec.rows.length+' 个细胞，每个：染色体 '+first.chromosomeCount+
      ' 条，染色单体计 '+first.chromatidCount+' 份。'+(reject?'<br>'+htmlAttempt(rec.attempt)+reject.message:'')+htmlOrigins(rec)+'</li>';
    });
    const originKey=records.some(hasOriginSplit)?'<p class="me-e-scale">1A 表示第 1 对中的 A 来源，①② 表示姐妹编号。</p>':'';
    return '<section class="me-e-history" aria-label="手动取证记录"><strong>我的取证</strong>'+
      (items.length?'<ol>'+items.join('')+'</ol>'+originKey:'<p class="me-e-scale">还没有手动记录。</p>')+'</section>';
  }
  function htmlMethod(){
    return '<section class="me-e-history" data-meiosis-method="true" aria-label="辨认方法">'+
      '<strong>看来源，不只看颜色</strong><div class="me-e-pair">'+EXAMPLES.map(x=>'<div class="me-e-example" data-meiosis-example="'+x.kind+'"><strong>'+
      x.label+'</strong><b>'+x.ids+'</b>'+x.description+'</div>').join('')+'</div>'+
      '<p class="me-e-scale">A/B 是这个模型的来源标记，不是基因。n 表示一套中的染色体条数。</p>'+
      '<p class="me-e-scale me-e-sources"><a href="'+catalogLink+'" target="_blank" rel="noopener noreferrer">实验目录第 15 项</a> · <a href="'+knowledgeLink+
      '" target="_blank" rel="noopener noreferrer">高中生物实践建议</a> · <a href="'+mechanismLink+'" target="_blank" rel="noopener noreferrer">两轮分裂图解</a></p></section>';
  }
  const lastRender=new WeakMap();
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host)) return false;
    const q=model(opts);
    const html=q.ok?style+'<div data-meiosis-evidence-panel data-meiosis-phase="'+q.phase+'" data-meiosis-n="'+q.n+
      '"><div class="me-e-top"><strong class="me-e-title">当前稳定读数</strong><span class="me-e-n">模型 n = '+q.n+'</span></div>'+
      '<p class="me-e-scale">'+q.label+' · '+q.rows.length+' 个细胞，逐个数</p>'+
      '<table aria-label="'+q.label+'，每个细胞分别计数"><thead><tr><th scope="col">细胞</th><th scope="col">染色体<small>（条）</small></th>'+
      '<th scope="col">染色单体<small>（份）</small></th></tr></thead><tbody>'+textRows(q)+'</tbody></table>'+
      '<p class="me-e-scale">两份姐妹仍相连时，合计 1 条染色体；单份染色体按 1 份计。确认本轮后才更新阶段读数。</p>'+
      htmlRejection(q.rejection)+htmlFeedback(q.feedback)+(q.showMethod?htmlMethod():'')+htmlRecords(q.records)+'</div>':
      style+'<div data-meiosis-evidence-panel data-meiosis-evidence-invalid="true"><p>还没有可读的稳定阶段。请回到有效模型。</p></div>';
    if(lastRender.get(host)!==html){
      const focused=host.ownerDocument?.activeElement;
      const prior=focused&&host.contains?.(focused)&&focused.getAttribute?.('href');
      host.innerHTML=html;
      lastRender.set(host,html);
      if(prior===catalogLink||prior===knowledgeLink||prior===mechanismLink) {
        const anchors=host.querySelectorAll?.('.me-e-sources a');
        if(anchors) Array.from(anchors).find(a=>a.getAttribute('href')===prior)?.focus?.({preventScroll:true});
      }
    }
    return q.ok;
  }

  function create(){
    const logged=[],keys=new Set();
    function record(solution,options={}){
      if(!options||typeof options!=='object') return Object.freeze({ok:false,code:'invalid'});
      const stable=readSolution(solution);
      const kind=options.kind===undefined?'observation':options.kind;
      if(!stable||!own(KIND,kind)) return Object.freeze({ok:false,code:'invalid'});
      const rejection=kind==='rejection'?readRejection(options.lastRejection,stable.phase,stable.n):null;
      if(kind==='rejection'&&!rejection) return Object.freeze({ok:false,code:'no-rejection'});
      const attempt=executedAttempt(options.lastRejection,stable,rejection);
      const key=recordKey(kind,stable,rejection,attempt);
      if(keys.has(key)) return Object.freeze({ok:false,code:'duplicate'});
      if(logged.length>=MAX_RECORDS) return Object.freeze({ok:false,code:'full'});
      const entry=Object.freeze({kind,...stable,...(rejection?{code:rejection.code}:{}),
        ...(attempt?{attempt:Object.freeze({unitId:attempt.unitId,target:attempt.target})}:{})});
      keys.add(key);logged.push(entry);
      return Object.freeze({ok:true,record:entry});
    }
    function getRecords(){return Object.freeze(logged.slice());}
    function clear(){const n=logged.length; logged.length=0;keys.clear();return n;}
    return Object.freeze({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return Object.freeze({render,model,create,MAX_RECORDS});
});
