import * as T from './vendor/office-three.mjs';

const parkingX=-3,vergeX=-12.7,vergeWidth=.55;
export const parkingWestEdge=parkingX+vergeX-vergeWidth/2;

// All geometry and textures are local. Vehicle occupancy comes from the loan service.
export function createParking(scene,{vehicles=[],feature,removeFeature,request}){
 const root=new T.Group();root.position.x=parkingX;scene.add(root);let resources=[],keys=[],rows=[],plateMeshes=[];
 const mobile=matchMedia('(max-width: 760px)');
 const resizePlates=()=>{const scale=mobile.matches?.58:1;for(const plate of plateMeshes)plate.scale.set(scale,scale,1);request();};
 mobile.addEventListener('change',resizePlates);
 const material=(color,extra={})=>{const m=new T.MeshStandardMaterial({color,roughness:.65,...extra});resources.push(m);return m;};
 function block(parent,w,h,d,x,y,z,m,r=.04){const geo=new T.RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)),mesh=new T.Mesh(geo,m);resources.push(geo);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
 function texture(text,bg,fg,w=512,h=128){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.font='bold 65px sans-serif';ctx.fillText(text, w/2,h/2,w-24);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;resources.push(t);return material('#ffffff',{map:t});}
 function car(parent,v,index){
  const g=new T.Group();parent.add(g);g.position.set(-9.15,0,0);g.rotation.y=Math.PI/2;
  const van=/granvia|staria|vito|carnival|t6|lm/i.test(v.model||''),paint=material(['#e8e6da','#4b6575','#c4cbd0','#b9c6b7'][index%4],{metalness:.4,roughness:.28}),rubber=material('#263136'),chrome=material('#b5c6c9',{metalness:.8,roughness:.25}),window=material('#294c5d',{metalness:.35,roughness:.18});
  const body=block(g,1.6,.55,3.0,0,.62,0,paint,.16);body.userData.feature='parking:'+v.id;
  block(g,1.4,van?.76:.59,van?1.9:1.6,0,van?1.17:1.05,-.25,paint,.18);
  const windshield=block(g,1.23,van?.5:.39,.035,0,van?1.2:1.08,van?.7:.56,window,.015);windshield.rotation.x=-.18;
  block(g,1.23,.4,.035,0,1.12,van?-1.22:-1.07,window,.015);
  for(const x of [-.714,.714])for(const z of [-.72,.12])block(g,.02,van?.44:.32,.66,x,1.15,z,window,.015);
  for(const x of [-.79,.79])for(const z of [-.93,.93]){for(const [radius,width,m,offset]of [[.29,.19,rubber,x],[.17,.022,chrome,x*1.13],[.055,.026,rubber,x*1.15]]){const geo=new T.CylinderGeometry(radius,radius,width,24),wheel=new T.Mesh(geo,m);resources.push(geo);wheel.rotation.z=Math.PI/2;wheel.position.set(offset,.32,z);wheel.castShadow=true;g.add(wheel);}}
  for(const x of [-.815,.815])for(const z of [-.62,.1])block(g,.024,.035,.18,x,.87,z,chrome,.01);
  block(g,1.4,.15,.12,0,.4,1.48,chrome);block(g,.56,.2,.025,0,.62,1.525,rubber,.02);
  const head=material('#fff8cf',{emissive:'#f7dc9e',emissiveIntensity:.35});for(const x of [-.57,.57]){block(g,.28,.17,.03,x,.7,1.51,head,.035);block(g,.22,.18,.035,x,.68,-1.51,material('#b84940'),.03);block(g,.15,.1,.2,x*1.5,1.04,.45,paint,.035);}
  plateMeshes.push(block(g,.65,.17,.018,0,.39,1.557,texture(v.plate_no,'#f5f3e9','#25343e'),.004));
  return body;
 }
 function clear(){for(const key of keys)removeFeature(key);keys=[];plateMeshes=[];root.clear();for(const r of resources)r.dispose();resources=[];}
 function update(next=[]){clear();rows=[];vehicles=[...next].sort((a,b)=>String(a.plate_no).localeCompare(String(b.plate_no))||a.id.localeCompare(b.id));const count=Math.max(4,vehicles.length),depth=Math.max(12.8,count*2.8+.8),asphalt=material('#687774'),line=material('#eee8cc'),curb=material('#c5c6ae'),green=material('#71876a');
  block(root,6.2,.18,depth,-9.25,-.11,0,asphalt);block(root,.25,.2,depth,-12.25,.02,0,curb);block(root,vergeWidth,.18,depth,vergeX,-.03,0,green);
  for(const z of [-depth/2+.65,depth/2-.65]){block(root,.12,1.1,.12,-12.7,.5,z,material('#8d7a5a'));for(const [dx,dy,dz]of [[0,1.5,0],[-.2,1.25,.1],[.2,1.3,-.12]]){const geo=new T.SphereGeometry(.48,12,10),leaf=new T.Mesh(geo,green);resources.push(geo);leaf.position.set(-12.7+dx,dy,z+dz);leaf.scale.set(1,1.05,.9);leaf.castShadow=true;root.add(leaf);}}
  for(let i=0;i<=count;i++)block(root,4.8,.012,.045,-9.25,.005,(i-count/2)*2.8,line,.003);
  for(let i=0;i<count;i++){
   const z=(i-(count-1)/2)*2.8,v=vehicles[i],group=new T.Group();group.position.z=z;root.add(group);block(group,.14,.12,1.2,-11.25,.065,0,curb);
   if(!v){
    const number=block(group,.75,.015,.45,-7.2,.012,0,texture(String(i+1).padStart(2,'0'),'#687774','#eee8cc'),.004);number.rotation.y=Math.PI/2;
    rows.push({slot:i+1,vehicle_id:null,parked:false});continue;
   }
   const current=(v.loans||[]).find(l=>l.status==='approved'&&!l.actual_return_at&&new Date(l.borrow_at)<=new Date()),pending=(v.loans||[]).find(l=>l.status==='return_pending'),key='parking:'+v.id;
   const hit=block(group,4.5,.025,2.5,-9.25,.022,0,material(current?'#687774':'#7d8e81'));
   if(!current)car(group,v,i);
   const status=current?current.name+' 借用中':pending?'已返還，待確認':v.loans?.length?'已有預約':'可借用';
   // Place the label at the driveway edge in front of its own car.
   feature(key,hit,[-9.55,.16,z],v.plate_no+' · '+status,{plate:v.plate_no,status});
   keys.push(key);rows.push({slot:i+1,vehicle_id:v.id,plate_no:v.plate_no,parked:!current,borrower:current?.name||'',reserved:!!v.loans?.length});
   block(group,.36,.03,1.62,-6.55,.033,0,line,.009);
  }resizePlates();
 }
 update(vehicles);return {setVisible:value=>{root.visible=value;},update,info:()=>rows,dispose(){mobile.removeEventListener('change',resizePlates);clear();root.removeFromParent();}};
}
