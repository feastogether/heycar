export function createDayuanLounge({T,scene,box,rounded,cylinder,mat}){
 const room=new T.Group();
 room.position.x=28;
 scene.add(room);
 const concrete=mat('#aca69a'),walls=mat('#e6ded0'),frame=mat('#303a3b'),glass=mat('#a7c6c9',{transparent:true,opacity:.25,depthWrite:false});
 const wood=mat('#a27754'),brick=mat('#b38665'),seat=mat('#456967'),counter=mat('#2d3e3d');
 box(room,8.9,.16,11.3,0,-.08,0,concrete);
 box(room,8.6,.055,10.95,0,.01,0,walls);
 for(let z=-4.8;z<=4.8;z+=1.2)box(room,8.5,.007,.019,0,.039,z,concrete);
 box(room,.18,2.55,11,-4.29,1.27,0,walls);
 for(const z of [-5.44,5.44])box(room,8.55,1.04,.18,0,.52,z,walls);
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
 // Reception counter and two waiting places, with the restaurant along the road-facing glass.
 rounded(room,1.15,.82,2.35,1.45,.44,door-.3,counter,.035);
 rounded(room,1.27,.095,2.48,1.45,.89,door-.3,wood,.035);
 box(room,.25,.33,.5,1.48,1.07,door-.72,frame);
 for(const z of [.66,2.02]){
  rounded(room,.68,.12,.68,.43,.44,z,seat,.045);
  rounded(room,.12,.45,.68,.12,.68,z,seat,.03);
  for(const x of [.18,.67])for(const dz of [-.23,.23])cylinder(room,.034,.38,x,.21,z+dz,frame);
 }
 rounded(room,.85,.42,3.4,2.99,.25,3.59,brick,.045);
 rounded(room,.83,.64,3.4,3.36,.54,3.59,brick,.045);
 for(const z of [2.65,4.48]){
  rounded(room,1.36,.08,1.03,2,.75,z,wood,.04);
  cylinder(room,.055,.68,2,.38,z,frame);
 }
 // Road and pale apron from the reference; open roof keeps the top-down interior visible.
 box(room,4.1,.09,13,15.75,-.072,0,frame);
 box(room,.055,.01,13,14.05,-.025,0,walls);
 return {group:room,info:{seats:2,windowWall:'right',automaticDoor:true,reception:true,restaurant:true}};
}
