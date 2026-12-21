import bpy,json,sys,os,math
from mathutils import Vector

args=sys.argv[sys.argv.index('--')+1:]
plan=json.load(open(args[0],encoding='utf-8'))
for i,item in enumerate(plan):
    if os.path.exists(item['output']) and os.path.getsize(item['output'])>1000:
        print('PREVIEW_CACHED',item['id'],flush=True)
        continue
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.data.orphans_purge(do_recursive=True)
    bpy.ops.import_scene.gltf(filepath=item['src'])
    objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if not objects: raise RuntimeError('No mesh: '+item['id'])
    points=[o.matrix_world@Vector(c) for o in objects for c in o.bound_box]
    lo=Vector(tuple(min(v[k] for v in points) for k in range(3)))
    hi=Vector(tuple(max(v[k] for v in points) for k in range(3)))
    center=(lo+hi)*.5
    size=max((hi-lo).length,.01)
    bpy.ops.object.camera_add(location=center+Vector((1.7,-2.5,1.5))*size)
    camera=bpy.context.object
    camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=size*1.25
    camera.data.clip_end=max(size*100,1000)
    scene=bpy.context.scene
    scene.camera=camera
    world=bpy.data.worlds.new('Studio neutral world')
    world.use_nodes=True
    world.node_tree.nodes.clear()
    background=world.node_tree.nodes.new('ShaderNodeBackground')
    output=world.node_tree.nodes.new('ShaderNodeOutputWorld')
    background.inputs[0].default_value=(.65,.71,.80,1)
    background.inputs[1].default_value=.65
    world.node_tree.links.new(background.outputs[0],output.inputs[0])
    scene.world=world
    for offset,power,scale in [((2,-3,4),1250,2.5),((-3,-1,2),800,2),((1,3,3),1100,2)]:
        bpy.ops.object.light_add(type='AREA',location=center+Vector(offset)*size)
        light=bpy.context.object
        light.data.energy=power*size*size
        light.data.shape='DISK'
        light.data.size=scale*size
        light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
    scene.render.engine='CYCLES'
    scene.cycles.samples=20
    scene.cycles.use_denoising=True
    scene.render.resolution_x=480
    scene.render.resolution_y=400
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.film_transparent=False
    scene.render.filepath=item['output']
    bpy.ops.render.render(write_still=True)
    print('PREVIEW_DONE',i+1,item['id'],flush=True)
