/* Rigid unit squares on a discrete lattice. In model coordinates +x is right,
 * +y is down. Each face uses right-handed (u,v,n=u×v); the flat root has
 * u=+x,v=+y,n=+z, and folds into -z to leave the final normals outward.
 * No list of the accepted nets is used. The optional stage transform
 * (x,y,z)→(x,-y,-z) preserves handedness in a y-up renderer.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.CubeNetCore=factory();
})(typeof globalThis==='object'?globalThis:this,function cubeNetFactory(){
  'use strict';
  const freeze=Object.freeze, letters='ABCDEF';
  const limits=freeze({grid:freeze([-32,32]),angle:freeze([0,90]),faceCount:6});
  const dirs=freeze([{dx:1,dy:0},{dx:0,dy:1},{dx:-1,dy:0},{dx:0,dy:-1}].map(freeze));
  const empty=freeze([]);
  const U=freeze([1,0,0]),V=freeze([0,1,0]),N=freeze([0,0,1]);
  const clean=x=>x===0?0:x;
  const vec=(x,y,z)=>freeze([clean(x),clean(y),clean(z)]);
  const mix=(a,ka,b,kb)=>vec(a[0]*ka+b[0]*kb,a[1]*ka+b[1]*kb,a[2]*ka+b[2]*kb);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const offset=(p,a,amount)=>mix(p,1,a,amount);
  const gridKey=(x,y)=>x+','+y;
  const isId=id=>typeof id==='string'&&id.length===1&&letters.includes(id);
  const issue=(code,id)=>freeze(id===undefined?{code}:{code,id});

  function parsed(input){
    const result=[],issues=[];
    if(!Array.isArray(input))return {faces:empty,issues:freeze([issue('not-an-array')])};
    if(input.length>limits.faceCount)issues.push(issue('too-many-faces'));
    const spots=new Set(), ids=new Set();
    // Editable workshop has at most six identities; oversized input is
    // rejected without wasting time on arbitrary tail data.
    for(const p of input.slice(0,limits.faceCount)){
      if(!p||!isId(p.id)){issues.push(issue('invalid-id',p?.id));continue;}
      const {id,x,y}=p;
      if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)){issues.push(issue('noninteger-grid',id));continue;}
      if(x<limits.grid[0]||x>limits.grid[1]||y<limits.grid[0]||y>limits.grid[1]){
        issues.push(issue('grid-out-of-range',id));continue;
      }
      if(ids.has(id)){issues.push(issue('duplicate-id',id));continue;}
      const address=gridKey(x,y);
      if(spots.has(address)){issues.push(issue('duplicate-coordinate',id));continue;}
      ids.add(id);spots.add(address);
      result.push(freeze({id,x:clean(x),y:clean(y)}));
    }
    result.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
    return {faces:freeze(result),issues:freeze(issues)};
  }

  // A translation-independent and D4-independent key, not a solution key.
  function shapeKey(faces){
    if(!faces.length)return null;
    const candidates=[];
    for(const swap of [false,true])for(const sx of [-1,1])for(const sy of [-1,1]){
      const positions=faces.map(({x,y})=>[sx*(swap?y:x),sy*(swap?x:y)]);
      const left=Math.min(...positions.map(z=>z[0])),top=Math.min(...positions.map(z=>z[1]));
      candidates.push(positions.map(z=>[z[0]-left,z[1]-top])
        .sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(z=>gridKey(...z)).join(';'));
    }
    return candidates.sort()[0];
  }

  function holeCells(faces,at){
    if(!faces.length)return empty;
    const left=Math.min(...faces.map(f=>f.x))-1,right=Math.max(...faces.map(f=>f.x))+1;
    const top=Math.min(...faces.map(f=>f.y))-1,bottom=Math.max(...faces.map(f=>f.y))+1;
    const visited=new Set([gridKey(left,top)]),queue=[[left,top]];
    for(let i=0;i<queue.length;i++){
      const [x,y]=queue[i];
      for(const {dx,dy} of dirs){
        const nx=x+dx,ny=y+dy,key=gridKey(nx,ny);
        if(nx<left||nx>right||ny<top||ny>bottom||at.has(key)||visited.has(key))continue;
        visited.add(key);queue.push([nx,ny]);
      }
    }
    const holes=[];
    for(let x=left+1;x<right;x++)for(let y=top+1;y<bottom;y++){
      const key=gridKey(x,y);
      if(!at.has(key)&&!visited.has(key))holes.push(freeze({x,y}));
    }
    return freeze(holes);
  }

  function topology(faces,requestedRoot){
    const byId=new Map(faces.map(f=>[f.id,f]));
    const at=new Map(faces.map(f=>[gridKey(f.x,f.y),f.id]));
    const rootId=byId.has(requestedRoot)?requestedRoot:faces[0]?.id??null;
    const links=new Map(),edges=[],hinges=[],groups=[],seen=new Set();
    for(const f of faces){
      const near=[];
      for(const {dx,dy} of dirs){
        const id=at.get(gridKey(f.x+dx,f.y+dy));
        if(!id)continue;
        near.push({id,dx,dy});
        if(f.id<id)edges.push(freeze({a:f.id,b:id,dx,dy}));
      }
      links.set(f.id,near);
    }
    for(const start of [rootId,...byId.keys()]){
      if(!start||seen.has(start))continue;
      const group=[start];seen.add(start);
      for(let i=0;i<group.length;i++){
        const parentId=group[i];
        for(const {id:childId,dx,dy} of links.get(parentId)){
          if(seen.has(childId))continue;
          seen.add(childId);group.push(childId);
          if(start===rootId)hinges.push(freeze({parentId,childId,dx,dy}));
        }
      }
      groups.push(freeze(group.sort()));
    }
    const holes=holeCells(faces,at);
    return {byId,rootId,rootAdjusted:requestedRoot!=null&&requestedRoot!==rootId,components:freeze(groups),
      edges:freeze(edges),hinges:freeze(hinges),hasCycle:edges.length>faces.length-groups.length,
      holes,hasHole:holes.length>0};
  }

  function flatFrames(faces,root){
    if(!root)return empty;
    return freeze(faces.map(f=>freeze({...f,center:vec(f.x-root.x,f.y-root.y,0),u:U,v:V,normal:N})));
  }

  function foldFrames(faces,t,angle){
    const root=t.byId.get(t.rootId);
    if(!angle)return flatFrames(faces,root);
    const theta=angle*Math.PI/180, c=angle===90?0:Math.cos(theta), s=angle===90?1:Math.sin(theta);
    const poses=new Map([[root.id,freeze({...root,center:vec(0,0,0),u:U,v:V,normal:N})]]);
    for(const {parentId,childId,dx,dy} of t.hinges){
      const dad=poses.get(parentId), child=t.byId.get(childId);
      let u=dad.u,v=dad.v,normal,edgeCenter,center;
      if(dx){
        u=mix(dad.u,c,dad.normal,-dx*s);
        normal=mix(dad.normal,c,dad.u,dx*s);
        edgeCenter=offset(dad.center,dad.u,dx/2);
        center=offset(edgeCenter,u,dx/2);
      }else{
        v=mix(dad.v,c,dad.normal,-dy*s);
        normal=mix(dad.normal,c,dad.v,dy*s);
        edgeCenter=offset(dad.center,dad.v,dy/2);
        center=offset(edgeCenter,v,dy/2);
      }
      poses.set(childId,freeze({...child,center,u,v,normal}));
    }
    return freeze(faces.map(f=>poses.get(f.id)));
  }

  function overlapping(targets){
    const groups=new Map();
    for(const f of targets){
      const key=f.normal.join(',');
      if(!groups.has(key))groups.set(key,{normal:f.normal,faceIds:[]});
      groups.get(key).faceIds.push(f.id);
    }
    return freeze([...groups.values()].filter(z=>z.faceIds.length>1)
      .map(g=>freeze({normal:g.normal,faceIds:freeze(g.faceIds)})));
  }

  function comparisonPairs(targets){
    const out=[];
    for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++){
      const a=targets[i],b=targets[j];
      out.push(freeze({a:a.id,b:b.id,kind:dot(a.normal,b.normal)===-1?'opposite':'adjacent'}));
    }
    return freeze(out);
  }

  function inspect(input,requestedRoot){
    const {faces,issues}=parsed(input),t=topology(faces,requestedRoot);
    const candidate=!issues.length&&faces.length===limits.faceCount&&
      t.components.length===1&&!t.hasHole&&!t.hasCycle;
    const targets=candidate?foldFrames(faces,t,90):empty;
    const overlaps=targets.length?overlapping(targets):empty;
    const reason=issues.length?'invalid-layout':faces.length!==limits.faceCount?'incomplete':
      t.components.length!==1?'disconnected':t.hasHole?'hole':t.hasCycle?'cycle':
      overlaps.length?'overlap':'valid';
    const valid=reason==='valid';
    const analysis=freeze({ok:!issues.length,valid,reason,faces,rootId:t.rootId,rootAdjusted:t.rootAdjusted,
      key:issues.length?null:shapeKey(faces),components:t.components,componentCount:t.components.length,
      edges:t.edges,hinges:t.hinges,hasCycle:t.hasCycle,holes:t.holes,hasHole:t.hasHole,
      foldable:candidate,targets,overlaps,relationships:valid?comparisonPairs(targets):empty,issues});
    return {analysis,t};
  }

  const analyze=(faces,rootId)=>inspect(faces,rootId).analysis;

  function pose(faces,angleDeg=0,rootId){
    const {analysis,t}=inspect(faces,rootId);
    const useAngle=typeof angleDeg==='number'&&Number.isFinite(angleDeg)&&angleDeg>=0&&angleDeg<=90;
    const actual=useAngle&&analysis.foldable?clean(angleDeg):0;
    const frames=actual===90?analysis.targets:actual?foldFrames(analysis.faces,t,actual):
      flatFrames(analysis.faces,t.byId.get(analysis.rootId));
    return freeze({ok:analysis.ok&&useAngle,valid:analysis.valid,reason:useAngle?analysis.reason:'invalid-angle',
      foldable:analysis.foldable,requestedAngle:useAngle?clean(angleDeg):null,angleDeg:actual,
      rootId:analysis.rootId,faces:frames,overlaps:analysis.overlaps,issues:analysis.issues});
  }

  return freeze({limits,analyze,pose});
});
