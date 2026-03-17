import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Trash2, Mail, CheckCheck, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Message } from "@shared/schema";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("et-EE", { day: "2-digit", month: "2-digit", year: "numeric" }) +
    " " + d.toLocaleTimeString("et-EE", { hour: "2-digit", minute: "2-digit" });
}

export default function Sonumid() {
  const { toast } = useToast();

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ["/api/messages"],
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiRequest("PATCH", `/api/messages/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/messages"] }),
    onError: () => toast({ variant: "destructive", title: "Viga märkimisel" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/messages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
      toast({ title: "Sõnum kustutatud" });
    },
    onError: () => toast({ variant: "destructive", title: "Kustutamine ebaõnnestus" }),
  });

  const unreadCount = messages.filter(m => !m.is_read).length;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10">
          <MessageSquare className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-foreground" data-testid="text-page-title">Sõnumid</h1>
          <p className="text-sm text-muted-foreground">Avalikelt lehtedelt saadetud sõnumid</p>
        </div>
        {unreadCount > 0 && (
          <Badge className="ml-auto bg-primary text-primary-foreground" data-testid="badge-unread-count">
            {unreadCount} lugemata
          </Badge>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-4 pb-4">
                <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                <div className="h-3 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : messages.length === 0 ? (
        <Card>
          <CardContent className="py-12 flex flex-col items-center gap-3 text-center text-muted-foreground">
            <Inbox className="w-10 h-10 opacity-30" />
            <p className="text-sm">Sõnumeid pole veel</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <Card
              key={msg.id}
              className={cn(
                "transition-colors",
                !msg.is_read && "border-primary/40 bg-primary/5 dark:bg-primary/10"
              )}
              data-testid={`card-message-${msg.id}`}
            >
              <CardHeader className="pb-2 pt-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0">
                    {!msg.is_read && (
                      <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" data-testid={`dot-unread-${msg.id}`} />
                    )}
                    <div className="min-w-0">
                      <CardTitle className="text-sm font-semibold text-foreground leading-snug">
                        <span data-testid={`text-sender-name-${msg.id}`}>{msg.sender_name}</span>
                        <span className="font-normal text-muted-foreground ml-2 text-xs">{msg.class_name}</span>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5" data-testid={`text-date-${msg.id}`}>
                        {formatDate(String(msg.created_at))}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!msg.is_read && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => markReadMutation.mutate(msg.id)}
                        disabled={markReadMutation.isPending}
                        data-testid={`button-mark-read-${msg.id}`}
                        title="Märgi loetuks"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => deleteMutation.mutate(msg.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-message-${msg.id}`}
                      title="Kustuta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pb-4">
                <p className="text-sm text-foreground whitespace-pre-wrap" data-testid={`text-message-${msg.id}`}>
                  {msg.message}
                </p>
                {msg.email && (
                  <a
                    href={`mailto:${msg.email}`}
                    className="inline-flex items-center gap-1 mt-2 text-xs text-primary hover:underline"
                    data-testid={`link-email-${msg.id}`}
                  >
                    <Mail className="w-3 h-3" />
                    {msg.email}
                  </a>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
