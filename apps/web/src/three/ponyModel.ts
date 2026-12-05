import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { resolveEquippedPalette, type EquippedSkin } from '@pony-run/shared';

const loader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();

export function loadGlbCached(url: string): Promise<GLTF> {
  let pending = gltfCache.get(url);
  if (!pending) {
    pending = loader.loadAsync(url).catch((err) => {
      gltfCache.delete(url);
      throw err;
    });
    gltfCache.set(url, pending);
  }
  return pending;
}

/**
 * 克隆小马层级并深度克隆每个 Mesh 材质，防止多匹小马同台赛跑时换装串色。
 */
export function clonePonyScene(sourceScene: THREE.Object3D): THREE.Object3D {
  const cloned = sourceScene.clone(true);
  cloned.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    }
  });
  return cloned;
}

/**
 * 根据 5 槽位纯外观配置动态调整 3D 小马色板及 10 款 3D 配饰显隐。
 */
export function applySkinToPony(root: THREE.Object3D, skin: EquippedSkin): { visibleAccessories: string[] } {
  const palette = resolveEquippedPalette(skin);
  const targetAccName = `Acc_${skin.accessory}`;
  const visibleAccessories: string[] = [];

  const colorMap: Record<string, string> = {
    Mat_Coat: palette.coat,
    Mat_CoatShade: palette.coatShade,
    Mat_Mane: palette.mane,
    Mat_ManeHighlight: palette.maneHighlight,
    Mat_Saddle: palette.saddle,
    Mat_SaddleTrim: palette.saddleTrim,
    Mat_Accessory: palette.accessory,
  };

  root.traverse((node) => {
    if (node.name.startsWith('Acc_')) {
      const show = node.name === targetAccName;
      node.visible = show;
      if (show) visibleAccessories.push(node.name);
      return;
    }

    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat || !(mat instanceof THREE.MeshStandardMaterial)) continue;
        const matchedEntry = Object.entries(colorMap).find(([key]) => mat.name.startsWith(key));
        if (matchedEntry) {
          mat.color.set(matchedEntry[1]);
        }
      }
    }
  });

  return { visibleAccessories };
}

let sharedShadowTex: THREE.CanvasTexture | null = null;

function getSoftShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(38, 28, 22, 0.42)');
    grad.addColorStop(0.55, 'rgba(38, 28, 22, 0.18)');
    grad.addColorStop(1, 'rgba(38, 28, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedShadowTex = tex;
  return tex;
}

/**
 * 程序化接地接触阴影贴花，消除 3D 模型悬空塑料感。
 */
export function createContactShadowDecal(width = 0.72, depth = 0.56, yOffset = 0.005): THREE.Mesh {
  const geom = new THREE.PlaneGeometry(width, depth);
  geom.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const decal = new THREE.Mesh(geom, mat);
  decal.position.y = yOffset;
  decal.name = 'ContactShadowDecal';
  decal.userData.ownedGeometry = true;
  return decal;
}

export function disposeSceneResources(root: THREE.Object3D): void {
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      // 仅销毁当前实例自建的几何体（切勿销毁 gltfCache 中跨 Tab 复用的共享 GLB geometry）
      if (mesh.userData.ownedGeometry) {
        mesh.geometry?.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.dispose();
      }
    }
  });
}

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}
