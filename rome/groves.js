import * as T from 'three';
import {Builder} from './masonry.js';
import {height,cos,sin,rng,PI,hypot,world,titus} from './terrain.js';
const P=(x,y,z)=>new T.Vector3(x,y,z);
export function groves(scene,mats,data){
 const breeze={value:0},r=rng(8147),b=new Builder(scene,mats);
 const inner=rng(3204),crowns=[[],[],[],[]],dummy=new T.Object3D();
 function spray(type,x,y,z,w,h,azimuth,tilt,tint,roll=0){
   dummy.position.set(x,y,z);
   dummy.rotation.set(tilt,azimuth,roll,'YXZ');dummy.scale.set(w,h,Math.min(w,h)*.73);dummy.updateMatrix();
   crowns[type].push([dummy.matrix.clone(),tint]);
 }
 function cluster(kind,x,y,z,w,h,v,detail){
   const k=kind===0?0:1,azimuth=r()*2*PI;
   const close=hypot(x+96,z+67)<61||hypot(x+302,z+48)<60||hypot(x+137,z-40)<85;
   if(close){
     // Scatter short, independent boughs around the shell of the crown.
     // The inner volume stays dark. Tips at the edge receive the sky.
     const count=detail?31:17;
     for(let j=0;j<count;j++){
       const a=azimuth+2.399963*j,sy=inner()*1.86-.93;
       const d=Math.sqrt(1-sy*sy)*(.284+inner()*.176),sz=inner()*.22+.32;
       const color=v*(.69+inner()*.58+sy*.325);
       spray(2+(j%2),x+cos(a)*w*d,y+h*sy*.38,z+sin(a)*w*d,w*sz,h*(.58+inner()*.31),PI/2-a,(inner()-.5)*.86-sy*.51,color,(inner()-.5)*1.25);
     }
     w*=.82;h*=.83;
   }
   for(let j=0;j<(detail?3:2);j++){
      const a=azimuth+j*PI/(detail?3:2);
      spray(k,x,y,z,w*(1+r()*.15),h,a,(r()-.5)*.74,v*(.75+.35*r()),(r()-.5)*.35)
   }
   spray(k,x,y+h*.076,z,w,w*.87,azimuth,-1.18-r()*.4,v*1.14);
 }
 function branch(a,c,r0,r1,n=5){
   b.frustum('bark',a,c,r0,r1,.73+r()*.35,n)
 }
 for(let [x,z,k] of data.trees){
   const y=height(x,z)-.43,near=hypot(x+113,z+50)<402;
   const tall=k===0, small=k===1, h=tall?14+r()*9:small?7+r()*8:6+r()*7;
   const w=(tall?.42:small?.108:.365)*h, tone=(.58+r()*.52)*(small?.57:1);
   const trunk=(.019+r()*.01)*h,A=P(x,y,z),B=P(x+(r()-.5)*trunk*1.9,y+h*(tall?.36:.26),z+(r()-.5)*trunk*1.8);
   const C=P(B.x+(r()-.5)*trunk*2.7,y+h*(tall?.62:.47),B.z+(r()-.5)*trunk*2.1);
   branch(A,B,trunk,trunk*.73,near?9:5);branch(B,C,trunk*.75,trunk*.58,near?8:5);
   if(small){
     for(let j=0;j<4;j++){
       let s=(1-j*.195)*w*1.91;
       cluster(k,x,y+h*(.28+j*.174),z,s,h*.435,tone*(.64+j*.15),false)
     }continue
   }
   let n=near?6+Math.floor(r()*3):4;
   for(let j=0;j<n;j++){
     const t=2*PI*j/n+r()*.48,d=w*(.43+.30*r()),dx=d*cos(t),dz=d*sin(t);
     let ht=h*(tall?.80+r()*.103:.50+r()*.32);
     const F=P(C.x+dx,y+ht,C.z+dz),E=P(C.x+dx*.62,y+ht-h*(.087+r()*.058),C.z+dz*.62);
     const D=B.clone().lerp(C,.5+r()*.57);
     if(near){
       branch(D,E,trunk*.45,trunk*.25);branch(E,F,trunk*.26,trunk*.088);
       for(let i of [-1,1]){
          let G=P(F.x+dz*i*.37,F.y+(r()-.32)*.132*h,F.z-dx*i*.37);
          branch(E,G,trunk*.18,trunk*.044,4);
          if(hypot(x+96,z+67)<66||hypot(x+302,z+48)<65||hypot(x+137,z-40)<85){
            for(let m=0;m<5;m++){
              const a=inner()*2*PI,s=w*(.14+inner()*.19);
              const U=E.clone().lerp(G,.27+inner()*.71);
              const V=P(U.x+cos(a)*s,U.y+s*(.18+inner()*.64),U.z+sin(a)*s);
              b.frustum('bark',U,V,trunk*.086,trunk*.015,.63,5);
              spray(2+(m%2),V.x,V.y,V.z,w*.344,w*.32,PI/2-a,-.71,tone*(.62+inner()*.4),inner()-.5)
            }
          }
          if(j%2)cluster(k,G.x,G.y,G.z,w*.64,(tall?.144:.225)*h,tone*(.75+r()*.3),false);
       }
     }else branch(D,F,trunk*.48,trunk*.085,4);
     cluster(k,F.x,F.y,F.z,w*(near?.94:1.26),h*(tall?.235:.399),tone*(.68+r()*.4),near)
   }
   cluster(k,C.x,y+h*.913,C.z,w*1.4,h*(tall?.25:.36),tone*1.13,near)
 }
 // Low olive, ilex and shrub cover along the Palatine slope.
 const tree=(u,v,sz)=>{
   let [x,z]=world(u,v,...titus,.393),y=height(x,z)-.27;
   let base=P(x,y,z),fork=P(x+inner()*.26,y+sz*.33,z);
   b.frustum('bark',base,fork,sz*.051,sz*.037,.74,7);
   for(let i=0;i<7;i++){
     const A=i*2.399+inner(),d=sz*(.13+inner()*.24);
     const J=P(fork.x+cos(A)*d,y+sz*(.43+inner()*.42),z+sin(A)*d);
     b.frustum('bark',fork,J,sz*.022,sz*.009,.63,5);
     cluster(2,J.x,J.y,J.z,sz*.76,sz*(.51+inner()*.27),.79+inner()*.46,false);
   }
 };
 for(let t of [[-8,12,8],[-13,10,7],[0,17,5.7],[8,18,7.1],[15,14,4],[24,16,5],[-36,-8,9],[-42,0,7.3],[-20,-14,6],[-7,-13,5.7],[-21,10,4.6]])tree(...t);
 for(let j=0;j<200;j++){
    const u=inner()*60-29,a=j%4===0?-1:1,v=a*(10.3+inner()*18);
    const [x,z]=world(u,v,...titus,.393);
    if(a<0&&u>0||Math.abs(u-3)<2&&v<23)continue;
    const w=inner()*2.54+.96;
    cluster(1,x,height(x,z)+w*.265-.11,z,w*1.35,w,.65+inner()*.65,false)
 }
 b.flush('Pini di Roma');
 for(let k=0;k<4;k++){
   const texture=new T.TextureLoader().load('./assets/surfaces/'+(k<2?'needles':'bough')+(k%2)+'.webp');
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
   const mat=new T.MeshStandardMaterial({map:texture,color:k===1?0xabbc8b:0xe4dba1,alphaTest:k<2?.42:.245,alphaToCoverage:k>=2,side:T.DoubleSide,roughness:1});
   mat.onBeforeCompile=s=>{
     s.uniforms.wind=breeze;
     s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       vec3 transformed=position;
       vec3 pt=instanceMatrix[3].xyz;
       transformed.x+=sin(wind+pt.x*.45+pt.z*.37+position.y*4.)*(position.y+.55)*.011;
       transformed.y+=cos(wind*1.35+pt.x+pt.y+position.x*5.)*.009;
     `).replace('#include <defaultnormal_vertex>',`
       #include <defaultnormal_vertex>
       transformedNormal=mat3(viewMatrix)*normalize(vec3(.155,.95,.19)+normalize(mat3(instanceMatrix)*vec3(position.x,position.y,.19))*.62);
     `);
     s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
       #include <normal_fragment_begin>
       normal*=faceDirection;
     `).replace('#include <lights_fragment_end>',`
       #include <lights_fragment_end>
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.067,.08,.046);
       reflectedLight.directSpecular*=.23;
     `);
   };
   const geo=new T.PlaneGeometry(1,1,3,3),pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++)pos.setZ(i,.12-.81*(pos.getX(i)**2+pos.getY(i)**2));
   const leaves=new T.InstancedMesh(geo,mat,crowns[k].length);
   crowns[k].forEach(([matrix,v],i)=>{leaves.setMatrixAt(i,matrix);leaves.setColorAt(i,new T.Color(v,v,v))});
   leaves.name='Canopy';leaves.receiveShadow=leaves.castShadow=true;scene.add(leaves)
 }
 return t=>{breeze.value=t};
}
