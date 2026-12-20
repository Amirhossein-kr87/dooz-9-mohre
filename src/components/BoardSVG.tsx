import { useEffect, useMemo, useRef, useState } from 'react';
import { getEdges, getNodeSVGCoords, NODES } from '../game/board';
import { getAllActiveMills } from '../game/gameEngine';
import { BOARD_SIZE, GameState, Player, ThemeMode } from '../game/types';

interface BoardSVGProps {
  state: GameState;
  theme: ThemeMode;
  showCoordinates: boolean;
  selectedNode: number | null;
  legalTargets: number[];
  capturableNodes: number[];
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

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const RANKS = ['7', '6', '5', '4', '3', '2', '1'];

export function BoardSVG({
  state,
  theme,
  showCoordinates,
  selectedNode,
  legalTargets,
  capturableNodes,
  interactive,
  isAITurn,
  onNodeClick,
}: BoardSVGProps) {
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [ghostRemovals, setGhostRemovals] = useState<GhostRemoval[]>([]);
  const prevBoardRef = useRef<{
    board: (Player | null)[];
    pieceIds: (string | null)[];
    historyLen: number;
  }>({ board: state.board, pieceIds: state.pieceIds, historyLen: state.moveHistory.length });

  const isDark = theme === 'dark';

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

  // Spawn brief capture fade-out ghosts only on forward capture moves (never on Undo/Reset)
  useEffect(() => {
    const prev = prevBoardRef.current;
    const isForwardMove = state.moveHistory.length > prev.historyLen;
    const removed: GhostRemoval[] = [];

    const currentIdSet = new Set(state.pieceIds.filter((id): id is string => id !== null));

    if (isForwardMove && state.lastMove?.type === 'CAPTURE') {
      for (let i = 0; i < BOARD_SIZE; i++) {
        const prevId = prev.pieceIds[i];
        const prevPlayer = prev.board[i];
        if (prevId && prevPlayer && !currentIdSet.has(prevId)) {
          removed.push({
            id: `${prevId}_${Date.now()}_${i}`,
            player: prevPlayer,
            x: coords[i].x,
            y: coords[i].y,
          });
        }
      }
    }

    prevBoardRef.current = {
      board: state.board,
      pieceIds: state.pieceIds,
      historyLen: state.moveHistory.length,
    };

    if (removed.length > 0) {
      setGhostRemovals((curr) => [...curr, ...removed]);
      const timer = setTimeout(() => {
        const ids = new Set(removed.map((r) => r.id));
        setGhostRemovals((curr) => curr.filter((g) => !ids.has(g.id)));
      }, 290);
      return () => clearTimeout(timer);
    }
  }, [state.board, state.pieceIds, state.lastMove, state.moveHistory.length, coords]);

  // Collect stable active pieces so SVG <g> transforms animate smoothly between coordinates
  const activePieces = useMemo(() => {
    const list: { id: string; nodeId: number; player: Player; x: number; y: number }[] = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      const player = state.board[i];
      const id = state.pieceIds[i];
      if (player && id) {
        list.push({
          id,
          nodeId: i,
          player,
          x: coords[i].x,
          y: coords[i].y,
        });
      }
    }
    // Sort by id so React keeps DOM nodes stable across slides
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

  // Color palette tuned for rich walnut (dark) vs honey oak (light)
  const palette = isDark
    ? {
        frameOuter: '#2A1D14',
        frameRim: '#3F2C1E',
        boardTop: '#5E412B',
        boardBottom: '#462E1D',
        inlayBorder: '#7A583B',
        grooveShadow: '#23160D',
        grooveLight: '#7E5D40',
        lineStroke: '#2E1E13',
        nodeFill: '#3C281A',
        nodeRim: '#8C6B4B',
        coordFill: 'rgba(236, 219, 196, 0.56)',
        grainColor: 'rgba(25, 14, 7, 0.16)',
      }
    : {
        frameOuter: '#8B6847',
        frameRim: '#A57E59',
        boardTop: '#E2C9A6',
        boardBottom: '#CEB086',
        inlayBorder: '#9A744E',
        grooveShadow: '#936F4B',
        grooveLight: '#F3E3CA',
        lineStroke: '#5E432B',
        nodeFill: '#B69269',
        nodeRim: '#6B4C31',
        coordFill: 'rgba(66, 46, 28, 0.65)',
        grainColor: 'rgba(110, 76, 44, 0.11)',
      };

  function getNodeAriaLabel(nodeId: number): string {
    const info = NODES[nodeId];
    const occ = state.board[nodeId];
    const occLabel =
      occ === 'W' ? 'مهره عاجی' : occ === 'B' ? 'مهره تیره' : 'خالی';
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

  return (
    <div
      className="relative w-full aspect-square select-none"
      data-testid="morris-board"
      dir="ltr"
    >
      <svg
        viewBox={`0 0 ${BOARD_VIEWBOX} ${BOARD_VIEWBOX}`}
        className="w-full h-full drop-shadow-[0_18px_36px_rgba(0,0,0,0.38)] dark:drop-shadow-[0_24px_44px_rgba(0,0,0,0.62)]"
        role="group"
        aria-label="صفحه بازی دوز ۹ مهره‌ای"
      >
        <defs>
          <linearGradient id="boardSurfaceGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.boardTop} />
            <stop offset="100%" stopColor={palette.boardBottom} />
          </linearGradient>

          <linearGradient id="frameGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.frameRim} />
            <stop offset="100%" stopColor={palette.frameOuter} />
          </linearGradient>

          <pattern
            id="woodGrain"
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 12 Q30 8 60 13 T120 11 M0 31 Q35 36 70 29 T120 33 M0 52 Q25 47 65 54 T120 50 M0 74 Q40 79 80 72 T120 75 M0 96 Q30 92 75 98 T120 94 M0 112 Q28 117 64 111 T120 114"
              stroke={palette.grainColor}
              strokeWidth="1.6"
              fill="none"
            />
          </pattern>

          {/* Ivory piece gradients */}
          <radialGradient id="ivoryFace" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#FFFDF8" />
            <stop offset="68%" stopColor="#F2EBD9" />
            <stop offset="100%" stopColor="#D7CCB5" />
          </radialGradient>
          <linearGradient id="ivoryRim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EDE4D2" />
            <stop offset="100%" stopColor="#B8AB92" />
          </linearGradient>

          {/* Obsidian piece gradients with warm bronze chamfer for clear contrast on walnut */}
          <radialGradient id="obsidianFace" cx="36%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#433D38" />
            <stop offset="55%" stopColor="#231F1D" />
            <stop offset="100%" stopColor="#14110F" />
          </radialGradient>
          <linearGradient id="obsidianRim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A68768" />
            <stop offset="100%" stopColor="#5D4937" />
          </linearGradient>

          {/* Soft drop shadow for board pieces */}
          <filter id="pieceShadow" x="-35%" y="-35%" width="170%" height="180%">
            <feDropShadow
              dx="0"
              dy="4"
              stdDeviation="3.5"
              floodColor="#000000"
              floodOpacity={isDark ? '0.58' : '0.34'}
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

        {/* Outer bevel wooden frame */}
        <rect
          x="8"
          y="8"
          width={BOARD_VIEWBOX - 16}
          height={BOARD_VIEWBOX - 16}
          rx="28"
          fill="url(#frameGrad)"
        />
        <rect
          x="9"
          y="9"
          width={BOARD_VIEWBOX - 18}
          height={BOARD_VIEWBOX - 18}
          rx="27"
          fill="none"
          stroke={isDark ? 'rgba(255,235,205,0.12)' : 'rgba(255,250,240,0.45)'}
          strokeWidth="1.5"
        />

        {/* Inner playing field */}
        <rect
          x="22"
          y="22"
          width={BOARD_VIEWBOX - 44}
          height={BOARD_VIEWBOX - 44}
          rx="20"
          fill="url(#boardSurfaceGrad)"
        />
        <rect
          x="22"
          y="22"
          width={BOARD_VIEWBOX - 44}
          height={BOARD_VIEWBOX - 44}
          rx="20"
          fill="url(#woodGrain)"
        />
        {/* Fine brass/wood marquetry inlay border */}
        <rect
          x="36"
          y="36"
          width={BOARD_VIEWBOX - 72}
          height={BOARD_VIEWBOX - 72}
          rx="12"
          fill="none"
          stroke={palette.inlayBorder}
          strokeWidth="1.25"
          strokeOpacity="0.45"
        />

        {/* Optional algebraic coordinates */}
        {showCoordinates && (
          <g
            aria-hidden="true"
            style={{ fontFamily: 'var(--font-mono)' }}
            fontSize="12"
            fontWeight="500"
            fill={palette.coordFill}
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
              <text
                key={`rank-${rank}`}
                x={31}
                y={BOARD_PADDING + idx * step}
              >
                {rank}
              </text>
            ))}
          </g>
        )}

        {/* Recessed carved lines for the graph edges */}
        <g strokeLinecap="round" aria-hidden="true">
          {/* Lower highlight lip */}
          {edges.map(([a, b]) => (
            <line
              key={`hl-${a}-${b}`}
              x1={coords[a].x}
              y1={coords[a].y + 1.5}
              x2={coords[b].x}
              y2={coords[b].y + 1.5}
              stroke={palette.grooveLight}
              strokeWidth="6.5"
              strokeOpacity="0.32"
            />
          ))}
          {/* Main carved dark groove */}
          {edges.map(([a, b]) => (
            <line
              key={`edge-${a}-${b}`}
              x1={coords[a].x}
              y1={coords[a].y}
              x2={coords[b].x}
              y2={coords[b].y}
              stroke={palette.lineStroke}
              strokeWidth="5.2"
            />
          ))}
        </g>

        {/* Subtle steady golden glow on existing active mills */}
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
                stroke="#D99A3B"
                strokeWidth="7"
                strokeOpacity="0.48"
              />
            );
          })}
        </g>

        {/* Dramatic pulse on newly formed mills during capture alert */}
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
                  stroke="#F4B94B"
                  strokeWidth="12"
                  className="animate-mill-pulse"
                />
              );
            })}
          </g>
        )}

        {/* Last move trail (origin ghost + dashed connector) */}
        {lastTrail && (
          <g aria-hidden="true">
            <line
              x1={lastTrail.from.x}
              y1={lastTrail.from.y}
              x2={lastTrail.to.x}
              y2={lastTrail.to.y}
              stroke={isDark ? '#8AB0CC' : '#3C6E91'}
              strokeWidth="3"
              strokeDasharray="6 6"
              strokeOpacity="0.72"
            />
            <circle
              cx={lastTrail.from.x}
              cy={lastTrail.from.y}
              r="11"
              fill={isDark ? 'rgba(138,176,204,0.18)' : 'rgba(60,110,145,0.16)'}
              stroke={isDark ? '#8AB0CC' : '#3C6E91'}
              strokeWidth="2"
              strokeDasharray="3 3"
              strokeOpacity="0.82"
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
                <circle
                  cx={x}
                  cy={y}
                  r="9.5"
                  fill={palette.grooveShadow}
                  opacity="0.52"
                />
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill={palette.nodeFill}
                  stroke={palette.nodeRim}
                  strokeWidth="1.6"
                />
                {isValid && (
                  <g className="animate-valid-breathe">
                    <circle
                      cx={x}
                      cy={y}
                      r="16"
                      fill="rgba(95, 166, 125, 0.24)"
                      stroke={isDark ? '#72C293' : '#2D7A4F'}
                      strokeWidth="2.4"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 8.5 : 6}
                      fill={isDark ? '#72C293' : '#2D7A4F'}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Subtle last-placed highlight ring (when last action was PLACE) */}
        {state.lastActionMove?.type === 'PLACE' && (
          <circle
            cx={coords[state.lastActionMove.to].x}
            cy={coords[state.lastActionMove.to].y}
            r={PIECE_RADIUS + 6}
            fill="none"
            stroke={isDark ? '#8AB0CC' : '#3C6E91'}
            strokeWidth="2"
            strokeOpacity="0.65"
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
              <circle
                r={PIECE_RADIUS - 1}
                fill={state.currentPlayer === 'W' ? 'url(#ivoryFace)' : 'url(#obsidianFace)'}
                stroke={state.currentPlayer === 'W' ? '#F8F3E8' : '#A68768'}
                strokeWidth="2"
              />
            </g>
          )}

        {/* Animated active pieces positioned via CSS transform so slides & flights animate smoothly */}
        <g aria-hidden="true">
          {activePieces.map((piece) => {
            const isWhite = piece.player === 'W';
            const isSelected = selectedNode === piece.nodeId;
            const isCapturable = capturableSet.has(piece.nodeId);
            const isLastDest = state.lastActionMove?.to === piece.nodeId;
            const offsetY = isSelected ? -5 : 0;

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
                  {/* Selection halo */}
                  {isSelected && (
                    <circle
                      r={PIECE_RADIUS + 7}
                      fill="rgba(217, 154, 59, 0.22)"
                      stroke="#F4B94B"
                      strokeWidth="3"
                    />
                  )}

                  {/* Capturable target ring */}
                  {isCapturable && (
                    <circle
                      r={PIECE_RADIUS + 7.5}
                      fill="rgba(214, 75, 62, 0.16)"
                      stroke="#E05245"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                      className="animate-capture-ring"
                    />
                  )}

                  {/* Piece bevel base */}
                  <circle
                    cy="2.2"
                    r={PIECE_RADIUS}
                    fill={isWhite ? 'url(#ivoryRim)' : 'url(#obsidianRim)'}
                  />
                  {/* Piece face */}
                  <circle
                    r={PIECE_RADIUS - 2.2}
                    fill={isWhite ? 'url(#ivoryFace)' : 'url(#obsidianFace)'}
                  />
                  {/* Lathe concentric rings */}
                  <circle
                    r={PIECE_RADIUS - 7}
                    fill="none"
                    stroke={isWhite ? '#CFC3AD' : '#5E4D3E'}
                    strokeWidth="1.4"
                  />
                  <circle
                    r={PIECE_RADIUS - 13}
                    fill="none"
                    stroke={isWhite ? '#DBD1BE' : '#4A3C31'}
                    strokeWidth="1.1"
                  />
                  {/* Specular rim highlight */}
                  <path
                    d={`M ${-PIECE_RADIUS + 9} ${-PIECE_RADIUS + 14} A ${PIECE_RADIUS - 6} ${PIECE_RADIUS - 6} 0 0 1 ${PIECE_RADIUS - 14} ${-PIECE_RADIUS + 9}`}
                    stroke={
                      isWhite
                        ? 'rgba(255,255,255,0.82)'
                        : 'rgba(235,204,166,0.42)'
                    }
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Small quiet center dimple on last moved piece */}
                  {isLastDest && !isCapturable && (
                    <circle
                      r="3"
                      fill={isWhite ? '#8C6E52' : '#E3C39B'}
                      opacity="0.72"
                    />
                  )}
                </g>
              </g>
            );
          })}
        </g>

        {/* Capture shrink/fade ghosts */}
        <g aria-hidden="true" pointerEvents="none">
          {ghostRemovals.map((g) => (
            <g
              key={g.id}
              style={{ transform: `translate(${g.x}px, ${g.y}px)` }}
            >
              <g className="animate-piece-capture">
                <circle
                  r={PIECE_RADIUS - 1}
                  fill={g.player === 'W' ? 'url(#ivoryFace)' : 'url(#obsidianFace)'}
                  stroke="#E05245"
                  strokeWidth="3"
                />
              </g>
            </g>
          ))}
        </g>

        {/* Interactive accessible hit targets on top of all visual layers */}
        <g>
          {NODES.map((node) => {
            const { x, y } = coords[node.id];
            const clickable = isNodeClickable(node.id);
            return (
              <circle
                key={`hit-${node.id}`}
                cx={x}
                cy={y}
                r="31"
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
                onMouseDown={(e) => {
                  // Prevent browser's rectangular SVG bounding-box outline on mouse/touch clicks
                  e.preventDefault();
                }}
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
