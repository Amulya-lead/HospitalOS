import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, ScanLine, Camera, RefreshCw, AlertCircle, CheckCircle2, ArrowRight, Upload, Sparkles, Aperture } from 'lucide-react';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { NotFoundException, DecodeHintType, BarcodeFormat } from '@zxing/library';
import { useHospitalOS } from '../../context/HospitalOSContext';

interface ScanResult {
  type: 'lab' | 'patient' | 'pharmacy' | 'unknown';
  code: string;
  label: string;
  details: Record<string, string>;
  targetModule?: 'lims' | 'patients' | 'pharmacy';
}

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({ open, onClose }) => {
  const { labTests, patients, pharmacyItems, setActiveModule } = useHospitalOS();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  const [flash, setFlash] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [capturedSnapshot, setCapturedSnapshot] = useState<string | null>(null);

  const scannerHints = useMemo(() => {
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.QR_CODE,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.DATA_MATRIX
    ]);
    return hints;
  }, []);

  const resolveCode = useCallback((code: string): ScanResult => {
    const raw = code.trim();
    const c = raw.toUpperCase();

    // Lab test match
    const lab = labTests?.find(t =>
      t.barcode?.toUpperCase() === c ||
      t.id?.toUpperCase() === c ||
      c.includes(t.id?.toUpperCase() || '__NOMATCH__') ||
      c.includes(t.barcode?.toUpperCase() || '__NOMATCH__')
    );
    if (lab) {
      return {
        type: 'lab',
        code: raw,
        label: `🔬 Lab Test Specimen — ${lab.testName}`,
        targetModule: 'lims',
        details: {
          'Test ID': lab.id,
          'Patient': lab.patientName || '—',
          'Status': lab.status || '—',
          'Ordered By': lab.orderedByDoctor || '—',
          'Sample Type': lab.sampleType || '—',
          'Barcode': lab.barcode || raw,
        }
      };
    }

    // Patient match (by ID, ABHA or phone)
    const patient = patients?.find(p =>
      p.id?.toUpperCase() === c ||
      p.abhaId?.toUpperCase() === c ||
      p.phone?.replace(/\s/g, '') === raw.replace(/\s/g, '')
    );
    if (patient) {
      return {
        type: 'patient',
        code: raw,
        label: `🏥 Patient Profile — ${patient.name}`,
        targetModule: 'patients',
        details: {
          'Patient ID': patient.id,
          'Name': patient.name || '—',
          'Age / Gender': `${patient.age || '—'} / ${patient.gender || '—'}`,
          'Blood Group': patient.bloodGroup || '—',
          'Phone': patient.phone || '—',
          'Ward / Bed': patient.ward || patient.assignedBed || '—',
        }
      };
    }

    // Pharmacy item match (by ID or batch)
    const drug = pharmacyItems?.find(p =>
      p.id?.toUpperCase() === c ||
      p.batchNo?.toUpperCase() === c ||
      p.name?.toUpperCase() === c
    );
    if (drug) {
      return {
        type: 'pharmacy',
        code: raw,
        label: `💊 Medication — ${drug.name}`,
        targetModule: 'pharmacy',
        details: {
          'Item ID': drug.id,
          'Name': drug.name || '—',
          'Category': drug.category || '—',
          'Stock': `${drug.stockQty ?? '—'} units`,
          'Batch': drug.batchNo || '—',
          'Expiry': drug.expiryDate || '—',
        }
      };
    }

    return {
      type: 'unknown',
      code: raw,
      label: `📦 Barcode Detected`,
      details: { 'Scanned Value': raw }
    };
  }, [labTests, patients, pharmacyItems]);

  const stopCamera = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {}
      controlsRef.current = null;
    }
    setScanning(false);
  }, []);

  // Multi-pass deep decode engine for any canvas (Full, Crop, Binarize, Invert)
  const decodeCanvasWithMultiPass = useCallback(async (sourceCanvas: HTMLCanvasElement): Promise<string | null> => {
    const reader = new BrowserMultiFormatReader(scannerHints);

    // Pass 1: Hardware BarcodeDetector on full canvas
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({
          formats: ['code_128', 'code_39', 'qr_code', 'ean_13', 'ean_8', 'upc_a', 'data_matrix']
        });
        const barcodes = await detector.detect(sourceCanvas);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          return barcodes[0].rawValue;
        }
      } catch {}
    }

    // Pass 2: ZXing decode on full canvas
    try {
      const res = await reader.decodeFromCanvas(sourceCanvas);
      if (res) return res.getText();
    } catch {}

    // Pass 3: Center-Crop & 2x Zoom (focuses on the reticle area where barcode is centered)
    const zoomCanvas = document.createElement('canvas');
    const cw = sourceCanvas.width;
    const ch = sourceCanvas.height;
    const cropW = Math.round(cw * 0.65);
    const cropH = Math.round(ch * 0.55);
    const cropX = Math.round((cw - cropW) / 2);
    const cropY = Math.round((ch - cropH) / 2);

    zoomCanvas.width = cropW * 2;
    zoomCanvas.height = cropH * 2;
    const zctx = zoomCanvas.getContext('2d', { willReadFrequently: true });
    if (zctx) {
      zctx.imageSmoothingEnabled = false;
      zctx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, zoomCanvas.width, zoomCanvas.height);

      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const detector = new (window as any).BarcodeDetector({
            formats: ['code_128', 'code_39', 'qr_code', 'ean_13', 'ean_8', 'upc_a', 'data_matrix']
          });
          const barcodes = await detector.detect(zoomCanvas);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            return barcodes[0].rawValue;
          }
        } catch {}
      }

      try {
        const res = await reader.decodeFromCanvas(zoomCanvas);
        if (res) return res.getText();
      } catch {}

      // Pass 4: High-Contrast Binarization (eliminates smartphone screen glare & backlighting)
      try {
        const imgData = zctx.getImageData(0, 0, zoomCanvas.width, zoomCanvas.height);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const val = gray > 135 ? 255 : 0;
          data[i] = val;
          data[i + 1] = val;
          data[i + 2] = val;
        }
        zctx.putImageData(imgData, 0, 0);

        try {
          const res = await reader.decodeFromCanvas(zoomCanvas);
          if (res) return res.getText();
        } catch {}
      } catch {}

      // Pass 5: Inverted High-Contrast (for dark screens / dark mode barcodes)
      try {
        const imgData = zctx.getImageData(0, 0, zoomCanvas.width, zoomCanvas.height);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
          const val = data[i] > 128 ? 0 : 255;
          data[i] = val;
          data[i + 1] = val;
          data[i + 2] = val;
        }
        zctx.putImageData(imgData, 0, 0);

        try {
          const res = await reader.decodeFromCanvas(zoomCanvas);
          if (res) return res.getText();
        } catch {}
      } catch {}
    }

    return null;
  }, [scannerHints]);

  const startScanner = useCallback(async (deviceId?: string) => {
    setError(null);
    setResult(null);
    setCapturedSnapshot(null);
    setScanning(false);
    stopCamera();

    try {
      const reader = new BrowserMultiFormatReader(scannerHints);

      // List video devices
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      setCameras(devices);

      const target = deviceId ||
        devices.find(d => /back|rear|environment/i.test(d.label))?.deviceId ||
        devices[0]?.deviceId;

      if (!target && devices.length === 0) {
        setError('No camera detected. You can upload a photo of the barcode or type it below.');
        return;
      }

      const activeDeviceId = target || undefined;
      setSelectedCamera(activeDeviceId || '');
      setScanning(true);

      // Ensure video element is mounted
      let videoEl = videoRef.current;
      if (!videoEl) {
        await new Promise(r => setTimeout(r, 120));
        videoEl = videoRef.current;
      }

      if (videoEl) {
        const controls = await reader.decodeFromVideoDevice(
          activeDeviceId,
          videoEl,
          (res, err) => {
            if (res) {
              const scanned = res.getText();
              setFlash(true);
              setTimeout(() => setFlash(false), 400);
              setResult(resolveCode(scanned));
              stopCamera();
            } else if (err && !(err instanceof NotFoundException)) {
              // Ignore per-frame
            }
          }
        );
        controlsRef.current = controls;

        // Concurrent Native BarcodeDetector Loop
        if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
          try {
            const nativeDetector = new (window as any).BarcodeDetector({
              formats: ['code_128', 'code_39', 'qr_code', 'ean_13', 'ean_8', 'upc_a', 'data_matrix']
            });

            const nativeScanLoop = async () => {
              if (!videoEl || videoEl.readyState < 2) {
                animationFrameRef.current = requestAnimationFrame(nativeScanLoop);
                return;
              }
              try {
                const barcodes = await nativeDetector.detect(videoEl);
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                  const val = barcodes[0].rawValue;
                  setFlash(true);
                  setTimeout(() => setFlash(false), 400);
                  setResult(resolveCode(val));
                  stopCamera();
                  return;
                }
              } catch {}
              animationFrameRef.current = requestAnimationFrame(nativeScanLoop);
            };
            animationFrameRef.current = requestAnimationFrame(nativeScanLoop);
          } catch {}
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('Permission') || msg.includes('NotAllowed')) {
        setError('Camera permission denied. Click "Upload Photo" below to scan a photo file instead.');
      } else {
        setError(`Camera status: ${msg}`);
      }
      setScanning(false);
    }
  }, [resolveCode, stopCamera, scannerHints]);

  // SNAP & SCAN STILL PHOTO BUTTON HANDLER
  const handleSnapAndScan = async () => {
    if (!videoRef.current || videoRef.current.readyState < 2) return;

    setIsProcessingPhoto(true);
    setError(null);

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      // Draw high-res still frame
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const snapDataUrl = canvas.toDataURL('image/jpeg', 0.95);
      setCapturedSnapshot(snapDataUrl);
      stopCamera();

      // Run 5-pass multi-contrast deep decode
      const decodedText = await decodeCanvasWithMultiPass(canvas);

      if (decodedText) {
        setFlash(true);
        setTimeout(() => setFlash(false), 400);
        setResult(resolveCode(decodedText));
      } else {
        setError('Barcode was not clear in this snapshot. Please hold your phone slightly further back (~8 inches), reduce screen brightness, and tap "Snap Photo" again.');
      }
    } catch {
      setError('Snapshot scan encountered an error. Try clicking "Live Camera" or use Upload Photo.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPhoto(true);
    setError(null);

    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image failed to load'));
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      setCapturedSnapshot(objectUrl);
      stopCamera();

      const decodedText = await decodeCanvasWithMultiPass(canvas);
      URL.revokeObjectURL(objectUrl);

      if (decodedText) {
        setFlash(true);
        setTimeout(() => setFlash(false), 400);
        setResult(resolveCode(decodedText));
      } else {
        setError('Could not identify barcode in this photo. Please ensure barcode or QR code is in focus, or enter code below.');
      }
    } catch {
      setError('Error reading photo. Try aiming with live camera or enter code manually.');
    } finally {
      setIsProcessingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (open) {
      setResult(null);
      setError(null);
      setManualCode('');
      setCapturedSnapshot(null);
      startScanner();
    } else {
      stopCamera();
    }
    return () => { stopCamera(); };
  }, [open, startScanner, stopCamera]);

  if (!open) return null;

  const handleManualLookup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!manualCode.trim()) return;
    stopCamera();
    setResult(resolveCode(manualCode));
  };

  const handleNavigate = (mod?: 'lims' | 'patients' | 'pharmacy') => {
    if (mod) {
      setActiveModule(mod);
    }
    stopCamera();
    onClose();
  };

  const typeColor = {
    lab: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    patient: 'bg-blue-50 border-blue-300 text-blue-950',
    pharmacy: 'bg-purple-50 border-purple-300 text-purple-950',
    unknown: 'bg-amber-50 border-amber-300 text-amber-950',
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.82)' }}
      onClick={e => { if (e.target === e.currentTarget) { stopCamera(); onClose(); } }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8DC] bg-gradient-to-r from-[#1D3B23] to-[#2D5436]">
          <div className="flex items-center gap-2.5 text-white">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <ScanLine className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <p className="font-black text-sm leading-tight text-white flex items-center gap-1.5">
                <span>Universal Barcode &amp; QR Scanner</span>
                <span className="px-1.5 py-0.2 rounded-md bg-emerald-400/25 text-emerald-200 text-[9px] font-bold uppercase tracking-wider">Snap &amp; Scan</span>
              </p>
              <p className="text-[10px] text-emerald-200 font-medium">Point at phone screen or paper, then click Snap Photo</p>
            </div>
          </div>
          <button
            onClick={() => { stopCamera(); onClose(); }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewfinder OR Frozen Snapshot */}
        <div className="relative bg-black h-60 sm:h-68 overflow-hidden flex-shrink-0">
          {capturedSnapshot ? (
            <img
              src={capturedSnapshot}
              alt="Captured Snapshot"
              className="w-full h-full object-cover"
            />
          ) : (
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              autoPlay
              playsInline
              muted
            />
          )}

          {/* Scanner Aim Reticle */}
          {scanning && !result && !capturedSnapshot && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className={`relative w-64 h-36 rounded-2xl transition-all duration-300 ${flash ? 'border-4 border-emerald-400 bg-white/20' : 'border-2 border-emerald-400/80'}`}>
                {/* Corner accents */}
                {[
                  'top-0 left-0 border-t-4 border-l-4 rounded-tl-xl',
                  'top-0 right-0 border-t-4 border-r-4 rounded-tr-xl',
                  'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-xl',
                  'bottom-0 right-0 border-b-4 border-r-4 rounded-br-xl',
                ].map((cls, i) => (
                  <span key={i} className={`absolute w-6 h-6 border-emerald-400 ${cls}`} />
                ))}
                {/* Laser line */}
                <div className="absolute inset-x-2 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-bounce opacity-90 shadow-[0_0_8px_#34d399]" />
                <span className="absolute bottom-2 inset-x-0 text-center font-mono text-[10px] font-bold text-white drop-shadow-md">
                  Hold Phone Steady Inside Box
                </span>
              </div>
            </div>
          )}

          {/* Flash animation */}
          {flash && <div className="absolute inset-0 bg-white/40 animate-pulse pointer-events-none" />}

          {/* Standby state */}
          {!scanning && !result && !error && !isProcessingPhoto && !capturedSnapshot && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/70 gap-2">
              <Camera className="w-10 h-10 opacity-40 text-emerald-300" />
              <p className="text-xs font-semibold">Starting camera feed…</p>
            </div>
          )}

          {/* Processing Photo state */}
          {isProcessingPhoto && (
            <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center text-white gap-2 z-20">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
              <p className="text-xs font-bold">Scanning photo barcode…</p>
              <p className="text-[10px] text-emerald-200">Running 5-pass multi-contrast enhancement</p>
            </div>
          )}

          {/* Snap Photo Overlay Shutter Button (Right in the viewfinder) */}
          {scanning && !result && !capturedSnapshot && (
            <div className="absolute bottom-3 inset-x-0 flex justify-center z-10">
              <button
                type="button"
                onClick={handleSnapAndScan}
                className="px-5 py-2 rounded-full bg-white/90 hover:bg-white text-[#111D12] text-xs font-black flex items-center gap-2 shadow-2xl border-2 border-emerald-500 transition-all active:scale-95 cursor-pointer backdrop-blur-md"
              >
                <Aperture className="w-4 h-4 text-emerald-700 animate-spin-slow" />
                <span>📸 SNAP &amp; SCAN PHOTO</span>
              </button>
            </div>
          )}
        </div>

        {/* Content & Controls Area */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Scanning Tip Banner */}
          {!result && (
            <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-[11px] text-[#1D3B23] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <p className="font-medium leading-tight">
                <strong>How to scan phone photo:</strong> Hold phone ~8 inches away so it looks clear in the box, then tap <strong>📸 SNAP &amp; SCAN PHOTO</strong>! Or upload the image file directly below.
              </p>
            </div>
          )}

          {/* Camera switcher */}
          {cameras.length > 1 && !result && !capturedSnapshot && (
            <div className="flex items-center gap-2">
              <Camera className="w-3.5 h-3.5 text-[#2D4530] flex-shrink-0" />
              <select
                value={selectedCamera}
                onChange={e => startScanner(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#F4F7EE] border border-[#DCE4D6] text-xs font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
              >
                {cameras.map(cam => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `Camera ${cam.deviceId.slice(0, 8)}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Camera notice / error */}
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 border border-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800">
                <p className="font-bold">Notice</p>
                <p className="text-[11px] mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* Scan Result Card */}
          {result && (
            <div className={`rounded-2xl border p-4 space-y-3 ${typeColor[result.type]} shadow-sm`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <p className="text-xs sm:text-sm font-black leading-tight">{result.label}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/80 border text-[10px] font-black uppercase tracking-wider">
                  {result.type}
                </span>
              </div>

              <div className="bg-white/80 rounded-xl p-2.5 space-y-1.5 border border-current/15 text-xs">
                {Object.entries(result.details).map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-stone-500">{k}</span>
                    <span className="font-black text-right max-w-[60%] truncate text-[#111D12]">{v}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {result.targetModule && (
                  <button
                    onClick={() => handleNavigate(result.targetModule)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#1D3B23] hover:bg-[#2D5436] text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
                  >
                    <span>Open in Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => startScanner(selectedCamera)}
                  className="py-2 px-3 rounded-xl border border-current/30 hover:bg-white/50 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Scan Next</span>
                </button>
              </div>
            </div>
          )}

          {/* Photo File Upload Trigger + Live Camera Toggle Controls */}
          <div className="flex gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer shadow-sm active:scale-95"
            >
              <Upload className="w-4 h-4 text-emerald-200" />
              <span>Upload Barcode Photo</span>
            </button>

            {capturedSnapshot ? (
              <button
                type="button"
                onClick={() => startScanner(selectedCamera)}
                className="py-2.5 px-3 rounded-xl bg-[#1D3B23] hover:bg-[#2D5436] text-white text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Live Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSnapAndScan}
                disabled={!scanning}
                className="py-2.5 px-3 rounded-xl bg-[#FAFBF6] hover:bg-[#EEF2E6] border border-[#CBD6BA] text-[#1D3B23] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
              >
                <Aperture className="w-3.5 h-3.5 text-emerald-700" />
                <span>Snap Photo</span>
              </button>
            )}
          </div>

          {/* Manual Barcode Entry Fallback Form */}
          <form onSubmit={handleManualLookup} className="space-y-2 pt-2 border-t border-[#E2E8DC]">
            <label className="block text-[10.5px] font-bold text-[#2D4530] uppercase tracking-wider">
              Manual Barcode / Quick Lookup
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                placeholder="e.g. BAR-123456, PT-2026-..., or drug batch"
                className="flex-1 px-3 py-2 rounded-xl bg-[#F8FAF6] border border-[#DCE4D6] focus:border-[#1D3B23] font-mono text-xs font-bold text-[#111D12] focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#2D5436] text-white text-xs font-black transition cursor-pointer flex-shrink-0"
              >
                Search
              </button>
            </div>
          </form>

          {/* Quick pick for testing */}
          {labTests && labTests.length > 0 && !result && (
            <div className="pt-1">
              <select
                value=""
                onChange={e => {
                  if (e.target.value) {
                    setManualCode(e.target.value);
                    setResult(resolveCode(e.target.value));
                    stopCamera();
                  }
                }}
                className="w-full px-3 py-1.5 rounded-xl bg-[#F4F7EE] border border-[#DCE4D6] text-[11px] font-bold text-[#2D4530] cursor-pointer"
              >
                <option value="">Quick Test: Pick from existing specimens...</option>
                {labTests.map(t => (
                  <option key={t.id} value={t.barcode || t.id}>
                    {t.barcode || t.id} — {t.patientName} ({t.testName})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modal bottom actions */}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => { stopCamera(); onClose(); }}
              className="px-5 py-2 rounded-xl border border-[#DCE4D6] text-[#2D4530] text-xs font-bold hover:bg-[#F4F7EE] transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
