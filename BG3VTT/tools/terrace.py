"""Run in Blender 4.4 background with terrace.json and materials.png beside this file."""
import bpy,json,time,math
from pathlib import Path
from mathutils import Vector,Matrix
out=Path(__file__).resolve().parent
start=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.get_devices()
for d in prefs.devices:
    d.use=d.type=='OPTIX' and '4060' in d.name
    if d.use: print('GPU',d.type,d.name,flush=True)
assert any(d.use for d in prefs.devices)
scene.cycles.device='GPU'
scene.cycles.use_denoising=True
scene.cycles.max_bounces=4
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.render.use_file_extension=True
scene.world=bpy.data.worlds.new('Twilight')
scene.world.use_nodes=True
world=scene.world.node_tree
sky=world.nodes.new('ShaderNodeTexCoord')
split=world.nodes.new('ShaderNodeSeparateXYZ')
ramp=world.nodes.new('ShaderNodeValToRGB')
world.links.new(sky.outputs['Normal'],split.inputs[0])
world.links.new(split.outputs['Z'],ramp.inputs[0])
ramp.color_ramp.elements[0].color=(.07,.135,.305,1)
ramp.color_ramp.elements[1].color=(.004,.012,.041,1)
world.links.new(ramp.outputs[0],world.nodes['Background'].inputs[0])
atlas=bpy.data.images.load(str(out/'materials.png'))
atlas.pack()
names='Flagstone Limestone Slate Cobble Oak Walnut Brass Steel Earth Rock Marble Brick Velvet Linen Parchment Verdigris Lantern Arc Jade Leaf Glass'.split()
materials=[]
for i,name in enumerate(names):
    m=bpy.data.materials.new(name)
    materials.append(m)
    m.use_nodes=True
    tree=m.node_tree
    p=tree.nodes.get('Principled BSDF')
    if i<16:
        img=tree.nodes.new('ShaderNodeTexImage')
        img.image=atlas
        coord=tree.nodes.new('ShaderNodeTexCoord')
        def vector(source,op,value):
            node=tree.nodes.new('ShaderNodeVectorMath');node.operation=op
            tree.links.new(source,node.inputs[0]);node.inputs[1].default_value=value
            return node.outputs[0]
        v=vector(coord.outputs['UV'],'MODULO',(2,2,2))
        v=vector(v,'SUBTRACT',(1,1,1))
        v=vector(v,'ABSOLUTE',(0,0,0))
        v=vector(v,'MULTIPLY',(-1,-1,-1))
        v=vector(v,'ADD',(1,1,1))
        v=vector(v,'MULTIPLY',(.2425,.2425,0))
        v=vector(v,'ADD',((i%4+.015)/4,(3-i//4+.015)/4,0))
        tree.links.new(v,img.inputs[0])
        tree.links.new(img.outputs[0],p.inputs['Base Color'])
        p.inputs['Metallic'].default_value=.46 if i in (6,7,15) else .04
        p.inputs['Roughness'].default_value=.38 if i in (6,7,15) else .79
        bump=tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.24
        bump.inputs['Distance'].default_value=.055
        tree.links.new(img.outputs[0],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],p.inputs['Normal'])
    else:
        c=[(1,.4,.09,1),(.14,.8,1,1),(.1,1,.44,1),(.08,.15,.08,1),(.02,.04,.1,1)][i-16]
        p.inputs['Base Color'].default_value=c
        p.inputs['Emission Color'].default_value=c
        p.inputs['Emission Strength'].default_value=4 if i<19 else .04
def chunks(a,n):
    return zip(*[iter(a)]*n)
for batch in json.loads((out/'terrace.json').read_text()):
    i=batch['material']
    verts=[];faces=[];uv=[]
    for a in chunks(batch['transforms'],16):
        matrix=Matrix(list(chunks(a,4))).transposed()
        offset=len(verts)
        for v in chunks(batch['vertices'],3):
            x,y,z=matrix@Vector(v)
            verts.append((x-80,40-z,y))
        faces.extend(tuple(j+offset for j in f) for f in chunks(batch['indices'],3))
        uv.extend(chunks(batch['uv'],2))
    mesh=bpy.data.meshes.new(names[i])
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    coords=mesh.uv_layers.new()
    coords.data.foreach_set('uv',[c for loop in mesh.loops for c in uv[loop.vertex_index]])
    ob=bpy.data.objects.new(names[i],mesh)
    scene.collection.objects.link(ob)
    ob.data.materials.append(materials[i])
def light(name,loc,color,power,radius,kind='POINT'):
    lamp=bpy.data.lights.new(name,kind)
    lamp.energy=power;lamp.color=color
    if kind=='AREA':lamp.shape='DISK';lamp.size=radius
    else:lamp.shadow_soft_size=radius
    ob=bpy.data.objects.new(name,lamp);scene.collection.objects.link(ob);ob.location=loc
    if kind=='AREA':ob.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light('Afterglow',(-10,6,7),(1,.52,.22),2200,5,'AREA')
light('Sky rim',(9,-1,10),(.28,.61,1),1550,7,'AREA')
light('Platform',(0,0,1.45),(1,.43,.08),105,.25)
for j in range(6):
    a=.32+j*.936
    light('Promenade',(3.85*math.cos(a),-3.85*math.sin(a),.83),(1,.38,.075),88,.22)
light('Coach',(8,-2,2),(.2,.7,1),140,.38)
cam=bpy.data.objects.new('Terminus',bpy.data.cameras.new('Lens'))
scene.collection.objects.link(cam);scene.camera=cam
cam.location=(13,-18,10)
cam.rotation_euler=(Vector((2,0,-1.1))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=39
def render(name,w,h,samples,fmt):
    scene.cycles.samples=samples
    scene.render.resolution_x=w;scene.render.resolution_y=h
    scene.render.image_settings.file_format=fmt
    scene.render.filepath=str(out/name)
    bpy.ops.render.render(write_still=True)
    print('OUTPUT',name,samples,round(time.time()-start,2),flush=True)
render('terminus.jpg',1600,900,32,'JPEG')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'terminus.blend'))
cam.location=(0,-1,1.7);cam.rotation_euler=(math.pi/2,0,0)
cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
render('terminus.hdr',768,384,16,'HDR')
