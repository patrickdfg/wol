// 캠프 아바타 머리 위에 잠깐 뜨는 말풍선(멀티플레이어 채팅·미션 완주 알림).
// 이름표(campLabel)와 같은 짙은 청록 바탕 + 금색 테두리라 밝은 지형과 어두운 지형 모두에서 읽힌다.
import * as THREE from 'three';
import { FONT } from './text.js';

export const BUBBLE_MS = 5200;

export function campBubble(name, text) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const size = 40, nameSize = 27, pad = 24, maxTextWidth = 560, lineHeight = size * 1.28, maxLines = 2;
  const textFont = '700 ' + size + 'px ' + FONT, nameFont = '700 ' + nameSize + 'px ' + FONT;
  ctx.font = textFont;
  const chars = Array.from(String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim());
  const lines = [];
  let line = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ctx.measureText(line + ch).width > maxTextWidth && line) {
      lines.push(line);
      line = ch;
      if (lines.length === maxLines) {
        // 두 줄을 넘으면 둘째 줄 끝을 말줄임표로 마무리한다.
        const rest = chars.slice(i).join('');
        let trimmed = (lines[maxLines - 1] || '').slice(0, -1);
        while (trimmed && ctx.measureText(trimmed + '…').width > maxTextWidth) trimmed = trimmed.slice(0, -1);
        lines[maxLines - 1] = trimmed + '…';
        line = '';
        break;
      }
    } else line += ch;
  }
  if (line) lines.push(line);
  if (!lines.length) lines.push('');

  ctx.font = nameFont;
  const nameWidth = name ? ctx.measureText(name).width + 12 : 0;
  ctx.font = textFont;
  const textWidth = Math.max(...lines.map(l => ctx.measureText(l).width));
  const boxW = Math.ceil(Math.max(160, Math.min(640, Math.max(nameWidth, textWidth) + pad * 2)));
  const nameH = name ? nameSize + 10 : 0;
  const boxH = Math.ceil(pad + nameH + lines.length * lineHeight + pad * 0.55);
  const tail = 20;
  c.width = boxW + 4;
  c.height = boxH + tail + 4;

  // 바탕
  ctx.fillStyle = '#103f3df2';
  ctx.strokeStyle = '#e8c872';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(3, 3, boxW - 2, boxH - 2, Math.min(30, boxH * 0.28));
  ctx.fill();
  ctx.stroke();
  // 꼬리(머리 쪽을 향한다)
  ctx.beginPath();
  ctx.moveTo(boxW / 2 - 15, boxH - 3);
  ctx.lineTo(boxW / 2, boxH + tail);
  ctx.lineTo(boxW / 2 + 15, boxH - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 뾰족한 부분 안쪽의 선은 지운다
  ctx.fillStyle = '#103f3df2';
  ctx.fillRect(boxW / 2 - 12, boxH - 8, 24, 8);

  ctx.textBaseline = 'middle';
  let y = 3 + pad * 0.72;
  if (name) {
    ctx.font = nameFont;
    ctx.fillStyle = '#ffcd68';
    ctx.textAlign = 'left';
    ctx.fillText(name, pad + 2, y + nameSize * 0.45, boxW - pad * 2);
    y += nameH;
  }
  ctx.font = textFont;
  ctx.fillStyle = '#fffdf3';
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, (boxW + 2) / 2, y + lineHeight * (i + 0.5) + 2, boxW - pad * 2));

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, transparent: true, fog: false }));
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 7;
  const baseHeight = 0.52;
  sprite.userData = { bubble: true, baseHeight, aspect: c.width / c.height };
  sprite.scale.set(baseHeight * sprite.userData.aspect, baseHeight, 1);
  return sprite;
}
