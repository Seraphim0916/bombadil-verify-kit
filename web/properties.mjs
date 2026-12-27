export const noUncaughtError = state => state.exceptions === 0;
export const noHttp5xx = state => !state.statuses.some(code => code >= 500 && code < 600);
export const bounded = state => /^[0-3]$/.test(state.count);
export const advances = (before, after) =>
  after.action !== "advance" || Number(after.count) === (Number(before.count) + 1) % 4;
