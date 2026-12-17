import React, { useEffect, useState } from 'react';
import { ATHLETE_MAP } from '../../shared/athletes.ts';
import { SkillBannerEvent, SkillEffectTheme } from '../../shared/types.ts';
import { AthleteArt } from './AthleteArt.tsx';

interface SkillOverlayProps {
  skillEvent: SkillBannerEvent | null;
  /** 當有骰子正在中央滾動或有技能選擇彈窗開啟時暫時隱藏，避免遮擋 */
  suppressed?: boolean;
}

const THEME_SPARKS: Record<SkillEffectTheme, string[]> = {
  boost: ['⚡', '💨', '🔥', '✨'],
  trip: ['💫', '🍌', '💥', '⭐'],
  attack: ['💥', '💢', '🔥', '⚡'],
  warp: ['🌀', '✨', '🔮', '⚡'],
  magic: ['✨', '🎩', '🌟', '🔮'],
  chain: ['⚡', '💖', '🔥', '✨'],
  coin: ['⭐', '🪙', '✨', '🏆'],
};

const TARGET_ARROW_ICON: Record<NonNullable<SkillBannerEvent['targetEffect']>, string> = {
  trip: '💫',
  eliminate: '👄',
  push: '💥',
  swap: '⇄',
  pull: '🌀',
};

export const SkillOverlay: React.FC<SkillOverlayProps> = ({ skillEvent, suppressed = false }) => {
  const [visibleSeq, setVisibleSeq] = useState<number | null>(null);

  useEffect(() => {
    if (!skillEvent) return;
    setVisibleSeq(skillEvent.seq);
    const timer = setTimeout(() => {
      setVisibleSeq((cur) => (cur === skillEvent.seq ? null : cur));
    }, 1550);
    return () => clearTimeout(timer);
  }, [skillEvent?.seq]);

  if (!skillEvent || visibleSeq !== skillEvent.seq || suppressed) return null;

  const actorDef = ATHLETE_MAP[skillEvent.athleteId];
  const targetDef = skillEvent.targetAthleteId ? ATHLETE_MAP[skillEvent.targetAthleteId] : null;
  const sparks = THEME_SPARKS[skillEvent.theme];

  return (
    <div className="ma-skill-stage-wrap" aria-live="polite">
      <div
        key={skillEvent.seq}
        className={`ma-skill-stage ma-skill-stage--${skillEvent.theme}`}
        style={{ '--skill-owner-color': skillEvent.ownerColor } as React.CSSProperties}
      >
        {/* Dynamic Background FX Layer */}
        <div className="ma-skill-stage__fx" aria-hidden="true">
          <div className="ma-skill-rays" />
          {sparks.map((sp, i) => (
            <span key={i} className={`ma-skill-spark ma-skill-spark--${i + 1}`}>
              {sp}
            </span>
          ))}
        </div>

        {/* Top Comic Kicker Ribbon */}
        <div className="ma-skill-stage__badge">{skillEvent.badgeText}</div>

        {/* Portraits + Value Action Row */}
        <div className="ma-skill-stage__main">
          <div className="ma-skill-portrait ma-skill-portrait--actor">
            <div className="ma-skill-portrait__frame" style={{ borderColor: skillEvent.ownerColor }}>
              <AthleteArt id={skillEvent.athleteId} />
            </div>
            <div className="ma-skill-portrait__tag" style={{ backgroundColor: skillEvent.ownerColor }}>
              {actorDef.nameZh}
            </div>
            <div className="ma-skill-portrait__owner">{skillEvent.ownerName}</div>
          </div>

          <div className="ma-skill-center-burst">
            {skillEvent.targetEffect && (
              <div className="ma-skill-action-icon">
                {TARGET_ARROW_ICON[skillEvent.targetEffect]}
              </div>
            )}
            {skillEvent.valueTag && (
              <div className="ma-skill-value-pill">{skillEvent.valueTag}</div>
            )}
          </div>

          {targetDef && skillEvent.targetAthleteId && (
            <div
              className={`ma-skill-portrait ma-skill-portrait--target ma-skill-target--${
                skillEvent.targetEffect ?? 'push'
              }`}
            >
              <div className="ma-skill-portrait__frame">
                <AthleteArt id={skillEvent.targetAthleteId} />
              </div>
              <div className="ma-skill-portrait__tag ma-skill-portrait__tag--dark">
                {targetDef.nameZh}
              </div>
              {skillEvent.targetOwnerName && (
                <div className="ma-skill-portrait__owner">{skillEvent.targetOwnerName}</div>
              )}
            </div>
          )}
        </div>

        {/* Crisp Comic Headline */}
        <div className="ma-skill-stage__headline">{skillEvent.headline}</div>
      </div>
    </div>
  );
};
