import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import teamsRouter from "./teams";
import projectsRouter from "./projects";
import tasksRouter from "./tasks";
import notificationsRouter from "./notifications";
import commentsRouter from "./comments";
import dashboardRouter from "./dashboard";
import { assistantRouter } from "./assistant";
import { authRouter } from "./auth";
import { invitationsRouter } from "./invitations";
import { companiesRouter } from "./companies";
import { rolesRouter } from "./roles";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/invitations", invitationsRouter);
router.use(usersRouter);
router.use(teamsRouter);
router.use(projectsRouter);
router.use(tasksRouter);
router.use(notificationsRouter);
router.use(commentsRouter);
router.use(dashboardRouter);
router.use("/assistant", assistantRouter);
router.use("/companies", companiesRouter);
router.use("/roles", rolesRouter);
router.use(storageRouter);

export default router;
