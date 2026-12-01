import { InstancedMesh, Matrix3, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { siteTerrainSampler } from './site-terrain-sampler';

type Point = readonly [number, number];
type Section = { readonly position: Point; readonly y: number; readonly halfWidth: number };
const smooth = (v: number) => { const t=Math.max(0, Math.min(1,v)); return t*t*(3-2*t); };

/**
 * Survey-independent grading section between the actual stepped south wall
 * and the finished outer walk. Each column uses its own pavement elevation;
 * it is not a radius around one window and does not inherit the old hillside.
 */
export function southVerge(community: readonly Point[], retail: readonly Point[], walk: readonly Section[]) {
  const a=community[4], b=community[3], length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length;
  const frame=(x:number,z:number):Point=>[(x-a[0])*dx+(z-a[1])*dz, -(x-a[0])*dz+(z-a[1])*dx];
  const step=frame(...community[2])[1], last=Math.max(...retail.map(p=>frame(...p)[0]));
  const north=Math.min(...retail.map(p=>frame(...p)[1]));
  const rows=walk.map(s=>({ uv:frame(...s.position), y:s.y, w:s.halfWidth }));
  const eastWalk=rows.at(-1);
  const spans=rows.slice(1).flatMap((b,i)=>{
    const a=rows[i], du=b.uv[0]-a.uv[0];
    // Only the south-facing stretch of the U-shaped public walk; not its
    // opposite bank or its perpendicular return beside the garage road.
    return du>.001 && Math.max(a.uv[0],b.uv[0])>=-8 && Math.min(a.uv[0],b.uv[0])<=last+2.5
      ? [{a,b,du}] : [];
  });
  return (x:number,z:number) => {
    const [u,v]=frame(x,z);
    if(u>last-1.8 && eastWalk && eastWalk.uv[1]<north+3 && v<step+1){
      // Around the low shop return the *end* of the square walk and the
      // baked planted skin used to poke through the gate-side landing.
      const outer=eastWalk.uv[0]+eastWalk.w;
      const weight=smooth((u-last+1.8)/1.45)*smooth((outer+2-u)/1.8)
        *smooth((v-north+4)/2.8)*smooth((step+1-v)/.8);
      if(weight>0) return {weight,y:eastWalk.y-.085};
    }
    if (u<=-8 || u>=last+2.25 || v < -2.6 || v > 24) return;
    let curb=-Infinity, y=0, w=0;
    for(const {a,b,du} of spans){
      const t=(u-a.uv[0])/du;
      if(t<0 || t>1) continue;
      const at=a.uv[1]+(b.uv[1]-a.uv[1])*t;
      if(at<=curb) continue;
      curb=at; y=a.y+(b.y-a.y)*t; w=a.w+(b.w-a.w)*t;
    }
    // Ease a short distance underneath the projecting corner, never raise
    // through a podium or continue grading into the inter-parcel park.
    const wall=step*smooth((u-length)/1.2);
    const weight=smooth((u+8)/3.25)*smooth((last+2.25-u)/2.25)
      *smooth((v-wall+2.4)/1.6)*smooth((curb+w+.55-v)/.95);
    if(weight<=0) return;
    return {weight,y:y-.085+.012*Math.max(0,curb-w-v)};
  };
}

/** Garage trimming and the lift approach recompute the baked grass's normals.
 * Smooth only the reshaped frontage after both, not every hillside on site. */
export function finishSouthVerge(model: Object3D, community: readonly Point[], retail: readonly Point[], walk: readonly Section[]) {
  const terrain=model.getObjectByName('SM_Parcels_Roads_And_Stream');
  if (!terrain || !walk.length) return;
  const section=southVerge(community,retail,walk), bounds=[...community,...retail];
  const lo:Point=[Math.min(...bounds.map(p=>p[0]))-15, Math.min(...bounds.map(p=>p[1]))-15];
  const hi:Point=[Math.max(...bounds.map(p=>p[0]))+15, Math.max(...bounds.map(p=>p[1]))+15];
  terrain.traverseVisible(node=>{
    if (!(node instanceof Mesh) || Array.isArray(node.material) || node.material.name!=='MAT_Site_Grass') return;
    const position=node.geometry.getAttribute('position'), normal=node.geometry.getAttribute('normal');
    if(!normal) return;
    const surface=siteTerrainSampler([node],lo,hi);
    const p=new Vector3(), n=new Vector3(), previous=new Vector3();
    const local=new Matrix3().getNormalMatrix(node.matrixWorld.clone().invert());
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld);
      const {x,y,z}=p;
      if(x<lo[0] || z<lo[1] || x>hi[0] || z>hi[1]) continue;
      const along=section(x,z);
      if(!along || Math.abs(surface([x,z],y)-y)>.16) continue;
      const e=.5;
      n.set(surface([x-e,z],y)-surface([x+e,z],y),2*e,surface([x,z-e],y)-surface([x,z+e],y)).applyNormalMatrix(local);
      previous.fromBufferAttribute(normal,i).lerp(n,along.weight).normalize();
      normal.setXYZ(i,previous.x,previous.y,previous.z);
    }
    normal.needsUpdate=true;
    const matrix=new Matrix4();
    model.traverseVisible(tree=>{
      if (!(tree instanceof InstancedMesh) || !tree.parent?.name.startsWith('Courtyard_Grove_Instances')) return;
      const inverse=tree.matrixWorld.clone().invert();
      let changed=false;
      for(let i=0;i<tree.count;i++){
        tree.getMatrixAt(i,matrix);
        p.setFromMatrixPosition(matrix).applyMatrix4(tree.matrixWorld);
        const grade=section(p.x,p.z);
        if(!grade || grade.weight<.98) continue;
        const root=surface([p.x,p.z],p.y);
        if(Math.abs(p.y-root)<.015) continue;
        matrix.setPosition(p.setY(root).applyMatrix4(inverse));
        tree.setMatrixAt(i,matrix);
        changed=true;
      }
      if(changed){tree.instanceMatrix.needsUpdate=true; tree.computeBoundingBox(); tree.computeBoundingSphere();}
    });
  });
}
