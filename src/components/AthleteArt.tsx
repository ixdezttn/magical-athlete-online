import React, { useState } from 'react';
import { AthleteId } from '../../shared/types.ts';
import { ATHLETE_MAP } from '../../shared/athletes.ts';

interface AthleteArtProps {
  id: AthleteId;
  className?: string;
  fit?: 'cover' | 'contain';
}

export const AthleteArt: React.FC<AthleteArtProps> = ({ id, className = '', fit = 'cover' }) => {
  const def = ATHLETE_MAP[id];
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`ma-art-fallback ${className}`}
        style={{
          width: '100%',
          height: '100%',
          background: '#ffe34c',
          color: '#242722',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 900,
          padding: 4,
          textAlign: 'center',
        }}
      >
        <span style={{ fontFamily: 'Barlow Condensed', fontSize: 18 }}>{def.index}</span>
        <span style={{ fontSize: 12 }}>{def.nameZh}</span>
      </div>
    );
  }

  return (
    <img
      src={def.image}
      alt={`${def.nameZh} (${def.nameEn})`}
      className={`ma-athlete-img ${className}`}
      style={{
        width: '100%',
        height: '100%',
        objectFit: fit,
        display: 'block',
        userSelect: 'none',
      }}
      draggable={false}
      onError={() => setImgError(true)}
    />
  );
};
