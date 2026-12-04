import React from "react";
import type { UiDictionary } from "../../i18n";
import type { LanguageCode, TextileDashboardData } from "../../types";
import { SubcontractorTable } from "./SubcontractorTable";
import { WorkforceGrid } from "./WorkforceGrid";

interface ClusterPageProps {
  lang: LanguageCode;
  t: UiDictionary;
  data: TextileDashboardData;
}

export function ClusterPage({ lang, t, data }: ClusterPageProps): React.JSX.Element {
  return (
    <div className="space-y-5">
      <WorkforceGrid
        lang={lang}
        t={t}
        workforce={data.workforce}
        missingOperatorsCount={data.missingOperatorsCount}
        idleLinesCount={data.idleLinesCount}
      />

      <SubcontractorTable
        lang={lang}
        t={t}
        subcontractors={data.subcontractors}
      />
    </div>
  );
}
