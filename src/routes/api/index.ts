import { Router } from "express";
import notebooksRouter from "./notebooks";
import { templatesRouter } from "@/server/routes/templates";

const router = Router();

router.use("/notebooks", notebooksRouter);
router.use("/templates", templatesRouter);

export default router;
