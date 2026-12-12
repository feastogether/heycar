import * as T from './vendor/office-three.mjs';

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
  const identity=`${v.brand||''} ${v.model||''}`;
  const staria=/staria|star[ -]?ia|星艦/i.test(identity);
  const van=staria||/granvia|vito|carnival|hiace|alphard|sienna|\bLM\b|\bT6\b/i.test(identity);
  const compact=/cross|卡羅拉|\bCC\b|corolla/i.test(identity);
  const width=van?1.73:compact?1.49:1.57,length=van?3.49:compact?2.73:2.98,half=length/2;
  const roof=van?1.63:compact?1.22:1.17;
  const paint=material(['#e8e6da','#4b6575','#c4cbd0','#b9c6b7'][index%4],{metalness:.4,roughness:.28});
  const rubber=material('#263136'),chrome=material('#b5c6c9',{metalness:.8,roughness:.25}),window=material('#294c5d',{metalness:.35,roughness:.18});
  const head=material('#fff8cf',{emissive:'#f7dc9e',emissiveIntensity:.35}),tail=material('#b84940');
  block(g,width,.53,length,0,.59,0,paint,.15);
  block(g,width*.92,roof-.72,van?2.5:1.52,0,(roof+.72)/2,van?-.25:-.14,paint,.15);
  const windshield=block(g,width*.76,van?.59:.34,.035,0,van?1.19:1.01,van?.98:.58,window,.015);
  windshield.rotation.x=van?-.13:-.35;
  block(g,width*.76,van?.55:.30,.04,0,van?1.19:1.00,van?-1.53:-.9,window,.015);
  for(const x of [-width*.46,width*.46]){
   for(const z of (van?[-1.05,-.36,.38]:[-.51,.14]))block(g,.023,van?.44:.27,van?.65:.54,x,van?1.22:1.01,z,window,.015);
   for(const z of [-half*.60,half*.60]){
    for(const [radius,tireWidth,m,offset]of [[.28,.18,rubber,0],[.166,.025,chrome,.10]]){
     const geo=new T.CylinderGeometry(radius,radius,tireWidth,16),wheel=new T.Mesh(geo,m);resources.push(geo);
     wheel.rotation.z=Math.PI/2;wheel.position.set(Math.sign(x)*(Math.abs(x)+offset),.30,z);wheel.castShadow=true;g.add(wheel);
    }
   }
   block(g,.14,.10,.19,x*1.20,van?1.14:.98,.47,paint,.04);
   block(g,.25,.13,.028,x*.75,.59,-half,tail,.02);
  }
  block(g,width*.77,van?.20:.27,.048,0,.61,half,rubber,.04);
  if(staria){
   block(g,width*.88,.042,.027,0,.79,half+.015,head,.01);
   for(const x of [-width*.37,width*.37])block(g,.16,.14,.025,x,.59,half+.018,head,.02);
  }else{
   for(const x of [-width*.36,width*.36])block(g,.27,.12,.03,x,.72,half+.01,head,.021);
   if(compact)for(const x of [-.45,.45])block(g,.043,.04,1.35,x,roof+.015,-.1,rubber,.008);
  }
  if(v.plate_no)plateMeshes.push(block(g,.46,.135,.018,0,.40,half+.027,texture(v.plate_no,'#f5f3e9','#25343e'),.004));
  return staria?'staria':van?'van':compact?'compact-suv':'car';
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
