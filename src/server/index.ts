import express from "express";
import cors from "cors";
import { statsRouter } from "@/api/stats";
import importRouter from "./routes/import";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/stats", statsRouter);
app.use("/api", importRouter);

const PORT = 8090;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
