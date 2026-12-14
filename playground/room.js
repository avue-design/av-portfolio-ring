import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// Reconstruct the visible surfaces from the studio photograph's relative depth map.
// Keep each object link anchored to its corresponding vertex as the view turns.
export async function createRoom(scene, objects) {
  const image = scene.querySelector('img');
  const depth = new Image();
  depth.src = new URL('./depth.png?v=atlas', import.meta.url);
  await Promise.all([image.decode(), depth.decode()]);

  // Keep the depth and hotspot coordinates independent of the selected image density.
  const width = Number(image.getAttribute('width'));
  const height = Number(image.getAttribute('height'));
  const grid = document.createElement('canvas');
  grid.width = depth.width;
  grid.height = depth.height;
  const context = grid.getContext('2d');
  context.drawImage(depth, 0, 0);
  const pixels = context.getImageData(0, 0, grid.width, grid.height).data;
  const geometry = new THREE.PlaneGeometry(width, height, grid.width - 1, grid.height - 1);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setZ(i, (pixels[i * 4] / 255 - .32) * 275);
  }
  const anchors = objects.map(({ x, y, link }) => {
    const row = Math.round(y * (grid.height - 1));
    const column = Math.round(x * (grid.width - 1));
    const point = new THREE.Vector3().fromBufferAttribute(vertices, row * grid.width + column);
    return { link, point };
  });

  const renderer = new THREE.WebGLRenderer({ alpha: true });
  const texture = new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  const world = new THREE.Scene();
  world.add(mesh);
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 2200);
  camera.position.z = 1000;
  async function refreshTexture() {
    // A responsive img reports its CSS density-adjusted dimensions. WebGL needs
    // the exact decoded pixel dimensions when allocating its texture storage.
    const source = new Image();
    source.src = image.currentSrc;
    await source.decode();
    if (source.src !== image.currentSrc) return;
    renderer.setSize(source.naturalWidth, source.naturalHeight, false);
    texture.dispose();
    texture.image = source;
    texture.needsUpdate = true;
    renderer.render(world, camera);
  }
  image.addEventListener('load', refreshTexture);
  await refreshTexture();
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  scene.insertBefore(canvas, image.nextSibling);
  const offset = new THREE.Vector3();
  return (yaw, pitch) => {
    // Pan and zoom are CSS transforms and can reuse the last rendered frame.
    if (mesh.rotation.x === pitch && mesh.rotation.y === yaw) return;
    mesh.rotation.set(pitch, yaw, 0);
    renderer.render(world, camera);
    for (const { link, point } of anchors) {
      offset.copy(point).applyMatrix4(mesh.matrixWorld).sub(point);
      link.style.marginLeft = `${offset.x / width * 100}%`;
      link.style.marginTop = `${-offset.y / width * 100}%`;
    }
  };
}
