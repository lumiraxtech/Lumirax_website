import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const defectDepth = 0.22;
export const inspectionDefects = [
  { label: "層間剝離", x: -1.08, y: 0.14, width: 0.50, depth: 0.18, height: 0.028 },
  { label: "內部損傷", x: 1.08, y: -0.46, width: 0.24, depth: 0.21, height: 0.074 },
];

export function buildMaterialInspection(group: THREE.Group, materials: THREE.Material[]) {
  function material(parameters: THREE.MeshStandardMaterialParameters) {
    const value = new THREE.MeshStandardMaterial(parameters);
    materials.push(value);
    return value;
  }
  const aluminum = material({ color: "#a3b3bd", metalness: 0.69, roughness: 0.32 });
  const graphite = material({ color: "#192c35", metalness: 0.28, roughness: 0.51 });
  const layer = material({ color: "#23414e", metalness: 0.12, roughness: 0.66 });
  const cutaway = material({
    color: "#416575", roughness: 0.52, transparent: true, opacity: 0.19,
    depthWrite: false, side: THREE.FrontSide,
  });
  const trace = material({ color: "#55dad2", emissive: "#159e9a", emissiveIntensity: 0.92 });
  const defect = material({ color: "#111d25", roughness: 0.8 });
  const marker = material({ color: "#ffd184", emissive: "#b97024", emissiveIntensity: 0.74 });

  function mesh(geometry: THREE.BufferGeometry, appearance: THREE.Material, x: number, y: number, z: number) {
    const node = new THREE.Mesh(geometry, appearance);
    node.position.set(x, y, z);
    group.add(node);
    return node;
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) =>
    mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  box(4.7, 0.10, 1.66, 0, 0.48, 0, layer);
  box(4.7, 0.12, 1.66, 0, -0.85, 0, graphite);
  box(4.7, 1.29, 0.09, 0, -0.19, -0.78, layer);
  for (const x of [-2.32, 2.32]) box(0.06, 1.29, 1.66, x, -0.19, 0, layer);
  mesh(new THREE.PlaneGeometry(4.70, 1.26), cutaway, 0, -0.18, 0.84);
  const plyLine = material({ color: "#5d8793", roughness: 0.65, transparent: true, opacity: 0.38, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    box(4.66, 0.008, 0.012, 0, -0.75 + i * 0.14, 0.85, plyLine);
  }

  mesh(new RoundedBoxGeometry(2.76, 0.47, 0.89, 3, 0.07), aluminum, 0, 0.98, 0.08);
  mesh(new RoundedBoxGeometry(2.68, 0.14, 0.83, 2, 0.036), graphite, 0, 0.71, 0.08);
  mesh(new RoundedBoxGeometry(1.08, 0.12, 0.21, 2, 0.04), graphite, 0.25, 1.26, -0.17);
  for (const x of [-1.08, 1.08]) box(0.48, 0.023, 0.036, x, 0.648, 0.39, trace);

  const torus = new THREE.TorusGeometry(1, 0.045, 8, 56);
  const highlights = inspectionDefects.map(({ x, y, width, depth, height }) => {
    const flaw = mesh(new THREE.SphereGeometry(1, 24, 12), defect, x, y, defectDepth);
    flaw.scale.set(width, height, depth);
    const contour = mesh(torus, marker, x, y, defectDepth);
    contour.rotation.x = Math.PI / 2;
    contour.scale.set(width, depth, width);
    return contour;
  });
  const pulsers = inspectionDefects.flatMap((site, channel) => [false, true].flatMap(echo =>
    Array.from({ length: 4 }, (_, band) => {
      const light = new THREE.MeshBasicMaterial({
        color: echo ? "#ffc56d" : "#4fffe4",
        transparent: true, depthWrite: false, toneMapped: false,
      });
      materials.push(light);
      const wave = mesh(torus, light, site.x, 0, 0.25);
      wave.rotation.x = Math.PI / 2;
      return {
        wave, light, site, echo,
        start: band * 0.25 + channel * 0.12 + (echo ? 0.51 : 0),
        duration: echo ? 0.40 : 0.51,
      };
    }),
  ));

  function animate(phase: number) {
    for (const { wave, light, site, echo, start, duration } of pulsers) {
      const travel = THREE.MathUtils.euclideanModulo(phase - start, 1) / duration;
      wave.visible = travel < 1;
      if (!wave.visible) continue;
      const radius = 0.22 + travel * (echo ? 0.38 : 0.44);
      wave.scale.set(radius, radius * 0.67, radius);
      wave.position.y = THREE.MathUtils.lerp(echo ? site.y : 0.61, echo ? 0.61 : site.y, travel);
      light.opacity = Math.min(travel * 8, (1 - travel) * 8, 1);
    }
    highlights.forEach((ring, channel) => {
      const hit = THREE.MathUtils.euclideanModulo(phase - 0.51 - channel * 0.12, 0.25);
      ring.scale.setZ(0.88 + 0.12 * Math.cos(hit * Math.PI * 8));
    });
  }
  return { animate, anchors: highlights.map(ring => ring.position) };
}
