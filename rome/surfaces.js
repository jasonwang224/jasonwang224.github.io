import * as T from 'three';
import {height} from './terrain.js';
const ROOT='./assets/surfaces/';
const defaultLoader=new T.TextureLoader();
function get(loader,file,repeat,linear=false){
 const t=loader.load(file);
 if(!linear)t.colorSpace=T.SRGBColorSpace;
 if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/repeat[0],1/repeat[1]);}
 t.anisotropy=repeat?8:2;
 return t;
}
export function surfaces(loader=defaultLoader){
 const out={}, tex={};
 function finish(name,key,w,h=w,strength=.7,shade=0xffffff){
   const k=[key,w,h].join('');
   if(!tex[k])tex[k]=[get(loader,ROOT+key+'.webp',[w,h]),get(loader,ROOT+key+'-n.webp',[w,h],true)];
   const [map,normalMap]=tex[k];
   const mat=out[name]=new T.MeshStandardMaterial({color:shade,map,normalMap,normalScale:new T.Vector2(strength,strength),roughness:.87});
   mat.name=name;mat.userData.packed=true;return mat;
 }
 finish('stone','stone',7.88,7.1,.83);
 finish('pale','pale',2.8,2.8,.47,0xfff9ef);
 finish('brick','brick',3.5,1.65,.88,0xfff2e9);
 finish('marble','pale',2.8,2.8,.38);
 finish('darkStone','dark',4.7,4.3,.72);
 finish('ashlar','block',4.0,3.6,.83);
 finish('masonry','ruin',3.3,3.3,.89);
 finish('paving','paving',1.74,1.74,.9,0xfff8ed);
 finish('plaster','plaster',3.8,3.8,.7);
 finish('wood','wood',2.4,2.4,.64);
 finish('soil','earth',3.6,3.6,.88);
 finish('grass','grass',4.3,4.3,.74,0xccc4be);
 finish('hedge','grass',1.65,1.65,.93,0x92a899);
 finish('roof','roof',2.9,2.9,.9);
 finish('bark','bark',2.1,2.7,.85);
 finish('asphalt','asphalt',4.5,4.5,.6);
 finish('via','via',2.75,2.75,.81);
 out.shadow=new T.MeshStandardMaterial({color:'#30271e',roughness:1});
 out.iron=new T.MeshStandardMaterial({color:'#45423e',metalness:.35,roughness:.67});
 out.window=new T.MeshStandardMaterial({color:'#27343c',metalness:.18,roughness:.25});
 out.lantern=new T.MeshStandardMaterial({color:'#fff1ce',emissive:'#ffd08c',emissiveIntensity:.05});
 out.window.name='window';out.lantern.name='lantern';
 out.weather=get(loader,ROOT+'weather.webp',[1,1],true);
 return out;
}
// Tangent normal X,Y and roughness share one packed texture. Use the original
// tangent frame so normal details rotate with individual arch blocks and walls.
export function shadeStone(scene,mats,twilight){
 const visited=new Set();
 scene.traverse(o=>{
  const mat=o.material;
  if(!mat?.userData?.packed||visited.has(mat))return;
  visited.add(mat);
  const monument=/Colosseum|constantine|titus|Basilica|Venus/.test(o.name);
  mat.onBeforeCompile=sh=>{
   sh.uniforms.patina={value:mats.weather};
   sh.uniforms.erosion={value:mats.stone.map};
   sh.uniforms.twilight=twilight;
   sh.vertexShader='varying vec3 site;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=(modelMatrix*vec4(position,1.)).xyz;');
   sh.fragmentShader='uniform float twilight; uniform sampler2D patina,erosion; varying vec3 site;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec2 st=vec2(site.x+site.z*.736,site.y+site.z*.14-site.x*.21);
     vec2 draining=vec2(site.x-site.z*.92,site.y);
     vec3 coarse=texture2D(patina,st*vec2(.042,.063)).rgb;
     vec3 fine=texture2D(patina,st*.231).rgb;
     float vertical=texture2D(patina,draining*vec2(.104,.061)).g;
     float streaks=texture2D(patina,draining*vec2(.275,.08)).g;
     float age=.42*coarse.r+.25*coarse.b+.22*fine.r+.11*fine.g;
     float oxide=.46*vertical+.32*streaks+.22*coarse.g;
     float film=smoothstep(.50,.795,oxide*.48+age*.52);
     vec3 crust=vec3(1.025)+(age-.5)*.66+vec3(.067,.017,-.048)*(coarse.b*2.-1.);
     crust*=mix(vec3(1.),vec3(.5,.493,.445),film);
     diffuseColor.rgb*=mix(vec3(1.),crust,${monument?'0.93':'0.58'});
     ${monument?`
      float beam=.4+.6*pow(.5+.5*cos(24.*atan(site.z,site.x)),3.);
      float spotlight=exp(-site.y*.055)*beam;
      float scuff=texture2D(erosion,st*.72).r;
      diffuseColor.rgb*=clamp(.795+scuff*.422,.73,1.12);
      diffuseColor.rgb*=1.-smoothstep(.62,.92,fine.b)*smoothstep(.47,.83,coarse.g)*.28;
      diffuseColor.rgb*=1.-.17*exp(-max(0.,site.y)*.6);
     `:''}
   `);
   if(monument)sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.32,.695,.26)*twilight*(.09+spotlight*1.6);');
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`
     vec3 packedSurface = texture2D(normalMap, vNormalMapUv).rgb;
     vec2 nxy = packedSurface.xy * 2.0 - 1.;
     vec3 detailN = vec3(nxy * normalScale, sqrt(max(.025,1.-dot(nxy,nxy))));
     normal = normalize(tbn * detailN);
     roughnessFactor = clamp(packedSurface.b * .78 + .13,.39,.97);
   `);
  };
  mat.customProgramCacheKey=()=> 'stonePBR5'+monument;
 });
}
export function landscape(scene,materials,loader=defaultLoader){
 // World scale texture masks rasterized at 4 px/m from the street network.
 const land=get(loader,'./assets/land.png',null,true);land.flipY=false;land.anisotropy=8;
 const mat=new T.MeshStandardMaterial({map:materials.paving.map,normalMap:materials.paving.normalMap,roughness:.86});
 mat.onBeforeCompile=sh=>{
   const slots={land,grit:materials.weather};
   for(let name of ['soil','grass','asphalt','via']){
      slots[name+'Color']=materials[name].map;slots[name+'Normal']=materials[name].normalMap;
   }
   let header='varying vec2 metres;\n';
   for(const name in slots){header+='uniform sampler2D '+name+';\n';sh.uniforms[name]={value:slots[name]}}
   sh.vertexShader='varying vec2 metres;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n metres=position.xz;');
   sh.fragmentShader=header+sh.fragmentShader.replace('#include <map_fragment>',`
    vec2 pos=metres+vec2(612.,582.);
    vec4 region=texture2D(land,pos/1024.);
    float beyond=max(abs(pos.x-512.),abs(pos.y-512.));
    float distant=smoothstep(494.,542.,beyond);
    vec2 coord=metres*vec2(1.,-1.);
    vec3 large=texture2D(grit,coord/54.).rgb;
    vec3 medium=texture2D(grit,coord/12.).rgb;
    vec3 dust=texture2D(grit,coord/2.41).rgb;
    // Turn the rows of sampietrini parallel to the curved skirt of the amphitheatre.
    vec2 local=mat2(.9341,.35695,-.35695,.9341)*coord;
    vec2 radial=local/vec2(94.,78.);
    float apron=(length(radial)-1.)*85.;
    float arc=atan(radial.y,radial.x)*95.;
    vec2 p=mat2(.975,.222,-.222,.975)*coord;
    if(apron<15.25)p=vec2(arc,apron);
    if(apron>15.25 && metres.x< -75. && metres.y< -12.)p=mat2(.913,.407,-.407,.913)*coord;
    float channel=1.-smoothstep(.13,.185,abs(apron-15.25));
    vec2 pave=(p+vec2(sin(p.y*.53+p.x*.16),cos(p.x*.49+p.y*.27))*.052+(medium.rg-.5)*.019)/1.84;
    float raw=texture2D(soilColor,coord/68.).r;
    vec3 sand=texture2D(soilColor,coord/3.6).rgb*vec3(1.1,1.05,.94);
    vec3 grass=texture2D(grassColor,coord/3.73).rgb*vec3(1.05,1.04,1.18);
    float wear=.52*large.b+.3*medium.g+.18*dust.b;
    grass*=mix(vec3(.64,.81,.58),vec3(1.62,1.09,1.21),smoothstep(.21,.79,wear));
    grass=mix(grass,sand,.51*smoothstep(.52,.82,wear));
    vec3 stones=texture2D(map,pave).rgb;
    float polish=large.g*.46+medium.r*.36+dust.r*.18;
    float pressure=smoothstep(.26,.78,polish);
    stones=mix(stones*mix(.84,1.18,pressure),sand*.99,.13*smoothstep(.45,.69,wear));
    stones=mix(stones,texture2D(viaColor,p*.32).rgb*vec3(1.6,1.65,1.78),channel);
    float groove=1.-smoothstep(.015,.041,abs(apron-15.25));
    stones*=1.-groove*.69;
    vec3 slab=texture2D(viaColor,coord/3.88).rgb;
    vec3 road=texture2D(asphaltColor,coord/4.5).rgb;
    float zone=min(region.r,region.b);
    float green=max(0.,region.g-zone);
    float plaza=max(0.,region.r-zone);
    float sacred=max(0.,region.b-zone);
    float stripe=min(zone,region.g);
    vec3 base=mix(sand,grass,green);
    base=mix(base,stones*vec3(.96,.99,1.04),plaza);
    base=mix(base,slab*vec3(.91,.99,1.1),sacred);
    base=mix(base,road*vec3(.96,1.,1.075),zone);
    base=mix(base,vec3(.55,.55,.5),stripe*.65);
    base=mix(base,mix(sand,grass,.6),distant);
    float grain=texture2D(grassColor,coord/88.).g;
    float stain=clamp(.64+raw*.98+grain*.77+(large.r-.5)*.48+(medium.b-.5)*.31,.47,1.43);
    diffuseColor.rgb *= base*stain*mix(region.a,1.,distant);
   `).replace('#include <normal_fragment_maps>',`
    vec3 nm=mix(texture2D(soilNormal,coord/3.6).rgb,texture2D(grassNormal,coord/3.73).rgb,green);
    nm=mix(nm,texture2D(normalMap,pave).rgb,plaza);
    nm=mix(nm,texture2D(viaNormal,coord/3.88).rgb,sacred);
    nm=mix(nm,texture2D(asphaltNormal,coord/4.5).rgb,zone);
    vec2 nxy=nm.xy*2.-1.;
    normal=normalize(tbn*vec3(nxy*.97,sqrt(max(.08,1.-dot(nxy,nxy)))));
    roughnessFactor=clamp(nm.b*.79+.16-.066*pressure*plaza,.41,.98);
   `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    reflectedLight.directSpecular*=mix(.24+.27*pressure,.44,zone);
   `)
 };
 const positions=[],uv=[],indices=[];
 function coordinates(lo,hi){
   const a=[];for(let x=lo-1900;x<lo;x+=100)a.push(x);
   for(let x=lo;x<hi;x+=3)a.push(x);
   for(let x=hi;x<=hi+1900;x+=100)a.push(x);
   return a;
 }
 let xs=coordinates(-606,417),zs=coordinates(-480,327);
 for(let iz=0;iz<zs.length;iz++)for(let ix=0;ix<xs.length;ix++){
   let x=xs[ix],z=zs[iz],a=positions.length/3,b=a+xs.length;
   positions.push(x,height(x,z)-.025,z);uv.push(x,-z);
   if(ix<xs.length-1&&iz<zs.length-1)indices.push(a,b,a+1,b,b+1,a+1)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
 const terrain=new T.Mesh(geo,mat);terrain.receiveShadow=true;scene.add(terrain);
}
