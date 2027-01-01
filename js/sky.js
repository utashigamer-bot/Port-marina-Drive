import * as THREE from 'three';
import { sunDirection, skyColors } from './sky-math.js';

const vertexShader = `
varying vec3 vDir;
void main(){
  vDir=position;
  vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
  gl_Position=p.xyww;
}`;

const fragmentShader = `
uniform vec3 sunDir;
uniform float cloudAmount;
uniform float cloudOffset;
varying vec3 vDir;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise2(p);p=p*2.03+vec2(13.1,7.7);a*=0.5;}return v;}
void main(){
  vec3 d=normalize(vDir);
  float y=d.y, sd=clamp(dot(d,sunDir),0.0,1.0);
  float day=smoothstep(-0.12,0.12,sunDir.y);
  vec3 dayHorizon=vec3(0.62,0.78,0.94), dayZenith=vec3(0.08,0.30,0.72);
  vec3 nightHorizon=vec3(0.035,0.055,0.105), nightZenith=vec3(0.006,0.014,0.045);
  vec3 horizon=mix(nightHorizon,dayHorizon,day);
  vec3 zenith=mix(nightZenith,dayZenith,day);
  vec3 col;
  if(y<0.0){col=mix(vec3(0.012,0.018,0.032),horizon,exp(y*12.0));}
  else{
    col=mix(horizon,zenith,pow(clamp(y,0.0,1.0),0.55));
    col+=pow(sd,32.0)*0.45*vec3(1.0,0.7,0.36)*day;
    float cloud=0.0;
    if(y>0.015){vec2 p=d.xz/max(y,0.045)*1.8+vec2(cloudOffset,0.0);cloud=smoothstep(0.48,0.70,fbm(p))*cloudAmount*smoothstep(0.015,0.19,y);}
    col=mix(col,vec3(1.02,1.0,0.98),cloud*0.62*day);
    col+=pow(sd,1800.0)*12.0*day*(1.0-cloud*0.8);
    float stars=step(0.9988,hash(floor(d.xz*640.0)+floor(vec2(d.y*640.0,cloudOffset*0.01))));
    col+=vec3(stars*0.9*(1.0-day)*smoothstep(0.05,0.35,y));
  }
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Le module ne reçoit aucune référence aux voitures et ne touche jamais à leur géométrie.
export function createSkyLighting(scene, renderer, options = {}) {
  const { elevation = 34, azimuth = 115, clouds = 0.48, shadowSize = 1024,
    shadowSpan = 180, radius = 8000 } = options;
  const previousEnvironment = scene.environment;
  const uniforms = {
    sunDir: { value: new THREE.Vector3(...sunDirection(elevation, azimuth)) },
    cloudAmount: { value: Math.max(0, Math.min(1, clouds)) },
    cloudOffset: { value: 0 },
  };
  const geometry = new THREE.SphereGeometry(1, 48, 24);
  const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
  const dome = new THREE.Mesh(geometry, material);
  dome.scale.setScalar(radius);
  dome.frustumCulled = false;
  dome.renderOrder = -1000;

  const sun = new THREE.DirectionalLight(0xffdfb1, 2.25);
  const fill = new THREE.HemisphereLight(0xe5efff, 0x7d8266, 1.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -shadowSpan, right: shadowSpan,
    top: shadowSpan, bottom: -shadowSpan, near: 1, far: 700 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;

  const root = new THREE.Group();
  root.add(dome, sun, sun.target, fill);
  scene.add(root);
  const oldShadowEnabled = renderer.shadowMap.enabled;
  const oldShadowType = renderer.shadowMap.type;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  let environmentTarget = null;
  let disposed = false;

  function refreshEnvironment() {
    if (disposed) return;
    const width = 256, height = 128;
    const data = new Float32Array(width * height * 4);
    const dir = uniforms.sunDir.value;
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const lat = ((j + 0.5) / height - 0.5) * Math.PI;
      const lon = ((i + 0.5) / width - 0.5) * 2 * Math.PI;
      const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
      const sunDot = x * dir.x + y * dir.y + z * dir.z;
      const cloud = y > 0 ? uniforms.cloudAmount.value * 0.35 *
        Math.max(0, Math.sin(x * 17 + z * 9) * Math.cos(z * 14 - x * 6)) * Math.min(1, y * 8) : 0;
      const rgb = skyColors(y, sunDot, cloud, dir.y);
      const k = (j * width + i) * 4;
      data[k] = rgb[0]; data[k + 1] = rgb[1]; data[k + 2] = rgb[2]; data[k + 3] = 1;
    }
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.LinearSRGBColorSpace;
    texture.needsUpdate = true;
    const next = pmrem.fromEquirectangular(texture);
    texture.dispose();
    const previous = environmentTarget;
    environmentTarget = next;
    scene.environment = next.texture;
    previous?.dispose();
  }

  function focus(x = 0, y = 0, z = 0) {
    root.position.set(x, y, z);
    sun.target.position.set(0, 0, 0);
    sun.position.copy(uniforms.sunDir.value).multiplyScalar(260);
  }

  function setSun(e, a, updateEnvironment = true) {
    const elevationClamped = Math.max(-18, Math.min(82, e));
    uniforms.sunDir.value.set(...sunDirection(elevationClamped, a)).normalize();
    const day = THREE.MathUtils.smoothstep(elevationClamped, -8, 18);
    const warm = 1 - THREE.MathUtils.clamp(elevationClamped / 45, 0, 1);
    sun.color.set(0xffead1).lerp(new THREE.Color(0xffa45d), warm * 0.66);
    sun.intensity = 0.12 + day * 2.2;
    fill.intensity = 0.35 + day * 0.85;
    if (updateEnvironment) refreshEnvironment();
  }

  function setClouds(amount, updateEnvironment = true) {
    uniforms.cloudAmount.value = Math.max(0, Math.min(1, amount));
    if (updateEnvironment) refreshEnvironment();
  }

  setSun(elevation, azimuth, false);
  refreshEnvironment();

  return {
    root, sun, fill, focus, setSun, setClouds, refreshEnvironment,
    update(seconds) { uniforms.cloudOffset.value = seconds * 0.003; },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(root);
      if (scene.environment === environmentTarget?.texture) scene.environment = previousEnvironment;
      environmentTarget?.dispose();
      pmrem.dispose(); geometry.dispose(); material.dispose();
      sun.shadow.map?.dispose();
      renderer.shadowMap.enabled = oldShadowEnabled;
      renderer.shadowMap.type = oldShadowType;
    },
  };
}
