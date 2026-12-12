const assert=require('node:assert/strict');
(async()=>{
 const {officeParkingSites:sites,officeVehiclePresence}=await import('../supabase/functions/data-api/office-vehicle-presence.mjs');
 const now=Date.parse('2026-12-12T04:00:00Z');
 const fix=(plate,site,extra={})=>({plate_no:plate,has_position:true,speed:0,gps_time:'2026/12/12 11:59:00',...sites[site],...extra});
 const registry=[
  {id:'a',plate_no:'ABC-1234',model:'STARIA'},
  {id:'b',plate_no:'ABC-4321',model:'CC',assigned_driver_names:'司機乙'},
  {id:'public',plate_no:'ABC-3111',status:'公務車'},
  {id:'outside',plate_no:'ABC-3112',assigned_driver_names:'公務車'},
  {id:'stale',plate_no:'ABC-4888'},
  {id:'passing',plate_no:'ABC-4999'},
 ];
 const parked=officeVehiclePresence([
  fix('ABC1234','dayuan',{driver:'司機甲'}),
  fix('ABC-4321','huaxin',{speed:2}),
  fix('ABC-3111','dayuan'),
  fix('ABC-3112','dayuan',{lat:sites.dayuan.lat+.00032}),
  fix('ABC-4888','dayuan',{gps_time:'2026/12/12 11:40:00'}),
  fix('ABC-4999','dayuan',{speed:4}),
 ],registry,now);
 assert.deepEqual(parked.sites.dayuan,[{id:'a',brand:undefined,model:'STARIA',driver:'司機甲'}]);
 assert.deepEqual(parked.sites.huaxin,[{id:'b',brand:undefined,model:'CC',driver:'司機乙'}]);
 assert.deepEqual(parked.official,{public:'dayuan',outside:null});
 assert(!JSON.stringify(parked).includes('ABC-'));
 console.log('PASS: two narrow geofences, plate normalization, freshness, speed, public vehicle handling and minimized location payload');
})().catch(error=>{console.error(error);process.exitCode=1;});
