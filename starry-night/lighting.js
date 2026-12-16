import {gallery} from './unpack.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function environment(renderer) {
  const room=new T.Scene();room.background=new T.Color(.052,.063,.071);
  function lightCard(w,h,x,y,z,color,intensity) {
    const card=new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),side:T.DoubleSide}));
    card.position.set(x,y,z);card.lookAt(0,0,0);room.add(card);
  }
  lightCard(2.4,1.85,-2,2.3,2.4,0xffebd2,2.5);
  lightCard(1.5,3.4,3,.9,2,0xd5ecff,1.2);
  lightCard(4,.32,0,2.8,.9,0xfff3d9,2.4);
  lightCard(2,1.8,-1,.6,-2.5,0xd9e4ff,.7);
  const pmrem=new T.PMREMGenerator(renderer), env=pmrem.fromScene(room,.025,.1,14);
  pmrem.dispose();room.children.forEach(o=>{o.material.dispose();o.geometry.dispose();});return env.texture;
}

// The painting uses the fine shadow kernel. The wall receives a wider penumbra.
// A material-local shader change keeps the physical ridges sharp at macro scale.
const wallChunk=T.ShaderChunk.shadowmap_pars_fragment
  .replace('#if defined( SHADOWMAP_TYPE_PCF )','#if defined( SHADOWMAP_TYPE_PCF ) || defined( ATELIER_FILTER )')
  .replace('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;', 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;\n shadowRadius = max( shadowRadius, shadowMapSize.x * 0.0048 );');
function softenWall(m) {
  if(m.defines?.ATELIER_FILTER)return;
  m.defines={...m.defines, ATELIER_FILTER:1};
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vRoomPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vRoomPosition=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 vRoomPosition;\n'+shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>',wallChunk)
      .replace('#include <colorspace_fragment>',`
        #include <colorspace_fragment>
        // Let the far extents of the room disappear into the unlit space.
        vec3 falloff=smoothstep(vec3(2.1,1.75,3.),vec3(3.38,3.10,4.7),abs(vRoomPosition));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(2.,7.,8.)/255.,max(falloff.x,max(falloff.y,falloff.z)));
      `);
  };
  m.customProgramCacheKey=()=> 'atelier-soft-contact-1';
}
export async function loadRoom() {
  const gltf=await gallery(new GLTFLoader(),new URL('./assets/room/gallery.gltf',import.meta.url).href);
  const root=gltf.scene;root.name='Atelier | Architecture';const maps=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    const role=o.userData.materialRole;
    o.castShadow=o.userData.webCastShadow??false;
    o.receiveShadow=o.userData.webReceiveShadow??!['brass','diffuser','support'].includes(role);
    if(['brass','diffuser','support','wall'].includes(role))o.castShadow=false;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(o.receiveShadow)softenWall(m);
      m.envMapIntensity=o.userData.webEnvMapIntensity??m.userData.webEnvMapIntensity??(role==='brass'?1.4:.08);
      for(const t of Object.values(m))if(t?.isTexture){t.anisotropy=8;maps.add(t);}
    }
  });
  if(matchMedia('(max-width:760px)').matches&&'createImageBitmap' in window) {
    const images=new Map();
    for(const tex of maps) {
      const image=tex.image;if(!image||Math.max(image.width,image.height)<=2048)continue;
      if(!images.has(image))images.set(image,[]);images.get(image).push(tex);
    }
    for(const [img,linked] of images) {
      const s=2048/Math.max(img.width,img.height);
      try {
        const reduced=await createImageBitmap(img,{resizeWidth:Math.round(img.width*s),resizeHeight:Math.round(img.height*s),resizeQuality:'high',colorSpaceConversion:'none'});
        for(const t of linked){t.image=reduced;t.needsUpdate=true;}img.close?.();
      } catch { /* Retain the original image if resizing is unavailable. */ }
    }
  }
  return root;
}

export function lighting(scene,renderer,mobile) {
  const ambient=new T.HemisphereLight(0xe6f5ff,0x9d8474,.3);
  const key=new T.DirectionalLight(0xfff4e3,2.1);
  key.name='Movable raking light';key.castShadow=true;
  key.shadow.mapSize.setScalar(mobile?2048:4096);
  key.shadow.radius=2;key.shadow.bias=-.000025;key.shadow.normalBias=.000045;
  const reverse=new T.DirectionalLight(0xe2ecf2,1.35);
  reverse.position.set(1,2,-3);
  const bounce=new T.DirectionalLight(0xe7f0ff,.4);bounce.position.set(1.3,.32,2.4);
  scene.add(ambient,key,key.target,reverse,bounce);
  const pools=new T.Group();pools.name='Gallery lights';scene.add(pools);
  function spot(position,target,color,intensity,angle,cast) {
    const o=new T.SpotLight(color,intensity,8,angle,.98,2);
    o.position.set(...position);o.target.position.set(...target);pools.add(o,o.target);
    if(cast) {
      o.castShadow=true;o.shadow.mapSize.setScalar(mobile?1024:2048);
      o.shadow.camera.near=.035;o.shadow.camera.far=6;
      o.shadow.normalBias=.000095;o.shadow.bias=-.00003;
    }
    return o;
  }
  const wash=spot([-1.45,.54,1.48],[-.12,-.27,-.04],0xe2f5ff,7.35,.93,true);
  const lamp=spot([0,.672,.235],[0,-.36,.005],0xffedcb,.97,1.15,false);
  const beam=spot([.48,.95,1.65],[.04,-.09,.0],0xfff4df,1.70,.78,false);
  const floor=spot([-.50,.68,.25],[.2,-1.39,.87],0xffddab,5.9,1.08,false);
  function change(view,target) {
    const gallery=view==='gallery',macro=view==='detail';
    pools.visible=gallery;
    key.color.set(macro?0xfff4dc:0xfff4e3);
    key.intensity=gallery?.75:macro?2.36:2.16;
    ambient.intensity=gallery?.13:macro?.44:.44;
    bounce.intensity=gallery?.105:macro?.6:.54;
    reverse.intensity=gallery?0:1.23;
    scene.environmentIntensity=gallery?.53:macro?.6:.72;
    renderer.toneMappingExposure=gallery?1.035:1.075;
    const span=macro?.31:gallery?1.52:.92;
    Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.20,far:5.6});
    key.shadow.camera.updateProjectionMatrix();
    key.target.position.copy(macro?target:new T.Vector3());
    key.shadow.normalBias=macro?.000009:.000035;
    key.shadow.bias=macro?-.0000015:-.000008;
    renderer.shadowMap.needsUpdate=true;
  }
  function move(azimuth,elevation) {
    const a=azimuth*Math.PI/180,e=elevation*Math.PI/180,r=2.75;
    key.position.set(Math.cos(a)*Math.cos(e)*r,Math.sin(a)*Math.cos(e)*r,Math.sin(e)*r).add(key.target.position);
    renderer.shadowMap.needsUpdate=true;
  }
  return {change,move,key,ambient,pools,reverse,bounce,wash,lamp,beam,floor};
}
