// Hua Xin uses the map's address pin; Dayuan is centered on the apron across from the supplied Street View point.
export const officeParkingSites={
 huaxin:{lat:24.1622666,lng:120.6736303,radius:500},
 dayuan:{lat:25.062343,lng:121.207873,radius:500},
};

import {satelliteFixTimestamp} from './satellite-motion.mjs';

export const officePlateKey=value=>String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
export function isOfficePublicVehicle(vehicle){
 return vehicle.status==='公務車'||String(vehicle.assigned_driver_names||'').split(/[\s、,，/／;；]+/).includes('公務車');
}

const LIVE_AGE=15*60_000;
const LAST_KNOWN_AGE=72*60*60_000;

const radians=value=>value*Math.PI/180;
function distanceMeters(lat,lng,site){
 const dLat=radians(lat-site.lat),dLng=radians(lng-site.lng);
 const h=Math.sin(dLat/2)**2+Math.cos(radians(lat))*Math.cos(radians(site.lat))*Math.sin(dLng/2)**2;
 return 12742000*Math.asin(Math.min(1,Math.sqrt(h)));
}

export function officeVehiclePresence(gps,vehicles,now=Date.now()){
 const sites={huaxin:[],dayuan:[]},official={},staleOfficial=[];
 const registry=new Map(vehicles.filter(v=>!['出售','報廢'].includes(v.status)&&v.lease_status!=='出售')
  .map(v=>[officePlateKey(v.plate_no),v]));
 const seen=new Set();
 for(const update of [...gps].sort((a,b)=>(satelliteFixTimestamp(b.gps_time)||0)-(satelliteFixTimestamp(a.gps_time)||0))){
  const key=officePlateKey(update.plate_no);
  const vehicle=registry.get(key);
  if(!vehicle||seen.has(key))continue;
  seen.add(key);
  const publicVehicle=isOfficePublicVehicle(vehicle);
  if(publicVehicle)official[vehicle.id]=null;
  const age=now-satelliteFixTimestamp(update.gps_time);
  const speed=Number.parseFloat(String(update.speed??''));
  if(!update.has_position||!Number.isFinite(update.lat)||!Number.isFinite(update.lng)||
     !(age>=-60_000&&age<=LAST_KNOWN_AGE)||!(speed>=0&&speed<=2)||/離線|offline/i.test(update.status||''))continue;
  const site=Object.keys(sites).find(key=>distanceMeters(update.lat,update.lng,officeParkingSites[key])<=officeParkingSites[key].radius);
  if(!site)continue;
  const stale=age>LIVE_AGE;
  if(publicVehicle){
   official[vehicle.id]=site;
   if(stale)staleOfficial.push(vehicle.id);
   continue;
  }
  const satelliteName=String(update.driver||'').trim();
  const driver=/^(?:[-—]+|未指定|未設定|無|N\/?A)$/i.test(satelliteName)?'':satelliteName;
  sites[site].push({id:vehicle.id,brand:vehicle.brand,model:vehicle.model,driver:driver||vehicle.assigned_driver_names||'未指定駕駛',...(stale?{stale:true}:{})});
 }
 return {sites,official,staleOfficial};
}
