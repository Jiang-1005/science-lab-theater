/* Editable classroom ball-and-stick graph; never a chemistry stability predictor. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.MoleculeBuilderCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const valence=freeze({H:1,C:4,N:3,O:2}),elements=freeze(Object.keys(valence)),maxAtoms=8;
  const ids=freeze(['water','ammonia','methane','carbon-dioxide','acetylene','hydrogen','oxygen','nitrogen']);
  const source='https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity';
  const diatomicSource='https://openstax.org/books/chemistry-2e/pages/8-1-valence-bond-theory';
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
      [{index:1,lone:[]},{index:2,lone:[]}]),
    // Two nuclei, one connection. These relative positions do not encode
    // actual bond lengths or magnetic/electronic structure. No third centre
    // or angle can be inferred, and no centre-only lone pair is displayed.
    template('hydrogen','氢气','H2','linear',['H','H'],[[0,1,1]],[vector(-.5,0,0),vector(.5,0,0)],[]),
    template('oxygen','氧气','O2','linear',['O','O'],[[0,1,2]],[vector(-.5,0,0),vector(.5,0,0)],[]),
    template('nitrogen','氮气','N2','linear',['N','N'],[[0,1,3]],[vector(-.5,0,0),vector(.5,0,0)],[])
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
  // A structural-edit operation, not a reaction or a stability prediction.
  // An atom's identity and existing compatible bond objects remain intact.
  function replaceAtom(state,id,element){
    const previous=states.get(state);
    if(!previous)return unknownState();
    const atom=known(state,id);
    if(!atom)return reject(state,'missing-atom','找不到所选的原子。');
    if(typeof element!=='string'||!own(valence,element))return reject(state,'invalid-element','请选择 H、C、N 或 O。');
    if(atom.element===element)return accept(state,id);
    const sum=used(state,id),limit=valence[element];
    if(sum>limit)return reject(state,'valence-limit',element+' 在这个教具中的键级总和不能超过 '+limit+'；原子及原键保持不变。',{atom:id,limit});
    return accept(create(state.atoms.map(a=>a===atom?freeze({id,element}):a),state.bonds,previous.next,state),id);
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
        // A four-slot ring with one terminal branch (five symbols total)
        // must keep its graph order when just one ring edge becomes double.
        // Reuse its circular topology slots, only on a genuine crossing.
        // This is still a schematic for an editable draft, not a molecule.
        const mixedFourCycleBranch=num===5&&branch>=0&&links[links[branch][0]].length===3&&links.map(ns=>ns.length).sort().join(',')==='1,2,2,2,3'&&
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
        }else if(simple||singles||mixedFourCycleBranch){
          const cross2=([x,y],[u,v])=>x*v-y*u;
          const diff=([x,y],[u,v])=>[x-u,y-v];
          const clearCross=([a,b],[c,d])=>{
            if(!crosses([a,b],[c,d])||(!fourCarbonBundle&&!longerMixedRing&&!mixedFourCycleBranch&&(matrix[a][b]!==1||matrix[c][d]!==1)))return false;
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
              // The terminal branch can sit just 36° from one ring edge
              // in these pentagonal slots. A double shaft on that edge
              // would then meet its neighboring single rod outside the
              // shared atom. Keep all four ring symbols in their slots;
              // turn just the terminal branch outward at the same length.
              // The schematic never supplies an actual bond angle.
              let branchOut=false;
              if(mixedFourCycleBranch){
                const junction=links[branch][0],p=pos[junction],end=pos[branch],v=diff(end,p),length=Math.hypot(...v);
                branchOut=links[junction].some(i=>{
                  if(i===branch||matrix[junction][i]!==2)return false;
                  const u=diff(pos[i],p),cos=(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*length);
                  return cos>.5; // These discrete slots give 36° or at least 72°.
                });
                if(branchOut)pos[branch]=p.map(x=>x*(1+length/radius));
              }
              const distance=(p,a,b)=>{
                const ab=diff(b,a),ap=diff(p,a);
                const t=Math.min(1,Math.max(0,(ab[0]*ap[0]+ab[1]*ap[1])/(ab[0]**2+ab[1]**2)));
                return Math.hypot(ap[0]-t*ab[0],ap[1]-t*ab[1]);
              };
              // Preserve the previous all-single guard exactly. For this
              // narrow mixed branch, protect the full double-shaft envelope
              // (lateral offset plus rod radius) from unrelated balls/rods.
              const envelope=(a,b)=>matrix[a][b]===2?.385*(.367+.175):.385*.278;
              const ballGap=(a,b)=>mixedFourCycleBranch?.385+envelope(a,b)+.028:.493;
              const rodGap=(a,b,c,d)=>mixedFourCycleBranch?envelope(a,b)+envelope(c,d)+.028:.215;
              const separated=simple||edges.every(([a,b],i)=>
                pos.every((p,k)=>k===a||k===b||distance(p,pos[a],pos[b])>ballGap(a,b))&&
                edges.slice(i+1).every(([c,d])=>a===c||a===d||b===c||b===d||
                  Math.min(distance(pos[a],pos[c],pos[d]),distance(pos[b],pos[c],pos[d]),
                    distance(pos[c],pos[a],pos[b]),distance(pos[d],pos[a],pos[b]))>rodGap(a,b,c,d)));
              if(separated){assign(sequence);if(branchOut)points[branch]=pos[branch];}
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
        }else if(num>=5&&atoms.every(a=>a.element==='C')&&pairSome(crossesOutsideBall)){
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
              // The five-carbon triangle and quadrilateral have respective
              // perimeter arcs of two and three edges across the shared bond.
              // Keep the existing larger-ring condition and every clean draft.
              const separatedRings=num===5?split>=2&&num-split>=2:split>=3&&num-split>=3;
              if(here===u&&sequence.length===num&&new Set(sequence).size===num&&separatedRings)
                assign(sequence);
            }else if(num===7){
              // Three internally disjoint single-bond paths of lengths
              // 2, 3, 3 between nonadjacent carbon junctions. A topology
              // sketch only: the middle path and the two outer paths must
              // not draw false junctions. No conformation or angle implied.
              const paths=[],seen=new Set([u,v]);let valid=true;
              for(const start of links[u]){
                const path=[];let prev=u,here=start;
                while(here!==v&&here!==undefined&&!seen.has(here)&&links[here].length===2){
                  path.push(here);seen.add(here);
                  const next=links[here].find(j=>j!==prev);prev=here;here=next;
                }
                if(here!==v){valid=false;break;}
                paths.push(path);
              }
              if(valid&&seen.size===num&&paths.map(p=>p.length).sort().join(',')==='1,2,2'){
                const middle=paths.find(p=>p.length===1)[0],outside=paths.filter(p=>p.length===2);
                const dx=points[v][0]-points[u][0],dy=points[v][1]-points[u][1],length=Math.hypot(dx,dy),
                  x=dx/length,y=dy/length;
                const sideScore=p=>p.reduce((sum,i)=>sum-y*points[i][0]+x*points[i][1],0);
                outside.sort((a,b)=>sideScore(b)-sideScore(a)||a[0]-b[0]);
                const place=(i,h,k)=>{points[i]=[x*h-y*k,y*h+x*k,0];};
                place(u,-1.25,0);place(v,1.25,0);place(middle,0,0);
                outside.forEach((path,j)=>{
                  const side=j===0?1:-1;
                  place(path[0],-.55,side*1.22);place(path[1],.55,side*1.22);
                });
              }
            }
          }
        }
      }
    }
    // One terminal branch on a 5–7 member all-carbon draft ring, with at
    // most one double ring edge. Creation-order slots can weld unrelated
    // shafts or let two incident shafts meet outside their shared ball.
    // This is a graph layout only: no bond angles, lengths or molecule match.
    if(groups.length===1&&num>=6&&atoms.every(a=>a.element==='C')){
      const links=matrix.map(row=>row.flatMap((n,i)=>n?[i]:[])),
        leaves=links.flatMap((ns,i)=>ns.length===1?[i]:[]),hubs=links.flatMap((ns,i)=>ns.length===3?[i]:[]);
      const edges=[];matrix.forEach((row,i)=>row.forEach((n,j)=>{if(n&&i<j)edges.push([i,j,n]);}));
      if(leaves.length===1&&hubs.length===1&&links[leaves[0]][0]===hubs[0]&&
          matrix[leaves[0]][hubs[0]]===1&&links.every(ns=>ns.length>=1&&ns.length<=3)&&
          edges.length===num&&edges.every(e=>e[2]<=2)&&edges.filter(e=>e[2]===2).length<=1){
        const leaf=leaves[0],hub=hubs[0],sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t),
          dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),dist=(a,b)=>Math.hypot(...sub(a,b)),unit=a=>a.map(x=>x/Math.hypot(...a)),
          cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
        // Use an interior witness in the stage's actual finite cylinders,
        // with its original inset and inscribed faceting radius. Do not
        // rearrange a draft just because two screen projections intersect.
        let ratio=1;
        for(let i=0;i<num;i++)for(let j=i+1;j<num;j++)ratio=Math.min(ratio,dist(points[i],points[j])*.795/.77);
        const R=.385*ratio,ref=[Math.sin(340*Math.PI/180)*Math.cos(17*Math.PI/180),Math.sin(17*Math.PI/180),
          Math.cos(340*Math.PI/180)*Math.cos(17*Math.PI/180)],rods=[];
        for(const [i,j,order] of edges){
          const u=unit(sub(points[j],points[i])),n=unit(cross(u,ref)),rad=R*(order===1?.278:.175);
          for(const offset of order===1?[0]:[-.367*R,.367*R]){
            const inset=Math.min(Math.sqrt(R*R-offset*offset)*.859,Math.sqrt(Math.max(0,(.99*R)**2-(Math.abs(offset)+rad)**2))),
              a=add(add(points[i],n,offset),u,inset),b=add(add(points[j],n,offset),u,-inset);
            rods.push({i,j,a,b,u,len:dist(a,b),r:rad*Math.cos(Math.PI/32)*.999});
          }
        }
        const nearest=(r,p)=>add(r.a,r.u,Math.max(0,Math.min(r.len,dot(sub(p,r.a),r.u)))),
          inside=(r,p)=>{const t=dot(sub(p,r.a),r.u);return t>1e-5&&t<r.len-1e-5&&dist(p,add(r.a,r.u,t))<r.r-1e-5;},
          containsBoth=(a,b,p)=>inside(a,p)&&inside(b,p)&&points.every(y=>dist(p,y)>R*1.005),
          witness=(a,b,p,q)=>containsBoth(a,b,add(p,sub(q,p),a.r/(a.r+b.r)));
        const overlap=(a,b)=>{
          if(a.i===b.i&&a.j===b.j)return false;
          const uv=dot(a.u,b.u),v=sub(a.a,b.a),den=1-uv*uv;
          if(den>1e-10){
            const x=(uv*dot(b.u,v)-dot(a.u,v))/den,y=(dot(b.u,v)-uv*dot(a.u,v))/den;
            if(witness(a,b,add(a.a,a.u,x),add(b.a,b.u,y)))return true;
          }
          // An incident overlap may begin outside the shared ball even
          // though its nearest axes meet inside. Sample its short collar.
          const shared=[a.i,a.j].find(i=>i===b.i||i===b.j);
          if(shared!==undefined)for(const [p,q] of [[a,b],[b,a]]){
            const t=dot(sub(points[shared],p.a),p.u),sign=shared===p.i?1:-1;
            const lateral=[-p.u[1],p.u[0],0];
            for(let k=0;k<=76;k++){
              const x=add(p.a,p.u,t+sign*R*(.90+k*.02));
              if(witness(p,q,x,nearest(q,x)))return true;
              for(const side of [-1,1])if(containsBoth(p,q,add(x,lateral,side*p.r*.997)))return true;
            }
          }
          return false;
        };
        if(rods.some((a,i)=>rods.slice(i+1).some(b=>overlap(a,b)))){
          const ring=[],walk=new Set();let here=hub,prev=leaf;
          while(here!==undefined&&!walk.has(here)){
            walk.add(here);ring.push(here);
            const next=links[here].find(j=>j!==prev&&j!==leaf);prev=here;here=next;
          }
          if(here===hub&&ring.length===num-1){
            // Use the broad horizontal side of the existing diagram, with
            // the terminal branch outside the ring. The creation slots and
            // cyclic order fix the orientation independently of bond order.
            const phase=hub*2*Math.PI/num-Math.PI/2,nextPhase=ring[1]*2*Math.PI/num-Math.PI/2,
              side=Math.cos(phase)<-1e-8?-1:1,direction=Math.sin(nextPhase-phase)<-1e-8?-1:1;
            ring.forEach((i,j)=>{const t=(side>0?0:Math.PI)+direction*j*2*Math.PI/ring.length;points[i]=[radius*Math.cos(t),radius*Math.sin(t),0];});
            points[leaf]=[side*(radius+1.20),0,0];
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
    // Two singly connected C symbols with six terminal H symbols. A
    // completed editable tree, or undo of just one terminal H connection,
    // may place neighboring real shafts in the same space outside the
    // shared ball, or inside one disconnected component's crossed chords.
    // Keep all other drafts and every already-clear layout untouched.
    if(num===8&&atoms.filter(a=>a.element==='C').length===2&&atoms.every(a=>a.element==='C'||a.element==='H')){
      const hubs=atoms.flatMap((a,i)=>a.element==='C'?[i]:[]),[left,right]=hubs,
        ends=atoms.flatMap((a,i)=>a.element==='H'?[i]:[]),
        links=matrix.map(row=>row.flatMap((n,i)=>n?[i]:[])),
        free=ends.filter(i=>links[i].length===0);
      const eligible=matrix[left][right]===1&&free.length<=1&&ends.every(i=>{
        const ns=links[i];return !ns.length||ns.length===1&&hubs.includes(ns[0])&&matrix[i][ns[0]]===1;
      })&&hubs.every(i=>links[i].length>=3&&links[i].length<=4);
      if(eligible){
        // Match the original stage's finite single-cylinder axis, inset,
        // and shared visual radius ratio. The 32-sided cylinder encloses
        // this slightly smaller strip in the topology plane; an area
        // witness beyond an atom is a real, not projected-only, false join.
        const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),
          vec=(a,b)=>[b[0]-a[0],b[1]-a[1]],
          plus=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1]],
          cross=(a,b)=>a[0]*b[1]-a[1]*b[0],
          base=atoms.map(a=>a.element==='C'?.385:.246),
          inscribed=Math.cos(Math.PI/32)*.999;
        let ratio=1;
        for(let i=0;i<num;i++)for(let j=i+1;j<num;j++)ratio=Math.min(ratio,dist(points[i],points[j])*.795/(base[i]+base[j]));
        const rad=base.map(r=>r*ratio),rods=[];
        for(let i=0;i<num;i++)for(const j of links[i])if(i<j){
          const d=vec(points[i],points[j]),length=Math.hypot(...d);
          if(!(length>1e-8))continue;
          const unit=d.map(x=>x/length),r=.278*Math.min(rad[i],rad[j]),
            inset=R=>Math.min(.859*R,Math.sqrt(Math.max(0,(.99*R)**2-r*r))),
            a=plus(points[i],unit,inset(rad[i])),b=plus(points[j],unit,-inset(rad[j])),
            n=[-unit[1]*r*inscribed,unit[0]*r*inscribed];
          // Counter-clockwise rectangle; its interior belongs to the actual cylinder.
          rods.push({i,j,box:[plus(a,n,-1),plus(b,n,-1),plus(b,n),plus(a,n)]});
        }
        const overlap=(a,b)=>{
          let poly=a.box;
          for(let k=0;k<4&&poly.length;k++){
            const o=b.box[k],u=vec(o,b.box[(k+1)%4]),side=p=>cross(u,vec(o,p)),next=[];
            for(let m=0;m<poly.length;m++){
              const p=poly[m],q=poly[(m+1)%poly.length],x=side(p),y=side(q);
              if(x>=0)next.push(p);
              if((x>=0)!==(y>=0))next.push(plus(p,vec(p,q),x/(x-y)));
            }
            poly=next;
          }
          const area=Math.abs(poly.reduce((s,p,k)=>s+cross(p,poly[(k+1)%poly.length]),0))*.5;
          if(poly.length<3||area<1e-6)return false;
          const middle=poly.reduce((sum,p)=>plus(sum,p,1/poly.length),[0,0]);
          // Stay inside both finite cylinders, away from their round-off
          // boundary and outside every atom's full teaching envelope.
          return poly.some(p=>{
            const witness=plus(p,vec(p,middle),.025);
            return points.every((q,i)=>dist(q,witness)>rad[i]*1.005);
          });
        };
        if(rods.some((a,i)=>rods.slice(i+1).some(b=>overlap(a,b)))){
          // Separate two diagram hubs and fan their own terminals outward.
          // An unconnected H remains a separate symbol near its previous
          // side, with no imaginary shaft. These are only graph slots, not
          // a molecular conformation or calculated bond angles/lengths.
          hubs.forEach((hub,side)=>{
            const x=side?.74:-.74,own=links[hub].filter(i=>ends.includes(i));
            const vacant=free.length&&own.length===2?free[0]:-1;
            if(vacant>=0)own.push(vacant);
            own.sort((a,b)=>a-b);points[hub]=[x,0,0];
            own.forEach((i,j)=>{
              const angle=(j-1)*Math.PI/3,reach=i===vacant?1.75:1.13;
              points[i]=[x+(side?1:-1)*reach*Math.cos(angle),reach*Math.sin(angle),0];
            });
          });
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
    const diatomic=ref.atoms.length===2;
    return freeze({id:ref.id,name:ref.name,formula:ref.formula,formulaDisplay:formulaDisplay(ref.formula),shape:ref.shape,
      shapeName:shapes[ref.shape],positions,angles:freeze(angles),centers:freeze(centers),lonePairDomains:freeze(lonePairDomains),
      positionUnits:'relative',lonePairScope:'selected-centers',reference:true,source:diatomic?diatomicSource:source,
      ...(diatomic?{diatomic:true,bondOrder:ref.bonds[0][2]}:{})});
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
  return freeze({elements,valence,maxAtoms,ids,source,initial,addAtom,replaceAtom,removeAtom,addBond,setBond,removeBond,undo,analyze});
});
