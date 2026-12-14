import bpy


def preparar():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    if not getattr(bpy.context.scene, "blendermcp_server_running", False):
        bpy.ops.blendermcp.start_server()
    print("ESCENA-VACIA objetos:", len(bpy.data.objects))
    return None


# espera a que la ventana y el complemento terminen de cargar
bpy.app.timers.register(preparar, first_interval=2.0)
