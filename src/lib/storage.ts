import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";

export type StorageDriver = "local" | "s3";

function getDriver(): StorageDriver {
  return process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
}

function getUploadRoot(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), "public", "uploads");
}

function publicUrlForKey(key: string): string {
  if (getDriver() === "s3") {
    const base = (process.env.S3_PUBLIC_URL || "").replace(/\/$/, "");
    return `${base}/${key}`;
  }
  return `/uploads/${key}`;
}

export function assetObjectKey(
  tenantId: string,
  assetType: string,
  variant?: string
): string {
  const name = variant ? `${assetType}-${variant}` : assetType;
  return `tenants/${tenantId}/${name}.webp`;
}

async function saveLocal(key: string, buffer: Buffer): Promise<string> {
  const fullPath = path.join(getUploadRoot(), key);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, buffer);
  return publicUrlForKey(key);
}

async function saveS3(key: string, buffer: Buffer, contentType: string): Promise<string> {
  // Lazy-load to avoid requiring AWS SDK when using local storage
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKey = process.env.S3_ACCESS_KEY;
  const secretKey = process.env.S3_SECRET_KEY;
  const region = process.env.S3_REGION || "auto";

  if (!endpoint || !bucket || !accessKey || !secretKey) {
    throw new Error("S3 storage is not fully configured");
  }

  const url = `${endpoint.replace(/\/$/, "")}/${bucket}/${key}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      // Note: for production S3, prefer an official SDK with SigV4.
      // This simple PUT works with some S3-compatible providers that accept basic auth or public write.
      Authorization: `Basic ${Buffer.from(`${accessKey}:${secretKey}`).toString("base64")}`,
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    // Fallback: write locally if S3 PUT fails in development
    if (process.env.NODE_ENV !== "production") {
      console.warn("S3 PUT failed, falling back to local storage", await res.text());
      return saveLocal(key, buffer);
    }
    throw new Error(`S3 upload failed: ${res.status}`);
  }

  return publicUrlForKey(key);
}

export async function saveAsset(
  key: string,
  buffer: Buffer,
  contentType = "image/webp"
): Promise<string> {
  if (getDriver() === "s3") {
    return saveS3(key, buffer, contentType);
  }
  return saveLocal(key, buffer);
}

export async function deleteAsset(key: string): Promise<void> {
  if (getDriver() === "local") {
    try {
      await unlink(path.join(getUploadRoot(), key));
    } catch {
      // ignore missing
    }
  }
}
