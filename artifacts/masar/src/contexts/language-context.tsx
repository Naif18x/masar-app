import React, { createContext, useContext, useEffect, useState } from "react";

export type Lang = "ar" | "en";

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  dir: "rtl" | "ltr";
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const translations: Record<string, Record<Lang, string>> = {
  // Navigation
  "nav.dashboard":    { ar: "لوحة التحكم",   en: "Dashboard" },
  "nav.projects":     { ar: "المشاريع",        en: "Projects" },
  "nav.tasks":        { ar: "المهام",           en: "Tasks" },
  "nav.teams":        { ar: "الفرق",           en: "Teams" },
  "nav.users":        { ar: "المستخدمون",      en: "Users" },
  "nav.notifications":{ ar: "الإشعارات",      en: "Notifications" },
  "nav.invitations":  { ar: "الدعوات",         en: "Invitations" },
  "nav.search":       { ar: "بحث...",           en: "Search..." },

  // Auth
  "auth.login":           { ar: "تسجيل الدخول",       en: "Sign In" },
  "auth.register":        { ar: "إنشاء حساب جديد",    en: "Create Account" },
  "auth.logout":          { ar: "تسجيل الخروج",       en: "Sign Out" },
  "auth.email":           { ar: "البريد الإلكتروني",  en: "Email" },
  "auth.password":        { ar: "كلمة المرور",        en: "Password" },
  "auth.confirm_password":{ ar: "تأكيد كلمة المرور", en: "Confirm Password" },
  "auth.fullname":        { ar: "الاسم الكامل",       en: "Full Name" },
  "auth.username":        { ar: "اسم المستخدم",       en: "Username" },
  "auth.login_subtitle":  { ar: "أدخل بياناتك للوصول إلى حسابك", en: "Enter your credentials to access your account" },
  "auth.register_subtitle":{ ar: "أنشئ حسابك للانضمام إلى فريق العمل", en: "Create your account to join the team" },
  "auth.no_account":      { ar: "ليس لديك حساب؟",    en: "Don't have an account?" },
  "auth.have_account":    { ar: "لديك حساب بالفعل؟", en: "Already have an account?" },
  "auth.create_account":  { ar: "إنشاء حساب جديد",   en: "Create new account" },
  "auth.sign_in":         { ar: "تسجيل الدخول",       en: "Sign In" },
  "auth.creating":        { ar: "جاري الإنشاء...",    en: "Creating..." },
  "auth.signing_in":      { ar: "جاري الدخول...",     en: "Signing in..." },
  "auth.demo_account":    { ar: "حساب تجريبي:",       en: "Demo account:" },
  "auth.email_placeholder":{ ar: "example@company.com", en: "example@company.com" },
  "auth.name_placeholder": { ar: "محمد أحمد",         en: "John Smith" },
  "auth.pass_placeholder":  { ar: "6 أحرف على الأقل", en: "At least 6 characters" },
  "auth.confirm_placeholder":{ ar: "أعد كتابة كلمة المرور", en: "Re-enter your password" },
  "auth.username_hint":   { ar: "حروف إنجليزية صغيرة وأرقام و . و _ و - فقط", en: "Lowercase letters, numbers, . _ - only" },
  "auth.system":          { ar: "نظام إدارة المشاريع والفرق", en: "Project & Team Management System" },

  // Common
  "common.save":        { ar: "حفظ التغييرات",  en: "Save Changes" },
  "common.saving":      { ar: "جاري الحفظ...",   en: "Saving..." },
  "common.cancel":      { ar: "إلغاء",           en: "Cancel" },
  "common.create":      { ar: "إنشاء",           en: "Create" },
  "common.edit":        { ar: "تعديل",           en: "Edit" },
  "common.delete":      { ar: "حذف",             en: "Delete" },
  "common.loading":     { ar: "جاري التحميل...", en: "Loading..." },
  "common.no_data":     { ar: "لا توجد بيانات", en: "No data found" },
  "common.available":   { ar: "متاح",            en: "Available" },
  "common.taken":       { ar: "مأخوذ",           en: "Taken" },
  "common.checking":    { ar: "جاري التحقق...", en: "Checking..." },
  "common.role_manager":{ ar: "مدير",            en: "Manager" },
  "common.role_member": { ar: "عضو",             en: "Member" },
  "common.send":        { ar: "إرسال",           en: "Send" },
  "common.sending":     { ar: "جاري الإرسال...",  en: "Sending..." },
  "common.accept":      { ar: "قبول",            en: "Accept" },
  "common.decline":     { ar: "رفض",             en: "Decline" },
  "common.pending":     { ar: "في الانتظار",     en: "Pending" },
  "common.accepted":    { ar: "مقبولة",          en: "Accepted" },
  "common.declined":    { ar: "مرفوضة",          en: "Declined" },
  "common.actions":     { ar: "الإجراءات",       en: "Actions" },
  "common.search":      { ar: "بحث",             en: "Search" },
  "common.filter":      { ar: "تصفية",           en: "Filter" },
  "common.all":         { ar: "الكل",            en: "All" },
  "common.status":      { ar: "الحالة",          en: "Status" },
  "common.priority":    { ar: "الأولوية",        en: "Priority" },
  "common.date":        { ar: "التاريخ",         en: "Date" },
  "common.name":        { ar: "الاسم",           en: "Name" },
  "common.description": { ar: "الوصف",           en: "Description" },
  "common.progress":    { ar: "التقدم",          en: "Progress" },
  "common.members":     { ar: "الأعضاء",         en: "Members" },
  "common.team":        { ar: "الفريق",          en: "Team" },
  "common.projects":    { ar: "المشاريع",        en: "Projects" },
  "common.tasks":       { ar: "المهام",          en: "Tasks" },
  "common.add":         { ar: "إضافة",           en: "Add" },
  "common.new":         { ar: "جديد",            en: "New" },
  "common.back":        { ar: "رجوع",            en: "Back" },
  "common.view":        { ar: "عرض",             en: "View" },

  // Dashboard
  "dashboard.title":           { ar: "لوحة التحكم",       en: "Dashboard" },
  "dashboard.subtitle":        { ar: "نظرة عامة على المشاريع والمهام والأداء", en: "Overview of projects, tasks, and performance" },
  "dashboard.welcome":         { ar: "مرحباً",             en: "Welcome" },
  "dashboard.total_projects":  { ar: "إجمالي المشاريع",   en: "Total Projects" },
  "dashboard.total_tasks":     { ar: "إجمالي المهام",     en: "Total Tasks" },
  "dashboard.completed":       { ar: "مكتملة",             en: "Completed" },
  "dashboard.total":           { ar: "إجمالية",            en: "Total" },
  "dashboard.in_progress":     { ar: "جارية",              en: "In Progress" },
  "dashboard.pending":         { ar: "معلقة",              en: "Pending" },
  "dashboard.overdue":         { ar: "متأخر",              en: "Overdue" },
  "dashboard.overdue_tasks":   { ar: "مهام متأخرة",       en: "Overdue Tasks" },
  "dashboard.needs_attention": { ar: "تحتاج انتباه",      en: "Needs attention" },
  "dashboard.team_members":    { ar: "أعضاء الفريق",      en: "Team Members" },
  "dashboard.recent_projects": { ar: "المشاريع الحديثة",  en: "Recent Projects" },
  "dashboard.recent_activity": { ar: "النشاط الأخير",     en: "Recent Activity" },
  "dashboard.no_activity":     { ar: "لا يوجد نشاط حديث", en: "No recent activity" },
  "dashboard.tasks_by_status": { ar: "توزيع حالات المهام", en: "Task Status Distribution" },
  "dashboard.team_performance":{ ar: "أداء الفريق",       en: "Team Performance" },
  "dashboard.completion_rate": { ar: "معدل الإنجاز",      en: "Completion Rate" },

  // Projects
  "projects.title":       { ar: "المشاريع",           en: "Projects" },
  "projects.new":         { ar: "مشروع جديد",         en: "New Project" },
  "projects.all":         { ar: "كل المشاريع",        en: "All Projects" },
  "projects.active":      { ar: "نشط",                en: "Active" },
  "projects.completed":   { ar: "مكتمل",              en: "Completed" },
  "projects.on_hold":     { ar: "موقوف",              en: "On Hold" },
  "projects.deadline":    { ar: "الموعد النهائي",     en: "Deadline" },
  "projects.no_projects": { ar: "لا توجد مشاريع",    en: "No projects found" },
  "projects.view_all":    { ar: "عرض الكل",           en: "View All" },

  // Tasks
  "tasks.title":     { ar: "المهام",      en: "Tasks" },
  "tasks.new":       { ar: "مهمة جديدة", en: "New Task" },
  "tasks.todo":      { ar: "قيد الانتظار",en: "To Do" },
  "tasks.doing":     { ar: "جارية",       en: "In Progress" },
  "tasks.done":      { ar: "مكتملة",      en: "Done" },
  "tasks.high":      { ar: "عالية",       en: "High" },
  "tasks.medium":    { ar: "متوسطة",      en: "Medium" },
  "tasks.low":       { ar: "منخفضة",     en: "Low" },
  "tasks.assignee":  { ar: "المسند إليه", en: "Assignee" },
  "tasks.due_date":  { ar: "تاريخ التسليم",en: "Due Date" },
  "tasks.no_tasks":  { ar: "لا توجد مهام", en: "No tasks found" },

  // Teams
  "teams.title":      { ar: "الفرق",       en: "Teams" },
  "teams.new":        { ar: "فريق جديد",   en: "New Team" },
  "teams.no_teams":   { ar: "لا توجد فرق", en: "No teams found" },

  // Users
  "users.title":     { ar: "المستخدمون",   en: "Users" },
  "users.new":       { ar: "مستخدم جديد", en: "New User" },
  "users.no_users":  { ar: "لا يوجد مستخدمون", en: "No users found" },
  "users.role":      { ar: "الدور",        en: "Role" },

  // Notifications
  "notifications.title":    { ar: "الإشعارات",         en: "Notifications" },
  "notifications.mark_read":{ ar: "تعليم كمقروء",     en: "Mark as read" },
  "notifications.no_notifs":{ ar: "لا توجد إشعارات",  en: "No notifications" },
  "notifications.unread":   { ar: "غير مقروء",         en: "Unread" },
  "notifications.all":      { ar: "الكل",              en: "All" },

  // Profile
  "profile.title":          { ar: "الملف الشخصي",            en: "Profile" },
  "profile.personal_info":  { ar: "المعلومات الشخصية",       en: "Personal Information" },
  "profile.personal_desc":  { ar: "تحديث اسمك وبريدك الإلكتروني وصورتك الشخصية", en: "Update your name, email, and profile picture" },
  "profile.change_password":{ ar: "تغيير كلمة المرور",       en: "Change Password" },
  "profile.subtitle":       { ar: "إدارة معلومات حسابك الشخصية", en: "Manage your personal account information" },
  "profile.info_title":     { ar: "المعلومات الشخصية",       en: "Personal Information" },
  "profile.info_desc":      { ar: "تحديث اسمك وبريدك الإلكتروني وصورتك الشخصية", en: "Update your name, email, and profile picture" },
  "profile.change_photo":   { ar: "تغيير الصورة",            en: "Change Photo" },
  "profile.remove_photo":   { ar: "حذف الصورة",              en: "Remove Photo" },
  "profile.photo_hint":     { ar: "JPG, PNG, GIF — حتى 2MB", en: "JPG, PNG, GIF — up to 2MB" },
  "profile.fullname":       { ar: "الاسم الكامل",            en: "Full Name" },
  "profile.username_label": { ar: "اسم المستخدم",            en: "Username" },
  "profile.email":          { ar: "البريد الإلكتروني",       en: "Email" },
  "profile.success":        { ar: "تم تحديث الملف الشخصي بنجاح", en: "Profile updated successfully" },
  "profile.password_title": { ar: "تغيير كلمة المرور",       en: "Change Password" },
  "profile.password_desc":  { ar: "تأكد من استخدام كلمة مرور قوية وآمنة", en: "Make sure to use a strong and secure password" },
  "profile.current_pass":   { ar: "كلمة المرور الحالية",     en: "Current Password" },
  "profile.new_pass":       { ar: "كلمة المرور الجديدة",     en: "New Password" },
  "profile.confirm_pass":   { ar: "تأكيد كلمة المرور الجديدة", en: "Confirm New Password" },
  "profile.pass_success":   { ar: "تم تغيير كلمة المرور بنجاح", en: "Password changed successfully" },
  "profile.change_pass":    { ar: "تغيير كلمة المرور",       en: "Change Password" },
  "profile.changing":       { ar: "جاري التغيير...",          en: "Changing..." },
  "profile.account_info":   { ar: "معلومات الحساب",          en: "Account Info" },
  "profile.account_id":     { ar: "معرّف الحساب",            en: "Account ID" },
  "profile.role":           { ar: "الدور",                   en: "Role" },

  // Invitations
  "invitations.title":         { ar: "الدعوات",                    en: "Invitations" },
  "invitations.subtitle":      { ar: "إدارة دعوات الانضمام للشركات وإرسال دعوات للأعضاء", en: "Manage company join invitations and send invites to members" },
  "invitations.incoming_title":{ ar: "دعوات واردة",               en: "Incoming Invitations" },
  "invitations.incoming_desc": { ar: "دعوات الانضمام إلى الشركات الواردة إليك", en: "Company join invitations sent to you" },
  "invitations.no_incoming":   { ar: "لا توجد دعوات حتى الآن",   en: "No invitations yet" },
  "invitations.send_title":    { ar: "إرسال دعوة",                en: "Send Invitation" },
  "invitations.send_desc":     { ar: "ادعُ شخصاً للانضمام إلى شركتك عن طريق بريده الإلكتروني أو اسم مستخدمه", en: "Invite someone to your company by email or @username" },
  "invitations.send_input":    { ar: "البريد الإلكتروني أو @اسم_المستخدم", en: "Email or @username" },
  "invitations.outgoing_title":{ ar: "الدعوات المرسلة",           en: "Sent Invitations" },
  "invitations.outgoing_desc": { ar: "متابعة حالة الدعوات التي أرسلتها", en: "Track the status of invitations you sent" },
  "invitations.no_outgoing":   { ar: "لم ترسل أي دعوات بعد",     en: "You haven't sent any invitations yet" },
  "invitations.from":          { ar: "دعوة من",                    en: "Invited by" },
  "invitations.no_company":    { ar: "لست منضماً لأي شركة حتى الآن", en: "You're not part of any company yet" },
  "invitations.no_company_hint":{ ar: "انتظر دعوة من مدير شركة للانضمام إليها", en: "Wait for an invitation from a company owner to join" },
  "invitations.company":       { ar: "شركة",                       en: "Company" },
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    return (localStorage.getItem("masar_lang") as Lang) ?? "ar";
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("masar_lang", l);
  };

  const dir: "rtl" | "ltr" = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.setAttribute("dir", dir);
    document.documentElement.setAttribute("lang", lang);
  }, [dir, lang]);

  const t = (key: string): string => {
    return translations[key]?.[lang] ?? translations[key]?.ar ?? key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, dir }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
