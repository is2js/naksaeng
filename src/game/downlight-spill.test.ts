import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createDownlightSpill } from './downlight-spill';

describe('cutaway downlight wash', () => {
  const camera = new THREE.Vector3(18, 28.64, 18);
  it('batches separate fixtures without a physical hit or extra lights', () => {
    expect(createDownlightSpill([], .5, camera)).toBeNull();
    const origin = new THREE.Vector3(1, 4.5, 3);
    const mesh = createDownlightSpill([origin, origin.clone().addScalar(2)], .5, camera)!;
    expect(mesh.children).toHaveLength(0);
    expect(mesh.geometry.groups).toHaveLength(0);
    expect(mesh.material.transparent).toBe(true);
    expect(mesh.material.depthTest).toBe(true);
    expect(mesh.material.depthWrite).toBe(false);
    expect(mesh.castShadow).toBe(false);
    const ray = new THREE.Raycaster(origin.clone().add(camera), camera.clone().negate().normalize());
    expect(ray.intersectObject(mesh)).toHaveLength(0);
    mesh.geometry.dispose(); mesh.material.dispose();
  });
  it('broadens strictly below the aperture, tapering to zero on the sides and at the bottom', () => {
    const source = new THREE.Vector3(1, 4.5, 3), cell = .5;
    const mesh = createDownlightSpill([source], cell, camera)!;
    const pos = mesh.geometry.getAttribute('position'), color = mesh.geometry.getAttribute('color');
    const bands = new Map<number, [number, number][]>();
    for (let i = 0; i < pos.count; ++i) {
      const depth = (source.y - pos.getY(i)) * cell;
      expect(depth).toBeGreaterThan(0); expect(depth).toBeLessThan(.50);
      const row = bands.get(depth) || [];
      row.push([Math.hypot(pos.getX(i) - source.x, pos.getZ(i) - source.z) * cell, color.getW(i)]);
      bands.set(depth, row);
    }
    const rows = [...bands.values()];
    expect(rows.at(-1)![0][0]).toBeGreaterThan(rows[0][0][0] * 5);
    for (const row of rows) {
      expect(row[0][1]).toBe(0); expect(row.at(-1)![1]).toBe(0);
      expect(row[3][1]).toBeGreaterThanOrEqual(row[2][1]);
      expect(row[3][1]).toBeLessThan(.50);
    }
    // Concentrate the visible wash at the lens; leave the tail barely perceptible.
    expect(rows[0][3][1]).toBeGreaterThan(.28);
    expect(rows[1][3][1]).toBeGreaterThan(.40);
    expect(rows.at(-2)![3][1]).toBeLessThan(.04);
    for (let i = 2; i < rows.length; i++) expect(rows[i][3][1]).toBeLessThan(rows[i - 1][3][1]);
    expect(rows.at(-1)!.every(([, a]) => a === 0)).toBe(true);
    // MeshBasicMaterial is one-sided: every triangle must face the cutaway camera.
    const i = mesh.geometry.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < i.count; t += 3) {
      a.fromBufferAttribute(pos, i.getX(t)); b.fromBufferAttribute(pos, i.getX(t+1)); c.fromBufferAttribute(pos, i.getX(t+2));
      expect(b.sub(a).cross(c.sub(a)).dot(camera)).toBeGreaterThan(0);
    }
    mesh.geometry.dispose(); mesh.material.dispose();
  });
});
