import { Player } from '../game/types';

interface PieceTokenIconProps {
  player: Player;
  size?: number;
  className?: string;
}

export function PieceTokenIcon({
  player,
  size = 24,
  className = '',
}: PieceTokenIconProps) {
  const isWhite = player === 'W';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="16" cy="17.5" r="12.5" fill="rgba(0,0,0,0.34)" />
      {isWhite ? (
        <>
          <circle cx="16" cy="15.5" r="12.5" fill="#C9BEA8" />
          <circle cx="16" cy="14.5" r="11.2" fill="#F8F3E8" />
          <circle
            cx="16"
            cy="14.5"
            r="8"
            stroke="#D6CCB8"
            strokeWidth="1.2"
            fill="none"
          />
          <circle
            cx="16"
            cy="14.5"
            r="4.2"
            stroke="#DFD6C3"
            strokeWidth="1"
            fill="none"
          />
          <path
            d="M8.8 10.5A9 9 0 0 1 19 6.6"
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <circle cx="16" cy="15.5" r="12.6" fill="#B5916D" />
          <circle cx="16" cy="14.5" r="11" fill="#2E2723" />
          <circle
            cx="16"
            cy="14.5"
            r="7.9"
            stroke="#7A624B"
            strokeWidth="1.25"
            fill="none"
          />
          <circle
            cx="16"
            cy="14.5"
            r="4.1"
            stroke="#5C4A39"
            strokeWidth="1"
            fill="none"
          />
          <path
            d="M8.8 10.5A9 9 0 0 1 19 6.6"
            stroke="rgba(244,218,186,0.52)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
