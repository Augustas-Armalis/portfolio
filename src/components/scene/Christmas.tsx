"use client";

import { useFrame } from "@react-three/fiber";
import { Send } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLASS_SPRING, Glass } from "./Glass";
import { SKY_U } from "./sky";

// What /christmas adds to the field: a little snow in the air, and the words over it.

const BOX = 13; // metres: the snow lives in a cube of this side that goes wherever the eye goes

// One draw of points. Each flake has a place in the cube and falls through it for ever; the cube wraps round the eye,
// so the snow is everywhere and there are never more than these few. `on` lets it go as the plane takes off: at sixty
// metres a second flakes this close would only be noise.
export function Snow({ count, on }: { count: number; on: boolean }) {
  const { geo, mat } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) p[i * 3 + k] = Math.random() * BOX;
      s[i * 2] = Math.random();
      s[i * 2 + 1] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(s, 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uK: { value: on ? 1 : 0 }, uH: { value: 720 }, uNight: SKY_U.uNight },
      vertexShader: /* glsl */ `
        attribute vec2 aSeed; uniform float uT; uniform float uH; varying float vA;
        void main(){
          float fall = 0.42 + aSeed.x * 0.38;
          vec3 q = position + vec3(sin(uT * (0.35 + aSeed.y * 0.5) + aSeed.x * 40.0) * 0.32 + uT * 0.13, -uT * fall, cos(uT * (0.3 + aSeed.x * 0.4) + aSeed.y * 40.0) * 0.32);
          vec3 w = mod(q - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(2)} + cameraPosition;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          float d = -mv.z;
          float px = (0.011 + aSeed.y * 0.015) * projectionMatrix[1][1] * uH / max(d, 0.05);
          // (a flake under a pixel and a half keeps that size and gives up its strength instead: it never flickers)
          gl_PointSize = max(px, 1.5);
          vA = min(1.0, px / 1.5) * smoothstep(0.35, 1.1, d) * (1.0 - smoothstep(4.4, 6.4, length(w - cameraPosition))) * step(0.02, w.y);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uK; uniform float uNight; varying float vA;
        void main(){
          float r = length(gl_PointCoord - 0.5);
          float a = (1.0 - smoothstep(0.16, 0.5, r)) * vA * uK;
          if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(1.0), vec3(0.6, 0.67, 0.82), uNight), a * 0.95);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    return { geo, mat };
    // (the snow is already falling when the page opens: `on` only matters after that)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const ref = useRef<THREE.Points>(null);
  const view = useMemo(() => new THREE.Vector4(), []);
  useFrame((_, dt) => {
    const u = mat.uniforms;
    const d = Math.min(dt, 0.05);
    u.uT.value += d;
    u.uK.value += ((on ? 1 : 0) - u.uK.value) * (1 - Math.exp(-d * (on ? 0.9 : 2.4)));
    if (ref.current) ref.current.visible = u.uK.value > 0.01;
  });
  return (
    <points
      ref={ref}
      geometry={geo}
      material={mat}
      frustumCulled={false}
      renderOrder={100001}
      onBeforeRender={(gl) => {
        mat.uniforms.uH.value = gl.getCurrentViewport(view).w * 0.5;
      }}
    />
  );
}

const EASE = [0.22, 1, 0.36, 1] as const;
const line = (i: number) => ({
  initial: { opacity: 0, y: 14, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 1.1, ease: EASE, delay: 0.15 + i * 0.16 } },
});

// The words, on the sky over the chair. Nothing here but the greeting, one button, and how to fly in one line.
export function HolidayCard({ mobile, again, onBegin }: { mobile: boolean; again: boolean; onBegin: () => void }) {
  return (
    <motion.div className="pointer-events-none absolute inset-0 z-20" exit={{ opacity: 0, transition: { duration: 0.6, ease: EASE } }} data-holiday="">
      <div className="absolute inset-x-0 top-0 h-[66%] bg-[linear-gradient(180deg,rgb(12_18_34/0.5)_0%,rgb(12_18_34/0.3)_48%,transparent_100%)]" />
      <div className="absolute inset-x-0 top-[max(7.5vh,72px)] flex flex-col items-center px-6 text-center text-white [text-shadow:0_1px_22px_rgb(8_12_24/0.45)] sm:top-[7.5vh]">
        <motion.h1 {...line(0)} className="text-[clamp(44px,min(6vw,10.6vh),88px)] font-medium leading-[0.98] tracking-[-0.045em]">
          Happy holidays
        </motion.h1>
        <motion.p {...line(1)} className="mt-[clamp(10px,1.5vh,18px)] text-[clamp(17px,1.55vw,22px)] leading-snug tracking-[-0.02em] text-white/95">
          Sit back and enjoy the journey.
        </motion.p>
        <motion.p {...line(2)} className="mt-1 text-[clamp(14px,1.15vw,16px)] leading-snug tracking-[-0.015em] text-white/80">
          <span lang="lt">Čiurlionio takais</span>, by Augustas Armalis
        </motion.p>
        <motion.div {...line(4)} className="mt-[clamp(14px,2.4vh,26px)]">
          <Glass className="pointer-events-auto" whileTap={{ scale: 0.97 }} transition={GLASS_SPRING}>
            <button
              type="button"
              data-holiday-begin=""
              className="lg-btn flex h-12 items-center gap-2.5 pl-5 pr-6 text-[16px] font-medium tracking-[-0.015em] text-white"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onBegin();
              }}
            >
              <Send size={16} strokeWidth={2.1} />
              {again ? "Fly again" : "Begin the journey"}
            </button>
          </Glass>
        </motion.div>
        <motion.p {...line(5)} data-hint="" className="mt-3 max-w-[34ch] text-balance text-[13px] leading-snug text-white/85 sm:max-w-none">
          {mobile ? "The plane finds its own way. Drag to look around." : "The plane finds its own way. W A S D to steer, Space to go faster, P to pause."}
        </motion.p>
      </div>
    </motion.div>
  );
}
