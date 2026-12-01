import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { refineFacilityExteriors } from './facility-exteriors';
import { COMMUNITY_TWO_PLAN, podiumAxis } from './site-109-podium-layout';
import { southVerge } from './site-109-front-verge';
import { subdivideSurfaceInPlan } from './site-upper-terraces';

it('replaces peaks and hollows across the window-to-walk strip, on both the grass and separate garden skin',()=>{
  const site=new Group(), ground=new Group(), planting=new Group();
  ground.name='SM_Parcels_Roads_And_Stream'; planting.name='SM_Courtyard_Lawns_And_Play';
  const a=COMMUNITY_TWO_PLAN[4], b=COMMUNITY_TWO_PLAN[3], [dx,dz]=podiumAxis;
  const point=(u:number,v:number)=>new Vector3(((1-u)*a[0]+u*b[0]-490)*.52-v*dz,0,
    ((1-u)*a[1]+u*b[1]-540)*.52+v*dx);
  const surface=(name:string, patch:boolean)=>{
    const geometry=new PlaneGeometry(patch ? 9 : 66,patch ? 9 : 54,patch ? 2 : 9,patch ? 2 : 8).rotateX(-Math.PI/2);
    const mesh=new Mesh(geometry,new MeshBasicMaterial({side:DoubleSide}));
    mesh.material.name=name; mesh.position.copy(point(.37,2.5));
    const pos=geometry.getAttribute('position');
    for(let i=0;i<pos.count;i++) pos.setY(i,patch ? 7.4 : 4.5+2.7*Math.cos(i*2.35));
    return mesh;
  };
  const grass=surface('MAT_Site_Grass',false), garden=surface('MAT_Garden_fresh',true);
  ground.add(grass); planting.add(garden); site.add(ground,planting);
  refineFacilityExteriors(site);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  const height=(m:Mesh,p:Vector3)=>{
    ray.ray.origin.copy(p).y=15;
    return ray.intersectObject(m)[0]?.point.y ?? NaN;
  };
  const samples=[.22,.37,.49,.58];
  for(const u of samples){
    const strip=[.35,1.1,2,3].map(v=>height(grass,point(u,v)));
    expect(Math.max(...strip)-Math.min(...strip)).toBeLessThan(.24);
    expect(Math.max(...strip)).toBeLessThan(4.65); // under a 4.67m window sill
  }
  const patch=point(.37,2.1);
  expect(Math.abs(height(garden,patch)-height(grass,patch))).toBeLessThan(.14);
});

it('splits a long source face crossing the window line even if no edge midpoint touches the edited strip',()=>{
  // Three vertices of the actual v9 face which emerged in front of the glazing.
  const vertices=[[381.346,493.846,2.126],[382.308,493.846,2.088],[366.923,478.462,7.492]];
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(
    vertices.flatMap(([x,z,y])=>[(x-490)*.52,y,(z-540)*.52]),3));
  const mesh=new Mesh(geometry), x=(380.30-490)*.52, z=(492.19-540)*.52;
  subdivideSurfaceInPlan(mesh,()=>false,.92,[[x-.12,z-.12,x+.12,z+.12]]);
  const pos=geometry.getAttribute('position'), indices=geometry.getIndex()!, widths=[];
  const v=new Vector3();
  for(let i=0;i<indices.count;i+=3){
    const tri=[0,1,2].map(k=>v.fromBufferAttribute(pos,indices.getX(i+k)).clone());
    if(tri.every(p=>p.x<x)||tri.every(p=>p.x>x)||tri.every(p=>p.z<z)||tri.every(p=>p.z>z)) continue;
    widths.push(...tri.map((p,k)=>Math.hypot(p.x-tri[(k+1)%3].x,p.z-tri[(k+1)%3].z)));
  }
  expect(widths.length).toBeGreaterThan(0);
  expect(Math.max(...widths)).toBeLessThanOrEqual(.921);
});

it('does not propagate the frontage cut into the park or back of either building',()=>{
  const community=[[4,-7],[4,1],[2,1],[2,0],[-20,0]] as const;
  const retail=[[4,-7],[12,-7],[12,1],[4,1]] as const;
  const verge=southVerge(community,retail,[
    {position:[-23,14],y:3.7,halfWidth:1}, {position:[16,10],y:1.1,halfWidth:1} ]);
  expect(verge(-13,.14)?.weight).toBe(1);
  expect(verge(-13,10)?.weight).toBe(1);
  expect(verge(-13,10)!.y).toBeCloseTo(verge(-13,.14)!.y-.012*9.86,4);
  for(const [x,z] of [[-35,3],[-8,-4],[9,-3],[1,19],[20,3]]) expect(verge(x,z)).toBeUndefined();
});
