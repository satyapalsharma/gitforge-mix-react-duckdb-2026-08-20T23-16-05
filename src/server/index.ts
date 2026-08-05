import express from "express";
import cors from "cors";
import { statsRouter } from "@/api/stats";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/stats", statsRouter);

const PORT = 8090;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
