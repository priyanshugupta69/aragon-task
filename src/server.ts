import http from "http"
import app from "./app.js"

const server = http.createServer(app)

import {PORT} from "./config.js"

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`)
})