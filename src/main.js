import * as THREE from 'three';
import './style.css';

const root = document.querySelector('#game');
const loading = document.querySelector('#loading');
const speedReadout = document.querySelector('#speed');
const statusReadout = document.querySelector('#status');
const message = document.querySelector('#message');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc9dc);
scene.fog = new THREE.Fog(0x9cc9dc, 65, 190);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 350);
camera.position.set(0, 8, 13);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
root.prepend(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd9efff, 0x65734a, 2.0));
const sun = new THREE.DirectionalLight(0xffedc7, 3.0);
sun.position.set(-35, 55, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
scene.add(sun);

const mat = (color, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const mats = {
  grass: mat(0x648b4a), road: mat(0x30363a), sidewalk: mat(0xaaa99a),
  line: mat(0xe8dca7), concrete: mat(0x858d8d), dark: mat(0x172127),
  glass: new THREE.MeshStandardMaterial({ color:0x6ea6b5, roughness:0.22, metalness:0.35 }),
  tire: mat(0x17191b), chrome: mat(0xb8c4c5,0.28,0.8), red: mat(0xb83328),
  white: mat(0xe9e3d3), green: mat(0x477a45), blue: mat(0x356d9b)
};

function cube(parent, material, x,y,z,w,h,d, cast=true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  mesh.position.set(x,y,z); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

const ground = cube(scene, mats.grass, 0,-0.55,0,220,1,220,false);
cube(scene,mats.road,0,-0.02,0,18,0.12,180,false);
cube(scene,mats.sidewalk,-10,-0.01,0,2,0.2,180,false);
cube(scene,mats.sidewalk,10,-0.01,0,2,0.2,180,false);
for(let z=-85;z<90;z+=12) cube(scene,mats.line,0,0.05,z,0.18,0.025,5,false);

const buildingColliders=[];
function collidesWithBuilding(position,radius=0.5){
  for(const b of buildingColliders){
    const px=THREE.MathUtils.clamp(position.x,b.minX-radius,b.maxX+radius);
    const pz=THREE.MathUtils.clamp(position.z,b.minZ-radius,b.maxZ+radius);
    const dx=position.x-px,dz=position.z-pz;
    if(dx*dx+dz*dz<0.0001)return true;
  }
  return false;
}
function moveWithBuildingCollision(object,delta,radius=0.5){
  const next=object.position.clone();next.x+=delta.x;
  if(!collidesWithBuilding(next,radius))object.position.x=next.x;
  next.copy(object.position);next.z+=delta.z;
  if(!collidesWithBuilding(next,radius))object.position.z=next.z;
}
function building(x,z,w,d,h,color) {
  const g = new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  cube(g,mat(color),0,h/2,0,w,h,d);
  cube(g,mat(0x3b4144),0,h+0.18,0,w+0.5,0.35,d+0.5);
  const windowMat = mat(0x8fc1cb,0.3,0.25);
  for(let y=3;y<h-1;y+=4) for(let xx=-w/2+2;xx<w/2-1;xx+=4) {
    cube(g,windowMat,xx,y,d/2+0.035,1.5,1.8,0.08,false);
    cube(g,windowMat,xx,y,-d/2-0.035,1.5,1.8,0.08,false);
  }
  for(let zz=-d/2+2;zz<d/2-1;zz+=4) {
    cube(g,windowMat,w/2+0.035,4,zz,0.08,1.8,1.5,false);
    cube(g,windowMat,-w/2-0.035,4,zz,0.08,1.8,1.5,false);
  }
  buildingColliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  return g;
}
building(-20,-18,16,18,23,0xb47d58);
building(21,-23,17,20,30,0x8b9a9b);
building(-22,25,15,17,18,0xc5b68f);
building(22,27,18,18,25,0x9b7969);
building(-35,0,10,15,13,0x7f9990);
building(36,3,11,16,16,0xc1a16f);

function tree(x,z) {
  const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  cube(g,mat(0x705039),0,1.5,0,0.9,3,0.9);
  cube(g,mat(0x477b3e),0,4,0,4,3.5,4);
  cube(g,mat(0x5b9147),-0.8,5.1,0.4,2.4,2,2.4);
}
for(const x of [-13,-14,13,14]) for(let z=-75;z<75;z+=18) tree(x,z);

// A block-built classic coupe utility / El Camino-inspired lowrider.
const car = new THREE.Group(); scene.add(car); car.position.set(-4,0.2,4);
const carBody = new THREE.Group(); car.add(carBody);
const bodyPaint = mat(0x1767a0,0.34,0.22);
const roofPaint = mat(0x14547f,0.32,0.25);
const wheelGroups=[];
cube(carBody,bodyPaint,0,0.95,0,2.5,0.85,5.1);
cube(carBody,bodyPaint,0,1.42,-1.25,2.45,0.55,2.4);
cube(carBody,roofPaint,0,2.05,-1.35,2.1,0.9,2.1);
cube(carBody,mats.glass,0,2.07,-0.25,1.95,0.68,0.08);
cube(carBody,mats.glass,0,2.07,-2.42,1.95,0.65,0.08);
cube(carBody,bodyPaint,0,1.35,1.9,2.35,0.18,1.1);
cube(carBody,mat(0x123e5b),0,1.2,2.47,2.45,0.35,0.18);
cube(carBody,mats.chrome,0,0.95,2.58,2.4,0.18,0.12);
for(const x of [-1.12,1.12]) {
  cube(carBody,mats.white,x,1.08,-2.57,0.42,0.28,0.12);
  cube(carBody,mats.red,x,1.05,2.57,0.38,0.25,0.12);
  const wheelPivot=new THREE.Group(); wheelPivot.position.set(x,0.62,0);
  car.add(wheelPivot); wheelGroups.push(wheelPivot);
  for(const z of [-1.72,1.75]) {
    const wheel=new THREE.Group(); wheel.position.set(0,0,z); wheelPivot.add(wheel);
    const tire=new THREE.Mesh(new THREE.CylinderGeometry(0.58,0.58,0.34,8),mats.tire);
    tire.rotation.z=Math.PI/2; tire.castShadow=true; wheel.add(tire);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,0.37,8),mats.chrome);
    hub.rotation.z=Math.PI/2; wheel.add(hub);
  }
}
const headlightGlow=new THREE.PointLight(0xffe2a2,0,13); headlightGlow.position.set(0,1.1,-3); car.add(headlightGlow);

// Fully articulated Minecraft-animation-style voxel avatar: square head,
// rectangular torso, separate block arms and legs, and a simple pixel face.
const player=new THREE.Group(); scene.add(player); player.position.set(0,0,10);
const skin=mat(0xc98f65),shirt=mat(0x24618d),shirtShade=mat(0x194b70);
const pants=mat(0x344b78),boots=mat(0x252a30),hair=mat(0x493326);
const faceDark=mat(0x292321),eyeWhite=mat(0xf4eee0);
const torso=new THREE.Group();torso.position.y=1.42;player.add(torso);
cube(torso,shirt,0,0,0,0.82,0.92,0.42);
cube(torso,shirtShade,0,-0.36,0.216,0.82,0.16,0.025,false);
// Square head with block hair cap and pixel facial features.
const head=new THREE.Group();head.position.set(0,2.18,0);player.add(head);
cube(head,skin,0,0,0,0.78,0.78,0.78);
cube(head,hair,0,0.34,-0.015,0.8,0.16,0.82);
cube(head,hair,-0.31,0.22,0.19,0.16,0.24,0.42);
for(const x of [-0.17,0.17]){
  cube(head,eyeWhite,x,0.06,0.397,0.105,0.09,0.025,false);
  cube(head,faceDark,x,0.055,0.414,0.045,0.075,0.018,false);
}
cube(head,faceDark,0,-0.16,0.405,0.13,0.055,0.025,false);
// Independent shoulder and hip pivots create the classic block-character walk.
const armPivots=[];
for(const x of [-0.53,0.53]){
  const arm=new THREE.Group();arm.position.set(x,1.78,0);player.add(arm);armPivots.push(arm);
  cube(arm,shirt,0,-0.34,0,0.34,0.68,0.38);
  cube(arm,skin,0,-0.78,0,0.34,0.24,0.38);
}
const legPivots=[];
for(const x of [-0.22,0.22]){
  const leg=new THREE.Group();leg.position.set(x,0.98,0);player.add(leg);legPivots.push(leg);
  cube(leg,pants,0,-0.36,0,0.38,0.72,0.4);
  cube(leg,boots,0,-0.78,0.07,0.4,0.2,0.52);
}
let walkPhase=0;

// Opening chapter: Tracy begins as a non-playable character in the prison.
let openingStage='prison-cinematic';
let openingControlUnlocked=false;
let openingElapsed=0;
let openingLineIndex=0;
const openingOverlay=document.createElement('section');
openingOverlay.id='story-overlay';
openingOverlay.innerHTML='<div class="story-card"><div class="story-kicker">MINECRAFT-GTA · STORY MODE</div><div id="story-speaker">PRISON · MORNING</div><p id="story-line">Tracy stands quietly at the prison window, looking outside.</p><button id="story-continue" type="button">CONTINUE</button></div>';
document.querySelector('#game').append(openingOverlay);
const storySpeaker=openingOverlay.querySelector('#story-speaker');
const storyLine=openingOverlay.querySelector('#story-line');
const storyContinue=openingOverlay.querySelector('#story-continue');
function storyBeat(speaker,line,button='CONTINUE'){
  storySpeaker.textContent=speaker;storyLine.textContent=line;storyContinue.textContent=button;openingOverlay.classList.add('visible');
}
function closeStory(){openingOverlay.classList.remove('visible');}

// Build a small, block-style prison visitation/cell area around the opening position.
const prisonFloor=mat(0x747b7c),prisonWall=mat(0x626c70),prisonTrim=mat(0x333e43),windowGlass=mat(0x9bb9c0,0.25,0.15);
cube(scene,prisonFloor,0,-0.08,10,19,0.22,20,false);
cube(scene,prisonWall,-9,4,10,0.5,8,20,false);cube(scene,prisonWall,9,4,10,0.5,8,20,false);
cube(scene,prisonWall,0,4,0.2,18,8,0.5,false);
cube(scene,prisonWall,0,4,19.8,18,8,0.5,false);
cube(scene,windowGlass,0,5.2,19.52,5.2,3.1,0.08,false);
for(let x=-2.4;x<=2.41;x+=0.8)cube(scene,prisonTrim,x,5.2,19.38,0.12,3.4,0.16,false);
cube(scene,prisonTrim,0,5.2,19.38,5.5,0.12,0.16,false);
cube(scene,prisonTrim,0,3.5,19.38,5.5,0.12,0.16,false);
for(let x=-8;x<=8;x+=4)cube(scene,prisonTrim,x,7.8,10,3.5,0.18,19,false);
function makeStoryPerson(x,z,shirtColor){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  const top=mat(shirtColor),skinTone=mat(0xb98260),darkCloth=mat(0x27313a);
  cube(g,top,0,1.35,0,0.78,0.92,0.42);
  cube(g,skinTone,0,2.15,0,0.72,0.72,0.72);
  cube(g,darkCloth,0,2.48,0,0.76,0.16,0.76);
  for(const side of [-1,1]){cube(g,top,side*0.52,1.38,0,0.28,0.82,0.32);cube(g,darkCloth,side*0.22,0.48,0,0.32,0.92,0.36);}
  return g;
}
const prisonGuard=makeStoryPerson(-3,8,0x354b5d);
const counselor=makeStoryPerson(0,-42,0x78634b);
const officeFloor=cube(scene,prisonFloor,0,-0.06,-42,18,0.2,16,false);
for(const x of [-9,9])cube(scene,prisonWall,x,3.5,-42,0.45,7,16,false);
cube(scene,prisonWall,0,3.5,-50,18,7,0.45,false);
cube(scene,mat(0x80664a),0,1.2,-43,5,0.18,2.2,false);
cube(scene,mat(0x4c3c2d),0,1.75,-43,0.22,0.9,0.22,false);
player.position.set(0,0,10);player.rotation.y=0;
storyBeat('PRISON · MORNING','Tracy stands at the prison window, quietly looking outside.');
storyContinue.addEventListener('click',()=>{
  if(openingStage==='prison-cinematic'){
    openingStage='guard-warning';storyBeat('PRISON GUARD','“Don’t be standing out here staring outside all day. Turn around.”');
  }else if(openingStage==='guard-warning'){
    openingStage='follow-guard';openingControlUnlocked=true;closeStory();say('OBJECTIVE · Follow the guard to the counselor.'); 
  }else if(openingStage==='counselor-scene'){
    openingStage='flashback-intro';storyBeat('COUNSELOR','“Tell me what happened, Tracy. Start wherever you need to.”','BEGIN FLASHBACK');
  }else if(openingStage==='flashback-intro'){
    openingStage='donut-shop';openingControlUnlocked=true;closeStory();
    flashbackCar.visible=true;weaponPickup.visible=true;bankMarker.visible=true;
    player.position.set(-30,0,-82);player.rotation.y=Math.PI/2;cameraYaw=0;
    say('FLASHBACK · Leave the donut shop and retrieve the weapon from your parked car.');
  }
});


const keys=new Set();
const touch={left:false,right:false,gas:false,brake:false};
const moveStick={x:0,y:0,active:false};
let cameraYaw=0,cameraPitch=0.34,cameraPointer=null,lastPointerX=0,lastPointerY=0;
const joystick=document.querySelector('#move-joystick');
const stickKnob=document.querySelector('#move-stick-knob');
let driving=false, speed=0, steer=0, hydraulic=0, hydraulicTarget=0, hop=0;
const clock=new THREE.Clock();
let lastMessage=0;
function say(text){message.textContent=text; lastMessage=performance.now();}
addEventListener('keydown',e=>{
  keys.add(e.key.toLowerCase());
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
  if(e.key.toLowerCase()==='e') storyInteract();
  if(e.key.toLowerCase()==='h') hydraulicTarget=hydraulicTarget>0.5?0:1;
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
// Vehicle interaction is handled by the expanded city system below.
if(joystick){
  const updateStick=e=>{
    const r=joystick.getBoundingClientRect();
    const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    const max=r.width*0.34,len=Math.hypot(dx,dy),scale=len>max?max/len:1;
    moveStick.x=THREE.MathUtils.clamp(dx*scale/max,-1,1);
    moveStick.y=THREE.MathUtils.clamp(dy*scale/max,-1,1);
    stickKnob.style.transform='translate('+moveStick.x*max+'px,'+moveStick.y*max+'px)';
  };
  joystick.addEventListener('pointerdown',e=>{e.preventDefault();moveStick.active=true;joystick.setPointerCapture(e.pointerId);updateStick(e);});
  joystick.addEventListener('pointermove',e=>{if(moveStick.active)updateStick(e);});
  const release=()=>{moveStick.active=false;moveStick.x=0;moveStick.y=0;stickKnob.style.transform='translate(0,0)';};
  joystick.addEventListener('pointerup',release);joystick.addEventListener('pointercancel',release);
}
renderer.domElement.addEventListener('pointerdown',e=>{
  if(e.clientX<innerWidth*0.38)return;
  cameraPointer=e.pointerId;lastPointerX=e.clientX;lastPointerY=e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(cameraPointer!==e.pointerId)return;
  cameraYaw-=(e.clientX-lastPointerX)*0.006;
  cameraPitch=THREE.MathUtils.clamp(cameraPitch+(e.clientY-lastPointerY)*0.004,-0.12,0.95);
  lastPointerX=e.clientX;lastPointerY=e.clientY;
});
const endCameraDrag=e=>{if(cameraPointer===e.pointerId)cameraPointer=null;};
renderer.domElement.addEventListener('pointerup',endCameraDrag);
renderer.domElement.addEventListener('pointercancel',endCameraDrag);
document.querySelectorAll('#touch-controls button').forEach(btn=>{
  const c=btn.dataset.control;
  const down=e=>{e.preventDefault(); if(c==='enter'){toggleVehicle();return} if(c==='hydraulics'){hydraulicTarget=hydraulicTarget>0.5?0:1;return} touch[c]=true;};
  const up=e=>{e.preventDefault(); if(c in touch)touch[c]=false;};
  btn.addEventListener('pointerdown',down); btn.addEventListener('pointerup',up);
  btn.addEventListener('pointercancel',up); btn.addEventListener('pointerleave',up);
});

function update(dt){
  openingElapsed+=dt;
  if(!openingControlUnlocked){
    const focus=player.position.clone().add(new THREE.Vector3(0,1.2,0));
    camera.position.lerp(new THREE.Vector3(player.position.x,4.2,player.position.z+8),1-Math.pow(0.001,dt));camera.lookAt(focus);
    speedReadout.textContent='0';statusReadout.textContent='STORY · TRACY IN PRISON';
    return;
  }
  const forward=keys.has('w')||keys.has('arrowup')||touch.gas||(moveStick.active&&moveStick.y<-0.22);
  const reverse=keys.has('s')||keys.has('arrowdown')||touch.brake||(moveStick.active&&moveStick.y>0.45);
  const left=keys.has('a')||keys.has('arrowleft')||touch.left||(moveStick.active&&moveStick.x<-0.2);
  const right=keys.has('d')||keys.has('arrowright')||touch.right||(moveStick.active&&moveStick.x>0.2);
  if(driving){
    if(forward)speed+=18*dt;
    else if(reverse)speed-=24*dt;
    else speed*=Math.pow(0.985,dt*60);
    speed=THREE.MathUtils.clamp(speed,-12,38);
    const steerInput=(left?1:0)-(right?1:0);
    steer=THREE.MathUtils.damp(steer,steerInput,7,dt);
    activeVehicle.rotation.y+=steer*dt*(0.35+Math.abs(speed)*0.035)*Math.sign(speed||1);
    const dir=new THREE.Vector3(Math.sin(activeVehicle.rotation.y),0,Math.cos(activeVehicle.rotation.y));
    const vehicleStep=dir.clone().multiplyScalar(-speed*dt);
    const beforeMove=activeVehicle.position.clone();
    moveWithBuildingCollision(activeVehicle,vehicleStep,1.65);
    if(activeVehicle.position.distanceToSquared(beforeMove)<vehicleStep.lengthSq()*0.15)speed=0;
    if(activeVehicle===car){
      wheelGroups.forEach(w=>w.rotation.y=0);
      wheelGroups.forEach(w=>w.children.forEach(wheel=>wheel.rotation.x-=speed*dt/0.58));
      hydraulic=THREE.MathUtils.damp(hydraulic,hydraulicTarget,5,dt);
      const bounce=hydraulicTarget>0.5?Math.max(0,Math.sin(performance.now()*0.012))*0.14:0;
      carBody.position.y=hydraulic*0.48+bounce;
      carBody.rotation.z=steer*0.025;
      headlightGlow.intensity=0.0;
    }
  }else{
    const sx=moveStick.active?moveStick.x:((right?1:0)-(left?1:0));
    const sy=moveStick.active?moveStick.y:((forward?-1:0)+(reverse?1:0));
    const move=new THREE.Vector3(sx,0,sy);
    if(move.lengthSq()>0.025){
      const angle=Math.atan2(move.x,move.z)+cameraYaw;
      const step=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(Math.min(1,move.length())*7*dt);
      moveWithBuildingCollision(player,step,0.48);player.rotation.y=angle;
      walkPhase+=dt*10*Math.min(1,move.length());
    }
    const walking=move.lengthSq()>0.025;
    const swing=walking?Math.sin(walkPhase)*0.62:0;
    legPivots[0].rotation.x=swing;legPivots[1].rotation.x=-swing;
    armPivots[0].rotation.x=-swing*0.8;armPivots[1].rotation.x=swing*0.8;
    torso.position.y=1.42+(walking?Math.abs(Math.sin(walkPhase*2))*0.035:0);
    speed=0;
  }
  const focus=driving?activeVehicle.position.clone().add(new THREE.Vector3(0,1,0)):player.position.clone().add(new THREE.Vector3(0,1,0));
  const followYaw=cameraYaw+(driving?activeVehicle.rotation.y:0);
  const distance=driving?10:9,height=driving?2.2:2.5;
  const horizontal=Math.cos(cameraPitch)*distance;
  const target=focus.clone().add(new THREE.Vector3(Math.sin(followYaw)*horizontal,height+Math.sin(cameraPitch)*distance,Math.cos(followYaw)*horizontal));
  camera.position.lerp(target,1-Math.pow(0.001,dt));
  camera.lookAt(focus);
  speedReadout.textContent=String(Math.round(Math.abs(speed)*3.6));
  statusReadout.textContent=driving?(activeVehicle===car?'DRIVING · VOXEL EL CAMINO':'DRIVING · CITY VEHICLE'):'ON FOOT · CALIFORNIA DISTRICT';
  if(performance.now()-lastMessage>6500)message.textContent=driving?'H: HYDRAULICS · E: EXIT VEHICLE':'Walk up to the El Camino and press E to drive.';
}


// --- Living city expansion: California-inspired downtown, traffic, pedestrians,
// police response, minimap, weapon selection, and fictional vehicle-theft minigames.
const ambientCars=[];
const pedestrians=[];
const policeUnits=[];
const worldMat=(color)=>mat(color,0.88,0);
cube(scene,worldMat(0x638b4a),0,-0.58,0,620,0.25,620,false);
function palm(x,z){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  cube(g,worldMat(0x79543a),0,3.1,0,0.65,6.2,0.65);
  for(let i=0;i<5;i++){
    const frond=cube(g,worldMat(0x397a43),Math.cos(i*1.256)*2,6.0,Math.sin(i*1.256)*2,1.2,0.22,3.6);
    frond.rotation.y=i*1.256;
  }
}
function districtBuilding(x,z,w,d,h,color,sign){
  const g=building(x,z,w,d,h,color);
  cube(g,worldMat(0xead5a6),0,1.3,d/2+0.12,w*0.72,1.1,0.18,false);
  if(sign) cube(g,worldMat(0xe8a83d),0,h+0.55,0,w*0.5,0.35,0.25,false);
  return g;
}
// A wider Los Angeles-inspired grid: palm boulevards, stucco blocks,
// low-rise shops, apartment towers, a beach-side strip and a freeway.
cube(scene,mats.road,0,-0.015,-130,22,0.14,250,false);
cube(scene,mats.road,0,-0.015,115,22,0.14,250,false);
cube(scene,mats.road,-125,-0.015,0,250,0.14,20,false);
cube(scene,mats.road,125,-0.015,0,250,0.14,20,false);
for(let z=-245;z<245;z+=18){
  cube(scene,mats.line,0,0.07,z,0.2,0.025,7,false);
  palm(-15,z);palm(15,z);
}
for(let x=-235;x<245;x+=78){
  if(Math.abs(x)<45)continue;
  cube(scene,mats.road,x,-0.01,0,14,0.13,500,false);
  for(let z=-220;z<225;z+=92){
    districtBuilding(x+13,z,18,22,12+((Math.abs(x+z)%3)*4),[0xc9a77b,0xd6c19b,0xb7a18b,0xe0c79d][Math.abs(Math.floor(x+z))%4],true);
    districtBuilding(x-13,z+25,16,18,18,[0xc7b59a,0xa6a9a0,0xd5b78b][Math.abs(Math.floor(x-z))%3],false);
  }
}
for(let x=-220;x<=220;x+=24){
  districtBuilding(x,-260,18,26,20+(Math.abs(x)%3)*5,0xd8c49f,true);
  palm(x+10,-242);
}
// Southern California coastal edge and a long Pacific Coast-style boulevard.
cube(scene,worldMat(0x4b9bb5),0,-0.48,-315,620,0.18,100,false);
cube(scene,worldMat(0xd8c18c),0,-0.42,-255,620,0.2,24,false);
cube(scene,mats.road,0,-0.02,-238,620,0.14,13,false);
for(let x=-280;x<300;x+=26)palm(x,-221);

function makeVoxelCar(x,z,color,type='civilian'){
  const g=new THREE.Group();g.position.set(x,0.15,z);scene.add(g);
  const paint=worldMat(color),glass=mat(0x83b8c4,0.25,0.3);
  cube(g,paint,0,0.92,0,2.45,0.82,4.5);
  cube(g,paint,0,1.55,-0.55,2.05,0.62,2.2);
  cube(g,glass,0,1.57,-1.68,1.82,0.48,0.08,false);
  cube(g,glass,0,1.57,0.58,1.82,0.48,0.08,false);
  cube(g,mat(0x17191b),0,0.95,2.28,2.2,0.24,0.12);
  for(const wx of [-1.12,1.12])for(const wz of [-1.45,1.45]){
    const tire=new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.48,0.3,8),mats.tire);
    tire.rotation.z=Math.PI/2;tire.position.set(wx,0.5,wz);g.add(tire);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,0.32,8),mats.chrome);
    hub.rotation.z=Math.PI/2;hub.position.copy(tire.position);g.add(hub);
  }
  if(type==='police'){
    cube(g,worldMat(0xf1eee2),0,2.05,-0.25,1.2,0.18,0.45);
    const red= new THREE.PointLight(0xff2020,1.5,8);red.position.set(-0.45,2.25,0);g.add(red);
    const blue= new THREE.PointLight(0x246bff,1.5,8);blue.position.set(0.45,2.25,0);g.add(blue);
  }
  return g;
}
/* PLAYABLE FLASHBACK SET: donut shop, Tracy's parked car, and the bank across the boulevard. */
const flashbackWorld = new THREE.Group(); scene.add(flashbackWorld);
const shopPaint=worldMat(0xd8b98b),bankPaint=worldMat(0x9aabb0),signPaint=worldMat(0xb94332);
function storyBuilding(x,z,w,d,h,paint,label){
  const g=new THREE.Group();g.position.set(x,0,z);flashbackWorld.add(g);
  cube(g,paint,0,h/2,0,w,h,d);
  cube(g,worldMat(0x4b4540),0,h+0.16,0,w+0.35,0.32,d+0.35);
  cube(g,worldMat(0x5b392b),0,1.45,d/2+0.08,w*0.55,1.7,0.16);
  cube(g,worldMat(0x83b6c2),-w*0.27,2.0,d/2+0.1,w*0.19,1.2,0.08,false);
  cube(g,worldMat(0x83b6c2),w*0.27,2.0,d/2+0.1,w*0.19,1.2,0.08,false);
  cube(g,signPaint,0,h-0.8,d/2+0.2,w*0.72,0.8,0.22,false);
  const labelMesh=cube(g,worldMat(0xf4e5c8),0,h-0.78,d/2+0.33,w*0.56,0.16,0.04,false);
  labelMesh.userData.label=label;
  buildingColliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  return g;
}
storyBuilding(-30,-82,18,14,8,shopPaint,'DONUT SHOP');
storyBuilding(15,-82,19,15,13,bankPaint,'BANK');
cube(flashbackWorld,worldMat(0x343a3d),-7,-0.015,-82,9,0.14,32,false);
cube(flashbackWorld,worldMat(0x343a3d),-30,-0.015,-62,34,0.14,10,false);
cube(flashbackWorld,worldMat(0x343a3d),15,-0.015,-62,34,0.14,10,false);
const donutCounter=cube(flashbackWorld,worldMat(0x8b6548),-30,1.1,-78,8,1.8,1.1,false);
const flashbackCar=makeVoxelCar(-23,-72,0x1767a0);
flashbackCar.userData={storyVehicle:true,unlocked:true,engineStarted:true,stolen:false,trackerEnabled:false};
flashbackCar.visible=false;
const weaponPickup=new THREE.Group();weaponPickup.position.set(-23,1.9,-72);flashbackWorld.add(weaponPickup);
cube(weaponPickup,worldMat(0x24292d),0,0,0,0.7,0.16,0.2);
cube(weaponPickup,worldMat(0x8d9699),0,0.1,0.02,0.36,0.08,0.12);
weaponPickup.visible=false;
const bankMarker=cube(flashbackWorld,worldMat(0xe5bd4c),15,0.25,-73,1.2,0.5,1.2,false);
bankMarker.visible=false;
let flashbackChaseTimer=0,flashbackEscapeTimer=0,secondTheftTimer=0;
function startBankRobbery(){
  openingStage='bank-robbery';openingControlUnlocked=false;driving=false;player.visible=true;
  storyBeat('BANK · FLASHBACK','Tracy pushes through the doors and shouts: “This is a stickup!”','CONTINUE');
}


const trafficColors=[0xc43e32,0xe0d9c8,0x273d59,0x47734c,0xc28b35,0x24282c,0x8d8c9b,0xf0f0e8,0x6c3d83,0x367f91];
for(let i=0;i<18;i++){
  const axis=i%2, lane=(Math.floor(i/2)%3-1)*4.5;
  const g=makeVoxelCar(axis?lane:(i%2?1:-1)*28,axis?(i*24-190):(i*19-160),trafficColors[i%trafficColors.length]);
  g.userData={axis,lane,phase:i*7.3,baseX:g.position.x,baseZ:g.position.z,modelYear:i%3===0?'modern':'classic',trackerEnabled:i%3===0,alarmActive:false,trackerAlert:false,unlocked:false,engineStarted:false,stolen:false};
  ambientCars.push(g);
}
function makePedestrian(x,z,index){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  const shirtColors=[0x3b6c8e,0xb94b38,0x6d7c48,0x7d5791,0xd1a34e];
  const skinMat=worldMat([0x9c684b,0xc58c67,0xe0b38c,0x704a38][index%4]);
  const top=worldMat(shirtColors[index%shirtColors.length]),legs=worldMat(0x303b50);
  cube(g,top,0,1.35,0,0.7,0.85,0.38);
  cube(g,skinMat,0,2.05,0,0.62,0.62,0.62);
  cube(g,worldMat(0x35291f),0,2.34,-0.03,0.64,0.14,0.65);
  const limbs=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.position.set(side*0.48,1.65,0);g.add(arm);cube(arm,top,0,-0.3,0,0.25,0.6,0.28);
    const leg=new THREE.Group();leg.position.set(side*0.2,0.92,0);g.add(leg);cube(leg,legs,0,-0.35,0,0.28,0.7,0.3);
    limbs.push(arm,leg);
  }
  g.userData={phase:index*1.7,origin:new THREE.Vector3(x,0,z),target:new THREE.Vector3(x+Math.sin(index)*8,0,z+Math.cos(index)*8),limbs,index,voiceCooldown:0,personality:index%5,reacting:false};
  pedestrians.push(g);
}
for(let i=0;i<26;i++){
  const side=i%2?1:-1;
  makePedestrian(side*(12+Math.floor(i/2)%4*2),-175+i*13,i);
}
let wantedLevel=0,weaponWheelOpen=false,selectedWeapon=0,interactionMode=null,interactionProgress=0,interactionTarget=null;
let npcVoicesEnabled=true,availableVoices=[],voiceReady=false,lastNpcVoiceAt=0;
const synth=typeof window!=='undefined'&&'speechSynthesis' in window?window.speechSynthesis:null;
function loadNpcVoices(){if(!synth)return;availableVoices=synth.getVoices().filter(v=>/^en/i.test(v.lang));voiceReady=availableVoices.length>0;}
if(synth){loadNpcVoices();synth.addEventListener('voiceschanged',loadNpcVoices);}
function speakNPC(text,style='casual',characterIndex=0){
  if(!npcVoicesEnabled||!synth||!voiceReady||performance.now()-lastNpcVoiceAt<1800)return;
  synth.cancel();const line=new SpeechSynthesisUtterance(text);
  const voice=availableVoices[characterIndex%availableVoices.length];if(voice)line.voice=voice;
  line.rate=style==='urgent'?1.12:style==='calm'?0.92:0.98;
  line.pitch=style==='urgent'?1.08:0.94+(characterIndex%4)*0.045;
  line.volume=0.9;synth.speak(line);lastNpcVoiceAt=performance.now();
}
const weapons=['Unarmed','Pistol','SMG','Shotgun','Carbine'];
const weaponAmmo=[0,48,120,24,150];
const minimap=document.querySelector('#minimap');
const mapCtx=minimap?.getContext('2d');
const wantedReadout=document.querySelector('#wanted');
const weaponWheel=document.querySelector('#weapon-wheel');
const weaponName=document.querySelector('#weapon-name');
const actionPanel=document.querySelector('#action-panel');
const actionTitle=document.querySelector('#action-title');
const actionProgress=document.querySelector('#action-progress');
function setWeapon(index){
  selectedWeapon=(index+weapons.length)%weapons.length;
  weaponName.textContent=weapons[selectedWeapon];
  weaponWheel.querySelectorAll('[data-weapon]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.weapon)===selectedWeapon));
}
function toggleWeaponWheel(force){
  weaponWheelOpen=force??!weaponWheelOpen;
  weaponWheel.classList.toggle('open',weaponWheelOpen);
  if(weaponWheelOpen) say('WEAPON SELECT · choose a slot');
}
weaponWheel.querySelectorAll('[data-weapon]').forEach(el=>el.addEventListener('click',()=>{setWeapon(Number(el.dataset.weapon));toggleWeaponWheel(false);}));
function nearbyCar(){
  let found=null,dist=7;
  for(const candidate of [car,...ambientCars]){
    const d=player.position.distanceTo(candidate.position);
    if(d<dist){found=candidate;dist=d;}
  }
  return found;
}
function beginInteraction(mode){
  const target=nearbyCar();
  if(!target){say('Move closer to a vehicle first.');return;}
  if(target===car){say('Your El Camino is already yours. Press ENTER to drive.');return;}
  interactionMode=mode;interactionProgress=0;interactionTarget=target;
  actionPanel.classList.add('open');
  actionTitle.textContent=mode==='hotwire'?'HOTWIRE THE IGNITION':'PICK THE DOOR LOCK';
  actionProgress.textContent=mode==='hotwire'?'Tap the timing button when the marker is in the green zone.':'Find the pin sequence: tap when the tumblers line up.';
  say(mode==='hotwire'?'Hotwire challenge started.':'Lockpick challenge started.');
}
function finishInteraction(success){
  actionPanel.classList.remove('open');
  if(success&&interactionTarget){
    const target=interactionTarget;
    if(interactionMode==='lockpick'){
      target.userData.unlocked=true;
      say('DOOR UNLOCKED · Now complete the ignition hotwire.');
    }else{
      if(!target.userData.unlocked){say('The door is still locked. Pick it first.');}
      else{
        target.userData.stolen=true;target.userData.engineStarted=true;
        if(target.userData.trackerEnabled){
          target.userData.trackerAlert=true;target.userData.alarmActive=true;
          wantedLevel=Math.min(5,wantedLevel+2);
          say('TRACKER ALERT · Owner notified · Vehicle location sent to police!');
          speakNPC('Hey! That car alarm is going off! I am calling the police!', 'urgent', 2);
        }else{wantedLevel=Math.min(5,wantedLevel+1);say('ENGINE STARTED · Vehicle reported stolen.');}
      }
    }
  }else say('The attempt failed. Try again.');
  interactionMode=null;interactionTarget=null;
}
document.querySelector('#action-tap').addEventListener('click',()=>{
  if(!interactionMode)return;
  const success=Math.random()>0.28;
  if(success)finishInteraction(true);else{interactionProgress++;if(interactionProgress>=3)finishInteraction(false);else actionProgress.textContent='Not quite. One more precise attempt.';}
});
document.querySelector('#action-cancel').addEventListener('click',()=>{interactionMode=null;actionPanel.classList.remove('open');});

function storyInteract(){
  if(openingStage==='donut-shop' && player.position.distanceTo(flashbackCar.position)<7){
    openingStage='bank-approach';weaponPickup.visible=false;setWeapon(1);
    say('WEAPON RETRIEVED · Cross the street and enter the bank.');
    return;
  }
  if(openingStage==='bank-approach' && player.position.distanceTo(new THREE.Vector3(15,0,-73))<9){
    startBankRobbery();return;
  }
  if(openingStage==='bank-escape' && player.position.distanceTo(flashbackCar.position)<8){
    flashbackCar.userData.stolen=true;flashbackCar.userData.engineStarted=true;
    driving=true;player.visible=false;activeVehicle=flashbackCar;
    say('ESCAPE · Drive away and lose the search.');return;
  }
  if(openingStage==='second-theft' && player.position.distanceTo(new THREE.Vector3(-4,0,-112))<9){
    openingStage='second-arrest';wantedLevel=0;driving=false;player.visible=true;
    player.position.set(-4,0,-112);storyBeat('POLICE · SECOND ARREST','As Tracy tries another car, officers close in and take her into custody.','CONTINUE');return;
  }
  toggleVehicle();
}

function toggleVehicle(){
  if(driving){
    driving=false;player.visible=true;player.position.set(activeVehicle.position.x+2,0,activeVehicle.position.z+1);say('You stepped out of the vehicle.');activeVehicle=car;return;
  }
  const target=nearbyCar();
  if(!target){say('Walk closer to a vehicle to enter.');return;}
  if(target!==car&&!target.userData.storyVehicle&&(!target.userData.unlocked||!target.userData.engineStarted)){say('Complete the lockpick AND ignition hotwire first.');return;}
  driving=true;player.visible=false;activeVehicle=target;
  say(target===car?'YOU ARE IN THE EL CAMINO · DRIVE!':'STOLEN VEHICLE · POLICE ALERT!');
  if(target!==car&&!target.userData.storyVehicle)wantedLevel=Math.max(1,wantedLevel);
}
let activeVehicle=car;
function drawMinimap(){
  if(!mapCtx)return;
  const w=minimap.width,h=minimap.height;
  mapCtx.clearRect(0,0,w,h);mapCtx.fillStyle='#172a2c';mapCtx.fillRect(0,0,w,h);
  const scale=0.27,cx=driving?activeVehicle.position.x:player.position.x,cz=driving?activeVehicle.position.z:player.position.z;
  mapCtx.save();mapCtx.translate(w/2,h/2);
  mapCtx.fillStyle='#555c5b';
  for(let n=-5;n<=5;n++){mapCtx.fillRect(n*42*scale-2,-h/2,4,h);mapCtx.fillRect(-w/2,n*42*scale-2,w,4);}
  mapCtx.fillStyle='#c6b58c';
  for(const b of [[-20,-18,16,18],[21,-23,17,20],[-22,25,15,17],[22,27,18,18]])mapCtx.fillRect((b[0]-cx)*scale,(b[1]-cz)*scale,b[2]*scale,b[3]*scale);
  for(const npc of pedestrians){const x=(npc.position.x-cx)*scale,y=(npc.position.z-cz)*scale;if(Math.abs(x)<w/2&&Math.abs(y)<h/2){mapCtx.fillStyle='#f2d58b';mapCtx.fillRect(x-1,y-1,3,3);}}
  for(const v of ambientCars){const x=(v.position.x-cx)*scale,y=(v.position.z-cz)*scale;if(Math.abs(x)<w/2&&Math.abs(y)<h/2){mapCtx.fillStyle=v.userData.type==='police'?'#ff4242':'#8bd3df';mapCtx.fillRect(x-2,y-2,4,4);}}
  const heading=driving?activeVehicle.rotation.y:player.rotation.y;
  mapCtx.rotate(-heading);mapCtx.fillStyle='#f5c84c';mapCtx.beginPath();mapCtx.moveTo(0,-7);mapCtx.lineTo(5,6);mapCtx.lineTo(0,3);mapCtx.lineTo(-5,6);mapCtx.closePath();mapCtx.fill();
  mapCtx.restore();
  mapCtx.fillStyle='#fff';mapCtx.font='bold 9px Arial';mapCtx.fillText('DOWNTOWN · CA',7,12);
}
function updateCity(dt){
  const t=clock.elapsedTime;
  if(openingStage==='follow-guard'){
    const target=new THREE.Vector3(0,0,-42);
    const delta=target.clone().sub(prisonGuard.position);delta.y=0;
    if(delta.length()>2){delta.normalize();prisonGuard.position.addScaledVector(delta,dt*1.45);prisonGuard.rotation.y=Math.atan2(delta.x,delta.z);}
    // Trigger when Tracy reaches the counselor's office, regardless of how close
    // she is standing to the guard at the doorway.
    if(player.position.distanceTo(target)<5 && prisonGuard.position.distanceTo(target)<3.5){
      openingStage='counselor-scene';openingControlUnlocked=false;
      storyBeat('COUNSELOR','“Take a seat. I want to hear your side of what happened.”');
    }
  }
  for(const v of ambientCars){
    const data=v.userData;
    if(data.police){
      const target=driving?activeVehicle.position:player.position;
      const delta=target.clone().sub(v.position);delta.y=0;
      if(delta.length()>2){delta.normalize();const policeStep=delta.multiplyScalar(dt*(8+wantedLevel*1.5));moveWithBuildingCollision(v,policeStep,1.65);v.rotation.y=Math.atan2(-delta.x,-delta.z);}
      if(v.userData.police&&driving&&activeVehicle.userData.trackerAlert){const tracked=activeVehicle.position.clone().sub(v.position);tracked.y=0;if(tracked.length()<10){say('POLICE · TRACKED VEHICLE INTERCEPTED');wantedLevel=Math.max(1,wantedLevel);}}
    }else if(!data.stolen){
      const desired=data.axis===0?new THREE.Vector3(v.position.x,data.baseY??v.position.y,data.baseZ+Math.sin(t*0.12+data.phase)*18):new THREE.Vector3(data.baseX+Math.sin(t*0.12+data.phase)*18,data.baseY??v.position.y,v.position.z);
      const trafficStep=desired.sub(v.position);
      const oldPos=v.position.clone();moveWithBuildingCollision(v,trafficStep,1.6);
      if(v.position.distanceToSquared(oldPos)<trafficStep.lengthSq()*0.1)data.phase+=dt*1.8;
    }
  }
  for(const npc of pedestrians){
    const d=npc.userData;d.phase+=dt;d.voiceCooldown=Math.max(0,d.voiceCooldown-dt);
    const playerPos=driving?activeVehicle.position:player.position;
    const playerDistance=npc.position.distanceTo(playerPos);
    if(playerDistance<5&&d.voiceCooldown<=0){
      const greetings=['Hey, how is it going?','Nice day out here.','You looking for something?','Watch where you are driving!','Stay safe out here.'];
      speakNPC(greetings[d.personality], 'casual', d.index);d.voiceCooldown=18;
    }
    if(playerDistance<3.2&&!d.reacting){d.reacting=true;d.target.copy(d.origin).add(new THREE.Vector3(Math.sign(npc.position.x-playerPos.x)*9,0,Math.sign(npc.position.z-playerPos.z)*9));}
    if(playerDistance>9)d.reacting=false;
    if(npc.position.distanceTo(d.target)<1.2){d.target.set(d.origin.x+Math.sin(d.phase*0.23)*8,0,d.origin.z+Math.cos(d.phase*0.19)*8);}
    const dir=d.target.clone().sub(npc.position);dir.y=0;
    if(dir.length()>0.1){dir.normalize();npc.position.addScaledVector(dir,dt*0.85);npc.rotation.y=Math.atan2(dir.x,dir.z);}
    const swing=Math.sin(d.phase*5)*0.35;d.limbs[1].rotation.x=swing;d.limbs[3].rotation.x=-swing;
    d.limbs[0].rotation.x=-swing*0.6;d.limbs[2].rotation.x=swing*0.6;
  }
  if(wantedLevel>0&&policeUnits.length===0&&t>8){
    const p=makeVoxelCar(player.position.x+24,player.position.z+20,0x172c4e,'police');p.userData={police:true};ambientCars.push(p);policeUnits.push(p);
  }
  if(wantedLevel===0&&policeUnits.length){for(const p of policeUnits){scene.remove(p);const i=ambientCars.indexOf(p);if(i>=0)ambientCars.splice(i,1);}policeUnits.length=0;}
  if(wantedReadout)wantedReadout.textContent='★'.repeat(wantedLevel)+'☆'.repeat(5-wantedLevel);
  drawMinimap();
}
const baseUpdate=update;
update=function(dt){
  baseUpdate(dt);
  updateCity(dt);
};
// Keyboard and mobile actions.
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(k==='q')toggleWeaponWheel();
  if(k==='1')setWeapon(1);if(k==='2')setWeapon(2);if(k==='3')setWeapon(3);if(k==='4')setWeapon(4);
  if(k==='f')beginInteraction('hotwire');
  if(k==='l')beginInteraction('lockpick');
  if(k==='escape'){toggleWeaponWheel(false);interactionMode=null;actionPanel.classList.remove('open');}
});
document.querySelector('#weapon-toggle').addEventListener('click',()=>toggleWeaponWheel());
document.querySelector('#hotwire-button').addEventListener('click',()=>beginInteraction('hotwire'));
document.querySelector('#lockpick-button').addEventListener('click',()=>beginInteraction('lockpick'));
document.querySelector('#voice-toggle').addEventListener('click',()=>{npcVoicesEnabled=!npcVoicesEnabled;document.querySelector('#voice-toggle').textContent=npcVoicesEnabled?'NPC VOICES: ON':'NPC VOICES: OFF';if(!npcVoicesEnabled&&synth)synth.cancel();else{loadNpcVoices();say(voiceReady?'NPC voices enabled.':'No device voices available; subtitles remain on.');}});
setWeapon(0);

function animate(){
  const dt=Math.min(clock.getDelta(),0.04);
  update(dt); renderer.render(scene,camera); requestAnimationFrame(animate);
}
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
});
loading.classList.add('hidden'); setTimeout(()=>loading.remove(),600);
animate();