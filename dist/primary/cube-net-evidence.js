/* 正方体展开图的证据卡。折叠、预测和已记录事件由主控提供；这里不做折叠。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.CubeNetEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function cubeNetEvidence(){
  'use strict';
  const cache=new WeakMap(),labels=['A','B','C','D','E','F'];
  const words={adjacent:'相邻',opposite:'相对'};
  const available=x=>labels.includes(x);
  const isPair=v=>Array.isArray(v)&&v.length===2&&v[0]!==v[1]&&v.every(available);
  const labelGuess=s=>typeof s==='string'&&Object.hasOwn(words,s)?s:null;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");

  function axis(v){
    if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))return null;
    const a=v.map(n=>Math.round(n));
    if(a.some((n,i)=>Math.abs(n-v[i])>1e-8)||a.reduce((t,n)=>t+Math.abs(n),0)!==1)return null;
    return a;
  }
  function axes(faces){
    if(!Array.isArray(faces)||faces.length!==6)return null;
    const out=new Map();
    for(const p of faces){
      const a=axis(p?.normal);
      if(!a||!available(p?.id)||out.has(p.id))return null;
      out.set(p.id,a);
    }
    return out;
  }
  const components=n=>Array.isArray(n)?n.length:Number.isSafeInteger(n)?n:null;
  const axisName=v=>v.map((x,i)=>x?(x>0?'+':'−')+'XYZ'[i]:'').join('');
  const dot=(a,b)=>a.reduce((t,n,i)=>t+n*b[i],0);
  function collisions(a){
    const m=new Map();
    for(const [id,v] of a.entries()){
      const name=axisName(v);
      if(!m.has(name))m.set(name,[]);
      m.get(name).push(id);
    }
    return [...m.entries()].filter(([,ids])=>ids.length>1).map(([normal,ids])=>({normal,ids:ids.slice().sort()}));
  }
  function layoutReason(a){
    const fs=a?.faces;
    if(!Array.isArray(fs)||fs.length!==6)return '请先放满六个正方形。';
    const n=components(a.components);
    if(n!==null&&n>1)return '这些方格没有沿边连成一片。';
    if(['disconnected','not-connected','unconnected'].includes(a.reason))return '这些方格没有沿边连成一片。';
    if(a.hasHole===true||['hole','holes'].includes(a.reason))return '这张布局有围起来的空格，先检查边的连接。';
    if(a.hasCycle===true||['cycle','cyclic','loop'].includes(a.reason))return '平面连接中出现闭环，不能按这套铰链折。';
    if(a.reason==='invalid-layout')return '有方格位置或字母不符合规则，请检查每格和每个字母是否只用一次。';
    return null;
  }

  // Retain the exact six labelled squares from an explicit saved layout.
  // Legacy records still have their result text, but no invented picture.
  function savedLayout(raw){
    if(!Array.isArray(raw)||raw.length!==6)return null;
    const ids=new Set(),cells=new Set(),layout=[];
    for(const p of raw){
      if(!p||!available(p.id)||ids.has(p.id)||!Number.isInteger(p.x)||!Number.isInteger(p.y)||
        Math.abs(p.x)>3||Math.abs(p.y)>3||cells.has(p.x+','+p.y))return null;
      ids.add(p.id);cells.add(p.x+','+p.y);layout.push(Object.freeze({id:p.id,x:p.x,y:p.y}));
    }
    return Object.freeze(layout.sort((a,b)=>a.id.localeCompare(b.id)));
  }

  // History is only made from explicit prior witness records that the controller supplies.
  // Do not turn the current guess, a drag, or an invalid DOM token into a completed record.
  function logRows(seq){
    const out=[];
    for(const item of Array.isArray(seq)?seq.slice(-12):[]){
      const pair=item?.pair??item?.selected;
      const g=labelGuess(item?.prediction??item?.guess),v=item?.verdict??item?.relation;
      const r=v==='conflict'?'conflict':labelGuess(v);
      // History arrays represent explicit saved checks. An explicit unverified entry
      // can be passed during controller transitions; never display it as a result.
      if(item?.verified===false||!isPair(pair)||!g||!r)continue;
      const numbered=Object.hasOwn(item,'layoutNumber'),n=item.layoutNumber;
      if(numbered&&(!Number.isInteger(n)||n<1||n>999999))continue;
      const layout=numbered?savedLayout(item.layout):null;
      out.push({pair:pair.slice(),guess:g,verdict:r,...(numbered?{layoutNumber:n}:{}),...(layout?{layout}:{})});
    }
    return out;
  }

  function model({analysis,selected=[],prediction=null,revealed=false,foldAngle=0,foldReached=false,invalidLayoutCheck=false,history}={}){
    const ids=Array.isArray(analysis?.faces)?analysis.faces.map(p=>p?.id).filter(available):[];
    const marks=Array.isArray(selected)?[...new Set(selected.filter(v=>available(v)&&ids.includes(v)))].slice(0,2):[];
    const guess=labelGuess(prediction);
    const logs=revealed===true&&foldReached===true&&foldAngle===90&&!!guess&&isPair(marks)?logRows(history):[];
    const base={selected:marks,prediction:guess,history:[]};
    const canExplain=analysis?.valid===false||(!analysis?.ok&&Array.isArray(analysis?.faces));
    const issue=canExplain?layoutReason(analysis):null;
    // This *separate* user action explains a bad flat connection, never a face relation.
    if(revealed===true&&invalidLayoutCheck===true&&issue)
      return {...base,status:'layout-diagnostic',verdict:null,heading:'布局先要修一修',
        detail:issue,aside:'这是平面连接检查，还没有折到 90°。'};
    const atEnd=foldReached===true&&foldAngle===90;
    if(!atEnd){
      if(!isPair(marks))return {...base,status:'mark',verdict:null,heading:'要预测面关系，先选两个不同的面',detail:'可点方格，也可按主控键盘提示。只检查整个布局，可以先折起来。'};
      if(!guess)return {...base,status:'predict',verdict:null,heading:'先猜相邻，还是相对？',detail:'检查面关系前先留一条预测；只检查布局可直接折叠。'};
      return {...base,status:'fold',verdict:null,heading:'折到 90° 再取证',detail:'平面上挨不挨着，不能直接当作空间结论。'};
    }
    if(revealed!==true)return {...base,status:'reveal',verdict:null,heading:'可以检查折叠结果了',detail:'点击检查才显示六面是否各占一处；选面关系还要先做预测。'};

    if(analysis?.foldable===false)return {...base,status:'unavailable',verdict:null,
      heading:'现在还不能检查空间关系',detail:'这个布局还不能折到 90°，先检查平面连接。'};
    // If the controller supplied displayed poses, malformed or mid-fold
    // normals cannot be replaced with the mathematical 90° target preview.
    const displayedPose=Array.isArray(analysis?.faces)&&analysis.faces.some(p=>p?.normal!==undefined);
    const normals=axes(displayedPose?analysis.faces:analysis?.targets);
    if(!normals||typeof analysis?.valid!=='boolean')
      return {...base,status:'unavailable',verdict:null,heading:'没有可用的空间证据',detail:'没有拿到六个终态朝向，不能给出结论。'};
    const duplicate=collisions(normals);
    if(duplicate.length&&analysis.valid===false)
      return {...base,history:logs,status:'conflict',layout:'conflict',verdict:'conflict',heading:'有字母挤在同一个面位',
        conflicts:duplicate,detail:'下面同组的面朝着同一个目标面。这个布局不能折成完整正方体。'};
    if(!analysis.valid||duplicate.length)
      return {...base,status:'unavailable',verdict:null,heading:'没有可用的相邻／相对结论',
        detail:'这次终态没有六个分别占位的面。'};
    if(!isPair(marks)||!guess)return {...base,status:'layout-valid',layout:'valid',verdict:null,
      heading:'六个面各占一个面位',detail:'这张展开图能折成正方体。',
      aside:isPair(marks)?'下一步：猜这两面相邻还是相对，再检查。':'下一步：标记两个面，再预测它们的关系。'};
    const av=normals.get(marks[0]),bv=normals.get(marks[1]);
    const d=dot(av,bv),actual=d===0?'adjacent':d===-1?'opposite':null;
    if(!actual)return {...base,status:'unavailable',verdict:null,heading:'没有可用的空间证据',detail:'这两个终态朝向未能判定。'};
    const correct=actual===guess;
    return {...base,history:logs,status:'revealed',layout:'valid',verdict:actual,correct,pair:marks.map(id=>({id,normal:axisName(normals.get(id))})),
      heading:marks.join('、')+' 折好后'+words[actual],
      detail:actual==='adjacent'?'两个面朝向互相垂直，所以共享正方体的一条棱。':
        '两面沿同一条轴、朝向相反，所以是隔着正方体的一对面。',
      aside:correct?'与你的预测一致。':'与你的预测不同。再转一转，找两个面的朝向。'};
  }

  const css={
    wrap:'padding:.76rem .85rem;border:1px solid #c5d8e5;background:#f2f8fd;border-radius:12px;color:#214353;min-width:0;overflow-wrap:anywhere',
    row:'display:flex;gap:.42rem;align-items:center;flex-wrap:wrap;min-width:0',
    tag:'display:inline-flex;align-items:center;justify-content:center;width:1.69rem;height:1.69rem;border-radius:.38rem;border:1px solid #a0c4d5;background:#fff;color:#195576;font-weight:800',
    panel:'background:white;border:1px solid #bdd6e6;border-radius:9px;padding:.63rem .68rem;margin-top:.56rem',
    p:'margin:.31rem 0;line-height:1.45;overflow-wrap:anywhere'
  };
  function badge(id){
    return '<span class="cube-net-evidence__letter" style="'+css.tag+'">'+esc(id)+'</span>';
  }
  // This is the saved flat paper net, not a view or copy of the current
  // 3D model. One drawn square corresponds to one recorded labelled cell.
  function historyLayout(row){
    if(!row.layout)return '';
    const colors=['#f1eadc','#dceddd','#f6e2ce','#dcebed','#ebdfeb','#e4e9f7'],
      l=Math.min(...row.layout.map(f=>f.x)),r=Math.max(...row.layout.map(f=>f.x)),
      t=Math.min(...row.layout.map(f=>f.y)),b=Math.max(...row.layout.map(f=>f.y)),
      w=r-l+1,h=b-t+1,label='保存布局 '+row.layoutNumber+'：'+row.layout.map(f=>f.id+'（'+f.x+'，'+f.y+'）').join('；');
    const cells=row.layout.map(f=>{
      const x=(f.x-l)*32,y=(f.y-t)*32,marked=row.pair.includes(f.id);
      return '<g data-net-history-cell="'+f.id+'" data-x="'+f.x+'" data-y="'+f.y+'" data-marked="'+marked+'">'+
        '<rect x="'+(x+1)+'" y="'+(y+1)+'" width="30" height="30" rx="2" fill="'+colors[labels.indexOf(f.id)]+'" stroke="'+(marked?'#9f4226':'#8aaebb')+'" stroke-width="'+(marked?'2.2':'1.2')+'"/>'+
        '<text x="'+(x+16)+'" y="'+(y+16)+'" font-family="Arial,sans-serif" font-size="20" font-weight="700" fill="#183946" text-anchor="middle" dominant-baseline="central">'+f.id+'</text></g>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" data-net-history-layout="'+row.layoutNumber+'" role="img" aria-label="'+esc(label)+'" viewBox="0 0 '+(w*32)+' '+(h*32)+'" width="'+(w*30)+'" height="'+(h*30)+'" style="display:block;max-width:100%;height:auto;flex:none">'+cells+'</svg>';
  }
  function render(host,options={}){
    if(!host||typeof host.setAttribute!=='function')return;
    const q=model(options),parts=[],add=s=>parts.push(s);
    // Let the keyboard/assistive technology user hear validation without moving
    // focus out of the main editor or duplicating a set of controls.
    host.setAttribute('aria-live','polite');
    host.setAttribute('aria-atomic','true');
    add('<section class="cube-net-evidence" aria-label="预测与折叠证据" style="'+css.wrap+'" data-net-evidence="'+q.status+'">');
    add('<div style="'+css.row+'">');
    const partsOfMarks=Array.from({length:2},(_,i)=>{
      const mark=q.selected[i],caption='标记 '+(i+1)+(mark?'：'+mark:'：未选');
      return '<span role="group" style="'+css.row+'" data-net-mark="'+(i+1)+'" data-face="'+(mark??'')+'" aria-label="'+caption+'"><span aria-hidden="true">标记 '+(i+1)+'</span>'+badge(mark??'—')+'</span>';
    });
    add(partsOfMarks.join(''));
    add('<span style="margin-left:.28rem;font-weight:700" data-net-prediction="'+(q.prediction??'')+'">'+
       (q.prediction?'我猜：'+words[q.prediction]:'还没预测')+'</span></div>');
    add('<div style="'+css.panel+'" data-net-reason="'+q.status+'"'+(q.layout?' data-net-layout="'+q.layout+'"':'')+
      (q.verdict?' data-net-verdict="'+q.verdict+'"':'')+'>');
    add('<h3 style="margin:0 0 .23rem;font-size:1rem;line-height:1.3">'+esc(q.heading)+'</h3>');
    if(q.pair){
      add('<p style="'+css.p+';color:#426576">六个面各占一个面位。</p>');
      add('<p style="'+css.row+';margin:.35rem 0" aria-label="终态面朝向" data-net-pair="'+q.pair.map(v=>v.id).join(' ')+'">');
      for(const p of q.pair)add(badge(p.id)+'<span data-net-normal="'+p.id+'" data-axis="'+p.normal+'">面朝 '+p.normal+'</span>');
      add('</p>');
    }
    if(q.conflicts){
      add('<div style="display:grid;gap:.3rem" data-net-conflicts="true">');
      for(const group of q.conflicts){
        add('<div style="'+css.row+'" data-net-conflict="'+group.ids.join(' ')+'" data-axis="'+group.normal+'">'+
            group.ids.map(badge).join('')+'<strong>同一目标面 · '+group.normal+'</strong></div>');
      }
      add('</div>');
    }
    add('<p style="'+css.p+'">'+esc(q.detail)+'</p>');
    if(q.aside)add('<p style="'+css.p+';color:#426576">'+esc(q.aside)+'</p>');
    add('</div>');
    if(q.history.length){
      add('<section data-net-history="true" aria-label="保存的预测与结果" style="'+css.panel+'"><h3 style="margin:0;font-size:.95rem">已记录的对照</h3><ul style="padding-left:1.25em;margin:.35rem 0 0">');
      const restore=Array.isArray(options.restoreLayoutNumbers)?new Set(options.restoreLayoutNumbers):new Set(),offered=new Set();
      for(const row of q.history){
        let thumb=historyLayout(row);
        if(thumb&&restore.has(row.layoutNumber)&&!offered.has(row.layoutNumber)){
          offered.add(row.layoutNumber);
          thumb='<button type="button" data-net-restore-layout="'+row.layoutNumber+'" aria-label="恢复布局 '+row.layoutNumber+' 到拼摆台，重新折叠核对" style="max-width:100%;min-width:0;display:inline-flex;flex-direction:column;align-items:center;gap:.22rem;padding:.32rem">'+thumb+
            '<span style="font-size:.82em;line-height:1.25">恢复布局</span></button>';
        }
        add('<li data-net-history-row="true" style="'+css.p+'"><div style="'+css.row+'">'+thumb+'<span data-net-history-description="true">'+
          (row.layoutNumber===undefined?'':'布局 '+row.layoutNumber+' · ')+row.pair.join('、')+'：预测'+words[row.guess]+
          (row.verdict==='conflict'?'，折后发生面位冲突。':'，折后'+words[row.verdict]+'。')+'</span></div></li>');
      }
      add('</ul></section>');
    }
    add('</section>');
    const markup=parts.join('');
    if(cache.get(host)!==markup){host.innerHTML=markup;cache.set(host,markup);}
    host.setAttribute('data-net-evidence-state',q.status);
    return q;
  }
  return Object.freeze({model,render});
});
