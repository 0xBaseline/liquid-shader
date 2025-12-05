import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const vertexShader = `
uniform float uTime;
uniform float uFlowSpeed;
uniform float uTurbulence;
uniform float uThickness;
uniform float uWaveAmount;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

// Simplex 3D noise
vec4 permute(vec4 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        
    float n_ = 1.0/7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

void main() {
    vec3 pos = position;
    
    // Flow time offset based on x position (left to right)
    float flowTime = uTime * uFlowSpeed;
    float flowOffset = pos.x * 2.0 - flowTime;
    vFlowPosition = flowOffset;
    
    // Main wave motion along the stream path
    float wave1 = sin(pos.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    float wave2 = sin(pos.x * 7.0 - flowTime * 3.0) * uWaveAmount * 0.15;
    float wave3 = cos(pos.x * 3.0 - flowTime * 1.5) * uWaveAmount * 0.2;
    
    // Apply waves to y and z
    pos.y += wave1 + wave2;
    pos.z += wave3;
    
    // Turbulent noise displacement
    vec3 noisePos = vec3(pos.x * 2.0 - flowTime, pos.y * 3.0, pos.z * 3.0);
    float n1 = snoise(noisePos);
    float n2 = snoise(noisePos * 2.0 + 100.0) * 0.5;
    float n3 = snoise(noisePos * 4.0 + 200.0) * 0.25;
    
    float noise = (n1 + n2 + n3) * uTurbulence;
    vDisplacement = noise;
    
    // Radial displacement (makes the tube bulge and contract)
    vec2 radial = normalize(pos.yz);
    float radialNoise = snoise(vec3(pos.x * 3.0 - flowTime * 2.0, pos.y, pos.z)) * uTurbulence;
    
    pos.y += radial.x * radialNoise * 0.5;
    pos.z += radial.y * radialNoise * 0.5;
    
    // Thickness variation along stream
    float thicknessVar = 1.0 + sin(pos.x * 5.0 - flowTime * 2.0) * 0.2;
    pos.y *= thicknessVar;
    pos.z *= thicknessVar;
    
    // Calculate perturbed normal
    float eps = 0.01;
    vec3 tangent = normalize(vec3(1.0, 0.0, 0.0));
    vec3 bitangent = normalize(cross(normal, tangent));
    if (length(bitangent) < 0.1) {
        bitangent = normalize(cross(normal, vec3(0.0, 1.0, 0.0)));
    }
    tangent = normalize(cross(bitangent, normal));
    
    vec3 p1 = position + tangent * eps;
    vec3 p2 = position + bitangent * eps;
    
    // Apply same deformation to neighbors
    float fw1 = sin(p1.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    float fw2 = sin(p2.x * 4.0 - flowTime * 2.0) * uWaveAmount * 0.3;
    p1.y += fw1;
    p2.y += fw2;
    
    float dn1 = snoise(vec3(p1.x * 2.0 - flowTime, p1.y * 3.0, p1.z * 3.0)) * uTurbulence;
    float dn2 = snoise(vec3(p2.x * 2.0 - flowTime, p2.y * 3.0, p2.z * 3.0)) * uTurbulence;
    
    vec2 r1 = normalize(p1.yz);
    vec2 r2 = normalize(p2.yz);
    p1.y += r1.x * dn1 * 0.5;
    p1.z += r1.y * dn1 * 0.5;
    p2.y += r2.x * dn2 * 0.5;
    p2.z += r2.y * dn2 * 0.5;
    
    vec3 newNormal = normalize(cross(p1 - pos, p2 - pos));
    if (dot(newNormal, normal) < 0.0) newNormal = -newNormal;
    
    vNormal = normalize(normalMatrix * newNormal);
    vPosition = pos;
    
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vViewPosition = -mvPosition.xyz;
    
    gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = `
uniform float uTime;
uniform float uFlowSpeed;
uniform float uIridescence;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vViewPosition;
varying float vFlowPosition;
varying float vDisplacement;

#define PI 3.14159265359

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 thinFilm(float cosTheta, float thickness) {
    float delta = thickness * 2.0 / max(cosTheta, 0.05);
    
    vec3 color;
    color.r = sin(delta * 9.0) * 0.5 + 0.5;
    color.g = sin(delta * 11.0) * 0.5 + 0.5;
    color.b = sin(delta * 13.0) * 0.5 + 0.5;
    
    return color * color;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    
    float NdotV = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.0);
    
    // Film thickness varies with flow position and displacement
    float thickness = 0.3 + vDisplacement * 1.0 + sin(vFlowPosition * 2.0) * 0.15;
    
    // Thin film interference - flows with the stream
    vec3 filmColor = thinFilm(NdotV, thickness);
    
    // Spectral colors that flow along the stream
    float hue = fract(vFlowPosition * 0.2 + vDisplacement * 0.3);
    vec3 spectral = hsv2rgb(vec3(hue, 0.75, 0.95));
    
    // Combine iridescent colors
    vec3 iridescent = mix(filmColor, spectral, 0.45) * uIridescence;
    
    // Chromatic refraction
    vec3 refractColor;
    refractColor.r = dot(refract(-viewDir, normal, 1.0/1.45), normal) * 0.5 + 0.5;
    refractColor.g = dot(refract(-viewDir, normal, 1.0/1.50), normal) * 0.5 + 0.5;
    refractColor.b = dot(refract(-viewDir, normal, 1.0/1.55), normal) * 0.5 + 0.5;
    
    // Dark base
    vec3 baseColor = vec3(0.02, 0.03, 0.06);
    
    // Specular highlights
    vec3 specular = vec3(0.0);
    vec3 lights[4];
    lights[0] = normalize(vec3(2.0, 4.0, 5.0));
    lights[1] = normalize(vec3(-3.0, 2.0, 3.0));
    lights[2] = normalize(vec3(0.0, -2.0, 4.0));
    lights[3] = normalize(vec3(3.0, 0.0, -2.0));
    
    for (int i = 0; i < 4; i++) {
        vec3 halfDir = normalize(lights[i] + viewDir);
        float spec = pow(max(dot(normal, halfDir), 0.0), 100.0);
        vec3 specTint = mix(vec3(1.0), iridescent, 0.3);
        specular += spec * specTint * (i == 0 ? 1.0 : 0.4);
    }
    
    // Compose final color
    vec3 color = baseColor;
    
    // Iridescence at edges
    color = mix(color, iridescent, fresnel * 0.95);
    
    // Chromatic tint
    color = mix(color, refractColor, fresnel * 0.35);
    
    // Specular
    color += specular * 0.85;
    
    // Rim glow
    vec3 rimColor = mix(vec3(0.4, 0.7, 0.9), iridescent, 0.6);
    color += rimColor * pow(fresnel, 4.0) * 0.45;
    
    // Inner color variation
    float innerVar = smoothstep(0.2, 0.5, NdotV) * (1.0 - smoothstep(0.5, 0.9, NdotV));
    color += filmColor * innerVar * 0.12;
    
    // Gamma
    color = pow(color, vec3(1.0/2.2));
    
    gl_FragColor = vec4(color, 1.0);
}
`;

interface LiquidStreamProps {
  flowSpeed: number;
  turbulence: number;
  iridescence: number;
  thickness: number;
  waveAmount: number;
}

export function LiquidStream({ flowSpeed, turbulence, iridescence, thickness, waveAmount }: LiquidStreamProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const points = [];
    const segments = 100;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = (t - 0.5) * 5; // -2.5 to 2.5
      const y = 0;
      const z = 0;
      points.push(new THREE.Vector3(x, y, z));
    }

    const path = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(path, 200, thickness, 64, false);
  }, [thickness]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlowSpeed: { value: flowSpeed },
      uTurbulence: { value: turbulence },
      uIridescence: { value: iridescence },
      uThickness: { value: thickness },
      uWaveAmount: { value: waveAmount },
    }),
    []
  );

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      materialRef.current.uniforms.uFlowSpeed.value = flowSpeed;
      materialRef.current.uniforms.uTurbulence.value = turbulence;
      materialRef.current.uniforms.uIridescence.value = iridescence;
      materialRef.current.uniforms.uThickness.value = thickness;
      materialRef.current.uniforms.uWaveAmount.value = waveAmount;
    }
  });

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
