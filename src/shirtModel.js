import * as THREE from 'three';

const hem = -1.36;
const top = 1.21;
const columns = 80;
const bodyRadius = 0.91;
const frontAngle = Math.PI / 2;

function signedPower(value, exponent) {
  return Math.sign(value) * Math.pow(Math.abs(value), exponent);
}

function bodyPoint(angle, height) {
  const sine = Math.sin(angle);
  const cosine = Math.cos(angle);
  const shoulder = 0.93 + Math.abs(sine) * 0.28;
  const width = bodyRadius + 0.09 * height - 0.035 * Math.sin(height * Math.PI);
  const folds = Math.sin(angle * 9 + height * 7) * 0.024 + Math.cos(angle * 16 - height * 8) * 0.012;
  const depth = (0.235 + Math.sin(height * Math.PI) * 0.085 + folds);
  return new THREE.Vector3(
    signedPower(sine, 0.75) * width,
    THREE.MathUtils.lerp(hem, shoulder, height) + Math.sin(angle * 7) * 0.034 * (1 - height),
    signedPower(cosine, 0.64) * depth,
  );
}

function neckPoint(angle, radius = 1) {
  const front = Math.cos(angle);
  return new THREE.Vector3(
    Math.sin(angle) * 0.315 * radius,
    1.16 - (front > 0 ? 0.25 : 0.04) * Math.abs(front),
    front * 0.215 * radius,
  );
}

function makeBody() {
  const rows = 28;
  const front = [];
  const back = [];
  const positions = [];
  const uvs = [];

  for (let row = 0; row <= rows + 1; row++) {
    for (let column = 0; column <= columns; column++) {
      const angle = column / columns * Math.PI * 2 - frontAngle;
      const point = row > rows ? neckPoint(angle) : bodyPoint(angle, row / rows);
      positions.push(point.x, point.y, point.z);
      uvs.push(0.5 + point.x / 2.05, (point.y - hem) / (top - hem));

      if (row <= rows && column < columns) {
        const index = row * (columns + 1) + column;
        const next = index + columns + 1;
        const side = column < columns / 2 ? front : back;
        side.push(index, index + 1, next, index + 1, next + 1, next);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex([...front, ...back]);
  geometry.addGroup(0, front.length, 0);
  geometry.addGroup(front.length, back.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

function makeFabric(image) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const width = canvas.width;
  const height = canvas.height;
  const pixels = context.createImageData(width, height);
  let noise = 47147;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
      const grain = (noise / 4294967296 - 0.5) * 15;
      const wash = Math.sin(x * 0.038 + Math.sin(y * 0.035)) * 3 + Math.cos(x * 0.021 - y * 0.05) * 2;
      const shade = 40 + grain + wash;
      const offset = (y * width + x) * 4;
      pixels.data[offset] = shade;
      pixels.data[offset + 1] = shade;
      pixels.data[offset + 2] = shade - 1;
      pixels.data[offset + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);

  if (image) {
    const print = document.createElement('canvas');
    print.width = 410;
    print.height = 410;
    const ink = print.getContext('2d');
    const { naturalWidth: w, naturalHeight: h } = image;
    ink.drawImage(image, w * 0.19, h * 0.23, w * 0.62, h * 0.51, 0, 0, print.width, print.height);

    // Fade the photograph's fabric into the surrounding 3D fabric at the print edges.
    ink.globalCompositeOperation = 'destination-in';
    for (const vertical of [false, true]) {
      const fade = ink.createLinearGradient(0, 0, vertical ? 0 : print.width, vertical ? print.height : 0);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(0.08, '#fff');
      fade.addColorStop(0.92, '#fff');
      fade.addColorStop(1, 'transparent');
      ink.fillStyle = fade;
      ink.fillRect(0, 0, print.width, print.height);
    }
    context.globalCompositeOperation = 'lighten';
    context.drawImage(print, 51, 132);
  } else {
    // Small compass mark at the nape.
    context.translate(width / 2, 127);
    context.fillStyle = '#b5d776';
    context.beginPath();
    for (const [x, y] of [[0, -28], [4, -5], [19, 0], [4, 5], [0, 28], [-4, 5], [-19, 0], [-4, -5]]) {
      context.lineTo(x, y);
    }
    context.fill();
    context.strokeStyle = '#7d8d64';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, 0, 13, 0, Math.PI * 2);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function sleeve(tip, join, radius, base, edge) {
  const direction = join.clone().sub(tip);
  const group = new THREE.Group();
  group.position.copy(tip).addScaledVector(direction, 0.5);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  const fabric = new THREE.CylinderGeometry(radius * 1.12, radius, direction.length(), 36, 9, true);
  fabric.scale(0.9, 1, 1.15);
  const cuff = new THREE.CylinderGeometry(radius * 1.022, radius * 0.996, 0.068, 36, 1, true);
  cuff.scale(0.9, 1, 1.15);
  const trim = new THREE.Mesh(cuff, edge);
  trim.position.y = -direction.length() / 2 + 0.033;
  group.add(new THREE.Mesh(fabric, base), trim);
  return group;
}

export function makeShirt(image) {
  const model = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: makeFabric(image), roughness: 0.92, side: THREE.DoubleSide });
  const back = new THREE.MeshStandardMaterial({ map: makeFabric(), roughness: 0.92, side: THREE.DoubleSide });
  const fabric = new THREE.MeshStandardMaterial({ color: '#29292a', roughness: 0.94, side: THREE.DoubleSide });
  const seam = new THREE.MeshStandardMaterial({ color: '#303132', roughness: 0.89, side: THREE.DoubleSide });
  model.add(new THREE.Mesh(makeBody(), [front, back]));

  for (const side of [-1, 1]) {
    model.add(sleeve(
      new THREE.Vector3(side * 1.49, 0.43, -0.025),
      new THREE.Vector3(side * 0.77, 0.83, 0),
      0.278, fabric, seam,
    ));
  }

  const collar = new THREE.CatmullRomCurve3(
    Array.from({ length: 48 }, (_, index) => neckPoint(index / 48 * Math.PI * 2)),
    true,
  );
  const hemline = new THREE.CatmullRomCurve3(
    Array.from({ length: 64 }, (_, index) => bodyPoint(index / 64 * Math.PI * 2, 0.02)),
    true,
  );
  model.add(
    new THREE.Mesh(new THREE.TubeGeometry(collar, 64, 0.036, 8, true), seam),
    new THREE.Mesh(new THREE.TubeGeometry(hemline, 64, 0.014, 6, true), seam),
  );
  return model;
}
