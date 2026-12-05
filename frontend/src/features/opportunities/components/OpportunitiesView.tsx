import React, { useCallback, useEffect, useState } from "react";
import type { ToastNotice } from "../../textile/types";
import { fetchFactoryProfile } from "../api";
import type { FactoryProfile } from "../types";
import { AgentAutopilotCard } from "./AgentAutopilotCard";
import { ExportPassportCard } from "./ExportPassportCard";
import { FactoryProfileBar } from "./FactoryProfileBar";
import { GrantsCard } from "./GrantsCard";
import { SkillsGapCard } from "./SkillsGapCard";

interface OpportunitiesViewProps {
  onNotice?: (tone: ToastNotice["tone"], text: string) => void;
  onDataMutated?: () => void;
  onProfileUpdated?: (profile: FactoryProfile) => void;
}

export function OpportunitiesView({
  onNotice,
  onDataMutated,
  onProfileUpdated,
}: OpportunitiesViewProps): React.JSX.Element {
  const [refreshVersion, setRefreshVersion] = useState<number>(0);
  const [profile, setProfile] = useState<FactoryProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(true);

  const loadProfile = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const next = await fetchFactoryProfile();
      setProfile(next);
    } catch {
      // Child sections also gracefully use backend data
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  function handleMutation(): void {
    setRefreshVersion((prev) => prev + 1);
    onDataMutated?.();
  }

  function handleProfileSaved(next: FactoryProfile): void {
    setProfile(next);
    setRefreshVersion((prev) => prev + 1);
    onProfileUpdated?.(next);
  }

  return (
    <div className="space-y-5">
      <FactoryProfileBar
        profile={profile}
        loading={loadingProfile}
        onProfileSaved={handleProfileSaved}
        onNotice={onNotice}
      />
      <AgentAutopilotCard
        refreshVersion={refreshVersion}
        onActionCompleted={onDataMutated}
        onNotice={onNotice}
      />
      <SkillsGapCard
        refreshVersion={refreshVersion}
        telegramChannel={profile?.telegramChannel}
        onStaffHired={handleMutation}
        onNotice={onNotice}
      />
      <ExportPassportCard refreshVersion={refreshVersion} onNotice={onNotice} />
      <GrantsCard onNotice={onNotice} />
    </div>
  );
}
