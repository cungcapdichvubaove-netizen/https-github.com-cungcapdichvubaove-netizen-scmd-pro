import { v2 as cloudinary } from 'cloudinary';
import { logger } from '../../logger/index.js';
export class CloudinaryProvider {
    name = 'cloudinary';
    constructor(config) {
        cloudinary.config({
            cloud_name: config.cloudName,
            api_key: config.apiKey,
            api_secret: config.apiSecret,
            secure: true
        });
    }
    async upload(file, path, options = {}) {
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream({
                folder: `scmd/${path}`,
                resource_type: 'auto',
                ...options
            }, (error, result) => {
                if (error) {
                    logger.error({ error }, 'Cloudinary upload failed');
                    return reject(error);
                }
                if (!result)
                    return reject(new Error('Cloudinary upload result empty'));
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    format: result.format,
                    bytes: result.bytes
                });
            });
            uploadStream.end(file);
        });
    }
    async delete(publicId) {
        await cloudinary.uploader.destroy(publicId);
    }
}
