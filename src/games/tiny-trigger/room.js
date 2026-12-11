import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 * Tiny Trigger — the giant bedroom.
 *
 * The player is about 1.7 units tall, and every piece of furniture is
 * scaled as if they were two centimetres high. Everything is built from
 * primitives so it stays quick on a phone; all collision boxes are
 * axis-aligned, which keeps movement (and walking up book stairs)
 * predictable.
 * ------------------------------------------------------------------ */

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPHERE = new THREE.SphereGeometry(1, 18, 12);
const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 22);
const CONE = new THREE.ConeGeometry(1, 1, 16);
const PLANE = new THREE.PlaneGeometry(1, 1);

const materialCache = new Map();

function solid(color, emissive = 0x000000) {
  const key = `${color}|${emissive}`;
  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshLambertMaterial({ color, emissive });
    materialCache.set(key, material);
  }
  return material;
}

function addBox(parent, color, x, baseY, z, width, height, depth, options = {}) {
  const mesh = new THREE.Mesh(BOX, options.material || solid(color));
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, baseY + height / 2, z);
  if (options.rotateY) mesh.rotation.y = options.rotateY;
  mesh.castShadow = options.cast !== false;
  mesh.receiveShadow = options.receive !== false;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, color, x, baseY, z, radius, height, options = {}) {
  const mesh = new THREE.Mesh(options.geometry || CYLINDER, options.material || solid(color));
  mesh.scale.set(options.radiusX ?? radius, height, options.radiusZ ?? radius);
  mesh.position.set(x, baseY + height / 2, z);
  if (options.rotateZ) mesh.rotation.z = options.rotateZ;
  if (options.rotateX) mesh.rotation.x = options.rotateX;
  mesh.castShadow = options.cast !== false;
  mesh.receiveShadow = options.receive !== false;
  parent.add(mesh);
  return mesh;
}

function addSphere(parent, color, x, y, z, scaleX, scaleY, scaleZ, options = {}) {
  const mesh = new THREE.Mesh(SPHERE, options.material || solid(color));
  mesh.scale.set(scaleX, scaleY, scaleZ);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.cast !== false;
  mesh.receiveShadow = options.receive !== false;
  parent.add(mesh);
  return mesh;
}

function addCone(parent, color, x, baseY, z, radius, height, options = {}) {
  const mesh = new THREE.Mesh(CONE, options.material || solid(color));
  mesh.scale.set(radius, height, radius);
  mesh.position.set(x, baseY + height / 2, z);
  if (options.rotateX) mesh.rotation.x = options.rotateX;
  if (options.rotateZ) mesh.rotation.z = options.rotateZ;
  mesh.castShadow = options.cast !== false;
  parent.add(mesh);
  return mesh;
}

function makeCanvasTexture(width, height, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeFloorTexture() {
  return makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#a9744a';
      ctx.fillRect(0, 0, 256, 256);
      const shades = ['#a9744a', '#b17c50', '#9d6a43', '#b58255', '#a57148'];
      const plank = 32;
      for (let row = 0; row < 8; row += 1) {
        ctx.fillStyle = shades[row % shades.length];
        ctx.fillRect(0, row * plank, 256, plank - 2);
        ctx.fillStyle = 'rgba(72, 45, 26, 0.5)';
        ctx.fillRect(0, row * plank + plank - 2, 256, 2);
        const offset = row % 2 ? 64 : 0;
        for (let x = offset; x < 256; x += 128) {
          ctx.fillRect(x, row * plank, 2, plank);
        }
        ctx.strokeStyle = 'rgba(82, 52, 29, 0.16)';
        for (let grain = 0; grain < 7; grain += 1) {
          ctx.beginPath();
          const y = row * plank + 4 + Math.random() * (plank - 9);
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(80, y + 2, 170, y - 2, 256, y + 1);
          ctx.stroke();
        }
      }
    },
    9,
    7,
  );
}

function makeWallTexture() {
  return makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#eee1c8';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(196, 172, 136, 0.28)';
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 2, 256);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (let y = 16; y < 256; y += 48) {
        for (let x = 16; x < 256; x += 48) {
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    6,
    3,
  );
}

function makeSkyTexture() {
  return makeCanvasTexture(512, 384, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 384);
    sky.addColorStop(0, '#67bdf7');
    sky.addColorStop(0.62, '#b8e4ff');
    sky.addColorStop(1, '#ffedd0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 384);

    const sun = ctx.createRadialGradient(390, 104, 8, 390, 104, 100);
    sun.addColorStop(0, 'rgba(255, 246, 196, 0.95)');
    sun.addColorStop(1, 'rgba(255, 246, 196, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(390, 104, 100, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
    const cloud = (x, y, size) => {
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.7, size * 0.75, 0, 0, Math.PI * 2);
      ctx.ellipse(x + size * 1.25, y + size * 0.2, size * 1.2, size * 0.6, 0, 0, Math.PI * 2);
      ctx.ellipse(x - size * 1.2, y + size * 0.28, size, size * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    cloud(120, 130, 26);
    cloud(300, 220, 20);
    cloud(70, 270, 17);

    ctx.fillStyle = 'rgba(64, 120, 96, 0.5)';
    ctx.beginPath();
    ctx.moveTo(0, 384);
    ctx.lineTo(0, 330);
    ctx.quadraticCurveTo(80, 300, 150, 332);
    ctx.quadraticCurveTo(210, 356, 290, 330);
    ctx.quadraticCurveTo(360, 306, 430, 338);
    ctx.quadraticCurveTo(480, 356, 512, 342);
    ctx.lineTo(512, 384);
    ctx.closePath();
    ctx.fill();
  });
}

function makePosterTexture() {
  return makeCanvasTexture(384, 512, (ctx) => {
    ctx.fillStyle = '#1c1648';
    ctx.fillRect(0, 0, 384, 512);
    ctx.fillStyle = '#ffd93d';
    for (let i = 0; i < 34; i += 1) {
      const x = (i * 97) % 384;
      const y = (i * 151) % 420;
      const r = i % 3 === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f4e7c8';
    ctx.beginPath();
    ctx.arc(258, 168, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(28, 22, 72, 0.22)';
    ctx.beginPath();
    ctx.arc(238, 148, 16, 0, Math.PI * 2);
    ctx.arc(282, 190, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff5c8a';
    ctx.beginPath();
    ctx.moveTo(150, 420);
    ctx.quadraticCurveTo(106, 330, 150, 250);
    ctx.quadraticCurveTo(186, 210, 210, 250);
    ctx.quadraticCurveTo(250, 330, 210, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(178, 306, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2ec4ff';
    ctx.beginPath();
    ctx.moveTo(150, 380);
    ctx.lineTo(104, 430);
    ctx.lineTo(146, 448);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff8e7';
    ctx.font = 'bold 38px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REACH', 192, 482);
  });
}

function makeGlowTexture() {
  return makeCanvasTexture(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.35, 'rgba(255, 244, 200, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  });
}

const BOOK_COLORS = [
  0xff5c8a, 0x2ec4ff, 0xffd93d, 0x3ddc84, 0xa855f7, 0xff8a00, 0x4ecdc4, 0xe85a5a, 0x6d8dff,
];

export function createRoom(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const colliders = [];
  const blockers = [];
  const spawns = [
    { x: -14, z: 18, yaw: Math.PI * 0.9 },
    { x: 14, z: 18, yaw: -Math.PI * 0.9 },
    { x: 0, z: -8, yaw: Math.PI },
    { x: -24, z: 4, yaw: -Math.PI / 2 },
    { x: 22, z: -5, yaw: Math.PI / 2 },
    { x: 12, z: 0, yaw: -Math.PI * 0.75 },
    { x: -6, z: -11, yaw: Math.PI * 0.8 },
    { x: 24, z: 18, yaw: Math.PI },
  ];
  const patrols = [
    { x: -22, z: 2 },
    { x: -8, z: -4 },
    { x: 4, z: -6 },
    { x: 16, z: -8 },
    { x: 24, z: 0 },
    { x: 12, z: 17 },
    { x: -2, z: 5 },
    { x: -18, z: 3 },
    { x: -20, z: 18 },
    { x: 5, z: -13 },
    { x: 10, z: -13 },
  ];
  const bounds = { minX: -29.3, maxX: 29.3, minZ: -21.3, maxZ: 21.3 };
  const glowTexture = makeGlowTexture();

  const addCollider = (x, z, hw, hd, y1, y0 = 0) => {
    colliders.push({ x, z, hw, hd, y1, y0 });
  };

  /* ------------------------------------------------------------- floor */

  const floor = new THREE.Mesh(
    PLANE,
    new THREE.MeshLambertMaterial({ map: makeFloorTexture() }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(62, 46, 1);
  floor.position.set(0, 0, 0);
  floor.receiveShadow = true;
  group.add(floor);

  /* the rug is flat enough to stand on without a collider */
  addBox(group, 0x2b7f7a, 0, 0.01, 4, 34, 0.06, 22, { cast: false });
  addBox(group, 0xf0e2bd, 0, 0.06, 4, 31, 0.05, 19, { cast: false });
  addBox(group, 0x1f6561, 0, 0.09, 4, 28, 0.05, 16, { cast: false });
  addBox(group, 0xd9a441, 0, 0.12, 4, 24, 0.04, 12, { cast: false });

  /* ------------------------------------------------------------- walls */

  const wallMaterial = new THREE.MeshLambertMaterial({ map: makeWallTexture() });
  const wallDepth = 1;
  const wallHeight = 26;

  const wallMeshes = [
    [-30.5, 0, 1, 46],
    [30.5, 0, 1, 46],
    [0, -22.5, 62, 1],
    [0, 22.5, 62, 1],
  ];
  wallMeshes.forEach(([x, z, w, d]) => {
    addBox(group, 0xeee1c8, x, 0, z, w, wallHeight, d, {
      material: wallMaterial,
      cast: false,
    });
  });

  /* baseboards */
  addBox(group, 0xf7ecd6, 0, 0, -21.92, 60, 1.5, 0.16, { cast: false });
  addBox(group, 0xf7ecd6, 0, 0, 21.92, 60, 1.5, 0.16, { cast: false });
  addBox(group, 0xf7ecd6, -29.92, 0, 0, 0.16, 1.5, 44, { cast: false });
  addBox(group, 0xf7ecd6, 29.92, 0, 0, 0.16, 1.5, 44, { cast: false });

  const ceiling = new THREE.Mesh(
    PLANE,
    new THREE.MeshLambertMaterial({ color: 0xf4e8d2, side: THREE.DoubleSide }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.scale.set(62, 46, 1);
  ceiling.position.y = wallHeight;
  group.add(ceiling);

  /* window over the desk */
  const windowGroup = new THREE.Group();
  const windowGlass = new THREE.Mesh(
    PLANE,
    new THREE.MeshBasicMaterial({ map: makeSkyTexture() }),
  );
  windowGlass.scale.set(15, 10, 1);
  windowGlass.position.set(20, 15.5, -21.9);
  windowGroup.add(windowGlass);

  const frameColor = 0xfff6e6;
  addBox(windowGroup, frameColor, 20, 20.4, -21.8, 16, 0.5, 0.5, { cast: false });
  addBox(windowGroup, frameColor, 20, 10.1, -21.8, 16, 0.5, 0.5, { cast: false });
  addBox(windowGroup, frameColor, 12.3, 10.1, -21.8, 0.5, 10.8, 0.5, { cast: false });
  addBox(windowGroup, frameColor, 27.7, 10.1, -21.8, 0.5, 10.8, 0.5, { cast: false });
  addBox(windowGroup, frameColor, 20, 10.1, -21.75, 0.28, 10.8, 0.3, { cast: false });
  addBox(windowGroup, frameColor, 16, 10.1, -21.75, 0.28, 10.8, 0.3, { cast: false });
  addBox(windowGroup, frameColor, 24, 10.1, -21.75, 0.28, 10.8, 0.3, { cast: false });
  addBox(windowGroup, frameColor, 20, 15.4, -21.75, 16, 0.24, 0.3, { cast: false });
  /* curtains */
  addBox(windowGroup, 0xa855f7, 10.9, 8, -21.4, 3.4, 13.4, 0.7, { cast: false });
  addBox(windowGroup, 0x9b46e8, 11.5, 8, -21.35, 1.2, 13.4, 0.5, { cast: false });
  addBox(windowGroup, 0xa855f7, 29.1, 8, -21.4, 3.4, 13.4, 0.7, { cast: false });
  addBox(windowGroup, 0x9b46e8, 28.5, 8, -21.35, 1.2, 13.4, 0.5, { cast: false });
  group.add(windowGroup);

  /* poster over the bed */
  const poster = new THREE.Mesh(
    PLANE,
    new THREE.MeshBasicMaterial({ map: makePosterTexture() }),
  );
  poster.scale.set(9, 12, 1);
  poster.position.set(-29.7, 13, 0);
  poster.rotation.y = Math.PI / 2;
  group.add(poster);
  addBox(group, 0x33235f, -29.85, 7, 0, 0.2, 12.8, 9.8, { cast: false });

  /* ------------------------------------------------------------- lights */

  scene.add(new THREE.HemisphereLight(0xfff5e2, 0x4a3560, 1.15));

  const windowLight = new THREE.DirectionalLight(0xfff1cf, 2.1);
  windowLight.position.set(22, 30, -20);
  windowLight.target.position.set(0, 0, 3);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(1024, 1024);
  windowLight.shadow.camera.left = -34;
  windowLight.shadow.camera.right = 34;
  windowLight.shadow.camera.top = 32;
  windowLight.shadow.camera.bottom = -32;
  windowLight.shadow.camera.near = 2;
  windowLight.shadow.camera.far = 90;
  windowLight.shadow.bias = -0.0006;
  windowLight.shadow.normalBias = 0.04;
  scene.add(windowLight);
  scene.add(windowLight.target);

  const lampLight = new THREE.PointLight(0xffd9a0, 24, 34, 2);
  lampLight.position.set(-8.6, 10.4, -16.2);
  scene.add(lampLight);

  const windowFill = new THREE.PointLight(0xcfe8ff, 22, 46, 2);
  windowFill.position.set(20, 16, -17);
  scene.add(windowFill);

  const ceilingLight = new THREE.PointLight(0xfff1d4, 30, 54, 2);
  ceilingLight.position.set(0, 21.5, 4);
  scene.add(ceilingLight);

  /* hanging bulb */
  const cord = new THREE.Mesh(CYLINDER, solid(0x2a2140));
  cord.scale.set(0.12, 4.2, 0.12);
  cord.position.set(0, 23.9, 4);
  group.add(cord);
  addSphere(group, 0xfff1c2, 0, 21.5, 4, 1.5, 1.1, 1.5, {
    material: new THREE.MeshLambertMaterial({ color: 0xfff1c2, emissive: 0x8a701f }),
    cast: false,
  });
  addCylinder(group, 0x3b2d5e, 0, 22.4, 4, 0.65, 1.1, { cast: false });

  /* ---------------------------------------------------------------- bed */

  addBox(group, 0x74472b, -20, 0, -12, 16, 1.4, 12);
  addBox(group, 0x51301c, -20, 0, -18.3, 17, 8.5, 1);
  addBox(group, 0xf3e5c8, -20, 1.4, -12, 15.6, 2.2, 11.6);
  addBox(group, 0x7fd1c0, -20, 3.6, -9.6, 15.7, 0.6, 6.8);
  addBox(group, 0x94ded0, -20, 3.5, -6.6, 15.7, 0.75, 1.1);
  addBox(group, 0xffffff, -24, 3.6, -15.6, 6.2, 1.15, 3.8, { material: new THREE.MeshLambertMaterial({ color: 0xfffbf0 }) });
  addBox(group, 0xf4ecdd, -17.6, 3.6, -15.6, 5.2, 0.95, 3.4);
  addCollider(-20, -12, 8, 6, 4.2);
  addCollider(-20, -18.1, 8.5, 0.6, 8.5);

  /* nightstand + lamp */
  addBox(group, 0x8a5a3a, -8.8, 0, -16.2, 5, 5.8, 5);
  addBox(group, 0x6e4529, -8.8, 5.8, -16.2, 5.4, 0.4, 5.4);
  addBox(group, 0x4d301c, -8.8, 1.2, -13.68, 4.2, 0.3, 0.2, { cast: false });
  addBox(group, 0x4d301c, -8.8, 4.2, -13.68, 4.2, 0.3, 0.2, { cast: false });
  addCylinder(group, 0xffd58f, -8.8, 6.2, -16.2, 1.3, 0.45);
  addCylinder(group, 0x5a3d22, -8.8, 6.65, -16.2, 0.24, 2.4);
  addCylinder(
    group,
    0xffe4a8,
    -8.8,
    8.6,
    -16.2,
    1.35,
    1.5,
    {
      geometry: new THREE.CylinderGeometry(0.8, 1.7, 1.5, 22, 1, true),
      material: new THREE.MeshLambertMaterial({
        color: 0xffe4a8,
        emissive: 0x7a5a19,
        side: THREE.DoubleSide,
      }),
      cast: false,
    },
  );
  addCollider(-8.8, -16.2, 2.5, 2.5, 6.2);

  /* --------------------------------------------------------------- desk */

  const deskX = 15;
  const deskZ = -18.5;
  addBox(group, 0xa06c42, deskX, 7.0, deskZ, 20, 0.7, 5.4);
  addBox(group, 0xc08a58, deskX, 7.7, deskZ, 20.2, 0.25, 5.6);
  [
    [6.6, -20.4],
    [23.4, -20.4],
    [6.6, -16.6],
    [23.4, -16.6],
  ].forEach(([x, z]) => {
    addBox(group, 0x7b4e2d, x, 0, z, 0.9, 7.0, 0.9);
    addCollider(x, z, 0.45, 0.45, 7.0);
  });
  addCollider(deskX, deskZ, 10, 2.7, 7.7, 7.0);
  /* a modesty panel against the wall, low enough to see over the desk edge */
  addBox(group, 0x84552f, deskX, 0, -21.1, 18, 6.4, 0.4);
  addCollider(deskX, -21.1, 9, 0.2, 7.0);

  /* desk clutter */
  addBox(group, 0x232a3a, 10.2, 7.95, -18.4, 6.4, 0.3, 4.2);
  addBox(group, 0x2f3a50, 10.2, 8.25, -19.9, 6.2, 3.6, 0.3, { rotateY: 0.04 });
  addBox(group, 0x8fe3ff, 10.2, 8.55, -19.72, 5.4, 2.8, 0.1, { cast: false });
  const paper = addBox(group, 0xfdf7ea, 15.5, 7.9, -18.3, 4.6, 0.06, 3.4, { cast: false });
  paper.rotation.y = 0.22;
  addCylinder(group, 0xff5c8a, 20.2, 7.95, -18.2, 1.15, 3.1);
  addCylinder(group, 0xffffff, 20.2, 11.05, -18.2, 1.17, 0.12, { cast: false });
  addCylinder(group, 0x2ec4ff, 22.4, 7.95, -17.6, 0.85, 2.2);
  for (let i = 0; i < 5; i += 1) {
    addBox(group, BOOK_COLORS[i], 6.8 + i * 0.75, 7.95, -17.7, 0.6, 2.4 + (i % 3) * 0.3, 2.1, {
      cast: false,
    });
  }

  /* chair */
  addBox(group, 0x8a5a3a, 15, 0.4, -13, 5.4, 0.5, 5.4);
  addBox(group, 0x8a5a3a, 15, 1.4, -13, 5.4, 0.5, 5.4);
  [
    [13.2, -14.8],
    [16.8, -14.8],
    [13.2, -11.2],
    [16.8, -11.2],
  ].forEach(([x, z]) => addBox(group, 0x6e4529, x, 0, z, 0.7, 1.5, 0.7));
  addBox(group, 0x7b4e2d, 15, 1.9, -15.4, 5.4, 3.2, 0.7);
  addCollider(15, -13, 2.7, 2.7, 1.9);
  addCollider(15, -15.4, 2.7, 0.35, 5.1, 1.9);

  /* ----------------------------------------------------------- bookshelf */

  addBox(group, 0x6e4529, 28.9, 0, -1, 3.6, 16, 18);
  addBox(group, 0x4d301c, 27.0, 0, -1, 0.4, 16, 18);
  addBox(group, 0x4d301c, 30.6, 0, -1, 0.4, 16, 18);
  for (let shelf = 0; shelf < 4; shelf += 1) {
    const y = 0.6 + shelf * 3.9;
    addBox(group, 0x9a6a44, 28.3, y, -1, 1.8, 0.35, 17.4);
    let z = -9.1;
    let i = 0;
    while (z < 8.1) {
      const width = 0.55 + ((i * 7 + shelf * 3) % 5) * 0.18;
      const height = 2.2 + ((i * 5 + shelf) % 4) * 0.32;
      const color = BOOK_COLORS[(i + shelf * 3) % BOOK_COLORS.length];
      if (z + width > 8.4) break;
      addBox(group, color, 28.0, y + 0.35, z + width / 2, 1.5, height, width, { cast: false });
      z += width + 0.18;
      i += 1;
    }
  }
  addBox(group, 0xf3e5c8, 28.9, 15.6, -1, 3.8, 0.5, 18.2);
  addCollider(28.8, -1, 2.4, 9.2, 16.2);

  /* ------------------------------------------------------------- soda can */

  const can = new THREE.Group();
  const canMetal = new THREE.MeshLambertMaterial({ color: 0xd6dde6 });
  addCylinder(can, 0xd6dde6, 0, 0, 0, 2.4, 7.3, { material: canMetal });
  addCylinder(can, 0xe23b52, 0, 2.55, 0, 2.43, 2.4, { cast: false });
  addCylinder(can, 0xffd93d, 0, 2.7, 0, 2.44, 0.45, { cast: false });
  addCylinder(can, 0x9aa4b2, 0, 7.25, 0, 2.32, 0.22, { cast: false });
  addBox(can, 0x8c96a4, 0.5, 7.35, 0, 1.1, 0.18, 0.5, { cast: false });
  can.position.set(0, 0, -1);
  group.add(can);
  addCollider(0, -1, 2.35, 2.35, 7.4);

  /* ------------------------------------------------------- book stairs */

  addBox(group, 0x2ec4ff, 7.5, 0, 8, 8, 0.9, 5.2);
  addBox(group, 0xf7f2e4, 7.5, 0.22, 8.02, 7.7, 0.5, 4.9, { cast: false });
  addBox(group, 0xff8a00, 8.6, 0.9, 8.5, 6.4, 1.0, 4.2);
  addBox(group, 0xf7f2e4, 8.6, 1.05, 8.52, 6.1, 0.6, 3.9, { cast: false });
  addBox(group, 0x3ddc84, 9.6, 1.9, 9, 4.8, 1.0, 3.4);
  addBox(group, 0xf7f2e4, 9.6, 2.05, 9.02, 4.5, 0.6, 3.1, { cast: false });
  addCollider(7.5, 8, 4, 2.6, 0.9);
  addCollider(8.6, 8.5, 3.2, 2.1, 1.9);
  addCollider(9.6, 9, 2.4, 1.7, 2.9);

  /* ------------------------------------------------------ toy block tower */

  const towerBase = 1.6;
  addBox(group, 0xff5c5c, 16, 0, 6, 3.2, towerBase, 3.2);
  addBox(group, 0x2ec4ff, 16.2, towerBase, 6.1, 2.8, 1.5, 2.8);
  addBox(group, 0xffd93d, 16.1, 3.1, 5.9, 2.4, 1.4, 2.4);
  addBox(group, 0xffffff, 16, 0.32, 4.38, 2.2, 0.9, 0.1, { cast: false });
  addCollider(16, 6, 1.6, 1.6, 1.6);
  addCollider(16.2, 6.1, 1.4, 1.4, 3.1, 1.6);
  addCollider(16.1, 5.9, 1.2, 1.2, 4.5, 3.1);
  /* loose blocks */
  addBox(group, 0x3ddc84, 21, 0, 10, 1.6, 1.4, 1.6);
  addBox(group, 0xa855f7, 22.4, 0, 10.8, 1.3, 1.1, 1.3);
  addCollider(21, 10, 0.8, 0.8, 1.4);
  addCollider(22.4, 10.8, 0.65, 0.65, 1.1);

  /* --------------------------------------------------------- laundry basket */

  const basketX = -11;
  const basketZ = 6;
  const basketMaterial = new THREE.MeshLambertMaterial({ color: 0x5f8fb8 });
  addBox(group, 0x5f8fb8, basketX, 0, basketZ - 3.45, 8, 1.8, 1.1, { material: basketMaterial });
  addBox(group, 0x5f8fb8, basketX, 0, basketZ + 3.45, 8, 1.8, 1.1, { material: basketMaterial });
  addBox(group, 0x5f8fb8, basketX - 3.45, 0, basketZ, 1.1, 1.8, 8, { material: basketMaterial });
  addBox(group, 0x5f8fb8, basketX + 3.45, 0, basketZ, 1.1, 1.8, 8, { material: basketMaterial });
  addBox(group, 0x7fb0d8, basketX, 1.7, basketZ, 8.2, 0.28, 8.2, { cast: false });
  addCollider(basketX, basketZ - 3.45, 4, 0.55, 1.8);
  addCollider(basketX, basketZ + 3.45, 4, 0.55, 1.8);
  addCollider(basketX - 3.45, basketZ, 0.55, 4, 1.8);
  addCollider(basketX + 3.45, basketZ, 0.55, 4, 1.8);
  /* inside: a pile of socks */
  [
    [0xff8fb1, -0.8, 0.3, 0.6],
    [0xffd93d, 1.1, 0.28, -0.4],
    [0x3ddc84, 0.2, 0.26, 1.2],
    [0x2ec4ff, -1.4, 0.3, 1.5],
  ].forEach(([color, dx, y, dz]) => {
    addSphere(group, color, basketX + dx, y + 0.2, basketZ + dz, 0.9, 0.55, 0.7, { cast: false });
  });
  addBox(group, 0xff8fb1, -7.6, 1.4, 6, 1.1, 0.3, 2.2, { rotateY: 0.3, cast: false });

  /* --------------------------------------------------------- cardboard box */

  const boxX = 24;
  const boxZ = 13;
  const cardboard = new THREE.MeshLambertMaterial({ color: 0xc08a58 });
  addBox(group, 0xc08a58, boxX - 3.85, 0, boxZ, 1.3, 5.4, 7, { material: cardboard });
  addBox(group, 0xc08a58, boxX + 3.85, 0, boxZ, 1.3, 5.4, 7, { material: cardboard });
  addBox(group, 0xc08a58, boxX, 4.2, boxZ, 9, 1.2, 7, { material: cardboard });
  addBox(group, 0xd8a26b, boxX, 4.85, boxZ, 9.2, 0.2, 7.1, { cast: false });
  addBox(group, 0xe8d8b0, boxX, 0.02, boxZ, 6.2, 0.06, 6.2, { cast: false });
  addBox(group, 0xb07646, boxX, 2.5, boxZ - 3.5, 9, 0.6, 0.1, { cast: false });
  addCollider(boxX - 3.85, boxZ, 0.65, 3.5, 5.4);
  addCollider(boxX + 3.85, boxZ, 0.65, 3.5, 5.4);
  addCollider(boxX, boxZ, 4.5, 3.5, 5.4, 4.2);

  /* ------------------------------------------------------------ giant shoe */

  addBox(group, 0xf2f2f2, -20, 0, 12, 10, 0.9, 4.5);
  addBox(group, 0x2ec4ff, -20.5, 0.9, 12, 9, 2.4, 4.1);
  addSphere(group, 0x2ec4ff, -25.4, 2.0, 12, 1.6, 1.4, 1.9);
  addBox(group, 0xf2f2f2, -20.6, 0.9, 12, 3.4, 1.1, 4.2, { cast: false });
  for (let i = 0; i < 4; i += 1) {
    addBox(group, 0xffd93d, -18.6 + i * 1.2, 2.5, 12, 0.9, 0.18, 3.3, { cast: false });
  }
  addCollider(-20, 12, 5, 2.25, 3.3);

  /* pencils */
  addBox(group, 0xffc93c, -16, 0, 0, 9, 0.6, 0.9);
  addCone(group, 0xe8b030, -20.6, 0.05, 0, 0.8, 0.6, { rotateZ: Math.PI / 2 });
  addBox(group, 0xff8fb1, -11.3, 0.06, 0, 0.9, 0.5, 0.95, { cast: false });
  addCollider(-16, 0, 4.5, 0.45, 0.6);
  addBox(group, 0x6d8dff, 11, 0, -7, 0.9, 0.6, 9);
  addBox(group, 0xff8fb1, 11, 0.06, -11.3, 0.95, 0.5, 0.9, { cast: false });
  addCollider(11, -7, 0.45, 4.5, 0.6);

  /* -------------------------------------------------------------- the cat */

  const cat = new THREE.Group();
  const catBody = addSphere(cat, 0xe0a86c, 0, 0.35, 0, 4.4, 3.1, 3.0);
  catBody.position.set(0, 1.55, 0);
  addSphere(cat, 0xe8b47c, 3.2, 1.7, 0, 2.1, 1.8, 2.0);
  addSphere(cat, 0xf5cf9c, 4.0, 1.35, 0, 0.9, 0.65, 1.1);
  addSphere(cat, 0x3a2320, 4.25, 2.15, -0.8, 0.18, 0.14, 0.4, { cast: false });
  addSphere(cat, 0x3a2320, 4.25, 2.15, 0.8, 0.18, 0.14, 0.4, { cast: false });
  addCone(group, 0xd89a5e, 3.3, 3.1, 14.0, 0.8, 1.4);
  addCone(group, 0xd89a5e, 3.3, 3.1, 16.0, 0.8, 1.4);
  for (let i = 0; i < 4; i += 1) {
    addSphere(cat, 0xf5cf9c, 4.2 + (i % 2) * 1.1, 0.3, -1.4 + Math.floor(i / 2) * 2.8, 0.55, 0.32, 0.7, {
      cast: false,
    });
  }
  const tail = new THREE.Mesh(
    new THREE.TorusGeometry(1.7, 0.32, 8, 18, Math.PI * 1.15),
    solid(0xe0a86c),
  );
  tail.rotation.x = -Math.PI / 2;
  tail.rotation.z = 0.5;
  tail.position.set(-4.2, 0.45, 15.2);
  tail.castShadow = true;
  cat.add(tail);
  cat.position.set(0, 0, 15);
  group.add(cat);
  addCollider(-0.5, 15, 5.8, 3.4, 3.9);

  /* --------------------------------------------------------- potted plant */

  const plantX = -26;
  const plantZ = 20;
  addCylinder(group, 0xc96a3c, plantX, 0, plantZ, 3, 4.2);
  addCylinder(group, 0x9c4a25, plantX, 4.0, plantZ, 3.2, 0.5, { cast: false });
  addCylinder(group, 0x5a3d22, plantX, 4.2, plantZ, 0.45, 4.4);
  const leafPositions = [
    [-2.4, 7.2, 0, 3.2, 0.6, 1.4, -0.5],
    [2.5, 7.8, 0.4, 3.4, 0.5, 1.2, 0.5],
    [-0.6, 9.1, -2.3, 1.2, 0.4, 3.1, 0.2],
    [0.6, 8.4, 2.4, 1.1, 0.4, 2.9, -0.2],
  ];
  leafPositions.forEach(([x, y, z, sx, sy, sz, rot]) => {
    const leaf = addSphere(group, 0x3fa05a, plantX + x, y, plantZ + z, sx, sy, sz, { cast: false });
    leaf.rotation.z = rot;
    leaf.rotation.x = rot * 0.5;
  });
  addCollider(plantX, plantZ, 3.1, 3.1, 4.5);

  /* ---------------------------------------------------------- small litter */

  const litter = [
    [0xe8d8b0, -3.2, 19.4, 0.8],
    [0xf7f2e4, 2.6, 20.2, 0.65],
    [0xff8fb1, 18.6, 19.4, 0.55],
  ];
  litter.forEach(([color, x, z, size]) => {
    addSphere(group, color, x, size * 0.7, z, size, size * 0.7, size, { cast: false });
  });
  addBox(group, 0xffffff, 5.4, 0, 18.6, 0.9, 0.9, 0.9, { cast: false, rotateY: 0.4 });
  addBox(group, 0x111111, 5.4, 0.12, 18.6, 0.16, 0.16, 0.16, { cast: false });

  /* ------------------------------------------------------------- blockers */

  colliders.forEach((collider) => blockers.push(collider));
  blockers.push(
    { x: -30.5, z: 0, hw: 0.5, hd: 23, y0: 0, y1: 26 },
    { x: 30.5, z: 0, hw: 0.5, hd: 23, y0: 0, y1: 26 },
    { x: 0, z: -22.5, hw: 31, hd: 0.5, y0: 0, y1: 26 },
    { x: 0, z: 22.5, hw: 31, hd: 0.5, y0: 0, y1: 26 },
    { x: 0, z: 0, hw: 31, hd: 23, y0: 25.9, y1: 30 },
    { x: 0, z: 0, hw: 31, hd: 23, y0: -2, y1: 0 },
  );

  /* ---------------------------------------------------------------- dust */

  const DUST = 150;
  const dustPositions = new Float32Array(DUST * 3);
  const dustPhase = new Float32Array(DUST);
  for (let i = 0; i < DUST; i += 1) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 58;
    dustPositions[i * 3 + 1] = 0.5 + Math.random() * 23;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 42;
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xfff3d4,
      map: glowTexture,
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  group.add(dust);

  function update(dt, clock) {
    /* the cat is asleep, but not that asleep */
    const breath = 1 + Math.sin(clock * 1.4) * 0.025;
    catBody.scale.set(4.4 * breath, 3.1, 3.0);
    catBody.position.y = 1.55 + Math.sin(clock * 1.4) * 0.06;

    const positions = dustGeometry.getAttribute('position');
    for (let i = 0; i < DUST; i += 1) {
      const base = i * 3;
      dustPositions[base + 1] += dt * (0.12 + (i % 5) * 0.02);
      dustPositions[base] += Math.sin(clock * 0.5 + dustPhase[i]) * dt * 0.12;
      if (dustPositions[base + 1] > 24) dustPositions[base + 1] = 0.4;
      positions.setXYZ(i, dustPositions[base], dustPositions[base + 1], dustPositions[base + 2]);
    }
    positions.needsUpdate = true;
  }

  return {
    group,
    colliders,
    blockers,
    spawns,
    patrols,
    bounds,
    update,
  };
}
