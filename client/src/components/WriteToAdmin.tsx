import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Loader2, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

const CATEGORIES = [
  "Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige",
  "1. klass", "2. klass", "3. klass", "4. klass",
  "5. klass", "6. klass", "7. klass", "8. klass", "9. klass",
];

const NON_CLASS_CATEGORIES = ["Kooli töötaja (sh lasteaed)", "Lapsevanem", "Kogukonna liige"];

type NameOption = { id: string; full_name: string; display_name: string };

interface WriteToAdminProps {
  triggerClassName?: string;
  triggerLabel?: string;
  triggerVariant?: "default" | "ghost" | "outline" | "link";
  testId?: string;
}

export default function WriteToAdmin({
  triggerClassName,
  triggerLabel = "Kirjuta adminile",
  triggerVariant = "ghost",
  testId = "button-write-to-admin",
}: WriteToAdminProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [category, setCategory] = useState("");
  const [senderName, setSenderName] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const isNonClass = NON_CLASS_CATEGORIES.includes(category);

  const { data: nameOptions = [], isLoading: namesLoading } = useQuery<NameOption[]>({
    queryKey: ["/api/public/names", category],
    queryFn: () => fetch(`/api/public/names?category=${encodeURIComponent(category)}`).then(r => r.json()),
    enabled: !!category && !isNonClass,
  });

  const selectedStudent = nameOptions.find(n => n.id === selectedStudentId);
  const finalName = isNonClass ? senderName : (selectedStudent?.full_name || "");

  const sendMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/public/message", {
        class_name: category,
        sender_name: finalName,
        email: email.trim() || undefined,
        message: message.trim(),
        website: honeypot,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Viga sõnumi saatmisel");
      }
      return res.json();
    },
    onSuccess: () => {
      setDone(true);
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Viga!", description: err.message });
    },
  });

  function handleSend() {
    if (!category) return toast({ variant: "destructive", title: "Vali klass/kategooria" });
    if (!finalName.trim()) return toast({ variant: "destructive", title: "Sisesta nimi" });
    if (!message.trim() || message.trim().length < 3) return toast({ variant: "destructive", title: "Sisesta sõnum (vähemalt 3 tähemärki)" });
    sendMutation.mutate();
  }

  function handleClose(val: boolean) {
    setOpen(val);
    if (!val) {
      setTimeout(() => {
        setDone(false);
        setCategory("");
        setSenderName("");
        setSelectedStudentId("");
        setEmail("");
        setMessage("");
        setHoneypot("");
      }, 300);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button
          variant={triggerVariant}
          className={triggerClassName}
          data-testid={testId}
        >
          <MessageSquare className="w-4 h-4 mr-1.5" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-green-600" />
            Kirjuta adminile
          </DialogTitle>
        </DialogHeader>

        {done ? (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <p className="font-semibold text-foreground">Sõnum saadetud!</p>
            <p className="text-sm text-muted-foreground">Täname pöördumise eest. Admin võtab sinuga ühendust, kui jätsid e-maili.</p>
            <Button className="mt-2 bg-green-600 hover:bg-green-700 text-white" onClick={() => handleClose(false)} data-testid="button-close-success">
              Sulge
            </Button>
          </div>
        ) : (
          <div className="space-y-4 py-1">
            <input
              name="website" type="text" autoComplete="off" tabIndex={-1} aria-hidden="true"
              value={honeypot} onChange={e => setHoneypot(e.target.value)}
              style={{ position: "absolute", left: "-9999px", opacity: 0, height: 0, width: 0 }}
            />
            <div className="space-y-1.5">
              <Label htmlFor="msg-category">Klass / kategooria *</Label>
              <Select
                value={category}
                onValueChange={val => { setCategory(val); setSelectedStudentId(""); setSenderName(""); }}
              >
                <SelectTrigger id="msg-category" data-testid="select-msg-category">
                  <SelectValue placeholder="Vali klass..." />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="msg-name">Nimi *</Label>
              {isNonClass ? (
                <Input
                  id="msg-name"
                  placeholder="Sinu nimi"
                  value={senderName}
                  onChange={e => setSenderName(e.target.value)}
                  data-testid="input-msg-name"
                />
              ) : (
                <Select
                  value={selectedStudentId}
                  onValueChange={setSelectedStudentId}
                  disabled={!category || namesLoading}
                >
                  <SelectTrigger id="msg-name" data-testid="select-msg-name">
                    <SelectValue placeholder={namesLoading ? "Laen..." : "Vali nimi..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {nameOptions.map(n => (
                      <SelectItem key={n.id} value={n.id}>{n.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="msg-message">Sõnum *</Label>
              <Textarea
                id="msg-message"
                placeholder="Kirjuta oma sõnum siia..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={4}
                data-testid="textarea-msg-message"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="msg-email">E-mail (vabatahtlik)</Label>
              <Input
                id="msg-email"
                type="email"
                placeholder="sinu@email.ee"
                value={email}
                onChange={e => setEmail(e.target.value)}
                data-testid="input-msg-email"
              />
              <p className="text-xs text-muted-foreground">Jäta e-mail, kui soovid vastust saada</p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => handleClose(false)} data-testid="button-cancel-message">
                Tühista
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleSend}
                disabled={sendMutation.isPending}
                data-testid="button-send-message"
              >
                {sendMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saadan...</>
                ) : (
                  "Saada sõnum"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
