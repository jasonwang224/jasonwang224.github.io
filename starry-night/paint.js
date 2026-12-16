import * as T from 'three';

const paintBase = new URL('./assets/paint/', import.meta.url);
async function request(path) {
  const r = await fetch(new URL(path, paintBase));
  if (!r.ok) throw Error(`Could not load ${path} (${r.status})`);
  return r;
}
export async function manifest() {
  const m = await (await request('manifest.json')).json();
  if (m.layers?.length !== 4 || !m.maxHeight || m.cols < 2 || m.rows < 2) throw Error('Invalid relief manifest');
  return m;
}

async function heightTexture(path, w, h) {
  let bytes = new Uint8Array(await (await request(path)).arrayBuffer());
  if (bytes[0]===31 && bytes[1]===139 && bytes.length!==2*w*h) {
    if (!('DecompressionStream' in window)) throw Error('This browser cannot unpack the relief');
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  if (bytes.byteLength!==2*w*h) throw Error(`Wrong height grid size for ${path}`);
  // RG stores the little-endian low and high bytes separately, with no quantization loss.
  const t = new T.DataTexture(bytes,w,h,T.RGFormat,T.UnsignedByteType);
  // Linear interpolation commutes with the weighted-byte decode, including
  // where the low byte wraps. Surface centers still read their exact height.
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate = true;
  t.name = path;
  return t;
}

export async function readPass(m,n) {
  const pass=m.layers[n-1];
  const loader=new T.TextureLoader();
  const [height,color,finish] = await Promise.all([heightTexture(pass.height,m.cols,m.rows),
    loader.loadAsync(new URL(pass.color,paintBase).href),loader.loadAsync(new URL(pass.finish,paintBase).href)]);
  color.colorSpace=T.SRGBColorSpace; finish.colorSpace=T.NoColorSpace;
  for (const t of [color,finish]) {t.anisotropy=8;t.needsUpdate=true;}
  return {n, height,color,finish,dispose(){height.dispose();color.dispose();finish.dispose();}};
}

// One small GPU grid per patch shape. Every vertex is displaced through the same
// 16-bit height sampler in the beauty and shadow passes. Patch edges share samples.
function grid(nx, ny, dx, dy, stride) {
  const cols = nx/stride + 1, rows = ny/stride + 1;
  const g = new T.PlaneGeometry(nx*dx,ny*dy,cols-1,rows-1);
  g.computeBoundingBox(); g.boundingBox.max.z=.015;g.computeBoundingSphere();g.boundingSphere.radius+=.015;
  return g;
}
const preamble = `
uniform sampler2D uHeight;
uniform vec2 uSheet;
uniform float uPeak;
varying vec2 vPigment;
float filmDepth(vec2 coord) {
  vec2 size = vec2(textureSize(uHeight, 0));
  vec2 texel = (vec2(coord.x,1.0-coord.y)*(size-1.0)+0.5)/size;
  return dot(texture2D(uHeight,texel).rg,vec2(1.0,256.0))*(255.0/65535.0)*uPeak;
}`;
function patchDisplacement(shader, uniforms) {
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=preamble+'\n'+shader.vertexShader.replace('#include <begin_vertex>', `
    vec3 transformed=vec3(position);
    vPigment=(position.xy+modelMatrix[3].xy)/uSheet+.5;
    transformed.z+=filmDepth(vPigment);`);
}
export function buildPaint(m,active) {
  const group=new T.Group();
  group.name='Layered oil on canvas';
  let grainRequested=false;
  const neutral=new T.DataTexture(new Uint8Array([128]),1,1,T.RedFormat);
  neutral.needsUpdate=true;
  const uniforms={
    uGrain:{value:neutral},uFurrows:{value:0},
    uSheet:{value:new T.Vector2(m.width,m.height)},uPeak:{value:m.maxHeight},
    uHeight:{value:active.height},uColor:{value:active.color},uFinish:{value:active.finish},uClay:{value:0},uNormalWeight:{value:.76},uSatin:{value:.04},uCavity:{value:.35}
  };
  const mat=new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.39,ior:1.48,specularIntensity:.53,clearcoat:.033,clearcoatRoughness:.35,envMapIntensity:.23});
  mat.name='Oil paint, colored from the source';
  mat.onBeforeCompile=shader=>{
    patchDisplacement(shader,uniforms);
    shader.fragmentShader=`
      uniform sampler2D uColor;
      uniform sampler2D uFinish;
      uniform float uClay;
      uniform float uNormalWeight;
      uniform float uSatin;
      uniform sampler2D uHeight;
      uniform float uPeak;
      uniform float uCavity;
      uniform sampler2D uGrain;
      uniform float uFurrows;
      varying vec2 vPigment;
      float thicknessMM(vec2 uv) {
        return dot(texture2D(uHeight,uv).rg,vec2(1.,256.))*(255./65535.)*uPeak*1000.;
      }
    `+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec3 pigment=texture2D(uColor,vPigment).rgb;
      vec3 finishSample=texture2D(uFinish,vPigment).rgb;
      diffuseColor.rgb=mix(pigment,vec3(.48,.445,.389),uClay);
      // The pigment in the seams between deposits receives less bounce light.
      // Sample the actual displaced surface over a radius of about 1.6 mm.
      if(vViewPosition.z<1.0) {
        vec2 stepSize=1./vec2(textureSize(uHeight,0));
        vec2 p=vec2(vPigment.x,1.-vPigment.y)*(1.-stepSize)+.5*stepSize;
        vec2 a=vec2(3.7,1.1)*stepSize, b=vec2(-1.1,3.7)*stepSize;
        float neighborhood=.25*(thicknessMM(p+a)+thicknessMM(p-a)+thicknessMM(p+b)+thicknessMM(p-b));
        float depth=clamp(neighborhood-thicknessMM(p),-.30,1.3);
        diffuseColor.rgb*=exp(-uCavity*depth*(1.-smoothstep(.45,1.,vViewPosition.z)));
      }`)
    .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(clamp(finishSample.b+uSatin,.215,.65),.76,uClay);`)
    .replace('#include <normal_fragment_maps>',`
      vec2 xy=finishSample.rg*2.0-1.0;
      vec3 oilN=normalize(vec3(xy*mix(uNormalWeight,1.0,uClay),sqrt(max(.0025,1.0-dot(xy,xy)))));
      if(uFurrows>0. && vViewPosition.z < 1.2) {
        vec2 res=vec2(textureSize(uGrain,0));
        vec2 grainUV=(vPigment*(res-1.)+.5)/res;
        vec2 dx=vec2(1./res.x,0.),dy=vec2(0.,1./res.y);
        vec2 ridges=vec2(texture2D(uGrain,grainUV-dx).r-texture2D(uGrain,grainUV+dx).r,
                         texture2D(uGrain,grainUV-dy).r-texture2D(uGrain,grainUV+dy).r);
        oilN=normalize(oilN+vec3(ridges*.48*(1.-smoothstep(.52,1.2,vViewPosition.z)),0.));
      }
      normal=normalize(mat3(viewMatrix)*oilN);`)
    .replace('#include <clearcoat_normal_fragment_maps>',`
      #ifdef USE_CLEARCOAT
      clearcoatNormal=normal;
      #endif`);
  };
  mat.customProgramCacheKey=()=> 'atelier-oil-grid-1';
  const depth = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile = shader=>patchDisplacement(shader,uniforms);
  depth.customProgramCacheKey=()=> 'atelier-height-shadow-1';
  const sizeX=m.cols-1,sizeY=m.rows-1,dx=m.width/sizeX,dy=m.height/sizeY;
  // Seal the four exposed sides of the oil against the top of the folded linen.
  // Each upper vertex shares its coordinates and exact sample with the relief.
  const sideMat=new T.MeshStandardMaterial({map:active.color,roughness:.54});
  const edge=new T.Mesh(new T.BufferGeometry(),sideMat);
  edge.name='Paint at the folded edges';edge.castShadow=edge.receiveShadow=true;
  const edges=new Map();
  function seal(stride) {
    if(!stride)return;
    if(!edges.has(stride)){
      const pos=[],uv=[],index=[],samples=[];
      function strip(x,y,sx,sy,n){
        for(let i=0;i<=n;i++){
          const k=pos.length/3;
          const u=x/sizeX,v=y/sizeY,cx=(u-.5)*m.width,cy=(v-.5)*m.height;
          pos.push(cx,cy,-.00004,cx,cy,0);
          uv.push(u,v,u,v);
          samples.push(2*((sizeY-y)*m.cols+x));
          if(i<n)index.push(k,k+2,k+1,k+2,k+3,k+1);
          x+=sx;y+=sy;
        }
      }
      strip(0,0,stride,0,sizeX/stride);
      strip(sizeX,0,0,stride,sizeY/stride);
      strip(sizeX,sizeY,-stride,0,sizeX/stride);
      strip(0,sizeY,0,-stride,sizeY/stride);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(index);geo.computeVertexNormals();
      geo.computeBoundingSphere();geo.boundingSphere.radius+=m.maxHeight;
      edges.set(stride,{geo,samples,pass:0});
    }
    const data=edges.get(stride);
    if(active.n!==data.pass) {
      const b=active.height.image.data,attr=data.geo.attributes.position;
      data.samples.forEach((offset,i)=>attr.setZ(i*2+1,(b[offset]+b[offset+1]*256)*m.maxHeight/65535));
      attr.needsUpdate=true;data.pass=active.n;
    }
    if(!uniforms.uClay.value)sideMat.map=active.color;
    edge.geometry=data.geo;
  }
  const cache=new Map();
  const build=stride=>{
    if(sizeX%stride || sizeY%stride) stride=1;
    if(group.userData.stride===stride)return;
    group.clear();
    const side=256;
    for(let y=0;y<sizeY;y+=side)for(let x=0;x<sizeX;x+=side){
      const nx=Math.min(side,sizeX-x),ny=Math.min(side,sizeY-y),key=[nx,ny,stride].join('.');
      if(!cache.has(key))cache.set(key,grid(nx,ny,dx,dy,stride));
      const mesh=new T.Mesh(cache.get(key),mat);
      mesh.position.set((x+nx/2)*dx-m.width/2,(y+ny/2)*dy-m.height/2,0);
      mesh.customDepthMaterial=depth;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.name='Oil relief';
      mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      group.add(mesh);
    }
    seal(stride);group.add(edge);
    group.userData.stride=stride;
    group.userData.points=(sizeX/stride+1)*(sizeY/stride+1);
  };
  const select=p=>{uniforms.uHeight.value=p.height;uniforms.uColor.value=p.color;uniforms.uFinish.value=p.finish;group.userData.pass=p.n;active=p;uniforms.uFurrows.value=Number(p.n===4&&uniforms.uGrain.value!==neutral);seal(group.userData.stride);};
  // Only upload a single channel for the two-times oversampled bristle marks.
  // The main grid and its finish remain usable while this optional detail loads.
  async function microDetail(redraw) {
    if(grainRequested||active.n!==4)return;
    grainRequested=true;
    try {
      const response=await request('grain.webp');
      const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none'});
      const w=bitmap.width,h=bitmap.height, strip=document.createElement('canvas');
      strip.width=w;strip.height=128;
      const ctx=strip.getContext('2d',{willReadFrequently:true}),samples=new Uint8Array(w*h);
      for(let y=0;y<h;y+=128){
        const n=Math.min(128,h-y);
        ctx.drawImage(bitmap,0,y,w,n,0,0,w,n);
        const rgba=ctx.getImageData(0,0,w,n).data;
        for(let i=0;i<w*n;i++)samples[w*y+i]=rgba[i*4];
      }
      bitmap.close();
      const texture=new T.DataTexture(samples,w,h,T.RedFormat);
      texture.flipY=true;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
      texture.generateMipmaps=true;texture.needsUpdate=true;texture.anisotropy=4;
      uniforms.uGrain.value=texture;uniforms.uFurrows.value=Number(active.n===4);redraw();
    } catch { /* The base relief already contains the coarser bristle groups. */ }
  }
  const heightAt=(x,y)=>{
    const c=Math.max(0,Math.min(sizeX,Math.round((x/m.width+.5)*sizeX)));
    const r=Math.max(0,Math.min(sizeY,Math.round((.5-y/m.height)*sizeY)));
    const b=active.height.image.data,i=2*(r*m.cols+c);
    return (b[i]+b[i+1]*256)*m.maxHeight/65535;
  };
  select(active);
  return {group,build,select,heightAt,mat,uniforms,edge,microDetail,clay(enabled){
    uniforms.uClay.value=Number(enabled);mat.clearcoat=enabled?.001:.033;mat.specularIntensity=enabled?.25:.53;
    sideMat.map=enabled?null:active.color;sideMat.needsUpdate=true;
    if(enabled)sideMat.color.setRGB(.48,.445,.389);else sideMat.color.set(0xffffff);
  }};
}

// Materials of the folded linen and open wood stretcher visible when turned over.
function smallTexture(paint,repeat) {
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d'),data=g.createImageData(512,512);let seed=9143;
  const noise=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const v=paint(x,y,noise),p=(y*512+x)*4;
    data.data[p]=data.data[p+1]=data.data[p+2]=Math.max(0,Math.min(255,v));data.data[p+3]=255;
  }
  g.putImageData(data,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=8;return t;
}
export function buildStretcher(m) {
  const g=new T.Group();g.name='Linen and stretcher';
  const fabric=smallTexture((x,y,r)=>197+25*Math.sin(x*Math.PI*.5)*(.5+.5*Math.sin(y*Math.PI*.25))+23*Math.cos(y*Math.PI*.5)+19*(r()-.5),[6,5]);
  const grain=smallTexture((x,y,r)=>185+19*Math.sin(y*.36+1.6*Math.sin(x*.024)+Math.sin(y*.041)*3)+7*Math.sin(y*1.22+Math.sin(x*.049))+(r()-.5)*21,[1.8,.4]);
  const raw=new T.MeshStandardMaterial({color:0xd8bc90,map:fabric,roughness:.93,bumpMap:fabric,bumpScale:.00017});
  const returnEdge=new T.MeshStandardMaterial({color:0xc7b89a,map:fabric,roughness:.84,bumpMap:fabric,bumpScale:.00014});
  const wood=new T.MeshStandardMaterial({color:0xb8905c,map:grain,roughness:.67,bumpMap:grain,bumpScale:.00019});
  const metal=new T.MeshStandardMaterial({color:0x9e967b,roughness:.48,metalness:.72});
  function block(w,h,z,x,y,cz,mat,rot=0){
    const o=new T.Mesh(new T.BoxGeometry(w,h,z),mat);o.position.set(x,y,cz);o.rotation.z=rot;o.castShadow=o.receiveShadow=true;g.add(o);return o;
  }
  const w=m.width,h=m.height,s=.047;
  // Front of the wrapped canvas sits 0.04mm behind the relief grid.
  block(w,h,.0018,0,0,-.00094,raw);
  for(const side of [-1,1]){
    block(w,s,.032,0,side*(h-s)/2,-.0179,wood);
    block(h-2*s,s,.032,side*(w-s)/2,0,-.0179,wood,Math.PI/2);
    block(w,.002,.035,0,side*(h-.002)/2,-.0177,returnEdge);
    block(h-.004,.002,.035,side*(w-.002)/2,0,-.0177,returnEdge,Math.PI/2);
    block(w,.021,.002,0,side*(h-.021)/2,-.035,returnEdge);
    block(h-.042,.021,.002,side*(w-.021)/2,0,-.035,returnEdge,Math.PI/2);
  }
  block(h-2*s,.036,.029,0,0,-.0171,wood,Math.PI/2);
  const staples=new T.InstancedMesh(new T.BoxGeometry(.008,.001,.0008),metal,76);
  let index=0;
  for(const side of [-1,1])for(const vertical of [false,true]){
    const n=vertical?17:21;
    for(let j=0;j<n;j++){
      const a=(j+.5)/n-.5, p=new T.Matrix4().makeRotationZ((vertical?Math.PI/2:0)+.055*Math.sin(31*j+side));
      p.setPosition(vertical?side*(w/2-.013):a*w,vertical?a*h:side*(h/2-.013),-.03618);
      staples.setMatrixAt(index++,p);
    }
  }
  g.add(staples);return g;
}
