import { useState, useEffect } from "react";
import { Switch, Route, Link, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import Sisesta from "@/pages/Sisesta";
import Tiimid from "@/pages/Tiimid";
import Ulevaade from "@/pages/Ulevaade";
import Auhinnad from "@/pages/Auhinnad";
import Seaded from "@/pages/Seaded";
import Konfig from "@/pages/Konfig";
import Sonumid from "@/pages/Sonumid";
import Kirjed from "@/pages/Kirjed";
import Kuukokkuvote from "@/pages/Kuukokkuvote";
import Diplom from "@/pages/Diplom";
import Seinatabel from "@/pages/Seinatabel";
import Hooajaseinatabel from "@/pages/Hooajaseinatabel";
import Hooajakokkuvote from "@/pages/Hooajakokkuvote";
import Diplomid from "@/pages/Diplomid";
import HooajaDiplom from "@/pages/HooajaDiplom";
import Liikumine from "@/pages/Liikumine";
import Nadal from "@/pages/Nadal";
import Edetabel from "@/pages/Edetabel";
import Tulemused from "@/pages/Tulemused";
import Login from "@/pages/Login";
import { getWeekStart, formatWeekLabel } from "@/lib/weekUtils";
import { Heart, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Avaleht" },
  { href: "/lisa", label: "Sisesta" },
  { href: "/tiimid", label: "Tiimid" },
  { href: "/ulevaade", label: "Ülevaade" },
  { href: "/auhinnad", label: "Auhinnad" },
  { href: "/diplomid", label: "Diplomid" },
  { href: "/kirjed", label: "Kirjed" },
  { href: "/seaded", label: "Seaded" },
  { href: "/konfig", label: "Konfig" },
  { href: "/sonumid", label: "Sõnumid" },
];

function Navbar({ onLogout }: { onLogout: () => void }) {
  const [location] = useLocation();
  const weekStart = getWeekStart(new Date());
  const weekLabel = formatWeekLabel(weekStart);

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-sidebar flex items-center gap-4 px-4 h-14">
      <Link href="/" className="flex items-center gap-2 shrink-0" data-testid="link-logo">
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-primary">
          <Heart className="w-4 h-4 text-primary-foreground fill-primary-foreground" strokeWidth={0} />
        </span>
        <span className="font-semibold text-sm text-foreground hidden sm:block leading-tight">
          Liikumispunktide<br />Kogumine
        </span>
      </Link>

      <div className="flex-1 flex items-center justify-center gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item.href === "/" ? location === "/" : location.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-testid={`nav-${item.label.toLowerCase()}`}
              className={cn(
                "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover-elevate"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="shrink-0 flex items-center gap-3">
        <span className="text-xs text-muted-foreground hidden md:block">
          {weekLabel}
        </span>
        <button
          onClick={onLogout}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Logi välja"
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/lisa" component={Sisesta} />
      <Route path="/sisesta"><Redirect to="/lisa" /></Route>
      <Route path="/tiimid" component={Tiimid} />
      <Route path="/ulevaade" component={Ulevaade} />
      <Route path="/auhinnad" component={Auhinnad} />
      <Route path="/seaded" component={Seaded} />
      <Route path="/konfig" component={Konfig} />
      <Route path="/sonumid" component={Sonumid} />
      <Route path="/kirjed" component={Kirjed} />
      <Route path="/kuukokkuvote" component={Kuukokkuvote} />
      <Route path="/diplom" component={Diplom} />
      <Route path="/seinatabel" component={Seinatabel} />
      <Route path="/hooajaseinatabel" component={Hooajaseinatabel} />
      <Route path="/hooajakokkuvote" component={Hooajakokkuvote} />
      <Route path="/hooajadiplom" component={HooajaDiplom} />
      <Route path="/diplomid" component={Diplomid} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const isPublicPage = location === "/liikumine" || location === "/n2dal" || location === "/edetabel" || location === "/tulemused";

  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (isPublicPage) {
      setAuthChecked(true);
      return;
    }
    fetch("/api/auth/status")
      .then(r => r.json())
      .then(data => {
        setIsAdmin(!!data.isAdmin);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, [isPublicPage]);

  if (isPublicPage) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          {location === "/liikumine" ? <Liikumine /> : location === "/n2dal" ? <Nadal /> : location === "/edetabel" ? <Edetabel /> : <Tulemused />}
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  if (!authChecked) {
    return null;
  }

  if (!isAdmin) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Login onLogin={() => setIsAdmin(true)} />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  const handleLogout = async () => {
    await fetch("/api/logout", { method: "POST" });
    setIsAdmin(false);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="h-screen bg-background flex flex-col">
          <Navbar onLogout={handleLogout} />
          <main className="flex-1 overflow-auto">
            <Router />
          </main>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
