import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { makeGallery, makeSoftboxEnvironment } from './gallery-scene.js';
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('canvas');
const mobile=matchMedia('(max-width:760px)').matches,reducedMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
const state={ready:false,sweep:false,sweepAngle:135,clay:false,building:false,stride:mobile?2:1,passes:4,mode:'gallery',view:'gallery',framePending:false,lastFrame:0,tween:null};
let renderer,scene,camera,controls,key,fill,hemisphere,galleryRoom,paintGroup,paintMaterial,clayMaterial,ground,model,layerData=[];
$('detail').value=String(state.stride);$('gallery').classList.toggle('panel-hidden',mobile);$('openTools').setAttribute('aria-expanded',String(!mobile));
function status(text,detail,progress){$('loadingText').textContent=text;if(detail!==undefined)$('loadingDetail').textContent=detail;if(progress!==undefined)$('progress').value=progress;}
function reportError(error){console.error(error);$('loading').hidden=false;$('retry').hidden=false;$('progress').hidden=true;status('The painting could not load','Check your connection, then try again. This gallery needs a browser with WebGL 2.');}
function invalidate(){if(!state.framePending&&renderer){state.framePending=true;requestAnimationFrame(render);}}
function render(time){
 state.framePending=false;if(!renderer)return;const delta=Math.min((time-state.lastFrame)/1000||0,.05);state.lastFrame=time;
 if(state.sweep&&state.ready){state.sweepAngle+=delta*17;if(state.sweepAngle>180)state.sweepAngle-=360;$('azimuth').value=String(state.sweepAngle);updateLight(false);}
 if(state.tween){const p=Math.min(1,(time-state.tween.start)/state.tween.duration),e=p*p*(3-2*p);camera.position.lerpVectors(state.tween.from,state.tween.to,e);controls.target.lerpVectors(state.tween.targetFrom,state.tween.targetTo,e);camera.up.set(0,1,0);if(p===1)state.tween=null;}
 controls.update();renderer.render(scene,camera);if(state.sweep||state.tween)invalidate();
}
function resize(){if(!renderer)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();invalidate();}
function fitDistance(){const w=model?.width||1.31,h=model?.height||1.037;return Math.max(h*.5/Math.tan(THREE.MathUtils.degToRad(camera.fov*.5)),w*.5/Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))/camera.aspect)*1.24;}
function cameraTo(position,target,animate=true){if(animate&&!reducedMotion&&state.ready)state.tween={from:camera.position.clone(),to:position,targetFrom:controls.target.clone(),targetTo:target,start:performance.now(),duration:750};else{camera.position.copy(position);controls.target.copy(target);camera.up.set(0,1,0);controls.update();}invalidate();}
function setMode(mode,animate=true){
 if(!camera)return;state.mode=mode;galleryRoom.visible=mode==='gallery';$('gallery').classList.toggle('room-mode',mode==='gallery');resize();
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 if(mode==='gallery'){setLightingLook('gallery');focusShadows('gallery');controls.minAzimuthAngle=-.55;controls.maxAzimuthAngle=.55;controls.minPolarAngle=.90;controls.maxPolarAngle=1.72;controls.minDistance=1.3;controls.maxDistance=7;state.view='gallery';const fraction=mobile?.72:.30;const distance=Math.max(mobile?2.0:3.6,(model?.width||1.31)/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*camera.aspect*fraction));cameraTo(new THREE.Vector3(mobile?.08:.14,-.02,distance),new THREE.Vector3(0,mobile?-.08:-.30,0),animate);document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));}
 else{controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.minPolarAngle=0;controls.maxPolarAngle=Math.PI;controls.minDistance=.035;controls.maxDistance=8;setView('angle',animate,false);}
 renderer.shadowMap.needsUpdate=true;invalidate();
}
function setLightingLook(view){
 if(!key)return;
 if(view==='gallery'){key.intensity=1;fill.intensity=.30;hemisphere.intensity=.20;scene.environmentIntensity=.36;renderer.toneMappingExposure=1.08;$('elevation').value='22';}
 else if(view==='detail'){key.intensity=3.3;fill.intensity=.30;hemisphere.intensity=.22;scene.environmentIntensity=.28;renderer.toneMappingExposure=1.08;$('elevation').value='20';}
 else{key.intensity=2.8;fill.intensity=.55;hemisphere.intensity=.38;scene.environmentIntensity=.48;renderer.toneMappingExposure=1.08;}
 updateLight(false);
}
function focusShadows(view,target){
 if(!key)return;const extent=view==='detail'?.36:.85;
 if(view==='detail'&&target)key.target.position.copy(target);else key.target.position.set(0,0,0);
 Object.assign(key.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});key.shadow.camera.updateProjectionMatrix();updateLight(false);renderer.shadowMap.needsUpdate=true;
}
function setView(view,animate=true,switchMode=true){
 if(!camera)return;if(switchMode&&state.mode!=='artwork')setMode('artwork',false);state.view=view;const d=fitDistance();let position,target=new THREE.Vector3(0,0,.005);
 if(view==='front')position=new THREE.Vector3(0,0,d);else if(view==='detail'){target.set(-.015,.18,.006);position=new THREE.Vector3(target.x+.015,target.y-.219375,.152625);}else position=new THREE.Vector3(d*.18,d*.075,d*.96);
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));setLightingLook(view);focusShadows(view,target);cameraTo(position,target,animate);$('liveStatus').textContent=view==='detail'?'Close view of the overlapping paint strokes':`${view==='front'?'Front':'Angled'} view`;
}
function updateLight(schedule=true){if(!key)return;const a=THREE.MathUtils.degToRad(Number($('azimuth').value)),e=THREE.MathUtils.degToRad(Number($('elevation').value)),r=2.5;key.position.set(Math.cos(a)*Math.cos(e)*r,Math.sin(a)*Math.cos(e)*r,Math.sin(e)*r).add(key.target.position);$('azimuthValue').textContent=`${Math.round(Number($('azimuth').value))}°`;$('elevationValue').textContent=`${$('elevation').value}°`;renderer.shadowMap.needsUpdate=true;if(schedule)invalidate();}
function setSweep(enabled){state.sweep=enabled;if(enabled)state.sweepAngle=Number($('azimuth').value);$('sweep').setAttribute('aria-pressed',String(enabled));$('sweep').querySelector('span').textContent=enabled?'Pause the light':'Move the light';$('sweep').querySelector('path').setAttribute('d',enabled?'M8 5v14M16 5v14':'m9 5 10 7-10 7Z');state.lastFrame=performance.now();invalidate();}
function initialize(){
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene=new THREE.Scene();scene.background=new THREE.Color(0x102330);scene.environment=makeSoftboxEnvironment(renderer);scene.environmentIntensity=.75;
 camera=new THREE.PerspectiveCamera(38,1,.002,35);camera.layers.enable(1);controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.1;controls.zoomSpeed=.8;controls.rotateSpeed=.65;controls.panSpeed=.75;controls.screenSpacePanning=true;controls.addEventListener('change',invalidate);controls.addEventListener('start',()=>{state.tween=null;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));});controls.listenToKeyEvents(canvas);
 hemisphere=new THREE.HemisphereLight(0xf3f5f2,0x71817b,.65);scene.add(hemisphere);fill=new THREE.DirectionalLight(0xf3f5ff,.9);fill.layers.set(1);fill.position.set(.3,-.1,3);scene.add(fill);
 key=new THREE.DirectionalLight(0xfff0dc,2.8);key.layers.set(1);key.castShadow=true;key.shadow.mapSize.set(mobile?2048:4096,mobile?2048:4096);Object.assign(key.shadow.camera,{left:-.85,right:.85,top:.80,bottom:-.80,near:.1,far:5.5});key.shadow.bias=-.000002;key.shadow.normalBias=.000006;key.shadow.radius=2;scene.add(key,key.target);
 galleryRoom=makeGallery(scene);paintGroup=new THREE.Group();paintGroup.name='48,000 individual brushstrokes';scene.add(paintGroup);
 clayMaterial=new THREE.MeshPhysicalMaterial({color:0x8e8e89,roughness:.78,metalness:0,clearcoat:0,specularIntensity:.2,envMapIntensity:.15});
 paintMaterial=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:1,metalness:0,clearcoat:.08,clearcoatRoughness:.27,specularIntensity:.9,ior:1.48,bumpScale:.00010,envMapIntensity:.42});
 paintMaterial.onBeforeCompile=shader=>{
 shader.vertexShader='attribute float strokeFinish;\nvarying float vStrokeFinish;\n'+shader.vertexShader;
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStrokeFinish = strokeFinish;');
 shader.fragmentShader='varying float vStrokeFinish;\n'+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
 #if defined( USE_COLOR_ALPHA )
  diffuseColor.rgb = mix(vColor.rgb, diffuseColor.rgb, 0.28);
  diffuseColor.a *= vColor.a;
 #elif defined( USE_COLOR )
  diffuseColor.rgb = mix(vColor, diffuseColor.rgb, 0.28);
 #endif
 `);shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.92 + vStrokeFinish * 0.16), 0.19, 0.52);');};paintMaterial.customProgramCacheKey=()=> 'source-pigment-blend-28-v3-oil-atlas';
 new ResizeObserver(resize).observe(stage);resize();setMode('gallery',false);updateLight();
 canvas.addEventListener('dblclick',()=>setMode('artwork'));canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();state.ready=false;reportError(new Error('WebGL context lost'));status('The graphics connection was interrupted','Reload, then choose Balanced or Lightweight surface detail.');});canvas.addEventListener('webglcontextrestored',()=>location.reload());
}
async function fetchOK(url){const r=await fetch(url);if(!r.ok)throw new Error(`${url}: HTTP ${r.status}`);return r;}
async function fetchBinary(url){
 const buffer=await(await fetchOK(url)).arrayBuffer();
 if(url.endsWith('.gz')){
  const signature=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength));
  // Some hosts set Content-Encoding and the browser has already decompressed it.
  if(signature[0]===0x1f&&signature[1]===0x8b){
   if(typeof DecompressionStream==='undefined')throw new Error('This browser needs gzip decompression support to load the model.');
   return new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
 }
 return buffer;
}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function samples(n,step){const a=[];for(let v=0;v<n-1;v+=step)a.push(v);a.push(n-1);return a;}
const colorLUT=Array.from({length:256},(_,i)=>{const c=i/255;return Math.round((c<=.04045?c/12.92:((c+.055)/1.055)**2.4)*65535);});
function buildChunk(layer,start,count,step){
 const {rows:R,columns:C}=layer.meta,rs=samples(R,step),cs=samples(C,step),rCount=rs.length,cCount=cs.length,nPer=rCount*cCount,n=count*nPer;
 const positions=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Uint16Array(n*3),uv=new Float32Array(n*2),sourceUV=new Float32Array(n*2),oilUV=new Float32Array(n*2),strokeFinish=new Uint8Array(n),indices=new Uint16Array(count*(rCount-1)*(cCount-1)*6);
 const source=layer.positions,sx=model.width/65535,sy=model.height/65535,sz=model.maxHeight/65535;
 let face=0;
 for(let s=0;s<count;s++){
   const stroke=start+s,sourceBase=stroke*R*C*3,base=s*nPer,red=colorLUT[layer.colors[stroke*3]],green=colorLUT[layer.colors[stroke*3+1]],blue=colorLUT[layer.colors[stroke*3+2]];const finishHash=((stroke+1)*2654435761+layer.meta.id*374761393)>>>0;const finishVariant=(finishHash>>>24)&3;strokeFinish.fill((finishHash>>>16)&255,base,base+nPer);
   for(let ri=0;ri<rCount;ri++)for(let ci=0;ci<cCount;ci++){
     const r=rs[ri],c=cs[ci],i=base+ri*cCount+ci,o=i*3,src=sourceBase+(r*C+c)*3;
     positions[o]=source[src]*sx-model.width*.5;positions[o+1]=source[src+1]*sy-model.height*.5;positions[o+2]=source[src+2]*sz;
     const ra=Math.max(0,r-1),rb=Math.min(R-1,r+1),ca=Math.max(0,c-1),cb=Math.min(C-1,c+1),pc0=sourceBase+(r*C+ca)*3,pc1=sourceBase+(r*C+cb)*3,pr0=sourceBase+(ra*C+c)*3,pr1=sourceBase+(rb*C+c)*3;
     const ax=(source[pc1]-source[pc0])*sx,ay=(source[pc1+1]-source[pc0+1])*sy,az=(source[pc1+2]-source[pc0+2])*sz,bx=(source[pr1]-source[pr0])*sx,by=(source[pr1+1]-source[pr0+1])*sy,bz=(source[pr1+2]-source[pr0+2])*sz;
     let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const length=Math.hypot(nx,ny,nz);if(length>1e-12){nx/=length;ny/=length;nz/=length;}else{nx=0;ny=0;nz=1;}
     normals[o]=nx;normals[o+1]=ny;normals[o+2]=nz;colors[o]=layer.colorsPerVertex?colorLUT[layer.colors[src]]:red;colors[o+1]=layer.colorsPerVertex?colorLUT[layer.colors[src+1]]:green;colors[o+2]=layer.colorsPerVertex?colorLUT[layer.colors[src+2]]:blue;uv[i*2]=c/(C-1);uv[i*2+1]=r/(R-1);sourceUV[i*2]=source[src]/65535;sourceUV[i*2+1]=source[src+1]/65535;oilUV[i*2]=(finishVariant+(8+uv[i*2]*495)/512)/4;oilUV[i*2+1]=1-(layer.meta.id-1+(8+uv[i*2+1]*495)/512)/4;
   }
   for(let r=0;r<rCount-1;r++)for(let c=0;c<cCount-1;c++){const a=base+r*cCount+c,b=a+1,d=a+cCount;indices[face++]=a;indices[face++]=b;indices[face++]=d;indices[face++]=b;indices[face++]=d+1;indices[face++]=d;}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.setAttribute('uv1',new THREE.BufferAttribute(sourceUV,2));geometry.setAttribute('uv2',new THREE.BufferAttribute(oilUV,2));geometry.setAttribute('strokeFinish',new THREE.BufferAttribute(strokeFinish,1,true));geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.computeBoundingSphere();
 const mesh=new THREE.Mesh(geometry,state.clay?clayMaterial:layer.material);mesh.layers.set(1);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.strokeCount=count;mesh.userData.paintMaterial=layer.material;return mesh;
}
async function buildSurface(step){
 state.building=true;$('detail').disabled=true;$('loading').hidden=false;status('Laying the brushstrokes','Building four separate layers of paint',45);await nextFrame();
 paintGroup.traverse(o=>{if(o.isMesh)o.geometry.dispose();});paintGroup.clear();let renderedPoints=0,totalDone=0;
 for(const layer of layerData){if(!layer.material){layer.material=paintMaterial.clone();layer.material.onBeforeCompile=paintMaterial.onBeforeCompile;layer.material.customProgramCacheKey=paintMaterial.customProgramCacheKey;layer.material.needsUpdate=true;}const pass=new THREE.Group();pass.name=layer.meta.name;pass.userData.id=layer.meta.id;pass.visible=layer.meta.id<=state.passes;paintGroup.add(pass);const chunkSize=Math.floor(60000/(samples(layer.meta.rows,step).length*samples(layer.meta.columns,step).length));
  for(let start=0;start<layer.meta.count;start+=chunkSize){const count=Math.min(chunkSize,layer.meta.count-start);const mesh=buildChunk(layer,start,count,step);renderedPoints+=mesh.geometry.attributes.position.count;pass.add(mesh);totalDone+=count;status('Laying the brushstrokes',`${totalDone.toLocaleString()} of ${model.totalStrokes.toLocaleString()} individual strokes`,45+totalDone/model.totalStrokes*50);if(totalDone%chunkSize===0||start===0)await nextFrame();}
 }
 state.building=false;state.ready=true;$('detail').disabled=false;$('loading').hidden=true;renderer.shadowMap.needsUpdate=true;applyPasses();
 window.paintingViewer={dimensions:{width:model.width,height:model.height,maxHeight:model.maxHeight},fullPoints:model.totalVertices,renderedPoints,stride:step,strokeCount:model.totalStrokes,layers:paintGroup.children,renderer,scene,camera,controls,setView,setMode,setLight:(a,e)=>{$('azimuth').value=a;$('elevation').value=e;updateLight();}};
 $('liveStatus').textContent=`Painting ready. ${model.totalStrokes.toLocaleString()} individual brushstrokes.`;invalidate();
}
function applyPasses(){let count=0;for(const group of paintGroup.children){group.visible=group.userData.id<=state.passes;if(group.visible)group.traverse(o=>{count+=o.userData.strokeCount||0;});}renderer.shadowMap.needsUpdate=true;$('liveStatus').textContent=`Showing ${state.passes} paint ${state.passes===1?'pass':'passes'}, ${count.toLocaleString()} strokes.`;invalidate();}
function addCanvas(texture){
 const board=new THREE.Mesh(new THREE.BoxGeometry(model.width,model.height,.024),new THREE.MeshStandardMaterial({color:0xbbad91,roughness:.93}));board.layers.set(1);board.position.z=-.0121;board.castShadow=true;board.receiveShadow=true;scene.add(board);
 ground=new THREE.Mesh(new THREE.PlaneGeometry(model.width,model.height),new THREE.MeshStandardMaterial({map:texture,roughness:.70,metalness:0}));ground.userData.paintMaterial=ground.material;ground.layers.set(1);ground.position.z=model.baseHeight||.00015;ground.receiveShadow=true;scene.add(ground);
 const wood=new THREE.MeshStandardMaterial({color:0x977650,roughness:.73});const w=model.width-.025,h=model.height-.025;for(const [bw,bh,x,y]of[[w,.035,0,h/2-.0175],[w,.035,0,-h/2+.0175],[.035,h-.07,-w/2+.0175,0],[.035,h-.07,w/2-.0175,0]]){const bar=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,.018),wood);bar.layers.set(1);bar.position.set(x,y,-.033);bar.castShadow=true;bar.receiveShadow=true;scene.add(bar);}
}
async function load(){
 initialize();const galleryTexturesReady=galleryRoom.userData.texturesReadyPromise;galleryTexturesReady.catch(()=>{});status('Preparing the gallery','Loading the layered paint model',5);model=await(await fetchOK('./assets/layers/manifest.json')).json();if(!Array.isArray(model.layers)||model.layers.length!==4)throw new Error('Four brushstroke layers are required');
 let loaded=0;const texturePromise=new THREE.TextureLoader().loadAsync('./assets/layers/source-ground.jpg');const detailTexturePromise=new THREE.TextureLoader().loadAsync('./assets/layers/source-detail.jpg');const oilTexturesPromise=Promise.all(['oil-height.png','oil-roughness.png','oil-coat.png'].map(name=>new THREE.TextureLoader().loadAsync(`./assets/finish/${name}`)));
 layerData=await Promise.all(model.layers.map(async meta=>{const [p,c]=await Promise.all([fetchBinary(`./assets/layers/${meta.positions}`),fetchBinary(`./assets/layers/${meta.colors}`)]);const layer={meta,positions:new Uint16Array(p),colors:new Uint8Array(c),colorsPerVertex:model.colorsPer==='vertex'};if(layer.positions.length!==meta.count*meta.rows*meta.columns*3||layer.colors.length!==(layer.colorsPerVertex?meta.count*meta.rows*meta.columns*3:meta.count*3))throw new Error(`Invalid brushstroke data in pass ${meta.id}`);loaded++;status('Loading separate paint layers',`${loaded} of 4 passes received`,5+loaded/4*35);return layer;}));
 const [oilHeight,oilRoughness,oilCoat]=await oilTexturesPromise;for(const texture of [oilHeight,oilRoughness,oilCoat]){texture.channel=2;texture.colorSpace=THREE.NoColorSpace;texture.anisotropy=16;}paintMaterial.bumpMap=oilHeight;paintMaterial.roughnessMap=oilRoughness;paintMaterial.clearcoatMap=oilCoat;
 const detailTexture=await detailTexturePromise;detailTexture.colorSpace=THREE.SRGBColorSpace;detailTexture.channel=1;detailTexture.anisotropy=16;paintMaterial.map=detailTexture;paintMaterial.needsUpdate=true;const texture=await texturePromise;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=16;await galleryTexturesReady;invalidate();addCanvas(texture);
 $('actualRelief').textContent=(model.maxHeight*1000).toFixed(2)+' mm';$('pointCount').textContent=`${(model.totalVertices/1e6).toFixed(2)} million points`;$('strokeCount').textContent=Number(model.totalStrokes).toLocaleString();$('dimensions').textContent=`${(model.width*100).toFixed(0)} × ${(model.height*100).toFixed(1)} cm`;setMode('gallery',false);await buildSurface(state.stride);
}
$('retry').addEventListener('click',()=>location.reload());$('azimuth').addEventListener('input',()=>{setSweep(false);updateLight();});$('elevation').addEventListener('input',()=>updateLight());$('sweep').addEventListener('click',()=>setSweep(!state.sweep));
$('clay').addEventListener('click',()=>{if(!state.ready)return;state.clay=!state.clay;$('clay').setAttribute('aria-pressed',String(state.clay));$('clay').textContent=state.clay?'Restore paint colors':'Show unpainted surface';paintGroup.traverse(o=>{if(o.isMesh)o.material=state.clay?clayMaterial:o.userData.paintMaterial;});if(ground){ground.visible=true;ground.material=state.clay?clayMaterial:ground.userData.paintMaterial;}invalidate();});
$('layers').addEventListener('change',()=>{state.passes=Number($('layers').value);if(state.ready)applyPasses();});$('detail').addEventListener('change',()=>{if(!state.ready||state.building)return;state.stride=Number($('detail').value);buildSurface(state.stride).catch(reportError);});
for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>setView(b.dataset.view));for(const b of document.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>setMode(b.dataset.mode));
$('reset').addEventListener('click',()=>{setSweep(false);$('azimuth').value='135';$('elevation').value='50';state.passes=4;$('layers').value='4';applyPasses();updateLight();setMode('gallery');});
function toggleTools(force){const hidden=force===undefined?!$('gallery').classList.contains('panel-hidden'):!force;$('gallery').classList.toggle('panel-hidden',hidden);$('openTools').setAttribute('aria-expanded',String(!hidden));if(hidden)$('openTools').focus();}
$('closeTools').addEventListener('click',()=>toggleTools(false));$('openTools').addEventListener('click',()=>toggleTools());$('immerse').addEventListener('click',()=>{$('gallery').classList.add('immersive');$('restore').hidden=false;$('restore').focus();});$('restore').addEventListener('click',()=>{$('gallery').classList.remove('immersive');$('restore').hidden=true;$('immerse').focus();});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('gallery').requestFullscreen();}catch{$('liveStatus').textContent='Fullscreen is unavailable in this browser.';}});if(!document.fullscreenEnabled)$('fullscreen').hidden=true;document.addEventListener('fullscreenchange',()=>{$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');resize();});
$('aboutOpen').addEventListener('click',()=>$('about').showModal());$('aboutClose').addEventListener('click',()=>$('about').close());$('about').addEventListener('click',event=>{if(event.target===$('about')){const r=$('about').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('about').close();}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('gallery').classList.contains('immersive'))$('restore').click();});document.addEventListener('visibilitychange',()=>{if(document.hidden)setSweep(false);});load().catch(reportError);


















