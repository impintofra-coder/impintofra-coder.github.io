// Scena 3D guidata dallo scroll: costata cruda → brace → salto → tagliere → mannaia.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import rawUrl from './tex/raw.jpg';
import cookUrl from './tex/cook.jpg';
import cutUrl from './tex/cut.jpg';
import bumpUrl from './tex/bump.jpg';
import woodUrl from './tex/wood.jpg';

const HL = 1.5, T = 0.36, N = 3.2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
// Profilo della bistecca (le texture sono calcolate con le stesse formule)
const W = s => 1.04 * Math.max(1 - Math.abs(s) ** 2.7, 0) ** (1 / 2.3) * (1 + 0.10 * s);
const CY = s => 0.10 * Math.sin(s * 2.2 + 0.4);
const TH = s => T * Math.max(1 - Math.abs(s) ** 7, 0) ** (1 / 2.6);
const angles = (() => {
  const M = 4000, len = [0], th = [0]; let py = 1, pz = 0;
  for (let i = 1; i <= M; i++) {
    const a = Math.PI * i / M, y = spow(Math.cos(a), 2 / N), z = T * Math.abs(Math.sin(a)) ** (2 / N);
    len.push(len[i - 1] + Math.hypot(y - py, z - pz)); th.push(a); py = y; pz = z;
  }
  return (n) => { const out = []; let j = 0; for (let i = 0; i <= n; i++) { const t = len[M] * i / n; while (j < M && len[j] < t) j++; out.push(th[j]); } return out; };
})();

function sliceGeometry(x0, x1) {
  const NV = 44, ang = angles(NV), NX = Math.max(6, Math.round((x1 - x0) * 26)) + (x1 >= HL || x0 <= -HL ? 18 : 0);
  const pos = [], uv = [], idx = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NX; i++) {
      // più suddivisioni verso le estremità arrotondate
      let k = i / NX;
      if (x1 >= HL) k = Math.sin(k * Math.PI / 2) ** 1.0; else if (x0 <= -HL) k = 1 - Math.cos(k * Math.PI / 2);
      const x = x0 + (x1 - x0) * k;
      const s = clamp(x / HL, -0.99999, 0.99999);
      for (let j = 0; j <= NV; j++) {
        const a = ang[j];
        pos.push(s * HL, CY(s) + W(s) * spow(Math.cos(a), 2 / N), side * TH(s) * Math.abs(Math.sin(a)) ** (2 / N));
        uv.push((s + 1) / 2, 1 - j / NV);
      }
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NV; j++) {
      const a = base + i * (NV + 1) + j, b = a + NV + 1;
      if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skin.setIndex(idx); skin.computeVertexNormals();
  // facce di taglio
  const cp = [], cu = [], ci = [], cn = [];
  for (const [x, dir] of [[x0, -1], [x1, 1]]) {
    if (Math.abs(x) > HL * 0.985) continue;
    const s = x / HL, b = cp.length / 3, K = 72;
    cp.push(x, CY(s), 0); cu.push(0.5, 0.5); cn.push(dir, 0, 0);
    for (let k = 0; k <= K; k++) {
      const a = 2 * Math.PI * k / K, cy = spow(Math.cos(a), 2 / N), cz = spow(Math.sin(a), 2 / N);
      cp.push(x, CY(s) + W(s) * cy, TH(s) * cz); cu.push(cy / 2 + 0.5, cz / 2 + 0.5); cn.push(dir, 0, 0);
      if (k) dir > 0 ? ci.push(b, b + k, b + k + 1) : ci.push(b, b + k + 1, b + k);
    }
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  cap.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2));
  cap.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
  cap.setIndex(ci);
  return { skin, cap };
}

function boneGeometry() {
  const pts = [], NX = 60, NV = 22, pos = [], idx = [], uv = [];
  for (let i = 0; i <= NX; i++) {
    const t = i / NX, x = -1.18 - 3.05 * t;
    let r = 0.21 - 0.055 * Math.sin(t * Math.PI * 0.9) + 0.09 * ss(0.84, 0.95, t);
    r *= Math.sqrt(clamp(1 - ss(0.955, 1.0, t) * 0.999));
    r *= 1 + 0.03 * Math.sin(t * 31) + 0.02 * Math.sin(t * 57 + 1);
    const cy = 0.02 + 0.34 * Math.sin(t * Math.PI * 0.62) ** 2 - 0.05, cz = 0.02 * Math.sin(t * 9);
    for (let j = 0; j <= NV; j++) {
      const a = 2 * Math.PI * j / NV;
      pos.push(x, cy + Math.cos(a) * r * 1.3, cz + Math.sin(a) * r * 0.78); uv.push(t * 3, j / NV);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

const NOISE = `
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

export async function createScene(canvas, logoPath) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d0709);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  const loader = new THREE.TextureLoader();
  const tx = async (u, srgb = true) => { const t = await loader.loadAsync(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [raw, cook, cut, bump, wood] = await Promise.all([tx(rawUrl), tx(cookUrl), tx(cutUrl), tx(bumpUrl, false), tx(woodUrl)]);
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;

  // luci
  const key = new THREE.SpotLight(0xffe2c4, 130, 40, 0.5, 0.7, 2);
  key.position.set(-4.5, 9, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 6;
  key.shadow.camera.near = 3; key.shadow.camera.far = 20;
  const rim = new THREE.DirectionalLight(0xff5a35, 1.6); rim.position.set(5, 3, -6);
  const fire = new THREE.PointLight(0xff6a1a, 0, 12, 1.6); fire.position.set(0, -0.4, 0.4);
  scene.add(key, key.target, rim, fire);

  // carne: miscela crudo → cotto, separata per le due facce
  const U = { uCook: { value: cook }, uA: { value: 0 }, uB: { value: 0 } };
  const skinMat = new THREE.MeshPhysicalMaterial({ map: raw, bumpMap: bump, bumpScale: 0.8, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  skinMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform sampler2D uCook;uniform float uA,uB;float gC;${NOISE}`)
      .replace('#include <map_fragment>', `
        vec3 rw=texture2D(map,vMapUv).rgb, ck=texture2D(uCook,vMapUv).rgb;
        float nz=fb(vP.xy*2.6+vP.z*3.);
        float side=smoothstep(-.34,.34,vP.z);
        float amt=mix(uB,uA,side);
        gC=smoothstep(nz*.75,nz*.75+.28,amt*1.05);
        diffuseColor.rgb*=mix(mix(rw,rw*vec3(.72,.5,.42)+vec3(.05,.03,.02),smoothstep(0.,.5,amt)),ck,gC);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.5,gC);');
  };
  const cutMat = new THREE.MeshPhysicalMaterial({ map: cut, color: 0xc9958c, roughness: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.3 });
  const boneU = { uA: U.uA };
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe9d3b4, roughness: 0.55 });
  boneMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, boneU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform float uA;${NOISE}`)
      .replace('#include <map_fragment>', `
        float n=fb(vP.xy*vec2(2.,7.)+vP.z*4.), m=fb(vP.xy*5.+3.);
        vec3 c=mix(vec3(.60,.42,.28),vec3(.86,.72,.54),n*1.3);
        c=mix(c,vec3(.42,.06,.05),smoothstep(-1.95,-1.1,vP.x+m*.6)*.75);
        c=mix(c,vec3(.17,.07,.03),uA*smoothstep(.30,.72,m+.25*smoothstep(-2.4,-1.2,vP.x)));
        diffuseColor.rgb=c;`);
  };

  // fette
  const cuts = [-1.16, -0.74, -0.32, 0.10, 0.52, 0.94];
  const steak = new THREE.Group(), slices = [];
  const edges = [-HL, ...cuts, HL];
  for (let i = 0; i < edges.length - 1; i++) {
    const { skin, cap } = sliceGeometry(edges[i], edges[i + 1]);
    const g = new THREE.Group(), mid = (edges[i] + edges[i + 1]) / 2;
    const a = new THREE.Mesh(skin, skinMat), b = new THREE.Mesh(cap, cutMat);
    for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; m.position.x = -mid; g.add(m); }
    b.visible = false; g.userData = { mid, cap: b }; g.position.x = mid; steak.add(g); slices.push(g);
  }
  const bone = new THREE.Mesh(boneGeometry(), boneMat); bone.castShadow = bone.receiveShadow = true;
  bone.position.x = -slices[0].userData.mid; slices[0].add(bone);
  const pose = new THREE.Group(); pose.add(steak); scene.add(pose);

  // griglia e brace
  const grill = new THREE.Group(); scene.add(grill);
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2523, metalness: 0.85, roughness: 0.42 });
  const barG = new THREE.CylinderGeometry(0.055, 0.055, 9, 10);
  const bars = new THREE.InstancedMesh(barG, steel, 23), mt = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  for (let i = 0; i < 23; i++) { mt.compose(new THREE.Vector3((i - 11) * 0.42, -T - 0.06, 0), q, new THREE.Vector3(1, 1, 1)); bars.setMatrixAt(i, mt); }
  bars.castShadow = bars.receiveShadow = true; grill.add(bars);
  const crossG = new THREE.CylinderGeometry(0.07, 0.07, 9.7, 10); for (const z of [-3.2, 3.2]) { const c = new THREE.Mesh(crossG, steel); c.rotation.z = Math.PI / 2; c.position.set(0, -T - 0.17, z); grill.add(c); }
  const FU = { t: { value: 0 }, k: { value: 0 } };
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(12, 10, 1, 1), new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,k;${NOISE}
      void main(){vec2 p=v*2.1;vec2 i=floor(p);float d=9.,d2=9.;vec2 id;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=i+vec2(a,b);vec2 o=g+.5+.42*(vec2(h(g),h(g+9.))-.5)*2.;float l=length(p-o);if(l<d){d2=d;d=l;id=g;}else if(l<d2)d2=l;}
      float e=d2-d;float heat=fb(v*1.1+vec2(0.,t*.12));heat=smoothstep(.25,.75,heat+.22*sin(t*1.3+h(id)*6.));
      vec3 coal=vec3(.035,.02,.018)+vec3(.05)*h(id+3.)*smoothstep(.1,.5,e);
      vec3 glow=mix(vec3(.75,.07,.01),vec3(1.,.36,.06),heat);
      e+=.28*(fb(v*7.)-.5);float g=(1.-smoothstep(.0,.34,e))*(.18+heat*.95)+heat*heat*.5*h(id+1.);
      float m=1.-smoothstep(2.6,4.9,length(v*vec2(.82,1.05)));
      gl_FragColor=vec4(coal+glow*g*1.05*k,m*smoothstep(0.,.35,k));}` }));
  bed.rotation.x = -Math.PI / 2; bed.position.y = -1.25; grill.add(bed);
  const flameMat = new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float seed;varying vec2 v;varying float s;void main(){v=uv;s=seed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;varying float s;uniform float t,k;${NOISE}
      void main(){vec2 p=vec2(v.x*2.6+s*13.,v.y*1.7-t*(1.5+s*.6));float n=fb(p)+.45*fb(p*2.3-vec2(0.,t*1.4));
      float w=1.-abs(v.x*2.-1.);float sh=n*1.25*smoothstep(0.,.6,w)-v.y*(1.75-.75*k);
      float a=smoothstep(.12,.55,sh)*smoothstep(0.,.08,v.y)*smoothstep(0.,.25,w);
      vec3 c=mix(vec3(.85,.09,.01),vec3(1.,.55,.12),smoothstep(.2,.65,sh));c=mix(c,vec3(1.,.9,.55),smoothstep(.6,1.,sh));
      gl_FragColor=vec4(c,a*k*.62);}` });
  const flames = new THREE.Group(); grill.add(flames);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(2.7, 2.9); g.translate(0, 1.45, 0);
    g.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(4).fill(i * 0.37 % 1), 1));
    const m = new THREE.Mesh(g, flameMat); m.position.set(((i * 5) % 9 - 4) * 0.78, -1.3, i % 3 === 0 ? 1.15 : i % 3 === 1 ? -0.5 : -1.55); flames.add(m);
  }
  // scintille
  const NS = 150, sp = new Float32Array(NS * 3), sr = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { sp[i * 3] = (Math.random() - 0.5) * 7; sp[i * 3 + 1] = Math.random(); sp[i * 3 + 2] = (Math.random() - 0.5) * 5; sr[i] = Math.random(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('r', new THREE.BufferAttribute(sr, 1));
  const SU = { t: FU.t, k: { value: 0 }, px: { value: 1 } };
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: SU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float r;uniform float t,px;varying float a;void main(){float l=fract(position.y+t*(.10+.16*r));vec3 p=vec3(position.x+sin(t*1.3+r*40.)*.35*l,-1.1+l*5.6,position.z+cos(t+r*30.)*.3*l);a=(1.-l)*smoothstep(0.,.06,l);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(10.+22.*r*r)/-m.z;}',
    fragmentShader: 'uniform float k;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.5,.15,smoothstep(.5,.05,d)*a*k);}' }));
  sparks.frustumCulled = false; scene.add(sparks);

  // tagliere
  const board = new THREE.Group(); scene.add(board);
  const bs = new THREE.Shape(), bw = 4.7, bh = 2.1, br = 0.42;
  bs.moveTo(-bw + br, -bh); bs.lineTo(bw - br, -bh); bs.quadraticCurveTo(bw, -bh, bw, -bh + br); bs.lineTo(bw, bh - br); bs.quadraticCurveTo(bw, bh, bw - br, bh); bs.lineTo(-bw + br, bh); bs.quadraticCurveTo(-bw, bh, -bw, bh - br); bs.lineTo(-bw, -bh + br); bs.quadraticCurveTo(-bw, -bh, -bw + br, -bh);
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.34, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 });
  wood.repeat.set(0.13, 0.2);
  const bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62 })); bm.rotation.x = -Math.PI / 2; bm.position.y = -T - 0.41; bm.receiveShadow = true; board.add(bm);

  // mannaia con il logo inciso
  const cl = new THREE.Group(); scene.add(cl);
  const blade = new THREE.Shape(); blade.moveTo(-1.35, 0); blade.quadraticCurveTo(0, -0.1, 1.45, 0.02); blade.lineTo(1.5, 1.32); blade.quadraticCurveTo(0, 1.42, -1.3, 1.36); blade.lineTo(-1.35, 0);
  const hole = new THREE.Path(); hole.absarc(-1.02, 1.08, 0.12, 0, Math.PI * 2, true); blade.holes.push(hole);
  const bladeG = new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.018, bevelSegments: 2 }); bladeG.translate(0, 0, -0.015);
  const bladeM = new THREE.Mesh(bladeG, new THREE.MeshStandardMaterial({ color: 0xf0ece6, metalness: 1, roughness: 0.2, envMapIntensity: 3 })); bladeM.castShadow = true;
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 420; const cx = lc.getContext('2d');
  cx.scale(2.6, 2.6); cx.translate(-101, -22); cx.fillStyle = '#2a0c0c'; cx.fill(new Path2D(logoPath), 'evenodd');
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4;
  const lm = new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const f of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.7), lm); m.position.set(0.12, 0.66, f * 0.037); if (f < 0) m.rotation.y = Math.PI; cl.add(m); }
  const hs = new THREE.Shape(); hs.moveTo(0, -0.17); hs.bezierCurveTo(0.6, -0.12, 1.1, -0.24, 1.75, -0.2); hs.quadraticCurveTo(1.98, 0, 1.78, 0.2); hs.bezierCurveTo(1.1, 0.14, 0.6, 0.22, 0, 0.17); hs.lineTo(0, -0.17);
  const hG = new THREE.ExtrudeGeometry(hs, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 5 }); hG.translate(1.46, 1.1, -0.06);
  const hM = new THREE.Mesh(hG, new THREE.MeshStandardMaterial({ color: 0x3a1712, roughness: 0.45 })); hM.castShadow = true;
  const rv = new THREE.MeshStandardMaterial({ color: 0xd8b98a, metalness: 1, roughness: 0.3 });
  for (const x of [1.85, 2.35, 2.85]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 14), rv); r.rotation.x = Math.PI / 2; r.position.set(x, 1.1, 0); cl.add(r); }
  cl.add(bladeM, hM); cl.rotation.order = 'YXZ';

  // logo grande dietro la costata, nella prima schermata
  const hc = document.createElement('canvas'); hc.width = 2048; hc.height = 800; const hx = hc.getContext('2d');
  hx.scale(5.2, 5.2); hx.translate(-100.5, -23); hx.fillStyle = '#fff1dd'; hx.fill(new Path2D(logoPath), 'evenodd');
  const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace; ht.anisotropy = 8;
  const hero = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1), new THREE.MeshBasicMaterial({ map: ht, transparent: true, toneMapped: false, depthWrite: false })); hero.position.z = -2.4; scene.add(hero);

  let vw = 1, vh = 1, asp = 1;
  function resize() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; asp = vw / vh;
    const pr = Math.min(devicePixelRatio || 1, vw < 700 ? 2 : 1.6);
    renderer.setPixelRatio(pr); renderer.setSize(vw, vh, false); SU.px.value = pr * vh / 160; camera.aspect = asp; camera.updateProjectionMatrix();
  }
  const E3 = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
  const flat = E3(-Math.PI / 2, 0, 0), yawQ = new THREE.Quaternion(), rollQ = new THREE.Quaternion(), qa = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), c1 = new THREE.Vector3(), l1 = new THREE.Vector3();

  function render(p, time) {
    const port = clamp((1.15 - asp) / 0.55);              // 0 = orizzontale, 1 = telefono
    FU.t.value = time;
    // p: 0 hero · .10-.22 si adagia · .22-.40 brace · .40-.54 salto · .56-.66 tagliere · .68-.90 mannaia · 1 finale
    const lay = ss(0.07, 0.2, p), jump = clamp((p - 0.38) / 0.16), mv = clamp((p - 0.57) / 0.1);
    const heroQ = E3(-0.12, 0.35 * Math.sin(time * 0.45) + p * 2.2, -Math.PI / 2 + mix(0.42, 0.12, port));
    const gyaw = mix(0.32, -0.92, port), yaw = mix(gyaw, mix(-0.62, -0.92, port), ss(0.565, 0.68, p));
    yawQ.setFromAxisAngle(Y, yaw); rollQ.setFromAxisAngle(X, Math.PI * 3 * ss(0.02, 0.98, jump));
    qa.copy(yawQ).multiply(flat).multiply(rollQ);
    pose.quaternion.copy(heroQ).slerp(qa, lay);
    const h1 = Math.sin(Math.PI * jump) * 2.5, h2 = Math.sin(Math.PI * mv) * 0.9;
    const heroPos = [mix(1.9, 0.1, port), mix(0.15, 1.25, port), 0];
    const drop = 1.1 * Math.sin(Math.PI * lay) * (1 - lay * 0.2);
    pose.position.set(mix(heroPos[0], 0, lay), mix(heroPos[1], 0, lay) + drop + h1 + h2, 0);
    // la bistecca è centrata tra carne e osso
    const off = mix(mix(1.15, 1.25, port), mix(0.75, 0.55, port), lay) * (1 - ss(0.6, 0.7, p) * 0.9);
    steak.position.set(off, 0, 0);
    U.uB.value = ss(0.21, 0.385, p); U.uA.value = ss(0.5, 0.57, p) * 1;

    // griglia → tagliere
    const away = ss(0.565, 0.68, p);
    grill.position.set(-away * 13, -(1 - ss(0.05, 0.19, p)) * 5, 0); grill.rotation.y = gyaw; grill.visible = p > 0.04 && away < 0.999;
    board.position.set((1 - away) * 14, 0, 0); board.rotation.y = yaw; board.visible = away > 0.001;
    const burn = ss(0.12, 0.22, p) * (1 - away), flare = burn * (0.45 + 0.35 * ss(0.22, 0.34, p) + 0.35 * Math.sin(Math.PI * jump));
    FU.k.value = burn > 0 ? mix(burn, flare, 0.75) : 0; flames.children.forEach(f => { f.lookAt(camera.position.x, f.getWorldPosition(c1).y, camera.position.z); });
    fire.intensity = 34 * burn * (0.82 + 0.18 * Math.sin(time * 11) * Math.sin(time * 7.3)); fire.position.x = grill.position.x;
    SU.k.value = 0.35 * (1 - ss(0.6, 0.7, p)) + 0.65 * burn;

    // taglio: dall'estremità verso l'osso
    const C0 = 0.70, CS = 0.035, n = cuts.length;
    const fallen = [];
    for (let k = 0; k < n; k++) fallen[k] = ss(C0 + CS * k + CS * 0.5, C0 + CS * k + CS * 1.25, p);
    const open = ss(C0 + CS * n, 0.96, p);
    slices.forEach((g, i) => {
      const { mid, cap } = g.userData;
      const f = i === 0 ? fallen[n - 1] : fallen[n - i];      // la punta cade per prima
      cap.visible = p > C0;
      let x = mid, ry = 0, z = 0;
      if (i > 0) { const j = i - 1; x = mix(mid, -0.86 + j * 0.56, f); ry = f * 0.92; z = -f * 0.02 - 0.0; }
      else { x = mid - f * (0.55 + 0.25 * open); }
      g.position.set(x, i === 0 ? f * 0.1 : (i % 2 ? 1 : -1) * 0.05 * f, z); g.rotation.y = ry; g.rotation.z = i === 0 ? f * 0.12 : (i % 2 ? 0.05 : -0.04) * f;
    });
    // mannaia
    const on = ss(0.655, 0.7, p) * (1 - ss(C0 + CS * n + 0.01, C0 + CS * n + 0.06, p));
    cl.visible = on > 0.001;
    if (cl.visible) {
      const kf = clamp((p - C0) / CS, 0, n - 0.001), k = Math.floor(kf), f = kf - k;
      const cur = cuts[n - 1 - k], nxt = cuts[Math.max(0, n - 2 - k)];
      const sx = mix(cur, nxt, ss(0.72, 1, f));
      const up = p < C0 ? 1.5 : f < 0.42 ? 1.5 * (1 - (f / 0.42) ** 3) : f < 0.6 ? 0 : 1.5 * ss(0.6, 1, f);
      const v = new THREE.Vector3(sx + off, 0, 0).applyAxisAngle(Y, yaw);
      cl.position.set(v.x, -T + 0.03 + up + (1 - on) * 5, v.z);
      cl.rotation.set(0, yaw - Math.PI / 2, up * 0.16);
    }

    // camera
    const fit = mix(1, 1.0, port), d0 = mix(13.2, 16.6, port);
    cam.set(0, 0.2, d0); look.set(0, 0, 0);
    const g = ss(0.08, 0.22, p); c1.set(mix(0.6, 0.2, port), mix(4.3, 6.6, port), mix(9.0, 10.4, port) * fit); l1.set(0, mix(0.25, 0.1, port), 0);
    cam.lerp(c1, g); look.lerp(l1, g);
    const air = Math.sin(Math.PI * jump); cam.y -= air * 1.9; cam.z += air * 1.6; look.y += air * 1.15;
    const b = ss(0.58, 0.7, p); c1.set(mix(-0.7, 0.6, port), mix(5.8, 8.2, port), mix(8.4, 9.6, port)); l1.set(mix(-2.0, 0.1, port), mix(0.35, 0.35, port), 0); cam.lerp(c1, b); look.lerp(l1, b);
    const hv = 2 * (d0 + 2.4) * Math.tan(camera.fov * Math.PI / 360) * asp, hw = Math.min(hv * mix(0.94, 0.98, port), 15);
    hero.scale.setScalar(hw / 2.56); hero.position.y = mix(0.2, 1.3, port) + ss(0.02, 0.16, p) * 7; hero.visible = p < 0.17;
    const e = ss(0.9, 1, p); c1.set(mix(0.2, 0.5, port), mix(5.4, 7.6, port), mix(6.9, 9.4, port)); l1.set(mix(-1.7, 0.15, port), mix(0.25, 0.75, port), 0.1); cam.lerp(c1, e); look.lerp(l1, e);
    camera.position.copy(cam); camera.lookAt(look);
    renderer.render(scene, camera);
  }
  resize();
  return { render, resize };
}
