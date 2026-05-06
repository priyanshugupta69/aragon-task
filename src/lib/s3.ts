import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { S3_ACCESS_KEY, S3_SECRET_KEY, S3_REGION, S3_BUCKET } from "../config.js"

export const s3 = new S3Client({
    region: S3_REGION,
    credentials: {
        accessKeyId: S3_ACCESS_KEY,
        secretAccessKey: S3_SECRET_KEY,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
})

export const BUCKET = S3_BUCKET

export async function createPresignedUploadUrl(
    key: string,
    contentType: string,
    expiresIn = 900,
) {
    const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        ContentType: contentType,
    })
    return getSignedUrl(s3, command, { expiresIn })
}

export async function createPresignedDownloadUrl(key: string, expiresIn = 3600) {
    const ext = key.toLowerCase().split(".").pop() ?? ""
    const contentTypeByExt: Record<string, string> = {
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
        gif: "image/gif",
        heic: "image/heic",
    }
    const command = new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        ResponseContentType: contentTypeByExt[ext],
        ResponseContentDisposition: "inline",
    })
    return getSignedUrl(s3, command, { expiresIn })
}

export function s3UrlToKey(s3Url: string): string {
    return new URL(s3Url).pathname.replace(/^\//, "")
}
