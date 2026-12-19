// 캠프 게임 요소의 3D 표시 — 길 위의 별 15개와 숨은 황금 별 5개.
// 서버(patrickdfg/codemaru-platform worker/wol-camp-game.js)가 welcome 으로 내려 주는 좌표(stars·goldens)를 그대로 쓴다.
// 별 중심은 지면 높이 groundHeight(x, z) + 1.1m. world-view 가 반경 3.2m 안에 들면 { t:'collect', kind, id } 를 보내고,
// 서버가 collected(ok) 를 돌려주면 그때 팡 하고 사라진다(pop). 이미 모은 별은 setCollected 로 숨긴다.
import * as THREE from 'three';
import { groundHeight } from '../js/map.js';

const STAR_HEIGHT = 1.1;   // 별 중심 높이 = 지면 + 1.1m
const POP_SECONDS = 0.45;  // 주운 별이 팡 터지며 사라지는 시간
const TRAIL_Y = 0.14;      // 별 아래 반짝 링을 지면에서 띄우는 높이(포장 길 surface = 지면 + 0.05 위)

let glowTexture = null;
function glowTex() {
  if (glowTexture) return glowTexture;
  const size = 128, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,.82)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

// 별 모양을 XY 평면에 그리고 두께 있게 압출한다(가운데가 원점).
function starGeometry(points, outer, inner, depth) {
  const shape = new THREE.Shape();
  const n = points * 2;
  for (let i = 0; i < n; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (i * Math.PI) / points;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: depth * 0.22, bevelSize: depth * 0.2, bevelSegments: 2, curveSegments: 1
  });
  geo.center();
  return geo;
}

function ringGeometry(inner, outer, segments) {
  const geo = new THREE.RingGeometry(inner, outer, segments);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// 별마다 재질은 따로 둔다(팡 터질 때 하나씩 흐려져야 하므로). 모양(지오메트리)은 함께 쓴다.
const GEO = {
  trailStar: starGeometry(4, 0.42, 0.17, 0.13),   // 다이아몬드 별(4꼭지)
  trailGem: new THREE.OctahedronGeometry(0.15),
  trailRing: ringGeometry(0.5, 0.68, 44),
  goldStar: starGeometry(5, 0.62, 0.27, 0.18),    // 황금 별(5꼭지, 더 큼)
  goldInner: starGeometry(5, 0.34, 0.15, 0.26),   // 앞뒤로 살짝 솟은 밝은 속별
  goldGem: new THREE.OctahedronGeometry(0.16),
  goldRing: ringGeometry(0.78, 1.06, 52),
  goldOrbit: new THREE.TorusGeometry(0.95, 0.024, 6, 44)
};

function makeGlow(color, opacity, scale) {
  const mat = new THREE.SpriteMaterial({
    map: glowTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(scale);
  return sprite;
}

function standard(color, emissive, intensity, roughness = 0.32, metalness = 0.25) {
  return new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: intensity, roughness, metalness, transparent: true
  });
}

function basicAdditive(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false
  });
}

function buildTrail(entry) {
  const group = new THREE.Group();
  group.position.set(entry.x, entry.y, entry.z);
  const spin = new THREE.Group();
  const bodyMat = standard(0xffd84a, 0xffa800, 0.55);
  const gemMat = standard(0x7fe6ff, 0x2ec8ff, 1.0, 0.2, 0.1);
  const body = new THREE.Mesh(GEO.trailStar, bodyMat);
  const gem = new THREE.Mesh(GEO.trailGem, gemMat);
  spin.add(body, gem);

  const glow = makeGlow(0xfff0a0, 0.72, 1.65);
  const ringMat = basicAdditive(0x9fe9ff, 0.58);
  const ring = new THREE.Mesh(GEO.trailRing, ringMat);
  ring.position.y = -(STAR_HEIGHT - TRAIL_Y);
  ring.renderOrder = 3;
  group.add(glow, ring, spin);

  entry.group = group;
  entry.spin = spin;
  entry.glow = glow; entry.glowBase = 0.72;
  entry.ring = ring; entry.ringBase = 0.58;
  entry.mats = [bodyMat, gemMat, glow.material, ringMat];
  entry.baseOp = [1, 1, 0.72, 0.58];
  entry.spinSpeed = 2.2;
}

function buildGold(entry) {
  const group = new THREE.Group();
  group.position.set(entry.x, entry.y, entry.z);
  const bob = new THREE.Group();
  const spin = new THREE.Group();
  const bodyMat = standard(0xffbb22, 0xff8c00, 0.78, 0.28, 0.35);
  const innerMat = standard(0xfff3b0, 0xffe066, 0.82, 0.24, 0.3);
  const gemMat = standard(0xfff1c0, 0xffd24a, 0.9, 0.18, 0.15);
  const body = new THREE.Mesh(GEO.goldStar, bodyMat);
  const inner = new THREE.Mesh(GEO.goldInner, innerMat);
  const gem = new THREE.Mesh(GEO.goldGem, gemMat);
  spin.add(body, inner, gem);

  const glow = makeGlow(0xffd76a, 0.95, 2.85);
  bob.add(glow, spin);

  const orbitMat = basicAdditive(0xffe28a, 0.72);
  const orbit = new THREE.Mesh(GEO.goldOrbit, orbitMat);
  orbit.rotation.x = Math.PI / 2 - 0.42;
  orbit.renderOrder = 4;
  bob.add(orbit);

  const sparkles = [];
  for (let i = 0; i < 4; i++) {
    const sprite = makeGlow(0xfff6c0, 0.8, 0.42);
    sprite.renderOrder = 5;
    bob.add(sprite);
    sparkles.push({
      sprite, r: 0.78 + (i % 2) * 0.24, speed: 1.1 + (i % 2) * 0.35,
      ph: (i / 4) * Math.PI * 2 + 0.6, y: -0.22 + (i % 3) * 0.24, size: 0.34 + (i % 2) * 0.12
    });
  }

  const ringMat = basicAdditive(0xffd76a, 0.68);
  const ring = new THREE.Mesh(GEO.goldRing, ringMat);
  ring.position.y = -(STAR_HEIGHT - TRAIL_Y);
  ring.renderOrder = 3;
  group.add(bob, ring);

  entry.group = group;
  entry.bob = bob;
  entry.spin = spin;
  entry.glow = glow; entry.glowBase = 0.95;
  entry.ring = ring; entry.ringBase = 0.68;
  entry.orbit = orbit;
  entry.sparkles = sparkles;
  entry.mats = [bodyMat, innerMat, gemMat, glow.material, orbitMat, ringMat, ...sparkles.map(s => s.sprite.material)];
  entry.baseOp = [1, 1, 1, 0.95, 0.72, 0.68, ...sparkles.map(() => 0.8)];
  entry.spinSpeed = 2.6;
}

function disposeEntry(entry) {
  if (!entry?.group) return;
  entry.group.removeFromParent();
  for (const mat of entry.mats || []) mat.dispose();
}

export function createWorldGame(scene) {
  const group = new THREE.Group();
  group.name = '게임 별';
  scene.add(group);
  const entries = new Map(); // 'star:star-01' → entry
  let builtKey = '';
  let phaseSeed = 0;

  function clear() {
    for (const e of entries.values()) disposeEntry(e);
    entries.clear();
    builtKey = '';
  }

  function rebuild(stars, goldens) {
    const key = JSON.stringify([stars.map(s => [s.id, s.x, s.z]), goldens.map(g => [g.id, g.x, g.z])]);
    if (key === builtKey) return;
    clear();
    builtKey = key;
    phaseSeed = 0;
    const add = (kind, list, build) => {
      for (const item of list || []) {
        if (!item || typeof item.id !== 'string' || !Number.isFinite(item.x) || !Number.isFinite(item.z)) continue;
        const entry = {
          kind, id: item.id, x: item.x, z: item.z, y: groundHeight(item.x, item.z) + STAR_HEIGHT,
          phase: (phaseSeed++) * 1.37, gone: false, popT: null
        };
        build(entry);
        group.add(entry.group);
        entries.set(kind + ':' + item.id, entry);
      }
    };
    add('star', stars, buildTrail);
    add('gold', goldens, buildGold);
  }

  function hide(kind, id) {
    const e = entries.get(kind + ':' + id);
    if (!e || e.gone) return;
    e.gone = true;
    e.popT = null;
    e.group.visible = false;
  }

  function setCollected(collected) {
    const stars = new Set(collected?.stars || []);
    const golds = new Set(collected?.golds || []);
    for (const e of entries.values()) {
      const taken = e.kind === 'star' ? stars.has(e.id) : golds.has(e.id);
      if (taken) hide(e.kind, e.id);
      else if (e.gone) {
        // 다시 들어와 아직 안 주운 별은 되살린다(재접속·초기화 뒤).
        e.gone = false; e.popT = null; e.group.visible = true;
        e.group.scale.setScalar(1);
        e.group.position.y = e.y;
        e.mats.forEach((mat, i) => { mat.opacity = e.baseOp[i]; });
        if (e.bob) e.bob.position.y = 0;
      }
    }
  }

  function pop(kind, id) {
    const e = entries.get(kind + ':' + id);
    if (!e || e.gone) return;
    if (e.popT != null) return;
    e.popT = 0;
  }

  function nearest(x, z, radius) {
    let best = null, bestD = radius;
    for (const e of entries.values()) {
      if (e.gone || e.popT != null) continue;
      const d = Math.hypot(x - e.x, z - e.z);
      if (d <= bestD) { bestD = d; best = e; }
    }
    return best ? { kind: best.kind, id: best.id, d: bestD } : null;
  }

  function update(t, dt) {
    const step = Math.min(dt, 0.1);
    for (const e of entries.values()) {
      if (e.gone) continue;
      if (e.popT != null) {
        // 팡! 하고 커지며 위로 떠오르다 흐려져 사라진다.
        e.popT += step;
        const p = Math.min(1, e.popT / POP_SECONDS);
        const ease = 1 - Math.pow(1 - p, 3);
        e.group.scale.setScalar(1 + 0.65 * ease);
        e.group.position.y = e.y + 0.55 * ease;
        const fade = Math.max(0, 1 - p);
        e.mats.forEach((mat, i) => { mat.opacity = e.baseOp[i] * fade; });
        if (p >= 1) { e.popT = null; e.gone = true; e.group.visible = false; }
        continue;
      }
      e.spin.rotation.y += e.spinSpeed * step;
      const twinkle = 0.78 + 0.22 * Math.sin(t * 3.1 + e.phase);
      e.glow.material.opacity = e.glowBase * twinkle;
      e.ring.material.opacity = e.ringBase * (0.72 + 0.28 * Math.sin(t * 2.6 + e.phase));
      if (e.kind === 'gold') {
        e.bob.position.y = Math.sin(t * 2.1 + e.phase) * 0.14;
        e.orbit.rotation.y += 1.35 * step;
        for (const sp of e.sparkles) {
          const a = t * sp.speed + sp.ph;
          sp.sprite.position.set(Math.cos(a) * sp.r, sp.y + Math.sin(t * 1.9 + sp.ph) * 0.1, Math.sin(a) * sp.r);
          const tw = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.8 + sp.ph));
          sp.sprite.material.opacity = 0.3 + 0.6 * tw;
          sp.sprite.scale.setScalar(sp.size * (0.7 + 0.55 * tw));
        }
      }
    }
  }

  return {
    setCatalog({ stars = [], goldens = [] } = {}) { rebuild(stars, goldens); },
    setCollected,
    pop,
    hide,
    nearest,
    update,
    dispose() {
      clear();
      group.removeFromParent();
      glowTexture?.dispose?.();
      glowTexture = null;
      for (const geo of Object.values(GEO)) geo.dispose();
    }
  };
}
