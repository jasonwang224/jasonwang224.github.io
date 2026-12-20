import * as T from 'three';
import {Builder} from './masonry.js';
import {world,height,home,titus,rng,cos,sin,PI,hypot} from './terrain.js';

export function piazza(scene,mats){
 const b=new Builder(scene,mats),r=rng(93841);
 // Perimeter oriented to the fence in the local map. Paired gate leaves
 // return inwards to keep the ancient road open through the central passage.
 const f=(u,v)=>world(u,v,...home,.2268);
 const post=(a,m,y,h,w,c=1,t=w,n=7)=>b.column(m,a[0],y,a[1],w,h,c,t,n);
 const at=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u];
 function railing(a,e,gate=false){
    const len=hypot(a[0]-e[0],a[1]-e[1]);
    if(!gate){
      b.beam('stone',a,e,-.05,.155,.42,.91);
      b.beam('pale',a,e,.105,.066,.455,.92);
    }
    for(let y of [.29,1.58,1.89])b.beam('iron',a,e,y,.041,.05,1.62);
    let panels=Math.max(1,Math.round(len/2.29)),k=Math.ceil(len/panels/.158);
    for(let i=0;i<=panels*k;i++){
      const p=at(a,e,i/(panels*k)),thick=i%k===0,rad=thick?.039:.014,h=thick?2.02:1.945;
      post(p,'iron',gate?.18:.155,h-.155,rad,thick?1.69:2.3,rad,5);
      post(p,'iron',h-.01,thick?.154:.104,rad*1.59,1.8,.002,5);
      if(thick)for(let y of [.18,1.846,1.95])post(p,'iron',y,.062,.062,1.7,.055,7);
    }
 }
 for(let sign of [-1,1]){
    const edge=sign<0?-17.265:16.77;
    railing(f(edge,-9.71),f(edge,10.18));
    for(let z of [-9.71,10.18]){
      const end=f(3.31*sign,z);
      railing(f(edge,z),end);
      railing(end,f(sign*3.65,z-Math.sign(z)*2.21),true);
      const t=f(sign*3.42,z+Math.sign(z)*.22);
      post(t,'iron',-.04,.58,.11,1.73,.081,10);
      post(t,'iron',.54,.067,.11,1.72,.025,10);
    }
 }
 // Shallow, curved drainage run along the arc of the amphitheatre.
 const curve=(a,d)=>world((94+d)*cos(a),(78+d)*sin(a),0,0,.365);
 for(let i=0;i<216;i++){
    let a=2*PI*i/216,t=2*PI*(i+1)/216;
    const A=curve(a,3.75),B=curve(t,3.75);
    b.beam('darkStone',A,B,-.069,.075,.46,.74+r()*.43);
    for(let d of [3.51,4.0])b.beam('stone',curve(a,d),curve(t,d),-.047,.063,.105,.81);
    b.beam('shadow',A,B,.003,.009,.061,.86);
    if(i%5===1){
      const mid=(a+t)/2;
      const edge=u=>curve(mid+u/96,3.75);
      b.beam('iron',edge(-.48),edge(.48),.011,.026,.465,.44);
      for(let k=-6;k<=6;k++)b.beam('iron',curve(mid+k*.00073,3.55),curve(mid+k*.00073,3.95),.036,.017,.027,2.7)
    }
 }
 // Stone paving blocks and the iron grate at the approach to the arch.
 for(let [x,z,a] of [[-120.2,-55,.36],[-111,-61,.36],[-99,-45,.36],[-137.6,71,.2268],[-144,68,.2268],[-129,26,.2268]]){
   let p=(i,j)=>world(i,j,x,z,a);
   const base=height(x,z);
   b.beam('darkStone',p(-.44,0),p(.44,0),base-.04,.039,.756,1.2);
   b.beam('iron',p(-.39,0),p(.39,0),base-.001,.011,.645,.36);
   for(let k=-7;k<=7;k++)b.beam('iron',p(k*.048,-.305),p(k*.048,.305),base+.01,.022,.021,1.47);
   b.beam('iron',p(-.395,0),p(.395,0),base+.029,.004,.038,1.6)
 }
 b.flush('Ferro e pietra');
 // Surface fragments catch short highlights and cast tiny contact shadows.
 for(let [x,z,y,w,h,count] of [[-110,-67,0,18,8,350],[-105,-60,0,18,9,185],[-123,-52,0,10,6,123],[-146,69,0,12,5,131],[-117,69,0,10,5,75]]){
    for(let k=0;k<count;k++){
      const a=r()*PI*2,X=x+(r()+r()-1)*w,Z=z+(r()+r()-1)*h,l=.016+r()**2*.115;
      let Y=height(X,Z)-.012;
      const dx=cos(a)*l,dz=sin(a)*l,v=.35+r()*.86;
      const c=[v,v*(.53+r()*.38),v*.325];
      const A=[X,Y,Z],B=[X+dx*.62-dz*.244,Y+.008,Z+dz*.62+dx*.244],C=[X+dx,Y+.014,Z+dz],D=[X+dx*.35+dz*.17,Y+.004,Z+dz*.35-dx*.17];
      b.face(k%3?'wood':'grass',[A,B,C,D],c)
    }
 }
 b.flush('Pine litter',false);
 // Small blades and flowering weeds at the grass edges. Bake each bunch to a
 // unit mesh once, then instance clusters in the lawn and along the slope.
 const positions=[],colors=[],indices=[],plots=[];
 function fan(X,Z,h){
   const a=r()*PI*2,dx=cos(a),dz=sin(a),w=.013+r()*.027;
   let j=positions.length/3;
   const stem=(k,q)=>[X+dx*h*k*k*.63+dz*q*w,h*k,Z+dz*h*k*k*.63-dx*q*w];
   positions.push(...stem(0,-.62),...stem(0,.6),...stem(.53,-.33),...stem(.53,.42),...stem(1,0));
   indices.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4);
   const dry=r(),hue=[.065+dry*.19,.092+dry*.14,.019+dry*.041];
   for(let v of [.32,.35,.91,.88,1.43])colors.push(...hue.map(c=>v*c))
 }
 for(let k=0;k<12;k++)fan((r()-.5)*.195,(r()-.5)*.195,.105+r()*.185);
 const plot=(x,y,z,t)=>plots.push([x,y,z,t]);
 for(let i=0;i<5600;i++){
    const u=-29+r()*66,v=(r()>.8?-1:1)*(8+r()**1.64*22);
    if(v<0&&u>0||v>0&&Math.abs(u-2.8)<2.4)continue;
    let [x,z]=world(u,v,...titus,.393);
    plot(x,height(x,z)-.071,z,.4+r()*1.11)
 }
 for(let s of [-1,1]){
   for(let i=0;i<3600;i++){
     const x=11.75+r()*42.41,z=-6+s*(6.29+Math.pow(r(),1.69)*10.4),P=world(x,z,-213,-70,.355);
     plot(P[0],9.105,P[1],.135+r()**3*.44);
   }
 }
 const geo=new T.BufferGeometry();
 for(let [name,v]of [['position',positions],['color',colors]])geo.setAttribute(name,new T.Float32BufferAttribute(v,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const cover=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});
 cover.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\ntransformedNormal=mat3(viewMatrix)*vec3(.16,.92,.16);');sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')};
 const lawn=new T.InstancedMesh(geo,cover,plots.length);
 const dummy=new T.Object3D();
 plots.forEach(([x,y,z,h],i)=>{dummy.position.set(x,y,z);dummy.rotation.y=r()*2*PI;dummy.scale.set(h*1.5,h,h*1.5);dummy.updateMatrix();lawn.setMatrixAt(i,dummy.matrix)});
 lawn.receiveShadow=true;lawn.name='Palatine ground cover';scene.add(lawn)
}
