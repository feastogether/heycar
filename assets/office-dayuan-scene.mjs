export function createDayuanLounge({T,scene,box,rounded,cylinder,mat,centerX}){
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
 // A/B sit to the left of the reception counter C. Furniture spacing follows the plan.
 function chair(x,z,angle,office=false){
  const group=new T.Group();group.position.set(x,0,z);group.rotation.y=angle;room.add(group);
  const w=office?.62:.47,h=office?.44:.39,d=office?.59:.46;
  rounded(group,w,.11,d,0,h,0,seat,.045);
  rounded(group,w,.32,.075,0,h+.2,d/2-.025,office?frame:seat,.025);
  for(const x of [-w*.35,w*.35])for(const z of [-d*.34,d*.34])cylinder(group,.027,h-.055,x,(h-.055)/2,z,frame);
 }
 const workstations=[-2.25,-.87];
 for(const z of workstations)chair(-3.42,z,-Math.PI/2,true);
 rounded(room,.99,.77,3.36,-2.4,.41,-1.5,counter,.035);
 rounded(room,1.1,.085,3.49,-2.4,.84,-1.5,wood,.035);
 for(const z of workstations){
  box(room,.075,.25,.42,-2.4,1,z,frame);
  box(room,.27,.021,.33,-2.69,.89,z,frame);
 }
 // D is the long table at the north end. Four E tables line the glass on the right.
 function diningTable(x,z,w,d){
  rounded(room,w,.09,d,x,.75,z,wood,.035);
  for(const dx of [-w*.36,w*.36])for(const dz of [-d*.35,d*.35])cylinder(room,.033,.69,x+dx,.37,z+dz,frame);
 }
 diningTable(1.5,-4.05,2.46,.91);
 for(const x of [.88,2.11])for(const side of [-1,1])chair(x,-4.05+side*.76,side===1?0:Math.PI);
 const diningRows=[.09,1.57,3.05,4.53];
 const tableWidth=1.68, tableX=front-.08-tableWidth/2;
 for(const [index,z] of diningRows.entries()){
  diningTable(tableX,z,tableWidth,.71);
  const twoSeatSide=index%2===0?1:-1;
  for(const x of [tableX-.44,tableX+.44])chair(x,z+twoSeatSide*.51,twoSeatSide===1?0:Math.PI);
  chair(tableX,z-twoSeatSide*.51,twoSeatSide===1?Math.PI:0);
 }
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
 return {group:room,info:{seats:2,windowWall:'right',automaticDoor:true,reception:true,restaurant:true,diningTables:diningRows.length+1,chairsPerLowerTable:3,diningTablesAgainstGlass:true,island:true,kitchen:true,openKitchen:true,centerX}};
}
