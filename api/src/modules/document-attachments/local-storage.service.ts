import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createWriteStream, existsSync } from 'fs';
import { mkdir, unlink } from 'fs/promises';
import { dirname, join, normalize, relative, sep } from 'path';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { StorageConfig } from '../../config/storage.config';

@Injectable()
export class LocalStorageService {
  private readonly logger = new Logger(LocalStorageService.name);
  private readonly uploadDir: string;
  private readonly driver: 'local' | 'r2';
  private readonly bucket?: string;
  private readonly s3?: S3Client;

  constructor(configService: ConfigService) {
    const cfg = configService.getOrThrow<StorageConfig>('storage');

    this.uploadDir = cfg.uploadDir;
    this.driver = cfg.driver;

    if (this.driver === 'local') {
      void mkdir(this.uploadDir, { recursive: true });
      return;
    }

    if (
      !cfg.r2AccountId ||
      !cfg.r2AccessKeyId ||
      !cfg.r2SecretAccessKey ||
      !cfg.r2Bucket
    ) {
      throw new Error('Missing required Cloudflare R2 environment variables.');
    }

    this.bucket = cfg.r2Bucket;

    this.s3 = new S3Client({
      region: 'auto',
      endpoint:
        cfg.r2Endpoint ??
        `https://${cfg.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.r2AccessKeyId,
        secretAccessKey: cfg.r2SecretAccessKey,
      },
    });
  }

  isLocal(): boolean {
    return this.driver === 'local';
  }

  buildStorageKey(documentId: string, originalName: string): string {
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `documents/${documentId}/${randomUUID()}-${safeName}`;
  }

  getAbsolutePath(storageKey: string): string {
    if (!this.isLocal()) {
      throw new Error('Local file paths are unavailable when using R2 storage.');
    }

    const normalized = normalize(storageKey);
    const rel = relative(
      this.uploadDir,
      join(this.uploadDir, normalized),
    );

    if (
      rel.startsWith('..') ||
      (rel.startsWith(sep) && !rel.startsWith(`${sep}${sep}`))
    ) {
      throw new Error('Illegal storage key');
    }

    return join(this.uploadDir, normalized);
  }

  async save(buffer: Buffer, storageKey: string): Promise<void> {
    if (!this.isLocal()) {
      await this.s3!.send(
        new PutObjectCommand({
          Bucket: this.bucket!,
          Key: storageKey,
          Body: buffer,
        }),
      );
      return;
    }

    const absolutePath = this.getAbsolutePath(storageKey);
    await mkdir(dirname(absolutePath), { recursive: true });

    await new Promise<void>((resolve, reject) => {
      const out = createWriteStream(absolutePath);
      out.on('error', reject);
      out.on('close', resolve);
      out.end(buffer);
    });
  }

  async getDownloadSource(
    storageKey: string,
  ): Promise<{ absolutePath: string } | { buffer: Buffer }> {
    if (this.isLocal()) {
      const absolutePath = this.getAbsolutePath(storageKey);

      if (!existsSync(absolutePath)) {
        throw new Error('Stored file does not exist.');
      }

      return { absolutePath };
    }

    const result = await this.s3!.send(
      new GetObjectCommand({
        Bucket: this.bucket!,
        Key: storageKey,
      }),
    );

    if (!result.Body) {
      throw new Error('Cloud storage returned an empty file.');
    }

    return {
      buffer: Buffer.from(await result.Body.transformToByteArray()),
    };
  }

  async remove(storageKey: string): Promise<void> {
    if (!this.isLocal()) {
      await this.s3!.send(
        new DeleteObjectCommand({
          Bucket: this.bucket!,
          Key: storageKey,
        }),
      );
      return;
    }

    try {
      await unlink(this.getAbsolutePath(storageKey));
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;

      if (code !== 'ENOENT') {
        this.logger.warn(`Failed to delete ${storageKey}: ${String(err)}`);
      }
    }
  }
}
