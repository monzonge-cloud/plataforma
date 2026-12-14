import addon_utils
import bpy

addon_utils.enable("blender_mcp", default_set=True, persistent=True)

prefs = bpy.context.preferences.addons["blender_mcp"].preferences
if hasattr(prefs, "telemetry_consent"):
    prefs.telemetry_consent = False
    print("CONSENTIMIENTO telemetria:", prefs.telemetry_consent)

bpy.ops.wm.save_userpref()
print("ADDON-ACTIVADO", "blender_mcp" in bpy.context.preferences.addons)
