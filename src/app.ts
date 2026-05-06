import express, { type NextFunction, type Response,type Request } from "express"
import cors from "cors"
import routes from "./routes/routes.js"
import { CORS_ORIGIN } from "./config.js"

const app = express()

app.use(cors({
    origin: CORS_ORIGIN === "*" ? true : CORS_ORIGIN.split(",").map((o) => o.trim()),
    credentials: true,
}))

app.use(express.json())
app.use(express.urlencoded({extended: true, limit: "10mb"}))

app.use('/api', routes)

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    return res.status(500).json({ message: err.message })
})


export default app