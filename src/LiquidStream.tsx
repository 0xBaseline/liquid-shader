import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import vertexShader from './shaders/liquid.vert?raw';
import fragmentShader from './shaders/mercury.frag?raw';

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
    // Higher radial segments (128) for smoother silhouettes
    return new THREE.TubeGeometry(path, 256, thickness, 128, false);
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
