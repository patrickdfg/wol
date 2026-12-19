// 월드 '돌 안내' 근접 프롬프트(로블록스 ProximityPrompt) 자료.
// 글과 음성은 성령말씀 사이트(patrickdfg/sayeon) 관리자 '월명동 상세' 페이지의 기존 내용을 그대로 가져온다(읽기 전용, sayeon 수정 없음).
// 출처: patrickdfg/sayeon admin/stone-guide-viewer.js 의 STONES
//   · 성자바위 → https://patrickdfg.github.io/sayeon/admin/stone-guides.html#seongja-bawi  (음성 1-guide.mp3)
//   · 낙타바위 → https://patrickdfg.github.io/sayeon/admin/stone-guides.html#nakta-bawi   (음성 17-guide.mp3)
// 좌표(cx, cz)는 js/map.js LANDMARK_BY_ID 의 바위 중심이다. 발 위치가 반경(radius) 안이면 어느 방향(360°)에서든 안내 버튼이 뜬다.
// 새 바위를 추가하려면 아래 목록에 한 항목만 더하면 된다.
export const STONE_GUIDES = Object.freeze([
  Object.freeze({
    placeId: 'saint', place: '성자바위', audioId: 'seongja-bawi',
    cx: -28.65805487283513, cz: -57.321005632808095, radius: 12,
    url: 'https://patrickdfg.github.io/sayeon/stones/audio/1-guide.mp3', durationSec: 176.6,
    source: 'https://patrickdfg.github.io/sayeon/admin/stone-guides.html#seongja-bawi',
    body: [{"p": ["성자바위는 삼위일체 신 중 한 분이신‘성자’를 상징하는 바위입니다. 성자가 주신 바위이자, 성자의 형상을 갖췄기에 그같은 명칭으로 부르게 되었습니다. 무게는 약 130톤, 높이 약 4m× 길이 약 6m × 둘레 약 16m에 이르는 거대한 자연석입니다."]}, {"p": ["이 바위는 바라보는 각도에 따라 무려 6가지 다른 형상이 나타나는 것이 특징입니다. 한 돌이 한 형상을 갖추기도 어려운데, 무려 여섯 형상이나 갖춘 신비한 구상의 자연석입니다."]}, {"p": ["성자바위의 정면에는 날렵한 눈과 우뚝 솟은 부리가 돋보이는 인(人)독수리 얼굴이 존재합니다. 좌측 측면엔 근엄하고 위엄있는 성자의 얼굴이 뚜렷이 있습니다.", "두 얼굴이 합쳐진 면에는 하나님 상징의 얼굴 형상이 근엄하게 있습니다. 또한 후면에는 성령님을 상징하는 긴 머리의 여성 두상이 있습니다."]}, {"p": ["그 외에도 전투기 팬텀기의 형상, 발바닥 형상도 찾아볼 수 있습니다. 붉은 기가 도는 '발바닥'형상은 성경 말씀대로 성자의 희생, 거룩함을 상징합니다. '이곳은 거룩한 곳이니 네 발의 신을 벗어라. 이 돌은 거룩한 바위다.'라는 뜻도 담고 있습니다.", "성자바위가 이 세상에 드러나게 된 계기는 2012년 10월이었습니다. 선생님은 10월 돌축제를 앞두고 월명동에 찾아오는 사람들에게 희망을 줄 새로운 돌을 찾고자 21일간 기도하던 중이었습니다."]}, {"p": ["마땅한 돌을 구하지 못하던 가운데, 명막골의 한 논에 일부만 드러나 있던 바위를 파내게 되었습니다. 이 바위는 선생님이 10대 시절 친척집을 오가며 올라가 놀고, 바위 위에 자라는 돌나물을 따오곤 했던 곳이었습니다.평소에는 작은 바위처럼 보였지만 땅을 파내자 예상보다 훨씬 큰 바위가 모습을 드러냈습니다."]}, {"p": ["이처럼 오랜 사연이 있는 바위가 훗날 월명동 자연성전의 걸작품 바위로 드러났기에 더욱 깊은 사연을 지니고 있습니다.", "또한 바로 옆의 104톤 ‘큰바위얼굴’과 함께 월명동을 대표하는 대형 형상석이기도 합니다."]}]
  }),
  Object.freeze({
    placeId: 'camel', place: '낙타바위', audioId: 'nakta-bawi',
    cx: -282.0818517870412, cz: -89.66842057676458, radius: 12,
    url: 'https://patrickdfg.github.io/sayeon/stones/audio/17-guide.mp3', durationSec: 177.8,
    source: 'https://patrickdfg.github.io/sayeon/admin/stone-guides.html#nakta-bawi',
    body: [{"p": ["두 마리 거대한 낙타 형상을 하고 있는 이 바위는 땅속에 묻혀 있던 바위를 오랜 시간 파내면서 발견한 거대한 형상석입니다."]}, {"p": ["월명동 자연성전을 조성하던 당시, 선생님은 수백톤의 바위를 달라고, 무에서 유를 창조하는 전설적인 작품을 달라고 하나님께 기도했습니다. 그러던 중 과거 밭을 갈 때 걸리곤 했던 작은 돌을 파보라는 감동을 받고 제자들과 함께 주변의 흙을 파내기 시작했습니다."]}, {"p": ["처음에 바위는 사과 상자만 한 크기로 보였지만, 계속해서 흙을 걷어내자 점차 큰 규모가 드러났습니다. 5년에 걸쳐 조심스럽게 파내자 긴 목과 몸체가 나타나면서 마침내 500톤에 이르는 웅장한 암낙타 형상이 나타났습니다.이후 더 파보니 그 옆에서도 또 하나의 수낙타 형상이 발견됐습니다. 암낙타와 수낙타를 합친 규모는 무려 1,200톤에 이릅니다."]}, {"p": ["낙타바위에는 성경적 의미가 담겨 있습니다. 성경에서 동방박사들은 별을 따라 예수님이 태어나신 곳까지 낙타를 타고 찾아가 황금과 유향, 몰약을 예물로 드렸습니다.또한 월명동 자연성전은 전체 지형이 5개의 골짜기로 이루어진 ‘별 모양’입니다. 월명동 안에도 별 모양 봉우리인 전망대가 있습니다. 월명동을 공중에서 보면 낙타바위가 별 모양 전망대를 향하고 있어 더욱 의미가 깊습니다.  낙타바위는 큰 인물이 태어났음을 상징합니다. 또한 꾸준히 끝까지 사막을 걸어 기쁜 소식을 전해듣고 가는 우리의 모습을 상징합니다.", "처음에는 작게 드러난 돌에 불과했지만 끝까지 파내자 거대한 자연 작품의 본연의 모습을 드러낸 낙타바위. 이처럼 자신과 다른 사람 안에 아직 드러나지 않은 가능성과 보화를 발견해 보시기 바랍니다."]}]
  })
]);
export function stoneGuideAt(x, z) {
  for (const g of STONE_GUIDES) if (Math.hypot(x - g.cx, z - g.cz) <= g.radius) return g;
  return null;
}
export function stoneGuideByPlace(placeId) {
  return STONE_GUIDES.find(g => g.placeId === placeId) || null;
}
