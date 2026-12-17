export type AthleteId =
  | 'alchemist'
  | 'baba-yaga'
  | 'banana'
  | 'blimp'
  | 'centaur'
  | 'cheerleader'
  | 'coach'
  | 'copycat'
  | 'dicemonger'
  | 'duelist'
  | 'egg'
  | 'flip-flop'
  | 'genius'
  | 'gunk'
  | 'hare'
  | 'heckler'
  | 'huge-baby'
  | 'hypnotist'
  | 'inchworm'
  | 'lackey'
  | 'leaptoad'
  | 'legs'
  | 'lovable-loser'
  | 'magician'
  | 'mastermind'
  | 'mouth'
  | 'party-animal'
  | 'rocket-scientist'
  | 'romantic'
  | 'scoocher'
  | 'sisyphus'
  | 'skipper'
  | 'stickler'
  | 'suckerfish'
  | 'third-wheel'
  | 'twin';

export interface AthleteDef {
  id: AthleteId;
  index: string;
  nameZh: string;
  nameEn: string;
  /**
   * 圖片路徑預設指向 /images/athletes/<id>.png（對應專案資料夾 public/images/athletes/<id>.png）。
   * 若使用者想自行換圖，只要直接替換該資料夾內的同名 PNG 圖片，或在此欄位修改檔名即可！
   */
  image: string;
  tag: string;
  isOptional: boolean;
  summary: string;
  ruleNote: string;
  example: string;
}

export type TrackType = 'mild' | 'wild';
export type SpecialSpaceType = 'arrow' | 'trip' | 'star';

export interface SpecialSpace {
  pos: number;
  type: SpecialSpaceType;
  delta?: number;
  /** 實體棋盤上的箭頭視覺朝向：left 或 right */
  visualDir?: 'left' | 'right';
  label: string;
}

export type DraftMode = 'snake' | 'random';
export type TrackScheduleMode = 'standard' | 'all-wild' | 'all-mild';
export type RoomPhase = 'lobby' | 'draft' | 'pick' | 'race' | 'heat_result' | 'game_over';

export interface PlayerInfo {
  id: string;
  name: string;
  color: string;
  isAi: boolean;
  isHost: boolean;
  connected: boolean;
  roster: AthleteId[];
  usedAthletes: AthleteId[];
  goldTrophies: number[];
  silverTrophies: number[];
  starCoins: number;
  penaltyPoints: number;
  totalScore: number;
  pickedReady: boolean;
}

export interface RacerOnTrack {
  racerUid: string;
  athleteId: AthleteId;
  /** 若為蛋蛋、雙胞胎或模仿貓，代表目前實際生效中的複製技能 ID */
  effectivePowerId: AthleteId;
  copiedLabel?: string;
  predictedWinnerUid?: string;
  ownerId: string;
  ownerName: string;
  ownerColor: string;
  pos: number;
  tripped: boolean;
  eliminated: boolean;
  finishRank: number | null;
  turnStartPos: number;
}

export interface ChoiceOption {
  id: string;
  label: string;
  sublabel?: string;
  variant?: 'primary' | 'secondary' | 'danger';
}

export interface PendingChoice {
  id: string;
  playerId: string;
  racerUid: string;
  athleteId: AthleteId;
  title: string;
  description: string;
  options: ChoiceOption[];
  expiresAt: number;
}

export interface DiceRollEvent {
  seq: number;
  mode: 'single' | 'duel';
  racerUid: string;
  athleteId: AthleteId;
  rollerName: string;
  rollerColor: string;
  value: number;
  title: string;
  duelOpponent?: {
    athleteId: AthleteId;
    rollerName: string;
    rollerColor: string;
    value: number;
    winnerName: string;
  };
}

export type SkillEffectTheme =
  | 'boost'
  | 'trip'
  | 'attack'
  | 'warp'
  | 'magic'
  | 'chain'
  | 'coin';

export interface SkillBannerEvent {
  seq: number;
  theme: SkillEffectTheme;
  athleteId: AthleteId;
  ownerName: string;
  ownerColor: string;
  badgeText: string;
  headline: string;
  valueTag?: string;
  targetAthleteId?: AthleteId;
  targetOwnerName?: string;
  targetEffect?: 'trip' | 'eliminate' | 'push' | 'swap' | 'pull';
}

export type RaceEventKind =
  | 'roll'
  | 'move'
  | 'warp'
  | 'skill'
  | 'track'
  | 'trip'
  | 'eliminate'
  | 'coin'
  | 'finish'
  | 'system';

export interface RaceEventLog {
  id: string;
  seq: number;
  kind: RaceEventKind;
  athleteId?: AthleteId;
  racerUid?: string;
  text: string;
  dieValue?: number;
  fromPos?: number;
  toPos?: number;
}

export interface HeatResultSummary {
  heatNumber: number;
  trackType: TrackType;
  first?: {
    playerId: string;
    playerName: string;
    playerColor: string;
    athleteId: AthleteId;
    points: number;
  };
  second?: {
    playerId: string;
    playerName: string;
    playerColor: string;
    athleteId: AthleteId;
    points: number;
  };
  standings: {
    racerUid: string;
    playerId: string;
    playerName: string;
    playerColor: string;
    athleteId: AthleteId;
    pos: number;
    eliminated: boolean;
    rank: number | null;
  }[];
}

export interface EmotePayload {
  id: string;
  playerId: string;
  playerName: string;
  playerColor: string;
  emoji: string;
  text: string;
}

export interface PublicRoomState {
  roomCode: string;
  phase: RoomPhase;
  players: PlayerInfo[];
  settings: {
    draftMode: DraftMode;
    trackSchedule: TrackScheduleMode;
  };
  isTwoPlayerDualMode: boolean;
  picksRequiredPerHeat: number;
  draft: {
    round: 1 | 2;
    pool: AthleteId[];
    pickOrder: string[];
    currentPickIndex: number;
  } | null;
  heatNumber: number;
  trackType: TrackType;
  specialSpaces: Record<number, SpecialSpace>;
  goldStack: number[];
  silverStack: number[];
  racers: RacerOnTrack[];
  turnOrder: string[];
  currentTurnIndex: number;
  activeRacerUid: string | null;
  waitingForRoll: boolean;
  isBusyAnimating: boolean;
  pendingChoice: PendingChoice | null;
  lastDieRoll: DiceRollEvent | null;
  lastSkillEvent: SkillBannerEvent | null;
  logs: RaceEventLog[];
  heatHistory: HeatResultSummary[];
  lastHeatResult: HeatResultSummary | null;
}
