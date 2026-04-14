import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Heart, CheckCircle2, Loader2, RotateCcw, Search, UserPlus } from "lucide-react";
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

const NON_CLASS_CATEGORIES = ["Lasteaia laps", "Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige"];

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

type NameOption = { id: string; full_name: string; display_name: string };

export default function Liikumine() {
  const { toast } = useToast();

  const [category, setCategory] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [customName, setCustomName] = useState("");
  const [useCustomName, setUseCustomName] = useState(false);
  const [nameSearch, setNameSearch] = useState("");
  const [showNameDropdown, setShowNameDropdown] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [activityType, setActivityType] = useState("");
  const [minutes, setMinutes] = useState("");
  const [kilometers, setKilometers] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [showActivitySuggestions, setShowActivitySuggestions] = useState(false);
  const [honeypot, setHoneypot] = useState("");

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

  const filteredActivities = activityType.length > 0
    ? activitySuggestions.filter(s => s.toLowerCase().includes(activityType.toLowerCase()))
    : activitySuggestions;

  const selectedStudent = nameOptions.find(n => n.id === selectedStudentId);
  const isNonClass = NON_CLASS_CATEGORIES.includes(category);

  const submitMutation = useMutation({
    mutationFn: async (data: {
      name: string; category: string; date: string;
      activity_type: string; minutes: string; kilometers: string;
      website?: string;
    }) => {
      const res = await apiRequest("POST", "/api/public/submit", data);
      return res.json();
    },
    onSuccess: (data) => {
      setSuccessMessage(data.message || "Aitäh! Liikumine on kirja pandud.");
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

  function getSubmitName(): string {
    if (useCustomName) return customName.trim();
    if (selectedStudent) return selectedStudent.full_name;
    if (nameSearch.trim()) return nameSearch.trim();
    return "";
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const submitName = getSubmitName();
    if (!submitName || !category || !date) {
      toast({
        variant: "destructive",
        title: "Täida kohustuslikud väljad",
        description: "Kategooria, nimi ja kuupäev on kohustuslikud.",
      });
      return;
    }
    submitMutation.mutate({
      name: submitName,
      category,
      date,
      activity_type: activityType.trim(),
      minutes,
      kilometers: kilometers.replace(",", "."),
      website: honeypot,
    });
  }

  function handleReset() {
    setCategory("");
    setSelectedStudentId("");
    setCustomName("");
    setUseCustomName(false);
    setNameSearch("");
    setDate(todayStr());
    setActivityType("");
    setMinutes("");
    setKilometers("");
    setSubmitted(false);
    setSuccessMessage("");
  }

  function handleNewEntry() {
    setSelectedStudentId("");
    setCustomName("");
    setUseCustomName(false);
    setNameSearch("");
    setDate(todayStr());
    setActivityType("");
    setMinutes("");
    setKilometers("");
    setSubmitted(false);
    setSuccessMessage("");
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

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background flex flex-col">
        <Header />
        <ModeSwitcher active="day" />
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
                {successMessage}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <Button onClick={handleNewEntry} className="bg-green-600 hover:bg-green-700" data-testid="button-new-entry">
                  Sisesta uus liikumine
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
      <ModeSwitcher active="day" />
      <div className="flex-1 flex justify-center p-4 pt-2">
        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4">
          <input
            name="website" type="text" autoComplete="off" tabIndex={-1} aria-hidden="true"
            value={honeypot} onChange={e => setHoneypot(e.target.value)}
            style={{ position: "absolute", left: "-9999px", opacity: 0, height: 0, width: 0 }}
          />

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

          {/* 2. Name — shown after category selected */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label className="text-sm font-semibold">
                  2. Nimi <span className="text-red-500">*</span>
                </Label>

                {!useCustomName ? (
                  <div className="mt-2">
                    {/* Selected name display */}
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

                    {/* Name search / dropdown */}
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

          {/* 3. Date */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label htmlFor="date" className="text-sm font-semibold">
                  3. Liikumise kuupäev <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  max={todayStr()}
                  onChange={e => setDate(e.target.value)}
                  required
                  className="mt-2"
                  data-testid="input-date"
                />
              </CardContent>
            </Card>
          )}

          {/* 4. Kilometers */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label htmlFor="kilometers" className="text-sm font-semibold">
                  4. Kilomeetrid
                </Label>
                <p className="text-xs text-muted-foreground mt-1">kirjuta siia ainult number (vabatahtlik)</p>
                <Input
                  id="kilometers"
                  type="text"
                  inputMode="decimal"
                  placeholder="Teie vastus"
                  value={kilometers}
                  onChange={e => setKilometers(e.target.value)}
                  className="mt-2"
                  data-testid="input-kilometers"
                />
              </CardContent>
            </Card>
          )}

          {/* 5. Activity type */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label htmlFor="activity" className="text-sm font-semibold">
                  5. Spordiala / kuidas liikusid
                </Label>
                <p className="text-xs text-muted-foreground mt-1">(vabatahtlik)</p>
                <div className="relative mt-2">
                  <Input
                    id="activity"
                    type="text"
                    placeholder="Teie vastus"
                    value={activityType}
                    onChange={e => { setActivityType(e.target.value); setShowActivitySuggestions(true); }}
                    onFocus={() => setShowActivitySuggestions(true)}
                    onBlur={() => setTimeout(() => setShowActivitySuggestions(false), 200)}
                    data-testid="input-activity"
                  />
                  {showActivitySuggestions && filteredActivities.length > 0 && activityType.length > 0 && (
                    <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-md shadow-md max-h-48 overflow-y-auto">
                      {filteredActivities.slice(0, 8).map(s => (
                        <button
                          key={s}
                          type="button"
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
                          onMouseDown={e => { e.preventDefault(); setActivityType(s); setShowActivitySuggestions(false); }}
                          data-testid={`suggestion-${s}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 6. Minutes */}
          {category && (
            <Card>
              <CardContent className="pt-5 pb-5">
                <Label htmlFor="minutes" className="text-sm font-semibold">
                  6. Liikumise kestvus minutites
                </Label>
                <p className="text-xs text-muted-foreground mt-1">sisesta vaid number (vabatahtlik)</p>
                <Input
                  id="minutes"
                  type="number"
                  min="0"
                  max="1440"
                  placeholder="Teie vastus"
                  value={minutes}
                  onChange={e => setMinutes(e.target.value)}
                  className="mt-2"
                  data-testid="input-minutes"
                />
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
          Sisesta oma päeva liikumine – nii punktid kui kilomeetrid
        </p>
      </div>
      <PublicNav />
    </div>
  );
}
