import * as T from 'three';
import {views,urlFor,vistaCamera,panoramas} from './cycles.js';
import {graphics,pixelRatio,choices} from './graphics.js';
import {textures} from './textures.js';
import {prepare} from './detail.js';
import {studio} from './studio.js';
import {buildColosseum} from './colosseum.js';
import {buildArch} from './arches.js';
import {buildForum} from './forum.js';
import {surfaces,shadeStone,landscape} from './surfaces.js';
import {masonry} from './masonry.js';
import {piazza} from './piazza.js';
import {groves} from './groves.js';
import {people} from './people.js';
import {traffic,swifts} from './traffic.js';
import {skylight} from './visibility.js';
import {daylight,lens} from './daylight.js';
import {places,atlas,frame} from './places.js';
import {limit,mix,cos,sin,PI,hypot,abs,floor,collisions,home,titus} from './terrain.js';
const $=key=>document.querySelector(key),loading=$('#loading'),status=$('#loading span');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const placeNames=places.map(x=>x.id);
let timer;
function notice(s){
 const n=$('#notice');n.textContent=s;n.classList.add('show');clearTimeout(timer);
 timer=setTimeout(()=>n.classList.remove('show'),2850)
}
function pressed(id,flag){
 const e=$(id);e.classList.toggle('active',flag);e.setAttribute('aria-pressed',String(flag))
}
function failed(error){
 console.error(error);
 loading.style.opacity=1;loading.style.pointerEvents='auto';loading.hidden=false;
 $('#loading strong').textContent='The valley couldn’t load';
 status.textContent='Check your connection and that 3D graphics are enabled.';
 const b=document.createElement('button');b.className='primary-action';b.textContent='Try again';b.onclick=()=>location.reload();loading.append(b)
}
async function start(){
 const compact=matchMedia('(pointer:coarse)').matches||innerWidth<680;
 const city=fetch('./assets/district.json').then(r=>r.json());
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.135,3000);
 const renderer=new T.WebGLRenderer({powerPreference:'high-performance',alpha:false,antialias:false});
 const surface=renderer.domElement;$('#scene').append(surface);
 const quality=graphics(renderer,compact);
 const film=lens(renderer,camera,compact);
 const pano=panoramas(renderer,camera,compact,()=>quality.level);
 const develop=studio(surface,notice);
 let first=pano.load(views[0]).catch(()=>false);
 let view=views[0],request=0,opening=false,fade=0,swapDeadline=0;
 const mouse=matchMedia('(pointer:fine)').matches;
 let bufferKey='';
 function resize(){
   camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();bufferKey=''
 }
 function syncGraphics(panoramic){
   const q=quality.level,key=[innerWidth,innerHeight,devicePixelRatio,q,quality.relief,panoramic].join('/');
   if(key===bufferKey)return;
   const ratio=pixelRatio(q,compact,innerWidth,innerHeight,devicePixelRatio,panoramic,quality.relief);
   renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio);
   if(!panoramic)film.resize(q);
   pano.invalidate();bufferKey=key
 }
 resize();
 let complete;
 const loaded=new Promise(ok=>complete=ok);
 T.DefaultLoadingManager.onLoad=()=>complete();
 T.DefaultLoadingManager.onProgress=(url,n,total)=>{loading.style.setProperty('--percent',Math.min(94,n/total*91)+'%')};
 T.DefaultLoadingManager.onError=url=>console.warn('Missing material',url);
 const data=await city,canStand=collisions(data);
 const materials=textures(quality.level);
 const mats=surfaces(materials);landscape(scene,mats,materials);
 buildColosseum(scene,mats).traverse(o=>{if(o.material)o.material.side=T.DoubleSide});
 buildArch(scene,mats,'constantine',new T.Vector3(home[0],0,home[1]),materials);
 buildArch(scene,mats,'titus',new T.Vector3(titus[0],7.1,titus[1]),materials);
 buildForum(scene,mats);
 const lamps=masonry(scene,mats,data);
 piazza(scene,mats);
 const night={value:0};
 const needles=groves(scene,mats,data);shadeStone(scene,mats,night);
 const light=daylight(scene,renderer,compact,lamps,materials);
 scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh){o.updateMatrix();o.matrixAutoUpdate=false}});
 const map=atlas(data,p=>visit(p.id,mode));
 status.textContent='Lighting the stonework…';
 await Promise.all([loaded,skylight(scene).catch(err=>console.warn('Using dynamic light only',err))]);
 const detail=prepare(scene);
 surface.addEventListener('webglcontextrestored',()=>{
   bufferKey='';light.refresh();quality.pause()
 });
 let active=places[0],mode='walk',time='golden',walking=true,closeView=false;
 let pos=new T.Vector3(),yaw=0,pitch=0,fov=45,aimY=0,aimP=0;
 let anim=null,tour=null,saved=null,walkPhase=0,moving=0,scroll=0,autoStep=0;
 const keys=new Set(),pad={x:0,y:0},velocity=new T.Vector3();
 const transition=$('#veil');
 const buttons=new Map();
 const dirDiff=d=>Math.atan2(sin(d),cos(d));
 function announce(p,m){
   active=p;mode=m;walking=mode!=='aerial';
   document.body.classList.toggle('panorama',mode==='cycles');
   for(const [k,b] of buttons){b.classList.toggle('active',p===k);b.setAttribute('aria-current',String(p===k))}
   $('#location-title').textContent=p.name;
   pressed('#cycles',mode==='cycles');pressed('#walk',mode==='walk');pressed('#aerial',!walking)
 }
 function unmove(){keys.clear();velocity.set(0,0,0);scroll=autoStep=moving=0;pad.x=pad.y=0;$('#stick span').style.transform=''}
 function setCamera(a){
   pos.set(a[0],a[1],a[2]);
   const X=a[3]-a[0],Z=a[5]-a[2];
   yaw=aimY=Math.atan2(X,-Z);pitch=aimP=Math.atan2(a[4]-a[1],hypot(X,Z));fov=a[6]
 }
 function orient(){
   const bob=walking&&!reduce?Math.min(moving*.6,1):0;
   camera.position.copy(pos);camera.position.y+=sin(walkPhase*2)*.027*bob;
   camera.rotation.set(pitch,-yaw,sin(walkPhase)*.005*bob,'YXZ');
   if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 }
 // A quality change must not interrupt a drag or replace a newer viewpoint.
 let refreshing=null,failedTier='';
 async function refreshPanorama(){
   if(mode!=='cycles'||opening||anim||pano.matches(view))return;
   const key=view.id+'/'+quality.level+'/'+request;
   if(failedTier===key||refreshing?.key===key)return refreshing?.job;
   const v=view;
   const job=pano.load(v).then(tex=>{
     if(!tex)return;
     if(mode==='cycles'&&!opening&&!anim&&key===view.id+'/'+quality.level+'/'+request){
       pano.show(v,tex);failedTier=''
     }else pano.dispose(tex)
   }).catch(()=>{failedTier=key;notice('Keeping the current panorama. Try again when connected.')})
     .finally(()=>{if(refreshing?.job===job)refreshing=null});
   refreshing={key,job};return job
 }
 function draw(t,dt=0){
   const panoramic=mode==='cycles';
   syncGraphics(panoramic);orient();
   const now=performance.now(),q=quality.level;
   materials.frame(q,now,quality.automatic);
   const still=develop?.(camera,time,!panoramic&&!tour&&!anim&&now>=fade&&!dialog.open);
   if(panoramic){
     if(!pano.matches(view)&&!refreshing)refreshPanorama();
     pano.draw()
   }
   else if(!still){
     camera.updateMatrixWorld();
     detail(camera,q);light.quality(q);
     if(!reduce){needles(t);birds(t)}
     cars(reduce?0:t,night.value,camera,q);
     updatePeople(reduce?0:t,reduce?0:dt,camera,q);
     light.frame(camera,t,walking);film.render(scene);
     if(now<fade)pano.draw(Math.min(1,(fade-now)/370));
     else if(q===0&&!anim&&!opening)pano.release()
   }
   map(pos.x,pos.z,yaw,active);
   return !panoramic&&!still&&!anim&&!opening&&(!tour||Math.min(tour.age,shots[tour.i][2]-tour.age)>.52)&&now>=fade&&!document.hidden&&!dialog.open&&
     !(develop&&$('#develop').classList.contains('busy'))
 }
 function cancelTour(save=false){
   if(save&&tour)saved={...tour};else if(!save)saved=null;
   tour=null;transition.style.opacity=0;pressed('#tour',false);$('#tour span').textContent=saved?'Resume tour':'Play tour';
   $('#tour').title=saved?'Resume tour':'Play tour'
 }
 // Cross hills and large height changes behind a short optical fade.
 function setLight(name){
   time=name;night.value=name==='blue'?1:0;light.set(name);
   for(const el of document.querySelectorAll('[data-light]'))el.classList.toggle('active',el.dataset.light===name)
 }
 function stopLoad(){
   request++;opening=false;$('#progress').hidden=true;
   clearTimeout(swapDeadline);
 }
 function walkFromHere(){
   stopLoad();
   if(mode!=='cycles')return;
   fade=reduce?0:performance.now()+370;announce(active,'walk');
 }
 function resetView(){
   if(mode==='cycles')return openView(view);
   visit(active.id)
 }
 async function openView(v,cut=false,initial=false,keepAngle=false){
   dropTransition();stopLoad();cancelTour();unmove();
   const version=request;
   opening=true;
   swapDeadline=setTimeout(()=>{if(opening)$('#progress').hidden=false},250);
   let tex;
   try{
     tex=initial?await first:await pano.load(v);
     if(tex===false)throw new Error('No opening panorama')
   }catch(e){
     if(version!==request)return;
     stopLoad();notice('Panorama unavailable. Exploring in Walk mode.');
     visit(v.place,'walk',true);return
   }
   if(version!==request){if(tex)pano.dispose(tex);return}
   stopLoad();
   const p=places.find(p=>p.id===v.place);
   const go=()=>{
     fade=0;view=v;pano.show(v,tex);setLight(v.light);announce(p,'cycles');closeView=v.near;
     if(!keepAngle)setCamera(vistaCamera(v,camera.aspect));
     $('#view-title').textContent=v.name;
     $('#view-tip').textContent=mouse?'Drag to look · WASD to walk':'Drag to look · Double-tap to walk';
     const k=views.indexOf(v);
     $('#next').title=views[(k+1)%views.length].name;
     $('#prev').title=views[(k+views.length-1)%views.length].name;
   };
   if(cut||reduce)go();
   else anim={go,age:0,duration:.56,swapped:false,discard:()=>{if(tex)pano.dispose(tex)}}
 }
 function dropTransition(){
   if(anim&&!anim.swapped)anim.discard?.();
   anim=null;transition.style.opacity=0
 }
 function visit(id,m=mode,cut=false){
   const p=places.find(p=>p.id===id);if(!p)return;
   dropTransition();stopLoad();fade=0;
   if(m==='cycles'||m==='near'&&mode==='cycles'){
     const options=views.filter(v=>v.place===id&&v.near===(m==='near'));
     return openView((m==='near'&&options.find(v=>v.light===time))||options[0],cut);
   }
   cancelTour();unmove();
   const next=frame(p,m,camera.aspect);
   const go=()=>{announce(p,m==='near'?'walk':m);closeView=m==='near';setCamera(next)};
   if(cut||reduce)go();
   else anim={go,age:0,duration:.59,swapped:false};
 }
 function interact(){
   if(anim){if(!anim.swapped)anim.go();transition.style.opacity=0;anim=null}
   if(opening)stopLoad();
   if(tour||saved)cancelTour();
   $('#hint').classList.add('used')
 }
 function steer(dt){
   const held=k=>keys.has(k)?1:0;
   const run=held('ShiftLeft')||held('ShiftRight');
   aimY+=(held('ArrowRight')-held('ArrowLeft'))*dt*1.41;
   aimP=limit(aimP+(held('PageUp')-held('PageDown'))*dt,-1.43,1.36);
   const ease=1-Math.exp(-15*dt);
   yaw+=dirDiff(aimY-yaw)*ease;pitch+=(aimP-pitch)*ease;
   let forward=held('KeyW')-held('KeyS')+held('ArrowUp')-held('ArrowDown')+pad.y+(autoStep>0?1:0),
       side=held('KeyD')-held('KeyA')+pad.x,up=held('KeyE')-held('KeyQ');
   if(mode==='cycles'&&(forward||side||Math.abs(scroll)>.0001))walkFromHere();
   autoStep=Math.max(0,autoStep-dt);
   const rate=(walking?(run?6.55:2.6):(run?63:20))/Math.max(1,hypot(forward,side,up));
   const zstep=scroll*(1-Math.exp(-7.4*dt));scroll-=zstep;
   const front=(forward*rate+(dt?zstep/dt:0)),flat=walking?front:front*cos(pitch);
   const dx=sin(yaw)*flat+cos(yaw)*side*rate,dz=-cos(yaw)*flat+sin(yaw)*side*rate,dy=up*rate+front*sin(pitch);
   const smooth=1-Math.exp(-dt*(walking?14:8));
   velocity.x=mix(velocity.x,dx,smooth);velocity.y=mix(velocity.y,dy,smooth);velocity.z=mix(velocity.z,dz,smooth);
   const stepX=velocity.x*dt,stepZ=velocity.z*dt;
   if(walking){
     let count=Math.ceil(hypot(stepX,stepZ)/.12);
     const legal=(x,z)=>canStand(x,z)&&abs(floor(x,z)-floor(pos.x,pos.z))<.83;
     for(let j=0;j<count;j++){
       if(legal(pos.x+stepX/count,pos.z))pos.x+=stepX/count;
       if(legal(pos.x,pos.z+stepZ/count))pos.z+=stepZ/count;
     }
     pos.y=mix(pos.y,floor(pos.x,pos.z)+1.68,1-Math.exp(-dt*15));
     moving=hypot(velocity.x,velocity.z);walkPhase+=dt*Math.min(moving*3.4,13);
   }else{
     pos.x=limit(pos.x+stepX,-580,360);pos.z=limit(pos.z+stepZ,-415,310);
     pos.y=limit(pos.y+velocity.y*dt,floor(pos.x,pos.z)+3.7,365)
   }
   if(hypot(stepX,stepZ)>.0002){
     let dist=p=>hypot(pos.x-p.at[0],pos.z-p.at[1])-(p===places[0]?56:p===places[4]?23:p===places[2]?19:0);
     let nearest=places.reduce((a,b)=>dist(a)<dist(b)?a:b);
     if(nearest!==active&&dist(active)-dist(nearest)>19&&dist(nearest)<78){closeView=false;announce(nearest,mode)}
   }
 }
 // The five monuments are filmed along eight independent camera tracks.
 const shots=[
   [0,'aerial',15,[-135,70,-158,5,17,-2,45],[30,55,-163,0,18,-5,47]],
   [0,'walk',12,[-114,1.70,-61,-77,15,-34,62],[-101,1.7,-52,-69,15,-40,67]],
   [1,'walk',12,[-152,1.7,74,-128,11,50,57],[-135,1.7,78,-127,10.9,50,59]],
   [2,'aerial',11,[-132,38,5,-209,16,-69,41],[-90,41,-45,-210,17,-73,40]],
   [2,'walk',10,[-152,10.84,-54,-208,17,-74,39],[-170,10.84,-60,-208,17,-74,46]],
   [3,'walk',12,[-278,9.47,-40,-302,14.7,-51,52],[-288,8.81,-45,-302,15.3,-51,68]],
   [4,'walk',12,[-340,7.24,-154,-324,19,-192,57],[-347,7.24,-170,-314,20,-193,68]],
   [0,'aerial',16,[69,118,106,0,18,0,52],[169,99,3,0,18,0,45]]
 ];
 function play(){
   if(tour){cancelTour(true);return}
   stopLoad();dropTransition();fade=0;closeView=false;unmove();tour=saved||{i:0,age:0};saved=null;
   pressed('#tour',true);$('#tour span').textContent=$('#tour').title='Pause tour'
 }
 function track(dt){
   tour.age+=dt;
   if(tour.age>=shots[tour.i][2]){tour.age-=shots[tour.i][2];tour.i++}
   if(tour.i===shots.length){visit('colosseum','walk',true);return}
   const [index,m,length,a,b]=shots[tour.i];
   if(active!==places[index]||mode!==m)announce(places[index],m);
   const u=tour.age/length,r=u*.62+.38*u*u*(3-2*u);
   let shot=a.map((v,i)=>mix(v,b[i],r));
   if(tour.i===0)shot[2]-=sin(r*PI)*21;
   if(tour.i===7){shot[2]+=sin(r*PI)*15;shot[0]+=sin(r*PI)*13}
   if(m==='walk')shot[1]=floor(shot[0],shot[2])+1.68;
   shot[6]+=limit((1.3-camera.aspect)*17,0,19);
   setCamera(shot);transition.style.opacity=limit(1-Math.min(tour.age,length-tour.age)*1.94,0,1)
 }
 for(const p of places){
   const b=document.createElement('button');b.className='landmark';
   b.innerHTML='<img alt=""><span><strong>'+p.name+'</strong><small>'+p.date+'</small></span>';
   b.querySelector('img').src=urlFor(views.find(v=>v.place===p.id),true);
   b.onclick=()=>visit(p.id);buttons.set(p,b);$('#landmarks').append(b);
 }
 const stepView=d=>openView(views[(views.indexOf(view)+d+views.length)%views.length]);
 $('#prev').onclick=()=>stepView(-1);$('#next').onclick=()=>stepView(1);
 $('#cycles').onclick=()=>{
   if(mode==='cycles')return resetView();
   const distance=v=>hypot(pos.x-v.at[0],pos.y-v.at[1],pos.z-v.at[2]);
   const group=views.filter(v=>v.place===active.id&&(v.light!=='blue'||time==='blue')).sort((a,b)=>Number(b.light===time)-Number(a.light===time));
   openView(walking?group.reduce((v,b)=>distance(v)<=distance(b)?v:b):group[0])
 };
 $('#walk').onclick=()=>{if(mode==='cycles'){interact();walkFromHere()}else visit(active.id,'walk')};
 $('#aerial').onclick=()=>visit(active.id,'aerial');
 $('#tour').onclick=play;
 $('#reset').onclick=resetView;
 $('.brand').onclick=e=>{e.preventDefault();visit('colosseum','cycles')};
 addEventListener('resize',()=>{
   if(mode==='cycles'){resize();fov=vistaCamera(view,camera.aspect)[6];return}
   const old=camera.aspect,kind=closeView?'near':mode,defaultView=frame(active,kind,old);
   const pristine=pos.distanceTo(new T.Vector3(...defaultView.slice(0,3)))<.01&&!tour&&!saved;
   resize();
   if(!tour&&!saved){
     const next=frame(active,kind,camera.aspect);
     if(pristine&&!$('#hint').classList.contains('used'))setCamera(next);
     else fov=next[6]
   }
 });
 for(let b of document.querySelectorAll('[data-light]')){
   b.onclick=()=>{
     interact();
     if(mode==='cycles'&&time!==b.dataset.light){
       const matched=views.find(v=>v.light===b.dataset.light&&v.at[0]===view.at[0]&&v.at[2]===view.at[2]);
       if(matched)return openView(matched,false,false,true);
       walkFromHere();notice('Switched to Walk for the new light.')
     }
     setLight(b.dataset.light)
   }
 }
 const sound=new Audio();sound.preload='none';sound.src='./assets/labicana.mp3';sound.loop=true;sound.volume=.45;
 $('#sound').onclick=async()=>{
   if(sound.paused)try{await sound.play()}catch(e){notice('Sound could not start. Tap the speaker to try again.')}
   else sound.pause();
   pressed('#sound',!sound.paused)
 };
 function hide(on){document.body.classList.toggle('immersive',on);if(on)$('#scene').focus()}
 $('#hide').onclick=()=>hide(true);$('#show').onclick=()=>hide(false);
 $('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{hide(true);notice('Fullscreen is unavailable in this window. Use the eye to restore controls.')}};
 if(!document.fullscreenEnabled)$('#fullscreen').hidden=true;
 document.addEventListener('fullscreenchange',()=>pressed('#fullscreen',!!document.fullscreenElement));
 const dialog=$('#info'),content=$('#info-content');
 function openDialog(html){
   if(tour)cancelTour(true);unmove();content.innerHTML=html;
   dialog.showModal();dialog.scrollTop=0
 }
 $('#close-info').onclick=()=>dialog.close();
 dialog.onclick=e=>{const r=dialog.getBoundingClientRect();if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()};
 $('#details').onclick=()=>{
   const p=active;
   openDialog(`<div class="eyebrow">${p.type} · ${p.date}</div><h2>${p.name}</h2>
    <p>${p.detail}</p><div class="fact-grid"><div><span>Scale</span><strong>${p.scale}</strong></div></div>
    <a target="_blank" rel="noopener" href="${p.source}">Read the monument guide ↗</a>
    <div class="detail-views"><button class="primary-action closer" aria-label="Closer look at ${p.subject}"><span>Closer look</span><small>${p.subject}</small></button>
    <button class="switch-view">${walking?'See from above':'Visit on foot'}</button></div>`);
   $('.closer').onclick=()=>{dialog.close();visit(p.id,'near')};
   $('.switch-view').onclick=()=>{dialog.close();visit(p.id,walking?'aerial':'walk')}
 };
 $('#help').onclick=()=>openDialog(`<div class="eyebrow">Roma · Italy</div><h2>Exploring the valley</h2>
 <p>Cycles opens 14 full-circle views rendered in Blender. Drag to look around. Use the chevrons or the [ and ] keys to move between them. At the piazza and under the Colosseum’s arcades, use the sun to switch between golden hour and blue hour. Other changes of light continue in Walk.</p>
 <p>Start walking from a panorama with WASD, a scroll, a pinch or a double-tap. Walk keeps your position and direction. Choose Cycles to visit the closest rendered view of the selected landmark.</p>
 ${develop?'<p>On this computer, Blender also renders the scene when you stop moving in Walk or Aerial. A quick pass is followed by a sharper render. Use the Cycles button at top right to pause this feature. Choose Render still once the view is ready. You can continue exploring while it renders. Choose Save still to download the most recent photo.</p>':''}
 <p>Choose a landmark under Places or tap its name on the expanded map. Walk puts you at eye level. Aerial lets you move over the rooftops. Open the information button beside a name and choose Closer look to examine a detail.</p>
 <ul><li>Drag to look around. Scroll or pinch to move.</li><li>Use W A S D to roam, or use the thumb control on touchscreens. Double-tap to step forward.</li><li>Hold Shift for speed. In Aerial, E climbs and Q descends.</li><li>Use the arrow keys to turn and move. Page Up and Page Down tilt the view.</li><li>Press H to hide controls and Esc to restore them. R resets your view.</li></ul>
 <p>Play tour follows a 100-second route through all five monuments. Pause to stay where you are. Use the sun to change the light and the speaker for local sounds.</p>
 <h3>About this reconstruction</h3><p>The model follows present-day streets and surviving architecture. Elevations, landscaping, building heights and some ruins are interpretations. Certain reliefs repeat, and the spoils panel uses a cast. Paths and barriers don’t represent visitor access. The gates at Constantine are open here so you can walk under the arch.</p>
 <img class="reference-photo" src="./assets/rome-aerial.jpg" alt="Aerial photograph of the Colosseum showing the surviving northern exterior">
 <p class="photo-credit">Colosseum, September 2021. <a href="https://commons.wikimedia.org/wiki/File:Rom_Colosseum_Sept_2021_3.jpg" target="_blank" rel="noopener">Kasa Fue</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, resized.</p>
 <h3>Graphics</h3><p>Open the sliders in the upper right to choose a graphics setting. On a small screen, open the three dots first. Auto adjusts detail during Walk, Aerial and the tour. Choose Ultra, Balanced or Lite to keep a fixed setting on this device. Lite also loads smaller Cycles panoramas.</p>
 <h3>Credits</h3><p class="photo-credit">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="./assets/district.json" target="_blank" rel="noopener">Local extract, ODbL 1.0</a>. <a href="./assets/arches/credits.txt" target="_blank" rel="noopener">Relief photographers and licenses</a>. <a href="./assets/surfaces/credits.txt" target="_blank" rel="noopener">Materials and skies by Poly Haven</a>. Animated visitors by <a href="https://vinish.dev/free-3d-models/casual-people" target="_blank" rel="noopener">vinish.dev</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, recolored, scaled and placed on walking routes. Via Labicana field recording by <a href="https://freesound.org/people/alesonica/sounds/341684/" target="_blank" rel="noopener">alesonica</a> · CC0. Built with <a href="./vendor/THREE-LICENSE.txt" target="_blank" rel="noopener">Three.js</a> and Blender Cycles. Walk and Aerial use WebGL for motion. In the panoramas, the visitors and vegetation are still.</p>`);
 const pointers=new Map();
 let lastTap=0;
 surface.onpointerdown=e=>{
   if(e.button!==0)return;
   interact();surface.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,at:performance.now()})
 };
 surface.onpointermove=e=>{
   const v=pointers.get(e.pointerId);if(!v)return;
   const dx=e.clientX-v.x,dy=e.clientY-v.y;
   v.moved+=hypot(dx,dy);
   if(pointers.size===1){
     const speed=fov*.01745/Math.min(850,Math.max(335,innerHeight))*(e.pointerType==='touch'?1.45:1.05);
     aimY-=dx*speed;aimP=limit(aimP+dy*speed,-1.43,1.42)
   }else{
     const w=[...pointers.values()].find(k=>k!==v);
     scroll+=((hypot(e.clientX-w.x,e.clientY-w.y)-hypot(v.x-w.x,v.y-w.y)))*(walking?.038:.22)
   }
   v.x=e.clientX;v.y=e.clientY
 };
 surface.onpointerup=e=>{
   const v=pointers.get(e.pointerId);pointers.delete(e.pointerId);
   if(v&&performance.now()-v.at<290&&v.moved<8){
     if(performance.now()-lastTap<380)autoStep=walking?1.14:.76;lastTap=performance.now()
   }
 };
 surface.onlostpointercapture=surface.onpointercancel=e=>pointers.delete(e.pointerId);
 surface.onwheel=e=>{e.preventDefault();interact();scroll=limit(scroll-limit(e.deltaY*(e.deltaMode===1?16:1),-145,145)*(walking?.015:.108),-54,54) };
 const stick=$('#stick');
 function shift(e){
   const b=stick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,r=b.width*.32;
   pad.x=x/Math.max(r,hypot(x,y));pad.y=-y/Math.max(r,hypot(x,y));
   $('#stick span').style.transform='translate('+pad.x*r+'px,'+(-pad.y*r)+'px)'
 }
 stick.onpointerdown=e=>{interact();stick.setPointerCapture(e.pointerId);shift(e)};
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))shift(e)};
 stick.onlostpointercapture=()=>{pad.x=pad.y=0;$('#stick span').style.transform=''};
 const motion=['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','ShiftLeft','ShiftRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'];
 addEventListener('keydown',e=>{
   if(e.defaultPrevented||dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.code==='Escape'){hide(false);if(tour)cancelTour(true);return}
   if(e.code==='KeyH'&&!e.repeat)hide(!document.body.classList.contains('immersive'));
   if(e.code==='KeyR'&&!e.repeat)resetView();
   if(mode==='cycles'&&!e.repeat&&['BracketLeft','BracketRight'].includes(e.code))stepView(e.code==='BracketRight'?1:-1);
   if(motion.includes(e.code)){e.preventDefault();interact();keys.add(e.code)}
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 addEventListener('blur',()=>{pointers.clear();unmove()});
 await openView(views[0],true,true);first=null;
 const updatePeople=people(scene,light.direction);
 const cars=traffic(scene,data,light.direction),birds=swifts(scene);
 draw(0);
 let t=0,last=performance.now();
 async function setGraphics(setting){
   if(!choices.includes(setting))throw new Error('Choose Auto, Ultra, Balanced or Lite.');
   quality.choose(setting);
   failedTier='';
   if(mode==='cycles')await refreshPanorama();
   draw(t)
 }
 for(const b of document.querySelectorAll('[data-graphics]'))b.onclick=()=>setGraphics(b.dataset.graphics);
 document.addEventListener('visibilitychange',()=>{last=performance.now()});
 function animate(now){
   const elapsed=limit((now-last)/1000,0,.55),dt=Math.min(.1,elapsed);t+=dt;last=now;
   if(anim){
     anim.age+=dt;let u=limit(anim.age/anim.duration,0,1);
     transition.style.opacity=1-abs(2*u-1);
     if(!anim.swapped&&u>=.5){anim.go();anim.swapped=true}
     if(u>=1)anim=null
   }else if(tour)track(elapsed);
   else if(!dialog.open)steer(dt);
   if(!sound.paused)sound.volume=mix(sound.volume,walking?.77:.36,dt*1.5);
   quality.tick(now,draw(t,dt));requestAnimationFrame(animate)
 }
 loading.style.setProperty('--percent','100%');loading.style.opacity=0;loading.style.pointerEvents='none';
 setTimeout(()=>loading.hidden=true,620);
 requestAnimationFrame(animate);
 const getState=()=>({landmark:active.id,mode,position:camera.position.toArray(),lighting:time,touring:!!tour,panorama:mode==='cycles'?view.id:null,
    graphics:{...quality.state(),...materials.state(),width:surface.width,height:surface.height,smallPanorama:mode==='cycles'&&pano.small}});
 window.rome={getState,visit,landmarks:places};
 const ctx=document.modelContext;
 if(ctx?.registerTool){
   const controller=new AbortController();
   const actions=[
     {name:'get_rome_exploration_state',title:'Read current Rome view',description:'Return the selected landmark, lighting, exploration mode, camera location and graphics quality.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:false},execute:getState},
     {name:'set_rome_graphics',title:'Set Rome graphics quality',description:'Choose automatic graphics scaling or a fixed quality level. Saves this preference in the current browser.',inputSchema:{type:'object',properties:{setting:{type:'string',enum:choices}},required:['setting'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute:async a=>{
       await setGraphics(a?.setting);return getState()
     }},
     {name:'navigate_rome_landmark',title:'Visit a Rome landmark',description:'Change the visible viewpoint in the Colosseum valley.',inputSchema:{type:'object',properties:{landmark:{type:'string',enum:placeNames},mode:{type:'string',enum:['walk','aerial','cycles']}},required:['landmark','mode'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute:async a=>{
       if(!a||!placeNames.includes(a.landmark)||!['aerial','walk','cycles'].includes(a.mode))throw new Error('Choose a listed landmark and Walk, Aerial or Cycles mode.');
       if(dialog.open)dialog.close();await visit(a.landmark,a.mode,true);draw(t);return getState()
     }}
   ];
   for(const tool of actions)try{Promise.resolve(ctx.registerTool(tool,{signal:controller.signal})).catch(()=>{})}catch{}
   addEventListener('pagehide',e=>{if(!e.persisted)controller.abort()},{once:true})
 }
}
start().catch(failed);
