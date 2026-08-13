import { Canvas } from '@react-three/fiber';
import { OrbitControls, Text } from '@react-three/drei';
import { useMemo } from 'react';
import { buildVehicleTracks, sceneState } from './sceneState.js';

const vehicleColours = ['#68c7e8', '#9de26b', '#f5bb52', '#cc83e7', '#ef7c83'];

function Vehicle({ vehicle }) {
  const colour = vehicleColours[vehicle.vehicle - 1];
  const staged = vehicle.phase === 'STAGED';
  return (
    <group position={vehicle.position}>
      <mesh castShadow>
        <boxGeometry args={[1.1, 0.42, 0.62]} />
        <meshStandardMaterial color={colour} emissive={staged ? '#2f8d61' : '#000000'} emissiveIntensity={staged ? 0.55 : 0} />
      </mesh>
      <Text position={[0, 0.54, 0]} fontSize={0.34} color="#dceaf5" anchorX="center" anchorY="middle">
        {`V${vehicle.vehicle}`}
      </Text>
    </group>
  );
}

function Terminal({ current }) {
  const dwell = current.crane.phase === 'DWELL';
  return (
    <>
      <color attach="background" args={['#07111f']} />
      <ambientLight intensity={0.72} />
      <directionalLight position={[8, 12, 3]} intensity={1.4} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 26]} />
        <meshStandardMaterial color="#0f2338" />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <boxGeometry args={[0.8, 4.2, 1.1]} />
        <meshStandardMaterial color={dwell ? '#de765a' : '#4f9ec1'} emissive={dwell ? '#7b2919' : '#143e55'} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 4.25, 1.7]} castShadow>
        <boxGeometry args={[8.4, 0.34, 0.5]} />
        <meshStandardMaterial color="#afc2d2" />
      </mesh>
      <mesh position={[-3.2, 0.08, 0]}>
        <boxGeometry args={[1.7, 0.05, 1.4]} />
        <meshStandardMaterial color="#2e9171" emissive="#1b543f" emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[0, 0.08, -9]}>
        <boxGeometry args={[4.5, 0.05, 1.8]} />
        <meshStandardMaterial color="#8c6c49" />
      </mesh>
      <Text position={[0, 4.95, 0]} fontSize={0.42} color="#e7f4ff" anchorX="center">STS crane</Text>
      <Text position={[-3.2, 0.35, 0]} fontSize={0.3} color="#b7f1d6" anchorX="center">Stage position</Text>
      <Text position={[0, 0.35, -9]} fontSize={0.3} color="#f3dbc0" anchorX="center">Yard service</Text>
    </>
  );
}

function SceneContent({ trace, policy, playhead }) {
  const tracks = useMemo(() => buildVehicleTracks(trace, policy), [trace, policy]);
  const current = useMemo(() => sceneState(trace, policy, playhead, tracks), [trace, policy, playhead, tracks]);
  return <><Terminal current={current} />{current.vehicles.map((vehicle) => <Vehicle key={vehicle.vehicle} vehicle={vehicle} />)}<OrbitControls enablePan={false} minDistance={10} maxDistance={24} target={[0, 1, -2]} /></>;
}

export default function ReplicationScene({ trace, policy, playhead, compact = false }) {
  return (
    <div className={`scene-canvas ${compact ? 'compact' : ''}`}>
      <Canvas camera={{ position: [11, 9, 15], fov: 46 }} shadows dpr={[1, 2]} frameloop="demand">
        <SceneContent trace={trace} policy={policy} playhead={playhead} />
      </Canvas>
    </div>
  );
}
