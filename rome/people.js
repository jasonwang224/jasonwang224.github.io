import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {clone} from './vendor/SkeletonUtils.js';
import {floor,hypot,PI,cos,sin,mix,rng,limit} from './terrain.js';
const visitors=[
 ['man-with-backpack',[[-101,-34,-74,-76],[-134,67,-126,32],[-325,-167,-330,-153],[92,-46,101,16],[-96.6,-42.6,-95,-38,1],[-101.4,-16.2,-70,-18,1],[-112.1,66.4,-142,63],[-82.4,-57,-56.2,-75.8],[-40,-95,6,-88,1]]],
 ['woman-in-summer-dress',[[-98,-40,-58,-82],[-115,58,-130,48,1],[-161,-57,-194,-70],[92,-52,104,5],[-101.2,-15.6,-96,-12,1],[-92.3,-46.3,-70,-39,1],[-139.3,65.2,-117,70],[-83.3,-56.1,-80,-59,1],[25,-90,60,-82,1]]],
 ['man-in-shorts-and-cap',[[-69,-84,-25,-96],[-132,63,-130,50,1],[-285,-45,-320,-59],[28,98,64,78],[-90.3,-56.4,-85,-51,1],[-100.2,-21.9,-93,-31,1],[-91,23,-111,24],[-121,67,-130,48,1],[-105,-37,-111,5]]],
 ['woman-in-denim-jacket',[[-104,-38,-22,-40,1],[-159,-49,-50,0,1],[-124,38,-134,63],[-17,-91,51,-78],[-90.7,-57.3,-65,-48,1],[-99.7,-21.6,-93,-30,1],[-110.6,53.8,-103,12],[-78.6,-67.9,-67,-58,1],[-41,-94.4,-42,-84,1]]],
 ['man-in-flannel-shirt',[[-104,-39,0,0,1],[-310,-54,-281,-42],[-172,-54,-194,-62],[-47,83,12,93],[-97,-41.4,-95,-38,1],[-139.8,65.1,-127,52,1],[-99,-31,-81,-69],[-17,-87,42,-87],[-114,65,-117,35,1]]],
 ['woman-in-dungarees',[[-98,-45,-40,-94],[-121,69,-133,68],[-352,-154,-312,-190,1],[103,9,90,-45],[-92.8,-45.3,-92,-49,1],[-108.5,-11,-104,-52],[-140.4,65,-139,63,1],[-79.8,-67.4,-75,-46,1],[-101,-14.1,-99,-15,1]]]
];
export function people(scene,light){
 const loader=new GLTFLoader(),figures=[],random=rng(2028);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'rgba(19,13,6,.79)');g.addColorStop(.3,'rgba(17,13,9,.47)');g.addColorStop(1,'rgba(22,10,2,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const contact=new T.Mesh(new T.PlaneGeometry(1.45,1.68),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1}));
 contact.rotation.x=-PI/2;
 for(let [file,routes]of visitors){
   loader.load('./assets/people/'+file+'.glb',model=>{
     const box=new T.Box3().setFromObject(model.scene,true),ht=box.max.y-box.min.y;
     const shades=[0xd3bb9b,0x9cacbe,0x6d7f83,0x986853,0x434756,0xd5cdc0,0x385455,0x8e694f];
     for(const [variant,[x,z,b,d,still]] of routes.entries()){
       const character=clone(model.scene),rig=new T.Group(),shade=contact.clone();
       const k=(1.64+random()*.2)/ht;
       character.scale.setScalar(k);character.position.y=-box.min.y*k;
       const body=[],shadows=[],base={value:new T.Vector3()},slope={value:new T.Vector2()};
       const projection=new T.MeshBasicMaterial({color:0x17181e,side:T.DoubleSide,transparent:true,opacity:.39,depthWrite:true,depthFunc:T.LessDepth});
       projection.forceSinglePass=true;
       projection.onBeforeCompile=sh=>{
         sh.uniforms.base=base;sh.uniforms.slope=slope;sh.uniforms.sunRay=light;
         sh.vertexShader='uniform vec3 base,sunRay; uniform vec2 slope;\n'+sh.vertexShader.replace('#include <project_vertex>',`
           vec4 spot=modelMatrix*vec4(transformed,1.);
           vec3 planeN=vec3(-slope.x,1.,-slope.y);
           spot.xyz-=sunRay*dot(spot.xyz-base,planeN)/max(.23,dot(planeN,sunRay));
           spot.y=base.y+.036+dot(spot.xz-base.xz,slope);
           vec4 mvPosition=viewMatrix*spot;
           gl_Position=projectionMatrix*mvPosition;
         `);
       };
       character.traverse(o=>{
         if(!o.isMesh)return;
         o.receiveShadow=true;o.frustumCulled=false;
         if(o.isSkinnedMesh)body.push(o);
         if(variant&&/Tee|Jacket|Stripe|Flannel|Dress|Cap|Backpack/.test(o.material.name)){
           const mat=o.material=o.material.clone(),color=new T.Color(shades[(variant*3+file.length)%shades.length]);
           if(/Tee|Cap|Backpack/.test(mat.name))mat.color.copy(color);
           else{
             mat.color.set(0xffffff);
             mat.onBeforeCompile=sh=>{
               sh.uniforms.cloth={value:color};
               sh.fragmentShader='uniform vec3 cloth;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
                 #include <map_fragment>
                 float weave=dot(diffuseColor.rgb,vec3(.33,.38,.29));
                 diffuseColor.rgb=mix(diffuseColor.rgb,cloth*(.24+weave*1.35),.9);
               `)
             };
             mat.customProgramCacheKey=()=> 'tinted linen';
           }
         }
       });
       for(const part of body){
         const shadow=part.clone(false);shadow.material=projection;shadow.skeleton=part.skeleton;
         shadow.renderOrder=2;part.parent.add(shadow);shadows.push(shadow)
       }
       rig.add(character);scene.add(rig,shade);
       const mixr=new T.AnimationMixer(character);
       const clip=T.AnimationClip.findByName(model.animations,still?'Idle':'Walk');
       let speed=.81+random()*.34;
       const action=mixr.clipAction(clip);action.play();action.time=random()*clip.duration;
       rig.visible=shade.visible=false;
       figures.push({rig,shade,mixr,action,speed,base,slope,shadows,phase:random(),x,z,b,d,still,run:hypot(x-b,z-d)});
     }
   });
 }
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),3.6);
 return (t,dt,camera,tier=2)=>{
   if(tier<2)frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const f of figures){
     const {rig,shade,mixr,action,speed,phase,x,z,b,d,still,run}=f;
     const q=(phase*2+t*speed*1.26/run)%2,ratio=still?0:1-Math.abs(q-1),X=mix(x,b,ratio),Z=mix(z,d,ratio);
     const distance=hypot(X-camera.position.x,Z-camera.position.z);
     rig.visible=shade.visible=distance<[55,105,180][tier]&&distance>.96;
     if(!rig.visible)continue;
     const y=floor(X,Z);
     if(tier<2){
       bounds.center.set(X,y+1,Z);
       if(!frustum.intersectsSphere(bounds)){rig.visible=shade.visible=false;continue}
     }
     const yaw=Math.atan2(b-x,d-z);
     rig.rotation.y=yaw+(still?0:PI*(limit((q-1)*run*2+.5,0,1)+limit((q-2)*run*2+.5,0,1)+limit(q*run*2+.5,0,1)-1));
     rig.position.set(X,y-.016,Z);shade.position.set(X,y+.045,Z);
     f.base.value.set(X,y,Z);
     f.slope.value.set(limit(floor(X+.5,Z)-floor(X-.5,Z),-.16,.16),limit(floor(X,Z+.5)-floor(X,Z-.5),-.16,.16));
     for(const mesh of f.shadows)mesh.visible=distance<[23,57,119][tier]&&light.value.y>.22;
     if(distance<[21,51,120][tier]||!f.last||t-f.last>(tier===0?.13:.09)){mixr.update(Math.min(.35,t-(f.last||t-dt))*speed*(still?.87:1));f.last=t}
   }
 }
}
