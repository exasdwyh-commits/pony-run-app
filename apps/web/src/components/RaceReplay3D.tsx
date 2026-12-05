import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Award, Camera, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import type { RaceReplayData } from '@pony-run/shared';
import {
  applySkinToPony,
  clonePonyScene,
  createContactShadowDecal,
  detectWebGLSupport,
  disposeSceneResources,
  loadGlbCached,
} from '../three/ponyModel';
import { applyWaterShaderToMesh, updateWaterUniforms } from '../three/waterShader';
import { RaceReplayPlayer } from './RaceReplayPlayer';

interface RaceReplay3DProps {
  replay: RaceReplayData | null;
  onClose: () => void;
  onGeneratePoster: (replay: RaceReplayData, snapshotDataUrl?: string) => void;
}

function interpolateProgress(keyframes: number[], ratio: number): number {
  if (keyframes.length < 2) return ratio;
  const scaled = Math.max(0, Math.min(1, ratio)) * (keyframes.length - 1);
  const idx = Math.min(keyframes.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = keyframes[idx] ?? 0;
  const b = keyframes[idx + 1] ?? 1;
  return a + (b - a) * frac;
}

/**
 * 24 秒 3D 周赛赛跑回放播放器（基于 Blender race_track.glb + 6匹独立换装 pony_base.glb）
 */
export function RaceReplay3D({ replay, onClose, onGeneratePoster }: RaceReplay3DProps) {
  const [webglSupported] = useState(() => detectWebGLSupport());
  const [loadFailed, setLoadFailed] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [cameraFollowSelf, setCameraFollowSelf] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ elapsedSec: 0, playing: true, speed: 1, followSelf: true });
  stateRef.current = { elapsedSec, playing, speed, followSelf: cameraFollowSelf };

  const captureFnRef = useRef<(() => string | undefined) | null>(null);

  useEffect(() => {
    if (!replay) return;
    setElapsedSec(0);
    setPlaying(true);
  }, [replay]);

  useEffect(() => {
    if (!replay || !webglSupported) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    const width = 374;
    const height = 250;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FAF0DE');
    scene.fog = new THREE.FogExp2('#FAF0DE', 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(-2.5, 3.2, 5.2);

    scene.add(new THREE.HemisphereLight('#CCE5FA', '#8D7356', 1.1));
    const sun = new THREE.DirectionalLight('#FFE5BE', 2.6);
    sun.position.set(14, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.near = 1;
    sc.far = 42;
    sc.left = -18;
    sc.right = 18;
    sc.top = 12;
    sc.bottom = -12;
    scene.add(sun);

    let waterMat: THREE.ShaderMaterial | null = null;
    interface RacerRig {
      group: THREE.Group;
      mixer: THREE.AnimationMixer;
      trot: THREE.AnimationAction | null;
      celebrate: THREE.AnimationAction | null;
      celebrated: boolean;
      laneZ: number;
      keyframes: number[];
      finishTimeSec: number;
      isSelf: boolean;
    }
    const racers: RacerRig[] = [];

    captureFnRef.current = () => {
      try {
        renderer.render(scene, camera);
        return canvas.toDataURL('image/png');
      } catch {
        return undefined;
      }
    };

    Promise.all([
      loadGlbCached('/assets/models/race_track.glb'),
      loadGlbCached('/assets/models/pony_base.glb'),
    ])
      .then(([trackGltf, ponyGltf]) => {
        if (disposed) return;

        const trackRoot = trackGltf.scene.clone(true);
        trackRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            if (mesh.name === 'Mesh_TrackStream') {
              waterMat = applyWaterShaderToMesh(mesh, {
                shallowColor: '#86CBC6',
                deepColor: '#2B6E82',
              });
            } else {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          }
        });
        scene.add(trackRoot);

        replay.participants.forEach((p, idx) => {
          const holder = new THREE.Group();
          const laneZ = -1.62 + idx * 0.65;
          holder.position.set(0, 0, laneZ);

          const pony = clonePonyScene(ponyGltf.scene);
          pony.scale.setScalar(0.62);
          applySkinToPony(pony, p.skin);
          holder.add(pony);
          holder.add(createContactShadowDecal(0.46, 0.36, 0.005));
          scene.add(holder);

          const mixer = new THREE.AnimationMixer(pony);
          const trotClip = THREE.AnimationClip.findByName(ponyGltf.animations, 'Trot');
          const celClip = THREE.AnimationClip.findByName(ponyGltf.animations, 'Celebrate');
          const trot = trotClip ? mixer.clipAction(trotClip) : null;
          const celebrate = celClip ? mixer.clipAction(celClip) : null;
          trot?.play();

          racers.push({
            group: holder,
            mixer,
            trot,
            celebrate,
            celebrated: false,
            laneZ,
            keyframes: p.keyframes,
            finishTimeSec: p.finishTimeSec,
            isSelf: p.isSelf,
          });
        });
      })
      .catch((err) => {
        console.error('RaceReplay3D load failed:', err);
        if (!disposed) setLoadFailed(true);
      });

    const timer = new THREE.Timer();
    timer.connect(document);
    let waterClock = 0;
    let lastUiSyncSec = -1;

    renderer.setAnimationLoop(() => {
      timer.update();
      const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
      waterClock += dt;

      if (waterMat) {
        updateWaterUniforms(waterMat, { time: waterClock });
      }

      if (stateRef.current.playing) {
        const nextSec = Math.min(
          replay.duration_sec,
          stateRef.current.elapsedSec + dt * stateRef.current.speed,
        );
        stateRef.current.elapsedSec = nextSec;
        const finishedNow = nextSec >= replay.duration_sec;
        if (finishedNow || nextSec - lastUiSyncSec >= 0.1) {
          lastUiSyncSec = nextSec;
          setElapsedSec(nextSec);
        }
        if (finishedNow) {
          stateRef.current.playing = false;
          setPlaying(false);
        }
      }

      const curSec = stateRef.current.elapsedSec;
      let focusX = 12;
      let focusZ = 0;

      for (const r of racers) {
        const pRatio = Math.min(1, curSec / r.finishTimeSec);
        const prog = interpolateProgress(r.keyframes, pRatio);
        const worldX = prog * 24.0;
        r.group.position.x = worldX;
        r.mixer.update(dt * stateRef.current.speed);

        if (curSec >= r.finishTimeSec && !r.celebrated) {
          r.celebrated = true;
          if (r.celebrate && r.trot) {
            r.celebrate.reset().play();
            r.trot.crossFadeTo(r.celebrate, 0.2, false);
          }
        } else if (curSec < r.finishTimeSec && r.celebrated) {
          r.celebrated = false;
          if (r.trot && r.celebrate) {
            r.trot.reset().play();
            r.celebrate.crossFadeTo(r.trot, 0.15, false);
          }
        }

        if (r.isSelf) {
          focusX = worldX;
          focusZ = r.laneZ;
        }
      }

      if (stateRef.current.followSelf) {
        camera.position.lerp(new THREE.Vector3(focusX - 3.6, 2.55, focusZ + 4.4), 0.08);
        camera.lookAt(focusX + 1.4, 0.48, focusZ * 0.4);
      } else {
        camera.position.lerp(new THREE.Vector3(12.0, 9.2, 13.5), 0.08);
        camera.lookAt(12.0, 0.3, 0.0);
      }

      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      captureFnRef.current = null;
      renderer.setAnimationLoop(null);
      timer.dispose();
      disposeSceneResources(scene);
      envTarget.dispose();
      renderer.dispose();
    };
  }, [replay, webglSupported]);

  if (!replay) return null;

  if (!webglSupported || loadFailed) {
    return (
      <RaceReplayPlayer
        replay={replay}
        onClose={onClose}
        onGeneratePoster={(rep) => onGeneratePoster(rep)}
      />
    );
  }

  const finished = elapsedSec >= replay.duration_sec;
  const stageLabel =
    elapsedSec < 6
      ? '晨光拱门起跑'
      : elapsedSec < 12
        ? '溪水木桥中段'
        : elapsedSec < 18
          ? '林荫加速冲刺'
          : '鲜花终点拱门冲线！';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="周赛可爱赛跑回放">
      <div className="modal-sheet">
        <div className="section-head">
          <div>
            <h3 className="section-title">{replay.week_id} 3D 周赛冲线回放</h3>
            <div className="muted-text" style={{ fontSize: 12 }}>
              {stageLabel} ·{' '}
              <span className="tabular-nums">
                {elapsedSec.toFixed(1)}s / {replay.duration_sec}s
              </span>
            </div>
          </div>
          <button type="button" className="btn-secondary" style={{ padding: 6 }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid var(--border-warm)',
            marginBottom: 10,
            background: '#FAF0DE',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: 250, display: 'block' }}
            aria-label="3D 6赛道赛跑动画"
          />
        </div>

        {/* 6位参赛小马实时进度小条 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5, marginBottom: 10 }}>
          {replay.participants.map((p) => {
            const done = elapsedSec >= p.finishTimeSec;
            return (
              <div
                key={p.uid_hash}
                className="tinted-surface"
                style={{
                  padding: '5px 7px',
                  fontSize: 11,
                  border: p.isSelf ? '1.5px solid var(--brand-terracotta)' : undefined,
                }}
              >
                <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.flag_code} {p.nickname}
                </div>
                <div style={{ color: done ? 'var(--brand-terracotta)' : 'var(--ink-secondary)', fontWeight: 600 }}>
                  {done ? `第 ${p.finishRank} 名 🏁` : `${(p.weeklySteps / 1000).toFixed(1)}k 步`}
                </div>
              </div>
            );
          })}
        </div>

        {/* 播放与机位控制 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              if (finished) {
                setElapsedSec(0);
                setPlaying(true);
              } else {
                setPlaying((p) => !p);
              }
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {finished ? '重播' : playing ? '暂停' : '继续'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          >
            {speed}x 速度
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setCameraFollowSelf((f) => !f)}
          >
            <Camera size={14} />
            {cameraFollowSelf ? '跟拍视角' : '全场鸟瞰'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setElapsedSec(0);
              setPlaying(true);
            }}
          >
            <RotateCcw size={14} />
          </button>
        </div>

        <div className="tinted-surface" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Award size={16} color="#E06D44" />
              个人第 {replay.self_rank} 名 · 贡献{' '}
              <span className="tabular-nums">{replay.team_contribution_steps.toLocaleString('en-US')}</span> 步
            </span>
            <span className="pill-badge sage">
              <Sparkles size={12} /> +{replay.earned_points} 积分
            </span>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              const snap = captureFnRef.current?.();
              onGeneratePoster(replay, snap);
            }}
          >
            截取 3D 赛场瞬间并生成周赛海报
          </button>
        </div>
      </div>
    </div>
  );
}
