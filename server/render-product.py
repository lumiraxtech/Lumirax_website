import bpy, sys, json, math, os
from mathutils import Vector, Matrix

cfg_path=sys.argv[sys.argv.index('--')+1]
with open(cfg_path,encoding='utf-8') as stream: cfg=json.load(stream)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
extension=os.path.splitext(cfg['input'])[1].lower()
if extension=='.glb': bpy.ops.import_scene.gltf(filepath=cfg['input'])
elif extension=='.obj': bpy.ops.wm.obj_import(filepath=cfg['input'],use_split_objects=True)
elif extension=='.stl': bpy.ops.wm.stl_import(filepath=cfg['input'])
else: raise RuntimeError('不支援此三維檔案格式')
objects=[obj for obj in bpy.context.scene.objects if obj.type=='MESH']
if not objects or len(objects)>300: raise RuntimeError('模型需有 1–300 個網格零件')
corners=[obj.matrix_world@Vector(corner) for obj in objects for corner in obj.bound_box]
low=Vector(tuple(min(c[i] for c in corners) for i in range(3)));high=Vector(tuple(max(c[i] for c in corners) for i in range(3)));center=(low+high)/2;extent=max(high-low)
if extent<=0: raise RuntimeError('模型尺寸無效')
scale=3.0/extent;parts=[];bases={};total_triangles=0
for index,obj in enumerate(objects):
    world=obj.matrix_world.copy();bounds=[world@Vector(c) for c in obj.bound_box];middle=sum(bounds,Vector())/8;position=(middle-center)*scale
    obj.data=obj.data.copy()
    for vertex in obj.data.vertices: vertex.co=(world@vertex.co-middle)*scale
    obj.parent=None;obj.matrix_world=Matrix.Identity(4);obj.location=position
    obj.data.calc_loop_triangles();total_triangles+=len(obj.data.loop_triangles)
    size=[(max(v[i] for v in bounds)-min(v[i] for v in bounds))*scale for i in range(3)]
    parts.append({'id':obj.name,'name':obj.name,'center':list(position),'size':size,'vertices':len(obj.data.vertices)});bases[obj.name]=position.copy()
if total_triangles>2_000_000: raise RuntimeError('模型三角形數超出 200 萬上限')
analysis={'parts':parts,'meshCount':len(parts),'triangleCount':total_triangles,'canExplode':len(parts)>1,'sourceType':extension[1:],'bounds':list((high-low)*scale)}
if cfg.get('normalized'):
    bpy.ops.export_scene.gltf(filepath=cfg['normalized'],export_format='GLB')
with open(cfg['analysis'], 'w', encoding='utf-8') as stream: json.dump(analysis,stream,ensure_ascii=False)
print('STUDIO_ANALYSIS '+json.dumps({'meshes':len(parts),'triangles':total_triangles}),flush=True)
if cfg.get('analyzeOnly') and not cfg.get('cover'): sys.exit(0)
scene=bpy.context.scene;scene.render.engine='BLENDER_EEVEE';scene.render.resolution_x=cfg.get('width',640);scene.render.resolution_y=cfg.get('height',360);scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=cfg.get('transparent',False)
scene.world.use_nodes=True
def color(value):
    value=value.lstrip('#');return tuple(int(value[i:i+2],16)/255 for i in (0,2,4))+(1,)
background=color(cfg.get('background','#edf1f3'));scene.world.node_tree.nodes.get('Background').inputs[0].default_value=background;scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.35
if hasattr(scene,'eevee') and hasattr(scene.eevee,'taa_render_samples'): scene.eevee.taa_render_samples=16
def material(name,base,metal=.0,rough=.5):
    mat=bpy.data.materials.new(name);mat.use_nodes=True;shader=mat.node_tree.nodes.get('Principled BSDF');shader.inputs['Base Color'].default_value=base;shader.inputs['Metallic'].default_value=metal;shader.inputs['Roughness'].default_value=rough;return mat
default_mat=material('Studio silver',(.3,.42,.48,1),.6,.3)
for obj in objects:
    if not obj.data.materials: obj.data.materials.append(default_mat)
floor_z=(low.z-center.z)*scale-.12
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,floor_z));floor=bpy.context.object;floor.name='Studio floor';floor.data.materials.append(material('Floor',background,0,.65));floor.hide_render=cfg.get('transparent',False)
for name,location,energy,size in [('Key',(4,-5,7),1200,5),('Fill',(-4,-1,4),850,4),('Rim',(2,4,6),1500,3)]:
    data=bpy.data.lights.new(name,type='AREA');data.energy=energy;data.shape='DISK';data.size=size;obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.location=location;obj.rotation_euler=(Vector((0,0,0))-obj.location).to_track_quat('-Z','Y').to_euler()
camera_data=bpy.data.cameras.new('Studio camera');camera=bpy.data.objects.new('Studio camera',camera_data);scene.collection.objects.link(camera);scene.camera=camera;camera_data.type='ORTHO';camera_data.ortho_scale=max(5.4,4.2+cfg.get('distance',.8)*2);camera.location=(5,-7,4.1);camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat('-Z','Y').to_euler()
root=bpy.data.objects.new('Product turntable',None);scene.collection.objects.link(root)
for obj in objects: obj.parent=root
mode=cfg.get('operation','rotate');distance=cfg.get('distance',.8);turns=cfg.get('turns',1);axis=cfg.get('axis','radial');duration=cfg.get('duration',4);fps=cfg.get('fps',24);frames=max(1,round(duration*fps));scene.render.fps=fps
if mode in ('explode','explode-assemble','assemble','sequence') and len(objects)<2: raise RuntimeError('只有一個網格，無法依實際零件分解。請先拆分零件，或改用旋轉展示。')
overrides={str(p['id']):p for p in cfg.get('parts',[])};initial_camera=camera.location.copy()
def apply(t):
    root.rotation_euler=(0,0,2*math.pi*t*turns if mode=='rotate' else -.25+.35*t)
    if mode=='orbit':
        angle=2*math.pi*t*turns;camera.location=(8*math.sin(angle),-8*math.cos(angle),4.1);camera.rotation_euler=(-camera.location).to_track_quat('-Z','Y').to_euler()
    for index,obj in enumerate(objects):
        base=bases[obj.name];override=overrides.get(obj.name,{});obj.location=base.copy();obj.rotation_euler=(0,0,0)
        if override.get('enabled',True) is False: continue
        if mode=='explode-assemble': progress=math.sin(math.pi*t)**2
        elif mode=='assemble': progress=1-t
        elif mode=='sequence': progress=max(0,min(1,(t-index/max(1,len(objects))*.5)*2))
        elif mode=='explode': progress=t
        else: progress=0
        direction=Vector(override.get('direction',list(base.normalized()) if base.length>.01 else [math.cos(index*2.4),math.sin(index*2.4),.5]))
        if axis!='radial': direction=Vector((1,0,0) if axis=='x' else (0,1,0) if axis=='y' else (0,0,1))
        if direction.length>0: direction.normalize()
        obj.location+=direction*progress*distance*override.get('distanceScale',1)
        if mode=='operate':
            selected=override.get('selected',index==0)
            if selected:
                rotation_axis=override.get('rotationAxis',cfg.get('motionAxis','z'));angle=math.radians(override.get('angle',cfg.get('angle',360)))*t;obj.rotation_euler['xyz'.index(rotation_axis)]=angle
                motion=override.get('translation',cfg.get('translation',0));obj.location+=direction*motion*math.sin(t*math.pi*2)
if cfg.get('analyzeOnly'):
    apply(.18);scene.render.filepath=cfg['cover'];bpy.ops.render.render(write_still=True);print('STUDIO_COVER_READY',flush=True)
else:
    os.makedirs(cfg['frames'],exist_ok=True)
    for frame in range(frames):
        apply(frame/max(1,frames-1));scene.render.filepath=os.path.join(cfg['frames'],f'frame-{frame:05d}.png');bpy.ops.render.render(write_still=True);print(f'STUDIO_FRAME {frame+1}/{frames}',flush=True)
print('STUDIO_DONE',flush=True)
