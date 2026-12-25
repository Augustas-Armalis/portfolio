import type * as THREE from "three";

// three's compileAsync asks each material's program whether it is ready, every ten milliseconds, and throws from its
// timer if a material has been thrown away meanwhile (a world left before it had finished compiling): the promise then
// never settles and whoever waits for it waits for nothing. This one lets such a material go.
export function compileReady(gl: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, scene?: THREE.Scene) {
  const left = gl.compile(what, camera, scene) as unknown as Set<THREE.Material>;
  const parallel = !!gl.extensions.get("KHR_parallel_shader_compile");
  return new Promise<void>((done) => {
    const look = () => {
      left.forEach((m) => {
        const p = gl.properties.has(m) ? (gl.properties.get(m) as { currentProgram?: { isReady: () => boolean } }).currentProgram : undefined;
        if (!p || p.isReady()) left.delete(m);
      });
      if (left.size === 0) done();
      else setTimeout(look, 10);
    };
    if (parallel) look();
    else setTimeout(look, 10);
  });
}
