import {gallery} from '../unpack.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The painting keeps PCFSoft. Gallery receivers use Three's radius-aware PCF
// kernel so a broad fixture does not leave a razor-edged canvas shadow.
const galleryShadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  '#if defined( SHADOWMAP_TYPE_PCF )',
  '#if defined( SHADOWMAP_TYPE_PCF ) || defined( GALLERY_CONTACT_FILTER )'
);
const gallerySoftShadowChunk = galleryShadowChunk.replace(
  'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;',
  'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;\nshadowRadius = max( shadowRadius, shadowMapSize.x * 0.004 );'
);
function softenGalleryShadows(material) {
  if (material.userData.gallerySoftContact) return;
  material.userData.gallerySoftContact = true;
  material.defines = { ...material.defines, GALLERY_CONTACT_FILTER: 1 };
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = function(shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', gallerySoftShadowChunk);
  };
  material.customProgramCacheKey = () => 'blender-gallery-contact-pcf-v1';
  material.needsUpdate = true;
}

async function limitMobileTextures(textures, maxSize) {
  const byImage = new Map();
  for (const texture of textures) {
    const image = texture.image;
    if (!image || Math.max(image.width, image.height) <= maxSize) continue;
    if (!byImage.has(image)) byImage.set(image, []);
    byImage.get(image).push(texture);
  }
  await Promise.all([...byImage].map(async ([image, linkedTextures]) => {
    const scale = maxSize / Math.max(image.width, image.height);
    const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
    let resized;
    if (typeof createImageBitmap === 'function') {
      resized = await createImageBitmap(image, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    } else {
      resized = document.createElement('canvas');
      resized.width = width; resized.height = height;
      const context = resized.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, width, height);
    }
    for (const texture of linkedTextures) {
      texture.image = resized;
      texture.needsUpdate = true;
    }
    // All material references to this shared bitmap now use the resized source.
    if (typeof image.close === 'function') image.close();
  }));
  return byImage.size;
}

// The room, fixture, UVs, materials and light poses come from the Blender export.
// This adapter only supplies renderer settings that glTF does not represent.
export function makeGallery(scene, onReady) {
  const group = new THREE.Group();
  group.name = 'Teal plaster gallery';
  scene.add(group);
  const loader = new GLTFLoader();
  const ready = gallery(loader,new URL('./assets/gallery-v3/gallery.gltf?v=gallery-v3-final', import.meta.url).href).then(async gltf => {
    const room = gltf.scene;
    let meshCount = 0, vertices = 0, lightCount = 0;
    const textures = new Set();
    room.traverse(object => {
      if (object.isMesh) {
        meshCount++;
        vertices += object.geometry.attributes.position?.count || 0;
        object.castShadow = object.userData.webCastShadow ?? !['plaster', 'wood'].includes(object.userData.materialRole);
        object.receiveShadow = object.userData.webReceiveShadow !== false;
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (object.receiveShadow) softenGalleryShadows(material);
          if (Number.isFinite(material.userData.webEnvMapIntensity)) material.envMapIntensity = material.userData.webEnvMapIntensity;
          for (const value of Object.values(material)) {
            if (value?.isTexture) { value.anisotropy = 8; textures.add(value); }
          }
        }
      }
      if (object.isLight) {
        lightCount++;
        object.layers.enable(1);
        if (Number.isFinite(object.userData.webIntensity)) object.intensity = object.userData.webIntensity;
        object.castShadow = object.userData.webCastShadow === true;
        if (object.shadow && object.castShadow) {
          const size = object.userData.webShadowMapSize || 2048;
          object.shadow.mapSize.set(size, size);
          object.shadow.radius = 4;
          object.shadow.bias = object.userData.webShadowBias ?? -0.00002;
          object.shadow.normalBias = object.userData.webNormalBias ?? 0.0001;
          object.shadow.camera.near = object.userData.webShadowNear ?? 0.02;
          if (Number.isFinite(object.userData.webShadowFar)) object.shadow.camera.far = object.userData.webShadowFar;
          object.shadow.camera.updateProjectionMatrix();
        }
      }
    });
    const mobileTexturesResized = matchMedia('(max-width:760px)').matches ? await limitMobileTextures(textures, 2048) : 0;
    group.add(room);
    group.userData.galleryMaterialVersion = 'blender-gallery-v3';
    group.userData.blenderSource = new URL('./assets/gallery-v3/gallery.gltf?v=gallery-v3-final', import.meta.url).href;
    group.userData.importStatistics = { meshCount, vertices, lightCount, mobileTexturesResized };
    if (onReady) onReady(group);
    return group;
  });
  group.userData.texturesReady = ready;
  group.userData.texturesReadyPromise = ready;
  return group;
}

export function makeSoftboxEnvironment(renderer){
  const studio=new THREE.Scene();studio.background=new THREE.Color(0x7b8584);
  function panel(w,h,position,power,color=0xfff5e7){const material=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side:THREE.DoubleSide});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);mesh.position.set(...position);mesh.lookAt(0,0,0);studio.add(mesh);}
  panel(3.2,2.2,[-2.1,2.2,3.2],4);panel(2,2.7,[3.2,.6,2],1.4,0xf2f7ff);panel(1.4,3.5,[.2,3.4,-1.5],2.2);
  const pmrem=new THREE.PMREMGenerator(renderer);const target=pmrem.fromScene(studio,.04,.1,15);pmrem.dispose();
  studio.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});return target.texture;
}








