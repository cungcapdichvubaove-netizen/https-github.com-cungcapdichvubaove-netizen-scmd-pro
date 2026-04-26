import sharp from 'sharp';
import { StorageProvider, UploadResult } from './storage-provider.js';
import { CloudinaryProvider } from './providers/cloudinary.provider.js';
import { logger } from '../logger/index.js';
import { prisma } from '../db/prisma.js';

export class MediaService {
  private static provider: StorageProvider | null = null;

  private static async getProvider(): Promise<StorageProvider> {
    if (this.provider) return this.provider;

    // Fetch config from DB
    const config = await prisma.systemConfig.findUnique({
      where: { key: 'STORAGE_CONFIG' }
    });

    if (config) {
      const { type, credentials } = config.value as any;
      if (type === 'cloudinary') {
        this.provider = new CloudinaryProvider(credentials);
        return this.provider;
      }
    }

    // Default or Error? For production, we should have a configured provider.
    // We can also have a 'local' provider, but let's stick to cloud-first as requested.
    throw new Error('NO_STORAGE_PROVIDER_CONFIGURED');
  }

  /**
   * Optimizes and uploads an image.
   * Logic: Resize to max width 1200px, compress to 80% JPEG quality.
   */
  static async uploadImage(
    file: Buffer, 
    context: { tenantId: string; guardId: string; type: string }
  ): Promise<UploadResult> {
    const provider = await this.getProvider();
    
    logger.info({ context }, 'Optimizing and uploading image');

    // 1. Optimization with Sharp
    const optimizedBuffer = await sharp(file)
      .resize(1200, null, { withoutEnlargement: true }) // Responsive max-width
      .jpeg({ quality: 80 }) // 80% quality is a sweet spot for security photos
      .toBuffer();

    // 2. Organized Path: tenantId/guardId/type/YYYY-MM-DD
    const date = new Date().toISOString().split('T')[0];
    const path = `${context.tenantId}/guards/${context.guardId}/${context.type}/${date}`;

    // 3. Upload
    return await provider.upload(optimizedBuffer, path);
  }

  static async refreshConfig() {
    this.provider = null;
  }
}
