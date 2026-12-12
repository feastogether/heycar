export function createDayuanLounge({T,scene,box,rounded,cylinder,mat,receptionLogo,centerX}){
 const room=new T.Group();
 room.position.x=centerX;
 scene.add(room);
 const concrete=mat('#aca69a'),walls=mat('#e6ded0'),frame=mat('#303a3b'),glass=mat('#a7c6c9',{transparent:true,opacity:.25,depthWrite:false});
 const wood=mat('#a27754'),seat=mat('#456967'),counter=mat('#2d3e3d'),stone=mat('#e3d7c5'),steel=mat('#8e9798',{metalness:.45,roughness:.32});
 box(room,8.9,.16,11.3,0,-.08,0,concrete);
 box(room,8.6,.055,10.95,0,.01,0,walls);
 for(let z=-4.8;z<=4.8;z+=1.2)box(room,8.5,.007,.019,0,.039,z,concrete);
 box(room,.18,2.55,6.92,-4.29,1.27,-1.98,walls);
 box(room,8.55,1.04,.18,0,.52,-5.44,walls);
 box(room,4.22,1.04,.18,2.17,.52,5.44,walls);
 // Dark framed windows above a narrow sill. The sliding leaves sit just inside their tracks.
 const front=4.3,door=-1.4,doorWidth=1.62;
 for(const [a,b] of [[-5.45,door-doorWidth/2],[door+doorWidth/2,5.45]]){
  box(room,.07,2.08,b-a,front,1.29,(a+b)/2,glass);
  for(let i=0;i<=3;i++)box(room,.13,2.42,.07,front,1.23,a+(b-a)*i/3,frame);
  box(room,.16,.2,b-a,front,.12,(a+b)/2,frame);
 }
 for(const z of [door-.49,door+.49]){
  box(room,.075,2.12,.75,front-.065,1.14,z,glass);
  for(const side of [-.38,.38])box(room,.11,2.16,.045,front-.065,1.14,z+side,frame);
 }
 for(const y of [.07,2.42])box(room,.21,.075,10.98,front,y,0,frame);
 box(room,.22,.36,11.08,front,2.62,0,frame);
 // Leave the roofs open so occupants can see the furniture from above.
 const dividerX=-.86,meetingEnd=-1.50,bedroomEnd=1.42;
 const partition=mat('#d9d2c4'),meetingFloor=mat('#ebe0cb'),bedroomFloor=mat('#d7ded9');
 box(room,3.24,.014,3.78,-2.53,.05,-3.45,meetingFloor);
 box(room,3.24,.014,2.86,-2.53,.05,-.04,bedroomFloor);
 for(const [from,to] of [[-5.37,-4.66],[-3.78,.37],[1.24,bedroomEnd]]){
  box(room,.115,.97,to-from,dividerX,.50,(from+to)/2,partition);
  box(room,.05,.93,to-from,dividerX,1.45,(from+to)/2,glass);
  for(const z of [from,to])box(room,.12,1.98,.07,dividerX,1,z,frame);
 }
 for(const z of [meetingEnd,bedroomEnd]){
  box(room,3.38,.98,.12,-2.53,.505,z,partition);
  box(room,3.38,.05,.14,-2.53,1.015,z,wood);
 }
 for(const [from,to] of [[-4.66,-3.78],[.37,1.24]]){
  box(room,.16,.025,to-from,dividerX,.058,(from+to)/2,steel);
  box(room,.09,.08,to-from,dividerX,1.97,(from+to)/2,frame);
 }
 // Move the shared counter and its two assigned seats together using the same layout offset.
 const reception=new T.Group();
 reception.position.set(3.12,0,.30);
 room.add(reception);
 function chair(x,z,angle){
  const group=new T.Group();group.position.set(x,0,z);group.rotation.y=angle;room.add(group);
  const w=.47,h=.39,d=.46;
  rounded(group,w,.11,d,0,h,0,seat,.045);
  rounded(group,w,.32,.075,0,h+.2,d/2-.025,seat,.025);
  for(const x of [-w*.35,w*.35])for(const z of [-d*.34,d*.34])cylinder(group,.027,h-.055,x,(h-.055)/2,z,frame);
 }
 rounded(reception,.99,.69,3.36,-2.4,.365,-1.5,counter,.035);
 rounded(reception,1.1,.085,3.49,-2.4,.76,-1.5,wood,.035);
 const plaque=new T.Group();
 plaque.position.set(dividerX+.108,1.53,-1.35);
 plaque.rotation.y=Math.PI/2;
 room.add(plaque);
 box(room,.105,1.06,2.12,dividerX,1.49,-1.35,partition);
 rounded(plaque,1.96,.85,.07,0,0,0,mat('#ae9060'),.025);
 box(plaque,1.90,.79,.012,0,0,.04,receptionLogo);
 // D is the long table at the north end. Four E tables line the glass on the right.
 function diningTable(x,z,w,d){
  rounded(room,w,.09,d,x,.75,z,wood,.035);
  for(const dx of [-w*.36,w*.36])for(const dz of [-d*.35,d*.35])cylinder(room,.033,.69,x+dx,.37,z+dz,frame);
 }
 function furnishedDiningTable(x,z,width,depth){
  diningTable(x,z,width,depth);
  const rowOffset=depth/2+.15,chairSpacing=width*.26;
  for(const row of [-1,1])for(const side of [-1,1]){
   chair(x+side*chairSpacing,z+row*rowOffset,row===1?0:Math.PI);
  }
 }
 // A · 長桌會議室，兩側各三席。
 diningTable(-2.50,-3.42,1.14,2.55);
 for(const z of [-4.25,-3.42,-2.59]){
  chair(-3.36,z,-Math.PI/2);
  chair(-1.64,z,Math.PI/2);
 }
 const meetingMaterials=[mat('#2a3436'),mat('#f7f4e9')];
 box(room,.038,.14,.22,-2.50,.88,-3.42,meetingMaterials[0]);
 for(const [x,z] of [[-2.78,-4.28],[-2.23,-2.66]])box(room,.21,.018,.29,x,.806,z,meetingMaterials[1]);
 // B · 三組雙層床，上側並排兩組、下側一組靠左，梯子朝走道。
 const bunkFrame=mat('#59666a'),mattress=mat('#f2ede1'),pillow=mat('#fff8eb');
 const bunkRows=[{x:-3.34,z:-.96,aisle:1},{x:-1.73,z:-.96,aisle:1},{x:-3.34,z:.92,aisle:-1}];
 const bedding=[mat('#708e90'),mat('#8b9d8a'),mat('#bd8d73')];
 for(const [index,{x,z,aisle}] of bunkRows.entries()){
  const bunk=new T.Group();bunk.position.set(x,0,z);room.add(bunk);
  for(const dx of [-.73,.73])for(const dz of [-.32,.32])box(bunk,.063,1.55,.063,dx,.817,dz,bunkFrame);
  for(const height of [.32,1.13]){
   rounded(bunk,1.49,.088,.70,0,height,0,bunkFrame,.015);
   rounded(bunk,1.39,.098,.61,0,height+.073,0,mattress,.035);
   rounded(bunk,.97,.055,.62,.18,height+.14,0,bedding[index],.034);
   rounded(bunk,.27,.078,.43,-.48,height+.15,0,pillow,.041);
   box(bunk,1.49,.055,.056,0,height+.265,aisle*-.32,bunkFrame);
  }
  box(bunk,.055,.055,.62,.73,1.43,0,bunkFrame);
  box(bunk,.78,.055,.045,-.30,1.40,aisle*.32,bunkFrame);
  for(const dx of [.39,.68])box(bunk,.047,1.35,.047,dx,.719,aisle*.37,bunkFrame);
  for(const y of [.26,.48,.70,.92,1.14])box(bunk,.30,.033,.06,.537,y,aisle*.37,bunkFrame);
 }
 furnishedDiningTable(1.5,-4.05,2.46,.91);
 const diningRows=[.09,1.57,3.05,4.53];
 const tableWidth=1.68,tableX=front-.08-tableWidth/2;
 for(const z of diningRows)furnishedDiningTable(tableX,z,tableWidth,.71);
 // F is the island; G contains the cabinets, sink and hob on the lower left.
 rounded(room,1.06,.79,3.34,-.79,.42,3.46,counter,.035);
 rounded(room,1.22,.09,3.47,-.79,.86,3.46,stone,.035);
 rounded(room,1.15,.80,3.61,-3.44,.42,3.48,wood,.03);
 rounded(room,1.24,.085,3.72,-3.44,.86,3.48,stone,.025);
 for(const z of [2.13,3.05,3.96,4.89]){
  box(room,.035,.62,.86,-2.86,.46,z,wood);
  box(room,.041,.032,.28,-2.83,.61,z,steel);
 }
 rounded(room,.67,.014,.66,-3.48,.91,2.28,steel,.008);
 rounded(room,.52,.017,.52,-3.48,.925,2.28,counter,.012);
 cylinder(room,.032,.18,-3.82,1.02,2.28,steel);
 box(room,.65,.025,.80,-3.49,.92,4.44,frame);
 for(const x of [-3.66,-3.34])for(const z of [4.25,4.61])cylinder(room,.103,.012,x,.94,z,steel);
 return {group:room,reception,info:{seats:2,windowWall:'right',automaticDoor:true,reception:true,restaurant:true,diningTables:diningRows.length+1,receptionPlaque:true,meetingSeats:6,bunkSets:bunkRows.length,bunkPositions:bunkRows.map(({x,z})=>[x,z]),chairsPerDiningTable:4,diningTablesAgainstGlass:true,island:true,kitchen:true,openKitchen:true,centerX}};
}
