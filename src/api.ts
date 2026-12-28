import { invoke } from "@tauri-apps/api/core";
import type {
  AddServerInput,
  AddServerResult,
  CommandFollowupResponse,
  DiagnosticResult,
  DisablePasswordAuthResult,
  ExecuteCommandResult,
  ExecutionLogRecord,
  ExportBackupResult,
  GuardEvaluation,
  ImportResult,
  ImportServerItem,
  InspectResponse,
  InspectionView,
  LlmSettings,
  PickedImportFile,
  ServerOverview,
  SetupSshKeyResult,
  StorageStatus,
  UpdateServerInput,
  VerifySshKeyResult,
} from "./types";

export const api = {
  getStorageStatus: () => invoke<StorageStatus>("get_storage_status"),
  getAppLanguage: () => invoke<string | null>("get_app_language"),
  setAppLanguage: (language: string) =>
    invoke<string>("set_app_language", { language }),
  unlockVault: (masterPassword: string) =>
    invoke<StorageStatus>("unlock_vault", { masterPassword }),
  lockVault: () => invoke<StorageStatus>("lock_vault"),
  changeMasterPassword: (currentPassword: string, newPassword: string) =>
    invoke<string>("change_master_password", { currentPassword, newPassword }),
  listServers: () => invoke<ServerOverview[]>("list_servers"),
  addServer: (input: AddServerInput) =>
    invoke<AddServerResult>("add_server", { input }),
  updateServer: (input: UpdateServerInput) =>
    invoke<AddServerResult>("update_server", { input }),
  setupSshKeyLogin: (
    serverId: number,
    mode: "generate" | "existing",
    existingKeyPath?: string | null,
    passphrase?: string | null
  ) =>
    invoke<SetupSshKeyResult>("setup_ssh_key_login", {
      serverId,
      mode,
      existingKeyPath: existingKeyPath && existingKeyPath.trim() ? existingKeyPath.trim() : null,
      passphrase: passphrase && passphrase.length > 0 ? passphrase : null,
    }),
  verifySshKeyLogin: (serverId: number, testCommand?: string | null) =>
    invoke<VerifySshKeyResult>("verify_ssh_key_login", {
      serverId,
      testCommand: testCommand && testCommand.trim() ? testCommand.trim() : null,
    }),
  disableSshPasswordAuth: (serverId: number) =>
    invoke<DisablePasswordAuthResult>("disable_ssh_password_auth", {
      serverId,
    }),
  importServers: (items: ImportServerItem[]) =>
    invoke<ImportResult>("import_servers", { items }),
  confirmFingerprint: (serverId: number, fingerprint: string) =>
    invoke<AddServerResult>("confirm_fingerprint", { serverId, fingerprint }),
  deleteServer: (serverId: number) =>
    invoke<void>("delete_server", { serverId }),
  inspectServer: (serverId: number) =>
    invoke<InspectResponse>("inspect_server", { serverId }),
  getLatestInspection: (serverId: number) =>
    invoke<InspectionView | null>("get_latest_inspection", { serverId }),
  analyzeInspection: (inspectionId: number) =>
    invoke<InspectionView>("analyze_inspection", { inspectionId }),
  analyzeCommandOutput: (
    inspectionId: number,
    command: string,
    exitCode: number | null,
    outputExcerpt: string
  ) =>
    invoke<CommandFollowupResponse>("analyze_command_output", {
      inspectionId,
      command,
      exitCode,
      outputExcerpt,
    }),
  runDiagnosticScenario: (inspectionId: number, scenario: string) =>
    invoke<DiagnosticResult>("run_diagnostic_scenario", {
      inspectionId,
      scenario,
    }),
  evaluateCommandRisk: (command: string) =>
    invoke<GuardEvaluation>("evaluate_command_risk", { command }),
  executeSuggestedCommand: (
    inspectionId: number,
    command: string,
    forceUnlock: boolean,
    streamId?: string
  ) =>
    invoke<ExecuteCommandResult>("execute_suggested_command", {
      inspectionId,
      command,
      forceUnlock,
      streamId: streamId ?? null,
    }),
  listExecutionLogs: (limit = 100) =>
    invoke<ExecutionLogRecord[]>("list_execution_logs", { limit }),
  generateBackupKey: () => invoke<string>("generate_backup_key"),
  exportEncryptedBackup: (secretKey: string) =>
    invoke<ExportBackupResult | null>("export_encrypted_backup", { secretKey }),
  importEncryptedBackup: (encryptedContent: string, secretKey: string) =>
    invoke<ImportResult>("import_encrypted_backup", {
      encryptedContent,
      secretKey,
    }),
  pickPrivateKeyFile: () => invoke<string | null>("pick_private_key_file"),
  pickImportFile: () => invoke<PickedImportFile | null>("pick_import_file"),
  openExternalUrl: (url: string) => invoke<void>("open_external_url", { url }),
  openDataDir: () => invoke<void>("open_data_dir"),
  openSshKeysDir: () => invoke<void>("open_ssh_keys_dir"),
  getLlmSettings: () => invoke<LlmSettings>("get_llm_settings"),
  saveLlmSettings: (baseUrl: string, model: string, apiKey?: string) =>
    invoke<LlmSettings>("save_llm_settings", {
      baseUrl,
      model,
      apiKey: apiKey && apiKey.trim() ? apiKey.trim() : null,
    }),
  testLlmSettings: (baseUrl: string, model: string, apiKey?: string) =>
    invoke<string>("test_llm_settings", {
      baseUrl,
      model,
      apiKey: apiKey && apiKey.trim() ? apiKey.trim() : null,
    }),
};
