export default function PackStylePreview({
  variant,
}: {
  variant: "color" | "dark";
}) {
  return (
    <div className={`style-schematic style-${variant}`} aria-hidden="true">
      <div className="schematic-top">
        <i />
        <i />
        <i />
      </div>
      <div className="schematic-scene">
        <div className="schematic-party">
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="schematic-target">
          <i />
          <i />
        </div>
      </div>
      <div className="schematic-actions">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  );
}
