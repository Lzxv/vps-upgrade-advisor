export interface StorageStatus {
  backend: "system_keyring" | "encrypted_file" | string;
  vault_unlocked: boolean;
  vault_initialized: boolean;
  db_unlocked: boolean;
  db_initialized: boolean;
  has_legacy_plaintext: boolean;
  migrated_servers?: number;
  data_dir: string;
  ssh_keys_dir?: string;
  app_language?: string | null;
}

export interface ServerRecord {
  id: number;
  label: string;
  anon_id: string;
  host: string;
  port: number;
  username: string;
  auth_type: "password" | "private_key" | string;
  private_key_path: string | null;
  credential_ref: string;
  host_key_fingerprint: string | null;
  last_status: string;
  last_checked_at: string | null;
  created_at: string;
  expires_at?: string | null;
  monthly_price?: string | null;
  provider_url?: string | null;
  region_tag?: string | null;
}

export interface SecurityBaseline {
  firewall_status: "active" | "inactive" | "not_installed" | "unknown" | string;
  firewall_backend?: "ufw" | "firewalld" | "nftables" | "iptables" | "none" | "unknown" | string;
  control_panels?: string[];
  fail2ban_status: "active" | "inactive" | "not_installed" | string;
  ssh_password_auth: "yes" | "no" | "unknown" | string;
  ssh_root_login: "yes" | "prohibit-password" | "no" | "unknown" | string;
  ssh_uses_default_port: boolean;
  exposed_ports: number[];
  security_score: number;
  security_warnings: string[];
}

export interface RawServerMetrics {
  os_id: string;
  os_version_id: string;
  os_pretty_name: string;
  pkg_manager?: string;
  kernel_version: string;
  reboot_required: boolean;
  upgradable_count: number;
  security_updates_count: number;
  disk_root_free_gb: number;
  disk_root_used_pct: number;
  mem_available_mb: number;
  mem_total_mb: number;
  services: Record<string, string>;
}

export interface SanitizedPayload {
  anon_id: string;
  distro: string;
  distro_version: string;
  pkg_manager?: string;
  kernel: string;
  reboot_required: boolean;
  upgradable_packages: number;
  security_updates: number;
  disk_root_free_gb: number;
  disk_root_used_pct: number;
  mem_available_mb: number;
  mem_total_mb: number;
  key_services: Record<string, string>;
  local_risk_flags: string[];
  security_baseline?: SecurityBaseline;
}

export interface SuggestedCommand {
  title: string;
  command: string;
  explanation: string;
  needs_confirm: boolean;
}

export interface LlmDecision {
  decision: "upgrade_now" | "security_only" | "hold" | "snapshot_first" | string;
  risk_level: "low" | "medium" | "high" | string;
  summary: string;
  pre_checks: string[];
  commands: SuggestedCommand[];
  rollback_hint: string;
}

export interface ServerOverview {
  server: ServerRecord;
  latest_inspection_id: number | null;
  latest_sanitized: SanitizedPayload | null;
  latest_decision: LlmDecision | null;
  latest_inspected_at: string | null;
}

export interface AddServerInput {
  label: string;
  host: string;
  port: number;
  username: string;
  password: string;
  auth_type?: "password" | "private_key";
  private_key_path?: string | null;
  expires_at?: string | null;
  monthly_price?: string | null;
  provider_url?: string | null;
  region_tag?: string | null;
}

export interface UpdateServerInput {
  id: number;
  label: string;
  host: string;
  port: number;
  username: string;
  password?: string | null;
  clear_passphrase?: boolean;
  auth_type?: "password" | "private_key";
  private_key_path?: string | null;
  expires_at?: string | null;
  monthly_price?: string | null;
  provider_url?: string | null;
  region_tag?: string | null;
}

export interface ImportServerItem {
  label: string;
  host: string;
  port?: number | null;
  username?: string | null;
  auth_type?: string | null;
  private_key_path?: string | null;
  host_key_fingerprint?: string | null;
  expires_at?: string | null;
  monthly_price?: string | null;
  provider_url?: string | null;
  region_tag?: string | null;
}

export interface ImportResult {
  imported: number;
  recovered_existing?: number;
  duplicates: number;
  invalid: number;
  skipped: number;
  needs_credentials: number;
  restored_keys?: number;
  restored_passwords?: number;
  errors: string[];
}

export interface ExportBackupResult {
  saved_path: string;
  total_servers: number;
  bundled_keys: number;
  bundled_passwords?: number;
  missing_key_labels: string[];
  missing_password_labels?: string[];
}

export interface PickedImportFile {
  filename: string;
  content_base64: string;
}

export interface ProbeFeedback {
  status:
    | "ok"
    | "port_unreachable"
    | "auth_failed"
    | "needs_credentials"
    | "needs_fingerprint"
    | "fingerprint_changed"
    | string;
  message: string;
  pending_fingerprint: string | null;
  expected_fingerprint: string | null;
}

export interface AddServerResult {
  server: ServerRecord;
  probe: ProbeFeedback;
}

export interface SetupSshKeyResult {
  server: ServerRecord;
  private_key_path: string;
  public_key_path: string | null;
  public_key_fingerprint: string;
  key_generated: boolean;
  password_auth_status: "yes" | "no" | "unknown" | string;
  message: string;
}

export interface VerifySshKeyResult {
  connected: boolean;
  auth_method: string;
  host_fingerprint: string | null;
  private_key_path: string;
  ssh_cli_command: string;
  latency_ms: number;
  command: string;
  exit_code: number | null;
  stdout: string;
  stderr: string;
  error: string | null;
}

export interface DisablePasswordAuthResult {
  effective_password_auth: "yes" | "no" | "unknown" | string;
  backup_path: string | null;
  config_mode: "dropin" | "main_config" | string;
  message: string;
}

export interface InspectionView {
  id: number;
  server_id: number;
  server_label: string;
  anon_id: string;
  raw_metrics: RawServerMetrics;
  sanitized_payload: SanitizedPayload;
  llm_decision: LlmDecision | null;
  created_at: string;
}

export interface InspectResponse {
  inspection: InspectionView | null;
  probe: ProbeFeedback;
}

export interface GuardEvaluation {
  blocked: boolean;
  risk_level: "safe" | "caution" | "high" | string;
  reasons: string[];
  rule_codes?: string[];
}

export interface ExecuteCommandResult {
  blocked: boolean;
  force_unlocked?: boolean;
  guard: GuardEvaluation;
  exit_code: number | null;
  output_excerpt: string;
  log_id: number;
}

export interface CommandStreamChunk {
  stream_id: string;
  chunk: string;
}

export interface ExecutionLogRecord {
  id: number;
  inspection_id: number;
  server_label: string | null;
  anon_id: string | null;
  command_text: string;
  blocked_by_guard: boolean;
  force_unlocked?: boolean;
  exit_code: number | null;
  output_excerpt: string | null;
  executed_at: string;
}

export interface LlmSettings {
  base_url: string;
  model: string;
  has_api_key: boolean;
}

export interface FollowupStep {
  title: string;
  command: string;
  explanation: string;
}

export interface CommandFollowupAnalysis {
  status: "normal" | "attention" | "action_needed" | string;
  conclusion: string;
  findings: string[];
  next_steps: FollowupStep[];
}

export interface CommandFollowupResponse {
  analysis: CommandFollowupAnalysis;
  sanitized_output: string;
}

export interface DiagnosticResult {
  scenario: string;
  title: string;
  command: string;
  exit_code: number;
  output_excerpt: string;
  sanitized_output: string;
  analysis: CommandFollowupAnalysis | null;
  analysis_error: string | null;
}

export interface ExportServerItem {
  label: string;
  anon_id: string;
  host: string;
  port: number;
  username: string;
  auth_type: string;
  private_key_path: string | null;
  host_key_fingerprint: string | null;
  last_status: string;
  last_checked_at: string | null;
  created_at: string;
  expires_at?: string | null;
  monthly_price?: string | null;
  provider_url?: string | null;
  region_tag?: string | null;
}

export interface ExportInspectionItem {
  id: number;
  server_label: string | null;
  anon_id: string | null;
  sanitized_payload: SanitizedPayload | null;
  llm_decision: LlmDecision | null;
  created_at: string;
}

export interface ExportBundle {
  exported_at: string;
  app_version: string;
  security_note: string;
  servers: ExportServerItem[];
  inspections: ExportInspectionItem[];
  execution_logs: ExecutionLogRecord[];
}
