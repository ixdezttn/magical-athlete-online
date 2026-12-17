import React, { useEffect, useState } from 'react';
import { ATHLETE_MAP } from '../../shared/athletes.ts';
import { DiceRollEvent } from '../../shared/types.ts';
import { AthleteArt } from './AthleteArt.tsx';

interface DiceFaceProps {
  value: number;
  rolling?: boolean;
  size?: number;
}

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [27, 27],
    [73, 73],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 23],
    [72, 23],
    [28, 50],
    [72, 50],
    [28, 77],
    [72, 77],
  ],
};

export const DiceFaceSVG: React.FC<DiceFaceProps> = ({ value, rolling = false, size = 96 }) => {
  const safeVal = Math.min(6, Math.max(1, value || 1));
  const pips = PIP_LAYOUTS[safeVal];
  const isRedPip = safeVal === 1 || safeVal === 4;

  return (
    <div
      className={`ma-die3d ${rolling ? 'ma-die3d--rolling' : 'ma-die3d--landed'}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} aria-label={`骰子 ${safeVal} 點`}>
        <rect
          x="4"
          y="6"
          width="92"
          height="92"
          rx="20"
          fill="#d4d6cf"
        />
        <rect
          x="4"
          y="3"
          width="92"
          height="90"
          rx="20"
          fill="#ffffff"
          stroke="#242722"
          strokeWidth="4.5"
        />
        <rect
          x="11"
          y="10"
          width="78"
          height="76"
          rx="14"
          fill="none"
          stroke="#f1f2ee"
          strokeWidth="2.5"
        />
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={safeVal === 1 ? 15.5 : 9.2}
            fill={isRedPip ? '#ed452c' : '#242722'}
          />
        ))}
      </svg>
    </div>
  );
};

interface DiceOverlayProps {
  rollEvent: DiceRollEvent | null;
  dismissSignal?: number;
}

export const DiceOverlay: React.FC<DiceOverlayProps> = ({ rollEvent, dismissSignal }) => {
  const [visibleSeq, setVisibleSeq] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [tumbleValA, setTumbleValA] = useState<number>(1);
  const [tumbleValB, setTumbleValB] = useState<number>(6);

  // Immediately clear dice overlay if a skill cut-in takes center stage!
  useEffect(() => {
    if (dismissSignal) {
      setVisibleSeq(null);
    }
  }, [dismissSignal]);

  useEffect(() => {
    if (!rollEvent) return;
    setVisibleSeq(rollEvent.seq);
    setIsRolling(true);

    const spinTimer = setInterval(() => {
      setTumbleValA((prev) => ((prev % 6) + 1));
      setTumbleValB((prev) => (((prev + 2) % 6) + 1));
    }, 70);

    const landTimer = setTimeout(() => {
      clearInterval(spinTimer);
      setIsRolling(false);
    }, 620);

    const hideTimer = setTimeout(() => {
      setVisibleSeq((cur) => (cur === rollEvent.seq ? null : cur));
    }, 1750);

    return () => {
      clearInterval(spinTimer);
      clearTimeout(landTimer);
      clearTimeout(hideTimer);
    };
  }, [rollEvent?.seq]);

  if (!rollEvent || visibleSeq !== rollEvent.seq) return null;

  const def = ATHLETE_MAP[rollEvent.athleteId];
  const displayValA = isRolling ? tumbleValA : rollEvent.value;

  if (rollEvent.mode === 'duel' && rollEvent.duelOpponent) {
    const opp = rollEvent.duelOpponent;
    const oppDef = ATHLETE_MAP[opp.athleteId];
    const displayValB = isRolling ? tumbleValB : opp.value;

    return (
      <div className="ma-dice-stage-wrap" aria-live="polite">
        <div className="ma-dice-stage ma-dice-stage--duel">
          <div className="ma-dice-stage__title">{rollEvent.title}</div>

          <div className="ma-dice-duel-row">
            <div className="ma-dice-duel-side">
              <div className="ma-dice-roller-chip" style={{ borderColor: rollEvent.rollerColor }}>
                <div className="ma-dice-roller-chip__art">
                  <AthleteArt id={rollEvent.athleteId} />
                </div>
                <span>{def.nameZh}</span>
              </div>
              <DiceFaceSVG value={displayValA} rolling={isRolling} size={86} />
              <div className="ma-dice-num-tag">{isRolling ? '...' : `${rollEvent.value} 點`}</div>
            </div>

            <div className="ma-dice-vs">VS</div>

            <div className="ma-dice-duel-side">
              <div className="ma-dice-roller-chip" style={{ borderColor: opp.rollerColor }}>
                <div className="ma-dice-roller-chip__art">
                  <AthleteArt id={opp.athleteId} />
                </div>
                <span>{oppDef.nameZh}</span>
              </div>
              <DiceFaceSVG value={displayValB} rolling={isRolling} size={86} />
              <div className="ma-dice-num-tag">{isRolling ? '...' : `${opp.value} 點`}</div>
            </div>
          </div>

          {!isRolling && (
            <div className="ma-dice-result-banner">
              🏆 {opp.winnerName} 獲勝前進 2 格！
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ma-dice-stage-wrap" aria-live="polite">
      <div className="ma-dice-stage">
        <div className="ma-dice-roller-header">
          <div className="ma-dice-roller-avatar" style={{ borderColor: rollEvent.rollerColor }}>
            <AthleteArt id={rollEvent.athleteId} />
          </div>
          <div>
            <div className="ma-dice-stage__kicker">{rollEvent.title}</div>
            <div className="ma-dice-stage__who">
              {def.nameZh} <span style={{ opacity: 0.75, fontSize: 13 }}>({rollEvent.rollerName})</span>
            </div>
          </div>
        </div>

        <div className="ma-dice-throw-zone">
          <DiceFaceSVG value={displayValA} rolling={isRolling} size={102} />
          {!isRolling && <div className="ma-dice-burst-ring" />}
        </div>

        <div className={`ma-dice-result-banner ${isRolling ? 'ma-dice-result-banner--rolling' : ''}`}>
          {isRolling ? '🎲 擲骰滾動中...' : `擲出 【 ${rollEvent.value} 點 】！`}
        </div>
      </div>
    </div>
  );
};
