import {
  getDiamondPoints,
  getOctagonPoints,
  getPiecePalette,
  getStarPoints,
} from '../game/themes';
import { PiecePaletteId, PieceShapeId, Player } from '../game/types';

interface PieceTokenIconProps {
  player: Player;
  size?: number;
  paletteId?: PiecePaletteId;
  shapeId?: PieceShapeId;
  className?: string;
}

export function PieceTokenIcon({
  player,
  size = 24,
  paletteId = 'classic',
  shapeId = 'lathe',
  className = '',
}: PieceTokenIconProps) {
  const palette = getPiecePalette(paletteId);
  const c = palette[player];
  const r = 12;

  const renderShape = (fill: string, stroke: string | undefined, cyOffset: number, scale = 1, sw = 1.2) => {
    const rad = r * scale;
    if (shapeId === 'octagon') {
      return (
        <polygon
          points={getOctagonPoints(rad)}
          transform={`translate(16, ${14.5 + cyOffset})`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    if (shapeId === 'diamond') {
      return (
        <polygon
          points={getDiamondPoints(rad * 1.06)}
          transform={`translate(16, ${14.5 + cyOffset})`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    if (shapeId === 'star') {
      return (
        <polygon
          points={getStarPoints(rad * 1.08, rad * 0.78)}
          transform={`translate(16, ${14.5 + cyOffset})`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    return (
      <circle
        cx="16"
        cy={14.5 + cyOffset}
        r={rad}
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
      />
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {renderShape('rgba(0,0,0,0.34)', undefined, 3, 1.0)}
      {renderShape(c.rimBottom, undefined, 1.3, 1.0)}
      {renderShape(c.faceMid, undefined, 0, 0.9)}
      {renderShape('none', c.ringOuter, 0, 0.64, 1.2)}
      {renderShape('none', c.ringInner, 0, 0.34, 1.0)}
      <path
        d="M9.5 10.6A8.5 8.5 0 0 1 18.8 7"
        stroke={c.specular}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
