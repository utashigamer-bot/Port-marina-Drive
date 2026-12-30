import * as THREE from 'three';

function createSkyDome(radius = 3800) {
  const geo = new THREE.SphereGeometry(radius, 24, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const zenithColor = new THREE.Color(0x5496d2);
  const horizonColor = new THREE.Color(0xdbeaf2);
  const nadirColor = new THREE.Color(0x88b4cc);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const yNorm = pos.getY(i) / radius;
    if (yNorm >= 0) {
      const t = Math.pow(yNorm, 0.55);
      c.copy(horizonColor).lerp(zenithColor, t);
    } else {
      const t = Math.min(1, Math.abs(yNorm) * 2.5);
      c.copy(horizonColor).lerp(nadirColor, t);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const dome = new THREE.Mesh(geo, mat);
  dome.name = 'coastal_sky_dome';
  return { dome, geo, mat };
}

export function buildSkyAndLighting(scene) {
  const group = new THREE.Group();
  group.name = 'world_sky_and_lighting';

  const fogColor = new THREE.Color(0xd5e6ef);
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.00036);

  const { dome, geo: skyGeo, mat: skyMat } = createSkyDome(3800);
  group.add(dome);

  const hemiLight = new THREE.HemisphereLight(0xeaf5ff, 0x8b795e, 0.88);
  hemiLight.name = 'coastal_hemi_light';
  hemiLight.position.set(0, 120, 0);
  group.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4de, 1.45);
  sunLight.name = 'coastal_sun_light';
  sunLight.position.set(320, 260, 210);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 900;

  const shadowExtent = 140;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;

  group.add(sunLight);
  group.add(sunLight.target);

  function dispose() {
    skyGeo.dispose();
    skyMat.dispose();
    if (sunLight.shadow && sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
    }
  }

  return {
    group,
    sunLight,
    dispose,
  };
}
