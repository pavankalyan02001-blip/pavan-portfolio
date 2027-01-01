import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Custom GLSL "Liquid Crimson Singularity" with smooth analytical
 * finite-difference normals, obsidian core, molten blood-red Fresnel veins,
 * specular light tracking the cursor, and cinematic teal shadow rim.
 */
function Singularity({ scrollRef, pointerRef }) {
  const groupRef = useRef(null);
  const wireRef = useRef(null);
  const ringsRef = useRef(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
    }),
    []
  );

  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          uniform float uTime;
          uniform float uScroll;
          varying vec3 vNormalW;
          varying vec3 vPosW;
          varying float vDisp;

          float field(vec3 p) {
            float t = uTime * 0.72 + uScroll * 1.4;
            float n1 = sin(p.x * 1.95 + t) * cos(p.y * 2.15 - t * 0.78) * sin(p.z * 1.8 + t * 0.88);
            float n2 = sin(p.x * 3.6 - t * 1.2 + p.z * 2.8) * 0.24;
            float n3 = cos(p.y * 4.4 + p.x * 2.2 + t * 0.6) * 0.09;
            return (n1 + n2 + n3) * (0.28 + 0.08 * sin(uScroll * 6.283));
          }

          void main() {
            float d = field(position);
            vec3 pos = position + normal * d;
            float e = 0.045;
            vec3 ref = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
            vec3 t1 = normalize(cross(ref, normal));
            vec3 t2 = normalize(cross(normal, t1));
            vec3 p1 = (position + t1 * e) + normal * field(position + t1 * e);
            vec3 p2 = (position + t2 * e) + normal * field(position + t2 * e);
            vec3 nSmooth = normalize(cross(p1 - pos, p2 - pos));
            if (dot(nSmooth, normal) < 0.0) nSmooth = -nSmooth;

            vDisp = d;
            vec4 wp = modelMatrix * vec4(pos, 1.0);
            vPosW = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * nSmooth);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec2 uPointer;
          uniform float uTime;
          varying vec3 vNormalW;
          varying vec3 vPosW;
          varying float vDisp;

          void main() {
            vec3 V = normalize(cameraPosition - vPosW);
            vec3 N = normalize(vNormalW);
            float fres = pow(1.0 - max(dot(N, V), 0.0), 2.35);

            vec3 Lkey = normalize(vec3(uPointer.x * 1.8 + 0.5, uPointer.y * 1.4 + 0.7, 0.85));
            vec3 Lteal = normalize(vec3(-0.9, -0.35, -0.5));

            float spec = pow(max(dot(reflect(-Lkey, N), V), 0.0), 42.0);
            float sheen = pow(max(dot(reflect(-Lteal, N), V), 0.0), 18.0);
            float tealRim = pow(max(dot(N, Lteal), 0.0), 2.1);

            vec3 obsidian = vec3(0.025, 0.004, 0.008);
            vec3 crimson = vec3(0.96, 0.035, 0.055);
            vec3 molten = vec3(1.0, 0.44, 0.30);
            vec3 teal = vec3(0.03, 0.56, 0.68);

            float veins = smoothstep(-0.08, 0.28, vDisp);
            float pulse = 0.86 + 0.14 * sin(uTime * 1.65);

            vec3 col = obsidian;
            col += crimson * (veins * 0.42 + fres * 1.28 * pulse);
            col += molten * spec * 1.35;
            col += teal * (tealRim * (0.28 + 0.42 * fres) + sheen * 0.28);

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [uniforms]
  );

  // Target anchors shift smoothly across scroll chapters
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const sc = scrollRef.current || 0;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    uniforms.uTime.value = t;
    uniforms.uScroll.value = sc;
    uniforms.uPointer.value.lerp(new THREE.Vector2(px, py), 0.08);

    if (groupRef.current) {
      // Smooth orbital choreography along scroll depth
      const targetX = Math.sin(sc * Math.PI * 2.2) * 3.1 + px * 0.65;
      const targetY = Math.cos(sc * Math.PI * 1.8) * 1.15 + py * 0.45 - 0.15;
      const targetZ = -2.2 - Math.sin(sc * Math.PI) * 2.0;
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, dt * 3.0);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, dt * 3.0);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, dt * 2.5);
      groupRef.current.rotation.y = t * 0.16 + sc * 2.8;
      groupRef.current.rotation.x = Math.sin(t * 0.25) * 0.22 + py * 0.18;
      const scale = 1.65 + Math.sin(sc * Math.PI * 3.0) * 0.22;
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, scale, dt * 3.0));
    }

    if (wireRef.current) {
      wireRef.current.rotation.y = -t * 0.22;
      wireRef.current.rotation.z = t * 0.12;
    }

    if (ringsRef.current) {
      ringsRef.current.rotation.z = t * 0.24 + sc * 4.2;
      ringsRef.current.rotation.x = Math.PI * 0.34 + Math.sin(t * 0.4) * 0.16;
    }

    // Gentle camera fly-through dolly
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, px * 0.48, dt * 2.6);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, py * 0.30, dt * 2.6);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, 8.2 - Math.sin(sc * Math.PI * 1.4) * 1.4, dt * 2.2);
    state.camera.lookAt(0, 0, -2.0);
  });

  useEffect(() => () => shaderMat.dispose(), [shaderMat]);

  return (
    <group ref={groupRef} position={[2.2, 0.2, -2.2]}>
      <mesh material={shaderMat}>
        <sphereGeometry args={[1.38, 88, 66]} />
      </mesh>
      <mesh ref={wireRef}>
        <icosahedronGeometry args={[1.92, 2]} />
        <meshBasicMaterial color="#ff1626" wireframe transparent opacity={0.14} />
      </mesh>
      <group ref={ringsRef}>
        <mesh>
          <torusGeometry args={[2.28, 0.011, 12, 120]} />
          <meshBasicMaterial color="#ff1e2e" transparent opacity={0.55} />
        </mesh>
        <mesh rotation={[Math.PI * 0.48, 0.65, 0]}>
          <torusGeometry args={[2.68, 0.008, 12, 120]} />
          <meshBasicMaterial color="#24d2ee" transparent opacity={0.28} />
        </mesh>
      </group>
    </group>
  );
}

/** Floating glass-obsidian crystal monolith shards orbiting in depth. */
function FloatingShards({ scrollRef }) {
  const groupRef = useRef(null);
  const shards = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const rad = 4.2 + (i % 4) * 1.4;
      arr.push({
        pos: [Math.cos(angle) * rad, ((i * 2.1) % 8) - 4, -4 - (i % 5) * 2.2],
        rot: [i * 0.5, i * 0.9, i * 0.3],
        scale: [0.16 + (i % 3) * 0.1, 0.42 + (i % 4) * 0.18, 0.16 + (i % 2) * 0.08],
        speed: 0.2 + (i % 5) * 0.07,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const sc = scrollRef.current || 0;
    if (!groupRef.current) return;
    groupRef.current.rotation.y = t * 0.04 + sc * 0.95;
    groupRef.current.children.forEach((mesh, i) => {
      const s = shards[i];
      mesh.rotation.x = s.rot[0] + t * s.speed;
      mesh.rotation.y = s.rot[1] + t * s.speed * 0.7;
      mesh.position.y = s.pos[1] + Math.sin(t * s.speed * 1.8 + i) * 0.38;
    });
  });

  return (
    <group ref={groupRef}>
      {shards.map((s, i) => (
        <mesh key={i} position={s.pos} scale={s.scale}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            color={i % 3 === 0 ? "#ff1428" : "#151821"}
            emissive={i % 3 === 0 ? "#5a000b" : "#021e26"}
            emissiveIntensity={i % 3 === 0 ? 0.9 : 0.4}
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Bi-spectral starfield + rising crimson ember particles with subtle depth parallax. */
function CosmicField({ scrollRef }) {
  const starRef = useRef(null);
  const emberRef = useRef(null);

  const [starPos, emberPos] = useMemo(() => {
    const sCount = 2200;
    const sp = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 42;
      sp[i * 3 + 1] = (Math.random() - 0.5) * 34;
      sp[i * 3 + 2] = -Math.random() * 34 + 4;
    }
    const eCount = 160;
    const ep = new Float32Array(eCount * 3);
    for (let i = 0; i < eCount; i++) {
      ep[i * 3] = (Math.random() - 0.5) * 22;
      ep[i * 3 + 1] = (Math.random() - 0.5) * 18;
      ep[i * 3 + 2] = -Math.random() * 14 + 2;
    }
    return [sp, ep];
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const sc = scrollRef.current || 0;
    if (starRef.current) {
      starRef.current.rotation.y = t * 0.015 + sc * 0.25;
      starRef.current.rotation.x = Math.sin(t * 0.08) * 0.04;
    }
    if (emberRef.current) {
      emberRef.current.rotation.y = -t * 0.03;
      const arr = emberRef.current.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += 0.008 + (i % 7) * 0.0012;
        if (arr[i + 1] > 9) arr[i + 1] = -9;
      }
      emberRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <>
      <points ref={starRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPos, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#dceeff" size={0.04} transparent opacity={0.62} depthWrite={false} />
      </points>
      <points ref={emberRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[emberPos, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#ff2a3c" size={0.085} transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
    </>
  );
}

export default function WonderScene({ scrollRef, pointerRef }) {
  return (
    <div className="wonder-canvas-wrap" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 8.2], fov: 46, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      >
        <color attach="background" args={["#030305"]} />
        <fogExp2 attach="fog" args={["#04070b", 0.038]} />
        <ambientLight intensity={0.45} color="#0c202a" />
        <pointLight position={[6, 5, 6]} intensity={26} color="#ff1e2e" />
        <pointLight position={[-6, -3, 2]} intensity={14} color="#00c6e6" />
        <Singularity scrollRef={scrollRef} pointerRef={pointerRef} />
        <FloatingShards scrollRef={scrollRef} />
        <CosmicField scrollRef={scrollRef} />
      </Canvas>
    </div>
  );
}
