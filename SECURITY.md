# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 0.8.x   | Yes       |
| < 0.8.0 | Upgrade to latest release |

## Security Architecture Summary

**VPS Upgrade Advisor** is designed as a **local-first, zero-telemetry** desktop application:

- **Database Field Encryption**: Sensitive SSH connection fields in SQLite (`host`, `port`, `username`, `auth_type`, `private_key_path`, `host_key_fingerprint`) are encrypted using **AES-256-GCM** with a locally generated 256-bit random Data Encryption Key (DEK). The DEK itself is wrapped with an **Argon2id** key derived from the user's master password and wiped (`zeroize`) from memory on lock or exit.
- **Credential Backend**: SSH passwords, key passphrases, and LLM API keys are stored via the OS native credential store (Windows Credential Manager / Linux Secret Service / macOS Keychain), with an Argon2id + AES-256-GCM atomic file vault fallback.
- **SSH Host Verification (TOFU)**: Direct `russh` connections require explicit user trust of SHA-256 host key fingerprints on first connect and automatically block connections if a server's fingerprint changes.
- **Encrypted Backups (`.vpsbak`)**: Backups are full-package encrypted using Argon2id + AES-256-GCM with a separate random backup key or user passphrase. Managed SSH private keys are bundled inside the ciphertext; SSH login passwords and LLM API keys are intentionally excluded.
- **Runtime DLP Before LLM Calls**: Before any request is sent to an OpenAI-compatible LLM endpoint, payloads are anonymized and scanned by `dlp_assert_clean` to reject IPv4/IPv6 addresses, PEM private keys, API tokens, and sensitive patterns.
- **Safety Guard & Anti-Lockout**: High-risk commands (recursive `rm`, split-flag `rm -r -f`, `sshd_config` edits, firewall resets, pipe-to-shell, etc.) are blocked by default unless explicitly unlocked and recorded in the local SQLite audit log.

## Reporting a Vulnerability

If you discover a security vulnerability, **please do not open a public GitHub issue with exploit details**.

Instead, please report it privately via **GitHub Security Advisories** (Security tab -> *Report a vulnerability*) or contact the repository maintainers directly. Include:

- Affected version and operating system
- Clear reproduction steps or proof-of-concept
- Potential security impact and suggested remediation (if any)

We aim to acknowledge reports promptly and release fixes as quickly as possible.
