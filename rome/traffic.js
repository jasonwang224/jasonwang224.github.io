import * as T from 'three';
import {height,hypot,rng,PI,sin,cos} from './terrain.js';
import {Builder} from './masonry.js';
const vec=(x,y,z)=>new T.Vector3(x,y,z);
function hatchback(size){
 const root=new T.Group(),batch=new Builder(root,{
    paint:new T.MeshStandardMaterial({roughness:.27,metalness:.13}),
    glass:new T.MeshStandardMaterial({roughness:.12,metalness:.12,emissive:0x151c24,emissiveIntensity:.43}),
    rubber:new T.MeshStandardMaterial({color:0x292724,roughness:.88}),
    alloy:new T.MeshStandardMaterial({color:0xc3bdaf,roughness:.35,metalness:.4}),
    tail:new T.MeshBasicMaterial({color:0x991b0b}),front:new T.MeshBasicMaterial({color:0xe4dcc0})
 });
 const {face}=batch;
 const quad=(m,a,b,c,d,color=1)=>face.call(batch,m,[a,b,c,d],color);
 const body=[[-1.96,.59,.68],[-1.90,.833,.83],[-1.58,.94,.87],[-1.35,.99,.869],
 [-.93,1.421,.735],[-.65,1.508,.68],[.135,1.503,.69],[.39,1.466,.712],[1.1,.941,.835],[1.6,.875,.823],[1.93,.744,.68]];
 const row=([z,h,w],k,dy=0)=>[k*w,h+(.045*(1-Math.abs(k)))+dy,z*size];
 for(let j=1;j<body.length;j++){
   const a=body[j-1],b=body[j],glass=j===4||j===8;
   for(let k=-1;k<1;k+=.25){
     quad(glass?'glass':'paint',row(a,k),row(a,k+.25),row(b,k+.25),row(b,k),glass?[.19,.26,.32]:1.36);
   }
   for(let side of [-1,1]){
     let A=row(a,side),B=row(b,side);
     const edge=(A,h)=>[side*.876,h,A[2]];
     let p=[side*.846,Math.min(.927,a[1]),A[2]],q=[side*.846,Math.min(.927,b[1]),B[2]];
     const window=j>3&&j<=8;
     quad(window?'glass':'paint',p,q,B,A,window?[.095,.13,.16]:.94);
     quad('paint',p,q,edge(B,.54),edge(A,.54),1.09);
     quad('paint',edge(A,.54),edge(B,.54),edge(B,.27),edge(A,.27),.82);
     if(window&&(j===5||j===7||j===8)){
       let a=A.slice(),b=p.slice();a[2]-=.062;b[2]-=.062;
       p[0]+=side*.016;A[0]+=side*.016;
       quad('rubber',A,p,b,a)
     }
   }
 }
 for(let side of [-1,1]){
   for(let z of [-1.21,1.2]){
     const axle=z*size,A=vec(.761*side,.334,axle),B=vec(.91*side,.334,axle);
     batch.frustum('rubber',A,B,.372,.34,1,14);
     for(let [radius,off,finish]of [[.34,.91,'rubber'],[.225,.915,'alloy'],[.142,.924,'rubber'],[.054,.936,'alloy']]){
       batch.face(finish,Array.from({length:14},(_,i)=>[off*side,.334+radius*cos(i*PI/7),axle+radius*sin(i*PI/7)]))
     }
     for(let j=0;j<5;j++){
       let p=j*PI*2/5;
       batch.frustum('alloy',vec(.936*side,.334,axle),vec(.926*side,.334+.18*cos(p),axle+.18*sin(p)),.017,.027,1,4)
     }
   }
   batch.beam('rubber',[.864*side,-.86*size],[.864*side,.84*size],.216,.103,.048);
   batch.beam('paint',[.908*side,.78*size],[1.037*side,.705*size],.96,.129,.156);
   for(let z of [-.94,.045])batch.beam('alloy',[.87*side,z*size],[.87*side,z*size+.143],.811,.029,.035);
   const [z,h,w]=side<0?body[0]:body.at(-1);
   batch.beam('paint',[-.846,z*size],[.846,z*size],.257,h-.185,.136);
   batch.beam('rubber',[-.798,z*size+.076*side],[.798,z*size+.076*side],.259,.145,.07);
   if(side>0)batch.beam('rubber',[-.451,z*size+.07],[.451,z*size+.07],.47,.214,.064);
   batch.beam('front',[-.245,z*size+.11*side],[.245,z*size+.11*side],.404,.119,.033);
   for(let k of [-1,1])batch.beam(side<0?'tail':'front',[.51*k,z*size+.097*side],[.812*k,z*size+.073*side],h-.115,.137,.078);
 }
 batch.flush('Auto',false);
 for(let o of root.children){o.material.name=o.name.split(' / ')[1];o.receiveShadow=true}
 return root;
}
export function traffic(scene,data,light){
 const rand=rng(8427);
 const routes=data.routes.filter(([k])=>k===1).map(q=>q[2]);
 const line=[];
 for(let [x,z] of [[-57,-283],[-17,-149],[4,-139],[60,-126],[166,-66],[165,-34],[142,17],[84,101],[-149,171],[-174,262]]){
   const next=routes.find(a=>hypot(a[0][0]-x,a[0][1]-z)<.86&&!(x===60&&a.at(-1)[0]<80));
   if(!next)continue;
   if(!line.length)line.push(next[0]);line.push(...next.slice(1))
 }
 const curve=new T.CatmullRomCurve3(line.map(([x,z])=>vec(x,height(x,z),z)));
 curve.arcLengthDivisions=700;
 const length=curve.getLength(),cars=[];
 const palette=[0xc3c5c9,0x383d43,0x681f11,0xbebabb,0xf1ece6,0x404848,0x102534,0x715445,0x323038,0xf2eeea,0x72868c,0x5a6269];
 const variants=[hatchback(.933),hatchback(1.067)];
 for(let i=0;i<palette.length;i++){
   const car=variants[i%2].clone();
   for(const o of car.children){
     const mat=o.material=o.material.clone();
     if(mat.name==='paint')mat.color.set(palette[i]);
   }
   const shadow=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x171312,transparent:true,opacity:.47,depthWrite:false}));
   shadow.rotation.x=-PI/2;shadow.scale.set(1.36,2.41,1);
   car.add(shadow);
   cars.push({car,shadow,offset:(i+rand()*.59)/palette.length});
   scene.add(car)
 }
 return (t,night,camera,tier=2)=>{
   for(let {car,shadow,offset} of cars){
     const k=(t*7.25/length+offset)%1,p=curve.getPointAt(k),v=curve.getTangentAt(k);
     const yaw=Math.atan2(v.x,v.z);
     car.position.set(p.x,height(p.x,p.z)-.013,p.z);
     car.rotation.set(-Math.asin(v.y),yaw,0,'YXZ');
     shadow.position.set(-.5*(light.value.x*cos(yaw)-light.value.z*sin(yaw)),.04,-.5*(light.value.z*cos(yaw)+light.value.x*sin(yaw)));
     car.visible=p.z<349&&p.z>-253&&(tier===2||camera.position.distanceToSquared(car.position)<(tier===0?180**2:325**2));
     for(const m of car.children)if(m.material.name==='front')m.material.color.setScalar(night?3.1:.76)
   }
 }
}
export function swifts(scene){
 const birds=[],r=rng(2957);
 const dark=new T.MeshBasicMaterial({color:0x28211d,side:T.DoubleSide});
 for(let i=0;i<14;i++){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(54),3));
   const bird=new T.Mesh(geo,dark);scene.add(bird);
   birds.push({bird,speed:.083+r()*.067,phase:r()*PI*2,cx:i<8?-16:-231,cz:i<8?0:-99,r:62+r()*60,h:45+r()*33})
 }
 return t=>{
   for(let {bird,speed,phase,cx,cz,r,h} of birds){
     const a=t*speed+phase;
     bird.position.set(cx+r*cos(a),h+7*cos(a*2.1),cz+r*sin(a));
     bird.rotation.set(.132*sin(2.1*a),-a,.35+.23*sin(a*2));
     const z=Math.max(0,sin(phase+t*.94))*sin(phase*4+t*23)*.12,attr=bird.geometry.attributes.position;
     let j=0;
     for(let s of [-1,1])for(const p of [[0,0,.14],[s*.142,.042,.069],[0,0,-.075],[0,0,-.075],[s*.142,.042,.069],[s*.286,z,-.13],[0,0,.14],[.041*s,0,-.165],[0,0,-.094]])attr.setXYZ(j++,...p);
     attr.needsUpdate=true
   }
 }
}
