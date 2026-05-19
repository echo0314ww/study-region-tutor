// Vitest test setup: marks the environment as a valid React act(...) target so
// React 18 doesn't print "current testing environment is not configured to
// support act(...)" warnings on every render. happy-dom is the underlying
// environment; this only changes the warning gate.
declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

export {};
