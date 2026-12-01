export function shouldPauseWhenHidden(status) {
  return status === 'downloading' || status === 'verifying';
}
