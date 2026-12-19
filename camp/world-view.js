import {bankBytes,bankRef} from './model-bank.js';
import { PerspectiveCamera } from 'three';
import { CampPlayer } from './world-camera.js';
import { cumulative, findRoute } from '../js/navgraph.js';
import { campMap } from './world-map.js';
import { buildCampScene } from './world-scene.js';
import { playCaptureChime } from './world-chime.js';
import { animalPosition } from '../js/scene/camp-orbit.js';
import { createCampRoom } from './world-net.js';
import { HIDE_LEGACY_QUESTS } from './config.js';
import { CAMP_LOOKS, CAMP_ITEMS, CAMP_GENDERS, ITEM_UNLOCK_SCORES, lookById, sanitizeItems, itemById, sanitizeGender } from './camp-looks.js';
import { unlockSfx, playStarChime, playGoldenChime, playStampChime, playUnlockFanfare, playMissBlip, playSplash, playStroke, playSwimExit } from './world-sfx.js';
import { updateCampLook } from './entry.js';
import { STONE_GUIDES, stoneGuideAt, stoneGuideByPlace } from './stone-guides.js';
import { toggleGuideAudio, onGuideAudioChange } from './guide-audio.js';

// 본문과 분리한 장식 아이콘은 단추 이름을 바꾸지 않는다.
const icons={
  star:'M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z',
  people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7m1 3a6 6 0 0 1 5 6',
  paw:'M6 18c0-2 4-7 6-7s6 5 6 7c0 4-4 2-6 2s-6 2-6-2ZM5 11a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0M10 6a1.5 2.5 0 1 1-3 0 1.5 2.5 0 1 1 3 0M17 6a1.5 2.5 0 1 1-3 0 1.5 2.5 0 1 1 3 0M22 11a1.5 2 0 1 1-3 0 1.5 2 0 1 1 3 0',
  settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  close:'M6 6l12 12M6 18 18 6',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  route:'M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 0h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h13m-4-4 4 4-4 4',
  arrow:'M12 2 20 21l-8-4-8 4Z',
  check:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM7.5 12l3 3 6-6',
  talk:'M21 11a9 8 0 0 1-9 8l-3-.4L3 21l1.5-5.5A9 8 0 1 1 21 11ZM8 11h.2m3.7 0h.2m3.7 0h.2',
  lock:'M5 10h14v11H5Zm3 0V7a4 4 0 1 1 8 0v3m-4 4v3',
  info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 11v5m0-9v.5',
  home:'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1Z',
  flag:'M5 21V4m0 1h13l-2.6 4L18 13H5',
  collapse:'M9 4v5H4m11 0V4h5M20 15h-5v5M4 15h5v5',
};
const icon=name=>`<svg class="icon icon-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const ui = `<main>
  <h1 class="sr">온라인 월명동</h1>
  <header class="hud-pills" role="toolbar" aria-label="캠프 메뉴">
    <button type="button" class="hud-pill" id="tab-home" aria-label="캠프 홈" title="캠프 홈">${icon('home')}</button>
    <button type="button" class="hud-pill" id="tab-missions" aria-label="미션" title="미션" aria-controls="camp-dock" aria-expanded="false">${icon('flag')}</button>
    <button type="button" class="hud-pill" id="tab-chat" aria-label="대화" title="대화" aria-controls="camp-dock" aria-expanded="false">${icon('talk')}<i class="hud-dot" id="chat-dot" hidden></i></button>
    <button type="button" class="hud-pill" id="tab-decorate" aria-label="꾸미기" title="꾸미기" aria-controls="decorate-panel" aria-expanded="false"><span class="hud-emoji" aria-hidden="true">🎨</span></button>
    <button type="button" class="hud-pill" id="tab-map" aria-label="지도와 목적지" title="지도" aria-controls="map-panel" aria-expanded="false">${icon('map')}</button>
    <button type="button" class="hud-pill" id="tab-settings" aria-label="조작 설정" title="조작 설정" aria-controls="settings-panel" aria-expanded="false">${icon('settings')}</button>
    <button type="button" class="hud-pill" id="tab-fullscreen" aria-label="전체 화면" title="전체 화면" aria-pressed="false">${icon('expand')}</button>
    <span class="hud-online" id="online-badge" title="지금 접속한 사람" aria-label="지금 접속한 사람">${icon('people')}<b id="online">—</b></span>
  </header>
  <button type="button" id="game-chip" class="game-chip" aria-label="내 점수와 진행" aria-expanded="false" aria-controls="game-progress" title="점수와 진행" hidden><span class="game-chip-icon" aria-hidden="true">⭐</span><b id="game-chip-score">0</b><span>점</span></button>
  <div id="game-progress" class="game-progress" hidden>
    <span class="game-stat"><i aria-hidden="true">⭐</i>별 <b id="gp-stars">0/15</b></span>
    <span class="game-stat"><i aria-hidden="true">🌟</i>황금 별 <b id="gp-golds">0/5</b></span>
    <span class="game-stat"><i aria-hidden="true">💮</i>바위 도장 <b id="gp-stamps">0/2</b></span>
  </div>
  <div class="legacy-record" hidden>
    <div class="record" role="group" aria-label="내 탐방 기록">
      <div class="score">${icon('star')}<span class="sr">누적 점수 </span><strong id="score">—</strong></div>
      <div class="quests">R퀘스트 <b id="completed">—</b></div>
      <progress id="quest-progress" aria-label="R퀘스트 완료" hidden></progress>
      <div id="population"><span>${icon('people')}<span class="sr">회차 </span>접속 <b id="online-old"></b></span>
        <span>${icon('paw')}<span class="sr">내 </span>포획 <b id="caught"></b></span></div>
    </div>
  </div>
  <div id="stage">
    <canvas id="land" tabindex="0" aria-label="월명동 3D 가상공간" aria-describedby="instructions"></canvas>
    <div id="panel-backdrop" class="panel-backdrop" hidden></div>
    <aside id="map-panel" class="hud-panel modal map-panel" role="dialog" aria-label="지도와 목적지" hidden>
      <header class="modal-head head-map">
        <h2>${icon('map')}지도</h2>
        <div class="map-buttons">
          <button id="map-reset" hidden>경로 맞춤</button>
          <button id="smaller" aria-label="지도 축소">−</button><button id="larger" aria-label="지도 확대">＋</button>
          <button id="big-map" aria-label="큰 지도 보기" aria-haspopup="dialog" title="큰 지도 보기">${icon('expand')}</button>
          <button id="close-map" hidden aria-label="큰 지도 닫기">${icon('close')}</button>
        </div>
        <button id="close-map-panel" class="modal-x" aria-label="지도 닫기">${icon('close')}</button>
      </header>
      <div class="modal-body">
        <canvas id="mini" role="img" aria-label="월명동 전체 지도 · 내 위치와 퀘스트 장소" aria-describedby="distance legend"></canvas>
        <small id="legend">
          <span>${icon('arrow')}내 위치</span>
          <span><i></i>혼잡<span class="sr">도는 노랑에서 빨강으로 갈수록 높아요</span></span>
        </small>
        <div class="map-route">
          <span id="distance">${icon('arrow')}${icon('check')}<span class="sr" id="destination"></span><span id="measure"></span><strong></strong></span>
          <div class="route">
            <label for="place">${icon('pin')}<span>목적지</span></label><select id="place"></select>
          </div>
          <button id="guide" disabled>${icon('route')}<span>길 따라 걷기</span></button>
          <div class="arrival">
            <button id="mission" aria-describedby="distance">${icon('lock')}<span>미션 열기</span></button>
            <button id="prayer" hidden>기도 미션 열기</button>
            <button id="talk" hidden>${icon('talk')}안내 듣기</button>
            <button id="catch" hidden>${icon('paw')}<span>포획</span></button>
          </div>
          <div id="sign-list" hidden>
            <label for="sign-select">가까운 작품 팻말</label><select id="sign-select"></select>
            <button id="read-sign">선택한 작품 읽기</button>
          </div>
          <progress id="walk-progress" aria-label="안내 경로 진행률" hidden></progress>
        </div>
      </div>
    </aside>
    <dialog id="map-dialog" aria-label="월명동 큰 지도"></dialog>
    <div id="stick" role="group" aria-label="이동 조이스틱"><i></i>
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d="m44 13 6-5 6 5M87 44l5 6-5 6M56 87l-6 5-6-5M13 56l-5-6 5-6"/></svg>
    </div>
    <button id="sprint" type="button" class="sprint-btn" aria-label="스프린트" aria-pressed="false">스프린트</button>
    <button id="jump" type="button" aria-label="점프"><svg class="jump-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5m0 0-6.5 6.5M12 5l6.5 6.5"/></svg></button>
    <section id="decorate-panel" class="hud-panel modal decorate-panel" role="dialog" aria-label="꾸미기" hidden>
      <header class="modal-head head-decorate"><h2>🎨 꾸미기</h2><button id="decorate-close" class="modal-x" type="button" aria-label="꾸미기 닫기">${icon('close')}</button></header>
      <div class="modal-body">
        <div id="decorate-body"></div>
        <small class="decorate-note">탐방에서 별·황금 별·바위 도장을 모아 점수를 얻으면 장식이 차례로 열려요. 바꾸면 방 안 모든 사람에게 바로 보여요.</small>
      </div>
    </section>
    <div id="settings-panel" class="hud-panel modal settings" role="dialog" aria-label="조작 설정" hidden>
      <header class="modal-head head-settings"><h2>${icon('settings')}조작 설정</h2><button id="close-settings" class="modal-x" type="button" aria-label="조작 설정 닫기">${icon('close')}</button></header>
      <div class="modal-body">
        <div id="instructions">
          <p><b>이동</b>왼쪽 아래 화면을 누르면 그 자리에 조이스틱이 나타나요. 밀거나 방향키·WASD로 걷고 Shift나 스프린트 버튼으로 달려요. Space나 점프 버튼으로 뛰어요.</p>
          <p><b>시점</b>화면을 끌어 둘러보세요(컴퓨터는 마우스 오른쪽 버튼으로 끌어요). 두 손가락이나 휠, I·O 키로 확대·축소하고 0 키로 되돌려요.</p>
          <p><b>탐방</b>지도에서 목적지를 고르고 ‘길 따라 걷기’를 누르세요. 가까운 안내자나 팻말, 동물은 직접 눌러도 돼요.</p>
        </div>
        <label><input id="flip-x" type="checkbox"> 좌우 반전</label>
        <label><input id="flip-y" type="checkbox"> 상하 반전</label>
        <label><input id="reduce" type="checkbox"> 간단한 효과</label>
        <label><input id="tap-walk" type="checkbox"> 바닥 눌러서 걷기 (기본 꺼짐)</label>
        <label><input id="joy-always" type="checkbox"> 조이스틱 항상 보이기</label>
        <button type="button" id="wide-view">${icon('expand')}탐방 화면 넓게 보기</button>
      </div>
    </div>
    <div class="messages">
      <div id="status" role="status" aria-atomic="true" hidden>${icon('info')}${icon('check')}<span></span></div>
      <div id="dialogue" hidden><p id="speech" role="status" hidden></p><button id="quiet" aria-label="안내 닫기">${icon('close')}</button></div>
      <button id="retry" hidden>다시 입장</button>
    </div>
    <!-- 로블록스 ProximityPrompt: 바위 반경 360° 안에 발이 들어오면 아래 가운데에 뜨는 안내 버튼 -->
    <div id="proximity" class="proximity" hidden>
      <button type="button" id="proximity-btn" class="proximity-btn" aria-live="polite"><span class="proximity-emoji" id="proximity-emoji" aria-hidden="true">🎧</span><span class="proximity-label" id="proximity-label"></span><kbd class="proximity-key" aria-hidden="true">E</kbd></button>
    </div>
    <!-- 돌 안내 상세 카드: 음성 재생 버튼 + sayeon 월명동 상세 글 -->
    <section id="guide-card" class="hud-panel modal guide-card" role="dialog" aria-label="돌 안내" hidden>
      <header class="modal-head head-guide">
        <h2 id="guide-title">🎧 돌 안내</h2>
        <button id="guide-close" class="modal-x" type="button" aria-label="돌 안내 닫기">${icon('close')}</button>
      </header>
      <div class="modal-body guide-body">
        <div class="guide-audio-row">
          <button type="button" id="guide-play" class="guide-play" aria-pressed="false">▶ 재생</button>
          <span id="guide-duration" class="guide-duration"></span>
        </div>
        <div id="guide-text" class="guide-text"></div>
      </div>
      <footer id="guide-quiz" class="guide-quiz" aria-live="polite" hidden></footer>
    </section>
  </div>
</main>`;
const $ = id => document.getElementById(id);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

window.mountWorld = function mountWorld({initial,api,open,wide,day,focusPlaceId,focusQuestId,effect,showcase,token,look,gender,items,session}) {
  initial.assetApi=api;
  let myLook=lookById(look)?look:'';
  let myGender=sanitizeGender(gender);
  let myItems=sanitizeItems(items);
  const mySession=session||'';
  initial.look=myLook;
  initial.gender=myGender;
  initial.equipment=myItems;
  document.title='온라인 월명동';
  document.body.innerHTML=ui;
  if (HIDE_LEGACY_QUESTS) document.body.classList.add('hide-legacy-quests');
  let alive=true, ready=false, fallback=false, parked=false, leaving=false, busy=false;
  let state=initial, position=initial.position, syncTime=performance.now(), scene;
  let inFlight, pollBusy=false, animFrame, updateClock=0, mapClock=0, sentAt=0, pollAt=0;
  let selectedNpc=null, arrivedAt=null, routeLengths;
  let route=null, routeIndex=0, search=null, walking=false, audio=null, candidate=null, activeNpc=null;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const camera=new PerspectiveCamera(58,1,0.2,12000), canvas=$('land');
  const player=new CampPlayer(camera,canvas,{isTyping:e=>e.target?.matches?.('select,input,button,summary'),
    onTapGround:()=>{if (walking || search) {stopWalking();status('직접 이동합니다.',true);}}});
  player.enableCameraModes();
  // 물에 들어가고 나올 때·헤엄칠 때 나는 물소리(캠프 월드에서만 수영한다 — CampPlayer.canSwim)
  player.onSwim=kind=>{
    if(kind==='enter') playSplash();
    else if(kind==='exit') playSwimExit();
    else if(kind==='stroke') playStroke();
  };
  player.setPosition(position.x,position.z,position.rot);
  player.faceCameraBehind();
  player.bindJoystick($('stick'),$('stick').firstElementChild);
  // 실시간 멀티플레이 방: 다른 사람 위치·채팅·미션(레이스)을 WebSocket 으로 주고받는다.
  const netPeers=new Map(); let netDirty=false, netOnline=null, netSentAt=0, netLastX=player.x, netLastZ=player.z, lastNetRefresh=0;
  let netMissions=null, activeMissionId=null;
  const netState=s=>({...s, look:myLook, gender:myGender, equipment:myItems, online:netOnline ?? s.online ?? null, peers:[...netPeers.values()]});
  const net=createCampRoom({ token, name:initial.nickname, look:myLook, gender:myGender, items:myItems, session:mySession, hooks:{
    onMissions:list=>{ netMissions=list; scene?.setMissions(list); if(activeMissionId) scene?.setActiveMission(activeMissionId); },
    onActiveMission:id=>{ activeMissionId=id; scene?.setActiveMission(id); },
    getPosition:()=>({x:player.x,z:player.z,rot:player.rot,anim:player.anim}),
    onPeers:list=>{
      netPeers.clear();
      for(const p of list) netPeers.set(p.id,{id:p.id,nickname:p.name,look:p.look||'',gender:p.gender||'boy',x:p.x,z:p.z,rot:p.rot||0,anim:p.anim||0,equipment:Array.isArray(p.items)?p.items:[]});
      netDirty=true;
    },
    onOnline:n=>{ netOnline=n; state.online=n; updateHud(); },
    onBubble:(id,who,text)=>{ scene?.say(id,who,text); },
    onSnap:(x,z,rot)=>{ if(Number.isFinite(x)&&Number.isFinite(z)) player.setPosition(x,z,Number.isFinite(rot)?rot:player.rot); },
    onNameRejected:msg=>{ status(msg||'이름을 확인할 수 없어요. 입장 화면에서 이름을 다시 확인해 주세요.'); },
    // 대화가 닫혀 있을 때 새 메시지가 오면 상단 '대화' 메뉴에 작은 점을 띄운다.
    onUnread:n=>{ const dot=$('chat-dot'); if (dot) { dot.hidden=!n; dot.title=n?('새 대화 '+n+'개'):''; } },
    onClose:name=>{ if (activePanel===name) setPanel(null); },
    // 게임 요소 4종(별 좀기·황금 별·바위 퀴즈 도장·점수별 장식 해금)
    onGame:(g,info)=>{ handleGameState(g,info); },
    onCollected:msg=>{ handleCollected(msg); },
    onQuizResult:msg=>{ handleQuizResult(msg); },
  }});
  // ── 게임 상태(서버 welcome·collected·quizResult·mission·reset 으로 맞춘다) ──
  let game={
    score:0, unlockedItems:[], collected:{stars:[],golds:[]}, stamps:[],
    stars:[], goldens:[], quizzes:[], unlockScores:{...ITEM_UNLOCK_SCORES},
    points:{star:5,gold:25,quiz:20}, radius:6
  };
  let gameReady=false, progressTimer=0;
  const gamePending=new Set(), gameRetryAt=new Map(), unlockTimers=new Set();
  const ITEM_UNLOCK_WORD={cape:'망토를', star:'교사 별을', armor:'전투복을', crown:'면류관을', glow:'빛나는 효과를'};
  function gameUnlockScore(id){ return Number(game?.unlockScores?.[id]) || ITEM_UNLOCK_SCORES[id] || 0; }
  function gameItemName(id){ return itemById(id)?.name || id; }
  function later(fn,ms){
    const id=setTimeout(()=>{ unlockTimers.delete(id); if(alive) fn(); }, ms);
    unlockTimers.add(id);
  }
  function bumpScoreChip(){
    const chip=$('game-chip');
    if(!chip) return;
    chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
  }
  function celebrateUnlock(ids,delay=0){
    if(!Array.isArray(ids) || !ids.length) return;
    const run=()=>{
      playUnlockFanfare();
      const what=ids.map(id=>ITEM_UNLOCK_WORD[id] || (gameItemName(id)+'을')).join(', ');
      net.toast(`🎉 새 장식 해금! ${what} 입을 수 있어요!`, 5200, 'unlock');
      bumpScoreChip();
    };
    if(delay>0) later(run,delay); else run();
  }
  function syncGameHud(){
    const chip=$('game-chip');
    if(!chip) return;
    chip.hidden=false;
    const score=Math.max(0,Math.round(Number(game?.score)||0));
    const scoreEl=$('game-chip-score');
    if(scoreEl && scoreEl.textContent!==String(score)) scoreEl.textContent=String(score);
    const c=game?.collected||{};
    setText($('gp-stars'),`${(c.stars||[]).length}/${game?.stars?.length||15}`);
    setText($('gp-golds'),`${(c.golds||[]).length}/${game?.goldens?.length||5}`);
    setText($('gp-stamps'),`${(game?.stamps||[]).length}/${game?.quizzes?.length||2}`);
  }
  function handleGameState(next,info){
    game=next;
    if(info?.type==='welcome'){
      gameReady=true;
      gamePending.clear(); gameRetryAt.clear();
      if(scene?.game){
        scene.game.setCatalog({stars:game.stars,goldens:game.goldens});
        scene.game.setCollected(game.collected);
      }
      // 서버가 점수로 걸러 준 장착 아이템에 맞춘다(잠긴 장식은 벗는다).
      const allowed=new Set(game.unlockedItems||[]);
      const equip=sanitizeItems(info.items ?? myItems).filter(id=>allowed.has(id));
      if(JSON.stringify(equip)!==JSON.stringify(myItems)) applyLook(myLook||'pine',equip);
    } else if(info?.type==='reset'){
      gamePending.clear(); gameRetryAt.clear();
      if(scene?.game){
        scene.game.setCatalog({stars:game.stars,goldens:game.goldens});
        scene.game.setCollected(game.collected);
      }
      if(myItems.length) applyLook(myLook||'pine',[]);
      for(const st of quizUi.values()){ st.open=false; st.submitting=false; st.msg=''; st.msgOk=false; st.answers=st.answers.map(()=>null); }
    } else if(info?.type==='mission'){
      bumpScoreChip();
      if(info.msg?.newlyUnlocked?.length) celebrateUnlock(info.msg.newlyUnlocked,1700);
    }
    syncGameHud();
    syncDecoratePanel();
    if(guideCardStone) renderGuideQuiz();
  }
  function handleCollected(msg){
    const key=msg.kind+':'+msg.id;
    gamePending.delete(key);
    gameRetryAt.delete(key);
    if(!msg.ok){
      if(msg.code==='already') scene?.game?.hide(msg.kind,msg.id);
      else gameRetryAt.set(key,performance.now()+1500);
      return;
    }
    scene?.game?.pop(msg.kind,msg.id);
    bumpScoreChip();
    const pts=Number.isFinite(msg.points)?msg.points:(msg.kind==='gold'?25:5);
    const total=Math.max(0,Math.round(Number(game?.score)||0));
    if(msg.kind==='gold'){
      playGoldenChime();
      net.toast(`🌟 황금 별 발견! +${pts}점 (총 ${total}점)`, 2400, 'score');
    } else {
      playStarChime();
      net.toast(`⭐ 별 +${pts}점 (총 ${total}점)`, 1600, 'score');
    }
    if(msg.newlyUnlocked?.length) celebrateUnlock(msg.newlyUnlocked, msg.kind==='gold'?1500:1100);
  }
  function autoCollect(){
    if(!gameReady || !scene?.game || !net.connected) return;
    const near=scene.game.nearest(player.x,player.z,3.2);
    if(!near) return;
    const key=near.kind+':'+near.id;
    if(gamePending.has(key)) return;
    const now=performance.now();
    if((gameRetryAt.get(key)||0)>now) return;
    if(net.collect(near.kind,near.id)){
      gamePending.add(key);
      gameRetryAt.set(key,now+900); // 확인이 늦으면 잠시 뒤 다시 보낸다
    }
  }
  const map=campMap($('mini'));
  let quests=[], prayerPlaceId='prayer';
  let goal=initial.places.find(p=>p.id===focusPlaceId) ?? initial.places.find(p=>p.day===day) ?? initial.places[0];
  // 상태 안내는 잠시만 뜨는 알약 모양으로만 보여 주고(약 3초) 3D 화면을 가리지 않는다.
  let statusTimer=0;
  const status=(text,passive=false,arrived=false)=>{
    if (!alive) return;
    clearTimeout(statusTimer);
    const note=$('status');
    note.querySelector('span').textContent=text||'';
    note.classList.toggle('arrived',!!text && !!arrived);
    note.hidden=!text;
    if (text) statusTimer=setTimeout(()=>{ if (alive) note.hidden=true; }, arrived?3800:3000);
  };
  const serverNow=()=>state.now+performance.now()-syncTime;
  const distanceText=meters=>Math.round(meters).toLocaleString('ko-KR')+'m';
  const cleanAngle=r=>Math.atan2(Math.sin(r),Math.cos(r));
  const select=$('place');
  for (const p of initial.places) select.add(new Option(p.name+(p.provisional?' · 임시 위치':''),p.id));
  select.value=goal.id;
  const mapDialog=$('map-dialog'), mapPanel=$('map-panel'), settingsPanel=$('settings-panel');
  const guideLabel=$('guide').querySelector('span');
  const missionLabel=$('mission').querySelector('span');
  const distance=$('distance'), arrow=distance.querySelector('.icon-arrow');
  const walkProgress=$('walk-progress');
  let userSelected=false;
  const setText=(node,text)=>{if (node.textContent!==text) node.textContent=text;};
  // 홈이나 미션에서 고른 퀘스트의 실제 배정 장소를 우선한다.
  const missionList=api('missions').then(m=>{
    if (!alive) return;
    prayerPlaceId=m.policy?.prayerPlace ?? 'prayer';
    quests=(m.quests ?? []).filter(q=>q.state!=='LOCKED' && q.state!=='EXPIRED');
    scene?.setSigns(quests);
    const focus=quests.find(q=>q.id===focusQuestId);
    const defaultQuest=showcase ? quests.find(q=>q.state!=='COMPLETED') : quests.find(q=>q.releaseDay===day);
    const preferred=focus ?? (!focusPlaceId && defaultQuest);
    const place=initial.places.find(p=>p.id===preferred?.placeId);
    if (place && !userSelected && !walking && !search) {goal=place;select.value=goal.id;}
    $('score').textContent=m.total+'점';
    $('completed').textContent=m.questCount+'/'+m.quests.length;
    const progress=$('quest-progress');
    progress.max=m.quests.length;
    progress.value=m.questCount;
    progress.hidden=false;
    updateHud();
  }).catch(()=>{if (alive) $('completed').textContent='연결 확인';});
  function stopWalking() {
    if (search) search.aborted=true;
    route=null;walking=false;routeIndex=0;
    guideLabel.textContent='길 따라 걷기';
    $('guide').classList.remove('active');
    walkProgress.hidden=true;
  }
  function cancelWalk() {
    stopWalking(); player.moveTarget=null;
  }
  select.onchange=()=>{
    selectedNpc=null;userSelected=true;cancelWalk();closeSpeech();closeSigns();
    goal=initial.places.find(p=>p.id===select.value);
    status(goal.name+'까지 길을 안내할 수 있어요.',true);
    map.reset();updateHud();drawMap();
  };
  $('guide').onclick=async()=>{
    if (walking || search && !search.aborted) {
      cancelWalk();search=null;status('길 안내를 중지했습니다.',true);updateHud();drawMap();return;
    }
    if (!ready || leaving) return;
    if (arrivedAt===goal) return;
    closeSpeech();
    player.moveTarget=null;
    player.stuckT=0;
    const ticket={aborted:false};
    search=ticket;
    guideLabel.textContent='안내 중지';$('guide').classList.add('active');status('걸어갈 길을 찾고 있습니다.');
    try {
      const result=await findRoute([player.x,player.z],[goal.x,goal.z],{priority:10,signal:ticket,maxSnap:goal.radius-1});
      if (!alive || ticket.aborted) return;
      if (!result?.points?.length) {cancelWalk();status('연결된 길을 찾지 못했습니다. 지도를 보며 가까이 이동해 주세요.');return;}
      route=result.points;routeIndex=1;walking=true;
      routeLengths=cumulative(route);
      walkProgress.max=routeLengths.at(-1) || 1;
      status('안내 경로를 걷습니다. 직접 움직이면 안내가 멈춰요.',true);
      map.reset();updateHud();drawMap();
      canvas.focus({preventScroll:true});
    } catch {if(alive && !ticket.aborted){cancelWalk();status('길을 다시 선택해 주세요.');}}
    finally {if(search===ticket) search=null;}
  };
  function advance() {
    if (!walking && !search) return;
    if (player.joy.active || [...player.keys].some(k=>/^Arrow|^Key[WASD]$/.test(k))) {
      cancelWalk();status('직접 이동합니다. 길 안내를 중지했습니다.',true);return;
    }
    if (!walking || !route) return;
    // 작품이 좌우 2m에 있어 장소 반경에서 멈추면 두 팻말 모두 읽기 범위 밖일 수 있다.
    const stopDistance=questAtGoal()?.works?.length ? 1.5 : goal.radius*0.7;
    if (gap(player,goal)<stopDistance || routeIndex>=route.length) {
      cancelWalk();
      updateHud();
      if (arrivedAt!==goal) status('목적지나 작품 팻말에 조금 더 가까이 이동해 주세요.');
      return;
    }
    const [x,z]=route[routeIndex];
    if (Math.hypot(player.x-x,player.z-z)<0.8) {routeIndex++;player.moveTarget=null;return;}
    if (!player.moveTarget) {
      if (player.stuckT>0.3) {cancelWalk();status('가까운 길에서 안내를 다시 시작해 주세요.');return;}
      player.moveTarget={x,z};
    }
  }
  function snap(p) {position=p;player.setPosition(p.x,p.z,p.rot);cancelWalk();}
  function sync() {
    if (inFlight) return inFlight;
    const body={lease:initial.lease,seq:position.seq+1,x:player.x,z:player.z,rot:cleanAngle(player.rot),anim:player.anim};
    inFlight=api('world-move',body).then(r=>{position=r.position;}).catch(async err=>{
      if (alive) {
        status(err.message);
        try {const latest=await api('world-state');if(alive && latest.position) snap(latest.position);} catch {}
        $('retry').hidden=false;
      }
      throw err;
    }).finally(()=>{inFlight=null;});
    return inFlight;
  }
  async function park() {
    if (parked) return;
    if (inFlight) await inFlight.catch(()=>{});
    await sync();
    await api('world-park',{lease:initial.lease});
    parked=true;
  }
  async function poll() {
    if (pollBusy) return;
    pollBusy=true;
    try {
      const next=await api('world-state');
      if (!alive || leaving) return;
      state=next;syncTime=performance.now();
      scene?.refresh(netState(state));
      updateHud();
    } catch (err) {
      if (alive) {
        state={...state,peers:[],animals:[],density:[],online:null};scene?.refresh(netState(state));
        status(err.message);updateHud();
      }
    } finally {pollBusy=false;}
  }
  function questAtGoal() {
    const here=quests.filter(q=>q.placeId===goal.id);
    return here.find(q=>q.id===selectedNpc?.quest) ?? here.find(q=>q.id===focusQuestId) ?? here.find(q=>q.releaseDay===day) ?? here[0];
  }
  async function visit(view) {
    if (!ready || leaving || busy || gap(goal,player)>goal.radius) return;
    leaving=true;player.enabled=false;cancelWalk();player.releaseJoystick();
    try {
      await park();
      open(view,view==='quests' ? questAtGoal()?.id : undefined);
    } catch (err) {leaving=false;player.enabled=true;status(err.message);}
  }
  $('mission').onclick=()=>{
    if (questAtGoal()?.works?.length) {
      if (!nearbySigns.length) {status('열고 싶은 작품 팻말 가까이 이동해 주세요.');return;}
      if (!$('sign-list').hidden) {closeSigns();return;}
      closeSpeech();$('sign-list').hidden=false;
      $('mission').setAttribute('aria-expanded','true');
      signSelect.focus({preventScroll:true});return;
    }
    return visit(goal.id===prayerPlaceId && !questAtGoal()?'prayer':'quests');
  };
  $('prayer').onclick=()=>visit('prayer');
  $('catch').onclick=()=>capture(candidate);
  function reachable(animal,now=serverNow()) {
    return gap(player,animalPosition(animal,now)) <= animal.radius - .25;
  }
  async function capture(chosen) {
    if (!chosen || busy || leaving) return;
    busy=true;
    try {
      if (inFlight) await inFlight;
      await sync();
      const result=await api('world-capture',{lease:initial.lease,animalId:chosen.id});
      state={...state,animals:state.animals.filter(a=>a.id!==chosen.id),captureCount:result.captureCount};
      scene?.refresh(state);
      const at=animalPosition(chosen,serverNow());
      scene?.play(result.effect,at.x,at.z,reduced);
      if (result.sound) playAudio(result.sound);
      else if (result.chime) playCaptureChime();
      status('빛 속으로 돌아갔습니다. 누적 포획 '+result.captureCount+'마리');
      updateHud();
    } catch (err) {status(err.message);}
    finally {busy=false;}
  };
  let audioUrl;
  async function playAudio(src) {
    try {
      audio?.pause();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl=null;
      if (bankRef(src)) {
        const bytes=await bankBytes(api,src.slice(5));
        if (!alive) return;
        audioUrl=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
      }
      audio=new Audio(audioUrl??src);await audio.play();
    } catch {status('음원을 재생할 수 없습니다.');}
  }
  $('talk').onclick=()=>speak(activeNpc);
  function speak(spec) {
    if (!spec || leaving) return;
    cancelWalk();closeSigns();
    selectedNpc=spec;userSelected=true;
    goal=initial.places.find(p=>p.id===spec.placeId);
    select.value=goal.id;updateHud();
    $('dialogue').hidden=false;$('status').hidden=true;
    $('speech').hidden=false;
    $('speech').textContent=(spec.fixture?'시험 안내 · ':'')+spec.name+' · '+spec.dialogue;
    if (spec.audio) playAudio(spec.audio);
    scene?.play(spec.motion,player.x,player.z,reduced,spec.id);
  };
  function closeSpeech() {
    if (!$('dialogue').hidden) audio?.pause();
    $('dialogue').hidden=true;$('speech').hidden=true;
  }
  $('quiet').onclick=()=>{closeSpeech();$('talk').focus({preventScroll:true});};
  function workSigns() {
    return quests.flatMap(q=>{
      const place=initial.places.find(p=>p.id===q.placeId);
      return place?(q.works??[]).map(w=>({questId:q.id,workId:w.id,version:q.version,title:w.title,
        x:place.x+w.dx,z:place.z+w.dz})): [];
    });
  }
  async function openWork(sign) {
    if (!ready || busy || leaving || !sign) return;
    if (gap(player,sign)>3.8) {status('작품 팻말 가까이 이동해 주세요.');return;}
    busy=true;player.enabled=false;cancelWalk();player.releaseJoystick();
    try {
      if (inFlight) await inFlight;
      await sync();
      await api('quest-work-open',{questId:sign.questId,version:sign.version,workId:sign.workId});
      leaving=true;await park();open('quests',sign.questId,sign.workId,sign.version);
    } catch(err){leaving=false;player.enabled=true;status(err.message);}
    finally {busy=false;}
  }
  const signSelect=$('sign-select');
  let nearbySigns=[],signKeys='';
  $('read-sign').onclick=()=>openWork(nearbySigns[signSelect.selectedIndex]);
  function closeSigns() {
    $('sign-list').hidden=true;
    $('mission').setAttribute('aria-expanded','false');
  }
  function signChoices() {
    nearbySigns=workSigns().filter(s=>gap(s,player)<=3.8);
    const keys=JSON.stringify(nearbySigns.map(s=>[s.questId,s.version,s.workId]));
    if (keys!==signKeys) {
      signKeys=keys;
      signSelect.replaceChildren(...nearbySigns.map((s,i)=>new Option(s.title,String(i))));
      if (!nearbySigns.length) closeSigns();
    }
  }
  player.interactAt=(x,y)=>{
    if (!ready || !scene || busy || leaving) return false;
    const rect=canvas.getBoundingClientRect();
    const hit=scene.pick({x:(x-rect.left)/rect.width*2-1,y:1-(y-rect.top)/rect.height*2});
    if (!hit) return false;
    cancelWalk();
    if (hit.kind==='work') void openWork(hit);
    if (hit.kind==='animal') {
      const animal=state.animals.find(a=>a.id===hit.id);
      if (animal && reachable(animal)) void capture(animal);
      else status('동물 가까이 이동해 주세요.');
    }
    if (hit.kind==='npc') {
      const npc=initial.npcs.find(n=>n.id===hit.id), place=initial.places.find(p=>p.id===npc?.placeId);
      if (place && gap(player,place)<=place.radius) speak(npc);
      else status('안내자 가까이 이동해 주세요.');
    }
    return true;
  };
  function announceArrival(initialEntry=false) {
    const signs=questAtGoal()?.works?.length;
    let action=signs?'읽을 작품 팻말을 선택하세요.':activeNpc?'안내를 들어 보세요.':!$('mission').hidden?'미션을 열어 보세요.':'';
    if (initialEntry && !showcase) action='가고 싶은 장소로 직접 걸어가세요.';
    status(goal.name+'에 도착했습니다.'+(action?'\n'+action:''),true,true);
  }
  function showDistance(near) {
    // 안내 중에는 현재 지점부터 다음 꼭짓점까지와 이후 선분의 길이를 합친다.
    const next=walking && route[routeIndex];
    const [x,z]=next || [goal.x,goal.z];
    const dx=x-player.x,dz=z-player.z;
    const meters=Math.hypot(dx,dz)+(next ? routeLengths.at(-1)-routeLengths[routeIndex] : 0);
    arrow.style.transform='rotate('+(Math.atan2(dx,-dz)+player.yaw)+'rad)';
    distance.classList.toggle('arrived',near);
    setText($('destination'),goal.name+' · ');
    setText($('measure'),near?'':next?'남은 경로':'직선');
    setText(distance.querySelector('strong'),near?'도착':distanceText(meters));
    walkProgress.hidden=!next || near;
    if (next) walkProgress.value=Math.max(0,walkProgress.max-meters);
  }
  function updateHud(initialEntry=false) {
    signChoices();
    const quest=questAtGoal(), prayer=goal.id===prayerPlaceId;
    const signs=!!quest?.works?.length;
    const near=gap(goal,player)<=goal.radius && (!signs || nearbySigns.some(s=>s.questId===quest.id));
    setText($('online'),state.online==null?'—':state.online+'명');
    setText($('caught'),state.captureCount+'마리');
    showDistance(near);
    $('guide').disabled=!ready || leaving || (near && !walking);
    $('mission').hidden=!quest && !prayer;
    setText(missionLabel,signs?'작품 팻말 선택':prayer && !quest?'기도 미션 열기':'R퀘스트 열기');
    $('mission').disabled=!near || !ready || leaving;
    $('prayer').hidden=!prayer || !quest;
    $('prayer').disabled=!near || !ready || leaving;
    // 팻말은 도착한 자리에서 읽는다. 다른 목적지로 걷다가 만난 팻말도 키보드로 열 수 있다.
    if (signs && near) {
      $('mission').setAttribute('aria-controls','sign-list');
      $('mission').setAttribute('aria-expanded',String(!$('sign-list').hidden));
    } else {
      $('mission').removeAttribute('aria-controls');
      $('mission').removeAttribute('aria-expanded');
      $('sign-list').hidden=!nearbySigns.length;
    }
    $('read-sign').disabled=!ready || busy || leaving;
    const nearNpcs=initial.npcs.filter(n=>{
      const p=initial.places.find(p=>p.id===n.placeId);return p && gap(player,p)<=p.radius;
    });
    if (!nearNpcs.includes(selectedNpc)) {selectedNpc=null;closeSpeech();}
    activeNpc=selectedNpc??nearNpcs.find(n=>n.quest===quest?.id)??nearNpcs[0];
    $('talk').hidden=!activeNpc;
    const now=serverNow();
    candidate=state.animals.find(a=>reachable(a,now));
    $('catch').hidden=!candidate;
    $('catch').disabled=busy || leaving;
    if (candidate) setText($('catch').querySelector('span'),({snake:'뱀',boar:'멧돼지'}[candidate.type]??'까마귀')+' 포획');
    if (ready && near && arrivedAt!==goal) {
      arrivedAt=goal;
      if (!initialEntry || !fallback) announceArrival(initialEntry);
    } else if (!near && arrivedAt) {
      arrivedAt=null;
      if ($('status').classList.contains('arrived')) status('');
    }
  }
  // ── 로블록스식 HUD: 미션·꾸미기·지도·설정은 가운데 모달 카드, 대화는 왼쪽 위 알약 밑에 뜨는 작은 창 ──
  const panelTabs={missions:$('tab-missions'),chat:$('tab-chat'),decorate:$('tab-decorate'),map:$('tab-map'),settings:$('tab-settings')};
  const modalPanels=new Set(['missions','decorate','map','settings']);
  const backdrop=$('panel-backdrop');
  let activePanel=null;
  const mapOpen=()=>!mapPanel.hidden;
  function setPanel(name,force){
    let next=force===undefined?(activePanel===name?null:name):(force?name:null);
    if (fallback && !next) next='map'; // WebGL을 못 쓰면 지도가 주 화면이라 닫지 않는다.
    if (next && guideCardStone) closeGuideCard(); // 다른 메뉴를 열면 돌 안내 카드는 닫는다.
    activePanel=next;
    const modal=modalPanels.has(next);
    if (modal) { player.keys.clear(); player.releaseJoystick(); }
    syncBackdrop();
    net.setMissionOpen(next==='missions');
    net.setChatOpen(next==='chat');
    decoratePanel.hidden=next!=='decorate';
    if (next==='decorate') syncDecoratePanel();
    settingsPanel.hidden=next!=='settings';
    mapPanel.hidden=next!=='map';
    for (const [key,tab] of Object.entries(panelTabs)) {
      const on=key===next;
      tab.classList.toggle('active',on);
      tab.setAttribute('aria-expanded',String(on));
    }
    if (next==='map') { map.prepare(); drawMap(); }
  }
  // 모달(미션·꾸미기·지도·설정·돌 안내 카드)이 열려 있으면 뒤를 어둡게 덮는다.
  function syncBackdrop(){
    backdrop.hidden=!(guideCardStone || (activePanel && (modalPanels.has(activePanel) || fallback)));
  }
  backdrop.onclick=()=>{ if (guideCardStone) { closeGuideCard(); return; } setPanel(null); };
  $('tab-home').onclick=()=>open('home');
  for (const [key,tab] of Object.entries(panelTabs)) tab.onclick=()=>setPanel(key);
  $('close-map-panel').onclick=()=>{setPanel('map',false);$('tab-map').focus({preventScroll:true});};
  $('close-settings').onclick=()=>{setPanel('settings',false);$('tab-settings').focus({preventScroll:true});};
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || mapDialog.open) return;
    if (gameProgress && !gameProgress.hidden) { setProgressOpen(false); return; }
    if (guideCardStone) { closeGuideCard(); return; }
    if (activePanel) { const tab=panelTabs[activePanel]; setPanel(null); tab?.focus({preventScroll:true}); }
    else if (!$('sign-list').hidden && $('mission').hasAttribute('aria-controls')) {closeSigns();$('mission').focus();}
    else if (!$('dialogue').hidden) $('quiet').click();
  });
  $('wide-view').onclick=()=>{closeGuideCard();setPanel(null);wide(true);};
  // ⛶ 전체 화면: 브라우저 전체 화면을 켜고(가능하면) 가로 방향으로 잠근다.
  const fullscreenButton=$('tab-fullscreen');
  function syncFullscreen(){
    const on=!!(document.fullscreenElement||document.webkitFullscreenElement);
    fullscreenButton.classList.toggle('active',on);
    fullscreenButton.setAttribute('aria-pressed',String(on));
    fullscreenButton.setAttribute('aria-label',on?'전체 화면 끄기':'전체 화면');
    fullscreenButton.title=on?'전체 화면 끄기':'전체 화면';
    fullscreenButton.innerHTML=icon(on?'collapse':'expand');
  }
  fullscreenButton.onclick=async()=>{
    try {
      if (document.fullscreenElement||document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen(); else document.webkitExitFullscreen?.();
      } else {
        const root=document.documentElement;
        if (root.requestFullscreen) await root.requestFullscreen(); else root.webkitRequestFullscreen?.();
        try { await screen.orientation?.lock?.('landscape'); } catch {}
      }
    } catch { status('이 환경에서는 전체 화면을 쓸 수 없어요.'); }
    syncFullscreen();
  };
  document.addEventListener('fullscreenchange',syncFullscreen);
  document.addEventListener('webkitfullscreenchange',syncFullscreen);
  $('flip-x').onchange=e=>{player.reverseHorizontal=e.target.checked;};
  $('flip-y').onchange=e=>{player.camInvertY=e.target.checked;};
  $('reduce').checked=reduced;
  $('reduce').onchange=e=>{reduced=e.target.checked;};
  // 로블록스식 조작: 바닥 눌러서 걷기는 기본 꺼짐(조작 설정에서 켤 수 있다).
  player.tapToWalk=false;
  $('tap-walk').checked=false;
  $('tap-walk').onchange=e=>{player.tapToWalk=e.target.checked;};
  // 로블록스식 동적 조이스틱: 기본은 손을 대기 전에는 숨겨 두고 왼쪽 아래 터치 지점에 띄운다.
  // '조이스틱 항상 보이기'를 켜면 왼쪽 아래 고정 조이스틱이 늘 보인다. 선택은 이 브라우저에 기억한다.
  const JOY_ALWAYS_KEY='ss-camp.joyAlways.v1';
  const joyAlwaysInput=$('joy-always');
  let joyAlways=false;
  try { joyAlways=localStorage.getItem(JOY_ALWAYS_KEY)==='1'; } catch { /* 저장값을 못 읽어도 기본(숨김)으로 */ }
  player.setJoystickAlways(joyAlways);
  joyAlwaysInput.checked=joyAlways;
  joyAlwaysInput.onchange=e=>{
    joyAlways=e.target.checked;
    player.setJoystickAlways(joyAlways);
    try { localStorage.setItem(JOY_ALWAYS_KEY,joyAlways?'1':'0'); } catch { /* 저장 못 해도 이번 방문은 그대로 */ }
  };
  // 점프 버튼: 누르는 즉시(pointerdown) 뛴다.
  const jumpButton=$('jump');
  jumpButton.addEventListener('pointerdown',e=>{e.preventDefault();player.jump();});
  jumpButton.addEventListener('click',e=>{e.preventDefault();player.jump();});
  // 스프린트 토글: 누르면 달리기 상태가 유지된다(다시 누르면 걷기).
  const sprintButton=$('sprint');
  function setSprint(on){
    player.runToggle=!!on;
    sprintButton.classList.toggle('active',player.runToggle);
    sprintButton.setAttribute('aria-pressed',String(player.runToggle));
  }
  sprintButton.onclick=()=>setSprint(!player.runToggle);
  // ── 인월드 꾸미기(옷 색·아이템) 패널 — 바꾸면 내 아바타·저장값·방 안 모두에 바로 반영된다 ──
  const decorateButton=$('tab-decorate'), decoratePanel=$('decorate-panel'), decorateBody=$('decorate-body');
  // 캐릭터 남자/여자 — 누르면 그 자리에서 바로 바뀐다(내 아바타·저장값·방 안 모두).
  const decorateGenderGrid=document.createElement('div'); decorateGenderGrid.className='decorate-genders';
  decorateGenderGrid.setAttribute('role','radiogroup'); decorateGenderGrid.setAttribute('aria-label','캐릭터 남자 여자');
  const genderButtons=CAMP_GENDERS.map(g=>{
    const b=document.createElement('button'); b.type='button'; b.className='decorate-gender'; b.dataset.gender=g.id;
    b.setAttribute('role','radio'); b.setAttribute('aria-label',g.name);
    const ic=document.createElement('span'); ic.className='decorate-gender-icon'; ic.textContent=g.icon; ic.setAttribute('aria-hidden','true');
    const nm=document.createElement('span'); nm.textContent=g.name;
    b.append(ic,nm);
    b.addEventListener('click',()=>applyGender(g.id));
    return b;
  });
  decorateGenderGrid.append(...genderButtons);
  const decorateLookGrid=document.createElement('div'); decorateLookGrid.className='decorate-looks';
  decorateLookGrid.setAttribute('role','radiogroup'); decorateLookGrid.setAttribute('aria-label','옷 색');
  const lookButtons=CAMP_LOOKS.map(l=>{
    const b=document.createElement('button'); b.type='button'; b.className='decorate-swatch'; b.dataset.look=l.id;
    b.setAttribute('role','radio'); b.setAttribute('aria-label',l.name); b.title=l.name; b.style.background=l.coat; b.textContent=l.icon;
    b.addEventListener('click',()=>applyLook(l.id,myItems));
    return b;
  });
  decorateLookGrid.append(...lookButtons);
  const decorateItemGrid=document.createElement('div'); decorateItemGrid.className='decorate-items';
  decorateItemGrid.setAttribute('role','group'); decorateItemGrid.setAttribute('aria-label','꾸미기 아이템');
  // 점수로 열리는 순서(망토 50 → 교사 별 100 → 전투복 150 → 면류관 200 → 빛나는 효과 300)대로 보여 준다.
  const decorateItemList=[...CAMP_ITEMS].sort((a,b)=>(ITEM_UNLOCK_SCORES[a.id]??999)-(ITEM_UNLOCK_SCORES[b.id]??999));
  const itemButtons=decorateItemList.map(it=>{
    const b=document.createElement('button'); b.type='button'; b.className='decorate-item'; b.dataset.item=it.id;
    b.setAttribute('role','checkbox'); b.title=it.note||it.name;
    const ic=document.createElement('span'); ic.className='decorate-item-icon'; ic.textContent=it.icon; ic.setAttribute('aria-hidden','true');
    const text=document.createElement('span'); text.className='decorate-item-text';
    const nm=document.createElement('span'); nm.className='decorate-item-name'; nm.textContent=it.name;
    const lock=document.createElement('span'); lock.className='decorate-item-lock'; lock.hidden=true;
    text.append(nm,lock);
    b.append(ic,text);
    b.dataset.note=it.note||it.name;
    b.addEventListener('click',()=>{
      if(b.disabled) return;
      const next=new Set(myItems);
      if(next.has(it.id)) next.delete(it.id); else next.add(it.id);
      applyLook(myLook||'pine',[...next]);
    });
    return b;
  });
  decorateItemGrid.append(...itemButtons);
  const decorateGenderTitle=document.createElement('h3'); decorateGenderTitle.textContent='캐릭터 (남자 / 여자)';
  const decorateLookTitle=document.createElement('h3'); decorateLookTitle.textContent='옷 색 (언제나 무료)';
  const decorateItemTitle=document.createElement('h3'); decorateItemTitle.textContent='꾸미기 아이템 (점수로 열려요)';
  decorateBody.append(decorateGenderTitle,decorateGenderGrid,decorateLookTitle,decorateLookGrid,decorateItemTitle,decorateItemGrid);
  function syncDecoratePanel(){
    const active=myLook||'pine';
    for(const b of genderButtons){const on=b.dataset.gender===myGender;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on));}
    for(const b of lookButtons){const on=b.dataset.look===active;b.classList.toggle('selected',on);b.setAttribute('aria-checked',String(on));}
    const score=Math.max(0,Math.round(Number(game?.score)||0));
    const unlocked=new Set(game?.unlockedItems||[]);
    for(const b of itemButtons){
      const id=b.dataset.item, need=gameUnlockScore(id), open=unlocked.has(id), on=open && myItems.includes(id);
      b.disabled=!open;
      b.classList.toggle('locked',!open);
      b.classList.toggle('selected',on);
      b.setAttribute('aria-checked',String(on));
      const lock=b.querySelector('.decorate-item-lock');
      if(lock){ lock.hidden=open; if(!open) lock.textContent=`🔒 ${need}점 필요 · ${Math.min(score,need)}/${need}점`; }
      const name=itemById(id)?.name||id;
      b.setAttribute('aria-label', open ? `${name}${on?' 장착 중':' 장착하기'}` : `${name} 잠김, ${need}점 필요 (지금 ${score}점)`);
      b.title=open ? (b.dataset.note||name) : `${name} · ${need}점을 모으면 열려요 (지금 ${score}점)`;
    }
  }
  function applyLook(nextLook,nextItems){
    myLook=lookById(nextLook)?nextLook:(myLook||'pine');
    const unlocked=new Set(game?.unlockedItems||[]);
    myItems=sanitizeItems(nextItems).filter(id=>!gameReady || unlocked.has(id));
    initial.look=myLook; initial.gender=myGender; initial.equipment=myItems;
    updateCampLook({look:myLook,gender:myGender,items:myItems});
    net.setLook(myLook,myItems,myGender);
    if(scene) scene.refresh(netState(state));
    syncDecoratePanel();
  }
  function applyGender(nextGender){
    const g=sanitizeGender(nextGender);
    if(g===myGender) return;
    myGender=g;
    initial.gender=myGender;
    updateCampLook({look:myLook,gender:myGender,items:myItems});
    net.setLook(myLook,myItems,myGender);
    if(scene) scene.refresh(netState(state));
    syncDecoratePanel();
  }
  $('decorate-close').onclick=()=>{setPanel('decorate',false);decorateButton.focus({preventScroll:true});};
  syncDecoratePanel();
  // ── 점수 칩(오른쪽 위): 누르면 별·황금 별·바위 도장 진행을 작게 펼쳐 보여 준다 ──
  const gameChip=$('game-chip'), gameProgress=$('game-progress');
  function setProgressOpen(open){
    if(!gameChip || !gameProgress) return;
    gameProgress.hidden=!open;
    gameChip.setAttribute('aria-expanded',String(!!open));
    clearTimeout(progressTimer);
    if(open){ syncGameHud(); progressTimer=setTimeout(()=>{ if(alive && gameProgress){ gameProgress.hidden=true; gameChip.setAttribute('aria-expanded','false'); } },6000); }
  }
  gameChip.onclick=()=>{ unlockSfx(); setProgressOpen(gameProgress.hidden); };
  document.addEventListener('pointerdown',e=>{
    if(!gameProgress || gameProgress.hidden) return;
    if(e.target.closest?.('#game-chip, #game-progress')) return;
    setProgressOpen(false);
  });
  function drawMap() {
    if (mapOpen()) map.draw(player,state,goal,questAtGoal()?.releaseDay,route,fallback,routeIndex);
  }
  $('larger').onclick=()=>{map.zoom(1.65);drawMap();};
  $('smaller').onclick=()=>{map.zoom(1/1.65);drawMap();};
  $('map-reset').onclick=()=>{map.reset();drawMap();};
  function expandMap(expand) {
    $('map-reset').hidden=!expand;
    $('close-map').hidden=!expand;
    $('big-map').hidden=expand;
    if (expand) {
      player.keys.clear();player.releaseJoystick();
      mapDialog.append(mapPanel);mapPanel.hidden=false;mapDialog.showModal();$('close-map').focus();
    } else {
      mapDialog.before(mapPanel);mapPanel.hidden=activePanel!=='map';
      $('big-map').focus({preventScroll:true});
    }
    drawMap();
  }
  $('big-map').onclick=()=>expandMap(true);
  $('close-map').onclick=()=>mapDialog.close();
  mapDialog.onclose=()=>expandMap(false);
  $('retry').onclick=()=>open('world');
  // ── 돌 안내 근접 프롬프트(Roblox ProximityPrompt) + 상세 카드 ──
  // 발 위치(player.x, player.z)가 바위 중심 반경 360° 안에 들어오면 아래 가운데에 안내 버튼이 뜬다.
  const proximity=$('proximity'), proximityBtn=$('proximity-btn'), proximityLabel=$('proximity-label'), proximityEmoji=$('proximity-emoji');
  const guideCard=$('guide-card');
  let guideCardStone=null, guidePlayingKey=null, proximityStone=null, guideUiKey='';
  onGuideAudioChange(key=>{ guidePlayingKey=key; syncGuideUI(); });
  guideCardStone=null;
  function guidePartNode(part){
    const p=document.createElement('p');
    if (typeof part==='string') { p.textContent=part; return p; }
    if (part && typeof part.q==='string') { p.className='guide-q'; p.textContent=part.q; return p; }
    const t=String(part?.t??''), em=String(part?.em??'');
    if (em && t.includes(em)) {
      const i=t.indexOf(em);
      const strong=document.createElement('strong'); strong.textContent=em;
      p.append(t.slice(0,i),strong,t.slice(i+em.length));
    } else p.textContent=t;
    return p;
  }
  function renderGuideText(stone){
    const box=$('guide-text'); box.replaceChildren();
    for (const block of stone.body || []) for (const part of block.p || []) box.append(guidePartNode(part));
    $('guide-duration').textContent=stone.durationSec ? ('안내 음성 약 '+Math.round(stone.durationSec)+'초') : '';
    const body=guideCard.querySelector('.modal-body'); if (body) body.scrollTop=0;
  }
  // ── 바위 퀴즈 + 도장(성자바위·낙타바위) — 돌 안내 카드 아래쪽 붙박이 칸 ──
  // 서버(game.quizzes)의 문제·보기로 풀고, 제출은 { t:'quiz', rockId, answers } → quizResult 로 답이 온다.
  const guideQuizBox=$('guide-quiz');
  const quizUi=new Map(); // rockId → { open, answers[], submitting, msg, msgOk }
  let quizSubmitTimer=0;
  function quizForStone(stone){
    if (!stone) return null;
    return (game?.quizzes||[]).find(q=>q.placeId===stone.placeId) || null;
  }
  function quizState(quizId){
    let st=quizUi.get(quizId);
    if (!st) { st={open:false, answers:[], submitting:false, msg:'', msgOk:false}; quizUi.set(quizId,st); }
    return st;
  }
  function quizStamped(quizId){ return Array.isArray(game?.stamps) && game.stamps.includes(quizId); }
  function renderGuideQuiz(){
    if (!guideQuizBox) return;
    const stone=guideCardStone;
    const quiz=stone ? quizForStone(stone) : null;
    if (!stone || !quiz) { guideQuizBox.hidden=true; guideQuizBox.replaceChildren(); return; }
    guideQuizBox.hidden=false;
    if (quizStamped(quiz.id)) {
      const badge=document.createElement('div'); badge.className='guide-stamp-done';
      const ic=document.createElement('span'); ic.textContent='💮'; ic.setAttribute('aria-hidden','true');
      const txt=document.createElement('span'); txt.textContent='도장 완료!';
      const pts=document.createElement('b'); pts.textContent=`+${quiz.points||20}점`;
      badge.append(ic,txt,pts);
      guideQuizBox.replaceChildren(badge);
      return;
    }
    const st=quizState(quiz.id);
    if (st.answers.length!==quiz.questions.length) st.answers=quiz.questions.map((_,i)=>st.answers[i] ?? null);
    if (!st.open) {
      const b=document.createElement('button'); b.type='button'; b.className='guide-quiz-open';
      b.textContent=`🎯 퀴즈 풀고 도장 받기 (+${quiz.points||20}점)`;
      b.onclick=()=>{ unlockSfx(); st.open=true; st.msg=''; renderGuideQuiz(); };
      guideQuizBox.replaceChildren(b);
      return;
    }
    const wrap=document.createElement('div'); wrap.className='guide-quiz-list';
    const head=document.createElement('p'); head.className='guide-quiz-head';
    head.textContent=`🎯 ${quiz.name} 퀴즈 · 다 맞히면 도장 +${quiz.points||20}점`;
    wrap.append(head);
    quiz.questions.forEach((q,qi)=>{
      const fs=document.createElement('fieldset'); fs.className='guide-quiz-q';
      const lg=document.createElement('legend'); lg.textContent=`${qi+1}. ${q.q}`;
      const choices=document.createElement('div'); choices.className='guide-quiz-choices';
      q.choices.forEach((choice,ci)=>{
        const b=document.createElement('button'); b.type='button'; b.className='quiz-choice';
        const on=st.answers[qi]===ci;
        b.textContent=choice; b.setAttribute('aria-pressed',String(on));
        if (on) b.classList.add('selected');
        b.onclick=()=>{ if (st.submitting) return; st.answers[qi]=ci; st.msg=''; st.msgOk=false; renderGuideQuiz(); };
        choices.append(b);
      });
      fs.append(lg,choices);
      wrap.append(fs);
    });
    const actions=document.createElement('div'); actions.className='guide-quiz-actions';
    const ready=st.answers.every(a=>a!=null) && !st.submitting;
    const submit=document.createElement('button'); submit.type='button'; submit.className='guide-quiz-submit';
    submit.disabled=!ready;
    submit.textContent=st.submitting ? '확인 중…' : '💮 도장 도전!';
    submit.onclick=()=>submitGuideQuiz(quiz);
    const cancel=document.createElement('button'); cancel.type='button'; cancel.className='guide-quiz-cancel';
    cancel.textContent='접기';
    cancel.onclick=()=>{ if (st.submitting) return; st.open=false; st.msg=''; renderGuideQuiz(); };
    actions.append(submit,cancel);
    wrap.append(actions);
    if (st.msg) {
      const msg=document.createElement('p'); msg.className='guide-quiz-msg'+(st.msgOk?' ok':'');
      msg.setAttribute('role','status'); msg.textContent=st.msg;
      wrap.append(msg);
    }
    guideQuizBox.replaceChildren(wrap);
  }
  function submitGuideQuiz(quiz){
    const st=quizState(quiz.id);
    if (!quiz || st.submitting) return;
    if (!net.connected) { st.msgOk=false; st.msg='연결을 기다리고 있어요. 잠시 뒤 다시 눌러 주세요.'; renderGuideQuiz(); return; }
    if (!st.answers.every(a=>a!=null)) return;
    st.submitting=true; st.msg=''; st.msgOk=false;
    if (!net.submitQuiz(quiz.id, st.answers.slice())) {
      st.submitting=false; st.msgOk=false; st.msg='연결을 기다리고 있어요. 잠시 뒤 다시 눌러 주세요.'; renderGuideQuiz(); return;
    }
    renderGuideQuiz();
    clearTimeout(quizSubmitTimer);
    quizSubmitTimer=setTimeout(()=>{
      if (!alive) return;
      const s=quizUi.get(quiz.id);
      if (s?.submitting) { s.submitting=false; s.msgOk=false; s.msg='응답이 늦어지고 있어요. 다시 눌러 주세요.'; renderGuideQuiz(); }
    }, 5000);
  }
  function handleQuizResult(msg){
    clearTimeout(quizSubmitTimer);
    const quiz=(game?.quizzes||[]).find(q=>q.id===msg.rockId);
    const st=quizState(msg.rockId);
    st.submitting=false;
    if (msg.ok && msg.stamp) {
      st.msg=''; st.msgOk=true; st.open=false; st.answers=st.answers.map(()=>null);
      playStampChime();
      bumpScoreChip();
      const total=Math.max(0,Math.round(Number(game?.score)||0));
      net.toast(`💮 ${quiz?.name||'바위'} 도장 쾅! +${msg.points||quiz?.points||20}점 (총 ${total}점)`, 2600, 'unlock');
      if (msg.newlyUnlocked?.length) celebrateUnlock(msg.newlyUnlocked, 1400);
    } else if (msg.ok && msg.alreadyStamped) {
      st.msg=''; st.msgOk=true; st.open=false;
    } else {
      st.msgOk=false;
      st.msg=msg.message||'아쉬워요! 안내를 다시 듣고 한 번 더 풀어 보세요.';
      playMissBlip();
    }
    if (guideCardStone) renderGuideQuiz();
  }
  function syncGuideUI(){
    const playing=guidePlayingKey, active=guideCardStone, stone=proximityStone, playingStone=guidePlayingKey?stoneGuideByPlace(guidePlayingKey):null;
    const blocked=!!activePanel || !!active;
    let show=false, target=null, playingShow=false;
    if (!blocked) {
      if (stone) { show=true; target=stone; playingShow=playing===stone.placeId; }
      else if (playingStone) { show=true; target=playingStone; playingShow=true; }
    }
    const key=[show,target?.placeId||'',playingShow,active?.placeId||'',active&&playing===active.placeId].join('|');
    if (key===guideUiKey) return;
    guideUiKey=key;
    guideCard.hidden=!active;
    if (active) {
      $('guide-title').textContent='🎧 '+active.place+' 안내';
      const on=playing===active.placeId;
      const play=$('guide-play'); play.textContent=on?'⏹ 멈추기':'▶ 재생';
      play.classList.toggle('playing',on); play.setAttribute('aria-pressed',String(on));
    }
    proximity.hidden=!show;
    if (show) {
      // 아이콘은 왼쪽 proximityEmoji 한 곳에만 둔다(예전에는 라벨 앞에도 이모지가 붙어 두 개로 보였다).
      proximityLabel.textContent=target.place+' 안내 '+(playingShow?'멈추기':'듣기');
      proximityEmoji.textContent=playingShow?'⏹':'🎧';
      proximityBtn.classList.toggle('playing',playingShow);
      proximityBtn.dataset.place=target.placeId;
    }
  }
  function openGuideCard(stone){
    if (!stone) return;
    if (activePanel) setPanel(null);
    guideCardStone=stone; guideUiKey='';
    renderGuideText(stone); renderGuideQuiz(); syncBackdrop(); syncGuideUI();
  }
  function closeGuideCard(){
    if (!guideCardStone) return;
    guideCardStone=null; guideUiKey='';
    syncBackdrop(); syncGuideUI();
  }
  function updateProximity(){
    const inside=stoneGuideAt(player.x,player.z);
    proximityStone=inside;
    if (guideCardStone && !inside) closeGuideCard(); // 반경 밖으로 나가면 카드는 닫는다(음성은 계속 재생).
    syncGuideUI();
  }
  function startGuide(stone){
    if (!stone) return;
    openGuideCard(stone);
    if (guidePlayingKey!==stone.placeId) toggleGuideAudio(stone.placeId);
  }
  proximityBtn.onclick=()=>{
    const stone=proximityStone || (guidePlayingKey?stoneGuideByPlace(guidePlayingKey):null);
    if (!stone) return;
    if (guidePlayingKey===stone.placeId) { toggleGuideAudio(stone.placeId); return; }
    startGuide(stone);
  };
  $('guide-close').onclick=()=>closeGuideCard();
  $('guide-play').onclick=()=>{ if (guideCardStone) toggleGuideAudio(guideCardStone.placeId); };
  // PC에서는 E 키로도 열고 닫고 재생/정지한다(입력창에 타자 중일 때는 무시).
  document.addEventListener('keydown',e=>{
    if ((e.key!=='e' && e.key!=='E') || e.altKey || e.ctrlKey || e.metaKey || mapDialog.open) return;
    const t=e.target;
    if (t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable)) return;
    if (guideCardStone) { e.preventDefault(); closeGuideCard(); return; }
    if (activePanel) return;
    if (proximityStone) {
      e.preventDefault();
      if (guidePlayingKey===proximityStone.placeId) toggleGuideAudio(proximityStone.placeId);
      else startGuide(proximityStone);
    } else if (guidePlayingKey) { e.preventDefault(); toggleGuideAudio(guidePlayingKey); }
  });
  function tick(t) {
    if (!alive) return;
    animFrame=requestAnimationFrame(tick);
    if (document.hidden || !ready || leaving) return;
    const dt=Math.min(0.09,(t-updateClock)/1000);
    updateClock=t;
    if (mapOpen()) map.prepare();
    advance();player.update(dt);
    updateProximity();
    autoCollect();
    scene?.draw(dt,state,serverNow(),reduced);
    if (netDirty && scene && t-lastNetRefresh>70) { scene.refresh(netState(state)); netDirty=false; lastNetRefresh=t; }
    if (t-mapClock>(fallback?125:350)) {
      drawMap();
      mapClock=t;updateHud();
    }
    // 내 위치를 10Hz(멈춰 있으면 1Hz)로 방에 보낸다.
    const movedNow=Math.hypot(player.x-netLastX,player.z-netLastZ)>0.02;
    if (t-netSentAt>(movedNow?100:1000)) {
      if (net.sendMove(player.x,player.z,player.rot,player.anim)) { netSentAt=t; netLastX=player.x; netLastZ=player.z; }
    }
    if (!inFlight && !busy && t-sentAt>(gap(position,player)>0.02 ? (net.connected?2500:500) : 3500)) {
      sentAt=t;void sync().catch(()=>{});
    }
    if (t-pollAt>=3500) {pollAt=t;void poll();}
  }
  updateHud();
  drawMap();
  async function prepareScene() {
    if (showcase) {
      await missionList;
      if (!alive) return;
      const letter=quests.find(q=>q.id==='q5');
      if (letter?.state!=='COMPLETED' && letter?.current?.effect!=='letter') {
        initial.npcs=initial.npcs.filter(n=>!(n.fixture && n.quest==='q5' && n.role==='angel'));
      }
    }
    // HIDE_LEGACY_QUESTS: 기존 퀘스트 안내자(배역)·장소 이름표(1일차~10일차)를 3D 장면에서만 뺀다. places·npcs 데이터는 그대로다.
    const sceneInitial=HIDE_LEGACY_QUESTS?{...initial,npcs:[],places:initial.places.filter(p=>!p.day && p.id!=='prayer')}:initial;
    return buildCampScene(canvas,camera,player,sceneInitial,()=>alive,status);
  }
  void prepareScene().then(created=>{
    scene=created;
    scene?.setSigns(quests);
    scene?.refresh(netState(state));
    if(netMissions) scene?.setMissions(netMissions);
    if(activeMissionId) scene?.setActiveMission(activeMissionId);
    if(gameReady && scene?.game){ scene.game.setCatalog({stars:game.stars,goldens:game.goldens}); scene.game.setCollected(game.collected); }
  }).catch(()=>{
    if (!alive) return;
    fallback=true;document.body.classList.add('flat');
    canvas.tabIndex=-1;
  }).finally(()=>{
    if (!alive) return;
    ready=true;player.enabled=true;updateClock=performance.now();
    if (fallback) { status('3D를 사용할 수 없어 지도로 탐방합니다.'); setPanel('map',true); }
    updateHud(true);drawMap();
    if (effect) {
      const actors=initial.npcs.filter(n=>n.placeId===goal.id);
      const guide=(effect==='letter' && actors.find(n=>n.role==='angel')) || actors[0];
      scene?.play(effect,player.x,player.z,reduced,guide?.id);
    }
    animFrame=requestAnimationFrame(tick);
  });
  return async()=>{
    leaving=true;alive=false;cancelAnimationFrame(animFrame);cancelWalk();player.releaseJoystick();audio?.pause();
    clearTimeout(statusTimer); clearTimeout(progressTimer); clearTimeout(quizSubmitTimer);
    for(const id of unlockTimers) clearTimeout(id); unlockTimers.clear();
    net.destroy();
    scene?.dispose();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (!parked) await park().catch(()=>{});
  };
};
