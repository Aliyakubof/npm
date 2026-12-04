export type DomainCategory = "architecture" | "security" | "performance" | "ai-pipeline";

export type VerdictType = "PRODUCTION_READY" | "HARDENING_RECOMMENDED" | "CRITICAL_RISK";

export type InspectorState =
  | { kind: "loading" }
  | { kind: "streaming"; mode: string; buffer: string }
  | { kind: "error"; message: string }
  | { kind: "fallback"; record: EvaluationRecord }
  | { kind: "ready"; record: EvaluationRecord };

export interface EvaluationRequest {
  title: string;
  category: DomainCategory;
  payload: string;
}

export interface EvaluationRecord {
  id: number;
  title: string;
  category: DomainCategory;
  payload: string;
  verdict: VerdictType;
  risk_score: number;
  latency_ms: number;
  source_mode: string;
  summary: string;
  recommendations: string[];
  created_at: string;
}

export interface SystemDiagnostics {
  status: string;
  app_name: string;
  version: string;
  db_mode: string;
  gemini_model: string;
  total_evaluations: number;
  avg_latency_ms: number;
  live_api_configured: boolean;
  deterministic_fallback_enabled: boolean;
}

export interface ArtifactNotice {
  label: string;
  downloadUrl: string;
  meta: string;
}

export interface PitchDeckResponse {
  file_path: string;
  download_url: string;
  slide_count: number;
  generated_from_records: number;
}

export interface PdfReportResponse {
  file_path: string;
  download_url: string;
  page_count: number;
  generated_from_records: number;
}
