import { BackSide, BufferGeometry, DoubleSide, Float32BufferAttribute, FrontSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { siteTerrainSampler } from './site-terrain-sampler';

it('samples transformed slope and overlapping terrace top without using vertical or hidden faces', () => {
  const group = new Group(), make = (positions: number[]) => new Mesh(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)), new MeshBasicMaterial());
  group.add(make([0,0,0, 0,0,6, 6,3,0]), make([0,2,0, 0,2,2, 2,2,0]), make([3,0,0, 3,10,0, 3,0,6]));
  const hidden = make([0,7,0,0,7,6,6,7,0]);
  hidden.visible = false;
  group.add(hidden);
  group.position.x = 4;
  group.updateMatrixWorld(true);
  const sample = siteTerrainSampler([group], [0,-1], [12,8]);
  expect(sample([4.5,.5], -1)).toBe(2);
  expect(sample([7,1], -1)).toBe(1.5);
  expect(sample([15,1], -1)).toBe(-1);
  expect(sample([9,5], -1)).toBe(-1);
});

it('matches downward Three ray hits for a clipped, mirrored and stacked set of district surfaces', () => {
  const group = new Group();
  for (const [height, side, mirrored] of [[2, FrontSide, false], [5, BackSide, false], [6, DoubleSide, true],
    [30, FrontSide, false], [-8, FrontSide, false]] as const) {
    const geo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(
      [0,0,0, 0,.5,2, 2,1,0, 0,10,0, 0,10,2, 2,10,0],3));
    geo.setDrawRange(0,3);
    const mesh = new Mesh(geo, new MeshBasicMaterial({side}));
    mesh.position.set(mirrored ? 1 : 0,height,0); mesh.scale.x = mirrored ? -1 : 1;
    group.add(mesh);
  }
  group.updateMatrixWorld(true);
  const fast = siteTerrainSampler([group],[-2,-2],[4,4],{originY:12,far:13,minAbsNormalY:.38});
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,13);
  for (const x of [-1.25,-.35,.23,.84,1.54,2.12]) for (const z of [.13,.47,1.11,2.13]) {
    ray.ray.origin.set(x,12,z);
    expect(fast([x,z],-6)).toBeCloseTo(ray.intersectObject(group,true)[0]?.point.y ?? -6,7);
  }
});
