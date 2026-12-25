/* Editable classroom ball-and-stick graph; never a chemistry stability predictor. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MoleculeBuilderCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const valence=freeze({H:1,C:4,N:3,O:2}),elements=freeze(Object.keys(valence)),maxAtoms=8;
  const ids=freeze(['water','ammonia','methane','carbon-dioxide','acetylene']);
  const source='https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity';
  const shapes=freeze({bent:'折线形','trigonal-pyramidal':'三角锥形',tetrahedral:'正四面体形',linear:'直线形'});
  const states=new WeakMap(),analyses=new WeakMap();
  const empty=freeze([]),origin=freeze([0,0,0]);
  const radians=(d)=>d*Math.PI/180;
  const vector=(x,y,z)=>freeze([x,y,z]);
  const unit=(x,y,z)=>{const d=Math.hypot(x,y,z);return vector(x/d,y/d,z/d);};
  const angleWater=radians(104.5/2),wSin=Math.sin(angleWater),wCos=Math.cos(angleWater);
  const pyramidZ=-Math.sqrt((Math.cos(radians(107))+.5)/1.5),pyramidXY=Math.sqrt(1-pyramidZ*pyramidZ);
  const pyramid=(i)=>vector(pyramidXY*Math.cos(i*2*Math.PI/3),pyramidXY*Math.sin(i*2*Math.PI/3),pyramidZ);
  const template=(id,name,formula,shape,atoms,bonds,positions,centers)=>{
    const matrix=adjacency(atoms.length,bonds);
    return {id,name,formula,shape,atoms,bonds,positions,centers,matrix,signatures:signatures(atoms,matrix)};
  };
  const templates=[
    template('water','水','H2O','bent',['O','H','H'],[[0,1,1],[0,2,1]],
      [origin,vector(-wSin,wCos,0),vector(wSin,wCos,0)],
      [{index:0,lone:[unit(0,-.62,.784),unit(0,-.62,-.784)]}]),
    template('ammonia','氨','NH3','trigonal-pyramidal',['N','H','H','H'],[[0,1,1],[0,2,1],[0,3,1]],
      [origin,pyramid(0),pyramid(1),pyramid(2)],[{index:0,lone:[vector(0,0,1)]}]),
    template('methane','甲烷','CH4','tetrahedral',['C','H','H','H','H'],[[0,1,1],[0,2,1],[0,3,1],[0,4,1]],
      [origin,unit(1,1,1),unit(1,-1,-1),unit(-1,1,-1),unit(-1,-1,1)],[{index:0,lone:[]}]),
    template('carbon-dioxide','二氧化碳','CO2','linear',['C','O','O'],[[0,1,2],[0,2,2]],
      [origin,vector(-1,0,0),vector(1,0,0)],[{index:0,lone:[]}]),
    template('acetylene','乙炔','C2H2','linear',['H','C','C','H'],[[0,1,1],[1,2,3],[2,3,1]],
      [vector(-1.5,0,0),vector(-.5,0,0),vector(.5,0,0),vector(1.5,0,0)],
      [{index:1,lone:[]},{index:2,lone:[]}])
  ];
  function adjacency(count,edges){
    const result=Array.from({length:count},()=>Array(count).fill(0));
    for(const [i,j,k] of edges)result[i][j]=result[j][i]=k;
    return result;
  }
  function signatures(el,matrix){
    return el.map((label,i)=>label+'|'+matrix[i].map((o,j)=>o?el[j]+o:'').filter(Boolean).sort().join(','));
  }
  function create(atoms,bonds,next,prior){
    const state=freeze({atoms:freeze(atoms),bonds:freeze(bonds),canUndo:prior!==null});
    states.set(state,{next,prior});
    return state;
  }
  function initial(){return create(empty,empty,1,null);}
  const reject=(state,code,message,detail={})=>freeze({ok:false,state,code,message,...detail});
  const unknownState=()=>reject(null,'invalid-state','请先打开一张空白分子画布。');
  const accept=(state,id)=>freeze(id===undefined?{ok:true,state}:{ok:true,state,id});
  const known=(state,id)=>state.atoms.find((a)=>a.id===id);
  const serial=(id)=>Number(id.slice(1));
  const ordered=(a,b)=>serial(a)<serial(b)?[a,b]:[b,a];
  const bondId=(a,b)=>ordered(a,b).join(':');
  const used=(state,id,except)=>state.bonds.reduce((sum,edge)=>sum+(edge.id!==except&&(edge.a===id||edge.b===id)?edge.order:0),0);
  function addAtom(state,element){
    const previous=states.get(state);
    if(!previous)return unknownState();
    if(typeof element!=='string'||!own(valence,element))return reject(state,'invalid-element','请选择 H、C、N 或 O。');
    if(state.atoms.length>=maxAtoms)return reject(state,'atom-limit','这张教具最多放 8 个原子。');
    const id='a'+previous.next,atom=freeze({id,element});
    return accept(create([...state.atoms,atom],state.bonds,previous.next+1,state),id);
  }
  function removeAtom(state,id){
    const previous=states.get(state);
    if(!previous)return unknownState();
    if(!known(state,id))return reject(state,'missing-atom','找不到所选的原子。');
    const kept=state.bonds.filter((e)=>e.a!==id&&e.b!==id);
    return accept(create(state.atoms.filter((a)=>a.id!==id),kept,previous.next,state),id);
  }
  function edgeAction(state,a,b,order,mode){
    const previous=states.get(state);
    if(!previous)return unknownState();
    const p=known(state,a),q=known(state,b);
    if(!p||!q)return reject(state,'missing-atom','请选择板上两个原子。');
    if(a===b)return reject(state,'self-bond','一个原子不能和自己成键。');
    const id=bondId(a,b),edge=state.bonds.find((e)=>e.id===id);
    if(mode==='add'&&edge)return reject(state,'duplicate-bond','两原子间已经有键；可以改这个键的键级。',{id});
    if(mode!=='add'&&!edge)return reject(state,'missing-bond','两原子间还没有键。',{id});
    if(mode==='remove')return accept(create(state.atoms,state.bonds.filter((e)=>e.id!==id),previous.next,state),id);
    if(!Number.isInteger(order)||order<1||order>3)return reject(state,'invalid-order','键级只能选单、双或三键。');
    if(edge&&edge.order===order)return reject(state,'same-order','这个键已经是所选键级。',{id});
    for(const atom of [p,q]){
      const u=used(state,atom.id,id),cap=valence[atom.element];
      if(u+order>cap)return reject(state,'valence-limit',atom.element+' 在这个教具中的键级总和不能超过 '+cap+'。',{atom:atom.id,limit:cap});
    }
    const [x,y]=ordered(a,b),fresh=freeze({id,a:x,b:y,order});
    const bonds=edge?state.bonds.map((e)=>e===edge?fresh:e):[...state.bonds,fresh];
    return accept(create(state.atoms,bonds,previous.next,state),id);
  }
  const addBond=(state,a,b,order=1)=>edgeAction(state,a,b,order,'add');
  function setBond(state,a,b,order){
    // Also accept the visible bond ID when changing its order from a list.
    if(order===undefined&&typeof b==='number'&&states.has(state)){
      const e=state.bonds.find((item)=>item.id===a);
      return e?edgeAction(state,e.a,e.b,b,'set'):reject(state,'missing-bond','找不到所选的键。');
    }
    return edgeAction(state,a,b,order,'set');
  }
  function removeBond(state,a,b){
    if(b===undefined&&states.has(state)){
      const e=state.bonds.find((item)=>item.id===a);
      return e?edgeAction(state,e.a,e.b,0,'remove'):reject(state,'missing-bond','找不到所选的键。');
    }
    return edgeAction(state,a,b,0,'remove');
  }
  function undo(state){
    const entry=states.get(state);
    if(!entry)return unknownState();
    return entry.prior?accept(entry.prior):reject(state,'nothing-to-undo','还没有可撤回的操作。');
  }

  function isomorphism(reference,el,matrix,sign){
    if(el.length!==reference.atoms.length)return null;
    const candidates=reference.signatures.map((key)=>sign.flatMap((v,i)=>v===key?[i]:[]));
    if(candidates.some((a)=>a.length===0))return null;
    const order=candidates.map((_,i)=>i).sort((a,b)=>candidates[a].length-candidates[b].length||a-b);
    const chosen=Array(el.length).fill(-1),taken=new Set();
    function search(depth){
      if(depth===order.length)return true;
      const i=order[depth];
      for(const j of candidates[i]){
        if(taken.has(j)||chosen.some((other,k)=>other>=0&&matrix[j][other]!==reference.matrix[i][k]))continue;
        chosen[i]=j;taken.add(j);
        if(search(depth+1))return true;
        chosen[i]=-1;taken.delete(j);
      }
      return false;
    }
    return search(0)?chosen:null;
  }
  function componentsOf(matrix){
    const seen=new Set(),groups=[];
    for(let i=0;i<matrix.length;i++)if(!seen.has(i)){
      const queue=[i];seen.add(i);groups.push(queue);
      for(let j=0;j<queue.length;j++)matrix[queue[j]].forEach((order,k)=>{
        if(order&&!seen.has(k)){seen.add(k);queue.push(k);}
      });
    }
    return groups;
  }
  function formulaFor(atoms){
    const qty=Object.fromEntries(elements.map((e)=>[e,0]));
    for(const a of atoms)qty[a.element]++;
    const order=qty.C?['C','H','N','O']:qty.N?['N','H','O']:['H','O'];
    return order.map((e)=>qty[e]===0?'':e+(qty[e]===1?'':qty[e])).join('');
  }
  const formulaDisplay=(s)=>s.replace(/[0-9]/g,(digit)=>'₀₁₂₃₄₅₆₇₈₉'[Number(digit)]);
  function draftPositions(atoms,matrix,groups){
    const num=atoms.length;
    if(num===1)return freeze({[atoms[0].id]:origin});
    const radius=Math.max(.75,Math.min(1.6,num*.22));
    const points=atoms.map((_,i)=>{
      const t=i*2*Math.PI/Math.max(1,num)-Math.PI/2;
      return [radius*Math.cos(t),radius*Math.sin(t),0];
    });
    if(groups.length===1&&num>=4){
      const edges=[];
      matrix.forEach((row,i)=>row.forEach((n,j)=>{if(n&&i<j)edges.push([i,j]);}));
      const crosses=([a,b],[c,d])=>a!==c&&a!==d&&b!==c&&b!==d&&(a<c&&c<b)!==(a<d&&d<b);
      const pairSome=test=>edges.some((edge,i)=>edges.slice(i+1).some(other=>test(edge,other)));
      const assign=sequence=>{
        const slots=points.slice();
        sequence.forEach((i,slot)=>{points[i]=slots[slot];});
      };
      // This small fused draft is two triangles sharing an actual edge.
      // Put that edge on the interior diagonal if creation order made the
      // unrelated chords cross; this is topology only, not a conformation.
      if(num===4&&edges.length===5&&edges.every(([a,b])=>matrix[a][b]===1)&&pairSome(crosses)){
        const degree=matrix.map(row=>row.filter(Boolean).length);
        const joint=degree.flatMap((d,i)=>d===3?[i]:[]);
        const side=degree.flatMap((d,i)=>d===2?[i]:[]);
        if(joint.length===2&&side.length===2)assign([joint[0],side[0],joint[1],side[1]]);
      }
      // A draft tree can retain these same circular slots without joining
      // unrelated rods. Depth-first order puts each subtree in one interval.
      if(edges.length===num-1&&pairSome(crosses)){
        const sequence=[];
        const visit=(here,parent)=>{
          sequence.push(here);
          matrix[here].forEach((order,next)=>{if(order&&next!==parent)visit(next,here);});
        };
        visit(0,-1);
        assign(sequence);
      } else if(edges.length===num){
        const simple=matrix.every(row=>row.filter(Boolean).length===2);
        // The mixed-order witness is the fixed four-slot carbon ring with
        // single/double shafts. It does not cover branches or triple bundles.
        const fourCarbonBundle=simple&&num===4&&atoms.every(a=>a.element==='C')&&
          edges.every(([a,b])=>matrix[a][b]<=2);
        const singles=edges.every(([a,b])=>matrix[a][b]===1);
        // A longer simple ring can cross only its multiple-bond bundles
        // while every single shaft stays clear. Its existing circular
        // slots are still enough: visit neighbors in graph order. This
        // does not cover branched mixed rings or change the four-slot rule.
        const longerMixedRing=simple&&num>=5&&!singles;
        const links=matrix.map(row=>row.flatMap((n,i)=>n?[i]:[]));
        // Four-slot schematic draft: a triangle, one terminal branch and
        // exactly one double bond on the triangle. Nonadjacent rods can
        // weld in real 3D when the branch crosses the opposite ring edge.
        // The same square-slot reorder leaves 45° corners that can force
        // the wider double-bond shafts through the adjacent single rod.
        // Only on this observed crossing, lay out a clear triangle and
        // put the branch outward. This remains an editable topology, not
        // a conformation, measured angle, or assertion of chemical stability.
        const branch=links.findIndex(ns=>ns.length===1);
        const mixedTriangleBranch=num===4&&branch>=0&&links.map(ns=>ns.length).sort().join(',')==='1,2,2,3'&&
          edges.filter(([a,b])=>matrix[a][b]===2).length===1&&
          edges.every(([a,b])=>matrix[a][b]===1||matrix[a][b]===2&&a!==branch&&b!==branch);
        const hub=mixedTriangleBranch?links[branch][0]:-1;
        const outer=hub>=0?links[hub].filter(i=>i!==branch):[];
        const tail=hub>=0?[Math.min(branch,hub),Math.max(branch,hub)]:[];
        if(mixedTriangleBranch&&crosses(tail,outer)){
          const dir=points[hub].map(x=>x/radius),side=[-dir[1],dir[0],0],circumradius=1.2/Math.sqrt(3);
          const dot=(p,v)=>p.reduce((sum,x,i)=>sum+x*v[i],0);
          outer.sort((a,b)=>dot(points[a],side)-dot(points[b],side));
          points[hub]=dir.map(x=>x*circumradius);
          points[branch]=dir.map(x=>x*(circumradius+1.2));
          outer.forEach((i,j)=>{points[i]=dir.map((x,k)=>-.5*circumradius*x+(j?1:-1)*.6*side[k]);});
        }else if(simple||singles){
          const cross2=([x,y],[u,v])=>x*v-y*u;
          const diff=([x,y],[u,v])=>[x-u,y-v];
          const clearCross=([a,b],[c,d])=>{
            if(!crosses([a,b],[c,d])||(!fourCarbonBundle&&!longerMixedRing&&(matrix[a][b]!==1||matrix[c][d]!==1)))return false;
            const ab=diff(points[b],points[a]),cd=diff(points[d],points[c]),den=cross2(ab,cd);
            if(Math.abs(den)<1e-9)return false;
            const t=cross2(diff(points[c],points[a]),cd)/den;
            const x=points[a][0]+t*ab[0],y=points[a][1]+t*ab[1];
            // The four-slot mixed case also has actual intersecting rods
            // on these diagonals. Keep the junction outside all atom shells.
            return points.every(([px,py])=>Math.hypot(px-x,py-y)>.39);
          };
          if(pairSome(clearCross)){
            const nbr=matrix.map(row=>row.flatMap((order,i)=>order?[i]:[]));
            const degree=nbr.map(x=>x.length),leaves=degree.flatMap((d,i)=>d===1?[i]:[]);
            // Peel trees to find the one cycle, then walk in attachment
            // order. Each branch subtree occupies its own contiguous arc.
            for(let i=0;i<leaves.length;i++){
              const leaf=leaves[i];degree[leaf]=0;
              for(const k of nbr[leaf])if(degree[k]>1&&--degree[k]===1)leaves.push(k);
            }
            const sequence=[],first=degree.indexOf(2);
            const descend=(here,parent)=>{
              sequence.push(here);
              for(const next of nbr[here])if(next!==parent&&degree[next]===0)descend(next,here);
            };
            if(first>=0){
              let here=first,back=-1;
              do{
                descend(here,back);
                const next=nbr[here].find(i=>i!==back&&degree[i]===2);
                back=here;here=next;
              }while(here!==first&&here!==undefined&&sequence.length<num);
            }
            if(sequence.length===num&&new Set(sequence).size===num){
              const pos=[];sequence.forEach((i,slot)=>{pos[i]=points[slot];});
              const distance=(p,a,b)=>{
                const ab=diff(b,a),ap=diff(p,a);
                const t=Math.min(1,Math.max(0,(ab[0]*ap[0]+ab[1]*ap[1])/(ab[0]**2+ab[1]**2)));
                return Math.hypot(ap[0]-t*ab[0],ap[1]-t*ab[1]);
              };
              // Conservative full-axis guards for this all-single branch:
              // the largest sphere is .385 and largest shaft .1071.
              const separated=simple||edges.every(([a,b],i)=>
                pos.every((p,k)=>k===a||k===b||distance(p,pos[a],pos[b])>.493)&&
                edges.slice(i+1).every(([c,d])=>a===c||a===d||b===c||b===d||
                  Math.min(distance(pos[a],pos[c],pos[d]),distance(pos[b],pos[c],pos[d]),
                    distance(pos[c],pos[a],pos[b]),distance(pos[d],pos[a],pos[b]))>.215));
              if(separated)assign(sequence);
            }
          }
        }
      } else if(edges.length===num+1&&edges.every(([a,b])=>matrix[a][b]===1)){
        // This is an editable schematic, not a stereochemical model. Two
        // simple single-bond loops sharing one junction can be separated as
        // two connected diagram lobes when the original slots weld rods.
        // Fused edges, other multiple-ring graphs, and mixed bonds stay as
        // they were, as does a draft already without a visible crossing.
        const links=matrix.map(row=>row.flatMap((order,i)=>order?[i]:[]));
        const joint=links.findIndex(neighbors=>neighbors.length===4);
        const crossesOutsideBall=([a,b],[c,d])=>{
          if(!crosses([a,b],[c,d]))return false;
          const [ax,ay]=points[a],[bx,by]=points[b],[cx,cy]=points[c],[dx,dy]=points[d];
          const det=(bx-ax)*(dy-cy)-(by-ay)*(dx-cx);
          if(Math.abs(det)<1e-9)return false;
          const t=((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/det;
          const x=ax+t*(bx-ax),y=ay+t*(by-ay);
          return points.every(([px,py])=>Math.hypot(px-x,py-y)>.40);
        };
        if(joint>=0&&links.every((neighbors,i)=>i===joint||neighbors.length===2)){
          if(pairSome(crossesOutsideBall)){
            const rings=[],seen=new Set([joint]);
            let valid=true;
            for(const start of links[joint]){
              if(seen.has(start))continue;
              const arc=[];
              for(let prev=joint,cur=start;cur!==joint;){
                if(cur==null||seen.has(cur)){valid=false;break;}
                seen.add(cur);arc.push(cur);
                const next=links[cur].find(i=>i!==prev);
                prev=cur;cur=next;
              }
              if(!valid||arc.length<2){valid=false;break;}
              rings.push(arc);
            }
            if(valid&&rings.length===2&&seen.size===num){
              points[joint]=[0,0,0];
              rings.forEach((arc,i)=>{
                const n=arc.length+1,rad=.57/Math.sin(Math.PI/n),side=i===0?-1:1;
                arc.forEach((atom,j)=>{
                  const t=(j+1)*2*Math.PI/n;
                  points[atom]=[side*rad*(1-Math.cos(t)),rad*Math.sin(t),0];
                });
              });
            }
          }
        }else if(num>=6&&atoms.every(a=>a.element==='C')&&pairSome(crossesOutsideBall)){
          // Only two all-single carbon rings sharing one real edge. Remove
          // that shared segment temporarily to follow the outer perimeter;
          // it becomes the one interior chord, never another connection.
          // Keep clean drafts, small triangular joins and other graphs
          // untouched. The slots still depict topology, not conformation.
          const joints=links.flatMap((ns,i)=>ns.length===3?[i]:[]);
          if(joints.length===2&&links.every(ns=>ns.length===2||ns.length===3)){
            const [u,v]=joints;
            if(links[u].includes(v)){
              const boundary=links.map((ns,i)=>i===u?ns.filter(j=>j!==v):i===v?ns.filter(j=>j!==u):ns);
              const sequence=[];
              let prev=-1,here=u;
              do{
                sequence.push(here);
                const next=boundary[here].find(j=>j!==prev);
                prev=here;here=next;
              }while(here!==u&&here!==undefined&&sequence.length<num);
              const split=sequence.indexOf(v);
              if(here===u&&sequence.length===num&&new Set(sequence).size===num&&split>=3&&num-split>=3)
                assign(sequence);
            }
          }
        }
      }
    }
    if(groups.length>1&&num>=4){
      const owner=[],edges=[];
      groups.forEach((g,id)=>g.forEach(i=>{owner[i]=id;}));
      matrix.forEach((row,i)=>row.forEach((n,j)=>{if(n&&i<j)edges.push([i,j]);}));
      // Since the draft uses a circle, separate fragments only when their
      // bond chords interleave. Otherwise both rods occupy a false junction
      // even in 3D, despite there being no atom or bond between the fragments.
      const crossing=edges.some(([a,b],i)=>edges.slice(i+1).some(([c,d])=>
        owner[a]!==owner[c]&&(a<c&&c<b)!==(a<d&&d<b)));
      if(crossing){
        let end=0;
        const gap=.90;
        for(const group of groups){
          const x=group.map(i=>points[i][0]),left=Math.min(...x),width=Math.max(...x)-left;
          for(const i of group)points[i][0]+=end-left;
          end+=width+gap;
        }
        const mid=(end-gap)*.5;
        points.forEach(p=>{p[0]-=mid;});
      }else{
        // A rod may touch a foreign ball even when no two chords cross.
        // Reuse the same circle and arrange foreign fragments in disjoint
        // runs. Require clearance for the actual 3-D glyph envelopes and
        // for the independent fixed-width ink in the 2-D fallback.
        const balls={H:.246,C:.385,N:.364,O:.379},
          rods=[0,.278,.367+.175,Math.hypot(.626,.174)+.147],
          ink=[0,2,4.375,6.375],
          xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),
          px=Math.min(64,265/Math.max(1,Math.max(...xs)-Math.min(...xs)),
            112/Math.max(1,Math.max(...ys)-Math.min(...ys)));
        const inkBall=i=>atoms[i].element==='H'?12:16,
          edgeGlyph=edges.map(([a,b])=>{
            const order=matrix[a][b];
            return {a,b,rod:rods[order]*Math.min(balls[atoms[a].element],balls[atoms[b].element]),
              stroke:ink[order]};
          });
        const distance=([x,y],[a,b],[c,d])=>{
          const u=c-a,v=d-b,f=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)));
          return Math.hypot(x-a-u*f,y-b-v*f);
        };
        const foreignBall=(places,{a,b,rod,stroke})=>places.some((p,i)=>owner[i]!==owner[a]&&
          distance(p,places[a],places[b])<Math.max(balls[atoms[i].element]+rod+.028,(inkBall(i)+stroke+1.8)/px));
        if(edgeGlyph.some(e=>foreignBall(points,e))){
          const together=groups.map(g=>g.slice().sort((a,b)=>a-b)),places=[];
          let best=null,cost=Infinity;
          const eligible=()=>edgeGlyph.every((e,i)=>{
            const {a,b,rod,stroke}=e;
            return !foreignBall(places,e)&&edgeGlyph.slice(i+1).every(({a:c,b:d,rod:r,stroke:s})=>
              owner[a]===owner[c]||Math.min(distance(places[a],places[c],places[d]),distance(places[b],places[c],places[d]),
                distance(places[c],places[a],places[b]),distance(places[d],places[a],places[b]))>=Math.max(rod+r+.028,(stroke+s+1)/px));
          });
          // With at most eight slots, try the cyclic orders within each
          // fragment. Keep its internal ordering, and choose the lowest
          // overall movement among safe placements. Leave all other layouts
          // and every graph/evidence field unchanged.
          const search=(group,slot)=>{
            if(group===together.length){
              if(!eligible())return;
              const move=places.reduce((sum,p,i)=>sum+(p[0]-points[i][0])**2+(p[1]-points[i][1])**2,0);
              if(move<cost){cost=move;best=places.slice();}
              return;
            }
            const part=together[group],n=part.length;
            for(let shift=0;shift<n;shift++){
              for(let i=0;i<n;i++)places[part[(i+shift)%n]]=points[(slot+i)%num];
              search(group+1,slot+n);
            }
          };
          for(let slot=0;slot<num;slot++)search(0,slot);
          if(best)best.forEach((p,i)=>{points[i]=p;});
        }
      }
    }
    return freeze(Object.fromEntries(atoms.map((a,i)=>[a.id,vector(...points[i])])));
  }
  function degrees(v,o,w){
    const u=v.map((x,i)=>x-o[i]),y=w.map((x,i)=>x-o[i]);
    const cos=u.reduce((d,x,i)=>d+x*y[i],0)/(Math.hypot(...u)*Math.hypot(...y));
    return Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
  }
  function referenceModel(ref,mapping,atoms){
    const order=mapping.map((i)=>atoms[i]);
    const positions=freeze(Object.fromEntries(order.map((atom,i)=>[atom.id,ref.positions[i]])));
    const angles=[],centers=[],lonePairDomains=[];
    for(const {index,lone} of ref.centers){
      const atom=order[index];
      const local=ref.matrix[index].flatMap((n,i)=>n?[i]:[]);
      centers.push(freeze({id:atom.id,element:atom.element,neighborCount:local.length,neighbors:freeze(local.map(i=>order[i].id)),
        lonePairs:lone.length,domainCount:lone.length+local.length,shape:ref.shape,shapeName:shapes[ref.shape]}));
      for(const direction of lone)lonePairDomains.push(freeze({center:atom.id,direction,schematic:true}));
      for(let i=0;i<local.length;i++)for(let j=i+1;j<local.length;j++){
        const a=order[local[i]].id,b=order[local[j]].id;
        angles.push(freeze({a,center:atom.id,b,degrees:degrees(positions[a],positions[atom.id],positions[b])}));
      }
    }
    return freeze({id:ref.id,name:ref.name,formula:ref.formula,formulaDisplay:formulaDisplay(ref.formula),shape:ref.shape,
      shapeName:shapes[ref.shape],positions,angles:freeze(angles),centers:freeze(centers),lonePairDomains:freeze(lonePairDomains),
      positionUnits:'relative',lonePairScope:'selected-centers',reference:true,source});
  }
  function analyze(state){
    if(!states.has(state))return unknownState();
    if(analyses.has(state))return analyses.get(state);
    const {atoms,bonds}=state;
    const index=new Map(atoms.map((a,i)=>[a.id,i]));
    const matrix=adjacency(atoms.length,bonds.map(b=>[index.get(b.a),index.get(b.b),b.order]));
    const groups=componentsOf(matrix),components=groups.length,connected=components===1;
    const actual=atoms.map(a=>a.element),sig=signatures(actual,matrix);
    const capacities=freeze(Object.fromEntries(atoms.map((atom,i)=>{
      const sum=matrix[i].reduce((n,j)=>n+j,0),limit=valence[atom.element];
      return [atom.id,freeze({used:sum,limit,left:limit-sum,neighborCount:matrix[i].filter(Boolean).length})];
    })));
    const complete=connected&&Object.values(capacities).every((item)=>item.left===0);
    let model=null;
    if(complete)for(const ref of templates){
      const match=isomorphism(ref,actual,matrix,sig);
      if(match!==null){model=referenceModel(ref,match,atoms);break;}
    }
    const status=!atoms.length?'empty':!connected?'disconnected':!complete?'incomplete':model?'matched':'unknown';
    const formula=model?model.formula:formulaFor(atoms);
    const snapshot=freeze({ok:true,formula,formulaDisplay:formulaDisplay(formula),status,matched:model?model.id:null,
      atoms,bonds,positions:model?model.positions:draftPositions(atoms,matrix,groups),positionMode:model?'reference':'schematic',
      connected,components,complete,valence:capacities,model});
    analyses.set(state,snapshot);
    return snapshot;
  }
  return freeze({elements,valence,maxAtoms,ids,source,initial,addAtom,removeAtom,addBond,setBond,removeBond,undo,analyze});
});
