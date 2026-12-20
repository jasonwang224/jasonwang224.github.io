import * as THREE from 'three';

// Offsets measure inward from the outer face. Each bay interpolates between
// adjacent radial joints, so the galleries meet even around the narrow ends.
export function buildColosseum(scene,materials){
  const root=new THREE.Group();
  root.name='Amphitheatrum Flavium'; root.rotation.y=-.365; scene.add(root);
  let seed=14259;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pi=Math.PI, step=pi/40, cos=Math.cos,sin=Math.sin;
  const bins={};
  let s0,c0,s1,c1,w,h,u0;
  function bay(i,d=0){
    const a=(i-.5)*step,b=a+step;
    s0=sin(a);c0=cos(a);s1=sin(b);c1=cos(b);
    w=Math.hypot((94-d)*(c1-c0),(78-d)*(s1-s0));h=w/2;u0=i*6.71;
  }
  function p(x,y,d){
    let k=x/w+.5;
    return [(94-d)*(c0+(c1-c0)*k),y,(78-d)*(s0+(s1-s0)*k)];
  }
  function q(m,a,b,c,d,v=1,shade=1){
    const B=bins[m]??={pos:[],uv:[],rgb:[],idx:[]};
    const n=B.pos.length/3;
    B.idx.push(n,n+1,n+2,n,n+2,n+3);
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=d[0]-a[0],Y=d[1]-a[1],Z=d[2]-a[2];
    let nx=Math.abs(y*Z-z*Y),ny=Math.abs(z*X-x*Z),nz=Math.abs(x*Y-y*X);
    const top=ny>nx&&ny>nz,axis=nx>nz?2:0;
    for(let j=0;j<4;j++){
      const t=j===0?a:j===1?b:j===2?c:d;
      B.pos.push(t[0],t[1],t[2]);
      B.uv.push(top?t[0]:t[axis],top?t[2]:t[1]);
      const f=v*(j===0||j===3?shade:1);
      B.rgb.push(f,f*(.975+.025*v),f*(.925+.075*v));
    }
  }
  function face(m,l,r,b,t,d,v=1,shade=1){
    q(m,p(l,b,d),p(l,t,d),p(r,t,d),p(r,b,d),v,shade);
  }
  function slab(m,l,r,y,d,e,v=1){
    q(m,p(l,y,d),p(l,y,e),p(r,y,e),p(r,y,d),v);
  }
  // Open ends for continuous courses. Sides ordered for outward normals.
  function block(m,l,r,b,t,d,e,v=1,capped=true,shade=.89){
    face(m,l,r,b,t,d,v,shade);face(m,r,l,b,t,e,v,shade);
    slab(m,l,r,t,d,e,v);slab(m,l,r,b,e,d,v*.62);
    if(capped)for(let x of [l,r]){
      let D=x===l?e:d,E=x===l?d:e;
      q(m,p(x,b,D),p(x,t,D),p(x,t,E),p(x,b,E),v*.81,shade);
    }
  }
  function ring(m,b,t,d,e,v=1,end=false){
    block(m,-h,h,b,t,d,e,v,end);
  }
  // Old clamp removals have an irregular, recessed core and a chipped lip.
  // The lower bevel catches light. A few sockets remain paired above bed joints.
  function socket(x,y,d,r,lip=false){
    const H=.54+.68*rand(),a=(rand()-.5)*1.32;
    const f=(i,j,D=d)=>p(x+r*(i*cos(a)-j*sin(a)),y+r*H*(j*cos(a)+i*sin(a)),D);
    const v=.43+rand()*.94;
    const A=f(-1,-.41+rand()*.33),B=f(-.9+.5*rand(),.65+rand()*.29);
    const C=f(.45+.46*rand(),.79),D=f(.88,-.57);
    q('shadow',A,B,C,D,v,1.48);
    if(lip){
      q('stone',A,D,f(.49,-1.05,d-.014),f(-.61,-.97,d-.019),.57);
      q('stone',A,f(-1.23,.27,d-.011),f(-.4,1,d-.009),B,.17);
      q('shadow',A,D,f(.25,-.81),f(-.56,-.69),v*1.74);
    }
  }
  // Keep the silhouette continuous around projecting bands while breaking up
  // the long flat surfaces into different lengths of salvaged travertine.
  function courses(l,r,b,t,d,rows,v,m='stone'){
    let B=b;
    for(let j=0;j<rows;j++){
      const T=j===rows-1?t:b+(j+.22*(rand()-.5)+1)*(t-b)/rows;
      for(let L=l;L<r-.01;){
        let R=L+1.04+rand()*1.32;
        if(r-R<.69)R=r;
        const D=d-.016-.012*rand(),val=v*(.81+.27*rand());
        const gap=.002+.011*rand();
        const chip=rand()<.14?rand()*.155:0;
        q(m,p(L+gap,B+gap,D),p(L+gap,T-gap-chip,D),p(R-gap,T-gap,D),p(R-gap,B+gap,D),val,.94);
        if(chip>.055||rand()<.23)socket(L+.16+rand()*(R-L-.34),B+.14,D-.012,.035+rand()*.091);
        L=R;
      }
      B=T;
    }
  }
  // Two intersecting barrels in each bay. Shared springing follows the
  // curvature of the ambulatory and the longitudinal vault stays open.
  function gallery(b,t,v,upper){
    const mid=5.725,base=t-4.28;
    const N=upper?4:6;
    const shell=(k,n)=>{
      let a=pi*k/N,A=pi*n/N;
      return p(-h*cos(a),base+Math.max(2.88*sin(a),2.94*sin(A)),mid-3.275*cos(A));
    };
    for(let k=0;k<N;k++)for(let n=0;n<N;n++){
      const m=upper?'brick':'darkStone';
      q(m,shell(k,n),shell(k+1,n),shell(k+1,n+1),shell(k,n+1),v*(.47+rand()*.08),.88);
    }
    // Broad transverse ribs spring from individual projecting imposts.
    const rib=(x,j,s)=>p(x,base+(2.94+s)*sin(pi*j/10),mid-(3.275+s)*cos(pi*j/10));
    for(let j=0;j<10;j++){
      const X=-h+.34,H=-h-.34;
      q('stone',rib(H,j,-.24),rib(X,j,-.24),rib(X,j+1,-.24),rib(H,j+1,-.24),v*.39);
      q('stone',rib(X,j,-.24),rib(X,j,.08),rib(X,j+1,.08),rib(X,j+1,-.24),v*.51);
      q('stone',rib(H,j+1,-.24),rib(H,j+1,.08),rib(H,j,.08),rib(H,j,-.24),v*.51);
    }
    for(let d of [2.4,8.58]){
      block('stone',-h-.42,-h+.42,b,base-.18,d,d+.48,v*.58);
      block('pale',-h-.53,-h+.53,base-.24,base+.09,d-.05,d+.53,v*.58);
    }
  }
  // The gate leaves are folded along the reveals so a visitor can walk through.
  function entrance(i,b,rise,r){
    const rail=b+3.97,cy=b+rise-r,z=.61;
    const frame=(x,y,X,Y,w,d)=>{
      let a=Math.atan2(Y-y,X-x),dx=-w*sin(a),dy=w*cos(a);
      q('iron',p(x-dx,y-dy,d),p(x+dx,y+dy,d),p(X+dx,Y+dy,d),p(X-dx,Y-dy,d),.52);
    };
    for(let s of [-1,1]){
      let x=s*(r-.104);
      block('iron',x-.053,x+.053,b,cy,z-.1,z+.03,.56);
      block('iron',x-.077,x+.077,b,b+.33,z-.115,z+.056,.61);
      for(let y of [.28,1.03,3.77]){
        block('iron',x-.038,x+.038,b+y,b+y+.069,z,2.49,.56);
      }
      for(let j=1;j<13;j++){
        const D=z+j*.148;
        q('iron',p(x,b+.14,D),p(x,b+3.84,D),p(x,b+3.84,D-s*.039),p(x,b+.14,D-s*.039),.48);
      }
    }
    if(i%7===0)return;
    for(let y of [rail,rail+.18,cy])block('iron',-r,r,y,y+.067,z-.055,z+.055,.56);
    for(let j=-12;j<=12;j++){
      let X=j*.161,Y=cy+Math.sqrt(r*r-X*X);
      frame(X,rail,X,Y,j%4?.016:.033,z);
    }
    for(let j=0;j<16;j++){
      let a=pi*j/16,A=pi*(j+1)/16,R=r-.104;
      frame(-R*cos(a),cy+R*sin(a),-R*cos(A),cy+R*sin(A),.036,z-.047);
    }
  }
  function arch(m,d,e,b,t,r,rise,v,detail=0){
    const spring=b+rise-r,N=detail===2?17:detail?13:9;
    for(const sign of [-1,1]){
      let l=sign<0?-h:r,a=sign<0?-r:h;
      block(m,l,a,b,spring,d,e,v,true,.6);
      face(m,l,a,spring,t,d,v,.92);
      face(m,a,l,spring,t,e,v*.72,.86);
      if(detail){
        const rows=detail===2?7:5;
        let B=b;
        for(let j=0;j<rows;j++){
          let T=j===rows-1?spring:b+(j+1+rand()*.26-.13)*(spring-b)/rows;
          const g=.003+rand()*.009,x=sign*r,D=d-.015-rand()*.022;
          const V=v*(.82+rand()*.26),X=x+sign*(rand()<.2?.04+rand()*.12:.012);
          const A=p(x,B+g,D+.064),C=p(X,B+g,D),F=p(X,T-g,D),G=p(x,T-g,D+.064);
          const L=p(sign*h,B+g,D),U=p(sign*h,T-g,D);
          if(sign<0){
            q(m,L,U,F,C,V,j===0?.48:.92);
            q(m,C,F,G,A,V*.81);
          }else{
            q(m,C,F,U,L,V,j===0?.48:.92);
            q(m,A,G,F,C,V*.81);
          }
          if(detail===2){
            let edge=x-sign*(.008+rand()*.021);
            const near=sign<0?d+.06:e-.04,far=sign<0?e-.04:d+.06;
            q(m,p(edge,B+g,near),p(edge,T-g,near),p(edge,T-g,far),p(edge,B+g,far),V*.75,.7);
            if(m!=='brick'&&rand()<.65)socket(x+sign*(.16+.36*rand()),B+.145+rand()*.13,D-.011,.04+.094*rand(),true);
          }
          B=T;
        }
        block('pale',l-.086,a+.086,spring-.18,spring+.037,d-.14,e+.06,v);
      }
    }
    const R=r+(detail===2?.66:.43);
    let angle=0;
    for(let j=0;j<N;j++){
      const a=angle,A=angle=j===N-1?pi:(j+1+(detail?rand()*.27-.135:0))*pi/N;
      const pt=(z,g,D)=>p(-g*cos(z),spring+g*sin(z),D);
      const above=(z,D)=>p(-r*cos(z),t,D);
      q(m,pt(a,r,d),above(a,d),above(A,d),pt(A,r,d),v,.78);
      q(m,pt(A,r,e),above(A,e),above(a,e),pt(a,r,e),v*.72,.65);
      q(m,pt(a,r,d),pt(A,r,d),pt(A,r,e),pt(a,r,e),v*.46);
      if(detail){
        let key=j===(N-1)/2, D=d-(key?.123:.049+.045*rand()), G=R+(key?.121:rand()*.056);
        let color=v*(.83+.23*rand());
        const aa=a+.0017,bb=A-.0017,K=R+(key?.121:.026*rand());
        const U=rand()<.13?r+rand()*.134:r;
        q(m,pt(aa,U,D),pt(aa,G,D),pt(bb,K,D),pt(bb,r,D),color,.88);
        if(detail===2&&m==='stone'&&rand()<.42){
          const z=.5*(aa+bb),L=G-.14;
          socket(-L*cos(z),spring+L*sin(z),D-.012,.042+rand()*.092);
        }
        q(m,pt(aa,U,D),pt(bb,r,D),pt(bb,r,d),pt(aa,r,d),color*.68);
        q(m,pt(aa,G,d),pt(bb,K,d),pt(bb,K,D),pt(aa,G,D),color);
        if(detail===2&&rand()<.88){
          const F=G-.135, Z=D-.062;
          q(m,pt(aa,F,D),pt(aa,G,Z),pt(bb,K,Z),pt(bb,F,D),color);
          q(m,pt(aa,G,D),pt(bb,K,D),pt(bb,K,Z),pt(aa,G,Z),color);
        }
        if(key)for(let z of [a,A]){
          let g=z===a?r:G,H=z===a?G:r;
          q('stone',pt(z,g,d),pt(z,H,d),pt(z,H,D),pt(z,g,D),color*.75);
        }
      }
    }
    if(detail===2){
      // The stone courses meet the arch at the curve of the extrados.
      const rows=6;
      const outer=y=>Math.sqrt(Math.max(.001,(R+.045)**2-(y-spring)**2));
      for(let j=0;j<rows;j++){
        const B=spring+j*(t-spring)/rows+.005,T=spring+(j+1)*(t-spring)/rows-.005;
        for(let sign of [-1,1]){
          const X=sign*outer(B),Y=sign*outer(T),H=sign*h;
          const A=p(X,B,d-.018),C=p(Y,T,d-.018),E=p(H,T,d-.018),F=p(H,B,d-.018);
          let V=v*(.83+.21*rand());
          if(sign<0)q(m,F,E,C,A,V,.97);else q(m,A,C,E,F,V,.97);
          if(Math.abs(H-X)>.86&&m==='stone'&&rand()<.74){
            socket(X+sign*(.17+rand()*(Math.abs(H-X)-.59)),B+.187,d-.033,.048+rand()*.093,true);
          }
        }
      }
    }
    slab(m,-h,h,t,d,e,v);
  }
  function column(x,b,t,level,v,repair=false){
    const base=b+(level?1.64:.08),cap=t-.74;
    const square=(y,Y,a)=>block('pale',x-a,x+a,y,Y,-a,.21,v);
    square(b,base+.17,.743);
    if(level){square(b,b+.19,.81);square(base-.08,base+.082,.815)}
    const profile=[[base+.17,.657],[base+.28,.695],[base+.35,.58],[base+.414,.625],[base+.49,.576]];
    const drums=level?6:8,segments=level?9:12;
    for(let j=1;j<=drums;j++){
      let f=j===drums?1:(j+.24*rand()-.12)/drums;
      profile.push([base+.49+f*(cap-base-.614),.576-.071*f+.014*sin(pi*f)]);
    }
    profile.push([cap-.058,.557],[cap,.513],[cap+.119,.523],[cap+.385,level===2?.69:.64],[cap+.51,.68]);
    let last;
    for(let j=0;j<profile.length;j++){
      const [y,r]=profile[j],shaft=j>=5&&j<5+drums,row=[];
      const V=v*(shaft?.855+.212*rand():.99);
      for(let k=0;k<=segments;k++){
        const a=k*pi/segments;
        const worn=shaft&&!repair&&rand()<.11;
        const R=r-(worn?.021+.087*rand():rand()*.012);
        row.push(p(x-R*cos(a),y+(shaft?.046:.008)*(rand()-.5),-R*sin(a)));
        if(!k||!j)continue;
        q(shaft?repair?'brick':'stone':'pale',last[k-1],row[k-1],row[k],last[k],V*(worn?.82:1),shaft?.95:.84);
      }
      if(shaft&&!repair&&rand()<.75){
        const u=(rand()-.5)*.67;
        socket(x+u,y-.11,-Math.sqrt(r*r-u*u)-.012,.044+rand()*.066,true);
      }
      last=row;
    }
    square(cap+.51,t,.74);
    if(level===1)for(let s of [-1,1]){
      let X=x+s*.49;
      for(let j=0;j<8;j++){
        let f=(i,r,d)=>p(X+r*cos(i*pi/4),cap+.314+r*sin(i*pi/4),d);
        q('pale',f(j,.23,-.68),f(j,.085,-.72),f(j+1,.085,-.72),f(j+1,.23,-.68),v);
      }
    }
    if(level===2)for(let j=-2;j<=2;j++){
      let X=x+j*.243,D=-.727+j*j*.054;
      q('pale',p(X-.065,cap+.02,D+.186),p(X-.108,cap+.39,D),p(X+.102,cap+.39,D),p(X+.07,cap+.02,D+.186),v,.55);
    }
  }
  const floors=[.32,10.85,22.7,34.55];
  for(let i=0;i<80;i++){
    const intact=i>=41,west=i===40||i===39, end=i===41||i===79;
    bay(i);
    ring('paving',-.19,.106,-3,53);
    ring('pale',.106,.212,-2.53,14);
    ring('stone',.212,.32,-1.93,14);
    if(!intact&&!west&&i!==0){
      block('stone',-h,-h+1.85,.32,.48+.19*rand(),.12,2.27,.78);
    }
    if(intact||west){
      for(let j=0;j<3;j++){
        if(west&&j>i-39)continue;
        let b=floors[j],t=floors[j+1],v=.79+.237*rand(),s=b+(j?1.61:0);
        if(j){
          ring(west?'brick':'stone',b,s,0,2.45,v*.81,end||west);
          courses(-h,h,b,s,0,2,v,west?'brick':'stone');
          ring('pale',s-.182,s-.025,-.17,.04,v);
        }
        arch(west?'brick':'stone',0,2.45,s,t-2.12,2.1,j?6.45:7.05,v,2);
        if(i>77)block('brick',-2.12,2.12,s,s+7.68,.145,2.15,.92);
        if(j<2||intact)ring('darkStone',t-.82,t-.16,2.45,9,.63,true);
        if(j&&i<78){
          block('iron',-2.09,2.09,s+.903,s+.966,.21,.29,.53);
          for(let a=-2;a<2.1;a+=.5)block('iron',a-.021,a+.021,s,s+.917,.225,.277,.52);
        }
        column(-h,b,t-2.12,j,v,i<=41);
        if(i<78){
          gallery(b,t,v,j>0);
          if(!j)entrance(i,s,7.05,2.1);
        }
        if(i===79)column(h,b,t-2.12,j,v);
        ring('stone',t-2.12,t-.44,-.29,2.46,v*.75,end||west);
        courses(-h,h,t-2.12,t-.47,-.29,2,v,west?'brick':'stone');
        ring('pale',t-2.12,t-1.97,-.586,.02,v*.95);
        ring('pale',t-1.79,t-1.628,-.51,.03,v);
        ring('darkStone',t-.58,t-.432,-.56,.07,v*.9);
        ring('pale',t-.44,t-.23,-.82,2.58,v,end||west);
        ring('stone',t-.23,t,-.735,2.64,v*.83,end||west);
        // The outer edge is lost in places, exposing the lower moulding.
        for(let k=0;k<6;k++){
          const L=-h+w*k/6,R=L+w/6,loss=west?0:rand()<.14?.174*rand():.023*rand();
          const D=-.96+loss;
          const A=p(L,t-.224+loss*.71,D),B=p(L,t,D),C=p(R,t,D),E=p(R,t-.22,D);
          const P=p(L,t-.224,-.732),Q=p(R,t-.22,-.732);
          const V=v*(.87+rand()*.21);
          q('stone',A,B,C,E,V);
          q('stone',P,A,E,Q,V*.55);
          slab('stone',L,R,t+.002,D,-.734,V);
          if(loss>.049)q('stone',P,p(L,t,-.732),B,A,V*.57);
        }
        if(!west)for(let a=0;a<12;a++){
          let X=rand()>.5?1:-1,x=X*(2.18+rand()*(h-2.2)),y=s+.28+rand()*(t-s-2.74);
          if(Math.abs(x)>h-.6 || Math.hypot(x,y-s-(j?4.35:4.95))<2.95&&y>s+(j?4.35:4.95))continue;
          socket(x,y,-.047,.025+.106*rand());
        }
      }
      if(intact){
        const v=.8+.24*rand();
        ring('stone',34.55,38.12,0,2.22,v,end);
        if(i%2===0&&i<78){
          for(let a of [-1,1])block('stone',a<0?-h:1.055,a<0?-1.055:h,38.12,40.97,0,2.22,v);
          block('pale',-1.32,1.32,37.87,38.12,-.225,.25,v);
        }else ring('stone',38.12,40.97,0,2.22,v,end);
        ring('stone',40.97,47.43,0,2.22,v,end);
        courses(-h,h,34.55,38.12,0,4,v);
        courses(-h,h,40.97,47.32,0,7,v*.91);
        if(i%2===0&&i<78){
          for(let a of [-1,1]){
            courses(a<0?-h:1.055,a<0?-1.055:h,38.12,40.97,0,3,v);
            const x=a*1.15;
            block('stone',x-.115,x+.115,38.12,41.18,-.134,.055,v*.83);
          }
          block('stone',-1.42,1.42,40.97,41.29,-.18,.061,v);
          block('pale',-1.5,1.5,41.29,41.402,-.267,.081,v);
          slab('stone',-1.05,1.05,40.97,2.22,0,v*.36);
        }else courses(-h,h,38.12,40.97,0,3,v);
        ring('pale',36.55,36.86,-.49,.04,v);
        ring('stone',36.39,36.55,-.27,.03,v*.8);
        for(let j=0;j<31;j++){
          let x=(rand()-.5)*(w-1.29),y=34.96+rand()*12.21;
          if(Math.abs(x)<1.57 && y>37.69 && y<41.56)continue;
          socket(x,y,-.052,.046+rand()*.146,rand()<.42);
        }
        for(let j=0;j<3;j++){
          let x=(j-1)*w*.289;
          const d=rand()<.16?-.23-rand()*.38:-.98;
          block('pale',x-.312,x+.312,43.1,43.72,d,.01,v);
          block('stone',x-.225,x+.225,42.72,43.1,d*.59,.02,v);
          if(d<-.88){
            block('stone',x-.339,x+.34,43.72,43.89,d-.055,.05,v);
            slab('shadow',x-.137,x+.137,43.901,d+.179,d+.476,.45);
          }
        }
        for(let [b,t,r] of [[34.55,36.98,.84],[36.98,44.98,.634],[44.98,45.62,.787]])
          block('pale',-h-r,-h+r,b,t,-r,.12,v);
        for(let j=0;j<14;j++){
          socket(-h+.94*(rand()-.5),37.13+rand()*7.6,-.647,.04+.102*rand());
        }
        for(let j=-2;j<=2;j++){
          let X=-h+j*.255,D=-.87+j*j*.034;
          q('stone',p(X-.066,45.01,-.783),p(X-.128,45.46,D),p(X+.122,45.47,D),p(X+.068,45.018,-.783),v,.52);
        }
        block('pale',-h-.88,-h+.88,45.47,45.62,-.949,.03,v);
        block('pale',-h-.77,-h+.77,36.98,37.24,-.82,.03,v);
        ring('pale',45.62,45.91,-.67,.05,v);
        ring('darkStone',47.28,47.52,-.552,2.26,v,end);
        // The top band is interrupted by lost blocks and sockets for the velarium.
        for(let j=0;j<6;j++){
          const L=-h+j*w/6,R=L+w/6;
          const loss=rand()<.19?.28+rand()*.44:0;
          const D=-1.08+loss;
          block('pale',L,R,47.52,47.97,D,2.51,v*(.8+rand()*.27));
          if(loss<.5)block('stone',L+.003,R-.004,47.97,48.39+.116*rand()-loss*.55,-.754+.4*loss,2.39,v);
          if(loss===0){
            for(let k=0;k<3;k++){
              if(rand()<.19)continue;
              const X=L+(k+.5)*w/18;
              block('stone',X-.105,X+.105,47.32,47.52,-.87,-.525,v*.86);
            }
          }
        }
      }
    }
    // Stern's east retaining wedge and Valadier's stepped west repair.
    if(i===0||i===39||i===40){
      const east=i===0,xa=east?-h:h,xb=east?h:-h;
      const B=east?.32:i===40?22.7:10.85,T=east?47.95:i===40?47.77:22.48;
      const side=(x,y)=>p(x,y,-.14);
      const u=east?xa+1.18:xa-.67;
      const a=side(xa,B),b=side(xa,T),c=side(u,T),f=side(xb,B);
      if(east)q('brick',a,b,c,f,.95,.68);else q('brick',f,c,b,a,.88,.68);
      const A=p(xa,B,8.99),C=p(u,T,8.99),F=p(xb,B,8.99),H=p(xa,T,8.99);
      if(east){q('brick',F,C,H,A,.64);q('brick',f,c,C,F,.92);q('brick',b,H,C,c,.91);q('brick',a,A,H,b,.7)}
      else {q('brick',A,H,C,F,.67);q('brick',F,C,c,f,.95);q('brick',c,C,H,b,.84);q('brick',b,H,A,a,.66)}
      // The repairs have sloping tiled copings, travertine ties and
      // scaffold sockets in brick lifts which taper towards the apex.
      const dir=east?1:-1;
      const edge=y=>xb+(u-xb)*(y-B)/(T-B);
      const part=(x,X,Y,y,D,val,m)=>{
        const l=p(x,y,D),r=p(edge(y),y,D),L=p(X,Y,D),R=p(edge(Y),Y,D);
        if(east)q(m,l,L,R,r,val,.93);else q(m,r,R,L,l,val,.93);
      };
      for(let y=B;y<T-.05;){
        const Y=Math.min(y+.69+rand()*.791,T);
        part(xa,xa,Y,y,-.163,.79+rand()*.139,'brick');
        const D=-.25-rand()*.052;
        part(edge(y)-dir*.26,edge(Y)-dir*.26,Y,y,D,.71+rand()*.23,'brick');
        let A=p(edge(y)+dir*.087,y,D),C=p(edge(Y)+dir*.087,Y,D);
        let F=p(edge(y)+dir*.087,y,9.05),H=p(edge(Y)+dir*.087,Y,9.05);
        if(east)q('brick',A,C,H,F,.88);else q('brick',F,H,C,A,.88);
        for(let X=xa+dir*.48;Math.abs(X-xa)<Math.abs(edge(Y)-xa)-.48;X+=dir*1.153){
          if(rand()<.38)continue;
          const y0=y+.26;
          face('shadow',X-.075,X+.075,y0,y0+.169,-.18,.61);
          face('brick',X-.088,X+.091,y0-.058,y0,-.19,.96);
        }
        y=Y;
      }
      for(let y of east?[.32,1.14,10.56,22.44,34.24]:[B+.1,36.63,45.62]){
        if(y<B||y>T)continue;
        block('stone',east?xa:edge(y),east?edge(y):xa,y,y+.29,-.33,8.98,.86);
      }
      if(east){
        block('stone',-1.87,.85,4.48,5.59,-.295,-.14,.86);
        block('pale',-1.764,.756,4.57,5.5,-.332,-.24,.94);
      }
    }
    const exposed=i>1&&i<39;
    const top=exposed?30.84+.29*cos(i*.58)+.27*rand():31.2+1.44*cos(i*.38)+rand()*.92;
    bay(i,9);
    for(let j=0;j<3;j++){
      let b=floors[j],t=j===2?top:floors[j+1],s=b+(j?1.13:0);
      const m=j===2&&!intact&&i%5!==0?'brick':'stone',v=(intact?.39:exposed?.64:.8)+rand()*.17;
      if(j)ring(m,b,s,9,11.36,v);
      arch(m,9,11.36,s,t-.67,1.825,j===2?5.08:j?6.04:6.91,v,intact?0:1);
      ring(j===2?'brick':'darkStone',t-.67,t,8.89,11.58,v,true);
      if(j<2)ring('darkStone',t-.81,t-.05,11.56,19.47,.49);
      if(!intact&&j<2){
        block('stone',-h-.16,-h+.38,b,t-.722,8.69,9.1,.77);
        if(exposed){
          for(let k=0;k<10;k++){
            const X=-h-.11+rand()*.381;
            socket(X,b+.21+rand()*(t-b-1.1),8.672,.024+rand()*.077,k%4===0);
          }
          for(let k=0;k<4;k++){
            const x=-h-.16+k*w*.25;
            const y=t-.71-rand()*.25;
            block('stone',x,x+w*.25-.016,y,t-.282,8.78,9.06,.65+rand()*.33);
          }
        }
        ring('pale',t-.27,t-.03,8.63,9.27,.95);
      }
      if(exposed&&j<2){
        // Socket holes from the iron ties continue across the exposed radial walls.
        for(let k=0;k<28;k++){
          const y=s+.38+rand()*(t-s-1.43),x=(rand()-.5)*(w-.3);
          if(Math.abs(x)<1.93&&y<s+(j?4.34:5.23)+Math.sqrt(Math.max(0,3.8-x*x)))continue;
          socket(x,y,8.938,.042+.091*rand(),k%4===0);
        }
        if(!j){
          // The leaves are folded on the walking route. Fixed wrought iron heads
          // and their transoms follow the inner arch reveal.
          for(let sign of [-1,1])for(let k=0;k<10;k++){
            const x=sign*1.696,d=9.22+k*.169;
            face('iron',x-.021,x+.021,.44,4.62,d,.78);
            q('iron',p(x,.45,d),p(x,4.6,d),p(x,4.6,d+.028),p(x,.45,d+.028),.79);
          }
          for(let y of [4.64,4.86,5.39])block('iron',-1.8,1.8,y,y+.058,9.19,9.27,.74);
          for(let k=-10;k<=10;k++){
            const x=k*.169;
            face('iron',x-.023,x+.023,4.72,5.407+Math.sqrt(3.33-x*x),9.22,.81);
          }
        }
      }
      if(exposed&&j===2){
        // Different surviving heights of the upper brick screen. The west and
        // south elevations preserve a strip of rectangular clerestory openings.
        const old=i>=11&&i<=35,H=old?35.85+.58*cos((i-23)*.29)+.26*rand():t+.29+rand()*1.49;
        const window=old&&i%2===0;
        if(window){
          const sill=H-3.9,lintel=H-.56;
          block('brick',-h,h,t,sill,9.13,11.32,.87);
          block('brick',-h,-.98,sill,lintel,9.13,11.32,.86);
          block('brick',.98,h,sill,lintel,9.13,11.32,.89);
          block('brick',-h,h,lintel,H,9.13,11.32,.74);
          block('stone',-1.07,1.07,sill-.17,sill,9.05,11.43,.62);
          for(let sign of [-1,1])block('brick',sign*1.11-.126,sign*1.11+.126,sill,lintel,9.01,9.21,.74);
        }else block('brick',-h,h,t,H,9.13,11.31,.66+.23*rand());
        for(let j=-2;j<=2;j++){
          const x=j*w/5,loss=rand()*(old?.18:.54);
          block(j===2?'stone':'brick',x-w/10,x+w/10,H-.12,H+.08+loss,9.14,11.22,.69+.27*rand());
        }
        for(let k=0;k<19;k++){
          const x=(rand()-.5)*w,y=t+.19+rand()*(H-t-.3);
          if(window&&Math.abs(x)<1.35)continue;
          socket(x,y,9.115,.039+.075*rand());
        }
        for(let s of [-1,1]){
          const l=s<0?-h:1.848,R=s<0?-1.848:h;
          const y0=b-.92,Y=Math.min(t-1.77+rand()*2.2,H-.35);
          courses(l,R,y0,Y,8.89,Math.max(3,Math.floor((Y-y0)/.87)),.73+rand()*.21);
          for(let n=0;n<11;n++)socket(l+.12+rand()*(R-l-.24),y0+.23+rand()*(Y-y0-.49),8.826,.037+rand()*.115);
        }
      }else if(j===2){
        // Ragged remains of the outer ambulatory on the missing southern side.
        const T=top+.59+1.27*rand();
        block('brick',-h,h,t,T,9.16,11.31,.76);
        for(let n=0;n<6;n++){
          const L=-h+n*w/6,R=L+w/6,M=(L+R)*.5;
          const H=T+.29+(.5+.5*cos((i+n/6)*3.22))*.94+rand()*.39;
          const D=9.16+rand()*.137,E=11.31-rand()*.112;
          const A=p(L,T,D),B=p(L,H,D),C=p(R,H+rand()*.218,D+.081),F=p(R,T,D+.018);
          const a=p(L,T,E),b=p(L,H+.17,E),c=p(R,H,E-.06),f=p(R,T,E);
          const V=.69+rand()*.19;
          q('brick',A,B,C,F,V); q('brick',f,c,b,a,V*.89);
          q('brick',a,b,B,A,V*.7);q('brick',F,C,c,f,V*.74);
          q('brick',B,b,c,C,V);
          if(rand()<.81)block(rand()<.52?'stone':'brick',L+.05,M+rand()*.39,H-.082,H+.174+rand()*.33,D+.117,E-.166,V);
          if(rand()<.55)socket(M,T-.255,9.14,.114+rand()*.094);
        }
        if(intact)ring('paving',33.61,34.42,2.43,9.26,.84);
      }
    }
    bay(i,19);
    arch('darkStone',19,21,.32,10.85,1.38,6.46,.33);
    arch('brick',19,21,10.85,19.33,1.31,5.73,.53);
    ring('paving',19.33,19.95,15.57,24.21,.76);
    ring('brick',19.95,20.53,23.48,24.19,.74);
    ring('darkStone',.107,.34,14,52,.5);
    // A deeper return behind the last row of arches, with short flights in
    // selected former wall bays. No steps extend into a through passage.
    if(i>=39 && i<78){
      const steps=i%3!==1;
      ring('brick',.34,11.49,23.57,23.94,.37);
      for(let sign of [-1,1]){
        let x=sign*1.31;
        block('brick',x-.18,x+.18,.34,7.56,21,23.63,.48);
      }
      ring('darkStone',7.32,11.49,21,23.57,.42);
      if(steps){
        for(let k=0;k<8;k++){
          const d=21+k*.31;
          block('stone',-1.15,1.15,.34,.528+k*.188,d,d+.31,.46,false);
        }
      }
      const sill=steps?1.844:.34;
      face('shadow',-.88,.88,sill,sill+2.72,23.54,.42);
      for(let j=-6;j<=6;j++)face('iron',j*.136-.021,j*.136+.021,sill,sill+2.72,23.47,.46);
      block('stone',-1.06,1.06,sill+2.72,sill+2.97,23.3,23.6,.48);
    }else ring('brick',.34,11.49,21,23.94,.49);
    // Roofless radial vaults. Split each slanted spine into individual breaks.
    function spine(d,e,y,T,b,width,m,v){
      let X=-h+width;
      const L=p(-h,b,d),M=p(-h,y,d),N=p(-h,T,e),O=p(-h,b,e);
      const A=p(X,b,d),B=p(X,y,d),C=p(X,T,e),D=p(X,b,e);
      q(m,O,N,M,L,v,.37);q(m,A,B,C,D,v,.4);
      q(m,M,N,C,B,v*1.12);
      q(m,L,M,B,A,v,.54);q(m,D,C,N,O,v,.63);
    }
    if(i>=54&&i<64){
      for(let j=0;j<15;j++)ring('darkStone',19.95,30.77-j*.709,11.36+j*.556,11.36+(j+1)*.556,.78,false);
    }else{
      let T=24.12+rand()*3.11;
      spine(11.36,14.75,top-.79-rand()*2,T,19.95,1.26,'brick',.76);
      spine(14.75,18.81,T-.38,20.39+rand()*1.88,19.95,1.16,'brick',.87);
      ring('darkStone',19.32,19.95,11.35,15.57,.59);
    }
    bay(i,30);
    arch('brick',29.62,31.33,11.49,17.34,1.13,4.18,.75);
    ring('darkStone',10.73,11.49,23.89,35.41,.67);
    ring('stone',17.34,17.69,29.56,31.51,.86);
    ring('brick',.34,10.73,30.33,32,.61);
    if(i>=55&&i<=65){
      for(let j=0;j<15;j++)ring('stone',.33,16.83-j*.603,31.33+j*.764,31.33+(j+1)*.764,.81);
    }else{
      let T=11.91+rand()*1.37;
      spine(31.34,34.96,16.13-rand()*2,T,11.49,.88,'brick',.91);
      spine(34.96,42.33,T,6.83+rand(),5.8,.92,'brick',.79);
    }
    bay(i,49);
    ring('darkStone',.331,5.81,31.99,48.66,.52);
    for(let j=0;j<6;j++){
      let d=42.33+1.07*j;
      ring((i<9||i>72||i>47&&i<57)?'marble':(j+i)%4?'darkStone':'brick',5.8,6.11+.384*(5-j)+rand()*.069,d,d+1.07,.88);
    }
    ring('pale',4.75,5.17,48.66,52,.85);
    ring('brick',.34,4.75,48.66,52,.7);
    if(i%5===0)face('shadow',.65,-.65,.37,3.72,52.03,.72);
    // Modern arena platform over the eastern portion of the hypogeum.
    if(i<=14||i>=66){
      const p0=p(-h,4.31,52),p1=p(h,4.31,52);
      const a=[18,4.31,p0[2]],b=[18,4.31,p1[2]];
      q('wood',p0,a,b,p1,1.18);
      q('wood',a,[18,3.96,a[2]],[18,3.96,b[2]],b,.71);
    }
  }
  function wall(x,X,z,Z,b,t,m,v){
    const A=[x,b,z],B=[X,b,z],C=[X,b,Z],D=[x,b,Z];
    const a=[x,t,z],f=[X,t,z],c=[X,t,Z],d=[x,t,Z];
    q(m,A,a,f,B,v,.36);q(m,B,f,c,C,v,.4);q(m,C,c,d,D,v,.37);q(m,D,d,a,A,v,.36);q(m,a,d,c,f,v*1.15);
  }
  wall(-43,43,-26,26,.11,.287,'soil',.45);
  for(let s of [-1,1])for(let j=0;j<6;j++){
    const z=s*(1.81+j*3.94),l=41*Math.sqrt(1-z*z/655),L=Math.min(l,17.98);
    for(let x=-l;x<L;x+=2.1){
      let H=2.64+rand()*1.39;
      wall(x,Math.min(x+2.1,L),z-.39,z+.39,.28,H,j%2?'brick':'darkStone',.77+rand()*.28);
      wall(x+.014,Math.min(x+1.81,L),z-.36,z+.35,H,H+.144,'stone',.85);
      if(rand()<.53)wall(x,x+.577,z-.88,z+.88,.28,H-.27,'brick',.89);
    }
  }
  for(const [name,B] of Object.entries(bins)){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(B.rgb,3));
    geo.setIndex(B.idx);geo.computeVertexNormals();geo.computeBoundingSphere();
    const material=materials[name].clone();material.vertexColors=true;
    const mesh=new THREE.Mesh(geo,material);mesh.name='Colosseum / '+name;
    mesh.castShadow=name!=='shadow';mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}
