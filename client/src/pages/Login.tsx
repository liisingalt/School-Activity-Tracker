import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, Lock, Loader2 } from "lucide-react";

interface LoginProps {
  onLogin: () => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (resp.ok) {
        onLogin();
      } else {
        const data = await resp.json();
        setError(data.error || "Vale parool");
      }
    } catch {
      setError("Ühenduse viga");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center pb-4">
          <div className="flex items-center justify-center gap-2 mb-4">
            <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
              <Heart className="w-5 h-5 text-primary-foreground fill-primary-foreground" strokeWidth={0} />
            </span>
          </div>
          <CardTitle className="text-lg">Liikumispunktide Kogumine</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">Pöide Kool — Admin</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="password"
                className="w-full h-10 pl-10 pr-4 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Parool"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoFocus
                data-testid="input-password"
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" data-testid="text-login-error">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={loading || !password} data-testid="button-login">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Logi sisse
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
