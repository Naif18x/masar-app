import { Router, Request, Response } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db } from "@workspace/db";
import { projectsTable as projects, tasksTable as tasks, usersTable as users, teamsTable as teams } from "@workspace/db";
import { eq } from "drizzle-orm";

export const assistantRouter = Router();

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const tools: Parameters<typeof openai.chat.completions.create>[0]["tools"] = [
  {
    type: "function",
    function: {
      name: "create_project",
      description: "ينشئ مشروعاً جديداً في النظام",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "اسم المشروع" },
          description: { type: "string", description: "وصف المشروع" },
          status: { type: "string", enum: ["active", "completed", "on_hold", "cancelled"], description: "حالة المشروع" },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"], description: "أولوية المشروع" },
          progress: { type: "number", description: "نسبة التقدم (0-100)" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "ينشئ مهمة جديدة",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "عنوان المهمة" },
          description: { type: "string", description: "وصف المهمة" },
          status: { type: "string", enum: ["todo", "in_progress", "completed", "overdue"] },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
          projectName: { type: "string", description: "اسم المشروع لإسناد المهمة إليه" },
          assigneeName: { type: "string", description: "اسم المستخدم لتكليفه بالمهمة" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_user",
      description: "يضيف مستخدماً جديداً للنظام",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "الاسم الكامل" },
          email: { type: "string", description: "البريد الإلكتروني" },
          role: { type: "string", enum: ["manager", "member"], description: "دور المستخدم" },
          teamName: { type: "string", description: "اسم الفريق للانضمام إليه" },
        },
        required: ["name", "email"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_team",
      description: "ينشئ فريق عمل جديد",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "اسم الفريق" },
          description: { type: "string", description: "وصف الفريق" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task_status",
      description: "يحدث حالة مهمة موجودة",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string", description: "عنوان المهمة أو جزء منه" },
          status: { type: "string", enum: ["todo", "in_progress", "completed", "overdue"] },
        },
        required: ["taskTitle", "status"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_project_progress",
      description: "يحدث نسبة تقدم المشروع",
      parameters: {
        type: "object",
        properties: {
          projectName: { type: "string", description: "اسم المشروع أو جزء منه" },
          progress: { type: "number", description: "نسبة التقدم (0-100)" },
        },
        required: ["projectName", "progress"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_projects",
      description: "يعرض قائمة المشاريع",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "يعرض قائمة المهام",
      parameters: { type: "object", properties: {
        status: { type: "string", enum: ["todo", "in_progress", "completed", "overdue"], description: "تصفية حسب الحالة (اختياري)" },
      }},
    },
  },
  {
    type: "function",
    function: {
      name: "list_users",
      description: "يعرض قائمة المستخدمين",
      parameters: { type: "object", properties: {} },
    },
  },
];

async function executeTool(name: string, args: Record<string, unknown>): Promise<string> {
  try {
    if (name === "create_project") {
      const [project] = await db.insert(projects).values({
        name: args.name as string,
        description: (args.description as string) ?? null,
        status: (args.status as "active") ?? "active",
        priority: (args.priority as "medium") ?? "medium",
        progress: (args.progress as number) ?? 0,
      }).returning();
      return `✅ تم إنشاء المشروع "${project.name}" بنجاح.`;
    }

    if (name === "create_task") {
      let projectId: number | null = null;
      let assigneeId: number | null = null;
      if (args.projectName) {
        const allProjects = await db.select().from(projects);
        const found = allProjects.find(p => p.name.includes(args.projectName as string) || (args.projectName as string).includes(p.name.split(" ")[0]));
        projectId = found?.id ?? null;
      }
      if (args.assigneeName) {
        const allUsers = await db.select().from(users);
        const found = allUsers.find(u => u.name.includes(args.assigneeName as string) || (args.assigneeName as string).includes(u.name.split(" ")[0]));
        assigneeId = found?.id ?? null;
      }
      const [task] = await db.insert(tasks).values({
        title: args.title as string,
        description: (args.description as string) ?? null,
        status: (args.status as "todo") ?? "todo",
        priority: (args.priority as "medium") ?? "medium",
        projectId,
        assigneeId,
      }).returning();
      return `✅ تم إنشاء المهمة "${task.title}" بنجاح.${assigneeId ? " تم التكليف." : ""} ${projectId ? "أُسندت للمشروع." : ""}`;
    }

    if (name === "add_user") {
      let teamId: number | null = null;
      if (args.teamName) {
        const allTeams = await db.select().from(teams);
        const found = allTeams.find(t => t.name.includes(args.teamName as string) || (args.teamName as string).includes(t.name.split(" ")[1] ?? t.name));
        teamId = found?.id ?? null;
      }
      const [user] = await db.insert(users).values({
        name: args.name as string,
        email: args.email as string,
        role: (args.role as "member") ?? "member",
        teamId,
      }).returning();
      return `✅ تم إضافة المستخدم "${user.name}" بنجاح.${teamId ? " انضم للفريق." : ""}`;
    }

    if (name === "create_team") {
      const [team] = await db.insert(teams).values({
        name: args.name as string,
        description: (args.description as string) ?? null,
      }).returning();
      return `✅ تم إنشاء الفريق "${team.name}" بنجاح.`;
    }

    if (name === "update_task_status") {
      const allTasks = await db.select().from(tasks);
      const found = allTasks.find(t => t.title.includes(args.taskTitle as string) || (args.taskTitle as string).includes(t.title.split(" ")[0]));
      if (!found) return `❌ لم يتم العثور على مهمة بعنوان "${args.taskTitle}".`;
      await db.update(tasks).set({ status: args.status as "todo" }).where(eq(tasks.id, found.id));
      const statusMap: Record<string, string> = { todo: "قيد الانتظار", in_progress: "جاري", completed: "مكتمل", overdue: "متأخر" };
      return `✅ تم تحديث حالة مهمة "${found.title}" إلى "${statusMap[args.status as string]}".`;
    }

    if (name === "update_project_progress") {
      const allProjects = await db.select().from(projects);
      const found = allProjects.find(p => p.name.includes(args.projectName as string) || (args.projectName as string).includes(p.name.split(" ")[0]));
      if (!found) return `❌ لم يتم العثور على مشروع باسم "${args.projectName}".`;
      await db.update(projects).set({ progress: args.progress as number }).where(eq(projects.id, found.id));
      return `✅ تم تحديث تقدم مشروع "${found.name}" إلى ${args.progress}%.`;
    }

    if (name === "list_projects") {
      const all = await db.select().from(projects);
      if (!all.length) return "لا توجد مشاريع حالياً.";
      return "المشاريع:\n" + all.map(p => `• ${p.name} (${p.status === "active" ? "نشط" : p.status === "completed" ? "مكتمل" : p.status === "on_hold" ? "معلق" : "ملغي"}) - ${p.progress}%`).join("\n");
    }

    if (name === "list_tasks") {
      let all = await db.select().from(tasks);
      if (args.status) all = all.filter(t => t.status === args.status);
      if (!all.length) return "لا توجد مهام.";
      const statusMap: Record<string, string> = { todo: "قيد الانتظار", in_progress: "جاري", completed: "مكتمل", overdue: "متأخر" };
      return "المهام:\n" + all.map(t => `• ${t.title} (${statusMap[t.status]})`).join("\n");
    }

    if (name === "list_users") {
      const all = await db.select().from(users);
      if (!all.length) return "لا يوجد مستخدمون.";
      return "المستخدمون:\n" + all.map(u => `• ${u.name} - ${u.role === "manager" ? "مدير" : "عضو"} (${u.email})`).join("\n");
    }

    return "❌ أمر غير معروف.";
  } catch (err: unknown) {
    return `❌ خطأ: ${err instanceof Error ? err.message : String(err)}`;
  }
}

assistantRouter.post("/", async (req: Request, res: Response) => {
  const { messages } = req.body as { messages?: ChatMessage[] };
  if (!Array.isArray(messages)) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const systemPrompt = `أنت مساعد ذكي لنظام MASAR لإدارة المشاريع. تتحدث العربية فقط.
يمكنك:
- إنشاء مشاريع ومهام وفرق ومستخدمين
- تحديث حالة المهام ونسبة تقدم المشاريع
- عرض قوائم المشاريع والمهام والمستخدمين
- الإجابة على أسئلة حول النظام

عندما يطلب المستخدم تنفيذ أمر، استخدم الأدوات المتاحة مباشرة. كن موجزاً ومباشراً.`;

  const chatMessages: Parameters<typeof openai.chat.completions.create>[0]["messages"] = [
    { role: "system", content: systemPrompt },
    ...messages,
  ];

  try {
    let continueLoop = true;
    const toolResultMessages: typeof chatMessages = [];

    while (continueLoop) {
      const response = await openai.chat.completions.create({
        model: "gpt-5.2",
        max_completion_tokens: 8192,
        messages: [...chatMessages, ...toolResultMessages],
        tools,
        tool_choice: "auto",
        stream: false,
      });

      const choice = response.choices[0];
      const message = choice.message;

      if (message.tool_calls && message.tool_calls.length > 0) {
        toolResultMessages.push(message as typeof chatMessages[0]);
        const toolResults = await Promise.all(
          message.tool_calls
            .filter((tc): tc is typeof tc & { type: "function"; function: { name: string; arguments: string } } => tc.type === "function")
            .map(async (tc) => {
              const args = JSON.parse(tc.function.arguments) as Record<string, unknown>;
              const result = await executeTool(tc.function.name, args);
              res.write(`data: ${JSON.stringify({ toolCall: tc.function.name, result })}\n\n`);
              return {
                role: "tool" as const,
                tool_call_id: tc.id,
                content: result,
              };
            })
        );
        toolResultMessages.push(...toolResults);
      } else {
        const content = message.content ?? "";
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
        continueLoop = false;
      }

      if (choice.finish_reason === "stop" || (choice.finish_reason as string) === "end_turn") {
        continueLoop = false;
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: unknown) {
    res.write(`data: ${JSON.stringify({ error: "حدث خطأ في الاتصال بالذكاء الاصطناعي" })}\n\n`);
    res.end();
  }
});
