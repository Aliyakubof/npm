import React from "react";
import type { ToastNotice } from "../../textile/types";
import { ExportPassportCard } from "./ExportPassportCard";
import { GrantsCard } from "./GrantsCard";
import { SkillsGapCard } from "./SkillsGapCard";

interface OpportunitiesViewProps {
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
}

export function OpportunitiesView({ onNotice }: OpportunitiesViewProps): React.JSX.Element {
  return (
    <div className="space-y-5">
      <SkillsGapCard onNotice={onNotice} />
      <ExportPassportCard onNotice={onNotice} />
      <GrantsCard onNotice={onNotice} />
    </div>
  );
}
