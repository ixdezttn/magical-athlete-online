import React, { useState } from 'react';
import { ATHLETE_MAP, TRACK_LENGTH } from '../../shared/athletes.ts';
import { AthleteId, RacerOnTrack, SpecialSpace, TrackType } from '../../shared/types.ts';
import { AthleteArt } from './AthleteArt.tsx';

interface RaceTrackProps {
  trackType: TrackType;
  specialSpaces: Record<number, SpecialSpace>;
  racers: RacerOnTrack[];
  activeRacerUid: string | null;
  onInspectAthlete: (id: AthleteId) => void;
}

// 實體桌遊 5 色循環：粉紅 -> 橘黃 -> 森林綠 -> 藍紫 -> 朱紅（逢 5 倍數為朱紅）
const TILE_COLORS = ['#cf619a', '#e7802b', '#436b32', '#5b64b4', '#da3d2a'];

function getTileColor(pos: number): string {
  return TILE_COLORS[(pos - 1) % 5];
}

/**
 * 計算每一格 (1..29) 在 15 欄 × 4 列環狀體育場棋盤上的精確座標！
 * - START (0): col 1..3, row 1
 * - 上排 1..12: col 4..15, row 1
 * - 右側 13..14: col 15, row 2 & row 3
 * - 下排 15..29: col 15..1, row 4 (由右至左朝終點前進)
 * - FINISH 獎盃拱門 (30): col 1, row 2..3 (位於第 29 格正上方)
 * - 中央主視覺 (MILD MILE / WILD WILDS): col 2..14, row 2..3
 */
function getGridPosition(pos: number): { gridColumn: string; gridRow: string } {
  if (pos >= 1 && pos <= 12) {
    return { gridColumn: `${pos + 3}`, gridRow: '1' };
  }
  if (pos === 13) {
    return { gridColumn: '15', gridRow: '2' };
  }
  if (pos === 14) {
    return { gridColumn: '15', gridRow: '3' };
  }
  // pos 15..29 along bottom row right-to-left (15 -> col 15, 29 -> col 1)
  const col = 30 - pos;
  return { gridColumn: `${col}`, gridRow: '4' };
}

const SpecialTileArt: React.FC<{ pos: number; special: SpecialSpace }> = ({ pos, special }) => {
  if (special.type === 'star') {
    const isTopLeft = pos === 1;
    return (
      <svg viewBox="0 0 100 100" className="ma-board-tile-svg" aria-hidden="true">
        <rect width="100" height="100" fill={isTopLeft ? '#cf619a' : '#436b32'} />
        <polygon
          points="50,4 63,34 96,36 70,57 79,90 50,72 21,90 30,57 4,36 37,34"
          fill={isTopLeft ? '#f6b93b' : '#e55039'}
          stroke="#1e1c1a"
          strokeWidth="3.5"
        />
        <polygon
          points="50,17 59,38 82,40 64,55 70,78 50,65 30,78 36,55 18,40 41,38"
          fill={isTopLeft ? '#f39ac0' : '#4a7c34'}
          stroke="#1e1c1a"
          strokeWidth="2.8"
        />
        <text
          x="50"
          y="63"
          textAnchor="middle"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="900"
          fontSize="34"
          fill={isTopLeft ? '#e55039' : '#f6b93b'}
          stroke="#1e1c1a"
          strokeWidth="2"
        >
          1
        </text>
      </svg>
    );
  }

  if (special.type === 'trip') {
    const bg = pos === 5 ? '#df4b35' : pos === 17 ? '#eb8627' : '#d86aa2';
    return (
      <svg viewBox="0 0 100 100" className="ma-board-tile-svg" aria-hidden="true">
        <rect width="100" height="100" fill={bg} />
        {/* Comic shoe & impact spark */}
        <path d="M18 20 L48 48 L26 56 Z" fill={pos === 26 ? '#4f7a38' : '#1e1c1a'} stroke="#1e1c1a" strokeWidth="3" />
        <ellipse
          cx="46"
          cy="50"
          rx="22"
          ry="10"
          transform="rotate(22 46 50)"
          fill={pos === 5 ? '#f26d52' : pos === 17 ? '#1e1c1a' : '#4f7a38'}
          stroke="#1e1c1a"
          strokeWidth="3.2"
        />
        <path d="M68 34 L86 24 M72 44 L92 42 M68 54 L86 60" stroke="#ffe34c" strokeWidth="3.5" strokeLinecap="round" />
        <text
          x="50"
          y="90"
          textAnchor="middle"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="900"
          fontSize="31"
          letterSpacing="1"
          fill="#ffe34c"
          stroke="#1e1c1a"
          strokeWidth="2.5"
        >
          TRIP!
        </text>
      </svg>
    );
  }

  if (special.type === 'arrow') {
    const dir = special.visualDir ?? 'right';
    const absVal = Math.abs(special.delta ?? 1);
    // Match exact physical board tile palettes from photo
    let bg = '#e7802b';
    let arrowFill = '#436b32';
    let numFill = '#f6b93b';
    if (pos === 11) {
      bg = '#cf619a';
      arrowFill = '#5b64b4';
      numFill = '#cf619a';
    } else if (pos === 16) {
      bg = '#436b32';
      arrowFill = '#cf619a';
      numFill = '#436b32';
    } else if (pos === 23) {
      bg = '#4f773b';
      arrowFill = '#6671c0';
      numFill = '#4f773b';
    } else if (pos === 24) {
      bg = '#6671c0';
      arrowFill = '#eb5a3c';
      numFill = '#6671c0';
    }

    return (
      <svg viewBox="0 0 100 100" className="ma-board-tile-svg" aria-hidden="true">
        <rect width="100" height="100" fill={bg} />
        {dir === 'right' ? (
          <>
            <line x1="10" y1="16" x2="42" y2="16" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="14" y1="23" x2="38" y2="23" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="10" y1="80" x2="42" y2="80" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="14" y1="87" x2="38" y2="87" stroke="#1e1c1a" strokeWidth="2.5" />
            <polygon
              points="6,30 54,30 54,10 95,50 54,90 54,70 6,70"
              fill={arrowFill}
              stroke="#1e1c1a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            <line x1="58" y1="16" x2="90" y2="16" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="62" y1="23" x2="86" y2="23" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="58" y1="80" x2="90" y2="80" stroke="#1e1c1a" strokeWidth="2.5" />
            <line x1="62" y1="87" x2="86" y2="87" stroke="#1e1c1a" strokeWidth="2.5" />
            <polygon
              points="94,30 46,30 46,10 5,50 46,90 46,70 94,70"
              fill={arrowFill}
              stroke="#1e1c1a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </>
        )}
        <text
          x="50"
          y="64"
          textAnchor="middle"
          fontFamily="Barlow Condensed, sans-serif"
          fontWeight="900"
          fontSize="44"
          fill={numFill}
          stroke="#1e1c1a"
          strokeWidth="2.6"
        >
          {absVal}
        </text>
      </svg>
    );
  }

  return null;
};

export const RaceTrack: React.FC<RaceTrackProps> = ({
  trackType,
  specialSpaces,
  racers,
  activeRacerUid,
  onInspectAthlete,
}) => {
  const [mobileZoom, setMobileZoom] = useState<boolean>(true);

  const activeOnTrack = racers.filter((r) => !r.eliminated && r.finishRank === null);
  const maxActivePos = activeOnTrack.length > 0 ? Math.max(...activeOnTrack.map((r) => r.pos)) : -1;

  const renderRacersAt = (pos: number) => {
    const here =
      pos === TRACK_LENGTH
        ? racers.filter((r) => !r.eliminated && r.pos >= TRACK_LENGTH)
        : racers.filter((r) => !r.eliminated && r.pos === pos);

    if (here.length === 0) return null;

    return (
      <div className={`ma-stadium-tokens ${here.length >= 3 ? 'ma-stadium-tokens--crowded' : ''}`}>
        {here.map((r) => {
          const isTurn = r.racerUid === activeRacerUid;
          const isLeader = pos > 0 && pos < TRACK_LENGTH && pos === maxActivePos;
          const def = ATHLETE_MAP[r.athleteId];
          return (
            <button
              key={r.racerUid}
              type="button"
              className={[
                'ma-token',
                isTurn ? 'ma-token--active' : '',
                r.tripped ? 'ma-token--tripped' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ '--owner-color': r.ownerColor } as React.CSSProperties}
              title={`${def.nameZh}${r.copiedLabel ? ` (技能:${r.copiedLabel})` : ''} - ${r.ownerName}`}
              onClick={() => onInspectAthlete(r.athleteId)}
            >
              <div className="ma-token__avatar">
                <AthleteArt id={r.athleteId} className="ma-token__svg" />
              </div>
              <span className="ma-token__name" style={{ backgroundColor: r.ownerColor }}>
                {def.nameZh.slice(0, 3)}
              </span>
              {r.tripped && <span className="ma-token__badge ma-token__badge--trip">💫</span>}
              {r.finishRank === 1 && <span className="ma-token__badge">🏆</span>}
              {r.finishRank === 2 && <span className="ma-token__badge">🥈</span>}
              {!r.finishRank && !r.tripped && isLeader && <span className="ma-token__badge">👑</span>}
            </button>
          );
        })}
      </div>
    );
  };

  const spaces = Array.from({ length: 29 }, (_, idx) => idx + 1);
  const eliminatedRacers = racers.filter((r) => r.eliminated);
  const centerMapSrc = trackType === 'wild' ? '/images/maps/map2.jpg' : '/images/maps/map1.jpg';

  return (
    <div className="ma-board-outer-wrap">
      <div className="ma-board-toolbar">
        <div className="ma-board-toolbar__left">
          <span className="ma-map-pill">
            {trackType === 'mild' ? '🌿 Map 1 · 輕鬆路線 (MILD MILE)' : '🔥 Map 2 · 狂野路線 (WILD WILDS)'}
          </span>
          <span className="ma-board-dir-hint">順時針方向競速：START ➔ 1..12 ➔ 15 ➔ 29 ➔ 🏆終點</span>
        </div>

        <button
          type="button"
          className="ma-mobile-zoom-btn"
          onClick={() => setMobileZoom((z) => !z)}
        >
          {mobileZoom ? '📱 切換全景縮放' : '🔍 切換放大檢視'}
        </button>
      </div>

      <div className={`ma-stadium-scroll ${mobileZoom ? 'ma-stadium-scroll--zoom' : 'ma-stadium-scroll--fit'}`}>
        <div className="ma-stadium-board">
          <div className="ma-stadium-rail">
            {/* 0: START PILL (Cols 1..3, Row 1) */}
            <div
              className="ma-tile ma-tile--start"
              style={{ gridColumn: '1 / span 3', gridRow: '1' }}
            >
              <span className="ma-start-word">START</span>
              {renderRacersAt(0)}
            </div>

            {/* 1..29 PERIMETER TILES */}
            {spaces.map((pos) => {
              const gridPos = getGridPosition(pos);
              const special = specialSpaces[pos];
              const isMilestone = pos % 5 === 0;
              const cornerClass =
                pos === 12
                  ? 'ma-tile--corner-tr'
                  : pos === 15
                  ? 'ma-tile--corner-br'
                  : pos === 29
                  ? 'ma-tile--corner-bl'
                  : '';

              return (
                <div
                  key={pos}
                  className={`ma-tile ${cornerClass}`}
                  style={{
                    ...gridPos,
                    backgroundColor: getTileColor(pos),
                  }}
                >
                  {special ? (
                    <SpecialTileArt pos={pos} special={special} />
                  ) : isMilestone ? (
                    <span className="ma-tile__milestone">{pos}</span>
                  ) : null}

                  <span className="ma-tile__mini-idx">{pos}</span>
                  {renderRacersAt(pos)}
                </div>
              );
            })}

            {/* 30: FINISH TROPHY ARCH (Col 1, Rows 2..3, right above Space 29!) */}
            <div
              className="ma-tile ma-tile--finish-arch"
              style={{ gridColumn: '1', gridRow: '2 / span 2' }}
            >
              <img
                src="/images/maps/finish-arch.jpg"
                alt="1ST & 2ND Finish Arch"
                className="ma-finish-arch-img"
                draggable={false}
              />
              <span className="ma-finish-arch-label">FINISH</span>
              {renderRacersAt(30)}
            </div>

            {/* CENTRAL ILLUSTRATION BANNER (Cols 2..14, Rows 2..3) */}
            <div
              className="ma-board-centerpiece"
              style={{ gridColumn: '2 / span 13', gridRow: '2 / span 2' }}
            >
              <img
                src={centerMapSrc}
                alt={trackType === 'wild' ? 'WILD WILDS' : 'MILD MILE'}
                className="ma-board-centerpiece__img"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </div>

      {eliminatedRacers.length > 0 && (
        <div className="ma-eliminated-strip">
          <span>💀 本場已淘汰：</span>
          {eliminatedRacers.map((r) => (
            <button
              key={r.racerUid}
              type="button"
              className="ma-eliminated-chip"
              onClick={() => onInspectAthlete(r.athleteId)}
            >
              {ATHLETE_MAP[r.athleteId].nameZh} ({r.ownerName})
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
