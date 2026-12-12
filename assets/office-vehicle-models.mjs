const profiles = [
 // Dimensions in metres, with representative wheelbases and cabin proportions.
 {id:'staria',match:/staria|star[ -]?ia|星艦/i,size:[5.253,1.997,2,3.273],cabin:[-.47,-.39,.22,.44],belt:.98,glass:.95,front:'lightbar',tail:'pillar'},
 {id:'compact-suv',match:/corolla\s*cross|cross|卡羅拉|\bcc\b/i,size:[4.46,1.83,1.62,2.64],cabin:[-.43,-.29,.14,.30],belt:.95,glass:.88,front:'cross',tail:'wide',cladding:true},
 {id:'granvia',match:/granvia|gravina|格蘭維亞/i,size:[5.30,1.97,1.99,3.21],cabin:[-.47,-.44,.19,.36],belt:1.07,glass:.96,front:'horizontal',tail:'pillar'},
 {id:'lm',match:/\blm(?:\s*\d|\b)|埃爾法|alphard/i,size:[5.13,1.89,1.95,3],cabin:[-.46,-.37,.20,.38],belt:1.02,glass:.94,front:'spindle',tail:'bar'},
 {id:'carnival',match:/carnival|carnval|嘉華/i,size:[5.155,1.995,1.775,3.09],cabin:[-.46,-.37,.15,.31],belt:1.00,glass:.94,front:'vertical',tail:'bar'},
 {id:'vito',match:/vito|\bv[ -]?class\b|\bv(?:220|250|300)\b/i,size:[5.14,1.93,1.91,3.2],cabin:[-.47,-.41,.18,.35],belt:1.03,glass:.92,front:'mercedes',tail:'pillar'},
 {id:'caravelle',match:/caravelle|transporter|multivan|\bt6(?:\.1)?\b/i,size:[5.30,1.90,1.99,3.40],cabin:[-.48,-.43,.19,.36],belt:1.10,glass:.97,front:'horizontal',tail:'pillar'},
 {id:'ghost',match:/\bghost\b|古思特/i,size:[5.55,1.98,1.57,3.30],cabin:[-.32,-.22,.12,.27],belt:1.02,glass:.92,front:'pantheon',tail:'wide'},
 {id:'flying-spur',match:/flying\s*(?:spur|super)|\bfly\b|飛馳/i,size:[5.32,1.99,1.49,3.19],cabin:[-.32,-.21,.12,.28],belt:.91,glass:.87,front:'round',tail:'wide'},
 {id:'es',match:/\bes\s*(?:\d|\b)/i,size:[4.98,1.87,1.45,2.87],cabin:[-.33,-.20,.12,.27],belt:.88,glass:.89,front:'spindle',tail:'wide'},
 {id:'sienna',match:/sienna|塞納|賽那/i,size:[5.17,1.995,1.77,3.06],cabin:[-.45,-.36,.12,.30],belt:.94,glass:.91,front:'sienna',tail:'wide',roofGlass:true},
 {id:'n7',match:/\bn[7⁷]\b/i,size:[4.695,1.895,1.625,2.92],cabin:[-.43,-.30,.14,.30],belt:.91,glass:.92,front:'electric',tail:'bar',roofGlass:true},
 {id:'s90',match:/\bs90\b/i,size:[5.09,1.89,1.45,3.06],cabin:[-.32,-.22,.13,.28],belt:.91,glass:.9,front:'horizontal',tail:'wide'},
 {id:'rav4',match:/\brav[ -]?4\b/i,size:[4.60,1.855,1.685,2.69],cabin:[-.45,-.37,.12,.28],belt:.97,glass:.88,front:'cross',tail:'wide',cladding:true},
 {id:'q5',match:/\bq5\b/i,size:[4.68,1.89,1.66,2.82],cabin:[-.43,-.33,.11,.29],belt:.95,glass:.90,front:'pantheon',tail:'wide',roofGlass:true},
 {id:'sprinter',match:/sprinter/i,size:[5.93,2.02,2.62,3.67],cabin:[-.48,-.45,.17,.34],belt:1.12,glass:.96,front:'mercedes',tail:'pillar'},
 {id:'crown',match:/\bcrown\b/i,size:[4.98,1.84,1.54,2.85],cabin:[-.37,-.25,.11,.28],belt:.94,glass:.90,front:'sienna',tail:'bar',roofGlass:true},
 {id:'glc',match:/\bglc/i,size:[4.72,1.89,1.64,2.89],cabin:[-.42,-.32,.12,.29],belt:.95,glass:.90,front:'mercedes',tail:'wide',roofGlass:true},
 {id:'ux',match:/\bux\d*|ux300h/i,size:[4.50,1.84,1.54,2.64],cabin:[-.44,-.32,.12,.29],belt:.91,glass:.89,front:'spindle',tail:'bar',cladding:true},
 {id:'cx3',match:/\bcx[ -]?3\b/i,size:[4.28,1.77,1.535,2.57],cabin:[-.43,-.31,.11,.29],belt:.91,glass:.88,front:'horizontal',tail:'wide',cladding:true},
 {id:'vios',match:/vios/i,size:[4.43,1.73,1.475,2.55],cabin:[-.34,-.20,.13,.29],belt:.87,glass:.88,front:'sienna',tail:'wide'},
 {id:'compact',match:/\b120m\b|\b120i\b/i,size:[4.36,1.80,1.46,2.67],cabin:[-.45,-.32,.12,.28],belt:.88,glass:.90,front:'dual',tail:'wide'},
 {id:'c180',match:/\bc[ -]?180\b/i,size:[4.75,1.82,1.44,2.86],cabin:[-.32,-.20,.13,.29],belt:.87,glass:.89,front:'mercedes',tail:'wide'},
 {id:'mg5',match:/\bm?g[ -]?5\b/i,size:[4.675,1.842,1.473,2.68],cabin:[-.36,-.21,.12,.29],belt:.88,glass:.88,front:'sienna',tail:'wide'},
 {id:'van',match:/hiace|sienna|商務車|廂型|\bvan\b/i,size:[5.08,1.92,1.91,3.03],cabin:[-.46,-.38,.19,.35],belt:1.02,glass:.94,front:'horizontal',tail:'pillar'},
];
const sedan={id:'car',size:[4.62,1.8,1.46,2.7],cabin:[-.35,-.22,.13,.29],belt:.88,glass:.88,front:'cross',tail:'wide'};

export function parkingVehicleProfile(vehicle){
 const identity=[vehicle.brand,vehicle.model].filter(Boolean).join(' ').normalize('NFKC');
 return profiles.find(({match})=>match.test(identity))||sedan;
}

export function drawParkingVehicle({T,group,vehicle,index,material,block,resources,reflections,detail}){
 const base=parkingVehicleProfile(vehicle);
 const profile=detail?.profile?{...base,...detail.profile}:base;
 const [length,width,height,wheelbase]=profile.size;
 const [rearBase,rearTop,frontTop,frontBase]=profile.cabin.map(value=>value*length);
 const end=length/2,halfWidth=width/2,belt=profile.belt;
 group.scale.setScalar(length>5.6?.67:.73);
 const palette=['#e2e4e6','#273947','#85929b','#d8d3c7'];
 const finishKey=String(vehicle.id||vehicle.plate_no||index);
 const paintIndex=[...finishKey].reduce((sum,char)=>(sum*31+char.charCodeAt(0))>>>0,0)%palette.length;
 const paint=material(palette[paintIndex],{metalness:.47,roughness:detail?.paintRoughness??.23,envMap:reflections||null,envMapIntensity:detail?.reflection??.82});
 const rubber=material('#202627'),trim=material('#333e44'),chrome=material('#c9d0d4',{metalness:.68,roughness:.22,envMap:reflections||null,envMapIntensity:.86});
 const glass=material('#293d4d',{metalness:.36,roughness:.16,side:T.DoubleSide,envMap:reflections||null,envMapIntensity:.88});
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
 function loft(rings,finish,curved=false){
  if(curved&&detail){
   const original=rings;
   const blend=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
   rings=[];
   for(let segment=0;segment<original.length-1;segment++){
    const a=original[Math.max(0,segment-1)],b=original[segment],c=original[segment+1],d=original[Math.min(original.length-1,segment+2)];
    for(const t of [0,.33,.67])rings.push(b.map((point,index)=>point.map((value,axis)=>{
     if(axis===2)return value+(c[index][axis]-value)*t;
     const curve=blend(a[index][axis],value,c[index][axis],d[index][axis],t);
     return Math.max(Math.min(value,c[index][axis])-.025,Math.min(Math.max(value,c[index][axis])+.025,curve));
    })));
   }
   rings.push(original.at(-1));
  }
  const points=rings.flat(),sides=rings[0].length,indices=[];
  for(let ring=0;ring<rings.length-1;ring++)for(let side=0;side<sides;side++){
   const a=ring*sides+side,b=ring*sides+(side+1)%sides;
   indices.push(a,b,b+sides,a,b+sides,a+sides);
  }
  const last=points.length-sides;
  for(let i=1;i<sides-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  surface(points,indices,finish);
 }
 function bodyRing(z,w,top,bottom,flank=bottom){
  const bevel=Math.min(detail?.shoulderRadius??.15,(top-bottom)*.32),mid=Math.min(flank+.07,top-bevel-.028);
  return [[-.74*w,bottom,z],[.74*w,bottom,z],[.92*w,flank,z],[w,mid,z],[w,top-bevel,z],
   [.95*w,top-bevel*.40,z],[.79*w,top,z],[0,top+bevel*.21,z],[-.79*w,top,z],[-.95*w,top-bevel*.40,z],
   [-w,top-bevel,z],[-w,mid,z],[-.92*w,flank,z]];
 }
 const van=height>1.72;
 const contour=[
  [-end,.86,belt-(van?.065:.13),.41],
  [-end+.14,.96,belt-.045,.35],
  [rearBase+.16,1,belt,.33],
  [frontBase-.12,.99,belt,.33],
  [end-.30,.96,belt-(van?.070:.12),.34],
  [end-.09,.89,belt-(van?.10:.16),.38],
  [end,.81,belt-(van?.14:.23),.41]
 ].sort((a,b)=>a[0]-b[0]);
 const offsets=[-.40,-.32,-.23,0,.23,.32,.40],axles=[-wheelbase/2,wheelbase/2];
 const stations=[...new Set([...contour.map(row=>row[0]),...axles.flatMap(axle=>offsets.map(offset=>axle+offset))])].sort((a,b)=>a-b);
 const lerp=(a,b,t)=>a+(b-a)*t;
 loft(stations.map(z=>{
  const next=contour.findIndex(row=>row[0]>=z);
  const after=contour[Math.max(0,next)],before=contour[Math.max(0,next-1)];
  const t=before===after?0:(z-before[0])/(after[0]-before[0]);
  const w=lerp(before[1],after[1],t)*halfWidth,top=lerp(before[2],after[2],t),bottom=lerp(before[3],after[3],t);
  const nearest=Math.min(...axles.map(axle=>Math.abs(axle-z)));
  const arch=nearest<.40?.36+Math.sqrt(.40*.40-nearest*nearest):bottom;
  return bodyRing(z,w,top,bottom,Math.min(top-.17,Math.max(bottom,arch)));
 }),paint,true);
 block(group,width*.81,.10,.12,0,.40,end-.006,trim,.028);
 block(group,width*.77,.09,.12,0,.42,-end+.02,trim,.026);

 function cabinRing(z,w,y,upperZ,upperWidth,upperY){
  return [[-w,y,z],[w,y,z],[upperWidth,upperY,upperZ],[-upperWidth,upperY,upperZ]];
 }
 const roofHeight=height-.04;
 const upperWidth=halfWidth*profile.glass*.82;
 const cabinWidth=halfWidth*profile.glass;
 const rear=cabinRing(rearBase,cabinWidth,belt-.022,rearTop,upperWidth,roofHeight-.08);
 const front=cabinRing(frontBase,cabinWidth,belt-.022,frontTop,upperWidth,roofHeight);
 loft([rear,front],paint);
 const glassPoints=[],glassFaces=[];
 function windowPanel(corners,from,to,low,high,offset){
  const across=(u,v)=>corners[0].map((_,axis)=>lerp(lerp(corners[0][axis],corners[1][axis],u),lerp(corners[3][axis],corners[2][axis],u),v)+offset[axis]);
  const start=glassPoints.length,round=.038;
  for(const [u,v] of [[from+round,low],[to-round,low],[to,low+.08],[to,high-.08],[to-round,high],[from+round,high],[from,high-.08],[from,low+.08]])glassPoints.push(across(u,v));
  for(let i=1;i<7;i++)glassFaces.push(start,start+i,start+i+1);
 }
 windowPanel(front,.075,.925,.10,.94,[0,0,.017]);
 windowPanel(rear,.13,.87,.14,.89,[0,0,-.017]);
 for(const side of [-1,1]){
  const left=side===-1;
  const sideCorners=left?[rear[0],front[0],front[3],rear[3]]:[rear[1],front[1],front[2],rear[2]];
  const segments=van?[[.045,.35],[.375,.60],[.63,.956]]:[[.095,.48],[.516,.944]];
  for(const [from,to] of segments)windowPanel(sideCorners,from,to,.14,.91,[side*.022,0,0]);
 }
 surface(glassPoints,glassFaces,glass);
 loft([
  bodyRing(rearTop-.03,upperWidth,roofHeight-.03,roofHeight-.17),
  bodyRing(rearTop+.12,upperWidth*1.05,height-.005,roofHeight-.15),
  bodyRing(frontTop-.12,upperWidth*1.05,height,roofHeight-.16),
  bodyRing(frontTop+.02,upperWidth,roofHeight+.005,roofHeight-.16)
 ],paint,true);

 if(profile.roofGlass){
  block(group,upperWidth*1.63,.018,(frontTop-rearTop)*.52,0,height-.008,(frontTop+rearTop)*.5,glass,.008);
 }
 const shutline=material('#526367',{roughness:.56});
 const gap=(frontBase-rearBase)*.34;
 for(const side of [-1,1]){
  block(group,.22,.10,.15,side*(halfWidth+.03),belt+.04,frontBase+.01,paint,.045);
  block(group,.024,.066,.104,side*(halfWidth+.143),belt+.044,frontBase-.005,glass,.015);
  const doorLine=frontBase-gap*.79;
  block(group,.014,.31,.022,side*halfWidth,belt-.275,doorLine,shutline,.005);
  block(group,.035,.035,.18,side*(halfWidth+.01),belt-.15,doorLine+.13,chrome,.012);
  if(van)block(group,.028,.026,(frontBase-rearBase)*.51,side*halfWidth,belt-.21,rearBase+(frontBase-rearBase)*.32,shutline,.008);
  for(const z of [-wheelbase/2,wheelbase/2]){
   for(const [radius,w,finish,position] of [[.36,.21,rubber,halfWidth-.08],[.246,.035,chrome,halfWidth+.038],[.203,.038,trim,halfWidth+.054],[.083,.040,chrome,halfWidth+.074]]){
    const geometry=new T.CylinderGeometry(radius,radius,w,20);
    resources.push(geometry);
    const mesh=new T.Mesh(geometry,finish);
    mesh.rotation.z=Math.PI/2;
    mesh.position.set(side*position,.36,z);
    mesh.castShadow=finish===rubber;
    group.add(mesh);
   }
   const spokes=[],spokeFaces=[];
   for(let i=0;i<5;i++){
    const angle=Math.PI*2*i/5,start=spokes.length;
    for(const [radius,turn] of [[.065,-.28],[.207,-.09],[.207,.08],[.065,.28]]){
     spokes.push([side*(halfWidth+.077),.36+Math.sin(angle+turn)*radius,z+Math.cos(angle+turn)*radius]);
    }
    if(side>0)spokeFaces.push(start,start+2,start+1,start,start+3,start+2);
    else spokeFaces.push(start,start+1,start+2,start,start+2,start+3);
   }
   surface(spokes,spokeFaces,chrome);
  }
  const tailHeight=profile.tail==='pillar'?.45:.13;
  block(group,profile.tail==='pillar'?.13:.36,tailHeight,.032,side*width*.32,belt-.20+(tailHeight-.13)*.5,-end-.015,tail,.025);
  if(profile.cladding)block(group,.043,.18,length*.76,side*halfWidth,.42,0,trim,.03);
 }
 if(profile.tail==='bar')block(group,width*.76,.055,.031,0,belt-.12,-end-.016,tail,.018);

 const bumper=end+.015;
 const frontPart=(w,h,x,y,finish,r=.023)=>block(group,w,h,.037,x,y,bumper,finish,r);
 if(detail){
  detail.drawFront({T,group,block,material,surface,resources,paint,trim,chrome,head,tail,glass,length,width,height,belt,end});
 }else if(profile.front==='electric'){
  frontPart(width*.83,.041,0,belt-.165,head);
  for(const x of [-width*.34,width*.34])frontPart(.19,.08,x,belt-.22,head);
  frontPart(width*.66,.15,0,.47,trim,.036);
 }else if(profile.front==='lightbar'){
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
  }else if(profile.front==='dual'){
   for(const x of [-.17,.17]){
    frontPart(.30,.21,x,grillY,chrome,.055);
    const core=frontPart(.245,.158,x,grillY,trim,.040);
    core.position.z+=.014;
   }
  }else{
   const grill=frontPart(grillWidth,grillHeight,0,grillY,chrome,.035);
   grill.position.z-=.012;
   frontPart(grillWidth-.07,grillHeight-.055,0,grillY,trim,.025);
  }
  if(['horizontal','mercedes','pantheon','sienna'].includes(profile.front)){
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
