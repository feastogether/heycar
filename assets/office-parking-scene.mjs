import * as T from './vendor/office-three.mjs';
import {drawParkingVehicle} from './office-vehicle-models.mjs?v=20261212-spaceperf1';

const parkingX=-3,vergeX=-12.7,vergeWidth=.55;
export const parkingWestEdge=parkingX+vergeX-vergeWidth/2;

// All geometry and textures are local. Vehicle occupancy comes from the loan service.
export function createParking(scene,{vehicles=[],feature,removeFeature,request,site="huaxin",origin=parkingX,host}){
 const root=new T.Group();root.position.x=origin;scene.add(root);let resources=[],keys=[],rows=[],plateMeshes=[];
 const pageSize=4;
 let page=0;
 const pager=host?document.createElement('nav'):null;
 const previous=document.createElement('button'),nextPage=document.createElement('button'),countLabel=document.createElement('span');
 if(pager){
  pager.hidden=true;
  pager.className='o-parking-pager';
  pager.setAttribute('aria-label','大園停車車輛');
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
  const model=drawParkingVehicle({T,group:g,vehicle:v,index,material,block,resources});
  if(v.plate_no)plateMeshes.push(block(g,.51,.155,.018,0,.51,model.plateZ,texture(v.plate_no,'#f5f3e9','#25343e'),.004));
  return model.id;
 }
 function clear(){for(const key of keys)removeFeature(key);keys=[];plateMeshes=[];root.clear();for(const r of resources)r.dispose();resources=[];}
 function update(next=[]){
  vehicles=[...next].sort((a,b)=>Number(!!a.regular)-Number(!!b.regular)||Number(!!a.stale)-Number(!!b.stale)||String(a.plate_no||a.driver).localeCompare(String(b.plate_no||b.driver))||a.id.localeCompare(b.id));
  draw();
 }
 function draw(){
  clear();rows=[];
  const pages=Math.max(1,Math.ceil(vehicles.length/pageSize));
  page=Math.max(0,Math.min(page,pages-1));
  const shown=pager?vehicles.slice(page*pageSize,(page+1)*pageSize):vehicles;
  if(pager){
   const text=vehicles.length+' 台 · '+(page+1)+'/'+pages;
   if(countLabel.textContent!==text)countLabel.textContent=text;
   previous.disabled=page===0;
   nextPage.disabled=page+1>=pages;
   pager.hidden=!root.visible||pages===1;
  }
  const count=Math.max(4,shown.length),depth=Math.max(12.8,count*2.8+.8);
  const pavement=material(site==='dayuan'?'#bfb5a4':'#687774'),line=material(site==='dayuan'?'#deb55c':'#eee8cc'),curb=material('#c5c6ae'),green=material('#71876a');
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
  for(let i=0;i<=count;i++)block(root,4.8,.012,.045,-9.25,.005,(i-count/2)*2.8,line,.003);
  for(let i=0;i<count;i++){
   const z=(i-(count-1)/2)*2.8,v=shown[i],group=new T.Group();
   group.position.z=z;root.add(group);block(group,.14,.12,1.2,-11.25,.065,0,curb);
   if(!v){
    const number=block(group,.75,.015,.45,-7.2,.012,0,texture(String(i+1).padStart(2,'0'),'#687774','#eee8cc'),.004);number.rotation.y=Math.PI/2;
    rows.push({slot:i+1,vehicle_id:null,parked:false});continue;
   }
   const current=(v.loans||[]).find(l=>l.status==='approved'&&!l.actual_return_at&&new Date(l.borrow_at)<=new Date());
   const pending=(v.loans||[]).find(l=>l.status==='return_pending');
   const key=v.regular?'parking:'+site+':'+v.id:'parking:'+v.id;
   const hit=block(group,4.5,.025,2.5,-9.25,.022,0,pavement);
   const model=(!current||v.observed)?car(group,v,i):null;
   const loanStatus=v.regular?'':current?'借用中':pending?'待確認':v.loans?.length?'已有預約':'可租借';
   const label=v.regular?v.driver:v.plate_no;
   const title=[label,loanStatus,v.stale?'定位待更新':''].filter(Boolean).join(' · ');
   feature(key,hit,[origin-9.55,.16,z],title,{plate:label,status:loanStatus,interactive:!v.regular,stale:!!v.stale});
   keys.push(key);rows.push({slot:i+1,vehicle_id:v.id,plate_no:v.plate_no,parked:!!model,borrower:current?.name||'',reserved:!!v.loans?.length,model});
   block(group,.36,.03,1.62,-6.55,.033,0,line,.009);
  }
  resizePlates();
 }
 update(vehicles);
 return {setVisible:value=>{root.visible=value;if(pager)pager.hidden=!value||vehicles.length<=pageSize;},update,info:()=>rows,dispose(){mobile.removeEventListener('change',resizePlates);clear();pager?.remove();root.removeFromParent();}};
}
