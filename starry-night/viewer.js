import * as T from 'three';
import {OrbitControls} from 'three/addons/OrbitControls.js';
import {manifest,readPass,buildPaint,buildStretcher} from './paint.js?v=2';
import {environment,loadRoom,lighting} from './lighting.js?v=2';
import {filmPlayer} from './film.js?v=2';

const $=id=>document.getElementById(id), all=selector=>[...document.querySelectorAll(selector)];
const main=$('museum'), canvas=$('scene'), mobile=matchMedia('(max-width:760px)').matches;
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches, vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const fmt=new Intl.NumberFormat('en-US'), clamp=T.MathUtils.clamp;
let renderer,scene,camera,controls,rig,room,paint,model,film,activePanel;
let view='gallery',selected=4,wanted=4,stride=mobile?2:1,ready=false,dragging=false;
let tween=null,framePending=false,lightAngle=146,lightHeight=29,moving=false,lastTime=0,lightWasMoving=false;
let messageTimeout,coastTimer,statusTimer,passToken=0;
const cache=new Map(), loading=new Map();
function progress(v,label) { $('progress').value=v;$('statusText').textContent=label; }
function failure(error) {
  console.error(error);
  clearTimeout(statusTimer);$('status').style.pointerEvents='auto';$('fallbackFilm').hidden=false;
  $('status').hidden=false;$('status').style.opacity=1;$('progress').hidden=true;$('retry').hidden=false;
  $('statusText').textContent=renderer?'The gallery could not load. You can still watch the film.':'The gallery needs WebGL\u00A02. You can still watch the film.';
  main.classList.add('waiting');
}
function message(label) {
  clearTimeout(messageTimeout);
  $('message').textContent=label;$('message').hidden=false;
  messageTimeout=setTimeout(()=>$('message').hidden=true,2600);
}
function invalidate() {
  if(!framePending && renderer && !document.hidden && !film?.isOpen()) {
    framePending=true;requestAnimationFrame(render);
  }
}
function render(t) {
  framePending=false;
  if(!ready||film?.isOpen())return;
  const dt=Math.min(.05,(t-lastTime)*.001);lastTime=t;
  if(moving) {
    lightAngle=(lightAngle+180+dt*21)%360-180;
    updateLight();
  }
  if(tween) {
    const a=clamp((t-tween.start)/tween.ms,0,1),e=a*a*(3-2*a);
    const direction=tween.unit.clone().applyQuaternion(new T.Quaternion().slerp(tween.arc,e));
    controls.target.lerpVectors(tween.fromTarget,tween.toTarget,e);
    camera.position.copy(controls.target).addScaledVector(direction,Math.exp(T.MathUtils.lerp(tween.fromLog,tween.toLog,e)));
    if(a>=1){tween=null;cameraLimits();refreshGrid();}
  }
  controls.update(dt);
  if(view==='gallery')room.visible=camera.position.z>.018&&camera.position.y>-1.3;
  if(!mobile&&renderer.capabilities.maxTextureSize>=6145&&camera.position.distanceTo(controls.target)<1.2)paint.microDetail(invalidate);
  renderer.render(scene,camera);
  if(moving||tween)invalidate();
}

function size() {
  const w=main.clientWidth,h=main.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  if(ready&&!dragging&&['gallery','canvas','angle'].includes(view)&&all('[data-view][aria-pressed=true]').length) chooseView(view,false);
  invalidate();
}
function refreshGrid() {
  if(!paint)return;
  const next=(dragging||tween||moving)?Math.max(2,stride):stride;
  paint.build(next);
  const n=(1+(model.cols-1)/stride)*(1+(model.rows-1)/stride);
  $('meshText').textContent=`${fmt.format(n)} points across the surface`;
  if(window.paintingViewer) {
    window.paintingViewer.renderedPoints=paint.group.userData.points;
    window.paintingViewer.stride=paint.group.userData.stride;
  }
  renderer.shadowMap.needsUpdate=true;
  invalidate();
}
function cameraLimits() {
  const gallery=view==='gallery';
  controls.minDistance=gallery?.073:.045;
  controls.maxDistance=gallery?Math.max(5.35,2.72/camera.aspect):7.8;
  controls.minAzimuthAngle=gallery?-.57:-Infinity;
  controls.maxAzimuthAngle=gallery?.57:Infinity;
  controls.minPolarAngle=gallery?1.03:.001;
  controls.maxPolarAngle=gallery?1.98:Math.PI-.001;
  controls.maxTargetRadius=gallery?1.38:1.04;
}
function containGalleryCamera() {
  if(view!=='gallery'||tween||!model)return;
  // Cursor dolly shifts the pivot along the view axis. Project it back onto
  // the artwork so repeated off-axis wheel/pinch events cannot cross the wall.
  const target=controls.target, delta=camera.position.clone().sub(target);
  const d=delta.length();
  if(!d||delta.z<.0001)return;
  target.addScaledVector(delta,(.003-target.z)/delta.z);
  target.x=clamp(target.x,-model.width*.496,model.width*.496);
  target.y=clamp(target.y,-model.height*.496,model.height*.496);
  // Limit eye height while preserving radius and azimuth, even at full zoom
  // out. The room floor lies at -1.39 m. Free artwork views bypass this.
  const dy=clamp(delta.y,-1.09-target.y,1.55-target.y);
  if(dy!==delta.y) {
    const scale=Math.sqrt(Math.max(0,d*d-dy*dy))/Math.hypot(delta.x,delta.z);
    delta.set(delta.x*scale,dy,delta.z*scale);
  }
  camera.position.copy(target).add(delta);
  camera.position.z=Math.max(.055,camera.position.z);
  camera.lookAt(target);
}
function cameraFlight(position,target,animate) {
  const from=camera.position.clone().sub(controls.target),to=position.clone().sub(target);
  if(!animate||reduced||!ready||from.lengthSq()<.0001) {
    tween=null;cameraLimits();camera.position.copy(position);controls.target.copy(target);
    controls.update();refreshGrid();invalidate();return;
  }
  controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.minPolarAngle=.001;controls.maxPolarAngle=Math.PI-.001;
  const unit=from.clone().normalize();
  tween={start:performance.now(),ms:810,fromTarget:controls.target.clone(),toTarget:target,unit,
    arc:new T.Quaternion().setFromUnitVectors(unit,to.clone().normalize()),fromLog:Math.log(from.length()),toLog:Math.log(to.length())};
  refreshGrid();invalidate();
}
function chooseView(next,animate=true,focus=null) {
  if(!model)return;
  view=next;
  const gallery=view==='gallery',macro=view==='detail',k=2*Math.tan(T.MathUtils.degToRad(camera.fov)/2);
  const aspect=camera.aspect,portrait=aspect<.78;
  const fit=Math.max(model.height,model.width/aspect)/k;
  let target=vec(0,0,.005),position;
  if(gallery) {
    const visibleH=Math.max(2.63,model.width/(aspect*(portrait?.81:.68)));
    target=vec(0,portrait?-.13:-.267,0);
    const d=visibleH/k;
    position=vec(d*(portrait?.055:.156),-.04,d);
  } else if(view==='canvas') {
    position=vec(0,0,fit*(portrait?1.14:1.33));
  } else if(view==='angle') {
    position=vec(.46,.105,.89).normalize().multiplyScalar(fit*(portrait?1.19:1.52));
  } else {
    target=focus||vec(-.042,.192,.006);
    target.z=paint.heightAt(target.x,target.y);
    const aims=portrait?vec(.016,-.184,.285):vec(.045,-.112,.283);
    position=target.clone().add(aims);
  }
  room.visible=gallery;scene.background.setHex(gallery?0x020708:0x0b191e);
  main.classList.toggle('gallery',gallery);main.classList.toggle('macro',macro);
  for(const b of all('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
  if(!moving){lightHeight=macro?34:gallery?29:36;lightAngle=gallery?146:135;}
  paint.uniforms.uNormalWeight.value=macro?.86:gallery?.62:.73;
  paint.uniforms.uSatin.value=macro?.026:gallery?.061:.047;
  rig.change(view,target);updateLight();
  cameraFlight(position,target,animate);
}
function clearFlight() {
  if(tween){tween=null;cameraLimits();refreshGrid();}
}
function zoom(factor) {
  clearFlight();
  const delta=camera.position.clone().sub(controls.target);
  const newDistance=clamp(delta.length()*factor,controls.minDistance,controls.maxDistance);
  camera.position.copy(controls.target).addScaledVector(delta.normalize(),newDistance);
  controls.update();invalidate();
}
function inspect(clientX,clientY) {
  if(!ready)return;
  const bounds=canvas.getBoundingClientRect();
  const p=new T.Vector2((clientX-bounds.left)*2/bounds.width-1,1-(clientY-bounds.top)*2/bounds.height);
  const ray=new T.Raycaster();ray.setFromCamera(p,camera);
  const hit=ray.ray.intersectPlane(new T.Plane(vec(0,0,1),-.005),vec());
  if(!hit||Math.abs(hit.x)>model.width*.5||Math.abs(hit.y)>model.height*.5)return;
  hit.x=clamp(hit.x,-.5*model.width+.008,.5*model.width-.008);hit.y=clamp(hit.y,-.5*model.height+.008,.5*model.height-.008);
  chooseView('detail',true,hit);
}
function updateLight() {
  rig.move(lightAngle,lightHeight);
  const a=lightAngle*Math.PI/180,r=(90-lightHeight)/83;
  const x=114+Math.cos(a)*r*102,y=72-Math.sin(a)*r*61;
  $('sun').setAttribute('transform',`translate(${x},${y})`);
  $('bearing').setAttribute('x2',x);$('bearing').setAttribute('y2',y);
  for(const [id,val] of [['azimuth',lightAngle],['elevation',lightHeight]]) {
    const input=$(id);input.value=Math.round(val);$(id+'Out').textContent=Math.round(val)+'°';
    input.style.setProperty('--pct',100*(val-input.min)/(input.max-input.min)+'%');
  }
  invalidate();
}
function sweep(enable) {
  moving=enable;
  $('sweep').setAttribute('aria-pressed',String(enable));
  $('sweep').querySelector('span').textContent=enable?'Pause the light':'Move the light';
  $('sweep').querySelector('use').setAttribute('href',enable?'#i-pause':'#i-play');
  refreshGrid();
}
function setPanel(id,focus=false) {
  activePanel=id;
  for(const key of ['light','layers']) {
    $(key+'Panel').hidden=key!==id;
    $(key+'Open').setAttribute('aria-expanded',String(key===id));
  }
  if(focus&&id)$(id+'Panel').querySelector('button').focus();
}
function closePanel() {
  if(!activePanel)return;
  const id=activePanel;setPanel(null);$(id+'Open').focus({preventScroll:true});
}
function immerse(enabled) {
  setPanel(null);$('interface').hidden=enabled;$('reveal').hidden=!enabled;main.classList.toggle('immersed',enabled);
  if(enabled)canvas.focus({preventScroll:true});else $('hide').focus({preventScroll:true});
}
function fullScreen() {
  if(!document.fullscreenEnabled)return;
  (document.fullscreenElement?document.exitFullscreen():main.requestFullscreen()).catch(()=>message('Fullscreen is unavailable here.'));
}
function passUI() {
  const layer=model.layers[selected-1],count=model.layers.slice(0,selected).reduce((a,l)=>a+l.count,0);
  for(const b of all('[data-pass]')) {
    b.setAttribute('aria-pressed',String(Number(b.dataset.pass)===selected));
    b.setAttribute('aria-busy',String(selected!==wanted&&Number(b.dataset.pass)===wanted));
  }
  $('passText').textContent=wanted!==selected?'Loading this layer…':`${layer.name} · ${layer.brushWidthMM} mm brush. ${fmt.format(count)} strokes so far.`;
}
async function changePass(n) {
  const token=++passToken;wanted=n;passUI();
  try {
    if(!cache.has(n)) {
      if(!loading.has(n))loading.set(n,readPass(model,n).finally(()=>loading.delete(n)));
      const next=await loading.get(n);
      if(!cache.has(n))cache.set(n,next);
    }
    if(token!==passToken)return;
    const item=cache.get(n);cache.delete(n);cache.set(n,item);
    paint.select(item);selected=n;
    window.paintingViewer.pass=n;
    passUI();renderer.shadowMap.needsUpdate=true;invalidate();
  } catch(err){
    if(token===passToken){console.warn(err);wanted=selected;passUI();message('That layer could not load. Try again.');}
  } finally {
    for(const [idx,p] of cache) {
      if(cache.size<=(mobile?2:3))break;
      if(idx!==wanted&&idx!==selected&&idx!==4){p.dispose();cache.delete(idx);}
    }
  }
}
function reset() {
  sweep(false);$('clay').checked=false;paint.clay(false);setPanel(null);changePass(4);chooseView('gallery');
}
function bind() {
  for(const button of all('[data-view]'))button.onclick=()=>{setPanel(null);chooseView(button.dataset.view);};
  for(const button of all('[data-pass]'))button.onclick=()=>changePass(Number(button.dataset.pass));
  for(const id of ['light','layers'])$(id+'Open').onclick=e=>setPanel(activePanel===id?null:id,e.detail===0);
  for(const button of all('[data-close]'))button.onclick=closePanel;
  $('quality').value=stride;$('quality').onchange=()=>{stride=Number($('quality').value);refreshGrid();};
  $('clay').onchange=()=>{paint.clay($('clay').checked);invalidate();};
  $('reset').onclick=reset;$('zoomIn').onclick=()=>zoom(.77);$('zoomOut').onclick=()=>zoom(1.30);
  $('hide').onclick=()=>immerse(true);$('reveal').onclick=()=>immerse(false);
  $('aboutOpen').onclick=()=>{setPanel(null);$('about').showModal();};
  $('aboutClose').onclick=()=>$('about').close();
  $('about').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();if(e.target===e.currentTarget&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))e.currentTarget.close();};
  $('fullscreen').hidden=!document.fullscreenEnabled;$('fullscreen').onclick=fullScreen;
  document.addEventListener('fullscreenchange',()=>{
    $('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');
    $('fullscreen').querySelector('use').setAttribute('href',document.fullscreenElement?'#i-collapse':'#i-full');
  });
  $('sweep').onclick=()=>sweep(!moving);
  $('azimuth').oninput=()=>{sweep(false);lightAngle=Number($('azimuth').value);updateLight();};
  $('elevation').oninput=()=>{sweep(false);lightHeight=Number($('elevation').value);updateLight();};
  const pad=$('directionPad');
  function steer(e) {
    if(!pad.hasPointerCapture(e.pointerId))return;
    const r=pad.getBoundingClientRect();
    const x=(e.clientX-r.left-r.width/2)/(r.height*102/144),y=(r.top+r.height/2-e.clientY)/(r.height*61/144);
    lightAngle=Math.atan2(y,x)*180/Math.PI;
    lightHeight=clamp(90-83*Math.hypot(x,y),7,85);updateLight();
  }
  pad.onpointerdown=e=>{sweep(false);pad.setPointerCapture(e.pointerId);steer(e);};pad.onpointermove=steer;
  canvas.addEventListener('dblclick',e=>inspect(e.clientX,e.clientY));
  let touch=null,prev=null;
  canvas.addEventListener('pointerdown',e=>{
    if(activePanel)setPanel(null);
    if(e.pointerType==='touch'){if(!e.isPrimary){touch=null;prev=null;return;}touch={x:e.clientX,y:e.clientY,t:performance.now()};}
  });
  canvas.addEventListener('pointerup',e=>{
    if(!touch||e.pointerType!=='touch')return;
    const now=performance.now(),p=touch;touch=null;
    if(now-p.t>290||Math.hypot(e.clientX-p.x,e.clientY-p.y)>9){prev=null;return;}
    if(prev&&now-prev.t<360&&Math.hypot(p.x-prev.x,p.y-prev.y)<32){prev=null;inspect(e.clientX,e.clientY);}else prev=p;
  });
  document.addEventListener('keydown',e=>{
    if(!ready||$('about').open||film.isOpen()||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='Escape') {
      if(activePanel)closePanel();else if($('interface').hidden)immerse(false);return;
    }
    if(e.target.matches('select,input,textarea'))return;
    if(e.key==='1'||e.key==='2'||e.key==='3'||e.key==='4'){chooseView(['gallery','canvas','angle','detail'][Number(e.key)-1]);return;}
    if(e.key.toLowerCase()==='h')immerse(!$('interface').hidden);
    else if(e.key.toLowerCase()==='f')fullScreen();
    else if(e.key.toLowerCase()==='r')reset();
    else if(['=','+','-','_'].includes(e.key))zoom(['=','+'].includes(e.key)?.81:1.24);
    else if(e.key.startsWith('Arrow')) {
      clearFlight();
      const s=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      s.theta+=e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0;
      s.phi+=e.key==='ArrowUp'?-.10:e.key==='ArrowDown'?.10:0;s.makeSafe();
      camera.position.setFromSpherical(s).add(controls.target);controls.update();invalidate();
    } else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastTime=performance.now();invalidate();}});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;failure(Error('Graphics context lost'));});
}

async function start() {
  $('retry').onclick=()=>location.reload();
  film=filmPlayer(()=>{
    if(!ready)return;
    setPanel(null);lightWasMoving=moving;sweep(false);
  },()=>{
    if(!ready)return;
    if(lightWasMoving)sweep(true);invalidate();
  });
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.6:2));
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene=new T.Scene();scene.background=new T.Color(0x0b191e);
  camera=new T.PerspectiveCamera(36,1,.002,28);camera.position.set(0,0,4);
  controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.15;
  controls.zoomToCursor=true;controls.zoomSpeed=1.02;controls.rotateSpeed=.60;controls.panSpeed=.74;
  controls.screenSpacePanning=true;controls.addEventListener('change',()=>{containGalleryCamera();invalidate();});
  controls.addEventListener('start',()=>{
    clearTimeout(coastTimer);clearFlight();dragging=true;refreshGrid();
    for(const b of all('[data-view]'))b.setAttribute('aria-pressed','false');
  });
  controls.addEventListener('end',()=>{clearTimeout(coastTimer);coastTimer=setTimeout(()=>{dragging=false;refreshGrid();},185);});
  size();new ResizeObserver(size).observe(main);
  progress(10,'Lighting the gallery');
  const galleryLoad=loadRoom().then(g=>{progress(Math.max(48,$('progress').value),'Building the paint surface');return g;});
  const paintLoad=manifest().then(async m=>{model=m;progress(Math.max(27,$('progress').value),'Building the paint surface');const p=await readPass(m,4);progress(Math.max(70,$('progress').value),'Finishing the gallery');return p;});
  scene.environment=environment(renderer);rig=lighting(scene,renderer,mobile);
  const [loadedRoom,pass]=await Promise.all([galleryLoad,paintLoad]);
  room=loadedRoom;cache.set(4,pass);paint=buildPaint(model,pass);scene.add(room,buildStretcher(model),paint.group);
  $('sizeText').textContent=`${(model.width*100).toFixed(0)} × ${(model.height*100).toFixed(1)} cm`;
  $('strokesText').textContent=fmt.format(model.totalStrokes);$('peakText').textContent=(model.maxHeight*1000).toFixed(1)+' mm';
  progress(93,'Finishing the gallery');bind();passUI();chooseView('gallery',false);
  renderer.render(scene,camera);ready=true;progress(100,'The Starry Night');
  window.paintingViewer={scene,renderer,camera,controls,model,lights:rig,paint,room,pass:4,fullPoints:model.totalVertices,renderedPoints:paint.group.userData.points,stride,strokeCount:model.totalStrokes,setView:chooseView,setPass:changePass,setLight(a,e){lightAngle=a;lightHeight=e;updateLight();},invalidate};
  main.classList.remove('waiting');$('status').style.opacity='0';$('status').style.pointerEvents='none';
  statusTimer=setTimeout(()=>$('status').hidden=true,reduced?0:530);invalidate();
}
start().catch(failure);

