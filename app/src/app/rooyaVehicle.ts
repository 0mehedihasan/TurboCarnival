import * as THREE from "three";

type Zone = "side" | "corner" | "top";
const SIDE = 8, CORNER = 4, TOP = 8; // segments around one cross-section, per zone

/** Smooth shell through cross-sections given as [z, top height, half width]; `paintOf` picks a material per patch. */
function shell(sections: [number, number, number][], base: number, radius: number, sideScale: (t: number) => number, paintOf: (zone: Zone, z: number, row: number) => number) {
  const stations = new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(...s))).getPoints(72);
  const positions: number[] = [];
  const ring = ({ x: z, y: top, z: half }: THREE.Vector3) => {
    const height = top - base, r = Math.min(radius, height * 0.5), right: [number, number][] = [];
    for (let k = 0; k <= SIDE; k++) right.push([half * sideScale(k / SIDE), base + (height - r) * (k / SIDE)]);
    const edge = right[SIDE][0];
    for (let k = 1; k <= CORNER; k++) {
      const a = (k / CORNER) * (Math.PI / 2);
      right.push([edge - r * (1 - Math.cos(a)), top - r + r * Math.sin(a)]);
    }
    const flat = edge - r;
    for (let k = 1; k <= TOP / 2; k++) {
      const u = 1 - k / (TOP / 2);
      right.push([flat * u, top + Math.min(0.03, height * 0.1) * (1 - u * u)]);
    }
    for (const [x, y] of right) positions.push(-x, y, z);
    for (const [x, y] of right.slice(0, -1).reverse()) positions.push(x, y, z);
  };
  stations.forEach(ring);
  const around = 2 * (SIDE + CORNER + TOP / 2) + 1;
  const buckets: number[][] = [[], [], [], []];
  for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < around - 1; j++) {
    const row = Math.min(j, around - 2 - j);
    const zone = row < SIDE ? "side" : row < SIDE + CORNER ? "corner" : "top";
    const a = i * around + j, b = a + around;
    buckets[paintOf(zone, (stations[i].x + stations[i + 1].x) / 2, row)].push(a, b, a + 1, b, b + 1, a + 1);
  }
  // Flat nose and tail, with their own vertices so the edge stays crisp.
  for (const end of [stations[0], stations[stations.length - 1]]) {
    const first = positions.length / 3;
    ring(end);
    positions.push(0, base, end.x);
    for (let j = 0; j < around - 1; j++) {
      const a = first + j;
      buckets[0].push(first + around, ...(end === stations[0] ? [a, a + 1] : [a + 1, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(buckets.flat());
  let start = 0;
  buckets.forEach((bucket, i) => { geometry.addGroup(start, bucket.length, i); start += bucket.length; });
  geometry.computeVertexNormals();
  return geometry;
}

export type VehicleKind = "car" | "microbus" | "truck";
// Where each vehicle's shared parts sit: axles, then [height, z] of nose and tail fittings.
const FITTINGS = {
  car: { axles: [-1.18, 1.2], nose: [0.53, 1.9], mirror: [0.97, 0.62], tail: [0.74, -1.9], plate: 0.58 },
  microbus: { axles: [-1.2, 1.25], nose: [0.6, 1.95], mirror: [1.2, 1.3], tail: [0.86, -1.95], plate: 0.66 },
  truck: { axles: [-1.15, 1.3], nose: [0.6, 1.95], mirror: [1.25, 1.62], tail: [0.54, -1.95], plate: 1.7 },
};

/** Rooya fleet vehicle styled after the homepage car. Front faces +z; `userData.wheels` spin around x. */
export function makeRooyaVehicle(kind: VehicleKind, color: number, env: THREE.Texture, badge: THREE.Texture, glow: THREE.Texture) {
  const car = new THREE.Group();
  const shiny = { envMap: env, envMapIntensity: 0.28 };
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, ...shiny });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1a24, metalness: 0.5, roughness: 0.12, ...shiny, envMapIntensity: 0.12 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xc7fa37, emissive: 0x5c7a10, emissiveIntensity: 0.5, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c1216, roughness: 0.75 });
  const alloy = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 0.8, roughness: 0.25, ...shiny });
  const head = new THREE.MeshStandardMaterial({ color: 0xf4ffe0, emissive: 0xf4ffe0, emissiveIntensity: 1.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xc00808, emissive: 0xff0505, emissiveIntensity: 0.9 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = car) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const fit = FITTINGS[kind];
  const skin = [paint, lime, dark, glass];
  const body = (sections: [number, number, number][], base: number) => add(shell(sections, base, 0.12, (t) => 1 - 0.06 * (2 * t - 1) ** 2,
    (zone, _z, row) => (zone !== "side" ? 0 : row === 0 ? 2 : row === 5 ? 1 : 0)), skin, 0, 0, 0);
  const cabin = (sections: [number, number, number][], base: number, taper: number, roof: [number, number], pillar: (z: number) => boolean) =>
    add(shell(sections, base, 0.09, (t) => 1 - taper * t, (zone, z) => {
      if (zone === "corner") return 0;
      if (zone === "top") return z < roof[0] || z > roof[1] ? 3 : 0; // outside the roof it is rear window or windscreen
      return pillar(z) ? 0 : 3;
    }), skin, 0, 0, 0);

  if (kind === "car") {
    body([[-1.9, 0.84, 0.76], [-1.8, 0.9, 0.82], [-1.4, 0.92, 0.87], [-0.5, 0.91, 0.89], [0.5, 0.89, 0.89], [1.1, 0.85, 0.88], [1.55, 0.77, 0.84], [1.82, 0.67, 0.76], [1.9, 0.6, 0.7]], 0.27);
    cabin([[-1.5, 0.9, 0.78], [-1.15, 1.12, 0.79], [-0.75, 1.34, 0.8], [-0.3, 1.42, 0.8], [0.1, 1.41, 0.8], [0.4, 1.31, 0.8], [0.8, 1.07, 0.79], [1.1, 0.87, 0.78]],
      0.84, 0.2, [-0.72, 0.38], (z) => z < -1.02 || Math.abs(z + 0.2) < 0.05);
  } else if (kind === "microbus") {
    body([[-1.95, 1.04, 0.84], [-1.8, 1.08, 0.88], [-0.6, 1.08, 0.89], [0.8, 1.08, 0.89], [1.4, 1.04, 0.88], [1.8, 0.9, 0.83], [1.95, 0.76, 0.77]], 0.27);
    cabin([[-1.93, 1.86, 0.83], [-1.7, 1.94, 0.85], [-0.6, 1.98, 0.85], [0.5, 1.95, 0.85], [0.95, 1.8, 0.85], [1.35, 1.42, 0.84], [1.7, 0.99, 0.81]],
      0.98, 0.1, [-9, 0.8], (z) => z < -1.75 || [-0.95, -0.1, 0.72].some((at) => Math.abs(z - at) < 0.05));
    add(new THREE.BoxGeometry(1.24, 0.5, 0.03), glass, 0, 1.46, -1.935); // rear window
  } else {
    body([[0.72, 0.95, 0.86], [1, 0.96, 0.88], [1.6, 0.95, 0.88], [1.85, 0.9, 0.84], [1.95, 0.8, 0.78]], 0.3);
    cabin([[0.74, 1.72, 0.82], [1, 1.78, 0.83], [1.3, 1.75, 0.83], [1.55, 1.5, 0.83], [1.86, 0.94, 0.8]], 0.88, 0.1, [-9, 1.36], (z) => z < 0.92);
    add(new THREE.BoxGeometry(1.2, 0.2, 2.9), dark, 0, 0.48, -0.48); // chassis
    add(new THREE.BoxGeometry(1.76, 1.5, 2.56), paint, 0, 1.4, -0.64); // cargo box
    add(new THREE.BoxGeometry(1.78, 0.1, 2.58), lime, 0, 0.88, -0.64);
    add(new THREE.BoxGeometry(0.025, 1.36, 0.02), dark, 0, 1.4, -1.925); // door gap
    for (const x of [-0.14, 0.14]) add(new THREE.BoxGeometry(0.03, 1.2, 0.04), alloy, x, 1.4, -1.93); // lock bars
  }

  const wheels: THREE.Group[] = [];
  for (const z of fit.axles) {
    add(new THREE.CylinderGeometry(0.39, 0.39, 1.775, 32), dark, 0, 0.35, z).rotation.z = Math.PI / 2; // wheel arches
    for (const side of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * 0.79, 0.34, z);
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 32), dark, 0, 0, 0, wheel).rotation.z = Math.PI / 2;
      add(new THREE.TorusGeometry(0.24, 0.02, 8, 32), alloy, side * 0.12, 0, 0, wheel).rotation.y = Math.PI / 2;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        add(new THREE.BoxGeometry(0.03, 0.22, 0.05), alloy, side * 0.125, Math.cos(a) * 0.12, Math.sin(a) * 0.12, wheel).rotation.x = a;
      }
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), lime, side * 0.125, 0, 0, wheel).rotation.z = Math.PI / 2;
      car.add(wheel);
      wheels.push(wheel);
    }
  }
  car.userData.wheels = wheels;

  const [noseY, noseZ] = fit.nose, [tailY, tailZ] = fit.tail;
  add(new THREE.BoxGeometry(1.36, 0.055, 0.04), tail, 0, tailY, tailZ); // full-width light bar
  add(new THREE.BoxGeometry(1.3, 0.14, 0.05), dark, 0, 0.36, tailZ + 0.01);
  if (kind !== "truck") add(new THREE.BoxGeometry(1.4, 0.045, 0.04), lime, 0, 0.47, tailZ);
  add(new THREE.BoxGeometry(0.9, 0.13, 0.04), dark, 0, 0.38, noseZ); // grille
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(0.16, 0.12, 0.05), tail, side * 0.6, tailY - 0.03, tailZ);
    add(new THREE.BoxGeometry(0.36, 0.06, 0.06), head, side * 0.46, noseY, noseZ);
    add(new THREE.SphereGeometry(0.09, 16, 12), paint, side * 0.9, fit.mirror[0], fit.mirror[1]).scale.set(1.1, 0.75, 0.7);
  }
  const badgeMat = new THREE.MeshBasicMaterial({ map: badge });
  add(new THREE.PlaneGeometry(0.56, 0.14), badgeMat, 0, fit.plate, tailZ - 0.03).rotation.y = Math.PI;
  if (kind === "truck") for (const side of [-1, 1]) add(new THREE.PlaneGeometry(1.5, 0.375), badgeMat, side * 0.895, 1.5, -0.64).rotation.y = side * Math.PI / 2;

  const underglow = add(new THREE.PlaneGeometry(2.9, 5), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false }), 0, 0.02, 0);
  underglow.rotation.x = -Math.PI / 2;
  underglow.castShadow = underglow.receiveShadow = false;
  return car;
}
