import { useState, useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  getWeekStart, getWeekEnd, getWeekDays, formatDateForApi, formatShortDate, isMonday, getDayAbbr
} from "@/lib/weekUtils";
import { addWeeks, subWeeks, format } from "date-fns";
import { et } from "date-fns/locale";
import type { Team, Student, ActivityLog } from "@shared/schema";
import {
  ChevronLeft, ChevronRight, Upload, Check, X, Camera, FileSpreadsheet, AlertTriangle, Loader2, Pencil, Trash2, CalendarIcon
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import Fuse from "fuse.js";
import { apiRequest } from "@/lib/queryClient";

// ── Cell Detail Dialog ────────────────────────────────────────────────────────
function CellDetailDialog({
  isOpen, studentName, dateLabel, initialKm, initialMinutes, initialActivity,
  activityTypes, onSave, onRemove, onClose
}: {
  isOpen: boolean;
  studentName: string;
  dateLabel: string;
  initialKm: string;
  initialMinutes: string;
  initialActivity: string;
  activityTypes: any[];
  onSave: (details: { km: string; minutes: string; activityType: string }) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [km, setKm] = useState(initialKm);
  const [minutes, setMinutes] = useState(initialMinutes);
  const [activityType, setActivityType] = useState(initialActivity || "__none__");

  if (!isOpen) return null;

  const handleSave = () => {
    onSave({ km, minutes, activityType: activityType === "__none__" ? "" : activityType });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">{studentName}</DialogTitle>
          <p className="text-sm text-muted-foreground">{dateLabel}</p>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <label className="text-sm font-medium">Spordiala</label>
            <Select value={activityType} onValueChange={setActivityType}>
              <SelectTrigger data-testid="input-cell-activity">
                <SelectValue placeholder="Vali spordiala..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">- Tühi -</SelectItem>
                {activityTypes.map((at: any) => (
                  <SelectItem key={at.id} value={at.activity_name}>{at.activity_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-3">
            <div className="space-y-1 flex-1">
              <label className="text-sm font-medium">Km</label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={km}
                onChange={e => setKm(e.target.value)}
                placeholder="0"
                data-testid="input-cell-km"
              />
            </div>
            <div className="space-y-1 flex-1">
              <label className="text-sm font-medium">Minutid</label>
              <Input
                type="number"
                min="0"
                max="1440"
                value={minutes}
                onChange={e => setMinutes(e.target.value)}
                placeholder="0"
                data-testid="input-cell-minutes"
              />
            </div>
          </div>
        </div>
        <DialogFooter className="flex justify-between sm:justify-between gap-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={onRemove}
            data-testid="button-cell-remove"
          >
            Eemalda päev
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose} data-testid="button-cell-cancel">
              Tühista
            </Button>
            <Button size="sm" onClick={handleSave} data-testid="button-cell-save">
              Salvesta
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Manual Entry Tab ─────────────────────────────────────────────────────────
function ManualEntry() {
  const { toast } = useToast();
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [weekOffset, setWeekOffset] = useState(0);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [pendingChanges, setPendingChanges] = useState<Record<string, Record<string, boolean>>>({});
  const [pendingActivities, setPendingActivities] = useState<Record<string, Record<string, string>>>({});
  const [pendingDetails, setPendingDetails] = useState<Record<string, Record<string, { km: string; minutes: string; activityType: string }>>>({});
  const [detailDialog, setDetailDialog] = useState<{ studentId: string; dateStr: string } | null>(null);

  const baseWeekStart = getWeekStart(new Date());
  const weekStart = addWeeks(baseWeekStart, weekOffset);
  const weekEnd = getWeekEnd(weekStart);
  const weekDays = getWeekDays(weekStart);

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ["/api/students", selectedTeamId],
    queryFn: () => fetch(`/api/students${selectedTeamId ? `?team_id=${selectedTeamId}` : ""}`).then(r => r.json()),
    enabled: !!selectedTeamId,
  });

  const { data: logs = [] } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs", "week", formatDateForApi(weekStart), formatDateForApi(weekEnd), selectedTeamId],
    queryFn: () => fetch(`/api/activity-logs?date_from=${formatDateForApi(weekStart)}&date_to=${formatDateForApi(weekEnd)}${selectedTeamId ? `&team_id=${selectedTeamId}` : ""}`).then(r => r.json()),
    enabled: !!selectedTeamId,
  });

  const { data: activityTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/activity-types", selectedTeamId],
    queryFn: () => fetch(`/api/activity-types${selectedTeamId ? `?team_id=${selectedTeamId}` : ""}`).then(r => r.json()),
  });

  const [saving, setSaving] = useState(false);
  const [defaultActivityType, setDefaultActivityType] = useState("");
  const [defaultKm, setDefaultKm] = useState("");

  const [quickDate, setQuickDate] = useState<Date>(new Date());
  const [quickCalendarOpen, setQuickCalendarOpen] = useState(false);
  const [quickActivityType, setQuickActivityType] = useState("__none__");

  const todayStr = new Date().toISOString().slice(0, 10);

  // Get active status from logs or pending changes
  const isActive = (studentId: string, dateStr: string): boolean => {
    if (pendingChanges[studentId]?.[dateStr] !== undefined) {
      return pendingChanges[studentId][dateStr];
    }
    return logs.some(l => l.student_id === studentId && l.date === dateStr);
  };

  const toggleCell = (studentId: string, dateStr: string) => {
    const current = isActive(studentId, dateStr);
    if (current) {
      setDetailDialog({ studentId, dateStr });
    } else {
      setPendingChanges(prev => ({
        ...prev,
        [studentId]: { ...(prev[studentId] || {}), [dateStr]: true },
      }));
    }
  };

  const getCellDetails = (studentId: string, dateStr: string) => {
    if (pendingDetails[studentId]?.[dateStr]) return pendingDetails[studentId][dateStr];
    const logEntry = logs.find(l => l.student_id === studentId && l.date === dateStr);
    return {
      km: logEntry?.kilometers != null ? String(logEntry.kilometers) : "",
      minutes: logEntry?.minutes != null ? String(logEntry.minutes) : "",
      activityType: logEntry?.activity_type || "",
    };
  };

  const saveCellDetails = (details: { km: string; minutes: string; activityType: string }) => {
    if (!detailDialog) return;
    const { studentId, dateStr } = detailDialog;
    setPendingDetails(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [dateStr]: details },
    }));
    setPendingChanges(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [dateStr]: true },
    }));
    setDetailDialog(null);
  };

  const removeCellFromDialog = () => {
    if (!detailDialog) return;
    const { studentId, dateStr } = detailDialog;
    setPendingChanges(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [dateStr]: false },
    }));
    setPendingDetails(prev => {
      const next = { ...prev };
      if (next[studentId]) {
        const inner = { ...next[studentId] };
        delete inner[dateStr];
        if (Object.keys(inner).length === 0) {
          delete next[studentId];
        } else {
          next[studentId] = inner;
        }
      }
      return next;
    });
    setDetailDialog(null);
  };

  const markAllWeek = (studentId: string) => {
    const changes: Record<string, boolean> = {};
    weekDays.forEach(d => {
      const ds = formatDateForApi(d);
      if (ds <= todayStr) changes[ds] = true;
    });
    setPendingChanges(prev => ({ ...prev, [studentId]: changes }));
  };

  const applyDayActiveForAll = (dateStr: string, activeState: boolean) => {
    const activeStudents = students.filter(s => s.is_active);
    const changes: Record<string, Record<string, boolean>> = {};
    activeStudents.forEach(s => {
      changes[s.id] = { ...(pendingChanges[s.id] || {}), [dateStr]: activeState };
    });
    setPendingChanges(prev => ({ ...prev, ...changes }));
  };

  const markDayAll = (dateStr: string) => {
    if (dateStr > todayStr) return;
    const activeStudents = students.filter(s => s.is_active);
    const allActive = activeStudents.every(s => isActive(s.id, dateStr));
    applyDayActiveForAll(dateStr, !allActive);
  };

  const clearDayAll = (dateStr: string) => {
    applyDayActiveForAll(dateStr, false);
  };

  const handleQuickAdd = () => {
    const dateStr = formatDateForApi(quickDate);
    if (dateStr > todayStr) return;
    const activeStudents = students.filter(s => s.is_active);
    applyDayActiveForAll(dateStr, true);
    if (quickActivityType && quickActivityType !== "__none__") {
      const detailChanges: Record<string, Record<string, { km: string; minutes: string; activityType: string }>> = {};
      activeStudents.forEach(s => {
        const existing = pendingDetails[s.id]?.[dateStr];
        detailChanges[s.id] = {
          ...(pendingDetails[s.id] || {}),
          [dateStr]: { km: existing?.km ?? "", minutes: existing?.minutes ?? "", activityType: quickActivityType },
        };
      });
      setPendingDetails(prev => ({ ...prev, ...detailChanges }));
    }
    const selectedWeekStart = getWeekStart(quickDate);
    const baseStart = getWeekStart(new Date());
    const diffWeeks = Math.round((selectedWeekStart.getTime() - baseStart.getTime()) / (7 * 24 * 60 * 60 * 1000));
    setWeekOffset(diffWeeks);
    toast({ title: `${activeStudents.length} liiget märgitud aktiivseks`, description: format(quickDate, "d. MMMM yyyy", { locale: et }) });
  };

  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", display_name: "", class_number: 1 });
  const [editSaving, setEditSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const openEditDialog = (student: Student) => {
    setEditForm({ full_name: student.full_name, display_name: student.display_name, class_number: student.class_number });
    setConfirmDelete(false);
    setEditingStudent(student);
  };

  const handleEditSave = async () => {
    if (!editingStudent || !editForm.full_name.trim()) return;
    setEditSaving(true);
    try {
      const trimmedFullName = editForm.full_name.trim();
      await apiRequest("PATCH", `/api/students/${editingStudent.id}`, {
        full_name: trimmedFullName,
        display_name: editForm.display_name.trim() || trimmedFullName.split(" ")[0],
        class_number: editForm.class_number,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      setEditingStudent(null);
      toast({ title: "Õpilane uuendatud!" });
    } catch {
      toast({ title: "Viga", description: "Muutmine ebaõnnestus", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!editingStudent) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setEditSaving(true);
    try {
      await apiRequest("DELETE", `/api/students/${editingStudent.id}`);
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      setEditingStudent(null);
      setConfirmDelete(false);
      toast({ title: "Õpilane kustutatud!" });
    } catch {
      toast({ title: "Viga", description: "Kustutamine ebaõnnestus. Õpilasel võivad olla seotud andmed.", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const handleSave = async () => {
    const logsToSave: any[] = [];
    const logsToDelete: string[] = [];
    const activeStudents = students.filter(s => s.is_active);

    const allDates = weekDays.map(formatDateForApi);
    const effDefaultActivity = defaultActivityType && defaultActivityType !== "__none__" ? defaultActivityType : null;

    for (const student of activeStudents) {
      for (const dateStr of allDates) {
        const shouldBeActive = isActive(student.id, dateStr);
        const existing = logs.find(l => l.student_id === student.id && l.date === dateStr);
        const wasActive = !!existing;
        const cellDetail = pendingDetails[student.id]?.[dateStr];
        const hasCellDetail = !!cellDetail;

        if (dateStr > todayStr) continue;

        if (shouldBeActive && !wasActive) {
          const actType = hasCellDetail ? (cellDetail.activityType || null)
            : (pendingActivities[student.id]?.[dateStr] || effDefaultActivity || null);
          const km = hasCellDetail && cellDetail.km ? parseFloat(cellDetail.km) : (defaultKm ? parseFloat(defaultKm) : undefined);
          const mins = hasCellDetail && cellDetail.minutes ? parseInt(cellDetail.minutes) : undefined;
          logsToSave.push({
            student_id: student.id,
            date: dateStr,
            activity_type: actType,
            points: 1,
            source: "manual",
            kilometers: km,
            minutes: mins,
          });
        } else if (shouldBeActive && wasActive) {
          const actType = hasCellDetail ? (cellDetail.activityType || null)
            : (pendingActivities[student.id]?.[dateStr] || effDefaultActivity || existing?.activity_type || null);
          const km = hasCellDetail && cellDetail.km ? parseFloat(cellDetail.km)
            : (defaultKm ? parseFloat(defaultKm) : existing?.kilometers ?? undefined);
          const mins = hasCellDetail && cellDetail.minutes ? parseInt(cellDetail.minutes)
            : (existing?.minutes ?? undefined);
          if (hasCellDetail || pendingActivities[student.id]?.[dateStr] || effDefaultActivity) {
            logsToSave.push({
              student_id: student.id,
              date: dateStr,
              activity_type: actType,
              points: 1,
              source: "manual",
              kilometers: km,
              minutes: mins,
            });
          }
        } else if (!shouldBeActive && wasActive) {
          logsToDelete.push(existing.id);
        }
      }
    }

    if (logsToSave.length === 0 && logsToDelete.length === 0) {
      toast({ title: "Muudatused salvestatud", description: "Andmed on juba uuendatud." });
      setPendingChanges({});
      setPendingDetails({});
      return;
    }

    setSaving(true);
    try {
      for (const id of logsToDelete) {
        await apiRequest("DELETE", `/api/activity-logs/${id}`);
      }
      if (logsToSave.length > 0) {
        await apiRequest("POST", "/api/activity-logs/bulk", { logs: logsToSave });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
      setPendingChanges({});
      setPendingActivities({});
      setPendingDetails({});
      toast({ title: "Salvestatud!", description: `${logsToSave.length} lisatud, ${logsToDelete.length} eemaldatud.` });
    } catch {
      toast({ title: "Viga", description: "Salvestamine ebaõnnestus.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const hasPending = Object.keys(pendingChanges).length > 0 || Object.keys(pendingDetails).length > 0;
  const activeStudents = students.filter(s => s.is_active);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
          <SelectTrigger className="w-48" data-testid="select-team">
            <SelectValue placeholder="Vali tiim..." />
          </SelectTrigger>
          <SelectContent>
            {teams.map(t => (
              <SelectItem key={t.id} value={t.id} data-testid={`option-team-${t.id}`}>
                {t.name} ({t.student_count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 ml-auto">
          <Button size="icon" variant="outline" onClick={() => setWeekOffset(o => o - 1)} data-testid="button-prev-week">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" className="text-sm text-muted-foreground min-w-40 gap-1 px-2" data-testid="button-week-calendar">
                <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {weekOffset === 0 ? "Jooksev nädal" : format(weekStart, "d. MMM", { locale: et })}
                  {" – "}
                  {format(weekEnd, "d. MMM", { locale: et })}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={selectedDate}
                defaultMonth={selectedDate ?? weekStart}
                onSelect={(date) => {
                  if (date) {
                    setSelectedDate(date);
                    const baseStart = getWeekStart(new Date());
                    const selectedWeekStart = getWeekStart(date);
                    const diffMs = selectedWeekStart.getTime() - baseStart.getTime();
                    const diffWeeks = Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
                    setWeekOffset(diffWeeks);
                    setCalendarOpen(false);
                  }
                }}
                locale={et}
              />
            </PopoverContent>
          </Popover>
          <Button size="icon" variant="outline" onClick={() => setWeekOffset(o => o + 1)} data-testid="button-next-week">
            <ChevronRight className="w-4 h-4" />
          </Button>
          {weekOffset !== 0 && (
            <Button size="sm" variant="ghost" onClick={() => setWeekOffset(0)}>
              Jooksev nädal
            </Button>
          )}
        </div>
      </div>

      {selectedTeamId ? (
        <>
          {/* Quick date entry */}
          <div className="flex flex-wrap gap-3 items-end p-3 rounded-lg border border-border bg-muted/30">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground font-medium">Lisa grupile päev</label>
              <Popover open={quickCalendarOpen} onOpenChange={setQuickCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-44 gap-2 justify-start text-sm font-normal"
                    data-testid="button-quick-date"
                  >
                    <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                    {format(quickDate, "d. MMMM", { locale: et })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={quickDate}
                    defaultMonth={quickDate}
                    disabled={{ after: new Date() }}
                    onSelect={(d) => { if (d) { setQuickDate(d); setQuickCalendarOpen(false); } }}
                    locale={et}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground font-medium">Spordiala</label>
              <Select value={quickActivityType} onValueChange={setQuickActivityType}>
                <SelectTrigger className="w-44" data-testid="select-quick-activity">
                  <SelectValue placeholder="Vali spordiala..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">- Tühi -</SelectItem>
                  {activityTypes.map((at: any) => (
                    <SelectItem key={at.id} value={at.activity_name}>
                      {at.activity_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleQuickAdd}
              disabled={formatDateForApi(quickDate) > todayStr}
              data-testid="button-quick-add"
            >
              Lisa kõigile
            </Button>
          </div>

          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground font-medium">Spordiala (vaikimisi)</label>
              <Select value={defaultActivityType} onValueChange={setDefaultActivityType}>
                <SelectTrigger className="w-48" data-testid="select-default-activity">
                  <SelectValue placeholder="Vali spordiala..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">- Tühi -</SelectItem>
                  {activityTypes.map((at: any) => (
                    <SelectItem key={at.id} value={at.activity_name} data-testid={`option-activity-${at.id}`}>
                      {at.activity_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground font-medium">Km (vaikimisi)</label>
              <Input
                type="number"
                step="0.1"
                min="0"
                value={defaultKm}
                onChange={e => setDefaultKm(e.target.value)}
                placeholder="0"
                className="w-24"
                data-testid="input-default-km"
              />
            </div>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">Õpilane</th>
                    {weekDays.map(d => {
                      const dateStr = formatDateForApi(d);
                      const abbr = getDayAbbr(d);
                      const isMon = isMonday(d);
                      return (
                        <th key={dateStr} className={cn(
                          "py-2 px-2 text-center font-medium text-muted-foreground min-w-12",
                          isMon && "text-primary"
                        )}>
                          <div className="flex flex-col items-center gap-0.5">
                            <span className={cn("text-xs font-semibold", isMon && "text-primary")}>{abbr}</span>
                            <span className="text-xs text-muted-foreground opacity-70">{formatShortDate(d)}</span>
                            {isMon && (
                              <Badge className="text-[9px] px-1 py-0 h-4 bg-primary/10 text-primary border-0 no-default-active-elevate">
                                algus
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-col gap-0.5 mt-1 items-center">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-xs h-6 px-1.5 text-muted-foreground"
                              onClick={() => markDayAll(dateStr)}
                              data-testid={`button-mark-day-${dateStr}`}
                            >
                              Kõik
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-xs h-5 px-1.5 text-muted-foreground/60"
                              onClick={() => clearDayAll(dateStr)}
                              data-testid={`button-clear-day-${dateStr}`}
                            >
                              Eemalda
                            </Button>
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-3 px-2 text-center font-medium text-muted-foreground text-xs">Kokku</th>
                    <th className="py-3 px-2 text-center font-medium text-muted-foreground"></th>
                  </tr>
                </thead>
                <tbody>
                  {activeStudents.map(student => {
                    const weekTotal = weekDays.filter(d => isActive(student.id, formatDateForApi(d))).length;
                    return (
                      <tr key={student.id} className="border-b border-border last:border-0">
                        <td className="py-2 px-2 pl-4 font-medium text-foreground whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <span className="text-sm">{student.full_name}</span>
                            <button
                              onClick={() => openEditDialog(student)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              data-testid={`button-edit-student-${student.id}`}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        {weekDays.map(d => {
                          const dateStr = formatDateForApi(d);
                          const isFuture = dateStr > todayStr;
                          const active = isActive(student.id, dateStr);
                          const isPending = pendingChanges[student.id]?.[dateStr] !== undefined || !!pendingDetails[student.id]?.[dateStr];
                          const logEntry = logs.find(l => l.student_id === student.id && l.date === dateStr);
                          const cellDet = pendingDetails[student.id]?.[dateStr];
                          const actType = cellDet?.activityType || pendingActivities[student.id]?.[dateStr] || logEntry?.activity_type || null;
                          const cellKm = cellDet?.km || (logEntry?.kilometers != null ? String(logEntry.kilometers) : "");
                          const cellMins = cellDet?.minutes || (logEntry?.minutes != null ? String(logEntry.minutes) : "");
                          const hasExtra = active && (actType || cellKm || cellMins);
                          const titleParts = [];
                          if (actType) titleParts.push(actType);
                          if (cellKm) titleParts.push(`${cellKm} km`);
                          if (cellMins) titleParts.push(`${cellMins} min`);
                          return (
                            <td key={dateStr} className="py-2 px-2 text-center">
                              <button
                                onClick={() => !isFuture && toggleCell(student.id, dateStr)}
                                disabled={isFuture}
                                data-testid={`cell-${student.id}-${dateStr}`}
                                title={isFuture ? "Tuleviku kuupäeva ei saa sisestada" : (active ? (titleParts.length ? titleParts.join(" · ") : "Klõpsa detailide muutmiseks") : "Klõpsa märkimiseks")}
                                className={cn(
                                  "w-9 rounded-md transition-all flex flex-col items-center justify-center mx-auto border",
                                  isFuture
                                    ? "bg-muted/50 border-muted text-muted-foreground/30 cursor-not-allowed"
                                    : active
                                      ? "bg-primary border-primary-border text-primary-foreground"
                                      : "bg-card border-card-border text-muted-foreground hover-elevate",
                                  isPending && !active && !isFuture && "border-dashed border-muted-foreground/50",
                                  hasExtra ? "h-14" : "h-9",
                                )}
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                                {active && actType && (
                                  <span className="text-[8px] leading-tight truncate max-w-8 opacity-80">{actType.length > 6 ? actType.slice(0, 5) + "…" : actType}</span>
                                )}
                                {active && (cellKm || cellMins) && (
                                  <span className="text-[8px] leading-tight opacity-80">
                                    {cellKm ? `${cellKm}km` : ""}{cellKm && cellMins ? " " : ""}{cellMins ? `${cellMins}′` : ""}
                                  </span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-2 px-2 text-center">
                          <span className={cn(
                            "text-sm font-semibold",
                            weekTotal >= 3 ? "text-primary" : "text-muted-foreground"
                          )}>
                            {weekTotal}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-xs h-7 px-2 text-muted-foreground whitespace-nowrap"
                            onClick={() => markAllWeek(student.id)}
                            data-testid={`button-mark-week-${student.id}`}
                          >
                            Kõik
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <Button
              onClick={handleSave}
              disabled={saving}
              data-testid="button-save"
              className="min-w-32"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvestab...</>
              ) : "Salvesta"}
            </Button>
            {hasPending && (
              <span className="text-sm text-muted-foreground">Salvestamata muudatused</span>
            )}
          </div>

          <ActivityTypesPanel teamId={selectedTeamId} activityTypes={activityTypes} />
          <MergeActivityTypesPanel />
        </>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">Vali tiim, et andmeid sisestada</p>
          </CardContent>
        </Card>
      )}

      {detailDialog && (() => {
        const dlStudent = students.find(s => s.id === detailDialog.studentId);
        const dlDetails = getCellDetails(detailDialog.studentId, detailDialog.dateStr);
        const [y, m, day] = detailDialog.dateStr.split("-");
        const dlDateLabel = `${parseInt(day)}.${parseInt(m)}.${y}`;
        return (
          <CellDetailDialog
            key={`${detailDialog.studentId}-${detailDialog.dateStr}`}
            isOpen={true}
            studentName={dlStudent?.full_name || ""}
            dateLabel={dlDateLabel}
            initialKm={dlDetails.km}
            initialMinutes={dlDetails.minutes}
            initialActivity={dlDetails.activityType}
            activityTypes={activityTypes}
            onSave={saveCellDetails}
            onRemove={removeCellFromDialog}
            onClose={() => setDetailDialog(null)}
          />
        );
      })()}

      <Dialog open={!!editingStudent} onOpenChange={(open) => !open && setEditingStudent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Muuda õpilast</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Täisnimi</label>
              <Input
                value={editForm.full_name}
                onChange={e => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
                data-testid="input-edit-full-name"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Kuvatav nimi</label>
              <Input
                value={editForm.display_name}
                onChange={e => setEditForm(prev => ({ ...prev, display_name: e.target.value }))}
                data-testid="input-edit-display-name"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Klass</label>
              <Input
                type="number"
                min={1}
                max={12}
                value={editForm.class_number}
                onChange={e => setEditForm(prev => ({ ...prev, class_number: parseInt(e.target.value) || 1 }))}
                data-testid="input-edit-class-number"
              />
            </div>
          </div>
          <DialogFooter className="flex justify-between sm:justify-between gap-2 mt-4">
            <div className="flex items-center gap-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteStudent}
                disabled={editSaving}
                data-testid="button-delete-student"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" /> {confirmDelete ? "Oled kindel?" : "Kustuta"}
              </Button>
              {confirmDelete && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDelete(false)}
                  data-testid="button-cancel-delete"
                >
                  Tühista
                </Button>
              )}
            </div>
            <Button
              onClick={handleEditSave}
              disabled={editSaving}
              data-testid="button-save-student"
            >
              {editSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Salvesta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Activity Types Panel ──────────────────────────────────────────────────────
function ActivityTypesPanel({ teamId, activityTypes }: { teamId: string; activityTypes: any[] }) {
  const { toast } = useToast();
  const [newType, setNewType] = useState("");
  const [adding, setAdding] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState("");
  const [savingDate, setSavingDate] = useState(false);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const currentMonthStr = format(new Date(), "yyyy-MM");
  const [newLoggedAt, setNewLoggedAt] = useState(currentMonthStr);

  const { data: allActivityTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/activity-types"],
    queryFn: () => fetch("/api/activity-types").then(r => r.json()),
  });

  const teamTypes = activityTypes.filter(t => t.team_id === teamId);

  const teamTypeNamesLower = new Set(teamTypes.map(t => t.activity_name.toLowerCase()));

  const otherTeamTypeNames = (() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const t of allActivityTypes) {
      const lower = t.activity_name.toLowerCase();
      if (!teamTypeNamesLower.has(lower) && !seen.has(lower)) {
        seen.add(lower);
        result.push(t.activity_name);
      }
    }
    return result;
  })();

  const suggestions = newType.trim()
    ? otherTeamTypeNames.filter(name =>
        name.toLowerCase().includes(newType.trim().toLowerCase())
      ).slice(0, 8)
    : [];

  const handleAdd = async () => {
    if (adding) return;
    const name = newType.trim();
    if (!name) return;
    if (teamTypes.some(t => t.activity_name.toLowerCase() === name.toLowerCase())) {
      toast({ title: "See spordiala on juba lisatud", variant: "destructive" });
      return;
    }
    setAdding(true);
    setShowSuggestions(false);
    try {
      await apiRequest("POST", "/api/activity-types", { team_id: teamId, activity_name: name, logged_at: newLoggedAt });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/public/leaderboard"] });
      setNewType("");
      toast({ title: "Spordiala lisatud!" });
    } catch {
      toast({ title: "Viga lisamisel", variant: "destructive" });
    } finally {
      setAdding(false);
    }
  };

  const handleSaveDate = async (id: string) => {
    if (!editingDate || savingDate) return;
    setSavingDate(true);
    try {
      await apiRequest("PATCH", `/api/activity-types/${id}/logged-at`, { logged_at: editingDate });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/public/leaderboard"] });
      setEditingDateId(null);
      toast({ title: "Kuupäev uuendatud!" });
    } catch {
      toast({ title: "Kuupäeva muutmine ebaõnnestus", variant: "destructive" });
    } finally {
      setSavingDate(false);
    }
  };

  const selectSuggestion = (name: string) => {
    setNewType(name);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const handleRename = async (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed || renaming) return;
    setRenaming(true);
    try {
      await apiRequest("PATCH", `/api/activity-types/${id}`, { activity_name: trimmed });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/public/leaderboard"] });
      setEditingId(null);
      setEditingName("");
      toast({ title: "Spordiala ümber nimetatud!" });
    } catch {
      toast({ title: "Ümbernimetamine ebaõnnestus", variant: "destructive" });
    } finally {
      setRenaming(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Spordialad / liikumisviisid</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {teamTypes.length > 0 ? (
            <div className="flex flex-col gap-1">
              {teamTypes.map(t => {
                const loggedAtStr = t.logged_at ? format(new Date(t.logged_at), "MMM yyyy", { locale: et }) : "";
                return editingId === t.id ? (
                  <div key={t.id} className="flex items-center gap-1">
                    <Input
                      value={editingName}
                      onChange={e => setEditingName(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") handleRename(t.id); if (e.key === "Escape") setEditingId(null); }}
                      className="h-7 text-xs w-36"
                      autoFocus
                      data-testid={`input-rename-activity-${t.id}`}
                    />
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleRename(t.id)} disabled={renaming} data-testid={`button-save-rename-${t.id}`}>
                      {renaming ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditingId(null)} data-testid={`button-cancel-rename-${t.id}`}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ) : (
                  <div key={t.id} className="flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="text-xs cursor-pointer hover:bg-secondary/80"
                      onClick={() => { setEditingId(t.id); setEditingName(t.activity_name); }}
                      data-testid={`badge-activity-type-${t.id}`}
                    >
                      {t.activity_name}
                      <Pencil className="w-2.5 h-2.5 ml-1 opacity-50" />
                    </Badge>
                    <button
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      onClick={() => { setEditingDateId(t.id); setEditingDate(t.logged_at ? format(new Date(t.logged_at), "yyyy-MM") : currentMonthStr); }}
                      data-testid={`button-edit-date-${t.id}`}
                      title="Muuda lisamise kuupäeva"
                    >
                      <CalendarIcon className="w-3 h-3" />
                      <span>{loggedAtStr}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Pole spordialasid lisatud</p>
          )}
          <div className="flex gap-2 flex-wrap">
            <div className="relative max-w-48 w-full">
              <Input
                ref={inputRef}
                placeholder="Lisa spordiala..."
                value={newType}
                onChange={e => {
                  setNewType(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  setTimeout(() => setShowSuggestions(false), 150);
                }}
                onKeyDown={e => e.key === "Enter" && handleAdd()}
                data-testid="input-new-activity-type"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div
                  ref={suggestionsRef}
                  className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-md shadow-md overflow-hidden"
                  data-testid="suggestions-dropdown"
                >
                  {suggestions.map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm text-popover-foreground hover-elevate cursor-pointer"
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => selectSuggestion(name)}
                      data-testid={`suggestion-item-${i}`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              type="month"
              value={newLoggedAt}
              onChange={e => setNewLoggedAt(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              data-testid="input-new-activity-logged-at"
            />
            <Button
              size="sm"
              onClick={handleAdd}
              disabled={adding || !newType.trim()}
              data-testid="button-add-activity-type"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : "Lisa"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={editingDateId !== null} onOpenChange={open => { if (!open) setEditingDateId(null); }}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-sm">Muuda lisamise kuupäeva</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-xs text-muted-foreground mb-2">
              Liikumisviis: <strong>{teamTypes.find(t => t.id === editingDateId)?.activity_name}</strong>
            </p>
            <input
              type="month"
              value={editingDate}
              onChange={e => setEditingDate(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              data-testid="input-edit-activity-date"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditingDateId(null)}>Tühista</Button>
            <Button size="sm" onClick={() => editingDateId && handleSaveDate(editingDateId)} disabled={savingDate || !editingDate}>
              {savingDate ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Salvesta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Merge Activity Types Panel ────────────────────────────────────────────────
function MergeActivityTypesPanel() {
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [targetName, setTargetName] = useState("");
  const [merging, setMerging] = useState(false);

  const { data: allActivityTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/activity-types"],
    queryFn: () => fetch("/api/activity-types").then(r => r.json()),
  });

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });

  const teamsById = Object.fromEntries(teams.map(t => [t.id, t]));

  const grouped: Record<string, { canonical: string; teamNames: string[] }> = {};
  for (const t of allActivityTypes) {
    const lower = t.activity_name.toLowerCase();
    if (!grouped[lower]) {
      grouped[lower] = { canonical: t.activity_name, teamNames: [] };
    }
    const teamName = teamsById[t.team_id]?.name || "?";
    if (!grouped[lower].teamNames.includes(teamName)) {
      grouped[lower].teamNames.push(teamName);
    }
  }

  const sortedNames = Object.keys(grouped).sort((a, b) => a.localeCompare(b, "et"));

  const toggleSelection = (lowerName: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(lowerName)) {
        next.delete(lowerName);
      } else {
        next.add(lowerName);
      }
      if (next.size > 0 && !targetName) {
        const first = Array.from(next)[0];
        setTargetName(grouped[first]?.canonical || first);
      }
      if (next.size === 0) {
        setTargetName("");
      }
      return next;
    });
  };

  const handleMerge = async () => {
    if (selected.size < 2 || !targetName.trim()) return;
    setMerging(true);
    try {
      const sourceNames = Array.from(selected).map(lower => grouped[lower]?.canonical || lower);
      const resp = await apiRequest("POST", "/api/activity-types/merge", {
        source_names: sourceNames,
        target_name: targetName.trim(),
      });
      const result = await resp.json();
      queryClient.invalidateQueries({ queryKey: ["/api/activity-types"] });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
      setSelected(new Set());
      setTargetName("");
      toast({
        title: "Spordialad ühtlustatud!",
        description: `${result.updatedLogs || 0} kirjet ja ${result.updatedTypes || 0} spordiala uuendatud.`,
      });
    } catch {
      toast({ title: "Viga", description: "Ühtlustamine ebaõnnestus", variant: "destructive" });
    } finally {
      setMerging(false);
    }
  };

  if (sortedNames.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Spordialade ühtlustamine</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Vali mitu spordiala nime, mida soovid ühe nime alla ühendada. Kõik seotud kirjed uuendatakse automaatselt.
        </p>
        <div className="max-h-64 overflow-y-auto space-y-1 border border-border rounded-md p-2">
          {sortedNames.map(lower => {
            const item = grouped[lower];
            const isChecked = selected.has(lower);
            return (
              <label
                key={lower}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-md cursor-pointer",
                  isChecked && "bg-primary/10"
                )}
                data-testid={`merge-checkbox-${lower}`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {
                    toggleSelection(lower);
                  }}
                  className="rounded border-border"
                />
                <span className="text-sm font-medium flex-1">{item.canonical}</span>
                <div className="flex flex-wrap gap-1">
                  {item.teamNames.map(tn => (
                    <Badge key={tn} variant="secondary" className="text-[10px] px-1.5 py-0">
                      {tn}
                    </Badge>
                  ))}
                </div>
              </label>
            );
          })}
        </div>

        {selected.size >= 2 && (
          <div className="flex flex-wrap gap-2 items-end">
            <div className="space-y-1 flex-1 min-w-40">
              <label className="text-xs font-medium text-muted-foreground">Uus ühtne nimi</label>
              <Input
                value={targetName}
                onChange={e => setTargetName(e.target.value)}
                placeholder="Sisesta uus nimi..."
                data-testid="input-merge-target-name"
              />
            </div>
            <Button
              onClick={handleMerge}
              disabled={merging || !targetName.trim()}
              data-testid="button-merge-activity-types"
            >
              {merging ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Ühtlusta ({selected.size} nime)
            </Button>
          </div>
        )}

        {selected.size === 1 && (
          <p className="text-xs text-muted-foreground">Vali vähemalt 2 spordiala ühtlustamiseks</p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Photo Entry Tab ───────────────────────────────────────────────────────────
function PhotoEntry() {
  const { toast } = useToast();
  const [imageBase64, setImageBase64] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [preview, setPreview] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<{ team: string | null; students: { name: string; activeDays: string[] }[] } | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [selectedWeekStart, setSelectedWeekStart] = useState(getWeekStart(new Date()));
  const [matchedStudents, setMatchedStudents] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });

  const EST_DAY_MAP: Record<string, number> = {
    "Esmaspäev": 6, "Teisipäev": 0, "Kolmapäev": 1, "Neljapäev": 2,
    "Reede": 3, "Laupäev": 4, "Pühapäev": 5,
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setPreview(dataUrl);
      const base64 = dataUrl.split(",")[1];
      setImageBase64(base64);
      setMimeType(file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const analyzePhoto = async () => {
    if (!imageBase64) return;
    setAnalyzing(true);
    try {
      const resp = await fetch("/api/analyze-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mimeType }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setResult(data);
        // Auto-match names
        const fuse = new Fuse(students, {
          keys: ["full_name", "display_name"],
          threshold: 0.35,
        });
        const matches: Record<number, string> = {};
        data.students?.forEach((s: any, i: number) => {
          const results = fuse.search(s.name);
          if (results.length > 0) {
            matches[i] = results[0].item.id;
          }
        });
        setMatchedStudents(matches);
      } else {
        toast({ title: "Viga analüüsimisel", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Viga", description: "Analüüsimine ebaõnnestus", variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!result) return;
    setSaving(true);
    const weekDays = getWeekDays(selectedWeekStart);
    const logs: any[] = [];

    result.students.forEach((s, i) => {
      const studentId = matchedStudents[i];
      if (!studentId) return;
      s.activeDays.forEach((dayName: string) => {
        const dayIdx = EST_DAY_MAP[dayName];
        if (dayIdx === undefined) return;
        const date = weekDays[dayIdx];
        logs.push({
          student_id: studentId,
          date: formatDateForApi(date),
          activity_type: null,
          points: 1,
          source: "photo",
        });
      });
    });

    try {
      const resp = await fetch("/api/activity-logs/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logs }),
      });
      if (resp.ok) {
        queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
        toast({ title: "Salvestatud!", description: `${logs.length} aktiivsust salvestatud.` });
        setResult(null);
        setPreview("");
        setImageBase64("");
      } else {
        toast({ title: "Viga", description: "Salvestamine ebaõnnestus", variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {!result ? (
        <>
          <div
            className={cn(
              "border-2 border-dashed border-border rounded-lg p-12 text-center transition-colors cursor-pointer hover-elevate",
              preview ? "border-primary/30" : ""
            )}
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            data-testid="dropzone-photo"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            {preview ? (
              <img src={preview} alt="Preview" className="max-h-64 mx-auto rounded-md object-contain" />
            ) : (
              <div className="space-y-2">
                <Camera className="w-10 h-10 mx-auto text-muted-foreground" />
                <p className="text-muted-foreground">Lohista foto siia või kliki üleslaadimiseks</p>
              </div>
            )}
          </div>

          {preview && (
            <div className="flex gap-3 items-center">
              <Button onClick={analyzePhoto} disabled={analyzing} data-testid="button-analyze">
                {analyzing ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analüüsin...</>
                ) : (
                  <><Camera className="w-4 h-4 mr-2" /> Analüüsi foto (AI)</>
                )}
              </Button>
              <Button variant="outline" onClick={() => { setPreview(""); setImageBase64(""); }}>
                Tühista
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tuvastatud tulemused</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {result.students.map((s, i) => {
                  const matched = students.find(st => st.id === matchedStudents[i]);
                  const unmatched = !matched;
                  return (
                    <div key={i} className={cn(
                      "flex items-center gap-3 p-3 rounded-md border",
                      unmatched ? "border-amber-300 bg-amber-50 dark:bg-amber-900/20" : "border-border"
                    )} data-testid={`photo-result-${i}`}>
                      {unmatched && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm">{s.name}</p>
                        {matched && (
                          <p className="text-xs text-muted-foreground">Vastab: {matched.full_name}</p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-1">
                          {s.activeDays.map(d => (
                            <Badge key={d} variant="secondary" className="text-xs">{d}</Badge>
                          ))}
                        </div>
                      </div>
                      {unmatched && (
                        <Select
                          value={matchedStudents[i] || ""}
                          onValueChange={v => setMatchedStudents(prev => ({ ...prev, [i]: v }))}
                        >
                          <SelectTrigger className="w-40">
                            <SelectValue placeholder="Vali õpilane..." />
                          </SelectTrigger>
                          <SelectContent>
                            {students.map(st => (
                              <SelectItem key={st.id} value={st.id}>
                                {st.display_name} ({st.full_name})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button onClick={handleConfirmSave} disabled={saving} data-testid="button-confirm-save">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
              Kinnita ja salvesta
            </Button>
            <Button variant="outline" onClick={() => setResult(null)}>Tagasi</Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sheets Import Tab ─────────────────────────────────────────────────────────
function SheetsImport() {
  const { toast } = useToast();
  const [csvText, setCsvText] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [parsed, setParsed] = useState<any[]>([]);
  const [matches, setMatches] = useState<Record<number, string>>({});
  const [importing, setImporting] = useState(false);

  const { data: students = [] } = useQuery<Student[]>({ queryKey: ["/api/students"] });
  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: existingActivityTypes = [] } = useQuery<any[]>({ queryKey: ["/api/activity-types"] });

  const CLASS_TO_TEAM: Record<string, string> = {
    "0": "Lasteaia laps",
    "1": "1.-2. klass", "2": "1.-2. klass",
    "3": "3.-4. klass", "4": "3.-4. klass",
    "5": "5.-6. klass", "6": "5.-6. klass",
    "7": "7.-8. klass", "8": "7.-8. klass",
    "9": "9. klass",
    "10": "Kooli töötaja (sh lasteaed)", "11": "Lapsevanem", "12": "Kogukonna liige",
    "lasteaia laps": "Lasteaia laps", "lasteaed": "Lasteaia laps", "lasteaia": "Lasteaia laps",
    "kooli personal": "Kooli töötaja (sh lasteaed)", "personal": "Kooli töötaja (sh lasteaed)",
    "kooli töötaja": "Kooli töötaja (sh lasteaed)", "töötaja": "Kooli töötaja (sh lasteaed)",
    "õpetaja": "Kooli töötaja (sh lasteaed)", "õpetajad": "Kooli töötaja (sh lasteaed)",
    "lapsevanem": "Lapsevanem", "lapsevanemad": "Lapsevanem",
    "kogukond": "Kogukonna liige", "kogukonna liige": "Kogukonna liige",
    "vilistlane": "Kooli töötaja (sh lasteaed)", "vilistlased": "Kooli töötaja (sh lasteaed)",
    "hoolekogu": "Kooli töötaja (sh lasteaed)", "hoolekogu liige": "Kooli töötaja (sh lasteaed)",
    "juhtkond": "Kooli töötaja (sh lasteaed)", "direktor": "Kooli töötaja (sh lasteaed)",
    "tugipersonal": "Kooli töötaja (sh lasteaed)", "tugiisik": "Kooli töötaja (sh lasteaed)",
    "kooli sõber": "Kooli töötaja (sh lasteaed)", "külalisõpetaja": "Kooli töötaja (sh lasteaed)",
  };

  const resolveTeam = (classStr: string): Team | undefined => {
    const key = classStr.trim().toLowerCase().replace(". klass", "").replace(".klass", "");
    if (CLASS_TO_TEAM[key]) return teams.find(t => t.name === CLASS_TO_TEAM[key]);
    for (const [pattern, teamName] of Object.entries(CLASS_TO_TEAM)) {
      if (key.includes(pattern)) return teams.find(t => t.name === teamName);
    }
    return undefined;
  };

  const parseCSV = (text: string) => {
    const lines = text.trim().split("\n");
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
    return lines.slice(1).map(line => {
      const values = line.split(",").map(v => v.trim().replace(/"/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] || ""; });
      return row;
    });
  };

  const getRowName = (row: Record<string, string>) => row["Nimi"] || row["Name"] || row["name"] || Object.values(row)[1] || "";

  const normalizeDate = (raw: string): string => {
    if (!raw) return "";
    const trimmed = raw.trim();
    // Already ISO: 2025-03-16
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    // MM/DD/YYYY or M/D/YYYY (Google Sheets US format)
    const us = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (us) {
      const [, m, d, y] = us;
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    // DD.MM.YYYY (Estonian format)
    const et = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (et) {
      const [, d, m, y] = et;
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    return trimmed;
  };

  const getRowDate = (row: Record<string, string>) => {
    const raw = row["Kuupäev"] || row["Date"] || row["date"] || Object.values(row)[2] || "";
    return normalizeDate(raw);
  };
  const getRowActivity = (row: Record<string, string>) => row["Tegevus"] || row["Activity"] || row["activity"] || row["Spordiala"] || row["spordiala"] || null;
  const getRowKm = (row: Record<string, string>) => row["Kilomeetrid"] || row["Km"] || row["km"] || row["Kilometers"] || row["kilometers"] || null;
  const getRowMinutes = (row: Record<string, string>) => row["Minutid"] || row["Minutes"] || row["minutes"] || row["Min"] || row["min"] || null;
  const getRowClass = (row: Record<string, string>) => row["Klass"] || row["Class"] || row["class"] || row["Kategooria"] || row["Category"] || row["category"] || row["Klass/kategooria"] || row["klass/kategooria"] || null;

  const processCSV = (text: string) => {
    const rows = parseCSV(text);
    const fuse = new Fuse(students, {
      keys: ["full_name", "display_name"],
      threshold: 0.35,
    });
    const newMatches: Record<number, string> = {};
    rows.forEach((row, i) => {
      const name = getRowName(row);
      if (name) {
        const results = fuse.search(name);
        if (results.length > 0) {
          newMatches[i] = results[0].item.id;
        }
      }
    });
    setParsed(rows);
    setMatches(newMatches);
  };

  const fetchFromSheets = async () => {
    if (!sheetUrl) return;
    setFetching(true);
    try {
      // Extract sheet ID and convert to CSV export URL
      const match = sheetUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
      const gidMatch = sheetUrl.match(/gid=(\d+)/);
      if (!match) {
        toast({ title: "Vigane URL", description: "Sisesta korrektne Google Sheets URL", variant: "destructive" });
        return;
      }
      const sheetId = match[1];
      const gid = gidMatch?.[1] || "0";
      const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
      const resp = await fetch("/api/fetch-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: exportUrl }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setCsvText(data.csv);
        processCSV(data.csv);
      } else {
        toast({ title: "Viga", description: data.error, variant: "destructive" });
      }
    } finally {
      setFetching(false);
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const newStudentRows: { rowIndex: number; name: string; classStr: string; team: Team }[] = [];
      for (let i = 0; i < parsed.length; i++) {
        if (matches[i]) continue;
        const row = parsed[i];
        const name = getRowName(row);
        const classStr = getRowClass(row);
        if (!name || !classStr) continue;
        const team = resolveTeam(classStr);
        if (team) {
          newStudentRows.push({ rowIndex: i, name: name.trim(), classStr: classStr.trim(), team });
        }
      }

      const createdStudents: Record<number, string> = {};
      const createdByKey: Record<string, string> = {};
      for (const ns of newStudentRows) {
        const dedupeKey = `${ns.name.toLowerCase()}|${ns.team.id}`;
        if (createdByKey[dedupeKey]) {
          createdStudents[ns.rowIndex] = createdByKey[dedupeKey];
          continue;
        }
        try {
          const TEAM_TO_CLASS: Record<string, number> = { "Lasteaia laps": 0, "Kooli töötaja (sh lasteaed)": 10, "Lapsevanem": 11, "Kogukonna liige": 12 };
          const parsed = parseInt(ns.classStr);
          const classNum = !isNaN(parsed) && parsed > 0 ? parsed : (TEAM_TO_CLASS[ns.team.name] ?? 0);
          const resp = await apiRequest("POST", "/api/students", {
            full_name: ns.name,
            display_name: ns.name.split(" ")[0],
            team_id: ns.team.id,
            class_number: classNum,
            is_active: true,
          });
          const created = await resp.json();
          createdStudents[ns.rowIndex] = created.id;
          createdByKey[dedupeKey] = created.id;
        } catch {
          // skip if creation fails
        }
      }

      const allMatches = { ...matches, ...createdStudents };

      const logs: any[] = [];
      parsed.forEach((row, i) => {
        const studentId = allMatches[i];
        if (!studentId) return;
        const dateStr = getRowDate(row);
        const activityType = getRowActivity(row);
        const km = getRowKm(row);
        const minutes = getRowMinutes(row);
        if (!dateStr) return;
        logs.push({
          student_id: studentId,
          date: dateStr,
          activity_type: activityType || null,
          points: 1,
          source: "sheets",
          kilometers: km && isFinite(parseFloat(String(km).replace(",", "."))) ? parseFloat(String(km).replace(",", ".")) : undefined,
          minutes: minutes && isFinite(parseInt(String(minutes))) ? parseInt(String(minutes)) : undefined,
        });
      });

      const resp = await fetch("/api/activity-logs/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logs }),
      });
      if (resp.ok) {
        const activityTypePairs = new Map<string, string>();
        for (let i = 0; i < parsed.length; i++) {
          const studentId = allMatches[i];
          if (!studentId) continue;
          const activityType = getRowActivity(parsed[i]);
          if (!activityType) continue;
          const student = students.find(s => s.id === studentId) ||
            newStudentRows.find(ns => createdStudents[ns.rowIndex] === studentId);
          const teamId = student && 'team_id' in student ? student.team_id : (student as any)?.team?.id;
          if (teamId) {
            const key = `${activityType.toLowerCase()}|${teamId}`;
            if (!activityTypePairs.has(key)) activityTypePairs.set(key, activityType);
          }
        }
        let newTypesCount = 0;
        for (const [key, actName] of activityTypePairs) {
          const teamId = key.split("|")[1];
          const exists = existingActivityTypes.some((at: any) =>
            at.team_id === teamId && at.activity_name.toLowerCase() === actName.toLowerCase()
          );
          if (!exists) {
            try {
              await apiRequest("POST", "/api/activity-types", { team_id: teamId, activity_name: actName });
              newTypesCount++;
            } catch {}
          }
        }

        queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
        queryClient.invalidateQueries({ queryKey: ["/api/students"] });
        queryClient.invalidateQueries({ queryKey: ["/api/activity-types"] });
        const newCount = Object.keys(createdStudents).length;
        let desc = `${logs.length} kirjet imporditud.`;
        if (newCount > 0) desc += ` ${newCount} uut õpilast loodud.`;
        if (newTypesCount > 0) desc += ` ${newTypesCount} uut spordiala lisatud.`;
        toast({ title: "Imporditud!", description: desc });
        setParsed([]);
        setCsvText("");
      } else {
        toast({ title: "Viga", description: "Import ebaõnnestus", variant: "destructive" });
      }
    } finally {
      setImporting(false);
    }
  };

  const matchedCount = parsed.filter((_, i) => matches[i]).length;
  const autoCreateCount = parsed.filter((_, i) => {
    if (matches[i]) return false;
    const row = parsed[i];
    const classStr = getRowClass(row);
    return !!classStr && !!getRowName(row) && !!resolveTeam(classStr);
  }).length;
  const unmatchedCount = parsed.length - matchedCount - autoCreateCount;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Google Sheets import</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <input
              type="url"
              className="flex-1 h-9 px-3 rounded-md border border-input bg-background text-sm"
              placeholder="https://docs.google.com/spreadsheets/d/..."
              value={sheetUrl}
              onChange={e => setSheetUrl(e.target.value)}
              data-testid="input-sheet-url"
            />
            <Button onClick={fetchFromSheets} disabled={fetching || !sheetUrl} data-testid="button-fetch-sheets">
              {fetching ? <Loader2 className="w-4 h-4 animate-spin" /> : "Laadi"}
            </Button>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-2">Või kleebi CSV sisu siia:</p>
            <textarea
              className="w-full h-24 px-3 py-2 rounded-md border border-input bg-background text-sm font-mono"
              placeholder="Timestamp,Nimi,Kuupäev,Tegevus..."
              value={csvText}
              onChange={e => { setCsvText(e.target.value); processCSV(e.target.value); }}
              data-testid="input-csv"
            />
          </div>
        </CardContent>
      </Card>

      {parsed.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Badge variant="secondary">{matchedCount} tuvastatud</Badge>
            {autoCreateCount > 0 && (
              <Badge className="bg-blue-100 text-blue-800 border-0 dark:bg-blue-900/30 dark:text-blue-400">
                {autoCreateCount} uut õpilast
              </Badge>
            )}
            {unmatchedCount > 0 && (
              <Badge className="bg-amber-100 text-amber-800 border-0 dark:bg-amber-900/30 dark:text-amber-400">
                {unmatchedCount} tuvastamata
              </Badge>
            )}
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-4 font-medium text-muted-foreground">Nimi</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">Kuupäev</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Tegevus</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Km</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground text-xs">Min</th>
                    <th className="text-left py-2 px-4 font-medium text-muted-foreground">Vastab</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.map((row, i) => {
                    const name = getRowName(row) || "?";
                    const dateStr = getRowDate(row) || "?";
                    const activity = getRowActivity(row);
                    const km = getRowKm(row);
                    const minutes = getRowMinutes(row);
                    const classStr = getRowClass(row);
                    const matched = students.find(s => s.id === matches[i]);
                    const canAutoCreate = !matched && !!classStr && !!resolveTeam(classStr);
                    return (
                      <tr key={i} className={cn(
                        "border-b border-border last:border-0",
                        !matched && !canAutoCreate && "bg-amber-50 dark:bg-amber-900/10",
                        canAutoCreate && "bg-blue-50 dark:bg-blue-900/10"
                      )}>
                        <td className="py-2 px-4">{name}</td>
                        <td className="py-2 px-2 text-xs">{dateStr}</td>
                        <td className="py-2 px-2 text-xs text-muted-foreground">{activity || "—"}</td>
                        <td className="py-2 px-2 text-xs text-muted-foreground">{km || "—"}</td>
                        <td className="py-2 px-2 text-xs text-muted-foreground">{minutes || "—"}</td>
                        <td className="py-2 px-4">
                          {matched ? (
                            <span className="text-green-700 dark:text-green-400 font-medium">{matched.display_name}</span>
                          ) : canAutoCreate ? (
                            <span className="text-blue-600 dark:text-blue-400 text-xs font-medium">+ uus ({classStr})</span>
                          ) : (
                            <Select
                              value={matches[i] || ""}
                              onValueChange={v => setMatches(prev => ({ ...prev, [i]: v }))}
                            >
                              <SelectTrigger className="h-7 w-36 text-xs">
                                <SelectValue placeholder="Vali..." />
                              </SelectTrigger>
                              <SelectContent>
                                {students.map(s => (
                                  <SelectItem key={s.id} value={s.id} className="text-xs">
                                    {s.display_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Button onClick={handleImport} disabled={importing || (matchedCount + autoCreateCount) === 0} data-testid="button-import">
            {importing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 mr-2" />}
            Impordi {matchedCount + autoCreateCount} kirjet
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Group Entry ───────────────────────────────────────────────────────────────
function GroupEntry() {
  const { toast } = useToast();
  const [teamId, setTeamId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [activityType, setActivityType] = useState("");
  const [km, setKm] = useState("");
  const [minutes, setMinutes] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: teams = [] } = useQuery<Team[]>({ queryKey: ["/api/teams"] });
  const { data: activitySuggestions = [] } = useQuery<string[]>({
    queryKey: ["/api/public/activity-suggestions"],
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!teamId || !date) {
      toast({ title: "Viga", description: "Grupp ja kuupäev on kohustuslikud.", variant: "destructive" });
      return;
    }
    const kmVal = km.trim().replace(",", ".");
    const minVal = minutes.trim();
    setSaving(true);
    try {
      await apiRequest("POST", "/api/group-activity-logs", {
        team_id: teamId,
        date,
        activity_type: activityType.trim() || null,
        kilometers: kmVal === "" ? null : parseFloat(kmVal),
        minutes: minVal === "" ? null : parseInt(minVal),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      setActivityType("");
      setKm("");
      setMinutes("");
      toast({ title: "Grupikirje lisatud!" });
    } catch {
      toast({ title: "Viga", description: "Lisamine ebaõnnestus.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">Grupp *</label>
              <Select value={teamId} onValueChange={setTeamId}>
                <SelectTrigger data-testid="select-group-team">
                  <SelectValue placeholder="Vali grupp..." />
                </SelectTrigger>
                <SelectContent>
                  {teams.map(t => (
                    <SelectItem key={t.id} value={t.id} data-testid={`option-group-team-${t.id}`}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">Kuupäev *</label>
              <Input
                type="date"
                value={date}
                max={todayStr}
                onChange={e => setDate(e.target.value)}
                data-testid="input-group-date"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Liikumisviis</label>
            <Input
              type="text"
              placeholder="nt Discgolf, Jalgpall..."
              value={activityType}
              onChange={e => setActivityType(e.target.value)}
              list="group-activity-suggestions"
              data-testid="input-group-activity"
            />
            <datalist id="group-activity-suggestions">
              {activitySuggestions.map(s => <option key={s} value={s} />)}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">Kilomeetrid</label>
              <Input
                type="text"
                inputMode="decimal"
                placeholder="—"
                value={km}
                onChange={e => setKm(e.target.value)}
                data-testid="input-group-km"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium">Minutid</label>
              <Input
                type="number"
                min="0"
                max="1440"
                placeholder="—"
                value={minutes}
                onChange={e => setMinutes(e.target.value)}
                data-testid="input-group-minutes"
              />
            </div>
          </div>

          <Button type="submit" disabled={saving || !teamId || !date} data-testid="button-group-submit">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
            Lisa grupikirje
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function Sisesta() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Sisesta andmed</h1>
        <p className="text-sm text-muted-foreground mt-1">Lisa aktiivsuspunkte käsitsi, foto põhjal või Google Sheetsist</p>
      </div>

      <Tabs defaultValue="manual">
        <TabsList data-testid="tabs-sisesta">
          <TabsTrigger value="manual" data-testid="tab-manual">Käsitsi sisestamine</TabsTrigger>
          <TabsTrigger value="group" data-testid="tab-group">Grupikirje</TabsTrigger>
          <TabsTrigger value="photo" data-testid="tab-photo">Foto sisestamine</TabsTrigger>
          <TabsTrigger value="sheets" data-testid="tab-sheets">Google Sheets</TabsTrigger>
        </TabsList>

        <TabsContent value="manual" className="mt-4">
          <ManualEntry />
        </TabsContent>

        <TabsContent value="group" className="mt-4">
          <GroupEntry />
        </TabsContent>

        <TabsContent value="photo" className="mt-4">
          <PhotoEntry />
        </TabsContent>

        <TabsContent value="sheets" className="mt-4">
          <SheetsImport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
