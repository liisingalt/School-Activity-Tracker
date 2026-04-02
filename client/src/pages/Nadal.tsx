import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Heart, CheckCircle2, Loader2, RotateCcw, Search, UserPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import PublicNav from "@/components/PublicNav";
import WriteToAdmin from "@/components/WriteToAdmin";
import ModeSwitcher from "@/components/ModeSwitcher";

const CATEGORIES = [
  "Lasteaia laps", "Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige",
  "1. klass", "2. klass", "3. klass", "4. klass",
  "5. klass", "6. klass", "7. klass", "8. klass", "9. klass",
];

const DAY_LABELS = ["E", "T", "K", "N", "R", "L", "P"];
const DAY_NAMES = ["Esmaspäev", "Teisipäev", "Kolmapäev", "Neljapäev", "Reede", "Laupäev", "Pühapäev"];

type NameOption = { id: string; full_name: string; display_name: string };

type DayEntry = {
  active: boolean;
  kilometers: string;
  activityType: string;
  minutes: string;
};

const MONTH_NAMES = ["jaan", "veebr", "märts", "apr", "mai", "juuni", "juuli", "aug", "sept", "okt", "nov", "dets"];

function getWeekDates(offset: number = 0): string[] {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function formatWeekLabel(dates: string[]): string {
  const start = new Date(dates[0] + "T00:00:00");
  const end = new Date(dates[6] + "T00:00:00");
  const startFmt = `${start.getDate()}. ${MONTH_NAMES[start.getMonth()]}`;
  const endFmt = `${end.getDate()}. ${MONTH_NAMES[end.getMonth()]}`;
  return `${startFmt} – ${endFmt}`;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getDate()}.${d.getMonth() + 1}`;
}

export default function Nadal() {
  const { toast } = useToast();
  const today = todayStr();

  const [weekOffset, setWeekOffset] = useState(0);
  const weekDates = getWeekDates(weekOffset);

  const [category, setCategory] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [customName, setCustomName] = useState("");
  const [useCustomName, setUseCustomName] = useState(false);
  const [nameSearch, setNameSearch] = useState("");
  const [showNameDropdown, setShowNameDropdown] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedCount, setSubmittedCount] = useState(0);

  const emptyEntries = (): DayEntry[] => getWeekDates(0).map(() => ({
    active: false,
    kilometers: "",
    activityType: "",
    minutes: "",
  }));

  const [dayEntries, setDayEntries] = useState<DayEntry[]>(emptyEntries);
  const [baselineEntries, setBaselineEntries] = useState<DayEntry[]>(emptyEntries);

  const hasUnsavedChanges = dayEntries.some((entry, i) => {
    const base = baselineEntries[i];
    return (
      entry.active !== base.active ||
      entry.kilometers !== base.kilometers ||
      entry.activityType !== base.activityType ||
      entry.minutes !== base.minutes
    );
  });

  function changeWeek(newOffset: number) {
    if (hasUnsavedChanges) {
      toast({
        variant: "destructive",
        title: "Salvesta enne nädala vahetamist",
        description: "Sul on salvestamata muutusi. Salvesta esmalt või tühista muutused.",
      });
      return;
    }
    setWeekOffset(newOffset);
    const blank = getWeekDates(newOffset).map(() => ({ active: false, kilometers: "", activityType: "", minutes: "" }));
    setDayEntries(blank);
    setBaselineEntries(blank);
  }

  const { data: nameOptions = [], isLoading: namesLoading } = useQuery<NameOption[]>({
    queryKey: ["/api/public/names", category],
    queryFn: () => fetch(`/api/public/names?category=${encodeURIComponent(category)}`).then(r => r.json()),
    enabled: !!category,
  });

  const { data: activitySuggestions = [] } = useQuery<string[]>({
    queryKey: ["/api/public/activity-suggestions"],
  });

  const trimmedSearch = nameSearch.trim().toLowerCase();
  const filteredNames = trimmedSearch.length > 0
    ? nameOptions.filter(n =>
        n.full_name.toLowerCase().includes(trimmedSearch) ||
        n.display_name.toLowerCase().includes(trimmedSearch)
      )
    : nameOptions;

  const selectedStudent = nameOptions.find(n => n.id === selectedStudentId);

  const submitName = useCustomName ? customName.trim() : selectedStudent ? selectedStudent.full_name : nameSearch.trim();

  const { data: weekEntries = [] } = useQuery<{ date: string; kilometers: number | null; minutes: number | null; activity_type: string | null }[]>({
    queryKey: ["/api/public/week-entries", submitName, category, weekDates[0], weekDates[6]],
    queryFn: () => fetch(
      `/api/public/week-entries?name=${encodeURIComponent(submitName)}&category=${encodeURIComponent(category)}&week_start=${weekDates[0]}&week_end=${weekDates[6]}`
    ).then(r => r.json()),
    enabled: !!submitName && !!category,
  });

  useEffect(() => {
    if (!submitName || !category) {
      const blank = weekDates.map(() => ({ active: false, kilometers: "", activityType: "", minutes: "" }));
      setDayEntries(blank);
      setBaselineEntries(blank);
      return;
    }
    const entryByDate = new Map(weekEntries.map(e => [e.date, e]));
    const loaded = weekDates.map(date => {
      const existing = entryByDate.get(date);
      if (existing) {
        return {
          active: true,
          kilometers: existing.kilometers != null ? String(existing.kilometers) : "",
          activityType: existing.activity_type ?? "",
          minutes: existing.minutes != null ? String(existing.minutes) : "",
        };
      }
      return { active: false, kilometers: "", activityType: "", minutes: "" };
    });
    setDayEntries(loaded);
    setBaselineEntries(loaded);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekEntries, weekDates[0], submitName, category]);

  const submitMutation = useMutation({
    mutationFn: async (entries: { name: string; category: string; date: string; activity_type: string; minutes: string; kilometers: string; source: string }[]) => {
      const results = await Promise.all(
        entries.map(entry =>
          apiRequest("POST", "/api/public/submit", entry).then(r => r.json())
        )
      );
      return results;
    },
    onSuccess: (results) => {
      setSubmittedCount(results.length);
      setSubmitted(true);
    },
    onError: (err: Error) => {
      toast({
        variant: "destructive",
        title: "Viga!",
        description: err.message || "Midagi läks valesti. Palun proovi uuesti.",
      });
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!submitName || !category) {
      toast({
        variant: "destructive",
        title: "Täida kohustuslikud väljad",
        description: "Kategooria ja nimi on kohustuslikud.",
      });
      return;
    }

    const activeDays = dayEntries
      .map((entry, i) => ({ entry, date: weekDates[i] }))
      .filter(({ entry, date }) => entry.active && date <= today);

    if (activeDays.length === 0) {
      toast({
        variant: "destructive",
        title: "Vali vähemalt üks päev",
        description: "Märgi linnukesega päevad, millal liikusid.",
      });
      return;
    }

    const payload = activeDays.map(({ entry, date }) => ({
      name: submitName,
      category,
      date,
      activity_type: entry.activityType.trim(),
      minutes: entry.minutes,
      kilometers: entry.kilometers.replace(",", "."),
      source: "nadal",
    }));

    submitMutation.mutate(payload);
  }

  function handleReset() {
    setCategory("");
    setSelectedStudentId("");
    setCustomName("");
    setUseCustomName(false);
    setNameSearch("");
    setWeekOffset(0);
    const blank = getWeekDates(0).map(() => ({ active: false, kilometers: "", activityType: "", minutes: "" }));
    setDayEntries(blank);
    setBaselineEntries(blank);
    setSubmitted(false);
    setSubmittedCount(0);
  }

  function handleCategoryChange(cat: string) {
    setCategory(cat);
    setSelectedStudentId("");
    setCustomName("");
    setUseCustomName(false);
    setNameSearch("");
  }

  function selectName(student: NameOption) {
    setSelectedStudentId(student.id);
    setUseCustomName(false);
    setNameSearch("");
    setShowNameDropdown(false);
  }

  function switchToCustomName() {
    setUseCustomName(true);
    setSelectedStudentId("");
    setShowNameDropdown(false);
  }

  function updateDay(index: number, patch: Partial<DayEntry>) {
    setDayEntries(prev => prev.map((d, i) => i === index ? { ...d, ...patch } : d));
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background flex flex-col">
        <Header />
        <ModeSwitcher active="week" />
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardContent className="pt-8 pb-8 text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="text-xl font-semibold text-foreground" data-testid="text-success-title">
                Vastus on kirja pandud!
              </h2>
              <p className="text-sm text-muted-foreground" data-testid="text-success-message">
                Aitäh! {submittedCount} päeva liikumine on kirja pandud.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <Button onClick={handleReset} className="bg-green-600 hover:bg-green-700" data-testid="button-new-entry">
                  Sisesta uue nädala liikumine
                </Button>
                <WriteToAdmin
                  triggerVariant="outline"
                  triggerLabel="Kirjuta adminile"
                  triggerClassName="w-full"
                  testId="button-write-to-admin-confirm"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background flex flex-col">
      <Header />
      <ModeSwitcher active="week" />
      <div className="flex-1 flex justify-center p-4 pt-2">
        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4">

          {/* 1. Category */}
          <Card>
            <CardContent className="pt-5 pb-5">
              <Label className="text-sm font-semibold">
                1. Klass/kategooria <span className="text-red-500">*</span>
              </Label>
              <div className="mt-3 space-y-1.5">
                {CATEGORIES.map(cat => (
                  <label
                    key={cat}
                    className={cn(
                      "flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors",
                      category === cat ? "bg-green-50 dark:bg-green-900/20" : "hover:bg-muted/50"
                    )}
                    data-testid={`radio-category-${cat.replace(/\s/g, "-")}`}
                  >
                    <input
                      type="radio"
                      name="category"
                      value={cat}
                      checked={category === cat}
                      onChange={() => handleCategoryChange(cat)}
                      className="sr-only"
                    />
                    <div className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shrink-0",
                      category === cat ? "border-green-600 bg-green-600" : "border-muted-foreground/40"
                    )}>
                      {category === cat && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <span className="text-sm">{cat}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 2. Name */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label className="text-sm font-semibold">
                  2. Nimi <span className="text-red-500">*</span>
                </Label>

                {!useCustomName ? (
                  <div className="mt-2">
                    {selectedStudent && (
                      <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800 mb-2">
                        <span className="font-medium text-sm" data-testid="text-selected-name">{selectedStudent.full_name}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => { setSelectedStudentId(""); setNameSearch(""); }}
                          className="h-7 text-xs text-muted-foreground"
                          data-testid="button-change-name"
                        >
                          Muuda
                        </Button>
                      </div>
                    )}

                    {!selectedStudent && (
                      <div className="relative">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            type="text"
                            placeholder={namesLoading ? "Laadin nimesid..." : "Otsi oma nime..."}
                            value={nameSearch}
                            onChange={e => { setNameSearch(e.target.value); setShowNameDropdown(true); }}
                            onFocus={() => setShowNameDropdown(true)}
                            onBlur={() => setTimeout(() => setShowNameDropdown(false), 200)}
                            className="pl-9"
                            data-testid="input-name-search"
                          />
                        </div>

                        {showNameDropdown && (
                          <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-md shadow-md max-h-56 overflow-y-auto">
                            {filteredNames.length > 0 ? (
                              filteredNames.map(n => (
                                <button
                                  key={n.id}
                                  type="button"
                                  className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted transition-colors border-b border-border last:border-0"
                                  onMouseDown={e => { e.preventDefault(); selectName(n); }}
                                  data-testid={`name-option-${n.id}`}
                                >
                                  {n.full_name}
                                </button>
                              ))
                            ) : (
                              <div className="px-3 py-2 text-sm text-muted-foreground">
                                {nameSearch ? "Nime ei leitud" : (namesLoading ? "Laadin..." : "Nimesid ei leitud")}
                              </div>
                            )}
                            <button
                              type="button"
                              className="w-full text-left px-3 py-2.5 text-sm hover:bg-muted transition-colors flex items-center gap-2 text-green-700 dark:text-green-400 font-medium border-t border-border"
                              onMouseDown={e => { e.preventDefault(); switchToCustomName(); }}
                              data-testid="button-custom-name"
                            >
                              <UserPlus className="w-4 h-4" />
                              Minu nime pole siin – sisesta ise
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    <Input
                      type="text"
                      placeholder="Sisesta oma nimi"
                      value={customName}
                      onChange={e => setCustomName(e.target.value)}
                      data-testid="input-custom-name"
                    />
                    {nameOptions.length > 0 && (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => { setUseCustomName(false); setCustomName(""); }}
                        className="text-xs text-muted-foreground h-auto p-0"
                        data-testid="button-back-to-list"
                      >
                        Tagasi nimekirja juurde
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 3. Week days form */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label className="text-sm font-semibold">
                  3. Nädala liikumine
                </Label>
                <p className="text-xs text-muted-foreground mt-1 mb-3">
                  Märgi päevad, millal liikusid, ja lisa vabatahtlikult täpsem info
                </p>
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 shrink-0"
                    onClick={() => changeWeek(weekOffset - 1)}
                    data-testid="button-prev-week"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm text-muted-foreground flex-1 text-center" data-testid="text-week-label">
                    {weekOffset === 0 ? `Jooksev nädal · ${formatWeekLabel(weekDates)}` : formatWeekLabel(weekDates)}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 shrink-0"
                    onClick={() => changeWeek(weekOffset + 1)}
                    disabled={weekOffset >= 0}
                    data-testid="button-next-week"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <div className="space-y-3">
                  {weekDates.map((date, i) => {
                    const isFuture = date > today;
                    const entry = dayEntries[i];
                    return (
                      <div key={date} className={cn("rounded-lg border transition-colors", isFuture ? "opacity-40" : "")}>
                        {/* Day header toggle */}
                        <button
                          type="button"
                          disabled={isFuture}
                          onClick={() => !isFuture && updateDay(i, { active: !entry.active })}
                          className={cn(
                            "w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors",
                            !isFuture && "hover:bg-muted/50",
                            entry.active && !isFuture ? "bg-green-50 dark:bg-green-900/20" : ""
                          )}
                          data-testid={`toggle-day-${i}`}
                        >
                          <div className={cn(
                            "w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                            entry.active && !isFuture
                              ? "border-green-600 bg-green-600"
                              : "border-muted-foreground/40"
                          )}>
                            {entry.active && !isFuture && (
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </div>
                          <span className="font-medium text-sm">{DAY_LABELS[i]} – {DAY_NAMES[i]}</span>
                          <span className="text-xs text-muted-foreground ml-auto">{formatDate(date)}</span>
                          {isFuture && <span className="text-xs text-muted-foreground ml-1">(tulevik)</span>}
                        </button>

                        {/* Day detail fields */}
                        {entry.active && !isFuture && (
                          <div className="px-3 pb-3 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <Label className="text-xs text-muted-foreground">Kilomeetrid</Label>
                                <Input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="km"
                                  value={entry.kilometers}
                                  onChange={e => updateDay(i, { kilometers: e.target.value })}
                                  className="h-8 text-sm mt-1"
                                  data-testid={`input-km-day-${i}`}
                                />
                              </div>
                              <div>
                                <Label className="text-xs text-muted-foreground">Minutid</Label>
                                <Input
                                  type="number"
                                  min="0"
                                  max="1440"
                                  placeholder="min"
                                  value={entry.minutes}
                                  onChange={e => updateDay(i, { minutes: e.target.value })}
                                  className="h-8 text-sm mt-1"
                                  data-testid={`input-minutes-day-${i}`}
                                />
                              </div>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Spordiala / kuidas liikusid</Label>
                              <ActivityInput
                                value={entry.activityType}
                                onChange={v => updateDay(i, { activityType: v })}
                                suggestions={activitySuggestions}
                                testId={`input-activity-day-${i}`}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Submit */}
          {category && (
            <div className="flex items-center gap-4 pt-2 pb-8">
              <Button
                type="submit"
                disabled={submitMutation.isPending}
                className="bg-green-600 hover:bg-green-700 text-white px-8"
                data-testid="button-submit"
              >
                {submitMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saadan...</>
                ) : (
                  "Saada ära"
                )}
              </Button>
              <Button
                type="button"
                variant="link"
                onClick={handleReset}
                className="text-green-700 dark:text-green-400"
                data-testid="button-reset"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1" />
                Tühjenda vorm
              </Button>
            </div>
          )}

          <div className="flex flex-col items-center gap-3 py-4">
            <WriteToAdmin
              triggerVariant="ghost"
              triggerLabel="Kirjuta adminile"
              triggerClassName="text-sm text-muted-foreground"
              testId="button-write-to-admin-form-bottom"
            />
            <span className="text-xs text-muted-foreground">
              Pöide Kool · Liikumispunktide kogumine
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}

function ActivityInput({
  value,
  onChange,
  suggestions,
  testId,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  testId: string;
}) {
  const [show, setShow] = useState(false);
  const filtered = value.length > 0
    ? suggestions.filter(s => s.toLowerCase().includes(value.toLowerCase()))
    : suggestions;

  return (
    <div className="relative mt-1">
      <Input
        type="text"
        placeholder="spordiala (vabatahtlik)"
        value={value}
        onChange={e => { onChange(e.target.value); setShow(true); }}
        onFocus={() => setShow(true)}
        onBlur={() => setTimeout(() => setShow(false), 200)}
        className="h-8 text-sm"
        data-testid={testId}
      />
      {show && filtered.length > 0 && value.length > 0 && (
        <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-md shadow-md max-h-40 overflow-y-auto">
          {filtered.slice(0, 6).map(s => (
            <button
              key={s}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
              onMouseDown={e => { e.preventDefault(); onChange(s); setShow(false); }}
              data-testid={`suggestion-${s}`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Header() {
  return (
    <div>
      <div className="bg-green-600 dark:bg-green-800 text-white px-4 py-5 text-center">
        <div className="flex items-center justify-center gap-2 mb-1">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/20">
            <Heart className="w-5 h-5 text-white fill-white" strokeWidth={0} />
          </span>
          <h1 className="text-xl font-bold" data-testid="text-page-title">Liikumispunktide Kogumine</h1>
        </div>
        <p className="text-sm text-green-100" data-testid="text-page-subtitle">
          Sisesta terve nädala liikumine korraga
        </p>
      </div>
      <PublicNav />
    </div>
  );
}
