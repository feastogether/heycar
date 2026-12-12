import {createDayuanLounge} from './office-dayuan-scene.mjs?v=20261213-dayuan9';
import {createOfficeHighway} from './office-highway.mjs?v=20261213-dayuan9';
import * as T from './vendor/office-three.mjs?v=20261213-dayuan9';
import {OrbitControls} from './vendor/office-three.mjs?v=20261213-dayuan9';
import {createDeskAccessories} from './office-desk-model.mjs?v=20261213-stacker1';
import {createParking,parkingWestEdge} from './office-parking-scene.mjs?v=20261213-cartrial1';

export function officeClockParts(now=new Date()){
 return {time:new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now),date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(now).replaceAll('-','/')};
}

// Geometry follows the supplied sketch; these are editable design units, not a survey.
export function createScene(host,{seats,people=[],announcements=[],calendar=[],parking=[],showHighway=false,lampIsOn=()=>true,onLampChange,onFeature,onDesk,onSeat,onPerson,onReady,onError}){
 const scene=new T.Scene();scene.background=new T.Color('#dce1df');
 const camera=new T.PerspectiveCamera(42,1,.05,270);camera.position.set(14,18,24);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
 const restingRatio=Math.min(devicePixelRatio,1.5);
 renderer.setPixelRatio(restingRatio);renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','辦公室 3D 畫面，單指旋轉，雙指平移和縮放；滑鼠左鍵拖曳旋轉，右鍵或中鍵拖曳平移，滾輪縮放');host.prepend(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-4,.3,0);controls.minDistance=.35;controls.maxDistance=120;controls.minPolarAngle=.14;controls.maxPolarAngle=Math.PI*.48;controls.enableDamping=false;controls.screenSpacePanning=true;controls.zoomToCursor=true;controls.rotateSpeed=.82;controls.zoomSpeed=.82;controls.mouseButtons.MIDDLE=controls.mouseButtons.RIGHT;
 const materials=[],textures=[],features=new Map(),lamps=new Map(),pickables=[],groups=new Map(),chairs=new Map(),figures=new Map(),laptops=new Map(),labels=new Map(),vectors=new Map();let disposed=false,frame=0,tween=null,selected=null,currentMode='overview',showCodes=false,lastPick=null;
 let interaction=false,motionPaint=false,settleTimer=0,projectionDirty=true;
 const geometryCache=new Map(),staticBatches=new Map();
 const geometry=(key,make)=>{if(!geometryCache.has(key))geometryCache.set(key,make());return geometryCache.get(key);};
 const mat=(color,extra={})=>{const m=new T.MeshStandardMaterial({color,roughness:.75,...extra});materials.push(m);return m;};
 const lampShadeOff=mat('#e5e0d6',{roughness:.78});
 const lampShadeOn=mat('#ffe5a5',{emissive:'#ffbc52',emissiveIntensity:.66,roughness:.78});
 const paper=mat('#e9e8dc'),white=mat('#f6f4e9'),steel=mat('#a8b2ab',{metalness:.5,roughness:.45}),dark=mat('#28332e'),chairMat=mat('#343a3b'),glass=mat('#95b9b1',{transparent:true,opacity:.28,metalness:.1,roughness:.15,depthWrite:false}),wall=mat('#dfdfcf'),wood=mat('#9c8b6c'),gold=mat('#ba9451',{metalness:.35,roughness:.45}),green=mat('#466a48');
 function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(geometry('box:'+w+','+h+','+d,()=>new T.BoxGeometry(w,h,d)),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function rounded(parent,w,h,d,x,y,z,m,r=.025){const o=new T.Mesh(geometry('rounded:'+w+','+h+','+d+','+r,()=>new T.RoundedBoxGeometry(w,h,d,2,Math.min(r,h/2.1,d/2.1,w/2.1))),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function beam(parent,a,b,r,m){const from=new T.Vector3(...a),to=new T.Vector3(...b),delta=to.clone().sub(from),mid=from.clone().add(to).multiplyScalar(.5),o=cylinder(parent,r,delta.length(),mid.x,mid.y,mid.z,m);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;}
 function cylinder(parent,r,h,x,y,z,m){const o=new T.Mesh(geometry('cylinder:'+r+','+h,()=>new T.CylinderGeometry(r,r,h,16)),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 // Build each repeated piece of furniture once per material while keeping the interactive meshes separate.
 function batchFurniture(root,key){
  const pieces=root.children.slice();
  if(!pieces.length)return;
  let batches=staticBatches.get(key);
  if(!batches){
   root.updateMatrixWorld(true);
   const inverse=root.matrixWorld.clone().invert(),materialsToParts=new Map();
   for(const piece of pieces)piece.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(!materialsToParts.has(mesh.material))materialsToParts.set(mesh.material,[]);
    materialsToParts.get(mesh.material).push(mesh);
   });
   batches=[];
   for(const [material,meshes] of materialsToParts){
    const count=meshes.reduce((n,mesh)=>n+(mesh.geometry.index?.count??mesh.geometry.attributes.position.count),0);
    const data={position:new Float32Array(count*3),normal:new Float32Array(count*3),uv:new Float32Array(count*2)};
    let element=0;
    for(const mesh of meshes){
     const copy=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
     copy.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
     for(const [name,array] of Object.entries(data))array.set(copy.attributes[name].array,element*copy.attributes[name].itemSize);
     element+=copy.attributes.position.count;
     copy.dispose();
    }
    const merged=new T.BoxGeometry(),Attribute=merged.getAttribute('position').constructor;
    merged.clearGroups();merged.setIndex(null);
    for(const [name,array] of Object.entries(data))merged.setAttribute(name,new Attribute(array,name==='uv'?2:3));
    batches.push({geometry:merged,material});
   }
   staticBatches.set(key,batches);
  }
  root.remove(...pieces);
  for(const batch of batches){
   const mesh=new T.Mesh(batch.geometry,batch.material);
   mesh.castShadow=!batch.material.transparent;mesh.receiveShadow=true;root.add(mesh);
  }
 }
 function canvasTexture(draw,w=256,h=256){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.push(t);return t;}
 const lampPoolTexture=canvasTexture((ctx,w,h)=>{
  const light=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  light.addColorStop(0,'rgba(255,208,113,.68)');
  light.addColorStop(.48,'rgba(255,194,93,.32)');
  light.addColorStop(1,'rgba(255,194,93,0)');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,w,h);
 },64,64);
 const lampPoolMaterial=new T.MeshBasicMaterial({map:lampPoolTexture,transparent:true,depthWrite:false,toneMapped:false});
 materials.push(lampPoolMaterial);
 const woodTexture=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#97734d';ctx.fillRect(0,0,w,h);for(let x=0;x<w;x++){const v=Math.sin(x*1.7)*9+Math.sin(x*.17)*7;ctx.fillStyle='rgba('+(80+Math.round(v))+',49,22,.16)';ctx.fillRect(x,0,1,h);} },256,256);wood.map=woodTexture;wood.color.set('#ffffff');wood.needsUpdate=true;
 const labelLayer=host.querySelector('.o-labels');
 function feature(kind,mesh,point,title,parkingDetails){
  const interactive=parkingDetails?.interactive!==false;
  const label=document.createElement(interactive?'button':'span');
  if(interactive){
   mesh.userData.feature=kind;pickables.push(mesh);
   label.type='button';
   label.addEventListener('click',()=>onFeature?.(kind));
  }
  label.dataset.oFeature=kind;label.setAttribute('aria-label',title);
  if(parkingDetails){
   label.className='o-parking-card o-parking-label'+(interactive?'':' is-readonly');
   const plate=document.createElement('strong'),status=document.createElement('span');
   plate.textContent=parkingDetails.plate;
   status.textContent=parkingDetails.status;
   label.append(plate);
   if(parkingDetails.status)label.append(status);
   if(parkingDetails.stale){
    const icon=document.createElement('i');
    icon.className='o-parking-stale';
    icon.title='定位待更新';
    icon.setAttribute('aria-hidden','true');
    icon.innerHTML='<svg viewBox="0 0 16 16"><path d="M4 2h8M4 14h8M5 2v2c0 2 3 3 3 4s-3 2-3 4v2M11 2v2c0 2-3 3-3 4s3 2 3 4v2"/></svg>';
    label.append(icon);
   }
   labelLayer.append(label);
  }else{
   label.className='o-world-feature o-feature-quiet';
   label.textContent=title;host.querySelector('.o-labels').append(label);
  }
  features.set(kind,{point:new T.Vector3(...point),label,mesh});
 }
 const floorTex=canvasTexture((ctx,w,h)=>{const image=ctx.createImageData(w,h);let seed=417;for(let y=0;y<h;y++)for(let x=0;x<w;x++){seed=(Math.imul(seed,1664525)+1013904223)|0;const noise=((seed>>>24)-128)*.12,blue=(Math.floor(x/256)+Math.floor(y/256))%2===0,base=blue?[132,151,158]:[183,177,160],seam=x%256<2||y%256<2?-.03:0,i=(y*w+x)*4,fiber=(y%3===0?2:-1);for(let c=0;c<3;c++)image.data[i+c]=base[c]*(1+seam)+noise+fiber;image.data[i+3]=255;}ctx.putImageData(image,0,0);},512,512);floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(8,8);
 const floor=mat('#ffffff',{map:floorTex,bumpMap:floorTex,bumpScale:.012,roughness:1});box(scene,12.2,.16,12.7,0,-.08,0,floor);box(scene,12.5,.12,13,0,-.2,0,mat('#c1cbb9'));
 scene.add(new T.HemisphereLight('#fff9e9','#b8bcb7',2.1));const sun=new T.DirectionalLight('#fff8ed',2.8);sun.position.set(-4,12,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:35});sun.shadow.bias=-.0005;sun.shadow.normalBias=.025;scene.add(sun);
 // Open rear elevation keeps the shared work area visible.
 box(scene,.13,1.05,12.5,-6.05,.525,0,wall);box(scene,.08,.05,12.5,-5.96,1.05,0,steel);
 // Two independent offices confirmed by the user; no invented room occupants.
 const frost=mat('#e3e7df',{transparent:true,opacity:.7,roughness:.96,depthWrite:false});
 const outerRoomWall=new T.Group();scene.add(outerRoomWall);box(outerRoomWall,.12,.65,12.5,6,.325,0,wall);for(const z of [-3.12,3.12]){box(outerRoomWall,.055,1.95,5.7,6,1.68,z,glass);for(const dz of [-2.9,0,2.9])box(outerRoomWall,.13,2.15,.055,6,1.72,z+dz,steel);for(const y of [.68,2.72])box(outerRoomWall,.14,.065,5.86,6,y,z,steel);}
 for(const z of [-3.12,3.12]){box(scene,.06,2.7,6.14,3.3,1.35,z,glass);box(scene,.075,.7,6.1,3.27,1.08,z,frost);box(scene,.08,2.8,.055,3.3,1.4,z-3.08,steel);box(scene,.08,.05,6.17,3.3,2.72,z,steel);const dz=z-.65;for(const edge of [-.48,.48])box(scene,.09,2.45,.035,3.25,1.23,dz+edge,steel);box(scene,.09,.035,.98,3.25,2.45,dz,steel);box(scene,.085,2.4,.9,3.235,1.2,dz,wood);box(scene,.11,.34,.025,3.17,1.05,dz+.28,steel);}
 box(scene,2.7,2.8,.09,4.65,1.4,0,wall);
 // Landmarks visible from Andy's reference photo: calendar, doorway and cabinets.
 const calendarTex=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#f4eddb';ctx.fillRect(0,0,w,h);ctx.fillStyle='#b79b68';ctx.fillRect(0,0,w,40);ctx.fillStyle='#fff';ctx.font='bold 19px sans-serif';ctx.fillText('亞菲得行事曆',16,27);for(let row=0;row<4;row++)for(let col=0;col<7;col++){const x=12+col*34,y=52+row*41;ctx.strokeStyle='#c8bfa7';ctx.strokeRect(x,y,31,37);ctx.fillStyle='#687b83';ctx.font='12px sans-serif';ctx.fillText(String(row*7+col+1),x+5,y+16);}},256,256);feature('calendar',box(scene,.045,1.25,1.75,-5.93,1.72,2.75,mat('#ffffff',{map:calendarTex})),[-5.8,2.4,2.75],'行事曆');

 // Low cabinets on the left, with metal handles and binders.
 for(let i=1;i<5;i++){const z=-4.8+i*2;box(scene,.65,.85,1.65,-5.62,.43,z,paper);box(scene,.73,.06,1.72,-5.62,.9,z,white);for(const dz of [-.4,.4]){box(scene,.03,.7,.74,-5.275,.45,z+dz,white);box(scene,.04,.035,.25,-5.25,.61,z+dz,steel);}if(i%2===0)for(let b=0;b<5;b++)box(scene,.25,.3,.05,-5.6,1.08,z-.5+b*.09,[steel,green,gold][b%3]);}
 // Replace the C01-side cabinet with a full-size office multifunction copier.
 const copier=new T.Group();copier.position.set(-5.48,0,-5.78);copier.rotation.y=0;scene.add(copier);
 const copierBody=rounded(copier,.82,.87,.94,0,.51,0,white,.035);copierBody.userData.feature='printer';pickables.push(copierBody);rounded(copier,.77,.13,.91,0,1.01,0,dark,.02);
 rounded(copier,.79,.065,.88,0,1.10,-.02,white,.015);rounded(copier,.51,.1,.58,-.07,1.18,-.10,white,.02);box(copier,.35,.018,.3,-.07,1.24,-.1,dark);
 for(let i=0;i<3;i++){const y=.23+i*.22;rounded(copier,.76,.2,.028,0,y,.484,paper,.01);rounded(copier,.27,.025,.025,0,y+.045,.507,steel,.007);}
 box(copier,.46,.095,.045,-.08,.89,.479,dark);rounded(copier,.48,.025,.24,-.08,.83,.58,steel,.01);box(copier,.37,.008,.22,-.08,.85,.56,white);
 const control=rounded(copier,.25,.17,.035,.23,1.14,.43,dark,.01);control.rotation.x=-.35;const controlScreen=box(copier,.20,.11,.009,.23,1.15,.455,mat('#8fb8b2',{emissive:'#5b9b94',emissiveIntensity:.3}));controlScreen.rotation.x=-.35;
 for(const x of [-.29,.29])for(const z of [-.34,.34]){const wheel=cylinder(copier,.045,.045,x,.045,z,dark);wheel.rotation.z=Math.PI/2;}
 const shredder=new T.Group();shredder.position.set(-4.72,0,-5.93);scene.add(shredder);
 rounded(shredder,.37,.52,.37,0,.27,0,dark,.029);
 rounded(shredder,.39,.075,.38,0,.565,0,steel,.014);
 box(shredder,.25,.008,.027,0,.606,0,mat('#141a1a'));
 rounded(shredder,.23,.32,.014,0,.24,.19,chairMat,.012);
 box(shredder,.035,.009,.025,.13,.607,.087,gold);
 const sign=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#3d5449';ctx.fillRect(0,0,w,h);ctx.fillStyle='#eee4ce';ctx.textAlign='left';ctx.font='bold 32px sans-serif';ctx.fillText('公布欄',25,43);const notices=[...announcements].sort((a,b)=>Number(b.pinned)-Number(a.pinned)).slice(0,3);for(let i=0;i<3;i++){ctx.fillStyle=['#f6f0d9','#e2e8dc','#f1e4d1'][i];ctx.fillRect(22,65+i*57,w-44,47);ctx.fillStyle='#49584c';ctx.font='18px sans-serif';ctx.fillText((notices[i]?.title||['公司消息','團隊公告','點選查看內部公告'][i]).slice(0,23),35,95+i*57);}},512,256);const signMat=mat('#ffffff',{map:sign});const bulletinWall=new T.Group();bulletinWall.position.set(-5.91,0,.05);bulletinWall.rotation.y=Math.PI/2;scene.add(bulletinWall);feature('announcements',box(bulletinWall,2.6,1.3,.06,0,1.85,0,signMat),[-5.78,2.68,.05],'公布欄');
 // Local Taipei clock: no API calls; repaint only when the displayed minute changes.
 const clockWall=new T.Group();clockWall.position.set(-5.9,0,-2.2);clockWall.rotation.y=Math.PI/2;scene.add(clockWall);const clockFrame=rounded(clockWall,1.3,.52,.09,0,2.13,0,dark,.025);let clockContext,lastClockMinute=null,clockText='';
 const clockTexture=canvasTexture(ctx=>{clockContext=ctx;},512,192);box(clockWall,1.22,.44,.012,0,2.13,.053,mat('#ffffff',{map:clockTexture,emissive:'#7ec7b2',emissiveIntensity:.28}));
 const clockAccessible=document.createElement('time');clockAccessible.dataset.oClock='';clockAccessible.className='o-clock-accessible';clockAccessible.setAttribute('aria-label','台北時間');host.querySelector('.o-labels').append(clockAccessible);
 function updateClock(){if(disposed||document.hidden||!host.isConnected)return;const stamp=Math.floor(Date.now()/60000);if(stamp===lastClockMinute)return;lastClockMinute=stamp;const parts=officeClockParts();clockText=parts.time+' · '+parts.date;clockAccessible.textContent=clockText;clockAccessible.dateTime=new Date().toISOString();const ctx=clockContext;ctx.fillStyle='#12201e';ctx.fillRect(0,0,512,192);ctx.textAlign='center';ctx.fillStyle='#d0f5df';ctx.font='bold 112px monospace';ctx.fillText(parts.time,256,121);ctx.fillStyle='#8fae9f';ctx.font='25px sans-serif';ctx.fillText(parts.date,256,169);clockTexture.needsUpdate=true;request();}
 const tvWall=new T.Group();tvWall.position.set(-5.88,0,-4.4);tvWall.rotation.y=Math.PI/2;scene.add(tvWall);const tv=rounded(tvWall,1.65,1,.09,0,2.05,0,dark),tvTex=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#192c35';ctx.fillRect(0,0,w,h);ctx.fillStyle='#d1bf8e';ctx.font='bold 24px sans-serif';ctx.fillText('HEYCAR',18,37);ctx.fillStyle='#95b5c0';ctx.font='16px sans-serif';ctx.fillText('電視看板',18,72);for(let i=0;i<3;i++){ctx.fillStyle='#36555f';ctx.fillRect(18,89+i*18,w-36,12);}},256,160);box(tvWall,1.52,.88,.015,0,2.05,.06,mat('#ffffff',{map:tvTex,emissive:'#31494a',emissiveIntensity:.25}));feature('board',tv,[-5.74,2.83,-4.4],'看板管理');
 const screenTexture=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#183d47';ctx.fillRect(0,0,w,h);ctx.fillStyle='#2f655e';ctx.fillRect(0,0,w,23);ctx.fillStyle='#c6d4bb';ctx.font='bold 12px sans-serif';ctx.fillText('HEY!CAR',12,16);ctx.fillStyle='#e9eee5';ctx.fillRect(15,38,w-30,h-55);for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#f1f4ed':'#dde6d9';ctx.fillRect(20,45+i*22,w-40,19);ctx.fillStyle='#6b8e7c';ctx.fillRect(26,50+i*22,35,8);}},256,160);
 const panelTexture=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#c2c7bf';ctx.fillRect(0,0,w,h);ctx.fillStyle='#818b84';for(let y=6;y<h;y+=12)for(let x=6;x<w;x+=12){ctx.beginPath();ctx.arc(x,y,1.1,0,Math.PI*2);ctx.fill();}},128,128);panelTexture.wrapS=panelTexture.wrapT=T.RepeatWrapping;panelTexture.repeat.set(3,1);const panelMat=mat('#f0f2ed',{map:panelTexture,metalness:.25,roughness:.7});
 const monitorScreen=mat('#ffffff',{map:screenTexture,emissive:'#2c574d',emissiveIntensity:.23});
 function plant(x,z){const g=new T.Group();g.position.set(x,0,z);scene.add(g);cylinder(g,.2,.38,0,.19,0,mat('#bbb8a4'));for(let i=0;i<8;i++){const leaf=new T.Mesh(new T.SphereGeometry(.16,8,8),green);leaf.scale.set(.55,2.1,.45);leaf.position.set(Math.sin(i*2.4)*.16,.64+Math.sin(i)*.09,Math.cos(i*2.4)*.16);leaf.rotation.z=Math.sin(i)*.5;g.add(leaf);}}
 const keyWall=new T.Group();keyWall.position.set(-5.94,0,5.58);keyWall.rotation.y=Math.PI/2;scene.add(keyWall);
 box(keyWall,1.26,1.6,.13,0,1.28,-.07,wall);
 const keyCase=rounded(keyWall,.74,.61,.16,0,1.54,.06,steel,.032);
 rounded(keyWall,.66,.51,.035,0,1.54,.148,paper,.014);
 cylinder(keyWall,.035,.03,.24,1.53,.19,gold).rotation.x=Math.PI/2;
 for(const [x,y] of [[-.18,1.63],[-.04,1.63],[.10,1.63],[-.18,1.45],[-.04,1.45],[.10,1.45]]){
  const ring=new T.Mesh(new T.TorusGeometry(.021,.006,6,10),gold);ring.position.set(x,y,.177);keyWall.add(ring);
  box(keyWall,.015,.058,.012,x,y-.048,.183,gold);
  box(keyWall,.032,.012,.012,x+.009,y-.068,.183,gold);
 }
 feature('keys',keyCase,[-5.75,1.54,5.58],'公務車鑰匙櫃');
 plant(-5.65,4.87);plant(3.6,-5.6);plant(5.15,-5.7);
 // Canon-style visual proxy; actual label output is configured separately for Xprint.
 const printerCabinet=new T.Group();printerCabinet.position.set(-1.38,0,4.77);printerCabinet.scale.setScalar(.72);scene.add(printerCabinet);rounded(printerCabinet,.68,.86,.7,0,.43,0,paper,.02);for(let i=0;i<3;i++){const y=.15+i*.26;rounded(printerCabinet,.62,.23,.025,0,y,.362,white,.009);rounded(printerCabinet,.25,.028,.035,0,y+.03,.39,mat('#c8bea2'),.01);}cylinder(printerCabinet,.022,.015,.25,.76,.38,steel);const printer=rounded(printerCabinet,.64,.28,.52,0,1.01,0,dark,.035);rounded(printerCabinet,.61,.035,.46,0,1.165,-.015,dark,.015);rounded(printerCabinet,.35,.065,.23,0,1.205,-.04,dark,.018);box(printerCabinet,.43,.035,.015,0,.985,.268,mat('#090d0e'));rounded(printerCabinet,.43,.014,.17,0,.894,.34,dark,.009);box(printerCabinet,.09,.012,.06,-.22,1.188,.13,steel);const led=new T.Mesh(new T.SphereGeometry(.009,10,8),mat('#88e6dc',{emissive:'#5fd8d4',emissiveIntensity:.7}));led.position.set(.25,1.16,.17);printerCabinet.add(led);const canon=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#252e2c';ctx.fillRect(0,0,w,h);ctx.fillStyle='#f1f1e9';ctx.textAlign='center';ctx.font='bold 30px serif';ctx.fillText('Canon',w/2,45);},256,64);box(printerCabinet,.2,.05,.012,0,1.04,.268,mat('#ffffff',{map:canon}));feature('printer',printer,[-1.38,.85,4.77],'標籤列印');
 const tray=new T.Group();tray.position.set(-1.60,.805,4.35);scene.add(tray);
 const trayBase=rounded(tray,.34,.036,.28,0,0,0,dark,.011);
 for(const x of [-.159,.159])box(tray,.022,.073,.26,x,.044,0,dark);
 box(tray,.31,.064,.02,0,.038,-.125,dark);
 rounded(tray,.26,.028,.185,0,.04,-.006,paper,.004);
 box(tray,.20,.009,.06,0,.059,.036,white);
 feature('mailTray',trayBase,[-1.60,.87,4.35],'送件托盤');
 const ceiling=new T.Group();scene.add(ceiling);ceiling.visible=false;
 for(let x=-5.4;x<6;x+=1.2)for(let z=-5.7;z<6.3;z+=1.2){const light=(Math.round((x+5.4)/1.2)%3===0&&Math.round((z+5.7)/1.2)%3===1);box(ceiling,1.18,.035,1.18,x,2.95,z,light?mat('#fffbe6',{emissive:'#fff8d7',emissiveIntensity:.8}):white).castShadow=false;}
 const fuzhong=new T.Group();
 const fuzhongScale=1.32, fuzhongWest=8.4;
 const fuzhongX=x=>fuzhongWest+(x-fuzhongWest)*fuzhongScale;
 fuzhong.scale.set(fuzhongScale,1,fuzhongScale);
 fuzhong.position.x=fuzhongX(0);
 scene.add(fuzhong);
 const oakTexture=canvasTexture((ctx,w,h)=>{
  const shades=['#e3d0b4','#dcc7a8','#ecdcc4','#e7d5b9'];
  for(let plank=0;plank<14;plank++){
   const x=plank*w/14;
   ctx.fillStyle=shades[plank%shades.length];ctx.fillRect(x,0,w/14,h);
   ctx.fillStyle='#6f563b33';ctx.fillRect(x,0,1,h);
   for(let line=0;line<7;line++){
    ctx.fillStyle='#91745820';
    ctx.fillRect(x+3+line*(w/14-5)/7,(plank*74+line*81)%h,1,h*.58);
   }
  }
 },384,384);
 const paleOak=mat('#ffffff',{map:oakTexture,roughness:.83,side:T.DoubleSide});
 const footprint=[[8.4,-2.75],[12.55,-2.75],[13.8,-1.7],[13.8,2.75],[8.4,2.75]];
 const floorShape=new T.BoxGeometry();
 const Attr=floorShape.getAttribute('position').constructor;
 floorShape.setAttribute('position',new Attr(new Float32Array(footprint.flatMap(([x,z])=>[x,-.012,z])),3));
 floorShape.setAttribute('uv',new Attr(new Float32Array(footprint.flatMap(([x,z])=>[(x-8.4)/5.4,(z+2.75)/5.5])),2));
 floorShape.setIndex([0,2,1,0,3,2,0,4,3]);floorShape.clearGroups();floorShape.computeVertexNormals();floorShape.computeBoundingSphere();
 const fuzhongFloor=new T.Mesh(floorShape,paleOak);fuzhongFloor.receiveShadow=true;fuzhong.add(fuzhongFloor);
 for(let i=0;i<footprint.length;i++){
  const [x,z]=footprint[i],[nx,nz]=footprint[(i+1)%footprint.length];
  const edge=box(fuzhong,Math.hypot(nx-x,nz-z),.10,.045,(x+nx)/2,-.05,(z+nz)/2,paper);
  edge.rotation.y=-Math.atan2(nz-z,nx-x);
 }
 const deskOak=mat('#cba777',{roughness:.72}),laptopMetal=mat('#657577',{roughness:.45,metalness:.35});
 box(fuzhong,.28,.48,4.1,8.58,.24,.16,white);
 // Low cabinetry echoes the two runs of glazing, including the angled corner.
 for(const [[x,z],[nx,nz],panes] of [[footprint[0],footprint[1],3],[footprint[1],footprint[2],1]]){
  const g=new T.Group();g.position.set((x+nx)/2,0,(z+nz)/2);g.rotation.y=-Math.atan2(nz-z,nx-x);fuzhong.add(g);
  const length=Math.hypot(nx-x,nz-z);
  box(g,length-.02,.48,.35,0,.24,.16,white);
  box(g,length-.02,.055,.38,0,.51,.16,deskOak);
  box(g,length-.03,1.05,.038,0,1.07,.025,glass);
  for(const y of [.54,1.6])box(g,length,.045,.058,0,y,.025,steel);
  for(let n=0;n<=panes;n++)box(g,.042,1.08,.06,(n/panes-.5)*length,1.075,.025,steel);
  for(let n=1;n<panes*2;n++)box(g,.009,.43,.008,(n/(panes*2)-.5)*length,.24,.339,steel);
 }
 const fuzhongFootprint=footprint.map(([x,z])=>[fuzhongX(x),z*fuzhongScale]);
 const dayuanX=Math.max(...fuzhongFootprint.map(([x])=>x))+5.55;
 let logoContext;
 const logoTexture=canvasTexture((ctx,w,h)=>{logoContext=ctx;ctx.fillStyle='#f9f5ed';ctx.fillRect(0,0,w,h);},512,213);
 const logoImage=new Image();
 logoImage.addEventListener('load',()=>{
  if(disposed)return;
  const scale=Math.min(424/logoImage.naturalWidth,157/logoImage.naturalHeight);
  const w=logoImage.naturalWidth*scale,h=logoImage.naturalHeight*scale;
  logoContext.drawImage(logoImage,(512-w)/2,(213-h)/2,w,h);
  logoTexture.needsUpdate=true;
  request(false);
 },{once:true});
 logoImage.src=new URL('./heycar-wordmark.svg',import.meta.url).href;
 const receptionLogo=mat('#ffffff',{map:logoTexture,emissive:'#453e30',emissiveIntensity:.22,roughness:.76});
 const dayuan=createDayuanLounge({T,scene,box,rounded,cylinder,mat,receptionLogo,centerX:dayuanX});
 const accessories=createDeskAccessories({T,mat,box,rounded,cylinder,beam,pickables,request});
 const clothes=[mat('#426357'),mat('#405775'),mat('#766259'),mat('#636484')];
 const figureSkin=mat('#c6a58d'),figurePants=mat('#363e49'),headShape=new T.SphereGeometry(.128,16,12);
 for(const seat of seats){const g=new T.Group();scene.add(g);groups.set(seat.id,g);g.userData.seatId=seat.id;
  const fuzhongSeat=seat.zone==='F';
  const dayuanSeat=seat.zone==='G';
  const laptopSeat=fuzhongSeat||dayuanSeat;
  if(fuzhongSeat)fuzhong.add(g);
  if(dayuanSeat)dayuan.reception.add(g);
  const executive=seat.zone==='E';if(!dayuanSeat){rounded(g,executive?2.1:1.62,.055,executive?1.1:.9,0,.76,0,executive?wood:fuzhongSeat?deskOak:white,.018);if(executive)for(const x of [-.8,.8])rounded(g,.4,.69,.85,x,.35,0,wood);for(const x of [-.7,.7])box(g,.055,.72,.055,x,.37,.24,steel);if(!laptopSeat)box(g,1.48,.44,.025,0,.44,-.31,paper);}
  if(!executive&&!laptopSeat){box(g,.03,.46,.9,-.825,.99,0,steel);box(g,.035,.3,.87,-.825,1.04,0,paper);box(g,1.63,.035,.035,0,1.235,-.475,steel);box(g,1.62,.25,.035,0,.89,-.475,panelMat);box(g,1.62,.19,.035,0,1.11,-.475,glass);
  // Fine horizontal strips make the aluminum/glass partition recognizable.
  for(let j=0;j<8;j++)box(g,1.58,.012,.04,0,1.035+j*.025,-.47,steel);}
  batchFurniture(g,executive?'executive-table':dayuanSeat?'reception-table':fuzhongSeat?'fuzhong-table':'desk-table');
  const equipment={};
  const fixture=kind=>{const part=new T.Group();g.add(part);equipment[kind]=part;return part;};
  if(laptopSeat){
   const laptop=fixture('laptop');laptops.set(seat.id,laptop);laptop.visible=false;
   const keyboard=rounded(laptop,.34,.018,.23,0,.804,.03,laptopMetal,.008);
   keyboard.userData={deskAction:'computer',seatId:seat.id};pickables.push(keyboard);
   box(laptop,.285,.005,.132,0,.815,.014,dark);
   box(laptop,.106,.005,.044,0,.815,.116,paper);
   const display=new T.Group();display.position.set(0,.817,-.083);display.rotation.x=-.20;laptop.add(display);
   rounded(display,.34,.237,.018,0,.116,0,dark,.008);
   box(display,.30,.194,.006,0,.116,.013,monitorScreen);
  }else{
  const monitor=fixture('monitor');
  const computer=rounded(monitor,.59,.37,.045,0,1.08,-.13,dark);computer.userData={deskAction:'computer',seatId:seat.id};pickables.push(computer);box(monitor,.55,.325,.008,0,1.08,-.103,monitorScreen);box(monitor,.045,.17,.045,0,.87,-.15,steel);box(monitor,.22,.02,.15,0,.8,-.12,dark);
  box(fixture('keyboard'),.4,.018,.13,-.04,.8,.17,dark);box(fixture('mouse'),.06,.025,.09,.33,.8,.18,dark);const notebook=box(fixture('notes'),.18,.018,.24,-.43,.8,.08,paper);notebook.userData={deskAction:'notes',seatId:seat.id};pickables.push(notebook);cylinder(fixture('mug'),.038,.1,.38,.85,-.12,gold);
  const files=fixture('files');
  for(let b=0;b<3;b++){const folder=box(files,.05,.27,.23,.488+b*.058,.94,-.23,[green,gold,steel][b]);folder.userData={deskAction:'files',seatId:seat.id};pickables.push(folder);}
  const telephone=fixture('phone');
  const phone=box(telephone,.17,.035,.19,-.62,.8,-.12,dark);box(telephone,.035,.025,.19,-.68,.83,-.12,dark);for(let row=0;row<3;row++)for(let col=0;col<3;col++)box(telephone,.018,.005,.018,-.64+col*.023,.823,-.17+row*.03,steel);phone.userData={deskAction:'phone',seatId:seat.id};pickables.push(phone);const phoneHit=box(telephone,.19,.08,.20,-.62,.85,-.12,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));phoneHit.userData={deskAction:'phone',seatId:seat.id};pickables.push(phoneHit);materials.push(phoneHit.material);
  const lamp=fixture('lamp');
  const lampX=.61,lampZ=.10;
  cylinder(lamp,.095,.027,lampX,.804,lampZ,dark);
  cylinder(lamp,.017,.29,lampX,.958,lampZ,steel);
  const on=lampIsOn(seat.id);
  const shade=new T.Mesh(new T.CylinderGeometry(.115,.155,.17,24),on?lampShadeOn:lampShadeOff);
  shade.position.set(lampX,1.167,lampZ);
  shade.castShadow=true;
  shade.userData={deskAction:'lamp',seatId:seat.id};
  lamp.add(shade);
  pickables.push(shade);
  const pool=new T.Mesh(new T.BoxGeometry(.38,.001,.34),lampPoolMaterial);
  pool.position.set(lampX-.055,.79,lampZ);
  lamp.add(pool);
  pool.visible=on;
  lamps.set(seat.id,{shade,pool,on});
  }
  accessories.register(g,seat,equipment);
  const chair=new T.Group();chair.position.z=executive?.95:.76;chair.userData.seatId=seat.id;chairs.set(seat.id,chair);g.add(chair);cylinder(chair,.055,.42,0,.25,0,steel);rounded(chair,executive?.6:.5,.1,executive?.54:.47,0,.49,0,chairMat,.035);rounded(chair,executive?.6:.48,executive?.72:.46,.08,0,executive?.9:.76,.25,chairMat,.035);for(const x of [-.29,.29]){beam(chair,[x,.5,.1],[x,.7,.1],.018,steel);rounded(chair,.045,.035,.3,x,.72,.04,dark,.012);}for(let i=0;i<5;i++){const leg=box(chair,.035,.035,.3,0,.07,.13,steel);leg.rotation.y=i*Math.PI*2/5;leg.position.set(Math.sin(i*Math.PI*2/5)*.14,.07,Math.cos(i*Math.PI*2/5)*.14);}
  for(let i=0;i<5;i++){const angle=i*Math.PI*2/5,caster=new T.Group();caster.position.set(Math.sin(angle)*.285,.04,Math.cos(angle)*.285);caster.rotation.y=angle;chair.add(caster);box(caster,.018,.055,.03,0,.025,0,steel);for(const x of [-.02,.02]){const wheel=cylinder(caster,.035,.021,x,0,0,dark);wheel.rotation.z=Math.PI/2;}}
  batchFurniture(chair,executive?'executive-chair':'desk-chair');
  const figure=new T.Group(),outfit=clothes[(seat.id.charCodeAt(0)+Number(seat.id.slice(1)))%clothes.length];
  figures.set(seat.id,figure);chair.add(figure);figure.visible=false;figure.isGroupFigure=true;
  const torso=rounded(figure,.32,.32,.19,0,.73,0,outfit,.055);
  const head=new T.Mesh(headShape,figureSkin);head.position.set(0,.99,-.022);figure.add(head);head.castShadow=true;
  for(const part of [torso,head]){part.userData.personSeat=seat.id;pickables.push(part);}
  for(const x of [-.093,.093]){
   rounded(figure,.135,.115,.32,x,.6,-.15,figurePants,.043);
   rounded(figure,.11,.32,.105,x,.43,-.323,figurePants,.033);
   rounded(figure,.13,.07,.2,x,.245,-.373,dark,.028);
   rounded(figure,.072,.2,.085,x*1.86,.715,-.063,outfit,.035);
   rounded(figure,.072,.07,.17,x*1.86,.639,-.139,figureSkin,.03);
  }
  const hit=box(g,1.58,.04,.86,0,.78,0,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));materials.push(hit.material);hit.userData.seatId=seat.id;pickables.push(hit);const chairHit=box(chair,executive?.6:.5,.6,.5,0,.7,.06,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));materials.push(chairHit.material);chairHit.userData.seatId=seat.id;pickables.push(chairHit);
  const label=document.createElement('button');label.type='button';label.className='o-seat-label';label.dataset.oAvatarSeat=seat.id;label.addEventListener('click',()=>seats.find(s=>s.id===seat.id)?.person_id?onPerson?.(seat.id):onSeat(seat.id));host.querySelector('.o-labels').append(label);labels.set(seat.id,label);vectors.set(seat.id,new T.Vector3());
 }
 function removeFeature(key){const item=features.get(key);if(item){item.label.remove();features.delete(key);}for(let i=pickables.length-1;i>=0;i--)if(pickables[i].userData.feature===key)pickables.splice(i,1);}
 const officeObjects=scene.children.filter(o=>!o.isLight&&o!==dayuan.group);
 const sightBlockers=[];
 for(const object of [...officeObjects,dayuan.group]) object.traverse(mesh=>{
  if(mesh.isMesh && !mesh.material.transparent && !mesh.parent?.isGroupFigure) sightBlockers.push(mesh);
 });
 const sightRay=new T.Raycaster(), sightDirection=new T.Vector3();
 function objectVisible(object){
  for(let parent=object;parent;parent=parent.parent) if(!parent.visible)return false;
  return true;
 }
 function seatIsClear(point){
  sightDirection.subVectors(point,camera.position);
  sightRay.far=sightDirection.length()-.035;
  sightRay.set(camera.position,sightDirection.normalize());
  return !sightRay.intersectObjects(sightBlockers,false).some(hit=>objectVisible(hit.object));
 }
 const vehicleReflections=canvasTexture((ctx,w,h)=>{
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#eef3fa');sky.addColorStop(.42,'#bbc8d8');
  sky.addColorStop(.56,'#475362');sky.addColorStop(1,'#29313a');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const panel=ctx.createRadialGradient(w*.31,h*.24,4,w*.31,h*.24,w*.27);
  panel.addColorStop(0,'rgba(255,252,238,.98)');panel.addColorStop(1,'rgba(255,252,238,0)');
  ctx.fillStyle=panel;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(247,252,255,.65)';ctx.fillRect(w*.61,h*.19,w*.28,h*.088);
 },256,128);
 vehicleReflections.mapping=T.EquirectangularReflectionMapping;
 let vehicleDetail=true;
 const parkingLot=createParking(scene,{vehicles:parking,feature,removeFeature,request,host,vehicleReflections});
 const dayuanParking=createParking(scene,{feature,removeFeature,request,site:'dayuan',origin:dayuanX+18.3,host,vehicleReflections});
 dayuan.group.visible=false;dayuanParking.setVisible(false);

 const highway=showHighway?createOfficeHighway({T,scene,box,rounded,cylinder,mat,labelLayer,request:()=>request(false),left:parkingWestEdge,right:dayuanX+12.55}):null;
 const halo=new T.Mesh(new T.RingGeometry(.33,.37,48),new T.MeshBasicMaterial({color:'#bc9757',side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));halo.rotation.x=-Math.PI/2;halo.visible=false;scene.add(halo);materials.push(halo.material);
 function update(values,directory=people){seats=values;people=directory;for(const s of seats){const g=groups.get(s.id);g.position.set(s.x,0,s.z);g.rotation.y=s.angle*Math.PI/180;const l=labels.get(s.id),person=people.find(p=>p.id===s.person_id);figures.get(s.id).visible=!!person;const laptop=laptops.get(s.id);if(laptop)laptop.visible=!!person;if(!l._avatarReady||l._person!==person){l._avatarReady=true;l._person=person;l.replaceChildren();const placeholder=document.createElement('span');placeholder.className='o-avatar-fallback';placeholder.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="11" r="5"/><path d="M6 29v-4a10 10 0 0 1 20 0v4"/></svg>';l.append(placeholder);if(person?.avatar_url){const img=document.createElement('img');img.src=person.avatar_url;img.alt=person.name+'的頭像';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove(),{once:true});l.append(img);}const badge=document.createElement('small');badge.textContent=person?.name||'空位';l.append(badge);}l.title=s.code+' · '+(s.name||'空位');l.setAttribute('aria-label',l.title);l.classList.toggle('is-occupied',!!s.person_id);l.classList.toggle('is-selected',selected===s.id);}select(selected,false);shadowsChanged();}
 function toggleLamp(id){
  const lamp=lamps.get(id);
  if(!lamp)return;
  lamp.on=!lamp.on;
  lamp.shade.material=lamp.on?lampShadeOn:lampShadeOff;
  lamp.pool.visible=lamp.on;
  onLampChange?.(id,lamp.on);
  request();
 }
 function select(id,paint=true){selected=id;const s=seats.find(s=>s.id===id);halo.visible=!!s;if(s){const p=groups.get(s.id).localToWorld(new T.Vector3(0,.02,s.zone==='E'?.95:.76));halo.position.copy(p);}for(const [key,l]of labels)l.classList.toggle('is-selected',key===id);if(paint)request();}
 function targetView(mode,id,immediate=false){
  renderer.shadowMap.needsUpdate=true;
  const seat=seats.find(item=>item.id===id);currentMode=mode;host.dataset.oSceneMode=mode;
  camera.fov=mode==='seat'?52:42;
  camera.near=mode==='seat'?.05:.72;
  camera.updateProjectionMatrix();
  controls.minPolarAngle=mode==='plan'?.015:mode==='seat'?.25:.14;
  controls.minDistance=mode==='seat'?.6:5;
  controls.maxDistance=mode==='overview'?235:120;
  const aspect=Math.max(.25,host.clientWidth/(host.clientHeight||1));
  let pos,target;
  if(mode==='seat'&&seat){
   const group=groups.get(seat.id);
   pos=group.localToWorld(new T.Vector3(0,1.48,1.1));target=group.localToWorld(new T.Vector3(0,1,-2));
  }else if(mode==='parking'){
   const depth=12.8;
   const stacked=parkingLot.info().some(row=>row.level===2);
   target=new T.Vector3(-12.2,stacked?1.28:.3,0);
   const distance=Math.max(depth*1.35,depth/(.68*aspect));
   pos=stacked?new T.Vector3(-12.2+distance*.88,distance*.54,distance*.40):new T.Vector3(-12.2+distance*.5,distance,aspect<.85?distance*.46:distance*.23);
  }else if(mode==='huaxin'){
   target=new T.Vector3(0,.3,0);pos=new T.Vector3(2,Math.max(20,19/aspect),9);
  }else if(mode==='dayuan'){
   const depth=12.8;
   const distance=Math.max(25,depth*1.35,24/aspect,depth/(.85*aspect));
   const stacked=dayuanParking.info().some(row=>row.level===2);
   target=new T.Vector3(dayuanX+5,stacked?1.04:.25,0);
   pos=stacked?new T.Vector3(dayuanX+5+distance*.40,distance*.76,distance*.39):new T.Vector3(dayuanX+5+distance*.12,distance,distance*.20);
  }else if(mode==='fuzhong'){
   target=new T.Vector3(fuzhongX(11),.3,0);pos=new T.Vector3(fuzhongX(11),Math.max(11,10.5/aspect),4);
  }else if(mode==='plan'){
   const center=(dayuanX+4.4-6.2)/2;
   target=new T.Vector3(center,.3,0);pos=new T.Vector3(center,Math.max(26,44/aspect),.08);
  }else{
   const east=dayuanX+12.55,west=parkingWestEdge,mid=(east+west)/2;
   const distance=Math.max(35,(east-west)*1.08/(2*Math.tan(Math.PI*42/360)*aspect));
   target=new T.Vector3(mid,.30,highway?-1.5:0);pos=new T.Vector3(mid+1.4,distance,distance*.61);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(immediate||reduced){tween=null;camera.position.copy(pos);controls.target.copy(target);controls.update();}
  else tween={from:camera.position.clone(),targetFrom:controls.target.clone(),to:pos,target,start:performance.now(),duration:440};
  request();
 }
 function positionFeatures(w,h){
  for(const [kind,item]of features){
   if(kind.startsWith('parking:')){
    const projected=item.point.clone().project(camera);
    item.label.hidden=!objectVisible(item.mesh)||Math.abs(projected.z)>=1||Math.abs(projected.x)>=1||Math.abs(projected.y)>=1;
    if(!item.label.hidden){
     item.label.style.left=((projected.x*.5+.5)*w)+'px';
     item.label.style.top=((-projected.y*.5+.5)*h)+'px';
    }
    continue;
   }
   // These controls are keyboard shortcuts rather than labels projected onto models.
   item.label.hidden=['parking','fuzhong','dayuan'].includes(currentMode);
  }
 }
 function paint(){
  frame=0;if(disposed||document.hidden||!host.isConnected)return;
  if(tween){let p=Math.min(1,(performance.now()-tween.start)/Math.max(tween.duration,1));p=1-Math.pow(1-p,3);camera.position.lerpVectors(tween.from,tween.to,p);controls.target.lerpVectors(tween.targetFrom,tween.target,p);controls.update();if(p>=1)tween=null;}
  const animatingDesk=accessories.animate(performance.now());
  const moving=interaction||!!tween;
  if(moving!==motionPaint){
   motionPaint=moving;
   renderer.setPixelRatio(moving?1:restingRatio);
   host.toggleAttribute('data-o-moving',moving);
   if(!moving){renderer.shadowMap.needsUpdate=true;projectionDirty=true;}
  }
  const isParking=currentMode==='parking',isDayuan=currentMode==='dayuan';
  for(const object of officeObjects){
   object.visible=!isParking&&!isDayuan&&(currentMode!=='fuzhong'||object===fuzhong)&&(currentMode!=='huaxin'||object!==fuzhong);
  }
  parkingLot.setVisible(isParking||currentMode==='overview');
  const atDayuanDesk=currentMode==='seat'&&seats.find(seat=>seat.id===selected)?.zone==='G';
  dayuan.group.visible=isDayuan||atDayuanDesk||currentMode==='overview'||currentMode==='plan';
  dayuanParking.setVisible(isDayuan||currentMode==='overview');
  halo.visible=!!selected&&objectVisible(groups.get(selected));
  const w=host.clientWidth,h=host.clientHeight;
  camera.position.y=Math.max(.25,camera.position.y);camera.updateMatrixWorld();
  parkingLot.detailView(camera,vehicleDetail&&!moving);
  dayuanParking.detailView(camera,vehicleDetail&&!moving);
  highway?.paint(camera,currentMode,w,h);ceiling.visible=currentMode==='seat'&&camera.position.y<2.5&&Math.abs(camera.position.x)<6&&Math.abs(camera.position.z)<6.3;renderer.render(scene,camera);
  if(projectionDirty){
   positionFeatures(w,h);
   if(!moving)projectSeats(w,h);
  }
  projectionDirty=moving;
  if(tween||animatingDesk)request();
 }
 function projectSeats(w,h){
  const occupied=[];
  const showNames=currentMode!=='seat'&&controls.getPolarAngle()<Math.PI/6;
  const nameBounds=[];
  for(const seat of seats){
   const anchor=vectors.get(seat.id).set(0,seat.person_id?1.04:.76,(seat.zone==='E'?.95:.76)-(seat.person_id?.022:0));
   groups.get(seat.id).localToWorld(anchor);
   const label=labels.get(seat.id),name=label.querySelector('small');
   const point=anchor.clone().project(camera);
   const inFrame=point.z<1&&point.z>-1&&Math.abs(point.x)<1&&Math.abs(point.y)<1;
   const visible=objectVisible(groups.get(seat.id))&&!(currentMode==='seat'&&seat.id===selected)
    &&(showCodes||seat.person_id||seat.id===selected)&&inFrame&&seatIsClear(anchor);
   label.style.display=visible?'':'none';
   name.hidden=true;
   if(!visible)continue;
   const x=(point.x*.5+.5)*w,y=(-point.y*.5+.5)*h;
   label.style.left=x+'px';
   label.style.top=y+'px';
   occupied.push({left:x-17,right:x+17,top:y-17,bottom:y+17});
   if(showNames&&seat.person_id){
    const half=Math.max(22,Math.min(140,seat.name.length*12+10)/2);
    nameBounds.push({name,left:x-half,right:x+half,top:y+17,bottom:y+36});
   }
  }
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  for(const bounds of nameBounds){
   if(bounds.left<0||bounds.right>w||bounds.bottom>h||occupied.some(rect=>overlaps(rect,bounds)))continue;
   bounds.name.hidden=false;
   occupied.push(bounds);
  }
 }
 function request(updateProjection=true){
  projectionDirty ||= updateProjection;
  if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(paint);
 }
 function shadowsChanged(){renderer.shadowMap.needsUpdate=true;request();}
 function resize(){if(disposed||!host.clientWidth||!host.clientHeight)return;renderer.setSize(host.clientWidth,host.clientHeight,false);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();request();}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);controls.addEventListener('change',()=>{controls.target.y=Math.max(.25,Math.min(2,controls.target.y));camera.position.y=Math.max(.35,camera.position.y);request();});controls.addEventListener('start',()=>{clearTimeout(settleTimer);tween=null;interaction=true;request();});
 controls.addEventListener('end',()=>{clearTimeout(settleTimer);settleTimer=setTimeout(()=>{interaction=false;request();},110);});
 const abort=new AbortController(),canvas=renderer.domElement,pointers=new Set();
 const listener={signal:abort.signal};
 let tap=null;
 canvas.addEventListener('pointerdown',event=>{
  pointers.add(event.pointerId);
  tap=event.button===0&&pointers.size===1?{id:event.pointerId,x:event.clientX,y:event.clientY}:null;
 },listener);
 const exceedsTapDistance=event=>tap&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)>5;
 canvas.addEventListener('pointermove',event=>{
  if(tap?.id===event.pointerId&&exceedsTapDistance(event))tap=null;
 },listener);
 function cancelPointer(event){
  pointers.delete(event.pointerId);
  if(tap?.id===event.pointerId)tap=null;
 }
 canvas.addEventListener('pointercancel',cancelPointer,listener);
 canvas.addEventListener('lostpointercapture',cancelPointer,listener);
 canvas.addEventListener('pointerup',event=>{
  const isTap=pointers.size===1&&tap?.id===event.pointerId&&!exceedsTapDistance(event);
  cancelPointer(event);
  if(!isTap)return;
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1),camera);
  const hit=ray.intersectObjects(pickables.filter(objectVisible))[0];
  if(!hit)return;
  const data=hit.object.userData;
  lastPick={...data};
  if(data.feature)onFeature?.(data.feature);
  else if(data.personSeat)onPerson?.(data.personSeat);
  else if(data.deskAction==='lamp')toggleLamp(data.seatId);
  else if(data.deskAction)onDesk?.(data.deskAction,data.seatId);
  else onSeat(data.seatId);
 },listener);
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  onError?.('3D 顯示暫時中斷，請重新開啟預覽。');
 },listener);
 update(seats);resize();targetView('overview',undefined,true);updateClock();const clockTimer=setInterval(updateClock,1000);document.addEventListener('visibilitychange',()=>{updateClock();request();},{signal:abort.signal});onReady?.();
 function updateStatus(statuses){
  for(const seat of seats)labels.get(seat.id).dataset.availability=statuses[seat.person_id]||'';
 }
 function setPrinterStatus(status){
  const color={online:'#49bf86',offline:'#eea557',unavailable:'#a8b2ab'}[status]||'#a8b2ab';
  led.material.color.set(color);led.material.emissive.set(color);request();
 }
 setPrinterStatus('unavailable');
 return {setVehicleDetail:value=>{vehicleDetail=value;request();},updateHighway:rows=>highway?.update(rows),updateStatus,setPrinterStatus,updateDesk:(rows,day)=>{accessories.update(seats,rows,day);shadowsChanged();},toggleDrawer:accessories.toggleDrawer,feedFish:accessories.feed,updateParking:(values,north=[])=>{parkingLot.update(values);dayuanParking.update(north);},toggleLamp,lighting:mode=>{sun.color.set(mode==='warm'?'#ffd4a1':mode==='evening'?'#b2c5ee':'#fff3d0');sun.intensity=mode==='evening'?1.6:3.6;renderer.toneMappingExposure=mode==='evening'?.95:1.2;shadowsChanged();},update,select,labels:show=>{showCodes=show;request();},view:targetView,zoom:factor=>{camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();request();},dispose(){disposed=true;accessories.dispose();parkingLot.dispose();dayuanParking.dispose();highway?.dispose();clearInterval(clockTimer);clearTimeout(settleTimer);cancelAnimationFrame(frame);abort.abort();resizeObserver.disconnect();controls.dispose();const geo=new Set(geometryCache.values());scene.traverse(o=>{if(o.geometry)geo.add(o.geometry);});for(const g of geo)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();for(const l of labels.values())l.remove();for(const f of features.values())f.label.remove();clockAccessible.remove();},info:()=>({mode:currentMode,vehicleDetail:parkingLot.detailCount()+dayuanParking.detailCount(),highway:highway?.count()||0,highwayBounds:highway?.bounds(),desks:accessories.info(),position:camera.position.toArray(),target:controls.target.toArray(),seats:groups.size,laptops:[...laptops].filter(([,laptop])=>laptop.visible).map(([id])=>id),fuzhongFootprint,figures:[...figures].filter(([,figure])=>figure.visible).map(([id])=>id),parking:parkingLot.info(),dayuan:{...dayuan.info,visible:dayuan.group.visible,parking:dayuanParking.info()},exteriorWindows:2,removedRearWall:true,clock:{text:clockText,position:clockFrame.getWorldPosition(new T.Vector3()).toArray()},copier:{position:copier.position.toArray(),replacedCabinet:'C01'},chairs:[...chairs].map(([id,chair])=>({id,position:chair.getWorldPosition(new T.Vector3()).toArray()})),ceiling:ceiling.visible,animating:!!tween,lastPick,deskTargets:pickables.filter(o=>o.userData.deskAction).map(o=>{const p=o.getWorldPosition(new T.Vector3()).project(camera);return {id:o.userData.seatId,action:o.userData.deskAction,x:(p.x*.5+.5)*host.clientWidth,y:(-p.y*.5+.5)*host.clientHeight};}),lamps:[...lamps].map(([id,l])=>({id,on:l.on,litShade:l.shade.material.emissiveIntensity>0&&l.shade.material.emissive.getHex()!==0,litDesk:l.pool.visible}))})};
}
