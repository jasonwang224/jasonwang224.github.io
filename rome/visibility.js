import * as T from 'three';

// Baked in Blender from both sides of the finished, world-space triangles.
// The two 4-bit visibility values belong to the front and back of each surface.
// They modulate reflected light only, leaving the moving solar shadows independent.
export async function skylight(scene){
 const r=await fetch('./assets/visibility.bin');
 if(!r.ok)throw new Error('Visibility map unavailable');
 const bytes=new Uint8Array(await r.arrayBuffer());
 let at=bytes.indexOf(10);
 const sections=JSON.parse(new TextDecoder().decode(bytes.subarray(0,at++)));
 const gallery=new T.TextureLoader().load('./assets/surfaces/gallery.webp');
 gallery.anisotropy=4;
 for(const [name,n] of sections){
   const o=scene.getObjectByName(name);
   if(!o||o.geometry.attributes.position.count!==n)throw new Error('Visibility mismatch: '+name);
   const light=new Uint8Array(n*2);
   for(let i=0;i<n;i++){
     const q=bytes[at++];
     light[i*2]=(q>>4)*17;light[i*2+1]=(q&15)*17;
   }
   o.geometry.setAttribute('skylight',new T.Uint8BufferAttribute(light,2,true));
   const mat=o.material,plain=mat.onBeforeCompile,original=mat.customProgramCacheKey();
   const amphitheatre=name.startsWith('Colosseum /')&&mat.userData.packed;
   mat.customProgramCacheKey=()=>original+'-skyVisibility4'+!!amphitheatre;
   mat.onBeforeCompile=(sh,renderer)=>{
     plain.call(mat,sh,renderer);
     if(amphitheatre){
       sh.uniforms.gallery={value:gallery};
       sh.fragmentShader='uniform sampler2D gallery;\n'+sh.fragmentShader;
     }
     sh.vertexShader='attribute vec2 skylight; varying vec2 ambientV;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ambientV=skylight;');
     sh.fragmentShader='varying vec2 ambientV;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>',`
       #include <lights_fragment_end>
       float exposureToSky=gl_FrontFacing?ambientV.x:ambientV.y;
       float indirect=mix(.245,1.1,smoothstep(.015,.93,exposureToSky));
       reflectedLight.indirectDiffuse*=vec3(indirect+.038*(1.-exposureToSky),indirect,indirect*.995);
       reflectedLight.indirectSpecular*=indirect;
       reflectedLight.directDiffuse*=.84+.16*exposureToSky;
       ${amphitheatre?`
       // A white diffuse receiver was traced in Cycles .43 m above grade
       // with the solar disc disabled. Direct sun remains fully dynamic.
       vec3 flux=texture2D(gallery,vec2(.5)+site.xz*vec2(1.,-1.)/256.).rgb;
       float openSky=clamp(dot(flux,vec3(1.4,2.4,.56)),.0,1.);
       float weight=(1.-smoothstep(.42,10.25,site.y));
       float shade=mix(.12,1.,pow(openSky,.72));
       reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(shade+.055,shade,shade*.93),weight);
       reflectedLight.indirectSpecular*=mix(1.,shade,weight);
       `:''}
     `);
   };
 }
 if(at!==bytes.length)throw new Error('Incomplete visibility map');
}
