import type { ReactNode } from "react";
interface SectionHeadingProps {
  title: ReactNode;
  description: string;
}

function SectionHeading({ title, description }: SectionHeadingProps) {
  return (
    <div className="section-heading flex items-center justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold text-text">{title}</h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}

export default SectionHeading;
