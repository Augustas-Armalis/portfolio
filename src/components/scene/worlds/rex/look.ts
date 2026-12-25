import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mouseLook } from "../../Plane";
import { postCtl } from "../../Post";
import { SKY_U } from "../../sky";
import { ORIGIN, voyage } from "../voyage";
import { KS, REX_AT, REX_SHAFT, REX_SHELLS, rexFace } from "./shape";

// Where the eye goes in this world. Flown straight ahead, a thing three kilometres tall is a wall at the edge of the
// frame and never a king; so the eye is drawn to him as anyone's would be:
//   the reveal   for the first seconds it is lifted until all of him stands in the frame, his feet in the water and his
//                crown in the haze, and comes down again as the plane nears his foot;
//   the climb    it is turned toward him until his wall holds about half of the frame, out of the top and the bottom;
//   the face     out in front of him it looks him in the face, and lets go as the plane turns in to the arch.
// The plane is flown by whoever flies it: only the eye is turned, on the plane's own boom, so the plane stays in the
// picture. A drag, a key, the stick or the phone's turning takes the eye back: this lets go softly (never a snap), and
// takes it up again only after the hands have been still for a few seconds.
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const D = Math.PI / 180;
const FAR = 420; // where the flight's far softness begins (Post.tsx)
const IDLE = 3.4; // seconds of still hands before the eye is his again

// what the eye should be turned by (yaw to the left, pitch up, and the lens), from where the plane is (u from his axis),
// and from how the eye stands by itself (its yaw and pitch). `led`: the way itself is flying, and knows where it goes;
// a plane flown by hand is never made to look further aside than its pilot can still see ahead by
export function rexLook(x: number, y: number, z: number, camYaw: number, camPitch: number, led: boolean) {
  const r = Math.hypot(x, z);
  // his axis, as an angle to the left of straight ahead
  const b = wrap(Math.atan2(x, z) - camYaw);
  const side = b < 0 ? -1 : 1;
  const ab = Math.abs(b);
  const near = 1 - smooth(150, 210, r);
  // (flying away from him the eye is not twisted round to look back)
  const ahead = 1 - smooth(142 * D, 170 * D, ab);
  // the climb: the edge of his wall a little to the left of the middle of the frame
  const R = rexFace(y);
  const edge = ab - Math.asin(Math.min(0.995, R / Math.max(r, R + 0.5)));
  const climb = Math.min(56 * D, Math.max(0, edge - 1 * D)) * near * smooth(30, 74, y) * (1 - smooth(126 * D, 152 * D, ab));
  // the face: from in front of him, at the height of his head, and while he is to one side
  const front = smooth(0.15, 0.6, z / Math.max(r, 1)) * smooth(172, 196, y) * smooth(18 * D, 62 * D, ab) * smooth(52, 60, r);
  let yaw = side * (climb + (ab - climb) * front) * ahead;
  let pitch = (Math.atan2(199 + 7 * smooth(70, 100, r) - y, Math.max(20, r - 40)) - camPitch) * front * ahead;
  if (!led && Math.abs(yaw) > 50 * D) {
    pitch *= (50 * D) / Math.abs(yaw);
    yaw = side * 50 * D;
  }
  // the reveal: over the water before him, heading his way
  const rev = (1 - smooth(329, 338, z)) * smooth(228, 256, z) * (1 - smooth(30, 60, y)) * (1 - smooth(25 * D, 50 * D, ab));
  let fov = 0;
  if (rev > 0) {
    const top = Math.atan2(302 - y, r - 14);
    const foot = -Math.atan2(y + 3, Math.max(20, r - 82));
    pitch += ((top + foot) / 2 - camPitch - pitch) * rev;
    yaw += (b - yaw) * rev;
    fov = ((top - foot) / D) * 1.2;
  }
  return { yaw, pitch, fov, rev, low: front * ahead };
}

const P = new THREE.Vector3();
const F = new THREE.Vector3();
const O = new THREE.Vector3();
const AX = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const QY = new THREE.Quaternion();
const QP = new THREE.Quaternion();
const STEER = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

export function useRexLook() {
  const st = useRef({ yaw: 0, yawV: 0, pitch: 0, pitchV: 0, fov: 0, fovK: 0, low: 0, py: 0, vy: 0, at: 0, on: false, lens: false });
  const hands = useRef({ at: -1e9, keys: new Set<string>(), down: new Set<number>() });
  useEffect(() => {
    const h = hands.current;
    const touch = () => (h.at = SKY_U.uTime.value);
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!STEER.has(k)) return;
      h.keys.add(k);
      touch();
    };
    const ku = (e: KeyboardEvent) => h.keys.delete(e.key.toLowerCase());
    const pd = (e: PointerEvent) => h.down.add(e.pointerId);
    const pu = (e: PointerEvent) => h.down.delete(e.pointerId);
    const pm = (e: PointerEvent) => {
      if (mouseLook.on || (h.down.has(e.pointerId) && (e.buttons || e.pointerType !== "mouse") && Math.abs(e.movementX) + Math.abs(e.movementY) > 0)) touch();
    };
    const off = () => (h.keys.clear(), h.down.clear());
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("pointerdown", pd, true);
    window.addEventListener("pointermove", pm, true);
    window.addEventListener("pointerup", pu, true);
    window.addEventListener("pointercancel", pu, true);
    window.addEventListener("blur", off);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("pointerdown", pd, true);
      window.removeEventListener("pointermove", pm, true);
      window.removeEventListener("pointerup", pu, true);
      window.removeEventListener("pointercancel", pu, true);
      window.removeEventListener("blur", off);
    };
  }, []);
  // (after the flight has set the eye, components/Room.tsx at -1, and before anything that follows the eye reads it)
  useEffect(() => {
    const s = st.current;
    return () => {
      if (s.lens) postCtl.flight.from = FAR;
    };
  }, []);
  useFrame(({ camera }) => {
    const s = st.current;
    const cam = camera as THREE.PerspectiveCamera;
    if (voyage.cur !== "rex" || !voyage.flying || voyage.landing) {
      Object.assign(s, { yaw: 0, yawV: 0, pitch: 0, pitchV: 0, fovK: 0, low: 0, on: false });
      if (s.lens) postCtl.flight.from = FAR;
      s.lens = false;
      return;
    }
    // (by the scene's own clock, which the flight has just moved on)
    const now = SKY_U.uTime.value;
    const dt = THREE.MathUtils.clamp(now - s.at, 0, 0.1);
    s.at = now;
    P.copy(voyage.planePos);
    const x = (P.x - ORIGIN.x - REX_AT.x) / KS;
    const y = P.y / KS;
    const z = (P.z - ORIGIN.z - REX_AT.z) / KS;
    if (!s.on) Object.assign(s, { on: true, py: P.y, vy: 0 });
    if (dt > 1e-4) {
      s.vy += ((P.y - s.py) / dt - s.vy) * (1 - Math.exp(-dt * 4));
      s.py = P.y;
    }
    walls(y, s.vy);

    const h = hands.current;
    if (h.keys.size) h.at = now;
    const free = voyage.gyro || voyage.lockView || now - h.at < IDLE || (voyage.guide && voyage.assist < 0.25);
    F.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const want = rexLook(x, y, z, Math.atan2(-F.x, -F.z), Math.asin(THREE.MathUtils.clamp(F.y, -1, 1)), voyage.guide && voyage.assist > 0.6);
    if (free) want.yaw = want.pitch = want.rev = want.low = 0;
    // (critically damped, and quicker the faster the plane is flown; slow to let go. Before his face, in a frame taller
    // than wide, it follows closer: there a few degrees behind is half of him out of the picture)
    const w = free ? 1.5 : 2 + 2.2 * smooth(150, 480, voyage.planeSpeed) + (cam.aspect < 1 ? 3 * s.low : 0);
    ease(s, "yaw", "yawV", want.yaw, w, dt);
    ease(s, "pitch", "pitchV", want.pitch, w, dt);
    s.fovK += (want.rev - s.fovK) * (1 - Math.exp(-dt * 1.8));
    s.low += (want.low - s.low) * (1 - Math.exp(-dt * 1.6));
    if (want.fov) s.fov = want.fov;
    // (while all of him stands in the frame the lens is drawn sharp on him, three and a half kilometres off)
    postCtl.flight.from = FAR + 3800 * s.fovK;
    s.lens = true;
    if (Math.abs(s.yaw) + Math.abs(s.pitch) + s.fovK < 1e-4) return;
    // the boom swings with the eye, most of the way: the plane keeps low in the frame, to the side he is not on (and
    // when all of him stands there it is set beside him, against the sky, where a thing so small can be seen)
    O.copy(cam.position).sub(P);
    AX.set(1, 0, 0).applyQuaternion(cam.quaternion);
    O.applyQuaternion(QP.setFromAxisAngle(AX, s.pitch * 0.82 - 0.17 * s.low));
    O.applyQuaternion(QY.setFromAxisAngle(UP, s.yaw * 0.88 - 0.36 * s.fovK));
    cam.position.copy(P).add(O);
    cam.position.y = Math.max(cam.position.y, 1.2);
    cam.quaternion.premultiply(QP.setFromAxisAngle(AX, s.pitch));
    cam.quaternion.premultiply(QY.setFromAxisAngle(UP, s.yaw));
    if (s.fovK > 1e-3) {
      cam.fov += (THREE.MathUtils.clamp(s.fov, 46, 62) - cam.fov) * s.fovK;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }, -0.5);
}

function ease<K extends string>(s: Record<K, number>, x: K, v: K, to: number, w: number, dt: number) {
  const e = Math.exp(-w * dt);
  const c = s[x] - to;
  const t = (s[v] + w * c) * dt;
  s[v] = (s[v] - w * t) * e;
  s[x] = to + (c + t) * e;
}

// What the plane is held off by has his own outline: at every height the wall is where he is, and going up it is where he
// will be in a second and a half, so nobody climbs into the underside of his shoulders or his brow. The path's own
// hand needs one of these and keeps its distance; against a hand that flies straight at him four stand one in another,
// which together push harder than any plane can fly.
function walls(y: number, vy: number) {
  const up = Math.max(0, Math.min(16, (vy * 1.5) / KS));
  let r = 0;
  for (let i = 0; i <= 4; i++) r = Math.max(r, rexFace(y + (up * i) / 4));
  REX_SHAFT.r = r * KS;
  const free = voyage.assist < 0.5;
  for (const s of REX_SHELLS) s.r = free ? (r + 1.2) * KS : -1e6;
}
