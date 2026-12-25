(function(g){'use strict';
 function create({stage,session,transitFactory,reduced=()=>false,paintUI=()=>{}}){
  const transit=transitFactory.create(session,{isSeated:ticket=>stage.isSeated(ticket)});
  let time=0;
  const duration=.56;
  function paint(reset=false){
   const s=transit.getState();
   stage.update(s.data);
   paintUI({...s.data,busy:s.busy,reset});
  }
  function motion(ticket,progress){
   return stage.update(transit.getState().data,{motion:{id:ticket.id,ticket,preCommit:true,progress}});
  }
  function finish(ticket,reduce){
   if(!transit.move(ticket,1)){cancel();return false;}
   if(!reduce&&!ticket.duplicate&&!motion(ticket,1)){cancel();return false;}
   const ok=stage.prepareSeat(ticket,{reducedMotion:reduce})&&transit.arrive(ticket);
   if(!ok)transit.cancel();
   paint();
   return ok;
  }
  function request(action,id){
   if(action==='reset'){
    // Invalidate the moving card before repainting the fresh original trial.
    // Never publish a canceled old trial between these two operations.
    transit.cancel();time=0;
    session.dispatch('reset');
    paint(true);return true;
   }
   if(action!=='press')return false;
   const ticket=transit.request(id);
   if(!ticket)return false;
   time=0;
   if(ticket.duplicate||reduced())return finish(ticket,!ticket.duplicate);
   if(!motion(ticket,0)){cancel();return false;}
   paintUI({...transit.getState().data,busy:true});
   return true;
  }
  function tick(dt){
   const s=transit.getState(),ticket=s.active;
   if(!ticket||!Number.isFinite(dt)||dt<=0)return false;
   if(reduced())return finish(ticket,true);
   time=Math.min(duration,time+dt);
   if(time>=duration)return finish(ticket,false);
   const progress=time/duration;
   if(!transit.move(ticket,progress)||!motion(ticket,progress)){cancel();return false;}
   return true;
  }
  function cancel(){
   if(!transit.cancel())return false;
   time=0;paint();return true;
  }
  function repaint(){
   const s=transit.getState();
   if(s.active){
    if(!motion(s.active,s.progress)){cancel();return;}
    paintUI({...s.data,busy:true});
   }else paint();
  }
  return Object.freeze({request,tick,cancel,repaint});
 }
 g.ScienceSensorBenchInteraction=Object.freeze({create});
})(globalThis);
