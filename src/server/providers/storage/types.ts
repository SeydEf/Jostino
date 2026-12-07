export interface StoredObjectMeta {
  storageKey: string;
  provider: string;
  sizeBytes: number;
}

export interface StorageProvider {
  readonly name: string;
  save(params: {
    buffer: Buffer;
    extension: string;
    mimeType: string;
  }): Promise<StoredObjectMeta>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
}
