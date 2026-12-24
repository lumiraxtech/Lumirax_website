import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetPath } from "../shared/core.mjs";
import { useReducedMotion } from "./motion";
import {surfaceData} from '../shared/surface.mjs';
import {withBoxUv} from '../shared/uv-projection.mjs';
import { buildMaterialInspection, inspectionDefects } from "./MaterialInspection";
type Props = {
  model?: string;
  modelSrc?: string;
  modelPoster?: string;
  modelFallbackVideo?: string;
  animateModel?: boolean;
  modelPose?: number;
  modelLabel?: string;
  onAnimationReady?: (ready: boolean) => void;
  color?: string;
  progress?: number;
  explode?: number;
  rotate?: boolean;
  particles?: boolean;
  count?: number;
  speed?: number;
  environment?: string;
  reduced?: boolean;
  paused?: boolean;
  interactive?:boolean;
  pbr?: any;
};
export function ThreeScene(props: Props) {
  const inspection = props.model === "material-inspection" && !assetPath(props.modelSrc).endsWith(".glb");
  const host = useRef<HTMLDivElement>(null),
    fallbackVideo = useRef<HTMLVideoElement>(null),
    defectLabels = useRef<Array<HTMLDivElement | null>>([]),
    current = useRef(props),
    mediaReduced = useReducedMotion();
  current.current = { ...props, reduced: props.reduced || mediaReduced };
  const [failed, setFailed] = useState(false),
    [modelLoaded, setModelLoaded] = useState(false),
    [modelError, setModelError] = useState(""),[near,setNear]=useState(false);
  const orbit=useRef({x:0,y:0,pointer:-1,lastX:0,lastY:0});
  useEffect(() => {
    const video = fallbackVideo.current;
    if (!video) return;
    if (props.paused) video.pause();
    else void video.play().catch(() => {});
  }, [failed, props.paused, props.reduced, mediaReduced, props.modelFallbackVideo]);
  useEffect(()=>{const el=host.current;if(!el)return;const observer=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:'300px'});observer.observe(el);return()=>observer.disconnect();},[]);
  useEffect(() => {
    const el = host.current;
    if (!el||!near) return;
    setFailed(false);
    setModelLoaded(false);
    if (props.animateModel) current.current.onAnimationReady?.(false);
    setModelError("");
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    el.appendChild(renderer.domElement);
    const lost=(event:Event)=>{event.preventDefault();setFailed(true);current.current.onAnimationReady?.(false);};
    const restored=()=>{setFailed(false);current.current.onAnimationReady?.(!!modelMixer);};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    renderer.domElement.addEventListener('webglcontextrestored',restored);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(
        props.particles ? 45 : 34,
        1,
        0.1,
        80,
      );
    camera.position.set(0, 2.1, 8.7);
    camera.lookAt(0, 0, 0);
    const group = new THREE.Group();
    scene.add(group);
    scene.add(new THREE.AmbientLight("#e2efff", 0.7));
    const key = new THREE.DirectionalLight("#fff8ee", 2.6);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#82d7e7", 2);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight("#ffffff", 1.2);
    fill.position.set(-2, 0, 4);
    scene.add(fill);
    const materials: THREE.Material[] = [],
      parts: {
        mesh: THREE.Object3D;
        base: THREE.Vector3;
        dir: THREE.Vector3;
      }[] = [];
    let particleGeo: THREE.BufferGeometry | undefined;
    let positions: Float32Array | undefined;
    let original: Float32Array | undefined;
    let inspectionModel: ReturnType<typeof buildMaterialInspection> | undefined;
    let modelMixer: THREE.AnimationMixer | undefined;
    let animationDuration = 0;
    const metal = (color: string, roughness = 0.3, metalness = 0.75) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      materials.push(m);
      return m;
    };
    const silver = metal(props.color || "#aebdc7"),
      graphite = metal("#24323c", 0.43, 0.6),
      black = metal("#0e1821", 0.32, 0.45),
      copper = metal("#a7beb3", 0.6, 0.4),
      glass = metal("#163c56", 0.08, 0.7),
      glow = metal("#5de0cf", 0.2, 0.2);
    const add = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      bevel = 0,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (bevel) mesh.rotation.z = bevel;
      parent.add(mesh);
      return mesh;
    };
    const part = (mesh: THREE.Object3D, dir: THREE.Vector3) =>
      parts.push({ mesh, base: mesh.position.clone(), dir });
    if (props.particles) {
      const count = Math.min(8000, Math.max(100, props.count || 3000));
      positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = ((i % 100) / 100) * 18 - 9;
        positions[i * 3 + 1] = (Math.floor(i / 100) / (count / 100)) * 8 - 4;
        positions[i * 3 + 2] = 0;
      }
      original = positions.slice();
      particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      );
      const m = new THREE.PointsMaterial({
        color: props.color || "#65dce2",
        size: 0.025,
        transparent: true,
        opacity: 0.65,
        sizeAttenuation: true,
      });
      materials.push(m);
      group.add(new THREE.Points(particleGeo, m));
      camera.position.set(0, 0, 8);
      camera.lookAt(0, 0, 0);
    } else if (props.animateModel) {
      camera.position.set(0, 0.85, 8.7);
      camera.lookAt(0,0,0);
    } else if (inspection) {
      inspectionModel = buildMaterialInspection(group, materials);
      camera.position.set(0, 2.88, 8.9);
      camera.lookAt(0, 0.05, 0);
    } else if(props.model==='material-preview'){
      const sphere=new THREE.Mesh(new THREE.SphereGeometry(1.6,64,48),silver);group.add(sphere);
      camera.position.set(0,0.6,7.5);camera.lookAt(0,0,0);
    } else if (props.model === "sensor") {
      const body = add(group, 1.65, 1.25, 1.55, 0, 0, 0, graphite);
      part(body, new THREE.Vector3(0, 0, 0));
      const top = add(group, 1.72, 0.3, 1.63, 0, 0.78, 0, silver);
      part(top, new THREE.Vector3(0, 1, 0));
      for (let i = 0; i < 15; i++)
        add(top, 0.042, 0.18, 1.54, -0.78 + i * 0.112, 0.23, 0, silver);
      const optical = new THREE.Group();
      optical.position.set(0, 0.05, 0.84);
      group.add(optical);
      part(optical, new THREE.Vector3(0, 0.1, 1.2));
      const bay = new THREE.Mesh(
        new THREE.CylinderGeometry(0.77, 0.77, 0.12, 8),
        graphite,
      );
      bay.rotation.x = Math.PI / 2;
      optical.add(bay);
      add(optical, 0.48, 0.48, 0.14, -0.32, 0.02, 0.1, glass);
      add(optical, 0.47, 0.35, 0.14, 0.31, 0.02, 0.1, glass);
      for (const x of [-0.65, 0.65])
        for (const y of [-0.43, 0.43]) {
          const screw = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, 0.07, 6),
            black,
          );
          screw.rotation.x = Math.PI / 2;
          screw.position.set(x, y, 0.13);
          optical.add(screw);
        }
      add(group, 0.65, 0.18, 0.2, 0, -0.35, -0.86, black);
      for (const x of [-1, 1]) add(group, 0.4, 0.14, 1, x, -0.72, 0, silver);
      add(group, 0.075, 0.075, 0.05, 0.62, 0.43, 0.8, glow);
    } else if (props.model === "controller") {
      const rail = add(group, 3.6, 0.16, 0.9, 0, -0.7, 0, silver);
      part(rail, new THREE.Vector3(0, -0.6, 0));
      for (let i = 0; i < 5; i++) {
        const mod = new THREE.Group();
        mod.position.set((i - 2) * 0.65, 0, 0);
        group.add(mod);
        part(mod, new THREE.Vector3((i - 2) * 0.4, 0.5, 0));
        add(mod, 0.57, 1.45, 1.15, 0, 0, 0, i === 0 ? graphite : silver);
        add(mod, 0.46, 0.64, 0.09, 0, 0.2, 0.62, graphite);
        for (let j = 0; j < 4; j++) {
          add(mod, 0.045, 0.065, 0.035, -0.14 + j * 0.09, 0.46, 0.69, glow);
          add(mod, 0.07, 0.14, 0.05, -0.15 + j * 0.1, -0.48, 0.61, black);
        }
        add(mod, 0.4, 0.12, 0.12, 0, -0.22, 0.65, copper);
        for (let j = 0; j < 5; j++)
          add(mod, 0.035, 0.25, 0.9, -0.2 + j * 0.1, 0.82, 0, graphite);
      }
    } else {
      const base = add(group, 2.8, 0.15, 1.9, 0, -0.57, 0, silver);
      part(base, new THREE.Vector3(0, -1, 0));
      const board = add(group, 2.5, 0.07, 1.68, 0, -0.2, 0, copper);
      part(board, new THREE.Vector3(0, 0.1, 0));
      add(board, 0.65, 0.13, 0.65, 0.25, 0.12, 0, black);
      for (let i = 0; i < 4; i++)
        add(board, 0.18, 0.14, 0.65, -0.8 + i * 0.24, 0.12, -0.25, graphite);
      const shell = new THREE.Group();
      shell.position.set(0, 0.15, 0);
      group.add(shell);
      part(shell, new THREE.Vector3(0, 1.2, 0));
      add(shell, 2.9, 0.6, 2, 0, 0, 0, graphite);
      add(shell, 2.96, 0.12, 2.04, 0, 0.36, 0, silver);
      for (let i = 0; i < 22; i++)
        add(shell, 0.06, 0.38, 1.99, -1.38 + i * 0.132, 0.6, 0, silver);
      const front = new THREE.Group();
      front.position.set(0, -0.1, 1.04);
      group.add(front);
      part(front, new THREE.Vector3(0, 0, 1));
      add(front, 2.89, 0.6, 0.08, 0, 0, 0, graphite);
      for (let i = 0; i < 4; i++) {
        add(front, 0.32, 0.2, 0.04, -0.95 + i * 0.49, -0.02, 0.07, silver);
        add(front, 0.24, 0.13, 0.05, -0.95 + i * 0.49, -0.02, 0.095, black);
      }
      add(front, 0.12, 0.12, 0.045, 1.15, 0.03, 0.07, glow);
      for (const x of [-1.65, 1.65])
        add(base, 0.5, 0.1, 1.8, x, -0.1, 0, silver);
    }
    let alive = true,
      frame = 0,
      visible = true,
      pointerX = 0,
      pointerY = 0;
    const surface=surfaceData(props.pbr),surfaceTextures:Record<string,THREE.Texture>={};
    const updateSurface=()=>{if(!surface)return;for(const material of materials){const m=material as THREE.MeshStandardMaterial;if(!m.isMeshStandardMaterial)continue;m.color.set('#ffffff');m.roughness=surface.roughness;m.metalness=surface.metalness;m.normalScale.set(surface.normalStrength,surface.normalStrength);for(const key of ['colorMap','normalMap','roughnessMap','metalnessMap'])if(surfaceTextures[key])(m as any)[key==='colorMap'?'map':key]=surfaceTextures[key];m.needsUpdate=true;}};
    if(surface)for(const key of ['colorMap','normalMap','roughnessMap','metalnessMap'] as const){const path=surface[key];if(path)new THREE.TextureLoader().load(path,texture=>{if(!alive){texture.dispose();return;}texture.colorSpace=key==='colorMap'?THREE.SRGBColorSpace:THREE.NoColorSpace;texture.flipY=!props.modelSrc;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());surfaceTextures[key]=texture;updateSurface();},undefined,()=>{if(alive)setModelError('部分材質貼圖無法載入，請重新選擇素材。');});}
    const resize = () => {
      const { width, height } = el.getBoundingClientRect();
      renderer.setSize(Math.max(width, 1), Math.max(height, 1));
      camera.aspect = width / Math.max(1, height);
      if (inspection) camera.zoom = Math.min(1.28, camera.aspect * 1.08);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    if (assetPath(props.modelSrc).endsWith(".glb"))
      new GLTFLoader().load(
        assetPath(props.modelSrc),
        (gltf) => {
          if (!alive) {
            gltf.scene.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              mesh.geometry?.dispose();
              const mats = Array.isArray(mesh.material)
                ? mesh.material
                : [mesh.material];
              for (const m of mats)
                if (m) {
                  for (const t of Object.values(m))
                    if (t instanceof THREE.Texture) t.dispose();
                  m.dispose();
                }
            });
            return;
          }
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            mesh.geometry?.dispose();
          });
          group.clear();
          parts.length = 0;
          const imported = gltf.scene,
            bounds = new THREE.Box3().setFromObject(imported),
            size = bounds.getSize(new THREE.Vector3()),
            center = bounds.getCenter(new THREE.Vector3()),
            extent = Math.max(size.x, size.y, size.z, 0.001);
          imported.position.sub(center);
          const wrap = new THREE.Group();
          wrap.add(imported);
          wrap.scale.setScalar(3 / extent);
          group.add(wrap);
          imported.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              if(surface&&!mesh.geometry.getAttribute('uv'))mesh.geometry=withBoxUv(mesh.geometry);
              parts.push({
                mesh,
                base: mesh.position.clone(),
                dir: mesh.position.clone().normalize(),
              });
              for (const material of Array.isArray(mesh.material)
                ? mesh.material
                : [mesh.material])
                materials.push(material);
            }
          });
          if (props.animateModel && gltf.animations.length > 0) {
            const animation = gltf.animations[0];
            animationDuration = animation.duration;
            modelMixer = new THREE.AnimationMixer(imported);
            modelMixer.clipAction(animation).play();
            current.current.onAnimationReady?.(true);
          }
          setModelLoaded(true);
          updateSurface();
        },
        undefined,
        () => {
          if (alive)
            setModelError(
              props.animateModel ? "暫時無法載入 3D 模型，以下為產品實際渲染圖。" : "GLB 模型無法載入，暫以內建模型顯示。請檢查素材格式與路徑。",
            );
        },
      );
    let env: THREE.Texture | undefined;
    if (!props.particles)
      new HDRLoader().load(
        assetPath(props.environment) || "/library/hdri/studio_small_03.hdr",
        (tex) => {
          if (!alive) {
            tex.dispose();
            return;
          }
          tex.mapping = THREE.EquirectangularReflectionMapping;
          scene.environment = tex;
          scene.environmentIntensity = 0.65;
          env = tex;
        },
        undefined,
        () => {},
      );
    const io = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    });
    io.observe(el);
    const pointer = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointerX = ((e.clientX - r.left) / r.width - 0.5) * 0.24;
      pointerY = ((e.clientY - r.top) / r.height - 0.5) * 0.15;
    };
    el.addEventListener("pointermove", pointer);
    const started = performance.now();
    let lastTick = started;
    let scanPhase = 0.16;
    const projected = new THREE.Vector3();
    function animate(now: number) {
      if (!alive) return;
      frame = requestAnimationFrame(animate);
      const delta = Math.min((now - lastTick) / 1000, 0.1);
      lastTick = now;
      if (!visible || document.hidden) return;
      const c = current.current,
        t = (performance.now() - started) / 1000,
        reduced = c.reduced || c.paused;
      const progress = c.progress ?? 0.18;
      if (c.particles && positions && original && particleGeo) {
        for (let i = 0; i < positions.length; i += 3) {
          const x = original[i],
            y = original[i + 1];
          positions[i + 2] =
            Math.sin(x * 0.6 + (reduced ? 0 : t * (c.speed || 0.4))) *
            Math.cos(y * 0.7) *
            1.3;
          positions[i + 1] =
            y + Math.sin(x * 0.3 + (reduced ? 0 : t * 0.15)) * 0.3;
        }
        particleGeo.attributes.position.needsUpdate = true;
        group.rotation.z = reduced ? 0 : Math.sin(t * 0.06) * 0.06;
      } else if (inspectionModel) {
        if (!reduced) scanPhase = (scanPhase + delta / 4.2) % 1;
        inspectionModel.animate(c.reduced ? progress : scanPhase);
        group.rotation.x = orbit.current.y;
        group.rotation.y = -0.36 + progress * 0.22 + orbit.current.x;
        group.updateWorldMatrix(true, false);
        inspectionModel.anchors.forEach((anchor, index) => {
          const label = defectLabels.current[index];
          if (!label) return;
          projected.copy(anchor).applyMatrix4(group.matrixWorld).project(camera);
          label.style.left = String((projected.x + 1) * 50) + "%";
          label.style.top = String((1 - projected.y) * 50) + "%";
          label.style.visibility = "visible";
        });
      } else {
        group.rotation.x = -0.12 + orbit.current.y + (reduced ? 0 : pointerY * 0.2);
        const yaw = c.progress !== undefined ? progress * Math.PI * 0.81 : 0.48;
        group.rotation.y +=
          (yaw + orbit.current.x +
            (reduced
              ? 0
              : pointerX + (c.rotate ? Math.sin(t * 0.2) * 0.12 : 0)) -
            group.rotation.y) *
          0.09;
        group.position.y = reduced ? 0 : Math.sin(t * 0.7) * 0.025;
        const scale = 1 + (c.progress !== undefined ? progress * 0.18 : 0);
        group.scale.setScalar(scale);
        if (modelMixer) {
          if (c.modelPose !== undefined) modelMixer.setTime(THREE.MathUtils.clamp(c.modelPose,0,1)*animationDuration);
          else if (!c.paused) modelMixer.update(delta);
        } else {
          for (const p of parts)
            p.mesh.position.copy(p.base).addScaledVector(
              p.dir, (c.explode || 0) * (c.progress !== undefined ? progress : 1),
            );
        }
      }
      renderer.render(scene, camera);
    }
    animate(started);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      modelMixer?.stopAllAction();
      el.removeEventListener("pointermove", pointer);
      const geometries = new Set<THREE.BufferGeometry>();
      scene.traverse((obj) => {
        const geometry = (obj as THREE.Mesh).geometry;
        if (geometry) geometries.add(geometry);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const m of materials) {
        for (const value of Object.values(m))
          if (value instanceof THREE.Texture) value.dispose();
        m.dispose();
      }
      env?.dispose();
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      renderer.domElement.removeEventListener('webglcontextrestored',restored);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [
    near,
    props.model,
    props.modelSrc,
    props.particles,
    props.animateModel,
    props.count,
    props.color,
    props.environment,
    JSON.stringify(props.pbr),
  ]);
  return (
    <div
      ref={host}
      tabIndex={props.interactive?0:undefined}
      style={props.interactive?{touchAction:'pan-y',cursor:'grab'}:undefined}
      onPointerDown={e=>{if(!props.interactive||e.button!==0)return;orbit.current.pointer=e.pointerId;orbit.current.lastX=e.clientX;orbit.current.lastY=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const o=orbit.current;if(!props.interactive||o.pointer!==e.pointerId)return;o.x+=(e.clientX-o.lastX)*.008;o.y=Math.max(-.8,Math.min(.8,o.y+(e.clientY-o.lastY)*.004));o.lastX=e.clientX;o.lastY=e.clientY;}}
      onPointerUp={e=>{if(orbit.current.pointer===e.pointerId)orbit.current.pointer=-1;}}
      onPointerCancel={()=>{orbit.current.pointer=-1;}}
      onKeyDown={e=>{if(!props.interactive)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();if(e.key==='Home'){orbit.current.x=0;orbit.current.y=0;}else if(e.key==='ArrowLeft')orbit.current.x-=.15;else if(e.key==='ArrowRight')orbit.current.x+=.15;else orbit.current.y=Math.max(-.8,Math.min(.8,orbit.current.y+(e.key==='ArrowUp'?-.1:.1)));}}}
      className={"three-scene" + (props.particles ? " particle-scene" : "")}
      aria-label={props.modelLabel || (inspection ? "亞太赫茲材料檢測三維示意，標示層間剝離與內部損傷" :props.particles ? "原創粒子流場" :props.model==='material-preview'?'材質球三維預覽': "原創工業產品三維模型")}
      role={props.interactive?'region':'img'}
    >
      {modelError && (
        <p className="scene-model-error" role="alert">
          {modelError}
        </p>
      )}
      {(failed||(!near&&!props.particles)||(props.animateModel&&!modelLoaded)) && (
        failed && inspection && !current.current.reduced && assetPath(props.modelFallbackVideo) ? (
          <video
            className="scene-fallback"
            src={assetPath(props.modelFallbackVideo)}
            poster={assetPath(props.modelPoster)}
            muted
            playsInline
            autoPlay={!props.paused}
            loop
            ref={fallbackVideo}
            aria-label="材料掃描波與回波動畫"
          />
        ) : <img
          className="scene-fallback"
          src={assetPath(props.modelPoster)||surfaceData(props.pbr)?.colorMap||`/library/original/frames/product-${String(Math.round((props.progress ?? 0.3) * 35)).padStart(2, "0")}.svg`}
          alt={props.modelLabel || (inspection ? "材料剖面、掃描訊號與缺陷回波的靜態示意" :props.pbr?'材質貼圖預覽（完整光澤需三維加速）':failed?"原創產品幾何展示（此裝置未啟用三維加速）":"原創產品靜態預覽")}
        />
      )}
      {inspection && (failed || !near ? (
        <div className="inspection-defect-key" aria-hidden="true">
          <span>左側 · 層間剝離</span>
          <span>右側 · 內部損傷</span>
        </div>
      ) : (
        <div className="inspection-defect-labels" aria-hidden="true">
          {inspectionDefects.map(({ label }, index) => (
            <div className="inspection-defect-pin" key={label}
              ref={element => { defectLabels.current[index] = element; }}>
              <span>{label}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
