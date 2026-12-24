import { computeBestMove, computeHintMove } from './aiEngine';
import { Difficulty, GameState } from './types';

interface WorkerRequest {
  requestId: number;
  kind?: 'move' | 'hint';
  state: GameState;
  difficulty: Difficulty;
  timeLimitMs?: number;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, kind = 'move', state, difficulty, timeLimitMs } = event.data;
  try {
    const result =
      kind === 'hint'
        ? computeHintMove(state, timeLimitMs ?? 900)
        : computeBestMove(state, difficulty, timeLimitMs);
    self.postMessage({ requestId, ok: true, result });
  } catch (err) {
    self.postMessage({
      requestId,
      ok: false,
      error: err instanceof Error ? err.message : 'AI computation failed',
    });
  }
};
