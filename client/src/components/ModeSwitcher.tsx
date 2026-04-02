import { Link } from "wouter";
import { cn } from "@/lib/utils";

export default function ModeSwitcher({ active }: { active: "day" | "week" }) {
  return (
    <div className="flex justify-center px-4 pb-2">
      <div className="inline-flex items-center gap-0.5 bg-muted rounded-full p-1 text-sm">
        <Link
          href="/liikumine"
          data-testid="tab-single-day"
          className={cn(
            "px-3 py-1 rounded-full font-medium transition-colors",
            active === "day"
              ? "bg-green-600 text-white"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Sisesta üks päev
        </Link>
        <Link
          href="/n2dal"
          data-testid="tab-week"
          className={cn(
            "px-3 py-1 rounded-full font-medium transition-colors",
            active === "week"
              ? "bg-green-600 text-white"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Sisesta nädala kaupa
        </Link>
      </div>
    </div>
  );
}
