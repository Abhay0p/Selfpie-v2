import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertTriangle } from 'lucide-react';

export default function QrScanner({
  active = true,
  qrbox = { width: 240, height: 240 },
  fps = 10,
  onScan,
  className = 'w-full aspect-square',
}) {
  const rawId = useId();
  const containerId = `qr-scanner-${rawId.replace(/:/g, '')}`;
  const onScanRef = useRef(onScan);
  const [cameraError, setCameraError] = useState('');
  const qrWidth = qrbox?.width ?? 240;
  const qrHeight = qrbox?.height ?? 240;

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!active) return undefined;

    let cancelled = false;
    let started = false;
    const scanner = new Html5Qrcode(containerId, false);

    const startPromise = scanner
      .start(
        { facingMode: 'environment' },
        { fps, qrbox: { width: qrWidth, height: qrHeight } },
        (decodedText) => {
          if (!cancelled) {
            onScanRef.current?.(decodedText);
          }
        },
        () => {}
      )
      .then(() => {
        started = true;
        if (!cancelled) {
          setCameraError('');
        } else {
          return scanner
            .stop()
            .then(() => scanner.clear())
            .catch(() => {});
        }
        return undefined;
      })
      .catch((err) => {
        if (!cancelled) {
          const msg =
            typeof err === 'string' ? err : err?.message || 'Camera permission denied or unavailable.';
          setCameraError(msg);
        }
      });

    return () => {
      cancelled = true;
      startPromise.finally(() => {
        if (started && scanner.isScanning) {
          scanner
            .stop()
            .then(() => scanner.clear())
            .catch(() => {});
        } else {
          try {
            scanner.clear();
          } catch {
            // Ignore cleanup before render
          }
        }
      });
    };
  }, [active, containerId, fps, qrWidth, qrHeight]);

  if (cameraError) {
    return (
      <div className="p-6 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-center">
        <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto mb-2" />
        <p className="text-sm font-bold text-rose-300 mb-1">Camera Unavailable</p>
        <p className="text-xs text-rose-400/80">{cameraError}</p>
      </div>
    );
  }

  return (
    <div
      id={containerId}
      className={`${className} overflow-hidden rounded-2xl bg-slate-950 [&>div]:border-none [&>div>video]:w-full [&>div>video]:h-full [&>div>video]:object-cover`}
    />
  );
}
