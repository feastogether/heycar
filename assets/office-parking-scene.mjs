import * as T from './vendor/office-three.mjs?v=20261213-dayuan9';
import {drawParkingVehicle} from './office-vehicle-models.mjs?v=20261213-cartrial1';

const detailedModels=new Set(['staria','compact-suv','vito','granvia']);
let detailModule;

const parkingX=-3,vergeX=-12.7,vergeWidth=.55;
export const parkingWestEdge=parkingX+vergeX-vergeWidth/2;

// All geometry and textures are local. Vehicle occupancy comes from the loan service.
export function createParking(scene,{vehicles=[],feature,removeFeature,request,site="huaxin",origin=parkingX,host,vehicleReflections}){
 const root=new T.Group();root.position.x=origin;scene.add(root);let resources=[],keys=[],rows=[],plateMeshes=[],cars=[],pending=false;
 const baysPerFloor=4,deckY=1.98;
 let page=0,mechanical=false,pages=1;
 const pager=host?document.createElement('nav'):null;
 const previous=document.createElement('button'),nextPage=document.createElement('button'),countLabel=document.createElement('span');
 if(pager){
  pager.hidden=true;
  pager.className='o-parking-pager';
  pager.dataset.parkingSite=site;
  pager.setAttribute('aria-label',site==='dayuan'?'大園停車車輛':'華信停車車輛');
  countLabel.setAttribute('aria-live','polite');
  for(const [button,direction,text,label] of [[previous,-1,'‹','上一頁停車車輛'],[nextPage,1,'›','下一頁停車車輛']]){
   button.type='button';
   button.textContent=text;
   button.setAttribute('aria-label',label);
   button.addEventListener('click',()=>{page+=direction;draw();});
  }
  pager.append(previous,countLabel,nextPage);
  host.append(pager);
 }
 const mobile=matchMedia('(max-width: 760px)');
 const resizePlates=()=>{const scale=mobile.matches?.58:1;for(const plate of plateMeshes)plate.scale.set(scale,scale,1);request();};
 mobile.addEventListener('change',resizePlates);
 const material=(color,extra={})=>{const m=new T.MeshStandardMaterial({color,roughness:.65,...extra});resources.push(m);return m;};
 function block(parent,w,h,d,x,y,z,m,r=.04){const geo=new T.RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)),mesh=new T.Mesh(geo,m);resources.push(geo);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
 function texture(text,bg,fg,w=512,h=128){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.font='bold 65px sans-serif';ctx.fillText(text, w/2,h/2,w-24);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;resources.push(t);return material('#ffffff',{map:t});}
 function car(parent,v,index){
  const g=new T.Group();parent.add(g);g.position.set(-9.15,0,0);g.rotation.y=Math.PI/2;
  const base=new T.Group();g.add(base);
  const model=drawParkingVehicle({T,group:base,vehicle:v,index,material,block,resources,reflections:vehicleReflections});
  if(v.plate_no){
   const scale=base.scale.x;
   plateMeshes.push(block(g,.51*scale,.155*scale,.018*scale,0,.51*scale,model.plateZ*scale,texture(v.plate_no,'#f5f3e9','#25343e'),.004*scale));
  }
  if(detailedModels.has(model.id))cars.push({root:g,base,vehicle:v,index,id:model.id,fine:null,wanted:false});
  return model.id;
 }
 const center=new T.Vector3(),projected=new T.Vector3();
 function detailView(camera,enabled){
  let next;
  for(const car of cars){
   car.wanted=false;
   if(enabled&&root.visible){
    car.root.getWorldPosition(center);
    projected.copy(center).project(camera);
    car.wanted=camera.position.distanceToSquared(center)<27**2
      &&Math.abs(projected.x)<1.2&&Math.abs(projected.y)<1.2&&Math.abs(projected.z)<1;
   }
   car.base.visible=!car.wanted||!car.fine;
   if(car.fine)car.fine.visible=car.wanted;
   else if(car.wanted&&!next)next=car;
  }
  if(!next||pending)return;
  pending=true;
  const load=()=>{
   if(!cars.includes(next)||!next.wanted){pending=false;request(false);return;}
   detailModule??=import('./office-vehicle-detail.mjs?v=20261213-cartrial1').catch(()=>null);
   detailModule.then(module=>{
    if(!module||!cars.includes(next)||!next.wanted||!root.visible)return;
    const fine=new T.Group();
    drawParkingVehicle({T,group:fine,vehicle:next.vehicle,index:next.index,material,block,resources,reflections:vehicleReflections,detail:module.detailedVehicle(next.id)});
    next.root.add(fine);
    next.fine=fine;
    next.base.visible=false;
    request(false);
   }).finally(()=>{pending=false;});
  };
  setTimeout(load,0);
 }
 function clear(){cars=[];for(const key of keys)removeFeature(key);keys=[];plateMeshes=[];root.clear();for(const r of resources)r.dispose();resources=[];}
 function update(next=[]){
  vehicles=[...next].sort((a,b)=>Number(!!a.regular)-Number(!!b.regular)||Number(!!a.stale)-Number(!!b.stale)||String(a.plate_no||a.driver).localeCompare(String(b.plate_no||b.driver))||a.id.localeCompare(b.id));
  draw();
 }
 const currentLoan=v=>(v.loans||[]).find(l=>l.status==='approved'&&!l.actual_return_at&&new Date(l.borrow_at)<=new Date());
 function draw(){
  clear();rows=[];
  mechanical=vehicles.filter(v=>!currentLoan(v)||v.observed).length>baysPerFloor;
  const capacity=mechanical?baysPerFloor*2:baysPerFloor;
  pages=Math.max(1,Math.ceil(vehicles.length/capacity));
  page=Math.max(0,Math.min(page,pages-1));
  const shown=vehicles.slice(page*capacity,(page+1)*capacity);
  if(pager){
   const text=(site==='dayuan'?'大園':'華信')+' '+vehicles.length+' 台'+(pages>1?' · '+(page+1)+'/'+pages:'');
   if(countLabel.textContent!==text)countLabel.textContent=text;
   previous.hidden=nextPage.hidden=pages===1;
   previous.disabled=page===0;
   nextPage.disabled=page+1>=pages;
   pager.hidden=!root.visible||!mechanical&&pages===1;
  }
  const depth=12.8;
  const pavement=material(site==='dayuan'?'#bfb5a4':'#687774'),line=material('#eee8cc'),curb=material('#c5c6ae'),green=material('#71876a');
  block(root,6.2,.18,depth,-9.25,-.11,0,pavement);
  block(root,.25,.2,depth,-12.25,.02,0,curb);
  if(site==='huaxin'){
   block(root,vergeWidth,.18,depth,vergeX,-.03,0,green);
   for(const z of [-depth/2+.65,depth/2-.65]){
    block(root,.12,1.1,.12,vergeX,.5,z,material('#8d7a5a'));
    for(const [dx,dy,dz]of [[0,1.5,0],[-.2,1.25,.1],[.2,1.3,-.12]]){
     const geo=new T.SphereGeometry(.48,12,10),leaf=new T.Mesh(geo,green);resources.push(geo);leaf.position.set(vergeX+dx,dy,z+dz);leaf.scale.set(1,1.05,.9);leaf.castShadow=true;root.add(leaf);
    }
   }
  }
  const colorSteel=material('#384248',{metalness:.48,roughness:.4}),silver=material('#a5b0b2',{metalness:.62}),platform=material('#657075',{metalness:.46}),yellow=material('#e5aa36');
  for(let i=0;i<=baysPerFloor;i++){
   const z=(i-baysPerFloor/2)*2.8;
   block(root,4.8,.012,.045,-9.25,.005,z,line,.003);
   if(mechanical){
    for(const x of [-11.83,-7.30]){
     block(root,.135,3.82,.135,x,1.9,z,colorSteel,.014);
     block(root,.35,.06,.35,x,.034,z,silver);
     block(root,.22,.075,.22,x,3.82,z,silver);
    }
    block(root,4.65,.15,.14,-9.57,3.75,z,colorSteel);
    if(i<baysPerFloor){
     block(root,.095,1.8,.12,-11.50,.93,z+.23,yellow);
     block(root,.18,.77,.18,-11.50,.42,z+.23,colorSteel);
    }
   }
  }
  if(mechanical)block(root,.14,.13,11.4,-11.85,3.77,0,colorSteel);
  for(let i=0;i<capacity;i++){
   const level=i<baysPerFloor?1:2,slot=i%baysPerFloor;
   const z=(slot-(baysPerFloor-1)/2)*2.8,v=shown[i],group=new T.Group();
   group.position.set(level===2?-.45:0,level===2?deckY:0,z);
   root.add(group);
   if(level===2){
    block(group,4.56,.165,2.45,-9.24,-.082,0,platform,.018);
    for(const side of [-1,1]){
     block(group,4.45,.055,.09,-9.25,.03,side*1.16,yellow,.01);
     block(group,4.12,.012,.39,-9.3,.015,side*.61,colorSteel,.005);
    }
    block(group,4.65,.17,.09,-9.23,-.06,1.20,silver,.01);
    block(group,.095,.072,2.44,-6.93,.055,0,yellow,.008);
   }
   block(group,.14,.12,1.2,-11.25,.065,0,mechanical?yellow:curb);
   const code=level+'F-'+(slot+1);
   if(!v){
    if(level===1){
     const label=String(slot+1).padStart(2,'0');
     const number=block(group,.75,.018,.44,-7.25,.026,0,texture(label,'#687774','#eee8cc'),.005);number.rotation.y=Math.PI/2;
    }
    rows.push({slot:i+1,code,level,vehicle_id:null,parked:false});continue;
   }
   const current=currentLoan(v);
   const pending=(v.loans||[]).find(l=>l.status==='return_pending');
   const key=v.regular?'parking:'+site+':'+v.id:'parking:'+v.id;
   const hit=block(group,4.50,.025,2.28,-9.25,.024,0,level===2?platform:pavement);
   const model=(!current||v.observed)?car(group,v,i):null;
   const loanStatus=v.regular?'':current?'借用中':pending?'待確認':v.loans?.length?'已有預約':'可租借';
   const label=v.regular?v.driver:v.plate_no;
   const title=[label,loanStatus,v.stale?'定位待更新':''].filter(Boolean).join(' · ');
   const anchor=mechanical?(level===1?-6.75:-7.35):-9.55;
   feature(key,hit,[origin+anchor,level===1?.16:deckY+.16,z],title,{plate:label,status:loanStatus,interactive:!v.regular,stale:!!v.stale});
   keys.push(key);rows.push({slot:i+1,code,level,vehicle_id:v.id,plate_no:v.plate_no,parked:!!model,borrower:current?.name||'',reserved:!!v.loans?.length,model});
   if(level===1)block(group,.36,.03,1.62,-6.55,.033,0,mechanical?yellow:line,.009);
  }
  resizePlates();
 }
 update(vehicles);
 return {detailView,detailCount:()=>cars.filter(car=>car.fine?.visible).length,setVisible:value=>{root.visible=value;if(pager)pager.hidden=!value||!mechanical&&pages===1;},update,info:()=>rows,dispose(){mobile.removeEventListener('change',resizePlates);clear();pager?.remove();root.removeFromParent();}};
}
