import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type BagFinish = 'espresso' | 'cream' | 'white';

interface CoffeeBagPreviewProps {
  blendName: string;
  estateName: string;
  brewTitle: string;
  notes: string[];
  intensity: number;
  finish: BagFinish;
}

function drawLabelCanvas(
  canvas: HTMLCanvasElement,
  props: CoffeeBagPreviewProps
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  const bg =
    props.finish === 'espresso'
      ? '#1a0e07'
      : props.finish === 'cream'
      ? '#f2e5d3'
      : '#faf7f2';
  const ink = props.finish === 'espresso' ? '#faf7f2' : '#1b0d06';
  const muted = props.finish === 'espresso' ? '#d4b898' : '#6b4932';
  const gold = '#c98b49';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle top crimp texture lines
  ctx.strokeStyle = props.finish === 'espresso' ? 'rgba(242,229,211,0.12)' : 'rgba(27,13,6,0.1)';
  ctx.lineWidth = 2;
  for (let y = 18; y < 56; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Editorial label card frame
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 84, w - 84, h - 146);

  // Brand top mark
  ctx.fillStyle = gold;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('CREMA // ROAST ATELIER', 68, 128);

  // Degassing valve circle graphic near top right
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w - 92, 122, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(w - 92, 122, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Divider
  ctx.strokeStyle = props.finish === 'espresso' ? 'rgba(242,229,211,0.2)' : 'rgba(27,13,6,0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(68, 152);
  ctx.lineTo(w - 68, 152);
  ctx.stroke();

  // Custom Blend Name
  ctx.fillStyle = ink;
  ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
  const safeName = (props.blendName.trim() || 'CUSTOM ROAST').slice(0, 18).toUpperCase();
  ctx.fillText(safeName, 68, 212);

  // Brew Match Subtitle
  ctx.fillStyle = muted;
  ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(props.brewTitle.slice(0, 28), 68, 250);

  // Origin / Estate badge
  ctx.fillStyle = gold;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('ORIGIN', 68, 304);
  ctx.fillStyle = ink;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(props.estateName, 68, 334);

  // Roast Intensity Meter
  ctx.fillStyle = gold;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(`ROAST INTENSITY  ${props.intensity}/5`, 68, 384);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < props.intensity ? gold : props.finish === 'espresso' ? '#362013' : '#decbb2';
    ctx.fillRect(68 + i * 58, 398, 48, 10);
  }

  // Tasting Notes
  ctx.fillStyle = gold;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('TASTING NOTES', 68, 456);
  ctx.fillStyle = ink;
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(props.notes.join(' · ').slice(0, 34), 68, 488);

  // Bottom Weight & Batch Stamp
  ctx.fillStyle = muted;
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('250G NET WT · WHOLE BEAN · SMALL BATCH', 68, h - 92);
}

export function CoffeeBagPreview(props: CoffeeBagPreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bagMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const dragRotRef = useRef({ active: false, lastX: 0, velY: 0, targetRotY: 0.25 });

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      20
    );
    camera.position.set(0, 0.1, 4.6);

    scene.add(new THREE.HemisphereLight('#fff5e6', '#211007', 1.2));
    const key = new THREE.DirectionalLight('#fff2df', 2.2);
    key.position.set(2.8, 3.4, 3.8);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#d89f5c', 1.6);
    rim.position.set(-3.2, 1.5, -2.5);
    scene.add(rim);

    // Offscreen label canvas
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 640;
    labelCanvasRef.current = labelCanvas;
    drawLabelCanvas(labelCanvas, props);

    const tex = new THREE.CanvasTexture(labelCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textureRef.current = tex;

    // Sculpted stand-up coffee pouch geometry (tapered box with pinched top)
    const bagGeo = new THREE.BoxGeometry(1.45, 2.05, 0.62, 12, 16, 8);
    const pos = bagGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      const y = pos.getY(i);
      let z = pos.getZ(i);

      const ny = (y + 1.025) / 2.05; // 0 bottom -> 1 top
      // Pinch z toward top seal, slightly plump middle belly
      const zScale = ny > 0.78 ? 1 - (ny - 0.78) * 3.4 : 0.92 + Math.sin(ny * Math.PI) * 0.22;
      z *= Math.max(0.14, zScale);
      // Slight taper at top & bottom gusset
      x *= 0.94 + Math.sin(ny * Math.PI) * 0.08;
      pos.setXYZ(i, x, y, z);
    }
    bagGeo.computeVertexNormals();

    const sideColor =
      props.finish === 'espresso' ? '#170b05' : props.finish === 'cream' ? '#ebd9c0' : '#f7f3ec';
    const sideMat = new THREE.MeshPhysicalMaterial({
      color: sideColor,
      roughness: 0.45,
      clearcoat: 0.18,
    });
    bagMatRef.current = sideMat;

    const frontMat = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.36,
      clearcoat: 0.25,
    });

    // Box faces: +x, -x, +y, -y, +z (front), -z (back)
    const bagMesh = new THREE.Mesh(bagGeo, [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]);
    scene.add(bagMesh);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (!dragRotRef.current.active) {
        dragRotRef.current.targetRotY += dt * 0.42 + dragRotRef.current.velY;
        dragRotRef.current.velY *= 0.92;
      }
      bagMesh.rotation.y = THREE.MathUtils.lerp(bagMesh.rotation.y, dragRotRef.current.targetRotY, 0.14);
      bagMesh.rotation.x = Math.sin(t * 1.1) * 0.06;
      bagMesh.position.y = Math.sin(t * 1.4) * 0.04;

      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      bagGeo.dispose();
      tex.dispose();
      sideMat.dispose();
      frontMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Mount once; updates flow through texture & material refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-paint label texture cleanly whenever user customizes bag
  useEffect(() => {
    if (labelCanvasRef.current && textureRef.current) {
      drawLabelCanvas(labelCanvasRef.current, props);
      textureRef.current.needsUpdate = true;
    }
    if (bagMatRef.current) {
      const c =
        props.finish === 'espresso' ? '#170b05' : props.finish === 'cream' ? '#ebd9c0' : '#f7f3ec';
      bagMatRef.current.color.set(c);
    }
  }, [props]);

  const handleDownloadLabel = () => {
    if (!labelCanvasRef.current) return;
    const link = document.createElement('a');
    const slug = (props.blendName.trim() || 'crema-custom-roast').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `${slug}-label.png`;
    link.href = labelCanvasRef.current.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="bag-designer-box">
      <div
        ref={hostRef}
        className="bag-3d-canvas"
        title="Drag horizontally to spin your 3D coffee bag"
        onPointerDown={(e) => {
          dragRotRef.current.active = true;
          dragRotRef.current.lastX = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!dragRotRef.current.active) return;
          const dx = e.clientX - dragRotRef.current.lastX;
          dragRotRef.current.lastX = e.clientX;
          dragRotRef.current.targetRotY += dx * 0.015;
          dragRotRef.current.velY = dx * 0.002;
        }}
        onPointerUp={() => {
          dragRotRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRotRef.current.active = false;
        }}
      />
      <div className="bag-canvas-footer">
        <span className="mono-label">DRAG TO SPIN 3D POUCH</span>
        <button type="button" className="btn-download-label" onClick={handleDownloadLabel}>
          Download Label PNG
        </button>
      </div>
    </div>
  );
}
