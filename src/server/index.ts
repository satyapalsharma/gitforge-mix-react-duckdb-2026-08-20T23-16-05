import express from "express";
import cors from "cors";
import { createServer } from "http";
import { statsRouter } from "@/api/stats";
import { setupWebSocketServer } from "./websocket";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/stats", statsRouter);

const PORT = process.env.PORT || 8090;
const server = createServer(app);

setupWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
