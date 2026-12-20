import { computeBestMove } from './aiEngine';
import { Difficulty, GameState } from './types';

interface WorkerRequest {
  requestId: number;
  state: GameState;
  difficulty: Difficulty;
  timeLimitMs?: number;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, state, difficulty, timeLimitMs } = event.data;
  try {
    const result = computeBestMove(state, difficulty, timeLimitMs);
    self.postMessage({ requestId, ok: true, result });
  } catch (err) {
    self.postMessage({
      requestId,
      ok: false,
      error: err instanceof Error ? err.message : 'AI computation failed',
    });
  }
};
