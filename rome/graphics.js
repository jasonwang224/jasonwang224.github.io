// Levels are ordered by cost. Ultra matches the original high-fidelity renderer.
export const tiers=['lite','balanced','ultra'];
export const choices=['auto',...tiers];
const pref='roma.graphics.v1';
export function initialTier({memory,threads,texture,compact,float}){
 if((memory&&memory<=2)||(threads&&threads<=4)||texture<=4096||!float)return 0;
 if(compact||!threads||threads<8||texture<16384||(memory&&memory<=4))return 1;
 return 2
}
export function pixelRatio(q,compact,width,height,dpr,panorama,relief=false){
 // The panorama is a single full-screen pass. Keep it sharp even when the
 // moving scene has to render at a fraction of the display resolution.
 const pixels=panorama?(q===0?1800000:compact?2100000:4800000):
   [relief?475000:820000,compact?1250000:1800000,compact?2100000:4800000][q];
 const cap=panorama?(compact?1.6:1.85):[relief?.64:.84,1.2,compact?1.6:1.85][q];
 return Math.min(dpr,cap,Math.sqrt(pixels/Math.max(1,width*height)))
}

// Timestamps come only from consecutive real-time scene draws. A single
// late frame (shader compilation, for instance) cannot cause a quality drop.
export function governor(start,selection='auto'){
 let mode=choices.includes(selection)?selection:'auto';
 let level=mode==='auto'?start:tiers.indexOf(mode),relief=false;
 let skip=0,elapsed=0,wall=0,frames=0,late=0,veryLate=0,slow=0,fast=0;
 let measured=0,backoff=0,lastRise=-Infinity,failedProbes=0,fps=null;
 const clear=()=>{elapsed=wall=frames=late=veryLate=0};
 function reset(){clear();skip=480;slow=fast=0;fps=null}
 function choose(value){
   if(!choices.includes(value))throw new RangeError('Unknown graphics mode');
   if(value===mode)return;
   mode=value;level=value==='auto'?start:tiers.indexOf(value);relief=false;
   backoff=failedProbes=0;lastRise=-Infinity;reset()
 }
 function sample(ms){
   if(!Number.isFinite(ms)||ms<=0||ms>1500){reset();return}
   if(skip>0){skip-=Math.min(ms,160);return}
   const delta=Math.min(200,ms);
   measured+=delta;elapsed+=delta;wall+=ms;frames++;
   if(ms>27)late++;if(ms>44)veryLate++;
   if(elapsed<1000)return;
   const avg=elapsed/frames;
   fps=Math.round(1000*frames/wall);
   const weak=avg>29&&late/frames>.32,critical=avg>43&&veryLate/frames>.36;
   const headroom=avg<19.25&&late/frames<.08;
   clear();
   if(mode!=='auto')return;
   slow=weak?slow+1:0;
   fast=headroom?fast+1:0;
   if((critical||slow>=2)&&(level>0||(!relief&&avg>39))){
     if(measured-lastRise<11000)failedProbes=Math.min(3,failedProbes+1);
     if(level>0)level--;else relief=true;
     backoff=measured+6000*Math.pow(2,failedProbes);
     reset()
   }else if(fast>=5&&measured>=backoff&&(relief||level<2)){
     if(relief)relief=false;else level++;
     lastRise=measured;reset()
   }
 }
 reset();
 return {choose,sample,reset,get automatic(){return mode==='auto'},get level(){return level},get relief(){return relief},
   state:()=>({setting:mode,active:tiers[level],reducedResolution:relief,fps})}
}

export function graphics(renderer,compact){
 const {capabilities:c}=renderer;
 const seed=initialTier({memory:navigator.deviceMemory,threads:navigator.hardwareConcurrency,
   texture:c.maxTextureSize,compact,float:renderer.extensions.has('EXT_color_buffer_float')});
 let saved;
 try{saved=localStorage.getItem(pref)}catch{}
 const manager=governor(seed,saved);
 const trigger=document.getElementById('graphics'),badge=document.getElementById('graphics-name');
 const readout=document.getElementById('graphics-status');
 const buttons=[...document.querySelectorAll('[data-graphics]')];
 const name=v=>v[0].toUpperCase()+v.slice(1);
 let last='',stamp=null;
 function display(){
   const {setting,active,fps}=manager.state(),key=setting+active+fps;
   if(last===key)return;
   last=key;
   badge.textContent=name(setting);
   trigger.title='Graphics · '+name(setting)+(setting==='auto'?' ('+name(active)+')':'');
   readout.textContent=(setting==='auto'?'Using '+name(active):name(active))+(fps?' · '+fps+' fps':'');
   for(const b of buttons){
     const on=b.dataset.graphics===setting;
     b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))
   }
 }
 function choose(next){
   manager.choose(next);stamp=null;
   try{localStorage.setItem(pref,next)}catch{}
   display()
 }
 function pause(){
   if(stamp!==null){manager.reset();stamp=null;display()}
 }
 function tick(now,valid){
   if(!valid){pause();return}
   if(stamp!==null)manager.sample(now-stamp);
   stamp=now;display()
 }

 document.addEventListener('visibilitychange',pause);
 addEventListener('resize',pause);
 display();
 return {choose,tick,pause,state:manager.state,get automatic(){return manager.automatic},get level(){return manager.level},get relief(){return manager.relief}}
}
