import { S3Client, PutBucketCorsCommand, GetBucketCorsCommand } from "@aws-sdk/client-s3"
import { S3_ACCESS_KEY, S3_SECRET_KEY, S3_REGION, S3_BUCKET } from "../config.js"

const s3 = new S3Client({
    region: S3_REGION,
    credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY },
})

const cors = {
    CORSRules: [
        {
            AllowedHeaders: ["*"],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedOrigins: ["http://localhost:3000"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3000,
        },
    ],
}

async function main() {
    await s3.send(new PutBucketCorsCommand({ Bucket: S3_BUCKET, CORSConfiguration: cors }))
    const verify = await s3.send(new GetBucketCorsCommand({ Bucket: S3_BUCKET }))
    console.log("Applied CORS to", S3_BUCKET)
    console.log(JSON.stringify(verify.CORSRules, null, 2))
}

main().catch((err) => {
    console.error(err)
    process.exit(1)
})
