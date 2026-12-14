"""Arma la misma escena sin ventana, guarda el .blend y un render."""
import os
import runpy

import bpy

aqui = os.path.dirname(os.path.abspath(__file__))
raiz = os.path.dirname(aqui)

bpy.ops.wm.read_factory_settings(use_empty=True)
runpy.run_path(os.path.join(aqui, "piramide.py"))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(raiz, "piramide-madera.blend"))

escena = bpy.context.scene
escena.render.resolution_percentage = 50
escena.render.filepath = os.path.join(raiz, "piramide-madera.png")
bpy.ops.render.render(write_still=True)
print("RENDER-LISTO")
