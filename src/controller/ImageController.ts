import express from "express"
import { randomUUID } from "crypto"
import path from "path"
import asyncHandler from "../middleware/asyncHandler.js"
import {
    createPresignedUploadUrl,
    createPresignedDownloadUrl,
    s3UrlToKey,
    BUCKET,
} from "../lib/s3.js"
import { S3_REGION } from "../config.js"
import prisma from "../db/prisma.js"

const imageController = express.Router()

const MAX_BATCH_SIZE = 50
const ALLOWED_MIME = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/heic",
])

type FileRequest = { filename: string; contentType: string }

imageController.post('/presigned-batch', asyncHandler(async (req, res) => {
    const files: FileRequest[] = req.body?.files

    if (!Array.isArray(files) || files.length === 0) {
        return res.status(400).json({ message: "files must be a non-empty array" })
    }
    if (files.length > MAX_BATCH_SIZE) {
        return res.status(400).json({ message: `cannot request more than ${MAX_BATCH_SIZE} URLs at once` })
    }
    for (const f of files) {
        if (!f?.filename || !f?.contentType) {
            return res.status(400).json({ message: "each file needs filename and contentType" })
        }
        if (!ALLOWED_MIME.has(f.contentType)) {
            return res.status(400).json({ message: `unsupported contentType: ${f.contentType}` })
        }
    }

    const expiresIn = 900
    const today = new Date().toISOString().slice(0, 10)

    const items = files.map((f) => {
        const id = randomUUID()
        const ext = path.extname(f.filename).toLowerCase()
        const key = `uploads/${today}/${id}${ext}`
        const s3Url = `https://${BUCKET}.s3.${S3_REGION}.amazonaws.com/${key}`
        return { id, key, s3Url, contentType: f.contentType, filename: f.filename }
    })

    const uploads = await Promise.all(items.map(async (i) => ({
        id: i.id,
        filename: i.filename,
        key: i.key,
        uploadUrl: await createPresignedUploadUrl(i.key, i.contentType, expiresIn),
        contentType: i.contentType,
    })))

    await prisma.image.createMany({
        data: items.map((i) => ({ id: i.id, s3Url: i.s3Url })),
    })

    return res.status(200).json({ expiresIn, uploads })
}))

imageController.get('/', asyncHandler(async (req, res) => {
    const limitRaw = parseInt(req.query.limit as string, 10)
    const pageRaw = parseInt(req.query.page as string, 10)
    const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? limitRaw : 20, 1), 100)
    const page = Math.max(Number.isFinite(pageRaw) ? pageRaw : 1, 1)
    const skip = (page - 1) * limit

    const [rows, total] = await Promise.all([
        prisma.image.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit,
        }),
        prisma.image.count({ where: { deletedAt: null } }),
    ])

    const images = await Promise.all(rows.map(async (r) => ({
        id: r.id,
        createdAt: r.createdAt,
        previewUrl: await createPresignedDownloadUrl(s3UrlToKey(r.s3Url), 3600),
    })))

    return res.status(200).json({
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        images,
    })
}))

export default imageController
