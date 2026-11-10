import { useState, useRef, useEffect, useCallback } from 'react';
import './CameraCapture.css';

/**
 * Komponen Kamera Swafoto (Selfie) Kehadiran
 * Props:
 * - onPhotoCaptured: function(blob) -> callback mengirim file foto yang diambil
 * - onPhotoReset: function() -> callback saat foto di-reset/dibatalkan
 */
export const CameraCapture = ({ onPhotoCaptured, onPhotoReset, renderHeader }) => {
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

  // Bersihkan stream dan object URL saat unmount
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

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.play().catch((err) => console.warn('Video play error:', err));
        }
      }, 50);
    } catch (err) {
      console.error('Kamera error:', err);
      let msg = 'Gagal mengakses kamera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Izin kamera ditolak. Harap izinkan akses kamera di browser Anda.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'Perangkat kamera tidak ditemukan.';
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
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Gagal memproses gambar selfie.');
          return;
        }

        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);

        stopCameraStream();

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
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setCameraError(null);
    if (onPhotoReset) {
      onPhotoReset();
    }
  };

  return (
    <div className="camera-section-inner">
      <canvas ref={canvasRef} className="camera-hidden-canvas" />

      {renderHeader ? (
        renderHeader({
          isOpen: isCameraActive || Boolean(previewUrl),
          isCameraActive,
          hasPreview: Boolean(previewUrl),
          startCamera,
          handleCancel,
          handleRetake,
        })
      ) : (
        !(isCameraActive || previewUrl) && (
          <div className="camera-closed-container">
            <button type="button" onClick={startCamera} className="btn-open-camera-pill">
              Buka Kamera
            </button>
          </div>
        )
      )}

      {cameraError && <div className="camera-error-badge">{cameraError}</div>}

      {/* Jika kamera aktif atau foto sudah diambil, tampilkan viewfinder */}
      {(isCameraActive || previewUrl) && (
        <div className="camera-active-container">
          <div className="camera-viewfinder-box">
            {previewUrl ? (
              <img src={previewUrl} alt="Preview Selfie" className="camera-preview-image" />
            ) : (
              <video ref={videoRef} autoPlay playsInline muted className="camera-video-feed" />
            )}
          </div>

          <div className="camera-action-buttons-row">
            {previewUrl ? (
              <>
                <button type="button" onClick={handleRetake} className="btn-camera-retake-pill">
                  Foto Ulang
                </button>
                <button type="button" onClick={handleCancel} className="btn-camera-cancel-pill">
                  Batal
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={capturePhoto} className="btn-camera-capture-pill">
                  Ambil Foto
                </button>
                <button type="button" onClick={handleCancel} className="btn-camera-cancel-pill">
                  Batal
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraCapture;

