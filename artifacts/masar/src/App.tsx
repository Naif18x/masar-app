import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import { AppShell } from "@/components/layout/shell";
import { Dashboard } from "@/pages/dashboard";
import { Projects } from "@/pages/projects";
import { ProjectDetail } from "@/pages/project-detail";
import { Tasks } from "@/pages/tasks";
import { Teams } from "@/pages/teams";
import { Users } from "@/pages/users";
import { Notifications } from "@/pages/notifications";
import { Profile } from "@/pages/profile";
import { Invitations } from "@/pages/invitations";
import { Companies } from "@/pages/companies";
import { ReviewQueue } from "@/pages/review-queue";
import { Activity } from "@/pages/activity";
import { ChatWidget } from "@/components/assistant/chat-widget";
import { Login } from "@/pages/login";
import { Register } from "@/pages/register";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import { LanguageProvider } from "@/contexts/language-context";
import { Loader2 } from "lucide-react";

const queryClient = new QueryClient();

function HomeRouter() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  useEffect(() => {
    if (user && user.role !== "manager") navigate("/activity", { replace: true });
  }, [user, navigate]);
  if (!user || user.role !== "manager") return null;
  return <Dashboard />;
}

function ActivityGuard() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  useEffect(() => {
    if (user && user.role === "manager") navigate("/", { replace: true });
  }, [user, navigate]);
  if (user && user.role === "manager") return null;
  return <Activity />;
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate("/login");
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <AppShell>
      <Switch>
        <Route path="/" component={HomeRouter} />
        <Route path="/projects" component={Projects} />
        <Route path="/projects/:id" component={ProjectDetail} />
        <Route path="/tasks" component={Tasks} />
        <Route path="/teams" component={Teams} />
        <Route path="/users" component={Users} />
        <Route path="/notifications" component={Notifications} />
        <Route path="/profile" component={Profile} />
        <Route path="/invitations" component={Invitations} />
        <Route path="/companies" component={Companies} />
        <Route path="/review-queue" component={ReviewQueue} />
        <Route path="/activity" component={ActivityGuard} />
        <Route component={NotFound} />
      </Switch>
    </AppShell>
  );
}

function AuthRedirectIfLoggedIn({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && user) navigate("/");
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sidebar">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
      </div>
    );
  }

  if (user) return null;
  return <>{children}</>;
}

function AuthenticatedChatWidget() {
  const { user } = useAuth();
  return user ? <ChatWidget /> : null;
}

function Router() {
  return (
    <Switch>
      <Route path="/login">
        <AuthRedirectIfLoggedIn><Login /></AuthRedirectIfLoggedIn>
      </Route>
      <Route path="/register">
        <AuthRedirectIfLoggedIn><Register /></AuthRedirectIfLoggedIn>
      </Route>
      <Route>
        <ProtectedRoutes />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
              <AuthenticatedChatWidget />
            </WouterRouter>
            <Toaster />
          </AuthProvider>
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
