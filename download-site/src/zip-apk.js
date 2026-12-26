// Zero-dependency, Web-standard ZIP extractor and APK verifier.
// Safe for Cloudflare Workers and Node.js 20+.

const EOCD_SIGNATURE = 0x06054b50;
const CD_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export const MAX_ARTIFACT_ZIP_BYTES = 100 * 1024 * 1024; // 100 MiB
export const MAX_APK_BYTES = 120 * 1024 * 1024; // 120 MiB
export const MAX_COMPRESSION_RATIO = 50; // Guard against zip bombs

const ABI_LABELS = {
  'arm64-v8a': 'ARM64',
  'armeabi-v7a': 'ARMv7',
  'x86_64': 'x86_64',
  'x86': 'x86',
};

const textDecoder = new TextDecoder('utf-8', { fatal: false });
const utf16Decoder = new TextDecoder('utf-16le', { fatal: false });

function readUint16LE(view, offset) {
  return view.getUint16(offset, true);
}

function readUint32LE(view, offset) {
  return view.getUint32(offset, true);
}

export function hasZipHeader(bytes) {
  return (
    bytes instanceof Uint8Array &&
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function isLikelyHtml(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) return false;
  const sample = textDecoder.decode(bytes.subarray(0, Math.min(256, bytes.byteLength))).trimStart().toLowerCase();
  return sample.startsWith('<!doctype html') || sample.startsWith('<html') || sample.startsWith('<?xml');
}

export function isSafeEntryName(name) {
  if (!name || name.includes('\0') || name.includes('\\')) return false;
  if (name.startsWith('/')) return false;
  const segments = name.split('/');
  return segments.every((seg) => seg !== '..');
}

/**
 * Parses ZIP Central Directory entries without decompressing payloads.
 */
export function parseZipDirectory(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new Error('ZIP input must be a Uint8Array.');
  }
  if (isLikelyHtml(bytes)) {
    throw new Error('Expected a ZIP/APK archive, but received HTML/XML text instead.');
  }
  if (bytes.byteLength < 22) {
    throw new Error('Archive is too small to be a valid ZIP/APK file.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.byteLength - 65557);
  let eocdOffset = -1;
  for (let i = bytes.byteLength - 22; i >= minOffset; i--) {
    if (readUint32LE(view, i) === EOCD_SIGNATURE) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid ZIP/APK: End of Central Directory marker not found.');
  }

  const totalEntries = readUint16LE(view, eocdOffset + 10);
  const cdSize = readUint32LE(view, eocdOffset + 12);
  const cdOffset = readUint32LE(view, eocdOffset + 16);

  if (totalEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    throw new Error('Zip64 archives are not supported.');
  }
  if (cdOffset + cdSize > eocdOffset) {
    throw new Error('Invalid ZIP/APK: Central Directory extends past archive boundary.');
  }

  const entries = [];
  let cursor = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > bytes.byteLength || readUint32LE(view, cursor) !== CD_SIGNATURE) {
      throw new Error('Invalid ZIP/APK: corrupt Central Directory entry.');
    }
    const flags = readUint16LE(view, cursor + 8);
    const method = readUint16LE(view, cursor + 10);
    const crc32 = readUint32LE(view, cursor + 16);
    const compressedSize = readUint32LE(view, cursor + 20);
    const uncompressedSize = readUint32LE(view, cursor + 24);
    const nameLen = readUint16LE(view, cursor + 28);
    const extraLen = readUint16LE(view, cursor + 30);
    const commentLen = readUint16LE(view, cursor + 32);
    const externalAttrs = readUint32LE(view, cursor + 38);
    const localHeaderOffset = readUint32LE(view, cursor + 42);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > bytes.byteLength) {
      throw new Error('Invalid ZIP/APK: truncated entry name.');
    }
    const name = textDecoder.decode(bytes.subarray(nameStart, nameEnd));
    if (!isSafeEntryName(name)) {
      throw new Error(`Unsafe ZIP entry path rejected: ${name}`);
    }

    const unixMode = (externalAttrs >>> 16) & 0o170000;
    const isSymlink = unixMode === 0o120000;
    entries.push({
      name,
      flags,
      method,
      crc32,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      isDirectory: name.endsWith('/'),
      isSymlink,
      isEncrypted: (flags & 0x01) !== 0,
    });
    cursor = nameEnd + extraLen + commentLen;
  }

  return entries;
}

/**
 * Extracts a single ZIP entry safely with size and compression-ratio limits.
 */
export async function extractZipEntry(bytes, entry, maxBytes = MAX_APK_BYTES) {
  if (entry.isDirectory || entry.isSymlink) {
    throw new Error(`Refusing to extract directory or symlink: ${entry.name}`);
  }
  if (entry.isEncrypted) {
    throw new Error(`Encrypted ZIP entry is not supported: ${entry.name}`);
  }
  if (entry.uncompressedSize > maxBytes) {
    throw new Error(`Entry exceeds max allowed size (${maxBytes} bytes): ${entry.name}`);
  }
  if (
    entry.compressedSize > 0 &&
    entry.uncompressedSize > entry.compressedSize * MAX_COMPRESSION_RATIO &&
    entry.uncompressedSize > 1024 * 1024
  ) {
    throw new Error(`Entry rejected due to suspicious compression ratio: ${entry.name}`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = entry.localHeaderOffset;
  if (offset + 30 > bytes.byteLength || readUint32LE(view, offset) !== LOCAL_SIGNATURE) {
    throw new Error(`Invalid local file header for entry: ${entry.name}`);
  }

  const localNameLen = readUint16LE(view, offset + 26);
  const localExtraLen = readUint16LE(view, offset + 28);
  const dataStart = offset + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.byteLength) {
    throw new Error(`Truncated data payload for entry: ${entry.name}`);
  }

  const compressed = bytes.subarray(dataStart, dataEnd);
  let output;
  if (entry.method === 0) {
    output = compressed.slice();
  } else if (entry.method === 8) {
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(`Decompressed entry exceeded max allowed size: ${entry.name}`);
      }
      chunks.push(value);
    }
    output = new Uint8Array(total);
    let pos = 0;
    for (const chunk of chunks) {
      output.set(chunk, pos);
      pos += chunk.byteLength;
    }
  } else {
    throw new Error(`Unsupported ZIP compression method ${entry.method} for entry: ${entry.name}`);
  }

  return output;
}

/**
 * Computes lowercase hexadecimal SHA-256 digest using Web Crypto.
 */
export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Parses `package`, `versionName`, and `versionCode` from Android binary XML (AXML)
 * `AndroidManifest.xml` when present. Returns nulls gracefully if parsing fails.
 */
export function parseBinaryManifestInfo(axmlBytes) {
  const info = { packageName: null, versionName: null, versionCode: null };
  try {
    if (!axmlBytes || axmlBytes.byteLength < 16) return info;
    const view = new DataView(axmlBytes.buffer, axmlBytes.byteOffset, axmlBytes.byteLength);
    if (readUint16LE(view, 0) !== 0x0003) return info; // RES_XML_TYPE

    let offset = readUint16LE(view, 2);
    const strings = [];
    while (offset + 8 <= axmlBytes.byteLength) {
      const chunkType = readUint16LE(view, offset);
      const headerSize = readUint16LE(view, offset + 2);
      const chunkSize = readUint32LE(view, offset + 4);
      if (chunkSize < 8 || offset + chunkSize > axmlBytes.byteLength) break;

      if (chunkType === 0x0001) {
        // RES_STRING_POOL_TYPE
        const stringCount = readUint32LE(view, offset + 8);
        const flags = readUint32LE(view, offset + 16);
        const stringsStart = readUint32LE(view, offset + 20);
        const isUtf8 = (flags & 0x0100) !== 0;
        const poolBase = offset + stringsStart;
        for (let i = 0; i < stringCount && offset + headerSize + i * 4 + 4 <= axmlBytes.byteLength; i++) {
          const rel = readUint32LE(view, offset + headerSize + i * 4);
          let p = poolBase + rel;
          if (p >= axmlBytes.byteLength) {
            strings.push('');
            continue;
          }
          if (isUtf8) {
            // Skip char length (1 or 2 bytes)
            let charLen = axmlBytes[p++];
            if (charLen & 0x80) p++;
            // Byte length (1 or 2 bytes)
            let byteLen = axmlBytes[p++];
            if (byteLen & 0x80) {
              byteLen = ((byteLen & 0x7f) << 8) | axmlBytes[p++];
            }
            strings.push(textDecoder.decode(axmlBytes.subarray(p, Math.min(p + byteLen, axmlBytes.byteLength))));
          } else {
            let charLen = readUint16LE(view, p);
            p += 2;
            if (charLen & 0x8000) {
              charLen = ((charLen & 0x7fff) << 16) | readUint16LE(view, p);
              p += 2;
            }
            const byteLen = charLen * 2;
            strings.push(utf16Decoder.decode(axmlBytes.subarray(p, Math.min(p + byteLen, axmlBytes.byteLength))));
          }
        }
      } else if (chunkType === 0x0102) {
        // RES_XML_START_ELEMENT_TYPE
        const nameIdx = readUint32LE(view, offset + 20);
        if (strings[nameIdx] === 'manifest') {
          const attrStart = readUint16LE(view, offset + 24);
          const attrSize = readUint16LE(view, offset + 26);
          const attrCount = readUint16LE(view, offset + 28);
          const attrsBase = offset + 16 + attrStart;
          for (let i = 0; i < attrCount; i++) {
            const a = attrsBase + i * attrSize;
            if (a + 20 > axmlBytes.byteLength) break;
            const attrName = strings[readUint32LE(view, a + 4)];
            const rawValIdx = readUint32LE(view, a + 8);
            const dataType = axmlBytes[a + 15];
            const dataVal = readUint32LE(view, a + 16);
            if (attrName === 'package') {
              info.packageName = rawValIdx !== 0xffffffff ? strings[rawValIdx] || null : strings[dataVal] || null;
            } else if (attrName === 'versionName') {
              info.versionName = rawValIdx !== 0xffffffff ? strings[rawValIdx] || null : dataType === 0x03 ? strings[dataVal] || null : null;
            } else if (attrName === 'versionCode' && dataType === 0x10) {
              info.versionCode = dataVal;
            }
          }
          break;
        }
      }
      offset += chunkSize;
    }
  } catch {
    return info;
  }
  return info;
}

/**
 * Verifies an extracted byte buffer is a genuine Android APK and extracts
 * verified ABI, checksum, and manifest metadata.
 */
export async function verifyApkBytes(apkBytes) {
  if (!hasZipHeader(apkBytes)) {
    throw new Error('File is not a valid APK/ZIP binary (missing PK header).');
  }
  if (isLikelyHtml(apkBytes)) {
    throw new Error('Downloaded file is HTML/XML text, not an Android APK.');
  }

  const entries = parseZipDirectory(apkBytes);
  const manifestEntry = entries.find((e) => e.name === 'AndroidManifest.xml');
  if (!manifestEntry) {
    throw new Error('Archive is missing AndroidManifest.xml — not a valid APK.');
  }

  const hasDex = entries.some((e) => /^classes\d*\.dex$/.test(e.name) && e.uncompressedSize > 0);
  if (!hasDex) {
    throw new Error('Archive is missing classes.dex — not a valid APK.');
  }

  const hasSigningBlockOrMetaInf = entries.some((e) => e.name.startsWith('META-INF/'));
  const abiSet = new Set();
  for (const entry of entries) {
    const match = entry.name.match(/^lib\/(arm64-v8a|armeabi-v7a|x86_64|x86)\/.+\.so$/);
    if (match) {
      abiSet.add(match[1]);
    }
  }
  const abiOrder = ['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86'];
  const architectures = abiOrder
    .filter((abi) => abiSet.has(abi))
    .map((abi) => ({ abi, label: ABI_LABELS[abi] || abi }));

  let manifestInfo = { packageName: null, versionName: null, versionCode: null };
  try {
    const manifestBytes = await extractZipEntry(apkBytes, manifestEntry, 4 * 1024 * 1024);
    manifestInfo = parseBinaryManifestInfo(manifestBytes);
  } catch {
    // Non-fatal; manifest existence was already verified.
  }

  const sha256 = await sha256Hex(apkBytes);
  return {
    valid: true,
    sizeBytes: apkBytes.byteLength,
    sha256,
    packageName: manifestInfo.packageName,
    versionName: manifestInfo.versionName,
    versionCode: manifestInfo.versionCode,
    architectures,
    checks: {
      zipHeader: true,
      androidManifest: true,
      classesDex: true,
      metaInfPresent: hasSigningBlockOrMetaInf,
      signedHint: hasSigningBlockOrMetaInf ? 'v1/META-INF present' : 'v2/v3 or unsigned',
    },
  };
}

/**
 * Extracts the best `.apk` file from a GitHub Actions artifact ZIP archive.
 * Optionally reads `output-metadata.json` for version info if present.
 */
export async function extractApkFromArtifactZip(zipBytes) {
  if (zipBytes.byteLength > MAX_ARTIFACT_ZIP_BYTES) {
    throw new Error('Artifact ZIP exceeds maximum supported size.');
  }
  const entries = parseZipDirectory(zipBytes);
  const apkEntries = entries.filter(
    (e) => !e.isDirectory && !e.isSymlink && e.name.toLowerCase().endsWith('.apk')
  );
  if (apkEntries.length === 0) {
    throw new Error('No .apk file found inside the GitHub Actions artifact ZIP.');
  }

  // Prefer release APK if present, otherwise debug APK, otherwise first APK.
  apkEntries.sort((a, b) => {
    const score = (n) => {
      const lower = n.toLowerCase();
      if (lower.includes('release') && !lower.includes('unsigned')) return 0;
      if (lower.includes('debug')) return 1;
      if (lower.includes('release')) return 2;
      return 3;
    };
    return score(a.name) - score(b.name);
  });

  const chosen = apkEntries[0];
  const fileName = chosen.name.split('/').pop() || 'black-vpn.apk';
  const apkBytes = await extractZipEntry(zipBytes, chosen, MAX_APK_BYTES);
  const verification = await verifyApkBytes(apkBytes);

  // Check optional AGP output-metadata.json for version fallback.
  const metadataEntry = entries.find((e) => e.name.endsWith('output-metadata.json'));
  if (metadataEntry && (!verification.versionName || !verification.packageName)) {
    try {
      const metaBytes = await extractZipEntry(zipBytes, metadataEntry, 256 * 1024);
      const parsed = JSON.parse(textDecoder.decode(metaBytes));
      if (!verification.packageName && typeof parsed.applicationId === 'string') {
        verification.packageName = parsed.applicationId;
      }
      const element = Array.isArray(parsed.elements) ? parsed.elements[0] : null;
      if (element) {
        if (!verification.versionName && typeof element.versionName === 'string') {
          verification.versionName = element.versionName;
        }
        if (verification.versionCode == null && typeof element.versionCode === 'number') {
          verification.versionCode = element.versionCode;
        }
      }
    } catch {
      // Optional metadata; ignore parse errors.
    }
  }

  return { fileName, apkBytes, verification };
}

export function sanitizeDownloadFilename(rawName, versionName) {
  const safeBase = String(rawName || 'black-vpn.apk')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const withExt = safeBase.toLowerCase().endsWith('.apk') ? safeBase : `${safeBase}.apk`;
  if (versionName && !withExt.includes(versionName)) {
    const safeVer = String(versionName).replace(/[^a-zA-Z0-9._-]/g, '');
    return `BLACK-VPN-${safeVer}-${withExt}`;
  }
  return withExt;
}
