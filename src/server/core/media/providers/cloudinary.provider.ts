import { v2 as cloudinary } from 'cloudinary';
import { StorageProvider, UploadResult } from '../storage-provider.js';
import { logger } from '../../logger/index.js';

export class CloudinaryProvider implements StorageProvider {
  name = 'cloudinary';

  constructor(config: { cloudName: string; apiKey: string; apiSecret: string }) {
    cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: true
    });
  }

  async upload(file: Buffer, path: string, options: any = {}): Promise<UploadResult> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `scmd/${path}`,
          resource_type: 'auto',
          ...options
        },
        (error, result) => {
          if (error) {
            logger.error({ error }, 'Cloudinary upload failed');
            return reject(error);
          }
          if (!result) return reject(new Error('Cloudinary upload result empty'));
          
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            format: result.format,
            bytes: result.bytes
          });
        }
      );

      uploadStream.end(file);
    });
  }

  async delete(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId);
  }
}
