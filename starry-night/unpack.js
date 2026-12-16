// Lossless plane compression. Reconstruct the source bytes before creating WebGL resources.
async function fetchData(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('Missing gallery asset '+url);
  const b=new Uint8Array(await response.arrayBuffer());
  if(b[0]!==31||b[1]!==139||b[2]!==8)return b;
  const stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function relief(url,w,h){
  const b=await fetchData(url), count=w*h;
  if(b.length!==count*2)throw Error('Incomplete relief');
  const out=new Uint16Array(count);
  for(let j=0,i=0;j<h;j++){
    let dx=0;
    for(let x=0;x<w;x++,i++){
      const zig=b[i]|(b[count+i]<<8);
      dx+=(zig>>>1)^-(zig&1);
      out[i]=dx+(j?out[i-w]:0);
    }
  }
  for(let i=0;i<count;i++)out[i]=Math.round(out[i]*65535/4095);
  return new Uint8Array(out.buffer);
}
export async function strokes(url,meta,points){
  const b=await fetchData(url), total=meta.count*meta.rows*meta.columns;
  if(b.length!==total*(points?6:3))throw Error('Incomplete brush pass');
  const a=points?new Uint16Array(total*3):new Uint8Array(total*3);
  const C=meta.columns,R=meta.rows;
  for(let ch=0;ch<3;ch++){
    const start=ch*total;
    for(let s=0,i=0;s<meta.count;s++)for(let r=0;r<R;r++){
      let d=0;
      for(let c=0;c<C;c++,i++){
        const j=3*i+ch,k=start+i;
        d+=b[k]+(points?b[total*3+k]<<8:0);
        a[j]=d+(r?a[j-3*C]:0);
      }
    }
  }
  return a.buffer;
}
export async function roomData(url){
  const a=await fetchData(url),n=a.length/4,b=new Uint8Array(a.length);
  for(let i=0;i<n;i++){
    b[4*i]=a[i];b[4*i+1]=a[n+i];b[4*i+2]=a[n*2+i];b[4*i+3]=a[n*3+i];
  }
  return b;
}
export async function gallery(loader,url){
  const base=new URL('.',url);
  const [scene,bytes]=await Promise.all([fetch(url).then(r=>r.json()),roomData(new URL('room.pack',base))]);
  if(bytes.length!==scene.buffers[0].byteLength)throw Error('Incomplete gallery geometry');
  const local=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  try{
    scene.buffers[0].uri=local;
    return await loader.parseAsync(JSON.stringify(scene),base.href);
  }finally{ URL.revokeObjectURL(local); }
}
