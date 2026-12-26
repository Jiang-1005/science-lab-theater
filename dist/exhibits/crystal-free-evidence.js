/* Conventional cubic-cell evidence. Counts come from the selected cell ledger,
 * never from rendered symbols, apparent diameter, a slice or a neighbor grid. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.CrystalFreeEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const parts=['corner','edge','face','body'];
  const section={corner:'顶点',edge:'棱心',face:'面心',body:'体心'};
  const names={nacl:'氯化钠',sc:'简单立方',bcc:'体心立方',fcc:'面心立方'};
  const species={Na:'Na⁺',Cl:'Cl⁻',X:'X'};
  const C={paper:'#f8fcfc',ink:'#254a53',muted:'#496971',face:'#e1f3f2',line:'#356f79',neighbor:'#829da1',na:'#f4c27f',cl:'#a5e2d6',x:'#c7ddee',focus:'#8b4028'};
  const finite=Number.isFinite;
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(x,d=4)=>finite(x)?String(+x.toFixed(d)):'—';
  const W=344,H=270;
  const theta=34*Math.PI/180,phi=25*Math.PI/180;
  const sr=Math.sin(theta),cr=Math.cos(theta),sp=Math.sin(phi),cp=Math.cos(phi);
  // Keep the original full 27-position diagram. A separate fixed orthographic
  // direction for the three abstract structures separates their counting marks
  // without moving a model point, changing scale ratios, or reducing glyphs.
  const xTheta=25*Math.PI/180,xPhi=10*Math.PI/180;
  const xsr=Math.sin(xTheta),xcr=Math.cos(xTheta),xsp=Math.sin(xPhi),xcp=Math.cos(xPhi);
  const origin=[0,0,0];
  const blockCells=[origin,[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1]];
  const neighborCells=[origin,[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]];
  const v3=a=>Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>finite(a[i]))?a:null;

  function fractions(f){
    return f&&Number.isSafeInteger(f.numerator)&&f.numerator>=0&&Number.isSafeInteger(f.denominator)&&f.denominator>0?
      f.denominator===1?String(f.numerator):f.numerator+'/'+f.denominator:null;
  }
  function structureOf(q){
    for(const key of [q?.structure,q?.params?.structure,q?.layout?.structure,q?.preset,q?.params?.preset]){
      if(typeof key==='string'&&names[key.toLowerCase()])return key.toLowerCase();
    }
    return null;
  }
  function model(state={}){
    const q=state.solution,kind=structureOf(q);
    const a=q?.params?.a??q?.a??q?.edgeNm,volume=q?.volumeNm3??q?.volume??q?.geometry?.volumeNm3;
    if(!q||q.ok!==true||!kind||!finite(a)||a<=0||!Array.isArray(q.ledger)||q.ledger.length!==4||!q.totals)return {ok:false};
    const ledger=parts.map(k=>{
      const r=q.ledger.find(x=>x.kind===k),f=fractions(r?.fraction),n=fractions(r?.contribution);
      if(!r||!Number.isSafeInteger(r.count)||r.count<0||!n||!f||r.count>0&&!species[r.element])return null;
      return {row:k,count:r.count,element:species[r.element]??null,share:f,total:n};
    });
    if(ledger.some(x=>!x))return {ok:false};
    const raw=(q.sites??q.selectedSites??q.cell?.sites);
    if(!Array.isArray(raw))return {ok:false};
    const sites=raw.map(r=>{
      const pos=v3(r.position),k=r.kind??r.location??parts[(r.phase??0)-1],e=r.element??r.species;
      if(!pos||pos.some(x=>x<-.5||x>.5)||!parts.includes(k)||!species[e])return null;
      return {p:pos,k,e};
    });
    if(sites.some(x=>!x))return {ok:false};
    const total=kind==='nacl'?(Number.isSafeInteger(q.totals.Na)&&Number.isSafeInteger(q.totals.Cl)?[q.totals.Na,q.totals.Cl]:null):
      Number.isSafeInteger(q.totals.X)?q.totals.X:null;
    if(total===null)return {ok:false};
    const layout=state.layout?.ok===true?state.layout:null;
    const n=layout?.mode??state.neighborView??false;
    const mode=n==='neighbors'?'neighbors':n===true||n===2||n==='block'||n==='2x2x2'||n==='2×2×2'||n==='expanded'?'block':'single';
    const neighbors=mode!=='single';
    const offsets=layout?.cells?.length?layout.cells.map(c=>v3(c.offset)).filter(Boolean):mode==='neighbors'?neighborCells:mode==='block'?blockCells:[origin];
    const highlight=typeof state.highlight==='number'?parts[state.highlight-1]:state.highlight;
    const phase=Number.isInteger(state.revealThrough)?state.revealThrough:Number.isInteger(state.phase)?state.phase:0;
    const all=state.revealed===true||phase>=5;
    const focus=parts.includes(highlight)?highlight:null;
    return {ok:true,kind,a,volume,ledger,sites,total,neighbors,offsets,mode,frame:fit(offsets,a,kind),highlight:focus,
      hasFocus:!!focus&&sites.some(s=>s.k===focus),all,upto:all?4:Math.max(0,Math.min(4,phase)),sliced:!!state.slice,formulaUnits:q.formulaUnits};
  }

  const orth=([x,y,z])=>[cr*x-sr*z, -sr*sp*x+cp*y-cr*sp*z,sr*cp*x+sp*y+cr*cp*z];
  const abstractOrth=([x,y,z])=>[xcr*x-xsr*z,-xsr*xsp*x+xcp*y-xcr*xsp*z,xsr*xcp*x+xsp*y+xcr*xcp*z];
  const axesFor=kind=>kind==='nacl'?orth:abstractOrth;
  function fit(offsets,a,kind){
    const axes=axesFor(kind);
    let xl=Infinity,xh=-Infinity,yl=Infinity,yh=-Infinity;
    for(const [i,j,k] of offsets)for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      const [u,v]=axes([i+x,j+y,k+z]);
      xl=Math.min(xl,u);xh=Math.max(xh,u);yl=Math.min(yl,v);yh=Math.max(yh,v);
    }
    return {x:(xl+xh)/2,y:(yl+yh)/2,s:Math.min(236/(xh-xl),156/(yh-yl))*a/.8};
  }
  function project(p,m){
    // Use the same px/nm within a view mode. Neighbor mode enlarges the
    // composition with a documented zoom-out; counts never use projection.
    const [u,v,d]=axesFor(m.kind)(p),f=m.frame;
    return [172+f.s*(u-f.x),135-f.s*(v-f.y),d];
  }
  const point=(p,m)=>project(p,m).slice(0,2).map(x=>fmt(x,4)).join(' ');
  function cube(c){
    const out=[];
    for(let axis=0;axis<3;axis++)for(let a of [-.5,.5])for(let b of [-.5,.5]){
      const x=[0,0,0],y=[0,0,0];
      x[axis]=-.5;y[axis]=.5;
      x[(axis+1)%3]=y[(axis+1)%3]=a;
      x[(axis+2)%3]=y[(axis+2)%3]=b;
      out.push([x.map((v,i)=>v+c[i]),y.map((v,i)=>v+c[i])]);
    }
    return out;
  }
  function mark(x,y,e,c=6,colors){
    const configured=colors?.[e],fill=typeof configured==='string'&&/^#[0-9a-f]{6}$/i.test(configured)
      ?configured:(e==='Na'?C.na:e==='Cl'?C.cl:C.x);
    return e==='Cl'?'<circle cx="'+x+'" cy="'+y+'" r="'+c+'" fill="'+fill+'" stroke="#2f6c70" stroke-width="1.7"/>':
      e==='Na'?'<path d="M '+(x-c)+' '+y+'l'+c*.45+' '+(-c*.91)+'h'+c*1.1+'l'+c*.45+' '+c*.91+'l'+(-c*.45)+' '+c*.91+'h'+(-c*1.1)+'Z" fill="'+fill+'" stroke="#794920" stroke-width="1.65"/>':
      '<path d="M'+x+' '+(y-c)+'L'+(x+c)+' '+y+'L'+x+' '+(y+c)+'L'+(x-c)+' '+y+'Z" fill="'+fill+'" stroke="#3f627c" stroke-width="1.65"/>';
  }
  const at=(p,m)=>project(p,m).map(n=>+n.toFixed(4));
  function diagram(m,colors){
    if(!m?.ok)return '';
    const empty='<rect width="'+W+'" height="'+H+'" rx="12" fill="'+C.paper+'"/>';
    const edge=(e,style)=>'<path d="M'+point(e[0],m)+'L'+point(e[1],m)+'" fill="none" '+style+'/>';
    const top=[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]];
    const near=[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
    let links='';
    if(m.neighbors){
      const seen=new Set();
      for(const off of m.offsets.filter(c=>c.some(p=>p!==0)))for(const l of cube(off)){
        const k=l[0].join(',')+'|'+l[1].join(',');if(seen.has(k))continue;seen.add(k);
        links+=edge(l,'stroke="'+C.neighbor+'" stroke-width="1.1" stroke-dasharray="3 4" data-crystal-grid="neighbor"');
      }
    }
    const center='<polygon points="'+top.map(x=>point(x,m)).join(' ')+'" fill="'+C.face+'" fill-opacity=".67"/>'+
      '<polygon points="'+near.map(x=>point(x,m)).join(' ')+'" fill="'+C.face+'" fill-opacity=".40"/>'+
      cube(origin).map(e=>edge(e,'stroke="'+C.line+'" stroke-width="1.9" data-crystal-grid="selected"')).join('');
    const pin=m.sites.map(o=>({...o,plot:at(o.p,m)})).sort((a,b)=>a.plot[2]-b.plot[2]).map(s=>{
      const [x,y]=s.plot,primary=!m.hasFocus||m.highlight===s.k;
      return '<g data-crystal-owner="selected" data-crystal-site="'+s.k+'" data-crystal-species="'+s.e+'" data-crystal-pos="'+s.p.join(',')+'" opacity="'+(primary?1:.32)+'">'+
        (m.hasFocus&&m.highlight===s.k?'<circle cx="'+x+'" cy="'+y+'" r="9.3" fill="#fff" stroke="'+C.focus+'" stroke-width="1.35"/>':'')+mark(x,y,s.e,6,colors)+'</g>';
    }).join('');
    const legend=m.kind==='nacl'?mark(26,232,'Cl',6,colors)+'<text x="38" y="237">Cl⁻</text>'+mark(79,232,'Na',6,colors)+'<text x="92" y="237">Na⁺</text>':
      mark(26,232,'X',6,colors)+'<text x="39" y="237">抽象元素 X</text>';
    const explain=m.neighbors?'外邻虚线框只参照；只按实线框归属记账。':m.sliced?'该图标位置，剖切不改变份额账。':'点是位置标记，不是离子直径或剖面面积。';
    return empty+'<g font-family="system-ui,sans-serif" fill="'+C.ink+'">'+
      '<text x="17" y="24" font-size="17" font-weight="900">'+names[m.kind]+' · 位置投影</text>'+
      '<text x="326" y="24" font-size="13" font-weight="760" text-anchor="end">a '+fmt(m.a,5)+' nm</text>'+
      (m.highlight?'<text x="18" y="46" font-size="13" fill="'+C.focus+'" font-weight="740">'+(m.hasFocus?'圈出 '+section[m.highlight]:'此处无'+section[m.highlight]+'格点')+'</text>':'')+
      links+center+pin+
      '<g font-size="14" font-weight="720">'+legend+
      '<path d="M181 232h20" stroke="'+C.line+'" stroke-width="2"/><text x="207" y="237">选定晶胞</text></g>'+
      '<text x="17" y="258" font-size="13" fill="'+C.muted+'">'+explain+'</text></g>';
  }

  function resultText(m){
    if(!m.all)return null;
    if(m.kind==='nacl')return 'Na⁺ '+m.total[0]+'、Cl⁻ '+m.total[1]+'；Na⁺∶Cl⁻ = '+m.total[0]+'∶'+m.total[1];
    return '一个晶胞：'+m.total+' 个 X';
  }
  function diagramAria(m){
    if(!m.ok)return '没有有效晶胞可画。';
    return names[m.kind]+'选定晶胞的正投影。边长 '+fmt(m.a,6)+' 纳米。'+(m.neighbors?'周围虚线是相邻格框，不计数。':'')+
      (m.highlight?(m.hasFocus?'突出'+section[m.highlight]+'。':'此结构没有'+section[m.highlight]+'格点。'):'')+(resultText(m)??'计数结果尚未揭晓。');
  }
  function renderDiagram(svg,state={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model(state);
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',diagramAria(m));
    svg.innerHTML=diagram(m,state.colors);
    return m.ok;
  }

  function ledgerMarkup(m){
    if(!m.ok)return '<p>没有有效的晶胞参数。</p>';
    const table=m.upto>0?'<table style="width:100%;table-layout:fixed;border-collapse:collapse;font:inherit;font-size:.89em"><caption style="text-align:left;font-weight:760">只为实线框内的一个晶胞记账</caption>'+
      '<thead><tr><th scope="col" style="text-align:left">位置</th><th scope="col">元素/离子</th><th scope="col">位置数</th><th scope="col">每处</th><th scope="col">计入</th></tr></thead><tbody>'+
      m.ledger.map((r,i)=>{
        const visible=i<m.upto,row=r.row===m.highlight?'background:#e9f5f2;':'';
        return '<tr data-crystal-ledger="'+r.row+'" style="'+row+'border-bottom:1px solid #d9e7e8"><th scope="row" style="text-align:left;padding:.42em .15em">'+section[r.row]+'</th>'+
          (visible?'<td style="text-align:center">'+(r.element??'无')+'</td><td style="text-align:center">'+r.count+'</td><td style="text-align:center">'+(r.count?r.share:'—')+'</td><td style="text-align:center">'+r.total+'</td>':
            '<td colspan="4" style="text-align:center;color:#536d71">待核对</td>')+'</tr>';
      }).join('')+'</tbody></table>':'<p style="margin:.4em 0">先选一个位置想一想：几个晶胞在共享？核对后查看每处份额。</p>';
    const count=resultText(m);
    return table+(count?'<p style="margin:.55em 0 .22em;font-size:1.03em;font-weight:830" data-crystal-total="'+m.kind+'">'+escape(count)+'</p>':'')+
      (m.all&&m.kind==='nacl'&&m.formulaUnits===4?'<p style="margin:.2em 0">是 4 个 NaCl 化学式单位，最简比 1∶1，不是 4 个独立分子。</p>':'')+
      '<p style="margin:.48em 0 .15em;color:#4b656b">'+(finite(m.volume)?'模型体积 '+fmt(m.volume,5)+' nm³。':'')+
      '改变边长、剖切、球体显示大小或外邻视图，都不会改变这个晶胞的计数。</p>';
  }
  function render(host,state={}){
    if(!host)return false;
    const m=model(state);
    const prev=host.querySelector?.('[data-crystal-details]');
    if(prev){
      if(typeof state.showDetails==='boolean')prev.open=state.showDetails;
      const body=prev.querySelector('[data-crystal-ledger-body]');
      if(body) {
        const text=ledgerMarkup(m);
        if(body.innerHTML!==text)body.innerHTML=text;
      }
    }else{
      host.innerHTML='<details data-crystal-details '+(state.showDetails===true?'open ':'')+'style="line-height:1.48;color:#244753;border:1px solid #c9dcde;border-radius:.68em;background:#f9fcfc;padding:.55em .67em">'+
        '<summary style="font-weight:760;cursor:pointer">展开晶胞计数</summary><div data-crystal-ledger-body style="padding-top:.46em">'+ledgerMarkup(m)+'</div></details>';
    }
    return m.ok;
  }
  return Object.freeze({model,diagram,renderDiagram,ledgerMarkup,render,geometry:Object.freeze({width:W,height:H})});
});
