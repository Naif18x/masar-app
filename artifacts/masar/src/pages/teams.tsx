import { useState } from "react";
import { useListTeams, useCreateTeam, useDeleteTeam, useListUsers, getListTeamsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Users, Trash2, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const teamSchema = z.object({
  name: z.string().min(1, "اسم الفريق مطلوب"),
  description: z.string().optional(),
});

type TeamForm = z.infer<typeof teamSchema>;

export function Teams() {
  const [open, setOpen] = useState(false);
  const { data: teams, isLoading } = useListTeams();
  const { data: users } = useListUsers();
  const createTeam = useCreateTeam();
  const deleteTeam = useDeleteTeam();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<TeamForm>({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: "", description: "" },
  });

  const onSubmit = (values: TeamForm) => {
    createTeam.mutate(
      { data: { name: values.name, description: values.description ?? null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
          setOpen(false);
          form.reset();
          toast({ title: "تم إنشاء الفريق بنجاح" });
        },
        onError: () => toast({ title: "فشل إنشاء الفريق", variant: "destructive" }),
      }
    );
  };

  const handleDelete = (id: number) => {
    deleteTeam.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
        toast({ title: "تم حذف الفريق" });
      },
    });
  };

  const getTeamMembers = (teamId: number) => users?.filter(u => u.teamId === teamId) ?? [];

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">الفرق</h1>
          <p className="text-muted-foreground mt-1">إدارة فرق العمل وأعضائها</p>
        </div>
        <Button onClick={() => setOpen(true)} data-testid="button-create-team">
          <Plus className="h-4 w-4 ml-2" />
          فريق جديد
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : teams && teams.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {teams.map((team) => {
            const members = getTeamMembers(team.id);
            return (
              <Card key={team.id} className="border-border hover:shadow-md transition-shadow" data-testid={`card-team-${team.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base font-semibold">{team.name}</CardTitle>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(team.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {team.description && <p className="text-sm text-muted-foreground">{team.description}</p>}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 mb-3">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{members.length} عضو</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {members.slice(0, 5).map(member => (
                      <div key={member.id} className="flex items-center gap-1.5" data-testid={`member-${member.id}`}>
                        <Avatar className="h-7 w-7">
                          <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                            {member.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs text-foreground">{member.name.split(" ")[0]}</span>
                      </div>
                    ))}
                    {members.length > 5 && (
                      <span className="text-xs text-muted-foreground">+{members.length - 5}</span>
                    )}
                  </div>
                  {members.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-2">لا يوجد أعضاء</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">لا توجد فرق</p>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>إنشاء فريق جديد</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>اسم الفريق</FormLabel>
                  <FormControl><Input {...field} placeholder="أدخل اسم الفريق" data-testid="input-team-name" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>الوصف</FormLabel>
                  <FormControl><Textarea {...field} placeholder="وصف الفريق (اختياري)" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>إلغاء</Button>
                <Button type="submit" disabled={createTeam.isPending} data-testid="button-submit-team">
                  {createTeam.isPending ? "جاري الإنشاء..." : "إنشاء"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
