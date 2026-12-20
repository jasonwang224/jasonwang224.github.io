export const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const u=limit((x-a)/(b-a),0,1);return u*u*(3-2*u)};
export function rng(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
export const {cos,sin,hypot,abs,PI}=Math;
export function local(x,z,cx,cz,theta){
  x-=cx;z-=cz;return [x*cos(theta)+z*sin(theta),z*cos(theta)-x*sin(theta)]
}
export function world(x,z,cx,cz,theta){
  return [cx+x*cos(theta)-z*sin(theta),cz+x*sin(theta)+z*cos(theta)]
}
export const col=(x,z)=>local(x,z,0,0,.365);
export const tem=(x,z)=>local(x,z,-213,-70,.355);
export const bas=(x,z)=>local(x,z,-323,-179,.435);
export const rect=(x,z,x0,x1,z0,z1)=>x>=x0&&x<=x1&&z>=z0&&z<=z1;
export const terrace=(u,v)=>rect(u,v,-80,73,-35,31)||rect(u,v,-73,73,31,39)||rect(u,v,-39,73,39,45)||rect(u,v,-39,45,-56,-35)||rect(u,v,45,70,-49,-35)||rect(u,v,-101,-80,-20,1);
export function height(x,z){
  const pal=smooth(-149,-290,x)*smooth(-62,24,z-(x+240)*.28)*27;
  const velia=smooth(-132,-275,x)*smooth(85,-38,z)*7.1;
  const north=smooth(-102,-220,z+.41*Math.min(0,x+115)*-1)*smooth(-204,40,x)*16;
  const east=smooth(120,430,x)*9;
  const celio=smooth(120,299,z)*smooth(-155,24,x)*16;
  const [u,v]=bas(x,z), ds=Math.max(-u-56,u-49,-v-44,v-47);
  let h=Math.max(pal,velia,north,celio,east);
  h=mix(h,5.32,1-smooth(-3,25,ds));
  const [tx,tz]=tem(x,z);
  const nearChurch=Math.max(abs(tx+92)-11,abs(tz+10)-12);
  if(nearChurch<30)h=mix(h,8.9,1-smooth(0,30,nearChurch));
  if(terrace(tx,tz))h=Math.min(8.78,h);
  if(abs(x+302)<40&&abs(z+51)<40)h=mix(h,7.1,1-smooth(11,40,hypot(x+302,z+51)));
  return h;
}
export function floor(x,z){
  let [u,v]=tem(x,z);
  if(terrace(u,v))return 9.16;
  if(rect(u,v,-31,-27,45,48.89))return Math.max(height(x,z)+.02,9.13-Math.floor((v-45)/.377)*.18);
  [u,v]=bas(x,z);
  if(rect(u,v,-46,45,-33,38)||rect(u,v,-19,1,38,42))return 5.56;
  [u,v]=col(x,z);
  const d=hypot(u/94,v/78);
  if(d<1.019)return .325;
  if(d<1.031)return .195;
  return height(x,z)+.02;
}
export const home=[-129.55,49.76],titus=[-302.17,-51.35];
function pointInside(x,z,p){
  let hit=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j];
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
  }return hit;
}
export function collisions(data){
  const grid=new Map();
  const idx=(i,j)=>i+j*2048;
  for(let [kind,h,p,...holes] of data.buildings){
    if(h<.5)continue;
    const xs=p.map(v=>v[0]),zs=p.map(v=>v[1]);
    for(let i=Math.floor(Math.min(...xs)/14);i<=Math.floor(Math.max(...xs)/14);i++)
    for(let j=Math.floor(Math.min(...zs)/14);j<=Math.floor(Math.max(...zs)/14);j++){
      let k=idx(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push([p,holes]);
    }
  }
  const tgrid=new Map();
  for(let p of data.trees){let k=idx(Math.floor(p[0]/14),Math.floor(p[1]/14));if(!tgrid.has(k))tgrid.set(k,[]);tgrid.get(k).push(p)}
  return (x,z)=>{
    if(!rect(x,z,-520,305,-325,245))return false;
    const k=idx(Math.floor(x/14),Math.floor(z/14));
    for(let [p,holes] of grid.get(k)||[])if(pointInside(x,z,p)&&!holes.some(q=>pointInside(x,z,q)))return false;
    for(let [a,b] of tgrid.get(k)||[])if(hypot(a-x,b-z)<.48)return false;
    let [u,v]=col(x,z), d=hypot(u/94,v/78);
    if(d<1.04){
      if(hypot(u/73.5,v/57.4)<1)return false;
      for(let [r,half] of [[0,1.82],[9,1.59],[19,1.15]]){
        let t=Math.atan2(v/(78-r),u/(94-r));
        let rad=hypot(u/(94-r),v/(78-r));
        let b=((t*40/PI+80)%80), i=Math.round(b)%80;
        if(!r&&i>0&&i<39)continue;
        if(rad>.962&&rad<1.013&&((r===0&&(i===0||i>=78))||abs(b-Math.round(b))*PI/40*hypot((94-r)*sin(t),(78-r)*cos(t))>half))return false;
      }
    }
    [u,v]=local(x,z,...home,.2268);
    if((abs(v-.235)<10.18&&(abs(u+17.265)<.27||abs(u-16.77)<.27))||
       (u>-17.48&&u<17.03&&abs(u)>3.04&&(abs(v+9.71)<.27||abs(v-10.18)<.27))||
       (abs(abs(u)-3.48)<.36&&abs(abs(v-.235)-8.89)<1.25))return false;
    u=abs(u);v=abs(v);
    if(v<3.94&&((u>3&&u<6.65)||(u>9.58&&u<13.2))||v<5.55&&(abs(u-4.74)<1.24||abs(u-11.37)<1.24))return false;
    [u,v]=local(x,z,...titus,-1.178);if(abs(u)>2.44&&abs(u)<7&&abs(v)<4)return false;
    [u,v]=tem(x,z);
    if(rect(u,v,-101,-62,-20,1)||rect(u,v,-62,-10,-35,11)||rect(u,v,-10,9,-19,7)||rect(u,v,9,27,5,7)||rect(u,v,9,14,-8,-4))return false;
    if(abs(v+51.5)<1.02&&u>-32&&u<45&&abs((u+31)/4.69-Math.round((u+31)/4.69))<.22)return false;
    if(abs(v-37)<1.02&&u>15&&u<60&&abs((u-16)/4.73-Math.round((u-16)/4.73))<.22)return false;
    [u,v]=bas(x,z);
    if(v>-34&&v<-9&&[-49.5,-18.5,12.5,43.5].some(w=>abs(w-u)<4))return false;
    if(rect(u,v,-52,46,-34,-30)&&(u<-14||u>8))return false;
    if(v>25&&v<33&&[-43,-18.5,12.5,41].some(w=>abs(w-u)<3.5)||v>30&&v<38&&(abs(u+34)<11||abs(u-28)<11))return false;
    return true;
  };
}

