import { useState, useRef, useEffect, useCallback } from 'react';
import './CameraCapture.css';

/**
 * Komponen Kamera Selfie:
 * Props:
 * - onPhotoCaptured: function(blob) -> callback mengirim file foto yang diambil
 * - onPhotoReset: function() -> callback saat foto di-reset/diulang
 */
export const CameraCapture = ({ onPhotoCaptured, onPhotoReset }) => {
  const [stream, setStream] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [cameraError, setCameraError] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // Fungsi mematikan stream kamera
  const stopCameraStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  }, [stream]);

  // Bersihkan stream dan object URL saat komponen unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [stream, previewUrl]);

  // Buka kamera depan
  const startCamera = async () => {
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user', // Kamera depan
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      setStream(mediaStream);
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error('Kamera error:', err);
      let msg = 'Gagal mengakses kamera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Izin kamera ditolak. Harap izinkan akses kamera di browser Anda.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'Tidak ada perangkat kamera yang ditemukan.';
      }
      setCameraError(msg);
      setIsCameraActive(false);
    }
  };

  // Jepret foto dari video feed ke canvas
  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');

    // Gambar frame saat ini ke canvas
    ctx.drawImage(video, 0, 0, width, height);

    // Kompres ke format JPEG kualitas 85% (ringan dan tajam)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Gagal memproses gambar selfie.');
          return;
        }

        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);

        // Hentikan kamera setelah foto didapat
        stopCameraStream();

        // Teruskan blob foto ke komponen induk
        if (onPhotoCaptured) {
          onPhotoCaptured(blob);
        }
      },
      'image/jpeg',
      0.85
    );
  };

  // Ulangi pengambilan foto
  const handleRetake = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);

    if (onPhotoReset) {
      onPhotoReset();
    }

    startCamera();
  };

  // Batal / tutup kamera
  const handleCancel = () => {
    stopCameraStream();
    setCameraError(null);
  };

  return (
    <div className="camera-container">
      {/* Hidden canvas untuk capture snapshot */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <div className="camera-viewfinder">
        {/* State 1: Ada hasil foto (Preview) */}
        {previewUrl ? (
          <>
            <img src={previewUrl} alt="Preview Selfie" className="camera-preview-img" />
            <span className="camera-badge-ready">✓ Foto Siap</span>
          </>
        ) : isCameraActive ? (
          /* State 2: Kamera sedang aktif (Live Feed) */
          <>
            <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
            <span className="camera-badge-live">● LIVE</span>
          </>
        ) : (
          /* State 3: Kamera belum dibuka */
          <div className="camera-placeholder">
            <div className="camera-placeholder-icon">📷</div>
            <p>Kamera belum aktif. Klik tombol di bawah untuk membuka kamera selfie.</p>
          </div>
        )}
      </div>

      {cameraError && <div className="camera-error-box">{cameraError}</div>}

      <div className="camera-controls">
        {previewUrl ? (
          /* Tombol jika foto sudah diambil */
          <button type="button" onClick={handleRetake} className="btn-camera btn-camera-retake">
            🔄 Foto Ulang
          </button>
        ) : isCameraActive ? (
          /* Tombol saat kamera live */
          <>
            <button type="button" onClick={capturePhoto} className="btn-camera btn-camera-capture">
              📸 Ambil Foto Selfie
            </button>
            <button type="button" onClick={handleCancel} className="btn-camera btn-camera-cancel">
              Batal
            </button>
          </>
        ) : (
          /* Tombol sebelum kamera aktif */
          <button type="button" onClick={startCamera} className="btn-camera btn-camera-start">
            Buka Kamera Selfie
          </button>
        )}
      </div>
    </div>
  );
};

export default CameraCapture;
