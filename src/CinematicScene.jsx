import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Stars } from "@react-three/drei";

function RedBlob() {
  const mesh = useRef(null);

  useFrame((state) => {
    if (!mesh.current) return;
    mesh.current.rotation.x = state.clock.elapsedTime * 0.25;
    mesh.current.rotation.y = state.clock.elapsedTime * 0.35;
  });

  return (
    <Float speed={1.5} rotationIntensity={0.7} floatIntensity={1.2}>
      <mesh ref={mesh} position={[2.2, 0, 0]} scale={1.65}>
        <sphereGeometry args={[1, 64, 64]} />
        <MeshDistortMaterial
          color="#e60000"
          distort={0.38}
          speed={1.8}
          roughness={0.15}
          metalness={0.75}
        />
      </mesh>
    </Float>
  );
}

export default function CinematicScene() {
  return (
    <div className="hero-3d-layer" aria-hidden="true">
      <Canvas camera={{ position: [0, 0, 7], fov: 55 }}>
        <ambientLight intensity={0.65} />
        <pointLight position={[5, 5, 5]} intensity={2} color="#ff3333" />
        <pointLight position={[-5, -3, 2]} intensity={1} color="#ffffff" />
        <RedBlob />
        <Stars radius={65} depth={35} count={1800} factor={3} fade speed={0.5} />
      </Canvas>
    </div>
  );
}
