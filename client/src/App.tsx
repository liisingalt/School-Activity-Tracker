import { Switch, Route, Link, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import Sisesta from "@/pages/Sisesta";
import Tiimid from "@/pages/Tiimid";
import Ulevaade from "@/pages/Ulevaade";
import Auhinnad from "@/pages/Auhinnad";
import Seaded from "@/pages/Seaded";
import Liikumine from "@/pages/Liikumine";
import { getWeekStart, formatWeekLabel } from "@/lib/weekUtils";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Avaleht" },
  { href: "/sisesta", label: "Sisesta" },
  { href: "/tiimid", label: "Tiimid" },
  { href: "/ulevaade", label: "Ülevaade" },
  { href: "/auhinnad", label: "Auhinnad" },
  { href: "/seaded", label: "Seaded" },
];

function Navbar() {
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

      <div className="shrink-0 text-xs text-muted-foreground hidden md:block">
        {weekLabel}
      </div>
    </nav>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/sisesta" component={Sisesta} />
      <Route path="/tiimid" component={Tiimid} />
      <Route path="/ulevaade" component={Ulevaade} />
      <Route path="/auhinnad" component={Auhinnad} />
      <Route path="/seaded" component={Seaded} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const isPublicPage = location === "/liikumine";

  if (isPublicPage) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Liikumine />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-background flex flex-col">
          <Navbar />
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
