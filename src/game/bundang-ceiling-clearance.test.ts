import { describe, expect, it } from 'vitest';
import { BUNDANG_55B_GEOMETRY_REVISION } from './bundang-55b-geometry';
import { refineBundangOptionProps } from './bundang-option-layout';
import type { ApartmentGeometry, ApartmentInteriorProp } from './types';

const room = 'bedroom-1';
const geometry: ApartmentGeometry = {
  bundangGeometryRevision: BUNDANG_55B_GEOMETRY_REVISION,
  roomZones: [{ id: room, boundsMeters: [.08, .22, 3.08, 3.22] },
    { id: 'bathroom-1', boundsMeters: [3.26, 1.61, 5.06, 3.41] }],
};
const ac: ApartmentInteriorProp = {
  assetId: 'ceiling-cassette-air-conditioner', anchorId: 'options.systemAirConditioner.bedroom-1',
  id: 'ac', installationRole: 'ceiling-appliance', roomZoneId: room,
  positionMeters: [1.58, 1.72], dimensionsMeters: [.84, .84, .24],
};
const run = (props: ApartmentInteriorProp[], selected: string[] = [], plan = geometry) =>
  refineBundangOptionProps(plan, '55B', selected, props, 'B');

describe('고정 천장 조명과 중앙 설비 사이 간격', () => {
  it('moves only overlapping generic housings without mutating the source or stacking the AC and vent', () => {
    const result = run([ac], ['air-planner-ceiling-vent']);
    const cassette = result.find(p => p.id === 'ac')!.positionMeters!;
    const terminal = result.find(p => p.assetId === 'air-planner-ceiling-vent' && p.roomZoneId === room)!.positionMeters!;
    for (const [xy, half] of [[cassette, .42], [terminal, .145]] as const) {
      expect(Math.max(Math.abs(xy[0] - 1.58), Math.abs(xy[1] - 1.72))).toBeGreaterThan(.26 + half);
      expect(Math.hypot(xy[0] - 1.58, xy[1] - 1.72)).toBeLessThanOrEqual(.901);
    }
    expect(Math.max(Math.abs(terminal[0] - cassette[0]), Math.abs(terminal[1] - cassette[1]))).toBeGreaterThan(.42 + .145);
    expect(ac.positionMeters).toEqual([1.58, 1.72]);
  });

  it('responds to the actual bath spot, not just the name of the room', () => {
    const bath: ApartmentInteriorProp = { ...ac, id: 'bath', assetId: 'bathroom-combination-ventilator',
      roomZoneId: 'bathroom-1', anchorId: 'options.bathroomVentilator.bathroom-1', positionMeters: [4.16, 2.51] };
    expect(run([bath]).find(p => p.id === 'bath')!.positionMeters).toEqual(bath.positionMeters);
    expect(run([bath], ['smart-lighting-package']).find(p => p.id === 'bath')!.positionMeters).not.toEqual(bath.positionMeters);
  });

  it('preserves custom anchors, edited positions, floor items, and legacy scenes without a fixture plan', () => {
    for (const item of [{ ...ac, anchorId: 'reviewed.55B.B' }, { ...ac, positionMeters: [1.68, 1.72] },
      { ...ac, installationRole: 'floor-appliance' }]) {
      expect(run([item]).find(p => p.id === 'ac')!.positionMeters).toEqual(item.positionMeters);
    }
    expect(run([ac], [], { ...geometry, bundangGeometryRevision: '' }).find(p => p.id === 'ac')!.positionMeters).toEqual(ac.positionMeters);
  });
});
