import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Heart, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "1. klass", "2. klass", "3. klass", "4. klass",
  "5. klass", "6. klass", "7. klass", "8. klass", "9. klass",
  "Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige",
];

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export default function Liikumine() {
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(todayStr());
  const [activityType, setActivityType] = useState("");
  const [minutes, setMinutes] = useState("");
  const [kilometers, setKilometers] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data: suggestions = [] } = useQuery<string[]>({
    queryKey: ["/api/public/activity-suggestions"],
  });

  const filteredSuggestions = activityType.length > 0
    ? suggestions.filter(s => s.toLowerCase().includes(activityType.toLowerCase()))
    : suggestions;

  const submitMutation = useMutation({
    mutationFn: async (data: {
      name: string; category: string; date: string;
      activity_type: string; minutes: string; kilometers: string;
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !category || !date) {
      toast({
        variant: "destructive",
        title: "Täida kohustuslikud väljad",
        description: "Nimi, klass/kategooria ja kuupäev on kohustuslikud.",
      });
      return;
    }
    submitMutation.mutate({
      name: name.trim(),
      category,
      date,
      activity_type: activityType.trim(),
      minutes,
      kilometers,
    });
  }

  function handleReset() {
    setName("");
    setCategory("");
    setDate(todayStr());
    setActivityType("");
    setMinutes("");
    setKilometers("");
    setSubmitted(false);
    setSuccessMessage("");
  }

  function handleNewEntry() {
    setName("");
    setDate(todayStr());
    setActivityType("");
    setMinutes("");
    setKilometers("");
    setSubmitted(false);
    setSuccessMessage("");
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50 to-white dark:from-green-950/20 dark:to-background flex flex-col">
        <Header />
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
      <div className="flex-1 flex justify-center p-4 pt-6">
        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4">

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label htmlFor="name" className="text-sm font-semibold">
                Nimi <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Teie vastus"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                className="mt-2"
                data-testid="input-name"
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label className="text-sm font-semibold">
                Klass/kategooria <span className="text-red-500">*</span>
              </Label>
              <div className="mt-3 space-y-2">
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
                      onChange={() => setCategory(cat)}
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

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label htmlFor="date" className="text-sm font-semibold">
                Liikumise kuupäev <span className="text-red-500">*</span>
              </Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="mt-2"
                data-testid="input-date"
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label htmlFor="activity" className="text-sm font-semibold">
                Kuidas liikusid – sisesta, kui tegid midagi uudset
              </Label>
              <p className="text-xs text-muted-foreground mt-1">(vabatahtlik)</p>
              <div className="relative mt-2">
                <Input
                  id="activity"
                  type="text"
                  placeholder="Teie vastus"
                  value={activityType}
                  onChange={e => { setActivityType(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  data-testid="input-activity"
                />
                {showSuggestions && filteredSuggestions.length > 0 && activityType.length > 0 && (
                  <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-popover border border-border rounded-md shadow-md max-h-48 overflow-y-auto">
                    {filteredSuggestions.slice(0, 8).map(s => (
                      <button
                        key={s}
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors"
                        onMouseDown={(e) => { e.preventDefault(); setActivityType(s); setShowSuggestions(false); }}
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

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label htmlFor="minutes" className="text-sm font-semibold">
                Liikumise kestvus minutites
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

          <Card>
            <CardContent className="pt-5 pb-5">
              <Label htmlFor="kilometers" className="text-sm font-semibold">
                Kilomeetrid
              </Label>
              <p className="text-xs text-muted-foreground mt-1">kirjuta siia ainult number (vabatahtlik)</p>
              <Input
                id="kilometers"
                type="number"
                min="0"
                step="0.1"
                placeholder="Teie vastus"
                value={kilometers}
                onChange={e => setKilometers(e.target.value)}
                className="mt-2"
                data-testid="input-kilometers"
              />
            </CardContent>
          </Card>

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

          <div className="text-center text-xs text-muted-foreground pb-6">
            Põide Kool · Liikumispunktide kogumine
          </div>
        </form>
      </div>
    </div>
  );
}

function Header() {
  return (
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
  );
}
