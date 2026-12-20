import * as T from 'three';

// Keep texture objects shared by the materials and shader uniforms. Replace the
// backing image gradually, disposing its old GPU allocation at each size change.
export function textures(start){
 const loader=new T.TextureLoader(),maps=[];
 const url=(file,low)=>low?file.replace('./assets/','./assets/lite/'):file;
 let low=start===0,goal=low,deadline=0,queue=[],pending=0,complete=[],generation=0;
 function load(file){
   const map=loader.load(url(file,low),undefined,undefined,()=>{
     // The regular copy also works if a reduced file is unavailable.
     if(low)loader.load(file,other=>{map.image=other.image;map.needsUpdate=true})
   });
   maps.push({map,file,small:low});
   return map
 }
 function begin(next){
   low=next;generation++;complete.length=0;
   queue=maps.filter(m=>m.small!==low);
   pump()
 }
 function pump(){
   while(pending<3&&queue.length){
     const m=queue.shift(),ver=generation,image=new Image();
     pending++;image.decoding='async';image.src=url(m.file,low);
     image.decode().then(()=>{
       if(ver===generation)complete.push({m,image})
     }).catch(()=>console.warn('Retaining current material',m.file))
       .finally(()=>{pending--;pump()})
   }
 }
 function frame(q,now,automatic){
   if(goal!==(q===0)){
     goal=q===0;deadline=now+1500
   }
   // Wait out short automatic changes so the scene doesn't fetch two sets of
   // maps unnecessarily. A manual selection takes precedence immediately.
   if(goal!==low&&(!automatic||now>=deadline))begin(goal);
   if(complete.length){
     const {m,image}=complete.shift();
     m.map.dispose();m.map.image=image;m.map.needsUpdate=true;m.small=low
   }
 }
 function state(){
   return {smallMaps:maps.filter(m=>m.small).length,totalMaps:maps.length,
     updating:goal!==low||!!(pending||queue.length||complete.length)}
 }
 return {load,frame,state}
}
