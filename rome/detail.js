import * as T from 'three';

// Prepare once after building the city. Vertices, materials and baked lighting
// stay shared. Only update index/instance prefixes after travelling several metres.
export function prepare(scene){
 const jobs=[],last=new T.Vector3();let previous=2;
 const trim={
   'Rioni / pale':[135,260],'Rioni / wood':[140,265],
   'Rioni / iron':[110,205],'Rioni / window':[360,560],
   'Garden walls / iron':[150,290],'Pini di Roma / bark':[120,245]
 };
 for(const mesh of scene.children){
   const g=mesh.geometry,range=trim[mesh.name];
   if(range){
     const bark=mesh.name==='Pini di Roma / bark';
     const index=g.index,source=index.array.slice(),dst=index.array,p=g.attributes.position.array;
     // Builder emits complete quads. Collapse consecutive faces into 24 m cells.
     // Retain the thick limbs and trunks at every distance.
     const runs=[];let prevX,prevZ;
     for(let i=0;i<source.length;i+=6){
       let j=source[i]*3,x=Math.floor(p[j]/24),z=Math.floor(p[j+2]/24);
       if(bark&&Math.hypot(p[j]-p[j+3],p[j+1]-p[j+4],p[j+2]-p[j+5])>.061)x=z=Infinity;
       if(x!==prevX||z!==prevZ){runs.push(x*24+12,z*24+12,i);prevX=x;prevZ=z}
     }
     runs.push(0,0,source.length);
     jobs.push((c,q)=>{
       let n=0;
       if(q===2){dst.set(source);n=source.length}
       else for(let j=0;j<runs.length-3;j+=3){
         if(runs[j]!==Infinity&&(runs[j]-c.x)**2+(runs[j+1]-c.z)**2>range[q]**2)continue;
         const a=runs[j+2],b=runs[j+5];
         dst.set(source.subarray(a,b),n);n+=b-a;
       }
       if(n){index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true}
       g.setDrawRange(0,q===2?Infinity:n);mesh.visible=n>0;
     });
   }
   const lawn=mesh.name==='Palatine ground cover';
   if(!lawn&&mesh.name!=='Canopy')continue;
   const fine=!lawn&&mesh.material.alphaToCoverage,original=mesh.geometry;
   mesh.computeBoundingSphere();
   if(!lawn){
     // Keep crossed sprays, UVs and wind. Use fewer subdivisions per spray.
     const cards=[1,2].map(k=>{
       const card=new T.PlaneGeometry(1,1,k,k),p=card.attributes.position;
       for(let j=0;j<p.count;j++)p.setZ(j,k===1?0:.12-.81*(p.getX(j)**2+p.getY(j)**2));
       return card;
     });
     jobs.push((c,q)=>{mesh.geometry=q===2?original:cards[q]});
   }
   if(!lawn&&!fine)continue;
   const size=mesh.count,attrs=[mesh.instanceMatrix,mesh.instanceColor].filter(Boolean).map(a=>[a,a.array.slice()]);
   const m=attrs[0][1];
   jobs.push((c,q)=>{
     if(lawn)g.setDrawRange(0,[36,72,Infinity][q]);
     const d=lawn?[25,46][q]:[75,140][q];
     let count=0;
     if(q===2){for(const [a,src] of attrs)a.array.set(src);count=size}
     else for(let i=0;i<size;i++){
       const j=i*16+12;
       if((m[j]-c.x)**2+(m[j+1]-c.y)**2+(m[j+2]-c.z)**2>d*d)continue;
       for(let k=0;k<attrs.length;k++){
         const a=attrs[k][0],src=attrs[k][1],s=a.itemSize;
         for(let u=0;u<s;u++)a.array[count*s+u]=src[i*s+u];
       }
       count++;
     }
     mesh.visible=count>0;mesh.count=count;
     if(count)for(const [a] of attrs){a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true}
   })
 }
 return (camera,quality)=>{
   const c=camera.position;
   if(previous===quality&&(quality===2||last.distanceToSquared(c)<64))return;
   last.copy(c);previous=quality;
   for(const job of jobs)job(c,quality)
 }
}

