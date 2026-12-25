(function(g){'use strict';
 const MIN_LIGHT=15,GLARE=94,MIN_PX=4,MAX_FIELD=.96,LOW=10,HIGH=1000,STEP=5;
 const finite=(...n)=>n.every(Number.isFinite),rectValid=b=>b&&finite(b.left,b.top,b.right,b.bottom,b.width,b.height)&&b.width>0&&b.height>0;
 const close=(a,b,e=.15)=>Math.abs(a-b)<=e,visible=o=>{const s=getComputedStyle(o);return s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'&&Number(s.opacity)!==0;};
 const inside=(b,p)=>rectValid(b)&&[b.left,b.right].every(x=>[b.top,b.bottom].every(y=>((x-p.cx)/(.49*p.dx))**2+((y-p.cy)/(.49*p.dy))**2<=1+1e-8));
 const intersects=(a,b)=>rectValid(a)&&rectValid(b)&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 function install({ctl,shot,sample,main,root,change}){
  const d=shot.ownerDocument,node=(tag,id,text)=>{const e=d.createElement(tag);if(id)e.id=id;if(text)e.textContent=text;return e;};
  const toggle=node('button','micro-reticle-toggle','测距');toggle.type='button';toggle.hidden=true;toggle.setAttribute('aria-pressed','false');ctl.element.append(toggle);
  const panel=node('section','micro-reticle-controls');panel.hidden=true;panel.setAttribute('aria-label','模拟物方测距');
  const row=node('div');row.className='micro-reticle-axis';
  function button(id,text){const e=node('button',id,text);e.type='button';return e;}
  const x=button('micro-reticle-x','横向'),y=button('micro-reticle-y','纵向'),value=node('output','micro-reticle-value','100 μm');
  row.append(x,y,value);const range=node('input','micro-reticle-range');range.type='range';range.min=String(LOW);range.max=String(HIGH);range.step=String(STEP);range.value='100';range.setAttribute('aria-label','刻线间距，微米');
  const note=node('output','micro-reticle-note');note.setAttribute('role','status');panel.append(row,range,note);main.append(panel);toggle.setAttribute('aria-controls',panel.id);
  const makeGuide=(id)=>{const wrap=node('span',id);wrap.className='micro-reticle-guide';wrap.hidden=true;wrap.setAttribute('aria-hidden','true');const ticks=[node('i'),node('i')];wrap.append(...ticks);return {wrap,ticks};};
  const live=makeGuide('micro-reticle-guide');shot.append(live.wrap);
  const records=new Map();let opened=false,axis='x',span=100,version=0,receipt=null,presented=false,active=false;
  const renderText=()=>{
   toggle.setAttribute('aria-pressed',String(active&&opened));x.setAttribute('aria-pressed',String(axis==='x'));y.setAttribute('aria-pressed',String(axis==='y'));
   const txt=span+' μm';if(value.textContent!==txt)value.textContent=txt;range.setAttribute('aria-valuetext',txt);
  };
  function edit(a,v){axis=a;span=v;version++;retire();renderText();change();}
  toggle.addEventListener('click',()=>{if(toggle.hidden||toggle.disabled)return;opened=!opened;version++;retire();renderText();change();});
  x.addEventListener('click',()=>{if(active&&opened&&axis!=='x')edit('x',span);});
  y.addEventListener('click',()=>{if(active&&opened&&axis!=='y')edit('y',span);});
  range.addEventListener('input',()=>{
   const raw=range.value,n=Number(raw);if(!active||!opened||raw===''||!Number.isInteger(n)||n<LOW||n>HIGH||(n-LOW)%STEP!==0){range.value=String(span);return;}
   if(n!==span)edit(axis,n);
  });
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&!e.altKey&&!e.metaKey&&!e.ctrlKey){e.preventDefault();e.stopPropagation();if(opened){opened=false;version++;retire();change();toggle.focus({preventScroll:true});}}});
  function text(s){if(note.textContent!==s)note.textContent=s;}
  function retire(hide=true){receipt=null;presented=false;if(hide){live.wrap.hidden=true;live.wrap.removeAttribute('data-reticle-frame');live.wrap.removeAttribute('data-reticle-axis');live.wrap.removeAttribute('data-reticle-um');}if(opened)text('等待当前目镜画面');}
  function setVisible(v){active=v===true;toggle.hidden=!active;toggle.disabled=!active;panel.hidden=!active||!opened;if(!active||!opened){retire();}renderText();}
  function reason(q,p){
   if(!q||!p)return '等待当前目镜画面';
   if(q.light<MIN_LIGHT)return '先调亮照明';
   if(q.light>=GLARE)return '照明过强';
   if(!q.sharp)return '先调清标本';
   if(span/q.fovUm>MAX_FIELD)return '间距超出视野';
   const diameter=axis==='x'?p.dx:p.dy;
   if(!(diameter>0&&span/q.fovUm*diameter>=MIN_PX))return '刻线太近，换高倍或增大间距';
   return '';
  }
  function specs(a,f,p){
   if(!p||!finite(f,p.dx,p.dy,p.cx,p.cy)||f<=0||f>MAX_FIELD||p.dx<=0||p.dy<=0)return null;
   const D=a==='x'?p.dx:p.dy,perp=a==='x'?p.dy:p.dx,dist=D*f;if(dist<MIN_PX)return null;
   // The first and second centers stay at the original object-side interval.
   // Only shorten the stroke near the circular pupil edge; never squeeze
   // or move the true endpoints. Use a thin internally dashed stroke there.
   const thin=f>.90,w=thin?1:1.5,extra=thin?.10:.52;
   const edge=(dist/2+w/2+extra)/(.49*D),half=.49*perp*Math.sqrt(Math.max(0,1-edge*edge))-extra;
   const length=Math.min(.17*perp,half*2);if(!(length>=3))return null;
   return [-1,1].map(sign=>({x:p.cx+(a==='x'?sign*dist/2:0),y:p.cy+(a==='y'?sign*dist/2:0),w:a==='x'?w:length,h:a==='x'?length:w,thin}));
  }
  function paint(group,a,f,p,origin){
   const desired=specs(a,f,p);if(!desired||!origin)return null;
   for(const [i,t]of group.ticks.entries()){
    const b=desired[i];t.style.left=(b.x-origin.left)+'px';t.style.top=(b.y-origin.top)+'px';t.style.width=b.w+'px';t.style.height=b.h+'px';t.dataset.thin=String(b.thin);
   }
   group.wrap.dataset.axis=a;group.wrap.hidden=false;
   return desired;
  }
  function geometryMatches(group,expected,p,checkOcclusion=false){
   if(group.wrap.hidden||!expected||!visible(group.wrap))return false;
   for(const [i,t]of group.ticks.entries()){
    const b=t.getBoundingClientRect(),s=expected[i];if(!visible(t)||!inside(b,p)||!close(b.width,s.w)||!close(b.height,s.h)||!close((b.left+b.right)/2,s.x,.22)||!close((b.top+b.bottom)/2,s.y,.22))return false;
    if(checkOcclusion){
     for(const [x,y] of [[s.x,s.y],[b.left+.1,b.top+.1],[b.right-.1,b.top+.1],[b.left+.1,b.bottom-.1],[b.right-.1,b.bottom-.1]]){
      const top=d.elementFromPoint?.(x,y);
      if(!top||top!==root&&top!==sample&&top!==shot&&!root.contains(top)&&!shot.contains(top))return false;
     }
     if(intersects(b,panel.getBoundingClientRect())&&!panel.hidden)return false;
    }
   }
   const a=group.ticks[0].getBoundingClientRect(),b=group.ticks[1].getBoundingClientRect(),f=group.wrap.dataset.axis;
   const gap=f==='x'?(b.left+b.right-a.left-a.right)/2:(b.top+b.bottom-a.top-a.bottom)/2;
   return gap+1e-6>=MIN_PX;
  }
  function present(t,s,p){
   retire();if(!active||!opened||!t||!p)return false;
   const issue=reason(t.q,p);if(issue){presented=true;receipt={t,version,geometry:p,reticle:null,issue};text(issue);return false;}
   const f=span/t.q.fovUm,expected=paint(live,axis,f,p,shot.getBoundingClientRect());
   if(!expected||!geometryMatches(live,expected,p,true)){retire();text('刻线当前不可见');return false;}
   const datum=Object.freeze({axis,span,fraction:f});
   live.wrap.setAttribute('data-reticle-frame',String(t.surface.frame));live.wrap.setAttribute('data-reticle-axis',axis);live.wrap.setAttribute('data-reticle-um',String(span));
   text(axis==='x'?'模拟刻线 · 对齐左右边界':'模拟刻线 · 对齐上下边界');
   presented=true;receipt={t,version,geometry:p,reticle:datum,expected};return axis==='y';
  }
  function snapshot(t,p){
   if(!active||!opened)return {ready:true,reticle:null};
   if(!t||!p||!presented||!receipt||receipt.t!==t||receipt.version!==version||receipt.geometry.key!==p.key)return {ready:false,reticle:null};
   if(!receipt.reticle)return {ready:reason(t.q,p)===receipt.issue,reticle:null};
   if(!geometryMatches(live,receipt.expected,p,true)||live.wrap.getAttribute('data-reticle-frame')!==String(t.surface.frame)||live.wrap.getAttribute('data-reticle-axis')!==receipt.reticle.axis||live.wrap.getAttribute('data-reticle-um')!==String(receipt.reticle.span))return {ready:false,reticle:null};
   return {ready:true,reticle:receipt.reticle};
  }
  function syncRecord(entry){
   const {preview,figure,holder,setting,datum}=entry,b=preview.getBoundingClientRect(),f=figure.getBoundingClientRect();
   if(!rectValid(b)||!rectValid(f)){holder.wrap.hidden=true;return;}
   const p={dx:b.width,dy:b.height,cx:(b.left+b.right)/2,cy:(b.top+b.bottom)/2},expected=paint(holder,datum.axis,datum.fraction,p,f);
   const ok=expected&&geometryMatches(holder,expected,p);holder.wrap.hidden=!ok;
   const out=entry.label+(ok?'':' · 缩略图无刻线');if(setting.textContent!==out)setting.textContent=out;
  }
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(es=>{for(const e of es){const r=records.get(e.target);if(r)syncRecord(r);}}):null;
  function appendRecord(figure,caption,preview,datum){
   if(!datum)return;const holder=makeGuide(null);holder.wrap.classList.add('micro-record-reticle');
   figure.classList.add('micro-record-has-reticle');const label=(datum.axis==='x'?'横向':'纵向')+'刻线间距 '+datum.span+' μm',setting=node('span',null,label);
   setting.className='micro-record-reticle-setting';caption.append(setting);figure.append(holder.wrap);
   const entry={figure,holder,setting,label,preview,datum};records.set(preview,entry);ro?.observe(preview);syncRecord(entry);
  }
  function refreshRecords(){for(const entry of records.values())syncRecord(entry);}
  function clearRecords(){for(const preview of records.keys())ro?.unobserve?.(preview);records.clear();}
  function blocks(e){const top=d.elementFromPoint?.(e.clientX,e.clientY);return !!top&&(!panel.hidden&&(panel===top||panel.contains(top)));}
  renderText();
  return Object.freeze({retire,setVisible,present,snapshot,appendRecord,refreshRecords,clearRecords,blocks,get geometry(){return receipt?.geometry??null},get open(){return opened},get panel(){return panel},get guide(){return live.wrap}});
 }
 g.ScienceMicroscopeReticle=Object.freeze({install});
})(globalThis);
