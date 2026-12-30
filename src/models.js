import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// public/models доторх GLB файлууд
const MODELS = {
  bigTree: 'models/big-tree.glb',
  tree: 'models/tree.glb',
  pines: 'models/pines.glb',
  bush: 'models/bush.glb',
  grass: 'models/grass.glb',
  clouds: 'models/clouds.glb',
  moon: 'models/moon.glb',
  heart: 'models/heart.glb',
  present: 'models/present.glb',
  camera: 'models/camera.glb',
  cassette: 'models/cassette.glb',
  jar: 'models/jar.glb',
  frame: 'models/frame.glb',
};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const base = import.meta.env.BASE_URL || './';
  const names = Object.keys(MODELS);
  let done = 0;
  const out = {};
  await Promise.all(
    names.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(base + MODELS[name]);
        out[name] = gltf.scene;
      } catch (err) {
        console.warn('Модель ачаалагдсангүй:', name, err);
        out[name] = null;
      }
      done++;
      if (onProgress) onProgress(done / names.length);
    })
  );
  return out;
}
