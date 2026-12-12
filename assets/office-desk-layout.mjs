export const deskItems = {
 toy: {name:'公仔', width:.23, depth:.16, preferred:{x:-.65,z:.29}},
 plant: {name:'盆栽', width:.16, depth:.16, preferred:{x:.56,z:.32}},
 fish: {name:'魚缸', width:.30, depth:.164, preferred:{x:-.61,z:-.34}},
 monitor: {name:'螢幕', width:.59, depth:.16, preferred:{x:0,z:-.13}},
 keyboard: {name:'鍵盤', width:.40, depth:.13, preferred:{x:-.04,z:.17}},
 mouse: {name:'滑鼠', width:.06, depth:.09, preferred:{x:.33,z:.18}},
 phone: {name:'電話', width:.18, depth:.19, preferred:{x:-.635,z:-.12}},
 notes: {name:'便條', width:.18, depth:.24, preferred:{x:-.43,z:.08}},
 files: {name:'資料夾', width:.17, depth:.23, preferred:{x:.546,z:-.23}},
 mug: {name:'杯子', width:.08, depth:.08, preferred:{x:.38,z:-.12}},
 lamp: {name:'檯燈', width:.31, depth:.31, preferred:{x:.61,z:.10}},
 laptop: {name:'筆電', width:.34, depth:.25, preferred:{x:0,z:.02}},
};
const kinds=Object.keys(deskItems);
const spacing=.012;

const personalKinds=['toy','plant','fish'];

export function deskSurface(zone){
 const equipment=(zone==='F'||zone==='G')?['laptop']:['monitor','keyboard','mouse','phone','notes','files','mug','lamp'];
 return {
  width:zone==='E'?2.1:1.62,
  depth:zone==='E'?1.1:.9,
  equipment,
 };
}

const overlaps=(a,b)=>Math.abs(a.x-b.x)<(a.width+b.width)/2+spacing&&Math.abs(a.z-b.z)<(a.depth+b.depth)/2+spacing;

export function fitsDesk(zone,kind,position,layout){
 const item=deskItems[kind],surface=deskSurface(zone);
 if(!item||!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return false;
 if(Math.abs(position.x)+item.width/2+spacing>surface.width/2||
    Math.abs(position.z)+item.depth/2+spacing>surface.depth/2)return false;
 const box={...item,...position};
 return kinds.every(other=>other===kind||!layout[other]||!overlaps(box,{...deskItems[other],...layout[other]}));
}

export function snapDeskPoint(x,z){return {x:Math.round(x*1000)/1000,z:Math.round(z*1000)/1000};}

export function resolveDeskLayout(zone,decor){
 const surface=deskSurface(zone),layout={};
 const saved=decor?.positions||{};
 const order=[...surface.equipment,...personalKinds.filter(kind=>decor?.[kind])];
 for(const kind of order){
  const preferred=saved[kind]||deskItems[kind].preferred;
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
