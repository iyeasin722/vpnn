import { NetworkPath, SpeedTestResult, SpeedTestStage } from '../types/models';

export const SPEED_TEST_ENDPOINT = 'speed.cloudflare.com';

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeMbps(bytes: number, elapsedMs: number): number {
  if (bytes <= 0 || elapsedMs <= 0) return 0;
  return Math.max(0, (bytes * 8) / (elapsedMs / 1000) / 1_000_000);
}

export function averageSamples(samples: number[]): number {
  if (samples.length === 0) return 0;
  return samples.reduce((a, b) => a + b, 0) / samples.length;
}

export function jitterSamples(samples: number[]): number {
  if (samples.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < samples.length; i += 1) {
    total += Math.abs(samples[i] - samples[i - 1]);
  }
  return total / (samples.length - 1);
}

export interface SpeedTestCallbacks {
  signal: AbortSignal;
  vpnConnected: boolean;
  vpnServerId: string | null;
  vpnServerLocation: string | null;
  onStage: (stage: SpeedTestStage) => void;
  onLiveMbps: (mbps: number, progress: number) => void;
  onPath: (path: NetworkPath) => void;
}

/**
 * Runs a browser HTTPS speed test against Cloudflare's public speed endpoints.
 * Mirrors com.tahmidx.vpn.data.speedtest.SpeedTestEngine.
 */
export async function runBrowserSpeedTest(
  cb: SpeedTestCallbacks,
): Promise<SpeedTestResult | null> {
  const { signal } = cb;

  cb.onStage(SpeedTestStage.PATH);
  let exitIp: string | null = null;
  try {
    const traceRes = await fetch('https://speed.cloudflare.com/cdn-cgi/trace', {
      cache: 'no-store',
      signal,
    });
    if (traceRes.ok) {
      const txt = await traceRes.text();
      const ipMatch = txt.match(/^ip=(.+)$/m);
      if (ipMatch) exitIp = ipMatch[1].trim();
    }
  } catch {
    if (signal.aborted) return null;
  }

  const networkPath = cb.vpnConnected ? NetworkPath.UNVERIFIED : NetworkPath.DIRECT;
  cb.onPath(networkPath);

  // Latency phase (5 samples)
  cb.onStage(SpeedTestStage.LATENCY);
  const latencySamples: number[] = [];
  for (let i = 0; i < 5; i += 1) {
    if (signal.aborted) return null;
    try {
      const started = performance.now();
      await fetch(`https://speed.cloudflare.com/__down?bytes=0&t=${Date.now()}-${i}`, {
        cache: 'no-store',
        signal,
      });
      latencySamples.push(Math.max(1, Math.round(performance.now() - started)));
    } catch {
      if (signal.aborted) return null;
    }
  }
  if (latencySamples.length === 0) {
    throw new Error('Speed test failed. Check your network connection or firewall settings.');
  }

  const latencyMs = round1(averageSamples(latencySamples));
  const jitterMs = round1(jitterSamples(latencySamples));

  // Download phase (up to 10 MB, chunked for live readout)
  cb.onStage(SpeedTestStage.DOWNLOAD);
  const dlTarget = 10_000_000;
  let dlBytes = 0;
  const dlStarted = performance.now();
  try {
    const res = await fetch(`https://speed.cloudflare.com/__down?bytes=${dlTarget}&t=${Date.now()}`, {
      cache: 'no-store',
      signal,
    });
    if (!res.ok) throw new Error('Download endpoint returned an error.');
    if (res.body) {
      const reader = res.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (signal.aborted) {
          await reader.cancel();
          return null;
        }
        dlBytes += value.byteLength;
        const elapsed = performance.now() - dlStarted;
        cb.onLiveMbps(
          round1(computeMbps(dlBytes, elapsed)),
          Math.min(1, dlBytes / dlTarget),
        );
        if (elapsed > 12_000) {
          await reader.cancel();
          break;
        }
      }
    } else {
      const blob = await res.blob();
      dlBytes = blob.size;
    }
  } catch (err) {
    if (signal.aborted) return null;
    throw new Error('Download speed test failed.');
  }
  const dlElapsed = Math.max(1, performance.now() - dlStarted);
  const downloadMbps = round1(computeMbps(dlBytes, dlElapsed));
  if (dlBytes < 64 * 1024) {
    throw new Error('Insufficient data received during speed test.');
  }

  // Upload phase (up to 4 MB)
  cb.onStage(SpeedTestStage.UPLOAD);
  const ulTarget = 2_000_000;
  const payload = new Uint8Array(ulTarget);
  const ulStarted = performance.now();
  try {
    cb.onLiveMbps(0, 0.25);
    const res = await fetch(`https://speed.cloudflare.com/__up?t=${Date.now()}`, {
      method: 'POST',
      body: payload,
      cache: 'no-store',
      signal,
    });
    if (!res.ok) throw new Error('Upload endpoint returned an error.');
    cb.onLiveMbps(round1(computeMbps(ulTarget, performance.now() - ulStarted)), 1);
  } catch {
    if (signal.aborted) return null;
    throw new Error('Upload speed test failed.');
  }
  const ulElapsed = Math.max(1, performance.now() - ulStarted);
  const uploadMbps = round1(computeMbps(ulTarget, ulElapsed));

  cb.onStage(SpeedTestStage.DONE);

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    timestampEpochMs: Date.now(),
    downloadMbps,
    uploadMbps,
    latencyMs,
    jitterMs,
    endpoint: SPEED_TEST_ENDPOINT,
    vpnConnected: cb.vpnConnected,
    vpnServerId: cb.vpnServerId,
    vpnServerLocation: cb.vpnServerLocation,
    networkPath,
    exitIp,
  };
}
