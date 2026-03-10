import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import type { Team, Student } from "@shared/schema";
import { Plus, Pencil, Trash2, Users, UserX, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudentFormData {
  full_name: string;
  display_name: string;
  class_number: number;
}

function StudentCard({ student, onToggle, onDelete, onEdit }: {
  student: Student;
  onToggle: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
  onEdit: (student: Student) => void;
}) {
  return (
    <div className={cn(
      "flex items-center gap-3 p-3 rounded-md border border-border transition-colors",
      !student.is_active && "opacity-50 bg-muted/30"
    )} data-testid={`card-student-${student.id}`}>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{student.display_name}</p>
        <p className="text-xs text-muted-foreground truncate">{student.full_name} · {student.class_number}. klass</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Switch
          checked={student.is_active}
          onCheckedChange={(checked) => onToggle(student.id, checked)}
          data-testid={`switch-active-${student.id}`}
        />
        <Button
          size="icon"
          variant="ghost"
          onClick={() => onEdit(student)}
          data-testid={`button-edit-student-${student.id}`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => onDelete(student.id)}
          data-testid={`button-delete-student-${student.id}`}
        >
          <Trash2 className="w-3.5 h-3.5 text-destructive" />
        </Button>
      </div>
    </div>
  );
}

function AddStudentDialog({ teamId, onSuccess }: { teamId: string; onSuccess: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<StudentFormData>({ full_name: "", display_name: "", class_number: 1 });

  const mutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/students", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      setOpen(false);
      setForm({ full_name: "", display_name: "", class_number: 1 });
      onSuccess();
      toast({ title: "Õpilane lisatud!" });
    },
    onError: () => toast({ title: "Viga", description: "Lisamine ebaõnnestus", variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim()) return;
    const displayName = form.display_name.trim() || form.full_name.split(" ")[0];
    mutation.mutate({
      team_id: teamId,
      full_name: form.full_name.trim(),
      display_name: displayName,
      class_number: form.class_number,
      is_active: true,
    });
  };

  // Auto-suggest display name
  const handleFullNameChange = (val: string) => {
    setForm(prev => ({
      ...prev,
      full_name: val,
      display_name: prev.display_name || val.split(" ")[0],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" data-testid={`button-add-student-${teamId}`}>
          <Plus className="w-4 h-4 mr-1" /> Lisa õpilane
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lisa uus õpilane</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Täisnimi</label>
            <Input
              placeholder="nt. Isabella Nõgu"
              value={form.full_name}
              onChange={e => handleFullNameChange(e.target.value)}
              data-testid="input-full-name"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Kuvataev nimi</label>
            <Input
              placeholder="nt. Isabella"
              value={form.display_name}
              onChange={e => setForm(prev => ({ ...prev, display_name: e.target.value }))}
              data-testid="input-display-name"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Klass</label>
            <Input
              type="number"
              min={1}
              max={12}
              value={form.class_number}
              onChange={e => setForm(prev => ({ ...prev, class_number: parseInt(e.target.value) || 1 }))}
              data-testid="input-class-number"
            />
          </div>
          <Button type="submit" disabled={mutation.isPending} className="w-full" data-testid="button-submit-student">
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Lisa õpilane
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditStudentDialog({ student, onSuccess }: { student: Student; onSuccess: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<StudentFormData>({
    full_name: student.full_name,
    display_name: student.display_name,
    class_number: student.class_number,
  });

  const mutation = useMutation({
    mutationFn: (data: any) => apiRequest("PATCH", `/api/students/${student.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      setOpen(false);
      onSuccess();
      toast({ title: "Muudatused salvestatud!" });
    },
    onError: () => toast({ title: "Viga", description: "Salvestamine ebaõnnestus", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" data-testid={`button-edit-student-${student.id}`}>
          <Pencil className="w-3.5 h-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Muuda õpilast</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(form); }} className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Täisnimi</label>
            <Input value={form.full_name} onChange={e => setForm(prev => ({ ...prev, full_name: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Kuvataev nimi</label>
            <Input value={form.display_name} onChange={e => setForm(prev => ({ ...prev, display_name: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Klass</label>
            <Input type="number" min={0} max={12} value={form.class_number} onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v >= 0 && v <= 12) setForm(prev => ({ ...prev, class_number: v })); }} />
            <p className="text-xs text-muted-foreground">
              Rühm: {
                { 0: "Õpetajad", 1: "1.-2. klass", 2: "1.-2. klass", 3: "3.-4. klass", 4: "3.-4. klass", 5: "5.-6. klass", 6: "5.-6. klass", 7: "7.-8. klass", 8: "7.-8. klass", 9: "9. klass", 10: "Õpetajad", 11: "Lapsevanem", 12: "Kogukonna liige" }[form.class_number] || "Tundmatu"
              }
            </p>
          </div>
          <Button type="submit" disabled={mutation.isPending} className="w-full">
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Salvesta
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditTeamDialog({ team, onSuccess }: { team: Team; onSuccess: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [studentCount, setStudentCount] = useState(team.student_count);

  const mutation = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/teams/${team.id}`, { student_count: studentCount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      setOpen(false);
      onSuccess();
      toast({ title: "Tiim uuendatud!" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="ghost" data-testid={`button-edit-team-${team.id}`}>
          <Pencil className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Muuda tiimi</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-sm font-medium">Õpilaste arv (nimekiri)</label>
            <p className="text-xs text-muted-foreground">Kasutatakse Kaasatuse karikaks. See on nimekirjas olevate õpilaste arv, mitte ainult aktiivsed.</p>
            <Input
              type="number"
              min={0}
              value={studentCount}
              onChange={e => setStudentCount(parseInt(e.target.value) || 0)}
            />
          </div>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending} className="w-full">
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Salvesta
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Tiimid() {
  const { toast } = useToast();
  const [editStudent, setEditStudent] = useState<Student | null>(null);

  const { data: teams = [], isLoading } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiRequest("PATCH", `/api/students/${id}`, { is_active: active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/students"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/students/${id}`, undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      toast({ title: "Õpilane kustutatud" });
    },
    onError: () => toast({ title: "Viga", description: "Kustutamine ebaõnnestus", variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="h-40 animate-pulse bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Tiimid ja õpilased</h1>
        <p className="text-sm text-muted-foreground mt-1">Halda tiime ja õpilasi</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {teams.map(team => {
          const teamStudents = students.filter(s => s.team_id === team.id);
          const activeCount = teamStudents.filter(s => s.is_active).length;
          const inactiveCount = teamStudents.filter(s => !s.is_active).length;

          return (
            <Card key={team.id} data-testid={`card-team-${team.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-base font-semibold truncate">{team.name}</CardTitle>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Users className="w-3 h-3" /> {activeCount} aktiivset
                      </span>
                      {inactiveCount > 0 && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <UserX className="w-3 h-3" /> {inactiveCount} passiivset
                        </span>
                      )}
                      <Badge variant="outline" className="text-xs">
                        Nimekiri: {team.student_count}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <EditTeamDialog team={team} onSuccess={() => {}} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {teamStudents.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Pole õpilasi. Lisa esimene!
                  </p>
                ) : (
                  teamStudents.map(student => (
                    <StudentCard
                      key={student.id}
                      student={student}
                      onToggle={(id, active) => toggleMutation.mutate({ id, active })}
                      onDelete={(id) => {
                        if (confirm(`Kustuta ${student.display_name}?`)) {
                          deleteMutation.mutate(id);
                        }
                      }}
                      onEdit={setEditStudent}
                    />
                  ))
                )}

                <div className="pt-2">
                  <AddStudentDialog teamId={team.id} onSuccess={() => {}} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Edit Student Dialog */}
      {editStudent && (
        <Dialog open={!!editStudent} onOpenChange={(open) => !open && setEditStudent(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Muuda õpilast</DialogTitle>
            </DialogHeader>
            <EditForm
              student={editStudent}
              onSuccess={() => setEditStudent(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function EditForm({ student, onSuccess }: { student: Student; onSuccess: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    full_name: student.full_name,
    display_name: student.display_name,
    class_number: student.class_number,
  });

  const mutation = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/students/${student.id}`, form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      onSuccess();
      toast({ title: "Salvestatud!" });
    },
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }} className="space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-medium">Täisnimi</label>
        <Input value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Kuvataev nimi</label>
        <Input value={form.display_name} onChange={e => setForm(p => ({ ...p, display_name: e.target.value }))} />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Klass</label>
        <Input type="number" min={1} max={12} value={form.class_number} onChange={e => setForm(p => ({ ...p, class_number: parseInt(e.target.value) || 1 }))} />
      </div>
      <Button type="submit" disabled={mutation.isPending} className="w-full">
        {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
        Salvesta
      </Button>
    </form>
  );
}
