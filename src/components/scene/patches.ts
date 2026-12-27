import * as THREE from "three";

// A field of blades, cut into square patches. As one piece the whole field went through the card every frame, and the
// three quarters of it behind the eye or beside it were thrown away there, blade by blade, point by point: at the desk
// that was half of the frame. In patches, what cannot be seen is never sent. The blades and their shader are the same:
// a patch is a stretch of the one buffer they all share.
//
// `tile` 0: the field stands still where it was laid. Otherwise it is a tile the shader wraps round the eye, and a patch
// goes with its middle (what little of it wraps over to the other side stands where the tile has already faded out).

export type Field = {
  group: THREE.Group;
  // where the patches stand for an eye over (x, z); `share(near, far)`: how many of a patch's blades are wanted, by the
  // nearest and the farthest it lies from the eye (0: none; blades are in the order of `rank`, lowest first)
  place: (x: number, z: number, share: (near: number, far: number, px: number, pz: number, half: number) => number) => void;
  dispose: () => void;
};

export function cutField({
  off,
  shp,
  count,
  tile,
  span,
  cells,
  rank,
  blade,
  material,
  ground,
  tall = 1,
}: {
  off: Float32Array; // x, z, turn
  shp: Float32Array; // height, width, bend, chance
  count: number;
  tile: number;
  span: number; // the width of the square the blades lie in
  cells: number; // patches along a side
  rank: (i: number) => number; // 0..1: which blades go first as the field thins
  blade: (middle: number) => THREE.InstancedBufferGeometry; // the blade's own points, for a patch so far from the field's middle
  material: THREE.Material;
  ground: (x: number, z: number) => number;
  tall?: number;
}): Field {
  const size = span / cells;
  const at = (v: number) => Math.min(cells - 1, Math.max(0, Math.floor((v + span / 2) / size)));
  // (laid in order by one count over patch and rank together, the rank in sixty-fourths: sorting every patch took longer
  // than growing the field did, and it is done while someone waits)
  const STEPS = 64;
  const slot = new Uint16Array(count);
  const ends = new Uint32Array(cells * cells * STEPS + 1);
  const sizes = new Uint32Array(cells * cells);
  for (let i = 0; i < count; i++) {
    const c = at(off[i * 3 + 1]) * cells + at(off[i * 3]);
    const k = c * STEPS + Math.min(STEPS - 1, Math.floor(rank(i) * STEPS));
    slot[i] = k;
    ends[k + 1]++;
    sizes[c]++;
  }
  for (let k = 1; k < ends.length; k++) ends[k] += ends[k - 1];
  const start = new Uint32Array(cells * cells);
  for (let c = 1; c < start.length; c++) start[c] = start[c - 1] + sizes[c - 1];
  const data = new Float32Array(count * 7);
  for (let i = 0; i < count; i++) {
    const o = ends[slot[i]]++ * 7;
    data[o] = off[i * 3];
    data[o + 1] = off[i * 3 + 1];
    data[o + 2] = off[i * 3 + 2];
    data[o + 3] = shp[i * 4];
    data[o + 4] = shp[i * 4 + 1];
    data[o + 5] = shp[i * 4 + 2];
    data[o + 6] = shp[i * 4 + 3];
  }
  const buffer = new THREE.InstancedInterleavedBuffer(data, 7, 1);
  const group = new THREE.Group();
  group.matrixAutoUpdate = false;
  type Patch = { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; n: number; x: number; z: number; atX: number; atZ: number };
  const patches: Patch[] = [];
  for (let c = 0; c < start.length; c++) {
    if (!sizes[c]) continue;
    const x = ((c % cells) + 0.5) * size - span / 2;
    const z = (Math.floor(c / cells) + 0.5) * size - span / 2;
    const geo = blade(Math.hypot(x, z));
    geo.setAttribute("aOffset", new THREE.InterleavedBufferAttribute(buffer, 3, start[c] * 7));
    geo.setAttribute("aShape", new THREE.InterleavedBufferAttribute(buffer, 4, start[c] * 7 + 3));
    geo.instanceCount = sizes[c];
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 0, z), 1e5);
    const mesh = new THREE.Mesh(geo, material);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    patches.push({ mesh, geo, n: sizes[c], x, z, atX: NaN, atZ: NaN });
  }
  const half = size / 2;
  return {
    group,
    place: (ex, ez, share) => {
      for (const p of patches) {
        const px = tile ? p.x + tile * Math.round((ex - p.x) / tile) : p.x;
        const pz = tile ? p.z + tile * Math.round((ez - p.z) / tile) : p.z;
        const dx = Math.abs(px - ex);
        const dz = Math.abs(pz - ez);
        const near = Math.hypot(Math.max(0, dx - half), Math.max(0, dz - half));
        const k = share(near, Math.hypot(dx + half, dz + half), px, pz, half);
        // (a sixty-fourth over, for the order they lie in)
        const n = k <= 0 ? 0 : Math.min(p.n, Math.ceil(p.n * (k + 1 / 64)));
        p.mesh.visible = n > 0;
        if (n <= 0) continue;
        p.geo.instanceCount = n;
        // (the ground under a patch is only looked at when it has moved: it stands still until the eye has passed it by half a tile)
        if (p.atX !== px || p.atZ !== pz) {
          p.atX = px;
          p.atZ = pz;
          let lo = Infinity;
          let hi = -Infinity;
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++) {
              const y = ground(px + i * half, pz + j * half);
              lo = Math.min(lo, y);
              hi = Math.max(hi, y);
            }
          const s = p.geo.boundingSphere!;
          s.center.set(px, (lo + hi) / 2 + tall / 2, pz);
          // (half again of the rise between the nine looks, for a crest that fell between them)
          s.radius = Math.hypot(half * Math.SQRT2 + tall, ((hi - lo) / 2) * 1.5 + tall);
        }
      }
    },
    dispose: () => patches.forEach((p) => p.geo.dispose()),
  };
}
