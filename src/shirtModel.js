import * as THREE from 'three';

const hem = -1.36;
const top = 1.23;
const fabricWidth = 3.58;

function cutPattern() {
  const half = [];

  function curve(start, controlA, controlB, end, kind, steps) {
    const path = new THREE.CubicBezierCurve(...[start, controlA, controlB, end].map(point => new THREE.Vector2(...point)));
    const points = path.getPoints(steps);
    for (let i = 0; i < steps; i++) half.push({ start: points[i], end: points[i + 1], kind });
  }

  curve([0, hem], [.46, hem], [.77, -1.35], [.9, -1.32], 'hem', 5);
  curve([.9, -1.32], [.93, -.91], [.88, -.19], [.92, .19], 'seam', 7);
  curve([.92, .19], [.938, .35], [1.17, .17], [1.46, .045], 'seam', 6);
  curve([1.46, .045], [1.53, .10], [1.69, .38], [1.71, .47], 'cuff', 6);
  curve([1.71, .47], [1.52, .63], [1.28, .91], [1.02, 1.04], 'seam', 7);
  curve([1.02, 1.04], [.79, 1.17], [.52, 1.20], [.33, 1.21], 'seam', 5);
  curve([.33, 1.21], [.29, 1.126], [.19, .995], [0, .99], 'neck', 7);

  const mirror = point => new THREE.Vector2(-point.x, point.y);
  return [...half, ...[...half].reverse().map(edge => ({
    start: mirror(edge.end),
    end: mirror(edge.start),
    kind: edge.kind,
  }))];
}

function edgeDistance(x, y, edge) {
  const dx = edge.end.x - edge.start.x;
  const dy = edge.end.y - edge.start.y;
  const offsetX = x - edge.start.x;
  const offsetY = y - edge.start.y;
  const progress = THREE.MathUtils.clamp((offsetX * dx + offsetY * dy) / (dx * dx + dy * dy), 0, 1);
  return (offsetX - dx * progress) ** 2 + (offsetY - dy * progress) ** 2;
}

function makeGarment() {
  const pattern = cutPattern();
  const outline = pattern.map(edge => edge.start);
  const triangles = THREE.ShapeUtils.triangulateShape(outline, []);
  const divisions = 8;
  const front = [];
  const back = [];
  const positions = [];
  const uvs = [];
  const colors = [];
  const vertices = new Map();

  function vertex(x, y, facing) {
    const key = `${Math.round(x * 1e6)}:${Math.round(y * 1e6)}`;
    const existing = vertices.get(key);
    if (existing?.[facing] !== undefined) return existing[facing];

    const distance = { seam: Infinity, cuff: Infinity, hem: Infinity, neck: Infinity };
    for (const edge of pattern) {
      distance[edge.kind] = Math.min(distance[edge.kind], edgeDistance(x, y, edge));
    }
    const closed = distance.seam < 1e-12;
    if (closed && existing) return existing[-facing];

    // The front and back meet at the shoulder, underarm and side seams.
    // At the cuffs, collar and hem they stay apart to form real openings.
    const rounding = closed ? 0 : Math.sqrt(1 - Math.exp(-Math.sqrt(distance.seam) / 0.15));
    const sleeve = THREE.MathUtils.smoothstep(Math.abs(x), .62, 1.52);
    const folds = Math.sin(x * 16 + y * 3 + facing) * 0.018 + Math.sin(x * 8 - y * 8) * 0.017;
    const depth = rounding * (0.236 - sleeve * 0.092 + folds);
    const drift = Math.sin(x * 2 + y * 2.5) * 0.016;
    const neckRise = facing < 0 && !closed
      ? 0.155 * Math.exp(-distance.neck / 0.017) * Math.max(0, 1 - (x / .33) ** 2)
      : 0;
    const stitch = Math.abs(Math.sqrt(Math.min(distance.cuff, distance.hem, distance.neck)) - 0.038);
    const tone = 1 - 0.17 * Math.exp(-((stitch / .021) ** 2));
    const index = positions.length / 3;
    positions.push(x, y + neckRise, drift + depth * facing);
    uvs.push(0.5 + x / fabricWidth, (y - hem) / (top - hem));
    colors.push(tone, tone, tone);
    vertices.set(key, { ...existing, [facing]: index });
    return index;
  }

  for (const facing of [1, -1]) {
    const side = facing > 0 ? front : back;
    for (const indices of triangles) {
      const [a, b, c] = indices.map(index => outline[index]);
      const winding = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      const grid = [];
      for (let i = 0; i <= divisions; i++) {
        grid[i] = [];
        for (let j = 0; j <= divisions - i; j++) {
          const s = i / divisions;
          const t = j / divisions;
          grid[i][j] = vertex(a.x + (b.x - a.x) * s + (c.x - a.x) * t, a.y + (b.y - a.y) * s + (c.y - a.y) * t, facing);
        }
      }
      function face(i, j, k) {
        if (winding * facing > 0) side.push(i, j, k);
        else side.push(i, k, j);
      }
      for (let i = 0; i < divisions; i++) {
        for (let j = 0; j < divisions - i; j++) {
          face(grid[i][j], grid[i + 1][j], grid[i][j + 1]);
          if (j < divisions - i - 1) face(grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex([...front, ...back]);
  geometry.addGroup(0, front.length, 0);
  geometry.addGroup(front.length, back.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

function makeFabric(image) {
  const canvas = document.createElement('canvas');
  canvas.width = 896;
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
    context.drawImage(print, (width - print.width) / 2, 132);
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

export function makeShirt(image) {
  const fabric = { roughness: 0.92, side: THREE.DoubleSide, vertexColors: true };
  const front = new THREE.MeshStandardMaterial({ ...fabric, map: makeFabric(image) });
  const back = new THREE.MeshStandardMaterial({ ...fabric, map: makeFabric() });
  return new THREE.Mesh(makeGarment(), [front, back]);
}
