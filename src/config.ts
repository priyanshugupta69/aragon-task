import dotenv from "dotenv"

dotenv.config()

export const PORT = process.env.PORT || 9000
export const S3_ACCESS_KEY = process.env.S3_ACCESS_KEY || ""
export const S3_SECRET_KEY = process.env.S3_SECRET_KEY || ""
export const S3_REGION = process.env.S3_REGION || ""
export const S3_BUCKET = process.env.S3_BUCKET || ""
export const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:3000"
