import {Float32BufferAttribute,Box3,Vector3} from 'three';
export function withBoxUv(geometry){
 if(geometry.getAttribute('uv'))return geometry;
 const output=geometry.index?geometry.toNonIndexed():geometry.clone(),position=output.getAttribute('position');
 if(!position)return output;
 const bounds=new Box3().setFromBufferAttribute(position),size=bounds.getSize(new Vector3()),uv=new Float32Array(position.count*2);
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3(),edge=new Vector3();
 const coordinate=(v,axis)=>(v[axis]-bounds.min[axis])/Math.max(1e-8,size[axis]);
 for(let i=0;i+2<position.count;i+=3){
  a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1);c.fromBufferAttribute(position,i+2);
  normal.subVectors(b,a).cross(edge.subVectors(c,a));
  const axes=Math.abs(normal.z)>=Math.max(Math.abs(normal.x),Math.abs(normal.y))?['x','y']:Math.abs(normal.x)>=Math.abs(normal.y)?['z','y']:['x','z'];
  for(const[j,v]of[a,b,c].entries()){uv[(i+j)*2]=coordinate(v,axes[0]);uv[(i+j)*2+1]=coordinate(v,axes[1]);}
 }
 output.setAttribute('uv',new Float32BufferAttribute(uv,2));return output;
}
