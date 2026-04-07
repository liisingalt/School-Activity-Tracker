import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, X, Check, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface LogEntry {
  id: string;
  created_at: string;
  student_id: string | null;
  name: string;
  submitted_name: string | null;
  team_name: string | null;
  date: string;
  activity_type: string | null;
  kilometers: number | null;
  minutes: number | null;
  source: string;
  is_group: boolean;
}

type EditState = {
  name: string;
  date: string;
  activity_type: string;
  kilometers: string;
  minutes: string;
};

const SOURCE_LABELS: Record<string, string> = {
  public: "vorm",
  form: "sheets",
  manual: "admin",
  photo: "foto",
  sheets: "sheets",
  nadal: "nädal",
  grupp: "grupp",
};

function formatDateTime(isoStr: string): string {
  const d = new Date(isoStr);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getDate()}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  const [y, m, day] = dateStr.split("-");
  return `${parseInt(day)}.${parseInt(m)}.${y}`;
}

export default function Kirjed() {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<EditState>({ name: "", date: "", activity_type: "", kilometers: "", minutes: "" });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [filterDate, setFilterDate] = useState("");
  const [filterName, setFilterName] = useState("");

  const { data: logs = [], isLoading, isError } = useQuery<LogEntry[]>({
    queryKey: ["/api/logs"],
  });

  const { data: activitySuggestions = [] } = useQuery<string[]>({
    queryKey: ["/api/public/activity-suggestions"],
  });

  const filteredLogs = logs.filter(log => {
    if (filterDate && log.date !== filterDate) return false;
    if (filterName && !log.name.toLowerCase().includes(filterName.toLowerCase())) return false;
    return true;
  });

  const hasFilter = filterDate !== "" || filterName !== "";

  const patchMutation = useMutation({
    mutationFn: async ({ id, data, isGroup }: { id: string; data: Record<string, any>; isGroup: boolean }) => {
      const url = isGroup ? `/api/group-activity-logs/${id}` : `/api/activity-logs/${id}`;
      return apiRequest("PATCH", url, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      setEditingId(null);
      toast({ title: "Kirje uuendatud" });
    },
    onError: (e: Error) => {
      toast({ variant: "destructive", title: "Viga", description: e.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ id, isGroup }: { id: string; isGroup: boolean }) => {
      const url = isGroup ? `/api/group-activity-logs/${id}` : `/api/activity-logs/${id}`;
      return apiRequest("DELETE", url);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/logs"] });
      setConfirmDeleteId(null);
      toast({ title: "Kirje kustutatud" });
    },
    onError: (e: Error) => {
      toast({ variant: "destructive", title: "Viga", description: e.message });
    },
  });

  function startEdit(log: LogEntry) {
    setConfirmDeleteId(null);
    setEditingId(log.id);
    setEditValues({
      name: log.name,
      date: log.date,
      activity_type: log.activity_type || "",
      kilometers: log.kilometers != null ? String(log.kilometers) : "",
      minutes: log.minutes != null ? String(log.minutes) : "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function saveEdit(log: LogEntry) {
    const kmStr = editValues.kilometers.trim().replace(",", ".");
    const minStr = editValues.minutes.trim();
    const data: Record<string, any> = {
      date: editValues.date || log.date,
      activity_type: editValues.activity_type.trim() || null,
      kilometers: kmStr === "" ? null : parseFloat(kmStr),
      minutes: minStr === "" ? null : parseInt(minStr),
    };
    if (!log.student_id && !log.is_group) {
      data.submitted_name = editValues.name.trim() || null;
    }
    patchMutation.mutate({ id: log.id, data, isGroup: log.is_group });
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  const countLabel = isLoading
    ? "Laadin..."
    : hasFilter
      ? `${filteredLogs.length} kirjet (kokku ${logs.length})`
      : `Kõik süsteemi sisestused — ${logs.length} kirjet`;

  return (
    <div className="p-6 max-w-full mx-auto">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-foreground">Sisestused</h1>
        <p className="text-sm text-muted-foreground mt-1">{countLabel}</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Kuupäev</label>
          <Input
            type="date"
            className="h-8 text-sm w-40"
            value={filterDate}
            max={todayStr}
            onChange={e => setFilterDate(e.target.value)}
            data-testid="filter-date"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Nimi</label>
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              className="h-8 text-sm pl-7 w-48"
              placeholder="Otsi nime..."
              value={filterName}
              onChange={e => setFilterName(e.target.value)}
              data-testid="filter-name"
            />
          </div>
        </div>
        {hasFilter && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => { setFilterDate(""); setFilterName(""); }}
            data-testid="button-clear-filters"
          >
            <X className="w-3.5 h-3.5 mr-1" />
            Tühjenda
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-8 text-center text-destructive">
              Kirjete laadimine ebaõnnestus. Veendu, et oled sisse logitud.
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm">
              {hasFilter ? "Filtritele vastavaid kirjeid ei leitud" : "Kirjeid pole veel"}
            </div>
          ) : (
            <>
              <datalist id="activity-suggestions-list">
                {activitySuggestions.map(s => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left py-2.5 px-4 font-medium text-muted-foreground whitespace-nowrap">Aeg</th>
                    <th className="text-left py-2.5 px-4 font-medium text-muted-foreground whitespace-nowrap">Nimi</th>
                    <th className="text-left py-2.5 px-4 font-medium text-muted-foreground whitespace-nowrap">Klass/kategooria</th>
                    <th className="text-left py-2.5 px-4 font-medium text-muted-foreground whitespace-nowrap">Kuupäev</th>
                    <th className="text-left py-2.5 px-3 font-medium text-muted-foreground whitespace-nowrap">Kilomeetrid</th>
                    <th className="text-left py-2.5 px-3 font-medium text-muted-foreground whitespace-nowrap">
                      <span className="flex items-center gap-1.5">
                        Liikumisviis
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 font-normal text-muted-foreground">admin</Badge>
                      </span>
                    </th>
                    <th className="text-left py-2.5 px-3 font-medium text-muted-foreground whitespace-nowrap">Minutid</th>
                    <th className="py-2.5 px-4 font-medium text-muted-foreground w-24"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map(log => {
                    const isEditing = editingId === log.id;
                    const isConfirmDelete = confirmDeleteId === log.id;
                    return (
                      <tr
                        key={log.id}
                        className={cn(
                          "border-b border-border last:border-0 transition-colors",
                          isEditing ? "bg-primary/5" : "hover:bg-muted/30"
                        )}
                        data-testid={`row-log-${log.id}`}
                      >
                        {/* Aeg */}
                        <td className="py-2 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs text-foreground">{formatDateTime(log.created_at)}</span>
                            {log.source && (
                              <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 w-fit text-muted-foreground">
                                {SOURCE_LABELS[log.source] || log.source}
                              </Badge>
                            )}
                          </div>
                        </td>

                        {/* Nimi */}
                        <td className="py-2 px-4 whitespace-nowrap">
                          {isEditing ? (
                            (log.student_id || log.is_group) ? (
                              <span className="font-medium text-muted-foreground" title={log.is_group ? "Grupi nimi muutmiseks mine Tiimid lehele" : "Õpilase nimi muutmiseks mine Tiimid lehele"}>
                                {log.name}
                              </span>
                            ) : (
                              <Input
                                className="h-7 text-xs w-36"
                                value={editValues.name}
                                onChange={e => setEditValues(v => ({ ...v, name: e.target.value }))}
                                data-testid={`input-edit-name-${log.id}`}
                              />
                            )
                          ) : (
                            <span className="font-medium">{log.name}</span>
                          )}
                        </td>

                        {/* Klass/kategooria — read-only */}
                        <td className="py-2 px-4 whitespace-nowrap text-muted-foreground text-xs">
                          {log.team_name || "—"}
                        </td>

                        {/* Kuupäev */}
                        <td className="py-2 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <Input
                              type="date"
                              className="h-7 text-xs w-36"
                              value={editValues.date}
                              max={todayStr}
                              onChange={e => setEditValues(v => ({ ...v, date: e.target.value }))}
                              data-testid={`input-edit-date-${log.id}`}
                            />
                          ) : (
                            <span>{formatDate(log.date)}</span>
                          )}
                        </td>

                        {/* Kilomeetrid */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <Input
                              type="text"
                              inputMode="decimal"
                              className="h-7 text-xs w-20"
                              value={editValues.kilometers}
                              onChange={e => setEditValues(v => ({ ...v, kilometers: e.target.value }))}
                              placeholder="—"
                              data-testid={`input-edit-km-${log.id}`}
                            />
                          ) : (
                            <span>{log.kilometers != null ? `${Math.round(log.kilometers * 10) / 10} km` : "—"}</span>
                          )}
                        </td>

                        {/* Liikumisviis */}
                        <td className="py-2 px-3">
                          {isEditing ? (
                            <Input
                              type="text"
                              className="h-7 text-xs w-36"
                              value={editValues.activity_type}
                              onChange={e => setEditValues(v => ({ ...v, activity_type: e.target.value }))}
                              placeholder="—"
                              list="activity-suggestions-list"
                              data-testid={`input-edit-activity-${log.id}`}
                            />
                          ) : (
                            <div className="flex flex-col gap-0.5 whitespace-nowrap">
                              <span>{log.activity_type || "—"}</span>
                              <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 w-fit text-muted-foreground">admin</Badge>
                            </div>
                          )}
                        </td>

                        {/* Minutid */}
                        <td className="py-2 px-3 whitespace-nowrap">
                          {isEditing ? (
                            <Input
                              type="number"
                              min="0"
                              max="1440"
                              className="h-7 text-xs w-20"
                              value={editValues.minutes}
                              onChange={e => setEditValues(v => ({ ...v, minutes: e.target.value }))}
                              placeholder="—"
                              data-testid={`input-edit-minutes-${log.id}`}
                            />
                          ) : (
                            <span>{log.minutes != null ? `${log.minutes} min` : "—"}</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-2 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <div className="flex gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950"
                                onClick={() => saveEdit(log)}
                                disabled={patchMutation.isPending}
                                title="Salvesta"
                                data-testid={`button-save-${log.id}`}
                              >
                                <Check className="w-4 h-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={cancelEdit}
                                title="Tühista"
                                data-testid={`button-cancel-edit-${log.id}`}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ) : isConfirmDelete ? (
                            <div className="flex items-center gap-1">
                              <span className="text-xs text-red-500 mr-0.5">Kustuta?</span>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-6 px-2 text-xs"
                                onClick={() => deleteMutation.mutate({ id: log.id, isGroup: log.is_group })}
                                disabled={deleteMutation.isPending}
                                data-testid={`button-confirm-delete-${log.id}`}
                              >
                                Jah
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-xs"
                                onClick={() => setConfirmDeleteId(null)}
                                data-testid={`button-cancel-delete-${log.id}`}
                              >
                                Ei
                              </Button>
                            </div>
                          ) : (
                            <div className="flex gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => startEdit(log)}
                                title="Muuda"
                                data-testid={`button-edit-${log.id}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-muted-foreground hover:text-red-600"
                                onClick={() => { setEditingId(null); setConfirmDeleteId(log.id); }}
                                title="Kustuta"
                                data-testid={`button-delete-${log.id}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
