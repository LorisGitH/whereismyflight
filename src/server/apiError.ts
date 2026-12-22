/** An answer other than 200 that an API route chooses, with its JSON body. */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly status: number;
  readonly body: { error: string } & Record<string, unknown>;

  constructor(
    status: number,
    body: { error: string } & Record<string, unknown>,
  ) {
    super(`${String(status)} ${JSON.stringify(body)}`);
    this.status = status;
    this.body = body;
  }
}
