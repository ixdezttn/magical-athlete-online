import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="ma-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="ma-rules-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ma-modal-close" onClick={onClose} aria-label="關閉">
          <X size={18} />
        </button>

        <div className="ma-eyebrow">📖 10 秒看懂核心規則</div>
        <h2 className="ma-rules-title">
          胡鬧魔法運動員 · <span className="ma-text-red">快速指南</span>
        </h2>

        <div className="ma-rules-grid">
          <div className="ma-rule-card">
            <div className="ma-rule-card__num">01</div>
            <h3>蛇形輪抽組隊</h3>
            <p>
              開局進行 <strong>2 輪蛇形輪抽</strong>（1➔2➔...➔N➔N➔...➔1），每人選出 <strong>4 位選手</strong>（2 人對戰模式則每人選 8 位、每場派 2 位上場混戰）。
            </p>
          </div>

          <div className="ma-rule-card">
            <div className="ma-rule-card__num">02</div>
            <h3>4 場遞增獎盃賽</h3>
            <p>
              共比 <strong>4 場</strong>（預設：溫和 ➔ 狂野 ➔ 溫和 ➔ 狂野賽道）。每名選手只能上場 <strong>1 次</strong>！越後面的場次金銀獎盃分數越高（🏆 3/4/5/6 分、🥈 1/2/3/4 分），記得留王牌！
            </p>
          </div>

          <div className="ma-rule-card">
            <div className="ma-rule-card__num">03</div>
            <h3>第 2 人衝線即結束</h3>
            <p>
              輪到你時擲一顆骰子前進（稱為<strong>主移動</strong>）。當<strong>第 2 位選手跨過終點（第 30 格）</strong>時該場立即結束！上一場最落後或最早被淘汰者，下一場優先先手。
            </p>
          </div>

          <div className="ma-rule-card">
            <div className="ma-rule-card__num">04</div>
            <h3>連鎖觸發優先順序</h3>
            <p>
              系統會自動按官方規則結算連鎖：<br />
              <strong>① 賽道特殊格 ➔ ② 當前行動玩家 ➔ ③ 其他玩家（順時針）</strong>。
            </p>
          </div>
        </div>

        <div className="ma-rules-terms">
          <h4>🔑 關鍵術語與狂野賽道特殊格</h4>
          <ul>
            <li><strong>主移動 vs 移動 vs 瞬移</strong>：只有自己回合「擲骰前進」才叫<strong>主移動</strong>（吃教練 +1、野兔 +2、黏液怪 -1）；技能或箭頭推拉叫<strong>一般移動</strong>；交換或傳送（人字拖、催眠師）叫<strong>瞬移</strong>，不會踩香蕉！</li>
            <li><strong>摔倒（💫）</strong>：角色倒扣，下次輪到該角色時<strong>跳過主移動</strong>並爬起來。</li>
            <li><strong>狂野賽道（Wild Wilds）</strong>：包含 <code>➡ 箭頭格</code>（額外前進或後退）、<code>❌ 絆倒格</code>（停上立即摔倒）、<code>⭐ 星格</code>（停上拿 1 分銅星幣）。</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
