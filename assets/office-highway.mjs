export function createOfficeHighway({T,scene,box,rounded,cylinder,mat,labelLayer,request}) {
 const root=new T.Group();
 const left=-13.5,width=31;
 root.position.set(left,1.9,-9.15);
 scene.add(root);
 const asphalt=mat('#343c41',{roughness:.92}),concrete=mat('#8f989a'),white=mat('#eeeada'),yellow=mat('#e4ac48');
 const rubber=mat('#161e22'),glass=mat('#293f50',{metalness:.45,roughness:.2});
 const paints=['#bb5146','#d3d7d8','#355b75','#988058'].map(color=>mat(color,{metalness:.35,roughness:.29}));
 box(root,width,.25,3.25,width/2,0,0,concrete);
 box(root,width,.095,3.12,width/2,.15,0,asphalt);
 for(const z of [-1.59,1.59]){
  box(root,width,.24,.11,width/2,.31,z,concrete);
  box(root,width,.025,.035,width/2,.21,z*.9,white);
 }
 for(let x=.8;x<width;x+=1.85)box(root,.92,.015,.047,x,.205,0,yellow);
 for(const x of [2.3,9,15.5,22,28.8]){
  for(const z of [-1,1])box(root,.32,1.78,.35,x,-1,z,concrete);
  box(root,.45,.22,2.75,x,-.25,0,concrete);
 }
 const template=new T.Group();
 const body=rounded(template,1.25,.28,.57,0,.27,0,paints[0],.075);
 rounded(template,.68,.22,.48,-.055,.46,0,glass,.082);
 for(const x of [-.36,.36])for(const z of [-.3,.3]){
  cylinder(template,.115,.075,x,.14,z,rubber).rotation.x=Math.PI/2;
 }
 for(const z of [-.2,.2])box(template,.025,.067,.085,.63,.28,z,white);
 const rows=[];
 const anchor=new T.Vector3();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let shown=true;
 function clear(){
  for(const row of rows){row.car.removeFromParent();row.label.remove();}
  rows.length=0;
 }
 function update(drivers){
  clear();
  drivers.forEach(({name},index)=>{
   const car=template.clone(true);
   car.children[template.children.indexOf(body)].material=paints[index%paints.length];
   const lane=index%2,heading=lane===0?1:-1;
   car.rotation.y=lane===0?0:Math.PI;
   car.position.set(width*(index+.5)/drivers.length,.21,lane===0?.73:-.73);
   root.add(car);
   const label=document.createElement('span');
   label.className='o-road-driver';
   label.textContent=name;
   labelLayer.append(label);
   rows.push({car,label,heading,start:car.position.x});
  });
  projectVisibility(false);
  request();
 }
 function projectVisibility(visible){for(const row of rows)row.label.hidden=!visible;}
 function paint(camera,mode,w,h){
  shown=mode==='overview'||mode==='huaxin'||mode==='plan';
  root.visible=shown;
  if(!shown){projectVisibility(false);return;}
  const t=reduced.matches?0:performance.now()/1000;
  for(const {car,label,heading,start} of rows){
   const span=width-1.4;
   car.position.x=.7+((start+t*.46*heading)%span+span)%span;
   anchor.set(car.position.x,car.position.y+.7,car.position.z).add(root.position).project(camera);
   label.hidden=Math.abs(anchor.x)>=1||Math.abs(anchor.y)>=1||Math.abs(anchor.z)>=1;
   if(!label.hidden){label.style.left=((anchor.x*.5+.5)*w)+'px';label.style.top=((-anchor.y*.5+.5)*h)+'px';}
  }
 }
 const timer=setInterval(()=>{if(shown&&rows.length&&!document.hidden&&!reduced.matches)request();},150);
 return {update,paint,count:()=>rows.length,dispose(){
  clearInterval(timer);
  clear();
  template.traverse(mesh=>mesh.geometry?.dispose());
 }};
}
