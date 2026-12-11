import {deskDay,deskToys,deskPlants,plantHealth} from './office-desk.mjs?v=20261211-desk1';

export function createDeskAccessories({T,mat,box,rounded,cylinder,beam,pickables,request}){
 const dark=mat('#283638'),ivory=mat('#f4ead9'),ceramic=mat('#e0c1a0'),soil=mat('#554231');
 const rose=mat('#e6a8a8'),brass=mat('#c0a36b'),yellow=mat('#e6b65d'),dry=mat('#8b6744'),pale=mat('#909858');
 const colors=new Map([...deskToys,...deskPlants].map(item=>[item.id,mat(item.color)]));
 const hitMaterial=mat('#ffffff',{transparent:true,opacity:0,depthWrite:false});
 const templates=new Map(),desks=new Map();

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
 function copyModel(key,make){
  if(!templates.has(key))templates.set(key,make());
  return templates.get(key).clone(true);
 }
 function register(group,seat){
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
  const toySlot=new T.Group(),plantSlot=new T.Group();
  toySlot.position.set(-.47,.79,-.28);
  plantSlot.position.set(.45,.79,.31);
  group.add(toySlot,plantSlot);
  const plantHit=box(group,.13,.22,.14,.45,.90,.31,hitMaterial);
  plantHit.castShadow=false;
  plantHit.visible=false;
  plantHit.userData={deskAction:'plant',seatId:seat.id};
  pickables.push(plantHit);
  desks.set(seat.id,{drawer,closedZ,interior,toySlot,plantSlot,plantHit,toy:null,plant:null,health:'empty'});
 }
 function update(seats,decorations,day=deskDay()){
  for(const seat of seats){
   const desk=desks.get(seat.id),row=decorations.get(seat.person_id);
   const toyId=row?.toy||null,plantId=row?.plant||null,health=plantHealth(plantId,row?.watered_on,day);
   if(desk.toy!==toyId){
    desk.toySlot.clear();
    if(colors.has(toyId))desk.toySlot.add(copyModel('toy:'+toyId,()=>toy(toyId)));
    desk.toy=toyId;
   }
   if(desk.plant!==plantId||desk.health!==health){
    desk.plantSlot.clear();
    if(colors.has(plantId))desk.plantSlot.add(copyModel('plant:'+plantId+':'+health,()=>plant(plantId,health)));
    desk.plantHit.visible=!!plantId;
    desk.plant=plantId;
    desk.health=health;
   }
  }
  request();
 }
 function toggleDrawer(id,open){
  const desk=desks.get(id);
  if(desk){desk.drawer.position.z=desk.closedZ+(open?.14:0);desk.interior.visible=open;request();}
 }
 function info(){return [...desks].map(([id,item])=>({id,toy:item.toy,plant:item.plant,health:item.health,drawerOpen:item.interior.visible}));}
 function dispose(){
  for(const desk of desks.values()){desk.toySlot.clear();desk.plantSlot.clear();}
  for(const template of templates.values())template.traverse(mesh=>mesh.geometry?.dispose());
 }
 return {register,update,toggleDrawer,info,dispose};
}
