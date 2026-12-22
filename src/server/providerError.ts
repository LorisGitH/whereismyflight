/**
 * A data source failed. `busy`: it refused for now (rate limit), so trying again later
 * may work. `unavailable`: anything else, from downtime to an unexpected answer.
 */
export class ProviderError extends Error {
  override name = 'ProviderError';
  readonly kind: 'busy' | 'unavailable';

  constructor(kind: 'busy' | 'unavailable') {
    super(`Provider ${kind}`);
    this.kind = kind;
  }
}
