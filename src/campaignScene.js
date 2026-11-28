import * as THREE from 'three';
import { makeShirt } from './shirtModel.js';

function makeTerrain() {
  const vertices = [];
  const spacing = 0.48;
  const columns = 64;
  const rows = 74;

  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const x = (column - columns / 2) * spacing;
      const z = 6.3 - row * spacing;
      if (column < columns) vertices.push(x, 0, z, x + spacing, 0, z);
      if (row < rows) vertices.push(x, 0, z, x, 0, z - spacing);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying float distanceToCamera;
      varying float ridge;

      void main() {
        vec3 p = position;
        float hills = (sin(p.x * 0.59 + p.z * 0.22 + time * 0.84)
          + cos(p.z * 0.68 - time * 0.88)) * 0.37;
        hills += sin(p.x * 0.28 - p.z * 0.48 + time * 0.58) * 0.52;
        ridge = hills;
        p.y = -2.02 + hills;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        distanceToCamera = -view.z;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      varying float distanceToCamera;
      varying float ridge;

      void main() {
        float fade = smoothstep(1.4, 4.1, distanceToCamera)
          * (1.0 - smoothstep(8.0, 24.0, distanceToCamera));
        float highlight = smoothstep(0.0, 0.9, ridge);
        vec3 color = mix(vec3(0.46, 0.57, 0.35), vec3(0.76, 0.97, 0.33), highlight);
        gl_FragColor = vec4(color, fade * (0.20 + highlight * 0.26));
      }
    `,
  });
  const terrain = new THREE.LineSegments(geometry, material);
  terrain.frustumCulled = false;
  return terrain;
}

export function createCampaignScene(canvas, image) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 65);
  camera.position.set(0, 0.30, 8);
  camera.lookAt(0, -0.16, 0);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const shirt = makeShirt(image);
  const terrain = makeTerrain();
  const fill = new THREE.HemisphereLight('#ecf2ff', '#646849', 1.95);
  const key = new THREE.DirectionalLight('#ffffff', 3.15);
  const rim = new THREE.DirectionalLight('#bdff73', 2.8);
  const edge = new THREE.DirectionalLight('#a8b9e5', 1.95);
  key.position.set(-3, 5, 5);
  rim.position.set(5, 1.5, -4);
  edge.position.set(-4, 1, -3);
  scene.add(terrain, fill, key, rim, edge, shirt);

  function resize(width, height, mobileLayout) {
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    const scale = mobileLayout ? Math.min(0.96, camera.aspect * 1.18) : Math.min(1.32, 0.7 + camera.aspect * 0.23);
    shirt.scale.setScalar(scale);
    shirt.position.x = mobileLayout ? 0 : Math.min(2, camera.aspect * 0.87);
  }

  function draw(time, turn, tilt, mobileLayout) {
    terrain.material.uniforms.time.value = time;
    shirt.rotation.set(tilt, turn, Math.cos(time * 0.73) * 0.045);
    shirt.position.y = (mobileLayout ? 0.73 : 0.19) + Math.sin(time * 1.3) * 0.10;
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse(object => {
      object.geometry?.dispose();
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
    });
    renderer.dispose();
  }

  return { resize, draw, dispose };
}
