(function(g){
'use strict';
function build(T,parent,{w=1.55,d=.70}={}){
 const station=new T.Group();station.name='greenhouse-specimen-station';station.position.set(0,0,-1.8);parent.add(station);
 const matte=(color,roughness=.74,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const mortar=matte('#93816a'), limestone=matte('#bfad91'), quartz=matte('#dcd6bd',.31), brass=matte('#9b743d',.37,.65), soil=matte('#524837'), clay=matte('#aa664d'), glaze=matte('#6c8c7c',.32);
 const glass=new T.MeshPhysicalMaterial({color:'#d5eeea',transparent:true,opacity:.27,roughness:.09,metalness:0,clearcoat:.8,depthWrite:false,side:T.FrontSide});
 function mesh(n,geometry,material,x,y,z){const o=new T.Mesh(geometry,material);o.name=n;o.position.set(x,y,z);station.add(o);return o;}
 function box(n,x,y,z,a,b,c,m){return mesh(n,new T.BoxGeometry(a,b,c),m,x,y,z);}
 function turned(n,x,y,z,p,m){return mesh(n,new T.LatheGeometry(p.map(([r,h])=>new T.Vector2(r,h)),40),m,x,y,z);}
 box('stone-plinth',0,.055,0,1.46,.11,.60,mortar);
 for(const x of [-.49,.49]){
   box('pier-core',x,.401,0,.235,.602,.45,mortar);
   for(let i=0;i<3;i++)box('dressed-limestone-course',x,.205+i*.196,0,.258,.185,.473,limestone);
 }
 box('quartz-underedge',0,.718,0,1.475,.046,.611,limestone);
 box('quartz-slab',0,.764,0,1.53,.060,.65,quartz);
 const y=.794;
 turned('specimen-tray',-.34,y,0,[[0,0],[.205,0],[.222,.016],[.222,.035],[.202,.044],[0,.044]],glaze);
 turned('bell-jar-thick-shell',-.34,y+.044,0,[[.174,0],[.183,0],[.183,.02],[.18,.029],[.18,.247],[.173,.301],[.15,.35],[.116,.39],[.066,.415],[0,.424],[0,.415],[.061,.406],[.109,.382],[.143,.345],[.165,.297],[.172,.247],[.172,.029],[.174,.019],[.174,0]],glass).renderOrder=4;
 turned('brass-cloche-handle',-.34,y+.468,0,[[0,0],[.025,0],[.019,.013],[.016,.03],[.028,.045],[.029,.058],[.022,.071],[0,.078]],brass);
 for(const [x,z,m,r] of [[.23,.055,clay,.097],[.49,-.045,glaze,.081]]){
   turned('ceramic-specimen-pot',x,y,z,[[0,0],[r*.59,0],[r*.66,.015],[r*.89,.103],[r,.107],[r,.125],[r*.89,.125],[r*.84,.106],[r*.6,.022],[0,.022]],m);
   turned('recessed-sample-medium',x,y+.089,z,[[0,0],[r*.828,0],[r*.828,.005],[0,.005]],soil);
 }
 const plate=box('blank-brass-specimen-plate',.29,y+.034,.217,.23,.008,.075,brass);plate.rotation.x=.30;
 box('label-wedge',.29,y+.013,.217,.20,.026,.054,limestone);
 station.userData={nominalFootprint:[1.53,.65],maxHeight:1.34};
 return station;
}
g.ScienceBotanicalStation=Object.freeze({build});
})(globalThis);
