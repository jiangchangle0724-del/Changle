"""Two stencils of the same city (tv_city.py), for the weather: `front`, whatever stands before the mountains, so that
clouds can go by between the two; `mist`, how far away each spot is, which is how much of it a grey day takes."""
from tv_city import *
import tv_city


def built():
    tv_city.HOUR = "day"; rnd.seed(1886); s = reset(); s.world.node_tree.nodes["Background"].inputs[1].default_value = 0
    mountains(); before = set(bpy.data.objects); far_shore(); hills = [o for o in bpy.data.objects if o not in before and o.location.y > 9]
    city(); bridge(); sails(); lookout(); stadium(); dome(); water()
    return s, [o for o in before if o.type == "MESH"] + hills


def white(emit=1.0):
    m = bpy.data.materials.new("white"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value = emit; o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o.inputs[0])
    return m, nt, e


def shoot(s, path, px, samples):
    s.view_settings.view_transform = "Raw"; s.cycles.use_denoising = False; s.cycles.max_bounces = 0
    cam(px); s.cycles.samples = samples; s.render.filepath = path; bpy.ops.render.render(write_still=True)


def front(path, px, samples=24):
    s, far = built()
    for o in far: o.is_holdout = True
    s.view_layers[0].material_override = white()[0]; shoot(s, path, px, samples)


def mist(path, px, samples=24):
    s, _ = built(); m, nt, e = white()
    d = nt.nodes.new("ShaderNodeCameraData"); r = nt.nodes.new("ShaderNodeValToRGB"); mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = 34; mr.inputs[2].default_value = 67
    nt.links.new(d.outputs["View Distance"], mr.inputs[0]); nt.links.new(mr.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], e.inputs[0])
    c = r.color_ramp.elements; at = lambda y: (50 + y - 34) / 33; c[0].position = at(-14); c[0].color = (0.05,) * 3 + (1,); c[1].position = at(15); c[1].color = (1, 1, 1, 1)
    for y, k in ((-1, .13), (1.5, .20), (3.5, .32), (5.8, .48), (8.6, .66), (11, .86)): c.new(at(y)).color = (k, k, k, 1)
    s.view_layers[0].material_override = m; shoot(s, path, px, samples)

