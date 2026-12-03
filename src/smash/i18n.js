// 언어: 한국어·English·日本語. 고른 언어는 저장하고, 처음엔 브라우저 언어를 따른다.
export const LANGS = { ko: '한국어', en: 'English', ja: '日本語' };
const saved = (() => {
  try {
    return localStorage.getItem('hb.lang');
  } catch (e) {
    return null;
  }
})();
const auto = () => {
  for (const l of navigator.languages ?? [navigator.language ?? 'en']) {
    const s = (l || '').slice(0, 2).toLowerCase();
    if (LANGS[s]) return s;
  }
  return 'en';
};
export let LANG = LANGS[new URLSearchParams(location.search).get('lang')]
  ? new URLSearchParams(location.search).get('lang')
  : LANGS[saved]
    ? saved
    : auto();

const S = {
  ko: {
    logo: '두근<em>두근</em>대결 스매쉬',
    doc: '두근두근대결 스매쉬',
    tap: '터치해서 시작',
    go: '시작하기',
    players: (n) => (n === 2 ? '1대1' : `${n}인 난전`),
    place: (n) => `${n}위`,
    out: '탈락',
    G: '방어',
    team2: '2대2 팀전',
    teamName: (n) => (n ? '블루 팀' : '레드 팀'),
    teamWin: (n) => (n ? '블루 팀 승리!' : '레드 팀 승리!'),
    teamTip: '팀원 옆 기술2: 지원 · 방어+기술1: 끌어오기 · 방어 두 번: 하이파이브',
    rot: '화면을 가로로 돌려 주세요',
    home: (n) => `홈 무대 ${n}`,
    on: '소리 켜짐',
    off: '소리 꺼짐',
    next: '다음 상대',
    again: '다시 도전',
    replay: '다시 하기',
    restart: '처음부터 다시',
    toSel: '캐릭터 고르기',
    win: '승리!',
    lose: '패배',
    wins: (n) => `${n} 승리`,
    draw: '무승부',
    boss: '대장 격파!',
    bossNext: '형 맥스 T가 복수하러 왔다',
    revenge: '복수전 시작',
    bossGo: '대장전 시작',
    clear: '올 클리어!',
    stage: (n) => `STAGE ${n}`,
    bossStage: '대장전',
    revStage: '형의 복수전',
    cameo: '동생 맥스 참전!',
    duo: '브라더 버스터!!',
    loading: '불러오는 중…',
    fail: '불러오기 실패',
    hidden: '숨은 캐릭터',
    P: '약',
    K: '강',
    S1: '기술1',
    S2: '기술2',
    SP: '초필살',
    blueMeteor: '블루 메테오',
    unlocked: '숨은 캐릭터 맥스와 맥스 T를 고를 수 있어요',
  },
  en: {
    logo: 'Heart<em>beat</em> Smash',
    doc: 'Heartbeat Smash',
    tap: 'Tap to start',
    go: 'Start',
    players: (n) => (n === 2 ? '1 vs 1' : `${n}-player brawl`),
    place: (n) => ['', '1st', '2nd', '3rd', '4th'][n] + ' place',
    out: 'Out',
    G: 'Shield',
    team2: '2 vs 2 teams',
    teamName: (n) => (n ? 'Blue team' : 'Red team'),
    teamWin: (n) => (n ? 'Blue team wins!' : 'Red team wins!'),
    teamTip: 'Skill 2 by ally: support · Shield + Skill 1: pull back · Shield twice: high five',
    rot: 'Turn your phone sideways to play',
    home: (n) => `Home: ${n}`,
    on: 'Sound on',
    off: 'Sound off',
    next: 'Next opponent',
    again: 'Try again',
    replay: 'Play again',
    restart: 'Play again',
    toSel: 'Characters',
    win: 'Victory!',
    lose: 'Defeat',
    wins: (n) => `${n} wins`,
    draw: 'Draw',
    boss: 'Boss defeated!',
    bossNext: 'Max T, his big brother, wants revenge',
    revenge: 'Start rematch',
    bossGo: 'Face the boss',
    clear: 'All clear!',
    stage: (n) => `STAGE ${n}`,
    bossStage: 'BOSS',
    revStage: 'REVENGE',
    cameo: 'Little brother Max joins!',
    duo: 'BROTHER BUSTER!!',
    loading: 'Loading…',
    fail: 'Failed to load',
    hidden: 'Hidden character',
    P: 'Light',
    K: 'Heavy',
    S1: 'Skill 1',
    S2: 'Skill 2',
    SP: 'SUPER',
    blueMeteor: 'Blue Meteor',
    unlocked: 'Max and Max T are now playable',
  },
  ja: {
    logo: 'ドキ<em>ドキ</em>対決スマッシュ',
    doc: 'ドキドキ対決スマッシュ',
    tap: 'タップしてスタート',
    go: 'スタート',
    players: (n) => (n === 2 ? '1対1' : `${n}人乱闘`),
    place: (n) => `${n}位`,
    out: '脱落',
    G: 'シールド',
    team2: '2対2チーム戦',
    teamName: (n) => (n ? 'ブルーチーム' : 'レッドチーム'),
    teamWin: (n) => (n ? 'ブルーチームの勝利！' : 'レッドチームの勝利！'),
    teamTip: '味方の隣で技2：サポート · シールド+技1：引き戻す · シールド2回：ハイタッチ',
    rot: '画面を横向きにしてね',
    home: (n) => `ホーム ${n}`,
    on: 'サウンド オン',
    off: 'サウンド オフ',
    next: '次の相手へ',
    again: 'もう一度',
    replay: 'もう一度',
    restart: '最初から',
    toSel: 'キャラ選択',
    win: '勝利！',
    lose: '敗北',
    wins: (n) => `${n}の勝利`,
    draw: '引き分け',
    boss: 'ボス撃破！',
    bossNext: '兄のマックスTが仕返しに来た',
    revenge: 'リベンジ戦へ',
    bossGo: 'ボス戦へ',
    clear: 'オールクリア！',
    stage: (n) => `STAGE ${n}`,
    bossStage: 'ボス戦',
    revStage: '兄のリベンジ',
    cameo: '弟マックス参戦！',
    duo: 'ブラザーバスター!!',
    loading: '読み込み中…',
    fail: '読み込み失敗',
    hidden: '隠しキャラ',
    P: '弱',
    K: '強',
    S1: '技1',
    S2: '技2',
    SP: '必殺',
    blueMeteor: 'ブルーメテオ',
    unlocked: '隠しキャラのマックスとマックスTが使えるよ',
  },
};
const HOMES = {
  ko: {
    rooftop: '옥상',
    boxing: '복싱장',
    castle: '성',
    neon: '네온 거리',
    wrestle: '레슬링장',
    park: '공원',
    moon: '달',
    shrine: '신사',
    galaxy: '우주',
    stadium: '야구장',
    gym: '체육관',
  },
  en: {
    rooftop: 'Rooftop',
    boxing: 'Boxing gym',
    castle: 'Castle',
    neon: 'Neon street',
    wrestle: 'Wrestling ring',
    park: 'Park',
    moon: 'Moon',
    shrine: 'Shrine',
    galaxy: 'Galaxy',
    stadium: 'Ballpark',
    gym: 'Gym',
  },
  ja: {
    rooftop: '屋上',
    boxing: 'ボクシングジム',
    castle: 'お城',
    neon: 'ネオン街',
    wrestle: 'プロレスリング',
    park: '公園',
    moon: '月',
    shrine: '神社',
    galaxy: '宇宙',
    stadium: '野球場',
    gym: '体育館',
  },
};
// 이름 · 한 줄 소개 · 초필살 이름
const NAMES = {
  rin: {
    ko: ['린', '번개 발차기', '뇌섬 雷閃'],
    en: ['Rin', 'Lightning kick', 'Thunder Flash'],
    ja: ['リン', '稲妻キック', '雷閃'],
  },
  maya: {
    ko: ['마야', '불꽃 주먹', '메테오 배러지'],
    en: ['Maya', 'Blazing fist', 'Meteor Barrage'],
    ja: ['マヤ', '炎の拳', 'メテオバラージ'],
  },
  aria: {
    ko: ['아리아', '별빛 공주', '로열 저지먼트'],
    en: ['Aria', 'Starlight princess', 'Royal Judgment'],
    ja: ['アリア', '星明かりの姫', 'ロイヤルジャッジメント'],
  },
  yume: {
    ko: ['유메', '지뢰계 하트', '하트 브레이크'],
    en: ['Yume', 'Landmine heart', 'Heartbreak'],
    ja: ['ユメ', '地雷系ハート', 'ハートブレイク'],
  },
  max: {
    ko: ['맥스', '복면 레슬러', '타이탄 버스터'],
    en: ['Max', 'Masked wrestler', 'Titan Buster'],
    ja: ['マックス', '覆面レスラー', 'タイタンバスター'],
  },
  maxT: {
    ko: ['맥스 T', '맥스의 형', '브라더 버스터'],
    en: ['Max T', "Max's big brother", 'Brother Buster'],
    ja: ['マックスT', 'マックスの兄', 'ブラザーバスター'],
  },
  mochi: {
    ko: ['모찌', '찹쌀떡 고양이', '냥냥 메테오'],
    en: ['Mochi', 'Rice cake cat', 'Meow Meteor'],
    ja: ['モチ', 'おもち猫', 'ニャンニャンメテオ'],
  },
  luna: {
    ko: ['루나', '달토끼', '문 래빗 저지먼트'],
    en: ['Luna', 'Moon rabbit', 'Moon Rabbit Judgment'],
    ja: ['ルナ', '月うさぎ', 'ムーンラビットジャッジメント'],
  },
  haru: {
    ko: ['하루', '여우불 무녀', '구미호 九尾狐'],
    en: ['Haru', 'Foxfire shrine maiden', 'Nine-Tailed Fox'],
    ja: ['ハル', '狐火の巫女', '九尾狐'],
  },
  nari: {
    ko: ['나리', '홈런 타자', '만루 홈런'],
    en: ['Nari', 'Home run hitter', 'Grand Slam'],
    ja: ['ナリ', 'ホームランバッター', '満塁ホームラン'],
  },
  soi: {
    ko: ['소이', '졸린 에이스', '시간차 공격'],
    en: ['Soi', 'Sleepy ace', 'Quick Combo Spike'],
    ja: ['ソイ', '眠たげエース', '時間差攻撃'],
  },
  poyong: {
    ko: ['뽀용', '별 요정', '은하수 샤워'],
    en: ['Poyong', 'Star fairy', 'Milky Way Shower'],
    ja: ['ポヨン', '星の妖精', '天の川シャワー'],
  },
};
export const t = (k, ...a) => {
  const v = S[LANG][k] ?? S.ko[k] ?? k;
  return typeof v === 'function' ? v(...a) : v;
};
export const homeName = (th) => HOMES[LANG][th] ?? '';
export function applyNames(CH) {
  for (const k in NAMES) if (CH[k]) [CH[k].name, CH[k].sub, CH[k].superName] = NAMES[k][LANG];
}
export function setLang(l) {
  if (!LANGS[l]) return;
  LANG = l;
  try {
    localStorage.setItem('hb.lang', l);
  } catch (e) {}
}
