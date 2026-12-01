import { Box3, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { refineFacilityExteriors } from './facility-exteriors';
import { SITE_FACILITIES } from './facility-markers';
import { COMMUNITY_TWO_PLAN, podiumAt, podiumAxis, podiumUV, RETAIL_THREE_PLAN } from './site-109-podium-layout';
import trace from '../../art/site-preview/layout.v1.json';
import { UPPER_DISTRICT_GRADE, UPPER_MAIN_DECK, upperDistrictRoadX, upperDistrictStreetRise } from './site-upper-main-layout';

const atPlan = (px: number, pz: number, y = 12) => new Vector3((px - 490) * .52, y, (pz - 540) * .52);

it('ends the green seam at the shared parcel shoulders rather than covering the river', () => {
  const site = new Group();
  refineFacilityExteriors(site);
  const park = site.getObjectByName('SM_Rebuilt_Seam_Park')!;
  const down = new Raycaster(atPlan(327, 565), new Vector3(0, -1, 0));
  expect(down.intersectObject(park, true)).toHaveLength(0);
  // Just west of the dashed common parcel edge (not in the channel itself).
  down.ray.origin.copy(atPlan(362, 576));
  expect(down.intersectObject(park, true)).toHaveLength(0);
  down.ray.origin.copy(atPlan(371, 576));
  expect(down.intersectObject(park, true).length).toBeGreaterThan(0);
  down.ray.origin.copy(atPlan(404, 531));
  expect(down.intersectObject(park, true).length).toBeGreaterThan(0);
  expect(new Box3().setFromObject(park).min.x).toBeCloseTo(atPlan(348, 539).x, 3);
});

it('keeps the Community II and retail façades at one exposed storey with a walk in front', () => {
  const site = new Group();
  refineFacilityExteriors(site);
  const community = site.getObjectByName('SM_Rebuilt_Community_Terraces_community-2')!;
  const retail = site.getObjectByName('SM_Rebuilt_Upper_Retail_Frontage')!;
  for (const [group, roof] of [[community, 7.72], [retail, 7.72]] as const) {
    const glass = group.getObjectByName(`${group.name}_courtGlassShade`)!;
    const walls = new Box3().setFromObject(glass);
    expect(walls.min.y).toBeCloseTo(roof - 3.05 + .12, 2);
    expect(walls.max.y).toBeCloseTo(roof - .45, 2);
  }
  expect(community.getObjectByName(`${community.name}_courtPaver`)?.userData.siteSurface).toBe(true);

  // A horizontal ray reaches the south façade on both sides of the same
  // wall-end; the previous 23.5 cm strip of open air would miss the retail.
  const heel = atPlan(415.8, 475.8, 3.3);
  const facing = new Vector3(podiumAxis[0], 0, podiumAxis[1]);
  const outside = new Vector3(-facing.z, 0, facing.x);
  const findFace = (root: typeof retail, at: number) => {
    const front = new Raycaster(heel.clone().addScaledVector(facing,at).addScaledVector(outside,2),outside.clone().negate(),0,2.2);
    return front.intersectObject(root.getObjectByName(`${root.name}_courtStone`)!,false)[0]?.distance;
  };
  expect(findFace(community,-.12)).toBeCloseTo(2,3);
  expect(findFace(retail,.37)).toBeCloseTo(2,3);
  expect(findFace(retail,7.6)).toBeCloseTo(2,3);
  expect(findFace(retail,8.1)).toBeUndefined();
  expect(findFace(retail,.015)).toBeCloseTo(2,3);
  expect(findFace(community,-.015)).toBeCloseTo(2,3);
  // Across the inside of the joint there must not be a double wall or a roof coping.
  for (const root of [community, retail]) {
    const crossing = new Raycaster(atPlan(...podiumAt([-1, -15]),7.77),facing,0,1.04);
    expect(crossing.intersectObject(root.getObjectByName(`${root.name}_coping`)!,false)).toHaveLength(0);
  }
});

it('registers the continuous podium to the actual south side of the three 109 wings', () => {
  const wings = trace.buildings.find(b => b.id === '109')!.wings.slice(0,3);
  const rearV = podiumUV(RETAIL_THREE_PLAN[0])[1];
  const site = new Group();
  refineFacilityExteriors(site);
  for (const [i, wing] of wings.entries()) {
    const angle = wing.angle*Math.PI/180;
    expect(podiumAxis[0]*Math.sin(angle)-podiumAxis[1]*Math.cos(angle)).toBeCloseTo(0,9);
    const c = podiumUV([wing.center[0],wing.center[1]]);
    const v = c[1] + wing.size[1]/2;
    if (i < 2) {
      // Slight hidden engagement only; no exterior lawn/daylight visible.
      expect(v-rearV).toBeGreaterThan(0);
      expect(v-rearV).toBeLessThan(.65);
    }
    const px = podiumAt([c[0],v]);
    const line = new Raycaster(atPlan(...px),new Vector3(0,-1,0));
    const group = site.getObjectByName(i === 0 ? 'SM_Rebuilt_Upper_Retail_Frontage' : 'SM_Rebuilt_Community_Terraces_community-2')!;
    expect(line.intersectObject(group.getObjectByName(`${group.name}_roofLawn`)!,false)[0]?.point.y).toBeCloseTo(7.72,4);
  }
  expect(COMMUNITY_TWO_PLAN[0]).toEqual(RETAIL_THREE_PLAN[0]);
  expect(COMMUNITY_TWO_PLAN[1]).toEqual(RETAIL_THREE_PLAN[3]);
});

it('keeps the retail rectangle and stepped community on the same perpendicular axes without roofing the sidewalk', () => {
  const site = new Group();
  const garden = new Group();
  garden.name = 'SM_Courtyard_Lawns_And_Play';
  site.add(garden);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  material.name = 'MAT_Garden_fresh';
  for (const [x,z] of [[399,444],[437,481]]) {
    const patch = new Mesh(new PlaneGeometry(2,2).rotateX(-Math.PI/2),material);
    patch.position.copy(atPlan(x,z,7.84));
    garden.add(patch);
  }
  refineFacilityExteriors(site);
  const retail = site.getObjectByName('SM_Rebuilt_Upper_Retail_Frontage_roofLawn') as Mesh;
  const sidewalk = site.getObjectByName('SM_Rebuilt_Community_Terraces_community-2_courtPaver') as Mesh;
  const [ux, uz] = podiumAxis;
  for (const ring of [RETAIL_THREE_PLAN, COMMUNITY_TWO_PLAN]) {
    const axes = ring.map(([x,z],i) => {
      const [a,b] = ring[(i + 1) % ring.length];
      const dx = a-x, dz = b-z;
      expect(Math.hypot(dx,dz)).toBeGreaterThan(2);
      return Math.abs(dx*ux + dz*uz) > Math.abs(-dx*uz + dz*ux) ? [ux,uz] : [-uz,ux];
    });
    axes.forEach(([x,z],i) => {
      const [a,b] = ring[i], [c,d] = ring[(i + 1) % ring.length], [u,v] = axes[(i + 1) % axes.length];
      expect((c-a)*z - (d-b)*x).toBeCloseTo(0,8);
      expect(x*u+z*v).toBeCloseTo(0,8);
    });
  }
  const roof = retail.geometry.getAttribute('position');
  expect(roof.count).toBe(6); // two triangles, no diagonal return
  const down = new Raycaster(atPlan(399,444),new Vector3(0,-1,0));
  expect(down.intersectObject(garden,true)[0]?.point.y).toBeLessThan(down.intersectObject(retail)[0].point.y);
  down.ray.origin.copy(atPlan(437,481));
  expect(down.intersectObject(garden,true)[0]?.point.y).toBeCloseTo(7.84);
  const paving = sidewalk.geometry.getAttribute('position'), base = atPlan(415.8,475.8);
  for (let i = 0; i < paving.count; i++) {
    const x = paving.getX(i)-base.x, z = paving.getZ(i)-base.z;
    const along = x*ux+z*uz, outward = -x*uz+z*ux;
    expect(along > 0 && along < 7.85 && outward > podiumUV(RETAIL_THREE_PLAN[0])[1]*.52 && outward < 0).toBe(false);
  }
});

it('sets the park above the gate, lift landing and kids station without covering the descending ramp', () => {
  const site = new Group(), parcels = new Group();
  parcels.name = 'SM_Parcels_Roads_And_Stream';
  const material = new MeshBasicMaterial({ side: DoubleSide });
  material.name = 'MAT_Site_Grass';
  const terrain = new PlaneGeometry(95, 132, 54, 70);
  terrain.rotateX(-Math.PI / 2);
  const grass = new Mesh(terrain, material);
  grass.position.copy(atPlan(329, 257, 3));
  parcels.add(grass);
  site.add(parcels);
  refineFacilityExteriors(site);
  const down = new Raycaster(atPlan(289, 166), new Vector3(0, -1, 0));
  const group = site.getObjectByName('SM_Rebuilt_Upper_Main_Entry')!;
  const roof = group.getObjectByName(`${group.name}_siteGrass`)!;
  const play = site.getObjectByName('SM_Brochure_DeForet_Play')!;
  expect(down.intersectObject(roof)).toHaveLength(0); // garage cap does not blanket the park lawn
  expect(down.intersectObject(grass)[0]?.point.y).toBeCloseTo(UPPER_MAIN_DECK.roofY, 4);
  expect(down.intersectObject(play, true)[0]?.point.y).toBeGreaterThan(UPPER_MAIN_DECK.roofY);
  down.ray.origin.copy(atPlan(310, 241)); // covered part of approach, exactly on the deck level
  expect(down.intersectObject(roof)[0]?.point.y).toBeCloseTo(UPPER_MAIN_DECK.roofY, 1);
  down.ray.origin.copy(atPlan(329, 244)); // exposed part: asphalt only, not green triangles or roof
  expect(down.intersectObject(roof)).toHaveLength(0);
  expect(down.intersectObject(grass, true)).toHaveLength(0);
  const rampY = down.intersectObject(group.getObjectByName(`${group.name}_asphalt`)!)[0]?.point.y;
  expect(rampY).toBeLessThan(UPPER_DISTRICT_GRADE.arrivalY - .4);
  expect(rampY).toBeGreaterThan(UPPER_DISTRICT_GRADE.arrivalY - 1.5);
  const lift = SITE_FACILITIES.find(s => s.id === 'elevator-110')!;
  const kids = SITE_FACILITIES.find(s => s.id === 'kids-station-110')!;
  down.ray.origin.set(lift.x, 24, lift.z);
  expect(down.intersectObject(group, true)[0]?.point.y).toBeCloseTo(lift.y!, 4);
  down.ray.origin.set(kids.x, 12, kids.z);
  expect(down.intersectObject(group, true)[0]?.point.y).toBeCloseTo(kids.y!, 4);
  expect(lift.x).toBeGreaterThan(atPlan(342.4, 218.1).x);
  expect(kids.x).toBeGreaterThan(lift.x);
  expect(kids.y).toBeGreaterThan(UPPER_DISTRICT_GRADE.arrivalY);
  expect(kids.y).toBeLessThan(UPPER_MAIN_DECK.roofY);
  expect(kids.roofMark?.halfWidth).toBe(UPPER_MAIN_DECK.kids.halfWidth);
  down.ray.origin.copy(atPlan(250, 272));
  expect(down.intersectObject(grass)[0]?.point.y).toBeCloseTo(UPPER_DISTRICT_GRADE.arrivalY, 4);
  down.ray.origin.copy(atPlan(400, 325)); // wooded side of the public road
  expect(down.intersectObject(grass)[0]?.point.y).toBeCloseTo(3, 2);
  for (const id of ['Main', 'Open']) {
    const group = site.getObjectByName(`SM_Rebuilt_Upper_${id}_Entry`)!;
    const asphalt = group.getObjectByName(`${group.name}_asphalt`)!;
    const roof = group.getObjectByName(`${group.name}_siteGrass`)!;
    const road = new Box3().setFromObject(asphalt);
    if (id === 'Main') expect(road.min.y).toBeLessThan(UPPER_DISTRICT_GRADE.arrivalY - 1.7);
    else {
      expect(road.min.y).toBeGreaterThan(.26);
      expect(road.max.y-road.min.y).toBeLessThan(.45);
    }
    expect(new Box3().setFromObject(roof).max.y).toBeGreaterThan(3.1);
  }
});

it('grades the public asphalt and paint together from the auxiliary entrance to the main entrance', () => {
  const site = new Group(), street = new Group();
  street.name = 'SM_District_Arterial_Road_And_Sidewalk';
  const positions = [254, 340, 422, 640];
  const stops = (materialName: string, height: number) => positions.map(pz => {
    const z = atPlan(0, pz).z;
    const surface = new Mesh(new PlaneGeometry(.5, .05).rotateX(-Math.PI/2), new MeshBasicMaterial());
    surface.position.set(upperDistrictRoadX(z), height, z);
    surface.material.name = materialName;
    street.add(surface);
    return surface;
  });
  const asphalt = stops('MAT_District_Charcoal_Asphalt', .58);
  const paint = stops('MAT_District_Lane_Marking', .60);
  const verge = stops('MAT_District_Graded_Verge', .568);
  site.add(street);
  refineFacilityExteriors(site);
  const top = (mesh: Mesh) => new Box3().setFromObject(mesh).max.y;
  expect(top(asphalt[0]!)).toBeCloseTo(UPPER_DISTRICT_GRADE.arrivalY, 4);
  expect(top(asphalt[1]!)).toBeCloseTo(UPPER_DISTRICT_GRADE.lowerRoadY + upperDistrictStreetRise(atPlan(0, 340).z), 2);
  expect(top(asphalt[2]!)).toBeCloseTo(UPPER_DISTRICT_GRADE.lowerRoadY, 4);
  expect(top(asphalt[3]!)).toBeCloseTo(UPPER_DISTRICT_GRADE.lowerRoadY, 4);
  for (let i = 0; i < positions.length; i++) expect(top(paint[i]!) - top(asphalt[i]!)).toBeCloseTo(.02, 4);
  expect(top(asphalt[1]!) - top(verge[1]!)).toBeGreaterThan(.15);
});

it('keeps a planted lower landing and extends the upper lane to the arterial-side retaining end', () => {
  const site = new Group();
  refineFacilityExteriors(site);
  const main = site.getObjectByName('SM_Rebuilt_Upper_Main_Entry')!;
  const finish = (name: string) => main.getObjectByName(`${main.name}_${name}`)!;
  const ray = new Raycaster(atPlan(357,223),new Vector3(0,-1,0));
  const lowerLawn = ray.intersectObject(finish('siteGrass'))[0]?.point.y;
  expect(lowerLawn).toBeGreaterThan(UPPER_DISTRICT_GRADE.arrivalY);
  expect(lowerLawn).toBeLessThan(UPPER_MAIN_DECK.roofY-1);
  expect(ray.intersectObject(finish('path'))).toHaveLength(0);
  ray.ray.origin.copy(atPlan(365,216.3));
  expect(ray.intersectObject(finish('siteGrass'))).toHaveLength(0);
  for (const [x,z] of UPPER_MAIN_DECK.crestLanePx.slice(1,-1)) {
    ray.ray.origin.copy(atPlan(x,z));
    expect(ray.intersectObject(finish('path'))[0]?.point.y).toBeGreaterThan(UPPER_MAIN_DECK.roofY);
  }
  const [wallA,wallB]=UPPER_MAIN_DECK.arrivalEdgePx;
  const face=atPlan(...wallA,9).lerp(atPlan(...wallB,9),.46);
  const fromStreet=new Vector3(.72,0,.69).normalize();
  ray.set(face.clone().addScaledVector(fromStreet,1),fromStreet.negate());
  expect(ray.intersectObject(finish('courtStone'))[0]?.distance).toBeCloseTo(1,1);
});

it('grades even coarse turf triangles below the south window sill', () => {
  const site = new Group(), parcels = new Group();
  parcels.name='SM_Parcels_Roads_And_Stream';
  const turf=new MeshBasicMaterial({side:DoubleSide});
  turf.name='MAT_Site_Grass';
  const lawn=new Mesh(new PlaneGeometry(85,72,4,4).rotateX(-Math.PI/2),turf);
  lawn.position.copy(atPlan(378,513,7.3));
  parcels.add(lawn);
  site.add(parcels);
  refineFacilityExteriors(site);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const [x,z] of [[364,507],[370,505],[373,501],[378,500]]) {
    ray.ray.origin.copy(atPlan(x,z,16));
    expect(ray.intersectObject(lawn)[0]?.point.y).toBeLessThan(4.76);
  }
});
