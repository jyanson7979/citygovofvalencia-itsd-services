import { registerAs } from '@nestjs/config';
import { resolve } from 'path';

export interface StorageConfig {
  driver: 'local' | 'r2';
  uploadDir: string;
  maxFileSizeBytes: number;
  r2AccountId?: string;
  r2AccessKeyId?: string;
  r2SecretAccessKey?: string;
  r2Bucket?: string;
  r2Endpoint?: string;
}

export default registerAs<StorageConfig>('storage', () => {
  const driver = (process.env.STORAGE_DRIVER ?? 'local').toLowerCase();

  if (driver !== 'local' && driver !== 'r2') {
    throw new Error('STORAGE_DRIVER must be either local or r2');
  }

  return {
    driver,
    uploadDir: process.env.UPLOAD_DIR
      ? resolve(process.env.UPLOAD_DIR)
      : resolve(process.cwd(), 'uploads'),
    maxFileSizeBytes: parseInt(
      process.env.MAX_UPLOAD_SIZE ?? '26214400',
      10,
    ),
    r2AccountId: process.env.R2_ACCOUNT_ID,
    r2AccessKeyId: process.env.R2_ACCESS_KEY_ID,
    r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    r2Bucket: process.env.R2_BUCKET,
    r2Endpoint: process.env.R2_ENDPOINT,
  };
});
