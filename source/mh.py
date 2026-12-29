import os,sys,bpy
SP=os.environ.get('AUNTY_WORK',os.getcwd())  # work folder with the MPFB add-on data and textures
import addon_utils
addon_utils.enable('bl_ext.user_default.mpfb',default_set=True)
import importlib
P='bl_ext.user_default.mpfb.'
HumanService=importlib.import_module(P+'services.humanservice').HumanService
TargetService=importlib.import_module(P+'services.targetservice').TargetService
AssetService=importlib.import_module(P+'services.assetservice').AssetService
AssetService.update_all_asset_lists()
