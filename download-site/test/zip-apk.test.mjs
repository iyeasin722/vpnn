import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import test from 'node:test';
import {
  extractApkFromArtifactZip,
  parseZipDirectory,
  sanitizeDownloadFilename,
  verifyApkBytes,
} from '../src/zip-apk.js';

/** Minimal ZIP builder supporting STORE (0) and DEFLATE (8) for unit tests. */
function buildZip(entries) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;

  for (const { name, data, method = 0 } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const payload = method === 8 ? deflateRawSync(raw) : raw;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, nameBuf, payload);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt32LE(payload.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt32LE(offset, 42);

    cdParts.push(cd, nameBuf);
    offset += local.length + nameBuf.length + payload.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return new Uint8Array(Buffer.concat([...localParts, cdBuf, eocd]));
}

function makeFakeValidApk({ withArm64 = true, withArmv7 = true } = {}) {
  const entries = [
    { name: 'AndroidManifest.xml', data: Buffer.from('binary-manifest-placeholder'), method: 8 },
    { name: 'classes.dex', data: Buffer.from('dex\n035\0fake-bytecode'), method: 0 },
    { name: 'META-INF/MANIFEST.MF', data: Buffer.from('Manifest-Version: 1.0\n'), method: 0 },
  ];
  if (withArm64) entries.push({ name: 'lib/arm64-v8a/libtahmidx_vpn_engine.so', data: Buffer.from('elf64'), method: 8 });
  if (withArmv7) entries.push({ name: 'lib/armeabi-v7a/libtahmidx_vpn_engine.so', data: Buffer.from('elf32'), method: 8 });
  return buildZip(entries);
}

test('extracts and verifies a real deflated APK from a GitHub artifact ZIP', async () => {
  const apk = makeFakeValidApk({ withArm64: true, withArmv7: true });
  const metadata = JSON.stringify({
    applicationId: 'com.tahmidx.vpn.community',
    elements: [{ versionName: '0.9.0', versionCode: 11 }],
  });
  const artifactZip = buildZip([
    { name: 'app-debug.apk', data: Buffer.from(apk), method: 8 },
    { name: 'output-metadata.json', data: Buffer.from(metadata), method: 0 },
  ]);

  const result = await extractApkFromArtifactZip(artifactZip);
  assert.equal(result.fileName, 'app-debug.apk');
  assert.equal(result.verification.valid, true);
  assert.equal(result.verification.sizeBytes, apk.byteLength);
  assert.equal(result.verification.packageName, 'com.tahmidx.vpn.community');
  assert.equal(result.verification.versionName, '0.9.0');
  assert.equal(result.verification.versionCode, 11);
  assert.match(result.verification.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(result.verification.architectures, [
    { abi: 'arm64-v8a', label: 'ARM64' },
    { abi: 'armeabi-v7a', label: 'ARMv7' },
  ]);
});

test('rejects HTML page disguised as APK', async () => {
  const html = new Uint8Array(Buffer.from('<!DOCTYPE html><html><body>Login</body></html>'));
  await assert.rejects(() => verifyApkBytes(html), /valid APK|HTML/i);
});

test('rejects ZIP missing AndroidManifest.xml or classes.dex', async () => {
  const noManifest = buildZip([{ name: 'classes.dex', data: Buffer.from('dex') }]);
  await assert.rejects(() => verifyApkBytes(noManifest), /AndroidManifest\.xml/);

  const noDex = buildZip([{ name: 'AndroidManifest.xml', data: Buffer.from('m') }]);
  await assert.rejects(() => verifyApkBytes(noDex), /classes\.dex/);
});

test('rejects path traversal entries in ZIP archives', () => {
  const badZip = buildZip([{ name: '../evil.apk', data: Buffer.from('x') }]);
  assert.throws(() => parseZipDirectory(badZip), /Unsafe ZIP entry path/);
});

test('only reports ABIs actually present inside the APK', async () => {
  const arm64Only = makeFakeValidApk({ withArm64: true, withArmv7: false });
  const v = await verifyApkBytes(arm64Only);
  assert.deepEqual(v.architectures, [{ abi: 'arm64-v8a', label: 'ARM64' }]);
});

test('sanitizes download filename safely', () => {
  assert.equal(sanitizeDownloadFilename('app debug.apk', '0.9.0'), 'BLACK-VPN-0.9.0-app-debug.apk');
  assert.equal(sanitizeDownloadFilename('black-vpn-0.9.0.apk', '0.9.0'), 'black-vpn-0.9.0.apk');
});
