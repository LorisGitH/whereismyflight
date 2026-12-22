import { describe, expect, it } from 'vitest';
import { requestPersistentStorage } from './persistentStorage';

function storage(persisted: boolean, granted: boolean) {
  const calls: string[] = [];
  return {
    calls,
    manager: {
      persisted: () => {
        calls.push('persisted');
        return Promise.resolve(persisted);
      },
      persist: () => {
        calls.push('persist');
        return Promise.resolve(granted);
      },
    },
  };
}

describe('requestPersistentStorage', () => {
  it('asks the browser to keep the data when it may evict it', async () => {
    const { manager, calls } = storage(false, true);

    expect(await requestPersistentStorage(manager)).toBe(true);
    expect(calls).toEqual(['persisted', 'persist']);
  });

  it('does not ask again once storage is persistent', async () => {
    const { manager, calls } = storage(true, true);

    expect(await requestPersistentStorage(manager)).toBe(true);
    expect(calls).toEqual(['persisted']);
  });

  it('reports a refusal', async () => {
    expect(await requestPersistentStorage(storage(false, false).manager)).toBe(
      false,
    );
  });

  it('copes with a browser without the Storage API, or one that throws', async () => {
    expect(await requestPersistentStorage(undefined)).toBe(false);
    expect(
      await requestPersistentStorage({
        persisted: () => Promise.reject(new Error('blocked')),
        persist: () => Promise.resolve(true),
      }),
    ).toBe(false);
  });
});
