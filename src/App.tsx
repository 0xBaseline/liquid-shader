import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, SMAA } from '@react-three/postprocessing';
import { LiquidStream } from './LiquidStream';
import './App.css';

function App() {
  const [flowSpeed, setFlowSpeed] = useState(1.0);
  const [turbulence, setTurbulence] = useState(0.15);
  const [iridescence, setIridescence] = useState(1.3);
  const [thickness, setThickness] = useState(0.25);
  const [waveAmount, setWaveAmount] = useState(0.4);

  return (
    <div className="app-container">
      <div id="controls">
        <h3>Liquid Stream Controls</h3>
        <div className="control-group">
          <label>Flow Speed</label>
          <input
            type="range"
            min="0.1"
            max="3"
            step="0.1"
            value={flowSpeed}
            onChange={(e) => setFlowSpeed(parseFloat(e.target.value))}
          />
        </div>
        <div className="control-group">
          <label>Turbulence</label>
          <input
            type="range"
            min="0"
            max="0.5"
            step="0.01"
            value={turbulence}
            onChange={(e) => setTurbulence(parseFloat(e.target.value))}
          />
        </div>
        <div className="control-group">
          <label>Iridescence</label>
          <input
            type="range"
            min="0"
            max="2"
            step="0.1"
            value={iridescence}
            onChange={(e) => setIridescence(parseFloat(e.target.value))}
          />
        </div>
        <div className="control-group">
          <label>Stream Thickness</label>
          <input
            type="range"
            min="0.1"
            max="0.5"
            step="0.01"
            value={thickness}
            onChange={(e) => setThickness(parseFloat(e.target.value))}
          />
        </div>
        <div className="control-group">
          <label>Wave Amount</label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={waveAmount}
            onChange={(e) => setWaveAmount(parseFloat(e.target.value))}
          />
        </div>
      </div>
      <div id="info">drag to rotate view • scroll to zoom</div>

      <Canvas
        camera={{ position: [0, 0.5, 3], fov: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#2a2a2a']} />
        <LiquidStream
          flowSpeed={flowSpeed}
          turbulence={turbulence}
          iridescence={iridescence}
          thickness={thickness}
          waveAmount={waveAmount}
        />
        <OrbitControls enableDamping />
        <EffectComposer multisampling={8}>
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
}

export default App;
