import { apartmentUnitWorldPoint, type NumericPoint } from './apartment-transform';
import type { WorldObject } from './types';

/** Visual pose only: authored openings remain the collision/measurement source. */
export const INTERIOR_DOOR_VISUAL_OPEN_ANGLE_DEG = 90 * .30;

export function doorVisualOpenAngleDeg(opening: Record<string, unknown>, useAuthoredAngle = false): number {
  if (opening.leafVisible === false
    || ['none', 'closed', 'closed-passable'].includes(String(opening.leafState || 'open'))) return 0;
  if (!useAuthoredAngle && (opening.type === 'interior-door' || opening.type === 'entry-door')) return INTERIOR_DOOR_VISUAL_OPEN_ANGLE_DEG;
  // Other opening kinds keep their explicitly authored pose.
  const authored = Number(opening.leafOpenAngleDeg);
  return Math.abs(Number.isFinite(authored) ? authored : 82);
}

/** Reviewed service-door normals point into their destination room. Legacy
 * outdoor-unit rows say "outward", so that flag is not their visual authority.
 * Transform the normal once, just like the opening, including reflections. */
export function bundangServiceDoorInwardNormalWorld(
  object: WorldObject, opening: Record<string, unknown>,
): NumericPoint | null {
  if (!['51A', '55A', '55B', '59A'].includes(String(object.unitTypeId || '').toUpperCase())
    || opening.type !== 'interior-door'
    || !/^(?:utility-kitchen|outdoor-unit)-(?:east|west)-opening$/.test(String(opening.id || ''))) return null;
  return transformedDoorNormal(object, opening.interiorNormal);
}

/** The fixture anchors name the actual room entrance (including dress-south in 55B). */
export function bathroomDoorInwardNormalWorld(object: WorldObject, opening: Record<string, unknown>): NumericPoint | null {
  const baths = object.geometry?.optionAnchors?.bathrooms;
  if (opening.type !== 'interior-door' || !opening.id || !baths || typeof baths !== 'object'
    || !Object.values(baths).some(bath => bath?.facesOpeningId === opening.id)) return null;
  return transformedDoorNormal(object, opening.interiorNormal);
}

function transformedDoorNormal(object: WorldObject, normal: unknown): NumericPoint | null {
  if (!Array.isArray(normal) || normal.length < 2 || !normal.slice(0, 2).every(Number.isFinite)) return null;
  const origin = apartmentUnitWorldPoint(object, [0, 0]);
  const tip = apartmentUnitWorldPoint(object, [Number(normal[0]), Number(normal[1])]);
  const dx = tip.x - origin.x, dy = tip.y - origin.y, length = Math.hypot(dx, dy);
  return length > 1e-7 ? [dx / length, dy / length] : null;
}

/** The service leaf is hung on the living-room-side jamb. Choose in canonical
 * metres, not screen space, so A–D mirrors preserve the physical wall side.
 * Opening metadata remains source evidence; only the displayed leaf changes. */
export function doorVisualHingeEndpoint(
  object: WorldObject, opening: Record<string, unknown>,
): 'a' | 'b' {
  const authored = opening.hingeEndpoint === 'a' ? 'a' : 'b';
  if (!bundangServiceDoorInwardNormalWorld(object, opening)) return authored;
  const room = object.geometry?.roomZones?.find(room => room.id === 'living');
  const bounds = room?.boundsMeters, a = opening.a, b = opening.b;
  if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)
    || bounds[2] <= bounds[0] || bounds[3] <= bounds[1]
    || !Array.isArray(a) || !Array.isArray(b) || a.length < 2 || b.length < 2
    || ![...a.slice(0, 2), ...b.slice(0, 2)].every(Number.isFinite)) return authored;
  const dx = Number(b[0]) - Number(a[0]), dy = Number(b[1]) - Number(a[1]);
  const length = Math.hypot(dx, dy);
  if (length < 1e-7) return authored;
  const towardLiving = (((bounds[0] + bounds[2]) - (Number(a[0]) + Number(b[0]))) * dx
    + ((bounds[1] + bounds[3]) - (Number(a[1]) + Number(b[1]))) * dy) / (2 * length);
  if (Math.abs(towardLiving) <= 1e-7) return authored;
  return towardLiving > 0 ? 'b' : 'a';
}

/** The signed angle is world-space; a mirror changes handedness. Untargeted
 * doors retain their accepted index-based pose, including double pantry leaves. */
export function doorVisualSwingAngleDeg(
  opening: Record<string, unknown>, closed: NumericPoint, inwardNormal: NumericPoint | null, leafIndex = 0, useAuthoredAngle = false,
): number {
  const angle = doorVisualOpenAngleDeg(opening, useAuthoredAngle);
  const cross = inwardNormal ? closed[0] * inwardNormal[1] - closed[1] * inwardNormal[0] : 0;
  return angle * (Math.abs(cross) > 1e-7 ? Math.sign(cross) : leafIndex === 0 ? 1 : -1);
}
