import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { EquippedSkin } from '@pony-run/shared';
import { resolveAtmosphere } from '../three/atmosphere';
import {
  applySkinToPony,
  clonePonyScene,
  createContactShadowDecal,
  detectWebGLSupport,
  disposeSceneResources,
  loadGlbCached,
} from '../three/ponyModel';
import { applyWaterShaderToMesh, updateWaterUniforms } from '../three/waterShader';
import { PonyCanvas } from './PonyCanvas';

export type PonyActionMode = 'Idle' | 'Trot' | 'Celebrate';

interface PonyStage3DProps {
  skin: EquippedSkin;
  actionMode: PonyActionMode;
  height?: number;
  onTapPony?: () => void;
}

declare global {
  interface Window {
    __PONY_3D__?: {
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      mixer: THREE.AnimationMixer | null;
      activeAction: string;
    };
  }
}

export function PonyStage3D({
  skin,
  actionMode,
  height = 252,
  onTapPony,
}: PonyStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglSupported] = useState(() => detectWebGLSupport());
  const [loadFailed, setLoadFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const skinRef = useRef(skin);
  skinRef.current = skin;
  const actionRef = useRef<PonyActionMode>(actionMode);
  actionRef.current = actionMode;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    ponyRoot: THREE.Object3D | null;
    mixer: THREE.AnimationMixer | null;
    actions: Record<string, THREE.AnimationAction>;
    currentActionName: string;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    lanternLight: THREE.PointLight;
    waterMat: THREE.ShaderMaterial | null;
  } | null>(null);

  useEffect(() => {
    if (!webglSupported) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let disposed = false;
    const width = Math.max(280, container.clientWidth || 372);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    const scene = new THREE.Scene();
    const initAtm = resolveAtmosphere(skinRef.current.background);
    scene.background = new THREE.Color(initAtm.skyHex);
    scene.fog = new THREE.FogExp2(initAtm.fogHex, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.58;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(2.45, 1.72, 2.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.target.set(0.05, 0.45, 0.0);
    controls.minDistance = 1.95;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.update();

    // 冷暖双色温照明：天光冷调补光 + 暖阳投影主光 + 马棚暖橙点光源
    const hemiLight = new THREE.HemisphereLight(
      initAtm.hemiSkyHex,
      initAtm.hemiGroundHex,
      initAtm.hemiIntensity,
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initAtm.sunColorHex, initAtm.sunIntensity);
    sunLight.position.set(3.8, 5.2, 3.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.bias = -0.0008;
    sunLight.shadow.normalBias = 0.025;
    const sc = sunLight.shadow.camera;
    sc.near = 1.0;
    sc.far = 16.0;
    sc.left = -3.2;
    sc.right = 3.2;
    sc.top = 3.2;
    sc.bottom = -3.2;
    scene.add(sunLight);

    // 马棚悬挂提灯位置（Blender (-1.12? -> (0.98, 0.56, -0.68) in Y-up）
    const lanternLight = new THREE.PointLight('#FFA63B', initAtm.lanternIntensity, 4.2, 1.6);
    lanternLight.position.set(0.96, 0.58, -0.62);
    scene.add(lanternLight);

    sceneRefs.current = {
      scene,
      ponyRoot: null,
      mixer: null,
      actions: {},
      currentActionName: 'Idle',
      sunLight,
      hemiLight,
      lanternLight,
      waterMat: null,
    };

    window.__PONY_3D__ = {
      renderer,
      scene,
      mixer: null,
      activeAction: 'Idle',
    };

    const timer = new THREE.Timer();
    timer.connect(document);

    // 并行加载 3D 微缩牧场与统一小马 IP
    Promise.all([
      loadGlbCached('/assets/models/ranch_diorama.glb'),
      loadGlbCached('/assets/models/pony_base.glb'),
    ])
      .then(([ranchGltf, ponyGltf]) => {
        if (disposed) return;

        const ranchRoot = ranchGltf.scene.clone(true);
        ranchRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            if (mesh.name === 'Mesh_StreamWater') {
              const wMat = applyWaterShaderToMesh(mesh, {
                shallowColor: initAtm.waterShallowHex,
                deepColor: initAtm.waterDeepHex,
              });
              if (sceneRefs.current) sceneRefs.current.waterMat = wMat;
            } else {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          }
        });
        scene.add(ranchRoot);

        // 地面接触阴影贴花（小马站台 & 干草箱）
        scene.add(createContactShadowDecal(0.76, 0.56, 0.005));

        const ponyRoot = clonePonyScene(ponyGltf.scene);
        // 让小马在站台上以朝向镜头右前方 3/4 的可爱角度站立
        ponyRoot.rotation.y = -Math.PI * 0.22;
        applySkinToPony(ponyRoot, skinRef.current);
        scene.add(ponyRoot);

        const mixer = new THREE.AnimationMixer(ponyRoot);
        const actions: Record<string, THREE.AnimationAction> = {};
        for (const clip of ponyGltf.animations) {
          actions[clip.name] = mixer.clipAction(clip);
        }

        const startName = actionRef.current in actions ? actionRef.current : 'Idle';
        actions[startName]?.play();

        if (sceneRefs.current) {
          sceneRefs.current.ponyRoot = ponyRoot;
          sceneRefs.current.mixer = mixer;
          sceneRefs.current.actions = actions;
          sceneRefs.current.currentActionName = startName;
        }
        if (window.__PONY_3D__) {
          window.__PONY_3D__.mixer = mixer;
          window.__PONY_3D__.activeAction = startName;
        }
        setReady(true);
      })
      .catch((err) => {
        console.error('Failed to load 3D stage:', err);
        if (!disposed) setLoadFailed(true);
      });

    let elapsedWater = 0;
    renderer.setAnimationLoop(() => {
      timer.update();
      const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
      elapsedWater += dt;

      if (sceneRefs.current?.mixer) {
        sceneRefs.current.mixer.update(dt);
      }
      if (sceneRefs.current?.waterMat) {
        updateWaterUniforms(sceneRefs.current.waterMat, { time: elapsedWater });
      }

      controls.update();
      renderer.render(scene, camera);
    });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth || 372);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height, false);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      renderer.setAnimationLoop(null);
      timer.dispose();
      controls.dispose();
      disposeSceneResources(scene);
      envTarget.dispose();
      renderer.dispose();
      if (window.__PONY_3D__?.renderer === renderer) {
        delete window.__PONY_3D__;
      }
    };
  }, [webglSupported, height]);

  // 响应换装与背景气氛实时切换
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (refs.ponyRoot) {
      applySkinToPony(refs.ponyRoot, skin);
    }
    const atm = resolveAtmosphere(skin.background);
    refs.scene.background = new THREE.Color(atm.skyHex);
    refs.scene.fog = new THREE.FogExp2(atm.fogHex, 0.045);
    refs.sunLight.color.set(atm.sunColorHex);
    refs.sunLight.intensity = atm.sunIntensity;
    refs.hemiLight.color.set(atm.hemiSkyHex);
    refs.hemiLight.groundColor.set(atm.hemiGroundHex);
    refs.hemiLight.intensity = atm.hemiIntensity;
    refs.lanternLight.intensity = atm.lanternIntensity;
    if (refs.waterMat) {
      updateWaterUniforms(refs.waterMat, {
        shallowHex: atm.waterShallowHex,
        deepHex: atm.waterDeepHex,
      });
    }
  }, [skin]);

  // 响应动画状态交叉过渡（Idle / Trot / Celebrate）
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !refs.mixer) return;
    const nextName = actionMode in refs.actions ? actionMode : 'Idle';
    if (nextName === refs.currentActionName) return;

    const prevAction = refs.actions[refs.currentActionName];
    const nextAction = refs.actions[nextName];
    if (nextAction) {
      nextAction.reset().play();
      if (prevAction) {
        prevAction.crossFadeTo(nextAction, 0.25, false);
      }
      refs.currentActionName = nextName;
      if (window.__PONY_3D__) {
        window.__PONY_3D__.activeAction = nextName;
      }
    }
  }, [actionMode]);

  if (!webglSupported || loadFailed) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <PonyCanvas skin={skin} size={280} trotting={actionMode !== 'Idle'} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height,
        borderRadius: 20,
        overflow: 'hidden',
        position: 'relative',
        background: 'var(--surface-tinted)',
        border: '1px solid var(--border-warm)',
      }}
    >
      <canvas
        ref={canvasRef}
        onClick={onTapPony}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'grab',
          touchAction: 'none',
        }}
        aria-label="3D 小马微缩牧场舞台"
      />
      {!ready && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            fontSize: 12.5,
            fontWeight: 600,
            color: 'var(--ink-secondary)',
            background: 'rgba(250, 246, 238, 0.72)',
          }}
        >
          正在加载 3D 微缩牧场...
        </div>
      )}
      <div
        style={{
          position: 'absolute',
          left: 10,
          bottom: 8,
          padding: '3px 9px',
          borderRadius: 999,
          fontSize: 11,
          fontWeight: 600,
          background: 'rgba(45, 38, 32, 0.56)',
          color: '#FFFDF8',
          pointerEvents: 'none',
        }}
      >
        3D 牧场 · 拖动旋转 · 轻点小马互动
      </div>
    </div>
  );
}
