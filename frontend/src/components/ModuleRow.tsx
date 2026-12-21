import { Icon } from "./Icon";
import type { GameModule } from "../types";
import StatusBadge from "./StatusBadge";

interface ModuleRowProps {
  module: GameModule;
}

function ModuleRow({ module }: ModuleRowProps) {
  return (
    <div className="grid gap-3 rounded-3xl border border-border bg-surfaceAlt p-4 text-sm text-muted sm:grid-cols-[1fr_auto]">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surfaceAlt text-primary">
            {module.installed ? (
              <Icon name="CheckCircle2" className="h-5 w-5" />
            ) : (
              <Icon name="Circle" className="h-5 w-5" />
            )}
          </div>
          <div>
            <p className="font-semibold text-text">{module.name}</p>
            <p className="text-xs text-muted">Latest {module.latestVersion}</p>
          </div>
        </div>
        <StatusBadge label={module.status} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          className="rounded-2xl border border-border bg-surfaceAlt px-4 py-2 text-xs font-semibold text-text transition hover:border-primary/40 hover:bg-primary/10"
        >
          Install
        </button>
        <button
          type="button"
          className="rounded-2xl border border-border bg-surfaceAlt px-4 py-2 text-xs font-semibold text-text transition hover:border-success/40 hover:bg-success/10"
        >
          Update
        </button>
        <button
          type="button"
          className="rounded-2xl border border-border bg-surfaceAlt px-4 py-2 text-xs font-semibold text-text transition hover:border-muted/40 hover:bg-muted/10"
        >
          Repair
        </button>
      </div>
    </div>
  );
}

export default ModuleRow;
