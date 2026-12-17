import React, { useState } from 'react';
import { ATHLETES, ATHLETE_MAP } from '../../shared/athletes.ts';
import { AthleteId } from '../../shared/types.ts';
import { AthleteArt } from './AthleteArt.tsx';
import { X, Info, Check } from 'lucide-react';

interface AthleteCardProps {
  athleteId: AthleteId;
  selected?: boolean;
  disabled?: boolean;
  usedLabel?: string;
  compact?: boolean;
  showSummary?: boolean;
  actionLabel?: string;
  onSelect?: () => void;
  onInspect?: (id: AthleteId) => void;
}

export const AthleteCard: React.FC<AthleteCardProps> = ({
  athleteId,
  selected = false,
  disabled = false,
  usedLabel,
  compact = false,
  showSummary = false,
  actionLabel,
  onSelect,
  onInspect,
}) => {
  const def = ATHLETE_MAP[athleteId];

  return (
    <div
      className={[
        'ma-card',
        selected ? 'ma-card--selected' : '',
        disabled ? 'ma-card--disabled' : '',
        compact ? 'ma-card--compact' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={() => {
        if (!disabled && onSelect) onSelect();
        else if (onInspect) onInspect(athleteId);
      }}
    >
      <div className="ma-card__art-wrap">
        <span className="ma-card__index">{def.index}</span>
        {selected && (
          <span className="ma-card__check">
            <Check size={15} strokeWidth={3} /> 已選
          </span>
        )}
        {usedLabel && <span className="ma-card__used-badge">{usedLabel}</span>}
        <AthleteArt id={athleteId} className="ma-card__art" fit="cover" />
        {onInspect && (
          <button
            type="button"
            className="ma-card__info-btn"
            title="查看選手技能詳情"
            onClick={(e) => {
              e.stopPropagation();
              onInspect(athleteId);
            }}
          >
            <Info size={15} />
          </button>
        )}
      </div>

      <div className="ma-card__body">
        <div className="ma-card__title-row">
          <div>
            <div className="ma-card__name-zh">{def.nameZh}</div>
            <div className="ma-card__name-en">{def.nameEn}</div>
          </div>
          <span className={`ma-tag ${def.isOptional ? 'ma-tag--opt' : 'ma-tag--auto'}`}>
            {def.isOptional ? '可選' : '強制'}
          </span>
        </div>

        {showSummary && <p className="ma-card__summary">{def.summary}</p>}

        {actionLabel && !disabled && <div className="ma-card__action-pill">{actionLabel}</div>}
      </div>
    </div>
  );
};

interface AthleteDetailModalProps {
  athleteId: AthleteId | null;
  onClose: () => void;
}

export const AthleteDetailModal: React.FC<AthleteDetailModalProps> = ({ athleteId, onClose }) => {
  if (!athleteId) return null;
  const def = ATHLETE_MAP[athleteId];

  return (
    <div className="ma-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="ma-profile-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ma-modal-close" onClick={onClose} aria-label="關閉">
          <X size={18} />
        </button>

        <div className="ma-profile-modal__art-col">
          <div className="ma-profile-modal__art-frame">
            <AthleteArt id={athleteId} className="ma-profile-modal__svg" fit="contain" />
          </div>
        </div>

        <div className="ma-profile-modal__info-col">
          <div className="ma-profile-modal__kicker">
            <span className="ma-kicker-dot" /> 運動員檔案 · NO. {def.index} / 36
          </div>
          <h2 className="ma-profile-modal__name">{def.nameZh}</h2>
          <div className="ma-profile-modal__en-row">
            <span className="ma-profile-modal__en">{def.nameEn}</span>
            <span className="ma-tag ma-tag--outline">{def.tag}</span>
            <span className={`ma-tag ${def.isOptional ? 'ma-tag--opt' : 'ma-tag--auto'}`}>
              {def.isOptional ? '可選發動 (CAN)' : '強制觸發'}
            </span>
          </div>

          <div className="ma-profile-modal__section">
            <div className="ma-profile-modal__label">獨門絕招 · ABILITY</div>
            <p className="ma-profile-modal__ability">{def.summary}</p>
          </div>

          <div className="ma-profile-modal__callout">
            <div className="ma-profile-modal__callout-title">📌 規則細節提示</div>
            <p>{def.ruleNote}</p>
            <div className="ma-profile-modal__example">💡 實戰舉例：{def.example}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CompendiumModalProps {
  open: boolean;
  onClose: () => void;
}

export const CompendiumModal: React.FC<CompendiumModalProps> = ({ open, onClose }) => {
  const [inspectId, setInspectId] = useState<AthleteId | null>(null);

  if (!open) return null;

  return (
    <div className="ma-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="ma-compendium-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ma-modal-close" onClick={onClose} aria-label="關閉">
          <X size={18} />
        </button>

        <div className="ma-compendium-hero">
          <div>
            <div className="ma-eyebrow">✦ CMYK 基礎盒 · 全部 36 位運動員</div>
            <h2 className="ma-hero-title">
              運動員<span className="ma-text-red">圖鑑</span> <span className="ma-spark">✳</span>
            </h2>
            <p className="ma-hero-sub">點開一張卡片，看看 TA 的獨門絕招與連鎖互動細節。</p>
          </div>

          <div className="ma-stamp-badge">
            <span className="ma-stamp-badge__top">THE FULL LINEUP</span>
            <span className="ma-stamp-badge__num">36</span>
            <span className="ma-stamp-badge__bot">ALL STARS · ALL CHAOS</span>
          </div>
        </div>

        <div className="ma-section-bar">
          <span>全部運動員</span>
          <span className="ma-font-display">01 – 36</span>
        </div>

        <div className="ma-compendium-grid">
          {ATHLETES.map((a) => (
            <AthleteCard
              key={a.id}
              athleteId={a.id}
              showSummary
              onSelect={() => setInspectId(a.id)}
              onInspect={(id) => setInspectId(id)}
            />
          ))}
        </div>

        <AthleteDetailModal athleteId={inspectId} onClose={() => setInspectId(null)} />
      </div>
    </div>
  );
};
