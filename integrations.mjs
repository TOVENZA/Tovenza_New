// Financial activation is deliberately absent from runtime configuration.
export const payments = Object.freeze({
  mode: 'disabled',
  provider: null,
  liveCollection: false,
  billing: false,
  refunds: false,
  settlements: false
});
