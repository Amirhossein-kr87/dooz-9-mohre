import { useEffect, useMemo, useRef, useState } from 'react';
import { getEdges, getNodeSVGCoords, NODES } from '../game/board';
import { getAllActiveMills } from '../game/gameEngine';
import {
  getBoardTheme,
  getDiamondPoints,
  getOctagonPoints,
  getPiecePalette,
  getStarPoints,
  PieceSkinColors,
} from '../game/themes';
import {
  BOARD_SIZE,
  BoardThemeId,
  GameState,
  MoveAction,
  PiecePaletteId,
  PieceShapeId,
  Player,
} from '../game/types';
import { getPlayerColorName } from '../utils/fa';

interface BoardSVGProps {
  state: GameState;
  boardTheme: BoardThemeId;
  piecePalette: PiecePaletteId;
  pieceShape: PieceShapeId;
  showCoordinates: boolean;
  selectedNode: number | null;
  legalTargets: number[];
  capturableNodes: number[];
  hintMove?: MoveAction | null;
  interactive: boolean;
  isAITurn: boolean;
  onNodeClick: (nodeId: number) => void;
}

const BOARD_VIEWBOX = 600;
const BOARD_PADDING = 72;
const PIECE_RADIUS = 23;

interface GhostRemoval {
  id: string;
  player: Player;
  x: number;
  y: number;
}

interface SparkParticle {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  r: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const RANKS = ['7', '6', '5', '4', '3', '2', '1'];

function renderPieceGeometry(
  shape: PieceShapeId,
  radius: number,
  props: React.SVGProps<SVGCircleElement | SVGPolygonElement>
) {
  if (shape === 'octagon') {
    return (
      <polygon
        points={getOctagonPoints(radius * 1.04)}
        strokeLinejoin="round"
        {...(props as React.SVGProps<SVGPolygonElement>)}
      />
    );
  }
  if (shape === 'diamond') {
    return (
      <polygon
        points={getDiamondPoints(radius * 1.1)}
        strokeLinejoin="round"
        {...(props as React.SVGProps<SVGPolygonElement>)}
      />
    );
  }
  if (shape === 'star') {
    return (
      <polygon
        points={getStarPoints(radius * 1.12, radius * 0.8)}
        strokeLinejoin="round"
        {...(props as React.SVGProps<SVGPolygonElement>)}
      />
    );
  }
  return <circle r={radius} {...(props as React.SVGProps<SVGCircleElement>)} />;
}

export function BoardSVG({
  state,
  boardTheme,
  piecePalette,
  pieceShape,
  showCoordinates,
  selectedNode,
  legalTargets,
  capturableNodes,
  hintMove = null,
  interactive,
  isAITurn,
  onNodeClick,
}: BoardSVGProps) {
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [ghostRemovals, setGhostRemovals] = useState<GhostRemoval[]>([]);
  const [particles, setParticles] = useState<SparkParticle[]>([]);
  const [shakeKey, setShakeKey] = useState(0);

  const prevBoardRef = useRef<{
    board: (Player | null)[];
    pieceIds: (string | null)[];
    historyLen: number;
    captureMode: boolean;
  }>({
    board: state.board,
    pieceIds: state.pieceIds,
    historyLen: state.moveHistory.length,
    captureMode: state.captureMode,
  });

  const theme = getBoardTheme(boardTheme);
  const paletteDef = getPiecePalette(piecePalette);
  const isLightBoard = boardTheme === 'oak';

  const coords = useMemo(
    () =>
      Array.from({ length: BOARD_SIZE }, (_, i) =>
        getNodeSVGCoords(i, BOARD_VIEWBOX, BOARD_PADDING)
      ),
    []
  );

  const edges = useMemo(() => getEdges(state.boardVariant), [state.boardVariant]);

  const activeMills = useMemo(
    () => getAllActiveMills(state.board, state.boardVariant),
    [state.board, state.boardVariant]
  );

  const legalTargetSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const capturableSet = useMemo(() => new Set(capturableNodes), [capturableNodes]);

  // Spawn capture ghost fade-out, golden sparks, and micro-shake on forward moves
  useEffect(() => {
    const prev = prevBoardRef.current;
    const isForwardMove = state.moveHistory.length > prev.historyLen;
    const removed: GhostRemoval[] = [];
    const newSparks: SparkParticle[] = [];
    const nowId = Date.now();

    const currentIdSet = new Set(state.pieceIds.filter((id): id is string => id !== null));

    if (isForwardMove && state.lastMove?.type === 'CAPTURE') {
      for (let i = 0; i < BOARD_SIZE; i++) {
        const prevId = prev.pieceIds[i];
        const prevPlayer = prev.board[i];
        if (prevId && prevPlayer && !currentIdSet.has(prevId)) {
          const cx = coords[i].x;
          const cy = coords[i].y;
          removed.push({ id: `${prevId}_${nowId}_${i}`, player: prevPlayer, x: cx, y: cy });
          for (let k = 0; k < 10; k++) {
            const angle = (k / 10) * Math.PI * 2 + Math.random() * 0.2;
            const dist = 28 + Math.random() * 24;
            newSparks.push({
              id: `cap_${nowId}_${i}_${k}`,
              x: cx,
              y: cy,
              dx: Math.cos(angle) * dist,
              dy: Math.sin(angle) * dist,
              color: k % 2 === 0 ? '#E05245' : theme.millGlow,
              r: 2.6 + Math.random() * 2,
            });
          }
        }
      }
      setShakeKey((k) => k + 1);
    }

    if (isForwardMove && state.lastFormedMills.length > 0 && state.captureMode) {
      for (const mill of state.lastFormedMills) {
        for (const nId of mill) {
          const cx = coords[nId].x;
          const cy = coords[nId].y;
          for (let k = 0; k < 6; k++) {
            const angle = (k / 6) * Math.PI * 2 + Math.random() * 0.4;
            const dist = 24 + Math.random() * 26;
            newSparks.push({
              id: `mill_${nowId}_${nId}_${k}`,
              x: cx,
              y: cy,
              dx: Math.cos(angle) * dist,
              dy: Math.sin(angle) * dist,
              color: k % 2 === 0 ? theme.millGlow : '#FFFFFF',
              r: 2.4 + Math.random() * 2.2,
            });
          }
        }
      }
      setShakeKey((k) => k + 1);
    }

    prevBoardRef.current = {
      board: state.board,
      pieceIds: state.pieceIds,
      historyLen: state.moveHistory.length,
      captureMode: state.captureMode,
    };

    const timers: number[] = [];
    if (removed.length > 0) {
      setGhostRemovals((curr) => [...curr, ...removed]);
      timers.push(
        window.setTimeout(() => {
          const ids = new Set(removed.map((r) => r.id));
          setGhostRemovals((curr) => curr.filter((g) => !ids.has(g.id)));
        }, 300)
      );
    }
    if (newSparks.length > 0) {
      setParticles((curr) => [...curr, ...newSparks].slice(-64));
      timers.push(
        window.setTimeout(() => {
          const ids = new Set(newSparks.map((s) => s.id));
          setParticles((curr) => curr.filter((s) => !ids.has(s.id)));
        }, 560)
      );
    }
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [
    state.board,
    state.pieceIds,
    state.lastMove,
    state.lastFormedMills,
    state.captureMode,
    state.moveHistory.length,
    coords,
    theme.millGlow,
  ]);

  const activePieces = useMemo(() => {
    const list: { id: string; nodeId: number; player: Player; x: number; y: number }[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      const player = state.board[i];
      const id = state.pieceIds[i];
      if (player && id) {
        list.push({ id, nodeId: i, player, x: coords[i].x, y: coords[i].y });
      }
    }
    list.sort((a, b) => a.id.localeCompare(b.id));
    return list;
  }, [state.board, state.pieceIds, coords]);

  const isPlacingPhase =
    interactive &&
    !isAITurn &&
    !state.captureMode &&
    state.winner === null &&
    state.unplaced[state.currentPlayer] > 0;

  const lastTrail =
    state.lastActionMove &&
    state.lastActionMove.type === 'MOVE' &&
    state.lastActionMove.from !== null
      ? {
          from: coords[state.lastActionMove.from],
          to: coords[state.lastActionMove.to],
        }
      : null;

  const step = (BOARD_VIEWBOX - BOARD_PADDING * 2) / 6;
  const uid = `${boardTheme}_${piecePalette}`;

  function getNodeAriaLabel(nodeId: number): string {
    const info = NODES[nodeId];
    const occ = state.board[nodeId];
    const occLabel =
      occ === 'W'
        ? `مهره ${getPlayerColorName('W', piecePalette)}`
        : occ === 'B'
          ? `مهره ${getPlayerColorName('B', piecePalette)}`
          : 'خالی';
    if (capturableSet.has(nodeId)) {
      return `خانه ${info.label}، ${occLabel}، قابل حذف`;
    }
    if (legalTargetSet.has(nodeId)) {
      return `خانه ${info.label}، ${occLabel}، مقصد مجاز`;
    }
    if (selectedNode === nodeId) {
      return `خانه ${info.label}، ${occLabel}، انتخاب‌شده`;
    }
    return `خانه ${info.label}، ${occLabel}`;
  }

  function isNodeClickable(nodeId: number): boolean {
    if (!interactive || isAITurn || state.winner !== null) return false;
    if (state.captureMode) return capturableSet.has(nodeId);
    if (state.unplaced[state.currentPlayer] > 0) {
      return state.board[nodeId] === null;
    }
    return (
      state.board[nodeId] === state.currentPlayer || legalTargetSet.has(nodeId)
    );
  }

  const renderGradientDefs = (player: Player, colors: PieceSkinColors) => (
    <>
      <radialGradient id={`face-${player}-${uid}`} cx="36%" cy="30%" r="70%">
        <stop offset="0%" stopColor={colors.faceLight} />
        <stop offset="62%" stopColor={colors.faceMid} />
        <stop offset="100%" stopColor={colors.faceDark} />
      </radialGradient>
      <linearGradient id={`rim-${player}-${uid}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={colors.rimTop} />
        <stop offset="100%" stopColor={colors.rimBottom} />
      </linearGradient>
    </>
  );

  return (
    <div
      key={shakeKey > 0 ? `board-s-${shakeKey}` : 'board-base'}
      className={`relative w-full aspect-square select-none ${
        shakeKey > 0 ? 'animate-board-shake' : ''
      }`}
      data-testid="morris-board"
      dir="ltr"
    >
      <svg
        viewBox={`0 0 ${BOARD_VIEWBOX} ${BOARD_VIEWBOX}`}
        className="w-full h-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.38)] dark:drop-shadow-[0_24px_44px_rgba(0,0,0,0.62)]"
        role="group"
        aria-label="صفحه بازی سه به سه قطار"
      >
        <defs>
          <linearGradient id={`boardSurface-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.boardTop} />
            <stop offset="100%" stopColor={theme.boardBottom} />
          </linearGradient>

          <linearGradient id={`frameGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.frameRim} />
            <stop offset="100%" stopColor={theme.frameOuter} />
          </linearGradient>

          {theme.acoustic === 'wood' && (
            <pattern id={`tex-${uid}`} width="120" height="120" patternUnits="userSpaceOnUse">
              <path
                d="M0 12 Q30 8 60 13 T120 11 M0 31 Q35 36 70 29 T120 33 M0 52 Q25 47 65 54 T120 50 M0 74 Q40 79 80 72 T120 75 M0 96 Q30 92 75 98 T120 94 M0 112 Q28 117 64 111 T120 114"
                stroke={theme.grainColor}
                strokeWidth="1.6"
                fill="none"
              />
            </pattern>
          )}

          {theme.acoustic === 'tile' && (
            <pattern id={`tex-${uid}`} width="60" height="60" patternUnits="userSpaceOnUse">
              <path
                d="M30 0 L60 30 L30 60 L0 30 Z M30 10 L50 30 L30 50 L10 30 Z"
                stroke={theme.grainColor}
                strokeWidth="1.15"
                fill="none"
              />
              <circle cx="30" cy="30" r="2.2" fill={theme.grainColor} />
            </pattern>
          )}

          {theme.acoustic === 'felt' && (
            <pattern id={`tex-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="0.8" fill={theme.grainColor} />
              <circle cx="16" cy="10" r="0.8" fill={theme.grainColor} />
              <circle cx="10" cy="20" r="0.8" fill={theme.grainColor} />
            </pattern>
          )}

          {renderGradientDefs('W', paletteDef.W)}
          {renderGradientDefs('B', paletteDef.B)}

          <filter id="pieceShadow" x="-35%" y="-35%" width="170%" height="180%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="3.5"
              floodColor="#000000"
              floodOpacity={isLightBoard ? '0.32' : '0.58'}
            />
          </filter>

          <filter id="pieceLiftedShadow" x="-45%" y="-45%" width="190%" height="200%">
            <feDropShadow
              dx="0"
              dy="9"
              stdDeviation="6"
              floodColor="#000000"
              floodOpacity="0.52"
            />
          </filter>

          <filter id="millGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer bevel frame */}
        <rect
          x="8"
          y="8"
          width={BOARD_VIEWBOX - 16}
          height={BOARD_VIEWBOX - 16}
          rx="28"
          fill={`url(#frameGrad-${uid})`}
        />
        <rect
          x="9"
          y="9"
          width={BOARD_VIEWBOX - 18}
          height={BOARD_VIEWBOX - 18}
          rx="27"
          fill="none"
          stroke={theme.frameHighlight}
          strokeWidth="1.6"
        />

        {/* Inner playing field */}
        <rect
          x="22"
          y="22"
          width={BOARD_VIEWBOX - 44}
          height={BOARD_VIEWBOX - 44}
          rx="20"
          fill={`url(#boardSurface-${uid})`}
        />
        <rect
          x="22"
          y="22"
          width={BOARD_VIEWBOX - 44}
          height={BOARD_VIEWBOX - 44}
          rx="20"
          fill={`url(#tex-${uid})`}
        />

        {/* Fine marquetry / brass inlay border */}
        <rect
          x="36"
          y="36"
          width={BOARD_VIEWBOX - 72}
          height={BOARD_VIEWBOX - 72}
          rx="12"
          fill="none"
          stroke={theme.inlayBorder}
          strokeWidth={theme.id === 'turquoise' ? '1.8' : '1.25'}
          strokeOpacity={theme.id === 'turquoise' ? '0.62' : '0.45'}
        />

        {/* Subtle Persian corner rosette accents on turquoise & marble boards */}
        {(theme.id === 'turquoise' || theme.id === 'marble') && (
          <g aria-hidden="true" opacity="0.34" stroke={theme.inlayBorder} strokeWidth="1.2" fill="none">
            <circle cx={BOARD_VIEWBOX / 2} cy={BOARD_VIEWBOX / 2} r="28" />
            <polygon
              points={getStarPoints(22, 13)}
              transform={`translate(${BOARD_VIEWBOX / 2},${BOARD_VIEWBOX / 2})`}
            />
          </g>
        )}

        {/* Coordinates */}
        {showCoordinates && (
          <g
            aria-hidden="true"
            style={{ fontFamily: 'var(--font-mono)' }}
            fontSize="12"
            fontWeight="500"
            fill={theme.coordFill}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {FILES.map((file, idx) => (
              <text
                key={`file-${file}`}
                x={BOARD_PADDING + idx * step}
                y={BOARD_VIEWBOX - 31}
              >
                {file}
              </text>
            ))}
            {RANKS.map((rank, idx) => (
              <text key={`rank-${rank}`} x={31} y={BOARD_PADDING + idx * step}>
                {rank}
              </text>
            ))}
          </g>
        )}

        {/* Recessed carved lines */}
        <g strokeLinecap="round" aria-hidden="true">
          {edges.map(([a, b]) => (
            <line
              key={`hl-${a}-${b}`}
              x1={coords[a].x}
              y1={coords[a].y + 1.5}
              x2={coords[b].x}
              y2={coords[b].y + 1.5}
              stroke={theme.grooveLight}
              strokeWidth="6.5"
              strokeOpacity="0.36"
            />
          ))}
          {edges.map(([a, b]) => (
            <line
              key={`edge-${a}-${b}`}
              x1={coords[a].x}
              y1={coords[a].y}
              x2={coords[b].x}
              y2={coords[b].y}
              stroke={theme.lineStroke}
              strokeWidth="5.2"
            />
          ))}
        </g>

        {/* Active steady mill glow */}
        <g aria-hidden="true" strokeLinecap="round">
          {activeMills.map((m) => {
            const p0 = coords[m.nodes[0]];
            const p2 = coords[m.nodes[2]];
            return (
              <line
                key={`active-mill-${m.nodes.join('-')}`}
                x1={p0.x}
                y1={p0.y}
                x2={p2.x}
                y2={p2.y}
                stroke={theme.millStroke}
                strokeWidth="7.5"
                strokeOpacity="0.52"
              />
            );
          })}
        </g>

        {/* Newly formed mill dramatic pulse */}
        {state.lastFormedMills.length > 0 && (
          <g aria-hidden="true" strokeLinecap="round" filter="url(#millGlow)">
            {state.lastFormedMills.map((mill) => {
              const p0 = coords[mill[0]];
              const p2 = coords[mill[2]];
              return (
                <line
                  key={`new-mill-${mill.join('-')}`}
                  x1={p0.x}
                  y1={p0.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={theme.millGlow}
                  strokeWidth="12"
                  className="animate-mill-pulse"
                />
              );
            })}
          </g>
        )}

        {/* Last move trail */}
        {lastTrail && (
          <g aria-hidden="true">
            <line
              x1={lastTrail.from.x}
              y1={lastTrail.from.y}
              x2={lastTrail.to.x}
              y2={lastTrail.to.y}
              stroke={isLightBoard ? '#3C6E91' : '#8AB0CC'}
              strokeWidth="3"
              strokeDasharray="6 6"
              strokeOpacity="0.72"
            />
            <circle
              cx={lastTrail.from.x}
              cy={lastTrail.from.y}
              r="11"
              fill={isLightBoard ? 'rgba(60,110,145,0.16)' : 'rgba(138,176,204,0.18)'}
              stroke={isLightBoard ? '#3C6E91' : '#8AB0CC'}
              strokeWidth="2"
              strokeDasharray="3 3"
              strokeOpacity="0.82"
            />
          </g>
        )}

        {/* Hint guide overlay */}
        {hintMove && (
          <g aria-hidden="true" pointerEvents="none">
            {hintMove.from !== null && (
              <>
                <line
                  x1={coords[hintMove.from].x}
                  y1={coords[hintMove.from].y}
                  x2={coords[hintMove.to].x}
                  y2={coords[hintMove.to].y}
                  stroke={theme.millGlow}
                  strokeWidth="4.5"
                  strokeDasharray="7 5"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <circle
                  cx={coords[hintMove.from].x}
                  cy={coords[hintMove.from].y}
                  r={PIECE_RADIUS + 8}
                  fill="none"
                  stroke={theme.millGlow}
                  strokeWidth="3"
                  strokeDasharray="5 4"
                  className="animate-capture-ring"
                />
              </>
            )}
            <circle
              cx={coords[hintMove.to].x}
              cy={coords[hintMove.to].y}
              r={hintMove.type === 'CAPTURE' ? PIECE_RADIUS + 10 : 19}
              fill="rgba(244, 185, 75, 0.25)"
              stroke={theme.millGlow}
              strokeWidth="3.5"
              className="animate-valid-breathe"
            />
          </g>
        )}

        {/* Recessed intersection sockets */}
        <g aria-hidden="true">
          {NODES.map((node) => {
            const { x, y } = coords[node.id];
            const isValid = legalTargetSet.has(node.id);
            const isHovered = hoveredNode === node.id;
            return (
              <g key={`socket-${node.id}`}>
                <circle cx={x} cy={y} r="9.8" fill={theme.grooveShadow} opacity="0.54" />
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill={theme.nodeFill}
                  stroke={theme.nodeRim}
                  strokeWidth="1.6"
                />
                {isValid && (
                  <g className="animate-valid-breathe">
                    <circle
                      cx={x}
                      cy={y}
                      r="16.5"
                      fill="rgba(95, 196, 138, 0.24)"
                      stroke={isLightBoard ? '#247348' : '#72D99B'}
                      strokeWidth="2.5"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 8.5 : 6}
                      fill={isLightBoard ? '#247348' : '#72D99B'}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Subtle last-placed highlight ring */}
        {state.lastActionMove?.type === 'PLACE' && (
          <circle
            cx={coords[state.lastActionMove.to].x}
            cy={coords[state.lastActionMove.to].y}
            r={PIECE_RADIUS + 6.5}
            fill="none"
            stroke={isLightBoard ? '#3C6E91' : '#8AB0CC'}
            strokeWidth="2"
            strokeOpacity="0.68"
            aria-hidden="true"
          />
        )}

        {/* Hover ghost preview during Placing phase */}
        {isPlacingPhase &&
          hoveredNode !== null &&
          state.board[hoveredNode] === null && (
            <g
              transform={`translate(${coords[hoveredNode].x}, ${coords[hoveredNode].y})`}
              opacity="0.48"
              pointerEvents="none"
              aria-hidden="true"
            >
              {renderPieceGeometry(pieceShape, PIECE_RADIUS - 1, {
                fill: `url(#face-${state.currentPlayer}-${uid})`,
                stroke: paletteDef[state.currentPlayer].rimTop,
                strokeWidth: 2,
              })}
            </g>
          )}

        {/* Animated active pieces */}
        <g aria-hidden="true">
          {activePieces.map((piece) => {
            const c = paletteDef[piece.player];
            const isSelected = selectedNode === piece.nodeId;
            const isCapturable = capturableSet.has(piece.nodeId);
            const isLastDest = state.lastActionMove?.to === piece.nodeId;
            const offsetY = isSelected ? -6 : 0;

            return (
              <g
                key={piece.id}
                className="piece-slide-group"
                style={{
                  transform: `translate(${piece.x}px, ${piece.y + offsetY}px)`,
                }}
              >
                <g
                  className="animate-piece-place"
                  filter={isSelected ? 'url(#pieceLiftedShadow)' : 'url(#pieceShadow)'}
                >
                  {isSelected && (
                    <circle
                      r={PIECE_RADIUS + 8}
                      fill="rgba(244, 185, 75, 0.22)"
                      stroke={theme.millGlow}
                      strokeWidth="3"
                    />
                  )}

                  {isCapturable && (
                    <circle
                      r={PIECE_RADIUS + 8}
                      fill="rgba(214, 75, 62, 0.16)"
                      stroke="#E05245"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                      className="animate-capture-ring"
                    />
                  )}

                  {/* Bevel base */}
                  <g transform="translate(0, 2.4)">
                    {renderPieceGeometry(pieceShape, PIECE_RADIUS, {
                      fill: `url(#rim-${piece.player}-${uid})`,
                    })}
                  </g>

                  {/* Face */}
                  {renderPieceGeometry(pieceShape, PIECE_RADIUS - 2.2, {
                    fill: `url(#face-${piece.player}-${uid})`,
                  })}

                  {/* Inner decorative groove rings / facets */}
                  {renderPieceGeometry(pieceShape, PIECE_RADIUS - 7, {
                    fill: 'none',
                    stroke: c.ringOuter,
                    strokeWidth: 1.4,
                  })}
                  {renderPieceGeometry(pieceShape, PIECE_RADIUS - 13, {
                    fill: 'none',
                    stroke: c.ringInner,
                    strokeWidth: 1.1,
                  })}

                  {/* Specular rim highlight */}
                  <path
                    d={`M ${-PIECE_RADIUS + 9} ${-PIECE_RADIUS + 14} A ${PIECE_RADIUS - 6} ${PIECE_RADIUS - 6} 0 0 1 ${PIECE_RADIUS - 14} ${-PIECE_RADIUS + 9}`}
                    stroke={c.specular}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />

                  {/* Subtle center dimple on last moved piece */}
                  {isLastDest && !isCapturable && (
                    <circle r="3.2" fill={c.centerDot} opacity="0.82" />
                  )}
                </g>
              </g>
            );
          })}
        </g>

        {/* Capture shrink/fade ghosts */}
        <g aria-hidden="true" pointerEvents="none">
          {ghostRemovals.map((g) => (
            <g key={g.id} style={{ transform: `translate(${g.x}px, ${g.y}px)` }}>
              <g className="animate-piece-capture">
                {renderPieceGeometry(pieceShape, PIECE_RADIUS - 1, {
                  fill: `url(#face-${g.player}-${uid})`,
                  stroke: '#E05245',
                  strokeWidth: 3,
                })}
              </g>
            </g>
          ))}
        </g>

        {/* Lightweight spark particles on Mill / Capture */}
        <g aria-hidden="true" pointerEvents="none">
          {particles.map((pt) => (
            <circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              r={pt.r}
              fill={pt.color}
              className="animate-spark-burst"
              style={
                {
                  '--spark-dx': `${pt.dx.toFixed(1)}px`,
                  '--spark-dy': `${pt.dy.toFixed(1)}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </g>

        {/* Interactive accessible hit targets (generous 32px SVG radius for thumbs!) */}
        <g>
          {NODES.map((node) => {
            const { x, y } = coords[node.id];
            const clickable = isNodeClickable(node.id);
            return (
              <circle
                key={`hit-${node.id}`}
                cx={x}
                cy={y}
                r="32"
                fill="transparent"
                role="button"
                tabIndex={clickable ? 0 : -1}
                aria-label={getNodeAriaLabel(node.id)}
                aria-disabled={!clickable}
                data-node={node.id}
                data-label={node.label}
                style={{ outline: 'none' }}
                className={
                  clickable
                    ? 'cursor-pointer focus:outline-none focus-visible:outline-none focus-visible:stroke-[#F4B94B] focus-visible:stroke-[3]'
                    : 'cursor-default focus:outline-none'
                }
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => clickable && setHoveredNode(node.id)}
                onMouseLeave={() =>
                  setHoveredNode((curr) => (curr === node.id ? null : curr))
                }
                onClick={() => {
                  if (clickable) onNodeClick(node.id);
                }}
                onKeyDown={(e) => {
                  if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onNodeClick(node.id);
                  }
                }}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
}
