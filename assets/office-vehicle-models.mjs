const profiles = [
 // Dimensions in metres, with representative wheelbases and cabin proportions.
 {id:'staria',match:/staria|star[ -]?ia|星艦/i,size:[5.25,2,1.99,3.27],cabin:[-.47,-.39,.22,.44],belt:.98,glass:.95,front:'lightbar',tail:'pillar'},
 {id:'compact-suv',match:/corolla\s*cross|cross|卡羅拉|\bcc\b/i,size:[4.46,1.83,1.62,2.64],cabin:[-.43,-.29,.14,.30],belt:.95,glass:.88,front:'cross',tail:'wide',cladding:true},
 {id:'granvia',match:/granvia|gravina|格蘭維亞/i,size:[5.30,1.97,1.99,3.21],cabin:[-.47,-.44,.19,.36],belt:1.07,glass:.96,front:'horizontal',tail:'pillar'},
 {id:'lm',match:/\blm(?:\s*\d|\b)|埃爾法|alphard/i,size:[5.13,1.89,1.95,3],cabin:[-.46,-.37,.20,.38],belt:1.02,glass:.94,front:'spindle',tail:'bar'},
 {id:'carnival',match:/carnival|carnval|嘉華/i,size:[5.15,2,1.78,3.09],cabin:[-.46,-.37,.15,.31],belt:1.00,glass:.94,front:'vertical',tail:'bar'},
 {id:'vito',match:/vito|\bv[ -]?class\b|\bv(?:220|250|300)\b/i,size:[5.14,1.93,1.91,3.2],cabin:[-.47,-.41,.18,.35],belt:1.03,glass:.92,front:'mercedes',tail:'pillar'},
 {id:'caravelle',match:/caravelle|transporter|multivan|\bt6(?:\.1)?\b/i,size:[5.30,1.90,1.99,3.40],cabin:[-.48,-.43,.19,.36],belt:1.10,glass:.97,front:'horizontal',tail:'pillar'},
 {id:'ghost',match:/\bghost\b|古思特/i,size:[5.55,1.98,1.57,3.30],cabin:[-.32,-.22,.12,.27],belt:1.02,glass:.92,front:'pantheon',tail:'wide'},
 {id:'flying-spur',match:/flying\s*spur|\bfly\b|飛馳/i,size:[5.32,1.99,1.49,3.19],cabin:[-.32,-.21,.12,.28],belt:.91,glass:.87,front:'round',tail:'wide'},
 {id:'es',match:/\bes\s*(?:\d|\b)/i,size:[4.98,1.87,1.45,2.87],cabin:[-.33,-.20,.12,.27],belt:.88,glass:.89,front:'spindle',tail:'wide'},
 {id:'van',match:/hiace|sienna|商務車|廂型|\bvan\b/i,size:[5.08,1.92,1.91,3.03],cabin:[-.46,-.38,.19,.35],belt:1.02,glass:.94,front:'horizontal',tail:'pillar'},
];
const sedan={id:'car',size:[4.62,1.8,1.46,2.7],cabin:[-.35,-.22,.13,.29],belt:.88,glass:.88,front:'cross',tail:'wide'};

export function parkingVehicleProfile(vehicle){
 const identity=[vehicle.brand,vehicle.model].filter(Boolean).join(' ').normalize('NFKC');
 return profiles.find(({match})=>match.test(identity))||sedan;
}

export function drawParkingVehicle({T,group,vehicle,index,material,block,resources}){
 const profile=parkingVehicleProfile(vehicle);
 const [length,width,height,wheelbase]=profile.size;
 const [rearBase,rearTop,frontTop,frontBase]=profile.cabin.map(value=>value*length);
 const end=length/2,halfWidth=width/2,belt=profile.belt;
 group.scale.setScalar(.73);
 const palette=['#e2e4e6','#273947','#85929b','#d8d3c7'];
 const paint=material(palette[index%palette.length],{metalness:.32,roughness:.28});
 const rubber=material('#202627'),trim=material('#333e44'),chrome=material('#bbc4c7',{metalness:.57,roughness:.24});
 const glass=material('#263e4e',{metalness:.27,roughness:.20,side:T.DoubleSide});
 const head=material('#f7f5dd',{emissive:'#eae2bf',emissiveIntensity:.2}),tail=material('#b12e3c',{emissive:'#b12931',emissiveIntensity:.10});

 function surface(points,indices,finish){
  const geometry=new T.BoxGeometry();
  const Attribute=geometry.getAttribute('position').constructor;
  geometry.setAttribute('position',new Attribute(new Float32Array(points.flat()),3));
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  geometry.clearGroups();
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  resources.push(geometry);
  const mesh=new T.Mesh(geometry,finish);
  mesh.castShadow=true;group.add(mesh);
 }
 function loft(rings,finish){
  const points=rings.flat(),sides=rings[0].length,indices=[];
  for(let ring=0;ring<rings.length-1;ring++)for(let side=0;side<sides;side++){
   const a=ring*sides+side,b=ring*sides+(side+1)%sides;
   indices.push(a,b,b+sides,a,b+sides,a+sides);
  }
  const last=points.length-sides;
  for(let i=1;i<sides-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  surface(points,indices,finish);
 }
 function bodyRing(z,w,top,bottom){
  const bevel=Math.min(.13,(top-bottom)*.3);
  return [[-.83*w,bottom,z],[.83*w,bottom,z],[w,bottom+bevel,z],[w,top-bevel,z],[.84*w,top,z],[-.84*w,top,z],[-w,top-bevel,z],[-w,bottom+bevel,z]];
 }
 loft([
  bodyRing(-end,halfWidth*.87,belt-.08,.40),
  bodyRing(-end+.19,halfWidth,belt,.32),
  bodyRing(end-.30,halfWidth,belt,.32),
  bodyRing(end,halfWidth*.87,belt-.09,.40)
 ],paint);

 function cabinRing(z,w,y,upperZ,upperWidth,upperY){
  return [[-w,y,z],[w,y,z],[upperWidth,upperY,upperZ],[-upperWidth,upperY,upperZ]];
 }
 const roofHeight=height-.04;
 const upperWidth=halfWidth*profile.glass*.82;
 const cabinWidth=halfWidth*profile.glass;
 const rear=cabinRing(rearBase,cabinWidth,belt-.022,rearTop,upperWidth,roofHeight-.08);
 const front=cabinRing(frontBase,cabinWidth,belt-.022,frontTop,upperWidth,roofHeight);
 loft([rear,front],glass);
 loft([
  bodyRing(rearTop-.03,upperWidth,roofHeight-.03,roofHeight-.17),
  bodyRing(rearTop+.12,upperWidth*1.05,height-.005,roofHeight-.15),
  bodyRing(frontTop-.12,upperWidth*1.05,height,roofHeight-.16),
  bodyRing(frontTop+.02,upperWidth,roofHeight+.005,roofHeight-.16)
 ],paint);

 const gap=(frontBase-rearBase)*.34;
 for(const side of [-1,1]){
  const pillar=block(group,.082,(roofHeight-belt)*.93,.045,side*(upperWidth+cabinWidth)/2,(belt+roofHeight)/2,frontBase-gap,.035,trim,.01);
  pillar.rotation.z=side*.20;
  block(group,.22,.10,.15,side*(halfWidth+.03),belt+.04,frontBase+.01,paint,.045);
  for(const z of [-wheelbase/2,wheelbase/2]){
   for(const [radius,w,finish,position] of [[.36,.21,rubber,halfWidth-.08],[.226,.035,chrome,halfWidth+.034],[.10,.038,trim,halfWidth+.054]]){
    const geometry=new T.CylinderGeometry(radius,radius,w,14);
    resources.push(geometry);
    const mesh=new T.Mesh(geometry,finish);
    mesh.rotation.z=Math.PI/2;
    mesh.position.set(side*position,.36,z);
    mesh.castShadow=finish===rubber;
    group.add(mesh);
   }
  }
  const tailHeight=profile.tail==='pillar'?.45:.13;
  block(group,profile.tail==='pillar'?.13:.36,tailHeight,.032,side*width*.32,belt-.20+(tailHeight-.13)*.5,-end-.015,tail,.025);
  if(profile.cladding)block(group,.043,.18,length*.76,side*halfWidth,.42,0,trim,.03);
 }
 if(profile.tail==='bar')block(group,width*.76,.055,.031,0,belt-.12,-end-.016,tail,.018);

 const bumper=end+.015;
 const frontPart=(w,h,x,y,finish,r=.023)=>block(group,w,h,.037,x,y,bumper,finish,r);
 if(profile.front==='lightbar'){
  frontPart(width*.84,.050,0,belt-.14,head);
  frontPart(width*.67,.34,0,belt-.38,trim,.045);
  for(const x of [-width*.34,width*.34])frontPart(.17,.25,x,belt-.36,head);
 }else{
  const upright=['pantheon','spindle','vertical'].includes(profile.front);
  const grillWidth=width*(profile.front==='pantheon'?.31:profile.front==='spindle'?.49:upright?.62:.59);
  const grillHeight=upright?.40:.27;
  const grillY=belt-.14-grillHeight/2;
  if(profile.front==='spindle'){
   const top=grillY+grillHeight*.5,bottom=grillY-grillHeight*.5;
   const grilleShape=(width,offset,z,finish)=>{
    const points=[[-width*.5,bottom+offset,z],[width*.5,bottom+offset,z],
     [-width*.35,grillY+.04,z],[width*.35,grillY+.04,z],
     [-width*.50,top-offset,z],[width*.50,top-offset,z]];
    surface(points,[0,1,3,0,3,2,2,3,5,2,5,4],finish);
   };
   grilleShape(grillWidth,0,bumper+.01,chrome);
   grilleShape(grillWidth-.07,.024,bumper+.016,trim);
  }else{
   const grill=frontPart(grillWidth,grillHeight,0,grillY,chrome,.035);
   grill.position.z-=.012;
   frontPart(grillWidth-.07,grillHeight-.055,0,grillY,trim,.025);
  }
  if(['horizontal','mercedes','pantheon'].includes(profile.front)){
   const vertical=profile.front==='pantheon';
   for(const offset of [-.31,-.155,0,.155,.31]){
    const slat=frontPart(vertical?.021:grillWidth-.09,vertical?grillHeight-.077:.018,
     vertical?grillWidth*offset:0,grillY+(vertical?0:grillHeight*offset),chrome);
    slat.position.z+=.025;
   }
  }
  for(const sign of [-1,1]){
   const x=sign*width*.36;
   if(profile.front==='round'){
    frontPart(.23,.20,x,belt-.21,head,.095);
    frontPart(.14,.13,x+sign*.18,belt-.225,head,.064);
   }else{
    const lamp=frontPart(profile.front==='vertical'?.13:.30,profile.front==='vertical'?.29:.090,x,belt-.18,head);
    if(profile.front!=='vertical')lamp.rotation.z=sign*.16;
   }
  }
 }
 return {id:profile.id,plateZ:end+.052};
}
