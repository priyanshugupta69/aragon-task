import express from "express"
import imageController from "../controller/ImageController.js"

const router = express.Router()

router.use('/images', imageController)

export default router
