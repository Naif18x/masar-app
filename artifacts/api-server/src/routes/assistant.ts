import { Router, Request, Response } from "express";
import OpenAI from "openai";
import { db } from "@workspace/db";

// Gemini exposes an OpenAI-compatible endpoint, so we reuse the OpenAI SDK
// and just swap the baseURL + apiKey. This keeps the existing tool-calling
// code unchanged and works both on Replit and from a downloaded local copy
// (set GEMINI_API_KEY in your .env).
const GEMINI_API_KEY = process.env.GEMINI_API_KEY ?? "";
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
const openai = new OpenAI({
  apiKey: GEMINI_API_KEY || "missing-key",
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});
import { projectsTable as projects, tasksTable as tasks, usersTable as users, teamsTable as teams, companiesTable, invitationsTable, rolesTable, ALL_PERMISSIONS } from "@workspace/db";
import { eq, and } from "drizzle-orm";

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
      description: "Creates a new project / ينشئ مشروعاً جديداً",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Project name / اسم المشروع" },
          description: { type: "string", description: "Description / الوصف" },
          status: { type: "string", enum: ["active", "completed", "on_hold", "cancelled"] },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
          progress: { type: "number", description: "Progress 0-100 / التقدم" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Creates a new task / ينشئ مهمة جديدة",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          status: { type: "string", enum: ["todo", "in_progress", "completed", "overdue"] },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
          projectName: { type: "string", description: "Project name to assign to / اسم المشروع" },
          assigneeName: { type: "string", description: "User name to assign to / اسم المستخدم" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_user",
      description: "Adds a new user directly to the system / يضيف مستخدماً جديداً",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          email: { type: "string", description: "Email (optional, auto-generated if omitted) / البريد (اختياري)" },
          role: { type: "string", enum: ["manager", "member"] },
          teamName: { type: "string", description: "Team name / اسم الفريق" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "invite_user",
      description: "Sends an invitation to a user (by name, username, or email) to join the company. Use this when user asks to 'add', 'invite', or 'bring' someone by their name. / يرسل دعوة لمستخدم موجود للانضمام للشركة باسمه أو اسم المستخدم أو البريد",
      parameters: {
        type: "object",
        properties: {
          nameOrUsernameOrEmail: { type: "string", description: "Person's name, @username, or email / الاسم أو @اسم_المستخدم أو البريد" },
        },
        required: ["nameOrUsernameOrEmail"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_company",
      description: "Creates a new company and assigns the current user as owner / ينشئ شركة جديدة ويجعل المستخدم الحالي مالكاً لها",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Company name / اسم الشركة" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_team",
      description: "Creates a new team / ينشئ فريق عمل جديد",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          description: { type: "string" },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task_status",
      description: "Updates task status / يحدث حالة مهمة",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string" },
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
      description: "Updates project progress / يحدث نسبة تقدم المشروع",
      parameters: {
        type: "object",
        properties: {
          projectName: { type: "string" },
          progress: { type: "number" },
        },
        required: ["projectName", "progress"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_projects",
      description: "Lists all projects / يعرض المشاريع",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_tasks",
      description: "Lists tasks / يعرض المهام",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["todo", "in_progress", "completed", "overdue"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_users",
      description: "Lists all users in the system / يعرض المستخدمين",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_companies",
      description: "Lists companies owned by or associated with the current user / يعرض الشركات",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "create_role",
      description: "Creates a custom role with specific permissions / ينشئ دوراً مخصصاً بصلاحيات محددة",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Role name" },
          description: { type: "string", description: "Role description" },
          permissions: {
            type: "array",
            items: { type: "string", enum: ["manage_teams","manage_users","create_projects","delete_projects","create_tasks","delete_tasks","manage_roles","manage_company","view_analytics"] },
            description: "List of permissions to grant",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_roles",
      description: "Lists custom roles in the current company / يعرض الأدوار المخصصة",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "assign_role",
      description: "Assigns a custom role to a user / يعيّن دوراً لمستخدم",
      parameters: {
        type: "object",
        properties: {
          userName: { type: "string", description: "Name or username of the user" },
          roleName: { type: "string", description: "Name of the custom role to assign (or 'none' to remove)" },
        },
        required: ["userName", "roleName"],
      },
    },
  },
];

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  context: { userId: number; companyId: number | null | undefined; lang: string; userRole: string; userPermissions: string[] }
): Promise<string> {
  const isAr = context.lang !== "en";
  const isManager = context.userRole === "manager";
  const hasPerm = (p: string) => isManager || context.userPermissions.includes(p);

  const ok = (msgAr: string, msgEn: string) => isAr ? `✅ ${msgAr}` : `✅ ${msgEn}`;
  const fail = (msgAr: string, msgEn: string) => isAr ? `❌ ${msgAr}` : `❌ ${msgEn}`;
  const denied = () => fail(
    "ليس لديك صلاحية لتنفيذ هذا الإجراء. تواصل مع المدير لمنحك الصلاحية اللازمة.",
    "You don't have permission to perform this action. Contact your manager to grant you the necessary permission."
  );

  try {
    if (name === "create_project") {
      if (!hasPerm("create_projects")) return denied();
      if (!context.companyId) {
        return fail(
          "يجب أن تكون عضواً في شركة قبل إنشاء مشروع.",
          "You must belong to a company before creating a project."
        );
      }
      const [project] = await db.insert(projects).values({
        name: args.name as string,
        description: (args.description as string) ?? null,
        status: (args.status as "active") ?? "active",
        priority: (args.priority as "medium") ?? "medium",
        progress: (args.progress as number) ?? 0,
        companyId: context.companyId,
        managerId: context.userId,
      }).returning();
      return ok(`تم إنشاء المشروع "${project.name}" بنجاح.`, `Project "${project.name}" created successfully.`);
    }

    if (name === "create_task") {
      if (!hasPerm("create_tasks")) return denied();
      if (!context.companyId) {
        return fail(
          "يجب أن تكون عضواً في شركة قبل إنشاء مهمة.",
          "You must belong to a company before creating a task."
        );
      }
      const companyProjects = await db.select().from(projects).where(eq(projects.companyId, context.companyId));
      let projectId: number | null = null;
      if (args.projectName) {
        const q = (args.projectName as string).toLowerCase();
        const found = companyProjects.find(p => p.name.toLowerCase().includes(q) || q.includes(p.name.split(" ")[0].toLowerCase()));
        projectId = found?.id ?? null;
      }
      if (!projectId) {
        return fail(
          `لكي تظهر المهمة في النظام يجب ربطها بمشروع موجود في شركتك. اذكر اسم المشروع.${companyProjects.length ? ` المشاريع المتاحة: ${companyProjects.map(p => p.name).join(", ")}` : " لا توجد مشاريع بعد — أنشئ مشروعاً أولاً."}`,
          `Tasks must be linked to a project in your company to be visible. Please specify a project name.${companyProjects.length ? ` Available projects: ${companyProjects.map(p => p.name).join(", ")}` : " No projects exist yet — create one first."}`
        );
      }
      let assigneeId: number | null = null;
      if (args.assigneeName) {
        const companyUsers = await db.select().from(users).where(eq(users.companyId, context.companyId));
        const q = (args.assigneeName as string).toLowerCase();
        const found = companyUsers.find(u => u.name.toLowerCase().includes(q) || (u.username ?? "").toLowerCase().includes(q));
        assigneeId = found?.id ?? null;
      }
      const [task] = await db.insert(tasks).values({
        title: args.title as string,
        description: (args.description as string) ?? null,
        status: (args.status as "todo") ?? "todo",
        priority: (args.priority as "medium") ?? "medium",
        projectId,
        assigneeId,
        createdById: context.userId,
      }).returning();
      return ok(
        `تم إنشاء المهمة "${task.title}".${assigneeId ? " تم التكليف." : ""} أُسندت للمشروع.`,
        `Task "${task.title}" created.${assigneeId ? " Assigned." : ""} Linked to project.`
      );
    }

    if (name === "add_user") {
      if (!isManager) return denied();
      let teamId: number | null = null;
      if (args.teamName) {
        const allTeams = await db.select().from(teams);
        const found = allTeams.find(t => t.name.toLowerCase().includes((args.teamName as string).toLowerCase()));
        teamId = found?.id ?? null;
      }
      const safeName = (args.name as string).toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "");
      const generatedEmail = args.email ? (args.email as string) : `${safeName}@masar.local`;
      const [user] = await db.insert(users).values({
        name: args.name as string,
        email: generatedEmail,
        role: "member",
        teamId,
        companyId: context.companyId ?? null,
      }).returning();
      return ok(`تم إضافة المستخدم "${user.name}" بنجاح.${teamId ? " انضم للفريق." : ""}`, `User "${user.name}" added.${teamId ? " Joined team." : ""}`);
    }

    if (name === "invite_user") {
      if (!context.companyId) {
        return fail("أنت لست عضواً في أي شركة. أنشئ شركة أولاً.", "You are not part of any company. Create a company first.");
      }
      const [co] = await db.select().from(companiesTable).where(eq(companiesTable.id, context.companyId)).limit(1);
      if (!co || co.ownerId !== context.userId) {
        return fail("أنت لست مالك الشركة، لا يمكنك إرسال دعوات.", "You are not the company owner. You cannot send invitations.");
      }
      const query = (args.nameOrUsernameOrEmail as string).replace(/^@/, "").trim();
      const allUsers = await db.select().from(users);
      const target = allUsers.find(u =>
        u.email === query ||
        (u.username ?? "").toLowerCase() === query.toLowerCase() ||
        u.name.toLowerCase().includes(query.toLowerCase())
      );
      if (!target) {
        return fail(`لم يتم العثور على مستخدم بالاسم "${query}". تحقق من الاسم أو البريد الإلكتروني.`, `No user found for "${query}". Check the name or email.`);
      }
      if (target.companyId === context.companyId) {
        return fail(`المستخدم "${target.name}" عضو بالفعل في الشركة.`, `"${target.name}" is already in this company.`);
      }
      const existing = await db.select().from(invitationsTable).where(
        and(eq(invitationsTable.companyId, context.companyId), eq(invitationsTable.invitedEmail, target.email), eq(invitationsTable.status, "pending"))
      ).limit(1);
      if (existing.length > 0) {
        return fail(`تم إرسال دعوة للمستخدم "${target.name}" مسبقاً وهي قيد الانتظار.`, `An invitation for "${target.name}" is already pending.`);
      }
      await db.insert(invitationsTable).values({ companyId: context.companyId, invitedByUserId: context.userId, invitedEmail: target.email, status: "pending" });
      return ok(`تم إرسال دعوة إلى "${target.name}" (${target.email}) للانضمام إلى "${co.name}".`, `Invitation sent to "${target.name}" (${target.email}) to join "${co.name}".`);
    }

    if (name === "create_company") {
      const [company] = await db.insert(companiesTable).values({ name: args.name as string, ownerId: context.userId }).returning();
      await db.update(users).set({ companyId: company.id }).where(eq(users.id, context.userId));
      return ok(`تم إنشاء الشركة "${company.name}" بنجاح وأصبحت مالكها.`, `Company "${company.name}" created. You are now the owner.`);
    }

    if (name === "create_team") {
      if (!hasPerm("manage_teams")) return denied();
      if (!context.companyId) {
        return fail(
          "يجب أن تكون عضواً في شركة قبل إنشاء فريق.",
          "You must belong to a company before creating a team."
        );
      }
      const [team] = await db.insert(teams).values({
        name: args.name as string,
        description: (args.description as string) ?? null,
        companyId: context.companyId,
      }).returning();
      return ok(`تم إنشاء الفريق "${team.name}" بنجاح.`, `Team "${team.name}" created.`);
    }

    if (name === "update_task_status") {
      const allTasks = await db.select().from(tasks);
      const q = (args.taskTitle as string).toLowerCase();
      const found = allTasks.find(t => t.title.toLowerCase().includes(q) || q.includes(t.title.toLowerCase().split(" ")[0]));
      if (!found) return fail(`لم يتم العثور على مهمة بعنوان "${args.taskTitle}".`, `No task found matching "${args.taskTitle}".`);
      await db.update(tasks).set({ status: args.status as "todo" }).where(eq(tasks.id, found.id));
      const statusMapAr: Record<string, string> = { todo: "قيد الانتظار", in_progress: "جارية", completed: "مكتملة", overdue: "متأخرة" };
      const statusMapEn: Record<string, string> = { todo: "To Do", in_progress: "In Progress", completed: "Completed", overdue: "Overdue" };
      return ok(`تحديث حالة "${found.title}" إلى "${statusMapAr[args.status as string]}".`, `Task "${found.title}" status updated to "${statusMapEn[args.status as string]}".`);
    }

    if (name === "update_project_progress") {
      if (!hasPerm("manage_company") && !hasPerm("create_projects")) return denied();
      const allProjects = await db.select().from(projects);
      const q = (args.projectName as string).toLowerCase();
      const found = allProjects.find(p => p.name.toLowerCase().includes(q) || q.includes(p.name.split(" ")[0].toLowerCase()));
      if (!found) return fail(`لم يتم العثور على مشروع باسم "${args.projectName}".`, `No project found matching "${args.projectName}".`);
      await db.update(projects).set({ progress: args.progress as number }).where(eq(projects.id, found.id));
      return ok(`تم تحديث تقدم "${found.name}" إلى ${args.progress}%.`, `Project "${found.name}" progress updated to ${args.progress}%.`);
    }

    if (name === "list_projects") {
      const all = await db.select().from(projects);
      if (!all.length) return isAr ? "لا توجد مشاريع حالياً." : "No projects yet.";
      const statusAr: Record<string, string> = { active: "نشط", completed: "مكتمل", on_hold: "معلق", cancelled: "ملغي" };
      const statusEn: Record<string, string> = { active: "Active", completed: "Completed", on_hold: "On Hold", cancelled: "Cancelled" };
      return (isAr ? "المشاريع:\n" : "Projects:\n") + all.map(p => `• ${p.name} (${isAr ? statusAr[p.status] : statusEn[p.status]}) - ${p.progress}%`).join("\n");
    }

    if (name === "list_tasks") {
      let all = await db.select().from(tasks);
      if (args.status) all = all.filter(t => t.status === args.status);
      if (!all.length) return isAr ? "لا توجد مهام." : "No tasks found.";
      const statusAr: Record<string, string> = { todo: "قيد الانتظار", in_progress: "جارية", completed: "مكتملة", overdue: "متأخرة" };
      const statusEn: Record<string, string> = { todo: "To Do", in_progress: "In Progress", completed: "Completed", overdue: "Overdue" };
      return (isAr ? "المهام:\n" : "Tasks:\n") + all.map(t => `• ${t.title} (${isAr ? statusAr[t.status] : statusEn[t.status]})`).join("\n");
    }

    if (name === "list_users") {
      const all = await db.select().from(users);
      if (!all.length) return isAr ? "لا يوجد مستخدمون." : "No users found.";
      return (isAr ? "المستخدمون:\n" : "Users:\n") + all.map(u => `• ${u.name}${u.username ? ` (@${u.username})` : ""} - ${isAr ? (u.role === "manager" ? "مدير" : "عضو") : (u.role === "manager" ? "Manager" : "Member")} (${u.email})`).join("\n");
    }

    if (name === "list_companies") {
      const owned = await db.select().from(companiesTable).where(eq(companiesTable.ownerId, context.userId));
      if (!owned.length) return isAr ? "لا تملك أي شركات. استخدم create_company لإنشاء شركة." : "You don't own any companies yet. Use create_company to create one.";
      return (isAr ? "شركاتك:\n" : "Your companies:\n") + owned.map(c => `• ${c.name} (ID: ${c.id})`).join("\n");
    }

    if (name === "create_role") {
      if (!hasPerm("manage_roles")) return denied();
      const permissions = ((args.permissions as string[]) ?? []).filter(p => ALL_PERMISSIONS.includes(p as typeof ALL_PERMISSIONS[number]));
      const [role] = await db.insert(rolesTable).values({
        name: args.name as string,
        description: (args.description as string) ?? null,
        companyId: context.companyId ?? null,
        permissions: permissions.join(","),
      }).returning();
      return ok(
        `تم إنشاء الدور "${role.name}" بصلاحيات: ${permissions.join(", ") || "لا صلاحيات"}.`,
        `Role "${role.name}" created with permissions: ${permissions.join(", ") || "none"}.`
      );
    }

    if (name === "list_roles") {
      const allRoles = context.companyId
        ? await db.select().from(rolesTable).where(eq(rolesTable.companyId, context.companyId))
        : [];
      if (!allRoles.length) return isAr ? "لا توجد أدوار مخصصة بعد." : "No custom roles created yet.";
      return (isAr ? "الأدوار:\n" : "Roles:\n") + allRoles.map(r => `• ${r.name}: ${r.permissions || (isAr ? "بدون صلاحيات" : "no permissions")}`).join("\n");
    }

    if (name === "assign_role") {
      if (!hasPerm("manage_roles")) return denied();
      const allUsers = await db.select().from(users);
      const q = (args.userName as string).toLowerCase();
      const target = allUsers.find(u => u.name.toLowerCase().includes(q) || (u.username ?? "").toLowerCase() === q);
      if (!target) return fail(`المستخدم "${args.userName}" غير موجود.`, `User "${args.userName}" not found.`);
      const roleNameArg = (args.roleName as string).toLowerCase();
      if (roleNameArg === "none" || roleNameArg === "بدون") {
        await db.update(users).set({ customRoleId: null }).where(eq(users.id, target.id));
        return ok(`تم إزالة الدور من "${target.name}".`, `Removed role from "${target.name}".`);
      }
      const allRoles = await db.select().from(rolesTable);
      const role = allRoles.find(r => r.name.toLowerCase().includes(roleNameArg));
      if (!role) return fail(`الدور "${args.roleName}" غير موجود.`, `Role "${args.roleName}" not found.`);
      await db.update(users).set({ customRoleId: role.id }).where(eq(users.id, target.id));
      return ok(`تم تعيين الدور "${role.name}" للمستخدم "${target.name}".`, `Role "${role.name}" assigned to "${target.name}".`);
    }

    return fail("أمر غير معروف.", "Unknown command.");
  } catch (err: unknown) {
    return fail(`خطأ: ${err instanceof Error ? err.message : String(err)}`, `Error: ${err instanceof Error ? err.message : String(err)}`);
  }
}

assistantRouter.post("/", async (req: Request, res: Response) => {
  const { messages, lang } = req.body as { messages?: ChatMessage[]; lang?: string };
  if (!Array.isArray(messages)) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }

  const userId: number | undefined = req.session?.userId;
  let companyId: number | null = null;
  let userName = "المستخدم";
  let userRole = "member";
  let userPermissions: string[] = [];

  if (userId) {
    try {
      const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (u) {
        companyId = u.companyId ?? null;
        userName = u.name;
        userRole = u.role ?? "member";
        if (u.role === "manager") {
          userPermissions = [...ALL_PERMISSIONS];
        } else if (u.customRoleId) {
          const [cr] = await db.select().from(rolesTable).where(eq(rolesTable.id, u.customRoleId)).limit(1);
          userPermissions = cr?.permissions ? cr.permissions.split(",").filter(Boolean) : [];
        }
      }
    } catch {}
  }

  const context = { userId: userId ?? 0, companyId, lang: lang ?? "ar", userRole, userPermissions };
  const isAr = context.lang !== "en";

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  if (!GEMINI_API_KEY) {
    const errMsg = (lang ?? "ar") !== "en"
      ? "مفتاح Gemini غير مُعدّ. أضف GEMINI_API_KEY إلى المتغيرات البيئية."
      : "Gemini API key is not configured. Set GEMINI_API_KEY in your environment.";
    res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
    res.end();
    return;
  }

  const companyContext = companyId
    ? (isAr ? `المستخدم الحالي "${userName}" ينتمي إلى الشركة ذات المعرف ${companyId}.` : `Current user "${userName}" belongs to company ID ${companyId}.`)
    : (isAr ? `المستخدم الحالي "${userName}" لا ينتمي لأي شركة بعد.` : `Current user "${userName}" is not in a company yet.`);

  const roleLabel = isAr
    ? (userRole === "manager" ? "مدير عام (لديه كامل الصلاحيات)" : `عضو — صلاحياته: ${userPermissions.length > 0 ? userPermissions.join(", ") : "لا صلاحيات إدارية"}`)
    : (userRole === "manager" ? "Admin/Manager (has all permissions)" : `Member — permissions: ${userPermissions.length > 0 ? userPermissions.join(", ") : "no admin permissions"}`);

  const systemPrompt = isAr
    ? `أنت مساعد ذكي لنظام MASAR لإدارة المشاريع والفرق. تجيب باللغة العربية فقط.
${companyContext}
دور المستخدم الحالي: ${roleLabel}

هيكل الصلاحيات:
- المدير العام: لديه كامل الصلاحيات وقادر على كل الإجراءات
- مدير المشروع (دور مخصص): صلاحياته محددة بما تم تعيينه له
- العضو العادي: لا يمكنه إنشاء مشاريع أو فرق أو أدوار أو إضافة مستخدمين

مهم: تحقق دائماً من صلاحيات المستخدم قبل تنفيذ أي إجراء حساس. إذا طلب المستخدم شيئاً خارج صلاحياته، أخبره بذلك بوضوح.

يمكنك:
- إنشاء مشاريع ومهام وفرق وشركات (حسب الصلاحيات)
- دعوة مستخدمين موجودين للانضمام للشركة — invite_user
- إضافة مستخدمين جدد (للمدير فقط) — add_user
- إنشاء أدوار مخصصة — create_role (يتطلب manage_roles)
- تعيين دور لمستخدم — assign_role (يتطلب manage_roles)
- تحديث حالة المهام ونسبة تقدم المشاريع
- عرض قوائم المشاريع والمهام والمستخدمين والشركات والأدوار
كن موجزاً ومباشراً.`
    : `You are the MASAR AI assistant for project and team management. Reply in English only.
${companyContext}
Current user role: ${roleLabel}

Permission hierarchy:
- Admin/Manager: has all permissions, can perform any action
- Project Manager (custom role): limited to assigned permissions only
- Regular Member: cannot create projects, teams, roles, or add users

Important: Always respect the user's role and permissions. If they request something outside their permissions, clearly explain what they cannot do and why.

You can:
- Create projects, tasks, teams, companies (subject to permissions)
- Invite existing users to join the company — invite_user
- Add brand new users (Admin only) — add_user
- Create custom roles — create_role (requires manage_roles)
- Assign roles to users — assign_role (requires manage_roles)
- Update task statuses and project progress
- List projects, tasks, users, companies, and roles
Be concise and direct.`;

  const chatMessages: Parameters<typeof openai.chat.completions.create>[0]["messages"] = [
    { role: "system", content: systemPrompt },
    ...messages,
  ];

  try {
    let continueLoop = true;
    const toolResultMessages: typeof chatMessages = [];

    while (continueLoop) {
      const response = await openai.chat.completions.create({
        model: GEMINI_MODEL,
        max_completion_tokens: 4096,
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
              const result = await executeTool(tc.function.name, args, context);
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
    const errMsg = isAr ? "حدث خطأ في الاتصال بالذكاء الاصطناعي" : "AI connection error. Please try again.";
    res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
    res.end();
  }
});
