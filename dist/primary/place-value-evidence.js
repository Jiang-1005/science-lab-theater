/* Native control board and count evidence for the same PlaceValueCore snapshot. */
(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else root.PlaceValueEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=Object.freeze, MAX_RECORDS=16;
  const validRod=id=>typeof id==='string'&&/^r[1-9]\d{0,23}$/.test(id);
  const validBundle=id=>typeof id==='string'&&/^b[1-9]\d{0,23}$/.test(id);
  const own=(o,k)=>!!o&&Object.hasOwn(o,k);
  const KINDS=f({bundle:'扎成一捆',unbundle:'拆开一捆'});
  const cache=new WeakMap(), drawn=new WeakMap(), evidenceDrawn=new WeakMap();

  function read(q){
    if(!q||q.ok!==true||!Array.isArray(q.bundles)||!Array.isArray(q.loose)||
      q.bundles.length>9||q.loose.length>99) return null;
    if(cache.has(q)) return cache.get(q);
    const total=q.bundles.length*10+q.loose.length;
    const standard=q.loose.length<=9;
    if(total>99||q.total!==total||q.standard!==standard||
      q.bundleCount!==q.bundles.length||q.looseCount!==q.loose.length||
      (standard?(!q.digits||q.digits.ones!==q.looseCount||q.digits.tens!==q.bundleCount):q.digits!==null)) return null;
    const seen=new Set(), names=new Set();
    const loose=[];
    for(const id of q.loose){
      if(!validRod(id)||seen.has(id)) return null;
      seen.add(id);loose.push(id);
    }
    const bundles=[];
    for(const b of q.bundles){
      if(!b||!validBundle(b.id)||names.has(b.id)||!Array.isArray(b.stickIds)||b.stickIds.length!==10) return null;
      names.add(b.id);
      for(const id of b.stickIds){
        if(!validRod(id)||seen.has(id)) return null;
        seen.add(id);
      }
      bundles.push(f({id:b.id,stickIds:f(b.stickIds.slice())}));
    }
    const value=f({ok:true,bundles:f(bundles),loose:f(loose),bundleCount:q.bundleCount,looseCount:q.looseCount,total:q.total,
      standard,digits:standard?f({tens:q.digits.tens,ones:q.digits.ones}):null,canBundle:!standard});
    if(Object.isFrozen(q)&&Object.isFrozen(q.bundles)&&Object.isFrozen(q.loose)&&
      (!standard||Object.isFrozen(q.digits))&&q.bundles.every(b=>Object.isFrozen(b)&&Object.isFrozen(b.stickIds))) {
      cache.set(q,value);
    }
    cache.set(value,value);
    return value;
  }

  function namedRods(input,stable){
    const out=new Set();
    if(!Array.isArray(input)&&!(input instanceof Set)) return out;
    const allowed=new Set(stable.loose);
    for(const id of input){
      if(allowed.has(id)) out.add(id);
      if(out.size===allowed.size) break;
    }
    return out;
  }
  const ordered=(arr)=>arr.slice().sort();
  const key=q=>q.bundles.map(b=>b.id+':'+ordered(b.stickIds).join(',')).sort().join(';')+'|'+ordered(q.loose).join(',');
  const renderKey=q=>q.bundles.map(b=>b.id+':'+b.stickIds.join(',')).join(';')+'|'+q.loose.join(',');
  const sameSet=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));

  function readTransition(input,current){
    if(!input||!input.action||input.action.ok!==true||!own(KINDS,input.action.kind)) return null;
    const {action}=input;
    const before=read(input.before),after=read(input.after);
    if(!before||!after||key(after)!==key(current)||before.total!==after.total||action.beforeTotal!==before.total||
      action.afterTotal!==after.total||!validBundle(action.bundleId)||!Array.isArray(action.stickIds)||
      action.stickIds.length!==10) return null;
    const isBundle=action.kind==='bundle';
    const scattered=isBundle?before:after, bundled=isBundle?after:before;
    const found=bundled.bundles.find(b=>b.id===action.bundleId);
    if(!found||scattered.bundles.some(b=>b.id===found.id)||!sameSet(found.stickIds,action.stickIds)||
      bundled.bundleCount!==scattered.bundleCount+1||bundled.looseCount!==scattered.looseCount-10||
      !sameSet([...bundled.loose,...found.stickIds],scattered.loose)) return null;
    for(const b of scattered.bundles){
      const unchanged=bundled.bundles.find(piece=>piece.id===b.id);
      if(!unchanged||!sameSet(b.stickIds,unchanged.stickIds)) return null;
    }
    const exactAction=f({ok:true,kind:action.kind,bundleId:found.id,stickIds:found.stickIds,beforeTotal:before.total,afterTotal:after.total});
    return f({before,after,action:exactAction,label:KINDS[action.kind]});
  }
  function recordsFor(source){
    if(!Array.isArray(source)) return f([]);
    const rows=[],visited=new Set();
    for(const rec of source.slice(0,MAX_RECORDS)){
      if(!rec||rec.kind!=='view'&&rec.kind!=='change') continue;
      const current=read(rec.current);
      if(!current) continue;
      const transition=rec.kind==='change'?readTransition(rec.transition,current):null;
      if(rec.kind==='change'&&!transition) continue;
      const signature=recordKey(current,transition);
      if(visited.has(signature)) continue;
      rows.push(f({number:rows.length+1,kind:rec.kind,current,transition}));
      visited.add(signature);
    }
    return f(rows);
  }
  function recordKey(current,transition){return transition?transition.action.kind+'|'+key(transition.before)+'>'+key(current):'view|'+key(current);}
  function model(opts={}){
    if(!opts||typeof opts!=='object') return f({ok:false});
    const current=read(opts.solution);
    if(!current) return f({ok:false});
    return f({ok:true,current,transition:readTransition(opts.transition,current),records:recordsFor(opts.records)});
  }

  const css='<style>'+
    '[data-place-value-board],[data-place-value-evidence]{min-inline-size:0;color:#3b2a1d;line-height:1.44;overflow-wrap:anywhere}'+
    '[data-place-value-board] p,[data-place-value-evidence] p{margin:.28rem 0}'+
    '[data-place-value-board] .pv-zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.55rem}'+
    '[data-place-value-board] .pv-zone{min-inline-size:0;padding:.52rem;border:1px solid #dfcdb3;border-radius:13px;background:#fef9ed}'+
    '[data-place-value-board] .pv-zone:first-child{background:#fffaf2}'+
    '[data-place-value-board] .pv-zone-head{display:flex;align-items:center;gap:.2rem .46rem;flex-wrap:wrap;font-size:.9rem;padding:.05rem .16rem .35rem}'+
    '[data-place-value-board] .pv-zone-head span,[data-place-value-evidence] .pv-tag{color:#5b4129;border:1px solid #e7d0ad;background:#fffdfa;border-radius:20px;padding:.04rem .4rem;font-size:.77rem;font-weight:700;white-space:nowrap}'+
    '[data-place-value-board] .pv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(44px,2.75rem)),1fr));gap:.22rem}'+
    '[data-place-value-board] .pv-piece{min-inline-size:0;min-block-size:max(44px,2.92rem);border:1px solid transparent;border-radius:9px;background:transparent;position:relative;display:grid;place-items:center;box-sizing:border-box;padding:.05rem;color:#604023;font:inherit;line-height:1.1}'+
    '[data-place-value-board] button.pv-piece{cursor:pointer;touch-action:manipulation}'+
    '[data-place-value-board] button.pv-piece:hover{background:#fffdfa;border-color:#d9ba88}'+
    '[data-place-value-board] .pv-piece:focus-visible{outline:3px solid #005e61;outline-offset:1px;z-index:1}'+
    '[data-place-value-board] .pv-piece[aria-pressed="true"]{background:#e7f7ee;border:2px solid #195b4d;box-shadow:0 0 0 1px #fffdfa inset}'+
    '[data-place-value-board] .pv-mark{position:absolute;inset-block-start:1px;inset-inline-end:2px;background:#155b42;color:white;border-radius:20px;min-inline-size:.88rem;min-block-size:.88rem;display:grid;place-items:center;font:.68rem/1 system-ui;visibility:hidden;pointer-events:none}'+
    '[data-place-value-board] [aria-pressed="true"] .pv-mark{visibility:visible}'+
    '[data-place-value-board] .pv-glyph{inline-size:2.53rem;max-inline-size:100%;block-size:auto;display:block;pointer-events:none}'+
    '[data-place-value-board] .pv-group .pv-glyph{margin-block-start:.04rem}'+
    '[data-place-value-board] .pv-group{gap:.03rem}'+
    '[data-place-value-board] .pv-group small{font-size:.65rem;display:block;letter-spacing:.025em;line-height:1;color:#5b4129;margin-bottom:.14rem;font-weight:720}'+
    '[data-place-value-board] .pv-empty{border:1px dashed #bca381;border-radius:9px;background:#fffdfa;text-align:center;padding:.56rem .34rem;color:#634c36;font-size:.83rem}'+
    '[data-place-value-evidence] .pv-header{display:flex;align-items:baseline;justify-content:space-between;gap:.25rem .5rem;flex-wrap:wrap}'+
    '[data-place-value-evidence] .pv-total{font-size:1.48rem;font-weight:840;color:#233f3f;line-height:1.22}'+
    '[data-place-value-evidence] .pv-total small{font-size:.76rem;font-weight:650;padding-inline-start:.14rem}'+
    '[data-place-value-evidence] .pv-summary{font-size:.92rem;font-weight:725;color:#483621}'+
    '[data-place-value-evidence] .pv-place-grid,[data-place-value-evidence] .pv-compare-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem}'+
    '[data-place-value-evidence] .pv-place,[data-place-value-evidence] .pv-compare-cell{padding:.31rem .39rem;border:1px solid #ccdedd;background:#f3faf6;border-radius:8px}'+
    '[data-place-value-evidence] .pv-place span,[data-place-value-evidence] .pv-place small,[data-place-value-evidence] .pv-compare-cell small{display:block;font-size:.76rem;color:#34534d}'+
    '[data-place-value-evidence] .pv-place strong{font-size:1.4rem;line-height:1.14;color:#284541}'+
    '[data-place-value-evidence] .pv-place[data-place-value-zero="true"]{background:repeating-linear-gradient(-48deg,#fffefa,#fffefa 8px,#f8f5e9 8px,#f8f5e9 9px);border-style:dashed}'+
    '[data-place-value-evidence] .pv-compare{margin-block:.58rem;padding:.42rem .46rem;border-radius:10px;border:1px solid #cad8cc;background:#f6fbf5;font-size:.84rem}'+
    '[data-place-value-evidence] .pv-compare-grid{margin-top:.28rem}'+
    '[data-place-value-evidence] .pv-compare-cell strong{display:block;color:#253e36;font-size:.93rem}'+
    '[data-place-value-evidence] .pv-note{font-size:.8rem;color:#614e3a}'+
    '[data-place-value-evidence] .pv-history{margin-block-start:.45rem;padding-block-start:.35rem;border-top:1px solid #dfd5c3;font-size:.8rem}'+
    '[data-place-value-evidence] .pv-history ol{margin:.12rem 0;padding-inline-start:1.4rem}'+
    '[data-place-value-evidence] .pv-history li{margin:.16rem 0}'+
    '[data-place-value-evidence] .pv-source a{color:#146066;text-decoration:underline;text-underline-offset:2px}'+
    '@media(forced-colors:active){[data-place-value-board] [aria-pressed="true"]{outline:2px solid Highlight}[data-place-value-board] .pv-mark{forced-color-adjust:none}}'+
    '</style>';

  function shape(id,x){
    const grain=(+id.slice(-1))%4, colors=['#cb8546','#d69455','#c88142','#d18a4c'];
    return '<path data-place-value-rod="'+id+'" d="M '+x.toFixed(3)+' 7 V 43" stroke="#704522" stroke-width="3.25" stroke-linecap="round"/>'+
      '<path d="M '+(x-.16).toFixed(3)+' 7.23 V 42.8" stroke="'+colors[grain]+'" stroke-width="2.31" stroke-linecap="round"/>'+
      '<path d="M '+(x-.68).toFixed(3)+' 8 V 38" stroke="#f6c38c" stroke-width=".46" stroke-linecap="round"/>';
  }
  function stickGlyph(id){
    return '<svg class="pv-glyph" viewBox="0 0 48 49" aria-hidden="true" focusable="false">'+
      '<ellipse fill="#b1865a" opacity=".17" cx="25.5" cy="44.8" rx="4.4" ry="1.1"/>'+shape(id,24)+'</svg>';
  }
  function bundleGlyph(item){
    return '<svg class="pv-glyph" viewBox="0 0 48 49" aria-hidden="true" focusable="false">'+
      '<ellipse fill="#a9794b" opacity=".17" cx="24.3" cy="45" rx="17.3" ry="1.7"/>'+
      item.stickIds.map((id,i)=>shape(id,7.98+i*3.56)).join('')+
      '<path d="M6.2 24.6 C11 22.8 37 22.8 41.8 24.6 V29.1 C37 30.8 11 30.8 6.2 29.1Z" fill="#bdad78" stroke="#6f562b" stroke-width="1.1"/>'+
      '<path d="M8 26.2 C14.5 24.8 33.5 24.8 40 26.2 M8 27.9 C14.5 26.6 33.5 26.6 40 27.9" fill="none" stroke="#f3dfa7" stroke-width=".6"/>'+
      '<path d="M23 27.4l2.1-2 1.6 1.8-1.5 1.88zM26 29l2.5 2.65m-3-3.3-2.2 3.36" fill="#f4e3a1" stroke="#725c32" stroke-linecap="round" stroke-width=".7"/>'+
      '</svg>';
  }
  function piece(item,i,isBundle,selected,selectedBundle,interactive){
    const id=isBundle?item.id:item, what=isBundle?'bundle':'stick';
    const name=isBundle?'第 '+(i+1)+' 捆，10 根小棒':'第 '+(i+1)+' 根散棒';
    const wrap=interactive?'button':'span';
    return '<'+wrap+(interactive?' type="button"':' role="img"')+' class="pv-piece'+(isBundle?' pv-group':'')+'" data-place-value-'+what+'="'+id+
      '" aria-label="'+name+'"'+(interactive?' aria-pressed="'+(isBundle?selectedBundle===id:selected.has(id))+'"':'')+'>'+
      (isBundle?bundleGlyph(item)+'<small aria-hidden="true">10 根</small>':stickGlyph(id))+
      (interactive?'<span class="pv-mark" aria-hidden="true">✓</span>':'')+'</'+wrap+'>';
  }
  function zone(stable,sel,chosenBundle,group,interactive){
    const arr=group?stable.bundles:stable.loose, name=group?'整捆':'散棒';
    return '<section class="pv-zone" aria-label="'+name+'" data-place-value-zone="'+(group?'bundles':'loose')+'"><div class="pv-zone-head"><strong>'+name+
      '</strong><span>'+arr.length+(group?' 捆':' 根')+'</span></div>'+
      (arr.length?'<div class="pv-grid">'+arr.map((x,i)=>piece(x,i,group,sel,chosenBundle,interactive)).join('')+'</div>':
        '<p class="pv-empty" data-place-value-empty="'+(group?'bundles':'loose')+'">'+(group?'没有整捆':'没有散棒')+'</p>')+'</section>';
  }
  function renderBoard(host,opts={}){
    if(!host||typeof host!=='object'||!('innerHTML' in host)) return false;
    const q=read(opts?.solution);
    const base=q?renderKey(q)+'|'+String(opts.interactive!==false):'invalid';
    const previous=drawn.get(host);
    if(!q){
      if(previous?.base!==base) host.innerHTML=css+'<div data-place-value-board data-place-value-invalid="true"><p>还没有可读的小棒。</p></div>';
      drawn.set(host,{base,selection:''});
      return false;
    }
    const interactive=opts.interactive!==false,selection=interactive?namedRods(opts.selected,q):new Set();
    const hasExplicit=own(opts,'selectedBundleId')||own(opts,'selectedBundle');
    const explicit=own(opts,'selectedBundleId')?opts.selectedBundleId:opts.selectedBundle;
    const selectedItems=opts.selected instanceof Set?opts.selected:Array.isArray(opts.selected)?new Set(opts.selected):null;
    const chosenBundle=interactive?q.bundles.find(b=>hasExplicit?b.id===explicit:selectedItems?.has(b.id))?.id??null:null;
    const selected=ordered([...selection]).join(',')+'|'+(chosenBundle||'');
    if(previous?.base===base&&previous.selection===selected) return true;
    if(previous?.base===base&&interactive&&typeof host.querySelectorAll==='function'){
      const current=host.querySelectorAll('button[data-place-value-stick]');
      const bundles=host.querySelectorAll('button[data-place-value-bundle]');
      if(current.length===q.looseCount&&bundles.length===q.bundleCount){
        for(const button of current){
          const pressed=String(selection.has(button.getAttribute('data-place-value-stick')));
          if(button.getAttribute('aria-pressed')!==pressed) button.setAttribute('aria-pressed',pressed);
        }
        for(const button of bundles){
          const pressed=String(button.getAttribute('data-place-value-bundle')===chosenBundle);
          if(button.getAttribute('aria-pressed')!==pressed) button.setAttribute('aria-pressed',pressed);
        }
        drawn.set(host,{base,selection:selected,snapshot:q});
        return true;
      }
    }
    const active=host.ownerDocument?.activeElement;
    const inside=!!active&&!!host.contains?.(active);
    const selectedKind=inside&&active.hasAttribute?.('data-place-value-bundle')?'bundle':'stick';
    const prior=inside&&active.getAttribute?.('data-place-value-'+selectedKind);
    host.innerHTML=css+'<div data-place-value-board data-place-value-board-total="'+q.total+'" data-place-value-board-empty="'+(q.total===0)+'">'+
      '<div class="pv-zones">'+zone(q,selection,chosenBundle,true,interactive)+zone(q,selection,chosenBundle,false,interactive)+'</div></div>';
    drawn.set(host,{base,selection:selected,snapshot:q});
    if(interactive&&prior&&typeof host.querySelectorAll==='function'){
      const find=(kind,id)=>Array.from(host.querySelectorAll('button[data-place-value-'+kind+']'))
        .find(b=>b.getAttribute('data-place-value-'+kind)===id);
      let next=find(selectedKind,prior);
      if(!next&&selectedKind==='bundle'){
        const former=previous?.snapshot?.bundles.find(b=>b.id===prior);
        const released=former?.stickIds.find(id=>q.loose.includes(id));
        if(released) next=find('stick',released);
      } else if(!next){
        const now=q.bundles.find(b=>b.stickIds.includes(prior));
        if(now) next=find('bundle',now.id);
      }
      next?.focus?.({preventScroll:true});
    }
    return true;
  }

  const piecesCount=q=>q.bundleCount+' 捆，散有 '+q.looseCount+' 根';
  const places=q=>q.digits?
    '<div class="pv-place-grid" aria-label="按十位与个位读数">'+
    [['tens','十位','没有整捆'],['ones','个位','没有散棒']].map(([id,tag,empty])=>{
      const n=q.digits[id];
      return '<div class="pv-place" data-place-value-digit="'+id+'" data-place-value-value="'+n+'" data-place-value-zero="'+(n===0)+'"><span>'+
        tag+'</span><strong>'+n+'</strong><small>'+(n===0?empty:id==='tens'?n+' 个十':n+' 个一')+'</small></div>';
    }).join('')+'</div>':
    '<p class="pv-note" data-place-value-unpacked="true">散棒还没整理完，先不填位值格。</p>';
  const compare=(t)=>t?
    '<section class="pv-compare" data-place-value-transition="'+t.action.kind+'" aria-label="'+t.label+'前后对照">'+
      '<strong>'+t.label+'前后</strong><div class="pv-compare-grid">'+[['before','原来'],['after','现在']].map(([id,tag])=>{
        const q=t[id];
        return '<div class="pv-compare-cell" data-place-value-'+id+'="'+q.total+'"><small>'+tag+' · '+piecesCount(q)+'</small><strong>总数 '+q.total+' 根</strong></div>';
      }).join('')+'</div><p>还是同样的 '+t.before.total+' 根。</p></section>':'';
  function history(records){
    return '<section class="pv-history" aria-label="手动保存的读数与对照"><strong>我的取证</strong>'+
      (records.length?'<ol>'+records.map(rec=>{
        const q=rec.current,t=rec.transition;
        return '<li data-place-value-record="'+rec.number+'" data-place-value-record-kind="'+rec.kind+'">'+
          (t?t.label+'：'+piecesCount(t.before)+' → '+piecesCount(t.after)+'，前后都是 '+q.total+' 根。':
            piecesCount(q)+'；总数 '+q.total+' 根。')+'</li>';
      }).join('')+'</ol>':'<p class="pv-note">还没有手动记录。</p>')+'</section>';
  }
  function render(host,opts){
    if(!host||typeof host!=='object'||!('innerHTML' in host)) return false;
    const modelValue=model(opts),q=modelValue.current;
    const body=modelValue.ok?
      '<section data-place-value-evidence data-place-value-current="'+q.total+'" data-place-value-standard="'+q.standard+'"><div class="pv-header"><strong>整盘总数</strong>'+
        '<strong class="pv-total">'+q.total+'<small>根</small></strong>'+
        '</div><p class="pv-summary" data-place-value-count-bundle="'+q.bundleCount+'" data-place-value-count-loose="'+q.looseCount+'">'+piecesCount(q)+'</p>'+
        places(q)+compare(modelValue.transition)+history(modelValue.records)+(opts.showMethod===true?
          '<p class="pv-note pv-source"><a target="_blank" rel="noopener noreferrer" href="https://jyt.hunan.gov.cn/sjyt/jyzbc/zbczcwj/syjx/202506/t20250605_33692362.html">实验目录第 1 项</a> · 这里只摆 0 到 99。</p>':'')+'</section>':
      '<section data-place-value-evidence data-place-value-invalid="true"><p>还没有有效的当前读数。</p></section>';
    if(evidenceDrawn.get(host)!==body){host.innerHTML=css+body;evidenceDrawn.set(host,body);}
    return modelValue.ok;
  }

  function create(){
    const logged=[],signatures=new Set();
    function record(solution,options={}){
      const current=read(solution);
      if(!current||!options||typeof options!=='object') return f({ok:false,code:'invalid'});
      const t=options.transition==null?null:readTransition(options.transition,current);
      if(options.transition!=null&&!t) return f({ok:false,code:'invalid-transition'});
      const signature=recordKey(current,t);
      if(signatures.has(signature)) return f({ok:false,code:'duplicate'});
      if(logged.length>=MAX_RECORDS) return f({ok:false,code:'full'});
      const item=f({kind:t?'change':'view',current,transition:t});
      signatures.add(signature);logged.push(item);
      return f({ok:true,record:item});
    }
    function getRecords(){return f(logged.slice());}
    function clear(){const n=logged.length;logged.length=0;signatures.clear();return n;}
    return f({record,getRecords,clear,render:(host,opts={})=>render(host,{...opts,records:getRecords()})});
  }
  return f({model,render,renderBoard,create,MAX_RECORDS});
});
