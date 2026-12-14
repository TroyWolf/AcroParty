// Timing for the results-phase reveal, shared by ResultsPhase and the sidebar
// leaderboard (which holds back new scores until the winner is revealed).
export const REVEAL_START_MS = 700;

export function revealStepMs(answerCount) {
  return answerCount > 0 ? Math.min(520, 4200 / answerCount) : 0;
}

export function revealDoneMs(answerCount) {
  if (answerCount <= 0) return 0;
  return REVEAL_START_MS + (answerCount - 1) * revealStepMs(answerCount);
}
