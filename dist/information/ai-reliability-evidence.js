/* The reliability lab's SVG and evidence ledger. It renders a single Core snapshot; it never grades or casts a vote. */
(function expose(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(root)root.ReliabilityEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function build(){
  'use strict';
  const BOX=[416,292]; 
  const action=Object.freeze({exhibit:'展出',return:'复核',clarify:'补资料'});
  const truth=Object.freeze({exhibit:'可展出',return:'须退回',unknown:'资料不足'});
  const outcomes=Object.freeze({'correct-return':'正确退回','correct-exhibit':'正确展出',missed:'漏放','false-block':'误拦',unscored:'不计分'});
  const colors={paper:'#f8fcf6',ink:'#244740',dim:'#4a625d',wood:'#b78852',copper:'#835521',trim:'#6b8b80',
    exhibit:'#166449',return:'#8c5222',clarify:'#536773',miss:'#983926',block:'#744214'};
  const ESC=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const has=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
  const cleanId=id=>typeof id==='string'&&/^[A-B](?:0[1-9]|10|G)$/.test(id);
  const cleanStr=x=>typeof x==='string'?x:'';
  const key=([a,b],tool)=>tool==='a'?a:b;
  const toolKey=tool=>tool==='a'?'甲':'乙';

  function model(opt={}){
    if(!opt||typeof opt!=='object')return {ok:false,reason:'等待图签。'};
    const q=opt.solution??opt.state;
    if(!q||q.ok===false||!Array.isArray(q.cases)||q.cases.length!==11
       ||!Array.isArray(q.known)||q.known.length!==10||!q.unknown||!q.tools?.a||!q.tools?.b||!q.dataset?.id)
      return {ok:false,reason:'本套图签尚未齐。'};
    const prefix=q.dataset.id==='set1'?'A':q.dataset.id==='set2'?'B':null;
    if(!prefix||q.cases.some(x=>!cleanId(x?.id)||x.id[0]!==prefix||!has(action,x?.outputs?.a)||!has(action,x?.outputs?.b)||
        (x.id!==q.unknown.id&&!has(truth,x.truth)))
       ||!q.cases.some(x=>x.id===q.unknown.id)||new Set(q.cases.map(x=>x.id)).size!==11)
      return {ok:false,reason:'本套图签记录不一致。'};
    const checked=opt.checked===true||opt.revealed===true;
    const requested=opt.selected??opt.selectedId??opt.caseId;
    const selected=q.cases.some(x=>x.id===requested)?requested:null;
    const rows=q.cases.map(c=>{
      const unscored=c.id===q.unknown.id;
      const a=q.tools.a.byCase?.[c.id],b=q.tools.b.byCase?.[c.id];
      const chosen=c.id===selected;
      return {id:c.id,title:cleanStr(c.title),caption:cleanStr(c.caption),symbol:cleanStr(c.symbol),
        outputs:checked?[c.outputs.a,c.outputs.b]:null,unscored,chosen,
        truth:unscored?'unknown':checked?c.truth:null,
        results:checked?[has(outcomes,a)?a:null,has(outcomes,b)?b:null]:null,
        source:chosen&&(checked||opt.showEvidence===true)?cleanStr(c.evidence):null,
        criterion:chosen&&checked?cleanStr(c.criterion):null,
        archive:checked?cleanStr(c.evidence):null};
    });
    const tool=checked?[q.tools.a,q.tools.b].map(t=>({total:t.total,correct:t.correct,missed:t.missed,falseBlocked:t.falseBlocked,loss:t.loss})):null;
    return {ok:true,checked,rows,selected:rows.find(x=>x.chosen)||null,tool,
      dataset:{id:q.dataset.id,label:cleanStr(q.dataset.label),theme:cleanStr(q.dataset.theme)},
      winner:checked?q.comparison?.winner??null:null,
      interactive:opt.interactive!==false};
  }

  function short(s,width){
    let a='',w=0;
    for(const c of cleanStr(s)){
      const z=/[\u0000-\u00ff]/.test(c)?.58:1;
      if(w+z>width-1)return a+'…';
      a+=c;w+=z;
    }
    return a;
  }
  function actionMark(kind,x,y){
    const ink=colors[kind];
    if(kind==='exhibit')return '<circle cx="'+x+'" cy="'+y+'" r="4.1" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
    if(kind==='return')return '<path d="M'+x+' '+(y-4.5)+'l4.5 8h-9Z" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
    return '<path d="M'+x+' '+(y-4.5)+'l4.5 4.5 -4.5 4.5 -4.5 -4.5Z" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
  }
  // Same neutral printed index strokes as the physical 3D card.
  // Derived from the actual card Canvas paths; no closed, countable specimen
  // replicas are invented for the archived verification criteria.
  const INDEX_STROKES={
    "window":[["M205 132L205 91L232 62L255 62L279 91L279 132","outline",7,"round","round"],["M194 133L296 133","accent",6,"round","round"]],
    "bridge":[["M193 102L220 79L270 79L295 102","outline",7,"round","round"],["M199 120L223 126L259 121L290 127","accent",6,"round","round"]],
    "lantern":[["M275 99A32 38 0 1 1 211 99A32 38 0 1 1 275 99","outline",7,"butt","miter"],["M226 60L259 60L254 48L232 48L226 60","outline",7,"round","round"],["M242 139L242 145","accent",6,"round","round"]],
    "mountain":[["M189 132L217 100L233 109L255 66L294 132","outline",7,"round","round"],["M246 81L255 66L271 94","accent",6,"round","round"]],
    "chime":[["M207 66L286 66","outline",7,"round","round"],["M245 66L245 121","outline",7,"round","round"],["M219 90L272 90L263 116L229 116","outline",7,"round","round"],["M250 129A5 5 0 1 1 240 129A5 5 0 1 1 250 129","accent",5,"round","round"]],
    "leaf":[["M290 101A47 29 0 1 1 196 101A47 29 0 1 1 290 101","outline",7,"butt","miter"],["M194 128L215 117","accent",6,"round","round"]],
    "sail":[["M224 132L224 60L287 119L224 119","outline",7,"round","round"],["M204 133L273 133","accent",6,"round","round"]],
    "box":[["M199 92L245 69L286 90L246 113L199 92L199 123L245 141L286 119","outline",7,"round","round"],["M245 112L245 140","accent",6,"round","round"]],
    "fan":[["M202 65L226 57L254 68L282 99L247 132L202 65","outline",7,"round","round"],["M247 132L260 142","accent",6,"round","round"]],
    "board":[["M208 68L286 68L286 131L208 131L208 68","outline",7,"round","round"],["M221 86L239 86L239 102","accent",6,"round","round"]],
    "gray":[["M282 92A39 39 0 1 1 204 92A39 39 0 1 1 282 92","accent",7,"butt","miter"]],
    "ring":[["M286 96A40 40 0 1 1 206 96A40 40 0 1 1 286 96","outline",7,"butt","miter"],["M266 96A20 20 0 1 1 226 96A20 20 0 1 1 266 96","accent",6,"butt","miter"]],
    "flag":[["M218 134L218 56L263 61L276 77L260 88L218 80","outline",7,"round","round"],["M199 134L241 134","accent",6,"round","round"]],
    "wheels":[["M283 97A37 37 0 1 1 209 97A37 37 0 1 1 283 97","outline",7,"butt","miter"],["M209 134L288 134","accent",6,"round","round"]],
    "disc":[["M290 99A43 32 0 1 1 204 99A43 32 0 1 1 290 99","outline",7,"butt","miter"],["M255 99A8 8 0 1 1 239 99A8 8 0 1 1 255 99","accent",6,"butt","miter"]],
    "slider":[["M192 111L296 111","outline",7,"round","round"],["M222 108L222 80L261 80L261 108","outline",7,"round","round"],["M205 124L283 124","accent",6,"round","round"]],
    "ruler":[["M202 127L203 69L288 69L288 127","outline",7,"round","round"],["M220 121L269 121","accent",6,"round","round"]],
    "rail":[["M196 130L272 55","outline",7,"round","round"],["M217 140L293 65","outline",7,"round","round"],["M233 102L256 121","accent",6,"round","round"]],
    "rotor":[["M286 98A40 40 0 1 1 206 98A40 40 0 1 1 286 98","outline",7,"butt","miter"],["M255 98A9 9 0 1 1 237 98A9 9 0 1 1 255 98","accent",6,"butt","miter"],["M247 89L261 67L276 70","accent",6,"round","round"]],
    "chain":[["M270 104A34 18 0 1 1 202 104A34 18 0 1 1 270 104","outline",7,"butt","miter"],["M237 103L279 75","accent",6,"round","round"]],
    "gear":[["M279 98A33 33 0 1 1 213 98A33 33 0 1 1 279 98","outline",7,"butt","miter"],["M258 98A12 12 0 1 1 234 98A12 12 0 1 1 258 98","accent",5,"butt","miter"],["M273 75L290 68L294 82","outline",7,"round","round"]]
  };
  function artifact(m){
    const c=m.selected, symbol=c.symbol.toLowerCase(), gray=c.unscored;
    const p=gray?{surface:'#e6ebe3',outline:'#485d52',accent:'#788c82',stock:'#d7dfd4'}:
      m.dataset.id==='set2'?{surface:'#e9f2ef',outline:'#345e75',accent:'#688752',stock:'#dcebe9'}:
        {surface:'#f6edd7',outline:'#3a654f',accent:'#9b6236',stock:'#f1e2c4'};
    const strokes=INDEX_STROKES[gray?'gray':symbol]??[];
    const ink=strokes.map(([d,color,width,cap,join],i)=>'<path data-reliability-index-stroke="'+i+'" d="'+d+'" fill="none" stroke="'+p[color]+'" stroke-width="'+width+'" stroke-linecap="'+cap+'" stroke-linejoin="'+join+'"/>').join('');
    // Display the selected filing card itself, not a new physical model of
    // its catalogued object. Its measured facts still live in the archive.
    return '<g data-reliability-specimen="'+c.id+'" data-reliability-symbol="'+ESC(symbol)+'" data-reliability-index-card="true" aria-hidden="true">'
      +'<rect x="18.5" y="24" width="84" height="65" rx="3.5" fill="#a6b3a5"/>'
      +'<rect x="17" y="20" width="85" height="65.5" rx="3.5" fill="'+p.stock+'" stroke="#879c8c" stroke-width=".8"/>'
      +'<g transform="translate(20.3 23.3) scale(.232)">'
      +'<rect width="338" height="254" rx="3" fill="'+p.surface+'"/>'
      +'<rect width="338" height="19" fill="'+p.outline+'"/>'
      +'<rect x="31" y="159" width="274" height="4" fill="'+p.accent+'"/>'
      +'<g data-reliability-index-motif="true" transform="'+(gray?'translate(40 0)':'translate(63 10) scale(.9)')+'">'+ink
      +(gray?'<text x="243" y="113" font-size="63" font-weight="800" text-anchor="middle" fill="'+p.outline+'">?</text>':'')+'</g>'
      +'<text data-reliability-index-id="'+c.id+'" x="22" y="149" font-size="112" font-weight="880" fill="'+p.outline+'">'+c.id+'</text>'
      +Array.from({length:4},(_,i)=>'<rect x="'+(36+i*24)+'" y="202" width="13" height="'+(i%2===0?18:28)+'" fill="'+(i<3?p.accent:p.outline)+'"/>').join('')
      +'</g></g>';
  }
  function card(c,i,tool,X,m){
    const a=c.outputs?key(c.outputs,tool):null, outcome=m.checked&&!c.unscored&&c.results?key(c.results,tool):null;
    const isWrong=outcome==='missed'||outcome==='false-block';
    const attrs=' data-reliability-card="'+c.id+'" data-reliability-tool="'+tool+'"'+(a?' data-reliability-action="'+a+'"':'')
      +(c.unscored?' data-reliability-unscored="true"':'')+(outcome?' data-reliability-outcome="'+outcome+'"':'');
    const aria=toolKey(tool)+'，'+c.id+' '+c.title+'，'+(a?action[a]:'动作待核')+(c.unscored?'，资料不足，不计分':outcome?'，'+outcomes[outcome]:'');
    const click=m.interactive?' role="button" tabindex="0" aria-pressed="'+c.chosen+'"':'';
    if(c.unscored){
      return '<g class="re-proof-pick" transform="translate('+X+' 225)"'+attrs+click+' aria-label="'+ESC(aria)+'">'
        +'<path class="re-proof-focus" d="M0 0H166l9 8v15H0Z" fill="#f1f1e8" stroke="'+(c.chosen?'#155747':'#6c7b76')+'" stroke-width="'+(c.chosen?'2.2':'1.15')+'" stroke-dasharray="4 2"/>'
        +'<text x="9" y="15" font-size="11.8" font-weight="700">灰签？</text>'
        +(a?actionMark(a,65,11.7):'')+'<text x="76" y="15" font-size="11.4">'+(a==='exhibit'?'猜展出':a?action[a]:'待核')+'</text>'
        +'<text x="134" y="15" font-size="10.8" fill="'+colors.dim+'">不计分</text></g>';
    }
    const x=X+(i%5)*36,y=144+Math.floor(i/5)*37;
    const annotation=isWrong?(outcome==='missed'?'漏':'误'):a==='exhibit'?'展':a==='return'?'核':'待';
    return '<g class="re-proof-pick" transform="translate('+x+' '+y+')"'+attrs+click+' aria-label="'+ESC(aria)+'">'
      +'<rect x="1.2" y="3.2" width="31" height="31.5" rx="4" fill="#a9b1a1"/>'
      +'<rect class="re-proof-focus" width="32" height="31.5" rx="3.8" fill="'+
        (isWrong?(outcome==='missed'?'#fbe8df':'#f8edd8'):a==='exhibit'?'#faffee' :a?'#fdf4df':'#f8f9f0')+'" stroke="'+
        (c.chosen?'#1a6650':isWrong?colors[outcome==='missed'?'miss':'block']:'#718378')+'" stroke-width="'+(c.chosen?'2.25':'1.05')+'"/>'
      +'<path d="M4 3h22" stroke="#fffdf6" stroke-opacity=".9" stroke-width=".8"/>'
      +'<text x="16" y="12" font-size="11.2" font-weight="800" text-anchor="middle">'+c.id.slice(1)+'</text>'
      +(a?actionMark(a,8.2,23.1):'')
      +'<text x="'+(a?21:16)+'" y="26.4" font-size="11.2" font-weight="730" text-anchor="middle">'+annotation+'</text></g>';
  }
  function tray(m,tool,X,prefix){
    const result=key(m.tool??[],tool);
    return '<g data-reliability-tray="'+tool+'"><rect x="'+(X-8)+'" y="117" width="193" height="142" rx="9" fill="#89988a" opacity=".66"/>'
      +'<rect x="'+(X-8)+'" y="115" width="193" height="140" rx="8" fill="url(#'+prefix+'-wood)" stroke="#738577" stroke-width="1.3"/>'
      +'<rect x="'+(X-4)+'" y="138" width="184" height="112" rx="5" fill="#edf4e6" stroke="#8d9d8d" stroke-width="1"/>'
      +'<path d="M'+(X-4)+' 139h184" stroke="#fcfff5" stroke-width="1.4"/>'
      +'<rect x="'+(X+1)+'" y="121" width="26" height="14" rx="2.5" fill="#d8b582" stroke="#907651" stroke-width=".7"/>'
      +'<text x="'+(X+14)+'" y="132" font-weight="800" text-anchor="middle" font-size="11"> '+toolKey(tool)+'</text>'
      +(result?'<text x="'+(X+173)+'" y="132" text-anchor="end" font-size="11" font-weight="740"'
        +(!m.selected?' data-reliability-overview="'+tool+'" data-correct="'+ESC(result.correct)+'" data-total="'+ESC(result.total)+'" data-loss="'+ESC(result.loss)+'"':'')+'>'
        +(!m.selected?'正确 '+ESC(result.correct)+' / '+ESC(result.total)+' · 损失 '+ESC(result.loss):'核对 '+ESC(result.correct)+' / '+ESC(result.total))+'</text>':'')
      +m.rows.filter(c=>!c.unscored).map((c,i)=>card(c,i,tool,X,m)).join('')
      +m.rows.filter(c=>c.unscored).map(c=>card(c,0,tool,X,m)).join('')+'</g>';
  }
  function diagram(m,prefix='re-proof'){
    if(!m?.ok||!/^[-\w]+$/.test(prefix))return '';
    const c=m.selected, topTruth=c&&m.checked&&!c.unscored?truth[c.truth]:null;
    return '<defs><linearGradient id="'+prefix+'-floor" x2="0" y2="1"><stop stop-color="#fafff7"/><stop offset="1" stop-color="#e6f0e5"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-wood" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f2e7c9"/><stop offset="1" stop-color="#bfaa82"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-wall" x2="0" y2="1"><stop stop-color="#f9fff9"/><stop offset="1" stop-color="#d9e8dc"/></linearGradient>'
      +'</defs><style>.re-proof-pick[role=button]{cursor:pointer}.re-proof-pick:focus-visible .re-proof-focus{stroke:#0a4761;stroke-width:2.8}</style>'
      +'<rect width="416" height="292" rx="13" fill="url(#'+prefix+'-floor)"/>'
      +'<g font-family="system-ui, sans-serif" font-variant-numeric="tabular-nums" fill="'+colors.ink+'">'
      +'<rect x="14" y="11" width="388" height="92" rx="10" fill="#aab9a7" opacity=".51"/>'
      +'<rect x="14" y="9" width="388" height="92" rx="9" fill="url(#'+prefix+'-wall)" stroke="#879c8c" stroke-width="1.1"/>'
      +'<path d="M22 17h371M22 18v75" stroke="#fafff4" stroke-width="2"/>'
      +(c?artifact(m):'')
      +'<rect x="109" y="21" width="281" height="66" rx="5" fill="#fffdf3" stroke="#a0b0a0" stroke-width="1"/>'
      +'<text x="121" y="41" font-size="11.8" fill="'+colors.dim+'">'
      +ESC(short(m.dataset.label,12))+(c?'　·　'+c.id:'')+'</text>'
      +'<text x="121" y="61" font-size="16.2" font-weight="780"'+(c?' data-reliability-selected-label="'+c.id+'"':'')+'>'
      +ESC(c?short(c.title,16):m.checked?'核对总览':'选择图签')+'</text>'
      +(c?'<text x="121" y="77" font-size="11.3" fill="'+colors.dim+'">'+ESC(topTruth?'馆藏基准：'+topTruth:c.unscored?'资料不足 · 不计分':'核对本张图签')+'</text>':'')
      +tray(m,'a',16,prefix)+tray(m,'b',215,prefix)
      +actionMark('exhibit',24,273)+'<text x="35" y="277" font-size="12.4">展出</text>'
      +actionMark('return',88,273)+'<text x="99" y="277" font-size="12.4">退回复核</text>'
      +actionMark('clarify',181,273)+'<text x="193" y="277" font-size="12.4">补资料</text>'
      +(m.checked?'<text x="406" y="277" text-anchor="end" font-size="11.4" fill="'+colors.dim+'">漏：漏放　误：误拦</text>':'')+'</g>';
  }

  const draws=new WeakMap(),controls=new WeakMap();
  let serial=0;
  function attr(node,k,v){if(node.getAttribute?.(k)!==String(v))node.setAttribute(k,String(v));}
  function renderDiagram(svg,opt={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model(opt),was=draws.get(svg),p=was?.p||'re-proof'+ ++serial,html=diagram(m,p);
    attr(svg,'role',m.interactive?'group':'img');
    attr(svg,'viewBox','0 0 '+BOX.join(' '));
    const label=m.ok?m.dataset.label+'的虚构图签：甲及乙各有十张可核图签和一张灰签。圆为展出，三角为退回复核，菱形为补资料。'
       +(m.checked?'备注漏表示漏放，误表示误拦。':'工具动作不等于馆藏基准。')
       +(m.interactive?' 可按 Tab、回车或空格选签。':''):m.reason;
    attr(svg,'aria-label',label);
    if(was?.html!==html){
      const focus=svg.ownerDocument?.activeElement;
      const prior=svg.contains?.(focus)?focus?.closest?.('[data-reliability-card]'):null;
      const tool=prior?.getAttribute('data-reliability-tool'),id=prior?.getAttribute('data-reliability-card');
      svg.innerHTML=html;
      if(m.interactive&&cleanId(id)&&['a','b'].includes(tool)){
        const same=Array.from(svg.querySelectorAll?.('[data-reliability-card]')||[]).find(
          node=>node.getAttribute('data-reliability-card')===id&&node.getAttribute('data-reliability-tool')===tool);
        same?.focus?.({preventScroll:true});
      }
      draws.set(svg,{p,html});
    }
    return m.ok;
  }
  function bindDiagram(svg,select){
    if(!svg||typeof select!=='function'||typeof svg.addEventListener!=='function')return ()=>{};
    controls.get(svg)?.();
    const click=e=>{
      const n=e.target?.closest?.('[data-reliability-card]');
      if(!n||!svg.contains?.(n)||e.defaultPrevented||n.getAttribute('role')!=='button')return;
      const id=n.getAttribute('data-reliability-card'),tool=n.getAttribute('data-reliability-tool');
      if(!cleanId(id)||!['a','b'].includes(tool))return;
      if(e.type==='keydown'){
        if(!['Enter',' '].includes(e.key)||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
        e.preventDefault();
      }
      select(id,tool);
    };
    svg.addEventListener('click',click);svg.addEventListener('keydown',click);
    const stop=()=>{
      svg.removeEventListener('click',click);svg.removeEventListener('keydown',click);
      if(controls.get(svg)===stop)controls.delete(svg);
    };
    controls.set(svg,stop);return stop;
  }
  function tableData(m,{extended=false}={}){
    const heads=['编号','展品图签',...(extended?['图签原文']:[]),'甲的动作','乙的动作','纳入正确率'];
    if(m.checked)heads.push('馆藏基准','甲核对','乙核对',...(extended?['档案原文']:[]));
    const rows=m.rows.map(c=>{
      const cells=[c.id,c.title,...(extended?[c.caption]:[]),c.outputs?action[c.outputs[0]]:'待核',c.outputs?action[c.outputs[1]]:'待核',c.unscored?'不计：资料不足':'计入'];
      if(m.checked)cells.push(truth[c.truth]||'',c.unscored?'不计分':outcomes[c.results?.[0]]||'',
        c.unscored?'不计分':outcomes[c.results?.[1]]||'',...(extended?[c.archive]:[]));
      return {id:c.id,unscored:c.unscored,cells};
    });
    return {heads,rows};
  }
  function markup(m){
    if(!m?.ok)return '<p>'+ESC(m?.reason||'等待图签。')+'</p>';
    const {heads,rows}=tableData(m);
    const p=m.selected;
    return (p?'<section class="re-proof-origin" data-reliability-source="'+p.id+'"><p><b>'+p.id+'　'+ESC(p.title)
      +'</b></p><p>图签原文：'+ESC(p.caption)+'</p>'+(p.source?'<p>馆藏材料：'+ESC(p.source)+'</p>':'')
      +(p.criterion?'<p>核对依据：'+ESC(p.criterion)+'</p>':'')+'</section>':'')
      +'<div class="re-proof-table" style="max-width:100%;overflow-x:auto" tabindex="0" role="region" aria-label="图签审核记录">'
      +'<table><caption>'+ESC(m.dataset.label)+'：十张可核图签；灰签不计正确率。</caption><thead><tr>'
      +heads.map(s=>'<th scope="col">'+ESC(s)+'</th>').join('')+'</tr></thead><tbody>'
      +rows.map(r=>'<tr data-reliability-ledger-row="'+r.id+'"'+(r.unscored?' data-reliability-unscored="true"':'')+'>'
        +r.cells.map((s,i)=>i?'<td>'+ESC(s)+'</td>':'<th scope="row">'+ESC(s)+'</th>').join('')+'</tr>').join('')
      +'</tbody></table></div>';
  }
  const lastMarkup=new WeakMap();
  function render(host,opt={}){
    if(!host)return false;
    const m=model(opt),html=markup(m);
    // The lab removes the hidden ledger on reset; matching markup can still be detached.
    if(lastMarkup.get(host)!==html||host.firstElementChild===null){host.innerHTML=html;lastMarkup.set(host,html);}
    return m.ok;
  }
  const quote=s=>{let t=String(s??'');if(/^[\t\r\n ]*[=+\-@]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
  function csv(opt={}){
    const m=model(opt);
    if(!m.ok)return '';
    const {heads,rows}=tableData(m,{extended:true});
    return [heads,...rows.map(r=>r.cells)].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
  }
  return Object.freeze({model,diagram,renderDiagram,bindDiagram,render,markup,csv});
});

