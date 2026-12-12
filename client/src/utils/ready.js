// Has this player finished the current phase (submitted / voted)?
export function isPlayerReady(player, phase) {
  if (phase === 'submission') return !!player.hasSubmitted;
  if (phase === 'voting') return !!player.hasVoted;
  return false;
}
