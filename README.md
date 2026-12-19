# 온라인 월명동 캠프 공개 파일 사본

[공개 체험 페이지](https://test.online-wolmyeongdong.org/camp/)에서 브라우저로 내려받는 캠프 파일을 원래 경로에 보관합니다. `camp/index.html`이 시작 파일입니다.

공개 체험 페이지: https://patrickdfg.github.io/wol/camp/

- 체험 입장·미션·점수·실시간 멀티플레이 방(WebSocket)은 `https://codemaru.kr/api/camp/` (Cloudflare Worker + Durable Object `WolCampRoom`, `patrickdfg/codemaru-platform`)가 맡습니다. 주소는 `camp/config.js` 한 곳에 있습니다.
- 여러 명이 함께 들어가려면 각자 다른 이름을 붙여 여세요: `…/camp/?name=강건`
- 월드 안에서 서로의 캐릭터가 실시간으로 보이고, 오른쪽 아래 '함께 대화' 패널의 채팅은 상대 머리 위 말풍선으로도 잠깐 뜹니다.
- '미션' 패널에는 서버가 시간을 재는 달리기 미션 3개가 있습니다(1번 입구→성자바위, 2번 성자바위→낙타바위, 3번 낙타바위→성령폭포). 출발 지점에 서서 '출발'을 누른 뒤, 목적지에서 '길 따라 걷기'를 누르면 됩니다. 배점은 1위 50점·2위 30점·3위 20점·그 밖의 완주 10점입니다.

로컬에서 저장소 루트를 문서 루트로 지정하세요.

```sh
python3 -m http.server 8080
```

브라우저에서 http://localhost:8080/camp/ 를 열면 캠프를 사용할 수 있습니다(로컬 주소도 API 출처로 허용됨). 이 저장소에는 서버 코드·운영 데이터가 없습니다.
