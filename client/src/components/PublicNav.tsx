import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import WriteToAdmin from "@/components/WriteToAdmin";

const NAV_ITEMS = [
  { href: "/liikumine", label: "Sisesta tulemus" },
  { href: "/edetabel", label: "Edetabel" },
  { href: "/tulemused", label: "Minu tulemused" },
];

export default function PublicNav() {
  const [location] = useLocation();

  return (
    <nav className="flex items-center gap-1 py-3 px-4" data-testid="public-nav">
      <div className="flex-1 flex items-center justify-center gap-1">
        {NAV_ITEMS.map(item => {
          const isActive = location === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-testid={`nav-link-${item.href.slice(1)}`}
              className={cn(
                "px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
                isActive
                  ? "bg-green-700 text-white"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
      <WriteToAdmin
        triggerVariant="ghost"
        triggerClassName="text-xs text-muted-foreground hover:text-foreground shrink-0"
        triggerLabel="Kirjuta adminile"
      />
    </nav>
  );
}
