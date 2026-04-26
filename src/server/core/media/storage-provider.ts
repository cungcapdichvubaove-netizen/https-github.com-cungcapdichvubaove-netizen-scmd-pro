export interface UploadResult {
  url: string;
  publicId: string;
  format: string;
  bytes: number;
}

export interface StorageProvider {
  name: string;
  upload(file: Buffer, path: string, options?: any): Promise<UploadResult>;
  delete(publicId: string): Promise<void>;
}
