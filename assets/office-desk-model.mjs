import {deskDay,deskToys,deskPlants,plantHealth,fishHealth} from './office-desk.mjs?v=20261211-office-road1';
import {deskItems,resolveDeskLayout} from './office-desk-layout.mjs?v=20261211-office-road1';

export function createDeskAccessories({T,mat,box,rounded,cylinder,beam,pickables,request}){
 const dark=mat('#283638'),ivory=mat('#f4ead9'),ceramic=mat('#e0c1a0'),soil=mat('#554231');
 const rose=mat('#e6a8a8'),brass=mat('#c0a36b'),yellow=mat('#e6b65d'),dry=mat('#8b6744'),pale=mat('#909858');
 const colors=new Map([...deskToys,...deskPlants].map(item=>[item.id,mat(item.color)]));
 const hitMaterial=mat('#ffffff',{transparent:true,opacity:0,depthWrite:false});
 const templates=new Map(),desks=new Map(),feeding=new Map();
 const tankGlass=mat('#a4d8ec',{transparent:true,opacity:.18,depthWrite:false,side:T.DoubleSide});
 const water=mat('#6dbfd5',{transparent:true,opacity:.16,depthWrite:false});
 const steelTint=mat('#657783'),gravel=mat('#c8b494'),aquaticLeaf=mat('#387e61'),orange=mat('#f29145'),violet=mat('#6a72ab'),mint=mat('#62d7cd');

 function ball(parent,x,y,z,sx,sy,sz,material){
  const mesh=new T.Mesh(new T.SphereGeometry(1,12,8),material);
  mesh.position.set(x,y,z);
  mesh.scale.set(sx,sy,sz);
  parent.add(mesh);
  return mesh;
 }
 function cone(parent,x,y,z,base,height,material){
  const mesh=new T.Mesh(new T.CylinderGeometry(0,base,height,10),material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
 }
 function eyes(head,y,z){
  for(const x of [-.035,.035]){
   ball(head,x,y,z,.014,.017,.009,ivory);
   ball(head,x+.002,y,z+.008,.007,.010,.004,dark);
  }
 }
 function toy(id){
  const g=new T.Group(),color=colors.get(id);
  if(id==='grin'){
   ball(g,0,.105,0,.090,.086,.066,color);
   ball(g,0,.175,.007,.088,.071,.065,color);
   cone(g,-.048,.238,0,.025,.06,color).rotation.z=.28;
   cone(g,.050,.230,0,.023,.056,color).rotation.z=-.37;
   eyes(g,.181,.062);
   const smile=rounded(g,.104,.044,.019,.007,.128,.062,dark,.008);smile.rotation.z=-.12;
   for(let i=0;i<5;i++){
    const tooth=rounded(g,.013,.018,.009,-.032+i*.018,.135+i*.0007,.074,ivory,.002);
    tooth.rotation.z=(i%2?.14:-.12);
   }
  }else if(id==='moon-cat'||id==='cream-cat'){
   ball(g,0,.087,0,.064,.075,.044,color);
   ball(g,0,.166,.006,.072,.054,.050,color);
   for(const side of [-1,1]){
    cone(g,side*.045,.216,.004,.025,.052,color).rotation.z=-side*.22;
    const paw=ball(g,side*.068,.092,.017,.043,.018,.022,color);
    paw.rotation.z=side*.30;
    ball(g,side*.102,.105,.027,.014,.012,.012,rose);
    ball(g,side*.032,.020,.020,.025,.016,.028,color);
    ball(g,side*.027,.167,.053,.010,.013,.006,dark);
   }
   ball(g,0,.149,.055,.010,.007,.004,rose);
   beam(g,[.038,.05,-.035],[.08,.084,-.05],.012,color);
   ball(g,.081,.084,-.05,.013,.015,.013,color);
  }else if(id==='astronaut'){
   ball(g,0,.161,0,.067,.063,.060,ivory);
   ball(g,0,.162,.043,.051,.040,.028,color);
   ball(g,-.016,.177,.064,.029,.011,.007,ivory);
   rounded(g,.077,.102,.075,0,.072,-.013,ivory,.015);
   for(const x of [-.043,.043]){
    ball(g,x,.021,.017,.025,.019,.043,dark);
    ball(g,x*1.6,.080,.004,.019,.035,.019,ivory).rotation.z=x*5;
   }
   rounded(g,.026,.026,.014,0,.084,.028,yellow,.004);
  }else if(id==='penguin'){
   ball(g,0,.101,0,.076,.101,.059,color);
   ball(g,0,.075,.029,.052,.067,.037,ivory);
   for(const x of [-.056,.056]){
    ball(g,x,.092,.005,.025,.055,.019,color).rotation.z=x*5;
    ball(g,x*.62,.017,.033,.028,.013,.037,yellow);
    ball(g,x*.52,.14,.046,.011,.015,.007,dark);
   }
   ball(g,0,.114,.061,.024,.011,.020,yellow);
  }else{
   rounded(g,.107,.093,.089,0,.074,0,color,.010);
   rounded(g,.135,.081,.091,0,.167,.006,color,.011);
   rounded(g,.086,.036,.019,0,.165,.051,dark,.005);
   for(const x of [-.022,.022])ball(g,x,.166,.065,.008,.010,.005,yellow);
   for(const x of [-.061,.061]){
    cylinder(g,.017,.017,x,.164,.011,brass).rotation.z=Math.PI/2;
    box(g,.024,.052,.033,x,.085,0,ivory);
    box(g,.043,.027,.052,x*.55,.018,.007,color);
   }
   cylinder(g,.008,.031,0,.221,.002,dark);
   ball(g,0,.242,.002,.014,.012,.013,yellow);
  }
  return g;
 }
 function plant(id,health){
  const g=new T.Group(),live=health!=='dead',color=health==='thirsty'?pale:live?colors.get(id):dry;
  g.add(new T.Mesh(new T.CylinderGeometry(.060,.043,.073,14),ceramic));
  g.children[0].position.y=.037;
  cylinder(g,.057,.017,0,.073,0,ceramic);
  cylinder(g,.050,.008,0,.081,0,soil);
  if(id==='succulent'){
   for(let i=0;i<7;i++){
    const angle=i/7*Math.PI*2,leaf=ball(g,Math.cos(angle)*.024,.104,Math.sin(angle)*.024,.017,live?.034:.018,.013,color);
    leaf.rotation.set(Math.sin(angle)*.9,0,Math.cos(angle)*.9);
   }
  }else if(id==='monstera'){
   for(const [x,y,z] of [[-.04,.165,.007],[.038,.188,.005],[0,.219,-.022]]){
    const tip=[live?x:x*1.3,live?y:y*.64,z];
    beam(g,[0,.087,0],tip,.004,color);
    const leaf=ball(g,...tip,.032,.009,.025,color);
    leaf.rotation.z=live?x*13:-.5;
    if(live)for(let i=-1;i<=1;i++)ball(g,tip[0]+i*.014,tip[1]+.006,tip[2]+.001,.002,.002,.019,ceramic).rotation.y=i*.65;
   }
  }else if(id==='cactus'){
   ball(g,0,live?.146:.119,0,.034,live?.065:.038,.029,color);
   for(const x of [-.031,.031])ball(g,x,live?.14:.11,.009,.012,.029,.015,color).rotation.z=x*12;
   if(live)for(const x of [-.016,.014])for(const y of [.113,.143,.174])ball(g,x,y,.025,.003,.003,.003,ivory);
  }else{
   const bloom=live?[.010,.214,0]:[.040,.139,.025];
   beam(g,[0,.086,0],bloom,.005,live?colors.get('monstera'):dry);
   ball(g,-.019,.119,.004,.026,.009,.013,live?colors.get('succulent'):dry).rotation.z=-.38;
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    ball(g,bloom[0]+Math.cos(a)*.023,bloom[1]+Math.sin(a)*.023,bloom[2],.017,.010,.006,live?ivory:dry).rotation.z=a;
   }
   ball(g,...bloom,.014,.014,.010,color);
  }
  return g;
 }
 const expiredFish=mat('#a09a8c');
 function aquarium(id){
  const g=new T.Group();
  rounded(g,.29,.023,.155,0,.013,0,dark,.006);
  box(g,.269,.018,.134,0,.032,0,gravel);
  box(g,.27,.004,.136,0,.149,0,water);
  for(const side of [-1,1]){
   box(g,.27,.142,.006,0,.102,side*.071,tankGlass);
   box(g,.006,.142,.14,side*.138,.102,0,tankGlass);
   for(const z of [-.07,.07])box(g,.008,.144,.008,side*.138,.102,z,steelTint);
  }
  for(const side of [-1,1]){
   box(g,.29,.009,.010,0,.178,side*.070,steelTint);
   box(g,.009,.009,.143,side*.14,.178,0,steelTint);
  }
  for(let i=0;i<4;i++)ball(g,-.096+i*.017,.066,0,.008,.026+i*.009,.007,aquaticLeaf).rotation.z=(i-1.5)*.30;
  const school=new T.Group();
  school.name='fish-school';
  g.add(school);
  const count=id==='tetra'?3:1,color=id==='betta'?violet:id==='tetra'?mint:orange;
  for(let i=0;i<count;i++){
   const fish=new T.Group();
   fish.position.set(count===1?.022:.008+(.035*(i-1)),.102+(i-1)*.024,(i-1)*.022);
   const scale=count===1?1:.66;
   fish.scale.setScalar(scale);
   school.add(fish);
   ball(fish,0,0,0,.027,.017,.011,color);
   const tail=cone(fish,-.034,0,0,id==='betta'?.026:.017,.023,color);
   tail.rotation.z=-Math.PI/2;
   ball(fish,.014,.005,.009,.005,.004,.003,dark);
   ball(fish,.014,.005,-.009,.005,.004,.003,dark);
  }
  const food=new T.Group();
  food.name='fish-food';
  food.visible=false;
  food.position.y=.16;
  for(const x of [-.024,.003,.026])ball(food,x,0,.02,.004,.004,.004,brass);
  g.add(food);
  return g;
 }
 function copyModel(key,make){
  if(!templates.has(key))templates.set(key,make());
  return templates.get(key).clone(true);
 }
 function register(group,seat,equipment){
  const x=seat.zone==='E'?-.72:-.66;
  const drawer=new T.Group();
  const closedZ=seat.zone==='E'?.52:.42;
  drawer.position.set(x,.64,closedZ);
  group.add(drawer);
  rounded(group,.295,.45,.36,x,.43,closedZ-.18,ivory,.013);
  const interior=new T.Group();
  drawer.add(interior);
  interior.visible=false;
  box(interior,.25,.018,.23,0,-.05,-.112,ceramic);
  for(const side of [-1,1])box(interior,.014,.054,.23,side*.117,-.026,-.112,ceramic);
  const front=rounded(drawer,.28,.122,.035,0,0,0,ivory,.006);
  const handle=rounded(drawer,.11,.019,.021,0,.013,.024,brass,.003);
  for(const part of [front,handle]){
   part.userData={deskAction:'drawer',seatId:seat.id};
   pickables.push(part);
  }
  const toySlot=new T.Group(),plantSlot=new T.Group(),fishSlot=new T.Group();
  group.add(toySlot,plantSlot,fishSlot);
  const hit=(slot,action,w,h,d)=>{
   const area=box(slot,w,h,d,0,h/2,0,hitMaterial);
   area.castShadow=false;
   area.userData={deskAction:action,seatId:seat.id};
   pickables.push(area);
  };
  hit(plantSlot,'plant',.155,.22,.155);
  hit(fishSlot,'fish',.29,.178,.156);
  for(const slot of [toySlot,plantSlot,fishSlot])slot.visible=false;
  desks.set(seat.id,{equipment,drawer,closedZ,interior,toySlot,plantSlot,fishSlot,toy:null,plant:null,fish:null,health:'empty'});
 }
 function update(seats,decorations,day=deskDay()){
  for(const seat of seats){
   const desk=desks.get(seat.id),row=decorations.get(seat.person_id);
   const toyId=row?.toy||null,plantId=row?.plant||null,fishId=row?.fish||null,health=plantHealth(plantId,row?.watered_on,day);
   const positions=resolveDeskLayout(seat.zone,row);
   for(const [kind,object] of Object.entries(desk.equipment)){
    const home=deskItems[kind].preferred,point=positions[kind]||home;
    object.position.set(point.x-home.x,0,point.z-home.z);
   }
   const aquariumHealth=fishHealth(fishId,row?.fed_on,row?.fish_since,day);
   if(desk.toy!==toyId){
    desk.toySlot.clear();
    if(colors.has(toyId))desk.toySlot.add(copyModel('toy:'+toyId,()=>toy(toyId)));
    desk.toy=toyId;
   }
   if(desk.plant!==plantId||desk.health!==health){
    if(desk.plantModel)desk.plantModel.removeFromParent();
    desk.plantModel=colors.has(plantId)?copyModel('plant:'+plantId+':'+health,()=>plant(plantId,health)):null;
    if(desk.plantModel)desk.plantSlot.add(desk.plantModel);
    desk.plant=plantId;
    desk.health=health;
   }
   if(desk.fish!==fishId||desk.fishHealth!==aquariumHealth){
    if(desk.fishModel)desk.fishModel.removeFromParent();
    desk.fishModel=fishId?copyModel('fish:'+fishId,()=>aquarium(fishId)):null;
    if(desk.fishModel)desk.fishSlot.add(desk.fishModel);
    const school=desk.fishModel?.getObjectByName('fish-school');
    if(school&&aquariumHealth==='dead'){
     feeding.delete(seat.id);
     for(const fish of school.children){
      fish.rotation.x=Math.PI;
      fish.position.y=.136;
      for(const part of fish.children)if(part.material!==dark)part.material=expiredFish;
     }
    }
    desk.fish=fishId;
    desk.fishHealth=aquariumHealth;
   }
   for(const kind of ['toy','plant','fish']){
    const slot=desk[kind+'Slot'],point=positions[kind];
    slot.visible=!!point;
    if(point)slot.position.set(point.x,.79,point.z);
   }
   desk.positions=positions;
  }
  request();
 }
 function feed(id){
  if(desks.get(id)?.fishModel&&desks.get(id).fishHealth!=='dead'){
   feeding.set(id,performance.now());
   request();
  }
 }
 function animate(stamp){
  for(const [id,start] of feeding){
   const model=desks.get(id)?.fishModel;
   if(!model){feeding.delete(id);continue;}
   const school=model.getObjectByName('fish-school'),food=model.getObjectByName('fish-food');
   const t=Math.min(1,(stamp-start)/1550);
   school.position.x=Math.sin(t*Math.PI*2)*.027;
   school.position.y=Math.sin(t*Math.PI)*.012;
   food.visible=t<.65;
   food.position.y=.165-t*.097;
   if(t===1)feeding.delete(id);
  }
  return feeding.size>0;
 }
 function toggleDrawer(id,open){
  const desk=desks.get(id);
  if(desk){desk.drawer.position.z=desk.closedZ+(open?.14:0);desk.interior.visible=open;request();}
 }
 function info(){return [...desks].map(([id,item])=>({id,toy:item.toy,plant:item.plant,fish:item.fish,fishHealth:item.fishHealth,health:item.health,positions:item.positions,drawerOpen:item.interior.visible}));}
 function dispose(){
  for(const desk of desks.values()){desk.toySlot.clear();desk.plantModel?.removeFromParent();desk.fishModel?.removeFromParent();}
  for(const template of templates.values())template.traverse(mesh=>mesh.geometry?.dispose());
 }
 return {register,update,toggleDrawer,feed,animate,info,dispose};
}
