import { Server } from 'socket.io';
import {
  ATHLETES,
  ATHLETE_MAP,
  INITIAL_GOLD_STACK,
  INITIAL_SILVER_STACK,
  PLAYER_COLORS,
  SECOND_CORNER_POS,
  TRACK_LENGTH,
  WILD_SPECIAL_SPACES,
} from '../shared/athletes.ts';
import {
  AthleteId,
  ChoiceOption,
  DiceRollEvent,
  DraftMode,
  HeatResultSummary,
  PendingChoice,
  PlayerInfo,
  PublicRoomState,
  RaceEventKind,
  RaceEventLog,
  RacerOnTrack,
  RoomPhase,
  SkillBannerEvent,
  SkillEffectTheme,
  SpecialSpace,
  TrackScheduleMode,
  TrackType,
} from '../shared/types.ts';

const SKILL_VISUAL_PRESETS: Record<
  AthleteId,
  { theme: SkillEffectTheme; badge: string; valueTag?: string }
> = {
  alchemist: { theme: 'magic', badge: '⚗️ 煉金術發動！', valueTag: '變為 4 格' },
  'baba-yaga': { theme: 'trip', badge: '🏚️ 雞腳小屋撞擊！', valueTag: '💫 絆倒' },
  banana: { theme: 'trip', badge: '🍌 香蕉皮陷阱！', valueTag: '💫 滑倒' },
  blimp: { theme: 'boost', badge: '🎈 飛艇氣流推進！' },
  centaur: { theme: 'attack', badge: '🐎 半人馬超車飛踢！', valueTag: '後退 2 格' },
  cheerleader: { theme: 'boost', badge: '📣 啦啦隊熱血應援！', valueTag: '+2 / +1 格' },
  coach: { theme: 'boost', badge: '📣 教練吹哨督軍！', valueTag: '主移動 +1' },
  copycat: { theme: 'magic', badge: '🐱 模仿貓技能複製！' },
  dicemonger: { theme: 'magic', badge: '🕶️ 骰子商人抽成！', valueTag: '+1 格' },
  duelist: { theme: 'attack', badge: '⚔️ 決鬥家拔劍！', valueTag: '+2 格' },
  egg: { theme: 'magic', badge: '🥚 蛋蛋破殼孵化！' },
  'flip-flop': { theme: 'warp', badge: '🩴 人字拖空間換位！', valueTag: '⇄ 瞬移交換' },
  genius: { theme: 'magic', badge: '🧠 天才神機妙算！', valueTag: '⚡ 額外回合' },
  gunk: { theme: 'chain', badge: '🟢 黏液怪泥沼干擾！', valueTag: '主移動 -1' },
  hare: { theme: 'boost', badge: '🐇 野兔極速狂飆！', valueTag: '主移動 +2' },
  heckler: { theme: 'chain', badge: '😂 起哄者捧腹嘲笑！', valueTag: '+2 格' },
  'huge-baby': { theme: 'attack', badge: '👶 巨嬰霸道推擠！', valueTag: '擠退 1 格' },
  hypnotist: { theme: 'warp', badge: '🌀 催眠師懷錶傳送！', valueTag: '🌀 強制拉回' },
  inchworm: { theme: 'chain', badge: '🐛 尺蠖攔截 1 點！', valueTag: '偷走 +1 格' },
  lackey: { theme: 'chain', badge: '👺 跟班趁機偷跑！', valueTag: '搶先 +2 格' },
  leaptoad: { theme: 'boost', badge: '🐸 跳跳蟾蜍凌空飛躍！' },
  legs: { theme: 'boost', badge: '🦵 大長腿穩健跨步！', valueTag: '固定 5 格' },
  'lovable-loser': { theme: 'coin', badge: '🐌 倒霉蛋惹人憐愛！', valueTag: '⭐ +1 分' },
  magician: { theme: 'magic', badge: '🎩 魔術師奇蹟重擲！' },
  mastermind: { theme: 'magic', badge: '🕵️ 幕後軍師佈局！' },
  mouth: { theme: 'attack', badge: '👄 大嘴怪一口吞噬！', valueTag: '💀 淘汰出局' },
  'party-animal': { theme: 'boost', badge: '🎉 派對動物狂歡集結！' },
  'rocket-scientist': { theme: 'boost', badge: '🚀 火箭推進器點火！', valueTag: '×2 翻倍衝刺' },
  romantic: { theme: 'chain', badge: '💖 浪漫家感動落淚！', valueTag: '+2 格' },
  scoocher: { theme: 'chain', badge: '🐶 蹭蹭怪連鎖偷蹭！', valueTag: '⚡ +1 格' },
  sisyphus: { theme: 'warp', badge: '🪨 西西弗斯巨石命運！' },
  skipper: { theme: 'chain', badge: '⚓ 船長接管下回合！', valueTag: '⚡ 立即插隊' },
  stickler: { theme: 'attack', badge: '📏 較真怪舉牌吹哨！', valueTag: '❌ 移動取消' },
  suckerfish: { theme: 'chain', badge: '🐟 吸盤魚緊吸搭便車！', valueTag: '⚡ 跟隨衝刺' },
  'third-wheel': { theme: 'warp', badge: '🚲 電燈泡強行插足！', valueTag: '🌀 瞬移同格' },
  twin: { theme: 'magic', badge: '👯 雙胞胎冠軍共鳴！' },
};

const AI_NAMES = ['奇奇教練 (AI)', '阿呆經理 (AI)', '魔法學徒 (AI)', '骰子博士 (AI)', '香蕉大王 (AI)'];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function rollD6(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface InternalPlayer extends PlayerInfo {
  socketId: string | null;
  secretPicks: AthleteId[];
}

interface InternalRacer extends RacerOnTrack {
  basePowerId: AthleteId;
  preferredCopyTargetUid: string | null;
  hasStartedFirstTurn: boolean;
  eliminatedSeq: number | null;
}

export class GameRoom {
  public readonly roomCode: string;
  private io: Server;
  public lastActivityAt: number = Date.now();

  private phase: RoomPhase = 'lobby';
  private players: InternalPlayer[] = [];
  private settings: { draftMode: DraftMode; trackSchedule: TrackScheduleMode } = {
    draftMode: 'snake',
    trackSchedule: 'standard',
  };

  // Draft & deck state
  private remainingDeck: AthleteId[] = [];
  private draftRound: 1 | 2 = 1;
  private draftPool: AthleteId[] = [];
  private draftPickOrder: string[] = [];
  private draftPickIndex: number = 0;
  private draftStarterIndex: number = 0;

  // Tournament & Race state
  private heatNumber: number = 1;
  private goldStack: number[] = [...INITIAL_GOLD_STACK];
  private silverStack: number[] = [...INITIAL_SILVER_STACK];
  private nextHeatStarterPlayerId: string | null = null;
  private pastChampionAthletes: AthleteId[] = [];

  private racers: InternalRacer[] = [];
  private turnOrder: string[] = [];
  private currentTurnIndex: number = 0;
  private nextTurnOverrideUid: string | null = null;
  private mastermindSecondPlaceRacer: InternalRacer | null = null;

  private waitingForRoll: boolean = false;
  private isBusyAnimating: boolean = false;
  private heatEnded: boolean = false;
  private eliminatedCounter: number = 0;

  private pendingChoice: PendingChoice | null = null;
  private choiceResolver: ((optionId: string) => void) | null = null;
  private choiceTimer: NodeJS.Timeout | null = null;

  private lastDieRoll: DiceRollEvent | null = null;
  private dieSeq: number = 0;
  private lastSkillEvent: SkillBannerEvent | null = null;
  private skillSeq: number = 0;
  private logSeq: number = 0;
  private logs: RaceEventLog[] = [];
  private heatHistory: HeatResultSummary[] = [];
  private lastHeatResult: HeatResultSummary | null = null;

  // Per-turn loop prevention
  private turnChainDepth: number = 0;
  private turnPairTriggerCounts: Map<string, number> = new Map();

  constructor(roomCode: string, io: Server) {
    this.roomCode = roomCode;
    this.io = io;
  }

  public get isEmptyOfHumans(): boolean {
    return !this.players.some((p) => !p.isAi && p.connected);
  }

  private get isTwoPlayerDualMode(): boolean {
    return this.players.length === 2;
  }

  private get picksRequiredPerHeat(): number {
    return this.isTwoPlayerDualMode ? 2 : 1;
  }

  private getTrackTypeForHeat(heat: number): TrackType {
    if (this.settings.trackSchedule === 'all-wild') return 'wild';
    if (this.settings.trackSchedule === 'all-mild') return 'mild';
    return heat % 2 === 1 ? 'mild' : 'wild';
  }

  private getSpecialSpaces(): Record<number, SpecialSpace> {
    return this.getTrackTypeForHeat(this.heatNumber) === 'wild' ? WILD_SPECIAL_SPACES : {};
  }

  /**
   * 取得選手當前實際生效的技能 ID（處理蛋蛋、雙胞胎、以及模仿貓動態複製領先者）
   */
  private getPower(racer: InternalRacer): AthleteId {
    if (racer.basePowerId !== 'copycat') {
      return racer.basePowerId;
    }
    const active = this.getActiveOnTrackRacers();
    if (active.length === 0) return 'copycat';
    const maxPos = Math.max(...active.map((r) => r.pos));
    const nonCopyLeaders = active.filter((r) => r.pos === maxPos && r.basePowerId !== 'copycat');
    if (nonCopyLeaders.length === 0) return 'copycat';

    const chosen =
      nonCopyLeaders.find((r) => r.racerUid === racer.preferredCopyTargetUid) ?? nonCopyLeaders[0];
    if (chosen.basePowerId === 'egg' || chosen.basePowerId === 'twin') return 'copycat';
    return chosen.basePowerId;
  }

  public addOrReconnectPlayer(playerId: string, name: string, socketId: string): { ok: boolean; error?: string } {
    this.lastActivityAt = Date.now();
    const existing = this.players.find((p) => p.id === playerId);
    if (existing) {
      existing.socketId = socketId;
      existing.connected = true;
      if (name.trim()) existing.name = name.trim().slice(0, 14);
      this.broadcastState();
      this.sendPrivatePicks(existing);
      return { ok: true };
    }

    if (this.phase !== 'lobby') {
      return { ok: false, error: '比賽已經開始，無法中途加入新玩家！' };
    }
    if (this.players.length >= 6) {
      return { ok: false, error: '房間已滿（最多 6 人）！' };
    }

    const usedColors = new Set(this.players.map((p) => p.color));
    const color =
      PLAYER_COLORS.find((c) => !usedColors.has(c)) || PLAYER_COLORS[this.players.length % PLAYER_COLORS.length];

    const newPlayer: InternalPlayer = {
      id: playerId,
      name: (name.trim() || `玩家 ${this.players.length + 1}`).slice(0, 14),
      color,
      isAi: false,
      isHost: this.players.filter((p) => !p.isAi).length === 0,
      connected: true,
      socketId,
      roster: [],
      usedAthletes: [],
      goldTrophies: [],
      silverTrophies: [],
      starCoins: 0,
      penaltyPoints: 0,
      totalScore: 0,
      pickedReady: false,
      secretPicks: [],
    };
    this.players.push(newPlayer);
    this.broadcastState();
    return { ok: true };
  }

  public handleDisconnect(socketId: string): void {
    const p = this.players.find((pl) => pl.socketId === socketId);
    if (!p) return;
    p.connected = false;
    p.socketId = null;

    if (p.isHost) {
      const nextHuman = this.players.find((pl) => !pl.isAi && pl.connected);
      if (nextHuman) {
        p.isHost = false;
        nextHuman.isHost = true;
      }
    }
    this.broadcastState();
  }

  public addAiPlayer(requesterId: string): { ok: boolean; error?: string } {
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '只有房主可以新增 AI 玩家' };
    if (this.phase !== 'lobby') return { ok: false, error: '只能在準備大廳新增 AI' };
    if (this.players.length >= 6) return { ok: false, error: '房間已達 6 人上限' };

    const usedNames = new Set(this.players.map((p) => p.name));
    const aiName = AI_NAMES.find((n) => !usedNames.has(n)) || `電腦選手 ${this.players.length}`;
    const usedColors = new Set(this.players.map((p) => p.color));
    const color =
      PLAYER_COLORS.find((c) => !usedColors.has(c)) || PLAYER_COLORS[this.players.length % PLAYER_COLORS.length];

    this.players.push({
      id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: aiName,
      color,
      isAi: true,
      isHost: false,
      connected: true,
      socketId: null,
      roster: [],
      usedAthletes: [],
      goldTrophies: [],
      silverTrophies: [],
      starCoins: 0,
      penaltyPoints: 0,
      totalScore: 0,
      pickedReady: false,
      secretPicks: [],
    });
    this.broadcastState();
    return { ok: true };
  }

  public removePlayer(requesterId: string, targetId: string): { ok: boolean; error?: string } {
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '只有房主可以移除成員' };
    if (this.phase !== 'lobby') return { ok: false, error: '遊戲進行中無法移除' };
    if (requesterId === targetId) return { ok: false, error: '不能移除自己' };

    this.players = this.players.filter((p) => p.id !== targetId);
    this.broadcastState();
    return { ok: true };
  }

  public updateSettings(
    requesterId: string,
    settings: Partial<{ draftMode: DraftMode; trackSchedule: TrackScheduleMode }>
  ): void {
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost || this.phase !== 'lobby') return;
    if (settings.draftMode) this.settings.draftMode = settings.draftMode;
    if (settings.trackSchedule) this.settings.trackSchedule = settings.trackSchedule;
    this.broadcastState();
  }

  public startGame(requesterId: string): { ok: boolean; error?: string } {
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '只有房主可以開始遊戲' };
    if (this.players.length < 2) {
      return { ok: false, error: '至少需要 2 位玩家（可點擊「+ 新增 AI 選手」單人開局測試！）' };
    }

    this.heatNumber = 1;
    this.goldStack = [...INITIAL_GOLD_STACK];
    this.silverStack = [...INITIAL_SILVER_STACK];
    this.heatHistory = [];
    this.pastChampionAthletes = [];
    this.lastHeatResult = null;
    this.logs = [];
    this.logSeq = 0;
    this.nextHeatStarterPlayerId = null;

    for (const p of this.players) {
      p.roster = [];
      p.usedAthletes = [];
      p.goldTrophies = [];
      p.silverTrophies = [];
      p.starCoins = 0;
      p.penaltyPoints = 0;
      p.totalScore = 0;
      p.pickedReady = false;
      p.secretPicks = [];
    }

    this.remainingDeck = shuffle(ATHLETES.map((a) => a.id));

    if (this.settings.draftMode === 'random') {
      const cardsPerPlayer = this.isTwoPlayerDualMode ? 8 : 4;
      for (const p of this.players) {
        p.roster = this.remainingDeck.splice(0, cardsPerPlayer);
      }
      this.enterPickPhase();
    } else {
      this.startSnakeDraft();
    }

    return { ok: true };
  }

  public returnToLobby(requesterId: string): void {
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return;
    if (this.choiceTimer) clearTimeout(this.choiceTimer);
    this.pendingChoice = null;
    this.choiceResolver = null;
    this.phase = 'lobby';
    this.racers = [];
    this.waitingForRoll = false;
    this.isBusyAnimating = false;
    this.broadcastState();
  }

  // ==================== SNAKE DRAFT ====================

  private startSnakeDraft(): void {
    this.phase = 'draft';
    this.draftRound = 1;
    this.draftStarterIndex = Math.floor(Math.random() * this.players.length);
    this.setupDraftRound(1);
    this.broadcastState();
    this.maybeRunAiDraftPick();
  }

  private setupDraftRound(round: 1 | 2): void {
    this.draftRound = round;
    const n = this.players.length;

    if (this.isTwoPlayerDualMode) {
      this.draftPool = this.remainingDeck.splice(0, 8);
      const firstIdx = round === 1 ? this.draftStarterIndex : (this.draftStarterIndex + 1) % 2;
      const secondIdx = (firstIdx + 1) % 2;
      const A = this.players[firstIdx].id;
      const B = this.players[secondIdx].id;
      this.draftPickOrder = [A, B, B, A, A, B, B, A];
    } else {
      const poolSize = n * 2;
      this.draftPool = this.remainingDeck.splice(0, poolSize);
      const starter = round === 1 ? this.draftStarterIndex : (this.draftStarterIndex + 1) % n;
      const forward: string[] = [];
      for (let i = 0; i < n; i++) {
        forward.push(this.players[(starter + i) % n].id);
      }
      this.draftPickOrder = [...forward, ...[...forward].reverse()];
    }
    this.draftPickIndex = 0;
  }

  public handleDraftPick(playerId: string, athleteId: AthleteId): { ok: boolean; error?: string } {
    if (this.phase !== 'draft') return { ok: false, error: '目前不在選秀階段' };
    const expectedPlayerId = this.draftPickOrder[this.draftPickIndex];
    if (expectedPlayerId !== playerId) return { ok: false, error: '還沒輪到你選角' };
    const idxInPool = this.draftPool.indexOf(athleteId);
    if (idxInPool === -1) return { ok: false, error: '該選手已被選走' };

    const player = this.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, error: '找不到玩家' };

    this.draftPool.splice(idxInPool, 1);
    player.roster.push(athleteId);
    this.draftPickIndex++;

    if (this.draftPickIndex >= this.draftPickOrder.length) {
      if (this.draftRound === 1) {
        this.setupDraftRound(2);
      } else {
        this.enterPickPhase();
        return { ok: true };
      }
    }

    this.broadcastState();
    this.maybeRunAiDraftPick();
    return { ok: true };
  }

  private maybeRunAiDraftPick(): void {
    if (this.phase !== 'draft') return;
    const currentPickerId = this.draftPickOrder[this.draftPickIndex];
    const picker = this.players.find((p) => p.id === currentPickerId);
    if (!picker || !picker.isAi || this.draftPool.length === 0) return;

    setTimeout(() => {
      if (this.phase !== 'draft') return;
      if (this.draftPickOrder[this.draftPickIndex] !== picker.id) return;
      const priorityTier: AthleteId[] = [
        'scoocher',
        'hare',
        'mouth',
        'flip-flop',
        'legs',
        'banana',
        'rocket-scientist',
        'blimp',
        'party-animal',
        'copycat',
        'magician',
        'mastermind',
        'centaur',
      ];
      const sorted = [...this.draftPool].sort((a, b) => {
        const scoreA = (priorityTier.includes(a) ? 10 : 5) + Math.random() * 6;
        const scoreB = (priorityTier.includes(b) ? 10 : 5) + Math.random() * 6;
        return scoreB - scoreA;
      });
      this.handleDraftPick(picker.id, sorted[0]);
    }, 520);
  }

  // ==================== SECRET PICK PHASE ====================

  private enterPickPhase(): void {
    this.phase = 'pick';
    const required = this.picksRequiredPerHeat;

    for (const p of this.players) {
      p.secretPicks = [];
      p.pickedReady = false;

      if (p.isAi) {
        const available = shuffle(p.roster.filter((id) => !p.usedAthletes.includes(id)));
        // AI avoids playing Twin on Heat 1, and saves strong finishers for later heats
        const lateGameAces: AthleteId[] = ['twin', 'flip-flop', 'hare', 'rocket-scientist', 'legs', 'mastermind'];
        if (this.heatNumber === 1) {
          available.sort((a, b) => (a === 'twin' ? 1 : 0) - (b === 'twin' ? 1 : 0));
        } else if (this.heatNumber === 2 && available.length > required) {
          available.sort((a, b) => (lateGameAces.includes(a) ? 1 : 0) - (lateGameAces.includes(b) ? 1 : 0));
        }
        p.secretPicks = available.slice(0, required);
        p.pickedReady = true;
      }
    }

    this.broadcastState();
    for (const p of this.players) {
      this.sendPrivatePicks(p);
    }
    this.checkAllPicked();
  }

  public submitSecretPicks(playerId: string, picks: AthleteId[]): { ok: boolean; error?: string } {
    if (this.phase !== 'pick') return { ok: false, error: '目前不在派遣選手階段' };
    const player = this.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, error: '找不到玩家' };

    const required = this.picksRequiredPerHeat;
    const uniquePicks = Array.from(new Set(picks));
    if (uniquePicks.length !== required) {
      return { ok: false, error: `本場必須選擇 ${required} 位不同選手出賽` };
    }

    for (const id of uniquePicks) {
      if (!player.roster.includes(id) || player.usedAthletes.includes(id)) {
        return { ok: false, error: '包含無效或已出賽過的選手' };
      }
    }

    player.secretPicks = uniquePicks;
    player.pickedReady = true;
    this.sendPrivatePicks(player);
    this.broadcastState();
    this.checkAllPicked();
    return { ok: true };
  }

  private checkAllPicked(): void {
    if (this.phase !== 'pick') return;
    if (!this.players.every((p) => p.pickedReady)) return;

    setTimeout(() => {
      if (this.phase === 'pick') {
        void this.startHeatRace();
      }
    }, 450);
  }

  // ==================== RACE ENGINE ====================

  private async startHeatRace(): Promise<void> {
    this.phase = 'race';
    this.heatEnded = false;
    this.eliminatedCounter = 0;
    this.lastDieRoll = null;
    this.lastSkillEvent = null;
    this.nextTurnOverrideUid = null;
    this.mastermindSecondPlaceRacer = null;
    this.racers = [];
    this.logs = [];

    let starterSeatIdx = Math.floor(Math.random() * this.players.length);
    if (this.nextHeatStarterPlayerId) {
      const idx = this.players.findIndex((p) => p.id === this.nextHeatStarterPlayerId);
      if (idx !== -1) starterSeatIdx = idx;
    }

    const orderedPlayers: InternalPlayer[] = [];
    for (let i = 0; i < this.players.length; i++) {
      orderedPlayers.push(this.players[(starterSeatIdx + i) % this.players.length]);
    }

    const picksCount = this.picksRequiredPerHeat;
    for (let slot = 0; slot < picksCount; slot++) {
      for (const p of orderedPlayers) {
        const athleteId = p.secretPicks[slot];
        if (!athleteId) continue;
        p.usedAthletes.push(athleteId);
        const uid = `${p.id}__${athleteId}`;
        this.racers.push({
          racerUid: uid,
          athleteId,
          effectivePowerId: athleteId,
          basePowerId: athleteId,
          preferredCopyTargetUid: null,
          hasStartedFirstTurn: false,
          ownerId: p.id,
          ownerName: p.name,
          ownerColor: p.color,
          pos: 0,
          tripped: false,
          eliminated: false,
          finishRank: null,
          turnStartPos: 0,
          eliminatedSeq: null,
        });
      }
    }

    this.turnOrder = this.racers.map((r) => r.racerUid);
    this.currentTurnIndex = 0;
    this.waitingForRoll = false;
    this.isBusyAnimating = true;

    const trackLabel =
      this.getTrackTypeForHeat(this.heatNumber) === 'mild'
        ? 'Map 1 輕鬆路線 (MILD MILE)'
        : 'Map 2 狂野路線 (WILD WILDS)';
    const goldTop = this.goldStack[0] ?? 0;
    const silverTop = this.silverStack[0] ?? 0;
    this.addLog(
      'system',
      `🎺 第 ${this.heatNumber} / 4 場比賽開跑！地圖：${trackLabel}（冠軍 🏆+${goldTop}分 / 亞軍 🥈+${silverTop}分），由 ${orderedPlayers[0].name} 先手！`
    );
    this.broadcastState();
    await sleep(500);

    // Run Pre-Race abilities (Egg -> Twin -> Sisyphus)
    await this.runPreRaceAbilities();

    if (!this.heatEnded && this.phase === 'race') {
      await this.beginCurrentRacerTurn();
    }
  }

  private async runPreRaceAbilities(): Promise<void> {
    // 1. Egg (draw 3 unused athletes and pick 1)
    for (const r of this.racers) {
      if (r.basePowerId === 'egg') {
        const inUseSet = new Set<AthleteId>();
        for (const pl of this.players) {
          for (const id of pl.roster) inUseSet.add(id);
        }
        let poolSource: AthleteId[] = this.remainingDeck.filter((id) => id !== 'egg');
        if (poolSource.length < 3) {
          poolSource = shuffle(
            ATHLETES.map((a) => a.id).filter((id) => id !== 'egg' && !inUseSet.has(id))
          );
        }
        const drawn: AthleteId[] = poolSource.slice(0, 3);
        // Remove drawn from remainingDeck if present so multiple draws don't collide
        this.remainingDeck = this.remainingDeck.filter((id) => !drawn.includes(id));

        if (drawn.length > 0) {
          const options: ChoiceOption[] = drawn.map((id) => ({
            id,
            label: `🥚 選擇【${ATHLETE_MAP[id].nameZh}】`,
            sublabel: ATHLETE_MAP[id].summary,
            variant: 'primary',
          }));
          const chosen = (await this.promptChoice(
            r,
            '🥚 【蛋蛋】賽前破殼選技能！',
            '從牌庫抽出 3 位新運動員，選擇其中 1 位整場使用其技能：',
            options,
            () => drawn[0]
          )) as AthleteId;

          if (ATHLETE_MAP[chosen]) {
            r.basePowerId = chosen;
            this.addLog('skill', `🥚 ${this.rLabel(r)} 賽前孵化，獲得了【${ATHLETE_MAP[chosen].nameZh}】的技能！`, {
              athleteId: 'egg',
              racerUid: r.racerUid,
            });
            this.broadcastState();
            await sleep(500);
          }
        }
      }
    }

    // 2. Twin (copy a previous heat's 1st place winner)
    for (const r of this.racers) {
      if (r.basePowerId === 'twin') {
        const uniqueChamps = Array.from(new Set(this.pastChampionAthletes));
        if (uniqueChamps.length === 0) {
          this.addLog('system', `👯 ${this.rLabel(r)} 上場，但目前尚無往屆冠軍可複製。`, {
            athleteId: 'twin',
            racerUid: r.racerUid,
          });
          this.broadcastState();
          await sleep(400);
        } else {
          const options: ChoiceOption[] = [
            ...uniqueChamps.map((id) => ({
              id,
              label: `👯 複製往屆冠軍【${ATHLETE_MAP[id].nameZh}】`,
              sublabel: ATHLETE_MAP[id].summary,
              variant: 'primary' as const,
            })),
            { id: 'skip', label: '不複製技能', variant: 'secondary' },
          ];
          const chosen = await this.promptChoice(
            r,
            '👯 【雙胞胎】複製往屆冠軍技能！',
            '選擇一位在之前場次奪冠的運動員，本場使用其技能：',
            options,
            () => uniqueChamps[0]
          );
          if (chosen !== 'skip' && ATHLETE_MAP[chosen as AthleteId]) {
            r.basePowerId = chosen as AthleteId;
            this.addLog(
              'skill',
              `👯 ${this.rLabel(r)} 賽前完美同步了往屆冠軍【${ATHLETE_MAP[r.basePowerId].nameZh}】的技能！`,
              { athleteId: 'twin', racerUid: r.racerUid }
            );
            this.broadcastState();
            await sleep(500);
          }
        }
      }
    }

    // 3. Sisyphus (gain 4 points before race starts!)
    for (const r of this.racers) {
      if (r.basePowerId === 'sisyphus') {
        this.awardStarCoin(r.ownerId, 4);
        this.addLog('coin', `🪨 ${this.rLabel(r)} 賽前直接獲得 4 分！但若主移動擲出 6 將滾回起點並扣 1 分！`, {
          athleteId: 'sisyphus',
          racerUid: r.racerUid,
          valueTag: '⭐ +4 分',
        });
        this.broadcastState();
        await sleep(1100);
        await this.notifySkillTriggered(r);
      }
    }
  }

  private get activeRacer(): InternalRacer | null {
    const uid = this.turnOrder[this.currentTurnIndex];
    return this.racers.find((r) => r.racerUid === uid) ?? null;
  }

  private getActiveOnTrackRacers(): InternalRacer[] {
    return this.racers.filter((r) => !r.eliminated && r.finishRank === null);
  }

  private isStrictlyLeading(racer: InternalRacer): boolean {
    const active = this.getActiveOnTrackRacers();
    if (active.length <= 1) return false;
    const maxPos = Math.max(...active.map((r) => r.pos));
    if (racer.pos !== maxPos) return false;
    return active.filter((r) => r.pos === maxPos).length === 1;
  }

  private isStrictlyLast(racer: InternalRacer): boolean {
    const active = this.getActiveOnTrackRacers();
    if (active.length <= 1) return false;
    const minPos = Math.min(...active.map((r) => r.pos));
    if (racer.pos !== minPos) return false;
    return active.filter((r) => r.pos === minPos).length === 1;
  }

  private rLabel(racer: InternalRacer): string {
    const baseName = ATHLETE_MAP[racer.athleteId].nameZh;
    const eff = this.getPower(racer);
    const suffix = eff !== racer.athleteId ? `(${ATHLETE_MAP[eff].nameZh}技能)` : '';
    return `【${baseName}${suffix}】(${racer.ownerName})`;
  }

  private addLog(
    kind: RaceEventKind,
    text: string,
    extra?: {
      athleteId?: AthleteId;
      racerUid?: string;
      dieValue?: number;
      fromPos?: number;
      toPos?: number;
      skipSkillBanner?: boolean;
      targetRacerUid?: string;
      targetEffect?: SkillBannerEvent['targetEffect'];
      valueTag?: string;
      themeOverride?: SkillEffectTheme;
      badgeOverride?: string;
    }
  ): void {
    this.logSeq++;
    this.logs.push({
      id: `log_${this.heatNumber}_${this.logSeq}`,
      seq: this.logSeq,
      kind,
      text,
      athleteId: extra?.athleteId,
      racerUid: extra?.racerUid,
      dieValue: extra?.dieValue,
      fromPos: extra?.fromPos,
      toPos: extra?.toPos,
    });
    if (this.logs.length > 70) {
      this.logs = this.logs.slice(-70);
    }

    // Automatically trigger vivid center-stage skill cut-in animation for skill / warp / eliminate / coin triggers!
    if (
      !extra?.skipSkillBanner &&
      extra?.racerUid &&
      (kind === 'skill' || kind === 'warp' || kind === 'eliminate' || kind === 'coin')
    ) {
      const actor = this.racers.find((r) => r.racerUid === extra.racerUid);
      if (actor) {
        const powerId = extra.athleteId ?? this.getPower(actor);
        const preset = SKILL_VISUAL_PRESETS[powerId] ?? { theme: 'magic' as SkillEffectTheme, badge: '⚡ 技能發動！' };
        const target = extra.targetRacerUid
          ? this.racers.find((r) => r.racerUid === extra.targetRacerUid)
          : undefined;

        this.skillSeq++;
        this.lastSkillEvent = {
          seq: this.skillSeq,
          theme:
            extra.themeOverride ??
            (kind === 'coin'
              ? 'coin'
              : kind === 'eliminate'
              ? 'attack'
              : kind === 'warp'
              ? 'warp'
              : preset.theme),
          athleteId: actor.athleteId,
          ownerName: actor.ownerName,
          ownerColor: actor.ownerColor,
          badgeText: extra.badgeOverride ?? preset.badge,
          headline: text,
          valueTag: extra.valueTag ?? preset.valueTag,
          targetAthleteId: target?.athleteId,
          targetOwnerName: target?.ownerName,
          targetEffect: extra.targetEffect,
        };
      }
    }
  }

  private awardStarCoin(playerId: string, amount: number = 1): void {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return;
    p.starCoins += amount;
    this.recalcPlayerScore(p);
  }

  private deductPoint(playerId: string, amount: number = 1): void {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || p.totalScore <= 0) return;
    if (p.starCoins >= amount) {
      p.starCoins -= amount;
    } else {
      const rem = amount - p.starCoins;
      p.starCoins = 0;
      p.penaltyPoints += rem;
    }
    this.recalcPlayerScore(p);
  }

  private recalcPlayerScore(p: InternalPlayer): void {
    const goldSum = p.goldTrophies.reduce((a, b) => a + b, 0);
    const silverSum = p.silverTrophies.reduce((a, b) => a + b, 0);
    p.totalScore = Math.max(0, goldSum + silverSum + p.starCoins - p.penaltyPoints);
  }

  private emitDiceAnimation(event: Omit<DiceRollEvent, 'seq'>): void {
    this.dieSeq++;
    this.lastDieRoll = {
      ...event,
      seq: this.dieSeq,
    };
  }

  private async beginCurrentRacerTurn(): Promise<void> {
    if (this.phase !== 'race' || this.heatEnded) return;

    let safety = 0;
    while (safety < this.turnOrder.length) {
      const r = this.activeRacer;
      if (r && !r.eliminated && r.finishRank === null) break;
      this.currentTurnIndex = (this.currentTurnIndex + 1) % this.turnOrder.length;
      safety++;
    }

    const racer = this.activeRacer;
    if (!racer || racer.eliminated || racer.finishRank !== null) {
      await this.finishHeat();
      return;
    }

    this.isBusyAnimating = true;
    this.waitingForRoll = false;
    this.turnChainDepth = 0;
    this.turnPairTriggerCounts.clear();
    racer.turnStartPos = racer.pos;
    this.broadcastState();

    await sleep(360);
    if (this.phase !== 'race' || this.heatEnded) return;

    // 0A. Copycat tied-leader selection at turn start
    if (racer.basePowerId === 'copycat') {
      const active = this.getActiveOnTrackRacers();
      const maxPos = Math.max(...active.map((x) => x.pos));
      const nonCopyLeaders = active.filter((x) => x.pos === maxPos && x.basePowerId !== 'copycat');
      if (nonCopyLeaders.length > 1) {
        const ans = await this.promptChoice(
          racer,
          '🐱 【模仿貓】選擇要複製的並列領先者！',
          `目前有 ${nonCopyLeaders.length} 位選手並列領先（第 ${maxPos} 格），請選擇要複製誰的技能：`,
          nonCopyLeaders.map((l) => ({
            id: l.racerUid,
            label: `🐱 複製【${ATHLETE_MAP[l.basePowerId].nameZh}】`,
            sublabel: ATHLETE_MAP[l.basePowerId].summary,
            variant: 'primary',
          })),
          () => nonCopyLeaders[0].racerUid
        );
        racer.preferredCopyTargetUid = ans;
        this.broadcastState();
      }
    }

    // 0B. Mastermind first-turn champion prediction!
    if (!racer.hasStartedFirstTurn) {
      racer.hasStartedFirstTurn = true;
      if (this.getPower(racer) === 'mastermind') {
        const candidates = this.getActiveOnTrackRacers();
        const ans = await this.promptChoice(
          racer,
          '🕵️ 【幕後軍師】預言本場冠軍！',
          '若你預言的選手率先衝過終點奪冠，比賽將立即結束並由你直接奪得第二名！（也可預言自己獨吞冠亞軍！）',
          candidates.map((c) => ({
            id: c.racerUid,
            label: `預言【${ATHLETE_MAP[c.athleteId].nameZh}】奪冠${c.racerUid === racer.racerUid ? '（預言自己！）' : ''}`,
            sublabel: `${c.ownerName} · 目前第 ${c.pos} 格`,
            variant: 'primary',
          })),
          () => {
            const fastAces: AthleteId[] = ['hare', 'legs', 'blimp', 'rocket-scientist', 'flip-flop'];
            const best =
              candidates.find((c) => fastAces.includes(this.getPower(c))) ??
              [...candidates].sort((a, b) => b.pos - a.pos)[0];
            return best.racerUid;
          }
        );
        racer.predictedWinnerUid = ans;
        const target = this.racers.find((x) => x.racerUid === ans);
        if (target) {
          this.addLog(
            'skill',
            `🕵️ ${this.rLabel(racer)} 露出神祕微笑，公開預言 ${this.rLabel(target)} 將奪得本場冠軍！`,
            { athleteId: 'mastermind', racerUid: racer.racerUid }
          );
          this.broadcastState();
          await sleep(550);
          await this.notifySkillTriggered(racer);
          if (this.heatEnded) return;
        }
      }
    }

    // 1. Check Tripped state
    if (racer.tripped) {
      racer.tripped = false;
      this.addLog('trip', `💫 ${this.rLabel(racer)} 從摔倒狀態爬了起來，跳過本次主移動！`, {
        athleteId: racer.athleteId,
        racerUid: racer.racerUid,
      });
      this.broadcastState();
      await sleep(700);
      await this.finishTurnAndAdvance(racer, false);
      return;
    }

    // 2. Check Hare solo-lead skip
    if (this.getPower(racer) === 'hare' && this.isStrictlyLeading(racer)) {
      this.addLog('skill', `🐇 ${this.rLabel(racer)} 獨自領先太得意忘形，在路邊偷懶跳過本次主移動！`, {
        athleteId: 'hare',
        racerUid: racer.racerUid,
      });
      this.broadcastState();
      await sleep(550);
      await this.notifySkillTriggered(racer);
      await this.finishTurnAndAdvance(racer, false);
      return;
    }

    // 3. Lovable Loser pre-main-move check
    if (this.getPower(racer) === 'lovable-loser' && this.isStrictlyLast(racer)) {
      this.awardStarCoin(racer.ownerId, 1);
      this.addLog('coin', `🐌 ${this.rLabel(racer)} 獨自墊底惹人憐愛，獲得 1 分銅星幣！`, {
        athleteId: 'lovable-loser',
        racerUid: racer.racerUid,
      });
      this.broadcastState();
      await sleep(520);
      await this.notifySkillTriggered(racer);
      if (this.heatEnded) return;
    }

    // 4. Third Wheel pre-main-move warp to any space with exact 2 racers
    if (this.getPower(racer) === 'third-wheel') {
      const spaceCounts = new Map<number, InternalRacer[]>();
      for (const other of this.getActiveOnTrackRacers()) {
        if (other.pos === racer.pos) continue;
        const list = spaceCounts.get(other.pos) ?? [];
        list.push(other);
        spaceCounts.set(other.pos, list);
      }
      const pairSpaces = Array.from(spaceCounts.entries())
        .filter(([, list]) => list.length === 2)
        .sort((a, b) => b[0] - a[0]);

      if (pairSpaces.length > 0) {
        const options: ChoiceOption[] = pairSpaces.map(([sp, list]) => ({
          id: String(sp),
          label: `🚲 傳送到第 ${sp} 格當電燈泡！`,
          sublabel: `目前有：${list.map((x) => ATHLETE_MAP[x.athleteId].nameZh).join(' & ')}`,
          variant: sp > racer.pos ? 'primary' : 'secondary',
        }));
        options.push({ id: 'skip', label: '不傳送，留在原地擲骰', variant: 'secondary' });

        const ans = await this.promptChoice(
          racer,
          '🚲 發動【電燈泡】瞬移？',
          `主移動前，可傳送到恰好有 2 位選手的格子，接著再照常擲骰主移動！`,
          options,
          () => (pairSpaces[0][0] > racer.pos ? String(pairSpaces[0][0]) : 'skip')
        );

        if (ans !== 'skip' && !this.heatEnded) {
          const dest = Number(ans);
          const oldPos = racer.pos;
          racer.pos = dest;
          this.addLog('warp', `🚲 ${this.rLabel(racer)} 硬擠進第 ${dest} 格的兩人世界（第 ${oldPos} ➔ ${dest} 格）！`, {
            athleteId: 'third-wheel',
            racerUid: racer.racerUid,
            fromPos: oldPos,
            toPos: dest,
          });
          this.broadcastState();
          await sleep(550);
          await this.enforceHugeBabyAtSpace(dest);
          await this.notifySkillTriggered(racer);
          if (this.heatEnded) return;
        }
      }
    }

    // 5. Party Animal pre-main-move pull everyone 1 space toward Party Animal
    if (this.getPower(racer) === 'party-animal') {
      const othersToMove = this.getActiveOnTrackRacers().filter(
        (o) => o.racerUid !== racer.racerUid && o.pos !== racer.pos
      );
      if (othersToMove.length > 0) {
        this.addLog('skill', `🎉 ${this.rLabel(racer)} 召開狂歡派對！所有其他選手向第 ${racer.pos} 格靠近 1 格！`, {
          athleteId: 'party-animal',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(450);

        for (const guest of othersToMove) {
          if (this.heatEnded || guest.eliminated || guest.finishRank !== null) continue;
          const dir = guest.pos < racer.pos ? 1 : -1;
          await this.executeMove(guest, dir, 'MOVE');
        }
        if (!this.heatEnded) {
          await this.notifySkillTriggered(racer);
        }
        if (this.heatEnded) return;
      }
    }

    // 6. Cheerleader optional pre-main-move
    if (this.getPower(racer) === 'cheerleader') {
      const active = this.getActiveOnTrackRacers();
      const minPos = Math.min(...active.map((r) => r.pos));
      const lastRacers = active.filter((r) => r.pos === minPos);
      const lastNames = lastRacers.map((r) => ATHLETE_MAP[r.athleteId].nameZh).join('、');

      const ans = await this.promptChoice(
        racer,
        '📣 發動【啦啦隊長】技能？',
        `讓目前最後一名（${lastNames}，第 ${minPos} 格）前進 2 格，接著你自己前進 1 格！`,
        [
          {
            id: 'use',
            label: racer.pos === minPos ? '📣 為自己加油！（共前進 3 格）' : `📣 發動加油（${lastNames} +2，自己 +1）`,
            variant: 'primary',
          },
          { id: 'skip', label: '跳過不發動', variant: 'secondary' },
        ],
        () => (racer.pos === minPos || Math.random() < 0.65 ? 'use' : 'skip')
      );

      if (ans === 'use' && !this.heatEnded) {
        this.addLog('skill', `📣 ${this.rLabel(racer)} 揮舞彩球大聲加油！`, {
          athleteId: 'cheerleader',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(400);

        for (const target of lastRacers) {
          if (this.heatEnded) break;
          await this.executeMove(target, 2, 'MOVE');
        }
        if (!this.heatEnded && !racer.eliminated && racer.finishRank === null) {
          await this.executeMove(racer, 1, 'MOVE');
        }
        if (!this.heatEnded) {
          await this.notifySkillTriggered(racer);
        }
        if (this.heatEnded) return;
      }
    }

    // 7. Hypnotist optional pre-main-move
    if (this.getPower(racer) === 'hypnotist') {
      const candidates = this.getActiveOnTrackRacers().filter(
        (r) => r.racerUid !== racer.racerUid && r.pos !== racer.pos
      );
      if (candidates.length > 0) {
        const options: ChoiceOption[] = candidates
          .sort((a, b) => b.pos - a.pos)
          .map((c) => ({
            id: c.racerUid,
            label: `🌀 催眠【${ATHLETE_MAP[c.athleteId].nameZh}】拉到第 ${racer.pos} 格`,
            sublabel: `目前在第 ${c.pos} 格 (${c.ownerName})`,
            variant: c.pos > racer.pos ? 'primary' : 'secondary',
          }));
        options.push({ id: 'skip', label: '不發動催眠', variant: 'secondary' });

        const ans = await this.promptChoice(
          racer,
          '🌀 發動【催眠師】技能？',
          `主移動前，可將任一選手傳送（Warp）到你目前所在的第 ${racer.pos} 格。`,
          options,
          () => {
            const ahead = candidates
              .filter((c) => c.pos > racer.pos && c.ownerId !== racer.ownerId)
              .sort((a, b) => b.pos - a.pos);
            return ahead.length > 0 ? ahead[0].racerUid : 'skip';
          }
        );

        if (ans !== 'skip' && !this.heatEnded) {
          const target = this.racers.find((r) => r.racerUid === ans);
          if (target && !target.eliminated && target.finishRank === null) {
            const oldPos = target.pos;
            target.pos = racer.pos;
            this.addLog(
              'warp',
              `🌀 ${this.rLabel(racer)} 搖晃懷錶，將 ${this.rLabel(target)} 從第 ${oldPos} 格傳送到第 ${racer.pos} 格！`,
              {
                athleteId: 'hypnotist',
                racerUid: racer.racerUid,
                fromPos: oldPos,
                toPos: racer.pos,
                targetRacerUid: target.racerUid,
                targetEffect: 'pull',
                valueTag: `第 ${oldPos} ➔ ${racer.pos} 格`,
              }
            );
            this.broadcastState();
            await sleep(1100);
            await this.enforceHugeBabyAtSpace(racer.pos);
            await this.notifySkillTriggered(racer);
            if (this.heatEnded) return;
          }
        }
      }
    }

    // 8. Flip Flop optional swap instead of rolling
    if (this.getPower(racer) === 'flip-flop') {
      const candidates = this.getActiveOnTrackRacers().filter(
        (r) => r.racerUid !== racer.racerUid && r.pos !== racer.pos
      );
      if (candidates.length > 0) {
        const options: ChoiceOption[] = [
          { id: 'roll', label: '🎲 正常擲骰進行主移動', variant: 'secondary' },
          ...candidates
            .sort((a, b) => b.pos - a.pos)
            .map((c) => ({
              id: c.racerUid,
              label: `🩴 與【${ATHLETE_MAP[c.athleteId].nameZh}】交換位置（去第 ${c.pos} 格）`,
              sublabel: `${c.ownerName}`,
              variant: (c.pos - racer.pos >= 4 ? 'primary' : 'secondary') as 'primary' | 'secondary',
            })),
        ];

        const ans = await this.promptChoice(
          racer,
          '🩴 發動【人字拖】換位還是擲骰？',
          `你目前在第 ${racer.pos} 格。可以放棄本次主移動擲骰，直接與任一選手瞬間交換位置！`,
          options,
          () => {
            const best = candidates
              .filter((c) => c.ownerId !== racer.ownerId)
              .sort((a, b) => b.pos - a.pos)[0];
            return best && best.pos - racer.pos >= 5 ? best.racerUid : 'roll';
          }
        );

        if (ans !== 'roll' && !this.heatEnded) {
          const target = this.racers.find((r) => r.racerUid === ans);
          if (target && !target.eliminated && target.finishRank === null) {
            const myOld = racer.pos;
            const targetOld = target.pos;
            racer.pos = targetOld;
            target.pos = myOld;
            this.addLog(
              'warp',
              `🩴 ${this.rLabel(racer)} 發動人字拖瞬移！與 ${this.rLabel(target)} 交換位置（第 ${myOld} 格 ⇄ 第 ${targetOld} 格）！`,
              {
                athleteId: 'flip-flop',
                racerUid: racer.racerUid,
                fromPos: myOld,
                toPos: targetOld,
                targetRacerUid: target.racerUid,
                targetEffect: 'swap',
                valueTag: `${myOld} ⇄ ${targetOld} 格`,
              }
            );
            this.broadcastState();
            await sleep(1150);
            await this.enforceHugeBabyAtSpace(racer.pos);
            await this.enforceHugeBabyAtSpace(target.pos);
            await this.notifySkillTriggered(racer);
            await this.finishTurnAndAdvance(racer, false);
            return;
          }
        }
      }
    }

    if (racer.eliminated || racer.finishRank !== null || this.heatEnded) {
      if (!this.heatEnded) await this.finishTurnAndAdvance(racer, false);
      return;
    }

    // Ready for main move roll!
    const owner = this.players.find((p) => p.id === racer.ownerId);
    if (owner?.isAi) {
      this.waitingForRoll = true;
      this.isBusyAnimating = false;
      this.broadcastState();
      await sleep(600);
      if (this.phase === 'race' && !this.heatEnded && this.activeRacer?.racerUid === racer.racerUid && this.waitingForRoll) {
        await this.performMainMoveSequence(racer);
      }
    } else {
      this.waitingForRoll = true;
      this.isBusyAnimating = false;
      this.broadcastState();
    }
  }

  public handleRollClick(playerId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'race' || this.heatEnded) return { ok: false, error: '比賽未在進行中' };
    const racer = this.activeRacer;
    if (!racer || racer.ownerId !== playerId) return { ok: false, error: '還沒輪到你的選手行動' };
    if (!this.waitingForRoll || this.isBusyAnimating) return { ok: false, error: '正在結算動作中' };

    void this.performMainMoveSequence(racer);
    return { ok: true };
  }

  private async performMainMoveSequence(racer: InternalRacer): Promise<void> {
    if (this.heatEnded) return;
    this.waitingForRoll = false;
    this.isBusyAnimating = true;
    this.broadcastState();

    let grantExtraTurn = false;
    let usedLegsFive = false;
    let dieValue = 0;

    // Legs: optional 5 spaces without rolling
    if (this.getPower(racer) === 'legs') {
      const ans = await this.promptChoice(
        racer,
        '🦵 發動【大長腿】技能？',
        '你可以不擲骰子，直接以 5 格作為本次主移動步數（不會觸發尺蠖、跟班或船長）！',
        [
          { id: 'five', label: '🦵 直接跨出 5 格（推薦）', variant: 'primary' },
          { id: 'roll', label: '🎲 我想自己擲骰子', variant: 'secondary' },
        ],
        () => {
          // If Stickler is active and pos + 5 overshoots 30, roll die instead!
          const stickler = this.getActiveOnTrackRacers().find(
            (r) => this.getPower(r) === 'stickler' && r.racerUid !== racer.racerUid
          );
          if (stickler && racer.pos + 5 > TRACK_LENGTH) return 'roll';
          return 'five';
        }
      );

      if (ans === 'five') {
        usedLegsFive = true;
        this.addLog('skill', `🦵 ${this.rLabel(racer)} 邁開大長腿，不擲骰直接選擇 5 格主移動！`, {
          athleteId: 'legs',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(480);
        await this.notifySkillTriggered(racer);
        if (this.heatEnded) return;
      }
    }

    // Genius prediction before rolling
    let geniusPrediction: number | null = null;
    if (!usedLegsFive && this.getPower(racer) === 'genius') {
      const ans = await this.promptChoice(
        racer,
        '🧠 【天才】預言骰子點數！',
        '擲骰前預言點數（1～6），若猜中本次主移動骰點數，回合結束後再獲得一個額外回合！',
        [1, 2, 3, 4, 5, 6].map((n) => ({
          id: String(n),
          label: `預言 ${n} 點`,
          variant: 'primary' as const,
        })),
        () => String(rollD6())
      );
      geniusPrediction = Number(ans) || 4;
      this.addLog('skill', `🧠 ${this.rLabel(racer)} 推了推眼鏡，預言這顆骰子會出現【${geniusPrediction} 點】！`, {
        athleteId: 'genius',
        racerUid: racer.racerUid,
      });
      this.broadcastState();
      await sleep(400);
    }

    // Roll D6 if not using Legs
    if (!usedLegsFive) {
      dieValue = rollD6();
      this.emitDiceAnimation({
        mode: 'single',
        racerUid: racer.racerUid,
        athleteId: racer.athleteId,
        rollerName: racer.ownerName,
        rollerColor: racer.ownerColor,
        value: dieValue,
        title: `${ATHLETE_MAP[racer.athleteId].nameZh} 主移動擲骰`,
      });
      this.addLog('roll', `🎲 ${this.rLabel(racer)} 擲出了 【${dieValue} 點】！`, {
        athleteId: racer.athleteId,
        racerUid: racer.racerUid,
        dieValue,
      });
      this.broadcastState();
      // Give clear 1250ms for the 3D dice roll animation to tumble and show result clearly!
      await sleep(1250);

      // Magician up to 2 rerolls
      if (this.getPower(racer) === 'magician') {
        for (let attempt = 1; attempt <= 2; attempt++) {
          const left = 3 - attempt;
          const ans = await this.promptChoice(
            racer,
            `🎩 【魔術師】要重擲骰子嗎？（剩餘 ${left} 次機會）`,
            `目前骰子結果為 ${dieValue} 點。重擲後新點數將覆蓋舊點數。`,
            [
              { id: 'keep', label: `保留 ${dieValue} 點`, variant: dieValue >= 4 ? 'primary' : 'secondary' },
              { id: 'reroll', label: `🎩 變魔術重擲！`, variant: dieValue <= 3 ? 'primary' : 'secondary' },
            ],
            () => (dieValue <= 3 ? 'reroll' : 'keep')
          );
          if (ans !== 'reroll') break;

          dieValue = rollD6();
          this.emitDiceAnimation({
            mode: 'single',
            racerUid: racer.racerUid,
            athleteId: racer.athleteId,
            rollerName: racer.ownerName,
            rollerColor: racer.ownerColor,
            value: dieValue,
            title: `🎩 魔術師第 ${attempt} 次重擲`,
          });
          this.addLog('skill', `🎩 ${this.rLabel(racer)} 揮動魔杖重擲，變出了 【${dieValue} 點】！`, {
            athleteId: 'magician',
            racerUid: racer.racerUid,
            dieValue,
            skipSkillBanner: true,
          });
          this.broadcastState();
          await sleep(1200);
          await this.notifySkillTriggered(racer);
          if (this.heatEnded) return;
        }
      }

      // Dicemonger global reroll offer
      const dicemonger = this.getActiveOnTrackRacers().find((r) => this.getPower(r) === 'dicemonger');
      if (dicemonger && !this.heatEnded) {
        const isSelfDicemonger = dicemonger.racerUid === racer.racerUid;
        const isSisyphusSix = this.getPower(racer) === 'sisyphus' && dieValue === 6;
        const ans = await this.promptChoice(
          racer,
          `🕶️ 使用【骰子商人】的重擲機會？（目前 ${dieValue} 點）`,
          isSelfDicemonger
            ? '身為骰子商人，你可以免費重擲一次主移動骰！'
            : `場上有【骰子商人】(${dicemonger.ownerName})！你可以重擲一次，但骰子商人會先前進 1 格。`,
          [
            { id: 'keep', label: `保留 ${dieValue} 點`, variant: dieValue >= 4 && !isSisyphusSix ? 'primary' : 'secondary' },
            {
              id: 'reroll',
              label: isSelfDicemonger ? '🕶️ 自己重擲一次' : '🎲 交易重擲！（商人先前進 1 格）',
              variant: dieValue <= 2 || isSisyphusSix ? 'primary' : 'secondary',
            },
          ],
          () => {
            if (isSisyphusSix) return 'reroll';
            if (isSelfDicemonger) return dieValue <= 3 ? 'reroll' : 'keep';
            if (dieValue <= 2 && dicemonger.pos < TRACK_LENGTH - 2) return 'reroll';
            return 'keep';
          }
        );

        if (ans === 'reroll' && !this.heatEnded) {
          if (!isSelfDicemonger) {
            this.addLog('skill', `🕶️ ${this.rLabel(racer)} 向骰子商人購買重擲！${this.rLabel(dicemonger)} 先賺 1 格前進！`, {
              athleteId: 'dicemonger',
              racerUid: dicemonger.racerUid,
            });
            this.broadcastState();
            await sleep(450);
            await this.executeMove(dicemonger, 1, 'MOVE');
            if (this.heatEnded) return;
            await this.notifySkillTriggered(dicemonger);
            if (this.heatEnded) return;
          }

          dieValue = rollD6();
          this.emitDiceAnimation({
            mode: 'single',
            racerUid: racer.racerUid,
            athleteId: racer.athleteId,
            rollerName: racer.ownerName,
            rollerColor: racer.ownerColor,
            value: dieValue,
            title: `🕶️ 骰子商人交易重擲`,
          });
          this.addLog('roll', `🎲 ${this.rLabel(racer)} 重擲出了 【${dieValue} 點】！`, {
            athleteId: racer.athleteId,
            racerUid: racer.racerUid,
            dieValue,
          });
          this.broadcastState();
          await sleep(1200);
          if (isSelfDicemonger) {
            await this.notifySkillTriggered(dicemonger);
            if (this.heatEnded) return;
          }
        }
      }

      // Check Genius prediction match
      if (geniusPrediction !== null && dieValue === geniusPrediction) {
        grantExtraTurn = true;
        this.addLog('skill', `🧠 預言成真！${this.rLabel(racer)} 精準命中 ${dieValue} 點，本回合結束後再獲一回合！`, {
          athleteId: 'genius',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(500);
        await this.notifySkillTriggered(racer);
        if (this.heatEnded) return;
      }

      // Check Roll === 1 Reactions: Inchworm FIRST, then Skipper!
      if (dieValue === 1) {
        const skipper = this.getActiveOnTrackRacers().find((r) => this.getPower(r) === 'skipper');
        const inchworm = this.getActiveOnTrackRacers().find(
          (r) => this.getPower(r) === 'inchworm' && r.racerUid !== racer.racerUid
        );

        if (inchworm) {
          this.addLog(
            'skill',
            `🐛 【尺蠖】攔截了 1 點！${this.rLabel(racer)} 的主移動被取消，改由 ${this.rLabel(inchworm)} 前進 1 格！`,
            {
              athleteId: 'inchworm',
              racerUid: inchworm.racerUid,
              targetRacerUid: racer.racerUid,
              targetEffect: 'push',
            }
          );
          this.broadcastState();
          await sleep(1050);
          await this.executeMove(inchworm, 1, 'MOVE');
          if (!this.heatEnded) {
            await this.notifySkillTriggered(inchworm);
          }
          if (!this.heatEnded && skipper) {
            this.nextTurnOverrideUid = skipper.racerUid;
            this.addLog('skill', `⚓ 出現 1 點！【船長】接管航線，下一個回合將直接輪到 ${this.rLabel(skipper)}！`, {
              athleteId: 'skipper',
              racerUid: skipper.racerUid,
            });
            this.broadcastState();
            await sleep(450);
            await this.notifySkillTriggered(skipper);
          }
          if (!this.heatEnded) {
            await this.finishTurnAndAdvance(racer, grantExtraTurn);
          }
          return;
        }

        if (skipper) {
          this.nextTurnOverrideUid = skipper.racerUid;
          this.addLog('skill', `⚓ 出現 1 點！【船長】接管航線，下一個回合將直接輪到 ${this.rLabel(skipper)}！`, {
            athleteId: 'skipper',
            racerUid: skipper.racerUid,
          });
          this.broadcastState();
          await sleep(450);
          await this.notifySkillTriggered(skipper);
          if (this.heatEnded) return;
        }
      }

      // Check Lackey (other racer rolled 6 -> Lackey moves 2 BEFORE active racer moves)
      if (dieValue === 6) {
        const lackey = this.getActiveOnTrackRacers().find(
          (r) => this.getPower(r) === 'lackey' && r.racerUid !== racer.racerUid
        );
        if (lackey) {
          this.addLog('skill', `👺 【跟班】看到 6 點搶先偷跑！在 ${this.rLabel(racer)} 出發前先前進 2 格！`, {
            athleteId: 'lackey',
            racerUid: lackey.racerUid,
          });
          this.broadcastState();
          await sleep(480);
          await this.executeMove(lackey, 2, 'MOVE');
          if (this.heatEnded) return;
          await this.notifySkillTriggered(lackey);
          if (this.heatEnded) return;
        }

        // Check Sisyphus self-curse on rolling 6!
        if (this.getPower(racer) === 'sisyphus') {
          const oldPos = racer.pos;
          racer.pos = 0;
          this.deductPoint(racer.ownerId, 1);
          this.addLog(
            'warp',
            `🪨 巨石崩落！${this.rLabel(racer)} 擲出 6 點，取消移動直接傳送回起點（第 ${oldPos} ➔ 0 格）並失去 1 分！`,
            { athleteId: 'sisyphus', racerUid: racer.racerUid, fromPos: oldPos, toPos: 0 }
          );
          this.broadcastState();
          await sleep(650);
          await this.notifySkillTriggered(racer);
          if (!this.heatEnded) {
            await this.finishTurnAndAdvance(racer, grantExtraTurn);
          }
          return;
        }
      }
    }

    if (racer.eliminated || racer.finishRank !== null || this.heatEnded) {
      if (!this.heatEnded) await this.finishTurnAndAdvance(racer, false);
      return;
    }

    // Calculate Main Move Steps
    let steps = usedLegsFive ? 5 : dieValue;
    let rocketSelfTrip = false;

    // Alchemist (1 or 2 -> 4)
    if (!usedLegsFive && this.getPower(racer) === 'alchemist' && (dieValue === 1 || dieValue === 2)) {
      const ans = await this.promptChoice(
        racer,
        `⚗️ 發動【煉金術士】技能？（目前 ${dieValue} 點）`,
        '主移動擲出 1 或 2 時，可以將基礎移動步數改為 4 格！',
        [
          { id: 'alchemy', label: '⚗️ 煉成 4 格前進！', variant: 'primary' },
          { id: 'normal', label: `維持原本 ${dieValue} 格`, variant: 'secondary' },
        ],
        () => 'alchemy'
      );
      if (ans === 'alchemy') {
        steps = 4;
        this.addLog('skill', `⚗️ ${this.rLabel(racer)} 點石成金，將 ${dieValue} 點轉化為 4 格主移動！`, {
          athleteId: 'alchemist',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(450);
        await this.notifySkillTriggered(racer);
        if (this.heatEnded) return;
      }
    }

    // Rocket Scientist (double roll -> trip after move)
    if (!usedLegsFive && this.getPower(racer) === 'rocket-scientist') {
      const doubled = dieValue * 2;
      const wouldFinish = racer.pos + doubled >= TRACK_LENGTH;
      const ans = await this.promptChoice(
        racer,
        `🚀 發動【火箭科學家】推進器？（${dieValue} ➔ ${doubled} 格）`,
        wouldFinish
          ? `翻倍為 ${doubled} 格可直接衝過終點線！`
          : `將主移動翻倍為 ${doubled} 格，但移動結束後你會摔倒（下次主移動跳過）。`,
        [
          {
            id: 'boost',
            label: `🚀 點火翻倍！（衝刺 ${doubled} 格${wouldFinish ? '直達終點' : '並摔倒'}）`,
            variant: dieValue >= 4 || wouldFinish ? 'primary' : 'secondary',
          },
          { id: 'normal', label: `穩定走 ${dieValue} 格`, variant: dieValue < 4 && !wouldFinish ? 'primary' : 'secondary' },
        ],
        () => (wouldFinish || dieValue >= 4 ? 'boost' : 'normal')
      );
      if (ans === 'boost') {
        steps = doubled;
        rocketSelfTrip = true;
        this.addLog('skill', `🚀 ${this.rLabel(racer)} 點燃背後的火箭，步數翻倍為 ${steps} 格！`, {
          athleteId: 'rocket-scientist',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(450);
        await this.notifySkillTriggered(racer);
        if (this.heatEnded) return;
      }
    }

    // Blimp (+3 before corner 2 at space 15, -1 at or beyond space 15)
    if (this.getPower(racer) === 'blimp') {
      if (racer.turnStartPos < SECOND_CORNER_POS) {
        steps += 3;
        this.addLog('skill', `🎈 ${this.rLabel(racer)} 在第二轉角（第15格）前起飛，主移動 +3（共 ${steps} 格）！`, {
          athleteId: 'blimp',
          racerUid: racer.racerUid,
        });
      } else {
        steps = Math.max(0, steps - 1);
        this.addLog('skill', `🎈 ${this.rLabel(racer)} 已過第二轉角（第15格），飛艇洩氣主移動 -1（剩 ${steps} 格）！`, {
          athleteId: 'blimp',
          racerUid: racer.racerUid,
        });
      }
      this.broadcastState();
      await sleep(380);
      await this.notifySkillTriggered(racer);
      if (this.heatEnded) return;
    }

    // Party Animal (+1 per co-located other racer)
    if (this.getPower(racer) === 'party-animal') {
      const company = this.getActiveOnTrackRacers().filter(
        (o) => o.racerUid !== racer.racerUid && o.pos === racer.pos
      ).length;
      if (company > 0) {
        steps += company;
        this.addLog('skill', `🎉 同格有 ${company} 位派對夥伴助陣，${this.rLabel(racer)} 主移動 +${company}（共 ${steps} 格）！`, {
          athleteId: 'party-animal',
          racerUid: racer.racerUid,
        });
        this.broadcastState();
        await sleep(380);
      }
    }

    // Hare (+2)
    if (this.getPower(racer) === 'hare') {
      steps += 2;
      this.addLog('skill', `🐇 ${this.rLabel(racer)} 飛毛腿加速（主移動 +2 ➔ ${steps} 格）！`, {
        athleteId: 'hare',
        racerUid: racer.racerUid,
      });
      this.broadcastState();
      await sleep(920);
      await this.notifySkillTriggered(racer);
      if (this.heatEnded) return;
    }

    // Coach (+1 to anyone sharing Coach's space)
    const coachesHere = this.getActiveOnTrackRacers().filter(
      (r) => this.getPower(r) === 'coach' && r.pos === racer.pos
    );
    for (const coach of coachesHere) {
      steps += 1;
      this.addLog('skill', `📣 ${this.rLabel(coach)} 同格吹哨督軍，主移動 +1（共 ${steps} 格）！`, {
        athleteId: 'coach',
        racerUid: coach.racerUid,
      });
      this.broadcastState();
      await sleep(920);
      await this.notifySkillTriggered(coach);
      if (this.heatEnded) return;
    }

    // Gunk (-1 to every other racer's main move)
    const gunks = this.getActiveOnTrackRacers().filter(
      (r) => this.getPower(r) === 'gunk' && r.racerUid !== racer.racerUid
    );
    for (const gunk of gunks) {
      if (steps > 0) {
        steps = Math.max(0, steps - 1);
        this.addLog('skill', `🟢 ${this.rLabel(gunk)} 黏液減速光環生效，主移動 -1（剩餘 ${steps} 格）！`, {
          athleteId: 'gunk',
          racerUid: gunk.racerUid,
          targetRacerUid: racer.racerUid,
          targetEffect: 'push',
        });
        this.broadcastState();
        await sleep(920);
        await this.notifySkillTriggered(gunk);
        if (this.heatEnded) return;
      }
    }

    // Execute the Main Move!
    if (!racer.eliminated && racer.finishRank === null && !this.heatEnded) {
      await this.executeMove(racer, steps, 'MAIN_MOVE', rocketSelfTrip);
    }

    if (!this.heatEnded) {
      await this.finishTurnAndAdvance(racer, grantExtraTurn);
    }
  }

  // ==================== MOVEMENT & PRIORITY TRIGGER ENGINE ====================

  private canTriggerPairEffect(key: string): boolean {
    if (this.turnChainDepth >= 30) return false;
    const count = this.turnPairTriggerCounts.get(key) ?? 0;
    if (count >= 2) {
      if (count === 2) {
        this.turnPairTriggerCounts.set(key, 3);
        this.addLog('system', '♻️ 偵測到技能無限循環互動，依規則完整執行一輪後自動停止！');
      }
      return false;
    }
    this.turnPairTriggerCounts.set(key, count + 1);
    return true;
  }

  private async notifySkillTriggered(sourceRacer: InternalRacer): Promise<void> {
    if (this.heatEnded) return;
    const scoochers = this.getActiveOnTrackRacers().filter(
      (r) => this.getPower(r) === 'scoocher' && r.racerUid !== sourceRacer.racerUid
    );
    for (const scoocher of scoochers) {
      if (this.heatEnded) return;
      const cycleKey = `scooch_from_${sourceRacer.racerUid}_to_${scoocher.racerUid}_${scoocher.pos}`;
      if (!this.canTriggerPairEffect(cycleKey)) continue;

      this.addLog('skill', `🐶 【蹭蹭怪】看到 ${ATHLETE_MAP[sourceRacer.athleteId].nameZh} 發動技能，趁機往前蹭了 1 格！`, {
        athleteId: 'scoocher',
        racerUid: scoocher.racerUid,
      });
      this.broadcastState();
      await sleep(920);
      await this.executeMove(scoocher, 1, 'MOVE');
    }
  }

  private async enforceHugeBabyAtSpace(space: number): Promise<void> {
    if (this.heatEnded || space <= 0 || space >= TRACK_LENGTH) return;
    const coLocated = this.getActiveOnTrackRacers().filter((r) => r.pos === space);
    if (coLocated.length <= 1) return;

    const hugeBaby = coLocated.find((r) => this.getPower(r) === 'huge-baby');
    if (!hugeBaby) return;

    const others = coLocated.filter((r) => r.racerUid !== hugeBaby.racerUid);
    for (const victim of others) {
      if (this.heatEnded || victim.pos !== hugeBaby.pos) continue;
      if (!this.canTriggerPairEffect(`hugebaby_${victim.racerUid}_${space}`)) continue;
      const placedPos = Math.max(0, space - 1);
      victim.pos = placedPos;
      this.addLog('skill', `👶 【巨嬰】霸佔第 ${space} 格！將 ${this.rLabel(victim)} 擠退到第 ${placedPos} 格！`, {
        athleteId: 'huge-baby',
        racerUid: hugeBaby.racerUid,
        fromPos: space,
        toPos: placedPos,
        targetRacerUid: victim.racerUid,
        targetEffect: 'push',
      });
      this.broadcastState();
      await sleep(1050);
      if (placedPos > 0) {
        await this.enforceHugeBabyAtSpace(placedPos);
      }
      if (!this.heatEnded) {
        await this.notifySkillTriggered(hugeBaby);
      }
    }
  }

  private getPriorityOrderedRacers(): InternalRacer[] {
    const result: InternalRacer[] = [];
    const n = this.turnOrder.length;
    for (let i = 0; i < n; i++) {
      const uid = this.turnOrder[(this.currentTurnIndex + i) % n];
      const r = this.racers.find((x) => x.racerUid === uid);
      if (r && !r.eliminated && r.finishRank === null) {
        result.push(r);
      }
    }
    return result;
  }

  private async executeMove(
    mover: InternalRacer,
    delta: number,
    moveKind: 'MAIN_MOVE' | 'MOVE',
    rocketSelfTrip: boolean = false,
    exactOverrideTarget?: number
  ): Promise<void> {
    if (this.heatEnded || mover.eliminated || mover.finishRank !== null) return;
    this.turnChainDepth++;

    const startPos = mover.pos;
    if (delta === 0 && exactOverrideTarget === undefined) {
      this.addLog('move', `⏸️ ${this.rLabel(mover)} 移動 0 格，停留在第 ${startPos} 格。`, {
        athleteId: mover.athleteId,
        racerUid: mover.racerUid,
        fromPos: startPos,
        toPos: startPos,
      });
      if (rocketSelfTrip && !mover.tripped) {
        mover.tripped = true;
        this.addLog('trip', `💫 火箭推進器反作用力讓 ${this.rLabel(mover)} 摔倒了！`, {
          athleteId: mover.athleteId,
          racerUid: mover.racerUid,
        });
      }
      this.broadcastState();
      await sleep(400);
      return;
    }

    // Calculate raw destination (Leaptoad skips occupied spaces both forward & backward!)
    let unclampedTarget = startPos;
    let leapedSpaces = 0;

    if (exactOverrideTarget !== undefined) {
      unclampedTarget = exactOverrideTarget;
    } else if (this.getPower(mover) === 'leaptoad' && delta !== 0) {
      const stepDir = delta > 0 ? 1 : -1;
      let rem = Math.abs(delta);
      let cursor = startPos;
      while (rem > 0) {
        cursor += stepDir;
        if (cursor <= 0) {
          cursor = 0;
          break;
        }
        if (cursor < TRACK_LENGTH) {
          const occupied = this.getActiveOnTrackRacers().some(
            (r) => r.racerUid !== mover.racerUid && r.pos === cursor
          );
          if (occupied) {
            leapedSpaces++;
            continue;
          }
        }
        rem -= 1;
      }
      unclampedTarget = cursor;
    } else {
      unclampedTarget = Math.max(0, startPos + delta);
    }

    // Check Stickler overshoot cancellation!
    if (unclampedTarget > TRACK_LENGTH) {
      const stickler = this.getActiveOnTrackRacers().find(
        (r) => this.getPower(r) === 'stickler' && r.racerUid !== mover.racerUid
      );
      if (stickler) {
        this.addLog(
          'skill',
          `📏 【較真怪】舉牌吹哨！${this.rLabel(mover)} 距離終點剩 ${TRACK_LENGTH - startPos} 格卻想走 ${
            unclampedTarget - startPos
          } 格（超出終點），本次移動完全取消！`,
          { athleteId: 'stickler', racerUid: stickler.racerUid }
        );
        if (rocketSelfTrip && !mover.tripped) {
          mover.tripped = true;
        }
        this.broadcastState();
        await sleep(580);
        await this.notifySkillTriggered(stickler);
        return;
      }
    }

    const targetPos = Math.max(0, Math.min(TRACK_LENGTH, unclampedTarget));
    if (targetPos === startPos) return;

    // Note Suckerfish sharing startPos BEFORE mover leaves!
    const suckerfishesAtStart = this.getActiveOnTrackRacers().filter(
      (r) => r.racerUid !== mover.racerUid && r.pos === startPos && this.getPower(r) === 'suckerfish'
    );

    // Identify passed racers
    const passedRacers =
      targetPos > startPos
        ? this.getActiveOnTrackRacers().filter(
            (other) =>
              other.racerUid !== mover.racerUid &&
              other.pos > 0 &&
              other.pos < TRACK_LENGTH &&
              startPos < other.pos &&
              targetPos > other.pos
          )
        : [];

    // Occupants already at targetPos before mover lands
    const occupantsBeforeLanding =
      targetPos > 0 && targetPos < TRACK_LENGTH
        ? this.getActiveOnTrackRacers().filter((r) => r.racerUid !== mover.racerUid && r.pos === targetPos)
        : [];
    const formedExactPairOnLanding = occupantsBeforeLanding.length === 1;

    // Apply position update
    mover.pos = targetPos;
    const moveLabel = moveKind === 'MAIN_MOVE' ? '主移動' : '移動';
    const dirText = targetPos > startPos ? `前進 ${targetPos - startPos} 格` : `後退 ${startPos - targetPos} 格`;
    const leapNote = leapedSpaces > 0 ? `（🐸 跳過 ${leapedSpaces} 個有人的格子！）` : '';

    this.addLog(
      'move',
      `🏃 ${this.rLabel(mover)} ${moveLabel}${dirText}（第 ${startPos} ➔ ${
        targetPos >= TRACK_LENGTH ? '終點🏁' : targetPos + ' 格'
      }）${leapNote}`,
      {
        athleteId: mover.athleteId,
        racerUid: mover.racerUid,
        fromPos: startPos,
        toPos: targetPos,
      }
    );

    if (rocketSelfTrip && targetPos < TRACK_LENGTH) {
      mover.tripped = true;
      this.addLog('trip', `💫 火箭推進完畢，${this.rLabel(mover)} 重重摔倒在地！`, {
        athleteId: mover.athleteId,
        racerUid: mover.racerUid,
      });
    }

    // Check finish line crossing!
    if (targetPos >= TRACK_LENGTH) {
      const finishedCount = this.racers.filter((r) => r.finishRank !== null).length;
      mover.finishRank = finishedCount + 1;
      const medal = mover.finishRank === 1 ? '🏆 第一名衝線！' : '🥈 第二名衝線！';
      this.addLog('finish', `🏁 ${this.rLabel(mover)} 衝破終點線 —— ${medal}`, {
        athleteId: mover.athleteId,
        racerUid: mover.racerUid,
      });
      this.broadcastState();
      await sleep(650);

      // Check Mastermind instant win on 1st place finisher!
      if (mover.finishRank === 1) {
        const mastermindWinner = this.racers.find(
          (r) => !r.eliminated && r.predictedWinnerUid === mover.racerUid
        );
        if (mastermindWinner) {
          this.mastermindSecondPlaceRacer = mastermindWinner;
          this.addLog(
            'finish',
            `🕵️ 計畫通！${this.rLabel(mastermindWinner)} 成功預言本場冠軍，直接奪下第二名銀牌並立即結束比賽！`,
            { athleteId: 'mastermind', racerUid: mastermindWinner.racerUid }
          );
          this.broadcastState();
          await sleep(750);
          await this.finishHeat();
          return;
        }
      }

      if (this.shouldEndHeatNow()) {
        await this.finishHeat();
        return;
      }
    } else {
      this.broadcastState();
      await sleep(460);
    }

    if (leapedSpaces > 0 && !this.heatEnded) {
      await this.notifySkillTriggered(mover);
      if (this.heatEnded) return;
    }

    // =========================================================================
    // PRIORITY 1: TRACK SPECIAL SPACES (Map 2 Wild Wilds)
    // =========================================================================
    let movedOffLandingByArrow = false;
    if (!this.heatEnded && mover.pos === targetPos && targetPos > 0 && targetPos < TRACK_LENGTH && !mover.eliminated) {
      const special = this.getSpecialSpaces()[targetPos];
      if (special) {
        if (special.type === 'star') {
          this.awardStarCoin(mover.ownerId, 1);
          this.addLog('coin', `⭐ ${this.rLabel(mover)} 踩上星格，獲得 1 分銅星幣！`, {
            athleteId: mover.athleteId,
            racerUid: mover.racerUid,
            badgeOverride: '⭐ 狂野星格獎勵！',
            valueTag: '⭐ +1 分',
          });
          this.broadcastState();
          await sleep(900);
        } else if (special.type === 'trip') {
          if (!mover.tripped) {
            mover.tripped = true;
            this.addLog('track', `❌ ${this.rLabel(mover)} 踩到賽道陷阱（TRIP!），當場摔倒！`, {
              athleteId: mover.athleteId,
              racerUid: mover.racerUid,
            });
            this.broadcastState();
            await sleep(450);
          }
        } else if (special.type === 'arrow' && special.delta) {
          if (this.canTriggerPairEffect(`arrow_${mover.racerUid}_${targetPos}`)) {
            const d = special.delta;
            this.addLog(
              'track',
              `${d > 0 ? '➡️' : '⬅️'} ${this.rLabel(mover)} 踩上賽道箭頭格，額外${d > 0 ? '前進' : '後退'} ${Math.abs(
                d
              )} 格！`,
              { athleteId: mover.athleteId, racerUid: mover.racerUid }
            );
            this.broadcastState();
            await sleep(450);
            movedOffLandingByArrow = true;
            await this.executeMove(mover, d, 'MOVE');
            if (this.heatEnded) return;
          }
        }
      }
    }

    // =========================================================================
    // PRIORITY 2 & 3: CURRENT TURN PLAYER -> OTHER PLAYERS (CLOCKWISE)
    // =========================================================================
    const orderedCheckList = this.getPriorityOrderedRacers();
    if (mover.finishRank === 1 && !orderedCheckList.some((r) => r.racerUid === mover.racerUid)) {
      orderedCheckList.unshift(mover);
    }

    for (const actor of orderedCheckList) {
      if (this.heatEnded) return;
      if (actor.eliminated) continue;
      const actorPower = this.getPower(actor);

      // --- A. CENTAUR (mover passed others) ---
      if (actor.racerUid === mover.racerUid && actorPower === 'centaur' && passedRacers.length > 0) {
        for (const victim of passedRacers) {
          if (this.heatEnded || victim.eliminated || victim.finishRank !== null) continue;
          if (!this.canTriggerPairEffect(`centaur_${actor.racerUid}_${victim.racerUid}`)) continue;
          this.addLog('skill', `🐎 【半人馬】超車飛踢！將被超越的 ${this.rLabel(victim)} 踢退 2 格！`, {
            athleteId: 'centaur',
            racerUid: actor.racerUid,
            targetRacerUid: victim.racerUid,
            targetEffect: 'push',
            valueTag: '踢退 2 格',
          });
          this.broadcastState();
          await sleep(1050);
          await this.executeMove(victim, -2, 'MOVE');
          if (this.heatEnded) return;
        }
        await this.notifySkillTriggered(actor);
        if (this.heatEnded) return;
      }

      // --- B. BANANA (was passed by mover) ---
      if (
        actorPower === 'banana' &&
        passedRacers.some((p) => p.racerUid === actor.racerUid) &&
        !mover.eliminated &&
        mover.finishRank === null
      ) {
        if (!mover.tripped) {
          mover.tripped = true;
          this.addLog('skill', `🍌 ${this.rLabel(mover)} 超越了【香蕉】，踩到香蕉皮滑倒了！`, {
            athleteId: 'banana',
            racerUid: actor.racerUid,
            targetRacerUid: mover.racerUid,
            targetEffect: 'trip',
            valueTag: '💫 滑倒！',
          });
          this.broadcastState();
          await sleep(1100);
          await this.notifySkillTriggered(actor);
          if (this.heatEnded) return;
        }
      }

      // --- C. SUCKERFISH (was at startPos with mover -> optional hitchhike to targetPos!) ---
      if (
        suckerfishesAtStart.some((sf) => sf.racerUid === actor.racerUid) &&
        actor.pos === startPos &&
        actor.finishRank === null &&
        !actor.eliminated
      ) {
        if (this.canTriggerPairEffect(`sucker_${actor.racerUid}_follow_${mover.racerUid}_${targetPos}`)) {
          const destText = targetPos >= TRACK_LENGTH ? '終點線 🏁' : `第 ${targetPos} 格`;
          const ans = await this.promptChoice(
            actor,
            `🐟 發動【吸盤魚】搭便車？`,
            `同格的 ${this.rLabel(mover)} 移動到了${destText}，你要吸附跟隨一起過去嗎？`,
            [
              {
                id: 'follow',
                label: `🐟 吸附跟隨到${destText}！`,
                variant: targetPos > actor.pos ? 'primary' : 'secondary',
              },
              { id: 'stay', label: `留在第 ${actor.pos} 格`, variant: targetPos <= actor.pos ? 'primary' : 'secondary' },
            ],
            () => (targetPos > actor.pos ? 'follow' : 'stay')
          );

          if (ans === 'follow' && !this.heatEnded) {
            this.addLog('skill', `🐟 ${this.rLabel(actor)} 緊緊吸住搭便車，跟著衝向${destText}！`, {
              athleteId: 'suckerfish',
              racerUid: actor.racerUid,
            });
            this.broadcastState();
            await sleep(420);
            await this.executeMove(actor, targetPos - actor.pos, 'MOVE', false, targetPos);
            if (this.heatEnded) return;
            await this.notifySkillTriggered(actor);
            if (this.heatEnded) return;
          }
        }
      }

      if (movedOffLandingByArrow || targetPos <= 0 || targetPos >= TRACK_LENGTH) continue;

      // --- D. M.O.U.T.H. (mover is M.O.U.T.H. stopping on space with exact 1 other racer) ---
      if (
        actor.racerUid === mover.racerUid &&
        actorPower === 'mouth' &&
        mover.pos === targetPos &&
        !mover.eliminated
      ) {
        const othersHere = this.getActiveOnTrackRacers().filter(
          (r) => r.racerUid !== mover.racerUid && r.pos === targetPos
        );
        if (othersHere.length === 1) {
          const meal = othersHere[0];
          this.eliminatedCounter++;
          meal.eliminated = true;
          meal.eliminatedSeq = this.eliminatedCounter;
          this.addLog('eliminate', `👄 嗷嗚！【大嘴怪】一口吞掉了同格落單的 ${this.rLabel(meal)}（淘汰出局）！`, {
            athleteId: 'mouth',
            racerUid: actor.racerUid,
            targetRacerUid: meal.racerUid,
            targetEffect: 'eliminate',
            valueTag: '💀 淘汰！',
          });
          this.broadcastState();
          await sleep(1250);
          if (this.shouldEndHeatNow()) {
            await this.finishHeat();
            return;
          }
          await this.notifySkillTriggered(actor);
          if (this.heatEnded) return;
        }
      }

      // --- E. HUGE BABY (space exclusivity at targetPos) ---
      if (actorPower === 'huge-baby' && actor.pos === targetPos && mover.pos === targetPos) {
        await this.enforceHugeBabyAtSpace(targetPos);
        if (this.heatEnded) return;
      }

      // --- F. BABA YAGA (stopping on same space trips the other) ---
      if (actorPower === 'baba-yaga' && actor.pos === targetPos && mover.pos === targetPos) {
        if (actor.racerUid === mover.racerUid) {
          const victims = this.getActiveOnTrackRacers().filter(
            (r) => r.racerUid !== actor.racerUid && r.pos === targetPos && !r.tripped
          );
          if (victims.length > 0) {
            for (const v of victims) v.tripped = true;
            const names = victims.map((v) => this.rLabel(v)).join('、');
            this.addLog('skill', `🏚️ 【芭芭雅嘎】雞腳小屋踩進同格，把 ${names} 撞倒在地！`, {
              athleteId: 'baba-yaga',
              racerUid: actor.racerUid,
              targetRacerUid: victims[0].racerUid,
              targetEffect: 'trip',
            });
            this.broadcastState();
            await sleep(1100);
            await this.notifySkillTriggered(actor);
            if (this.heatEnded) return;
          }
        } else if (!mover.eliminated && mover.finishRank === null && !mover.tripped) {
          mover.tripped = true;
          this.addLog('skill', `🏚️ ${this.rLabel(mover)} 闖入【芭芭雅嘎】的格子，被雞腳小屋絆倒了！`, {
            athleteId: 'baba-yaga',
            racerUid: actor.racerUid,
            targetRacerUid: mover.racerUid,
            targetEffect: 'trip',
          });
          this.broadcastState();
          await sleep(1100);
          await this.notifySkillTriggered(actor);
          if (this.heatEnded) return;
        }
      }

      // --- G. ROMANTIC (when landing forms an exact 2-racer pair on a space > 0) ---
      if (actorPower === 'romantic' && formedExactPairOnLanding && actor.finishRank === null) {
        if (this.canTriggerPairEffect(`romantic_${actor.racerUid}_from_${mover.racerUid}_${targetPos}`)) {
          this.addLog('skill', `💖 第 ${targetPos} 格湊成甜蜜兩人世界！【浪漫家】感動落淚前進 2 格！`, {
            athleteId: 'romantic',
            racerUid: actor.racerUid,
          });
          this.broadcastState();
          await sleep(450);
          await this.executeMove(actor, 2, 'MOVE');
          if (this.heatEnded) return;
          await this.notifySkillTriggered(actor);
          if (this.heatEnded) return;
        }
      }

      // --- H. DUELIST (co-located at targetPos -> optional duel with animated dual-dice!) ---
      if (actorPower === 'duelist' && actor.pos === targetPos && mover.pos === targetPos) {
        const opponents = this.getActiveOnTrackRacers().filter(
          (r) => r.racerUid !== actor.racerUid && r.pos === targetPos && r.ownerId !== actor.ownerId
        );
        const allOpponents =
          opponents.length > 0
            ? opponents
            : this.getActiveOnTrackRacers().filter((r) => r.racerUid !== actor.racerUid && r.pos === targetPos);

        if (allOpponents.length > 0 && this.canTriggerPairEffect(`duel_${actor.racerUid}_${targetPos}`)) {
          const opp = allOpponents[0];
          const ans = await this.promptChoice(
            actor,
            `⚔️ 發動【決鬥家】對決？`,
            `與第 ${targetPos} 格的 ${this.rLabel(opp)} 一對一擲骰決鬥！點數高者前進 2 格（平手算決鬥家贏）。`,
            [
              { id: 'duel', label: `⚔️ 拔劍決鬥！（勝率 58%）`, variant: 'primary' },
              { id: 'skip', label: '放他一馬', variant: 'secondary' },
            ],
            () => 'duel'
          );

          if (ans === 'duel' && !this.heatEnded) {
            const dRoll = rollD6();
            const oRoll = rollD6();
            const duelistWins = dRoll >= oRoll;
            const winner = duelistWins ? actor : opp;

            this.emitDiceAnimation({
              mode: 'duel',
              racerUid: actor.racerUid,
              athleteId: actor.athleteId,
              rollerName: actor.ownerName,
              rollerColor: actor.ownerColor,
              value: dRoll,
              title: '⚔️ 一對一決鬥擲骰！',
              duelOpponent: {
                athleteId: opp.athleteId,
                rollerName: opp.ownerName,
                rollerColor: opp.ownerColor,
                value: oRoll,
                winnerName: `${ATHLETE_MAP[winner.athleteId].nameZh} (${winner.ownerName})`,
              },
            });

            this.addLog(
              'skill',
              `⚔️ 決鬥結果：【決鬥家】擲出 ${dRoll} 點 vs ${ATHLETE_MAP[opp.athleteId].nameZh} 擲出 ${oRoll} 點 ➔ ${this.rLabel(
                winner
              )} 勝出前進 2 格！`,
              { athleteId: 'duelist', racerUid: actor.racerUid, skipSkillBanner: true }
            );
            this.broadcastState();
            await sleep(1400);
            await this.executeMove(winner, 2, 'MOVE');
            if (this.heatEnded) return;
            await this.notifySkillTriggered(actor);
            if (this.heatEnded) return;
          }
        }
      }
    }
  }

  private shouldEndHeatNow(): boolean {
    const finished = this.racers.filter((r) => r.finishRank !== null);
    const activeRemaining = this.racers.filter((r) => !r.eliminated && r.finishRank === null);
    return finished.length >= 2 || activeRemaining.length === 0;
  }

  private async finishTurnAndAdvance(finishedTurnRacer: InternalRacer, extraTurnForCurrent: boolean): Promise<void> {
    if (this.heatEnded || this.phase !== 'race') return;

    // Check Heckler (起哄者): if finishedTurnRacer is still on track and ended <= 1 space from turnStartPos!
    if (
      !finishedTurnRacer.eliminated &&
      finishedTurnRacer.finishRank === null &&
      Math.abs(finishedTurnRacer.pos - finishedTurnRacer.turnStartPos) <= 1
    ) {
      const hecklers = this.getActiveOnTrackRacers().filter((r) => this.getPower(r) === 'heckler');
      for (const h of hecklers) {
        if (this.heatEnded) return;
        this.addLog(
          'skill',
          `😂 見 ${this.rLabel(finishedTurnRacer)} 本回合幾乎沒前進，${this.rLabel(h)} 在旁大肆起哄前進 2 格！`,
          { athleteId: 'heckler', racerUid: h.racerUid }
        );
        this.broadcastState();
        await sleep(450);
        await this.executeMove(h, 2, 'MOVE');
        if (this.heatEnded) return;
        await this.notifySkillTriggered(h);
        if (this.heatEnded) return;
      }
    }

    if (this.shouldEndHeatNow()) {
      await this.finishHeat();
      return;
    }

    // 1. Genius extra turn takes immediate priority for current racer
    if (extraTurnForCurrent && !finishedTurnRacer.eliminated && finishedTurnRacer.finishRank === null) {
      this.addLog('skill', `⚡ ${this.rLabel(finishedTurnRacer)} 的【天才】額外回合立即開始！`, {
        athleteId: finishedTurnRacer.athleteId,
        racerUid: finishedTurnRacer.racerUid,
      });
      this.broadcastState();
      await sleep(500);
      await this.beginCurrentRacerTurn();
      return;
    }

    // 2. Skipper turn hijack (if someone rolled a 1 this turn!)
    if (this.nextTurnOverrideUid) {
      const targetUid = this.nextTurnOverrideUid;
      this.nextTurnOverrideUid = null;
      const idx = this.turnOrder.indexOf(targetUid);
      const skipperRacer = this.racers.find((r) => r.racerUid === targetUid);
      if (idx !== -1 && skipperRacer && !skipperRacer.eliminated && skipperRacer.finishRank === null) {
        this.currentTurnIndex = idx;
        await this.beginCurrentRacerTurn();
        return;
      }
    }

    // 3. Normal clockwise next turn
    this.currentTurnIndex = (this.currentTurnIndex + 1) % this.turnOrder.length;
    await this.beginCurrentRacerTurn();
  }

  // ==================== CHOICE PROMPT SYSTEM ====================

  private promptChoice(
    racer: InternalRacer,
    title: string,
    description: string,
    options: ChoiceOption[],
    aiDecider: () => string
  ): Promise<string> {
    const owner = this.players.find((p) => p.id === racer.ownerId);
    if (!owner || owner.isAi || !owner.connected) {
      return new Promise((resolve) => {
        setTimeout(() => resolve(aiDecider()), 420);
      });
    }

    const choiceId = `choice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const timeoutMs = 15000;
    this.pendingChoice = {
      id: choiceId,
      playerId: owner.id,
      racerUid: racer.racerUid,
      athleteId: racer.athleteId,
      title,
      description,
      options,
      expiresAt: Date.now() + timeoutMs,
    };
    this.broadcastState();

    return new Promise((resolve) => {
      this.choiceResolver = (selectedOptionId: string) => {
        if (this.choiceTimer) clearTimeout(this.choiceTimer);
        this.choiceTimer = null;
        this.pendingChoice = null;
        this.choiceResolver = null;
        this.broadcastState();
        resolve(selectedOptionId);
      };

      this.choiceTimer = setTimeout(() => {
        if (this.choiceResolver) {
          const fallback = aiDecider();
          this.choiceResolver(fallback);
        }
      }, timeoutMs);
    });
  }

  public submitChoice(playerId: string, choiceId: string, optionId: string): { ok: boolean; error?: string } {
    if (!this.pendingChoice || !this.choiceResolver) {
      return { ok: false, error: '目前沒有待確認的技能選項' };
    }
    if (this.pendingChoice.id !== choiceId || this.pendingChoice.playerId !== playerId) {
      return { ok: false, error: '無效的技能選擇' };
    }
    if (!this.pendingChoice.options.some((o) => o.id === optionId)) {
      return { ok: false, error: '選項不存在' };
    }

    this.choiceResolver(optionId);
    return { ok: true };
  }

  // ==================== HEAT & GAME END ====================

  private async finishHeat(): Promise<void> {
    if (this.heatEnded) return;
    this.heatEnded = true;
    this.waitingForRoll = false;
    this.isBusyAnimating = false;

    const firstRacer = this.racers.find((r) => r.finishRank === 1);
    const secondRacer =
      this.mastermindSecondPlaceRacer ?? this.racers.find((r) => r.finishRank === 2);

    if (this.mastermindSecondPlaceRacer && this.mastermindSecondPlaceRacer.finishRank === null) {
      this.mastermindSecondPlaceRacer.finishRank = 2;
    }

    const goldValue = this.goldStack.shift() ?? 3;
    const silverValue = this.silverStack.shift() ?? 1;

    let firstSummary: HeatResultSummary['first'] = undefined;
    let secondSummary: HeatResultSummary['second'] = undefined;

    if (firstRacer) {
      this.pastChampionAthletes.push(firstRacer.athleteId);
      const p1 = this.players.find((p) => p.id === firstRacer.ownerId);
      if (p1) {
        p1.goldTrophies.push(goldValue);
        this.recalcPlayerScore(p1);
        firstSummary = {
          playerId: p1.id,
          playerName: p1.name,
          playerColor: p1.color,
          athleteId: firstRacer.athleteId,
          points: goldValue,
        };
      }
    }

    if (secondRacer) {
      const p2 = this.players.find((p) => p.id === secondRacer.ownerId);
      if (p2) {
        p2.silverTrophies.push(silverValue);
        this.recalcPlayerScore(p2);
        secondSummary = {
          playerId: p2.id,
          playerName: p2.name,
          playerColor: p2.color,
          athleteId: secondRacer.athleteId,
          points: silverValue,
        };
      }
    }

    // Determine worst finisher for next heat's starter!
    const sortedWorstFirst = [...this.racers].sort((a, b) => {
      if (a.eliminated && b.eliminated) {
        return (a.eliminatedSeq ?? 99) - (b.eliminatedSeq ?? 99);
      }
      if (a.eliminated !== b.eliminated) return a.eliminated ? -1 : 1;
      if (a.finishRank !== null && b.finishRank !== null) return b.finishRank - a.finishRank;
      if (a.finishRank !== null) return 1;
      if (b.finishRank !== null) return -1;
      return a.pos - b.pos;
    });
    if (sortedWorstFirst[0]) {
      this.nextHeatStarterPlayerId = sortedWorstFirst[0].ownerId;
    }

    const standings = [...this.racers]
      .sort((a, b) => {
        if (a.finishRank !== null && b.finishRank !== null) return a.finishRank - b.finishRank;
        if (a.finishRank !== null) return -1;
        if (b.finishRank !== null) return 1;
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        return b.pos - a.pos;
      })
      .map((r) => ({
        racerUid: r.racerUid,
        playerId: r.ownerId,
        playerName: r.ownerName,
        playerColor: r.ownerColor,
        athleteId: r.athleteId,
        pos: r.pos,
        eliminated: r.eliminated,
        rank: r.finishRank,
      }));

    const summary: HeatResultSummary = {
      heatNumber: this.heatNumber,
      trackType: this.getTrackTypeForHeat(this.heatNumber),
      first: firstSummary,
      second: secondSummary,
      standings,
    };

    this.heatHistory.push(summary);
    this.lastHeatResult = summary;

    this.addLog(
      'finish',
      `🎉 第 ${this.heatNumber} 場比賽結束！${
        firstSummary ? `🏆 ${firstSummary.playerName} (+${firstSummary.points}分)` : ''
      }${secondSummary ? `、🥈 ${secondSummary.playerName} (+${secondSummary.points}分)` : ''}`
    );

    if (this.heatNumber >= 4) {
      this.phase = 'game_over';
    } else {
      this.phase = 'heat_result';
    }
    this.broadcastState();
  }

  public proceedToNextHeat(requesterId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'heat_result') return { ok: false, error: '不在單場結算階段' };
    const req = this.players.find((p) => p.id === requesterId);
    if (!req?.isHost) return { ok: false, error: '請等待房主開啟下一場比賽' };

    this.heatNumber += 1;
    this.enterPickPhase();
    return { ok: true };
  }

  // ==================== STATE SERIALIZATION ====================

  public getPublicState(): PublicRoomState {
    return {
      roomCode: this.roomCode,
      phase: this.phase,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isAi: p.isAi,
        isHost: p.isHost,
        connected: p.connected,
        roster: p.roster,
        usedAthletes: p.usedAthletes,
        goldTrophies: p.goldTrophies,
        silverTrophies: p.silverTrophies,
        starCoins: p.starCoins,
        penaltyPoints: p.penaltyPoints,
        totalScore: p.totalScore,
        pickedReady: p.pickedReady,
      })),
      settings: this.settings,
      isTwoPlayerDualMode: this.isTwoPlayerDualMode,
      picksRequiredPerHeat: this.picksRequiredPerHeat,
      draft:
        this.phase === 'draft'
          ? {
              round: this.draftRound,
              pool: this.draftPool,
              pickOrder: this.draftPickOrder,
              currentPickIndex: this.draftPickIndex,
            }
          : null,
      heatNumber: this.heatNumber,
      trackType: this.getTrackTypeForHeat(this.heatNumber),
      specialSpaces: this.getSpecialSpaces(),
      goldStack: this.goldStack,
      silverStack: this.silverStack,
      racers: this.racers.map((r) => {
        const eff = this.getPower(r);
        return {
          racerUid: r.racerUid,
          athleteId: r.athleteId,
          effectivePowerId: eff,
          copiedLabel: eff !== r.athleteId ? ATHLETE_MAP[eff].nameZh : undefined,
          predictedWinnerUid: r.predictedWinnerUid,
          ownerId: r.ownerId,
          ownerName: r.ownerName,
          ownerColor: r.ownerColor,
          pos: r.pos,
          tripped: r.tripped,
          eliminated: r.eliminated,
          finishRank: r.finishRank,
          turnStartPos: r.turnStartPos,
        };
      }),
      turnOrder: this.turnOrder,
      currentTurnIndex: this.currentTurnIndex,
      activeRacerUid: this.activeRacer?.racerUid ?? null,
      waitingForRoll: this.waitingForRoll,
      isBusyAnimating: this.isBusyAnimating,
      pendingChoice: this.pendingChoice,
      lastDieRoll: this.lastDieRoll,
      lastSkillEvent: this.lastSkillEvent,
      logs: this.logs,
      heatHistory: this.heatHistory,
      lastHeatResult: this.lastHeatResult,
    };
  }

  public broadcastState(): void {
    this.lastActivityAt = Date.now();
    this.io.to(this.roomCode).emit('room:state', this.getPublicState());
  }

  private sendPrivatePicks(player: InternalPlayer): void {
    if (!player.socketId) return;
    this.io.to(player.socketId).emit('room:my_picks', player.secretPicks);
  }
}
