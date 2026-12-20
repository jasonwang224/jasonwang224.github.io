import * as THREE from 'three';

// Local +Z faces south at Constantine and east at Titus. Shared stone UVs are in metres.
export function buildArch(scene, materials, kind, center, loader=new THREE.TextureLoader()) {
  const C=kind==='constantine', W=C?25.9:13.5, D=C?3.7:3.35, H=C?21:15.4;
  const root=new THREE.Group(), PI=Math.PI, sides=[-1,1], batches=new Map(), special={};
  root.name=C?'Arco di Costantino':'Arco di Tito';
  root.position.copy(center); root.rotation.y=C?-.2268:1.178;
  let seed=903, cos=1,sin=0, dx=0,dz=0;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function face(angle=0,x=0,z=0){cos=Math.cos(angle);sin=Math.sin(angle);dx=x;dz=z;}
  function put(geo,key,x,y,z,light=1,roll=0,art=false){
    if(!batches.has(key)) batches.set(key,{p:[],n:[],u:[],c:[],i:[]});
    const {p,n,u,c,i}=batches.get(key), base=p.length/3;
    const {position:P,normal:N,uv:U}=geo.attributes, s=Math.sin(roll),t=Math.cos(roll);
    for(let j=0;j<P.count;j++){
      const X=P.getX(j)*t-P.getY(j)*s+x,Y=P.getY(j)*t+P.getX(j)*s+y,Z=P.getZ(j)+z;
      const a=N.getX(j)*t-N.getY(j)*s,b=N.getY(j)*t+N.getX(j)*s,h=N.getZ(j);
      p.push(dx+X*cos+Z*sin,Y,dz-X*sin+Z*cos); n.push(a*cos+h*sin,b,h*cos-a*sin);
      if(art)u.push(U.getX(j),U.getY(j));
      else u.push(Math.abs(a)>.7?Z:X,Math.abs(b)>.7?Z:Y);
      const v=light*(art?1:(.84+.16*Math.min(1,Y/2))*(b<-.7?.75:1));
      c.push(v,v,v);
    }
    if(geo.index)for(const k of geo.index.array)i.push(base+k);
    else for(let j=0;j<P.count;j++)i.push(base+j);
    geo.dispose();
  }
  function box(x,y,z,w,h,d,m='stone',v=1,r=0){put(new THREE.BoxGeometry(w,h,d),m,x,y,z,v,r)}
  function drum(x,y,z,r,b,h,m='marble',v=1,k=24,roll=0){put(new THREE.CylinderGeometry(r,b,h,k),m,x,y,z,v,roll)}
  function oval(x,y,z,w,h,d,m='marble',v=1,r=0,k=8){
    put(new THREE.SphereGeometry(1,k,5).scale(w,h,d),m,x,y,z,v,r);
  }
  function frame(x,y,z,w,h,t,d,m='pale'){
    for(const s of sides){
      box(x+s*(w+t)/2,y,z,t,h,d,m);
      box(x,y+s*(h+t)/2,z,w+t*2,t,d,m);
    }
  }
  function photo(key,x,y,z,w,h,mirror=false){
    if(!special[key]){
      const map=loader.load('./assets/arches/'+key+'.webp');
      map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
      // A shallow, luminance-based approximation of the carved surface.
      special[key]=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.039,roughness:.94,
        displacementMap:map,displacementScale:key==='battle'?.058:key==='sol'?.086:.157});
    }
    const g=key==='sol'?new THREE.RingGeometry(0,w/2,48,12)
      :key==='battle'?new THREE.PlaneGeometry(w,h,Math.ceil(w*7),Math.ceil(h*7))
      :new THREE.PlaneGeometry(w,h,132,66);
    if(mirror){const a=g.attributes.uv; for(let j=0;j<a.count;j++)a.setX(j,1-a.getX(j))}
    put(g,key,x,y,z,1,0,true);
  }
  function inscription(key,lines,x,y,z,w,h){
    if(!special[key]){
      const c=document.createElement('canvas');c.width=2048;c.height=640;
      const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
      g.font='normal '+Math.floor(652/lines.length)+'px "Times New Roman",serif';
      const width=Math.max(...lines.map(l=>g.measureText(l).width));
      g.translate(1024,0);g.scale(2010/width,1);
      for(let j=0;j<lines.length;j++){
        const yy=(j+.5)*640/lines.length;
        g.fillStyle='#fff1d2';g.fillText(lines[j],2,yy+3);
        g.fillStyle='#382d24';g.fillText(lines[j],0,yy);
      }
      const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
      special[key]=new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:1});
    }
    put(new THREE.PlaneGeometry(w,h),key,x,y,z,1,0,true);
  }
  // Radiating voussoirs. Fill the spandrels to their own horizontal lintel.
  function vault(x,r,top,cap){
    const y=top-r, k=r>2?32:20;
    function wedge(a,b,inner,outer,depth,z,m,v){
      const pt=(angle,radius)=>[radius*Math.cos(angle),radius*Math.sin(angle)];
      const A=pt(a,inner),B=pt(b,inner);
      const E=outer?pt(a,outer):[A[0],cap-y],F=outer?pt(b,outer):[B[0],cap-y];
      const shape=new THREE.Shape([A,E,F,B].map(([u,v])=>new THREE.Vector2(u,v)));
      put(new THREE.ExtrudeGeometry(shape,{bevelEnabled:false,depth}),m,x,y,z,v);
    }
    for(let j=0;j<k;j++){
      const a=j*PI/k,b=(j+1)*PI/k;
      wedge(a,b,r,null,D*2,-D,'stone',.84+rand()*.12);
      for(const s of sides){
        const off=s===1?D-.012:-D-.13;
        wedge(a+.001,b-.001,r-.035,r+.43,.142,off,'marble',.76+rand()*.24);
        wedge(a,b,r+.39,r+.49,.105,s===1?D+.10:-D-.205,'pale',.94);
      }
    }
    for(const s of sides)box(x,top+.25,s*(D+.17),r*.235,.85,.25,'marble');
    // Bent ribs follow the inner vault. Titus has a deep field of coffers.
    const rows=C?5:7, cols=C?12:13, pitch=D*2/rows, span=PI/cols;
    for(let j=0;j<cols;j++){
      const a=(j+.5)*span,roll=a-PI/2;
      const tile=(rad,z,w,t,d,m,v)=>box(x+rad*Math.cos(a),y+rad*Math.sin(a),z,w,t,d,m,v,roll);
      const w=2*(r-.08)*Math.tan(span/2);
      for(let l=0;l<=rows;l++)tile(r-.057,-D+l*pitch,w+.03,.13,C?.065:.124,'marble',.87);
      const theta=j*span;
      box(x+(r-.072)*Math.cos(theta),y+(r-.072)*Math.sin(theta),0,C?.06:.13,.15,D*2,'pale',.95,theta-PI/2);
      if(!C)for(let l=0;l<rows;l++){
        const z=-D+(l+.5)*pitch;
        tile(r-.005,z,w-.10,.065,pitch-.11,'darkStone',.75);
        tile(r-.043,z,w-.20,.062,pitch-.23,'marble',.85);
        tile(r-.081,z,w-.25,.06,pitch-.29,'stone',.69);
        for(let f=0;f<3;f++){
          const angle=f*PI/3;
          for(const s of sides){
            const q=s*.108*Math.cos(angle);
            oval(x+(r-.14)*Math.cos(a)+q*Math.sin(a),y+(r-.14)*Math.sin(a)-q*Math.cos(a),z+s*.108*Math.sin(angle),.075,.075,.073,'marble',.94,0,5);
          }
        }
      }
    }
  }
  const ent=C?12.72:9.23, attic=C?15.65:11.12;
  const piers=C?[[3.25,6.4],[9.8,12.95]]:[[2.68,6.75]];
  for(const s of sides)for(const [a,b] of piers){
    const x=s*(a+b)/2,w=b-a;
    box(x,(ent-.45)/2,0,w,ent+.45,D*2,'stone',.91);
    for(const [y,h,ext,m] of [[.12,.38,.13,'darkStone'],[.39,.16,.09,'stone'],[.52,.10,.06,'pale'],[C?8.11:5.49,.20,.10,'marble'],[C?8.26:5.64,.105,.22,'pale']])
      box(x,y,0,w+2*ext,h,D*2+ext*2,m);
    if(C)box(x,5.66,0,w+.23,.20,D*2+.24,'pale');
  }
  vault(0,C?3.25:2.68,C?11.5:8.3,ent);
  if(C)for(const s of sides)vault(8.1*s,1.7,7.4,ent);
  box(0,(ent+H)/2,0,W,H-ent,2*D,'stone',.95);
  function cornice(x,z,w,d,b,t){
    for(const [u,v,e,m] of [[0,.06,.13,'pale'],[.06,.17,.07,'marble'],[.17,.21,.16,'pale'],[.21,.49,.04,'stone'],[.49,.55,.18,'marble'],[.55,.62,.25,'pale'],[.62,.74,.21,'darkStone'],[.74,.81,.39,'marble'],[.81,.84,.31,'darkStone'],[.84,.94,.47,'pale'],[.94,1,.32,'marble']])
      box(x,b+(u+v)*t/2,z,w+e*2,(v-u)*t,d+e*2,m,.93);
    const n=Math.round(w/.31);
    for(let j=0;j<n;j++)for(const s of sides)
      box(x+w*((j+.5)/n-.5),b+.68*t,z+s*(d/2+.265),.18,t*.129,.23,'marble');
  }
  cornice(0,0,W,2*D,ent,attic-ent);
  box(0,H-.48,0,W+.25,.20,D*2+.25,'marble');
  box(0,H-.33,0,W+.47,.105,D*2+.47,'darkStone');
  box(0,H-.14,0,W+.68,.28,D*2+.68,'pale');
  function column(x,z,plain){
    const base=C?3.78:1.98, w=C?1.78:1.22, r=C?.57:.405, cap=ent-r*2.17;
    box(x,base*.5,z,w,base,w,'stone',.89);
    for(const [h,t,e,m] of [[.11,.3,.28,'darkStone'],[.33,.14,.19,'marble'],[.49,.15,.07,'pale'],[base-.28,.09,.12,'darkStone'],[base-.11,.23,.27,'pale']])
      box(x,h,z,w+e,t,w+e,m);
    frame(x,(base+.21)/2,z+w/2+.027,w*.78,base-.99,.059,.096);
    if(C){
      const Y=(base+.21)/2;
      slab([640,0,512,1024],x,Y,z+w/2+.011,w*.78,base-.99,'plinths',x<0,.91);
      for(const t of sides){
        const rect=[[0,0,640,1024],[1152,0,512,1024],[1664,0,384,1024]][(monumentIndex+(t>0?1:0))%3];
        const geo=new THREE.PlaneGeometry(w*.82,base-.99,14,24).rotateY(t*PI/2);
        relief('plinths',geo,rect,x+t*(w/2+.008),Y,z,t>0,0,.91);
        box(x+t*(w/2+.026),Y,z+w*.425,.09,base-.93,.074,'marble');
      }
    }
    const rings=[[0,1.3],[.15,1.3],[.24,1.15],[.31,1.18],[.37,1.23],[.46,1.09],[.55,1.04],[.64,1.0]];
    for(let j=1;j<rings.length;j++){
      const [a,b]=rings[j-1],[c,d]=rings[j];
      drum(x,base+(a+c)*r/2,z,d*r,b*r,(c-a)*r,'marble',.98);
    }
    const bottom=base+.64*r;
    if(plain)drum(x,(bottom+cap)/2,z,.85*r,r,cap-bottom,'stone',1,32);
    else {
      const geo=new THREE.CylinderGeometry(.85*r,r,cap-bottom,96,2,true),pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        const a=[1,.94,.92,.94][(i%97)%4]*(i>=97&&i<194?1.033:1);
        pos.setXYZ(i,pos.getX(i)*a,pos.getY(i),pos.getZ(i)*a);
      }
      geo.computeVertexNormals();put(geo,'marble',x,(bottom+cap)/2,z,.94);
    }
    drum(x,cap,z,.97*r,.94*r,.17*r);
    drum(x,cap+.92*r,z,1.28*r,.84*r,1.73*r,'marble',.76);
    box(x,ent-.16*r,z,2.82*r,.32*r,2.82*r,'pale');
    box(x,ent-.41*r,z,2.62*r,.2*r,2.62*r,'marble');
    if(C){
      const basket=new THREE.CylinderGeometry(r*1.31,r*.90,r*1.53,48,9,true);
      const uv=basket.attributes.uv;
      for(let j=0;j<uv.count;j++){
        const f=uv.getX(j)*4;
        uv.setX(j,Math.abs((f+.5)%2-1));
      }
      relief(facade,basket,[1552,1296,496,360],x,cap+.882*r,z);
    }
    for(let j=0;j<16;j++){
      const a=j*PI/8, l=j%2, X=x+(1.07-.12*l)*r*Math.cos(a),Z=z+(1.07-.12*l)*r*Math.sin(a);
      drum(X,cap+(1.05-.5*l)*r,Z,r*.235,r*.08,r*.92,'marble',.94,6,-.25*Math.cos(a));
      oval(X+.115*r*Math.cos(a),cap+(1.39-.52*l)*r,Z+.115*r*Math.sin(a),.19*r,.14*r,.19*r,'pale',.96,0,6);
    }
    for(const s of sides)for(const t of sides)
      put(new THREE.TorusGeometry(.232*r,.108*r,5,10),'pale',x+s*r,ent-.68*r,z+t*1.19*r);
    if(C){
      cornice(x,z,1.75,1.8,ent+.002,attic-ent);
      box(x,attic+.34,z,1.83,.69,1.8,'stone');
      box(x,attic+.76,z,1.98,.16,1.94,'pale');
      captive(x,attic+.84,z);
    }
  }
  let facade, monumentIndex;
  function relief(key,geo,rect,x,y,z,reverse=false,roll=0,v=1){
    if(!special[key]){
      const map=loader.load('./assets/arches/'+key+'.webp');
      map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
      special[key]=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.026,roughness:.95,
        displacementMap:map,displacementScale:key==='plinths'?.10:.044});
    }
    const [left,top,width,height]=rect;
    const uv=geo.attributes.uv,dy=key==='plinths'?1024:key==='procession'?136:2048;
    for(let j=0;j<uv.count;j++){
      const u=uv.getX(j),q=uv.getY(j);
      uv.setXY(j,(left+4+(reverse?1-u:u)*(width-8))/2048,1-(top+4+(1-q)*(height-8))/dy);
    }
    put(geo,key,x,y,z,v,roll,true);
  }
  function slab(rect,x,y,z,w,h,key=facade,flip=false,v=1){
    relief(key,new THREE.PlaneGeometry(w,h,Math.ceil(w*7),Math.ceil(h*7)),rect,x,y,z,flip,0,v);
  }
  function wing(t,small,center=0){
    const geo=new THREE.PlaneGeometry(1,1,16,9),{position:p,uv}=geo.attributes;
    const r=small?2.14:3.68,h=small?2.83:4.48,span=small?2.64:4.24;
    for(let j=0;j<p.count;j++){
      const u=uv.getX(j),v=uv.getY(j),k=t<0?1-u:u;
      const x=.24+k*(span-.24),y=Math.sqrt(Math.max(0,r*r-x*x));
      p.setXYZ(j,t*x,y+(h-y)*v,0);
      const sx=(.24+k*(span-.24))/span;
      const sy=(y+(h-y)*v)/h;
      uv.setXY(j,small?.5+t*.49*sx:t===1?sx:1-sx,sy);
    }
    relief(facade,geo,small?[1024+(center>0?512:0),1852,512,196]:[784+(t>0?384:0),1104,384,384],
      small?8.1*center:0,small?5.7:8.25,D+.026);
  }
  // Dacian prisoners. Stone silhouettes follow the head, bundled cloak, crossed arms and boots.
  // Project frontal photos over rounded profiles, separately from the two lower legs.
  function captive(x,y,z){
    const index=monumentIndex, shift=[-.04,-.06,.03,.07][index];
    function section(profile,leg){
      const n=24,geo=new THREE.PlaneGeometry(1,1,n,profile.length-1);
      const {position:p,uv}=geo.attributes;
      for(let j=0;j<p.count;j++){
        const [h,rx,rz,offset,forward]=profile[profile.length-1-Math.floor(j/(n+1))];
        const a=(j%(n+1)/n-.5)*PI*2,u=Math.sin(a),v=Math.cos(a);
        const fold=.034*Math.cos(a*9+h*1.6)*Math.max(0,1-Math.abs(h-1.34));
        const X=offset+u*(rx+fold),Z=forward+v*(rz+fold);
        p.setXYZ(j,X,h,Z);
        uv.setXY(j,THREE.MathUtils.clamp(.5+X/1.23,.02,.98),h/3.12);
      }
      geo.computeVertexNormals();
      relief(facade,geo,[196*index,1104,196,552],x,y,z,false,0,.92);
    }
    for(const t of sides)section([[0,.155,.25,t*.238,.09],[.13,.165,.30,t*.23,.084],[.22,.134,.18,t*.218,.01],[.61,.178,.191,t*.20,0],[1.05,.20,.23,t*.19,0]]);
    section([[.79,.481,.278,0,-.072],[1.01,.499,.322,0,-.044],[1.52,.481,.357,shift,.022],
     [1.7,.489,.38,shift,.031],[1.83,.537,.452,shift,.048],[2,.58,.455,0,.075],[2.15,.56,.396,0,.031],
     [2.37,.52,.333,0,.0],[2.49,.398,.292,shift,0],[2.555,.215,.222,shift,.048],
     [2.66,.196,.233,shift,.077],[2.81,.224,.25,shift,.091],[2.98,.209,.223,shift,.076],[3.08,.151,.172,shift,.066],[3.12,.001,.001,shift,.04]]);
  }
  for(const s of sides){
    face(s===1?0:PI);
    facade=s>0?'south':'north';
    if(!C&&s>0)slab([0,0,2048,136],0,ent+.35*(attic-ent),D+.055,11.76,.52,'procession');

    for(const t of sides){
      monumentIndex=t<0?1:2;
      column(t*(C?4.74:3.52),C?4.42:D+.013,false);
      monumentIndex=t<0?0:3;
      column(t*(C?11.37:6.05),C?4.42:D+.013,!C);
      if(C){
        const x=t*8.1;
        for(const u of sides){
          const X=x+u*1.28;
          box(X,17.98,D+.067,2.44,3.68,.14,'darkStone');
          frame(X,17.98,D+.154,2.24,3.46,.107,.152);
          const j=(t>0?2:0)+(u>0?1:0);
          slab([j*512,0,512,592],X,17.98,D+.146,2.24,3.46);

          roundel(X,10.93,D,false,j);
        }
        box(x,9.16,D+.07,5.25,.98,.14,'darkStone');
        slab([t<0?0:1024,1656,1024,196],x,9.16,D+.149,5.1,.92);
        frame(x,9.16,D+.145,5.1,.92,.082,.135);
        wing(t,false);
        for(const sign of sides)wing(sign,true,t);
        inscription('vow'+t,[t<0?'VOTIS · X      SIC · X':'VOTIS · XX     SIC · XX'],x,12.39,D+.038,4.38,.392);
      }
    }
    const aw=C?9.5:8.3, ah=C?3.9:2.96, ay=C?18.03:13;
    box(0,ay,D+.075,aw,ah,.15,'marble',.93);
    frame(0,ay,D+.161,aw,ah,.092,.16,'pale');
    frame(0,ay,D+.191,aw-.16,ah-.16,.062,.09,'stone');
    if(C){
      slab([1552,1104,496,192],0,ay,D+.156,aw-.14,ah-.14);
      for(const u of sides)box(s*(u<0?-1.52:8.92),15.96,D+.014,.47,.56,.03,'shadow');
    }else inscription('titus'+s,s>0?['SENATVS','POPVLVSQVE · ROMANVS','DIVO · TITO · DIVI · VESPASIANI · F','VESPASIANO · AVGVSTO']:
    ['INSIGNE · RELIGIONIS · ATQVE · ARTIS · MONVMENTVM','VETVSTATE · FATISCENS','PIVS · SEPTIMVS · PONTIFEX · MAX','NOVIS · OPERIBVS · PRISCVM · EXEMPLAR · IMITANTIBVS','FVLCIRI · SERVARIQVE · IVSSIT','ANNO · SACRI · PRINCIPATVS · EIVS · XXIIII'],0,ay,D+.163,aw-.68,ah-.59);
    // Local +X is north at Titus. Each interior panel looks across the passage.
    face(-s*PI/2,s*(C?3.25:2.68),0);
    const w=C?5.56:4.57,h=C?3.22:2.22,y=C?3.86:3.44;
    box(0,y,.038,w+.21,h+.21,.084,'darkStone');
    frame(0,y,.098,w,h,.127,.161,'marble');
    frame(0,y,.075,w+.27,h+.27,.073,.093,'pale');
    photo(C?'battle':s>0?'quadriga':'spoils',0,y,.092,w,h,C&&s<0);
    if(C){
      inscription('passage'+s,[s>0?'LIBERATORI · VRBIS':'FVNDATORI · QVIETIS'],0,6.35,.034,4.5,.43);
      face(s*PI/2,s*W/2,0);
      roundel(0,11.3,0,s<0);
      box(0,18,.079,5.45,3.72,.16,'darkStone');
      frame(0,18,.15,5.26,3.53,.14,.174);
      photo('battle',0,18,.165,5.26,3.53,s<0);
    }
  }
  function roundel(x,y,z,mirror,j=-1){
    box(x,y,z+.046,2.46,2.38,.102,j>=2&&facade==='north'?'darkStone':'stone',j>=2&&facade==='north'?.55:.94);
    put(new THREE.CylinderGeometry(1.075,1.085,.19,48).rotateX(PI/2),'marble',x,y,z+.19);
    put(new THREE.TorusGeometry(1.033,.062,7,48),'pale',x,y,z+.283);
    if(j<0)photo('sol',x,y,z+.29,2.02,2.02,mirror);
    else relief(facade,new THREE.RingGeometry(0,1.012,48,10),[512*j,592,512,512],x,y,z+.29);
  }
  for(const [key,{p,n,u,c,i}] of batches){
    const g=new THREE.BufferGeometry();
    for(const [name,array,size] of [['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
    g.setIndex(i);g.computeBoundingSphere();
    const mat=special[key]||materials[key].clone();mat.vertexColors=true;
    const mesh=new THREE.Mesh(g,mat);mesh.name=kind+' '+key;mesh.castShadow=!mat.transparent;mesh.receiveShadow=true;
    root.add(mesh);
  }
  scene.add(root);
  return root;
}
