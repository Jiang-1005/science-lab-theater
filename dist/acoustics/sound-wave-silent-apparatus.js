/* Silent hall-ready adapter for the existing classroom waveform and physical
   instrument. The host owns cameras, real frame presentation and events.
   No audio output, audio context, mic access, PCM, or internal clock. */
(function(root,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScienceSilentSoundWaveApparatus=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';
 const freeze=Object.freeze,keys=['a','b'],has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
 function create({T,Core,Instrument,Diagram}={}){
  if(!T?.Group||typeof Core?.solve!=='function'||typeof Core?.compareTimbre!=='function'||typeof Core?.sampleTimbre!=='function'||typeof Instrument?.create!=='function'||typeof Diagram?.render!=='function')return null;
  const apparatus=Instrument.create(T),root=apparatus.object;
  const rawTrack=(x,key)=>{const p=has(x,key)?x[key]:Core.defaults[key],d=Core.defaults[key];return freeze({frequency:has(p,'frequency')?p.frequency:d.frequency,amplitude:has(p,'amplitude')?p.amplitude:d.amplitude});};
  const rawParams=x=>freeze({a:rawTrack(x,'a'),b:rawTrack(x,'b'),windowMs:has(x,'windowMs')?x.windowMs:Core.defaults.windowMs});
  let raw=rawParams(Core.defaults),solution=Core.solve(raw),timbre=null,saved=null,phase=freeze({active:false,track:'a',degrees:0,index:null}),revision=0,disposed=false,shown=null;
  const active=()=>!disposed;
  const renderVisual=()=>{
   if(!active())return false;
   const track=solution.tracks[phase.track],i=phase.index;
   const args=phase.active?{status:'inspect',frequency:track.frequency,amplitude:track.amplitude,phase:phase.degrees*Math.PI/180,signal:track.signal,sampleSignal:Core.sampleTimbre,...(i!==null?{sampleValue:track.samples[i]}:{})}:{status:'idle'};
   shown=apparatus.setFrame(args);root.updateMatrixWorld(true);revision++;return true;
  };
  const snapshot=()=>freeze({solution,ordinary:raw,timbre,phase,visual:shown,revision,preparedOnly:true});
  function commit(next){
   if(!next?.ok)return false;
   // The original pinned sample belongs to its exact solved time dataset,
   // never the next window or new input. Keep an unpinned manual angle.
   if(phase.index!==null)phase=freeze({active:false,track:phase.track,degrees:0,index:null});
   solution=next;return renderVisual();
  }
  function setParams(input){
   if(!active()||timbre)return false;
   const next=Core.solve(input);if(!next.ok)return false;
   raw=rawParams(input??Core.defaults);return commit(next);
  }
  function setWindow(windowMs){
   if(!active())return false;
   if(timbre)return setTimbre(windowMs,timbre.ratio,timbre.thirdPhase);
   return setParams({...raw,windowMs});
  }
  function setTimbre(windowMs,ratio,thirdPhase=0){
   if(!active()||!timbre)return false;
   if(ratio==='sine')thirdPhase=0;
   const next=Core.compareTimbre(windowMs,ratio,thirdPhase);if(!next.ok)return false;
   timbre=freeze({windowMs:next.params.windowMs,ratio,thirdPhase});return commit(next);
  }
  function enterTimbre(){
   if(!active()||timbre)return false;
   const next=Core.compareTimbre(5,'third',0);if(!next.ok)return false;
   saved={solution,phase};timbre=freeze({windowMs:5,ratio:'third',thirdPhase:0});return commit(next);
  }
  function leaveTimbre(){
   if(!active()||!timbre||!saved)return false;
   solution=saved.solution;phase=saved.phase;saved=null;timbre=null;return renderVisual();
  }
  function inspectPhase(track,degrees){
   if(!active()||!keys.includes(track)||!Number.isInteger(degrees)||degrees<0||degrees>360)return false;
   phase=freeze({active:true,track,degrees,index:null});return renderVisual();
  }
  function inspectSample(track,index){
   if(!active()||!keys.includes(track)||!Number.isInteger(index)||index<0||index>=solution.timesMs.length)return false;
   const degrees=(solution.timesMs[index]*solution.tracks[track].frequency/1000%1)*360;
   phase=freeze({active:true,track,degrees,index});return renderVisual();
  }
  function selectTrack(track){
   if(!active()||!keys.includes(track))return false;
   return phase.index!==null?inspectSample(track,phase.index):inspectPhase(track,phase.degrees);
  }
  function clearSelection(){
   if(!active())return false;
   phase=freeze({active:false,track:phase.track,degrees:0,index:null});return renderVisual();
  }
  function reset(){
   if(!active())return false;
   raw=rawParams(Core.defaults);solution=Core.solve(raw);timbre=null;saved=null;
   phase=freeze({active:false,track:'a',degrees:0,index:null});return renderVisual();
  }
  // The stage1 host has no actual presentation receipt and no picking
  // authority. The original digital chart is prepared, but not an
  // observed frame. Future native host owns controls and real submission.
  function renderDiagram(host){
   if(!active()||!host)return null;
   return Diagram.render(host,{solution,compact:host.clientWidth<540,canPick:false,pin:phase.index??-1});
  }
  function attach(parent){
   if(!active()||!parent?.isObject3D||parent===root||root.parent&&root.parent!==parent)return false;
   for(let p=parent;p;p=p.parent)if(p===root)return false;
   if(root.parent!==parent)parent.add(root);root.updateWorldMatrix(true,true);return true;
  }
  function detach(){if(!active())return false;root.removeFromParent();return true;}
  function dispose(){if(disposed)return false;disposed=true;apparatus.dispose();return true;}
  renderVisual();
  return freeze({root,speaker:apparatus.speaker,microphone:apparatus.microphone,anchors:apparatus.anchors,attach,detach,dispose,setParams,setWindow,enterTimbre,setTimbre,leaveTimbre,inspectPhase,inspectSample,selectTrack,clearSelection,reset,renderDiagram,snapshot,isDisposed:()=>disposed});
 }
 return freeze({create});
});
