/* An image-only 3×3 board. The board subscribes to the supplied data and
 * emits index clicks; it never edits frame bits, supplies missing bits, or
 * computes the optional tenth check bit. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PixelParityBoard=api;
})(globalThis,function build(root){
  'use strict';
  const N=9,states=new WeakMap();let seq=0;
  const legal=(i)=>Number.isInteger(i)&&i>=0&&i<N;
  const coord=(i)=>({row:Math.floor(i/3)+1,col:(i%3)+1});
  const labelText=(label,d)=>typeof label==='string'&&label.trim()?label:d;
  function read(x){
    if(!Array.isArray(x)||x.length<N)return null;
    const out=x.slice(0,N);for(let i=0;i<N;i++)if(out[i]!==0&&out[i]!==1)return null;
    return out;
  }
  function make(d,t,c){const e=d.createElement(t);e.className=c;return e;}
  function children(e,list){
    if(typeof e.replaceChildren==='function')e.replaceChildren(...list);
    else{e.innerHTML='';for(const x of list)e.appendChild(x);}
  }
  const unset=(x,k)=>x.removeAttribute?.(k);
  function position(i,key,control){
    const {row,col}=coord(i);
    switch(key){
      case 'ArrowLeft':return col>1?i-1:i;
      case 'ArrowRight':return col<3?i+1:i;
      case 'ArrowUp':return row>1?i-3:i;
      case 'ArrowDown':return row<3?i+3:i;
      case 'Home':return control?0:i-col+1;
      case 'End':return control?8:i-col+3;
      default:return null;
    }
  }
  function activeBoard(d,host){
    const el=make(d,'div','pixel-parity-board'),grid=make(d,'div','pixel-parity-board__grid');
    const hint=make(d,'p','pixel-parity-board__sr');hint.id='px-board-guide-'+(++seq);
    el.setAttribute('data-pixel-board','3x3');grid.setAttribute('role','group');grid.setAttribute('data-pixel-grid','true');
    el.appendChild(grid);el.appendChild(hint);children(host,[el]);
    const state={d,el,grid,hint,cells:[],editable:null,bits:null,callback:null,lead:0,focusPixel,api:null};
    function select(i,focus){
      if(!legal(i)||!state.editable||!state.cells[i])return false;
      state.lead=i;for(const [j,v] of state.cells.entries())v.node.setAttribute('tabindex',j===i?'0':'-1');
      if(focus)state.cells[i].node.focus?.();return true;
    }
    function focusPixel(i){return select(i,true);}
    function rebuild(editable){
      const now=state.d.activeElement,idx=state.cells.findIndex(c=>c.node===now);
      state.editable=editable;
      state.cells=Array.from({length:N},(_,i)=>{
        const node=make(d,editable?'button':'span','pixel-parity-board__cell');
        const order=make(d,'span','pixel-parity-board__order'),bit=make(d,'span','pixel-parity-board__bit');
        const p=coord(i);order.textContent=String(i+1);
        node.setAttribute('data-pixel-index',String(i));node.setAttribute('data-pixel-row',String(p.row));node.setAttribute('data-pixel-col',String(p.col));
        order.setAttribute('aria-hidden','true');bit.setAttribute('aria-hidden','true');
        if(editable){
          node.setAttribute('type','button');node.setAttribute('aria-describedby',state.hint.id);
          node.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Home End');
          node.addEventListener('focus',()=>select(i,false));
          node.addEventListener('click',()=>{
            if(!state.editable||!state.bits||typeof state.callback!=='function')return;
            select(i,false);state.callback(i,state.bits[i]);
          });
          node.addEventListener('keydown',e=>{
            const j=position(i,e.key,!!(e.ctrlKey||e.metaKey));
            if(j!==null){e.preventDefault();select(j,true);}
          });
        }else node.setAttribute('role','img');
        node.appendChild(order);node.appendChild(bit);
        return{node,order,bit};
      });
      children(grid,state.cells.map(x=>x.node));
      if(editable)select(legal(idx)?idx:state.lead,legal(idx));
    }
    function set(o){
      const bits=read(o.bits),editable=!!bits&&o.editable===true&&typeof o.onToggle==='function';
      state.bits=bits;state.callback=typeof o.onToggle==='function'?o.onToggle:null;
      if(state.editable!==editable)rebuild(editable);
      const focus=legal(o.highlight)?o.highlight:legal(o.highlight?.index)?o.highlight.index:-1;
      const title=labelText(o.label,editable?'发送像素图':'接收像素图');
      grid.setAttribute('aria-label',bits?title:`${title}，未收到图像`);
      el.setAttribute('data-pixel-ready',bits?'true':'false');
      el.setAttribute('data-pixel-editable',editable?'true':'false');
      state.hint.textContent=editable?'按空格或回车切换。方向键移动，Home 和 End 到本行两端。':bits?'从左到右、从上到下读九格。':'未收到图像。横杠表示尚无数据，不代表白色或 0。';
      for(const [i,{node,bit}] of state.cells.entries()){
        const p=coord(i),v=bits?bits[i]:null;
        const spoken=v===null?'尚无数据':v===1?'黑色，1':'白色，0';
        node.setAttribute('data-pixel-bit',v===null?'unset':String(v));
        node.setAttribute('aria-label',`第 ${i+1} 格，第 ${p.row} 行第 ${p.col} 列：${spoken}`);
        if(editable)node.setAttribute('aria-pressed',v===1?'true':'false');
        if(bits&&i===focus){node.setAttribute('aria-current','step');node.setAttribute('data-pixel-highlight','true');}
        else{unset(node,'aria-current');unset(node,'data-pixel-highlight');}
        bit.textContent=v===null?'—':String(v);
      }
    }
    state.set=set;state.api=Object.freeze({focusPixel,getCell:i=>legal(i)?state.cells[i]?.node??null:null});
    return state;
  }
  function render(host,o={}){
    const d=host?.ownerDocument??root.document;if(!host||!d?.createElement)return null;
    let x=states.get(host);
    if(!x||x.el.parentNode!==host){x=activeBoard(d,host);states.set(host,x);}
    x.set(o);
    return x.api;
  }
  return Object.freeze({render});
});
