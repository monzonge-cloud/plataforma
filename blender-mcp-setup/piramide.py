import bpy
from mathutils import Vector

scene = bpy.context.scene

# solo se quita el cubo de la prueba de conexion
viejo = bpy.data.objects.get("CuboPrueba")
if viejo:
    bpy.data.objects.remove(viejo, do_unlink=True)


def madera(nombre, oscuro, claro, escala):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    n, l = mat.node_tree.nodes, mat.node_tree.links
    bsdf = n["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.45
    coord = n.new("ShaderNodeTexCoord")
    mapeo = n.new("ShaderNodeMapping")
    mapeo.inputs["Scale"].default_value = escala
    ruido = n.new("ShaderNodeTexNoise")
    ruido.inputs["Scale"].default_value = 3.0
    ruido.inputs["Detail"].default_value = 8.0
    rampa = n.new("ShaderNodeValToRGB")
    rampa.color_ramp.elements[0].position = 0.38
    rampa.color_ramp.elements[0].color = (*oscuro, 1)
    rampa.color_ramp.elements[1].position = 0.64
    rampa.color_ramp.elements[1].color = (*claro, 1)
    l.new(coord.outputs["Object"], mapeo.inputs["Vector"])
    l.new(mapeo.outputs["Vector"], ruido.inputs["Vector"])
    l.new(ruido.outputs["Fac"], rampa.inputs["Fac"])
    l.new(rampa.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def caja(nombre, dim, pos, mat, bisel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.name = nombre
    o.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    m = o.modifiers.new("Bisel", "BEVEL")
    m.width = bisel
    m.segments = 2
    return o


nogal = madera("MaderaMesa", (0.05, 0.018, 0.006), (0.16, 0.065, 0.022), (1.0, 7.0, 7.0))
pino = madera("MaderaBloques", (0.28, 0.13, 0.04), (0.65, 0.39, 0.16), (1.5, 8.0, 8.0))

# mesa: la tapa queda con la cara superior en z = 1.5
caja("Mesa_Tapa", (4.0, 2.6, 0.18), (0, 0, 1.41), nogal, 0.04)
for i, (x, y) in enumerate(((-1.75, -1.05), (1.75, -1.05), (-1.75, 1.05), (1.75, 1.05)), 1):
    caja(f"Mesa_Pata{i}", (0.18, 0.18, 1.32), (x, y, 0.66), nogal)

# piramide de bloques: 4x4, 3x3, 2x2, 1
lado, sep = 0.38, 0.015
for nivel, n in enumerate((4, 3, 2, 1)):
    z = 1.5 + lado / 2 + nivel * lado
    inicio = -(n - 1) * (lado + sep) / 2
    for i in range(n):
        for j in range(n):
            pos = (inicio + i * (lado + sep), inicio + j * (lado + sep), z)
            caja(f"Bloque_{nivel + 1}_{i + 1}{j + 1}", (lado, lado, lado), pos, pino)

suelo_mat = bpy.data.materials.new("Suelo")
suelo_mat.use_nodes = True
suelo_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.075, 0.07, 1)
caja("Suelo", (14, 14, 0.1), (0, 0, -0.05), suelo_mat)


def mirar(o, destino):
    o.rotation_euler = (Vector(destino) - o.location).to_track_quat("-Z", "Y").to_euler()


def luz(nombre, energia, color, tam, pos):
    datos = bpy.data.lights.new(nombre, "AREA")
    datos.energy, datos.color, datos.size = energia, color, tam
    o = bpy.data.objects.new(nombre, datos)
    o.location = pos
    scene.collection.objects.link(o)
    mirar(o, (0, 0, 1.8))
    return o


luz("LuzCalida", 220, (1.0, 0.62, 0.30), 1.5, (-2.8, -2.6, 4.4))
luz("LuzRelleno", 40, (1.0, 0.80, 0.62), 3.0, (3.2, -2.0, 2.6))

mundo = scene.world or bpy.data.worlds.new("Mundo")
scene.world = mundo
mundo.use_nodes = True
fondo = mundo.node_tree.nodes["Background"]
fondo.inputs["Color"].default_value = (0.05, 0.03, 0.025, 1)
fondo.inputs["Strength"].default_value = 1.0

cam_datos = bpy.data.cameras.new("CamaraFrente")
cam_datos.lens = 50
cam = bpy.data.objects.new("CamaraFrente", cam_datos)
cam.location = (0, -9.2, 3.7)
scene.collection.objects.link(cam)
mirar(cam, (0, 0, 1.35))
scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080

# vista 3D: a traves de la camara, con luces y materiales
for ventana in bpy.context.window_manager.windows:
    for area in ventana.screen.areas:
        if area.type == "VIEW_3D":
            espacio = area.spaces.active
            espacio.shading.type = "RENDERED"
            espacio.overlay.show_overlays = False
            espacio.region_3d.view_perspective = "CAMERA"

for o in bpy.context.selected_objects:
    o.select_set(False)

print("OBJETOS", len(scene.objects))
