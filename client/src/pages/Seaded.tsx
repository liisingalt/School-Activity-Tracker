import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import type { Setting, EmailSubscription } from "@shared/schema";
import {
  Database, Link2, RefreshCw, Download, AlertTriangle, Loader2, CheckCircle, Webhook, Mail, Trash2, Send, FileBarChart
} from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { getWeekStart, getWeekEnd, formatDateForApi } from "@/lib/weekUtils";

export default function Seaded() {
  const { toast } = useToast();
  const [sheetUrl, setSheetUrl] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [emailFrom, setEmailFrom] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);

  const { data: settings = [] } = useQuery<Setting[]>({ queryKey: ["/api/settings"] });
  const { data: stats } = useQuery<any>({ queryKey: ["/api/stats"] });
  const { data: subscribers = [], refetch: refetchSubs } = useQuery<EmailSubscription[]>({ queryKey: ["/api/email-subscriptions"] });

  useEffect(() => {
    const urlSetting = settings.find(s => s.key === "google_sheets_url");
    const webhookSetting = settings.find(s => s.key === "webhook_url");
    if (urlSetting?.value) setSheetUrl(urlSetting.value);
    if (webhookSetting?.value) setWebhookUrl(webhookSetting.value);
    const ef = settings.find(s => s.key === "email_from");
    if (ef?.value) setEmailFrom(ef.value);
  }, [settings]);

  const saveSettingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiRequest("PUT", `/api/settings/${key}`, { value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/settings"] }),
  });

  const handleSaveSheetUrl = () => {
    saveSettingMutation.mutate({ key: "google_sheets_url", value: sheetUrl });
    toast({ title: "Sheets URL salvestatud!" });
  };

  const handleSaveWebhookUrl = () => {
    saveSettingMutation.mutate({ key: "webhook_url", value: webhookUrl });
    toast({ title: "Webhook URL salvestatud!" });
  };

  const handleSyncNow = async () => {
    if (!sheetUrl) {
      toast({ title: "Sisesta Google Sheets URL", variant: "destructive" });
      return;
    }
    setSyncing(true);
    try {
      const match = sheetUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (!match) {
        toast({ title: "Vigane URL", description: "Sisesta korrektne Google Sheets URL", variant: "destructive" });
        return;
      }
      const sheetId = match[1];
      const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=0`;
      const resp = await fetch("/api/fetch-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: exportUrl }),
      });
      const data = await resp.json();
      if (resp.ok) {
        saveSettingMutation.mutate({ key: "last_sync", value: new Date().toISOString() });
        toast({ title: "Sünkroniseerimine õnnestus!", description: "Andmed laaditud." });
      } else {
        toast({ title: "Sünkroniseerimise viga", description: data.error, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Viga", description: String(e), variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrl) return;
    setTestingWebhook(true);
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test: true, message: "Liikumispunktide Kogumine webhook test" }),
      });
      toast({ title: "Webhook saadetud!", description: "Testi sõnum saadeti." });
    } catch {
      toast({ title: "Webhook viga", description: "Kontrolli URL-i", variant: "destructive" });
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleResetWeek = async () => {
    if (!confirm("Kas oled kindel? See kustutab kõik jooksva nädala andmed!")) return;
    setResetting(true);
    const weekStart = getWeekStart(new Date());
    const weekEnd = getWeekEnd(weekStart);
    try {
      await fetch(`/api/activity-logs/week/${formatDateForApi(weekStart)}/${formatDateForApi(weekEnd)}`, {
        method: "DELETE",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/activity-logs"] });
      toast({ title: "Nädal lähtestatud", description: "Jooksva nädala andmed kustutatud." });
    } catch {
      toast({ title: "Viga", description: "Lähtestamine ebaõnnestus", variant: "destructive" });
    } finally {
      setResetting(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const [logsResp, studentsResp, teamsResp] = await Promise.all([
        fetch("/api/activity-logs"),
        fetch("/api/students"),
        fetch("/api/teams"),
      ]);
      if (!logsResp.ok || !studentsResp.ok || !teamsResp.ok) throw new Error("Andmete laadimine ebaõnnestus");
      const [logs, students, teams] = await Promise.all([logsResp.json(), studentsResp.json(), teamsResp.json()]);

      const csvCell = (v: any) => {
        const str = v === null || v === undefined ? "" : String(v);
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      };

      const headers = ["Kuupäev", "Tiim", "Täisnimi", "Kuvatav nimi", "Klass", "Aktiivsus tüüp", "Punktid", "Minutid", "Kilomeetrid", "Allikas", "Sisestaja nimi"];
      const sortedLogs = [...logs].sort((a: any, b: any) => a.date.localeCompare(b.date));
      const rows = [headers, ...sortedLogs.map((log: any) => {
        const student = students.find((s: any) => s.id === log.student_id);
        const team = student ? teams.find((t: any) => t.id === student.team_id) : null;
        return [
          log.date,
          team?.name || "",
          student?.full_name || "",
          student?.display_name || "",
          student?.class_number ?? "",
          log.activity_type || "",
          log.points ?? "",
          log.minutes ?? "",
          log.kilometers ?? "",
          log.source || "",
          log.submitted_name || "",
        ];
      })];

      const csv = rows.map(r => r.map(csvCell).join(",")).join("\r\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `liikumispunktid-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Eksporditud!", description: `${logs.length} kirjet eksporditud.` });
    } catch (e) {
      toast({ title: "Viga", description: String(e), variant: "destructive" });
    }
  };

  const lastSync = settings.find(s => s.key === "last_sync");

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Seaded</h1>
        <p className="text-sm text-muted-foreground mt-1">Rakenduse seadistused ja haldustööriistad</p>
      </div>

      {/* Google Sheets */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-primary" />
            <CardTitle className="text-base">Google Sheets sünkroniseerimine</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Google Sheets URL</label>
            <p className="text-xs text-muted-foreground">
              Sheet peab olema jagatud "Anyone with link can view" õigustega.
            </p>
            <div className="flex gap-2">
              <Input
                type="url"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={sheetUrl}
                onChange={e => setSheetUrl(e.target.value)}
                data-testid="input-sheets-url"
                className="flex-1"
              />
              <Button variant="outline" onClick={handleSaveSheetUrl} data-testid="button-save-sheets-url">
                Salvesta
              </Button>
            </div>
          </div>

          {sheetUrl && (
            <div className="p-3 rounded-md bg-muted/50 border border-border">
              <p className="text-xs font-medium text-muted-foreground mb-1">Ekspordi URL (automaatne):</p>
              <code className="text-xs break-all text-foreground">
                {(() => {
                  const m = sheetUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
                  return m ? `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=0` : "—";
                })()}
              </code>
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button onClick={handleSyncNow} disabled={syncing || !sheetUrl} data-testid="button-sync-now">
              {syncing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sünkroniseerib...</>
              ) : (
                <><RefreshCw className="w-4 h-4 mr-2" /> Sünkroniseeri kohe</>
              )}
            </Button>
            {lastSync && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                Viimati: {new Date(lastSync.value!).toLocaleString("et-EE")}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Webhook */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Webhook className="w-4 h-4 text-primary" />
            <CardTitle className="text-base">Make.com Webhook</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Webhook URL</label>
            <div className="flex gap-2">
              <Input
                type="url"
                placeholder="https://hook.eu1.make.com/..."
                value={webhookUrl}
                onChange={e => setWebhookUrl(e.target.value)}
                data-testid="input-webhook-url"
                className="flex-1"
              />
              <Button variant="outline" onClick={handleSaveWebhookUrl} data-testid="button-save-webhook-url">
                Salvesta
              </Button>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={handleTestWebhook}
            disabled={testingWebhook || !webhookUrl}
            data-testid="button-test-webhook"
          >
            {testingWebhook ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Webhook className="w-4 h-4 mr-2" />}
            Testi webhook
          </Button>
        </CardContent>
      </Card>

      {/* Database Info */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-primary" />
            <CardTitle className="text-base">Andmebaasi info</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatItem label="Tiime" value={stats?.teamCount ?? "—"} />
            <StatItem label="Õpilasi" value={stats?.studentCount ?? "—"} />
            <StatItem label="Kirjeid" value={stats?.logCount ?? "—"} />
            <StatItem label="Liikumisviise" value={stats?.activityTypeCount ?? "—"} />
          </div>
        </CardContent>
      </Card>

      {/* E-posti seaded (Resend) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">E-posti seaded (Resend)</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-500" />
            <span className="text-sm text-muted-foreground">Resend on ühendatud Replit integratsiooni kaudu</span>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Saatja aadress</label>
            <Input value={emailFrom} onChange={e => setEmailFrom(e.target.value)} placeholder="onboarding@resend.dev" data-testid="input-email-from" />
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => {
                saveSettingMutation.mutate({ key: "email_from", value: emailFrom });
                toast({ title: "Saatja aadress salvestatud!" });
              }}
              data-testid="button-save-email"
            >
              Salvesta
            </Button>
          </div>
          <div className="border-t pt-3 mt-3">
            <label className="text-xs text-muted-foreground">Testi e-maili saatmist</label>
            <div className="flex gap-2 mt-1">
              <Input
                type="email"
                value={testEmail}
                onChange={e => setTestEmail(e.target.value)}
                placeholder="test@email.ee"
                className="flex-1"
                data-testid="input-test-email"
              />
              <Button
                variant="outline"
                onClick={async () => {
                  if (!testEmail) return;
                  setTestingEmail(true);
                  try {
                    const resp = await apiRequest("POST", "/api/email/test", { email: testEmail });
                    const data = await resp.json();
                    if (data.ok) {
                      toast({ title: "Test e-mail saadetud!" });
                    } else {
                      toast({ title: "Viga", description: data.error, variant: "destructive" });
                    }
                  } catch {
                    toast({ title: "Viga saatmisel", variant: "destructive" });
                  } finally {
                    setTestingEmail(false);
                  }
                }}
                disabled={testingEmail || !testEmail}
                data-testid="button-test-email"
              >
                {testingEmail ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4 mr-1" /> Testi</>}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tellijad */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">E-posti tellijad ({subscribers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {subscribers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Pole tellijaid</p>
          ) : (
            <div className="space-y-2">
              {subscribers.map(sub => (
                <div key={sub.id} className="flex items-center justify-between p-2 rounded-md border" data-testid={`subscriber-${sub.id}`}>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-sm">{sub.email}</span>
                    <Badge variant="secondary" className="text-xs">
                      {["", "E", "T", "K", "N", "R", "L", "P"][sub.weekday] || "?"}
                    </Badge>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive"
                    onClick={async () => {
                      await apiRequest("DELETE", `/api/email-subscriptions/${sub.id}`);
                      refetchSubs();
                      toast({ title: "Tellija eemaldatud" });
                    }}
                    data-testid={`button-delete-subscriber-${sub.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <FileBarChart className="w-4 h-4 text-primary" />
            <CardTitle className="text-base">Printvaated</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Link href="/seinatabel">
              <Button variant="outline" className="w-full justify-start gap-2" data-testid="link-seinatabel">
                <FileBarChart className="w-4 h-4" />
                Kuu seinatabel
              </Button>
            </Link>
            <Link href="/kuukokkuvote">
              <Button variant="outline" className="w-full justify-start gap-2" data-testid="link-kuukokkuvote">
                <FileBarChart className="w-4 h-4" />
                Kuu kaardivaade
              </Button>
            </Link>
            <Link href="/hooajaseinatabel">
              <Button variant="outline" className="w-full justify-start gap-2" data-testid="link-hooajaseinatabel">
                <FileBarChart className="w-4 h-4" />
                Hooaja seinatabel
              </Button>
            </Link>
            <Link href="/hooajakokkuvote">
              <Button variant="outline" className="w-full justify-start gap-2" data-testid="link-hooajakokkuvote">
                <FileBarChart className="w-4 h-4" />
                Hooaja kaardivaade
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Haldustööriistad</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 p-3 rounded-md border border-border">
            <div>
              <p className="text-sm font-medium">Ekspordi kõik andmed CSV-na</p>
              <p className="text-xs text-muted-foreground">Lae alla kõik aktiivsused tabelina</p>
            </div>
            <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-csv">
              <Download className="w-4 h-4 mr-2" />
              Ekspordi
            </Button>
          </div>

          <div className="flex items-center justify-between gap-4 p-3 rounded-md border border-destructive/30 bg-destructive/5">
            <div>
              <p className="text-sm font-medium text-destructive">Lähtesta nädal</p>
              <p className="text-xs text-muted-foreground">Kustutab jooksva nädala kõik aktiivsused</p>
            </div>
            <Button
              variant="outline"
              onClick={handleResetWeek}
              disabled={resetting}
              className="border-destructive/50 text-destructive"
              data-testid="button-reset-week"
            >
              {resetting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
              Lähtesta
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="text-center p-3 rounded-md bg-muted/30">
      <p className="text-2xl font-bold text-primary">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
    </div>
  );
}
