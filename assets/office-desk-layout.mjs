export const deskItems = {
 toy: {name:'公仔', width:.23, depth:.16, preferred:{x:-.65,z:.29}},
 plant: {name:'盆栽', width:.16, depth:.16, preferred:{x:.56,z:.32}},
 fish: {name:'魚缸', width:.30, depth:.164, preferred:{x:-.61,z:-.34}},
};
const kinds=Object.keys(deskItems);
const spacing=.012;

export function deskSurface(zone){
 if(zone==='F')return {width:1.62,depth:.9,obstacles:[{name:'筆電',x:0,z:.025,width:.39,depth:.27}]};
 return {
  width:zone==='E'?2.1:1.62,
  depth:zone==='E'?1.1:.9,
  obstacles:[
   {name:'螢幕',x:0,z:-.137,width:.62,depth:.15},
   {name:'鍵盤',x:-.04,z:.17,width:.41,depth:.14},
   {name:'滑鼠',x:.33,z:.18,width:.075,depth:.11},
   {name:'電話',x:-.62,z:-.12,width:.23,depth:.21},
   {name:'便條',x:-.43,z:.08,width:.19,depth:.25},
   {name:'資料夾',x:.515,z:-.22,width:.24,depth:.26},
   {name:'檯燈',x:.61,z:.10,width:.20,depth:.20},
  ],
 };
}

const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.width+b.width)/2+spacing&&Math.abs(a.z-b.z)<(a.depth+b.depth)/2+spacing;

export function fitsDesk(zone,kind,position,layout){
 const item=deskItems[kind],surface=deskSurface(zone);
 if(!item||!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return false;
 if(Math.abs(position.x)+item.width/2+spacing>surface.width/2||
    Math.abs(position.z)+item.depth/2+spacing>surface.depth/2)return false;
 const box={...item,...position};
 if(surface.obstacles.some(obstacle=>overlaps(box,obstacle)))return false;
 return kinds.every(other=>other===kind||!layout[other]||!overlaps(box,{...deskItems[other],...layout[other]}));
}

export function snapDeskPoint(x,z){return {x:Math.round(x*1000)/1000,z:Math.round(z*1000)/1000};}

export function resolveDeskLayout(zone,decor){
 const layout={},active=kinds.filter(kind=>decor?.[kind]);
 const saved=decor?.positions||{};
 for(const kind of active){
  if(fitsDesk(zone,kind,saved[kind],layout))layout[kind]=saved[kind];
 }
 const surface=deskSurface(zone);
 for(const kind of active){
  if(layout[kind])continue;
  const preferred=deskItems[kind].preferred;
  if(fitsDesk(zone,kind,preferred,layout)){layout[kind]=preferred;continue;}
  let nearest=null,distance=Infinity;
  for(let x=-surface.width/2;x<=surface.width/2;x+=.025){
   for(let z=-surface.depth/2;z<=surface.depth/2;z+=.025){
    const point=snapDeskPoint(x,z),delta=(point.x-preferred.x)**2+(point.z-preferred.z)**2;
    if(delta<distance&&fitsDesk(zone,kind,point,layout)){nearest=point;distance=delta;}
   }
  }
  if(nearest)layout[kind]=nearest;
 }
 return layout;
}
