// Fotostudio: rendert Kramlinge mit physikalischen Materialien in einen einzigen versteckten WebGL-Kontext.
// Jedes Bild ist ein Mittel aus vielen Aufnahmen mit leicht versetzter Kamera und Lichtquelle: das ergibt weiche
// Schatten, Umgebungsverdeckung, Tiefenschärfe und Kantenglättung in einem.
import * as THREE from 'three';
import { model, STRIDE, spark, rng, rnd } from './build.js';
import { SETS3D, ACCENT } from './scene.js';

const SHOTS = 16, PLATE_SHOTS = 48;

const HEAD_V = `attribute vec3 aCol; attribute vec4 aMat; attribute vec3 aLoc; varying vec3 vCol; varying vec4 vMat; varying vec3 vLoc; varying vec3 vWorld;
`;
const HEAD_F = `precision highp sampler3D;
varying vec3 vCol; varying vec4 vMat; varying vec3 vLoc; varying vec3 vWorld;
uniform sampler3D uNoise; uniform vec4 uGround; uniform float uFloor, uAmbient;
float ns(vec3 p){ return texture(uNoise, p / 64.0).r; }
float fbm(vec3 p){ return ns(p)*.5 + ns(p*2.03+7.1)*.26 + ns(p*4.1+3.7)*.15 + ns(p*8.3+1.9)*.09; }
float hgt, rgh, met, alp; vec3 emi;
vec3 bump(vec3 pos, vec3 n, float h){
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - g);
}
vec3 surface(vec3 c){
  int k = int(vMat.z + .5); vec3 p = vLoc; rgh = vMat.x; met = vMat.y; hgt = 0.; alp = 1.; emi = c * vMat.w;
  float big = fbm(p * 6.), fine = fbm(p * 40.);
  if (k == 0) { c *= .86 + .28 * big; rgh += (fine - .5) * .25; float s = smoothstep(.66, .7, ns(vec3(p.x*14., p.y*160., p.z*14.))); rgh += s * .12; hgt = fine * .0012; }
  else if (k == 1) { float g = fbm(vec3(p.x*9., p.y*1.1, p.z*9.)) * 5. + p.x * 3.; float r = abs(fract(g * 1.6) - .5) * 2.; float f = ns(vec3(p.x*130., p.y*7., p.z*130.));
    c *= mix(.5, 1.16, smoothstep(.0, .75, r)) * (.72 + .5 * f); c *= .8 + .4 * big; rgh += (1. - f) * .2; hgt = f * .004 + r * .002; }
  else if (k == 2) { float s = ns(vec3(p.x*18., p.y*230., p.z*18.)), st = smoothstep(.5, .72, big); c *= mix(1.05, .62, st); rgh += (s - .5) * .18 + st * .22 + (fine - .5) * .16; hgt = s * .0006 + fine * .0009; }
  else if (k == 3) { float e = smoothstep(.61, .64, fbm(p * 5. + 9.) * .75 + fine * .25 + .035); vec3 rust = mix(vec3(.16,.055,.02), vec3(.34,.13,.045), fine); c *= .82 + .3 * big; c = mix(c, rust, e); rgh = mix(rgh + (fine-.5)*.2, .92, e); hgt = -e * .008 + fine * mix(.0008, .006, e); }
  else if (k == 4) { vec2 q = p.xy * 95.; float a = sin(q.x), b = sin(q.y), w = a * b > 0. ? abs(a) : abs(b); w = mix(w, .6, smoothstep(.3, 1.2, length(fwidth(q)))); c *= .66 + .42 * w; c *= .8 + .4 * big; hgt = w * .005 + fine * .003; }
  else if (k == 5) { c *= .6 + .8 * big; c *= .8 + .4 * fine; rgh += (big - .5) * .35; hgt = fine * .02 + big * .02; }
  else if (k == 6) { float f = ns(vec3(p.x*30., p.y*120., p.z*30.)); c *= .88 + .2 * f; c = mix(c, c * vec3(.78,.62,.42), smoothstep(.52, .8, big) * .5); hgt = f * .003 + big * .008; }
  else if (k == 7) { float cr = smoothstep(.05, .0, abs(fbm(p * 3.2) - .5)), fr = smoothstep(.38, .7, big); c = mix(c * .75, vec3(.86,.93,.97), fr * .65 + cr * .35); rgh = mix(rgh, .6, fr); hgt = big * .03 + fine * .006; emi += c * .05; }
  else if (k == 8) { float a = ns(p * 60.), b = ns(p * 26.); c *= .74 + .5 * big; c *= .84 + .3 * a; rgh += (a - .5) * .3; hgt = a * .008 + b * .008; }
  else if (k == 9) { float h = smoothstep(.36, .52, fbm(p * 15.)); c *= mix(.52, 1.1, h) * (.78 + .44 * fine); hgt = h * .03 + fine * .014; rgh = .95; }
  else if (k == 10) { c *= .9 + .2 * big; float r = 1. - abs(normalize(vNormal).z); emi += c * (.05 + .16 * r * r); rgh += (big - .5) * .25; hgt = big * .012 + fine * .0008; }
  else if (k == 11 || k == 19) { vec3 q = normalize(p); float d = length(q.xy), pu = k == 19 ? length(q.xy * vec2(3.6, .85)) : d; float a = atan(q.y, q.x);
    vec3 ir = c * (.55 + 1.5 * ns(vec3(a * 26., d * 6., 1.))) * (1.25 - d * .5); c = mix(vec3(.004), ir, smoothstep(.40, .46, pu)); c = mix(c, vec3(.012,.009,.007), smoothstep(.74, .86, d)); if (q.z < 0.) c = vec3(.012); rgh = .03; }
  else if (k == 13) { vec2 q = vec2(p.x * 17., p.y * 24.); float col = fract(q.x) - .5; float row = fract(q.y + abs(col) * 1.1) - .5; float w = (1. - smoothstep(.05, .5, abs(row))) * (1. - smoothstep(.28, .5, abs(abs(col) - .24) * 2.)); w = mix(w, .5, smoothstep(.5, 1.2, length(fwidth(q))));
    c *= .42 + .78 * w; c *= .82 + .36 * big; c *= .88 + .24 * ns(p * 150.); hgt = w * .022 + fine * .004; }
  else if (k == 14) { c *= .5 + .9 * fine; hgt = fine * .03 + big * .03; }
  else if (k == 15) { vec2 q = vec2(p.x * 1.55, p.y * 3.6); q.x += step(1., mod(q.y, 2.)) * .5; vec2 f = abs(fract(q) - .5), id = floor(q); float m = max(smoothstep(.455, .475, f.x), smoothstep(.41, .45, f.y)); c *= .6 + .8 * ns(vec3(id * 9.7, 3.)); c *= .7 + .6 * fine; c = mix(c, vec3(.2,.19,.18) * (.6 + fine), m); hgt = -m * .03 + fine * .012; rgh = .92; }
  else if (k == 17) { c = mix(c * .5, c * 1.4, fine); c = mix(c, vec3(.23,.085,.03) * (.6 + fine), smoothstep(.42, .62, big)); rgh = mix(rgh, .95, smoothstep(.4, .6, big)); met *= 1. - smoothstep(.4, .6, big) * .9; hgt = fine * .012; }
  else if (k == 18) { vec2 q = vec2(p.x * 11., p.y * 13.); q.x += step(1., mod(q.y, 2.)) * .5; vec2 f = vec2(fract(q.x) - .5, fract(q.y)); float d = length(f * vec2(1., .8)); float s = smoothstep(.62, .35, d); c *= .45 + .75 * s; c *= .75 + .5 * big; rgh += (1. - s) * .3; hgt = s * .022; }
  if (k != 11 && k != 19 && k != 16 && k != 12) { float dust = smoothstep(.45, .95, vNormalW) * smoothstep(.35, .7, fbm(vWorld * 7.)); c = mix(c, vec3(.36,.33,.29), dust * .16); rgh = mix(rgh, .9, dust * .3); }
  if (uFloor > .5) {
    float n = fbm(vWorld * vec3(2.2, 1., 2.2) + 4.), f2 = fbm(vWorld * 28.);
    float wet = uGround.x * smoothstep(.44, .56, n); c *= 1. - wet * .55; rgh = mix(rgh, .05, wet); hgt *= 1. - wet * .85;
    float fr = uGround.y * smoothstep(.36, .62, n * .6 + f2 * .4); c = mix(c, vec3(.74,.82,.88), fr * .8); rgh = mix(rgh, .7, fr); hgt += fr * f2 * .015;
    float mo = uGround.z * smoothstep(.5, .6, n * .7 + f2 * .3); c = mix(c, mix(vec3(.03,.05,.012), vec3(.12,.17,.035), f2), mo); rgh = mix(rgh, 1., mo); hgt += mo * f2 * .04;
    alp = smoothstep(-3.4, -1.5, vWorld.z);
  }
  float px = length(fwidth(vWorld)); hgt /= 1. + px * px * 2500.; // Relief feiner als ein Pixel ausblenden
  if (k == 16) { alp = met; met = 0.; }
  rgh = clamp(rgh, .03, 1.); return max(c, 0.);
}
`;

function surfaceMaterial(shared, transparent) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide, transparent });
  if (transparent) Object.assign(m, { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, forceSinglePass: true });
  m.userData.u = { ...shared, uFloor: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = (HEAD_V + 'varying float vNormalW;\n' + s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vMat = aMat; vLoc = aLoc; vWorld = (modelMatrix * vec4(position, 1.)).xyz; vNormalW = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNormalW;\nvarying vec3 vNormal;\n' + HEAD_F)
      .replace('#include <normal_pars_fragment>', '')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = surface(vCol); totalEmissiveRadiance += emi;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <normal_fragment_maps>', 'if (int(vMat.z + .5) == 12) normal *= faceDirection; normal = bump(-vViewPosition, normal, hgt * faceDirection);')
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', 'irradiance += uAmbient * getIBLIrradiance( geometryNormal );'))
      .replace('#include <opaque_fragment>', transparent
        ? 'float fre = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); float ga = uFloor > .5 ? alp : clamp(alp + fre * .55, 0., 1.); gl_FragColor = uFloor > .5 ? vec4(outgoingLight * ga, ga) : vec4((totalDiffuse + totalEmissiveRadiance) * mix(alp, ga, .35) + totalSpecular, ga * .8);'
        : 'gl_FragColor = vec4(outgoingLight, 1.);')
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'kram' + transparent;
  return m;
}

const FX_V = `attribute vec4 aFx; attribute vec3 aTone; varying vec2 vUv; varying vec4 vFx; varying vec3 vTone; void main(){ vUv = uv; vFx = aFx; vTone = aTone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FX_F = `precision highp sampler3D; uniform sampler3D uNoise; varying vec2 vUv; varying vec4 vFx; varying vec3 vTone;
float ns(vec3 p){ return texture(uNoise, p / 64.).r; }
void main(){ vec2 q = vUv * 2. - 1.; float d = length(q), a = 0.; vec3 c = vTone;
  if (vFx.x < .5) { float y = vUv.y; float n = ns(vec3(q.x * 2., y * 4., vFx.z * 9.)) - .5; float x = q.x + n * .55 * y * y; float w = .74 * pow(y, .45) * pow(max(1. - y, 0.), .62) + .001; float e = abs(x) / w;
    float body = smoothstep(1., .35, e) * smoothstep(0., .06, y), core = smoothstep(.75, 0., e) * smoothstep(.0, .15, y) * smoothstep(.95, .3, y); float blue = smoothstep(.22, .02, y);
    c = mix(vTone * 1.6, vec3(1., .74, .34) * 3.4, core) * body; c = mix(c, vec3(.12, .22, .7) * body, blue * .7); gl_FragColor = vec4(c, body * .75); return; }
  if (vFx.x < 1.5) a = exp(-d * d * 4.5) * smoothstep(1., .7, d);
  else if (vFx.x < 2.5) a = smoothstep(1., .1, d) * (ns(vec3(q * 3., vFx.z)) * .7 + ns(vec3(q * 7., vFx.z)) * .5);
  else a = smoothstep(1., .82, d) * 1.6;
  gl_FragColor = vec4(c * a * vFx.y, 0.); }`;

const POST_F = `uniform sampler2D tMap; uniform vec2 uSize; uniform float uExp, uCut, uSeed; uniform vec3 uTint; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
void main(){ vec4 t = texture2D(tMap, vUv); float a = clamp(t.a, 0., 1.);
  vec3 bloom = (textureLod(tMap, vUv, 3.).rgb + textureLod(tMap, vUv, 4.).rgb + textureLod(tMap, vUv, 5.).rgb) / 3.;
  vec3 c = uCut > .5 ? t.rgb / max(a, .02) : mix(t.rgb, bloom, .07);
  vec2 q = vUv - .5; if (uCut < .5) c *= 1. - dot(q, q) * 1.05;
  c *= uExp * mix(vec3(1.), uTint * 1.25, .35); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = clamp(c, 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .9);
  c = pow(c, vec3(1. / 2.2)); c += (h(gl_FragCoord.xy) - .5) * .028 * (1. - uCut);
  gl_FragColor = vec4(c * a, a); if (uCut < .5) gl_FragColor.a = 1.; }`;
const QUAD_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

function noiseTexture() { // kachelndes Zufallsfeld, trilinear gefiltert
  const n = 64, r = rng(7), d = new Uint8Array(n ** 3).map(() => r() * 255), t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
function geometryOf(mesh) {
  const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(mesh.v.slice(0, mesh.n * STRIDE), STRIDE);
  [['position', 3, 0], ['normal', 3, 3], ['aCol', 3, 6], ['aMat', 4, 9], ['aLoc', 3, 13]].forEach(([k, n, o]) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, n, o)));
  g.setIndex(new THREE.BufferAttribute(mesh.i.slice(0, mesh.k), 1));
  return g;
}
function fxGeometry(list) {
  const P = [], U = [], F = [], C = [], I = [];
  list.forEach((f, i) => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P.push(f.p[0] + x * f.s[0], f.p[1] + y * f.s[1], f.p[2]); U.push((x + 1) / 2, (y + 1) / 2); F.push(f.kind, f.a, f.seed, 0); C.push(...f.c); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); });
  const g = new THREE.BufferGeometry();
  for (const [k, a, n] of [['position', P, 3], ['uv', U, 2], ['aFx', F, 4], ['aTone', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  return g.setIndex(I);
}

function createStudio() {
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.setClearColor(0, 0); gl.info.autoReset = true;
  const opts = { type: THREE.HalfFloatType, depthBuffer: true }, shot = new THREE.WebGLRenderTarget(4, 4, opts);
  const sum = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const add = new THREE.ShaderMaterial({ uniforms: { tMap: { value: shot.texture }, k: { value: 1 }, uOff: { value: new THREE.Vector2() } }, vertexShader: QUAD_V, fragmentShader: 'uniform sampler2D tMap; uniform float k; uniform vec2 uOff; void main(){ gl_FragColor = min(texelFetch(tMap, ivec2(gl_FragCoord.xy + uOff), 0), 40.) * k; }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const post = new THREE.ShaderMaterial({ uniforms: { tMap: { value: sum.texture }, uSize: { value: new THREE.Vector2() }, uExp: { value: 1 }, uCut: { value: 0 }, uSeed: { value: 0 }, uTint: { value: new THREE.Color() } }, vertexShader: QUAD_V, fragmentShader: POST_F, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

  const shared = { uNoise: { value: noiseTexture() }, uGround: { value: new THREE.Vector4() }, uAmbient: { value: 0.3 } };
  const solidMat = surfaceMaterial(shared, false), glassMat = surfaceMaterial(shared, true), floorMat = surfaceMaterial(shared, true);
  floorMat.userData.u.uFloor.value = 1; floorMat.depthWrite = true;
  const fxMat = new THREE.ShaderMaterial({ uniforms: { uNoise: shared.uNoise }, vertexShader: FX_V, fragmentShader: FX_F, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = 512;
  const atlasTex = new THREE.CanvasTexture(atlas); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4;
  const labelMat = new THREE.MeshStandardMaterial({ map: atlasTex, roughness: 0.55, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: 0xffffff, emissiveMap: atlasTex, emissiveIntensity: 0 });

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.5, 40);
  const key = new THREE.DirectionalLight(), sky = new THREE.DirectionalLight(), rim = new THREE.PointLight(0xffffff, 1, 0, 2), own = new THREE.PointLight(0xffffff, 0, 0, 2);
  for (const [l, size] of [[key, 1024], [sky, 512]]) { l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 }); l.shadow.normalBias = 0.02; l.shadow.bias = -0.0006; l.shadow.radius = size > 600 ? 2 : 4; l.target.position.set(0, 0.8, 0); scene.add(l, l.target); }
  scene.add(rim, own);
  const mesh = (mat, cast) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const floor = mesh(floorMat, false), body = mesh(solidMat, true), glass = mesh(glassMat, false), decal = mesh(labelMat, false), fx = mesh(fxMat, false), back = mesh(solidMat, false);
  floor.renderOrder = 0; decal.renderOrder = 1; glass.renderOrder = 2; fx.renderOrder = 3; fx.receiveShadow = false;

  const pmrem = new THREE.PMREMGenerator(gl), sets = {}, plates = new Map(), empty = new THREE.BufferGeometry();
  const show = (m, g) => { if (m.geometry !== empty && !m.geometry.userData.keep) m.geometry.dispose(); m.geometry = g; m.visible = g !== empty; };
  const keep = (g) => { g.userData.keep = true; return g; };

  function stage(id) {
    if (sets[id]) return sets[id];
    const s = SETS3D[id], room = new THREE.Scene(), cube = new THREE.BoxGeometry();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(s.ground).lerp(new THREE.Color(s.sky[0]), 0.35).multiplyScalar(0.55), side: THREE.BackSide })));
    for (const [c, k, p, d] of s.env) { const m = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); m.scale.set(...d); room.add(m); }
    const f = keep(geometryOf(model(s.floor, 11).solid)), m = model(s.back, 12);
    return (sets[id] = { ...s, env: pmrem.fromScene(room, 0.03, 0.1, 100, { size: 128 }).texture, floorGeo: f, backGeo: keep(geometryOf(m.solid)), backFx: keep(fxGeometry(m.fx)) });
  }

  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
  const look = new THREE.Vector3(), v = new THREE.Vector3(), sideV = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  /** Mittelt n Aufnahmen in das Ziel `sum` */
  function expose(s, w, h, n, lens) {
    if (sum.width !== w || sum.height !== h) { shot.setSize(w + 1, h + 1); sum.setSize(w, h); }
    gl.autoClear = true; gl.setRenderTarget(sum); gl.clear();
    const dir = new THREE.Vector3(...s.key.dir).normalize(), dist = 7, eyePos = cam.position.clone();
    sideV.crossVectors(dir, up).normalize(); const upV = new THREE.Vector3().crossVectors(sideV, dir);
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, e, f, g, k] = [2, 3, 5, 7, 11, 13, 17, 19].map((q) => halton(i + 1, q));
      const r = Math.sqrt(a) * lens, t = b * 6.283; cam.position.copy(eyePos); cam.position.x += Math.cos(t) * r; cam.position.y += Math.sin(t) * r; cam.lookAt(look);
      cam.setViewOffset(w, h, c - 0.5, d - 0.5, w, h);
      const q = Math.sqrt(e) * s.key.size * 2, u = f * 6.283; key.position.copy(dir).multiplyScalar(dist).addScaledVector(sideV, Math.cos(u) * q).addScaledVector(upV, Math.sin(u) * q).add(key.target.position);
      const y = Math.sqrt(1 - (i + 0.5) / n * 0.96), z = Math.sqrt(1 - y * y), o = i * 2.39996 + g + k; sky.position.set(Math.cos(o) * z * 7, y * 7, Math.sin(o) * z * 7).add(sky.target.position);
      // Raster je Aufnahme um ein Pixel versetzt: mittelt die 2x2-Blöcke der Ableitungen (Relief) weg
      const off = add.uniforms.uOff.value.set(i & 1, (i >> 1) & 1); shot.viewport.set(off.x, off.y, w, h);
      gl.setRenderTarget(shot); gl.render(scene, cam);
      gl.autoClear = false; add.uniforms.k.value = 1 / n; quad.material = add; gl.setRenderTarget(sum); gl.render(quad, flat); gl.autoClear = true;
    }
    cam.position.copy(eyePos); cam.clearViewOffset();
  }
  function lights(s, accent) {
    key.color.set(s.key.color); key.intensity = s.key.power; sky.color.set(s.sky[0]); sky.intensity = s.sky[1] * 1.5;
    rim.color.set(accent.rim); rim.intensity = accent.power; rim.position.set(s.key.dir[0] < 0 ? 2.3 : -2.3, 2.2, -1.9);
    shared.uGround.value.set(accent.wet, accent.frost, accent.moss, 0); scene.environment = s.env;
  }
  const aim = (w, h, zoom, y) => { cam.aspect = w / h; cam.position.set(0, y + 0.5, 6.1 * zoom); look.set(0, y, 0); cam.updateProjectionMatrix(); };

  /** Bild eines Kramlings. cut = freigestellt ohne Schauplatz. zoom > 1 = mehr Umfeld, y = Blickhöhe */
  return { gl, lost: () => gl.getContext().isContextLost(), shoot(card, make, { w, h, cut = false, zoom = 1, y = 0.93 }) {
    const s = stage(card.set), accent = ACCENT[card.element], plateKey = `${card.set}|${card.element}|${(w / h).toFixed(2)}|${zoom}|${y}`;
    lights(s, accent); aim(w, h, zoom, y);
    if (!cut && !plates.has(plateKey)) {
      for (const m of [body, glass, decal]) m.visible = false;
      own.intensity = 0; scene.background = null; back.position.x = fx.position.x = accent.shift; fx.scale.setScalar(1); fx.position.y = 0; back.visible = floor.visible = fx.visible = true; back.geometry = s.backGeo; show(floor, s.floorGeo); show(fx, s.backFx);
      floorMat.userData.u.uFloor.value = 2; // volle Deckung bis hinten
      const pw = Math.round(360 * Math.min(1, w / h)), ph = Math.round(pw * h / w);
      expose(s, pw, ph, PLATE_SHOTS, 0.3);
      const rt = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, depthBuffer: false });
      gl.autoClear = false; add.uniforms.k.value = 1; add.uniforms.uOff.value.set(0, 0); add.uniforms.tMap.value = sum.texture; quad.material = add; gl.setRenderTarget(rt); gl.clear(); gl.render(quad, flat); add.uniforms.tMap.value = shot.texture; gl.autoClear = true;
      plates.set(plateKey, rt); floorMat.userData.u.uFloor.value = 1;
    }
    const m = model(() => { make(); if (accent.mote && !cut) for (let i = 0; i < 16; i++) { const r = rnd; spark(r() * 3.6 - 1.8, 0.2 + r() * 2, r() * 3 - 1.6, 0.004 + r() * r() * 0.014, accent.mote); } }, card.art.seed);
    // Einpassen: jeder Kramling füllt das Bild gleich gut
    let x0 = 9, x1 = -9, top = 0; for (const q of [m.solid, m.glass]) for (let i = 0, k = 0; i < q.n; i++, k += STRIDE) { x0 = Math.min(x0, q.v[k]); x1 = Math.max(x1, q.v[k]); top = Math.max(top, q.v[k + 1]); }
    for (const f of m.fx) if (f.kind === 0) top = Math.max(top, f.p[1] + f.s[1] * 0.8);
    const fit = Math.min(2.25 / (x1 - x0), 1.95 / top, 1.5);
    for (const o of [body, glass, decal, fx]) { o.scale.setScalar(fit); o.position.set(-fit * (x0 + x1) / 2, 0, 0); }
    back.visible = false; show(floor, cut ? empty : s.floorGeo); show(body, geometryOf(m.solid)); show(glass, m.glass.n ? geometryOf(m.glass) : empty);
    const list = cut ? m.fx.filter((f) => f.kind === 0) : m.fx; show(fx, list.length ? fxGeometry(list) : empty);
    if (m.labels.length) {
      const c = atlas.getContext('2d'), P = [], N = [], U = [], I = []; c.clearRect(0, 0, 512, 512);
      m.labels.slice(0, 4).forEach((l, i) => {
        c.save(); c.translate((i % 2) * 256, (i >> 1) * 256); c.beginPath(); c.rect(1, 1, 254, 254); c.clip(); l.draw(c, 256, 256); c.restore();
        const b = P.length / 3; P.push(...l.P); N.push(...l.N); l.U.forEach((u, j) => U.push(j % 2 ? (511 - (i >> 1) * 256 - 254 + u * 253) / 512 : ((i % 2) * 256 + 1.5 + u * 253) / 512));
        for (let j = 0; j < l.n; j++) I.push(b + j, b + j + 1, b + j + l.n + 1, b + j + l.n + 1, b + j + 1, b + j + l.n + 2);
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      labelMat.roughness = m.labels[0].rough; labelMat.emissiveIntensity = m.labels[0].glow; atlasTex.needsUpdate = true; show(decal, g);
    } else show(decal, empty);
    own.intensity = 0; if (m.light) { own.position.set(...m.light.p).multiplyScalar(fit).add(body.position); own.color.setRGB(...m.light.c); own.intensity = m.light.power; }
    scene.background = cut ? null : plates.get(plateKey).texture;
    expose(s, w, h, SHOTS, cut ? 0 : 0.05);
    gl.setRenderTarget(null); gl.setSize(w, h, false); Object.assign(post.uniforms.uExp, { value: s.exposure }); post.uniforms.uCut.value = cut ? 1 : 0; post.uniforms.uSeed.value = card.num; post.uniforms.uTint.value.set(s.tint); quad.material = post; gl.render(quad, flat);
    return gl.domElement; // sofort weiterverwenden: der nächste Aufruf überschreibt das Bild
  } };
}

let studio = null;
/** Synchron; liefert die Studio-Canvas oder null, wenn kein WebGL verfügbar ist */
export function shoot(card, make, opts) {
  try {
    if (!studio || studio.lost()) studio = createStudio();
    return studio.shoot(card, make, opts);
  } catch (e) {
    console.warn('Kartenbild ohne 3D-Studio:', e);
    return null;
  }
}
