# Contributing to VPS Upgrade Advisor

Thank you for your interest in contributing to **VPS Upgrade Advisor**! We welcome bug reports, feature suggestions, security reviews, translations, and pull requests.

## Security Redlines (Must Preserve in All PRs)

Before modifying any code, please note the non-negotiable security invariants of this project:

1. **Zero Secret Exfiltration**: Server IPs, SSH credentials, private key contents, hostnames, and raw logs must **never** be sent to any LLM endpoint. All outbound LLM payloads must pass through `sanitizer.rs` + runtime DLP (`dlp_assert_clean`).
2. **Encrypted Local Storage**: Core SSH connection fields stored in SQLite must remain encrypted with the random 256-bit DEK (`AES-256-GCM`), wrapped by the user's master password (`Argon2id`). Never store secrets in `localStorage`, `sessionStorage`, or plaintext config files.
3. **Anti-Lockout Safety**: Never weaken `safety_guard.rs` checks or bypass the dual-session verification & automatic rollback safeguards in `ssh_key_wizard.rs`.
4. **No Unsafe HTML Rendering**: Never introduce `dangerouslySetInnerHTML` or weaken Tauri CSP rules.

## Adding or Updating Translations

UI translations live in `src/i18n/locales/`:

- `zh-CN.ts` (source of truth defining `TranslationKey`)
- `en.ts`
- `zh-TW.ts`
- `ja.ts`

Every non-primary locale file is typed as `Record<TranslationKey, string>`, so `npm run build` (`tsc`) will automatically catch missing or misspelled translation keys. If you add a new language, also register it in `src/i18n/index.tsx` and `src-tauri/src/llm_client.rs` (`normalize_language` and `language_instruction`).

## Development Workflow

```bash
# Install dependencies
npm install

# Run desktop app in dev mode
npm run tauri dev

# Verify before opening a PR
npm run build
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings
```

## Licensing

By contributing to this repository, you agree that your contributions will be licensed under the **GNU General Public License v3.0 (GPL-3.0-only)** as specified in [LICENSE](./LICENSE).
