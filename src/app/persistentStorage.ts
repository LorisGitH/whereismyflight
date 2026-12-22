/**
 * Asks the browser not to evict the app's data. Safari may otherwise clear a site's
 * storage after weeks without a visit. Resolves to whether the data is now persistent;
 * never rejects.
 */
export async function requestPersistentStorage(
  storage: Pick<StorageManager, 'persisted' | 'persist'> | undefined,
): Promise<boolean> {
  try {
    if (!storage) return false;
    if (await storage.persisted()) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}
