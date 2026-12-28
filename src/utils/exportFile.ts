import type { ImportServerItem } from "../types";

export const ENCRYPTED_BACKUP_FORMAT = "vps-advisor-encrypted-backup";

/**
 * Detect whether decoded text is an encrypted `.vpsbak` backup envelope.
 */
export function isEncryptedBackupText(rawText: string): boolean {
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  if (!trimmed.startsWith("{")) return false;
  try {
    const parsed = JSON.parse(trimmed);
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      parsed.format === ENCRYPTED_BACKUP_FORMAT
    );
  } catch {
    return false;
  }
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Decode raw file bytes with automatic encoding detection:
 * supports UTF-8 (with or without BOM), UTF-16 LE/BE BOM, and GB18030/GBK
 * (commonly produced when Windows Chinese Excel saves an edited CSV file).
 */
export function decodeImportBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder("utf-16le").decode(bytes).replace(/^\uFEFF/, "");
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      return new TextDecoder("utf-16be").decode(bytes).replace(/^\uFEFF/, "");
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: true })
      .decode(bytes)
      .replace(/^\uFEFF/, "");
  } catch {
    try {
      return new TextDecoder("gb18030").decode(bytes).replace(/^\uFEFF/, "");
    } catch {
      return new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
    }
  }
}

/**
 * RFC 4180 compliant CSV parser that properly handles quoted multiline fields
 * (such as multiline AI summaries), escaped quotes `""`, CRLF/LF line endings,
 * optional Excel `sep=,` / `sep=;` directives, and semicolon-delimited sheets.
 */
export function parseCsvRecords(rawText: string): string[][] {
  let text = rawText.replace(/^\uFEFF/, "");
  let delimiter = ",";

  // Handle Excel's optional `sep=,` or `sep=;` first-line directive
  const sepMatch = text.match(/^sep=(.)\r?\n/i);
  if (sepMatch) {
    delimiter = sepMatch[1];
    text = text.slice(sepMatch[0].length);
  } else {
    const firstLineEnd = text.search(/\r?\n/);
    const headerSample =
      firstLineEnd >= 0 ? text.slice(0, firstLineEnd) : text;
    if (!headerSample.includes(",") && headerSample.includes(";")) {
      delimiter = ";";
    }
  }

  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim().length === 0) {
      inQuotes = true;
      cell = "";
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        records.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    records.push(row);
  }

  return records;
}

function parseImportPort(raw: unknown): number {
  if (raw == null) return 22;
  const s = String(raw).trim();
  if (!s) return 22;
  if (!/^-?\d+$/.test(s)) return -1;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : -1;
}

export function parseImportText(
  filename: string,
  rawText: string
): ImportServerItem[] {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) {
    throw new Error("所选文件为空");
  }

  if (
    filename.toLowerCase().endsWith(".json") ||
    text.startsWith("{") ||
    text.startsWith("[")
  ) {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : parsed?.servers;
    if (!Array.isArray(list)) {
      throw new Error("JSON 文件中未找到 servers 列表");
    }
    return list.map((raw: unknown) => {
      const s =
        raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      return {
        label: String(s.label ?? ""),
        host: String(s.host ?? ""),
        port: parseImportPort(s.port),
        username: s.username ? String(s.username) : "root",
        auth_type: s.auth_type ? String(s.auth_type) : "password",
        private_key_path: s.private_key_path
          ? String(s.private_key_path)
          : null,
        host_key_fingerprint: s.host_key_fingerprint
          ? String(s.host_key_fingerprint)
          : null,
        expires_at: s.expires_at ? String(s.expires_at) : null,
        monthly_price: s.monthly_price ? String(s.monthly_price) : null,
        provider_url: s.provider_url ? String(s.provider_url) : null,
        region_tag: s.region_tag ? String(s.region_tag) : null,
      };
    });
  }

  // Parse CSV with full RFC 4180 multiline-quote support
  const records = parseCsvRecords(text);
  if (records.length < 2) {
    throw new Error("CSV 文件至少需要表头和一行数据");
  }
  const headers = records[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  const col = (names: string[]) =>
    headers.findIndex((h) =>
      names.some((n) => h.toLowerCase() === n.toLowerCase())
    );

  const idxLabel = col(["备注名", "label", "name", "服务器名称"]);
  const idxHost = col(["IP地址", "IP", "host", "ip_address"]);
  const idxPort = col(["端口", "port"]);
  const idxUser = col(["用户名", "username", "user"]);
  const idxAuth = col(["认证方式", "auth_type"]);
  const idxKeyPath = col(["私钥路径", "private_key_path", "key_path"]);
  const idxFp = col(["主机指纹", "host_key_fingerprint", "fingerprint"]);
  const idxRegion = col(["地区标签", "region_tag", "region"]);
  const idxPrice = col(["月付价格", "monthly_price", "price"]);
  const idxExp = col(["到期日期", "expires_at", "expire"]);
  const idxProvider = col(["供应商链接", "provider_url", "provider"]);

  if (idxLabel < 0 || idxHost < 0) {
    throw new Error(
      "CSV 缺少必需的「备注名」或「IP地址」列（请确认未损坏表头）"
    );
  }

  return records.slice(1).map((cells) => {
    const get = (i: number) => (i >= 0 && i < cells.length ? cells[i] : "");
    const authRaw = get(idxAuth);
    const isPrivateKey = authRaw === "私钥" || authRaw === "private_key";
    return {
      label: get(idxLabel),
      host: get(idxHost),
      port: parseImportPort(get(idxPort)),
      username: get(idxUser) || "root",
      auth_type: isPrivateKey ? "private_key" : "password",
      private_key_path: isPrivateKey ? get(idxKeyPath) || null : null,
      host_key_fingerprint: get(idxFp) || null,
      region_tag: get(idxRegion) || null,
      monthly_price: get(idxPrice) || null,
      expires_at: get(idxExp) || null,
      provider_url: get(idxProvider) || null,
    };
  });
}

export function parseImportBytes(
  filename: string,
  bytes: Uint8Array
): ImportServerItem[] {
  const decoded = decodeImportBytes(bytes);
  return parseImportText(filename, decoded);
}

/**
 * Parse an exported JSON backup or CSV server list into ImportServerItem[].
 * Automatically handles UTF-8, UTF-16, and Windows Excel GBK/GB18030 files.
 */
export async function parseImportFile(file: File): Promise<ImportServerItem[]> {
  const buf = await file.arrayBuffer();
  return parseImportBytes(file.name, new Uint8Array(buf));
}
