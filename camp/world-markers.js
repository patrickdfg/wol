// 미션 출발·도착 지점 3D 표시 — 지면에 반투명 원(테두리 반지름 = 판정 반경)과 가운데 점(spot),
// 한가운데서 솟는 빛기둥, 위에 뜨는 이름표. 지금 고른 미션만 밝게(도착=금색, 출발=민트색) 빛난다.
import * as THREE from 'three';
import { groundHeight } from '../js/map.js';
import { campLabel } from '../js/scene/camp-avatar.js';

const MINT = 0x6ff0c4, GOLD = 0xffcd68;

export function createMissionMarkers(scene) {
  const group = new THREE.Group();
  group.name = '미션 표시';
  group.renderOrder = 2;
  scene.add(group);
  let missions = [];
  let activeId = null;
  let items = [];
  let active = null;

  function ring(radius, color, opacity, width) {
    const geo = new THREE.RingGeometry(Math.max(0.05, radius - width), radius, 96);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    return mesh;
  }
  function disc(radius, color, opacity) {
    const geo = new THREE.CircleGeometry(radius, 72);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    return mesh;
  }
  function beacon(color) {
    const geo = new THREE.CylinderGeometry(0.32, 1.7, 12, 24, 1, true);
    geo.translate(0, 6, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 4;
    return mesh;
  }
  function label(text) {
    const sprite = campLabel(text, 'place');
    sprite.material.depthTest = false;
    sprite.material.fog = false;
    sprite.renderOrder = 8;
    sprite.scale.multiplyScalar(1.35);
    return sprite;
  }
  function clear() {
    for (const it of items) {
      for (const obj of it.objects) {
        obj.geometry?.dispose?.();
        obj.material?.map?.dispose?.();
        obj.material?.dispose?.();
        obj.removeFromParent();
      }
    }
    items = [];
    active = null;
  }
  function build() {
    clear();
    for (const m of missions) {
      const st = m.start, gl = m.goal;
      const sy = groundHeight(st.x, st.z) + 0.3, gy = groundHeight(gl.x, gl.z) + 0.3;
      const sRing = ring(st.radius, MINT, 0.4, 0.6); sRing.position.set(st.x, sy, st.z);
      const sDisc = disc(st.radius, MINT, 0.07); sDisc.position.set(st.x, sy - 0.03, st.z);
      const sSpot = ring(0.95, MINT, 0.85, 0.4); sSpot.position.set(st.x, sy + 0.02, st.z);
      const sBeacon = beacon(MINT); sBeacon.position.set(st.x, sy, st.z);
      const sLabel = label('출발 · ' + st.label); sLabel.position.set(st.x, sy + 3.4, st.z);
      const gRing = ring(gl.radius, GOLD, 0.35, 0.65); gRing.position.set(gl.x, gy, gl.z);
      const gDisc = disc(gl.radius, GOLD, 0.06); gDisc.position.set(gl.x, gy - 0.03, gl.z);
      const gSpot = ring(0.95, GOLD, 0.85, 0.4); gSpot.position.set(gl.x, gy + 0.02, gl.z);
      const gBeacon = beacon(GOLD); gBeacon.position.set(gl.x, gy, gl.z);
      const gLabel = label('도착 · ' + gl.label); gLabel.position.set(gl.x, gy + 4.4, gl.z);
      const objects = [sRing, sDisc, sSpot, sBeacon, sLabel, gRing, gDisc, gSpot, gBeacon, gLabel];
      for (const o of objects) group.add(o);
      items.push({ id: m.id, start: { ring: sRing, disc: sDisc, spot: sSpot, beacon: sBeacon, label: sLabel },
        goal: { ring: gRing, disc: gDisc, spot: gSpot, beacon: gBeacon, label: gLabel }, objects });
    }
    applyActive();
  }
  function applyActive() {
    active = items.find(it => it.id === activeId) || null;
    for (const it of items) {
      const on = it === active;
      for (const end of [it.start, it.goal]) {
        end.label.visible = on;
        end.beacon.visible = on;
        end.ring.material.opacity = on ? 0.9 : 0.22;
        end.disc.material.opacity = on ? 0.11 : 0.03;
        end.spot.material.opacity = on ? 0.9 : 0.3;
        if (on) {
          end.ring.material.color.setHex(it === active && end === it.goal ? GOLD : MINT);
          end.spot.material.color.setHex(it === active && end === it.goal ? GOLD : MINT);
          end.beacon.material.color.setHex(it === active && end === it.goal ? GOLD : MINT);
        } else {
          end.ring.material.color.setHex(end === it.goal ? 0xe8c872 : 0x9fe3cf);
          end.spot.material.color.setHex(end === it.goal ? 0xe8c872 : 0x9fe3cf);
        }
      }
    }
  }
  function update(t) {
    if (!active) return;
    const pulse = Math.sin(t * 4.2);
    const gr = active.goal.ring, gs = active.goal.spot, gb = active.goal.beacon;
    gr.scale.setScalar(1 + 0.032 * pulse);
    gr.material.opacity = 0.72 + 0.24 * pulse;
    gs.scale.setScalar(1 + 0.25 * Math.max(0, pulse));
    gs.material.opacity = 0.65 + 0.3 * pulse;
    gb.material.opacity = 0.13 + 0.07 * Math.max(0, pulse);
    active.start.ring.scale.setScalar(1 + 0.015 * pulse);
    active.start.beacon.material.opacity = 0.08 + 0.04 * Math.max(0, pulse);
  }
  return {
    setMissions(list) { missions = Array.isArray(list) ? list : []; build(); },
    setActive(id) { activeId = id; applyActive(); },
    update,
    dispose() { clear(); group.removeFromParent(); }
  };
}
