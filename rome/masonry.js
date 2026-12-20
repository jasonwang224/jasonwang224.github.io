import * as T from 'three';
import {height,cos,sin,abs,PI,hypot,rng,tem,bas,terrace,col,rect} from './terrain.js';
// Static batches preserve UV scale even where stone courses meet obliquely.
export class Builder {
 constructor(scene,mats){this.scene=scene;this.mats=mats;this.bins=new Map();}
 face(m,pts,shade=1,uv=null,split=1){
   let b=this.bins.get(m);
   if(!b){b={pos:[],uv:[],rgb:[],ix:[]};this.bins.set(m,b)}
   let n=b.pos.length/3;
   let [r,g,bl]=Array.isArray(shade)?shade:[shade,shade,shade];
   for(let j=0;j<pts.length;j++){
     const p=pts[j],sh=j<2?split:1;
     b.pos.push(p[0],p[1],p[2]);b.uv.push(...(uv?uv[j]:[p[0],p[2]]));
     b.rgb.push(r*sh,g*sh,bl*sh);
     if(j>1)b.ix.push(n,n+j-1,n+j);
   }
 }
 wall(m,a,b,lo,hi,c=1,sh=.75,offset=0){
   let x=b[0]-a[0],z=b[1]-a[1],d=hypot(x,z);if(d<.008)return;
   let x1=a[0]-z/d*offset,x2=b[0]-z/d*offset,z1=a[1]+x/d*offset,z2=b[1]+x/d*offset;
   this.face(m,[[x1,lo,z1],[x2,lo,z2],[x2,hi,z2],[x1,hi,z1]],c,[[0,lo],[d,lo],[d,hi],[0,hi]],sh);
 }
 beam(m,a,b,y,h,w,c=1){
   const dx=b[0]-a[0],dz=b[1]-a[1],d=hypot(dx,dz);if(!d)return;
   const x=dz/d*w/2,z=-dx/d*w/2;
   const corners=[[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]];
   for(let i=0;i<4;i++)this.wall(m,corners[i],corners[(i+1)%4],y,y+h,c,.95);
   this.face(m,corners.map(([x,z])=>[x,y+h,z]),c);
 }
 frustum(m,a,b,r0,r1,c=1,n=8){
   const up=new T.Vector3().subVectors(b,a),length=up.length();if(length<.001)return;
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),up.normalize());
   const point=(p,r,k)=>new T.Vector3(cos(k)*r,0,sin(k)*r).applyQuaternion(q).add(p).toArray();
   for(let i=0;i<n;i++){
    const A=i*2*PI/n,B=(i+1)*2*PI/n;
    this.face(m,[point(a,r0,A),point(a,r0,B),point(b,r1,B),point(b,r1,A)],c,[[A*r0,0],[B*r0,0],[B*r0,length],[A*r0,length]],.8)
   }
 }
 column(m,x,y,z,r,h,c=1,t=r,n=8){
   this.frustum(m,new T.Vector3(x,y,z),new T.Vector3(x,y+h,z),r,t,c,n)
 }
 flush(name='Rome',cast=true){
   for(const [k,b] of this.bins){
    if(b.pos.length<9)continue;
    const mat=this.mats[k].clone();mat.vertexColors=true;mat.side=T.DoubleSide;
    let g=new T.BufferGeometry();
    for(let [key,d,l]of [['position',b.pos,3],['uv',b.uv,2],['color',b.rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(d,l));
    g.setIndex(b.ix);g.computeVertexNormals();g.computeBoundingSphere();
    let o=new T.Mesh(g,mat);o.name=name+' / '+k;
    o.castShadow=cast&&k!=='shadow'&&k!=='window';o.receiveShadow=true;
    this.scene.add(o);this.bins.delete(k);
   }
 }
}
const v=(x,y,z)=>new T.Vector3(x,y,z);
function oriented(loop){let area=0;for(let i=0;i<loop.length;i++){const [x,z]=loop[i],[x1,z1]=loop[(i+1)%loop.length];area+=x*z1-x1*z}return area<0?loop:loop.slice().reverse()}
function cap(batch,key,outline,holes,y,c){
  const np=p=>p.map(([x,z])=>new T.Vector2(x,z));
  const tris=T.ShapeUtils.triangulateShape(np(outline),holes.map(np)),pts=[outline,...holes].flat();
  for(const t of tris)batch.face(key,t.map(i=>[pts[i][0],y,pts[i][1]]),c);
}
function tint(hex){return new T.Color(hex).toArray()}
const palette=['#efd9b3','#e5b284','#f4dbb9','#da976e','#efe0c4','#e5c49e','#e7b89a','#ebc88c','#efe7d0','#ddaf7f','#dea581'].map(tint);
const shutters=['#415248','#625345','#535346','#49453c','#485048','#545340'].map(tint);
const scaled=(c,k)=>c.map(q=>q*k);
export function masonry(scene,mats,data){
 const b=new Builder(scene,mats),rand=rng(74230);
 const pick=a=>a[Math.floor(rand()*a.length)];
 function roof(P,holes,y,rubble,near,tint){
   const shade=rubble?.8+rand()*.7:.75+rand()*.55;
   cap(b,rubble?'masonry':'roof',P,holes,y,shade);
   if(rubble||!near)return;
   // Pitched strips on the street edges of the tiled roof. Chimneys, coping and gutters.
   const ctr=P.reduce((a,p)=>[a[0]+p[0]/P.length,a[1]+p[1]/P.length],[0,0]);
   for(let i=0;i<P.length;i++){
     const a=P[i],e=P[(i+1)%P.length],dx=e[0]-a[0],dz=e[1]-a[1],len=hypot(dx,dz);
     if(len<4)continue;
     b.beam('pale',a,e,y-.39,.26,.58,.82);
     b.beam('wood',a,e,y-.11,.19,.67,.72);
     const inset=Math.min(2.7,len*.29),rise=inset*.34;
     let pc=[a[0]+dz/len*inset+dx/len*inset*.42,y+rise,a[1]-dx/len*inset+dz/len*inset*.42],qc=[e[0]+dz/len*inset-dx/len*inset*.42,y+rise,e[1]-dx/len*inset-dz/len*inset*.42];
     b.face('roof',[[a[0],y+.06,a[1]],[e[0],y+.06,e[1]],qc,pc],shade,[[0,0],[len,0],[len-inset*.42,inset],[inset*.42,inset]]);
     b.wall('plaster',[pc[0],pc[2]],[qc[0],qc[2]],y-.02,y+rise,tint);
     if(len>8&&rand()>.5){
       let x=pc[0]*.66+qc[0]*.34,z=pc[2]*.66+qc[2]*.34;
       b.beam('plaster',[x-.37,z],[x+.37,z],y,.8+rise,.7,tint);
       b.beam('pale',[x-.49,z],[x+.49,z],y+.77+rise,.14,.91,.9);
       b.column('brick',x,y+.9+rise,z,.24,.52,.93,.21,7);
     }
   }
 }
 function streetFacade(a,e,y,h,tone,near,medium){
   const dx=e[0]-a[0],dz=e[1]-a[1],len=hypot(dx,dz);
   if(len<2.7||len>144||h<4)return;
   const n=Math.max(1,Math.floor(len/3.25)),pitch=len/n;
   const floors=Math.min(8,Math.max(1,Math.round(h/3.65))),story=h/floors;
   const shutter=pick(shutters);
   const pt=(s,o=0)=>[a[0]+(s*dx-o*dz)/len,a[1]+(s*dz+o*dx)/len];
   if(near)b.wall('ashlar',a,e,y-.33,y+1.03,.75,.45,.065);
   for(let row=0;row<floors;row++){
     let bottom=y+story*row+story*.236,top=bottom+story*.49;
     if(near&&row&&row%2===1)b.beam('pale',pt(0,.085),pt(len,.085),bottom-.59,.12,.19,.94);
     for(let j=0;j<n;j++){
       let u=(j+.5)*pitch;
       const door=row===0&&j===Math.floor(n/2)&&n>1;
       let x=door?1.06:Math.min(.63,pitch*.29),lo=door?y-.17:bottom;
       const plane=(mat,from,to,base,cap,off,shade=1)=>b.wall(mat,pt(u+from),pt(u+to),base,cap,shade,.83,off);
       if(!near&&!medium){plane('window',-x,x,lo,top,.07,.64+rand()*.74);continue}
       if(near)plane('pale',-x-.148,x+.148,lo-.126,top+.17,.092,.91);
       plane(door?'wood':'window',-x,x,lo,top,.121,rand()>.08?.76+rand()*.78:4);
       if(door||!near)continue;
       b.beam('pale',pt(u-x-.24,.14),pt(u+x+.24,.14),lo-.13,.15,.43,1);
       if(rand()<.83){
         let w=rand()<.19?x:0;
         for(let s of [-1,1])plane('plaster',s*(x+.55-w*1.7),s*(x+.09-w*1.8),lo,top+.02,.169,shutter);
       }
       plane('wood',-.037,.037,lo,top,.144,.93);
       plane('wood',-x,x,top-.46,top-.407,.14,1);
       if(row===1&&j%4===1&&rand()>.53){
         b.beam('pale',pt(u-1.52,.55),pt(u+1.52,.55),lo-.26,.17,1.1,1);
         b.beam('iron',pt(u-1.45,1.02),pt(u+1.45,1.02),lo+.68,.052,.054,1);
         for(let k=-1.45;k<1.47;k+=.214)plane('iron',k,k+.036,lo-.1,lo+.71,1.025,.6)
       }
     }
   }
 }
 for(const [kind,h,outline,...holes] of data.buildings){
    const P=oriented(outline);if(P.length<3)continue;
    const [x,z]=P[0],dist=hypot(x+70,z+42),near=dist<385,medium=dist<620;
    let lo=100,hi=-60;for(const [X,Z] of P){let Y=height(X,Z);lo=Math.min(lo,Y);hi=Math.max(hi,Y)}
    const y=kind?hi+h:Math.min(lo+h+1.3,hi+h),tone=pick(palette);
    for(const loop of [P,...holes]){
      for(let i=0;i<loop.length;i++){
       let a=loop[i],e=loop[(i+1)%loop.length];
       b.wall(!kind?(h>3?'brick':'masonry'):'plaster',a,e,lo-.72,y,kind?tone:.95+rand()*.36,kind?.63:.51);
       if(kind&&dist<790&&loop===P)streetFacade(a,e,hi,h,tone,near,medium);
      }
    }
    roof(P,holes,y,!kind,near||medium,tone);
 }
 b.flush('Rioni');
 // Lines are split where the ground bends, to seat the masonry and wire railings.
 for(let [style,h,line] of data.walls){
   for(let j=1;j<line.length;j++){
    let [x,z]=line[j-1],[xx,zz]=line[j],dx=xx-x,dz=zz-z,d=hypot(dx,dz);
    if(d<.10||d>180)continue;
    let [u,vv]=col(x,z),[ux,vz]=tem(x,z),[p,q]=bas(x,z);
    if(hypot(u/98,vv/82)<1||terrace(ux,vz)||rect(p,q,-53,48,-38,42))continue;
    if(hypot(x+130,z-50)<23||hypot(x+302,z+51)<16)continue;
    const n=Math.ceil(d/(style===0?2.65:4.5));
    for(let i=0;i<n;i++){
      const a=[x+dx*i/n,z+dz*i/n],e=[x+dx*(i+1)/n,z+dz*(i+1)/n],y=height(...a),ye=height(...e),top=(y+ye)/2+h;
      if(style===0){
        b.frustum('iron',v(a[0],y+h,a[1]),v(e[0],ye+h,e[1]),.028,.028,.94,4);
        b.frustum('iron',v(a[0],y+h*.49,a[1]),v(e[0],ye+h*.49,e[1]),.019,.019,1.12,4);
        b.column('iron',a[0],y-.1,a[1],.046,h+.21,.82,.041,4);
      }else{
        const base=Math.min(y,ye)-.42;
        b.beam(['iron','hedge','brick','masonry'][style],a,e,base,top-base,style===1?.8:.48,1.10);
        if(style>1)b.beam('ashlar',a,e,top,.145,.59,1);
      }
    }
   }
 }
 b.flush('Garden walls');
 // Roman lanterns and bollards.
 const lamps=[];
 for(let [x,z] of [...data.lights,...Array.from({length:13},(_,i)=>[119*cos(i*.235-.76),100*sin(i*.235-.76)])]){
   if(lamps.some(([X,Z])=>hypot(x-X,z-Z)<15))continue;
   const [u,w]=col(x,z);if(hypot(u/99,w/83)<1)continue;
   lamps.push([x,z]);const y=height(x,z);
   for(let [H,R,h,r] of [[-.1,.31,.33,.27],[.23,.26,.87,.184],[1.1,.22,.17,.21],[1.27,.148,4.08,.085],[5.35,.14,.26,.12],[5.61,.13,.15,.28],[5.76,.30,.07,.3],[6.51,.51,.22,.164],[6.73,.165,.27,.011]])b.column('iron',x,y+H,z,R,h,.84,r,8);
   b.column('lantern',x,y+5.83,z,.27,.68,.82,.444,6);
   for(let i=0;i<6;i++){
     const a=i*PI/3;b.frustum('iron',v(x+.27*cos(a),y+5.8,z+.27*sin(a)),v(x+.455*cos(a),y+6.52,z+.455*sin(a)),.033,.035,1,4)
   }
 }
 for(let i=0;i<91;i++){
   const a=i*PI*2/91,x=109*cos(a)*cos(.365)-92*sin(a)*sin(.365),z=109*cos(a)*sin(.365)+92*sin(a)*cos(.365);
   if(i%10<2||a>2.66&&a<3.6)continue;
   b.column('pale',x,-.04,z,.24,.62,.72,.196,10);b.column('pale',x,.58,z,.196,.08,.86,.138,10);b.column('iron',x,.66,z,.138,.014,.2,.13,10);
 }
 b.flush('Piazza');
 return lamps;
}

