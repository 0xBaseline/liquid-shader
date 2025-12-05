import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import vertexShader from './shaders/bubble.vert?raw';
import fragmentShader from './shaders/mercury.frag?raw';

interface BubbleProps {
  distortion?: number;
  speed?: number;
  iridescence?: number;
  radius?: number;
}

export function Bubble({
  distortion = 1.0,
  speed = 1.0,
  iridescence = 1.0,
  radius = 1.5
}: BubbleProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    // High-resolution sphere for smooth distortions
    return new THREE.SphereGeometry(radius, 256, 256);
  }, [radius]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDistortion: { value: distortion },
      uSpeed: { value: speed },
      uIridescence: { value: iridescence },
      // These are needed by the fragment shader but not used for bubble
      uFlowSpeed: { value: 1.0 },
    }),
    []
  );

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      materialRef.current.uniforms.uDistortion.value = distortion;
      materialRef.current.uniforms.uSpeed.value = speed;
      materialRef.current.uniforms.uIridescence.value = iridescence;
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
