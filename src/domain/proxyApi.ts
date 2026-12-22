/** What the app asks the Proxy. Implemented in `src/app` with fetch. */
export interface ProxyApi {
  /** Whether the Proxy accepts this Access Code; `unreachable` when there's no answer. */
  checkAccessCode(code: string): Promise<'valid' | 'wrong' | 'unreachable'>;
}
