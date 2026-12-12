import {satelliteFixTimestamp} from './satellite-motion.mjs';

const uuidPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function createDriverVehicleLocation({authorize,locate,now=Date.now}){
 return async(body,session)=>{
  const reply=(status,body)=>({status,body});
  if(session?.session_type!=='driver'||!session.driver_id)return reply(403,{error:'僅目前指派的司機可查詢定位。'});
  if(typeof body.vehicle_id!=='string'||!uuidPattern.test(body.vehicle_id))return reply(400,{error:'車輛資料格式不正確。'});
  try{
   const plate=await authorize(session.driver_id,body.vehicle_id);
   if(!plate)return reply(403,{error:'這台車目前沒有指派給您。'});
   const result=await locate(plate);
   if(!result.configured||!result.matched)return reply(200,{location:null,message:'這台車目前沒有可查詢的衛星犬定位。'});
   const point=result.point;
   const time=satelliteFixTimestamp(point?.gps_time);
   if(!point?.has_position||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||
      Math.abs(point.lat)>90||Math.abs(point.lng)>180||(!point.lat&&!point.lng)||
      !Number.isFinite(time)||time>now()+60_000){
    return reply(200,{location:null,message:'衛星犬尚未回報有效定位。'});
   }
   return reply(200,{location:{lat:point.lat,lng:point.lng,address:String(point.address||'').slice(0,240),recorded_at:new Date(time).toISOString(),stale:now()-time>15*60_000}});
  }catch{
   return reply(503,{error:'衛星犬暫時無法更新，請稍後再試。'});
  }
 };
}
