/**
 * Test setup.
 *
 * React 19 reads IS_REACT_ACT_ENVIRONMENT off the global object, not
 * process.env, so it has to be set here rather than in vitest's `env` option.
 */
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
