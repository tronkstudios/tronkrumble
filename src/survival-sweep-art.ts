import * as T from 'three';
import { arenaSupports,type ArenaId } from './arenas';
import { survivalSweep,SWEEP_HALF_WIDTH } from './survival-sweep';

const SLATS=80, SPACE=.46;
export function createSurvivalSweepArt(arena:ArenaId,reducedMotion:boolean) {
  const root=new T.Group();
  root.visible=false;
  const geometry=new T.BufferGeometry();
  const coords=new Float32Array(SLATS*6*3);
  const points=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',points);
  const material=new T.MeshBasicMaterial({color:0xffe055,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false,toneMapped:false});
  const floor=new T.Mesh(geometry,material);
  floor.frustumCulled=false; floor.renderOrder=5;
  root.add(floor);
  const receiver=new T.Mesh(new T.ConeGeometry(.45,1.3,3),new T.MeshBasicMaterial({color:0xffdfa1,toneMapped:false}));
  const up=new T.Vector3(0,1,0), heading=new T.Vector3();
  root.add(receiver);
  let prev=-1;
  return {root,update(tick:number,done:boolean){
    // Use whole physics ticks so the marker never gets ahead of a guest's confirmed frame.
    if(done){root.visible=false;return;}
    if(tick===prev)return;
    prev=tick;
    const wave=survivalSweep(arena,tick);
    root.visible=Boolean(wave);
    if(!wave)return;
    material.color.setHex(wave.warning?0xffd754:0x63ffe9);
    material.opacity=wave.warning?.86:reducedMotion?.79:.94;
    const u=wave.axis==='x';
    const line=wave.line+(wave.warning?.9*wave.direction:0);
    const half=wave.warning?.24:SWEEP_HALF_WIDTH;
    let n=0;
    const span=wave.warning?.18:SPACE*.505;
    const vertex=(along:number,side:number)=>{
      const x=u?along:side,z=u?side:along;
      coords[n++]=x; coords[n++]=.07; coords[n++]=z;
    };
    for(let i=0;i<SLATS;i++){
      const side=(i-SLATS/2)*SPACE;
      const x=u?line:side,z=u?side:line;
      if(!arenaSupports(arena,x,z))continue;
      vertex(line-half,side-span);vertex(line+half,side-span);vertex(line+half,side+span);
      vertex(line-half,side-span);vertex(line+half,side+span);vertex(line-half,side+span);
    }
    points.needsUpdate=true;
    geometry.setDrawRange(0,n/3);
    receiver.visible=wave.warning;
    receiver.position.set(u?line:0,.68,u?0:line);
    receiver.quaternion.setFromUnitVectors(up,heading.set(u?wave.direction:0,0,u?0:wave.direction));
  },dispose(){geometry.dispose();material.dispose();receiver.geometry.dispose();receiver.material.dispose();}};
}
