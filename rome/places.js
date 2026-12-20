import {floor,limit,mix,cos,sin,hypot,PI} from './terrain.js';
export const places=[
 {id:'colosseum',name:'Colosseum',type:'Flavian amphitheatre',date:'AD 80',short:'Colosseum',
  detail:'Look up at the three orders of columns between the arches. On the north side you can still count four levels. Across the arena, the missing outer wall reveals the radial structure that once supported the seating.',
  scale:'188 × 156 m',source:'https://colosseo.it/en/southern-ambulatories/',at:[0,0],
  near:[-74.76,-46.81,-62.83,4.89,-58.46,71],subject:'Under the arcades',
  walk:[-128.3,-57.2,-49,26.9,-35.5,61],air:[-119,60,-157,3,14,0,43]},
 {id:'constantine',name:'Arch of Constantine',type:'Triumphal arch',date:'AD 315',short:'Constantine',
  detail:'The three openings span the ancient triumphal route. Constantine’s victory over Maxentius is commemorated here alongside reliefs taken from earlier monuments. Look for the circular panels above the side arches.',
  scale:'25.7 m wide · 21 m high',source:'https://colosseo.it/en/area/arch-of-constantine-and-meta-sudans/',at:[-129.55,49.76],
  near:[-125.29,59.53,-122.85,8.72,55.12,67],subject:'Carved roundels',
  walk:[-145,82,-129.55,10.3,49.76,53],air:[-147,24.5,97,-127.5,10.5,48,41]},
 {id:'venus',name:'Temple of Venus & Roma',type:'Twin sanctuaries',date:'Dedicated AD 135',short:'Venus & Roma',
  detail:'Walk along the terrace toward the great curved wall. Venus faced the amphitheatre, while Roma faced the Forum. Once the two sanctuaries stood back to back. Turn around for a view of the Colosseum across the valley.',
  scale:'Over 100 × 50 m',source:'https://colosseo.it/en/marvels/temple-of-venus-and-roma/',at:[-213,-70],
  near:[-185.35,-69.78,-202.48,20.92,-72.5,62],subject:'The vaulted apse',
  walk:[-153,-54,-206,17,-74,43],air:[-110,47,-19,-213,17,-70,43]},
 {id:'titus',name:'Arch of Titus',type:'Triumphal arch',date:'After AD 81',short:'Titus',
  detail:'This single arch on the Via Sacra commemorates Titus and the Roman victory in Judaea. Beneath the coffered vault, one carved procession carries spoils from the Temple in Jerusalem, including a seven-branched menorah.',
  scale:'13.5 m wide · 15.4 m high',source:'https://www.turismoroma.it/en/places/arch-titus',at:[-302.17,-51.35],
  near:[-300.64,-52.64,-303.17,10.76,-48.94,56],subject:'Procession relief',
  walk:[-277.1,-44.7,-302,14.4,-51,52],air:[-263,24,-50,-302,14,-51,39]},
 {id:'maxentius',name:'Basilica of Maxentius',type:'Basilica Nova',date:'Early 4th century',short:'Maxentius',
  detail:'Stand beneath the great barrel vaults and look for the octagonal coffers. The three bays belong to the north aisle alone. The low walls across the open floor trace part of the enormous hall that once stood here.',
  scale:'Original hall 100 × 65 m',source:'https://colosseo.it/en/marvels/basilica-of-maxentius/',at:[-323,-179],
  near:[-319.54,-186.21,-319.46,24.4,-196.10,73],subject:'Octagonal coffers',
  walk:[-345,-154,-320,19,-196,62],air:[-381,39,-107,-319,16,-186,43]}
];
export function frame(p,mode,aspect){
 const ground=mode==='walk'||mode==='near';
 const walk=mode==='near'?p.near:p.walk;
 let [x,y,z,tx,ty,tz,fov]=ground?[walk[0],floor(walk[0],walk[1])+1.68,...walk.slice(1)]:p.air;
 const mobile=limit((1.37-aspect)/.88,0,1);
 if(p===places[0]&&!ground&&aspect>1.4)fov-=limit((aspect-1.4)*7.5,0,4.7);
 if(!ground){
  const factor=1+mobile*(p===places[0]?.18:.12);
  x=tx+(x-tx)*factor;z=tz+(z-tz)*factor;y+=(p===places[0]?7:3)*mobile;
 }
 const extra=mode==='near'?21:ground?(p.id==='constantine'?31:p.id==='titus'?23:18):14;
 return [x,y,z,tx,ty,tz,fov+mobile*extra];
}
export function atlas(data,choose){
 const canvas=document.querySelector('#map'),wrap=canvas.parentElement,c=canvas.getContext('2d');
 const paper=document.createElement('canvas');paper.width=paper.height=2304;
 const g=paper.getContext('2d');g.scale(2,2);g.translate(699,626);
 g.fillStyle='#1c2323';g.fillRect(-699,-626,1152,1152);
 g.lineJoin=g.lineCap='round';
 function trace(line){g.beginPath();for(let [x,y] of line)g.lineTo(x,y)}
 for(let [x,z] of data.trees){g.fillStyle='#2c3830';g.beginPath();g.arc(x,z,7,0,2*PI);g.fill()}
 for(let [kind,width,line] of data.routes){
    trace(line);g.lineWidth=kind===2?4:kind?width:Math.min(width,2.35);
    g.strokeStyle=['#47483e','#605d50','#87755e'][kind];g.stroke();
 }
 for(let [k,h,poly] of data.buildings){trace(poly);g.fillStyle=k?'#41423d':'#49463a';g.fill()}
 g.strokeStyle='#bd9a68';g.lineWidth=6;
 for(let [x,z,w,d,a] of [[-213,-70,134,74,.355],[-323,-179,98,65,.435],[-302,-51,14,7,-1.178],[-129,50,26,8,.227]]){
   g.save();g.translate(x,z);g.rotate(a);g.fillStyle='#6a5b43';g.fillRect(-w/2,-d/2,w,d);g.strokeRect(-w/2,-d/2,w,d);
   g.restore()
 }
 for(let i=0;i<5;i++){
   g.beginPath();g.ellipse(0,0,94-10*i,78-10*i,.365,0,PI*2);g.strokeStyle=i===0?'#e4bd85':'#857457';g.stroke()
 }
 let expanded=false,hits=[],last='';
 function toggle(open){expanded=open;wrap.classList.toggle('expanded',open);canvas.setAttribute('aria-label',open?'Choose a landmark on the map':'Expand map');last=''}
 canvas.onclick=e=>{
    if(!expanded){toggle(true);return}
    let b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*800/b.width,z=(e.clientY-b.top)*800/b.height;
    let found=hits.find(([u,v,p,l,t,w,h])=>hypot(x-u,z-v)<38||x>=l&&x<=l+w&&z>=t&&z<=t+h);
    if(found){choose(found[2]);toggle(false)}
 };
 canvas.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle(!expanded)}};
 document.querySelector('#close-map').onclick=()=>toggle(false);
 document.addEventListener('pointerdown',e=>{if(expanded&&!wrap.contains(e.target))toggle(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 return (x,z,yaw,place)=>{
  const tag=[Math.round(x*3),Math.round(z*3),Math.round(yaw*240),place.id].join(',');
  if(tag===last)return;last=tag;hits=[];
  let X=expanded?-151:mix(place.at[0],x,.54),Z=expanded?-64:mix(place.at[1],z,.54);
  const width=expanded?660:Math.max(322,1.42*hypot(x-place.at[0],z-place.at[1])),scale=800/width;
  const pos=(x,y)=>[400+(x-X)*scale,400+(y-Z)*scale];
  c.fillStyle='#1c2323';c.fillRect(0,0,800,800);
  c.drawImage(paper,(X+699-width/2)*2,(Z+626-width/2)*2,width*2,width*2,0,0,800,800);
  for(let p of places){
    let [u,v]=pos(...p.at);
    c.beginPath();c.arc(u,v,expanded?9:16,0,PI*2);c.fillStyle=place===p?'#ffcf85':'#fffaeb';c.fill();
    if(expanded){
      c.font='500 '+(innerWidth<=600?30:24)+'px DM, sans-serif';const w=c.measureText(p.short).width+29;
      const l=u-w/2,t=v+(p.id==='titus'?18:-69);
      c.fillStyle='rgba(17,20,18,.91)';c.beginPath();c.roundRect(l,t,w,51,12);c.fill();
      c.textAlign='center';c.fillStyle=place===p?'#ffce83':'#fffaec';c.fillText(p.short,u,t+35);hits.push([u,v,p,l,t,w,51]);
    }
  }
  let [u,v]=pos(x,z);c.save();c.translate(limit(u,16,784),limit(v,16,784));c.rotate(yaw);
  const d=expanded?112:284,fade=c.createRadialGradient(0,0,0,0,0,d);
  fade.addColorStop(0,'#ffdc9bc4');fade.addColorStop(1,'#ffdc9b00');
  c.beginPath();c.moveTo(0,0);c.arc(0,0,d,-2.15,-.99);c.closePath();c.fillStyle=fade;c.fill();
  if(!expanded)c.scale(2.34,2.34);
  c.beginPath();c.moveTo(0,-24);c.lineTo(-16,17);c.lineTo(0,10);c.lineTo(16,17);c.closePath();
  c.fillStyle='#fffaf1';c.strokeStyle='#2d2417';c.lineWidth=3;c.stroke();c.fill();c.restore()
 }
}
