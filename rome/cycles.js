import * as T from 'three';
export const views=[
 {"id":"piazza","name":"Piazza del Colosseo","place":"colosseum","near":false,"at":[-128.3,1.7,-57.2,-49,30.7,-35.5,65],"light":"golden"},
 {"id":"outer","name":"Travertine arches","place":"colosseum","near":false,"at":[-109.9,1.7,-56.9,-73,13.4,-46.8,70],"light":"golden"},
 {"id":"arcade","name":"Under the arcades","place":"colosseum","near":true,"at":[-74.76,2.005,-46.81,-62.83,4.89,-58.46,71],"light":"golden"},
 {"id":"north","name":"Northern facade","place":"colosseum","near":false,"at":[-23,6.044024939794106,-147,4,27,-21,52],"light":"golden"},
 {"id":"triumph","name":"Via di San Gregorio","place":"constantine","near":false,"at":[-145,1.7002903192192378,82,-129.55,10.3,49.76,53],"light":"golden"},
 {"id":"reliefs","name":"Carved roundels","place":"constantine","near":true,"at":[-125.29,1.7,59.53,-122.85,8.72,55.12,67],"light":"golden"},
 {"id":"terrace","name":"Temple terrace","place":"venus","near":false,"at":[-153,10.84,-54,-206,17,-74,43],"light":"morning"},
 {"id":"apse","name":"The vaulted apse","place":"venus","near":true,"at":[-185.35,10.84,-69.78,-202.48,20.92,-72.5,62],"light":"morning"},
 {"id":"sacra","name":"Via Sacra","place":"titus","near":false,"at":[-277.1,8.799999999999999,-44.7,-302,14.4,-51,52],"light":"morning"},
 {"id":"passage","name":"Procession relief","place":"titus","near":true,"at":[-300.64,8.799999999999999,-52.64,-303.17,10.76,-48.94,56],"light":"morning"},
 {"id":"basilica","name":"Central nave","place":"maxentius","near":false,"at":[-345,7.239999999999999,-154,-320,19,-196,62],"light":"golden"},
 {"id":"coffers","name":"Octagonal coffers","place":"maxentius","near":true,"at":[-319.54,7.239999999999999,-186.21,-319.46,24.4,-196.1,73],"light":"golden"},
 {"id":"lanterns","name":"Vaults at dusk","place":"colosseum","near":true,"at":[-74.76,2.005,-46.81,-62.83,4.89,-58.46,71],"light":"blue"},
 {"id":"evenfall","name":"Piazza at dusk","place":"colosseum","near":false,"at":[-128.3,1.7,-57.2,-49,30.7,-35.5,65],"light":"blue"}
];
export const urlFor=(v,small=false)=>'./assets/cycles/'+v.id+(small?'-mini':'')+'.webp';
export function vistaCamera(v,aspect){
  const a=[...v.at],mobile=Math.min(1,Math.max(0,(1.42-aspect)/.94));
  a[6]+=mobile*(v.place==='constantine'?32:v.place==='titus'?23:19);
  if(aspect>1.71)a[6]-=Math.min((aspect-1.71)*20,9);
  return a;
}

// Project each camera ray onto Blender's equirectangular film. Use continuous
// gradients across the longitude seam to prevent a vertical mipmap stripe.
export function panoramas(renderer,camera,compact,getLevel=()=>2){
 const layer=new T.Scene(),clip=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const vars={image:{value:null},basis:{value:camera.matrixWorld},inv:{value:camera.projectionMatrixInverse},strength:{value:1}};
 const material=new T.ShaderMaterial({uniforms:vars,depthTest:false,depthWrite:false,transparent:true,
  vertexShader:`varying vec3 ray;
   uniform mat4 basis,inv;
   void main(){
     ray=mat3(basis)*(inv*vec4(position.xy,1.,1.)).xyz;
     gl_Position=vec4(position.xy,0.,1.);
   }`,
  fragmentShader:`varying vec3 ray;
   uniform sampler2D image;
   uniform float strength;
   void main(){
     vec3 d=normalize(ray);
     vec2 st=vec2(.5+atan(d.x,-d.z)*.1591549431,.5+asin(clamp(d.y,-1.,1.))*.3183098862);
     vec2 a=dFdx(st), b=dFdy(st);
     a.x-=round(a.x); b.x-=round(b.x);
     vec3 rgb=textureGrad(image,st,a,b).rgb;
     vec2 lens=gl_FragCoord.xy;
     float grain=fract(52.982*fract(dot(lens,vec2(.06711056,.00583715))))-.5;
     gl_FragColor=vec4(rgb+grain*.009,strength);
   }`
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);mesh.frustumCulled=false;layer.add(mesh);
 let current=null,drawn=false,lastX=0,lastY=0,lastZ=0,lastFov=0;
 const small=()=>getLevel()===0||renderer.capabilities.maxTextureSize<4096;
 const matches=v=>current===v&&vars.image.value?.userData.small===small();
 function invalidate(){drawn=false}
 function release(){
   if(!current)return;
   dispose(vars.image.value);current=null;vars.image.value=null;invalidate()
 }
 function dispose(t){t.dispose();t.image?.close?.()}
 async function load(v){
   if(matches(v))return null;
   const reduced=small();
   const img=new Image();img.decoding='async';img.fetchPriority='high';
   img.src=reduced?'./assets/cycles/small/'+v.id+'.webp':urlFor(v);
   try{await img.decode()}catch(e){
     if(!reduced)throw e;
     img.src=urlFor(v);await img.decode()
   }
   const limit=Math.min(renderer.capabilities.maxTextureSize,reduced?3072:compact?4096:8192);
   let map=img;
   if(img.naturalWidth>limit){
     map=document.createElement('canvas');map.width=limit;map.height=limit/2;
     const c=map.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(img,0,0,map.width,map.height);
   }
   const tex=new T.Texture(map);
   tex.wrapS=T.RepeatWrapping;tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
   tex.userData.small=reduced;tex.needsUpdate=true;return tex;
 }
 function show(v,tex){
   if(!tex)return;
   if(vars.image.value)dispose(vars.image.value);
   current=v;vars.image.value=tex;invalidate();
 }
 function draw(opacity=1){
   const r=camera.rotation;
   if(drawn&&opacity===1&&r.x===lastX&&r.y===lastY&&r.z===lastZ&&camera.fov===lastFov)return;
   lastX=r.x;lastY=r.y;lastZ=r.z;lastFov=camera.fov;drawn=opacity===1;
   camera.updateMatrixWorld();
   vars.strength.value=opacity;
   const auto=renderer.autoClear;
   renderer.autoClear=false;renderer.render(layer,clip);renderer.autoClear=auto
 }
 return {load,show,draw,dispose,release,invalidate,matches,get small(){return !!vars.image.value?.userData.small}}
}
