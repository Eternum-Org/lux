import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { createContext, useContext, useMemo, useState, type ComponentPropsWithoutRef } from "react";
import { motion, AnimatePresence, useReducedMotion, usePresence } from "motion/react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/hooks/useI18n";

const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;
const DialogPortal = DialogPrimitive.Portal;

// Radix desmonta el contenido apenas open pasa a false, antes de que motion
// pueda correr el exit. Dialog lleva la cuenta de open y lo comparte para que
// DialogContent monte overlay y contenido con forceMount dentro de
// AnimatePresence: asi todos los dialogos animan la salida.
//
// Si el padre monta el Dialog de forma condicional (`{x && <Dialog open>}`),
// basta con envolverlo en un AnimatePresence: usePresence lo marca como
// cerrado y avisa cuando termino la animacion para que el padre lo retire.
interface DialogState {
  open: boolean;
  onExitComplete: () => void;
}

const DialogStateContext = createContext<DialogState>({ open: false, onExitComplete: () => {} });

function Dialog({ open, defaultOpen = false, onOpenChange, ...props }: DialogPrimitive.DialogProps) {
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const [isPresent, safeToRemove] = usePresence();
  const isControlled = open !== undefined;
  const isOpen = (isControlled ? open : innerOpen) && isPresent;

  const state = useMemo<DialogState>(
    () => ({
      open: isOpen,
      onExitComplete: () => {
        if (!isPresent) safeToRemove?.();
      },
    }),
    [isOpen, isPresent, safeToRemove],
  );

  return (
    <DialogStateContext.Provider value={state}>
      <DialogPrimitive.Root
        open={isOpen}
        onOpenChange={(next) => {
          if (!isControlled) setInnerOpen(next);
          onOpenChange?.(next);
        }}
        {...props}
      />
    </DialogStateContext.Provider>
  );
}

function DialogOverlay({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>) {
  const reduceMotion = useReducedMotion();
  return (
    <DialogPrimitive.Overlay forceMount asChild {...props}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.18 }}
        // bg-overlay sale del tema (index.css): oscuro en claro, oscuro y alto contraste
        className={cn("fixed inset-0 z-50 bg-overlay backdrop-blur-[6px]", className)}
      />
    </DialogPrimitive.Overlay>
  );
}

function DialogContent({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  const { t } = useI18n();
  // Con prefers-reduced-motion el modal aparece y desaparece sin escala ni rebote
  const reduceMotion = useReducedMotion();
  const { open, onExitComplete } = useContext(DialogStateContext);
  return (
    <DialogPortal forceMount>
      <AnimatePresence onExitComplete={onExitComplete}>
        {open && <DialogOverlay key="overlay" />}
        {open && (
          <DialogPrimitive.Content key="content" forceMount asChild {...props}>
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              // La salida es un tween corto: con el resorte de la entrada tardaba ~1s en desmontar
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 12, transition: { duration: 0.16, ease: "easeIn" } }
              }
              transition={
                reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 350, damping: 28 }
              }
              className={cn(
                "fixed left-[50%] top-[50%] z-50 flex w-full max-w-lg translate-x-[-50%] translate-y-[-50%] flex-col",
                // En el telefono: margen a los costados y alto limitado a lo visible (dvh descuenta
                // las barras del navegador). El cuerpo se desplaza por dentro; cabecera y
                // acciones quedan quietas para que el cierre y el envio siempre se alcancen.
                "w-[calc(100%-1.5rem)] max-h-[calc(100dvh-1.5rem)] sm:w-[calc(100%-2rem)] sm:max-h-[calc(100dvh-2rem)]",
                "overflow-hidden rounded-2xl border border-border/50 bg-popover/90 shadow-2xl backdrop-blur-3xl",
                "focus:outline-none focus:ring-0",
                className,
              )}
            >
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-0 sm:p-6 sm:pb-0">
                {children}
              </div>
              <DialogPrimitive.Close className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-popover/80 text-muted-foreground backdrop-blur-sm hover:bg-muted/70 hover:text-foreground hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer sm:right-4 sm:top-4">
                <X className="h-4 w-4" />
                <span className="sr-only">{t("ui.close")}</span>
              </DialogPrimitive.Close>
            </motion.div>
          </DialogPrimitive.Content>
        )}
      </AnimatePresence>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        // Queda pegado arriba al desplazar el cuerpo, con sitio para el boton de cierre
        "sticky top-0 z-10 -mx-4 -mt-4 mb-5 flex flex-col gap-2 border-b border-border/20 bg-popover/95 px-4 pb-3 pt-4 pe-12 backdrop-blur-xl sm:-mx-6 sm:-mt-6 sm:px-6 sm:pb-4 sm:pt-6 sm:pe-14",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn("text-lg font-bold tracking-tight text-foreground/90", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("text-sm text-muted-foreground font-medium", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        // Acciones siempre a la vista: al pie del modal, no al final del contenido.
        // En el telefono siguen en una fila si entran (44px de alto) y bajan solas si no.
        "sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border/20 bg-popover/95 px-4 pb-4 pt-3 backdrop-blur-xl sm:-mx-6 sm:px-6 sm:pb-5 sm:pt-4",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogPortal,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  AnimatePresence,
};
