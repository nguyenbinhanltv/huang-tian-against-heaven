"""The same picture, half as wide and half as high: blender -b -P half.py -- in.webp out.webp"""
import bpy, sys
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
im = bpy.data.images.load(src); im.scale(im.size[0] // 2, im.size[1] // 2); im.filepath_raw = out; im.file_format = 'WEBP'; im.save(quality=88)
