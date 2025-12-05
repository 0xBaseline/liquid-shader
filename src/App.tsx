import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, SMAA } from '@react-three/postprocessing';
import { Bubble } from './Bubble';
import { LiquidStream } from './LiquidStream';
import './App.css';

type ShaderMode = 'bubble' | 'stream';

function App() {
  const [mode, setMode] = useState<ShaderMode>('bubble');

  // Bubble controls
  const [distortion, setDistortion] = useState(1.0);
  const [speed, setSpeed] = useState(0.5);

  // Stream controls
  const [flowSpeed, setFlowSpeed] = useState(1.0);
  const [turbulence, setTurbulence] = useState(0.15);
  const [thickness, setThickness] = useState(0.25);
  const [waveAmount, setWaveAmount] = useState(0.4);

  // Shared
  const [iridescence, setIridescence] = useState(1.3);

  return (
    <div className="app-container">
      <div id="controls">
        <div className="tabs">
          <button
            className={`tab ${mode === 'bubble' ? 'active' : ''}`}
            onClick={() => setMode('bubble')}
          >
            Bubble
          </button>
          <button
            className={`tab ${mode === 'stream' ? 'active' : ''}`}
            onClick={() => setMode('stream')}
          >
            Stream
          </button>
        </div>

        {mode === 'bubble' ? (
          <>
            <div className="control-group">
              <label>Distortion</label>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={distortion}
                onChange={(e) => setDistortion(parseFloat(e.target.value))}
              />
            </div>
            <div className="control-group">
              <label>Speed</label>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
              />
            </div>
          </>
        ) : (
          <>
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
              <label>Thickness</label>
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
          </>
        )}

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
      </div>
      <div id="info">drag to rotate view • scroll to zoom</div>

      <Canvas
        camera={{ position: [0, 0, 4], fov: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#2a2a2a']} />
        {mode === 'bubble' ? (
          <Bubble
            distortion={distortion}
            speed={speed}
            iridescence={iridescence}
          />
        ) : (
          <LiquidStream
            flowSpeed={flowSpeed}
            turbulence={turbulence}
            iridescence={iridescence}
            thickness={thickness}
            waveAmount={waveAmount}
          />
        )}
        <OrbitControls enableDamping />
        <EffectComposer multisampling={8}>
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
}

export default App;
