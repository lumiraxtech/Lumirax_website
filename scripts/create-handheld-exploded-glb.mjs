import { writeFile } from "node:fs/promises";
import {
  AnimationClip, Box3, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry,
  Mesh, MeshStandardMaterial, Path, Shape, Vector2, Vector3, VectorKeyframeTrack,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { validateGlb } from "../server/security.mjs";

// Proportions are relative to the supplied exterior renders. No hidden components
// or manufacturing dimensions are represented by this presentation model.
const materials = Object.fromEntries(Object.entries({
  frame: ["#363a3f", 0.34, 0.34],
  graphite: ["#23262a", 0.48, 0.18],
  edge: ["#51565b", 0.31, 0.44],
  shield: ["#62676d", 0.3, 0.46],
  black: ["#16181b", 0.61, 0.12],
  cavity: ["#101517", 0.46, 0.12],
  pearl: ["#e9e8e3", 0.32, 0.06],
}).map(([key, [color, roughness, metalness]]) => [
  key, new MeshStandardMaterial({ name:key, color, roughness, metalness }),
]));
const model = new Group();
model.name = "Lumirax_Handheld_Exterior";
const parts = [];
const namedPart = (name, position, offset) => {
  const part = new Group();
  part.name = name;
  part.position.set(...position);
  model.add(part);
  parts.push({ part, offset: new Vector3(...offset) });
  return part;
};
function put(parent,geometry,material,x,y,z) {
  const mesh = new Mesh(geometry,materials[material]);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function box(parent, material, x,y,z, width,height,depth, radius = .025) {
  return put(parent, new RoundedBoxGeometry(width,height,depth,1,radius),material,x,y,z);
}
function disk(parent,material,x,y,z,radius,depth,segments=40,baseRadius=radius) {
  const geometry=new CylinderGeometry(radius,baseRadius,depth,segments);
  geometry.rotateX(Math.PI/2);
  return put(parent,geometry,material,x,y,z);
}
function outline(curve, points, reverse=false) {
  const ring=reverse ? [...points].reverse() : points;
  curve.moveTo(...ring[0]);
  ring.slice(1).forEach(point=>curve.lineTo(...point));
  curve.closePath();
  return curve;
}
function rim(parent,material,x,y,z,outer,inner,depth,angles=56,stretch=1) {
  const polygon=(radius,count)=>Array.from({length:count},(_,i)=>{
    const a=(i+.5)*Math.PI*2/count;
    return [radius*Math.cos(a),stretch*radius*Math.sin(a)];
  });
  const shape=outline(new Shape(),polygon(outer,angles));
  shape.holes.push(outline(new Path(),polygon(inner,Math.max(angles,40)),true));
  const bevel=Math.min(.014,depth*.22,(outer-inner)*.19);
  const g=new ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:32});
  g.translate(0,0,-(depth-2*bevel)/2);
  return put(parent,g,material,x,y,z);
}
function fastener(parent,x,y,z,r=.022) {
  disk(parent,"edge",x,y,z,r,.009,18);
  disk(parent,"cavity",x,y,z+.005,r*.61,.007,6);
}
function lens(parent,x,y,z,radius) {
  // A shallow domed profile based on the pale circular faces in the front views.
  const profile=[
    new Vector2(0,-.004),new Vector2(radius*.96,-.004),new Vector2(radius,0),
    ...Array.from({length:10},(_,i)=>{
      const t=(9-i)/10;
      return new Vector2(radius*t,.026*(1-t*t));
    }),
  ];
  const geometry=new LatheGeometry(profile,48);
  geometry.rotateX(Math.PI/2);
  return put(parent,geometry,"pearl",x,y,z);
}

const frame=namedPart("Annular_frame",[0,0,0],[0,0,0]);
rim(frame,"frame",0,0,0,.82,.69,.28,64,1.04);
rim(frame,"edge",0,0,.13,.813,.79,.022,64,1.04);
box(frame,"frame",0,0,.045,.27,1.87,.39,.10);
box(frame,"graphite",0,0,.125,1.53,.142,.24,.046);
for(const sign of [-1,1]){
  box(frame,"frame",0,sign*.93,-.005,.34,.369,.34,.069);
  for(const x of [-.087,.087]) box(frame,"edge",x,sign*.99,-.012,.028,.24,.346,.009);
  for(const x of [-.10,.10]) fastener(frame,x,sign*.914,.182,.022);
}

const grip=namedPart("Rear_grip",[0,.04,-.29],[.25,0,-.80]);
box(grip,"graphite",0,0,-.01,.36,1.27,.26,.10);
box(grip,"frame",0,0,-.19,.30,.88,.28,.11);
box(grip,"edge",0,.515,-.095,.422,.23,.31,.067);
box(grip,"graphite",0,-.54,-.10,.404,.22,.31,.065);
box(grip,"graphite",0,-.02,-.324,.247,.65,.031,.028);
for(const y of [-.455,-.38,.438]) box(grip,"black",.01,y,-.27,.086,.051,.046,.018);
for(const sign of [-1,1]){
  for(let i=0;i<11;i++) box(grip,"edge",sign*.188,(i-5)*.072,-.042,.054,.024,.119,.008);
}

for(const sign of [-1,1]){
  const name=sign>0?"Upper":"Lower";
  const rack=namedPart(name+"_three_housings",[0,sign*1.18,.277],[0,sign*.50,.09]);
  box(rack,"graphite",0,0,-.20,1.50,.35,.195,.043);
  const faces=namedPart(name+"_circular_faces",[0,sign*1.18,.565],[0,sign*.53,.51]);
  for(const x of [-.514,0,.514]){
    box(rack,"graphite",x,0,-.032,.49,.49,.565,.127);
    box(rack,"edge",x,0,.255,.476,.476,.068,.090);
    disk(rack,"cavity",x,0,.294,.204,.017,56);
    for(const dx of [-.164,.164]) for(const dy of [-.164,.164]) fastener(rack,x+dx,dy,.294,.023);
    lens(faces,x,0,.01,.196);
  }
  const hood=namedPart(name+"_outer_shield",[0,sign*1.277,-.09],[0,sign*.52,-.64]);
  box(hood,"shield",0,sign*.033,-.18,1.58,.34,.099,.053);
  box(hood,"shield",0,sign*.196,.026,1.58,.081,.445,.036);
  for (const x of [-.733,.733]){
    box(hood,"shield",x,0,.045,.103,.36,.457,.054);
  }
}

const front=namedPart("Front_optical_housing",[0,.015,.262],[-.21,0,.72]);
disk(front,"graphite",0,0,.024,.264,.18,10,.228);
rim(front,"edge",0,0,.114,.225,.184,.046,48);
disk(front,"cavity",0,0,.116,.18,.035,48);
for(const x of [-.059,.059]) for(const y of [-.059,.059]){
  rim(front,"frame",x,y,.141,.049,.033,.019,24);
  box(front,"black",x,y,.145,.047,.046,.014,.009);
}
for(const sign of [-1,1]){
  const optical=namedPart((sign>0?"Upper":"Lower")+"_body_insert",[0,sign*.465,.258],[sign*.33,sign*.10,.53]);
  box(optical,"frame",0,0,.018,.295,.331,.128,.050);
  rim(optical,"edge",0,0,.092,.132,.089,.022,40);
  disk(optical,"cavity",0,0,.095,.086,.025,40);
  for(let i=0;i<6;i++){
    const a=Math.PI*i/3;
    fastener(optical,.112*Math.cos(a),.112*Math.sin(a),.112,.014);
  }
}

const mounts = [25,62,116,155,204,244,295,338];
for(const [index,degrees] of mounts.entries()){
  const angle=degrees*Math.PI/180,x=Math.cos(angle),y=Math.sin(angle);
  const frontFacing=index%2===0;
  const mount=namedPart("Perimeter_mount_"+String(index+1).padStart(2,"0"),
    [x*.797,y*.818,frontFacing?.111:-.108],[x*(frontFacing?.52:.32),y*.36,frontFacing?.38:-.37]);
  mount.rotation.y=frontFacing?x*.47:-x*.51;
  mount.rotation.x=frontFacing?-y*.44:y*.45;
  mount.rotation.z=angle;
  box(mount,"graphite",-.053,0,-.068,.245,.205,.185,.043);
  rim(mount,"frame",0,0,.016,.194,.131,.147,9);
  rim(mount,"edge",0,0,.094,.166,.129,.017,42);
  disk(mount,"frame",0,0,.069,.068,.105,32);
  for(let spoke=0;spoke<6;spoke++){
    const azimuth=(spoke+.5)*Math.PI/3;
    box(mount,"frame",.105*Math.cos(azimuth),.105*Math.sin(azimuth),.072,.115,.035,.038,.012).rotation.z=azimuth;
  }
  for(const side of [-1,1]) box(mount,"graphite",.011,side*.15,-.023,.176,.075,.16,.032);
}

// Keep each moving assembly as a named transform while combining its same-material meshes.
for(const {part} of parts){
  const buckets=new Map();
  for (const mesh of [...part.children]){
    mesh.updateMatrix();
    const geometry=mesh.geometry;
    const meshGeometry=geometry.index ? geometry.toNonIndexed() : geometry.clone();
    meshGeometry.applyMatrix4(mesh.matrix);
    meshGeometry.deleteAttribute("uv");
    geometry.dispose();
    const batch=buckets.get(mesh.material) ?? [];
    batch.push(meshGeometry);
    buckets.set(mesh.material,batch);
  }
  part.clear();
  for(const [material,geometries] of buckets){
    const merged=mergeGeometries(geometries);
    geometries.forEach(geometry=>geometry.dispose());
    if(!merged) throw new Error("無法合併零件 "+part.name);
    part.add(new Mesh(mergeVertices(merged),material));
    merged.dispose();
  }
}
const times=Array.from({length:109},(_,index)=>index/12);
const ease=value=>value*value*(3-2*value);
const clamp=value=>Math.min(1,Math.max(0,value));
const tracks=parts.filter(({offset})=>offset.lengthSq()>0).map(({part,offset},index)=>{
  const delay=(index%5)*.11;
  const values=times.flatMap(time=>{
    const t=ease(clamp((time-.82-delay)/(2.85-delay)))*(1-ease(clamp((time-5.28-delay)/(3.05-delay))));
    return part.position.clone().addScaledVector(offset,t).toArray();
  });
  return new VectorKeyframeTrack(part.name+".position",times,values);
});
const clip=new AnimationClip("Exterior_Exploded_View",9,tracks);

// The Three.js exporter writes its binary buffers using the browser's FileReader API.
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer();
    this.onloadend?.();
  }
};
const bytes=Buffer.from(await new GLTFExporter().parseAsync(model,{binary:true,animations:[clip]}));
validateGlb(bytes);
const destination=process.argv[2];
if(!destination) throw new Error("請提供 GLB 輸出檔案路徑");
await writeFile(destination,bytes);
console.log({parts:parts.length,animatedParts:tracks.length,bytes:bytes.length,size:new Box3().setFromObject(model).getSize(new Vector3()).toArray()});
