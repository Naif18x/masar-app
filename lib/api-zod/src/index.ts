export * from "./generated/api";
export * from "./generated/types";

import { z } from "zod";

export const ReviewTaskParams = z.object({
  id: z.coerce.number().int(),
});

export const ReviewTaskBody = z.object({
  reviewStatus: z.enum(["approved", "rejected", "pending"]),
});

export const GetMemberDashboardSummaryResponse = z.object({
  myTasks: z.number().int(),
  myCompleted: z.number().int(),
  myInProgress: z.number().int(),
  myOverdue: z.number().int(),
  completionRate: z.number(),
  pendingReview: z.number().int(),
});
