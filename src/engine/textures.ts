import * as THREE from 'three';
import { GraphicsQuality } from '../types/game';

function createScaledCanvas(
  w: number,
  h: number,
  scale: number
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(32, Math.round(w * scale));
  canvas.height = Math.max(32, Math.round(h * scale));
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

export interface MansionMaterials {
  woodFloor: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  wallpaper: THREE.MeshStandardMaterial;
  basementWall: THREE.MeshStandardMaterial;
  labWall: THREE.MeshStandardMaterial;
  labFloor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  exteriorStone: THREE.MeshStandardMaterial;
  forestGround: THREE.MeshStandardMaterial;
  stonePath: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  rustedIron: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  glassWindow: THREE.MeshPhysicalMaterial;
  bloodDecal: THREE.MeshStandardMaterial;
  cobweb: THREE.MeshBasicMaterial;
  dustTex: THREE.CanvasTexture;
  carpet: THREE.MeshStandardMaterial;
  bathroomTile: THREE.MeshStandardMaterial;
  fabricBed: THREE.MeshStandardMaterial;
  paperNote: THREE.MeshStandardMaterial;
  portraitTextures: THREE.CanvasTexture[];
  clockFaceTexture: THREE.CanvasTexture;
  bookshelfTexture: THREE.CanvasTexture;
  curtain: THREE.MeshStandardMaterial;
  dustySheet: THREE.MeshStandardMaterial;
  chalkboard: THREE.MeshStandardMaterial;
  moonBeam: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMansionMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  quality: GraphicsQuality = 'medium'
): MansionMaterials {
  const effectiveAniso =
    quality === 'low' ? 1 : quality === 'medium' ? Math.min(4, maxAnisotropy) : maxAnisotropy;
  const texScale = quality === 'low' ? 0.5 : 1;
  const createCanvas = (w: number, h: number) => createScaledCanvas(w, h, texScale);
  const maxAniso = effectiveAniso;

  const disposables: (THREE.Material | THREE.Texture)[] = [];
  const trackTex = (t: THREE.Texture) => {
    disposables.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // 1. Aged Wooden Planks
  const [woodC, woodCtx] = createCanvas(512, 512);
  woodCtx.fillStyle = '#2d1e14';
  woodCtx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const pw = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = 24 + (i % 3) * 7 + Math.random() * 8;
    woodCtx.fillStyle = `rgb(${shade + 16}, ${shade + 4}, ${shade - 4})`;
    woodCtx.fillRect(i * pw + 1, 0, pw - 2, 512);
    // Grain streaks
    for (let g = 0; g < 35; g++) {
      woodCtx.fillStyle = `rgba(12, 7, 4, ${0.15 + Math.random() * 0.2})`;
      const gx = i * pw + 3 + Math.random() * (pw - 6);
      woodCtx.fillRect(gx, 0, 1 + Math.random() * 1.5, 512);
    }
    // Plank cross seams
    const seamY = ((i * 173) % 440) + 30;
    woodCtx.fillStyle = '#120a05';
    woodCtx.fillRect(i * pw, seamY, pw, 3);
  }
  const woodTex = trackTex(finalizeColorTexture(woodC, maxAniso, 4, 4));
  const woodFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const darkWood = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(woodC, maxAniso, 1, 1)),
      color: 0x5c4230,
      roughness: 0.62,
      metalness: 0.06,
    })
  );

  // 2. Peeling Decayed Wallpaper
  const [wallC, wallCtx] = createCanvas(512, 512);
  wallCtx.fillStyle = '#36332c';
  wallCtx.fillRect(0, 0, 512, 512);
  // Vertical stripes & faded damask
  for (let x = 0; x < 512; x += 32) {
    wallCtx.fillStyle = x % 64 === 0 ? 'rgba(20, 18, 15, 0.28)' : 'rgba(72, 66, 56, 0.14)';
    wallCtx.fillRect(x, 0, 16, 512);
  }
  // Dampness / mold stains
  for (let s = 0; s < 30; s++) {
    const grad = wallCtx.createRadialGradient(
      Math.random() * 512,
      Math.random() * 512,
      4,
      Math.random() * 512,
      Math.random() * 512,
      65
    );
    grad.addColorStop(0, 'rgba(18, 16, 13, 0.45)');
    grad.addColorStop(1, 'rgba(18, 16, 13, 0)');
    wallCtx.fillStyle = grad;
    wallCtx.fillRect(0, 0, 512, 512);
  }
  // Wainscoting dark trim at bottom
  wallCtx.fillStyle = '#211811';
  wallCtx.fillRect(0, 405, 512, 107);
  wallCtx.fillStyle = '#3b2b1e';
  wallCtx.fillRect(0, 402, 512, 6);
  const wallTex = trackTex(finalizeColorTexture(wallC, maxAniso, 3, 1));
  const wallpaper = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  // 3. Basement Concrete / Stone Wall
  const [baseC, baseCtx] = createCanvas(512, 512);
  baseCtx.fillStyle = '#252829';
  baseCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 450; i++) {
    const v = 25 + Math.floor(Math.random() * 25);
    baseCtx.fillStyle = `rgba(${v},${v + 2},${v + 3},0.35)`;
    baseCtx.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 20, 4 + Math.random() * 14);
  }
  // Grime streaks down
  for (let i = 0; i < 20; i++) {
    baseCtx.fillStyle = 'rgba(10,12,11,0.35)';
    baseCtx.fillRect(Math.random() * 512, 0, 3 + Math.random() * 8, 180 + Math.random() * 300);
  }
  const basementWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(baseC, maxAniso, 2, 1)),
      roughness: 0.94,
      metalness: 0.05,
    })
  );

  // 4. Lab Grime Tiles
  const [labC, labCtx] = createCanvas(512, 512);
  labCtx.fillStyle = '#2b3233';
  labCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const tint = 38 + Math.floor(Math.random() * 12);
      labCtx.fillStyle = `rgb(${tint},${tint + 6},${tint + 7})`;
      labCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  const labWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(labC, maxAniso, 2, 1)),
      roughness: 0.65,
      metalness: 0.12,
    })
  );

  const labFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(labC, maxAniso, 4, 4)),
      color: 0x6f7a7c,
      roughness: 0.55,
      metalness: 0.15,
    })
  );

  // 5. Exterior Masonry Stone
  const [extC, extCtx] = createCanvas(512, 512);
  extCtx.fillStyle = '#222428';
  extCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * 64 + offset;
      const g = 28 + Math.floor(Math.random() * 18);
      extCtx.fillStyle = `rgb(${g},${g + 2},${g + 5})`;
      extCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  const exteriorStone = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(extC, maxAniso, 3, 2)),
      roughness: 0.92,
      metalness: 0.04,
    })
  );

  // 6. Forest Soil & Dead Grass
  const [forC, forCtx] = createCanvas(512, 512);
  forCtx.fillStyle = '#141914';
  forCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const g = 18 + Math.floor(Math.random() * 20);
    forCtx.fillStyle = `rgba(${g - 4},${g + 4},${g - 6},0.45)`;
    forCtx.fillRect(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 12, 4 + Math.random() * 12);
  }
  const forestGround = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(forC, maxAniso, 24, 24)),
      roughness: 0.96,
      metalness: 0.0,
    })
  );

  const stonePath = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(extC, maxAniso, 2, 6)),
      color: 0x5d626a,
      roughness: 0.9,
    })
  );

  const ceiling = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d1c1a,
      roughness: 0.95,
    })
  );

  const roofSlate = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.85,
      metalness: 0.08,
    })
  );

  const rustedIron = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b2a22,
      roughness: 0.72,
      metalness: 0.78,
    })
  );

  const brass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa88642,
      roughness: 0.35,
      metalness: 0.88,
    })
  );

  const disableTransmission = isSoftwareGl || quality === 'low';
  const glassWindow = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x99b8d4,
      metalness: 0.05,
      roughness: 0.15,
      transmission: disableTransmission ? 0 : 0.75,
      transparent: true,
      opacity: disableTransmission ? 0.32 : 0.88,
      ior: 1.5,
    })
  );

  // Blood stain decal
  const [bldC, bldCtx] = createCanvas(256, 256);
  const bGrad = bldCtx.createRadialGradient(128, 128, 10, 128, 128, 115);
  bGrad.addColorStop(0, 'rgba(92, 8, 8, 0.9)');
  bGrad.addColorStop(0.55, 'rgba(58, 4, 4, 0.65)');
  bGrad.addColorStop(1, 'rgba(30, 0, 0, 0)');
  bldCtx.fillStyle = bGrad;
  bldCtx.fillRect(0, 0, 256, 256);
  const bloodDecal = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(bldC, maxAniso)),
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Cobweb texture
  const [webC, webCtx] = createCanvas(256, 256);
  webCtx.strokeStyle = 'rgba(205, 208, 212, 0.38)';
  webCtx.lineWidth = 1.5;
  for (let a = 0; a <= 6; a++) {
    const ang = (a / 6) * (Math.PI / 2);
    webCtx.beginPath();
    webCtx.moveTo(0, 0);
    webCtx.lineTo(Math.cos(ang) * 250, Math.sin(ang) * 250);
    webCtx.stroke();
  }
  for (let r = 35; r <= 215; r += 36) {
    webCtx.beginPath();
    for (let a = 0; a <= 6; a++) {
      const ang = (a / 6) * (Math.PI / 2);
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (a === 0) webCtx.moveTo(px, py);
      else webCtx.lineTo(px, py);
    }
    webCtx.stroke();
  }
  const cobweb = trackMat(
    new THREE.MeshBasicMaterial({
      map: trackTex(finalizeColorTexture(webC, maxAniso)),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Dust particle texture
  const [dustC, dustCtx] = createCanvas(64, 64);
  const dGrad = dustCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  dGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
  dGrad.addColorStop(1, 'rgba(255,255,255,0)');
  dustCtx.fillStyle = dGrad;
  dustCtx.fillRect(0, 0, 64, 64);
  const dustTex = trackTex(finalizeColorTexture(dustC, maxAniso)) as THREE.CanvasTexture;

  // Moth-eaten crimson Persian carpet
  const [carC, carCtx] = createCanvas(512, 512);
  carCtx.fillStyle = '#3c1416';
  carCtx.fillRect(0, 0, 512, 512);
  carCtx.strokeStyle = '#6c4f28';
  carCtx.lineWidth = 18;
  carCtx.strokeRect(24, 24, 464, 464);
  carCtx.strokeStyle = '#250b0c';
  carCtx.lineWidth = 6;
  carCtx.strokeRect(48, 48, 416, 416);
  const carpet = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(carC, maxAniso)),
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const bathroomTile = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(labC, maxAniso, 3, 3)),
      color: 0x8ea0a3,
      roughness: 0.45,
      metalness: 0.08,
    })
  );

  const fabricBed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x433b35,
      roughness: 0.92,
    })
  );

  const paperNote = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9ceb2,
      roughness: 0.88,
      emissive: 0x1a150e,
    })
  );

  // 4 Family Portraits for Painting Order Puzzle
  const portraitData = [
    { title: '1972', sub: 'THE ESTATE', bg: '#222b24', fig: '#445548' },
    { title: '1978', sub: 'ARTHUR & CLARA', bg: '#2f2222', fig: '#785a4a' },
    { title: '1982', sub: 'YOUNG LILY', bg: '#262333', fig: '#686175' },
    { title: '1986', sub: 'FINAL AUTUMN', bg: '#1c1816', fig: '#522222' },
  ];
  const portraitTextures = portraitData.map((p) => {
    const [pc, pctx] = createCanvas(256, 320);
    pctx.fillStyle = p.bg;
    pctx.fillRect(0, 0, 256, 320);
    // Silhouette
    pctx.fillStyle = p.fig;
    pctx.beginPath();
    pctx.arc(128, 118, 44, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillRect(72, 168, 112, 110);
    // Vignette
    pctx.strokeStyle = '#5a4320';
    pctx.lineWidth = 14;
    pctx.strokeRect(7, 7, 242, 306);
    pctx.fillStyle = 'rgba(220,205,175,0.85)';
    pctx.font = 'bold 22px serif';
    pctx.textAlign = 'center';
    pctx.fillText(p.title, 128, 295);
    return trackTex(finalizeColorTexture(pc, maxAniso)) as THREE.CanvasTexture;
  });

  // Clock Face
  const [clkC, clkCtx] = createCanvas(256, 256);
  clkCtx.fillStyle = '#ddd3bd';
  clkCtx.beginPath();
  clkCtx.arc(128, 128, 120, 0, Math.PI * 2);
  clkCtx.fill();
  clkCtx.strokeStyle = '#2d2015';
  clkCtx.lineWidth = 10;
  clkCtx.stroke();
  clkCtx.fillStyle = '#1b140e';
  clkCtx.font = 'bold 20px serif';
  clkCtx.textAlign = 'center';
  clkCtx.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) {
    const ang = (h / 12) * Math.PI * 2 - Math.PI / 2;
    clkCtx.fillText(String(h), 128 + Math.cos(ang) * 88, 128 + Math.sin(ang) * 88);
  }
  const clockFaceTexture = trackTex(finalizeColorTexture(clkC, maxAniso)) as THREE.CanvasTexture;

  // Bookshelf Spines
  const [bkC, bkCtx] = createCanvas(256, 256);
  bkCtx.fillStyle = '#1a110b';
  bkCtx.fillRect(0, 0, 256, 256);
  const bookColors = ['#4d1e1e', '#1e3528', '#2c2540', '#4f3b21', '#382a23', '#222b33'];
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    bkCtx.fillStyle = '#2e1d11';
    bkCtx.fillRect(0, y + 56, 256, 8);
    let x = 4;
    while (x < 244) {
      const bw = 10 + Math.floor(Math.random() * 14);
      const bh = 42 + Math.floor(Math.random() * 12);
      bkCtx.fillStyle = bookColors[Math.floor(Math.random() * bookColors.length)];
      bkCtx.fillRect(x, y + (56 - bh), bw - 1, bh);
      x += bw;
    }
  }
  const bookshelfTexture = trackTex(finalizeColorTexture(bkC, maxAniso)) as THREE.CanvasTexture;

  // Curtain fabric (tattered velvet folds)
  const [curC, curCtx] = createCanvas(256, 256);
  curCtx.fillStyle = '#331417';
  curCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    const grad = curCtx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, 'rgba(12, 4, 6, 0.55)');
    grad.addColorStop(0.5, 'rgba(84, 30, 36, 0.25)');
    grad.addColorStop(1, 'rgba(12, 4, 6, 0.55)');
    curCtx.fillStyle = grad;
    curCtx.fillRect(x, 0, 24, 256);
  }
  const curtain = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(curC, maxAniso)),
      roughness: 0.94,
      side: THREE.DoubleSide,
    })
  );

  const dustySheet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d887e,
      roughness: 0.96,
    })
  );

  // Laboratory chalkboard with resonance equations
  const [chkC, chkCtx] = createCanvas(512, 256);
  chkCtx.fillStyle = '#151c19';
  chkCtx.fillRect(0, 0, 512, 256);
  chkCtx.strokeStyle = '#3b2b1d';
  chkCtx.lineWidth = 14;
  chkCtx.strokeRect(7, 7, 498, 242);
  chkCtx.fillStyle = 'rgba(215, 224, 212, 0.72)';
  chkCtx.font = '18px monospace';
  chkCtx.fillText('PROJECT LAZARUS // RESONANCE COIL', 28, 48);
  chkCtx.font = '15px monospace';
  chkCtx.fillText('Ψ(t) = Σ α_n · e^(-i E_n t / ħ)', 28, 92);
  chkCtx.fillText('ANCHOR FREQ: 46.0 Hz — DO NOT UNSEAL', 28, 128);
  chkCtx.strokeStyle = 'rgba(195, 110, 110, 0.65)';
  chkCtx.lineWidth = 2;
  chkCtx.beginPath();
  chkCtx.arc(390, 145, 58, 0, Math.PI * 2);
  chkCtx.stroke();
  const chalkboard = trackMat(
    new THREE.MeshStandardMaterial({
      map: trackTex(finalizeColorTexture(chkC, maxAniso)),
      roughness: 0.92,
    })
  );

  // Diagonal cold moonlight volumetric shaft
  const [mbC, mbCtx] = createCanvas(128, 256);
  const mbGrad = mbCtx.createLinearGradient(0, 0, 0, 256);
  mbGrad.addColorStop(0, 'rgba(145, 185, 235, 0.24)');
  mbGrad.addColorStop(0.65, 'rgba(115, 155, 210, 0.08)');
  mbGrad.addColorStop(1, 'rgba(115, 155, 210, 0)');
  mbCtx.fillStyle = mbGrad;
  mbCtx.fillRect(0, 0, 128, 256);
  const moonBeam = trackMat(
    new THREE.MeshBasicMaterial({
      map: trackTex(finalizeColorTexture(mbC, maxAniso)),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  return {
    woodFloor,
    darkWood,
    wallpaper,
    basementWall,
    labWall,
    labFloor,
    ceiling,
    exteriorStone,
    forestGround,
    stonePath,
    roofSlate,
    rustedIron,
    brass,
    glassWindow,
    bloodDecal,
    cobweb,
    dustTex,
    carpet,
    bathroomTile,
    fabricBed,
    paperNote,
    portraitTextures,
    clockFaceTexture,
    bookshelfTexture,
    curtain,
    dustySheet,
    chalkboard,
    moonBeam,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
