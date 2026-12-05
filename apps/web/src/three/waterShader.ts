import * as THREE from 'three';

export interface WaterShaderOptions {
  shallowColor?: string;
  deepColor?: string;
  specColor?: string;
  opacity?: number;
}

const WATER_VERTEX_SHADER = /* glsl */ `
  attribute float aDepth;
  attribute float aBridgeShade;
  attribute float aEdgeFade;

  uniform float uTime;

  varying float vDepth;
  varying float vBridgeShade;
  varying float vEdgeFade;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vDepth = aDepth;
    vBridgeShade = aBridgeShade;
    vEdgeFade = aEdgeFade;

    vec3 pos = position;
    float ripple = sin(pos.x * 5.2 + uTime * 1.6) * cos(pos.z * 4.4 - uTime * 1.2) * 0.008 * aDepth;
    pos.y += ripple;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;

    // 结合轻微水波法线扰动，增强高光立体感
    vec3 perturbed = normalize(normal + vec3(
      cos(pos.x * 5.2 + uTime * 1.6) * 0.05,
      0.0,
      sin(pos.z * 4.4 - uTime * 1.2) * 0.05
    ));
    vNormalWorld = normalize(mat3(modelMatrix) * perturbed);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSpecColor;
  uniform float uOpacity;
  uniform float uTime;

  varying float vDepth;
  varying float vBridgeShade;
  varying float vEdgeFade;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Beer-Lambert 真实水深吸收 + 桥拱暗部遮蔽 + 浅滩透石羽化
    float depthNorm = clamp(1.0 - exp(-vDepth * 2.55), 0.0, 1.0);
    vec3 col = mix(uShallowColor, uDeepColor, depthNorm * 0.88);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    col = mix(col, uSpecColor * 0.72, fresnel * 0.24 * vBridgeShade);
    col *= mix(0.28, 1.0, vBridgeShade);

    // 浅滩轻柔高光波纹丝带
    float shimmer = smoothstep(0.72, 0.98, sin(vWorldPos.x * 7.0 - uTime * 1.9 + vWorldPos.z * 5.0));
    col += uSpecColor * shimmer * 0.09 * vBridgeShade;

    float shallowAlpha = smoothstep(0.0, 0.18, vDepth);
    float alpha = mix(0.36, uOpacity, shallowAlpha) * vEdgeFade;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createWaterShaderMaterial(options: WaterShaderOptions = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uShallowColor: { value: new THREE.Color(options.shallowColor ?? '#86C9C3') },
      uDeepColor: { value: new THREE.Color(options.deepColor ?? '#2E6F7E') },
      uSpecColor: { value: new THREE.Color(options.specColor ?? '#FFF7E8') },
      uOpacity: { value: options.opacity ?? 0.88 },
      uTime: { value: 0 },
    },
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function updateWaterUniforms(
  mat: THREE.ShaderMaterial,
  patch: { time?: number; shallowHex?: string; deepHex?: string },
): void {
  const uTime = mat.uniforms.uTime;
  if (patch.time !== undefined && uTime) {
    uTime.value = patch.time;
  }
  const uShallow = mat.uniforms.uShallowColor;
  if (patch.shallowHex && uShallow?.value instanceof THREE.Color) {
    uShallow.value.set(patch.shallowHex);
  }
  const uDeep = mat.uniforms.uDeepColor;
  if (patch.deepHex && uDeep?.value instanceof THREE.Color) {
    uDeep.value.set(patch.deepHex);
  }
}

/**
 * 将 Blender 烘焙的 COLOR_0 顶点属性 (R=水深, G=桥拱遮蔽, B=边缘羽化)
 * 解包为强类型自定义属性并挂载 Beer-Lambert ShaderMaterial。
 */
export function applyWaterShaderToMesh(
  mesh: THREE.Mesh,
  options: WaterShaderOptions = {},
): THREE.ShaderMaterial {
  const geom = mesh.geometry.clone();
  mesh.geometry = geom;
  mesh.userData.ownedGeometry = true;
  const posAttr = geom.getAttribute('position');
  const count = posAttr ? posAttr.count : 0;
  const colorAttr = geom.getAttribute('color');

  const depthArr = new Float32Array(count);
  const shadeArr = new Float32Array(count);
  const fadeArr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    if (colorAttr) {
      depthArr[i] = colorAttr.getX(i);
      shadeArr[i] = colorAttr.getY(i);
      fadeArr[i] = colorAttr.getZ(i);
    } else {
      depthArr[i] = 0.65;
      shadeArr[i] = 1.0;
      fadeArr[i] = 1.0;
    }
  }

  geom.setAttribute('aDepth', new THREE.BufferAttribute(depthArr, 1));
  geom.setAttribute('aBridgeShade', new THREE.BufferAttribute(shadeArr, 1));
  geom.setAttribute('aEdgeFade', new THREE.BufferAttribute(fadeArr, 1));

  const mat = createWaterShaderMaterial(options);
  mesh.material = mat;
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  return mat;
}
