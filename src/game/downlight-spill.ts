import * as THREE from 'three';

// Height fraction, width fraction and centre opacity: the luminous aperture
// opens into a soft wash and fades out well before the floor or furniture.
const layers = [
  [0, 0, .30], [.06, .10, .46], [.20, .28, .38], [.42, .52, .235],
  [.64, .72, .10], [.84, .88, .025], [1, 1, 0],
] as const;
const falloff = [0, .19, .69, 1, .69, .19, 0] as const;

/** A single unlit, depth-tested batch for the fixed isometric camera. Not
 * attached to physical fixture groups: spill must never occlude actors, be
 * measured/picked, or enlarge option outlines. No shadow or light per fitting. */
export function createDownlightSpill(
  emitters: THREE.Vector3[], cellSize: number, cameraOffset: THREE.Vector3,
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null {
  if (!emitters.length) return null;
  const right = new THREE.Vector3(cameraOffset.z, 0, -cameraOffset.x).normalize();
  const pos: number[] = [], rgba: number[] = [], index: number[] = [];
  const unit = 1 / cellSize;
  for (const lamp of emitters) {
    const start = pos.length / 3;
    for (const [row, [depth, spread, alpha]] of layers.entries()) {
      const radius = (.038 + spread * .22) * unit;
      for (const [column, feather] of falloff.entries()) {
        const horizontal = (column / 3 - 1) * radius;
        pos.push(lamp.x + right.x * horizontal, lamp.y - (.005 + depth * .49) * unit, lamp.z + right.z * horizontal);
        rgba.push(1, 1, 1, alpha * feather);
        if (row && column) {
          const i = start + row * falloff.length + column, j = i - falloff.length;
          index.push(j - 1, i - 1, j, i - 1, i, j);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({
    color: '#fff0cf', vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'downlight-soft-spill';
  mesh.raycast = () => {};
  return mesh;
}
