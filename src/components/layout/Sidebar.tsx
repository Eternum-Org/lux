import { useState } from "react";
import { NavLink } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LuxLogo } from "@/components/brand/LuxLogo";
import { cn } from "@/lib/utils";
import { SPRING_TRANSITION } from "@/lib/constants";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { navItemsFor } from "./navItems";
import { NavIcon } from "./NavIcon";

// Ancho de la sidebar en cada estado. El icono de cada fila vive en una columna
// fija de 32px (w-8) que arranca a 16px del borde, asi su centro queda en x=32
// (mitad del ancho colapsado) y no se mueve al colapsar ni al expandir.
const WIDTH_EXPANDED = 220;
const WIDTH_COLLAPSED = 64;

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user } = useAuth();
  const { t } = useI18n();
  const reduceMotion = useReducedMotion();

  const visibleItems = navItemsFor(user?.role); // El usuario final no ve las secciones del personal

  const widthTransition = reduceMotion ? { duration: 0 } : SPRING_TRANSITION;
  const labelTransition = { duration: reduceMotion ? 0 : 0.15 };
  const labelAnimate = { opacity: collapsed ? 0 : 1 };

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? WIDTH_COLLAPSED : WIDTH_EXPANDED }}
      transition={widthTransition}
      className="relative flex h-[calc(100vh-2rem)] top-[calc(1rem)] left-4 mr-3 flex-col glass-sidebar overflow-hidden rounded-xl"
    >
      {/* Un solo logo "full": el icono es siempre el mismo elemento en la misma x.
          El wordmark queda recortado por el overflow del contenedor al colapsar. */}
      <div className="flex h-14 items-center px-4">
        <div className="min-w-0 flex-1 overflow-hidden">
          <LuxLogo variant="full" className="h-8 max-w-none shrink-0" alt={t("app.name")} />
        </div>
      </div>

      <nav className="flex-1 px-2 py-2 space-y-2 overflow-y-auto overflow-x-hidden">
        {visibleItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed ? t(item.labelKey) : undefined}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-1 overflow-hidden rounded-xl px-2 py-2 text-sm transition-colors duration-200 cursor-pointer",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-sm"
                  : "text-muted-foreground",
              )
            }
          >
            <span className="flex w-8 shrink-0 justify-center">
              <NavIcon item={item} className="h-4 w-4" />
            </span>
            <motion.span
              initial={false}
              animate={labelAnimate}
              transition={labelTransition}
              className="truncate whitespace-nowrap"
            >
              {t(item.labelKey)}
            </motion.span>
          </NavLink>
        ))}
      </nav>

      <div className="p-2 border-t border-sidebar-border">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex w-full items-center gap-1 overflow-hidden rounded-xl px-2 py-2 text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors cursor-pointer"
          aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
        >
          <span className="flex w-8 shrink-0 justify-center">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </span>
          <motion.span
            initial={false}
            animate={labelAnimate}
            transition={labelTransition}
            className="truncate whitespace-nowrap text-xs"
          >
            {t("sidebar.collapseShort")}
          </motion.span>
        </button>
      </div>
    </motion.aside>
  );
}
