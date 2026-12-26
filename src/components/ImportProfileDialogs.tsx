import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, FileText, QrCode, Upload, X } from 'lucide-react';
import {
  RewireDivider,
  RewireGlassDialog,
  RewireOutlinedButton,
  RewirePrimaryButton,
  RewireSettingRow,
} from './ui/RewireUi';

export const ImportProfileDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onPickFile: () => void;
  onPasteText: () => void;
  onScanQr: () => void;
}> = ({ open, onClose, onPickFile, onPasteText, onScanQr }) => (
  <RewireGlassDialog
    open={open}
    onClose={onClose}
    title="Add VPN profile"
    confirmButton={
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
      >
        Cancel
      </button>
    }
  >
    <p className="text-[13px] text-[var(--fg-secondary)] mb-3">
      Choose how to import your OpenVPN (.ovpn) gateway profile:
    </p>
    <RewireDivider />
    <RewireSettingRow
      icon={<Upload size={19} />}
      title="Choose .ovpn file"
      subtitle="Import from device storage or Downloads"
      onClick={() => {
        onClose();
        onPickFile();
      }}
    />
    <RewireDivider />
    <RewireSettingRow
      icon={<FileText size={19} />}
      title="Paste config text"
      subtitle="Paste raw OpenVPN client configuration"
      onClick={() => {
        onClose();
        onPasteText();
      }}
    />
    <RewireDivider />
    <RewireSettingRow
      icon={<QrCode size={19} />}
      title="Scan QR code"
      subtitle="Read a profile QR code with your camera"
      onClick={() => {
        onClose();
        onScanQr();
      }}
    />
  </RewireGlassDialog>
);

export const PasteProfileDialog: React.FC<{
  open: boolean;
  initialName?: string;
  initialContent?: string;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmit: (name: string, content: string) => void;
}> = ({ open, initialName = '', initialContent = '', errorMessage, onClose, onSubmit }) => {
  const [name, setName] = useState(initialName);
  const [content, setContent] = useState(initialContent);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setContent(initialContent);
    }
  }, [open, initialName, initialContent]);

  return (
    <RewireGlassDialog
      open={open}
      onClose={onClose}
      title={initialContent ? 'Confirm scanned profile' : 'Paste .ovpn profile'}
      dismissButton={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-[13.5px] font-semibold text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          Cancel
        </button>
      }
      confirmButton={
        <RewirePrimaryButton
          disabled={!content.trim()}
          onClick={() => onSubmit(name.trim().slice(0, 120) || 'Imported profile', content)}
        >
          Import
        </RewirePrimaryButton>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-medium text-[var(--fg-secondary)]">
            Profile name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 120))}
            placeholder="e.g. Singapore Edge"
            className="h-[44px] px-3.5 rounded-[12px] bg-transparent border border-[var(--outline-variant)] text-[14px] text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:outline-none focus:border-[var(--accent-content)]"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[12px] font-medium text-[var(--fg-secondary)]">
            OpenVPN configuration
          </label>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={'client\nremote host.example.com 1194\nremote-cert-tls server'}
            rows={7}
            className="p-3 rounded-[12px] bg-transparent border border-[var(--outline-variant)] text-[12px] font-mono-data text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:outline-none focus:border-[var(--accent-content)] resize-y"
          />
        </div>
        {errorMessage ? (
          <p className="text-[12.5px] text-[var(--error)]">{errorMessage}</p>
        ) : (
          <p className="text-[11.5px] text-[var(--fg-secondary)]">
            Stored locally on this device only. Certificate-based inline profiles are validated before saving.
          </p>
        )}
      </div>
    </RewireGlassDialog>
  );
};

export const QrScannerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onDecoded: (text: string) => void;
}> = ({ open, onClose, onDecoded }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    const startCamera = async () => {
      setError(null);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError('Camera access is not available in this browser. Upload a QR code image instead.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setScanning(true);
          const scan = () => {
            if (cancelled) return;
            const video = videoRef.current;
            const canvas = canvasRef.current;
            if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height);
                if (code?.data) {
                  stream?.getTracks().forEach((t) => t.stop());
                  onDecoded(code.data);
                  return;
                }
              }
            }
            rafId = requestAnimationFrame(scan);
          };
          rafId = requestAnimationFrame(scan);
        }
      } catch {
        setError('Camera permission was denied or unavailable. You can upload a QR code image below.');
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      setScanning(false);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onDecoded]);

  const handleImageUpload = (file: File) => {
    setError(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code?.data) {
          onDecoded(code.data);
        } else {
          setError('No QR code found in the selected image.');
        }
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setError('Could not read the selected image.');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-canvas)] flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--outline-variant)]/55">
        <div className="flex items-center gap-2.5">
          <Camera size={20} className="text-[var(--accent-content)]" />
          <h2 className="text-[17px] font-semibold">Scan profile QR code</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--bg-surface-variant)]"
        >
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-5">
        <div className="relative w-full max-w-[340px] aspect-square rounded-[24px] overflow-hidden bg-black border border-[var(--outline-variant)]">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          {scanning && (
            <div className="absolute inset-8 border-2 border-[var(--accent-fill)]/75 rounded-[16px] pointer-events-none" />
          )}
          {!scanning && !error && (
            <div className="absolute inset-0 flex items-center justify-center text-white/75 text-[13px]">
              Starting camera…
            </div>
          )}
        </div>

        {error && <p className="text-[13px] text-[var(--error)] text-center max-w-[320px]">{error}</p>}

        <p className="text-[12.5px] text-[var(--fg-secondary)] text-center max-w-[320px]">
          Point your camera at a QR code containing an OpenVPN (.ovpn) profile, or upload an image file.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImageUpload(f);
            e.target.value = '';
          }}
        />
        <RewireOutlinedButton onClick={() => fileInputRef.current?.click()}>
          <Upload size={16} />
          Upload QR image
        </RewireOutlinedButton>
      </div>
    </div>
  );
};
