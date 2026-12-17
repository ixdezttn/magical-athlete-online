import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  Bot,
  Copy,
  Crown,
  Dices,
  HelpCircle,
  LogOut,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ATHLETES, ATHLETE_MAP, QUICK_EMOTES } from '../shared/athletes.ts';
import {
  AthleteId,
  DraftMode,
  EmotePayload,
  PublicRoomState,
  TrackScheduleMode,
} from '../shared/types.ts';
import { AthleteArt } from './components/AthleteArt.tsx';
import {
  AthleteCard,
  AthleteDetailModal,
  CompendiumModal,
} from './components/AthleteCard.tsx';
import { DiceFaceSVG, DiceOverlay } from './components/DiceOverlay.tsx';
import { RaceTrack } from './components/RaceTrack.tsx';
import { RulesModal } from './components/RulesModal.tsx';
import { SkillOverlay } from './components/SkillOverlay.tsx';
import { sound } from './utils/sound.ts';

function getOrCreatePlayerId(): string {
  try {
    const saved = localStorage.getItem('ma_player_id');
    if (saved) return saved;
    const id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem('ma_player_id', id);
    return id;
  } catch {
    return 'p_' + Math.random().toString(36).slice(2, 10);
  }
}

export const App: React.FC = () => {
  const [playerId] = useState<string>(getOrCreatePlayerId);
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem('ma_player_name') || '魔法教練';
    } catch {
      return '魔法教練';
    }
  });
  const [joinCode, setJoinCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase();
  });

  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [myPicks, setMyPicks] = useState<AthleteId[]>([]);
  const [localPickSelection, setLocalPickSelection] = useState<AthleteId[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);

  const [muted, setMuted] = useState<boolean>(sound.muted);
  const [showCompendium, setShowCompendium] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [inspectAthleteId, setInspectAthleteId] = useState<AthleteId | null>(null);
  const [emotes, setEmotes] = useState<EmotePayload[]>([]);
  const [choiceCountdown, setChoiceCountdown] = useState<number>(15);

  const socketRef = useRef<Socket | null>(null);
  const lastLogSeqRef = useRef<number>(0);
  const lastDieSeqRef = useRef<number>(0);
  const lastPromptIdRef = useRef<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.lanUrls)) setLanUrls(data.lanUrls);
      })
      .catch(() => {});

    const socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      try {
        const savedRoom = sessionStorage.getItem('ma_active_room');
        const savedName = localStorage.getItem('ma_player_name') || '魔法教練';
        if (savedRoom) {
          socket.emit(
            'room:join',
            { roomCode: savedRoom, playerId, playerName: savedName },
            (res: { ok: boolean }) => {
              if (!res.ok) sessionStorage.removeItem('ma_active_room');
            }
          );
        }
      } catch {
        // ignore
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('room:state', (state: PublicRoomState) => {
      setRoomState(state);
      try {
        sessionStorage.setItem('ma_active_room', state.roomCode);
      } catch {
        // ignore
      }
    });

    socket.on('room:my_picks', (picks: AthleteId[]) => {
      setMyPicks(picks);
      setLocalPickSelection(picks);
    });

    socket.on('room:emote', (em: EmotePayload) => {
      setEmotes((prev) => [...prev.slice(-4), em]);
      setTimeout(() => {
        setEmotes((prev) => prev.filter((x) => x.id !== em.id));
      }, 3200);
    });

    return () => {
      socket.disconnect();
    };
  }, [playerId]);

  useEffect(() => {
    if (roomState?.phase === 'pick') {
      const me = roomState.players.find((p) => p.id === playerId);
      if (!me?.pickedReady) {
        setLocalPickSelection([]);
      }
    }
  }, [roomState?.phase, roomState?.heatNumber, playerId]);

  // Play crisp dice tumble sound whenever a new DiceRollEvent fires
  useEffect(() => {
    if (!roomState?.lastDieRoll) return;
    if (roomState.lastDieRoll.seq !== lastDieSeqRef.current) {
      lastDieSeqRef.current = roomState.lastDieRoll.seq;
      sound.playRoll();
    }
  }, [roomState?.lastDieRoll]);

  // Sound effects & log auto-scroll
  useEffect(() => {
    if (!roomState) return;
    const logs = roomState.logs;
    if (logs.length > 0) {
      const latest = logs[logs.length - 1];
      if (latest.seq !== lastLogSeqRef.current) {
        lastLogSeqRef.current = latest.seq;
        switch (latest.kind) {
          case 'move':
          case 'warp':
            sound.playMove();
            break;
          case 'skill':
            sound.playSkill();
            break;
          case 'trip':
          case 'track':
            sound.playTrip();
            break;
          case 'eliminate':
            sound.playEliminate();
            break;
          case 'coin':
            sound.playCoin();
            break;
          case 'finish':
            sound.playFinish();
            break;
        }
      }
    }
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomState?.logs]);

  useEffect(() => {
    if (roomState?.phase === 'game_over') {
      sound.playFinish();
      try {
        void confetti({ particleCount: 95, spread: 78, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    }
  }, [roomState?.phase]);

  useEffect(() => {
    const pc = roomState?.pendingChoice;
    if (!pc) return;
    if (pc.playerId === playerId && lastPromptIdRef.current !== pc.id) {
      lastPromptIdRef.current = pc.id;
      sound.playPrompt();
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((pc.expiresAt - Date.now()) / 1000));
      setChoiceCountdown((prev) => (prev === left ? prev : left));
    };
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [roomState?.pendingChoice, playerId]);

  const saveName = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem('ma_player_name', val);
    } catch {
      // ignore
    }
  };

  const showError = (msg?: string) => {
    if (!msg) return;
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 4000);
  };

  const handleCreateRoom = (autoAddAiCount: number = 0) => {
    const sock = socketRef.current;
    if (!sock) return;
    sock.emit(
      'room:create',
      { playerId, playerName: playerName.trim() || '魔法教練', aiCount: autoAddAiCount },
      (res: { ok: boolean; roomCode?: string; error?: string }) => {
        if (!res.ok) showError(res.error);
      }
    );
  };

  const handleJoinRoom = (e?: React.FormEvent) => {
    e?.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return showError('請輸入 4 碼房間代碼');
    socketRef.current?.emit(
      'room:join',
      { roomCode: code, playerId, playerName: playerName.trim() || '魔法教練' },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) showError(res.error);
      }
    );
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit('room:leave');
    try {
      sessionStorage.removeItem('ma_active_room');
    } catch {
      // ignore
    }
    setRoomState(null);
  };

  const copyInviteLink = () => {
    if (!roomState) return;
    const base =
      lanUrls.length > 0 && window.location.hostname === 'localhost' ? lanUrls[0] : window.location.origin;
    const url = `${base}/?room=${roomState.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2200);
  };

  const me = useMemo(
    () => roomState?.players.find((p) => p.id === playerId) ?? null,
    [roomState, playerId]
  );

  // ==================== RENDER HEADER ====================
  const renderHeader = () => (
    <header className="ma-header">
      <div className="ma-header__inner">
        <div className="ma-brand">
          <svg viewBox="0 0 36 36" className="ma-brand__logo" aria-hidden="true">
            <g transform="rotate(-12 18 18)">
              <rect x="3" y="3" width="30" height="30" rx="6" fill="#ed452c" />
              <rect x="3" y="13" width="10" height="10" fill="#fff" />
              <rect x="13" y="3" width="10" height="10" fill="#fff" />
              <rect x="23" y="13" width="10" height="10" fill="#fff" />
              <rect x="13" y="23" width="10" height="10" fill="#fff" />
            </g>
          </svg>
          <div className="ma-brand__text">
            MAGICAL
            <br />
            ATHLETE
          </div>
        </div>

        <div className="ma-header__actions">
          {roomState && (
            <button
              type="button"
              className="ma-pill-btn ma-pill-btn--room"
              onClick={copyInviteLink}
              title="點擊複製手機／朋友連線邀請網址"
            >
              <span className="ma-hide-xs">房號 </span>
              {roomState.roomCode} <Copy size={13} />
              {copiedToast && <span>已複製！</span>}
            </button>
          )}

          <button type="button" className="ma-pill-btn" onClick={() => setShowCompendium(true)}>
            <BookOpen size={14} />{' '}
            <span>
              圖鑑<span className="ma-hide-xs"> (36)</span>
            </span>
          </button>

          <button type="button" className="ma-pill-btn" onClick={() => setShowRules(true)}>
            <HelpCircle size={14} />{' '}
            <span>
              規則<span className="ma-hide-xs">指南</span>
            </span>
          </button>

          <button
            type="button"
            className="ma-pill-btn ma-pill-btn--icon"
            onClick={() => setMuted(sound.toggleMute())}
            title={muted ? '開啟音效' : '靜音'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          {roomState && (
            <button
              type="button"
              className="ma-pill-btn"
              onClick={handleLeaveRoom}
              title="離開房間"
            >
              <LogOut size={14} /> <span className="ma-hide-xs">離開</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );

  // ==================== RENDER HOME ====================
  const renderHome = () => (
    <main className="ma-container">
      <section className="ma-home-hero">
        <div>
          <div className="ma-eyebrow">✦ CMYK 完整 36 位運動員 · 2–6 人跨平台即時連線與 AI 對戰</div>
          <h1 className="ma-hero-title">
            胡鬧魔法<span className="ma-text-red">運動員</span> <span className="ma-spark">✳</span>
          </h1>
          <p className="ma-hero-sub">
            蛇形選秀組建奇葩隊伍、在輕鬆／狂野雙面地圖擲骰衝刺、觸發荒謬連鎖反應！
          </p>
        </div>

        <div className="ma-stamp-badge">
          <span className="ma-stamp-badge__top">THE FULL LINEUP</span>
          <span className="ma-stamp-badge__num">36</span>
          <span className="ma-stamp-badge__bot">ALL STARS · ALL CHAOS</span>
        </div>
      </section>

      <div className="ma-home-grid">
        <div className="ma-panel">
          <h3>🏟️ 建立新比賽房間</h3>
          <p>當房主邀請 2–6 位朋友連線，或直接加入 AI 電腦選手在本機單人開玩測試！</p>

          <div className="ma-field">
            <label>你的教練暱稱</label>
            <input
              className="ma-input"
              value={playerName}
              maxLength={14}
              onChange={(e) => saveName(e.target.value)}
              placeholder="輸入暱稱..."
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              className="ma-btn ma-btn--primary ma-btn--full"
              onClick={() => handleCreateRoom(3)}
            >
              <Sparkles size={17} /> 單人 + 3 位 AI 快速開房體驗
            </button>
            <button
              type="button"
              className="ma-btn ma-btn--ink ma-btn--full"
              onClick={() => handleCreateRoom(0)}
            >
              <Users size={17} /> 建立多人連線房間（2–6 人）
            </button>
          </div>
        </div>

        <form className="ma-panel" onSubmit={handleJoinRoom}>
          <h3>🎟️ 輸入房號加入連線</h3>
          <p>手機或電腦打開瀏覽器輸入房主的 4 碼英文數字房號，免註冊秒速入座。</p>

          <div className="ma-field">
            <label>你的教練暱稱</label>
            <input
              className="ma-input"
              value={playerName}
              maxLength={14}
              onChange={(e) => saveName(e.target.value)}
              placeholder="輸入暱稱..."
            />
          </div>

          <div className="ma-field">
            <label>4 碼房間代碼</label>
            <input
              className="ma-input ma-input--code"
              value={joinCode}
              maxLength={4}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ABCD"
            />
          </div>

          <button type="submit" className="ma-btn ma-btn--yellow ma-btn--full">
            <Play size={17} /> 立即加入房間
          </button>
        </form>
      </div>

      <div className="ma-section-bar">
        <span>完整 36 位運動員陣容預覽（點擊卡片查看獨門絕招）</span>
        <button
          type="button"
          className="ma-pill-btn"
          onClick={() => setShowCompendium(true)}
        >
          展開全部 01 – 36 圖鑑 →
        </button>
      </div>

      <div className="ma-cards-grid">
        {ATHLETES.slice(0, 12).map((a) => (
          <AthleteCard
            key={a.id}
            athleteId={a.id}
            showSummary
            onSelect={() => setInspectAthleteId(a.id)}
            onInspect={(id) => setInspectAthleteId(id)}
          />
        ))}
      </div>
    </main>
  );

  // ==================== RENDER LOBBY ====================
  const renderLobby = () => {
    if (!roomState) return null;
    const isHost = Boolean(me?.isHost);
    const emptySeats = Math.max(0, 6 - roomState.players.length);

    return (
      <main className="ma-container">
        <div className="ma-lobby-layout">
          <div className="ma-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="ma-eyebrow">房間準備大廳 · 支援 2–6 位選手</div>
                <h2 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>
                  房間代碼：
                  <span className="ma-text-red ma-font-display" style={{ fontSize: 32 }}>
                    {roomState.roomCode}
                  </span>
                </h2>
              </div>

              {isHost && roomState.players.length < 6 && (
                <button
                  type="button"
                  className="ma-btn ma-btn--yellow"
                  onClick={() =>
                    socketRef.current?.emit('room:add_ai', {}, (res: { ok: boolean; error?: string }) => {
                      if (!res.ok) showError(res.error);
                    })
                  }
                >
                  <Plus size={16} /> <Bot size={16} /> 新增 AI 選手
                </button>
              )}
            </div>

            {(() => {
              const isLocalhost =
                window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
              const shareBase = isLocalhost && lanUrls.length > 0 ? lanUrls[0] : window.location.origin;
              const shareUrl = `${shareBase}/?room=${roomState.roomCode}`;
              return (
                <div
                  style={{
                    marginTop: 12,
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: '#f4f5ef',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <span>
                    {isLocalhost ? '📱 同 Wi-Fi 手機連線網址：' : '🌐 好友連線邀請網址：'}{' '}
                    <code style={{ wordBreak: 'break-all' }}>{shareUrl}</code>
                  </span>
                  <button type="button" className="ma-pill-btn" onClick={copyInviteLink}>
                    <Copy size={13} /> {copiedToast ? '已複製！' : '複製邀請連結'}
                  </button>
                </div>
              );
            })()}

            <div className="ma-seats-grid">
              {roomState.players.map((p) => (
                <div key={p.id} className="ma-seat">
                  <div className="ma-seat__left">
                    <span className="ma-seat__dot" style={{ backgroundColor: p.color }} />
                    <div>
                      <div className="ma-seat__name">
                        {p.name} {p.id === playerId && '(你)'}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {p.isHost ? '👑 房主' : p.isAi ? '🤖 AI 電腦' : p.connected ? '🟢 已連線' : '⚪ 離線重連中'}
                      </div>
                    </div>
                  </div>

                  {isHost && p.id !== playerId && (
                    <button
                      type="button"
                      className="ma-pill-btn"
                      title="移除此座位"
                      onClick={() => socketRef.current?.emit('room:remove_player', { targetId: p.id })}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}

              {Array.from({ length: emptySeats }).map((_, idx) => (
                <div key={`empty-${idx}`} className="ma-seat ma-seat--empty">
                  <span>空座位 · 等待加入...</span>
                </div>
              ))}
            </div>

            {roomState.players.length === 2 && (
              <div
                style={{
                  marginTop: 14,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: '#fef9c3',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                💡 目前為 <strong>2 人對戰模式</strong>：將自動啟用官方「雙人雙選手變體規則」（每人選 8 位選手，每場各派 2 位上場，維持 4 人同場大亂鬥！）。若想體驗標準單選手制，可再新增 1～2 位 AI 選手。
              </div>
            )}
          </div>

          <div className="ma-panel">
            <h3>⚙️ 賽制與地圖路線設定</h3>
            <p>房主可在開局前調整組隊選秀方式與四場巡迴賽的地圖排程。</p>

            <div className="ma-field">
              <label>組隊方式（全 36 位角色池）</label>
              <select
                className="ma-input"
                disabled={!isHost}
                value={roomState.settings.draftMode}
                onChange={(e) =>
                  socketRef.current?.emit('room:update_settings', {
                    draftMode: e.target.value as DraftMode,
                  })
                }
              >
                <option value="snake">🐍 蛇形輪抽組隊（官方標準策略模式）</option>
                <option value="random">🎲 隨機快速發牌（跳過選秀直接開跑）</option>
              </select>
            </div>

            <div className="ma-field">
              <label>四場地圖路線排程</label>
              <select
                className="ma-input"
                disabled={!isHost}
                value={roomState.settings.trackSchedule}
                onChange={(e) =>
                  socketRef.current?.emit('room:update_settings', {
                    trackSchedule: e.target.value as TrackScheduleMode,
                  })
                }
              >
                <option value="standard">🏁 標準交替（Map1 輕鬆路線 ➔ Map2 狂野路線 ➔ 輕鬆 ➔ 狂野）</option>
                <option value="all-wild">🔥 四場全玩 Map 2 狂野路線（WILD WILDS）</option>
                <option value="all-mild">🌿 四場全玩 Map 1 輕鬆路線（MILD MILE）</option>
              </select>
            </div>

            <div style={{ marginTop: 22 }}>
              {isHost ? (
                <button
                  type="button"
                  className="ma-btn ma-btn--primary ma-btn--full"
                  disabled={roomState.players.length < 2}
                  onClick={() =>
                    socketRef.current?.emit('room:start', {}, (res: { ok: boolean; error?: string }) => {
                      if (!res.ok) showError(res.error);
                    })
                  }
                >
                  <Play size={18} />
                  {roomState.players.length < 2
                    ? '需至少 2 位玩家（請點左上新增 AI）'
                    : `開始比賽！（目前 ${roomState.players.length} 位參賽者）`}
                </button>
              ) : (
                <div style={{ textAlign: 'center', fontWeight: 800, color: 'var(--muted)', padding: '12px 0' }}>
                  ⏳ 等待房主開始遊戲...
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    );
  };

  // ==================== RENDER SNAKE DRAFT ====================
  const renderDraft = () => {
    if (!roomState || !roomState.draft) return null;
    const { round, pool, pickOrder, currentPickIndex } = roomState.draft;
    const activePickerId = pickOrder[currentPickIndex];
    const activePicker = roomState.players.find((p) => p.id === activePickerId);
    const isMyPick = activePickerId === playerId;

    return (
      <main className="ma-container">
        <div className={`ma-draft-banner ${isMyPick ? 'ma-draft-banner--my-turn' : ''}`}>
          <div>
            <div className="ma-eyebrow">🐍 蛇形輪抽組隊 · 第 {round} / 2 輪</div>
            <div style={{ fontSize: 21, fontWeight: 900 }}>
              {isMyPick
                ? '👉 輪到你了！請從下方池子挑選 1 位運動員入隊'
                : `⏳ 等待【${activePicker?.name ?? ''}】挑選選手...`}
            </div>
          </div>

          <div className="ma-snake-order">
            {pickOrder.map((pid, idx) => {
              const pl = roomState.players.find((p) => p.id === pid);
              return (
                <span
                  key={`pick-${idx}`}
                  className={[
                    'ma-snake-chip',
                    idx === currentPickIndex ? 'ma-snake-chip--active' : '',
                    idx < currentPickIndex ? 'ma-snake-chip--done' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {idx + 1}. {pl?.name.slice(0, 5)}
                </span>
              );
            })}
          </div>
        </div>

        <div className="ma-section-bar">
          <span>本輪公開選秀池（剩餘 {pool.length} 位）</span>
          <span>點擊卡片右下 ⓘ 可看詳細舉例</span>
        </div>

        <div className="ma-cards-grid">
          {pool.map((aid) => (
            <AthleteCard
              key={aid}
              athleteId={aid}
              showSummary
              disabled={!isMyPick}
              actionLabel={isMyPick ? '＋ 招募入隊' : undefined}
              onSelect={() => {
                if (!isMyPick) return;
                socketRef.current?.emit('draft:pick', { athleteId: aid }, (res: { ok: boolean; error?: string }) => {
                  if (!res.ok) showError(res.error);
                  else sound.playCoin();
                });
              }}
              onInspect={(id) => setInspectAthleteId(id)}
            />
          ))}
        </div>

        {me && (
          <div className="ma-my-roster-bar">
            <div style={{ fontWeight: 900, marginBottom: 10, fontSize: 15 }}>
              🎒 你的目前已招募隊伍（{me.roster.length} / {roomState.isTwoPlayerDualMode ? 8 : 4} 位）：
            </div>
            {me.roster.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>尚未選入選手</div>
            ) : (
              <div className="ma-cards-grid">
                {me.roster.map((aid) => (
                  <AthleteCard
                    key={aid}
                    athleteId={aid}
                    compact
                    showSummary
                    onSelect={() => setInspectAthleteId(aid)}
                    onInspect={(id) => setInspectAthleteId(id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    );
  };

  // ==================== RENDER SECRET PICK ====================
  const renderPickPhase = () => {
    if (!roomState || !me) return null;
    const reqCount = roomState.picksRequiredPerHeat;
    const goldTop = roomState.goldStack[0] ?? 3;
    const silverTop = roomState.silverStack[0] ?? 1;
    const isWild = roomState.trackType === 'wild';

    const toggleCandidate = (aid: AthleteId) => {
      if (me.pickedReady) return;
      if (me.usedAthletes.includes(aid)) return;

      setLocalPickSelection((prev) => {
        if (prev.includes(aid)) return prev.filter((x) => x !== aid);
        if (reqCount === 1) return [aid];
        if (prev.length >= reqCount) return [...prev.slice(1), aid];
        return [...prev, aid];
      });
    };

    const confirmSecretPick = () => {
      socketRef.current?.emit(
        'pick:submit',
        { picks: localPickSelection },
        (res: { ok: boolean; error?: string }) => {
          if (!res.ok) showError(res.error);
          else sound.playSkill();
        }
      );
    };

    return (
      <main className="ma-container">
        <div className="ma-draft-banner ma-draft-banner--my-turn">
          <div>
            <div className="ma-eyebrow">
              🏁 第 {roomState.heatNumber} / 4 場巡迴賽 ·{' '}
              {isWild ? '🔥 Map 2 狂野路線 (WILD WILDS)' : '🌿 Map 1 輕鬆路線 (MILD MILE)'}
            </div>
            <div style={{ fontSize: 22, fontWeight: 900 }}>
              秘密派遣 {reqCount} 位選手出賽！（全員選好後同步翻牌）
            </div>
          </div>

          <div className="ma-trophy-box">
            <span>本場獎盃：🏆 冠軍 +{goldTop} 分</span>
            <span>·</span>
            <span>🥈 亞軍 +{silverTop} 分</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {roomState.players.map((p) => (
            <span
              key={p.id}
              className="ma-score-pill"
              style={{ borderColor: p.pickedReady ? '#16a34a' : undefined }}
            >
              <span className="ma-seat__dot" style={{ backgroundColor: p.color }} />
              {p.name}：{p.pickedReady ? '✅ 已鎖定選手' : '🤔 思考中...'}
            </span>
          ))}
        </div>

        <div className="ma-section-bar">
          <span>你的隊伍手牌（每名選手整局只能上場 1 次）</span>
          <span>
            已勾選 {me.pickedReady ? myPicks.length : localPickSelection.length} / {reqCount}
          </span>
        </div>

        <div className="ma-cards-grid">
          {me.roster.map((aid) => {
            const isUsed = me.usedAthletes.includes(aid);
            const isSelected = (me.pickedReady ? myPicks : localPickSelection).includes(aid);
            return (
              <AthleteCard
                key={aid}
                athleteId={aid}
                showSummary
                selected={isSelected}
                disabled={isUsed || me.pickedReady}
                usedLabel={isUsed ? '已出賽過' : undefined}
                onSelect={() => toggleCandidate(aid)}
                onInspect={(id) => setInspectAthleteId(id)}
              />
            );
          })}
        </div>

        <div style={{ marginTop: 22, maxWidth: 420, marginInline: 'auto' }}>
          {me.pickedReady ? (
            <div className="ma-panel" style={{ textAlign: 'center', fontWeight: 800 }}>
              🔒 你已鎖定本場出賽選手！等待其他玩家準備完成...
            </div>
          ) : (
            <button
              type="button"
              className="ma-btn ma-btn--primary ma-btn--full"
              disabled={localPickSelection.length !== reqCount}
              onClick={confirmSecretPick}
            >
              <Play size={18} /> 確認鎖定出賽！（{localPickSelection.length}/{reqCount}）
            </button>
          )}
        </div>
      </main>
    );
  };

  // ==================== RENDER LIVE RACE ====================
  const renderRace = () => {
    if (!roomState) return null;
    const activeRacer = roomState.racers.find((r) => r.racerUid === roomState.activeRacerUid) ?? null;
    const isMyTurnToRoll =
      Boolean(activeRacer && activeRacer.ownerId === playerId) &&
      roomState.waitingForRoll &&
      !roomState.isBusyAnimating &&
      !roomState.pendingChoice;

    const latestLog = roomState.logs[roomState.logs.length - 1];
    const goldTop = roomState.goldStack[0] ?? 0;
    const silverTop = roomState.silverStack[0] ?? 0;
    const myPendingChoice =
      roomState.pendingChoice && roomState.pendingChoice.playerId === playerId
        ? roomState.pendingChoice
        : null;

    return (
      <main className="ma-container" style={{ paddingTop: 14, position: 'relative' }}>
        {/* Center-Stage Clear 3D Dice Throwing Animation */}
        <DiceOverlay
          rollEvent={roomState.lastDieRoll}
          dismissSignal={roomState.lastSkillEvent?.seq}
        />

        {/* Center-Stage Vivid Skill Cut-In Animation */}
        <SkillOverlay
          skillEvent={roomState.lastSkillEvent}
          suppressed={Boolean(myPendingChoice)}
        />

        {/* Top Scoreboard + Current Heat Trophy Stack */}
        <div className="ma-race-top">
          <div className="ma-scoreboard">
            {roomState.players.map((p) => {
              const isTurnOwner = activeRacer?.ownerId === p.id;
              return (
                <div
                  key={p.id}
                  className={`ma-score-pill ${isTurnOwner ? 'ma-score-pill--turn' : ''}`}
                >
                  <span className="ma-seat__dot" style={{ backgroundColor: p.color }} />
                  <span>{p.name}</span>
                  {p.starCoins > 0 && <span title="額外分數">⭐{p.starCoins}</span>}
                  <span className="ma-score-pill__pts">{p.totalScore}分</span>
                </div>
              );
            })}
          </div>

          <div className="ma-trophy-box">
            <span>第 {roomState.heatNumber}/4 場</span>
            <span>|</span>
            <span title={`剩餘金獎堆：${roomState.goldStack.join(' / ')}`}>🏆+{goldTop}</span>
            <span title={`剩餘銀獎堆：${roomState.silverStack.join(' / ')}`}>🥈+{silverTop}</span>
          </div>
        </div>

        {/* Live Action Ticker + Persistent Mini Die Face */}
        <div className="ma-ticker">
          <div style={{ minWidth: 0, flex: 1 }}>
            {latestLog ? latestLog.text : '選手就位，準備起跑！'}
          </div>
          {roomState.lastDieRoll && (
            <div key={roomState.lastDieRoll.seq} className="ma-mini-die-hud">
              <DiceFaceSVG value={roomState.lastDieRoll.value} size={34} />
              <span>{roomState.lastDieRoll.value} 點</span>
            </div>
          )}
        </div>

        {/* Authentic Physical Stadium Map (Map 1 Mild Mile / Map 2 Wild Wilds) */}
        <RaceTrack
          trackType={roomState.trackType}
          specialSpaces={roomState.specialSpaces}
          racers={roomState.racers}
          activeRacerUid={roomState.activeRacerUid}
          onInspectAthlete={(id) => setInspectAthleteId(id)}
        />

        {/* Bottom Controls + Active Racers + Action Log */}
        <div className="ma-race-bottom">
          <div className="ma-action-dock">
            <div>
              {isMyTurnToRoll && activeRacer ? (
                <button
                  type="button"
                  className="ma-roll-btn"
                  onClick={() =>
                    socketRef.current?.emit('race:roll', {}, (res: { ok: boolean; error?: string }) => {
                      if (!res.ok) showError(res.error);
                    })
                  }
                >
                  <Dices size={24} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                  輪到你的【{ATHLETE_MAP[activeRacer.athleteId].nameZh}】！點擊丟骰子
                </button>
              ) : roomState.pendingChoice ? (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: '#fef9c3',
                    border: '1.5px solid #eab308',
                    fontWeight: 800,
                    textAlign: 'center',
                  }}
                >
                  ⚡ 等待【{ATHLETE_MAP[roomState.pendingChoice.athleteId].nameZh}】決定技能選項...
                </div>
              ) : (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'var(--paper)',
                    fontWeight: 800,
                    textAlign: 'center',
                    color: 'var(--muted)',
                  }}
                >
                  {activeRacer
                    ? `🏃 正在進行：${activeRacer.ownerName} 的【${ATHLETE_MAP[activeRacer.athleteId].nameZh}】回合...`
                    : '結算中...'}
                </div>
              )}
            </div>

            {/* Active Racers Skill Reference Cards */}
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--muted)', marginBottom: 6 }}>
                👇 本場出賽選手（點擊隨時查看大圖與完整技能說明）：
              </div>
              <div className="ma-field-racers">
                {roomState.racers.map((r) => {
                  const def = ATHLETE_MAP[r.athleteId];
                  const effDef = ATHLETE_MAP[r.effectivePowerId];
                  const isCurrent = r.racerUid === roomState.activeRacerUid;
                  return (
                    <button
                      key={r.racerUid}
                      type="button"
                      className={`ma-mini-racer-card ${isCurrent ? 'ma-mini-racer-card--active' : ''}`}
                      onClick={() => setInspectAthleteId(r.effectivePowerId)}
                    >
                      <div className="ma-mini-racer-card__art">
                        <AthleteArt id={r.athleteId} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <span className="ma-seat__dot" style={{ width: 9, height: 9, backgroundColor: r.ownerColor }} />
                          <span>{def.nameZh}</span>
                          {r.copiedLabel && (
                            <span className="ma-tag ma-tag--opt">➔ {r.copiedLabel}</span>
                          )}
                          <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>
                            {r.eliminated
                              ? '💀淘汰'
                              : r.finishRank
                              ? `🏁第${r.finishRank}名`
                              : `第${r.pos}格${r.tripped ? '💫' : ''}`}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: '#4b5049',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {effDef.summary}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Party Emotes */}
            <div className="ma-emote-bar">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em.text}
                  type="button"
                  className="ma-emote-btn"
                  onClick={() => socketRef.current?.emit('room:emote', em)}
                >
                  {em.emoji} {em.text}
                </button>
              ))}
            </div>
          </div>

          {/* Battle Log Panel */}
          <div className="ma-log-panel">
            <div style={{ fontSize: 13, fontWeight: 900, marginBottom: 8 }}>📜 即時連鎖戰況紀錄</div>
            <div className="ma-log-list">
              {roomState.logs.map((l) => (
                <div key={l.id} className={`ma-log-item ma-log-item--${l.kind}`}>
                  {l.text}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        </div>

        {/* Optional Skill Prompt Modal for Current Player */}
        {myPendingChoice && (
          <div className="ma-modal-backdrop" role="dialog" aria-modal="true">
            <div className="ma-choice-modal">
              <div className="ma-choice-modal__head">
                <div className="ma-choice-modal__art">
                  <AthleteArt id={myPendingChoice.athleteId} />
                </div>
                <div style={{ flex: 1 }}>
                  <div className="ma-eyebrow" style={{ marginBottom: 2 }}>
                    ⚡ 技能發動確認 · 倒數 {choiceCountdown} 秒
                  </div>
                  <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900 }}>{myPendingChoice.title}</h3>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: '#3f433d' }}>
                {myPendingChoice.description}
              </p>

              <div className="ma-choice-options">
                {myPendingChoice.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`ma-btn ma-btn--full ${
                      opt.variant === 'primary' ? 'ma-btn--primary' : 'ma-btn--ghost'
                    }`}
                    onClick={() =>
                      socketRef.current?.emit(
                        'race:choice',
                        {
                          choiceId: myPendingChoice.id,
                          optionId: opt.id,
                        },
                        (res: { ok: boolean; error?: string }) => {
                          if (res && !res.ok) showError(res.error);
                        }
                      )
                    }
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span>{opt.label}</span>
                      {opt.sublabel && (
                        <span style={{ fontSize: 11.5, opacity: 0.85, fontWeight: 600 }}>{opt.sublabel}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    );
  };

  // ==================== RENDER HEAT RESULT & FINAL PODIUM ====================
  const renderResult = () => {
    if (!roomState) return null;
    const isFinal = roomState.phase === 'game_over';
    const heatRes = roomState.lastHeatResult;
    const sortedPlayers = [...roomState.players].sort((a, b) => b.totalScore - a.totalScore);
    const isHost = Boolean(me?.isHost);

    return (
      <main className="ma-container">
        <div className="ma-panel" style={{ maxWidth: 820, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <div className="ma-eyebrow" style={{ justifyContent: 'center' }}>
              {isFinal ? '🏆 四場巡迴賽全部結束 · 最終總決賽頒獎台' : `🏁 第 ${roomState.heatNumber} / 4 場比賽結算`}
            </div>
            <h2 style={{ margin: '6px 0', fontSize: 32, fontWeight: 900 }}>
              {isFinal ? (
                <>
                  🎉 總冠軍：<span className="ma-text-red">{sortedPlayers[0]?.name}</span>（
                  {sortedPlayers[0]?.totalScore} 分）！
                </>
              ) : (
                <>第 {roomState.heatNumber} 場名次出爐！</>
              )}
            </h2>
          </div>

          {heatRes && (
            <div
              style={{
                background: 'var(--paper)',
                borderRadius: 14,
                padding: 16,
                marginBottom: 20,
              }}
            >
              <div style={{ fontWeight: 900, marginBottom: 10, fontSize: 14 }}>
                📊 第 {heatRes.heatNumber} 場賽跑結果：
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {heatRes.standings.map((s) => {
                  const def = ATHLETE_MAP[s.athleteId];
                  const isBothFirstAndMastermind =
                    s.rank === 1 &&
                    heatRes.first?.playerId === s.playerId &&
                    heatRes.second?.playerId === s.playerId &&
                    heatRes.second?.athleteId === s.athleteId;
                  const bonus = isBothFirstAndMastermind
                    ? `🏆+🥈 預言自己奪冠雙收 +${(heatRes.first?.points ?? 0) + (heatRes.second?.points ?? 0)} 分！`
                    : s.rank === 1 && heatRes.first
                    ? `🏆 金獎盃 +${heatRes.first.points} 分`
                    : s.rank === 2 && heatRes.second
                    ? `🥈 銀玫瑰 +${heatRes.second.points} 分`
                    : s.eliminated
                    ? '💀 遭吞噬淘汰'
                    : `停在第 ${s.pos} 格`;
                  return (
                    <div
                      key={s.racerUid}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: '#fff',
                        padding: '9px 14px',
                        borderRadius: 10,
                        border: '1px solid var(--line)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 36, borderRadius: 6, overflow: 'hidden' }}>
                          <AthleteArt id={s.athleteId} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 900, fontSize: 14 }}>
                            {def.nameZh}{' '}
                            <span style={{ color: 'var(--muted)', fontWeight: 700 }}>({s.playerName})</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 900, fontSize: 13.5 }}>{bonus}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Overall Total Score Leaderboard */}
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontWeight: 900, marginBottom: 10, fontSize: 15 }}>
              <Trophy size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              目前總積分排行榜：
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: idx === 0 && isFinal ? '2px solid var(--ink)' : '1px solid var(--line)',
                    background: idx === 0 && isFinal ? 'var(--yellow)' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="ma-font-display" style={{ fontSize: 22, fontWeight: 900, width: 26 }}>
                      #{idx + 1}
                    </span>
                    <span className="ma-seat__dot" style={{ backgroundColor: p.color }} />
                    <div>
                      <div style={{ fontWeight: 900, fontSize: 15.5 }}>
                        {p.name} {idx === 0 && isFinal && <Crown size={15} style={{ verticalAlign: 'middle' }} />}
                      </div>
                      <div style={{ fontSize: 12, color: '#555' }}>
                        🏆 金盃：{p.goldTrophies.length > 0 ? p.goldTrophies.join('+') : '0'} · 🥈 銀牌：
                        {p.silverTrophies.length > 0 ? p.silverTrophies.join('+') : '0'} · ⭐ 額外分：{p.starCoins}
                        {p.penaltyPoints > 0 ? ` · 扣分：-${p.penaltyPoints}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="ma-font-display" style={{ fontSize: 26, fontWeight: 900 }}>
                    {p.totalScore} 分
                  </div>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            isFinal ? (
              <button
                type="button"
                className="ma-btn ma-btn--primary ma-btn--full"
                onClick={() => socketRef.current?.emit('room:return_lobby')}
              >
                <RotateCcw size={18} /> 返回房間大廳再玩一局！
              </button>
            ) : (
              <button
                type="button"
                className="ma-btn ma-btn--primary ma-btn--full"
                onClick={() =>
                  socketRef.current?.emit('race:next_heat', {}, (res: { ok: boolean; error?: string }) => {
                    if (res && !res.ok) showError(res.error);
                  })
                }
              >
                <Play size={18} /> 進入第 {roomState.heatNumber + 1} / 4 場比賽（派遣新選手）
              </button>
            )
          ) : (
            <div style={{ textAlign: 'center', fontWeight: 800, color: 'var(--muted)' }}>
              ⏳ 等待房主繼續...
            </div>
          )}
        </div>
      </main>
    );
  };

  return (
    <div>
      {renderHeader()}

      {!socketConnected && (
        <div
          style={{
            maxWidth: 720,
            margin: '12px auto 0',
            padding: '10px 16px',
            borderRadius: 10,
            background: '#fef9c3',
            border: '1.5px solid #eab308',
            color: '#713f12',
            fontWeight: 800,
            textAlign: 'center',
            fontSize: 13.5,
          }}
        >
          ⏳ 正在連線至遊戲伺服器…（若使用 Render 免費方案，首次喚醒伺服器約需 20–40 秒，請稍候片刻）
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            maxWidth: 680,
            margin: '12px auto 0',
            padding: '10px 16px',
            borderRadius: 10,
            background: '#fee2e2',
            color: '#991b1b',
            fontWeight: 800,
            textAlign: 'center',
            fontSize: 14,
          }}
        >
          ⚠️ {errorMsg}
        </div>
      )}

      {!roomState && renderHome()}
      {roomState?.phase === 'lobby' && renderLobby()}
      {roomState?.phase === 'draft' && renderDraft()}
      {roomState?.phase === 'pick' && renderPickPhase()}
      {roomState?.phase === 'race' && renderRace()}
      {(roomState?.phase === 'heat_result' || roomState?.phase === 'game_over') && renderResult()}

      {/* Floating Party Emote Toasts */}
      <div className="ma-emote-toasts">
        {emotes.map((em) => (
          <div key={em.id} className="ma-emote-toast">
            <span style={{ color: '#ffe34c' }}>{em.playerName}：</span>
            {em.emoji} {em.text}
          </div>
        ))}
      </div>

      {/* Modals */}
      <CompendiumModal open={showCompendium} onClose={() => setShowCompendium(false)} />
      <RulesModal open={showRules} onClose={() => setShowRules(false)} />
      <AthleteDetailModal athleteId={inspectAthleteId} onClose={() => setInspectAthleteId(null)} />
    </div>
  );
};

export default App;
