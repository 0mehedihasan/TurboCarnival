"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { addRun, useRuns, useTeams } from "@/lib/event";
import { curveAt, POSE_START, POSES, poseAt, ROUTE_END, U_TURNS_AT } from "@/lib/route";
import { ArrowLeft, Camera, Check, ChevronLeft, ChevronRight, Cigarette, Clock3, Lightbulb, Power, RotateCw, ShieldCheck, Shirt, Smartphone } from "lucide-react";
import { makeRooyaVehicle, type VehicleKind } from "./rooyaVehicle";
import "./fleet.css";

type Violation = "Speed Limit Violation" | "Red Light Violation" | "Speed Breaker Taken Fast" | "Harsh Braking" | "Harsh Acceleration" | "Stop Sign Violation" | "Tailgating" | "Rollover Detection" | "Lane Drift Found" | "Collision" | "Headlights Off" | "Camera Lens Covered" | "Wrong Camera Position" | "Camera Partially Obstructed" | "Forward Collision Alert" | "Near Miss" | "Distracted Driving: Smoking" | "Holding Phone" | "Looking at Phone" | "Talking on Phone" | "Driver Seatbelt Violation" | "Passenger Seatbelt Violation" | "Uniform non-compliance";
type InputKey = "accel" | "brake" | "left" | "right" | "emergency" | "boost";
type WalkKey = "forward" | "back" | "left" | "right";
type Traffic = { mesh: THREE.Group; speed: number; alerted: boolean; tailTime: number; tailgated: boolean; hit: boolean; passed: boolean };
type SetupPhase = "avatar" | "garage" | "checks";
type DragAction = "driver-belt" | "passenger-belt" | "camera" | "phone";
type Point = { x: number; y: number };
type AnchorName = "driverGrab" | "driverBuckle" | "passengerGrab" | "passengerBuckle" | "camera" | "cameraMount" | "phone" | "phoneMount";
type Toast = { id: number; text: string; delta: number };

const FLEET: { kind: VehicleKind; color: number }[] = [
  { kind: "car", color: 0x0c5468 }, { kind: "car", color: 0x8a1626 },
  { kind: "microbus", color: 0xe4eaec }, { kind: "microbus", color: 0x0c5468 },
  { kind: "truck", color: 0x1b2348 }, { kind: "truck", color: 0xe4eaec },
];
// Parked in pairs either side of the street.
const parkedAt = (i: number) => ({ x: i % 2 ? 3.3 : -3.3, z: -1 - Math.floor(i / 2) * 6.5 });
const RUN_SECONDS = 300;
const LANE = 3.4;
const ROAD_HALF = 5.6;
const SPAN = 200; // length of the recycled roadside strip, in metres
const LIMITS = [40, 50, 30, 50, 40, 30];
const LIMITS_AT = [30, 250, 470, 640, 900, 1170]; // 30 zones cover the U-turns
// What the roadside crowd shouts (Bangla) when they see a violation.
const SHOUTS: Partial<Record<Violation, string[]>> = {
  "Speed Limit Violation": ["ওই! স্পিড ওভার করসে! ওরে একটা মামলা দেন!", "এইটা রাস্তা না রানওয়ে, ভাই?", "মামা, প্লেন ধরবেন নাকি?"],
  "Red Light Violation": ["লাল বাতি দেখেও যায়! মামলা দেন!", "লাল মানে থামো মামা, বোঝেন নাই?"],
  "Speed Breaker Taken Fast": ["গাড়ি তো উড়াল দিসে!", "আস্তে মামা, কোমর গেল!"],
  "Harsh Braking": ["এমন ব্রেক! ব্রেক না ভূমিকম্প?", "পিছের জন তো কপালে বাড়ি খাইসে!"],
  "Harsh Acceleration": ["কই যান এত তাড়া? বিয়া নাকি?", "টায়ার পুড়ার গন্ধ পাই!"],
  "Stop Sign Violation": ["STOP লেখা ছিল, পড়তে পারেন না?", "থামলেন না ক্যান? মামলা!"],
  Tailgating: ["আগের গাড়ির কোলে উঠবেন নাকি?", "একটু দূরে থাকেন মামা!"],
  "Rollover Detection": ["গাড়ি উল্টায় গেল! কেউ ধরেন!"],
  "Lane Drift Found": ["লেন কোনটা ভুইলা গেসেন?", "সোজা চালান, এইটা নাগরদোলা না!"],
  Collision: ["ধাক্কা দিসে! ধরেন ওরে!", "আল্লাহ রে! গাড়ি ভাঙসে!"],
  "Forward Collision Alert": ["সামনে গাড়ি! চোখ কই?"],
  "Near Miss": ["অল্পের জন্য বাঁচসে!", "উফ! কলিজা কাঁপায় দিসে!"],
  "Distracted Driving: Smoking": ["গাড়ি চালায় আবার বিড়িও খায়!"],
  "Holding Phone": ["ফোন রাখেন, স্টিয়ারিং ধরেন!"],
  "Looking at Phone": ["ফেসবুক পরে দেইখেন মামা!"],
  "Talking on Phone": ["কথা পরে কন, আগে চালান!"],
};
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
// KSA telematics thresholds: speed change within 1 second (UK equivalents: 8 / 6 mph).
const HARSH_ACCEL_KPH = 13, HARSH_BRAKE_KPH = 10;
// Course features by distance from the start, in metres.
const SIGNALS_AT = [200, 420, 760, 1080];
const BUMPS_AT = [70, 310, 690, 980];
const STOP_SIGN_AT = 880;

// Minimap: the route scaled to fit the 160 x 200 panel.
const ROUTE_POINTS = (() => {
  const pts = Array.from({ length: ROUTE_END / 5 + 1 }, (_, i) => ({ d: i * 5, ...poseAt(i * 5) }));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min(120 / (maxX - minX), 165 / (maxY - minY));
  return pts.map((p) => ({ d: p.d, x: 80 + (p.x - (minX + maxX) / 2) * scale, y: 105 - (p.y - (minY + maxY) / 2) * scale }));
})();
const routeAt = (d: number) => ROUTE_POINTS[Math.min(ROUTE_POINTS.length - 1, Math.max(0, Math.round(d / 5)))];
const KEYMAP: Record<string, InputKey> = { arrowup: "accel", w: "accel", arrowdown: "brake", s: "brake", arrowleft: "left", a: "left", arrowright: "right", d: "right", " ": "emergency", shift: "boost" };
const WALKMAP: Record<string, WalkKey> = { arrowup: "forward", w: "forward", arrowdown: "back", s: "back", arrowleft: "left", a: "left", arrowright: "right", d: "right" };
const DROP: Record<DragAction, [AnchorName, AnchorName]> = { "driver-belt": ["driverGrab", "driverBuckle"], "passenger-belt": ["passengerGrab", "passengerBuckle"], camera: ["camera", "cameraMount"], phone: ["phone", "phoneMount"] };
const CABIN_ANCHORS: Record<AnchorName, [number, number, number]> = {
  driverGrab: [0.7, 1.72, -0.62], driverBuckle: [0.1, 0.98, -0.45],
  passengerGrab: [-1.12, 1.62, -0.62], passengerBuckle: [-0.5, 0.96, -0.45],
  camera: [1.18, 1.4, 0.97], cameraMount: [0.54, 1.58, 0.97],
  phone: [-1.3, 1.44, 1.05], phoneMount: [0.85, 1.5, 0.95],
};
const NO_INPUT = (): Record<InputKey, boolean> => ({ accel: false, brake: false, left: false, right: false, emergency: false, boost: false });
const NO_CHECKS = { driver: false, passenger: false, lights: false, camera: false, cameraPosition: false, uniform: false };
const emptyEvents = (): Record<Violation, number> => ({ "Speed Limit Violation": 0, "Red Light Violation": 0, "Speed Breaker Taken Fast": 0, "Harsh Braking": 0, "Harsh Acceleration": 0, "Stop Sign Violation": 0, Tailgating: 0, "Rollover Detection": 0, "Lane Drift Found": 0, Collision: 0, "Headlights Off": 0, "Camera Lens Covered": 0, "Wrong Camera Position": 0, "Camera Partially Obstructed": 0, "Forward Collision Alert": 0, "Near Miss": 0, "Distracted Driving: Smoking": 0, "Holding Phone": 0, "Looking at Phone": 0, "Talking on Phone": 0, "Driver Seatbelt Violation": 0, "Passenger Seatbelt Violation": 0, "Uniform non-compliance": 0 });
const reportLabels = Object.keys(emptyEvents()) as Violation[];
const REASONS: Record<Violation, string> = {
  "Speed Limit Violation": "Over the posted limit for 2+ seconds",
  "Red Light Violation": "Crossed the stop line on red",
  "Speed Breaker Taken Fast": "Hit a speed breaker above 20 km/h",
  "Harsh Braking": "Speed dropped 10+ km/h within 1 second",
  "Harsh Acceleration": "Speed rose 13+ km/h within 1 second",
  "Stop Sign Violation": "Didn't stop before the stop line",
  Tailgating: "Under a 1-second gap to the car ahead",
  "Rollover Detection": "Crashed above 72 km/h",
  "Lane Drift Found": "Wheels crossed the road edge line",
  Collision: "Hit a car or the curb",
  "Headlights Off": "Lights not switched on in the cabin check",
  "Camera Lens Covered": "Lens cover not removed in the cabin check",
  "Wrong Camera Position": "Dashcam not dragged to its mount",
  "Camera Partially Obstructed": "Lens not cleaned in the cabin check",
  "Forward Collision Alert": "Closing on the car ahead too fast",
  "Near Miss": "Passed within half a metre of a car",
  "Distracted Driving: Smoking": "Used the Smoke button while driving",
  "Holding Phone": "Used the phone without mounting it",
  "Looking at Phone": "Used the Phone button while driving",
  "Talking on Phone": "Used the Phone button while driving",
  "Driver Seatbelt Violation": "Driver belt not buckled before starting",
  "Passenger Seatbelt Violation": "Passenger belt not buckled before starting",
  "Uniform non-compliance": "Safety vest not put on",
};

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    texture.anisotropy = 8;
  }
  return texture;
}
const skyTexture = () => canvasTexture(4, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#4f9fd6");
  g.addColorStop(0.55, "#a8d4ec");
  g.addColorStop(1, "#f7e2c0");
  c.fillStyle = g;
  c.fillRect(0, 0, 4, 256);
});
// One tile = full road width x 10 m; lane dashes are 4 m long.
const roadTexture = (length: number) => canvasTexture(256, 512, (c) => {
  c.fillStyle = "#454c52";
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)";
    c.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  const px = (x: number) => ((x + ROAD_HALF) / (ROAD_HALF * 2)) * 256;
  c.fillStyle = "#f4f1e6";
  for (const x of [-LANE / 2, LANE / 2]) c.fillRect(px(x) - 2, 0, 4, 205);
  for (const x of [-5.25, 5.25]) c.fillRect(px(x) - 3, 0, 6, 512);
}, [1, length / 10]);
const paverTexture = (width: number, length: number) => canvasTexture(128, 128, (c) => {
  c.fillStyle = "#8f8478";
  c.fillRect(0, 0, 128, 128);
  const colors = ["#c9b9a3", "#bfae97", "#d2c3ad"];
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    c.fillStyle = colors[(x + y * 2) % 3];
    c.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
  }
}, [width, length]);
const windowTexture = () => canvasTexture(128, 256, (c) => {
  c.fillStyle = "#f2efe8";
  c.fillRect(0, 0, 128, 256);
  for (let y = 12; y < 248; y += 30) for (let x = 10; x < 120; x += 28) {
    c.fillStyle = Math.random() < 0.12 ? "#ffe2a0" : "#5d7184";
    c.fillRect(x, y, 18, 20);
  }
}, [2, 3]);
function signTexture(text: string) {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = "#f5f7f2";
    c.beginPath();
    c.arc(128, 128, 112, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#e6524a";
    c.lineWidth = 22;
    c.stroke();
    c.fillStyle = "#0b2334";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "900 96px Arial";
    c.fillText(text, 128, 132);
  });
}
const stopTexture = () => canvasTexture(256, 256, (c) => {
  c.fillStyle = "#c93631";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    c.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124);
  }
  c.fill();
  c.strokeStyle = "#fff";
  c.lineWidth = 8;
  c.stroke();
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "900 74px Arial";
  c.fillText("STOP", 128, 132);
});

const stripeTexture = () => canvasTexture(128, 32, (c) => {
  c.fillStyle = "#1d2328";
  c.fillRect(0, 0, 128, 32);
  c.fillStyle = "#f2c230";
  for (let x = -32; x < 160; x += 32) {
    c.beginPath();
    c.moveTo(x, 32); c.lineTo(x + 16, 32); c.lineTo(x + 32, 0); c.lineTo(x + 16, 0);
    c.fill();
  }
}, [6, 1]);
const archTexture = () => canvasTexture(1024, 160, (c) => {
  c.fillStyle = "#081826"; c.fillRect(0, 0, 1024, 160);
  c.fillStyle = "#c7fa37"; c.fillRect(0, 148, 1024, 12);
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "#ffffff"; c.font = "800 76px system-ui, sans-serif"; c.fillText("ROOYA CENTRAL", 512, 62);
  c.fillStyle = "#c7fa37"; c.font = "700 34px system-ui, sans-serif"; c.fillText("VISION ZERO  ·  ZERO CRASHES  ·  ZERO HARM", 512, 122);
});
const bayTexture = () => canvasTexture(512, 512, (c) => {
  c.fillStyle = "rgba(199, 250, 55, 0.28)"; c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#c7fa37"; c.lineWidth = 18; c.strokeRect(9, 9, 494, 494);
  c.fillStyle = "#f4f7ea"; c.textAlign = "center"; c.font = "800 82px system-ui, sans-serif";
  c.fillText("STOP", 256, 230); c.font = "700 44px system-ui, sans-serif"; c.fillText("ROOYA CENTRAL", 256, 300);
});
const bumpSignTexture = () => canvasTexture(256, 256, (c) => {
  c.translate(128, 128);
  c.rotate(Math.PI / 4);
  c.fillStyle = "#f2c230";
  c.fillRect(-84, -84, 168, 168);
  c.strokeStyle = "#1d2328";
  c.lineWidth = 10;
  c.strokeRect(-76, -76, 152, 152);
  c.rotate(-Math.PI / 4);
  c.fillStyle = "#1d2328";
  c.beginPath();
  c.ellipse(0, 22, 62, 30, 0, Math.PI, 0);
  c.fill();
  c.fillRect(-82, 22, 164, 9);
});

function shadows<T extends THREE.Object3D>(object: T): T {
  object.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return object;
}
function dispose(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    for (const material of [child.material].flat()) material.dispose();
  });
}
/** Low-poly car whose front faces +z. */
function makeCar(color: number) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.35 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(1.7, 0.62, 3.6), paint, 0, 0.6, 0);
  add(new THREE.BoxGeometry(1.5, 0.55, 1.95), new THREE.MeshStandardMaterial({ color: 0x1f3242, roughness: 0.15, metalness: 0.6 }), 0, 1.18, -0.2);
  add(new THREE.BoxGeometry(1.46, 0.08, 1.7), paint, 0, 1.49, -0.25);
  add(new THREE.BoxGeometry(1.74, 0.16, 3.66), new THREE.MeshStandardMaterial({ color: 0x20272c, roughness: 0.8 }), 0, 0.34, 0);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111619, roughness: 0.9 });
  for (const x of [-0.82, 0.82]) for (const z of [-1.15, 1.15]) {
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14), tyre, x, 0.36, z).rotation.z = Math.PI / 2;
  }
  const head = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe9b0, emissiveIntensity: 0.6 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2a1f, emissiveIntensity: 0.9 });
  for (const x of [-0.56, 0.56]) {
    add(new THREE.BoxGeometry(0.4, 0.14, 0.06), head, x, 0.72, 1.81);
    add(new THREE.BoxGeometry(0.4, 0.14, 0.06), tail, x, 0.74, -1.81);
  }
  return shadows(group);
}
function makeDriverAvatar(kind: "male" | "female") {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a6f54, roughness: 0.9 });
  const shirt = new THREE.MeshStandardMaterial({ color: kind === "male" ? 0x176d70 : 0x8b5377, roughness: 0.85 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x263b4b, roughness: 0.95 });
  const hair = new THREE.MeshStandardMaterial({ color: kind === "male" ? 0x20201e : 0x29201d, roughness: 1 });
  const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => { mesh.position.set(x, y, z); root.add(mesh); return mesh; };
  add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.38), shirt), 0, 1.12, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), skin), 0, 1.83, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.285, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), hair), 0, 1.92, -0.015);
  if (kind === "female") add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.2), hair), 0, 1.64, -0.17);
  for (const x of [-0.2, 0.2]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.29), trousers), x, 0.42, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.13, 0.42), new THREE.MeshStandardMaterial({ color: 0x171e22 })), x, 0.08, 0.07);
  }
  for (const x of [-0.48, 0.48]) add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.24), shirt), x, 1.1, 0).rotation.z = x < 0 ? -0.09 : 0.09;
  return shadows(root);
}
function makeSeatedDriver(kind: "male" | "female") {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a6f54, roughness: 0.9 });
  const shirt = new THREE.MeshStandardMaterial({ color: kind === "male" ? 0x176d70 : 0x8b5377, roughness: 0.85 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x263b4b, roughness: 0.95 });
  const hair = new THREE.MeshStandardMaterial({ color: kind === "male" ? 0x20201e : 0x29201d, roughness: 1 });
  const add = (mesh: THREE.Mesh, x: number, y: number, z: number, parent: THREE.Group = root) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.38), shirt), 0, 1.38, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), skin), 0, 1.98, 0);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), hair), 0, 2.06, -0.02);
  if (kind === "female") add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.18), hair), 0, 1.78, -0.16);
  for (const x of [-0.19, 0.19]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.83), trousers), x, 0.86, 0.4);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.56, 0.25), trousers), x, 0.43, 0.76);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.13, 0.39), new THREE.MeshStandardMaterial({ color: 0x171e22 })), x, 0.12, 0.63);
  }
  const arm = (start: THREE.Vector3, end: THREE.Vector3) => {
    const d = new THREE.Vector3().subVectors(end, start);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, d.length(), 8), shirt);
    m.position.copy(start).add(end).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    root.add(m);
  };
  arm(new THREE.Vector3(-0.37, 1.57, 0.04), new THREE.Vector3(-0.64, 1.17, 0.63));
  arm(new THREE.Vector3(0.37, 1.57, 0.04), new THREE.Vector3(-0.16, 1.17, 0.77));
  const vest = new THREE.Group();
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xb4df38, emissive: 0x172708, roughness: 0.7 });
  for (const x of [-0.19, 0.19]) add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.045), vestMat), x, 1.4, 0.22, vest);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.075, 0.05), new THREE.MeshBasicMaterial({ color: 0xf2f4c9 })), 0, 1.4, 0.25, vest);
  vest.visible = false;
  root.add(vest);
  const belt = add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.08, 0.06), new THREE.MeshStandardMaterial({ color: 0x303a3e, roughness: 0.85 })), -0.1, 1.38, 0.31);
  belt.rotation.z = 0.42;
  belt.visible = false;
  return { root, vest, belt };
}

export default function FleetDrive({ onExit }: { onExit: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const resetSceneRef = useRef<() => void>(() => {});
  const resetAvatarRef = useRef<() => void>(() => {});
  const recordRef = useRef<(name: Violation, penalty: number) => void>(() => {});
  const saveRunRef = useRef<(score: number) => void>(() => {});
  const shoutRef = useRef<(name: Violation) => void>(() => {});
  const bubbleRef = useRef<HTMLDivElement>(null);
  const toastRef = useRef<(text: string, delta: number) => void>(() => {});
  const inputRef = useRef(NO_INPUT());
  const walkInputRef = useRef<Record<WalkKey, boolean>>({ forward: false, back: false, left: false, right: false });
  const selectedVehicleRef = useRef(0);
  const atCarRef = useRef(false);
  const phaseRef = useRef<SetupPhase>("avatar");
  const driverKindRef = useRef<"male" | "female">("male");
  const dragActionRef = useRef<DragAction | null>(null);
  const toastId = useRef(0);
  // Scene objects that React state drives (cabin props, avatars).
  const sceneRef = useRef<{ phone: THREE.Group; camera: THREE.Group; drivers: THREE.Group[]; vests: THREE.Group[]; belts: THREE.Mesh[]; lights: THREE.Mesh[]; lens: THREE.Mesh; lensCover: THREE.Mesh } | null>(null);
  const stateRef = useRef({ active: false, completed: false, elapsed: 0, speed: 0, limit: LIMITS[0], zone: 0, x: 0, score: 0, events: emptyEvents(), eventKeys: new Set<string>(), stopPhase: 0, stopCleared: false, drifting: false, crashed: false, overTime: 0, stun: 0, endTimer: 0, onCurb: false, pedalLog: [] as { t: number; dv: number }[], harshAccel: false, harshBrake: false });

  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<SetupPhase>("avatar");
  const [driverKind, setDriverKind] = useState<"male" | "female">("male");
  const [atCar, setAtCar] = useState(false);
  const [active, setActive] = useState(false);
  const [finished, setFinished] = useState(false);
  const [crashed, setCrashed] = useState(false);
  const [outcome, setOutcome] = useState<"arrived" | "overshot" | "timeout" | "crash">("timeout");
  const [travelled, setTravelled] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [limit, setLimit] = useState(LIMITS[0]);
  const [score, setScore] = useState(0);
  const [remaining, setRemaining] = useState(RUN_SECONDS);
  const [events, setEvents] = useState<Record<Violation, number>>(emptyEvents);
  const [checklist, setChecklist] = useState(NO_CHECKS);
  const [phoneMounted, setPhoneMounted] = useState(false);
  const [dragAction, setDragAction] = useState<DragAction | null>(null);
  const [dragPoint, setDragPoint] = useState<Point | null>(null);
  const [anchors, setAnchors] = useState<Record<AnchorName, Point> | null>(null);
  const [phoneUsed, setPhoneUsed] = useState(false);
  const [smokeUsed, setSmokeUsed] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [impact, setImpact] = useState(0);
  const teams = useTeams(), runs = useRuns();
  const [driverName, setDriverName] = useState("");
  const [teamId, setTeamId] = useState("");
  const [lastRunId, setLastRunId] = useState(0);

  const setJourneyPhase = (next: SetupPhase) => {
    phaseRef.current = next;
    setPhase(next);
    walkInputRef.current = { forward: false, back: false, left: false, right: false };
  };

  useEffect(() => {
    const parts = sceneRef.current;
    if (!parts) return;
    parts.phone.position.set(...(phoneMounted ? ([0.85, 1.6, 0.95] as [number, number, number]) : CABIN_ANCHORS.phone));
    parts.camera.position.set(...(checklist.cameraPosition ? CABIN_ANCHORS.cameraMount : CABIN_ANCHORS.camera));
    parts.drivers.forEach((model, i) => { model.visible = i === (driverKind === "male" ? 0 : 1); });
    parts.vests.forEach((vest) => { vest.visible = checklist.uniform; });
    parts.belts.forEach((belt, i) => { belt.visible = i < 2 ? checklist.driver : checklist.passenger; });
    parts.lights.forEach((light) => {
      const mat = light.material as THREE.MeshStandardMaterial;
      mat.color.set(checklist.lights ? 0xdfff86 : 0x48525a);
      mat.emissive.set(checklist.lights ? 0xb3e64b : 0x000000);
    });
    parts.lensCover.visible = !checklist.camera;
    const lens = parts.lens.material as THREE.MeshStandardMaterial;
    lens.color.set(checklist.camera ? 0x64d0d3 : 0x725d50);
    lens.emissive.set(checklist.camera ? 0x24696b : 0x000000);
  }, [phoneMounted, ready, driverKind, checklist]);

  const showToast = useCallback((text: string, delta: number) => {
    toastId.current += 1;
    setToast({ id: toastId.current, text, delta });
  }, []);
  const recordEvent = useCallback((name: Violation, penalty: number) => {
    const s = stateRef.current;
    s.events[name] += 1;
    s.score -= penalty;
    s.eventKeys.add(name);
    setEvents({ ...s.events });
    setScore(Math.round(s.score));
    showToast(name, -penalty);
    if (name === "Collision") setImpact((n) => n + 1);
    if (s.active && s.elapsed > 0) shoutRef.current(name); // pre-drive check misses are not shouted
  }, [showToast]);
  useEffect(() => {
    recordRef.current = recordEvent;
    saveRunRef.current = (finalScore) => {
      const id = Date.now();
      setLastRunId(id);
      setScore(finalScore); // the HUD score lags behind and misses the arrival bonus
      addRun({ id, name: driverName.trim(), score: finalScore, teamId });
    };
    toastRef.current = showToast;
  }, [recordEvent, showToast, driverName, teamId]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    const textures: THREE.Texture[] = [];
    const tex = <T extends THREE.Texture>(t: T) => { textures.push(t); return t; };
    scene.background = tex(skyTexture());
    scene.fog = new THREE.Fog(0xeadcc4, 70, 190);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 260);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5f6b4a, 1.5));
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.7);
    sun.position.set(-18, 32, 14);
    sun.target.position.set(0, 0, -12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 34, bottom: -34, near: 1, far: 120 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);

    // Static ground; the road and pavement textures scroll to show motion.
    const plane = (w: number, l: number, material: THREE.Material, x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l, Math.ceil(w / 20), 160), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, 20 - l / 2);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    const roadTex = tex(roadTexture(400));
    const paverTex = tex(paverTexture(3.4, 400));
    plane(160, 400, new THREE.MeshStandardMaterial({ color: 0x7fa35c, roughness: 1 }), 0, -0.06);
    plane(ROAD_HALF * 2, 400, new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 }), 0, 0);
    const paverMat = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.95 });
    for (const side of [-1, 1]) plane(3.4, 400, paverMat, side * 7.65, 0.2);

    // Recycled roadside objects: everything moves toward the camera and wraps after SPAN metres.
    const roadside: THREE.Object3D[] = [];
    const place = (object: THREE.Object3D, x: number, z: number) => { object.position.set(x, object.position.y, z); scene.add(object); roadside.push(object); };
    const curbGeo = new THREE.BoxGeometry(0.36, 0.26, 2);
    const curbMats = [new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0x1d2328, roughness: 0.7 })];
    for (const side of [-1, 1]) for (let i = 0; i < SPAN / 2; i++) {
      const curb = new THREE.Mesh(curbGeo, curbMats[i % 2]);
      curb.position.y = 0.13;
      curb.receiveShadow = true;
      place(curb, side * 5.78, -i * 2);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 1.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 1 });
    const leafGeo = new THREE.IcosahedronGeometry(1.35, 0);
    const leafMats = [0x4f8a3a, 0x5f9b42, 0x3f7a35].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true }));
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.1;
      const leaves = new THREE.Mesh(leafGeo, leafMats[i % 3]);
      leaves.position.y = 2.9;
      leaves.scale.setScalar(0.85 + Math.random() * 0.4);
      tree.add(trunk, leaves);
      place(shadows(tree), side * 8.7, -i * 20 - 4);
    }
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x55636a, roughness: 0.7, metalness: 0.3 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0x3a3216 });
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.4, 6), poleMat);
      pole.position.y = 3.2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), poleMat);
      arm.position.set(-side * 0.65, 6.3, 0);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.32), lampMat);
      lamp.position.set(-side * 1.3, 6.22, 0);
      post.add(pole, arm, lamp);
      place(shadows(post), side * 6.35, -i * 20 - 14);
    }
    const windowTex = tex(windowTexture());
    const wallMats = [0xe8c9a0, 0xc9d6df, 0xf0e2c8, 0xd9a58a, 0xb8c8b0].map((color) => new THREE.MeshStandardMaterial({ color, map: windowTex, roughness: 0.85 }));
    for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
      const w = 9 + Math.random() * 4, h = 8 + Math.random() * 20, d = 8 + Math.random() * 5;
      const building = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), wallMats[(i + (side > 0 ? 2 : 0)) % wallMats.length]);
      building.position.y = h / 2;
      shadows(building);
      place(building, side * (10.2 + d / 2 + Math.random() * 1.5), -i * (SPAN / 14) - 6);
    }
    // Bystanders on the pavement; one of them shouts when the player breaks a rule.
    const shirtColors = [0x176d70, 0x8b5377, 0xc2562f, 0x3d5a99, 0xd4a72c, 0x5b7f3a];
    const pedestrians: THREE.Object3D[] = [];
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const person = makeDriverAvatar((i + (side > 0 ? 1 : 0)) % 2 ? "female" : "male");
      ((person.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(shirtColors[(i * 2 + (side > 0 ? 1 : 0)) % shirtColors.length]);
      person.rotation.y = -side * Math.PI * 0.35; // face the road, turned a little toward the player
      place(person, side * (7 + Math.random() * 0.8), -i * 25 - 9 - (side > 0 ? 12 : 0));
      person.userData = { homeX: person.position.x, homeRot: person.rotation.y };
      pedestrians.push(person);
    }
    const roadsideStart = roadside.map((object) => object.position.z);

    // Route signage.
    const signPole = (height: number) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height, 8), new THREE.MeshStandardMaterial({ color: 0xdfe3e0, metalness: 0.4 }));
      pole.position.y = height / 2;
      return pole;
    };
    const limitSigns = LIMITS.map((value, i) => {
      const g = new THREE.Group();
      const board = new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), new THREE.MeshBasicMaterial({ map: tex(signTexture(String(value))), side: THREE.DoubleSide }));
      board.position.y = 3.1;
      g.add(signPole(3.1), board);
      g.position.set(6.4, 0, -LIMITS_AT[i]);
      scene.add(shadows(g));
      return g;
    });
    const stopGroup = new THREE.Group();
    const stopBoard = new THREE.Mesh(new THREE.CircleGeometry(0.8, 8), new THREE.MeshBasicMaterial({ map: tex(stopTexture()), side: THREE.DoubleSide }));
    stopBoard.position.set(6.4, 2.8, 0);
    const stopPole = signPole(2.8);
    stopPole.position.x = 6.4;
    const stopLine = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 - 0.4, 0.02, 0.5), new THREE.MeshBasicMaterial({ color: 0xf4f1e6 }));
    stopLine.position.y = 0.012;
    stopGroup.add(stopPole, stopBoard, stopLine);
    stopGroup.visible = false;
    scene.add(stopGroup);

    // Garage showcase and avatars.
    const driverModels = [makeDriverAvatar("male"), makeDriverAvatar("female")];
    driverModels.forEach((model) => { model.position.set(0, 0, 8); scene.add(model); });
    resetAvatarRef.current = () => driverModels.forEach((model) => model.position.set(0, 0, 8));
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xc7fa37, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const reflections = pmrem.fromScene(room, 0.04); // only the Rooya cars reflect it
    room.dispose();
    pmrem.dispose();
    const badge = tex(canvasTexture(256, 64, (c) => {
      c.fillStyle = "#0c1216";
      c.fillRect(0, 0, 256, 64);
      c.fillStyle = "#ffffff";
      c.font = "800 46px system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.letterSpacing = "10px";
      c.fillText("ROOYA", 133, 34);
    }));
    const glow = tex(canvasTexture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 20, 64, 64, 64);
      g.addColorStop(0, "rgba(199,250,55,1)");
      g.addColorStop(1, "rgba(199,250,55,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }));
    const showcaseCars = FLEET.map(({ kind, color }, i) => {
      const car = makeRooyaVehicle(kind, color, reflections.texture, badge, glow);
      const spot = parkedAt(i);
      car.position.set(spot.x, 0, spot.z);
      car.rotation.y = spot.x > 0 ? -0.45 : 0.45;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.5, 48), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(spot.x, 0.03, spot.z);
      scene.add(car, ring);
      return { car, ring };
    });
    const playerCars = FLEET.map(({ kind, color }) => {
      const car = makeRooyaVehicle(kind, color, reflections.texture, badge, glow);
      car.rotation.y = Math.PI;
      car.visible = false;
      scene.add(car);
      return car;
    });

    // Cabin used for the pre-drive checks.
    const setupCabin = new THREE.Group();
    setupCabin.visible = false;
    scene.add(setupCabin);
    // Seen from outside through the windshield: hood, glass, pillars, roof, seats and dash.
    const cabinPaint = new THREE.MeshStandardMaterial({ color: FLEET[0].color, roughness: 0.35, metalness: 0.35 });
    const interior = new THREE.MeshStandardMaterial({ color: 0x24323c, roughness: 0.85 });
    const fabric = new THREE.MeshStandardMaterial({ color: 0x46535c, roughness: 0.95 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x55656e, roughness: 0.6, metalness: 0.2 });
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, tilt = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = tilt;
      setupCabin.add(mesh);
      return mesh;
    };
    box(3.3, 0.12, 3.6, interior, 0, 0.36, -0.4); // floor
    for (const side of [-1, 1]) {
      box(0.14, 1.0, 3.4, cabinPaint, side * 1.7, 0.85, -0.35); // doors
      box(0.12, 0.08, 3.2, trim, side * 1.62, 1.38, -0.35); // window sill
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 18), new THREE.MeshStandardMaterial({ color: 0x111619, roughness: 0.9 }));
      wheel.rotation.z = Math.PI / 2;
      for (const z of [1.55, -1.95]) { const w = wheel.clone(); w.position.set(side * 1.72, 0.46, z); setupCabin.add(w); }
      box(0.12, 1.5, 0.12, cabinPaint, side * 1.58, 1.98, 0.76, -0.57); // A-pillars
    }
    box(3.3, 0.22, 1.5, cabinPaint, 0, 1.02, 1.95, 0.12); // hood
    box(3.4, 0.9, 0.6, cabinPaint, 0, 0.82, -2.35); // boot
    box(3.2, 1.1, 0.18, interior, 0, 0.95, -2.0); // rear bench
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xa8dcef, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.48), glassMat);
    glass.position.set(0, 1.98, 0.76);
    glass.rotation.x = -0.57;
    setupCabin.add(glass);
    for (const side of [-1, 1]) box(0.14, 0.1, 2.25, cabinPaint, side * 1.56, 2.62, -0.78); // roof rails
    box(3.25, 0.1, 0.14, cabinPaint, 0, 2.62, -1.86);
    const sunroof = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2), new THREE.MeshStandardMaterial({ color: 0x2a4656, transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    sunroof.rotation.x = -Math.PI / 2;
    sunroof.position.set(0, 2.64, -0.78);
    setupCabin.add(sunroof); // glass roof so the cabin stays readable from above
    box(0.5, 0.14, 0.05, interior, 0, 2.42, 0.42); // rear-view mirror
    box(3.3, 0.5, 0.7, interior, 0, 1.08, 0.82); // dashboard
    box(3.2, 0.08, 0.62, new THREE.MeshStandardMaterial({ color: 0x1b262e, roughness: 0.7 }), 0, 1.36, 0.8);
    const setupDrivers = [makeSeatedDriver("male"), makeSeatedDriver("female")];
    const passenger = makeSeatedDriver("male");
    setupDrivers.forEach((item) => { item.root.position.set(0.38, 0, -0.8); setupCabin.add(item.root); });
    passenger.root.position.set(-0.88, 0, -0.8);
    passenger.root.scale.setScalar(0.88);
    setupCabin.add(passenger.root);
    for (const x of [-0.88, 0.38]) {
      box(0.86, 0.22, 0.85, fabric, x, 0.58, -0.85); // seat base
      box(0.82, 1.15, 0.22, fabric, x, 1.1, -1.4, -0.12); // seat back
      box(0.5, 0.3, 0.16, fabric, x, 2.28, -1.5); // headrest
    }
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14191d, roughness: 0.6 });
    const steering = new THREE.Group();
    steering.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 36), wheelMat));
    steering.add(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.04), wheelMat));
    steering.position.set(0.38, 1.42, 0.05);
    steering.rotation.x = -0.4;
    setupCabin.add(steering);
    const lights = [-0.35, -0.12].map((x) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0x48525a, roughness: 0.5 }));
      m.position.set(x, 1.43, 1.0);
      setupCabin.add(m);
      return m;
    });
    const cameraRig = new THREE.Group();
    cameraRig.position.set(...CABIN_ANCHORS.camera);
    cameraRig.add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.28), trim));
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), new THREE.MeshStandardMaterial({ color: 0x725d50, roughness: 0.35, metalness: 0.2 }));
    lens.position.z = 0.16;
    const lensCover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.05), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 1 }));
    lensCover.position.z = 0.2;
    lensCover.rotation.z = 0.15;
    cameraRig.add(lens, lensCover);
    setupCabin.add(cameraRig);
    const phoneProp = new THREE.Group();
    const propScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.44), new THREE.MeshBasicMaterial({ color: 0x62babe }));
    propScreen.position.z = 0.028;
    phoneProp.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.05), new THREE.MeshStandardMaterial({ color: 0x12191d, roughness: 0.4 })), propScreen);
    phoneProp.position.set(...CABIN_ANCHORS.phone);
    phoneProp.rotation.x = -0.14;
    setupCabin.add(phoneProp);
    box(0.4, 0.08, 0.2, new THREE.MeshStandardMaterial({ color: 0xc7fa37, roughness: 0.45 }), 0.85, 1.42, 0.95); // phone holder
    sceneRef.current = {
      phone: phoneProp, camera: cameraRig, lens, lensCover, lights,
      drivers: setupDrivers.map((item) => item.root),
      vests: setupDrivers.map((item) => item.vest),
      belts: [...setupDrivers.map((item) => item.belt), passenger.belt],
    };

    // The world is built along a straight road, then every vertex is moved onto the route, seen from the car.
    const routeTex = tex(new THREE.DataTexture(POSES, POSES.length / 4, 1, THREE.RGBAFormat, THREE.FloatType));
    routeTex.needsUpdate = true;
    const bend = { uRoute: { value: routeTex }, uDist: { value: 0 }, uCar: { value: new THREE.Vector3() } };
    const setBend = (d: number) => { const p = poseAt(d); bend.uDist.value = d; bend.uCar.value.set(p.x, p.y, p.heading); };
    setBend(0);
    /** Same mapping as the shader, for the camera and speech bubble. */
    const onRoute = (v: THREE.Vector3) => {
      const p = poseAt(bend.uDist.value - v.z), car = bend.uCar.value;
      const dx = p.x + v.x * Math.cos(p.heading) - car.x, dy = p.y - v.x * Math.sin(p.heading) - car.y;
      return v.set(dx * Math.cos(car.z) - dy * Math.sin(car.z), v.y, -(dx * Math.sin(car.z) + dy * Math.cos(car.z)));
    };
    const patched = new WeakSet<THREE.Material>();
    const bendObject = <T extends THREE.Object3D>(object: T): T => { object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.frustumCulled = false; // three culls by the straight position, not the bent one
      for (const material of [child.material].flat() as THREE.Material[]) {
        if (patched.has(material)) continue;
        patched.add(material);
        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, bend);
          shader.vertexShader = "uniform highp sampler2D uRoute;\nuniform float uDist;\nuniform vec3 uCar;\n" + shader.vertexShader.replace("#include <project_vertex>", `
            vec4 bendPos = modelMatrix * vec4(transformed, 1.0);
            float bendAt = clamp(uDist - bendPos.z - float(${POSE_START}), 0.0, float(${POSES.length / 4 - 2}));
            int bendI = int(bendAt);
            vec3 pose = mix(texelFetch(uRoute, ivec2(bendI, 0), 0).xyz, texelFetch(uRoute, ivec2(bendI + 1, 0), 0).xyz, fract(bendAt));
            vec2 away = pose.xy + bendPos.x * vec2(cos(pose.z), -sin(pose.z)) - uCar.xy;
            bendPos.x = away.x * cos(uCar.z) - away.y * sin(uCar.z);
            bendPos.z = -(away.x * sin(uCar.z) + away.y * cos(uCar.z));
            vec4 mvPosition = viewMatrix * bendPos;
            gl_Position = projectionMatrix * mvPosition;`);
        };
      }
    }); return object; };
    bendObject(scene);

    // Crash effect: a fireball flash plus tumbling debris.
    const debrisGeo = new THREE.IcosahedronGeometry(0.22, 0);
    const debris = Array.from({ length: 40 }, (_, i) => {
      const mesh = new THREE.Mesh(debrisGeo, new THREE.MeshBasicMaterial({ color: [0xffd34d, 0xff8a1f, 0xff4a1c, 0x3a3f44][i % 4], transparent: true }));
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vel: new THREE.Vector3(), life: 0 };
    });
    const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: 0, depthWrite: false }));
    fireball.visible = false;
    scene.add(fireball);
    let fireLife = 0, firePower = 0, shake = 0;
    let shouter: THREE.Object3D | null = null, shoutLife = 0;
    const blast = (x: number, z: number, power: number) => {
      debris.slice(0, Math.round(12 + 28 * power)).forEach((d) => {
        d.mesh.position.set(x + (Math.random() - 0.5), 0.9, z + (Math.random() - 0.5));
        d.vel.set((Math.random() - 0.5) * 12 * power, 3 + Math.random() * 9 * power, (Math.random() - 0.3) * 10 * power);
        d.mesh.scale.setScalar(0.6 + Math.random() * 1.2 * power);
        d.life = 1;
        d.mesh.visible = true;
      });
      fireball.position.set(x, 1, z);
      fireLife = 1;
      firePower = power;
      shake = 0.25 + 0.6 * power;
    };

    // Speed breakers with a warning sign 25 m before each.
    const stripeTex = tex(stripeTexture());
    const bumpSignTex = tex(bumpSignTexture());
    const bumps = BUMPS_AT.map((at) => {
      const group = new THREE.Group();
      const hump = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 - 0.3, 0.14, 1, 12, 1, 1), new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.8 }));
      hump.position.y = 0.07;
      const sign = new THREE.Group();
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: bumpSignTex, transparent: true, side: THREE.DoubleSide }));
      board.position.y = 2.6;
      sign.add(signPole(2.6), board);
      sign.position.set(6.4, 0, 25);
      group.add(hump, sign);
      group.visible = false;
      scene.add(bendObject(shadows(group)));
      return { at, group, prevZ: -999 };
    });
    const uTurnTex = tex(canvasTexture(128, 128, (c) => {
      c.fillStyle = "#1d5fd0";
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = c.fillStyle = "#ffffff";
      c.lineWidth = 13;
      c.beginPath();
      c.moveTo(42, 108);
      c.lineTo(42, 54);
      c.arc(64, 54, 22, Math.PI, 0);
      c.lineTo(86, 80);
      c.stroke();
      c.beginPath();
      c.moveTo(64, 76);
      c.lineTo(108, 76);
      c.lineTo(86, 106);
      c.fill();
    }));
    const uTurnSigns = U_TURNS_AT.map((at) => {
      const sign = new THREE.Group();
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: uTurnTex, side: THREE.DoubleSide }));
      board.position.y = 3;
      sign.add(signPole(3), board);
      sign.position.x = 6.4;
      scene.add(bendObject(shadows(sign)));
      return { at: at - 15, group: sign };
    });
    // Destination: Rooya Central arch with a Vision Zero banner and a stop bay on the road.
    const destination = new THREE.Group();
    {
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0d2a3a, roughness: 0.5 });
      const lime = new THREE.MeshStandardMaterial({ color: 0xc7fa37, emissive: 0x5b7a10, emissiveIntensity: 0.6 });
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.4, 0.7), pillarMat);
        pillar.position.set(side * 6.6, 3.7, -7);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.74, 4.5, 0.2), lime);
        stripe.position.set(side * 6.6, 3.2, -6.7);
        destination.add(pillar, stripe);
      }
      const banner = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 0.5), [pillarMat, pillarMat, pillarMat, pillarMat, new THREE.MeshBasicMaterial({ map: tex(archTexture()) }), pillarMat]);
      banner.position.set(0, 7.6, -7);
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2 - 0.6, 12), new THREE.MeshBasicMaterial({ map: tex(bayTexture()), transparent: true, depthWrite: false }));
      bay.rotation.x = -Math.PI / 2;
      bay.position.y = 0.02;
      destination.add(banner, bay);
    }
    destination.visible = false;
    scene.add(bendObject(shadows(destination)));

    // Traffic signals: a gantry over the road with a stop line.
    const lamp = (color: number) => new THREE.MeshStandardMaterial({ color: 0x222a30, emissive: color, emissiveIntensity: 0 });
    const signals = SIGNALS_AT.map((at) => {
      const group = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: 0x3b4650, metalness: 0.5, roughness: 0.5 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6, 10), metal);
      pole.position.set(6.4, 3, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.16), metal);
      arm.position.set(3.7, 5.8, 0);
      const mats = [lamp(0xff2a1f), lamp(0xffb21f), lamp(0x2bff6a)];
      const head = new THREE.Group();
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.4), new THREE.MeshStandardMaterial({ color: 0x14191d, roughness: 0.6 }));
      head.add(housing);
      mats.forEach((mat, i) => {
        const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), mat);
        bulb.position.set(0, 0.45 - i * 0.45, 0.21);
        head.add(bulb);
      });
      head.position.set(1.6, 5.1, 0);
      const line = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 - 0.4, 0.02, 0.5), new THREE.MeshBasicMaterial({ color: 0xf4f1e6 }));
      line.position.y = 0.012;
      group.add(pole, arm, head, line);
      group.visible = false;
      scene.add(bendObject(shadows(group)));
      return { at, group, mats, light: "green" as "green" | "yellow" | "red", timer: 0, cycled: false, resolved: false, waited: false };
    });
    const setLight = (signal: (typeof signals)[number], light: "green" | "yellow" | "red") => {
      signal.light = light;
      signal.timer = 0;
      signal.mats.forEach((mat, i) => { mat.emissiveIntensity = ["red", "yellow", "green"][i] === light ? 2.2 : 0; });
    };
    signals.forEach((signal) => setLight(signal, "green"));
    let bounce = 0, bounceAmp = 0;

    const traffic: Traffic[] = [];
    let lastSpawn = 0, dist = 0, curve = 0;
    const spawnCar = (z: number) => {
      const lane = [-LANE, 0, LANE][Math.floor(Math.random() * 3)];
      if (traffic.some((car) => Math.abs(car.mesh.position.x - lane) < 1 && Math.abs(car.mesh.position.z - z) < 22)) return;
      const mesh = makeCar([0xe9e6d9, 0xd1964e, 0x62a8a7, 0x9b6d61, 0x2f4858, 0xc4473d][Math.floor(Math.random() * 6)]);
      mesh.rotation.y = Math.PI;
      mesh.position.set(lane, 0, z);
      bendObject(mesh);
      scene.add(mesh);
      traffic.push({ mesh, speed: 22 + Math.random() * 16, alerted: false, tailTime: 0, tailgated: false, hit: false, passed: false });
    };
    resetSceneRef.current = () => {
      lastSpawn = 0;
      dist = 0;
      curve = 0;
      setBend(0);
      bounce = 0;
      bumps.forEach((bump) => { bump.prevZ = -999; });
      signals.forEach((signal) => { setLight(signal, "green"); signal.cycled = signal.resolved = signal.waited = false; });
      roadTex.offset.y = 0;
      paverTex.offset.y = 0;
      roadside.forEach((object, i) => { object.position.z = roadsideStart[i]; });
      limitSigns.forEach((sign, i) => { sign.visible = true; sign.position.z = -LIMITS_AT[i]; });
      stopGroup.visible = false;
      traffic.forEach((car) => { scene.remove(car.mesh); dispose(car.mesh); });
      traffic.length = 0;
      spawnCar(-55);
      spawnCar(-105);
    };

    const lookTarget = new THREE.Vector3();
    let anchorsDirty = true;
    const resize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      anchorsDirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    setReady(true);

    let previous = performance.now(), lastUi = 0, raf = 0, wasCheck = false;
    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const s = stateRef.current, inp = inputRef.current;
      const currentPhase = phaseRef.current;
      const setupVisible = currentPhase === "avatar" || currentPhase === "garage";
      const cabinCheck = currentPhase === "checks" && !s.active && !s.completed;
      const driving = s.active || s.completed;
      const kind = driverKindRef.current === "male" ? 0 : 1;
      showcaseCars.forEach(({ car, ring }, i) => {
        car.visible = setupVisible;
        ring.visible = setupVisible && currentPhase === "garage" && atCarRef.current && i === selectedVehicleRef.current;
      });
      driverModels.forEach((model, i) => { model.visible = setupVisible && i === kind; });
      playerCars.forEach((car, i) => { car.visible = driving && i === selectedVehicleRef.current; });
      setupCabin.visible = cabinCheck;
      const player = playerCars[selectedVehicleRef.current];

      if (setupVisible) {
        const avatar = driverModels[kind];
        if (currentPhase === "garage") {
          const walk = walkInputRef.current;
          const dx = (walk.right ? 1 : 0) - (walk.left ? 1 : 0), dz = (walk.back ? 1 : 0) - (walk.forward ? 1 : 0);
          avatar.position.x = THREE.MathUtils.clamp(avatar.position.x + dx * dt * 4, -6.4, 6.4);
          avatar.position.z = THREE.MathUtils.clamp(avatar.position.z + dz * dt * 4, -15, 8.5);
          if (dx || dz) avatar.rotation.y = Math.atan2(dx, dz);
          // No picker: whichever vehicle the driver walks up to becomes theirs.
          const distances = FLEET.map((_, i) => Math.hypot(avatar.position.x - parkedAt(i).x, avatar.position.z - parkedAt(i).z));
          const nearest = distances.indexOf(Math.min(...distances));
          const near = distances[nearest] < 2.7;
          if (distances[nearest] < 2) { // walk around it, not through it
            const spot = parkedAt(nearest), push = 2 / Math.max(distances[nearest], 0.01);
            avatar.position.x = spot.x + (avatar.position.x - spot.x) * push;
            avatar.position.z = spot.z + (avatar.position.z - spot.z) * push;
          }
          for (const model of driverModels) model.position.copy(avatar.position);
          if (near) selectedVehicleRef.current = nearest;
          if (atCarRef.current !== near) { atCarRef.current = near; setAtCar(near); }
          camera.position.set(avatar.position.x * 0.4, 5, avatar.position.z + 9);
          camera.lookAt(avatar.position.x * 0.4, 0.8, avatar.position.z - 5);
        } else {
          atCarRef.current = false;
          avatar.rotation.y = 0;
          camera.position.set(1.6, 2.6, 13.5);
          camera.lookAt(0.4, 1.6, 4);
        }
      } else if (cabinCheck) {
        cabinPaint.color.setHex(FLEET[selectedVehicleRef.current].color);
        const shift = camera.aspect > 1.3 ? -1.15 : 0; // keep the car clear of the checklist panel
        camera.position.set(shift, 3.5, 4.6);
        camera.lookAt(shift, 1.2, -0.7);
        if (!wasCheck) anchorsDirty = true;
        if (anchorsDirty) {
          anchorsDirty = false;
          camera.updateMatrixWorld();
          const w = host.clientWidth, h = host.clientHeight;
          const next = {} as Record<AnchorName, Point>;
          for (const [name, pos] of Object.entries(CABIN_ANCHORS) as [AnchorName, [number, number, number]][]) {
            const v = new THREE.Vector3(...pos).project(camera);
            next[name] = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
          }
          setAnchors(next);
        }
      } else if (driving) {
        camera.position.set(THREE.MathUtils.damp(camera.position.x, s.x * 0.8, 4, dt), 3.3, 7.8);
        camera.lookAt(onRoute(lookTarget.set(s.x * 0.9, 1.3, -14)));
        if (shake > 0) {
          shake = Math.max(0, shake - dt);
          camera.position.x += (Math.random() - 0.5) * shake;
          camera.position.y += (Math.random() - 0.5) * shake;
        }
        const fov = 60 + s.speed * 0.09;
        if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
      }
      wasCheck = cabinCheck;

      if (s.active) {
        s.elapsed += dt;
        s.stun = Math.max(0, s.stun - dt); // no control for a moment after a crash
        const control = s.stun === 0;
        // Rates in km/h per second: gas 10 and brake 8 stay under the harsh thresholds; Shift (22) and Space (32) cross them.
        const floored = inp.accel && inp.boost && control;
        const accel = inp.accel && control ? (floored ? 22 : 10) : 0, brake = inp.brake ? 8 : 0, emergency = inp.emergency ? 32 : 0;
        const coast = !inp.accel && !inp.brake && !inp.emergency ? 2.8 : 0;
        const before = s.speed;
        s.speed = THREE.MathUtils.clamp(s.speed + (accel - brake - emergency - coast) * dt, 0, 120);
        // Only the driver's own pedal input counts; crash and bump slow-downs are applied later and ignored here.
        s.pedalLog.push({ t: s.elapsed, dv: s.speed - before });
        while (s.pedalLog[0].t <= s.elapsed - 1) s.pedalLog.shift();
        const change = s.pedalLog.reduce((sum, e) => sum + e.dv, 0);
        if (change >= HARSH_ACCEL_KPH && !s.harshAccel) recordRef.current("Harsh Acceleration", 70);
        if (change <= -HARSH_BRAKE_KPH && !s.harshBrake) recordRef.current("Harsh Braking", 80);
        // Log once per episode; re-arm after the 1 s change falls back below half the threshold.
        s.harshAccel = change >= HARSH_ACCEL_KPH * 0.5 && (s.harshAccel || change >= HARSH_ACCEL_KPH);
        s.harshBrake = change <= -HARSH_BRAKE_KPH * 0.5 && (s.harshBrake || change <= -HARSH_BRAKE_KPH);
        const steer = control ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
        curve = THREE.MathUtils.damp(curve, curveAt(dist), 2, dt);
        const drift = curve * 1.1 * (s.speed / 3.6) ** 2; // corners push the car to the outside
        s.x = THREE.MathUtils.clamp(s.x + (steer * 5.2 * Math.min(1, 0.2 + s.speed / 30) - drift) * dt, -4.75, 4.75);
        if (Math.abs(s.x) >= 4.75 && s.speed > 25 && !s.onCurb) {
          s.onCurb = true;
          blast(Math.sign(s.x) * 5.5, -1.6, 0.35);
          s.speed *= 0.3;
          s.stun = 0.6;
          recordRef.current("Collision", 80);
        }
        if (Math.abs(s.x) < 4.3) s.onCurb = false;
        player.position.set(s.x, 0, 0);
        for (const wheel of player.userData.wheels) wheel.rotation.x += (s.speed / 3.6 / 0.34) * dt;
        player.rotation.y = THREE.MathUtils.damp(player.rotation.y, Math.PI - steer * 0.1 * Math.min(1, s.speed / 20), 8, dt);

        const step = (s.speed / 3.6) * dt;
        dist += step;
        setBend(dist);
        for (const bump of bumps) {
          const z = dist - bump.at;
          if (bump.prevZ < 0 && z >= 0) { // front wheels hit the breaker
            bounce = 1;
            bounceAmp = Math.min(0.55, 0.08 + s.speed / 110);
            shake = Math.max(shake, bounceAmp * 0.8);
            if (s.speed > 20) { recordRef.current("Speed Breaker Taken Fast", 40); s.speed *= 0.75; }
          }
          bump.prevZ = z;
        }
        for (const signal of signals) {
          const gap = signal.at - dist - 1.8; // metres from the front bumper to the stop line
          signal.timer += dt;
          if (!signal.cycled && gap < 70 && gap > 0) { signal.cycled = true; setLight(signal, "yellow"); }
          else if (signal.light === "yellow" && signal.timer > 2.4) setLight(signal, "red");
          else if (signal.light === "red" && signal.timer > 6) setLight(signal, "green");
          if (signal.light === "red" && !signal.waited && gap > -0.5 && gap < 14 && s.speed < 2) {
            signal.waited = true;
            s.score += 40;
            toastRef.current("Waited at the red light", 40);
          }
          if (!signal.resolved && gap < -0.5) {
            signal.resolved = true;
            if (signal.light === "red") recordRef.current("Red Light Violation", 90);
          }
        }
        for (const d of debris) d.mesh.position.z += step;
        fireball.position.z += step;
        roadTex.offset.y += step / 10;
        paverTex.offset.y += step;
        for (const object of roadside) {
          object.position.z += step;
          if (object.position.z > 25) object.position.z -= SPAN;
        }
        limitSigns.forEach((sign, i) => {
          if (!sign.visible) return;
          sign.position.z += step;
          if (sign.position.z > -2 && s.zone === i) { s.zone = i + 1; s.limit = LIMITS[i]; }
          if (sign.position.z > 25) sign.visible = false;
        });

        if (dist > STOP_SIGN_AT - 121 && s.stopPhase === 0) {
          s.stopPhase = 1;
          stopGroup.visible = true;
          stopGroup.position.z = -120;
        }
        if (s.stopPhase === 1) {
          stopGroup.position.z += step;
          const gap = -stopGroup.position.z - 1.8; // metres from the front bumper to the stop line
          if (!s.stopCleared && gap < 14 && gap > -0.5 && s.speed < 2) {
            s.stopCleared = true;
            s.score += 55;
            toastRef.current("Full stop", 55);
          }
          if (!s.stopCleared && gap < -0.5) { s.stopCleared = true; recordRef.current("Stop Sign Violation", 80); }
          if (stopGroup.position.z > 25) { stopGroup.visible = false; s.stopPhase = 2; }
        }

        if (s.elapsed - lastSpawn > 2.6 && traffic.length < 7 && dist < ROUTE_END - 200) { lastSpawn = s.elapsed; spawnCar(-170); }
        traffic.sort((a, b) => a.mesh.position.z - b.mesh.position.z); // furthest ahead first
        const effective = new Map<Traffic, number>();
        for (const car of traffic) {
          let v = car.speed;
          for (const signal of signals) {
            const line = dist - signal.at;
            if (signal.light !== "green" && car.mesh.position.z > line + 2 && car.mesh.position.z - line < 18) v = 0;
          }
          for (const [other, ov] of effective) {
            const gapAhead = car.mesh.position.z - other.mesh.position.z;
            if (Math.abs(other.mesh.position.x - car.mesh.position.x) < 1 && gapAhead > 0 && gapAhead < 8) v = Math.min(v, ov);
          }
          effective.set(car, v);
        }
        for (let i = traffic.length - 1; i >= 0; i--) {
          const car = traffic[i];
          const before = car.mesh.position.z;
          car.mesh.position.z += ((s.speed - (effective.get(car) ?? car.speed)) / 3.6) * dt;
          const z = car.mesh.position.z, dx = Math.abs(car.mesh.position.x - s.x);
          const closing = (s.speed - (effective.get(car) ?? car.speed)) / 3.6;
          const gap = -z - 3.6; // bumper-to-bumper distance when the car is ahead
          if (!car.hit && dx < 1.75 && Math.abs(z) < 3.6) {
            car.hit = true;
            const impact = s.speed;
            blast((car.mesh.position.x + s.x) / 2, Math.max(z, -3) / 2 - 1.2, Math.min(1, 0.35 + impact / 90));
            recordRef.current("Collision", 150);
            if (impact > 72) recordRef.current("Rollover Detection", 180);
            s.speed = 0;
            s.stun = 1.2;
            car.mesh.position.z -= 3;
            car.mesh.rotation.y += (Math.random() - 0.5) * 0.8;
            if (impact > 85 && !s.endTimer) { s.crashed = true; s.endTimer = 1.6; } // let the blast play before the report
          } else if (z < 0 && dx < 1.9 && gap > 0) {
            if (!car.alerted && closing > 0 && gap / closing < 1.6) { car.alerted = true; recordRef.current("Forward Collision Alert", 20); }
            car.tailTime = gap < (s.speed / 3.6) * 1.0 && s.speed > 25 ? car.tailTime + dt : 0;
            if (!car.tailgated && car.tailTime > 1.5) { car.tailgated = true; recordRef.current("Tailgating", 45); }
          }
          if (!car.passed && before < 0 && z >= 0) {
            car.passed = true;
            if (!car.hit && dx >= 1.75 && dx < 2.6) recordRef.current("Near Miss", 55);
          }
          if (z > 20 || z < -260) { scene.remove(car.mesh); dispose(car.mesh); traffic.splice(i, 1); }
        }

        s.overTime = s.speed > s.limit + 5 ? s.overTime + dt : 0; // grace period to slow down after a new limit
        if (s.overTime > 2 && !s.eventKeys.has(`speed-${s.zone}`)) {
          s.eventKeys.add(`speed-${s.zone}`);
          recordRef.current("Speed Limit Violation", 80);
        }
        if (Math.abs(s.x) > 4.5 && !s.drifting) { s.drifting = true; recordRef.current("Lane Drift Found", 50); }
        if (Math.abs(s.x) < 3.9) s.drifting = false;

        s.score += (dt * Math.min(s.speed, s.limit)) / 5;
        const toBay = ROUTE_END - dist; // metres from the car to the centre of the stop bay
        const reached = Math.abs(toBay) < 6 && s.speed < 2 ? "arrived" : toBay < -10 ? "overshot" : null;
        if (reached && s.active && s.endTimer <= 0) {
          if (reached === "arrived") { s.score += 100; toastRef.current("Arrived at Rooya Central", 100); }
          s.active = false; s.completed = true; saveRunRef.current(Math.round(s.score));
          setActive(false); setOutcome(reached); setCrashed(s.crashed); setFinished(true);
        }
        if (s.endTimer > 0 && (s.endTimer -= dt) <= 0) {
          s.active = false; s.completed = true; saveRunRef.current(Math.round(s.score));
          setActive(false); setOutcome("crash"); setCrashed(true); setFinished(true);
        }
        if (s.active && s.elapsed >= RUN_SECONDS) {
          s.active = false; s.completed = true; saveRunRef.current(Math.round(s.score));
          setActive(false); setOutcome("timeout"); setRemaining(0); setCrashed(s.crashed); setFinished(true);
        }
        if (now - lastUi > 120) {
          lastUi = now;
          setSpeed(Math.round(s.speed));
          setLimit(s.limit);
          setScore(Math.round(s.score));
          setRemaining(Math.max(0, Math.ceil(RUN_SECONDS - s.elapsed)));
          setTravelled(dist);
        }
      }
      destination.position.z = dist < 100 ? dist : dist - ROUTE_END; // the loop starts and ends here
      destination.visible = driving && destination.position.z > -200 && destination.position.z < 30;
      for (const bump of bumps) {
        bump.group.position.z = dist - bump.at;
        bump.group.visible = driving && bump.group.position.z > -170 && bump.group.position.z < 30;
      }
      for (const sign of uTurnSigns) {
        sign.group.position.z = dist - sign.at;
        sign.group.visible = driving && sign.group.position.z > -170 && sign.group.position.z < 30;
      }
      for (const signal of signals) {
        signal.group.position.z = dist - signal.at;
        signal.group.visible = driving && signal.group.position.z > -170 && signal.group.position.z < 30;
      }
      if (bounce > 0) {
        bounce = Math.max(0, bounce - dt * 2.2);
        player.position.y = Math.sin(bounce * Math.PI * 2) * bounceAmp * bounce;
      }
      for (const d of debris) {
        if (d.life <= 0) continue;
        d.life -= dt * 0.8;
        d.vel.y -= 18 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        if (d.mesh.position.y < 0.15) { d.mesh.position.y = 0.15; d.vel.multiplyScalar(0.6); d.vel.y = Math.abs(d.vel.y) * 0.4; }
        d.mesh.rotation.x += dt * 6;
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.life);
        d.mesh.visible = d.life > 0;
      }
      if (fireLife > 0) {
        fireLife = Math.max(0, fireLife - dt * 2.2);
        fireball.scale.setScalar(0.5 + (1 - fireLife) * 3.5 * firePower);
        (fireball.material as THREE.MeshBasicMaterial).opacity = fireLife * 0.85;
        (fireball.material as THREE.MeshBasicMaterial).color.setHSL(0.02 + fireLife * 0.08, 1, 0.35 + fireLife * 0.25);
        fireball.visible = fireLife > 0;
      }
      // Bystanders who shouted walk back to their spot on the pavement.
      for (const person of pedestrians) {
        if (person === shouter) continue;
        const back = person.userData.homeX - person.position.x;
        if (Math.abs(back) > 0.05) {
          person.position.x += Math.sign(back) * Math.min(Math.abs(back), 1.6 * dt);
          person.rotation.y = Math.atan2(back, 0);
          person.position.y = Math.abs(Math.sin(now / 140)) * 0.08;
        } else if (person.rotation.y !== person.userData.homeRot) {
          person.position.set(person.userData.homeX, 0, person.position.z);
          person.rotation.y = person.userData.homeRot;
        }
      }
      if (shoutLife > 0 && shouter && bubbleRef.current) {
        shoutLife -= dt;
        // Run to the curb edge and toward the car, shouting at it.
        const curbX = Math.sign(shouter.userData.homeX) * 6.1;
        const dx = curbX - shouter.position.x, dz = shouter.position.z < -2.5 ? 1 : 0;
        shouter.position.x += Math.sign(dx) * Math.min(Math.abs(dx), 5 * dt);
        shouter.position.z += dz * 4.5 * dt;
        shouter.rotation.y = Math.atan2(player.position.x - shouter.position.x, player.position.z - shouter.position.z);
        shouter.position.y = Math.abs(Math.sin(now / 70)) * 0.22;
        const head = shouter.position.clone();
        head.y = 2.5;
        const p = onRoute(head).project(camera);
        const el = bubbleRef.current;
        const visible = shoutLife > 0 && p.z < 1 && shouter.position.z < 4;
        el.style.opacity = visible ? String(Math.min(1, shoutLife * 2)) : "0";
        el.style.left = `${(p.x * 0.5 + 0.5) * renderer.domElement.clientWidth}px`;
        el.style.top = `${(-p.y * 0.5 + 0.5) * renderer.domElement.clientHeight}px`;
        el.classList.toggle("right", head.x > 0);
        if (!visible) { shouter.position.y = 0; shouter = null; }
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);
    shoutRef.current = (name) => {
      // Nearest bystander just ahead of the car runs over and shouts; fall back to anyone in view.
      const ahead = pedestrians.filter((p) => p.position.z < -4 && p.position.z > -32).sort((a, b) => b.position.z - a.position.z);
      const next = ahead[0] ?? pedestrians.filter((p) => p.position.z < -4 && p.position.z > -80).sort((a, b) => b.position.z - a.position.z)[0];
      if (!next || !bubbleRef.current) return;
      if (shouter && shouter !== next) shouter.position.y = 0;
      shouter = next;
      shoutLife = 2.8;
      bubbleRef.current.textContent = pick(SHOUTS[name] ?? ["ওরে একটা মামলা দেন!"]);
    };
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      dispose(scene);
      for (const texture of textures) texture.dispose();
      reflections.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, []);

  const press = useCallback((key: InputKey, down: boolean) => {
    const inp = inputRef.current, s = stateRef.current;
    inp[key] = down && s.active;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
      const down = e.type === "keydown", k = e.key.toLowerCase();
      if (phaseRef.current === "garage" && !stateRef.current.active) {
        const walk = WALKMAP[k];
        if (walk) { e.preventDefault(); walkInputRef.current[walk] = down; }
        return;
      }
      const key = KEYMAP[k];
      if (!key || !stateRef.current.active) return;
      e.preventDefault();
      if (down && e.repeat) return;
      press(key, down);
    };
    const release = () => { inputRef.current = NO_INPUT(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", release);
    };
  }, [press]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const begin = () => {
    const s = stateRef.current;
    Object.assign(s, { active: true, completed: false, elapsed: 0, speed: 0, limit: LIMITS[0], zone: 0, x: 0, score: 500, events: emptyEvents(), stopPhase: 0, stopCleared: false, drifting: false, crashed: false, overTime: 0, stun: 0, endTimer: 0, onCurb: false, pedalLog: [], harshAccel: false, harshBrake: false });
    s.eventKeys.clear();
    resetSceneRef.current();
    inputRef.current = NO_INPUT();
    setEvents({ ...s.events }); setScore(500); setSpeed(0); setLimit(LIMITS[0]); setRemaining(RUN_SECONDS);
    setPhoneUsed(false); setSmokeUsed(false); setCrashed(false); setFinished(false); setActive(true); setTravelled(0);
    const missed: [boolean, Violation, number][] = [
      [checklist.driver, "Driver Seatbelt Violation", 55],
      [checklist.passenger, "Passenger Seatbelt Violation", 35],
      [checklist.lights, "Headlights Off", 25],
      [checklist.camera, "Camera Lens Covered", 25],
      [checklist.camera, "Camera Partially Obstructed", 30],
      [checklist.cameraPosition, "Wrong Camera Position", 30],
      [checklist.uniform, "Uniform non-compliance", 15],
    ];
    for (const [done, name, penalty] of missed) if (!done) recordEvent(name, penalty);
    const skipped = missed.filter(([done]) => !done).length;
    showToast(skipped ? `${skipped} pre-drive issues logged` : "All checks done. Drive safe.", skipped ? -1 : 0);
  };
  const resetRun = () => {
    stateRef.current.completed = false;
    resetAvatarRef.current();
    setJourneyPhase("avatar");
    setFinished(false); setActive(false); setChecklist(NO_CHECKS); setPhoneMounted(false); setAtCar(false);
    atCarRef.current = false;
    selectedVehicleRef.current = 0;
  };
  const nextPlayer = () => { setDriverName(""); setTeamId(""); resetRun(); };
  const chooseDriver = (kind: "male" | "female") => { driverKindRef.current = kind; setDriverKind(kind); };
  const handleWalkPointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    const key = e.currentTarget.dataset.walk as WalkKey;
    const down = e.type === "pointerdown";
    if (down) e.currentTarget.setPointerCapture(e.pointerId);
    walkInputRef.current[key] = down;
  };
  const handleDrivePointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    const down = e.type === "pointerdown";
    if (down) { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }
    press(e.currentTarget.dataset.input as InputKey, down);
  };
  const stagePoint = (e: React.PointerEvent) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return { x: THREE.MathUtils.clamp(e.clientX - rect.left, 0, rect.width), y: THREE.MathUtils.clamp(e.clientY - rect.top, 0, rect.height) };
  };
  const startDrag = (action: DragAction, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    dragActionRef.current = action;
    setDragAction(action);
    setDragPoint(stagePoint(e));
  };
  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => { if (dragActionRef.current) setDragPoint(stagePoint(e)); };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const action = dragActionRef.current;
    if (!action) return;
    const target = anchors?.[DROP[action][1]];
    const point = stagePoint(e);
    if (target && Math.hypot(point.x - target.x, point.y - target.y) < 70) {
      if (action === "driver-belt") setChecklist((v) => ({ ...v, driver: true }));
      if (action === "passenger-belt") setChecklist((v) => ({ ...v, passenger: true }));
      if (action === "camera") setChecklist((v) => ({ ...v, cameraPosition: true }));
      if (action === "phone") setPhoneMounted(true);
    }
    dragActionRef.current = null;
    setDragAction(null);
    setDragPoint(null);
  };
  const phoneAction = () => {
    if (!active || phoneUsed) return;
    recordEvent("Looking at Phone", 60);
    if (!phoneMounted) recordEvent("Holding Phone", 60);
    recordEvent("Talking on Phone", 70);
    setPhoneUsed(true);
  };
  const smokeAction = () => {
    if (!active || smokeUsed) return;
    recordEvent("Distracted Driving: Smoking", 65);
    setSmokeUsed(true);
  };

  const handle = (action: DragAction, label: string, icon: React.ReactNode, done: boolean) => {
    if (done || !anchors) return null;
    const [from, to] = DROP[action];
    const point = dragAction === action && dragPoint ? dragPoint : anchors[from];
    return (
      <>
        <span className="ff-drop" style={{ left: anchors[to].x, top: anchors[to].y }} data-hot={dragAction === action || undefined} />
        <button className="ff-handle" style={{ left: point.x, top: point.y }} onPointerDown={(e) => startDrag(action, e)} aria-label={`Drag ${label} into place`} data-dragging={dragAction === action || undefined}>
          {icon}
          <small>{label}</small>
        </button>
      </>
    );
  };
  const checks: { label: string; done: boolean; hint: string; toggle?: () => void; icon: React.ReactNode }[] = [
    { label: "Driver seatbelt", done: checklist.driver, hint: "Drag to buckle", icon: <Check size={14} /> },
    { label: "Passenger seatbelt", done: checklist.passenger, hint: "Drag to buckle", icon: <Check size={14} /> },
    { label: "Headlights", done: checklist.lights, hint: "Tap", toggle: () => setChecklist((v) => ({ ...v, lights: !v.lights })), icon: <Lightbulb size={14} /> },
    { label: "Uncover & clean lens", done: checklist.camera, hint: "Tap", toggle: () => setChecklist((v) => ({ ...v, camera: !v.camera })), icon: <Camera size={14} /> },
    { label: "Camera position", done: checklist.cameraPosition, hint: "Drag to mount", icon: <Camera size={14} /> },
    { label: "Safety vest", done: checklist.uniform, hint: "Tap", toggle: () => setChecklist((v) => ({ ...v, uniform: !v.uniform })), icon: <Shirt size={14} /> },
  ];
  const doneCount = checks.filter((item) => item.done).length;
  const overLimit = speed > limit + 5;
  const signedIn = Boolean(driverName.trim()) && teams.some((team) => team.id === teamId);
  const board = finished ? runs.filter((run) => !run.game).sort((a, b) => b.score - a.score) : [];
  const loggedEvents = reportLabels.filter((name) => events[name] > 0);

  return (
    <div className="fleet-drive ff">
      <div className="ff-stage" ref={stageRef} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        <div className="ff-canvas" ref={mountRef} />

        {!active && !finished && phase === "avatar" && (
          <div className="ff-card">
            <p className="ff-eyebrow">Step 1 of 3</p>
            <h2>Choose your driver</h2>
            <label className="ff-name">
              <span>Your name</span>
              <input value={driverName} maxLength={24} placeholder="e.g. Sara A." autoComplete="off"
                onChange={(e) => setDriverName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && ready && signedIn) setJourneyPhase("garage"); }} />
            </label>
            <label className="ff-name">
              <span>Your team</span>
              <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                <option value="" disabled>Choose a team</option>
                {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </label>
            <div className="ff-avatar-picks">
              {(["male", "female"] as const).map((kind) => (
                <button key={kind} className={driverKind === kind ? "selected" : ""} onClick={() => chooseDriver(kind)} aria-pressed={driverKind === kind}>
                  <span className={`ff-avatar ff-avatar-${kind}`} />
                  <b>{kind === "male" ? "Male" : "Female"}</b>
                </button>
              ))}
            </div>
            <button className="ff-primary" disabled={!ready || !signedIn} onClick={() => setJourneyPhase("garage")}>
              {!ready ? "Loading the road…" : signedIn ? "Find your vehicle" : driverName.trim() ? "Choose your team" : "Enter your name"} <ChevronRight size={18} />
            </button>
          </div>
        )}

        {!active && !finished && phase === "garage" && (
          <>
            <div className="ff-garage-hint">
              {atCar ? (
                <button className="ff-primary" onClick={() => setJourneyPhase("checks")}>Get in <ChevronRight size={18} /></button>
              ) : (
                <p>Walk to any vehicle with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the pad</p>
              )}
            </div>
            <div className="ff-walkpad" aria-label="Walk controls">
              <button data-walk="forward" onPointerDown={handleWalkPointer} onPointerUp={handleWalkPointer} onPointerCancel={handleWalkPointer} aria-label="Walk forward"><ChevronLeft style={{ rotate: "90deg" }} /></button>
              <button data-walk="left" onPointerDown={handleWalkPointer} onPointerUp={handleWalkPointer} onPointerCancel={handleWalkPointer} aria-label="Walk left"><ChevronLeft /></button>
              <button data-walk="back" onPointerDown={handleWalkPointer} onPointerUp={handleWalkPointer} onPointerCancel={handleWalkPointer} aria-label="Walk backward"><ChevronLeft style={{ rotate: "-90deg" }} /></button>
              <button data-walk="right" onPointerDown={handleWalkPointer} onPointerUp={handleWalkPointer} onPointerCancel={handleWalkPointer} aria-label="Walk right"><ChevronRight /></button>
            </div>
          </>
        )}

        {!active && !finished && phase === "checks" && (
          <>
            {handle("driver-belt", "Belt", <Check size={16} />, checklist.driver)}
            {handle("passenger-belt", "Belt", <Check size={16} />, checklist.passenger)}
            {handle("camera", "Camera", <Camera size={16} />, checklist.cameraPosition)}
            {handle("phone", "Phone", <Smartphone size={16} />, phoneMounted)}
            <div className="ff-card ff-checks">
              <p className="ff-eyebrow">Step 3 of 3 · Cabin</p>
              <h2>Pre-drive checks <span>{doneCount}/6</span></h2>
              <ul>
                {checks.map((item) => (
                  <li key={item.label} className={item.done ? "done" : ""}>
                    {item.toggle ? (
                      <button onClick={item.toggle} aria-pressed={item.done}>{item.icon}<span>{item.label}</span><em>{item.done ? "Done" : item.hint}</em></button>
                    ) : (
                      <div>{item.icon}<span>{item.label}</span><em>{item.done ? "Done" : item.hint}</em></div>
                    )}
                  </li>
                ))}
                <li className={phoneMounted ? "done" : ""}><div><Smartphone size={14} /><span>Mount phone</span><em>{phoneMounted ? "Done" : "Optional"}</em></div></li>
              </ul>
              <button className="ff-primary ff-ignition" onClick={begin} disabled={!ready}><Power size={18} /> Start engine</button>
            </div>
          </>
        )}

        {(active || finished) && (
          <div className="ff-hud" aria-live="polite">
            <div className="ff-chip ff-score"><span>Score</span><strong className={score < 0 ? "negative" : undefined}>{score.toLocaleString()}</strong></div>
            <div className="ff-chip ff-time"><Clock3 size={15} /> {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</div>
            <div className="ff-gauge-wrap">
              <div className={`ff-gauge${overLimit ? " over" : ""}`}><strong>{speed}</strong><span>km/h</span></div>
              <div className="ff-limit" aria-label={`Speed limit ${limit}`}>{limit}</div>
            </div>
            <div className="ff-status">
              <span className={checklist.driver ? "ok" : "bad"}>Belt</span>
              <span className={checklist.lights ? "ok" : "bad"}>Lights</span>
              <span className={checklist.camera ? "ok" : "bad"}>Cam</span>
            </div>
          </div>
        )}
        {impact > 0 && <div key={`impact-${impact}`} className="ff-impact" aria-hidden="true" />}
        {!finished && (phase !== "checks" || active) && (
          <div className={`ff-map${active ? " driving" : ""}`} aria-label={`Route to Rooya Central, ${Math.max(0, Math.round(ROUTE_END - travelled))} metres left`}>
            <svg viewBox="0 0 160 200" aria-hidden="true">
              <polyline className="route" points={ROUTE_POINTS.map((p) => `${p.x},${p.y}`).join(" ")} />
              <polyline className="done" points={ROUTE_POINTS.filter((p) => p.d <= travelled).map((p) => `${p.x},${p.y}`).join(" ")} />
              {SIGNALS_AT.map((d) => <circle key={d} className="signal" cx={routeAt(d).x} cy={routeAt(d).y} r="4" />)}
              {BUMPS_AT.map((d) => <circle key={d} className="bump" cx={routeAt(d).x} cy={routeAt(d).y} r="3" />)}
              <rect className="stop" x={routeAt(STOP_SIGN_AT).x - 3.5} y={routeAt(STOP_SIGN_AT).y - 3.5} width="7" height="7" />
              <circle className="start" cx={routeAt(0).x} cy={routeAt(0).y} r="4" />
              <g transform={`translate(${routeAt(ROUTE_END).x} ${routeAt(ROUTE_END).y})`}><path className="pin" d="M0 0 C-7 -9 -7 -17 0 -17 C7 -17 7 -9 0 0Z" /><circle cx="0" cy="-11.5" r="2.6" fill="#081826" /></g>
              <circle className="you" cx={routeAt(travelled).x} cy={routeAt(travelled).y} r="5" />
            </svg>
            <p><b>Rooya Central</b><span>{Math.max(0, Math.round(ROUTE_END - travelled))} m</span></p>
          </div>
        )}
        <div className="ff-shout" ref={bubbleRef} aria-live="polite" lang="bn" />
        {toast && <div key={toast.id} className={`ff-toast${toast.delta < 0 ? " bad" : toast.delta > 0 ? " good" : ""}`} role="status">{toast.text}{toast.delta > 0 ? ` +${toast.delta}` : toast.delta < -1 ? ` ${toast.delta}` : ""}</div>}

        {active && (
          <>
            <div className="ff-risk">
              <button onClick={phoneAction} disabled={phoneUsed} aria-label="Use phone while driving"><Smartphone size={18} /><small>Phone</small></button>
              <button onClick={smokeAction} disabled={smokeUsed} aria-label="Smoke while driving"><Cigarette size={18} /><small>Smoke</small></button>
            </div>
            <div className="ff-controls">
              <div className="ff-steer">
                <button data-input="left" onPointerDown={handleDrivePointer} onPointerUp={handleDrivePointer} onPointerCancel={handleDrivePointer} onContextMenu={(e) => e.preventDefault()} aria-label="Steer left"><ChevronLeft size={28} /></button>
                <button data-input="right" onPointerDown={handleDrivePointer} onPointerUp={handleDrivePointer} onPointerCancel={handleDrivePointer} onContextMenu={(e) => e.preventDefault()} aria-label="Steer right"><ChevronRight size={28} /></button>
              </div>
              <p className="ff-keys"><kbd>W</kbd> gas · <kbd>S</kbd> brake · <kbd>A</kbd><kbd>D</kbd> steer · <kbd>Shift</kbd> floor it · <kbd>Space</kbd> emergency</p>
              <div className="ff-pedals">
                <button className="brake" data-input="brake" onPointerDown={handleDrivePointer} onPointerUp={handleDrivePointer} onPointerCancel={handleDrivePointer} onContextMenu={(e) => e.preventDefault()} aria-label="Hold to brake">Brake</button>
                <button className="gas" data-input="accel" onPointerDown={handleDrivePointer} onPointerUp={handleDrivePointer} onPointerCancel={handleDrivePointer} onContextMenu={(e) => e.preventDefault()} aria-label="Hold to accelerate">Gas</button>
              </div>
            </div>
          </>
        )}

        {finished && (
          <div className="ff-report-wrap">
            <div className="ff-card ff-report">
              <div className="ff-report-head">
                <span className={crashed ? "bad" : ""}><ShieldCheck size={26} /></span>
                <div>
                  <p className="ff-eyebrow">Run complete</p>
                  <h2>{outcome === "crash" ? "A rough finish." : outcome === "overshot" ? "Missed the Rooya Central stop." : outcome === "timeout" ? "Time ran out before Rooya Central." : events.Collision ? "Arrived, with dents." : "Safe arrival at Rooya Central."}</h2>
                </div>
              </div>
              <div className="ff-report-score"><span>Safe drive score</span><strong className={score < 0 ? "negative" : undefined}>{score.toLocaleString()}</strong></div>
              <p className="ff-hint">{score > 800 ? "Smooth and alert. Your fleet made it to the celebration." : "Every trip is a chance to drive a little smoother next time."}</p>
              <div className="ff-report-events">
                {loggedEvents.length ? loggedEvents.map((name) => <div key={name}><span>{name}<small>{REASONS[name]}</small></span><b>{events[name]}</b></div>) : <p>No events recorded. Clean run.</p>}
              </div>
              <div className="ff-board">
                <p className="ff-eyebrow">Leaderboard</p>
                <ol>
                  {board.slice(0, 10).map((entry, i) => (
                    <li key={entry.id} className={entry.id === lastRunId ? "you" : undefined}>
                      <span>{i + 1}</span><b>{entry.name}</b><strong className={entry.score < 0 ? "negative" : undefined}>{entry.score.toLocaleString()}</strong>
                    </li>
                  ))}
                </ol>
                {board.findIndex((e) => e.id === lastRunId) >= 10 && <p className="ff-hint">You placed #{board.findIndex((e) => e.id === lastRunId) + 1}.</p>}
              </div>
              <div className="ff-report-actions">
                <button className="ff-primary" onClick={nextPlayer}>Next player <ChevronRight size={16} /></button>
                <button className="ff-secondary" onClick={resetRun}><RotateCw size={16} /> {driverName.trim()} again</button>
                <button className="ff-secondary" onClick={onExit}><ArrowLeft size={16} /> Back to rally</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
