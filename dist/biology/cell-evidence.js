/* 观察示意 ≠ 显微照片 ≠ 概念拼装。
 * 所有图形自主绘制。观察条件与措辞核对见公开的 sources，不重制来源显微图。
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.CellEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function cellEvidence(){
  'use strict';
  const keys=['onion','leaf'], book=new WeakMap();
  const tissueNames={cheek:'人的口腔上皮',onion:'洋葱鳞片叶内表皮',leaf:'典型绿色叶肉'};
  const parts=['wall','membrane','cytoplasm','nucleus','vacuole','chloroplast'];
  const freeze=Object.freeze;
  const sources=freeze([
    freeze({id:'cheek',title:'Cornell CHESS：口腔上皮细胞观察',url:'https://www.chess.cornell.edu/sites/default/files/inline-files/Human-Cheek-Cell-Station.pdf'}),
    freeze({id:'onion',title:'University of Arkansas：样本观察例与解释',url:'https://cmase.uark.edu/_resources/pdf/gems/animalsandplantsms.pdf#page=4'}),
    freeze({id:'wall',title:'Northern Kentucky University：叶细胞的壁与薄膜',url:'https://websites.nku.edu/~whitsonma/Bio120L%202007/Bio120LReviews/Practical%201%20Labs/05%20Cells%20%26%20Tissues/Bio120LRCellStructure.htm'}),
    freeze({id:'leaf',title:'Australian Society of Plant Scientists：叶片切面中的叶绿体',url:'https://asps.org.au/publications/plants-in-action/edition1/content/1-2-1-chloroplast-structure-and-composition.html'}),
    freeze({id:'context',title:'OpenStax Biology 2e：叶肉组织示例',url:'https://openstax.org/books/biology-2e/pages/30-4-leaves'})
  ]);
  const sizes=freeze({w:244,h:153});
  const c={ink:'#223e36',quiet:'#426157',guide:'#cfddd5',paper:'#fbfefb',rim:'#b8cec0',
    amber:'#655336',green:'#2b653a',focus:'#246144'};
  let seq=0;
  const css=(n)=>Number(n.toFixed(7));
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const okList=p=>Array.isArray(p)&&p.length<=parts.length&&p.every(k=>parts.includes(k))&&new Set(p).size===p.length;
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

  const shapes=freeze({
    cheek:freeze([
      'M13 24 Q21 10 43 13 Q63 9 73 24 Q82 42 62 52 Q44 63 25 52 Q12 47 13 24Z',
      'M102 18 Q118 7 140 15 Q161 20 160 41 Q164 56 143 65 Q117 73 102 57 Q91 39 102 18Z',
      'M178 42 Q192 28 213 33 Q229 39 234 55 Q241 76 221 87 Q201 94 183 81 Q167 64 178 42Z',
      'M31 91 Q44 74 62 76 Q82 77 94 96 Q102 114 84 127 Q64 141 47 130 Q26 117 31 91Z',
      'M115 91 Q130 75 148 80 Q173 83 178 107 Q183 123 163 134 Q142 144 124 132 Q104 118 115 91Z'
    ]),
    onion:freeze([
      'M-5 28 Q22 23 47 29 Q62 31 79 30 Q112 30 146 25 Q172 26 190 33 Q206 33 218 28 Q232 25 247 27',
      'M-6 66 Q12 62 28 65 Q37 63 44 62 Q61 61 84 64 Q106 67 130 64 Q146 63 157 66 Q172 68 195 66 Q215 67 226 64 L230 64 Q240 62 248 63',
      'M-5 103 Q14 100 32 101 Q50 103 65 106 Q72 107 79 107 Q113 111 137 107 Q153 107 166 105 Q180 103 187 104 Q204 103 216 102 Q235 101 250 103',
      'M-6 136 Q10 134 26 135 Q48 134 67 137 Q90 138 104 137 Q121 136 133 137 Q157 138 171 136 Q189 136 217 134 Q230 133 247 133',
      'M37 -3 Q46 10 47 29 Q47 41 44 62',
      'M133 -3 Q142 12 146 25 Q152 45 157 66',
      'M210 -2 Q218 15 218 28 Q224 44 230 64',
      'M79 30 Q78 48 84 64 Q86 83 79 107',
      'M190 33 Q194 49 195 66 Q197 82 187 104',
      'M28 65 Q34 84 32 101 Q30 119 26 135',
      'M130 64 Q135 81 137 107 Q138 120 133 137',
      'M226 64 Q226 83 216 102 Q212 119 217 134',
      'M65 106 Q72 118 67 137 Q62 147 63 157',
      'M166 105 Q165 120 171 136 Q177 145 180 155',
      'M104 137 Q110 146 112 157'
    ]),
    leaf:freeze([
      'M8 10 Q11 5 26 7 Q38 8 38 23 L36 72 Q35 98 25 104 Q15 106 11 94 Q7 80 7 55Z',
      'M44 10 Q50 5 62 8 Q76 10 75 23 L74 71 Q72 92 62 96 Q49 99 45 91 Q40 77 42 55Z',
      'M81 11 Q89 5 101 9 Q115 11 115 29 L112 77 Q109 101 96 103 Q82 102 82 87 Q80 60 80 37Z',
      'M121 12 Q129 6 142 9 Q155 11 154 28 L153 62 Q154 84 143 91 Q131 96 123 86 Q118 76 119 54Z',
      'M160 11 Q168 5 179 8 Q193 9 193 25 L190 72 Q189 95 175 98 Q158 96 158 81 L158 34Z',
      'M198 12 Q207 6 222 8 Q236 12 236 30 L232 72 Q229 92 218 94 Q203 92 201 83 Q197 66 198 40Z',
      'M8 118 Q18 108 36 110 Q46 113 49 126 Q56 141 44 145 Q30 149 22 141 Q13 140 7 135 Q1 127 8 118Z',
      'M62 110 Q79 103 87 110 Q95 119 95 131 Q90 136 79 137 L60 133 Q54 126 62 110Z',
      'M111 124 Q118 113 139 114 Q152 116 158 128 Q154 140 142 145 Q125 146 114 140 Q109 134 111 124Z',
      'M167 114 Q180 102 194 109 Q205 115 204 130 Q194 138 184 139 Q173 134 168 130Z',
      'M210 128 Q214 108 229 108 Q242 113 240 127 Q238 141 225 145 Q214 147 210 137Z'
    ])
  });
  const leafMarks=freeze([
    [14,25,4.7,3,-28],[29,41,4.9,3.2,29],[17,59,4.5,3.1,-31],[26,83,4.8,3.1,48],
    [52,19,5.1,3.2,38],[65,34,4.8,3,19],[52,50,4.5,3.1,-25],[63,71,4.9,3.4,16],[55,84,4,2.6,34],
    [89,27,4.4,3.4,40],[105,49,4.9,3.4,-37],[91,69,5.1,3.1,23],[101,88,4.7,3,19],
    [129,21,5.1,3,39],[146,39,4.7,2.8,25],[127,60,4.7,3.1,41],[140,78,4.4,3.1,-25],
    [167,22,5,3,38],[181,39,4.4,2.8,-39],[168,56,4.9,3.1,-16],[180,79,4.6,3,26],
    [207,22,5.2,3.1,13],[223,41,4.9,3.3,-35],[207,59,4.4,3,-19],[218,78,4.8,3.1,34],
    [19,121,4.4,3.1,22],[38,133,4.7,3.1,-25],[70,121,4.9,3.4,22],[84,127,4,2.8,-32],
    [123,128,4.7,3,35],[144,133,4.5,3.2,-29],[177,122,4.6,3,-36],[190,118,4.7,3.4,11],[223,126,5,3.1,-21]
  ].map(freeze));

  function model(state,{showNotes=false}={}){
    if(!state||!(keys.includes(state.sample)||state.sample==='cheek')||!okList(state.placed)||!state.placements||
      !own(state.placements,state.sample)||!okList(state.placements[state.sample])||
      (state.sample==='cheek'&&state.placed.some(k=>!['membrane','cytoplasm','nucleus'].includes(k)))||
      !keys.every(k=>own(state.placements,k)&&okList(state.placements[k]))||
      state.placed.length!==state.placements[state.sample].length||
      !state.placed.every(k=>state.placements[state.sample].includes(k))||
      !Number.isFinite(state.slice)||state.slice<0||state.slice>100||typeof state.labels!=='boolean')return {ok:false};
    const sample=state.sample;
    return {ok:true,sample,name:tissueNames[sample],notes:showNotes===true,placedCount:state.placed.length,
      notesContext:showNotes===true&&sample==='cheek'?[
        ['boundary','洋葱内表皮可见细胞壁轮廓，口腔上皮没有细胞壁。'],
        ['nucleus','染色有助于辨认细胞核；形状和着色因样本而异。']
      ]:showNotes===true?[
        ['onion','看本例细胞轮廓；通常不见叶绿体。'],
        ['leaf','绿色小椭圆示意叶绿体，不是逐个计数。'],
        ['wall','普通图不把细胞壁和细胞膜画成两条可分辨的线。'],
        ['nucleus','细胞核是否看清，受染色、对焦和样本条件影响。']
      ]:[]};
  }

  function render(svg,{state,showNotes=false}={}){
    if(!svg||typeof svg.setAttribute!=='function')return;
    const q=model(state,{showNotes}),cw=svg.clientWidth||840,ch=svg.clientHeight||0;
    const narrow=cw<575||(ch>0&&cw/ch<1.28);
    const W=narrow?338:Math.min(903,Math.max(646,Math.round(ch?342*cw/ch:830)));
    const x0=narrow?9:12,gap=narrow?8:14,cardW=(W-2*x0-gap)/2;
    // Both fields use ONE scale factor and one original drawing-coordinate frame.
    const zoom=Math.min((cardW-14)/sizes.w,(narrow?107:167)/sizes.h);
    const artW=sizes.w*zoom,artH=sizes.h*zoom,cardY=narrow?42:49,artY=cardY+(narrow?53:55);
    const foot=artY+artH+(narrow?26:32),bottom=foot+(narrow?10:11);
    const H=q.ok?Math.ceil(bottom+(q.notes?(narrow?112:102):(narrow?56:61))):(narrow?239:276);
    const previous=book.get(svg),id=previous?.id||'cell-reference-'+(++seq)+'-';
    // A conceptual slice/labels change must not repaint the original art.
    const renderKey=[W,H,q.sample,q.placedCount,q.notes];
    if(previous?.renderKey.every((v,i)=>v===renderKey[i]))return;
    book.set(svg,{id,renderKey});
    for(const [name,v] of Object.entries({viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid meet',
      role:'img','data-cell-status':q.ok?'ready':'invalid','data-cell-active':q.sample??'',
      'data-cell-layout':narrow?'portrait':'wide','data-cell-notes':String(q.notes===true),
      'data-cell-shared-display-scale':q.ok?css(zoom):''}))svg.setAttribute(name,String(v));

    const out=[],add=s=>out.push(s);
    const ref=name=>'url(#'+id+name+')';
    const rect=(x,y,w,h,r,fill,tail='')=>add('<rect x="'+css(x)+'" y="'+css(y)+'" width="'+css(w)+'" height="'+css(h)+'" rx="'+r+'" fill="'+fill+'" '+tail+'/>');
    const line=(x,y,z,u,stroke,w=1,extra='')=>add('<line x1="'+css(x)+'" y1="'+css(y)+'" x2="'+css(z)+'" y2="'+css(u)+'" stroke="'+stroke+'" stroke-width="'+w+'" '+extra+'/>');
    const text=(x,y,t,sz=14,fill=c.ink,weight=600,anchor='start',extra='')=>
      add('<text x="'+css(x)+'" y="'+css(y)+'" text-anchor="'+anchor+'" fill="'+fill+'" font-size="'+sz+'" font-weight="'+weight+'" '+extra+'>'+esc(t)+'</text>');
    const heading='<g aria-hidden="true" pointer-events="none" font-family="Noto Sans CJK SC, Microsoft YaHei, PingFang SC, Arial, sans-serif" style="user-select:none">';
    if(!q.ok){
      add(heading);rect(0,0,W,H,13,c.paper);text(W/2,H/2,'没有可用的观察示意',17,c.quiet,720,'middle');add('</g>');
      svg.setAttribute('aria-label','没有可用的观察示意。');svg.innerHTML=out.join('');return;
    }

    const animal=q.sample==='cheek';
    const friendly=animal?'左图是洋葱内表皮，右图是染色的人口腔上皮细胞示意。两者均非显微照片，不是实测尺寸。右侧较深色区域表示细胞核；图中轮廓不能视为分辨了膜的厚度。': '两幅原创观察示意使用同一绘图尺度，不是显微照片，也不是实测尺寸。'+
      '一幅主要画出洋葱鳞片叶内表皮的细胞轮廓；另一幅绿色叶肉示意里还有深色小椭圆。'+
      '本图只比较这两个典型组织。当前选中'+q.name+'。概念模型已放 '+q.placedCount+' 项，不能据此算作观察到的结构。';
    svg.setAttribute('aria-label',friendly+(q.notes?q.notesContext.map(([,s])=>s).join(''):''));
    add('<defs><linearGradient id="'+id+'paper" x2="100%" y2="100%"><stop stop-color="#fcfef9"/><stop offset="1" stop-color="#eaf5ed"/></linearGradient>'+
      '<linearGradient id="'+id+'onionwash" x2="90%" y2="80%"><stop stop-color="#fffdf4"/><stop offset=".65" stop-color="#f2ecdb"/><stop offset="1" stop-color="#e6e2d4"/></linearGradient>'+
      '<linearGradient id="'+id+'leafwash" x2="100%" y2="100%"><stop stop-color="#e5efcf"/><stop offset="1" stop-color="#a9c990"/></linearGradient>'+
      '<radialGradient id="'+id+'mark"><stop stop-color="#579451"/><stop offset=".75" stop-color="#2c6738"/><stop offset="1" stop-color="#1c522b"/></radialGradient>'+
      '<clipPath id="'+id+'field"><rect width="'+sizes.w+'" height="'+sizes.h+'" rx="8"/></clipPath></defs>');
    add(heading);rect(0,0,W,H,14,ref('paper'));
    text(x0+1,narrow?27:31,'观察示意',narrow?18:20,c.ink,790,'start','data-cell-title="true"');
    text(W-x0-1,narrow?25:30,'同绘图尺度 · 非显微照片',narrow?11:13,c.quiet,650,'end','data-cell-scale-note="true"');

    function field(k,x){
      const active=q.sample===k,leaf=k==='leaf',cheek=k==='cheek',chartX=x+(cardW-artW)/2;
      const fill=leaf?'#eff7e9':'#fbf8ef',stroke=active?c.focus:'#c5d0c4', tint=leaf?c.green:c.amber;
      add('<g data-cell-panel="'+k+'" data-selected="'+String(active)+'">');
      rect(x,cardY,cardW,bottom-cardY,10,fill,'stroke="'+stroke+'" stroke-width="'+(active?1.75:1)+'"');
      const name=tissueNames[k],tx=x+11;
      text(tx,cardY+21,name,narrow?12:16,c.ink,760,'start','data-cell-sample-label="'+k+'"');
      if(active){
        rect(tx,cardY+28,narrow?33:42,narrow?16:18,4,'#fafff9','stroke="'+c.focus+'" stroke-width=".9"');
        text(tx+(narrow?16.5:21),cardY+(narrow?39.7:41.2),'当前',narrow?9.3:10.8,c.focus,750,'middle','data-cell-current="'+k+'"');
      }
      if(!narrow)text(x+cardW-11,cardY+39,cheek?'染色的脱落细胞':leaf?'叶肉的一个局部':'储藏鳞片的内侧',11.4,c.quiet,620,'end');
      rect(chartX-1,artY-1,artW+2,artH+2,6,leaf?'#799875':'#a39d87');
      add('<g data-cell-observation="'+k+'" data-display-scale="'+css(zoom)+'" transform="translate('+css(chartX)+' '+artY+') scale('+css(zoom)+')">');
      add('<g clip-path="'+ref('field')+'">');
      rect(0,0,sizes.w,sizes.h,4,cheek?'#fbf6fa':leaf?'#eef4da':ref('onionwash'));
      let j=0;
      for(const path of shapes[k]){
        add('<path d="'+path+'" fill="'+(cheek?'#efdeed':leaf?ref('leafwash'):'none')+'" stroke="'+(cheek?'#a78ca0':leaf?'#527b48':'#807458')+
          '" stroke-width="'+(leaf?1.65:1.7)+'" stroke-linejoin="round" stroke-linecap="round" data-cell-feature="'+(cheek?'cell-boundary-illustration':'wall-outline')+'" data-outline="'+(++j)+'"/>');
      }
      if(cheek){
        for(const [x,y,a] of [[44,33,-22],[129,40,14],[205,63,-13],[63,101,21],[146,106,-31]])
          add('<ellipse cx="'+x+'" cy="'+y+'" rx="7.6" ry="5.7" transform="rotate('+a+' '+x+' '+y+')" fill="#8c658b" data-cell-feature="stained-nucleus-illustration"/>');
      }
      if(leaf){
        for(const [x0,y,rx,ry,deg] of leafMarks){
          add('<ellipse cx="'+x0+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+deg+' '+x0+' '+y+
            ')" fill="'+ref('mark')+'" stroke="#2c6330" stroke-width=".76" data-cell-feature="chloroplast-illustration"/>');
        }
      }
      add('</g></g>');
      const msg=cheek?(q.notes?'染色较深：细胞核':'找细胞边界和深色区域'):q.notes?(leaf?'绿色椭圆：叶绿体':'本例通常不见叶绿体'):(leaf?'可留意深色小椭圆':'先看清细胞轮廓');
      if(leaf){
        add('<ellipse cx="'+(tx+5)+'" cy="'+(foot-4)+'" rx="4.8" ry="3.3" fill="#326741" stroke="#143f29" stroke-width=".8"/>');
      }else{
        line(tx,foot-4,tx+10,foot-4,tint,1.3);
      }
      text(tx+15,foot,msg,narrow?10.5:13,tint,730,'start','data-cell-observation-label="'+k+'"');
      add('</g>');
    }
    for(const [i,k] of (animal?['onion','cheek']:keys).entries())field(k,x0+i*(cardW+gap));

    const remark=bottom+(narrow?22:27);
    const label=narrow?'已放 '+q.placedCount+' 项模型部件；拼装不等于看见。':
      '当前样本已放 '+q.placedCount+' 项概念部件 · 拼装不是显微观察证据';
    text(x0+2,remark,label,narrow?11.7:14.2,c.focus,740,'start','data-cell-model-count="'+q.placedCount+'"');
    if(!q.notes){
      text(x0+2,remark+(narrow?20:21),'只比这两个示例；图中大小和个数不是实测。',narrow?10.7:12.8,c.quiet,640);
    }else{
      const noteY=remark+(narrow?13:14),noteW=W-2*x0;
      rect(x0,noteY,noteW,narrow?68:51,7,'#fbfefb','stroke="'+c.guide+'" data-cell-evidence-notes="true"');
      text(x0+8,noteY+(narrow?17:20),animal?'动物细胞没有细胞壁；轮廓不代表膜厚。':'壁和膜：普通观察常不能分成两条线。',narrow?10.9:13,c.ink,660,'start','data-cell-visibility="wall-membrane"');
      text(x0+8,noteY+(narrow?36:40),'细胞核：能否看清，取决于染色、对焦等条件。',narrow?10.9:13,c.ink,660,'start','data-cell-visibility="nucleus-conditional"');
      if(narrow)text(x0+8,noteY+55,'只比这两例；不是显微实测。',10.6,c.quiet,610,'start','data-cell-scope="two-examples"');
      else text(W-x0-10,noteY+39,animal?'示意，非实测。':'两例，不推广到所有植物。',11.9,c.quiet,630,'end','data-cell-scope="two-examples"');
    }
    add('</g>');svg.innerHTML=out.join('');
  }
  return freeze({model,render,sources});
});
