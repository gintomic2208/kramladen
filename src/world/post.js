// Bildkette für Stufe 'hoch': Szene (MSAA, HDR) → Umgebungsverdeckung (SAO aus der Tiefe) → dezentes Bloom → Tonemapping.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const VIEW = /* glsl */`
  uniform sampler2D tDepth; uniform mat4 inv; varying vec2 vUv;
  vec3 viewAt(vec2 uv) { vec4 p = inv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
const AO = /* glsl */`${VIEW}
  uniform vec2 texel; uniform float scale;
  const float R = 0.55; const int N = 14;
  void main() {
    float d = texture2D(tDepth, vUv).x;
    if (d > 0.99999) { gl_FragColor = vec4(1.0); return; }
    vec3 p = viewAt(vUv);
    // Normale aus der jeweils näheren Nachbartiefe: keine Säume an Kanten
    vec3 r = viewAt(vUv + vec2(texel.x, 0.0)) - p, l = p - viewAt(vUv - vec2(texel.x, 0.0));
    vec3 u = viewAt(vUv + vec2(0.0, texel.y)) - p, b = p - viewAt(vUv - vec2(0.0, texel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
    float spin = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
    float radius = min(scale * R / -p.z, 0.25), sum = 0.0;
    for (int i = 0; i < N; i++) {
      float k = (float(i) + 0.5) / float(N), a = spin + k * 6.2832 * 5.0;
      vec2 o = vec2(cos(a) * texel.x / texel.y, sin(a)) * radius * k;
      vec3 v = viewAt(vUv + o) - p;
      float q = dot(v, v), f = max(R * R - q, 0.0);
      sum += f * f * f * max((dot(v, n) - 0.012 + 0.002 * p.z) / (q + 0.004), 0.0);
    }
    float ao = max(0.0, 1.0 - sum * 1.25 * 5.0 / (pow(R, 6.0) * float(N)) * R * 0.5);
    gl_FragColor = vec4(ao, 0.0, 0.0, 1.0);
  }`;
const BLUR = /* glsl */`${VIEW}
  uniform sampler2D tAO; uniform vec2 dir;
  void main() {
    float z = viewAt(vUv).z, sum = 0.0, w = 0.0;
    for (int i = -4; i <= 4; i++) {
      vec2 uv = vUv + dir * float(i);
      float k = exp(-float(i * i) * 0.09) * max(0.0, 1.0 - abs(viewAt(uv).z - z) * 9.0 / max(1.0, -z * 0.4)) + 1e-4;
      sum += texture2D(tAO, uv).x * k; w += k;
    }
    gl_FragColor = vec4(sum / w, 0.0, 0.0, 1.0);
  }`;
const MIX = /* glsl */`
  uniform sampler2D tColor, tAO; varying vec2 vUv;
  void main() {
    vec3 c = max(texture2D(tColor, vUv).rgb, 0.0);
    float ao = texture2D(tAO, vUv).x, lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // helle Flächen (Lampen, Bildschirme) bleiben frei; Verdeckung leicht warm wegen Streulicht vom Holz
    vec3 k = mix(vec3(ao) + (1.0 - ao) * vec3(0.10, 0.07, 0.05), vec3(1.0), smoothstep(1.2, 2.6, lum));
    vec2 e = vUv - 0.5;
    c *= k * (1.0 - dot(e, e) * 0.32);
    // AgX ist sehr flach: Kontrast um Mittelgrau und etwas Farbe zurückgeben
    c = 0.18 * pow(c / 0.18 + 1e-5, vec3(1.17));
    c = max(mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12), 0.0);
    gl_FragColor = vec4(c, 1.0);
  }`;

const shader = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });

class ScenePass extends Pass {
  constructor(scene, camera) {
    super();
    Object.assign(this, { scene, camera });
    const half = { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false };
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) });
    this.a = new THREE.WebGLRenderTarget(1, 1, half);
    this.b = new THREE.WebGLRenderTarget(1, 1, half);
    const depth = { value: this.target.depthTexture }, inv = { value: camera.projectionMatrixInverse };
    this.ao = shader(AO, { tDepth: depth, inv, texel: { value: new THREE.Vector2() }, scale: { value: 1 } });
    this.blur = shader(BLUR, { tDepth: depth, inv, tAO: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mix = shader(MIX, { tColor: { value: this.target.texture }, tAO: { value: this.a.texture } });
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) {
    this.target.setSize(w, h);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.a.setSize(hw, hh);
    this.b.setSize(hw, hh);
    this.ao.uniforms.texel.value.set(1 / hw, 1 / hh);
  }
  render(renderer, write) {
    const draw = (material, target) => { this.quad.material = material; renderer.setRenderTarget(target); this.quad.render(renderer); };
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    this.stats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    this.ao.uniforms.scale.value = this.camera.projectionMatrix.elements[5] / 2;
    draw(this.ao, this.a);
    const { tAO, dir } = this.blur.uniforms, t = this.ao.uniforms.texel.value;
    tAO.value = this.a.texture; dir.value.set(t.x, 0); draw(this.blur, this.b);
    tAO.value = this.b.texture; dir.value.set(0, t.y); draw(this.blur, this.a);
    draw(this.mix, this.renderToScreen ? null : write);
  }
  dispose() {
    this.target.depthTexture.dispose();
    for (const x of [this.target, this.a, this.b, this.ao, this.blur, this.mix, this.quad]) x.dispose();
  }
}

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const first = new ScenePass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.13, 0.5, 2.0);
  composer.addPass(first);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    stats: () => first.stats,
    setSize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); },
    render() { composer.render(); },
    dispose() { composer.passes.forEach((p) => p.dispose()); composer.dispose(); },
  };
}
