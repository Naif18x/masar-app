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
  "auth.account_type":    { ar: "نوع الحساب",                   en: "Account Type" },
  "auth.account_manager": { ar: "مدير شركة",                    en: "Company Manager" },
  "auth.account_manager_desc": { ar: "أنشئ شركتك وادعُ فريقك", en: "Create your company & invite team" },
  "auth.account_member":  { ar: "موظف / عضو",                   en: "Employee / Member" },
  "auth.account_member_desc": { ar: "انضم لشركة عبر دعوة",      en: "Join a company via invitation" },
  "auth.company_name":    { ar: "اسم الشركة",                    en: "Company Name" },
  "auth.company_name_placeholder": { ar: "شركة مسار للتقنية", en: "MASAR Tech Co." },
  "auth.company_required":{ ar: "اسم الشركة مطلوب لحساب المدير", en: "Company name is required for manager accounts" },
  "auth.member_invite_note": { ar: "بعد إنشاء الحساب، ستحتاج إلى دعوة من مدير شركة لتنضم إلى فريقهم.", en: "After registration, you'll need an invitation from a company manager to join their team." },

  // Common
  "common.save":             { ar: "حفظ التغييرات",  en: "Save Changes" },
  "common.saving":           { ar: "جاري الحفظ...",   en: "Saving..." },
  "common.cancel":           { ar: "إلغاء",           en: "Cancel" },
  "common.create":           { ar: "إنشاء",           en: "Create" },
  "common.creating":         { ar: "جاري الإنشاء...", en: "Creating..." },
  "common.edit":             { ar: "تعديل",           en: "Edit" },
  "common.delete":           { ar: "حذف",             en: "Delete" },
  "common.loading":          { ar: "جاري التحميل...", en: "Loading..." },
  "common.no_data":          { ar: "لا توجد بيانات",  en: "No data found" },
  "common.available":        { ar: "متاح",            en: "Available" },
  "common.taken":            { ar: "مأخوذ",           en: "Taken" },
  "common.checking":         { ar: "جاري التحقق...",  en: "Checking..." },
  "common.role_manager":     { ar: "مدير",            en: "Manager" },
  "common.role_member":      { ar: "عضو",             en: "Member" },
  "common.member":           { ar: "عضو",             en: "Member" },
  "common.no_permission":    { ar: "لا تملك الصلاحية لهذا الإجراء", en: "You don't have permission for this action" },
  "common.none":             { ar: "بدون دور",        en: "None" },
  "common.send":             { ar: "إرسال",           en: "Send" },
  "common.sending":          { ar: "جاري الإرسال...", en: "Sending..." },
  "common.accept":           { ar: "قبول",            en: "Accept" },
  "common.decline":          { ar: "رفض",             en: "Decline" },
  "common.pending":          { ar: "في الانتظار",     en: "Pending" },
  "common.accepted":         { ar: "مقبولة",          en: "Accepted" },
  "common.declined":         { ar: "مرفوضة",          en: "Declined" },
  "common.actions":          { ar: "الإجراءات",       en: "Actions" },
  "common.search":           { ar: "بحث",             en: "Search" },
  "common.filter":           { ar: "تصفية",           en: "Filter" },
  "common.all":              { ar: "الكل",            en: "All" },
  "common.status":           { ar: "الحالة",          en: "Status" },
  "common.priority":         { ar: "الأولوية",        en: "Priority" },
  "common.priority_low":     { ar: "منخفض",           en: "Low" },
  "common.priority_medium":  { ar: "متوسط",           en: "Medium" },
  "common.priority_high":    { ar: "عالي",            en: "High" },
  "common.priority_critical":{ ar: "حرج",             en: "Critical" },
  "common.date":             { ar: "التاريخ",         en: "Date" },
  "common.name":             { ar: "الاسم",           en: "Name" },
  "common.description":      { ar: "الوصف",           en: "Description" },
  "common.progress":         { ar: "التقدم",          en: "Progress" },
  "common.members":          { ar: "الأعضاء",         en: "Members" },
  "common.team":             { ar: "الفريق",          en: "Team" },
  "common.projects":         { ar: "المشاريع",        en: "Projects" },
  "common.tasks":            { ar: "المهام",          en: "Tasks" },
  "common.add":              { ar: "إضافة",           en: "Add" },
  "common.new":              { ar: "جديد",            en: "New" },
  "common.back":             { ar: "رجوع",            en: "Back" },
  "common.view":             { ar: "عرض",             en: "View" },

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
  "projects.title":           { ar: "المشاريع",                       en: "Projects" },
  "projects.subtitle":        { ar: "إدارة ومتابعة جميع المشاريع",    en: "Manage and track all projects" },
  "projects.new":             { ar: "مشروع جديد",                     en: "New Project" },
  "projects.all":             { ar: "كل المشاريع",                    en: "All Projects" },
  "projects.active":          { ar: "نشط",                            en: "Active" },
  "projects.completed":       { ar: "مكتمل",                          en: "Completed" },
  "projects.on_hold":         { ar: "موقوف",                          en: "On Hold" },
  "projects.deadline":        { ar: "الموعد النهائي",                 en: "Deadline" },
  "projects.end_date":        { ar: "تاريخ الانتهاء",                 en: "End Date" },
  "projects.no_projects":     { ar: "لا توجد مشاريع",                 en: "No projects found" },
  "projects.no_projects_hint":{ ar: "ابدأ بإنشاء مشروع جديد",        en: "Start by creating a new project" },
  "projects.view_all":        { ar: "عرض الكل",                       en: "View All" },
  "projects.status_active":   { ar: "نشط",                            en: "Active" },
  "projects.status_completed":{ ar: "مكتمل",                          en: "Completed" },
  "projects.status_on_hold":  { ar: "معلق",                           en: "On Hold" },
  "projects.status_cancelled":{ ar: "ملغي",                           en: "Cancelled" },
  "projects.create_title":    { ar: "إنشاء مشروع جديد",              en: "Create New Project" },
  "projects.name_label":      { ar: "اسم المشروع",                    en: "Project Name" },
  "projects.name_placeholder":{ ar: "أدخل اسم المشروع",              en: "Enter project name" },
  "projects.desc_placeholder":{ ar: "وصف المشروع (اختياري)",          en: "Project description (optional)" },
  "projects.create_success":  { ar: "تم إنشاء المشروع بنجاح",        en: "Project created successfully" },
  "projects.create_error":    { ar: "فشل إنشاء المشروع",             en: "Failed to create project" },
  "projects.delete_success":  { ar: "تم حذف المشروع",                en: "Project deleted" },

  // Tasks
  "tasks.title":              { ar: "المهام",                         en: "Tasks" },
  "tasks.subtitle":           { ar: "إدارة ومتابعة جميع المهام",      en: "Manage and track all tasks" },
  "tasks.new":                { ar: "مهمة جديدة",                     en: "New Task" },
  "tasks.todo":               { ar: "قيد الانتظار",                   en: "To Do" },
  "tasks.doing":              { ar: "جارية",                          en: "In Progress" },
  "tasks.done":               { ar: "مكتملة",                         en: "Done" },
  "tasks.high":               { ar: "عالية",                          en: "High" },
  "tasks.medium":             { ar: "متوسطة",                         en: "Medium" },
  "tasks.low":                { ar: "منخفضة",                         en: "Low" },
  "tasks.assignee":           { ar: "المسند إليه",                    en: "Assignee" },
  "tasks.due_date":           { ar: "تاريخ التسليم",                  en: "Due Date" },
  "tasks.no_tasks":           { ar: "لا توجد مهام",                   en: "No tasks found" },
  "tasks.project_label":      { ar: "المشروع",                        en: "Project" },
  "tasks.assignee_label":     { ar: "المسند إليه",                    en: "Assignee" },
  "tasks.due_label":          { ar: "الموعد",                         en: "Due" },
  "tasks.title_label":        { ar: "عنوان المهمة",                   en: "Task Title" },
  "tasks.title_placeholder":  { ar: "أدخل عنوان المهمة",             en: "Enter task title" },
  "tasks.desc_placeholder":   { ar: "وصف المهمة (اختياري)",           en: "Task description (optional)" },
  "tasks.select_project":     { ar: "اختر مشروع",                    en: "Select project" },
  "tasks.select_member":      { ar: "اختر عضو",                      en: "Select member" },
  "tasks.select_team":        { ar: "اختر فريقاً",                   en: "Select team" },
  "tasks.team_label":         { ar: "الفريق",                         en: "Team" },
  "tasks.assignees_label":    { ar: "الأعضاء المسند إليهم",          en: "Assignees" },
  "tasks.no_members":         { ar: "لا يوجد أعضاء متاحون",          en: "No members available" },
  "tasks.selected":           { ar: "محدد",                           en: "selected" },
  "tasks.assign_mode_label":  { ar: "نمط الإسناد",                   en: "Assignment mode" },
  "tasks.assign_mode_one":    { ar: "عضو واحد",                       en: "One member" },
  "tasks.assign_mode_multiple":{ ar: "عدة أعضاء",                     en: "Multiple members" },
  "tasks.assign_mode_team":   { ar: "فريق",                           en: "Team" },
  "tasks.create_title":       { ar: "إنشاء مهمة جديدة",             en: "Create New Task" },
  "tasks.create_success":     { ar: "تم إنشاء المهمة بنجاح",        en: "Task created successfully" },
  "tasks.create_error":       { ar: "فشل إنشاء المهمة",             en: "Failed to create task" },
  "tasks.delete_success":     { ar: "تم حذف المهمة",                en: "Task deleted" },

  // Teams
  "teams.title":              { ar: "الفرق",                          en: "Teams" },
  "teams.subtitle":           { ar: "إدارة فرق العمل وأعضائها",      en: "Manage teams and their members" },
  "teams.new":                { ar: "فريق جديد",                      en: "New Team" },
  "teams.no_teams":           { ar: "لا توجد فرق",                   en: "No teams found" },
  "teams.no_members":         { ar: "لا يوجد أعضاء",                 en: "No members" },
  "teams.name_label":         { ar: "اسم الفريق",                    en: "Team Name" },
  "teams.name_placeholder":   { ar: "أدخل اسم الفريق",              en: "Enter team name" },
  "teams.desc_placeholder":   { ar: "وصف الفريق (اختياري)",          en: "Team description (optional)" },
  "teams.create_title":       { ar: "إنشاء فريق جديد",              en: "Create New Team" },
  "teams.create_success":     { ar: "تم إنشاء الفريق بنجاح",        en: "Team created successfully" },
  "teams.create_error":       { ar: "فشل إنشاء الفريق",             en: "Failed to create team" },
  "teams.delete_success":     { ar: "تم حذف الفريق",                en: "Team deleted" },

  // Users
  "users.title":              { ar: "المستخدمون",                     en: "Users" },
  "users.subtitle":           { ar: "إدارة أعضاء الفريق وأدوارهم",   en: "Manage team members and their roles" },
  "users.new":                { ar: "مستخدم جديد",                    en: "New User" },
  "users.no_users":           { ar: "لا يوجد مستخدمون",              en: "No users found" },
  "users.role":               { ar: "الدور",                          en: "Role" },
  "users.add_title":          { ar: "إضافة مستخدم جديد",             en: "Add New User" },
  "users.add":                { ar: "إضافة",                          en: "Add" },
  "users.adding":             { ar: "جاري الإضافة...",               en: "Adding..." },
  "users.add_success":        { ar: "تم إضافة المستخدم بنجاح",      en: "User added successfully" },
  "users.add_error":          { ar: "فشل إضافة المستخدم",           en: "Failed to add user" },
  "users.delete_success":     { ar: "تم حذف المستخدم",              en: "User deleted" },
  "users.kick_success":       { ar: "تمت إزالة المستخدم من الشركة", en: "User removed from the company" },
  "users.kick_error":         { ar: "تعذرت إزالة المستخدم",         en: "Could not remove user" },
  "users.kick_confirm_title": { ar: "إزالة المستخدم من الشركة؟",    en: "Remove user from the company?" },
  "users.kick_confirm_desc":  { ar: "سيتم إخراج {name} من هذه الشركة. لن يتم حذف الحساب — يمكنه الانضمام إلى شركة أخرى لاحقاً.", en: "{name} will be removed from this company. Their account will not be deleted — they can join another company later." },
  "users.kick_confirm_button":{ ar: "إزالة",                          en: "Remove" },
  "users.name_placeholder":   { ar: "أدخل الاسم الكامل",            en: "Enter full name" },
  "users.select_team":        { ar: "اختر فريق",                    en: "Select team" },

  // Notifications
  "notifications.title":              { ar: "الإشعارات",                          en: "Notifications" },
  "notifications.subtitle_unread":    { ar: "لديك {n} إشعار غير مقروء",          en: "You have {n} unread notification(s)" },
  "notifications.subtitle_all_read":  { ar: "جميع الإشعارات مقروءة",             en: "All notifications are read" },
  "notifications.new_badge":          { ar: "جديد",                               en: "new" },
  "notifications.mark_read":          { ar: "تحديد كمقروء",                       en: "Mark as read" },
  "notifications.marked_read":        { ar: "تم تحديد الإشعار كمقروء",           en: "Notification marked as read" },
  "notifications.no_notifs":          { ar: "لا توجد إشعارات",                    en: "No notifications" },
  "notifications.unread":             { ar: "غير مقروء",                          en: "Unread" },
  "notifications.all":                { ar: "الكل",                               en: "All" },
  "notifications.type_task_assigned": { ar: "مهمة مسندة",                        en: "Task Assigned" },
  "notifications.type_task_updated":  { ar: "تحديث مهمة",                        en: "Task Updated" },
  "notifications.type_project_updated":{ ar: "تحديث مشروع",                      en: "Project Updated" },
  "notifications.type_deadline_reminder":{ ar: "تذكير موعد",                     en: "Deadline Reminder" },
  "notifications.type_comment_added": { ar: "تعليق جديد",                        en: "New Comment" },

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
  "profile.saving":              { ar: "جاري الحفظ...",                      en: "Saving..." },
  "profile.changing":            { ar: "جاري التغيير...",                  en: "Changing..." },
  "profile.pass_placeholder":    { ar: "6 أحرف على الأقل",                 en: "At least 6 characters" },
  "profile.confirm_placeholder": { ar: "أعد كتابة كلمة المرور الجديدة",   en: "Re-enter new password" },
  "profile.account_info":        { ar: "معلومات الحساب",                   en: "Account Info" },
  "profile.account_id":          { ar: "معرّف الحساب",                     en: "Account ID" },
  "profile.role":                { ar: "الدور",                            en: "Role" },
  "profile.danger_zone":         { ar: "منطقة الخطر",                      en: "Danger Zone" },
  "profile.delete_desc":         { ar: "حذف حسابك نهائياً. لا يمكن التراجع عن هذا الإجراء.", en: "Permanently delete your account. This cannot be undone." },
  "profile.delete_account":      { ar: "حذف الحساب",                       en: "Delete Account" },
  "profile.delete_confirm_title":{ ar: "تأكيد حذف الحساب",                 en: "Confirm Account Deletion" },
  "profile.delete_confirm_desc": { ar: "سيتم حذف حسابك بشكل نهائي. أدخل كلمة المرور للتأكيد.", en: "Your account will be permanently deleted. Enter your password to confirm." },
  "profile.current_password":    { ar: "كلمة المرور الحالية",              en: "Current Password" },
  "profile.delete_password_required": { ar: "كلمة المرور مطلوبة",          en: "Password is required" },
  "profile.delete_success":      { ar: "تم حذف الحساب",                    en: "Account deleted" },
  "profile.delete_error":        { ar: "تعذر حذف الحساب",                  en: "Could not delete account" },
  "profile.error_file_size":     { ar: "حجم الصورة يجب أن يكون أقل من 2 ميجابايت", en: "Image must be less than 2MB" },
  "profile.error_username_taken":{ ar: "اسم المستخدم مأخوذ",              en: "Username is already taken" },
  "profile.error_update":        { ar: "خطأ في التحديث",                   en: "Update failed" },
  "profile.error_pass_no_match": { ar: "كلمتا المرور الجديدتان غير متطابقتين", en: "New passwords do not match" },
  "profile.error_pass_short":    { ar: "كلمة المرور يجب أن تكون 6 أحرف على الأقل", en: "Password must be at least 6 characters" },
  "profile.error_pass_change":   { ar: "خطأ في تغيير كلمة المرور",        en: "Failed to change password" },

  // Invitations
  "invitations.title":         { ar: "الدعوات",                    en: "Invitations" },
  "invitations.subtitle":      { ar: "إدارة دعوات الانضمام للشركات وإرسال دعوات للأعضاء", en: "Manage company join invitations and send invites to members" },
  "invitations.incoming_title":{ ar: "دعوات واردة",               en: "Incoming Invitations" },
  "invitations.incoming_desc": { ar: "دعوات الانضمام إلى الشركات الواردة إليك", en: "Company join invitations sent to you" },
  "invitations.no_incoming":   { ar: "لا توجد دعوات حتى الآن",   en: "No invitations yet" },
  "invitations.send_title":    { ar: "إرسال دعوة",                en: "Send Invitation" },
  "invitations.send_desc":     { ar: "ادعُ شخصاً للانضمام إلى شركتك عن طريق بريده الإلكتروني أو اسم مستخدمه", en: "Invite someone to your company by email or @username" },
  "invitations.switch_active_hint": { ar: "الدعوات تُرسل من الشركة النشطة. بدّل الشركة النشطة من صفحة الشركات للإرسال من شركة أخرى.", en: "Invitations are sent from your active company. Switch the active company on the Companies page to invite from a different one." },
  "invitations.inviting_to":   { ar: "الدعوة إلى:",                                                          en: "Inviting to:" },
  "invitations.send_input":    { ar: "البريد الإلكتروني أو @اسم_المستخدم", en: "Email or @username" },
  "invitations.outgoing_title":{ ar: "الدعوات المرسلة",           en: "Sent Invitations" },
  "invitations.outgoing_desc": { ar: "متابعة حالة الدعوات التي أرسلتها", en: "Track the status of invitations you sent" },
  "invitations.no_outgoing":   { ar: "لم ترسل أي دعوات بعد",     en: "You haven't sent any invitations yet" },
  "invitations.from":          { ar: "دعوة من",                    en: "Invited by" },
  "invitations.no_company":    { ar: "لست منضماً لأي شركة حتى الآن", en: "You're not part of any company yet" },
  "invitations.no_company_hint":{ ar: "انتظر دعوة من مدير شركة للانضمام إليها", en: "Wait for an invitation from a company owner to join" },
  "invitations.company":       { ar: "شركة",                       en: "Company" },

  // Companies page
  "companies.title":              { ar: "الشركات",                              en: "Companies" },
  "companies.subtitle":           { ar: "إدارة الشركات التي تمتلكها ودعوة الأعضاء", en: "Manage your companies and invite members" },
  "companies.new":                { ar: "شركة جديدة",                           en: "New Company" },
  "companies.no_companies":       { ar: "لا توجد شركات بعد",                    en: "No companies yet" },
  "companies.no_companies_hint":  { ar: "أنشئ شركتك الأولى لتبدأ بدعوة الأعضاء", en: "Create your first company to start inviting members" },
  "companies.no_members":         { ar: "لا يوجد أعضاء في هذه الشركة",         en: "No members in this company yet" },
  "companies.create_title":       { ar: "إنشاء شركة جديدة",                     en: "Create New Company" },
  "companies.name_label":         { ar: "اسم الشركة",                           en: "Company Name" },
  "companies.name_placeholder":   { ar: "أدخل اسم الشركة",                     en: "Enter company name" },
  "companies.create_error":       { ar: "فشل إنشاء الشركة",                    en: "Failed to create company" },
  "companies.delete_confirm":     { ar: "هل أنت متأكد من حذف هذه الشركة؟",     en: "Are you sure you want to delete this company?" },
  "companies.owner_badge":        { ar: "مالك",                                 en: "Owner" },
  "companies.members_label":      { ar: "الأعضاء",                              en: "Members" },
  "companies.pending_invites":    { ar: "دعوة معلقة",                           en: "pending invite(s)" },
  "companies.invite_label":       { ar: "دعوة عضو",                             en: "Invite Member" },
  "companies.invite_members":     { ar: "دعوة أعضاء",                           en: "Invite Members" },
  "companies.invite_placeholder": { ar: "بريد إلكتروني أو @اسم_مستخدم أو اسم", en: "Email, @username, or name" },
  "companies.invite_success":     { ar: "تم إرسال الدعوة بنجاح",               en: "Invitation sent successfully" },
  "companies.invite_error":       { ar: "فشل في إرسال الدعوة",                 en: "Failed to send invitation" },

  // Nav
  "nav.companies":    { ar: "الشركات", en: "Companies" },

  // AI Assistant / chatbot
  "assistant.name":                 { ar: "مساعد MASAR",                              en: "MASAR Assistant" },
  "assistant.online":               { ar: "متصل",                                     en: "Online" },
  "assistant.greeting":             { ar: "مرحباً! أنا مساعد MASAR الذكي. يمكنني مساعدتك في إدارة المشاريع والمهام والفرق والشركات ودعوة الأعضاء. ماذا تريد؟", en: "Hello! I'm the MASAR AI assistant. I can help you manage projects, tasks, teams, companies, and invite members. What would you like to do?" },
  "assistant.placeholder":          { ar: "اكتب أمرك...",                             en: "Type your command..." },
  "assistant.error":                { ar: "حدث خطأ في الاتصال. حاول مرة أخرى.",      en: "Connection error. Please try again." },
  "assistant.tool_create_project":  { ar: "إنشاء مشروع",                             en: "Create Project" },
  "assistant.tool_create_task":     { ar: "إنشاء مهمة",                              en: "Create Task" },
  "assistant.tool_add_user":        { ar: "إضافة مستخدم",                            en: "Add User" },
  "assistant.tool_invite_user":     { ar: "إرسال دعوة",                              en: "Send Invitation" },
  "assistant.tool_create_team":     { ar: "إنشاء فريق",                              en: "Create Team" },
  "assistant.tool_create_company":  { ar: "إنشاء شركة",                              en: "Create Company" },
  "assistant.tool_update_task":     { ar: "تحديث حالة مهمة",                         en: "Update Task Status" },
  "assistant.tool_update_project":  { ar: "تحديث تقدم مشروع",                        en: "Update Project Progress" },
  "assistant.tool_list_projects":   { ar: "جلب المشاريع",                            en: "Fetch Projects" },
  "assistant.tool_list_tasks":      { ar: "جلب المهام",                              en: "Fetch Tasks" },
  "assistant.tool_list_users":      { ar: "جلب المستخدمين",                          en: "Fetch Users" },
  "assistant.tool_list_companies":  { ar: "جلب الشركات",                             en: "Fetch Companies" },
  "assistant.tool_create_role":     { ar: "إنشاء صلاحية",                            en: "Create Role" },
  "assistant.tool_assign_role":     { ar: "تعيين صلاحية",                            en: "Assign Role" },
  "assistant.tool_list_roles":      { ar: "جلب الصلاحيات",                           en: "Fetch Roles" },

  // Roles
  "roles.title":             { ar: "الأدوار والصلاحيات",          en: "Roles & Permissions" },
  "roles.subtitle":          { ar: "أنشئ أدواراً مخصصة وحدد صلاحياتها", en: "Create custom roles and define their permissions" },
  "roles.new":               { ar: "دور جديد",                    en: "New Role" },
  "roles.create_title":      { ar: "إنشاء دور جديد",              en: "Create New Role" },
  "roles.edit_title":        { ar: "تعديل الدور",                 en: "Edit Role" },
  "roles.name_label":        { ar: "اسم الدور",                   en: "Role Name" },
  "roles.name_placeholder":  { ar: "مثال: مشرف المشاريع",         en: "e.g. Project Supervisor" },
  "roles.desc_label":        { ar: "الوصف (اختياري)",             en: "Description (optional)" },
  "roles.permissions_label": { ar: "الصلاحيات",                   en: "Permissions" },
  "roles.no_roles":          { ar: "لا توجد أدوار مخصصة بعد",     en: "No custom roles yet" },
  "roles.create_success":    { ar: "تم إنشاء الدور بنجاح",        en: "Role created successfully" },
  "roles.update_success":    { ar: "تم تحديث الدور بنجاح",        en: "Role updated successfully" },
  "roles.delete_success":    { ar: "تم حذف الدور",                en: "Role deleted" },
  "roles.assign_success":    { ar: "تم تعيين الدور للمستخدم",     en: "Role assigned to user" },

  // Permission labels
  "perm.manage_teams":    { ar: "إدارة الفرق",      en: "Manage Teams" },
  "perm.manage_users":    { ar: "إدارة المستخدمين",  en: "Manage Users" },
  "perm.create_projects": { ar: "إنشاء المشاريع",   en: "Create Projects" },
  "perm.delete_projects": { ar: "حذف المشاريع",     en: "Delete Projects" },
  "perm.create_tasks":    { ar: "إنشاء المهام",     en: "Create Tasks" },
  "perm.delete_tasks":    { ar: "حذف المهام",       en: "Delete Tasks" },
  "perm.manage_roles":    { ar: "إدارة الأدوار",    en: "Manage Roles" },
  "perm.manage_company":  { ar: "إدارة الشركة",     en: "Manage Company" },
  "perm.view_analytics":  { ar: "عرض التحليلات",   en: "View Analytics" },

  // Companies member section
  "companies.member_of":       { ar: "الشركات التي أنتمي إليها",   en: "Companies I Belong To" },
  "companies.owned_by":        { ar: "الشركات التي أملكها",         en: "Companies I Own" },
  "companies.member_badge":    { ar: "عضو",                          en: "Member" },
  "companies.no_member_hint":  { ar: "اقبل دعوة للانضمام إلى شركة", en: "Accept an invitation to join a company" },
  "companies.active_badge":    { ar: "النشطة",                       en: "Active" },
  "companies.set_active":      { ar: "تعيين كنشطة",                  en: "Set as Active" },

  // Teams - manage members
  "teams.manage_members":  { ar: "إدارة الأعضاء",          en: "Manage Members" },
  "teams.manage_title":    { ar: "إدارة أعضاء الفريق",     en: "Manage Team Members" },
  "teams.add_member":      { ar: "إضافة عضو",              en: "Add Member" },
  "teams.remove_member":   { ar: "إزالة",                  en: "Remove" },
  "teams.select_member":   { ar: "اختر عضو للإضافة",      en: "Select a member to add" },
  "teams.member_added":    { ar: "تم إضافة العضو للفريق", en: "Member added to team" },
  "teams.member_removed":  { ar: "تم إزالة العضو من الفريق", en: "Member removed from team" },
  "teams.current_members": { ar: "الأعضاء الحاليون",      en: "Current Members" },
  "teams.add_existing":    { ar: "إضافة عضو موجود",        en: "Add Existing User" },

  // Project detail
  "projects.detail_subtitle":  { ar: "تفاصيل المشروع ومهامه",    en: "Project details and tasks" },
  "projects.info_title":       { ar: "معلومات المشروع",           en: "Project Information" },
  "projects.tasks_title":      { ar: "مهام المشروع",              en: "Project Tasks" },
  "projects.no_tasks":         { ar: "لا توجد مهام في هذا المشروع", en: "No tasks in this project" },
  "projects.start_date":       { ar: "تاريخ البداية",             en: "Start Date" },
  "projects.not_found":        { ar: "المشروع غير موجود",         en: "Project not found" },
  "tasks.due_label_short":     { ar: "الموعد",                    en: "Due" },

  // Dashboard shortcuts
  "dashboard.click_to_view":   { ar: "انقر للعرض",               en: "Click to view" },

  // Member dashboard
  "dashboard.my_tasks":            { ar: "مهامي",                 en: "My Tasks" },
  "dashboard.my_tasks_sub":        { ar: "المهام المسندة إليك",  en: "Tasks assigned to you" },
  "dashboard.my_completed":        { ar: "مكتملة",                en: "Completed" },
  "dashboard.my_inprogress":       { ar: "جارية",                 en: "In Progress" },
  "dashboard.my_overdue":          { ar: "متأخرة",                en: "Overdue" },
  "dashboard.completion_pct":      { ar: "نسبة الإنجاز",          en: "Completion Rate" },
  "dashboard.pending_review":      { ar: "بانتظار المراجعة",     en: "Pending Review" },
  "dashboard.pending_review_sub":  { ar: "مهام مكتملة لم تُراجع", en: "Completed, awaiting approval" },
  "dashboard.manager_title":       { ar: "لوحة تحكم المدير",     en: "Manager Dashboard" },
  "dashboard.manager_subtitle":    { ar: "نظرة شاملة على أداء الفريق والمشاريع", en: "Comprehensive view of team performance and projects" },
  "dashboard.member_title":        { ar: "لوحة إنجازاتي",        en: "My Productivity Board" },
  "dashboard.member_subtitle":     { ar: "نظرة سريعة على مهامك وأدائك", en: "Quick overview of your tasks and performance" },
  "dashboard.no_company_title":    { ar: "لا توجد شركة نشطة",            en: "No Active Company" },
  "dashboard.no_company_desc":     { ar: "أنشئ شركة جديدة أو اقبل دعوة للانضمام إلى شركة قائمة لتبدأ في إدارة المشاريع والمهام.", en: "Create a new company or accept an invitation to an existing one to start managing projects and tasks." },
  "dashboard.go_companies":        { ar: "إدارة الشركات",                 en: "Manage Companies" },
  "dashboard.go_invitations":      { ar: "عرض الدعوات",                   en: "View Invitations" },
  "dashboard.review_queue_cta":    { ar: "مراجعة المهام المكتملة", en: "Review Completed Tasks" },
  "dashboard.go_to_review":        { ar: "فتح قائمة المراجعة",   en: "Open Review Queue" },

  // Review queue
  "review.title":           { ar: "قائمة المراجعة",              en: "Review Queue" },
  "review.subtitle":        { ar: "راجع المهام المكتملة واعتمدها أو ارفضها", en: "Review completed tasks and approve or reject them" },
  "review.no_tasks":        { ar: "لا توجد مهام تنتظر المراجعة", en: "No tasks pending review" },
  "review.approve":         { ar: "اعتماد",                       en: "Approve" },
  "review.reject":          { ar: "رفض",                          en: "Reject" },
  "review.approved":        { ar: "معتمدة",                       en: "Approved" },
  "review.rejected":        { ar: "مرفوضة",                      en: "Rejected" },
  "review.pending":         { ar: "بانتظار المراجعة",            en: "Pending Review" },
  "review.approve_success": { ar: "تم اعتماد المهمة وتحديث تقدم المشروع", en: "Task approved and project progress updated" },
  "review.reject_success":  { ar: "تم رفض المهمة",               en: "Task rejected" },
  "review.assignee":        { ar: "المنفذ",                       en: "Assignee" },
  "review.project":         { ar: "المشروع",                     en: "Project" },
  "review.all_tasks":       { ar: "كل المهام المكتملة",          en: "All completed tasks" },
  "review.only_pending":    { ar: "بانتظار المراجعة فقط",        en: "Pending review only" },

  // Task submit for review + attachment
  "tasks.submit_review":      { ar: "تسليم للمراجعة",           en: "Submit for Review" },
  "tasks.submitted":          { ar: "مُسلَّمة للمراجعة",        en: "Submitted for Review" },
  "tasks.attachment_label":   { ar: "رابط المرفق (اختياري)",    en: "Attachment URL (optional)" },
  "tasks.attachment_hint":    { ar: "ألصق رابط الملف أو المستند", en: "Paste a link to the file or document" },
  "tasks.my_tasks_only":      { ar: "مهامي فقط",                en: "My Tasks Only" },
  "tasks.all_tasks":          { ar: "كل المهام",                 en: "All Tasks" },
  "tasks.review_status":      { ar: "حالة المراجعة",             en: "Review Status" },

  // Project detail: add task inline
  "projects.add_task":          { ar: "إضافة مهمة",               en: "Add Task" },
  "projects.add_task_title":    { ar: "إضافة مهمة للمشروع",       en: "Add Task to Project" },
  "projects.task_added":        { ar: "تم إضافة المهمة للمشروع",  en: "Task added to project" },
  "projects.change_status":     { ar: "تغيير حالة المشروع",       en: "Change Project Status" },
  "projects.status_changed":    { ar: "تم تغيير حالة المشروع",    en: "Project status changed" },

  // Task completion dialog
  "tasks.mark_complete":          { ar: "تأكيد الإنجاز",             en: "Mark Complete" },
  "tasks.complete_dialog_title":  { ar: "تأكيد إتمام المهمة",         en: "Confirm Task Completion" },
  "tasks.complete_dialog_desc":   { ar: "أضف رابط إثبات العمل (اختياري) ثم أكد الإتمام.", en: "Optionally add a proof attachment URL, then confirm completion." },
  "tasks.proof_url":              { ar: "رابط إثبات العمل",           en: "Proof Attachment URL" },
  "tasks.completed_success":      { ar: "تم تحديد المهمة كمكتملة",   en: "Task marked as complete" },
  "tasks.undo_complete":          { ar: "إلغاء الإنجاز",              en: "Undo Completion" },

  // Nav
  "nav.review_queue":   { ar: "قائمة المراجعة", en: "Review Queue" },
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
