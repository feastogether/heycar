const profiles={
 staria:{profile:{cabin:[-.478,-.405,.198,.416],belt:.96,glass:.962},shoulderRadius:.21,paintRoughness:.19,reflection:1.02},
 'compact-suv':{profile:{cabin:[-.436,-.312,.122,.289],belt:.98,glass:.877,roofGlass:true},shoulderRadius:.23,paintRoughness:.20,reflection:1.04},
 vito:{profile:{cabin:[-.466,-.413,.167,.339],belt:1.01,glass:.929},shoulderRadius:.20,paintRoughness:.19,reflection:1},
 granvia:{profile:{cabin:[-.475,-.437,.168,.356],belt:1.04,glass:.929},shoulderRadius:.16,paintRoughness:.21,reflection:1},
};

export function hasDetailedVehicle(id){
 return Object.hasOwn(profiles,id);
}

export function detailedVehicle(id){
 if(!hasDetailedVehicle(id))return null;
 return {...profiles[id],drawFront:options=>drawFront(id,options)};
}

function drawFront(id,{group,block,material,surface,paint,trim,chrome,head,tail,glass,width,belt,end}){
 const grille=material('#171c20',{roughness:.72});
 const screen=material('#3b4449',{metalness:.32,roughness:.53});
 const signature=material('#d8ebff',{emissive:'#afd3f6',emissiveIntensity:.50,roughness:.25});
 const chin=end+.031;
 const front=(w,h,x,y,finish,r=.014,depth=.033)=>block(group,w,h,depth,x,y,chin,finish,r);
 function panel(points,finish,depth=0){
  const vertices=points.map(([x,y])=>[x,y,chin+depth]);
  const indices=[];
  for(let i=1;i<vertices.length-1;i++)indices.push(0,i,i+1);
  surface(vertices,indices,finish);
 }
 function mirroredPanel(path,finish,depth){
  panel(path,finish,depth);
  panel([...path].reverse().map(([x,y])=>[-x,y]),finish,depth);
 }
 function badge(y){
  const oval=front(.125,.071,0,y,chrome,.035);
  oval.position.z+=.026;
  front(.055,.025,0,y,trim,.008).position.z+=.047;
 }
 function slats({count,w,gap,from,finish}){
  for(let i=0;i<count;i++)front(w-i*.025,.013,0,from-i*gap,finish,.003).position.z+=.027;
 }
 function perforations(w,h,centerY,rows,cols,finish,sideOffset=0){
  const points=[],faces=[];
  const dx=w/cols,dy=h/rows,sizeX=dx*.29,sizeY=dy*.26;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const x=sideOffset+(col+.50-cols/2)*dx,y=centerY+(row+.50-rows/2)*dy;
   const i=points.length;
   for(const [px,py] of [[-sizeX,-sizeY],[sizeX,-sizeY],[sizeX,sizeY],[-sizeX,sizeY]])points.push([x+px,y+py,chin+.038]);
   faces.push(i,i+1,i+2,i,i+2,i+3);
  }
  surface(points,faces,finish);
 }
 if(id==='staria'){
  front(width*.84,.32,0,belt-.35,grille,.06);
  front(width*.90,.041,0,belt-.15,glass,.019).position.z+=.012;
  front(width*.85,.021,0,belt-.149,signature,.010).position.z+=.034;
  perforations(width*.65,.22,belt-.35,4,15,screen);
  for(const side of [-1,1]){
   front(.20,.26,side*width*.335,belt-.34,grille,.037).position.z+=.017;
   perforations(.156,.19,belt-.33,3,2,head,side*width*.335);
   const rearLamp=block(group,.153,.46,.027,side*width*.34,belt+.02,-end-.03,grille,.025);
   rearLamp.rotation.z=-side*.087;
   for(let i=0;i<6;i++)block(group,.086,.034,.022,side*width*.34,belt-.15+i*.058,-end-.049,tail,.005);
  }
  badge(belt-.23);
 }else if(id==='compact-suv'){
  const w=width*.37,y=belt-.35;
  panel([[-w*.86,y-.13],[w*.86,y-.13],[w,y+.035],[w*.80,y+.13],[-w*.80,y+.13],[-w,y+.035]],chrome);
  panel([[-w*.82,y-.106],[w*.82,y-.106],[w*.94,y+.030],[w*.76,y+.105],[-w*.76,y+.105],[-w*.94,y+.030]],grille,.012);
  perforations(w*1.46,.13,y,4,14,screen);
  const side=width*.29;
  mirroredPanel([[side-.12,belt-.207],[side+.26,belt-.202],[side+.34,belt-.102],[side+.09,belt-.12]],glass,.013);
  mirroredPanel([[side-.083,belt-.184],[side+.247,belt-.176],[side+.289,belt-.132],[side+.103,belt-.145]],signature,.022);
  front(width*.79,.069,0,belt-.504,trim,.025);
  badge(belt-.225);
 }else if(id==='vito'){
  front(width*.60,.258,0,belt-.326,grille,.049);
  slats({count:3,w:width*.56,gap:.056,from:belt-.240,finish:chrome});
  const x=width*.34;
  mirroredPanel([[x-.18,belt-.33],[x+.15,belt-.32],[x+.207,belt-.187],[x-.13,belt-.207]],glass,.012);
  mirroredPanel([[x-.131,belt-.277],[x+.128,belt-.263],[x+.155,belt-.213],[x-.12,belt-.229]],head,.024);
  front(width*.72,.075,0,belt-.49,trim,.028);
  badge(belt-.32);
 }else{
  front(width*.66,.395,0,belt-.334,chrome,.052);
  front(width*.61,.345,0,belt-.337,grille,.044).position.z+=.025;
  slats({count:5,w:width*.575,gap:.057,from:belt-.188,finish:chrome});
  const x=width*.346;
  mirroredPanel([[x-.105,belt-.29],[x+.18,belt-.275],[x+.22,belt-.177],[x-.07,belt-.177]],glass,.014);
  mirroredPanel([[x-.071,belt-.242],[x+.15,belt-.239],[x+.184,belt-.197],[x-.04,belt-.197]],head,.028);
  front(width*.70,.058,0,belt-.542,paint,.016);
  badge(belt-.260);
 }
}
