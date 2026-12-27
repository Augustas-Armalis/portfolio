"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { startTransition, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { compileReady } from "./compile";
import { postCtl } from "./Post";

// The desk first, the rest of the field after. The whole of home was made behind the loader: the mountains, the clouds, the town on the
// river, the old forest and its angels, the cave, boats, farm and far grass, none of which can be seen from the desk. Now it
// makes what the desk's view shows, lets the visitor in, and then brings the rest one piece at a time:
//   1. the piece is mounted, hidden (its geometry is made);
//   2. its shaders are handed to the driver, a few milliseconds a frame;
//   3. each thing in it is drawn once into one pixel, which puts its buffers and textures on the card;
//   4. it is shown, whole. Nothing is ever drawn half made.
// (The same steps the painted worlds are warmed by: worlds/Worlds.tsx.)
type Rise = { value: number };
type Piece = { at: number; mount: () => void; group: RefObject<THREE.Group | null>; grows?: Rise };
const line: Piece[] = [];
export const laterLeft = () => line.length;
// The far blades and the flowers come up out of the ground when they arrive instead of standing there all at once.
export const FIELD_GROW: Rise = { value: 1 };
// The mountains and the clouds come out of the sky's own colour.
export const HILLS_IN: Rise = { value: 1 };
export const CLOUDS_IN: Rise = { value: 1 };

// `on` false: its children, as if this were not here. `at`: its place in the line. `grows`: what is raised from 0 to 1 when it is shown.
export function Later({ on, at, grows, children }: { on: boolean; at: number; grows?: Rise; children: ReactNode }) {
  const [up, setUp] = useState(false);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!on) return;
    const piece: Piece = { at, mount: () => startTransition(() => setUp(true)), group, grows };
    line.push(piece);
    line.sort((a, b) => a.at - b.at);
    if (grows) grows.value = 0;
    return () => {
      const i = line.indexOf(piece);
      if (i >= 0) line.splice(i, 1);
      if (grows) grows.value = 1;
    };
  }, [on, at, grows]);
  if (!on) return <>{children}</>;
  // (shown by the line itself, never by a render)
  return up ? (
    <group ref={group} visible={false}>
      {children}
    </group>
  ) : null;
}

type Drawn = THREE.Mesh | THREE.Points | THREE.Line;
const matsOf = (o: Drawn) => (Array.isArray(o.material) ? o.material : [o.material]);
const lit = (o: Drawn) => matsOf(o).some((m) => (m as THREE.ShaderMaterial).lights === true || (m as THREE.MeshStandardMaterial).isMeshStandardMaterial);

// `go`: the desk itself is ready. `calm`: new pieces may be made now (not in the middle of the descent, which must not
// stumble; what is already made goes on being compiled). `quick`: the loader is still up, so a frame may take longer.
export function LaterLine({ go, calm, quick, onDone }: { go: boolean; calm: () => boolean; quick: boolean; onDone: () => void }) {
  const { gl, scene, camera } = useThree();
  const tiny = useMemo(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true }), []);
  useEffect(() => () => tiny.dispose(), [tiny]);
  const job = useRef({ piece: null as Piece | null, list: null as Drawn[] | null, wait: 0, compiled: 0, pending: 0, t1: 0, drawn: 0, rest: 0, grow: [] as Rise[], done: false });
  // Made where it will be drawn, so the same variant of each shader is made: the lens's own linear target, or, on a phone at
  // Low, which has no lens, one corner pixel of the screen (the frame about to be drawn covers it).
  const into = (f: () => void) => {
    const prev = gl.getRenderTarget();
    const ac = gl.autoClear;
    const screen = !postCtl.sceneTarget;
    gl.setRenderTarget(screen ? null : tiny);
    gl.autoClear = false;
    if (screen) {
      gl.setScissor(0, 0, 1, 1);
      gl.setScissorTest(true);
    }
    try {
      f();
    } catch {
      /* made on first sight instead */
    }
    if (screen) gl.setScissorTest(false);
    gl.autoClear = ac;
    gl.setRenderTarget(prev);
  };
  const ready = (o: Drawn) => matsOf(o).every((m) => (gl.properties.get(m) as { currentProgram?: { isReady: () => boolean } }).currentProgram?.isReady());

  useFrame((_, dt) => {
    const j = job.current;
    for (const r of j.grow) if (r.value < 1) r.value = Math.min(1, r.value + Math.min(dt, 0.05) / 1.6);
    if (!go) return;
    const now = performance.now();
    if (!j.piece) {
      if (!line.length) {
        if (!j.done) {
          j.done = true;
          onDone();
        }
        return;
      }
      // (a breath between pieces: the making of one is a single step and may cost a frame)
      if (now < j.rest || !calm()) return;
      Object.assign(j, { piece: line[0], list: null, wait: 0, compiled: 0, pending: 0, drawn: 0, done: false });
      j.piece!.mount();
      return;
    }
    const g = j.piece.group.current;
    if (!g) {
      // (gone while it was being made: the next)
      if (!line.includes(j.piece)) j.piece = null;
      return;
    }
    if (!j.list) {
      // mounted: give late parts a few frames, then take stock
      if (++j.wait < 4) return;
      const list: Drawn[] = [];
      g.traverse((o) => {
        const d = o as Drawn;
        if (((d as THREE.Mesh).isMesh || (d as THREE.Points).isPoints || (d as THREE.Line).isLine) && d.material && d.geometry) list.push(d);
      });
      j.list = list;
      return;
    }
    const slice = quick ? 10 : 3;
    if (j.compiled < j.list.length) {
      into(() => {
        while (j.compiled < j.list!.length && performance.now() - now < slice) {
          j.pending++;
          const done = () => void j.pending--;
          compileReady(gl, j.list![j.compiled++], camera, scene).then(done, done);
        }
      });
      j.t1 = now;
      return;
    }
    // (the driver compiles on its own threads: nothing is drawn with those shaders until it has finished, or three seconds)
    if (j.pending > 0 && now - j.t1 < 3000) return;
    if (j.drawn < j.list.length) {
      while (j.drawn < j.list.length && performance.now() - now < slice) {
        const o = j.list[j.drawn++];
        // (a thing lit by the scene's lights cannot be lit when drawn alone: compiled above, uploaded on first sight)
        if (!o.parent || lit(o) || !ready(o)) continue;
        const fc = o.frustumCulled;
        const vis = o.visible;
        const sc = o as unknown as { fog?: unknown; environment?: unknown };
        o.frustumCulled = false;
        o.visible = true;
        // (drawn as its own scene, it reads the scene's fog from itself: lent for the draw)
        sc.fog = scene.fog;
        sc.environment = scene.environment;
        into(() => gl.render(o, camera));
        delete sc.fog;
        delete sc.environment;
        o.frustumCulled = fc;
        o.visible = vis;
      }
      return;
    }
    g.visible = true;
    if (j.piece.grows && !j.grow.includes(j.piece.grows)) j.grow.push(j.piece.grows);
    line.splice(line.indexOf(j.piece), 1);
    if (process.env.NODE_ENV !== "production") ((window as unknown as { __later?: unknown[] }).__later ??= []).push([j.piece.at, Math.round(now), j.list.length]);
    j.piece = null;
    j.rest = now + (quick ? 0 : 160);
  }, -1);
  return null;
}
