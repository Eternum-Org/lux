import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/constants";
import { useI18n } from "@/hooks/useI18n";

const VIEWS = [
  { to: ROUTES.MOBILE_ROOMS, end: true, labelKey: "rooms.nav.mine" },
  { to: ROUTES.MOBILE_ROOM_STATUS, end: false, labelKey: "rooms.nav.status" },
] as const;

// Control segmentado de la pestana Salas: mis preparaciones / estado de salas.
// Contenedor rounded-xl con p-1 -> hijos rounded-lg (radios concentricos).
export function RoomsNav() {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t("rooms.nav.label")}
      className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
    >
      {VIEWS.map(({ to, end, labelKey }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              "flex min-h-11 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground active:opacity-60",
            )
          }
        >
          {t(labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
