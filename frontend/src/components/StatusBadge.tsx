interface StatusBadgeProps {
  label: string;
}

function StatusBadge({ label }: StatusBadgeProps) {
  const classes = {
    Installed: "bg-success/15 text-success",
    "Not Installed": "bg-surfaceAlt text-muted",
    "Coming Soon": "bg-gold/15 text-gold",
    "Update available": "bg-accent/15 text-accent",
  };
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${classes[label as keyof typeof classes] ?? "bg-surfaceAlt text-muted"}`}
    >
      {label}
    </span>
  );
}

export default StatusBadge;
