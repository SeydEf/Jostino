import { LocalStorageProvider } from "./local-storage.provider";
import type { StorageProvider } from "./types";

let cachedStorage: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (cachedStorage) return cachedStorage;
  const provider = (process.env.STORAGE_PROVIDER ?? "local").toLowerCase();
  if (provider === "local") {
    cachedStorage = new LocalStorageProvider();
    return cachedStorage;
  }
  throw new Error(`Storage provider "${provider}" is not configured.`);
}
