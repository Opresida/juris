import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Button } from "../components/ui/primitives";

interface ConfirmOpts {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

const Ctx = createContext<(opts: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false));

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ opts: ConfirmOpts; resolve: (v: boolean) => void } | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ opts, resolve })),
    [],
  );

  function close(v: boolean) {
    state?.resolve(v);
    setState(null);
  }

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => close(false)} />
          <div className="relative w-full max-w-sm rounded-2xl p-6 shadow-2xl" style={{ background: "var(--wl-bg)" }}>
            <h3 className="text-base font-semibold" style={{ color: "var(--wl-fg)" }}>
              {state.opts.title ?? "Confirmar exclusão"}
            </h3>
            <p className="mt-2 text-sm text-gray-600">{state.opts.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => close(false)}>
                Cancelar
              </Button>
              <Button variant={state.opts.danger === false ? "primary" : "danger"} onClick={() => close(true)}>
                {state.opts.confirmLabel ?? "Excluir"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useConfirm() {
  return useContext(Ctx);
}
