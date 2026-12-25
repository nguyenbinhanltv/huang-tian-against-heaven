// What the game may take from its libraries. The build puts those into a file of their own (vite.config.ts), which keeps its name, and stays in the player's browser from one release to the next, for as long as nobody takes a thing out of it that was not taken before. So everything taken stands here, whether this release uses it or not; `pnpm verify --only dist` says what is missing.
export {
  AdditiveBlending, AnimationAction, AnimationClip, AnimationMixer, BackSide, Bone, Box2, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Camera, CanvasTexture, CircleGeometry, ClampToEdgeWrapping, Color, ConeGeometry, CustomBlending, CylinderGeometry, DataTexture, DataUtils, DirectionalLight, DoubleSide, DstColorFactor, DynamicDrawUsage,
  Euler, Float32BufferAttribute, FloatType, FogExp2, FrontSide, Frustum, Group, HalfFloatType, HemisphereLight, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, LOD, LatheGeometry, Layers, Light, Line, LineSegments, LinearFilter, LinearMipmapLinearFilter, LoopOnce, LoopRepeat,
  Material, MathUtils, Matrix3, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, MultiplyBlending, NearestFilter, NoBlending, NoColorSpace, NoToneMapping, NormalBlending, Object3D, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Points, Quaternion,
  RGBAFormat, RGBFormat, RGFormat, Ray, RedFormat, RepeatWrapping, RingGeometry, SRGBColorSpace, Scene, ShaderChunk, ShaderMaterial, Skeleton, SkinnedMesh, Sphere, SphereGeometry, Spherical, SrcAlphaFactor, Texture, Uint16BufferAttribute, Uint32BufferAttribute, UnsignedByteType, UnsignedInt101111Type, UnsignedShortType, Vector2, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer, ZeroFactor,
} from 'three';
export { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { clone } from 'three/addons/utils/SkeletonUtils.js';
export { StrictMode, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
export { createRoot } from 'react-dom/client';
