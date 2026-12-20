import * as THREE from 'three';

// Site-local frames follow OSM relations 1841091, 1841087 and 1841078.
// All heights are relative to the two walking surfaces. Batch by site & finish.
export function buildForum(scene, materials) {
  const {sin,cos,PI:pi,hypot}=Math, sides=[-1,1];
  let seed=63037;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let bins={}, frame=[0,0,1,0], tint=[1,1,1];
  const colored=(c,fn)=>{const old=tint;tint=c;fn();tint=old};
  function local(x,z,a,fn){
    const old=frame,[u,v,c,s]=frame;
    frame=[u+c*x-s*z,v+s*x+c*z,c*cos(a)-s*sin(a),s*cos(a)+c*sin(a)];
    fn(); frame=old;
  }
  function face(m,pts,shade=1,uv=null) {
    const b=bins[m]??={p:[],t:[],c:[],i:[]}, n=b.p.length/3;
    const [u,v,c,s]=frame,[x0,y0,z0]=pts[0],[x1,y1,z1]=pts[1];
    const [x2,y2,z2]=pts.at(-1);
    const nx=(y1-y0)*(z2-z0)-(z1-z0)*(y2-y0);
    const ny=(z1-z0)*(x2-x0)-(x1-x0)*(z2-z0);
    const nz=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);
    const flat=Math.abs(ny)>Math.max(Math.abs(nx),Math.abs(nz));
    for(let k=0;k<pts.length;k++){
      const [x,y,z]=pts[k]; b.p.push(u+c*x-s*z,y,v+s*x+c*z);
      if(uv)b.t.push(...uv[k]);
      else if(flat)b.t.push(x,z);
      else b.t.push(Math.abs(nx)>Math.abs(nz)?z:x,y);
      b.c.push(tint[0]*shade,tint[1]*shade,tint[2]*shade);
      if(k>1)b.i.push(n,n+k-1,n+k);
    }
  }
  function flush(name,x,y,z,angle){
    const g=new THREE.Group();g.name=name; g.position.set(x,y,z);g.rotation.y=-angle;
    for(const [key,b] of Object.entries(bins)){
      const geo=new THREE.BufferGeometry(),mat=materials[key].clone();
      mat.side=THREE.DoubleSide;mat.vertexColors=true;
      for(const [a,k,l] of [['position','p',3],['uv','t',2],['color','c',3]])geo.setAttribute(a,new THREE.Float32BufferAttribute(b[k],l));
      geo.setIndex(b.i);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;mesh.name=name+' · '+key;g.add(mesh);
    }
    scene.add(g); bins={};
  }
  function join(m,a,b,t=1,loop=true){
    for(let i=0;i<a.length-(loop?0:1);i++){
      const j=(i+1)%a.length;
      face(m,[a[i],a[j],b[j],b[i]],t);
    }
  }
  const rect=(x,y,z,w,d)=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
  function box(m,x,y,z,w,h,d,t=1){
    const a=rect(x,y,z,w,d),b=rect(x,y+h,z,w,d);
    join(m,a,b,t);face(m,b,t);face(m,a,.72*t);
  }
  function cylinder(m,x,y,z,r,h,R=r,n=12,t=1){
    const ring=(y,r)=>Array.from({length:n},(_,i)=>[x+r*cos(i*2*pi/n),y,z+r*sin(i*2*pi/n)]);
    const a=ring(y,r),b=ring(y+h,R);join(m,a,b,t);face(m,b,t);face(m,a,.74*t);
  }
  // Arch with open soffit. Width includes both jambs, depth spans full masonry.
  function arch(m,x,y,z,w,h,d,r,spring,n=12,rim=0){
    const p=(w-2*r)/2;
    if(p>.001)for(const s of sides)box(m,x+s*(r+p/2),y,z,p,h,d);
    const arc=(i,Z,R=r)=>[x-R*cos(pi*i/n),y+spring+R*sin(pi*i/n),Z];
    for(let i=0;i<n;i++){
      const a=arc(i,z-d/2),b=arc(i+1,z-d/2),c=arc(i+1,z+d/2),e=arc(i,z+d/2);
      face(m,[a,b,c,e],.7);
      for(const s of sides){
        const Z=z+s*d/2,A=arc(i,Z),B=arc(i+1,Z);
        face(m,[A,B,[B[0],y+h,Z],[A[0],y+h,Z]]);
        if(rim){
          const k=Z+s*.07;
          face(m,[arc(i,k),arc(i+1,k),arc(i+1,k,r+rim),arc(i,k,r+rim)],.74+random()*.4);
        }
      }
    }
    face(m,rect(x,y+h,z,2*r,d));
  }
  function ridge(x,y,z,w,d,rise,wall='plaster'){
    const a=x-w/2,b=x+w/2;
    for(const X of [a,b])face(wall,[[X,y,z-d/2],[X,y,z+d/2],[X,y+rise,z]]);
    for(const s of sides){
      const k=z+s*(d/2+.23),v=hypot(rise+.1,d/2+.23);
      face('roof',[[a-.22,y-.1,k],[b+.22,y-.1,k],[b+.22,y+rise,z],[a-.22,y+rise,z]],1,[[0,0],[w,0],[w,v],[0,v]]);
      box('stone',x,y-.19,z+s*d/2,w+.34,.18,.38);
    }
    box('roof',x,y+rise-.05,z,w+.48,.16,.22);
  }
  // Individually fractured parapets with a darker exposed core.
  function ragged(x,y,z,w,d,heights){
    const n=heights.length-1;
    for(let i=0;i<n;i++){
      const a=x-w/2+i*w/n,b=a+w/n;
      const A=rect((a+b)/2,y,z,w/n,d),B=A.map(([X,Y,Z],j)=>[X,y+heights[i+(j===1||j===2?1:0)],Z]);
      const t=.8+random()*.25;
      for(let j=0;j<4;j++)if(j%2===0||j===1&&i===n-1||j===3&&!i){
        const k=(j+1)%4;face('brick',[A[j],A[k],B[k],B[j]],t);
      }
      face('stone',B,.56);
      box('brick',(a+b)/2,(B[0][1]+B[1][1])/2-.13,z+(random()-.5)*d*.7,w/n*.73,.18+random()*.32,d*.32,t);
    }
  }
  function crag(x,y,z,w,d,h,n=12){
    ragged(x,y,z,w,d,Array.from({length:n+1},()=>h*(.58+.42*random())));
  }

  // Separate detail stream: adding scatter never moves existing surveyed features.
  let debrisSeed=72483;
  const rand=()=>((debrisSeed=Math.imul(1664525,debrisSeed)+1013904223>>>0)/4294967296);
  const spread=t=>(rand()-.5)*t;
  // A split piece of stone with clipped corners, individually chipped edges
  // and a tilted upper bed. Large pieces retain broken hairline joints.
  function chip(mat,x,y,z,w,h,d,a=0,t=1,cut=.25){
    local(x,z,a,()=>{
      const u=w/2,v=d/2,e=Math.min(w,d)*cut;
      const outline=[[-u+rand()*e,-v],[u-rand()*e,-v],[u,-v+rand()*e],[u,v-rand()*e],[u-rand()*e,v],[-u+rand()*e,v],[-u,v-rand()*e],[-u,-v+rand()*e]];
      const base=outline.map(([X,Z])=>[X,y,Z]);
      const slope=spread(Math.min(.22*h,.08));
      const bed=outline.map(([X,Z])=>[X,y+h*.77+slope*X/w,Z]);
      const top=outline.map(([X,Z])=>[X*(1-cut*.37*rand()),y+h*(1-cut*.34*rand())+slope*X/w,Z*(1-cut*.37*rand())]);
      if(h<.095)join(mat,base,top,t*.89);
      else {join(mat,base,bed,t*.85);join(mat,bed,top,t*.92)}
      face(mat,top,t);
      if(w>1&&rand()<.4) {
        let X=spread(w*.24);
        for(let k=0;k<5;k++){
          const Z=v*(k*.23-.77),U=X+spread(w*.17),V=Z+v*.23;
          const Y=y+h+.007;
          face('darkStone',[[X,Y,Z],[X+.012,Y,Z],[U+.009,Y,V],[U,Y,V]],.43);
          X=U;
        }
      }
    });
  }
  function splinters(x,y,z,dx,dz,n,size){
    for(let j=0;j<n;j++){
      const X=x+spread(dx),Z=z+spread(dz),r=size*(.14+.86*rand()**2);
      const pts=Array.from({length:5},(_,k)=>[X+r*cos(k*1.257)*(.29+.4*rand()),y,Z+r*sin(k*1.257)*(.17+.28*rand())]);
      const apex=[X+spread(.36*r),y+r*(.17+.44*rand()),Z+spread(.12*r)];
      const m=['masonry','pale','stone','brick','brick'][j%5];
      for(let i=0;i<5;i++)face(m,[pts[i],pts[(i+1)%5],apex],.66+rand()*.4);
    }
  }
  function herb(x,y,z,h,count=10){
    const dry=rand()<.24;
    colored(dry?[1.26,.89,.38]:[.72+rand()*.43,.91+rand()*.4,.64],()=>{
      for(let i=0;i<count;i++){
        const a=rand()*2*pi,l=h*(.38+rand()*.67),w=l*(.047+rand()*.144);
        const u=x+spread(h*.38),v=z+spread(h*.38),bend=l*(.1+rand()*.81);
        const foot=[u,y,v],tip=[u+cos(a)*bend,y+l*(1-.58*bend/l),v+sin(a)*bend];
        const L=[u+cos(a)*bend*.33-w*sin(a),y+l*.45,v+sin(a)*bend*.33+w*cos(a)];
        const R=[L[0]+2*w*sin(a),L[1],L[2]-2*w*cos(a)];
        face('grass',[foot,L,R],.53);face('grass',[L,R,tip],.83+rand()*.51);
      }
    });
  }
  function fringe(x,y,z,w,d,n,high){
    for(let j=0;j<n;j++)herb(x+spread(w),y,z+spread(d),(.29+.71*rand())*high,5);
  }
  // Fractured shafts with a dressing ring and exposed axial dowel hole.
  function drum(x,y,z,r,h,mat='marble'){
    const N=19;
    const rim=(R,dy,broken)=>Array.from({length:N},(_,j)=>{
      const a=j*2*pi/N,rad=R*(1-rand()*.034);
      return [x+rad*cos(a),y+dy-(broken?h*(.06*rand()+.26*Math.max(0,sin(a-.6))):0),z+rad*sin(a)];
    });
    const base=rim(r,0,false),top=rim(r*.96,h,true),ring=rim(r*.73,h*.815,false),core=rim(r*.094,h*.815,false);
    join(mat,base,top,.84);join('stone',top,ring,.91);join(mat,ring,core,.93);face('shadow',core);
    cylinder(mat,x,y,z,r*1.04,.07,r*1.02,19,.89);
    for(let j=0;j<8;j++){
      const a=rand()*2*pi;
      splinters(x+1.1*r*cos(a),y,z+1.1*r*sin(a),.3,.3,2,.16);
    }
  }
  // Meandering fissures on exposed upright masonry; local +Z faces the viewer.
  function fault(x,y,z,h,w){
    let a=x,b=y;
    const n=Math.max(6,Math.ceil(h*3));
    for(let i=0;i<n;i++){
      const X=a+spread(h*.117),Y=b-h/n,W=w*(1-i*.65/n);
      face('shadow',[[a,b,z],[a+W,b,z],[X+W*.81,Y,z],[X,Y,z]],.76);
      if(i%3===1)face('shadow',[[X,Y,z],[X+W,Y,z],[X+spread(.22*h),Y-.09*h,z]],.86);
      a=X;b=Y;
    }
  }
  // Flush iron drain covers along the renewed edges of the walks.
  function drain(x,y,z){
    box('darkStone',x,y,z,.68,.018,.47);
    box('shadow',x,y+.018,z,.58,.006,.36,.6);
    for(let i=-5;i<=5;i++)box('iron',x+.052*i,y+.023,z,.02,.012,.39,1.21);
  }
  function turf(x,z,w,d,n){
    const nx=Math.ceil(w/2.6),nz=Math.ceil(d/2.4),grid=[];
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const X=x+w*(i/nx-.5),Z=z+d*(j/nz-.5);
      grid.push([X+spread(.26),.026+spread(.026),Z+spread(.27)]);
      const k=grid.length-1;
      if(i&&j){
        const tile=[grid[k-nz-2],grid[k-nz-1],grid[k],grid[k-1]];
        face('grass',tile);
        const C=bins.grass.c;
        tile.forEach(([u,_,v],j)=>{
          const light=.94+.086*sin(u/4+v*.45)+.054*cos(v*1.14+u*.28);
          const idx=C.length-12+3*j;
          C[idx]=light*(1+.11*cos(u*.44+v*.49));
          C[idx+1]=light;C[idx+2]=light*.94;
        });
      }
    }
    fringe(x,.021,z,w,d,n,.16);
    for(const s of sides)fringe(x,.02,z+s*d/2,w,.24,Math.ceil(w*.9),.18);
  }
  function slabWalk(x,z,w,d,n){
    for(let j=0;j<n;j++){
      let a=-w/2;
      while(a<w/2-.02){
        let l=1.24+rand()*1.18;
        if(a+l>w/2-.61)l=w/2-a;
        const t=.82+rand()*.16;
        colored([1.02,1,.953],()=>chip('pale',x+a+l/2,.012,z-d/2+(j+.5)*d/n,l-.016,.034+spread(.007),d/n-.013,0,t,.09));
        a+=l;
      }
    }
  }

  // Fractured travertine, tufa and tile wound around an exposed concrete core.
  function heap(x,z,w,d,h,y=0,n=22){
    const crest=(r,Y)=>Array.from({length:11},(_,j)=>{
      const a=j*pi*2/11,R=r*(.8+rand()*.2);
      return [x+R*w*.5*sin(a),y+Y*(.86+rand()*.16),z+R*d*.5*cos(a)];
    });
    const base=crest(1,.001),mid=crest(.69,h*.71),top=crest(.31,h*.92);
    join('masonry',base,mid,.78);join('masonry',mid,top,.9);face('soil',top,.69);
    for(let j=0;j<n;j++){
      const a=rand()*2*pi,r=Math.sqrt(rand())*.99;
      const X=x+w*.46*r*sin(a),Z=z+d*.46*r*cos(a);
      const k=rand()*.28+.12,H=Math.max(.04,h*(1-r*r));
      const b=H*.71;
      const m=['brick','stone','masonry','pale','brick','masonry','masonry'][j%7];
      const A=rect(X,y+b*.65,Z,k*1.6,k);
      const B=A.map(([u,v,l])=>[u+spread(k*.42),y+H+rand()*k*.66,l+spread(k*.35)]);
      join(m,A,B,.65+rand()*.37);face(m,B,.77+rand()*.4);
    }
    splinters(x,y+.014,z,w*1.28,d*1.26,n*2,.24);
    fringe(x,y+.003,z,w*1.16,d*1.21,9,.34);
  }
  // Small, recessed losses interrupt the brick facing. Individual slivers
  // of the fractured rim reveal the aggregate underneath.
  function wound(x,y,z,w,h){
    const roughness=.38+.72*rand();
    w*=roughness;
    h*=.28+.77*rand();
    x+=spread(.38*w);y+=spread(.77*h);
    const n=13;
    const ring=Array.from({length:n},(_,i)=>{
      const a=i*2*pi/n,k=.15+rand()*.42;
      return [x+k*w*cos(a),y+k*h*sin(a),z+.016];
    });
    const rim=ring.map(([X,Y,Z])=>[x+(X-x)*1.23,y+(Y-y)*1.22,Z+.023*rand()]);
    colored([.95,.65,.5],()=>{
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      face('masonry',[ring[i],ring[j],[x,y,z+.013]],.49+rand()*.21);
      face('brick',[rim[i],rim[j],ring[j],ring[i]],.85+rand()*.44);
    }
    for(let i=0;i<7;i++){
      const X=x+spread(.54*w),Y=y+spread(.57*h),r=(rand()*.08+.036)*Math.min(w,h,1.4);
      const A=[X-r,Y-.5*r,z+.024],B=[X+r,Y-.65*r,z+.024],C=[X,Y+r,z+.024],D=[X,Y,z+.052+rand()*.041];
      const m=i%4===0?'brick':'masonry';
      face(m,[A,B,D],.48);face(m,[B,C,D],.74);face(m,[C,A,D],.9);
    }
    });
  }

  // Venus and Roma. The temple base is continuous with the modern terrace.
  for(const [a,b,c,e] of [[-80,73,-35,31],[-73,73,31,39],[-39,73,39,45],[-39,45,-56,-35],[45,70,-49,-35],[-101,-80,-20,1]]){
    box('brick',(a+b)/2,-10.1,(c+e)/2,b-a,9.91,e-c);
    colored([1.12,1.07,.99],()=>box('soil',(a+b)/2,-.19,(c+e)/2,b-a,.19,e-c));
  }
  for(const [x,z,a,w] of [[73,5,pi/2,80],[-35,45,0,8],[23,45,0,100],[3,-56,0,84],[57.5,-49,0,25],[-56,39,0,34]]){
    local(x,z,a,()=>{
      box('stone',0,-.52,0,w,.58,.86);
      for(let i=-w/2+1;i<w/2;i+=2)box('iron',i,.05,0,.045,1.03,.045);
      for(const y of [.27,.66,1.05])box('iron',0,y,0,w,.038,.04);
      for(let i=-w/2+1.9;i<w/2;i+=4.2)box('brick',i,-9.95,0,1.38,8.96,1.25,.85);
    });
  }
  for(let j=0;j<10;j++)box('pale',-29,-.18*(j+1),45.21+.377*j,4,.18,.403,.92);
  for(const s of sides){
    const z=s===1?37:-51.5;
    turf(7,s===1?26:-39,88,17,202);
    box('stone',s===1?36:-0.5,.01,z,s===1?58:73,.1,2.5);
    for(let i=0;i<(s===1?10:17);i++){
      const x=s===1?16+i*4.73:-31+i*4.69;
      box('marble',x,.11,z,1.72,.26,1.72,.85);
      for(const [y,r,h,R] of [[.37,.83,.13,.85],[.5,.85,.12,.73],[.62,.71,.15,.63],[.77,.65,.09,.65]])cylinder('pale',x,y,z,r,h,R,16);
      const hue=.83+random()*.24, height=9.7+random()*.36;
      colored([.91,.96,1.03],()=>{
        cylinder('darkStone',x,.86,z,.627,height*.4,.6,18,hue);
        cylinder('darkStone',x,.86+height*.4,z,.6,height*.6,.508,18,hue);
        cylinder('darkStone',x,.86+height,z,.515,.118,.56,18,hue);
      });
    }
    for(let i=0;i<22;i++){
      const x=-47.25+i*4.5,Z=-6+s*20;
      if(x<-9&&s===-1)continue;
      if(x===(s>0?29.25:42.75))continue;
      box('pale',x,.01,Z,2.19,.12,2.19,.85);
      cylinder('hedge',x,.13,Z,1,.83,.95,12);
      cylinder('hedge',x,.96,Z,.95,.14,.83,12);
    }
    turf(33,-6+s*12,43,11.94,94);
    box('hedge',35,.03,-6+s*17.2,33,.59,1.1);
  }
  turf(58,-21.2,6,17.8,33);
  turf(58,9.2,6,17.8,33);
  box('darkStone',37,.001,-6,52,.011,11.98,.89);
  slabWalk(37,-6,52,11.98,10);
  // Lateral travertine margins and a strip of basalt paving at the lookout.
  box('via',67,.002,-6,5.3,.012,61,.97);
  for(const s of sides){
    for(let i=0;i<29;i++){
      const X=11.9+i*1.79;
      chip('stone',X,.007,-6+s*6.12,1.777,.083,.26,0,.9+rand()*.27,.2);
      if(i%7===4)drain(X,.047,-6+s*5.62);
    }
    for(let i=0;i<23;i++){
      const X=spread(81)+7,Z=s===1?34.35:-47.5;
      fringe(X,.01,Z,1.47,.8,4,.22);
    }
    // Broken peristyle bases within the footprint of the former hedge line.
    for(let i=0;i<9;i++){
      const x=spread(28)+31,z=-6+s*(18.9+rand()*2.2);
      chip(i%2?'marble':'masonry',x,.021,z,.38+rand()*.81,.12+rand()*.27,.5+rand()*.5,spread(.46),.89);
      splinters(x,.034,z,1.8,1.6,11,.23);
      fringe(x,.024,z,2,1.54,5,.37);
    }
    const X=s>0?29.25:42.75,Z=-6+s*20;
    chip('marble',X,.022,Z,2.49,.24,2.52,0,.87,.17);
    drum(X,.25,Z,1.03,1.35,'stone');
    for(let i=0;i<7;i++){
      const x=12+rand()*13,z=-6+s*(8+rand()*2.7);
      chip(i%3?'marble':'stone',x,.02,z,.5+rand()*.67,.1+rand()*.21,.42+rand()*.45,spread(.41),.78);
      splinters(x,.04,z,1.74,1.19,8,.22);
    }
    // Carved, dislocated threshold fragments and a worn track along the portico.
    const z=s>0?37:-51.5,x=s>0?36:3;
    for(let j=0;j<35;j++){
      const u=x+(j-17)*1.78;
      if(s>0&&j>32)continue;
      chip('stone',u,.004,z-s*1.53,1.747,.075+rand()*.045,.55,spread(.018),.85+rand()*.19,.19);
      if(j%3===0)fringe(u,.01,z-s*1.84,1.65,.17,4,.17);
    }
  }
  for(let j=0;j<10;j++){
    const x=-64+j*3.06,z=25.8+spread(2.7);
    const h=.16+rand()*.27;
    chip('marble',x,.01,z,2.13,h,1.07,spread(.25),.81);
    if(j%3===0)drum(x,h*.93,z,.55,.43);
    splinters(x,.012,z,3.04,2.16,22,.34);
    fringe(x,.003,z,2.54,2.25,6,.41);
  }

  // The conch faces east. Diamond coffers are clipped at the springing line
  // and mapped to the hemispherical intrados, with physically inset reveals.
  local(9,-6,-pi/2,()=>{
    const shell=(u,v,r)=>[r*sin(u)*cos(v),10.7+r*sin(v),-r*cos(u)*cos(v)];
    for(let i=0;i<30;i++){
      const u=(i/30-.5)*pi,v=u+pi/30;
      const wall=(r,y)=>[u,v].map(a=>[sin(a)*r,y,-cos(a)*r]);
      join('brick',wall(8,0),wall(8,10.7),.78,false);
      join('brick',wall(9.6,0),wall(9.6,10.7),1,false);
      for(const y of [.45,9.95,10.44]){
        join('stone',wall(7.7,y),wall(7.7,y+.23),.79,false);
        join('stone',wall(7.7,y+.23),wall(8,y+.23),1,false);
      }
      for(let j=0;j<10;j++){
        const a=j*pi/20,b=(j+1)*pi/20;
        face('brick',[shell(u,a,9.6),shell(v,a,9.6),shell(v,b,9.6),shell(u,b,9.6)]);
      }
    }
    for(let i=0;i<=18;i++)for(let j=i%2;j<=14;j+=2){
      const ring=(scale,r)=>[[-1,0],[0,-1],[1,0],[0,1]].filter(([a,b])=>i+a>=0&&i+a<=18&&j+b>=0&&j+b<=14).map(([a,b])=>shell((i+a*scale-9)*pi/18,(j+b*scale)*pi/28,r));
      const a=ring(1,8),b=ring(.83,8),c=ring(.65,8.29),d=ring(.52,8.29),e=ring(.46,8.42);
      join('brick',a,b,1.16);join('brick',b,c,.69);join('brick',c,d,.95);join('brick',d,e,.6);face('brick',e,.48);
    }
    for(const s of sides){
      for(let i=0;i<20;i++){
        const a=i*pi/40,b=(i+1)*pi/40;
        const point=(r,t,z)=>[s*r*cos(t),10.7+r*sin(t),z];
        face('brick',[point(8,a,.05),point(8,b,.05),point(9.6,b,.05),point(9.6,a,.05)],.78+random()*.35);
        face('brick',[point(9.6,a,0),point(9.6,b,0),point(9.6,b,-5),point(9.6,a,-5)]);
      }
      box('brick',s*9.58,0,-3.9,3.16,10.7,7.8);
      box('brick',s*10.32,10.7,-3,1.52,4.2,6);
      crag(s*10.32,14.9,-3,1.52,6,2.3,5);
      box('brick',s*10.6,0,-8,3.2,11,5);
      crag(s*10.6,11,-8,3.2,5,4.4,7);
      for(let j=0;j<12;j++){
        box('shadow',s*(9.82+.37*random()),1.14+j*1.23,.008,.21,.21,.042);
        box('brick',s*10.12,1.42+j*1.23,.026,1.6,.091,.114,.76);
      }
      for(let j=0;j<126;j++){
        const h=random()*15.5;
        box(j%8?'brick':'stone',s*(h<10?8.4+random()*2.42:9.88+random()*.87),h,.045,.13+.51*random(),.12+.16*random(),.14,.51+random()*.52);
      }
      box('stone',s*9.49,.02,.19,3.25,.52,.51,.86);
      box('pale',s*9.6,10.34,.17,3.19,.27,.49,.69);
      for(let j=0;j<7;j++){
        const a=s*(j+.5)*.2;
        local(7.92*sin(a),-7.92*cos(a),a,()=>{
          for(let n=0;n<5;n++)box('shadow',0,1.43+n*1.67,0,.15,.16,.08,.73);
          box('brick',0,8.92,0,1.58,.15,.23,.64);
        });
      }
    }
    box('brick',0,0,-10.3,19.3,14,1.9);
    crag(0,14,-10.3,19.3,1.9,2.3);
    box('brick',0,0,1.8,6.2,1.8,4.5);
    box('pale',0,1.8,1.8,6.5,.24,4.8);
    crag(0,2.04,1.8,4.6,3.9,.55);
  });
  for(const s of sides){
    const z=-6+s*11.8;
    box('brick',-12,0,z,24,10.6,2.2);
    crag(-12,10.6,z,24,2.2,2.8,20);
    for(let i=0;i<5;i++){
      const x=-3-i*4.55;
      box('marble',x,.01,z-s*1.99,1.5,.56,1.48);
      cylinder('darkStone',x,.57,z-s*1.99,.46,7.6,.38);
      box('pale',x,8.17,z-s*1.99,1,.52,1);
    }
    box('pale',-12,8.69,z-s*1.99,23,.53,1.5);
  }
  for(let i=0;i<6;i++){
    const x=10.5+i*3;
    box('brick',x,0,6,3,1.5,2);
    const h=[9,7.8,4,4.2,2.1,.8][i];
    crag(x,1.5,6,3,2,h,6);
    box('brick',x,0,4.7,1.32,1.5+.55*h,.82);
  }

  // Earth exposed at the foot of the cella. Keep the aisle through the
  // sanctuary clear, with the larger fragments up against the surviving walls.
  for(let i=0;i<6;i++){
    const x=10.5+i*3,h=[9,7.8,4,4.2,2.1,.8][i];
    local(x,5,pi,()=>{
      wound(.91,.71+.23*h,0,.82,1.06);
      fault(-.8,1.26+.48*h,.015,.54*h,.026);
    });
    wound(x,1.3+.24*h,7,1.05,.93);
    if(i%2===0)heap(x,7.46,2.41,1.18,.39);
    fringe(x,.01,7.13,2.7,.3,8,.48);
    splinters(x,.03,4.18,2.9,1.62,22,.29);
  }
  for(const s of sides){
    local(9,-6,-pi/2,()=>{
      for(let j=0;j<4;j++){
        const x=s*(9.42+spread(.72));
        wound(x,1.14+j*3.11,.03,1.24,1.25+rand()*.98);
        fault(x,3.45+j*3.11,.058,2.65,.03);
      }
      heap(s*9.61,.57,2.71,1.38,.49);
      for(let j=0;j<8;j++){
        const a=s*(.2+j*.153);
        local(7.91*sin(a),-7.91*cos(a),a,()=>{
          if(j%3===1)wound(0,3.7+rand()*5,-.044,1.13,1.76);
          fault(0,8.62,-.013,1.7+rand()*3,.023);
          splinters(0,.02,.49,1.26,.84,8,.24);
        });
      }
      fringe(s*10.37,10.54,.21,1.47,.22,5,.57);
      fringe(s*3.1,.015,1.92,.51,3.8,8,.39);
      chip('masonry',s*2.12,2.09,1.67,1.42,.7,2.1,spread(.24),.79);
    });
    for(let i=0;i<6;i++){
      const x=-1.55-i*3.86,z=-6+s*12.9;
      local(x,z,s===1?0:pi,()=>{
        wound(0,3.44+rand()*3,0,1.44+rand(),1.83+rand()*1.4);
        fault(.73,10.54,.02,4+rand()*4,.031);
        box('brick',0,8.33,0,3.83,.14,.31,.73);
        for(let j=0;j<4;j++)box('shadow',-.77,1.88+j*2.45,.016,.17,.21,.062,.53);
        fringe(0,.006,.32,3.96,.61,9,.42);
      });
    }
  }
  // Opus sectile fragments in the west cella, using muted porphyry and
  // contrasting pale stone rather than a fully reconstructed pavement.
  for(let j=0;j<6;j++)for(let k=0;k<4;k++){
    const x=-4.9-j*3.35,z=-11.02+k*3.35;
    if(rand()<.19)continue;
    chip('marble',x,.001,z,3.32,.046,3.32,0,.89,.086);
    colored([1.23,.67,.55],()=>cylinder('darkStone',x,.05,z,1.41,.02,1.41,20));
    cylinder('marble',x,.071,z,1.16,.017,1.16,20,.93);
    local(x,z,pi/4,()=>box('stone',0,.09,0,1.45,.013,1.45,.75));
  }

  // Monastery wings and arcaded cloister.
  function windowBay(x,y,z,w,h){
    box('stone',x,y,z,w+.27,h+.24,.15);
    box('window',x,y+.12,z+.12,w,h,.09);
    for(let side of sides)box('wood',x+side*(w*.5-.016),y+.114,z+.189,.048,h,.064,.74);
    box('wood',x,y+.12,z+.189,.062,h,.08);
    box('wood',x,y+.7*h,z+.189,w,.067,.08);
    box('pale',x,y-.03,z,w+.47,.16,.5);
    box('pale',x,y+h+.13,z,w+.4,.088,.32,.83);
    if(h>1.4)for(let s of sides)colored([.19,.265,.18],()=>box('plaster',x+s*(w*.71+.169),y+.143,z+.113,w*.424,h-.058,.178,.66));
  }
  function wing(x,z,w,d,h,a=0){
    local(x,z,a,()=>{
      colored([1.09,.81,.59],()=>box('plaster',0,0,0,w,h,d));
      ridge(0,h,0,w,d,d*.19);
      for(const s of sides)local(s*w/2,0,s*pi/2,()=>{
        const n=Math.max(2,Math.floor(d/3.64));
        for(let i=0;i<n;i++)for(let y=1.45;y+2<h;y+=4.1)windowBay((i+.5-n/2)*d/n,y,0,1.05,1.88);
        for(let y=4;y<h;y+=4.1)box('stone',0,y,0,d,.15,.32);
        box('stone',0,h-.22,0,d+.33,.23,.41);
        windowBay(0,h+.42,0,.81,.95);
      });
      for(const s of sides)local(0,s*d/2,s===1?0:pi,()=>{
        const n=Math.floor(w/3.85);
        for(let i=0;i<n;i++)for(let y=1.45;y+2<h;y+=4.1)windowBay((i+.5-n/2)*w/n,y,0,1.03,1.88);
        for(let y=4;y<h;y+=4.1)box('stone',0,y,0,w,.15,.32);
      });
    });
  }
  wing(-42,-29,40,12,13.35);
  wing(-17,-26,13,17,10.9);
  wing(-43,6.25,39,9.5,10.4);
  wing(-29,-10.75,24.5,8,12.55,pi/2);
  wing(-58,-10.75,24.5,8,13,pi/2);
  box('grass',-43.5,.01,-10.75,12,.04,14);
  for(let i=0;i<4;i++)local(-43.5,-10.75,i*pi/2,()=>{
    const w=i%2?24.5:21,z=i%2?7.6:9.35,n=i%2?8:7;
    for(let j=0;j<3;j++){
      for(let k=0;k<n;k++){
        const x=(k+.5-n/2)*w/n;
        arch('plaster',x,j*3.41,z,w/n,3.41,.58,1.21,1.91,8);
        box('pale',x-w/(2*n),j*3.41+1.74,z,.79,.2,.79);
      }
      box('pale',0,j*3.41+3.22,z,w,.19,.95);
      if(j)box('stone',0,j*3.41,z,w,.69,.33);
    }
    box('roof',0,10.23,z+1.5,w,.27,4.25);
    box('hedge',0,.05,5.7,11.4,.62,.58);
  });
  cylinder('marble',-43.5,.04,-10.75,1.71,.53,1.81,16);
  cylinder('darkStone',-43.5,.57,-10.75,1.57,.03,1.57,16);

  // Santa Francesca Romana, west front and raised nave.
  local(-100.5,-9.5,pi/2,()=>{
    colored([1.11,.72,.5],()=>{
      box('plaster',0,0,-21,20,10.5,34);
      box('plaster',0,10.5,-21,11.8,7.12,34);
    });
    local(0,-21,pi/2,()=>{
      ridge(0,17.62,0,35,11.8,2.88);
      for(const s of sides){
        face('roof',[[-17,10.51,s*10.3],[17,10.51,s*10.3],[17,12.22,s*5.88],[-17,12.22,s*5.88]]);
        local(0,s*5.92,s===1?0:pi,()=>{
          for(let i=-2;i<=2;i++)windowBay(i*6.47,13.04,0,2,3.47);
        });
      }
    });
    box('wood',0,.01,-3.9,3.98,6.75,.4);
    box('marble',0,8.75,-2,11.7,9,4);
    arch('marble',0,0,0,10,8.75,1,2.36,5.49,16,.31);
    windowBay(0,11.29,.1,3.17,4.15);
    for(let i=-7;i<=7;i++)cylinder('pale',i*.25,11.2,.59,.067,.96,.088,7);
    box('pale',0,12.16,.59,3.83,.17,.29);
    box('pale',0,9.15,.17,5.94,1.52,.32);
    box('marble',0,9.3,.36,5.55,1.24,.17);
    for(const s of sides){
      arch('pale',s*7.72,0,-.59,5.44,9.88,.93,1.6,4.54,12,.25);
      box('pale',s*7.72,9.72,-.76,5.62,.46,2.3);
      box('stone',s*7.72,10.18,-.76,5.68,.14,2.4);
      box('marble',s*7.72,7.19,0,3.42,1.18,.22);
      for(const x of [3.35,4.71,9.76]){
        const h=x>5?9.43:17.18,z=x>5?.05:.63;
        box('pale',s*x,0,z,1.21,2.16,.86);
        box('marble',s*x,2.16,z,.92,h-2.96,.56);
        for(const [y,w] of [[.13,1.29],[2.13,1.3],[2.37,1.08],[h-.89,1.01],[h-.63,1.23],[h-.33,1.42]])box('marble',s*x,y,z,w,.25,w*.79);
      }
      cylinder('marble',s*1.99,11.22,.49,.24,4.48,.2);
      box('pale',s*1.99,15.7,.49,.68,.37,.68);
      face('pale',[[s*5.1,10.32,.03],[s*10,10.32,.03],[s*7.02,12.11,.03],[s*5.1,16.46,.03]]);
    }
    for(const [y,w,h,d] of [[17.13,11.43,.19,1.93],[17.32,11.25,1.11,1.66],[18.43,11.74,.28,2.11],[18.71,12.11,.18,2.42]])box('marble',0,y,.43,w,h,d);
    for(let i=-12;i<=12;i++)box('pale',i*.44,18.12,1.43,.25,.31,.35);
    face('pale',[[-6,18.89,1],[6,18.89,1],[0,21.8,1]]);
    for(const s of sides)for(let i=0;i<20;i++)box('marble',s*(i+.5)*.3,21.71-i*.145,1.15,.35,.4,.81);
    for(const x of [-9.82,-5.82,0,5.82,9.82]){
      const y=!x?22:Math.abs(x)>6?10.32:19.17;
      box('pale',x,y,1,.91,.53,.93);
      cylinder('marble',x,y+.53,1,.4,1.48,.25,9);
      cylinder('marble',x,y+2.01,1,.19,.4,.16,9);
    }
  });
  // Romanesque campanile with coupled arches and open upper belfry.
  local(-69.3,-16.75,0,()=>{
    box('brick',0,0,0,6.5,13.65,6.5);
    for(let j=0;j<5;j++){
      const y=13.65+j*4.14;
      for(let k=0;k<4;k++)local(0,0,k*pi/2,()=>{
        const n=j<2?2:3,step=4.81/n;
        for(const side of sides)box('brick',side*2.825,y,2.91,.85,3.81,.68);
        for(let i=0;i<n;i++)arch('brick',(i+.5-n/2)*step,y,2.91,step,3.81,.66,step*.424,2.17,9,.15);
        for(let i=1;i<n;i++){
          const x=(i-n/2)*step;
          cylinder('pale',x,y,3.21,.147,1.98,.126,8);
          box('marble',x,y+1.92,3.18,.4,.27,.46);
        }
        for(let i=-7;i<=7;i++)box(i%3?'brick':'pale',i*.41,y+3.51,3.25,.21,.22,.34);
        box('pale',0,y+2.13,3.25,5.95,.093,.21);
      });
      box('stone',0,y+3.79,0,6.9,.14,6.9);
      box('brick',0,y+3.93,0,7.12,.21,7.12);
      if(j>=3)cylinder('darkStone',0,y+.85,0,.79,1.73,.4);
    }
    const ring=rect(0,34.35,0,7.27,7.27);
    for(let i=0;i<4;i++)face('roof',[ring[i],ring[(i+1)%4],[0,36.51,0]]);
    box('iron',0,36.49,0,.081,1.72,.081);
    box('iron',0,37.63,0,.96,.081,.081);
  });
  flush('Venus and Roma · Santa Francesca Romana',-213,9.1,-70,.355);

  // Basilica Nova. Three surviving transverse barrel vaults, 23.5 m clear.
  colored([1.17,1.11,1.06],()=>box('soil',-.5,-.34,2.5,91,.34,71));
  box('via',-9,-.34,40,20,.34,4);
  box('stone',-.5,-.78,2.5,91,.44,71);
  for(let i=0;i<4;i++)box('pale',-9,-.18*(i+1),42.31+.62*i,20,.18,.62);
  const spring=12.75,r=11.75,zN=-30,zS=-10;
  for(const x of [-49.5,-18.5,12.5,43.5]){
    local(x,-20.9,pi/2,()=>{
      arch('brick',0,0,0,23.8,spring,7.5,5.17,6.71,20,.68);
      for(const s of sides){
        box('stone',0,11.95,s*3.79,23.6,.38,.51,.75);
        box('brick',0,12.33,s*3.87,23.63,.28,.42,.89);
      }
    });
    box('brick',x,spring,-20.9,7.5,14.1,23.8);
    crag(x,26.85,-20.9,7.5,23.8,2.24);
    for(const s of sides){
      box('brick',x+s*2.78,0,-8.91,1.79,13.4,1.4,.85);
      box('stone',x+s*2.78,.01,-8.84,2.14,.86,1.74);
      box('pale',x+s*2.78,12,-8.84,2.12,.42,1.79,.82);
      box('brick',x+s*1.94,13.4,-8.86,2.7,10.37,1.01,.84);
      crag(x+s*1.94,23.77,-8.86,2.7,1.01,3.12,6);
      for(let j=0;j<11;j++)box('shadow',x+s*(2.4+.32*random()),j*2+.88,-8.189,.21,.26,.05,.59);
    }
    for(let i=0;i<85;i++){
      const h=random()*25,w=.13+random()*.52;
      box(i%6?'brick':'stone',x+(random()-.5)*4,h,-8.97,w,.1+random()*.21,.3,.42+.61*random());
    }
    // Survival of the lower haunches of the central nave.
    local(x,-8.3,pi/2,()=>ragged(2.4,21.6,0,6.4,5.7,[6.52,6.02,5.11,5.42,4.39,3.92,4.04,3.14,1.41,.12]));
    for(let j=0;j<6;j++)box('brick',x,16.14+j*.93,-8.46+j*.42,5.72,1.13,1.53+j*.79,.87);
  }
  for(const x of [-34,-3,28])local(x,0,0,()=>{
    const P=(t,z,R)=>[R*sin(t),spring+R*cos(t),z];
    const na=13,nz=7;
    // Continuously tiled octagons, with square interstices and stepped reveals.
    for(let i=0;i<na;i++)for(let j=0;j<nz;j++){
      const point=(u,v,d)=>P(((i+u+.5)/na-.5)*pi,zN+(j+v+.5)*(zS-zN)/nz,r+d);
      const ring=(k,d)=>Array.from({length:8},(_,l)=>point(k*sin((l+.5)*pi/4),k*cos((l+.5)*pi/4),d));
      const a=ring(.5,0),b=ring(.426,.12),c=ring(.39,.12),d=ring(.346,.42),e=ring(.306,.42),f=ring(.286,.52);
      const tone=.85+.28*random();
      join('brick',a,b,tone);join('stone',b,c,tone*.83);join('brick',c,d,.66*tone);join('brick',d,e,.92*tone);join('brick',e,f,.55*tone);face('brick',f,.54*tone);
      for(let q=0;q<4;q++){
        const u=q<2?.5:-.5,v=(q===0||q===3)?.5:-.5;
        const patch=[point(u,v,0),point(u,v*.3827,0),a[q*2+1],a[q*2],point(u*.3827,v,0)];
        if(q%2)[patch[1],patch[4]]=[patch[4],patch[1]];
        face('brick',patch,1.08*tone);
      }
    }
    for(let i=0;i<52;i++){
      const a=(i/52-.5)*pi,b=a+pi/52;
      for(const Z of [zS,zN]){
        const arc=R=>[P(a,Z,R),P(b,Z,R)];
        join('brick',arc(r),arc(r+1.03),.73+.49*random(),false);
        join('brick',arc(r+1.03),arc(r+1.31),.68,false);
        const top=arc(r+1.31).map(([X,Y,Z])=>[X,26.85,Z]);
        join('brick',arc(r+1.31),top,.88,false);
      }
    }
    box('brick',0,25.79,-20,23.5,1.06,20);
    crag(0,26.85,-19.94,23.5,20,.98,23);
    for(const s of sides){
      for(let j=0;j<7;j++){
        const h=(j+1)*1.86,w=r-Math.sqrt(r*r-h*h*.77)-.65;
        if(w>0)box('brick',s*(r-w/2),spring+h, -20,w,1.89,19.92,.89);
      }
    }
    // Two tiers of large arched openings, daylight through the wall.
    if(x!==-3){
      for(let j=-1;j<=1;j++){
        arch('brick',j*7.8333,0,-31.81,7.8333,11.96,3.62,2.32,7.74,16,.57);
        arch('brick',j*6.11,11.96,-31.81,6.11,9.77,3.62,1.95,j===0?6.73:4.82,16,.46);
        for(const y of [0,11.96])box('stone',j*7.8333,y,-31.8,7.83,.27,4.1,.75);
      }
      for(const s of sides)box('brick',s*10.46,11.96,-31.81,2.59,9.77,3.62);
      box('brick',0,21.73,-31.81,23.5,5.12,3.62);
      crag(0,26.85,-31.81,23.5,3.62,1.05);
    }
  });

  function exedra(x,z,a,R,H,n){
    local(x,z,a,()=>{
      const step=pi/n,L=2*R*Math.tan(step/2);
      for(let i=0;i<n;i++){
        const t=((i+.5)/n-.5)*pi;
        local(R*sin(t),-R*cos(t),t,()=>{
          const h=H>10?H:H*(.91+.09*random());
          box('brick',0,0,-2.43,L*(1+3.17/R),h,1.56,.77);
          arch('brick',0,0,-.84,L,h*.57,1.68,L*.334,h*.34,10,.24);
          box('stone',0,0,-.64,L,1.21,1.82,.76);
          box('stone',0,h*.54,-.69,L,.32,1.91,.86);
          arch('brick',0,h*.57,-.84,L,h*.43,1.68,L*.264,h*.218,9,.17);
          box('brick',0,h*.57,-.8,L,.75,1.71);
          crag(0,h,-1.58,L,3.16,1.48,5);
        });
      }
      const path=(t,v,r)=>[r*sin(t)*cos(v),H+r*sin(v),-r*cos(t)*cos(v)];
      for(let i=0;i<28;i++){
        const u=(i/28-.5)*pi,v=u+pi/28;
        face('soil',[[0,.001,0],[R*sin(u),.001,-R*cos(u)],[R*sin(v),.001,-R*cos(v)]],.89);
        if(H<10)continue;
        for(let j=0;j<12;j++){
          const m=j*pi/24,l=m+pi/24;
          for(const r of [R,R+1.6])face('brick',[path(u,m,r),path(v,m,r),path(v,l,r),path(u,l,r)],r===R?.67:.93);
          if(i===0||i===27){
            const t=i===0?u:v;
            face('brick',[path(t,m,R),path(t,m,R+1.6),path(t,l,R+1.6),path(t,l,R)],.79+random()*.38);
          }
        }
      }
    });
  }
  exedra(-3,-30,0,11.42,12.75,9);
  exedra(-46,5.35,-pi/2,8.99,7.81,7);
  for(const s of sides){
    box('brick',-47,0,5.35+12*s,2.62,6.1,6.1);
    crag(-47,6.1,5.35+12*s,2.62,6.1,2.35);
  }
  // Fallen pier bases, fragments laid out along the southern edge.
  for(const x of [-43,-18.5,12.5,41]){
    box('stone',x,.01,29,6.5,.62,6.89);
    crag(x,.63,29,5.84,6.32,1.45+random()*2);
    for(let j=0;j<14;j++)local(x+(random()-.5)*8,33+random()*2.5,random(),()=>{
      box(j%3?'pale':'brick',0,.01,0,.35+random()*.94,.28+random()*.61,.4+random()*.67,.79);
    });
  }
  for(const x of [-34,28]){
    box('brick',x,0,36.55,21.78,.82,2.95);
    crag(x,.82,36.55,21.78,2.95,1.24);
    for(let k=-2;k<=2;k++){
      const X=x+k*4.18;
      box('pale',X,0,31,1.98,.34,2.03,.8);
      cylinder('marble',X,.34,31,.97,.24,.86,12,.87);
      cylinder('pale',X,.58,31,.82,random()*1.5+.18,.8,12,.86);
    }
  }
  // The north aisle has changed surface many times. Keep the broad gravel
  // nave empty and pick up traces of paving beneath the sheltered bays.
  for(const X of [-34,-3,28]){
    for(let i=-6;i<=6;i++){
      const x=X+i*1.74;
      if(rand()>.18)chip('stone',x,.001,-10.03,1.71,.055,.59,spread(.014),.96,.16);
      for(let j=0;j<4;j++)if(rand()>.44+j*.11){
        chip(j%2?'pale':'stone',x,.001,-10.92-1.14*j,1.722,.03+rand()*.024,1.126,spread(.009),.84,.18);
      }
    }
    if(X!==-3){
      for(let j=-1;j<=1;j++){
        const x=X+j*7.8333;
        for(let i=-7;i<=7;i++)box('iron',x+i*.292,.27,-31.39,.043,2.29,.061,.82);
        for(const y of [.52,2.32])box('iron',x,y,-31.39,4.69,.077,.08,.86);
        for(const s of sides){
          const u=x+s*3.07;
          fault(u,7.91,-29.978,4+rand()*3,.031);
          wound(u,1.72+rand()*4,-30,.91,1.26+rand());
          fringe(u,.013,-29.65,1.21,.72,8,.47);
          splinters(u,.011,-29.38,1.67,1.29,19,.28);
        }
      }
      heap(X+3.94,-29.44,2.41,1.6,.61);
    }
    for(const s of sides){
      // The arches retain spans of bipedales and battered brick reveals.
      for(let j=0;j<9;j++){
        const a=s*(.08+j*.161),R=12.4;
        const x=X+R*sin(a),y=spring+R*cos(a);
        if(j<7&&rand()<.32)wound(x,y,-9.988,.58+rand()*.62,.61+.49*rand());
        if(j<6)fault(x,26.84,-9.978,Math.max(.45,26.71-y),.032);
      }
      for(let j=0;j<6;j++){
        const x=X+s*(1+j*1.59);
        fringe(x,27.37,-10.37,1.22,.51,3,.71);
      }
      drain(X+s*10.1,.004,-8.75);
    }
  }
  // Cross-wall details wrap around the ends into the great transverse openings.
  for(const X of [-49.5,-18.5,12.5,43.5]){
    for(const s of sides){
      local(X+s*3.75,-20.9,-s*pi/2,()=>{
        for(const side of sides){
          for(let j=0;j<4;j++){
            const x=side*(6.71+rand()*3.91);
            wound(x,1.64+j*2.61,.013,1.25+rand()*1.54,1.16+rand()*1.68);
            fault(x,3.34+j*2.48,.031,1.53+rand()*1.74,.028);
          }
          for(let j=0;j<7;j++){
            const x=side*(6.54+j*.75);
            for(let k=0;k<4;k++)if(rand()<.39)box('shadow',x,1.91+k*2.29,.014,.19,.17,.04,.66);
          }
          box('brick',side*8.54,6.49,0,6.54,.23,.23,.7);
          if(X!==-49.5&&X!==43.5){
            splinters(side*8.18,.016,.6,5.98,1.2,34,.29);
            fringe(side*8.49,.004,.31,5.97,.57,14,.43);
          }
        }
      });
      for(let j=0;j<4;j++){
        if(rand()>.26)wound(X+s*2.7,1.76+j*3.05,-8.19,1.13,1.22+rand()*.91);
        fault(X+s*2.63,3.53+j*2.85,-8.16,2.64,.03);
      }
      for(let j=0;j<3;j++)wound(X+s*1.64,14.6+j*3.8,-8.34,1.68,2.4);
    }
    wound(X,5.88,-8.996,2.78,3.83);
    wound(X,10.49,-8.992,2.41,1.71);
    fault(X-.33,15.82,-8.94,7.39,.041);
    // The fallen nave exposed concrete cores above the original springing.
    for(let j=0;j<6;j++){
      const y=16.14+j*.93,z=-8.46+j*.42+.5*(1.53+j*.79);
      for(let k=-4;k<=4;k++){
        const x=X+k*.63,w=.48+rand()*.31,d=.32+rand()*1.19;
        const base=rect(x,y-rand()*.42,z-.12,w,d),top=base.map(([u,v,l])=>[u+spread(.31),v+.72+rand()*.92,l+spread(.47)]);
        colored([.84,.68,.62],()=>{
          join(rand()<.45?'masonry':'brick',base,top,.71+rand()*.3);
          face('masonry',top,.8);face('masonry',base,.63);
        });
        if(rand()<.17)herb(x,y+.09,z+.17,.45+rand()*.41,7);
      }
    }
    if(X!==-49.5){
      heap(X,-8.78,3.84,2.08,.81,0,35);
      for(const s of sides){
        chip('stone',X+s*2.82,.008,-7.93,1.94,.22,.79,spread(.11),.87);
        fringe(X+s*2.79,.02,-7.76,2.06,.81,15,.38);
      }
      splinters(X,.01,-7.22,8.41,2.37,71,.23);
    }
  }
  // Low remains along the southern aisle contain sorted architectural finds.
  for(const X of [-34,28]){
    for(let i=-2;i<=2;i++){
      const x=X+i*4.18;
      heap(x+1.32,32.18,1.73,2.72,.48+rand()*.47);
      chip('marble',x,.014,33.7,1.8,.22,1.6,spread(.23),.88,.21);
      drum(x,.212,33.7,.71+rand()*.16,.47+rand()*.94,i%2?'stone':'marble');
      splinters(x,.01,29.5,3.68,2.1,33,.34);
      fringe(x,.02,30,3.68,1.46,13,.49);
    }
    for(let j=0;j<11;j++){
      const x=X+(j-5)*1.94;
      chip('marble',x,.07,35.04,1.82,.32,.83,spread(.09),.91);
      fringe(x,1.47,35.22,1.84,.2,5,.51);
    }
  }
  for(const x of [-43,-18.5,12.5,41]){
    heap(x,26.49,5.6,2.5,.86,.56,37);
    for(let j=0;j<6;j++){
      chip('masonry',x+(j-2.5)*1.09,.008,25.61,1.04,.29+rand()*.34,.61,spread(.17),.87);
    }
    fringe(x,.006,25.17,6.1,.63,19,.48);
    splinters(x,.013,24.92,7.41,1.64,52,.27);
  }
  // Worn threshold and interrupted stone margins. Low joints set into gravel
  // can be crossed in every direction without altering the walking surface.
  for(let j=0;j<11;j++){
    const x=-18+j*1.83;
    chip('pale',x,.002,37.51,1.81,.068,.94,spread(.01),.89,.13);
    if(rand()>.32)chip('stone',x,.002,36.53,1.79,.048,.99,spread(.013),.96,.19);
  }
  for(const x of [-18.5,12.5]){
    for(let j=0;j<19;j++){
      const z=-6.3+j*1.66;
      if(rand()<.41)continue;
      chip('stone',x,.003,z,.62,.039,1.63,spread(.041),.83,.22);
      splinters(x,.003,z,1.61,1.44,5,.119);
    }
  }
  flush('Basilica Nova · Northern aisle',-323,5.55,-179,.435);
}
