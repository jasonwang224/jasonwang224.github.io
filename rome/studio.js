import * as T from 'three';

// The companion's loopback server injects a short-lived token. The hosted
// build never connects to a local service, and only uses the rendered panoramas.
export function studio(surface,notify){
 const key=document.querySelector('meta[name=cycles-token]')?.content;
 if(!key||location.hostname!=='127.0.0.1')return null;
 const badge=document.getElementById('develop');
 const capture=document.getElementById('print-frame'),save=document.getElementById('save-frame');
 const card=document.createElement('img');
 card.id='exposure';card.alt='';card.setAttribute('aria-hidden','true');surface.after(card);
 let version=0,last='',enabled=true,after=0,job=null,shown='',stage='idle',ready=true;
 let printing=false,photo='',photoId=-1;
 function controls(){
   capture.hidden=printing||stage!=='done'||photoId===version;
   save.hidden=!photo||printing;
   save.style.top=photo&&stage==='done'&&!capture.hidden?'calc(var(--top) + 158px)':'';
 }
 function label(caption,phase){
   stage=phase;badge.querySelector('span').textContent=caption;
   badge.classList.toggle('busy',phase==='quick'||phase==='fine'||phase==='print');
   controls();
   badge.setAttribute('aria-pressed',String(enabled))
 }
 function cancel(){
   ++version;card.classList.remove('shown');job?.abort();job=null;ready=true;
   after=performance.now()+620;label(enabled?'Cycles on':'Cycles off','idle')
 }
 badge.onclick=()=>{if(stage!=='error')enabled=!enabled;cancel()};
 // Explicit photos outlive a change of angle. Never cancel a user-requested still
 // when a different position is reported or the browser resizes.
 async function photograph(view){
   if(printing)return;
   const id=version;printing=true;
   label('Rendering still…','print');
   try{
     const response=await fetch('/cycles',{method:'POST',headers:{'Content-Type':'application/json','X-Roma-Token':key},
       body:JSON.stringify({...view,width:4096,quality:'print'})});
     if(!response.ok)throw new Error('Still returned '+response.status);
     const file=await response.blob(),next=new Image();
     const url=URL.createObjectURL(file);next.src=url;
     try{await next.decode()}catch(err){URL.revokeObjectURL(url);throw err}
     if(photo)URL.revokeObjectURL(photo);
     photo=url;photoId=id;
     save.href=photo;
     save.download='Roma-'+view.lighting+'-'+next.naturalWidth+'x'+next.naturalHeight+'.jpg';
     if(id===version){
       if(shown)URL.revokeObjectURL(shown);
       shown=URL.createObjectURL(file);card.src=shown;
       label('Still ready','saved')
     }else notify('Your still is ready to save.')
   }catch(err){
     console.warn(err);if(id===version)label('Cycles · Ready','done');
     notify('The still couldn’t be rendered. Please try again.')
   }finally{printing=false;controls()}
 }
 async function develop(view,quality,id){
   const ctl=job=new AbortController();
   label(quality==='quick'?'Tracing light…':'Refining…',quality);
   try{
     const res=await fetch('/cycles',{method:'POST',headers:{'Content-Type':'application/json','X-Roma-Token':key},
       body:JSON.stringify({...view,quality}),signal:ctl.signal});
     if(id!==version)return;
     if(!res.ok)throw new Error('Cycles returned '+res.status);
     const blob=await res.blob();if(id!==version)return;
     const src=URL.createObjectURL(blob),next=new Image();next.src=src;
     try{await next.decode()}catch(err){URL.revokeObjectURL(src);throw err}
     if(id!==version){URL.revokeObjectURL(src);return}
     if(shown)URL.revokeObjectURL(shown);
     shown=src;card.src=src;card.classList.add('shown');
     if(quality==='quick'){
       await new Promise(ok=>setTimeout(ok,340));
       if(id===version)await develop(view,'fine',id)
     }else{
       capture.onclick=()=>photograph(view);
       label('Cycles · Ready','done')
     }
   }catch(err){
     if(id!==version||err.name==='AbortError')return;
     console.warn(err);label('Retry Cycles','error');
     notify('Couldn’t render this angle. Move to try a new view.')
   }finally{if(job===ctl)job=null}
 }
 
 const forward=new T.Vector3();
 return function update(camera,lighting,allow){
   badge.hidden=!allow&&!printing;
   if(printing&&stage!=='print')label('Rendering still…','print');
   if(!allow||!enabled){
     if(last){cancel();last=''}
     return
   }
   const position=camera.position.toArray(),direction=camera.getWorldDirection(forward).toArray();
   const fov=camera.fov,aspect=camera.aspect,width=Math.min(3200,Math.max(480,Math.round(innerWidth*Math.max(1.4,devicePixelRatio))));
   const mark=lighting+position.concat(direction,fov,aspect,width).map(a=>a.toFixed(5)).join('/');
   if(mark!==last){
     last=mark;cancel();return
   }
   if(!printing&&stage==='print')label('Cycles on','idle');
   if(ready&&!printing&&performance.now()>after&&!document.hidden){
     ready=false;develop({position,direction,fov,aspect,width,lighting},'quick',version)
   }
   return ['done','print','saved'].includes(stage)&&card.classList.contains('shown')&&card.complete
 }
}
