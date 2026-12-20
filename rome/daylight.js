import * as T from 'three';
import {PI,hypot,height} from './terrain.js';

export function daylight(scene,renderer,compact,locations,loader=new T.TextureLoader()){
 const shadowRes=Math.min(renderer.capabilities.maxTextureSize,compact?2048:4096);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),bounce=new T.DirectionalLight();
 sun.castShadow=true;
 sun.shadow.mapSize.set(shadowRes,shadowRes);
 sun.shadow.normalBias=.038;sun.shadow.bias=-.000071;
 sun.shadow.camera.near=5;sun.shadow.camera.far=990;
 scene.add(sun,sun.target,sky,bounce);
 scene.fog=new T.FogExp2(0xe2dcce,.00227);
 const uniforms={
   image:{value:null},mist:{value:scene.fog.color},tint:{value:new T.Color()},dir:{value:new T.Vector3()},
   shift:{value:0},power:{value:0},phase:{value:0}
 };
 const dome=new T.Mesh(new T.SphereGeometry(2440,48,28),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,vertexShader:`
    varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,fragmentShader:`
    varying vec3 ray;
    uniform sampler2D image;
    uniform vec3 dir,tint,mist;
    uniform float shift,power,phase;
    void main(){
     vec3 d=normalize(ray);
     float u=(atan(d.z,d.x)-atan(dir.z,dir.x))*.15915494+shift+phase;
     float v=asin(max(0.,d.y))*.63661977;
     float vSky=shift<.3?v:pow(v,.82);
     vec3 cloud=textureLod(image,vec2(u,vSky),.45).rgb*tint;
     if(shift<.3)cloud=cloud*(.79+1.15*cloud);
     float cosA=max(dot(d,dir),0.);
     float sun=pow(cosA,14.)*.32+pow(cosA,250.)*.88+pow(cosA,8000.)*5.;
     vec3 color=mix(mist,cloud,smoothstep(-.02,.082,v)) + sun*power*vec3(1.,.66,.32);
     gl_FragColor=vec4(color,1.);
    }
   `
 }));
 dome.renderOrder=1000;dome.frustumCulled=false;scene.add(dome);
 const glass=[],lamps=[];
 scene.traverse(o=>{if(o.material?.name==='window')glass.push(o.material);if(o.material?.name==='lantern')lamps.push(o.material)});
 const glow=new T.Group();
 const falloff=document.createElement('canvas');
 falloff.width=falloff.height=128;
 const ctx=falloff.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
 for(const [k,a] of [[0,1],[.1,.68],[.28,.31],[.6,.091],[1,0]])grad.addColorStop(k,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 const halo=new T.CanvasTexture(falloff),common={map:halo,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,color:0xffb465};
 const flare=new T.SpriteMaterial({...common,opacity:.52});
 const spot=new T.MeshBasicMaterial({...common,opacity:.15});
 const lit=new T.PlaneGeometry(15,15,4,4);lit.rotateX(-PI/2);
 for(const [x,z] of locations){
    if(hypot(x+100,z+54)>475)continue;
    const y=height(x,z),lamp=new T.Sprite(flare);
    lamp.position.set(x,y+6.17,z);lamp.scale.setScalar(4.85);glow.add(lamp);
    const base=lit.clone(),p=base.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i)+x,p.getZ(i)+z)+.055);
    const pool=new T.Mesh(base,spot);pool.position.set(x,0,z);glow.add(pool)
 }
 scene.add(glow);
 const skies={};
 for(let key of ['lazio','evening']){
   const map=loader.load('./assets/surfaces/'+key+'.webp');
   map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;skies[key]=map;
 }
 const presets={
  golden:{map:'lazio',shift:.2258,sun:0xffd9bc,direct:5.35,sky:0xb7ceff,earth:0xb9906a,diffuse:1.23,
    back:0xffe3bd,fill:.43,x:-.98,y:.532,z:.15,fog:0xe5dbd0,density:.00119,tint:[1.,1.,1.],glow:.78},
  morning:{map:'lazio',shift:.2258,sun:0xffecd6,direct:4.88,sky:0xb2d6ff,earth:0xc0ac97,diffuse:1.54,
    back:0xc7e0ff,fill:.36,x:.88,y:.557,z:.55,fog:0xc6d9ee,density:.00105,tint:[1.04,1.03,1.02],glow:.87},
  blue:{map:'evening',shift:.59,sun:0xffb47d,direct:.38,sky:0x8db3fc,earth:0x746f82,diffuse:.75,
    back:0x8aaaff,fill:.26,x:-1,y:.18,z:-.24,fog:0x727e9a,density:.00166,tint:[.19,.27,.56],glow:.2}
 };
 let radius,lastX,lastZ,tier=2;
 function quality(q){
   if(tier===q)return;
   tier=q;
   const size=Math.min(shadowRes,[1024,2048,4096][q]);
   sun.shadow.mapSize.set(size,size);
   sun.shadow.map?.setSize(size,size);
   lastX=null;
   renderer.shadowMap.needsUpdate=true
 }
 function set(name){
   const p=presets[name],blue=name==='blue';lastX=null;
   glow.visible=blue;
   sun.color.set(p.sun);sun.intensity=p.direct;
   sky.color.set(p.sky);sky.groundColor.set(p.earth);sky.intensity=p.diffuse;
   bounce.position.set(-p.x,.25,-p.z);bounce.color.set(p.back);bounce.intensity=p.fill;
   scene.fog.color.set(p.fog);scene.fog.density=p.density;
   uniforms.image.value=skies[p.map];uniforms.shift.value=p.shift;uniforms.tint.value.setRGB(...p.tint);
   uniforms.dir.value.set(p.x,p.y,p.z).normalize();uniforms.power.value=p.glow;
   for(const m of glass){m.emissive.set(0xffb76d);m.emissiveIntensity=blue?.44:.013}
   for(const m of lamps)m.emissiveIntensity=blue?6:.21;
 }
 function frame(camera,t,walk){
   const c=camera.position;
   dome.position.copy(c);dome.updateMatrix();uniforms.phase.value=.0024*Math.sin(t*.016);
   const size=walk?(tier===0?85:108):290;
   if(lastX===null||size!==radius||hypot(lastX-c.x,lastZ-c.z)>(walk?37:139)){
     lastX=c.x;lastZ=c.z;radius=size;
     const at=sun.target.position;
     at.set(c.x,6,c.z);
     if(!walk)at.addScaledVector(camera.getWorldDirection(new T.Vector3()),Math.min(145,c.y*2.1));
     at.y=11;
     sun.position.copy(at).addScaledVector(uniforms.dir.value,490);
     const sc=sun.shadow.camera;
     Object.assign(sc,{left:-size,right:size,bottom:-size,top:size});sc.updateProjectionMatrix();
     renderer.shadowMap.needsUpdate=true;
   }
 }
 set('golden');return {quality,refresh(){lastX=null},set,frame,direction:uniforms.dir};
}

// Resolve indirect contact shading from the actual scene depth, then compress highlights.
export function lens(renderer,camera,compact){
 const float=renderer.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(1,1,{type:float?T.HalfFloatType:T.UnsignedByteType,
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples:compact?0:Math.min(4,renderer.capabilities.maxSamples)});
 const stage=new T.Scene(),clip=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={source:{value:target.texture},depth:{value:target.depthTexture},
   projection:{value:camera.projectionMatrixInverse},pixels:{value:new T.Vector2()},exposure:{value:1},taps:{value:14}};
 const film=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:`
   varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,fragmentShader:`
  varying vec2 coord;
  uniform mat4 projection;
  uniform vec2 pixels;
  uniform sampler2D source,depth;
  uniform float exposure;
  uniform int taps;
  vec3 view(vec2 uv){
    float z=texture2D(depth,uv).r;
    vec4 p=projection*vec4(uv*2.-1.,z*2.-1.,1.);
    return p.xyz/p.w;
  }
  float ao(vec3 p){
    vec3 dx=dFdx(p),dy=dFdy(p);
    vec3 normal=normalize(cross(dx,dy));
    float reach=clamp(-p.z*.034,.54,3.25);
    float radius=clamp(pixels.y*reach/(-p.z*projection[1][1]*2.),3.,55.);
    float ang=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 axis=vec2(cos(ang),sin(ang));
    float occ=0.;
    for(int i=0;i<14;i++){
      if(i>=taps)break;
      float r=.055+float(i)*(taps==14?.065:.13);
      vec3 v=view(coord+axis*(1.+radius*r*r)/pixels)-p;
      float len=length(v);
      occ+=max(0.,dot(normal,v)/max(.002,len)-.115)*(1.-smoothstep(.025,reach,len));
      axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
    }
    return max(.45,1.-occ*(taps==14?.117:.234));
  }
  vec3 shoulder(vec3 x){
    return min(vec3(1.),x*(1.72*x+.27)/(x*(1.66*x+.63)+.225));
  }
  void main(){
    vec3 p=view(coord);
    float shadow=taps==0?1.:ao(p);
    vec3 light=texture2D(source,coord).rgb*mix(shadow,1.,smoothstep(180.,435.,-p.z));
    float luminance=dot(light,vec3(.2126,.7152,.0722));
    vec3 color=shoulder(light*exposure);
    color=mix(color,color*vec3(.97,1.01,1.078)+vec3(.0028,.004,.007),1.-smoothstep(.01,.19,luminance));
    color=mix(color,vec3(dot(color,vec3(.23,.67,.10))),-.055);
    vec2 uv=(coord-.5)*1.48;
    color*=1.019-.127*dot(uv,uv);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
    // Static sub-pixel grain also dithers the hazy horizon.
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor.rgb+=(noise-.5)*.012;
  }`});
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),film));
 return {resize(q){
    const samples=q===2&&!compact?Math.min(4,renderer.capabilities.maxSamples):0;
    uniforms.taps.value=[0,7,14][q];
    if(samples!==target.samples){target.dispose();target.samples=samples}
    renderer.getDrawingBufferSize(uniforms.pixels.value);target.setSize(...uniforms.pixels.value.toArray())
  },
  render(scene){renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(stage,clip)}};
}
