import { Component, Suspense, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { storyFrame } from './storyFrame';

/* ------------------------------------------------------------------ */
/*  Math helpers                                                       */
/* ------------------------------------------------------------------ */

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const lerp = THREE.MathUtils.lerp;

/** Gentle landing bounce — the basket drops, touches down and settles. */
function bounceOut(t: number) {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
}

/** Small overshoot so vegetables settle with weight instead of snapping. */
function easeOutBack(t: number) {
  const c1 = 1.24;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/* ------------------------------------------------------------------ */
/*  The nine vegetables, each with its own entry choreography           */
/* ------------------------------------------------------------------ */

type VeggieKind =
  | 'tomato'
  | 'carrot'
  | 'potato'
  | 'onion'
  | 'spinach'
  | 'capsicum'
  | 'cauliflower'
  | 'cucumber'
  | 'lemon';

interface VeggieConfig {
  kind: VeggieKind;
  /** When the vegetable enters, in basket-section progress (0–1). */
  start: number;
  span: number;
  from: [number, number, number];
  to: [number, number, number];
  spin: [number, number, number];
  scale: number;
  mobile: boolean;
}

export const VEGGIES: VeggieConfig[] = [
  // Bottom layer
  { kind: 'tomato', start: 0.0, span: 0.12, from: [-2.6, 4.2, 1.4], to: [-0.36, 0.42, 0.2], spin: [2.1, 1.5, 0.6], scale: 1, mobile: true },
  { kind: 'potato', start: 0.03, span: 0.12, from: [2.8, 3.8, -1.2], to: [0.38, 0.4, -0.18], spin: [1.4, -2.2, 1.1], scale: 1, mobile: true },
  { kind: 'onion', start: 0.06, span: 0.12, from: [0.4, 4.6, -2.6], to: [0.06, 0.44, -0.44], spin: [0.9, 2.4, -0.8], scale: 1, mobile: true },
  { kind: 'carrot', start: 0.09, span: 0.12, from: [-1.6, 4.4, -2.2], to: [-0.12, 0.5, 0.46], spin: [3.4, 2.2, 1.8], scale: 1, mobile: false },
  { kind: 'spinach', start: 0.15, span: 0.12, from: [2.2, 3.6, 1.9], to: [0.46, 0.54, 0.34], spin: [1.2, -1.6, 2.4], scale: 1, mobile: false },
  // Second layer
  { kind: 'capsicum', start: 0.22, span: 0.12, from: [-3.0, 3.2, -0.6], to: [-0.44, 0.68, -0.24], spin: [1.8, 2.8, -1.2], scale: 1, mobile: true },
  { kind: 'cucumber', start: 0.28, span: 0.12, from: [2.6, 4.0, 0.4], to: [0.34, 0.72, 0.3], spin: [0.6, -2.6, 2.1], scale: 1, mobile: false },
  // Crown
  { kind: 'cauliflower', start: 0.36, span: 0.14, from: [0.2, 4.8, 0.8], to: [0.02, 0.84, -0.02], spin: [1.1, 1.9, 0.4], scale: 1, mobile: true },
  { kind: 'lemon', start: 0.44, span: 0.13, from: [-2.4, 4.2, 1.0], to: [-0.18, 0.98, 0.34], spin: [2.6, 1.2, -1.6], scale: 1, mobile: true }
];

/* ------------------------------------------------------------------ */
/*  Vegetable meshes                                                   */
/* ------------------------------------------------------------------ */

function Stem({ y = 0.3, scale = 1 }: { y?: number; scale?: number }) {
  return (
    <mesh position={[0, y, 0]} scale={scale} castShadow>
      <cylinderGeometry args={[0.055, 0.075, 0.07, 8]} />
      <meshStandardMaterial color="#3B6B2E" roughness={0.85} />
    </mesh>
  );
}

function Leaves({ y = 0.34, color = '#3F8145' }: { y?: number; color?: string }) {
  return (
    <group position={[0, y, 0]}>
      {[0, 1, 2, 3, 4].map(index => {
        const angle = (index / 5) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.08, 0.06, Math.sin(angle) * 0.08]}
            rotation={[0.7, angle, 0]}
            scale={[0.07, 0.16, 0.04]}
            castShadow
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color={color} roughness={0.75} />
          </mesh>
        );
      })}
    </group>
  );
}

function Veggie({ kind }: { kind: VeggieKind }) {
  switch (kind) {
    case 'tomato':
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.33, 0.29, 0.33]}>
            <sphereGeometry args={[1, 32, 24]} />
            <meshStandardMaterial color="#D6432A" roughness={0.34} metalness={0.04} />
          </mesh>
          <Leaves y={0.27} color="#42782F" />
        </group>
      );

    case 'potato':
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.34, 0.24, 0.28]}>
            <sphereGeometry args={[1, 20, 16]} />
            <meshStandardMaterial color="#C69A62" roughness={0.92} />
          </mesh>
          {[0, 1, 2].map(index => (
            <mesh
              key={index}
              position={[Math.cos(index * 2.1) * 0.18, 0.16, Math.sin(index * 2.1) * 0.16]}
              scale={[0.045, 0.03, 0.045]}
              castShadow
            >
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color="#A87B45" roughness={0.95} />
            </mesh>
          ))}
        </group>
      );

    case 'onion':
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.3, 0.33, 0.3]}>
            <sphereGeometry args={[1, 28, 22]} />
            <meshStandardMaterial color="#B4794A" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.3, 0]} rotation={[0.2, 0, 0.25]} castShadow>
            <coneGeometry args={[0.09, 0.22, 10]} />
            <meshStandardMaterial color="#8C5A2F" roughness={0.8} />
          </mesh>
        </group>
      );

    case 'carrot':
      return (
        <group rotation={[0, 0, 1.35]}>
          <mesh position={[0, -0.08, 0]} castShadow receiveShadow>
            <coneGeometry args={[0.17, 0.62, 18]} />
            <meshStandardMaterial color="#E4871F" roughness={0.62} />
          </mesh>
          <Leaves y={0.26} color="#4C9A3F" />
        </group>
      );

    case 'spinach':
      return (
        <group>
          {[0, 1, 2].map(index => (
            <mesh
              key={index}
              position={[0, index * 0.045, 0]}
              rotation={[0.1, (index / 3) * Math.PI, 0.12]}
              scale={[0.3, 0.05, 0.19]}
              castShadow
            >
              <sphereGeometry args={[1, 16, 10]} />
              <meshStandardMaterial color={index % 2 ? '#2F6B3A' : '#3F8145'} roughness={0.6} />
            </mesh>
          ))}
        </group>
      );

    case 'capsicum':
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.26, 0.24, 0.26]}>
            <sphereGeometry args={[1, 24, 18]} />
            <meshStandardMaterial color="#3E8C3A" roughness={0.3} metalness={0.05} />
          </mesh>
          <Stem y={0.24} scale={1.1} />
        </group>
      );

    case 'cauliflower':
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.34, 0.26, 0.34]}>
            <sphereGeometry args={[1, 20, 16]} />
            <meshStandardMaterial color="#E9F3DE" roughness={0.85} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6].map(index => {
            const angle = (index / 7) * Math.PI * 2;
            return (
              <mesh
                key={index}
                position={[Math.cos(angle) * 0.2, 0.1 + (index % 2) * 0.08, Math.sin(angle) * 0.2]}
                scale={[0.13, 0.11, 0.13]}
                castShadow
              >
                <sphereGeometry args={[1, 12, 10]} />
                <meshStandardMaterial color="#F4FAEC" roughness={0.9} />
              </mesh>
            );
          })}
        </group>
      );

    case 'cucumber':
      return (
        <group rotation={[0, 0.4, 1.1]}>
          <mesh castShadow receiveShadow>
            <capsuleGeometry args={[0.11, 0.4, 8, 16]} />
            <meshStandardMaterial color="#437A2C" roughness={0.45} />
          </mesh>
        </group>
      );

    case 'lemon':
    default:
      return (
        <group>
          <mesh castShadow receiveShadow scale={[0.2, 0.19, 0.19]}>
            <sphereGeometry args={[1, 24, 18]} />
            <meshStandardMaterial color="#EFC02A" roughness={0.42} />
          </mesh>
          <mesh position={[0.18, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.05, 0.09, 10]} />
            <meshStandardMaterial color="#E0B01F" roughness={0.5} />
          </mesh>
        </group>
      );
  }
}

/* ------------------------------------------------------------------ */
/*  Wicker basket                                                      */
/* ------------------------------------------------------------------ */

function WickerBasket() {
  const slats = useMemo(() => {
    const count = 26;
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2;
      const radius = (0.88 + 0.02 * Math.sin(index)) as number;
      return {
        angle,
        position: [Math.cos(angle) * radius, 0.45, Math.sin(angle) * radius] as [number, number, number],
        tone: index % 3 === 0 ? '#B98A52' : '#C99B62'
      };
    });
  }, []);

  const rings = [0.16, 0.34, 0.52, 0.7, 0.86];

  return (
    <group>
      {/* Outer wall */}
      <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[1.0, 0.79, 0.9, 44, 1, true]} />
        <meshStandardMaterial color="#C2985F" roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>

      {/* Inner wall (slightly darker, so the mouth reads as depth) */}
      <mesh position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.95, 0.75, 0.88, 40, 1, true]} />
        <meshStandardMaterial color="#8E6738" roughness={0.95} side={THREE.BackSide} />
      </mesh>

      {/* Floor */}
      <mesh position={[0, 0.03, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.8, 0.76, 0.06, 36]} />
        <meshStandardMaterial color="#A87F4B" roughness={0.9} />
      </mesh>

      {/* Woven vertical slats */}
      {slats.map((slat, index) => (
        <mesh key={index} position={slat.position} rotation={[0, -slat.angle, 0]} castShadow>
          <boxGeometry args={[0.065, 0.88, 0.035]} />
          <meshStandardMaterial color={slat.tone} roughness={0.9} />
        </mesh>
      ))}

      {/* Horizontal weave rings */}
      {rings.map(y => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[lerp(0.79, 1.0, (y - 0.0) / 0.9) + 0.012, 0.035, 8, 48]} />
          <meshStandardMaterial color="#D9B279" roughness={0.82} />
        </mesh>
      ))}

      {/* Rolled rim */}
      <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[1.0, 0.062, 12, 48]} />
        <meshStandardMaterial color="#E0BC86" roughness={0.75} />
      </mesh>

      {/* Handle arc */}
      <mesh position={[0, 1.28, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[0.62, 0.032, 8, 40, Math.PI]} />
        <meshStandardMaterial color="#C99B62" roughness={0.8} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Stage                                                              */
/* ------------------------------------------------------------------ */

function radialShadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(74, 50, 22, 0.55)');
    gradient.addColorStop(0.55, 'rgba(74, 50, 22, 0.22)');
    gradient.addColorStop(1, 'rgba(74, 50, 22, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

function BasketStage({ veggieCount }: { veggieCount: number }) {
  const basketRef = useRef<THREE.Group>(null);
  const veggiesRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => radialShadowTexture(), []);

  const activeVeggies = useMemo(
    () => VEGGIES.filter(item => veggieCount >= 9 || item.mobile).slice(0, veggieCount),
    [veggieCount]
  );

  useFrame(state => {
    const time = state.clock.elapsedTime;
    const drop = clamp01(storyFrame.drop);
    const fill = clamp01(storyFrame.fill);
    const landed = bounceOut(drop);

    if (basketRef.current) {
      basketRef.current.position.y = lerp(3.15, 0, landed);
      basketRef.current.rotation.y = (1 - drop) * 0.85 + Math.sin(time * 0.35) * 0.03;
      basketRef.current.rotation.z = (1 - drop) * 0.06;
    }

    if (shadowRef.current) {
      const height = basketRef.current?.position.y ?? 0;
      const closeness = 1 - clamp01(height / 3.2);
      shadowRef.current.scale.setScalar(lerp(0.55, 1, closeness));
      const material = shadowRef.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.16 + closeness * 0.3;
    }

    veggiesRef.current?.children.forEach((child, index) => {
      const config = activeVeggies[index];
      if (!config) return;
      const local = clamp01((fill - config.start) / config.span);
      const eased = easeOutBack(local);
      child.visible = local > 0.002;

      const bob = local >= 1 ? Math.sin(time * 1.6 + index) * 0.008 : 0;
      child.position.set(
        lerp(config.from[0], config.to[0], eased),
        lerp(config.from[1], config.to[1], eased) + bob,
        lerp(config.from[2], config.to[2], eased)
      );
      child.rotation.set(
        lerp(config.spin[0], 0, local),
        lerp(config.spin[1], 0, local),
        lerp(config.spin[2], 0, local)
      );
      const s = clamp01(local * 1.35);
      child.scale.setScalar(s * config.scale);
    });

    // Camera: push in as the basket lands, ease back while the vegetables arrive.
    const camera = state.camera;
    camera.position.set(
      Math.sin(time * 0.12) * 0.12,
      lerp(2.7, 1.75, clamp01(drop * 0.85 + fill * 0.15)) + Math.sin(time * 0.18) * 0.03,
      lerp(7.6, 5.1, clamp01(drop)) + fill * 0.45
    );
    camera.lookAt(0, lerp(0.55, 0.78, fill), 0);
  });

  return (
    <group>
      <ambientLight intensity={0.72} />
      <hemisphereLight args={['#FFF6E0', '#C9B79A', 0.55]} />
      <directionalLight
        castShadow
        position={[4.2, 7.5, 5.2]}
        intensity={2.4}
        color="#FFF2D6"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={24}
        shadow-bias={-0.0009}
      />
      <directionalLight position={[-5, 3.5, 3]} intensity={0.55} color="#DDF7C4" />
      <pointLight position={[0, 4, 4]} intensity={0.5} color="#FFE7BC" />

      {/* Soft contact shadow that tightens as the basket gets close to the floor */}
      <mesh ref={shadowRef} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 3.4]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} opacity={0.4} />
      </mesh>

      <group ref={basketRef}>
        <WickerBasket />
      </group>

      <group ref={veggiesRef}>
        {activeVeggies.map((config, index) => (
          <group key={config.kind} position={config.from} visible={false}>
            <Veggie kind={config.kind} />
          </group>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Error boundary: never let a WebGL failure blank the page           */
/* ------------------------------------------------------------------ */

class CanvasGuard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function BasketFallback() {
  return (
    <div className="story-basket-fallback" aria-hidden>
      <svg viewBox="0 0 320 320" role="presentation">
        <defs>
          <linearGradient id="bf-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D9B279" />
            <stop offset="100%" stopColor="#A87F4B" />
          </linearGradient>
        </defs>
        <ellipse cx="160" cy="268" rx="104" ry="16" fill="rgba(74,50,22,0.18)" />
        <path d="M78 130h164l-16 120a16 16 0 0 1-16 14H110a16 16 0 0 1-16-14Z" fill="url(#bf-body)" />
        {[0, 1, 2, 3, 4].map(row => (
          <rect key={row} x={82 + row * 2} y={150 + row * 22} width={156 - row * 4} height="5" rx="2.5" fill="#8E6738" opacity="0.5" />
        ))}
        {[...Array(14)].map((_, index) => (
          <rect key={index} x={86 + index * 11.4} y={132} width="4" height="124" fill="#B98A52" opacity="0.45" />
        ))}
        <rect x="72" y="120" width="176" height="18" rx="9" fill="#E7C79A" />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Public component                                                   */
/* ------------------------------------------------------------------ */

export default function Basket3D({ veggieCount = 9, className = '' }: { veggieCount?: number; className?: string }) {
  return (
    <div className={`story-canvas ${className}`} aria-hidden>
      <CanvasGuard fallback={<BasketFallback />}>
        <Canvas
          shadows
          dpr={[1, 1.7]}
          camera={{ position: [0, 2.6, 7.4], fov: 38, near: 0.1, far: 60 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.06;
          }}
        >
          <fog attach="fog" args={['#FBF4E4', 11, 22]} />
          <Suspense fallback={null}>
            <BasketStage veggieCount={veggieCount} />
          </Suspense>
        </Canvas>
      </CanvasGuard>
    </div>
  );
}
