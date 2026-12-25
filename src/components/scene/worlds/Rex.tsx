"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLSL_NOISE } from "../shared";
import { GLSL_SKY, SKY_U } from "../sky";
import { Halos, Mist, WorldBase, useDisposable, type WorldProps } from "./common";
import { GLSL_AIR, Kit, WORLD_U, haloGeometry, makeHaloMaterial, makePoints, makeTempera, makeTerrainMaterial, makeWater, pointsGeometry, rng, type GroundPalette, type Halo, type Puff, type V3 } from "./kit";
import { Birds, GreatSun, type Flock } from "./life";
import { eyeOf, ORIGIN, WORLDS, gateOf, heightAt, pathOf } from "./voyage";
import { Kindling, cypressMesh, makeCrownMaterial, useDeepLens, type Crown, type Lamp } from "./fairy/shared";
import { G, GATE_HALF, GATE_RISE, KS, Q, REX_AT, REX_ENTRY, REX_ISLES, REX_KING, REX_ROUND, SS, W } from "./rex/shape";
import { useRexLook } from "./rex/look";
import { Comet } from "./stars/comet";
import { buildAngels, type AngelSpot } from "../home/Angels";
import { buildWisps, makeWispMaterial } from "./sea/water";

// Rex (1909). Umber dusk, almost one colour. On a still sea a globe lies half
// in the water, dark, with paler lands drifting on it; before it a blade of
// light rises from a stepped altar, and both stand mirrored. The globe is
// held in a dark sphere, and out of that sphere rises the king: one great
// dark figure, round-shouldered, crowned, with a paler king drawn inside him
// like a thought. Behind and over him the sky is built of spheres one inside
// another: a pale shell of cloud whose rim is set with fires, a dark shell
// where comets ride, a pale shell of wings, and past them the stars, a sun
// high to the left and a thin moon to the right. The plane comes in low over
// the water with no more of him in the frame than his foot, climbs twice round him close by
// the wall, and goes in over his brow through the arch before his crown. He is
// three kilometres tall (rex/shape.ts); trees, birds, angels and windows are not.

const def = WORLDS.rex;
// Three kilometres of him stand in one air. What is far above the eye goes up into the haze and what is far below it
// goes down into it: from the water his crown is still a crown, but it is a crown in the sky. (Everything of this world wears this air instead of the plain one: see `tall`.)
const REX_AIR = GLSL_AIR.replace("float airAmt(vec3 wpos){", "float airPlain(vec3 wpos){").replace(
  "vec3 applyAir(",
  `float airAmt(vec3 w){
  float dy = w.y - cameraPosition.y;
  float up = max(dy - 420.0, 0.0) / 1250.0;
  float dn = max(-dy - 700.0, 0.0) / 1500.0;
  float veil = max(0.27 * (1.0 - exp(-up * sqrt(up))), 0.8 * (1.0 - exp(-dn * sqrt(dn))));
  float a = airPlain(w);
  return a + (1.0 - a) * veil;
}
vec3 applyAir(`,
);
const tall = <M extends THREE.ShaderMaterial>(m: M) => {
  m.fragmentShader = m.fragmentShader.replace(GLSL_AIR, REX_AIR);
  return m;
};
// (the air the angels of the home forest stand in here: Rex's own, dusk throughout)
const REX_ANGEL_AIR = { glsl: REX_AIR, apply: "applyAir(col, vWorld)", amount: "airAmt(vWorld)", uniforms: WORLD_U, night: { value: 0.55 } };
export const REX_PAL: GroundPalette = { a: [0.19, 0.145, 0.1], b: [0.27, 0.2, 0.13], c: [0.12, 0.1, 0.08], shore: [0.33, 0.25, 0.17], rock: [0.12, 0.095, 0.085] };

// The king, his globe and the dark sphere that holds it are measured in KS, the shells of his sky in SS, and whatever
// is laid out round him in W; what the eye knows the size of (trees, birds, angels, windows, courses of stone) is in
// plain metres and stays as small as it is: rex/shape.ts.
// the globe (R), the dark sphere that holds it (B), and the shells of the sky: all struck from one axis
export const REX = { x: REX_AT.x, z: REX_AT.z, r: 58 * KS, bulb: 82 * KS, portal: 62 * KS };
const REX_CENTRE: V3 = [REX.x, 0, REX.z];
const DROP = 197 * SS; // the shells' common centre lies this far under the water
const SHELLS = [321 * SS, 379 * SS, 405 * SS];
const DARK: V3 = [0.045, 0.037, 0.031];
const DARK_TOP: V3 = [0.085, 0.07, 0.056];
const PALE: V3 = [0.62, 0.5, 0.4];
const GILT: V3 = [0.95, 0.68, 0.36];
const FIRE: V3 = [1.0, 0.6, 0.26];

// the king's outline, as [radius, height above the water]
const KING0 = REX_KING;
// his radius at a height (sketch units): for whatever is set on him
const kingRad = (y: number) => (y < 119 ? 48.3 : y < 167 ? 49 + 13 * Math.sin(((y - 119) / 48) * Math.PI) : y < 216 ? 41.3 : 55);
const KING = KING0.map(([r, y]): [number, number] => [r * KS, y * KS]);
const DECK = 236 * KS;
// (his face: this far to either hand of the front of his neck the stone is left bare for it, radians)
const FACE = 0.76;
// his half-width at a height, for the water's mirror of him
const kingGLSL = `float kingR0(float y){ return y < 60.0 ? 0.0 : y < 119.0 ? 49.0 : y < 167.0 ? 49.0 + 13.0 * sin((y - 119.0) / 48.0 * 3.1416) : y < 222.0 ? 41.0 : y < 236.0 ? 55.0 : y < 258.0 ? 24.0 : 0.0; }
float kingR(float y){ return kingR0(y / ${KS.toFixed(1)}) * ${KS.toFixed(1)}; }`;


// Painted stone at the size he is. Every mark is drawn in the sketch's own units (world metres / KS), so a tower
// 100 m across carries the same camouflage of olive, grey-green and rose as the king himself, laid by three planes
// (never stretched down a wall), with the long upright strokes of the pastel over it and courses of dressed stone
// whose lines go out before they could shimmer. The deck is paved in rings and spokes inlaid with gilt.
const STONE_GLSL = /* glsl */ `
float gLamp;
float gBare = 0.0; // (1: undressed stone, no courses and no windows)
float st3(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.0) * 0.3 + vnoise(p * 4.3 + 13.0) * 0.15; }
vec3 stoneAlb(vec3 P, vec3 n, vec3 base){
  vec3 w = pow(abs(n), vec3(5.0)); w /= (w.x + w.y + w.z);
  float blot = 0.0; float blot2 = 0.0; float stroke = 0.0;
  if (w.x > 0.02) { blot += w.x * st3(P.zy * 0.05 + 1.0); blot2 += w.x * st3(P.zy * 0.13 + 5.0); stroke += w.x * (vnoise(vec2(P.z * 0.55, P.y * 0.05)) * 0.6 + vnoise(vec2(P.z * 1.7 + 3.0, P.y * 0.16)) * 0.4); }
  if (w.z > 0.02) { blot += w.z * st3(P.xy * 0.05 + 9.0); blot2 += w.z * st3(P.xy * 0.13 + 2.0); stroke += w.z * (vnoise(vec2(P.x * 0.55 + 4.0, P.y * 0.05)) * 0.6 + vnoise(vec2(P.x * 1.7, P.y * 0.16 + 3.0)) * 0.4); }
  if (w.y > 0.02) { blot += w.y * st3(P.xz * 0.05 + 4.0); blot2 += w.y * st3(P.xz * 0.13 + 8.0); stroke += w.y * (vnoise(P.xz * 0.5) * 0.6 + vnoise(P.xz * 1.6 + 3.0) * 0.4); }
  // camouflage: dark olive stone with grey-green and rose-umber blotches, as in the painting's body
  vec3 c = base * mix(0.8, 1.35, smoothstep(0.3, 0.7, blot2));
  c = mix(c, vec3(0.085, 0.095, 0.062), smoothstep(0.5, 0.62, blot) * 0.85);
  c = mix(c, vec3(0.15, 0.165, 0.14), smoothstep(0.56, 0.7, blot2) * smoothstep(0.45, 0.6, blot) * 0.7);
  c = mix(c, vec3(0.2, 0.135, 0.12), smoothstep(0.64, 0.76, blot + (blot2 - 0.5) * 0.4) * 0.55);
  c *= 0.82 + (stroke - 0.5) * 0.5;
  gLamp = 0.0;
  // courses of dressed stone up the walls, twelve metres high, offset row on row, each block a shade of its own; and
  // over them the great storeys he was drawn with, which are all that is left of them from far off
  float side = 1.0 - smoothstep(0.35, 0.7, abs(n.y));
  float along = P.x * w.z + P.z * w.x;
  float dEye = length(vWorld - cameraPosition);
  for (int i = 0; i < 2; i++) {
    float ch = i == 0 ? ${(12 / KS).toFixed(4)} : 5.0;
    float k = i == 0 ? 1.0 : 0.4;
    float cy = P.y / ch; float row = floor(cy);
    float bx = along / (ch * 2.2) + row * 0.5; float bi = floor(bx);
    float aa = max(fwidth(cy), fwidth(bx)) * 1.2;
    float fade = (1.0 - smoothstep(0.12, 0.4, aa)) * k * (1.0 - gBare);
    if (fade <= 0.0) continue;
    float lineY = smoothstep(0.035 + aa, 0.0, min(fract(cy), 1.0 - fract(cy)));
    float lineX = smoothstep(0.03 + aa, 0.0, min(fract(bx), 1.0 - fract(bx)));
    float blk = hash12(vec2(bi, row));
    if (i == 0) {
      // a window here and there in the courses, more of them in some storeys than in others: an opening four metres
      // high with a round head and a lamp in the room behind it
      float room = step(0.8 - 0.22 * vnoise(vec2(bi * 0.09, row * 0.31)), hash12(vec2(bi + 7.0, row * 1.7)));
      vec2 q = vec2((fract(bx) - 0.5) * 26.4, (fract(cy) - 0.46) * 12.0);
      float hd = max(abs(q.x) - 1.15, max(-2.2 - q.y, q.y > 1.0 ? length(vec2(q.x, q.y - 1.0)) - 1.15 : -1.0));
      float pw = max(fwidth(along) * ${KS.toFixed(2)}, 0.15);
      float open = 1.0 - smoothstep(-pw, pw, hd);
      gLamp = room * open * (1.0 - smoothstep(0.55, 0.9, side < 0.5 ? 1.0 : 0.0)) * (0.55 + 0.45 * hash12(vec2(bi, row + 31.0))) * (1.0 - smoothstep(1400.0, 2600.0, dEye));
      gLamp *= 1.0 - smoothstep(0.22, 0.42, abs(n.y)); // (in upright walls only)
      // (its reveal, cut into the stone, whether anyone is in or not)
      float jamb = (1.0 - smoothstep(0.0, 1.0 + pw, hd)) * (1.0 - open) * step(0.45, hash12(vec2(bi + 7.0, row * 1.7)));
      c *= 1.0 - 0.45 * jamb * fade;
    }
    c *= 1.0 + (blk - 0.5) * 0.5 * side * fade;
    c = mix(c, c * 0.45, max(lineY, lineX * step(0.5, side)) * side * fade);
    // (the lip of each course catches the light)
    c += vec3(0.045, 0.03, 0.02) * smoothstep(0.9, 1.0, fract(cy)) * side * fade;
  }
  // and the chalk itself, in metres: strokes a few metres wide, and the tooth of the ground under them close to
  float nearK = 1.0 - smoothstep(180.0, 900.0, dEye);
  if (nearK > 0.0) {
    vec2 m = vec2(along, P.y) * ${KS.toFixed(3)};
    float st = vnoise(m * vec2(0.16, 0.012)) * 0.6 + vnoise(m * vec2(0.5, 0.04) + 9.0) * 0.4;
    float tooth = vnoise(m * vec2(1.1, 0.7) + 3.0);
    c *= 1.0 + ((st - 0.5) * 0.5 + (tooth - 0.5) * 0.35 * (1.0 - smoothstep(60.0, 320.0, dEye))) * nearK;
  }
  return c;
}`;
const patchStone = (m: THREE.ShaderMaterial) => {
  m.fragmentShader = m.fragmentShader
    .replace(GLSL_AIR, REX_AIR)
    .replace("void main(){", `${STONE_GLSL}\nvoid main(){`)
    .replace("vec3 alb = vCol.rgb * (1.0 + (dab - 0.5) * 0.34 * uDab);", `vec3 alb = mix(stoneAlb(vLocal / ${KS.toFixed(2)}, n, vCol.rgb), vCol.rgb * (1.0 + (dab - 0.5) * 0.3), clamp(vCol.a * 1.6, 0.0, 1.0));`)
    .replace("col = applyAir(col, vWorld);", `gLamp *= 1.0 - step(${(DECK - 2).toFixed(1)}, vWorld.y) * (1.0 - step(${(DECK + 12).toFixed(1)}, vWorld.y));\n        col += vec3(1.0, 0.66, 0.32) * gLamp * (1.0 - clamp(vCol.a * 4.0, 0.0, 1.0)) * 0.9;\n        col = applyAir(col, vWorld);`);
  return m;
};

const GLOBE_GLSL = /* glsl */ `
vec3 globeAlb(vec3 q){
  // lands and seas of a dark world: broad pale shapes with torn edges
  vec2 uv = vec2(atan(q.z, q.x) * 1.4, q.y * 2.2);
  float land = fbm(uv * 1.5 + 3.0) * 0.7 + fbm(uv * 4.5 + 9.0) * 0.3;
  float m = smoothstep(0.46, 0.55, land + (vnoise(uv * 31.0) - 0.5) * 0.05);
  // (the drag of the chalk over it, so that near to it is a drawn thing still and not a smooth one)
  return (0.78 + 0.3 * vnoise(uv * vec2(9.0, 60.0)) + 0.14 * vnoise(uv * vec2(70.0, 190.0))) * mix(vec3(0.028, 0.036, 0.062), mix(vec3(0.58, 0.43, 0.36), vec3(0.33, 0.4, 0.27), smoothstep(0.55, 0.75, land)), m);
}`;

function makeGlobeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...SKY_U, ...WORLD_U },
    vertexShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vN;
      void main(){ vLocal = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vN;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      ${REX_AIR}
      ${GLOBE_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 q = normalize(vLocal);
        vec3 alb = globeAlb(q);
        float lit = clamp(dot(n, uKeyDir) * 0.6 + 0.4, 0.0, 1.0);
        vec3 col = alb * (uSkyCol * (0.75 + 0.25 * n.y) + uKeyCol * lit * 0.45);
        // the blade's light on the faces it stands before
        float face = abs(q.z);
        col += vec3(1.0, 0.8, 0.52) * exp(-q.x * q.x * 22.0) * face * face * (0.16 + 0.5 * alb.r) * glowK() * step(0.0, q.z);
        col += vec3(0.5, 0.36, 0.22) * pow(1.0 - abs(dot(n, V)), 3.0) * 0.22;
        col = applyAir(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// The king: dark stone, and on each of his four faces the paler king within,
// drawn in drifting patches of rose and olive like the sky seen through him.
function makeKingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...SKY_U, ...WORLD_U },
    vertexShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vN;
      void main(){ vLocal = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vN;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      ${REX_AIR}
      ${STONE_GLSL}
      void main(){
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 V = normalize(cameraPosition - vWorld);
        // (in the sketch's own units: the king is drawn at one size and built at another)
        vec3 L = vLocal / ${KS.toFixed(1)};
        float y = L.y;
        // (the paler king is drawn on his front and on his back; from the side he is all dark stone)
        bool front = L.z > 0.0;
        float s = L.x;
        float u = abs(s);
        // the inner king: a body in two stages, two small towers and a crown
        float w = y < 132.0 ? 27.0 : 23.0;
        float soft = clamp(fwidth(s) * 1.5, 0.05, 0.5);
        w += (vnoise(vec2(y * 1.7, 3.0)) - 0.5) * 0.5 + (vnoise(vec2(y * 9.0, 8.0)) - 0.5) * 0.16;
        float body = (1.0 - smoothstep(w - soft, w + soft, u)) * smoothstep(73.0, 74.0, y) * (1.0 - smoothstep(165.5, 166.5, y));
        float tw = abs(u - 19.5);
        float tower = (1.0 - smoothstep(3.0, 3.6, tw)) * step(165.5, y) * (1.0 - smoothstep(-0.4, 0.4, y - 172.0 + max(tw - 0.4, 0.0) * 1.9 - 4.6));
        float zig = abs(fract(u * 0.36) - 0.5) * 2.0;
        float crown = (1.0 - smoothstep(8.6, 9.2, u)) * step(165.5, y) * (1.0 - smoothstep(-0.3, 0.3, y - 172.5 - zig * 3.4));
        float m = max(body, max(tower, crown)) * smoothstep(0.35, 0.8, abs(normalize(L.xz).y));
        // patches of cloud, long and level (laid along the arc of his side, never stretched across it)
        float arc = atan(L.x, L.z) * 49.0;
        vec2 pc = vec2(arc * 0.035 + (front ? 0.0 : 17.0), y * 0.1);
        float c1 = fbm(pc + 3.0);
        float c2 = fbm(pc * 1.9 + 11.0);
        vec3 inner = mix(vec3(0.17, 0.23, 0.15), vec3(0.56, 0.4, 0.36), smoothstep(0.4, 0.58, c1));
        inner = mix(inner, vec3(0.1, 0.12, 0.19), smoothstep(0.54, 0.66, c2) * 0.85);
        inner = mix(inner, vec3(0.5, 0.48, 0.4), smoothstep(0.62, 0.7, c1 + (c2 - 0.5) * 0.3) * 0.3);
        inner *= mix(1.0, 0.72, smoothstep(134.0, 131.0, y) * smoothstep(127.0, 131.0, y));
        // the long upright strokes of the pastel, and a fine tooth
        float hatch = vnoise(vec2(arc * 0.9, y * 0.05)) * 0.55 + vnoise(vec2(arc * 3.3, y * 0.22 + 5.0)) * 0.3 + vnoise(vec2(arc * 9.0, y * 0.9)) * 0.15;
        inner *= 0.86 + hatch * 0.3;
        // (and close to, the same strokes again at the size of a hand's: metres, not his own great unit)
        inner *= 1.0 + (vnoise(vec2(arc, y * 0.08) * ${(KS * 0.2).toFixed(3)}) - 0.5) * 0.5 * (1.0 - smoothstep(200.0, 1000.0, length(vWorld - cameraPosition)));
        // (his face is a relief cut from one stone: no courses in it, only the long level clouds the painting lays over his dark height)
        float onFace = step(0.0, L.z) * step(173.0, y) * step(y, 217.0) * (1.0 - smoothstep(30.0, 33.0, abs(atan(L.x, L.z)) * 41.0));
        bool cut = onFace > 0.5;
        gBare = onFace;
        vec3 dark = stoneAlb(cut ? vec3(atan(L.x, L.z) * 41.0, y, 41.0) : L, cut ? vec3(0.0, 0.0, 1.0) : n, vec3(0.052, 0.049, 0.036));
        // the deck: flagged in rings and spokes, a thread of gilt between
        float onDeck = smoothstep(0.88, 0.97, n.y) * step(234.0, y);
        float rr = length(L.xz);
        float ang = atan(L.x, L.z);
        float daa = fwidth(rr) * 1.4;
        float ring = smoothstep(0.35 + daa, 0.0, abs(fract(rr / 11.0 - 0.5) - 0.5) * 11.0);
        float spoke = smoothstep(0.3 + daa, 0.0, abs(fract(ang * 12.0 / 3.14159 + 0.5) - 0.5) * rr * 0.26) * step(11.0, rr);
        float flag = hash12(floor(vec2(rr / 1.5, ang * 24.0)));
        vec3 deck = dark * (0.8 + flag * 0.7) * mix(vec3(1.0), vec3(1.5, 1.35, 1.05), 0.4);
        deck = mix(deck, vec3(0.95, 0.68, 0.36) * 0.5, max(ring * step(rr, 53.0), spoke) * (1.0 - smoothstep(0.1, 0.5, daa)));
        dark = mix(dark, deck, onDeck);
        vec3 alb = mix(dark, inner, m * (1.0 - onDeck));
        // (his face is bare stone: the hollows of it hold shadow, its edges the light, and under each closed lid runs one
        // thin line of light, as from under a door)
        gLamp *= 1.0 - onFace;
        float slit = 0.0;
        if (onFace > 0.0) {
          vec2 lv = vec2(atan(L.x, L.z) * 41.0, y);
          float drift = vnoise(vec2(lv.x * 0.05, lv.y * 0.2) + 21.0) * 0.6 + vnoise(vec2(lv.x * 0.13, lv.y * 0.55) + 4.0) * 0.4;
          vec3 cloud = mix(vec3(0.034, 0.042, 0.046), vec3(0.074, 0.08, 0.06), smoothstep(0.34, 0.62, drift));
          cloud = mix(cloud, vec3(0.115, 0.084, 0.076), 0.7 * smoothstep(0.56, 0.7, vnoise(vec2(lv.x * 0.07 + 3.0, lv.y * 0.15 + 40.0))));
          // (the drag of the chalk, level, a few metres wide)
          float drag = vnoise(vec2(lv.x * 0.3, lv.y * 3.1)) * 0.6 + vnoise(vec2(lv.x * 1.1, lv.y * 9.0) + 6.0) * 0.4;
          alb = mix(alb, cloud, 0.85 * onFace) * (1.0 + (drag - 0.5) * 0.24 * onFace);
          vec2 fq = vec2(abs(atan(L.x, L.z)) * 41.0, y);
          vec2 e = (fq - vec2(12.6, 203.6)) / vec2(11.0, 3.4);
          float sh = 0.62 * (1.0 - smoothstep(0.3, 1.2, length(e)));
          // under the nose, between the lips, under the lower lip
          sh = max(sh, 0.5 * (1.0 - smoothstep(0.2, 1.1, length((fq - vec2(0.0, 185.9)) / vec2(7.0, 1.7)))));
          float ym = 182.3 + 0.012 * fq.x * fq.x;
          sh = max(sh, 0.8 * (1.0 - smoothstep(0.1, 0.55, abs(y - ym))) * (1.0 - smoothstep(7.5, 10.5, fq.x)));
          sh = max(sh, 0.4 * (1.0 - smoothstep(0.2, 1.1, length((fq - vec2(0.0, 178.7)) / vec2(7.0, 1.3)))));
          // the line where the lids meet, hanging a little
          float yl = 198.3 + 0.028 * (fq.x - 12.8) * (fq.x - 12.8);
          float lid = 1.0 - smoothstep(6.6, 7.6, abs(fq.x - 12.8));
          sh = max(sh, 0.85 * (1.0 - smoothstep(0.15, 0.62, abs(y - yl))) * lid);
          float fw = max(fwidth(y), 0.02);
          slit = ((1.0 - smoothstep(0.07, 0.07 + fw, abs(y - yl + 0.05))) * 0.62 + 0.13 * exp(-abs(y - yl + 0.05) * 1.6)) * (1.0 - smoothstep(4.2, 7.6, abs(fq.x - 12.8)));
          alb *= 1.0 - sh * onFace;
          alb *= 1.0 + 0.4 * onFace;
        }
        // the foot of him stands in the shade of the water and of his own sphere
        float ao = mix(0.5, 1.0, smoothstep(30.0, 130.0, y));
        float lit = clamp(dot(n, uKeyDir) * 0.6 + 0.4, 0.0, 1.0);
        // (the key warms the faces turned to it; the shade side takes the cool of the sky)
        vec3 col = alb * (uSkyCol * (0.75 + 0.3 * n.y) * ao + vec3(0.02, 0.026, 0.045) + uKeyCol * lit * lit * 0.62 * mix(1.0, ao, 0.5));
        // (the glow of the shells lies on his face, from high on one side: it is what models it)
        col += alb * vec3(1.0, 0.78, 0.6) * onFace * (0.1 + 1.15 * pow(max(dot(n, normalize(vec3(-0.62, 0.5, 0.6))), 0.0), 1.6)) * mix(1.0, 0.6, uNight);
        // the inner king keeps a little light of his own, so he reads at dusk
        col += inner * m * 0.16 * glowK() * 2.0;
        // a thin warm line on the edge of the form against the sky, as he outlined things
        col += vec3(0.3, 0.2, 0.11) * pow(1.0 - abs(dot(n, V)), 4.0) * (1.0 - m) * 0.6;
        col += vec3(1.0, 0.66, 0.32) * (gLamp * (1.0 - onDeck) * 0.9 + slit * 1.1);
        // he is so tall the air between the eye and his crown turns cool: far is hazier and bluer
        col = applyAir(col, vWorld);
        col = mix(col, uHorizon * vec3(0.62, 0.66, 0.92) + vec3(0.02, 0.025, 0.05), smoothstep(${(300 * W).toFixed(1)}, ${(2400 * W).toFixed(1)}, length(vWorld - cameraPosition)) * 0.45);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// A shell of the sky, seen from within (and, from outside, through its near
// side): 0 the pale cloud with far mountains at its foot, 1 the dark where
// the comets ride, 2 the pale shell of wings.
function makeShellMaterial(kind: 0 | 1 | 2) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: { ...SKY_U, ...WORLD_U },
    vertexShader: /* glsl */ `varying vec3 vLocal; varying vec3 vWorld; varying vec2 vAxis; void main(){ vLocal = position; vAxis = modelMatrix[3].xz; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vLocal; varying vec3 vWorld; varying vec2 vAxis;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      ${REX_AIR}
      float f3(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.0) * 0.3 + vnoise(p * 4.3 + 13.0) * 0.15; }
      // the pattern along the shell at an angle round it and a height above the water
      vec4 paint(float az, float h){
        ${
          kind === 0
            ? `float n = f3(vec2(az * 3.6, h * 0.085) + 2.0);
               float n2 = f3(vec2(az * 9.0, h * 0.16) + 9.0);
               vec3 c = mix(vec3(0.5, 0.35, 0.32), vec3(0.68, 0.49, 0.44), smoothstep(0.3, 0.7, n2));
               c = mix(c, vec3(0.2, 0.22, 0.14), smoothstep(0.46, 0.62, n) * 0.8);
               c = mix(c, vec3(0.24, 0.32, 0.22), smoothstep(0.5, 0.7, n2) * smoothstep(0.4, 0.52, n) * 0.6);
               // far mountains at its foot, grey-violet, their feet in mist
               float ridge = 16.0 + 30.0 * f3(vec2(az * 7.0, 3.0)) + 9.0 * vnoise(vec2(az * 31.0, 5.0));
               float mt = 1.0 - smoothstep(-1.5, 1.5, h - ridge);
               c = mix(c, mix(vec3(0.32, 0.31, 0.42), vec3(0.17, 0.18, 0.28), smoothstep(0.0, ridge, h)), mt * 0.9);
               return vec4(c, 0.93);`
            : kind === 1
              ? `float n = f3(vec2(az * 5.0 + f3(vec2(az * 3.0, h * 0.03)) * 1.6, h * 0.09) + 5.0);
               float hatch = vnoise(vec2(az * 40.0, h * 0.2));
               vec3 c = vec3(0.042, 0.046, 0.072) * (0.8 + 0.4 * hatch);
               // long curls of paler cloud
               float curl = smoothstep(0.5, 0.57, n) * (1.0 - smoothstep(0.6, 0.74, n));
               c = mix(c, vec3(0.3, 0.22, 0.2), curl * 0.7);
               c = mix(c, vec3(0.12, 0.13, 0.1), smoothstep(0.6, 0.74, n) * 0.8);
               // comets drawn all over it: a pale head, a long thin tail streaming back up the arc
               vec2 cq = vec2(az * 9.0, h * 0.016); vec2 cc = floor(cq); float ch = hash12(cc + 4.0);
               vec2 cf = fract(cq) - vec2(0.3 + 0.4 * ch, 0.3 + 0.4 * hash12(cc + 9.0));
               float sg = az > 0.0 ? 1.0 : -1.0;
               float head = smoothstep(0.045, 0.015, length(cf * vec2(1.0, 0.5)));
               float tail = smoothstep(0.014, 0.0, abs(cf.y - abs(cf.x) * 0.3)) * step(0.0, -cf.x * sg) * smoothstep(0.5, 0.0, abs(cf.x));
               c += vec3(1.0, 0.78, 0.56) * (head * 1.3 + tail * 0.45) * step(0.45, ch);
               return vec4(c, 0.94);`
              : `// wings: a few rows of long soft feathers, each row shifted half a feather, lost in cloud here and there
               float row = h * 0.034 + f3(vec2(az * 1.5, 1.0)) * 0.8;
               float fx = az * 15.0 + floor(row) * 0.5;
               vec2 fq = vec2(fract(fx) - 0.5, fract(row));
               float feather = smoothstep(0.56, 0.2, length(vec2(fq.x * 1.25, fq.y - 0.08)));
               float n = f3(vec2(az * 3.0, h * 0.07) + 8.0);
               vec3 c = mix(vec3(0.34, 0.3, 0.32), vec3(0.72, 0.56, 0.5), feather * smoothstep(0.3, 0.6, n));
               c = mix(c, vec3(0.18, 0.2, 0.26), smoothstep(0.56, 0.7, 1.0 - n) * 0.55);
               // and winged figures standing in rows among the feathers, as he drew them all over the upper air: a long
               // robe wide at the hem, a head in a ring of light, two tall wings spread from the shoulders with the
               // feathers drawn in them; every edge as wide as the pixel that draws it
               float arow = floor(h * 0.036);
               vec2 aq = vec2(az * 22.0 + arow * 0.5, h * 0.036); vec2 ac = floor(aq); vec2 af = fract(aq) - 0.5;
               float aaw = (fwidth(aq.x) + fwidth(aq.y)) * 0.7;
               float pick = step(0.38, hash12(ac + 2.0)) * (1.0 - smoothstep(0.25, 0.6, aaw));
               float robeW = mix(0.13, 0.045, smoothstep(-0.42, 0.18, af.y));
               float robe = (1.0 - smoothstep(robeW - aaw, robeW + aaw, abs(af.x))) * step(-0.42, af.y) * step(af.y, 0.2);
               float hd = length(vec2(af.x, af.y - 0.27));
               float head = 1.0 - smoothstep(0.045 - aaw, 0.045 + aaw, hd);
               float nimbus = 1.0 - smoothstep(0.01, 0.01 + aaw * 1.5, abs(hd - 0.09));
               vec2 wv = vec2(abs(af.x) - 0.05, af.y - 0.08);
               vec2 wr = vec2(wv.x * 0.82 - wv.y * 0.57, wv.x * 0.57 + wv.y * 0.82);
               float along = wr.y / 0.36;
               float across = wr.x / (0.075 * sin(clamp(along, 0.0, 1.0) * 3.1416) + 0.006);
               float wing = (1.0 - smoothstep(0.8, 1.1, abs(across))) * step(0.0, along) * step(along, 1.0);
               float plume = 0.72 + 0.28 * sin(across * 7.0 + along * 5.0);
               c = mix(c, vec3(0.93, 0.8, 0.68), max(max(robe, head), wing * plume) * pick * 0.85);
               c += vec3(1.0, 0.8, 0.52) * nimbus * pick * 0.45;
               return vec4(c, 0.9);`
        }
      }
      void main(){
        vec3 q = normalize(vLocal);
        // (the pattern is drawn in the sketch's units: the shells are built SS times larger)
        float h = (vLocal.y - ${DROP.toFixed(1)}) / ${SS.toFixed(2)};
        float az = atan(q.x, q.z);
        // the seam lies behind the king: the pattern is carried across it
        vec4 p = paint(az, h);
        float seam = smoothstep(2.6, 3.1, abs(az));
        if (seam > 0.0) p = mix(p, paint(az - sign(az) * 6.2832, h), seam * 0.5);
        vec3 col = p.rgb * (uSkyCol * 1.25 + vec3(0.2, 0.175, 0.16) + uHorizon * 0.22);
        float dist = length(vWorld - cameraPosition);
        // it thins to nothing where the plane goes through it, and its foot stands in the sea's mist
        float a = p.a * smoothstep(300.0, 2000.0, dist) * smoothstep(-2.0, 30.0, h) * (1.0 - airAmt(vWorld) * 0.55) * exp(-dist * uMist * 1.5) * (1.0 - smoothstep(${(2500 * W).toFixed(1)}, ${(2950 * W).toFixed(1)}, dist));
        // (the near side of a shell never lies over him: from without, the sky opens round the king)
        vec2 rd = vWorld.xz - cameraPosition.xz; float rl = max(length(rd), 1.0); rd /= rl;
        float past = dot(vAxis - cameraPosition.xz, rd);
        float miss = length(cameraPosition.xz + rd * past - vAxis);
        a *= 1.0 - (1.0 - smoothstep(-400.0, 100.0, rl - past)) * (1.0 - smoothstep(${(64 * KS).toFixed(1)}, ${(150 * KS).toFixed(1)}, miss));
        if (a < 0.004) discard;
        // atmospheric perspective at this size: the far shells go hazier and bluer, the near ones keep their paint
        vec3 c2 = applyAir(col, vWorld);
        c2 = mix(c2, uHorizon * vec3(0.6, 0.66, 0.95) + vec3(0.03, 0.035, 0.07), smoothstep(${(500 * W).toFixed(1)}, ${(2600 * W).toFixed(1)}, dist) * 0.6);
        gl_FragColor = vec4(c2, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// a thin moon: the sliver left between two circles
function crescent(R: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, -Math.PI * 0.62, Math.PI * 0.62, false);
  const d = R * 0.42;
  const r2 = Math.hypot(R * Math.cos(Math.PI * 0.62) - d, R * Math.sin(Math.PI * 0.62));
  const a2 = Math.atan2(R * Math.sin(Math.PI * 0.62), R * Math.cos(Math.PI * 0.62) - d);
  s.absarc(d, 0, r2, a2, -a2, true);
  return new THREE.ShapeGeometry(s, 40);
}

// Cloud that hangs on him: collars of drawn mist round his waist, his breast and his neck, each a band that stands a
// little off the wall and follows it round, so that it never cuts into him; level streaks, gold where the light finds
// them and violet beneath, creeping round him so slowly that it is seen only by looking twice. Three bands and one
// draw, and no wider than themselves: the cheapest cloud there is, and it is these that say how high he goes.
// [height of its foot, height of its head, distance from his axis at the foot, in the middle, at the head] (u)
const COLLARS: [number, number, number, number, number][] = [
  [84, 116, 55.5, 57, 55],
  [140, 172, 65, 66.5, 60],
  [196, 226, 48, 52, 57],
];
function collarGeometry(seg: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rows = 6;
  COLLARS.forEach(([y0, y1, r0, rm, r1], c) => {
    const b = pos.length / 3;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const r = (1 - v) * (1 - v) * r0 + 2 * v * (1 - v) * (2 * rm - (r0 + r1) / 2) + v * v * r1;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2 - Math.PI;
        pos.push(Math.sin(a) * r * KS, (y0 + (y1 - y0) * v) * KS, Math.cos(a) * r * KS);
        uv.push(a, v + c * 2);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < seg; i++) {
        const q = b + j * (seg + 1) + i;
        idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function makeCollarMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...SKY_U, ...WORLD_U },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; void main(){ vUv = uv; vN = normal; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      ${REX_AIR}
      float drift(float az, float y, float c){ return fbm(vec2(az * 3.1 + uTime * 0.004 * (c - 0.6) + c * 13.0, y * 0.0075 + c * 5.0)) * 0.72 + vnoise(vec2(az * 17.0 - uTime * 0.01, y * 0.034 + c * 3.0)) * 0.28; }
      void main(){
        vec3 dv = cameraPosition - vWorld; float dist = length(dv);
        float graze = smoothstep(0.04, 0.42, dot(normalize(vN), dv / dist));
        float c = floor(vUv.y * 0.5); float v = vUv.y - c * 2.0;
        if (c > 1.5) graze *= smoothstep(1.15, 1.7, abs(vUv.x)); // (none before his face)
        float shape = smoothstep(0.0, 0.42, v) * (1.0 - smoothstep(0.5, 1.0, v));
        float a = graze * shape * smoothstep(40.0, 330.0, dist);
        if (a < 0.01) discard;
        float n = drift(vUv.x, vWorld.y, c);
        // (the seam lies behind him: the streaks are carried across it)
        float seam = smoothstep(2.6, 3.14, abs(vUv.x)) * 0.5;
        if (seam > 0.0) n = mix(n, drift(vUv.x - sign(vUv.x) * 6.28318, vWorld.y, c), seam);
        float body = smoothstep(0.62 - 0.3 * shape, 0.86 - 0.24 * shape, n + 0.06);
        a *= body * 0.92;
        if (a < 0.01) discard;
        float up = smoothstep(0.1, 0.8, v + (n - 0.5) * 1.6);
        float lit = clamp(dot(normalize(vN), uKeyDir) * 0.6 + 0.4, 0.0, 1.0);
        vec3 col = mix(vec3(0.3, 0.29, 0.42) * uSkyCol * 1.25, vec3(0.85, 0.62, 0.54) * (uSkyCol * 1.2 + uKeyCol * 0.55 * lit), up);
        col = mix(col, airCol(-dv / dist), airAmt(vWorld) * 0.8);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Cloud lying in the air round him, drawn as the painting's is: long level streaks laid over one another, never heaps.
// Each bank is one low wide quad that turns to face the eye about its own upright, so that seen from beside it is a
// line of cloud and it covers very little of the frame.
type Bank = { p: V3; w: number; h: number; seed: number };
function bankGeometry(list: Bank[]) {
  // (far ones first, as seen from the way in)
  const sorted = [...list].sort((a, b) => a.p[2] - b.p[2]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap((c) => [...c.p, c.w])), 4));
  g.setAttribute("aPar", new THREE.InstancedBufferAttribute(new Float32Array(sorted.flatMap((c) => [c.h, c.seed])), 2));
  g.instanceCount = sorted.length;
  return g;
}
function makeBankMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { ...SKY_U, ...WORLD_U },
    vertexShader: /* glsl */ `
      attribute vec4 aPos; attribute vec2 aPar; uniform float uTime;
      varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vA; varying vec2 vM;
      void main(){
        vec3 c = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz;
        c.xz += vec2(sin(uTime * 0.011 + aPar.y * 40.0), cos(uTime * 0.009 + aPar.y * 23.0)) * aPos.w * 0.06;
        vec3 dv = c - cameraPosition; float d = length(dv);
        vec3 side = normalize(vec3(-dv.z, 0.0, dv.x));
        // (it leans to the eye only a little from upright, so from above it lies down rather than standing up)
        vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), cross(side, dv / d), 0.7));
        vWorld = c + side * position.x * aPos.w * 0.5 + up * position.y * aPar.x;
        vUv = position.xy; vM = position.xy * vec2(aPos.w * 0.5, aPar.x); vSeed = aPar.y;
        vA = smoothstep(aPos.w * 0.35, aPos.w * 1.3 + 200.0, d) * (1.0 - smoothstep(6500.0, 9500.0, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        if (vA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vA; varying vec2 vM;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      ${REX_AIR}
      void main(){
        float edge = 1.0 - dot(vUv * vec2(1.0, 0.95), vUv * vec2(1.0, 0.95));
        if (edge <= 0.0) discard;
        vec2 q = vM * vec2(0.0034, 0.017) + vSeed * 53.0;
        float n = fbm(q + vec2(uTime * 0.004, 0.0)) * 0.7 + vnoise(q * vec2(4.6, 3.2) + 3.0) * 0.3;
        float e = n + edge * 0.62 - 0.72;
        float a = smoothstep(0.0, 0.3, e) * vA * 0.9;
        if (a < 0.01) discard;
        float up = smoothstep(-0.35, 0.55, vUv.y + (n - 0.5) * 2.2);
        vec3 dir = normalize(vWorld - cameraPosition);
        vec3 col = mix(vec3(0.33, 0.31, 0.44) * uSkyCol * 1.25, vec3(0.85, 0.62, 0.54) * (uSkyCol * 1.2 + uKeyCol * 0.42), up);
        col += mix(uGlow, uKeyCol, 0.35) * pow(max(dot(dir, uSunDir), 0.0), 5.0) * (1.0 - smoothstep(0.0, 0.4, e)) * 0.5;
        col = mix(col, airCol(dir), airAmt(vWorld) * 0.8);
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// The low islands before him, each a small piece of the land's own height field (worlds/kit.ts would lay a net of a
// hundred thousand triangles over a sea floor nobody sees)
function islesGeometry() {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = 26;
  for (const [cx, cz, rad] of REX_ISLES) {
    const b = pos.length / 3;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = cx + (i / n - 0.5) * rad * 2.6;
        const z = cz + (j / n - 0.5) * rad * 2.6;
        pos.push(x, heightAt(def.terrain!, x, z), z);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const q = b + j * (n + 1) + i;
        idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// how far from his axis the face of him is at a height, his buttresses and pilasters with him (u)
const faceR = (y: number) => (y < 116 ? 52 : y < 172 ? kingRad(y) + 0.4 : y < 216 ? 43.1 : 56);

// His face. The painting gives him none, only a crown and a dark height, so this is no portrait: it is a relief in the
// stone of his neck, as the towers of the East have theirs: a broad calm face with its eyes
// closed. How far the stone stands out of the wall at a place (u across from the middle, u up from the water).
const bump = (a: number, b: number, p = 1) => Math.exp(-Math.pow(a * a + b * b, p));
const ramp = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function relief(x: number, y: number) {
  const u = Math.abs(x);
  const edge = (1 - ramp(22, 30.5, u)) * ramp(173, 180, y) * (1 - ramp(212, 216, y));
  let h = 3.4 * edge;
  // the brow, one long low arch to either hand
  const yb = 206.6 + 2.2 * Math.sin((Math.min(u, 27) / 27) * Math.PI * 0.86);
  h += 2.7 * Math.exp(-(((y - yb) / (y > yb ? 3.4 : 1.7)) ** 2)) * (1 - ramp(20, 28, u));
  // the hollow of the eye, and the closed lid lying in it
  h -= 3.7 * bump((u - 12.6) / 8.6, (y - 201.6) / 4.2, 1.4);
  h += 3.0 * bump((u - 12.8) / 7.4, (y - 200.6) / 3.1, 1.5);
  // the nose
  const t = 1 - ramp(189, 208, y);
  const nk = ramp(186.2, 188.4, y) * (1 - ramp(205, 211, y));
  h += (1.8 + 5.4 * t) * nk * Math.exp(-((u / (2.1 + 2.3 * t * t)) ** 2));
  h += 2.3 * bump((u - 4.9) / 2.1, (y - 189.3) / 1.9);
  // the cheekbones, the hollows under them
  h += 1.9 * bump((u - 17.5) / 7, (y - 194) / 3.6);
  h -= 1.5 * bump((u - 17) / 6, (y - 185) / 5);
  // the mouth: two full lips, closed, a little lifted at the ends
  const ym = 182.3 + 0.012 * u * u;
  h += 2.5 * Math.exp(-((u / 9) ** 4)) * (Math.exp(-(((y - ym - 1.35) / 1.15) ** 2)) + 1.1 * Math.exp(-(((y - ym + 1.45) / 1.35) ** 2)));
  h += 2.4 * bump(u / 8, (y - 175.6) / 2.8);
  return h * Math.min(1, edge * 3) - 0.8 * (1 - Math.min(1, edge * 3));
}
function faceGeometry(nx: number, ny: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      // (closer set about the middle, where the nose and the lips are)
      const q = (i / nx) * 2 - 1;
      const x = 31 * (0.72 * q + 0.28 * q * q * q);
      const y = 173 + (43 * j) / ny;
      const a = x / 41;
      const d = (41 + relief(x, y)) * KS;
      pos.push(Math.sin(a) * d, y * KS, Math.cos(a) * d);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const q = j * (nx + 1) + i;
      idx.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// The whole of him, made part by part with a pause after each, so that it can be made a little a frame under the
// closed cloud (worlds/Worlds.tsx hands prepareRex to the plane) instead of all at once in one long frame.
function* rexSteps(props: WorldProps) {
    const r = rng(1909);
    const k = new Kit();
    const halos: Halo[] = [];
    const glows: Halo[] = [];
    // (the fires are dark from far off and come alight one after another as the plane nears the king: round the
    // foot of the first shell from the near side to the far, then up its rim from both feet to the top)
    const embers: Lamp[] = [];
    const X = REX.x;
    const Z = REX.z;

    // the dark sphere that holds the globe: open to the front and the back in a great round window
    const th0 = Math.asin(REX.portal / REX.bulb);
    const bulb = new THREE.SphereGeometry(REX.bulb, 72, 30, 0, Math.PI * 2, th0, Math.PI - 2 * th0);
    bulb.rotateX(Math.PI / 2);
    k.add(bulb, [X, 0, Z], DARK, { top: DARK_TOP });
    const pz = Math.cos(th0) * REX.bulb;
    for (const s of [-1, 1]) {
      // the window's edge: a broad dark moulding, and a thread of gilt inside it
      k.add(new THREE.TorusGeometry(REX.portal + 2.2 * KS, 2.6 * KS, 10, 120), [X, 0, Z + s * (pz - 0.6 * KS)], DARK_TOP);
      k.add(new THREE.TorusGeometry(REX.portal - 0.5 * KS, 0.34 * KS, 6, 160), [X, 0, Z + s * (pz + 0.9 * KS)], GILT, { glow: 0.85 });
    }

    // the altar before him: six-sided steps, and the blade of light that rises from them
    const bz = Z + REX.bulb + 13 * KS;
    for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry((21 - i * 3.6) * KS, (22.2 - i * 3.6) * KS, 2.3 * KS, 6), [X, (0.9 + i * 2.3) * KS, bz], [0.03, 0.025, 0.022], { top: [0.1, 0.08, 0.06], flat: true });
    const bladeY = 11.5 * KS;
    // the blade of light: a needle that rises far above the altar into the dusk
    k.add(new THREE.CylinderGeometry(0.1, 1.0 * KS, 62 * KS * 1.6, 6, 8), [X, bladeY + 31 * KS * 1.6, bz], [1.0, 0.88, 0.66], { glow: 2.4 });
    k.add(new THREE.CylinderGeometry(0.05, 0.42 * KS, 40 * KS * 1.6, 5, 4), [X, bladeY + 20 * KS * 1.6, bz], [1.0, 0.95, 0.82], { glow: 3.4 });
    for (let i = 0; i < 6; i++) glows.push({ p: [X, bladeY + (6 + i * 15) * KS, bz + 1], size: (38 - i * 5) * KS, col: [1, 0.76, 0.46], k: 0.28 - i * 0.035 });
    halos.push({ p: [X, bladeY + 2.5 * KS, bz + 1], size: 8 * KS, col: [1, 0.86, 0.6], k: 1.1 });

    yield;
    // his crown: battlements round the brow, a tower at each quarter, the crown itself, and at either hand a pale crown of flames
    // (everything on him is drawn small and many, so the eye has something to measure him by)
    const nM = props.mobile ? 150 : 400;
    for (let i = 0; i < nM; i++) {
      const a = ((i + 0.5) / nM) * Math.PI * 2;
      k.box(5.2, 9, 4, [X + Math.sin(a) * 55.4 * KS, DECK + 4.4, Z + Math.cos(a) * 55.4 * KS], DARK, { top: DARK_TOP, rot: [0, a, 0] });
      if (i % 3 === 0) k.box(5.0, 8, 4, [X + Math.sin(a) * 24.4 * KS, DECK + 14 * KS + 4, Z + Math.cos(a) * 24.4 * KS], DARK, { top: DARK_TOP, rot: [0, a, 0] });
    }
    // storeys: a walk round him every fifty metres or so, a coping that stands out of the wall and throws its line
    for (let yy = 70.2; yy < 215; yy += props.mobile ? 8.4 : 4.2) {
      if (yy > 164 && yy < 172) continue;
      const rad = kingRad(yy) * KS;
      const open = yy > 172 ? FACE : 0;
      k.add(new THREE.LatheGeometry([[rad - 6, yy * KS - 5], [rad + 5, yy * KS], [rad + 5, yy * KS + 2.4], [rad - 6, yy * KS + 2.6]].map(([a, h]) => new THREE.Vector2(a, h)), props.mobile ? 44 : 72, open, Math.PI * 2 - 2 * open), [X, 0, Z], DARK_TOP);
    }
    // watchers on his brow and his shoulders: the home forest's angels (robes that go to mist, wings that breathe), turned
    // outward, no larger than they were when he was a third of this; and two greater ones guarding the arch
    const spots: AngelSpot[] = [];
    const trees: Crown[] = [];
    const nW = props.mobile ? 6 : 12;
    for (let i = 0; i < nW; i++) {
      const a = ((i + 0.5) / nW) * Math.PI * 2;
      const top = i % 2 === 0;
      const rad = (top ? 53 : 54) * KS;
      if (top && Math.min(a, Math.PI * 2 - a) < 0.5) continue; // (the way in to the arch stays clear)
      spots.push({ x: X + Math.sin(a) * rad, y: top ? DECK : 164.2 * KS, z: Z + Math.cos(a) * rad, yaw: a, s: 20, robe: i % 4 });
    }
    {
      const G0 = gateOf("rex")!.pos;
      for (const sx of [-1, 1]) spots.push({ x: X + sx * (GATE_HALF + 105), y: DECK, z: G0.z + 40, yaw: sx * 0.35, s: 34, robe: sx > 0 ? 0 : 1 });
    }
    // and all the way up beside the way round him, balconies on corbels out of the wall, one over another as the plane
    // climbs: on each an angel looking out, a tree or two, and a lamp
    const nB = props.mobile ? 8 : 18;
    for (let i = 0; i < nB; i++) {
      const [a, , y0] = REX_ROUND[Math.round(((i + 0.35) / nB) * (REX_ROUND.length - 1))];
      const y = y0 - 0.6;
      const rad = faceR(y) * KS;
      const out = 15;
      const at = (dr: number, dy: number, da = 0): V3 => [X + Math.sin(a + da) * (rad + dr), y * KS + dy, Z + Math.cos(a + da) * (rad + dr)];
      k.add(new THREE.CylinderGeometry(24, 5, 46, 14), at(out - 10, -23), DARK, { top: DARK_TOP });
      k.add(new THREE.CylinderGeometry(26, 26, 3, 18), at(out - 10, 1), DARK_TOP);
      k.add(new THREE.TorusGeometry(25.5, 0.6, 5, 28), at(out - 10, 3.4), GILT, { glow: 0.8, rot: [Math.PI / 2, 0, 0] });
      spots.push({ ...(([x, yy, z]) => ({ x, y: yy, z }))(at(out + 2, 2)), yaw: a - 0.5, s: 9.5, robe: i % 4 });
      for (const sx of [-1, 1]) {
        trees.push({ p: at(out - 8, 2, (sx * 17) / rad), r: 2.6 + r(), h: 6.2 + r() * 2 });
        halos.push({ p: at(out + 9, 9, (sx * 12) / rad), size: 9, col: [1, 0.82, 0.54], k: 0.8 });
      }
    }
    // woods on him: along his shoulders, on the lap of the dark sphere where he rises from it, and on his brow
    const wood = (n: number, r0: number, r1: number, yOf: (rr: number) => number, clear = 0) => {
      for (let i = 0; i < n; i++) {
        // (they stand in groves, with bare stone between)
        const a = (Math.floor(r() * 17) / 17 + (r() + r() + r() - 1.5) * 0.035) * Math.PI * 2;
        const rr = r0 + r() * (r1 - r0);
        if (clear && Math.cos(a) > 0 && Math.abs(Math.sin(a) * rr * KS) < clear) continue;
        const w = 2.4 + r() * 2.2;
        trees.push({ p: [X + Math.sin(a) * rr * KS, yOf(rr) * KS - 1.5, Z + Math.cos(a) * rr * KS], r: w, h: 5 + r() * 3 });
      }
    };
    const fewer = props.mobile ? 0.4 : 1;
    wood(330 * fewer, 47.5, 54.5, (rr) => (rr < 53 ? 165 + ((53 - rr) / 6) * 3 : 162.2 + (54.5 - rr) * 1.9));
    wood(320 * fewer, 53, 64, (rr) => Math.sqrt(82 * 82 - rr * rr));
    wood(260 * fewer, 38, 50, () => 236, GATE_HALF + 130);
    // and on the islands before him, no larger
    for (const [cx, cz, rad] of REX_ISLES) {
      const n = props.mobile ? 14 : 34;
      const ga = r() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = ga + (r() - 0.5) * 2.6;
        const d = Math.sqrt(r()) * rad * 0.62;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        const y = heightAt(def.terrain!, x, z);
        if (y < 0.7) continue;
        const w = 2.2 + r() * 1.8;
        trees.push({ p: [x, y - 0.6, z], r: w, h: 5.4 + r() * 3 });
      }
    }
    {
      const [cx, cz] = REX_ISLES[0];
      spots.push({ x: cx + 26, y: heightAt(def.terrain!, cx + 26, cz + 8), z: cz + 8, yaw: 0.5, s: 6, robe: 0 });
      const [dx, dz] = REX_ISLES[1];
      spots.push({ x: dx - 22, y: heightAt(def.terrain!, dx - 22, dz + 10), z: dz + 10, yaw: -0.5, s: 6, robe: 1 });
    }
    // eight towers round his brow, the two at either hand of his face the tallest, each roofed with a spire
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
      if (i === 6) continue; // (the one at the front: the way over his brow)
      const big = i % 4 === 0 ? 1.5 : 1;
      const hi = i % 4 === 0 ? 2.2 : 1.35; // (tall enough to stand up over the edge of his brow for whoever looks from the water)
      const p: V3 = [X + Math.sin(a) * (54 - 4 * big) * KS, DECK, Z + Math.cos(a) * (54 - 4 * big) * KS];
      k.add(new THREE.CylinderGeometry(3.4 * KS * big, 3.9 * KS * big, 13 * KS * hi, 12), [p[0], p[1] + 5.5 * KS * hi, p[2]], DARK, { top: DARK_TOP });
      k.add(new THREE.CylinderGeometry(4.3 * KS * big, 3.4 * KS * big, 2 * KS, 12), [p[0], p[1] + (12 * hi + 1) * KS, p[2]], DARK_TOP);
      k.add(new THREE.ConeGeometry(4.6 * KS * big, 13 * KS * hi, 12), [p[0], p[1] + (12 * hi + 2 + 6.5 * hi) * KS, p[2]], DARK, { top: [0.5, 0.36, 0.22] });
      for (let j = 0; j < 3; j++) k.box(0.5 * KS, 1.6 * KS, 0.3, [p[0] + Math.sin(a) * 3.7 * KS * big, p[1] + (3 + j * 3) * KS * hi, p[2] + Math.cos(a) * 3.7 * KS * big], [1, 0.74, 0.4], { glow: 1.3, rot: [0, a, 0] });
    }

    // the great arch: it stands on his deck before the crown, a lancet of dressed stone as wide as the crown itself,
    // and the plane goes in at its middle (the opening is worlds/portal.tsx OPENING.rex: half width GATE_HALF, GATE_RISE
    // above the gate's height, GATE_SILL below; the stone is drawn exactly round it)
    {
      const A = GATE_HALF / 110; // (its stones, against the size it was first cut to)
      const G = gateOf("rex")!.pos;
      const wide = GATE_HALF * 1.04;
      const foot = DECK - 2;
      const spring = G.y + 2;
      const head = GATE_RISE * 1.03;
      const outline: V3[] = [[X - wide, foot, G.z]];
      outline.push([X - wide, spring, G.z]);
      for (let i = 1; i < 28; i++) {
        const th = Math.PI - (i / 28) * Math.PI;
        outline.push([X + Math.cos(th) * wide, spring + Math.sin(th) ** 0.9 * head, G.z]);
      }
      outline.push([X + wide, spring, G.z]);
      outline.push([X + wide, foot, G.z]);
      // two mouldings one over the other, the outer broad and dark, a thread of gilt in the angle of the inner
      k.tube(outline, 7.5 * A, DARK, { seg: 220, sides: 10, top: DARK_TOP });
      k.tube(outline.map((q, i): V3 => (i === 0 || i === outline.length - 1 ? [q[0] * 0.97, q[1], q[2] + 6 * A] : [X + (q[0] - X) * 0.955, G.y + (q[1] - G.y) * 0.97, q[2] + 6 * A])), 4.2 * A, DARK_TOP, { seg: 220, sides: 8 });
      k.tube(outline.map((q, i): V3 => (i === 0 || i === outline.length - 1 ? [q[0] * 0.945, q[1], q[2] + 3 * A] : [X + (q[0] - X) * 0.925, G.y + (q[1] - G.y) * 0.945, q[2] + 3 * A])), 1.1 * A, GILT, { seg: 220, sides: 5, glow: 1.3 });
      // piers either side, each a tall block of courses with a pinnacle, and a flight of steps before the whole
      for (const sx of [-1, 1]) {
        k.box(30 * A, 92 * A, 36 * A, [X + sx * (wide + 6 * A), foot + 44 * A, G.z], DARK, { top: DARK_TOP });
        k.box(36 * A, 6 * A, 42 * A, [X + sx * (wide + 6 * A), foot + 93 * A, G.z], DARK_TOP);
        k.add(new THREE.ConeGeometry(11 * A, 46 * A, 4), [X + sx * (wide + 6 * A), foot + 119 * A, G.z], DARK, { top: [0.5, 0.36, 0.22], rot: [0, Math.PI / 4, 0], flat: true });
        glows.push({ p: [X + sx * (wide + 6 * A), foot + 146 * A, G.z], size: 26 * A, col: [1, 0.8, 0.52], k: 0.5 });
        for (let j = 0; j < 4; j++) k.box(2.4 * A, 14 * A, 1, [X + sx * (wide + 6 * A), foot + (30 + j * 18) * A, G.z + 18.2 * A], [1, 0.74, 0.4], { glow: 1.2 });
      }
      for (let i = 0; i < 3; i++) k.box(2 * wide + (90 - i * 30) * A, 3 * A, (26 - i * 6) * A, [X, foot + (1.5 + i * 3) * A, G.z + (6 + i * 3) * A], DARK_TOP, { top: [0.12, 0.095, 0.07] });
      // the keystone, a crowned boss at the point of the arch
      k.add(new THREE.ConeGeometry(9 * A, 28 * A, 4), [X, G.y + head + 14 * A, G.z], DARK, { top: [0.9, 0.62, 0.32], glow: 0.14, rot: [0, Math.PI / 4, 0], flat: true });
      halos.push({ p: [X, G.y + head + 32 * A, G.z], size: 22 * A, col: [1, 0.84, 0.58], k: 0.9 });
    }
    yield;
    // great buttresses up his body and pilasters up his neck, each ending in a pinnacle: he is built, not turned
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      const sn = Math.sin(a);
      const cs = Math.cos(a);
      k.box(7 * KS, 50 * KS, 5 * KS, [X + sn * 49.5 * KS, 91 * KS, Z + cs * 49.5 * KS], DARK, { top: DARK_TOP, rot: [0, a, 0] });
      k.add(new THREE.ConeGeometry(3.4 * KS, 12 * KS, 4), [X + sn * 50.5 * KS, 122 * KS, Z + cs * 50.5 * KS], DARK_TOP, { rot: [0, a + Math.PI / 4, 0], flat: true });
      if (i !== 0 && i !== 11) k.box(4 * KS, 40 * KS, 3 * KS, [X + sn * 41.6 * KS, 195 * KS, Z + cs * 41.6 * KS], DARK, { top: DARK_TOP, rot: [0, a, 0] });
      // a tall lit lancet between each pair of pilasters
      const a2 = (i / 12) * Math.PI * 2;
      if (i > 1 && i < 11) k.box(1.3 * KS, 16 * KS, 0.4, [X + Math.sin(a2) * 41.5 * KS, 198 * KS, Z + Math.cos(a2) * 41.5 * KS], [1, 0.72, 0.4], { glow: 0.9, rot: [0, a2, 0] });
    }
    k.add(new THREE.CylinderGeometry(24.5 * KS, 23.5 * KS, 14 * KS, 36, 1, true), [X, DECK + 7 * KS, Z], DARK, { top: DARK_TOP });
    k.add(new THREE.TorusGeometry(24.2 * KS, 0.35 * KS, 6, 96), [X, DECK + 13.4 * KS, Z], GILT, { glow: 0.9, rot: [Math.PI / 2, 0, 0] });
    const nP = 28;
    for (let i = 0; i < nP; i++) {
      const a = (i / nP) * Math.PI * 2;
      // (the front of the crown stands open: the way on goes in there)
      if (Math.min(a, Math.PI * 2 - a) < 0.7) continue;
      const tall = i % 2 === 0;
      k.add(new THREE.ConeGeometry(3.1 * KS, (tall ? 54 : 32) * KS, 4), [X + Math.sin(a) * 23.6 * KS, DECK + (14 + (tall ? 27 : 16)) * KS, Z + Math.cos(a) * 23.6 * KS], [0.03, 0.024, 0.024], { top: [0.95, 0.66, 0.34], glow: 0.3, rot: [0, a + Math.PI / 4, 0], flat: true });
      if (tall) halos.push({ p: [X + Math.sin(a) * 23.6 * KS, DECK + 68.4 * KS, Z + Math.cos(a) * 23.6 * KS], size: 4.4 * KS, col: [1, 0.82, 0.56], k: 0.8 });
    }
    glows.push({ p: [X, DECK + 9 * KS, Z], size: 78 * KS, col: [0.9, 0.6, 0.32], k: 0.2 });
    for (const sx of [-1, 1]) {
      const cx = X + sx * 34 * KS;
      for (let j = 0; j < 9; j++) {
        const a = (j / 9) * Math.PI * 2;
        const tall = j % 3 === 0;
        k.add(new THREE.ConeGeometry(2.1 * KS, (tall ? 50 : 34) * KS, 4), [cx + Math.sin(a) * 5.6 * KS, DECK + (tall ? 25 : 17) * KS, Z + Math.cos(a) * 5.6 * KS], [0.92, 0.8, 0.66], { glow: 0.5, top: [1, 0.9, 0.76], flat: true });
      }
      glows.push({ p: [cx, DECK + 7 * KS, Z], size: 36 * KS, col: [1, 0.76, 0.5], k: 0.3 });
    }
    // small fires on his shoulders
    const nS = 20;
    for (let i = 0; i < nS; i++) {
      const a = ((i + 0.5) / nS) * Math.PI * 2;
      const p: V3 = [X + Math.sin(a) * 53.5 * KS, 166.5 * KS, Z + Math.cos(a) * 53.5 * KS];
      k.add(new THREE.ConeGeometry(2.6, 13, 5), [p[0], p[1] + 5, p[2]], FIRE, { glow: 1.6 });
      embers.push({ p: [p[0], p[1] + 9, p[2]], size: 24, col: FIRE, k: 0.5, at: 2500 });
    }

    yield;
    // fires along the rim of the first shell (the arc that faces the way in, and its far twin), and round its foot on the water
    const fire = (p: V3, s: number, lean = 0, at = 1e5) => {
      const n = 6;
      for (let j = 0; j < n; j++) {
        const o = (j - (n - 1) / 2) * 0.95 * s;
        const mid = 1 - Math.abs(j - (n - 1) / 2) / n;
        const h = (3.4 + r() * 4.2 + mid * 5) * s;
        k.add(new THREE.ConeGeometry((0.5 + r() * 0.3) * s, h, 5), [p[0] + o * Math.cos(lean), p[1] + h / 2 - 0.4 + o * Math.sin(lean), p[2] + (r() - 0.5) * 1.4], [0.05, 0.038, 0.03], { top: [0.2, 0.12, 0.06] });
      }
      embers.push({ p: [p[0], p[1] + 1.8 * s, p[2]], size: 4.6 * s, col: FIRE, k: 0.7, at });
    };
    const a0 = Math.asin(DROP / SHELLS[0]) + 0.05;
    const nRim = props.mobile ? 70 : 240;
    for (let i = 0; i < nRim; i++) {
      const a = a0 + ((i + 0.5) / nRim) * (Math.PI - 2 * a0);
      for (const s of [-1, 1]) fire([X + Math.cos(a) * (SHELLS[0] - 1.5 * SS), Math.sin(a) * (SHELLS[0] - 1.5 * SS) - DROP, Z + s * 0.6 * SS], (0.34 + (i % 5 === 0 ? 0.3 : 0)) * SS, a - Math.PI / 2, (1320 - 640 * (1 - Math.abs(a - Math.PI / 2) / (Math.PI / 2 - a0))) * W);
    }
    const footR = Math.sqrt(SHELLS[0] * SHELLS[0] - DROP * DROP);
    const nFoot = props.mobile ? 50 : 190;
    for (let i = 0; i < nFoot; i++) {
      const a = ((i + 0.5) / nFoot) * Math.PI * 2;
      // none where the plane comes in over the water
      if (Math.abs(Math.sin(a)) < 0.12 && Math.cos(a) > 0) continue;
      const p: V3 = [X + Math.sin(a) * footR, 0, Z + Math.cos(a) * footR];
      k.add(new THREE.CylinderGeometry(1.1 * SS, 2.0 * SS, 1.0 * SS, 7), [p[0], 0.2 * SS, p[2]], [0.035, 0.03, 0.026], { top: [0.09, 0.07, 0.055] });
      fire([p[0], 0.7 * SS, p[2]], (0.3 + (i % 4 === 0 ? 0.25 : 0)) * SS, 0, (1620 - 880 * (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI)) * W);
    }

    yield;
    // the wings of the upper air: tall pale angels standing in a row along the third shell, before and behind
    const RA = (SHELLS[1] + SHELLS[2]) / 2 - 3 * SS;
    const nA = props.mobile ? 5 : 9;
    const spots2: AngelSpot[] = [];
    for (let i = 0; i < nA; i++) {
      const a = Math.PI / 2 + (i - (nA - 1) / 2) * (1.5 / nA) * 1.0;
      for (const s of [-1, 1]) spots2.push({ x: X + Math.cos(a) * RA, y: Math.sin(a) * RA - DROP - 4 * SS, z: Z + s * 1.5 * SS, yaw: s > 0 ? 0 : Math.PI, s: i % 6 === 3 ? 58 : 44, robe: (i + (s > 0 ? 0 : 2)) % 4 });
      if (i % 2 === 0) glows.push({ p: [X + Math.cos(a) * RA, Math.sin(a) * RA - DROP, Z], size: 30 * SS, col: [1, 0.82, 0.6], k: 0.1 });
    }

    yield;
    // comets riding the dark shell: a bright head and a long thin tail, built once and turned slowly as one
    const ck = new Kit();
    const cometHalos: Halo[] = [];
    const nC = props.mobile ? 7 : 12;
    const a1 = Math.asin(DROP / SHELLS[1]) + 0.12;
    for (let i = 0; i < nC; i++) {
      const side = i % 2 === 0 ? 1 : -1; // falling away to either hand
      const R = SHELLS[0] + 12 * SS + r() * (SHELLS[1] - SHELLS[0] - 24 * SS);
      const a = Math.PI / 2 + side * (0.14 + (Math.floor(i / 2) + r() * 0.7) * ((Math.PI / 2 - a1 - 0.14) / Math.ceil(nC / 2)));
      const p: V3 = [Math.cos(a) * R, Math.sin(a) * R, ((i % 3) - 1) * SS];
      const rad = (0.7 + r() * 0.6) * SS; // (the way goes up among them: they are kept small)
      ck.add(new THREE.SphereGeometry(rad, 12, 10), p, [1, 0.86, 0.66], { glow: 2.0 });
      const len = (34 + r() * 40) * SS;
      const dir = a - side * (Math.PI / 2 + 0.1); // the tail streams back up the arc
      ck.add(new THREE.ConeGeometry(rad * 0.7, len, 10, 1, true), [p[0] + Math.cos(dir) * len * 0.5, p[1] + Math.sin(dir) * len * 0.5, p[2]], [0.8, 0.52, 0.3], { glow: 0.42, rot: [0, 0, dir - Math.PI / 2] });
      cometHalos.push({ p, size: rad * 7, col: [1, 0.76, 0.48], k: 0.9 });
    }

    // the sun, high to the left in its rays; the thin moon to the right
    // (the sun is the sky's own, high to the left: see GreatSun below)
    const suns: Halo[] = [];
    // (the moon and the stars ride with the eye, as a sky does: see the group that follows the camera)
    const sk = new Kit();
    const skyHalos: Halo[] = [];
    const skyGlows: Halo[] = [];
    sk.add(crescent(170 * W), [1150 * W, 1330 * W, -1780 * W], [1, 0.95, 0.82], { glow: 1.6, rot: [0, -0.5, 0.75] });
    skyGlows.push({ p: [1150 * W, 1330 * W, -1770 * W], size: 560 * W, col: [0.8, 0.8, 0.9], k: 0.14 });
    yield;
    // stars over the outermost shell, drawn as his: small, many, warm
    for (let i = 0; i < (props.mobile ? 40 : 110); i++) {
      const a = r() * Math.PI * 2;
      const el = 0.35 + r() * 1.0;
      const d = 2500 * W;
      skyHalos.push({ p: [Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d * 0.8, Math.sin(a) * Math.cos(el) * d], size: 15 + r() * 28, col: [1, 0.8, 0.6], k: 0.6 });
    }

    // ----- what gives him his size -----
    const path = pathOf("rex").pts;
    const nearPath = (x: number, y: number, z: number) => {
      let d = 1e9;
      for (let i = 0; i < path.length; i += 8) d = Math.min(d, Math.hypot(path[i].x - x, path[i].y - y, path[i].z - z));
      return d;
    };
    yield;
    // cloud in long level banks, one layer above another out round him (never where the way goes)
    const clouds: Bank[] = [];
    const layers: [y: number, r0: number, r1: number, w: number, n: number][] = [
      [34 * KS, 100 * KS, 250 * KS, 46 * KS, 11],
      [118 * KS, 80 * KS, 260 * KS, 62 * KS, 17],
      [186 * KS, 92 * KS, 240 * KS, 44 * KS, 9],
    ];
    for (const [y, r0, r1, w, n0] of layers) {
      const n = props.mobile ? Math.round(n0 * 0.5) : n0;
      for (let i = 0; i < n; i++) {
        const a = ((i + r()) / n) * Math.PI * 2;
        const d = r0 + r() * (r1 - r0);
        const x = X + Math.sin(a) * d;
        const z = Z + Math.cos(a) * d;
        const yy = y + (r() - 0.5) * 16 * KS;
        const ww = w * (0.6 + r() * 0.8);
        // (nor before him: from the way in the whole of him is seen clear, and his face from the bow before it)
        if (z - Z > 0 && Math.abs(x - X) < 78 * KS + ww * 0.5 && yy > 80 * KS) continue;
        if (nearPath(x, yy, z) < ww * 0.45 + 200) continue;
        clouds.push({ p: [x, yy, z], w: ww, h: ww * (0.13 + r() * 0.07), seed: r() });
      }
    }
    yield;
    // lit windows in his dark body, row above row: each one a room
    const nWin = props.mobile ? 1400 : 5200;
    const windows = pointsGeometry(
      nWin,
      (_, q) => {
        const row = Math.floor(q() * 70);
        const y = (64 + row * 2.1) * KS + 6;
        const yy = y / KS;
        const rad = kingRad(yy) * KS + 1.2;
        const a = Math.floor(q() * 300) * ((Math.PI * 2) / 300) + (row % 2) * 0.01;
        const bare = yy > 173 && Math.min(a, Math.PI * 2 - a) < FACE ? 0.5 : 1; // (none in his face)
        return [X + Math.sin(a) * rad * bare, y, Z + Math.cos(a) * rad * bare, 0.5 + q() * 1.3];
      },
      77,
    );
    // mist lying on the sea, and standing round the feet of the shells
    const puffs: Puff[] = [];
    for (let i = 0; i < (props.mobile ? 16 : 46); i++) {
      const a = r() * Math.PI * 2;
      const d = (300 + r() * 1500) * W;
      puffs.push({ p: [X + Math.sin(a) * d, 8 + r() * 30, Z + Math.cos(a) * d], size: (150 + r() * 260) * Q * 1.9, a: 0.5 });
    }
    yield;
    // great birds wheeling at every height of him, and pale winged ones round his crown
    // (birds the size of birds, close by the way at every height of it, so that there is always something small between the
    // eye and the wall)
    const ring = (y: number, rr: number, n: number, size: number, speed: number, spread = 1.4): Flock => ({ c: [X, y * KS, Z], r: rr * KS, n: props.mobile ? Math.ceil(n / 3) : n, size, speed, spread: spread * KS });
    const flocks: Flock[] = [
      { c: [40, 46, REX_ENTRY.z - 700], r: 150, n: props.mobile ? 8 : 18, size: 1.8, speed: 14 },
      { c: [-30, 40, REX_ENTRY.z - 1700], r: 210, n: props.mobile ? 6 : 16, size: 1.8, speed: 14 },
      ring(72, 66, 26, 2.4, 20),
      ring(104, 57, 30, 2.4, 18),
      ring(131, 70, 26, 2.4, 18),
      ring(176, 60, 30, 2.4, 18),
      ring(204, 59, 30, 2.4, 18),
      { c: [X + 30 * KS, 209 * KS, Z + 118 * KS], r: 300, n: props.mobile ? 6 : 18, size: 2.4, speed: 16 },
    ];
    const winged: Flock[] = [ring(243, 62, 22, 5, 20, 3), ring(262, 40, 16, 5.5, 20, 4)];

    const lights = [new THREE.Vector3(X, 30 * KS, bz)];
    const body = new THREE.LatheGeometry(
      KING.map(([rr, y]) => new THREE.Vector2(rr, y)),
      props.mobile ? 56 : 112,
    );
    body.deleteAttribute("uv");
    const visage = faceGeometry(props.mobile ? 40 : 66, props.mobile ? 40 : 62);
    const king = mergeGeometries([body, visage])!;
    body.dispose();
    visage.dispose();
    const shells = SHELLS.map((R) => new THREE.SphereGeometry(R, props.mobile ? 64 : 96, props.mobile ? 20 : 30, 0, Math.PI * 2, 0, Math.acos(DROP / R) + 0.06));
    // the way in is framed: dark crags stand out of the water off the islands on either hand, near and in shade, forty
    // metres of rock and no more
    for (const [x, z, w, h] of [
      [-132, REX_ENTRY.z - 330, 22, 46],
      [148, REX_ENTRY.z - 470, 17, 32],
      [330, REX_ENTRY.z - 900, 26, 52],
      [-330, REX_ENTRY.z - 1330, 28, 56],
      [230, REX_ENTRY.z - 1900, 26, 50],
    ] as [number, number, number, number][])
      // (each a stand of dark spires leaning together, like the far ones along the water)
      for (const [dx, dz, kh, lean] of [
        [0, 0, 1, 0.04],
        [w * 0.55, w * 0.2, 0.68, -0.1],
        [-w * 0.5, -w * 0.25, 0.5, 0.12],
        [w * 0.1, -w * 0.6, 0.36, 0.06],
      ] as [number, number, number, number][])
        k.add(new THREE.ConeGeometry(w * 0.42 * (0.6 + 0.4 * kh), h * kh, 6), [x + dx, (h * kh) / 2 - 1.5, z + dz], [0.02, 0.017, 0.02], { top: [0.075, 0.06, 0.055], rot: [lean * 0.5, x * 0.1 + dx, lean] });
    yield;
    const setGeo = k.build();
    yield;
    const skyGeo = sk.build();
    yield;
    return {
      set: setGeo,
      tempera: patchStone(makeTempera({ amb: 1, key: 0.55, rim: [0.34, 0.235, 0.13], rimPow: 3, grain: 0.4, ao: 0.4, aoH: 200 * G, wrap: 0.4 })),
      temperaSky: tall(makeTempera({ amb: 1, key: 0.5, rim: [0.34, 0.235, 0.13], rimPow: 3, grain: 1, wrap: 0.4 })),
      king,
      kingMat: makeKingMaterial(),
      globe: new THREE.SphereGeometry(REX.r, 72, 48),
      globeMat: makeGlobeMaterial(),
      shells,
      shellMats: [makeShellMaterial(0), makeShellMaterial(1), makeShellMaterial(2)],
      // mist on the water in long level bands: before the globe at his feet, to either hand of the way in, and far
      // out under the first shell, so he stands in air with the water's edge lost
      wisps: buildWisps([
        { x: REX.x, z: REX.z + 420 * W, w: 1500 * W, d: 420 * W, y: 9, a: 0.5 },
        { x: REX.x - 600 * W, z: REX.z + 200 * W, w: 1300 * W, d: 420 * W, y: 13, a: 0.4 },
        { x: REX.x + 600 * W, z: REX.z + 240 * W, w: 1300 * W, d: 420 * W, y: 11, a: 0.4 },
        { x: -300 * W, z: 700 * W, w: 1200 * W, d: 360 * W, y: 8, a: 0.35 },
        { x: 380 * W, z: 500 * W, w: 1200 * W, d: 360 * W, y: 9, a: 0.35 },
        { x: REX.x, z: REX.z - 700 * W, w: 2400 * W, d: 600 * W, y: 14, a: 0.4 },
      ]),
      wispMat: tall(makeWispMaterial()),
      collars: collarGeometry(props.mobile ? 48 : 96),
      collarMat: makeCollarMaterial(),
      isles: islesGeometry(),
      isleMat: tall(makeTerrainMaterial(def, REX_PAL)),
      trees: cypressMesh(trees, tall(makeCrownMaterial({ a: [0.05, 0.062, 0.034], b: [0.085, 0.076, 0.04], shade: [0.02, 0.022, 0.03], wind: 0.5, gold: 0.5 }))),
      angels: buildAngels(spots, REX_ANGEL_AIR),
      angelsFar: buildAngels(spots2, REX_ANGEL_AIR),
      comets: ck.build(),
      cometHalos: haloGeometry(cometHalos),
      cometHaloMat: makeHaloMaterial(0),
      halos,
      glows,
      embers,
      suns,
      sky: skyGeo,
      skyHalos,
      skyGlows,
      clouds: bankGeometry(clouds),
      cloudMat: makeBankMaterial(),
      windows,
      windowMat: tall(makePoints({ a: [1, 0.72, 0.36], b: [1, 0.86, 0.6], scale: 640, gain: 1.6, max: 7 })),
      puffs,
      flocks,
      winged,
      water: tall(makeWater({
        def,
        lights,
        lightCol: [1.0, 0.82, 0.56],
        lightLen: 1700 * W,
        deep: [0.034, 0.028, 0.022],
        calm: 0.3,
        shore: REX_PAL.shore,
        // the globe in its dark sphere and the king above them stand mirrored in the water
        reflect: /* glsl */ `
          ${kingGLSL}
          ${GLOBE_GLSL}
          vec4 worldReflect(vec3 P, vec3 r){
            vec3 c = vec3(${X.toFixed(1)}, 0.0, ${Z.toFixed(1)});
            vec3 oc = P - c;
            float bq = dot(oc, r);
            float m = 0.0; vec3 col = vec3(0.026, 0.021, 0.018);
            float R = ${REX.bulb.toFixed(1)};
            float h = bq * bq - (dot(oc, oc) - R * R);
            if (h > 0.0 && -bq > 0.0) {
              m = smoothstep(0.0, 260.0, h);
              // through the round window, the globe
              vec3 e = normalize(oc + r * (-bq - sqrt(h)));
              float hg = bq * bq - (dot(oc, oc) - ${(REX.r * REX.r).toFixed(1)});
              if (abs(e.z) > ${Math.cos(th0).toFixed(3)} && hg > 0.0) {
                vec3 q = normalize(oc + r * (-bq - sqrt(hg)));
                col = mix(col, globeAlb(q) * 0.8, smoothstep(0.0, 120.0, hg));
              }
            }
            // the king: a tall figure standing on the globe's axis
            vec2 ax = c.xz - P.xz;
            float t0 = dot(ax, r.xz) / max(dot(r.xz, r.xz), 1e-4);
            if (t0 > 0.0) {
              float d = length(P.xz + r.xz * t0 - c.xz);
              float hw = kingR(r.y * t0);
              m = max(m, (1.0 - smoothstep(hw - 2.0, hw + 3.0, d)) * step(0.5, hw));
            }
            return vec4(col * (uSkyCol * 1.6 + 0.2), m * 0.92);
          }`,
      })),
    };
}
type RexBuilt = ReturnType<typeof rexSteps> extends Generator<void, infer T, void> ? T : never;
let madeRex: { mobile: boolean; v: RexBuilt } | null = null;
export function prepareRex(props: WorldProps) {
  if (madeRex && madeRex.mobile !== props.mobile) madeRex = null;
  const g = madeRex ? null : rexSteps(props);
  return () => {
    if (!g || madeRex) return true;
    const t0 = performance.now();
    const r = g.next();
    if (process.env.NODE_ENV !== "production") ((window as unknown as { __steps?: Record<string, number[]> }).__steps ??= {}).rex = [...((window as unknown as { __steps: Record<string, number[]> }).__steps.rex ?? []), Math.round(performance.now() - t0)];
    if (r.done) madeRex = { mobile: props.mobile, v: r.value };
    return !!r.done;
  };
}
function buildRex(props: WorldProps): RexBuilt {
  if (madeRex && madeRex.mobile === props.mobile) return madeRex.v;
  const g = rexSteps(props);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

export default function RexWorld({ props }: { props: WorldProps }) {
  // (the near plane at arm's length while this world is flown: far surfaces do not shimmer)
  useDeepLens("rex");
  useRexLook();
  const comets = useRef<THREE.Group>(null);
  const sky = useRef<THREE.Group>(null);
  // (the great sun hangs at 2400 m, which in this world is nearer than he is: it is hung out past him, the same size)
  const sun = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    sun.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (!m?.vertexShader?.includes("2400.0")) return;
      m.vertexShader = m.vertexShader.replaceAll("2400.0", "7000.0");
      m.needsUpdate = true;
    });
  }, []);
  // (made ahead of time in slices if the cloud was closing on this world, or here and now)
  const b = useDisposable(() => buildRex(props), [props.mobile]);
  useEffect(
    () => () => {
      if (madeRex?.v === b) madeRex = null;
    },
    [b],
  );
  // the comets creep along their arcs
  useFrame(({ camera }) => {
    if (comets.current) comets.current.rotation.z = Math.sin(SKY_U.uTime.value * 0.02) * 0.1;
    const at = eyeOf("rex", camera);
    if (sky.current) sky.current.position.set(at.x - ORIGIN.x, 0, at.z - ORIGIN.z);
  });
  return (
    <>
      <group ref={sun}>
        <GreatSun size={0.6} tint={[1, 0.74, 0.42]} rays={56} gain={0.9} />
      </group>
      <WorldBase id="rex" def={def} pal={REX_PAL} props={props} grass={false} ground={false} pathTint={[1, 0.84, 0.6]} pathGain={1.0} angels={false} gate="veil" gateSize={[GATE_HALF, GATE_RISE]} />
      <mesh material={b.water} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-4}>
        <planeGeometry args={[23000, 23000]} />
      </mesh>
      {/* the shells of the sky, the outermost first */}
      {[2, 1, 0].map((i) => (
        <mesh key={i} geometry={b.shells[i]} material={b.shellMats[i]} position={[REX.x, -DROP, REX.z]} renderOrder={-3 + (2 - i)} />
      ))}
      <mesh geometry={b.set} material={b.tempera} />
      <mesh geometry={b.angels.glow} material={b.angels.glowMat} renderOrder={2} frustumCulled={false} />
      <mesh geometry={b.angels.geo} material={b.angels.mat} renderOrder={3} frustumCulled={false} />
      <mesh geometry={b.angelsFar.glow} material={b.angelsFar.glowMat} renderOrder={2} frustumCulled={false} />
      <mesh geometry={b.angelsFar.geo} material={b.angelsFar.mat} renderOrder={3} frustumCulled={false} />
      <mesh geometry={b.isles} material={b.isleMat} renderOrder={-5} />
      <primitive object={b.trees} />
      <mesh geometry={b.wisps} material={b.wispMat} renderOrder={3} />
      <mesh geometry={b.king} material={b.kingMat} position={[REX.x, 0, REX.z]} />
      <mesh geometry={b.collars} material={b.collarMat} position={[REX.x, 0, REX.z]} renderOrder={1} />
      <mesh geometry={b.globe} material={b.globeMat} position={[REX.x, 0, REX.z]} />
      <group ref={comets} position={[REX.x, -DROP, REX.z]}>
        <mesh geometry={b.comets} material={b.temperaSky} />
        <mesh geometry={b.cometHalos} material={b.cometHaloMat} renderOrder={6} />
      </group>
      <mesh geometry={b.clouds} material={b.cloudMat} frustumCulled={false} renderOrder={2} />
      <points geometry={b.windows} material={b.windowMat} />
      {props.effects > 0.2 && <Mist puffs={b.puffs} />}
      <Birds flocks={b.flocks} tint={[0.07, 0.055, 0.045]} />
      <Birds flocks={b.winged} tint={[0.9, 0.78, 0.62]} seed={9} lit />
      <group ref={sky}>
        <mesh geometry={b.sky} material={b.temperaSky} frustumCulled={false} />
        <Halos list={b.skyGlows} kind={2} />
        <Halos list={b.skyHalos} />
      </group>
      <Halos list={b.glows} kind={2} />
      <Halos list={b.halos} />
      <Kindling list={b.embers} centre={REX_CENTRE} />
      {/* and a comet of the lower air crosses before him, a while after the plane has come */}
      <Comet world="rex" id="rex-comet" from={[-1500 * W, 520 * W, 0]} to={[1300 * W, 300 * W, -500 * W]} seconds={38} after={28} again={80} tail={900 * W} width={44 * W} tint={[1, 0.78, 0.5]} />
      <Halos list={b.suns} kind={1} />
    </>
  );
}
