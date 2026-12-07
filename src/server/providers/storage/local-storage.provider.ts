import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { NotFoundError } from "@/lib/utils/errors";
import type { StorageProvider, StoredObjectMeta } from "./types";

function getStorageRoot(): string {
  const configured = process.env.STORAGE_ROOT ?? "./storage";
  return path.resolve(process.cwd(), configured);
}

export class LocalStorageProvider implements StorageProvider {
  public readonly name = "local";

  private resolveSafePath(storageKey: string): string {
    const root = getStorageRoot();
    const resolved = path.resolve(root, storageKey);
    if (!resolved.startsWith(root + path.sep)) {
      throw new Error("Invalid storage key path traversal attempt");
    }
    return resolved;
  }

  async save(params: {
    buffer: Buffer;
    extension: string;
  }): Promise<StoredObjectMeta> {
    const now = new Date();
    const year = String(now.getUTCFullYear());
    const month = String(now.getUTCMonth() + 1).padStart(2, "0");
    const safeExt = params.extension.replace(/[^a-z0-9]/gi, "").toLowerCase();
    const storageKey = path.posix.join(year, month, `${randomUUID()}.${safeExt}`);

    const targetPath = this.resolveSafePath(storageKey);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, params.buffer);

    return {
      storageKey,
      provider: this.name,
      sizeBytes: params.buffer.byteLength,
    };
  }

  async read(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await readFile(targetPath);
    } catch {
      throw new NotFoundError("فایل درخواستی یافت نشد.");
    }
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await unlink(targetPath).catch(() => undefined);
  }
}
