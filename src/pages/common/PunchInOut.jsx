import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import {
  HiOutlineCamera,
  HiOutlineMapPin,
  HiOutlineFingerPrint,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineArrowPath,
  HiOutlineInformationCircle,
  HiOutlineDevicePhoneMobile,
  HiOutlineVideoCamera,
  HiOutlineComputerDesktop,
  HiOutlineClock,
} from 'react-icons/hi2';

const MOBILE_BREAKPOINT_QUERY = '(max-width: 767px)';

const PunchInOut = () => {
  const queryClient = useQueryClient();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const previewUrlRef = useRef(null);

  // Viewport Detection: Mobile View (<768px) vs Desktop View (>=768px)
  const [isMobileView, setIsMobileView] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches : false
  );

  // Camera & Photo State
  const [stream, setStream] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(null);
  const [isLiveCameraActive, setIsLiveCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  // Location State
  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [isAcquiringLocation, setIsAcquiringLocation] = useState(false);

  // Detect insecure HTTP origin on mobile
  const isInsecureContext =
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  // ===================== LOCATION LOGIC =====================
  // Fallback to IP Network Geolocation if browser GPS is blocked on mobile HTTP
  const fetchIpLocationFallback = useCallback(async (browserErrMsg = '') => {
    try {
      // Free HTTPS network geolocation
      const res = await fetch('https://ipapi.co/json/');
      const data = await res.json();
      if (data && data.latitude && data.longitude) {
        setLocation({
          lat: data.latitude,
          lng: data.longitude,
          isApproximate: true,
        });
        setAddress(
          `${data.city || 'Local Area'}, ${data.region || ''}, ${data.country_name || 'India'} (Network Location)`
        );
        setLocationError(null);
        toast.success('Acquired network location.');
        return;
      }
    } catch {
      // If ipapi fails, try alternative ipwhois
      try {
        const res2 = await fetch('https://ipwho.is/');
        const data2 = await res2.json();
        if (data2 && data2.latitude && data2.longitude) {
          setLocation({
            lat: data2.latitude,
            lng: data2.longitude,
            isApproximate: true,
          });
          setAddress(
            `${data2.city || 'Local Area'}, ${data2.region || ''}, ${data2.country || 'India'} (Network Location)`
          );
          setLocationError(null);
          return;
        }
      } catch {
        // Silently continue
      }
    }

    setLocationError(
      browserErrMsg ||
        'Location access restricted by mobile browser on HTTP. Please tap "Retry GPS" or enable location.'
    );
  }, []);

  const requestLocation = useCallback(() => {
    setIsAcquiringLocation(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setIsAcquiringLocation(false);
      fetchIpLocationFallback('Geolocation is not supported by this browser.');
      return;
    }

    // Step 1: Attempt High Accuracy GPS (with 6s timeout)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          isApproximate: false,
        });
        setLocationError(null);
        setIsAcquiringLocation(false);
      },
      (err) => {
        // Step 2: Fallback to Low Accuracy (faster on mobile Wi-Fi / cell towers)
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLocation({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              isApproximate: false,
            });
            setLocationError(null);
            setIsAcquiringLocation(false);
          },
          (err2) => {
            setIsAcquiringLocation(false);
            // Step 3: Fallback to IP location so mobile users over HTTP are not blocked
            fetchIpLocationFallback(err2.message || err.message);
          },
          { enableHighAccuracy: false, timeout: 8000 }
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  }, [fetchIpLocationFallback]);

  // Reverse Geocoding for readable address
  useEffect(() => {
    if (location && !location.isApproximate) {
      const fetchAddress = async () => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${location.lat}&lon=${location.lng}&format=json`
          );
          const data = await res.json();
          if (data && data.display_name) {
            setAddress(data.display_name);
          }
        } catch {
          // If Nominatim fails, show coordinates cleanly
          setAddress(`Coordinates: ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
        }
      };
      fetchAddress();
    }
  }, [location]);

  // ===================== CAMERA LOGIC =====================
  const revokePreviewUrl = useCallback((url) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    setIsLiveCameraActive(false);
    setIsStartingCamera(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Sync live stream onto mounted <video> element and ensure playback starts
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (stream && !isMobileView) {
      videoEl.srcObject = stream;
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [stream, isMobileView]);

  // Listen to responsive viewport switches (Mobile <768px vs Desktop >=768px)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediaQuery = window.matchMedia(MOBILE_BREAKPOINT_QUERY);
    const handleViewportChange = (event) => {
      setIsMobileView(event.matches);
      setCameraError(null);
      if (event.matches) {
        stopCameraStream();
      }
    };

    setIsMobileView(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, [stopCameraStream]);

  // Start Live Desktop Webcam Stream
  const startDesktopWebcam = async () => {
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = isInsecureContext
        ? 'Desktop webcam requires HTTPS or localhost. Open this app over a secure URL to enable live webcam.'
        : 'Webcam API is not supported by this browser.';
      setCameraError(msg);
      toast.error(msg);
      return;
    }

    setIsStartingCamera(true);
    try {
      stopCameraStream();
      setIsStartingCamera(true);

      let mediaStream = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' },
            audio: false,
          });
        } catch {
          mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
      setIsLiveCameraActive(true);
      setIsStartingCamera(false);
    } catch (err) {
      setIsStartingCamera(false);
      let msg = 'Unable to access desktop webcam. Please check camera permissions and try again.';
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Allow camera access in your browser address bar and click Retry.';
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        msg = 'No webcam found on this computer. Please connect a camera and retry.';
      } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        msg = 'Webcam is busy in another application (Zoom, Meet, etc.). Close it and retry.';
      }
      setCameraError(msg);
      toast.error(msg);
    }
  };

  // Trigger Native Phone Camera (Mobile View)
  const triggerMobileCamera = () => {
    setCameraError(null);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Handle file capture from mobile camera input
  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    revokePreviewUrl(previewUrlRef.current);
    const preview = URL.createObjectURL(file);
    previewUrlRef.current = preview;
    setCapturedPhoto(file);
    setPhotoPreviewUrl(preview);
    setCameraError(null);
    stopCameraStream();
    toast.success('Selfie captured successfully!');

    // Reset input value so user can re-capture if needed
    e.target.value = '';
  };

  // Capture snapshot from Desktop Live Webcam Stream
  const captureDesktopSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      toast.error('Webcam is still initializing. Please wait a second and try again.');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    // Mirror horizontally to match desktop webcam selfie preview
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    canvas.toBlob(
      (blob) => {
        if (blob) {
          revokePreviewUrl(previewUrlRef.current);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
          previewUrlRef.current = dataUrl;
          setCapturedPhoto(blob);
          setPhotoPreviewUrl(dataUrl);
          stopCameraStream();
          toast.success('Selfie captured successfully!');
        }
      },
      'image/jpeg',
      0.88
    );
  };

  const retakePhoto = () => {
    revokePreviewUrl(previewUrlRef.current);
    previewUrlRef.current = null;
    setCapturedPhoto(null);
    setPhotoPreviewUrl(null);
    setCameraError(null);

    if (isMobileView) {
      triggerMobileCamera();
    } else {
      startDesktopWebcam();
    }
  };

  // Initial location fetch & complete cleanup on unmount
  useEffect(() => {
    requestLocation();
    return () => {
      stopCameraStream();
      revokePreviewUrl(previewUrlRef.current);
    };
  }, [requestLocation, stopCameraStream, revokePreviewUrl]);

  // Today's Attendance Status (controls Punch In vs Punch Out visibility)
  const { data: todayStatus, isLoading: isStatusLoading } = useQuery({
    queryKey: ['todayAttendanceStatus'],
    queryFn: async () => {
      const { data } = await api.get('/attendance/today-status');
      return data;
    },
  });

  const hasPunchedIn = Boolean(todayStatus?.hasPunchedIn);
  const hasPunchedOut = Boolean(todayStatus?.hasPunchedOut);

  // ===================== PUNCH IN / OUT MUTATIONS =====================
  const punchInMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      if (location) {
        formData.append('latitude', location.lat);
        formData.append('longitude', location.lng);
      }
      if (capturedPhoto) {
        formData.append('photo', capturedPhoto, 'punchin.jpg');
      }
      const { data } = await api.post('/attendance/punch-in', formData);
      return data;
    },
    onSuccess: () => {
      toast.success('Punched in successfully!');
      revokePreviewUrl(previewUrlRef.current);
      previewUrlRef.current = null;
      setCapturedPhoto(null);
      setPhotoPreviewUrl(null);
      queryClient.invalidateQueries({ queryKey: ['todayAttendanceStatus'] });
      queryClient.invalidateQueries({ queryKey: ['myAttendanceReport'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to punch in');
    },
  });

  const punchOutMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      if (location) {
        formData.append('latitude', location.lat);
        formData.append('longitude', location.lng);
      }
      if (capturedPhoto) {
        formData.append('photo', capturedPhoto, 'punchout.jpg');
      }
      const { data } = await api.post('/attendance/punch-out', formData);
      return data;
    },
    onSuccess: () => {
      toast.success('Punched out successfully!');
      revokePreviewUrl(previewUrlRef.current);
      previewUrlRef.current = null;
      setCapturedPhoto(null);
      setPhotoPreviewUrl(null);
      queryClient.invalidateQueries({ queryKey: ['todayAttendanceStatus'] });
      queryClient.invalidateQueries({ queryKey: ['myAttendanceReport'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to punch out');
    },
  });

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 pb-12">
      {/* Hidden Native Phone Camera Input (Mounted ONLY in Mobile View) */}
      {isMobileView && (
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          capture="user"
          className="hidden"
          onChange={handlePhotoFileChange}
        />
      )}

      {/* ===================== PAGE HEADER ===================== */}
      <div className="text-center">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
          Daily Attendance Terminal
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Geo-verified punch in and punch out for official staff attendance logs.
        </p>
      </div>

      {/* ===================== MOBILE INSECURE CONTEXT HELPER NOTICE ===================== */}
      {isMobileView && isInsecureContext && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5 shadow-2xs">
          <HiOutlineInformationCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block">Mobile Browser Notice:</span>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              When accessing over a local Wi-Fi IP address (HTTP), Chrome uses the native phone camera.
              Tap <strong className="font-bold">&quot;Open Phone Camera&quot;</strong> below to take your verification selfie!
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start">
        {/* ===================== ACTION PANEL (Below camera on Mobile, Left on Desktop) ===================== */}
        <div className="order-2 md:order-1 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-center items-center gap-4 sm:gap-6">
          {/* Location Box */}
          <div className="text-center w-full bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              <span className="flex items-center gap-1.5">
                <HiOutlineMapPin className="w-4 h-4 text-indigo-600" />
                Verified GPS Location
              </span>

              <button
                type="button"
                onClick={requestLocation}
                disabled={isAcquiringLocation}
                className="text-[10px] lowercase tracking-normal font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                title="Refresh location coordinates"
              >
                <HiOutlineArrowPath
                  className={`w-3.5 h-3.5 ${isAcquiringLocation ? 'animate-spin' : ''}`}
                />
                <span>Retry GPS</span>
              </button>
            </div>

            {location ? (
              <div className="space-y-1">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <p className="text-emerald-700 font-mono text-xs font-bold break-all">
                    Lat: {location.lat.toFixed(5)} | Lng: {location.lng.toFixed(5)}
                  </p>
                </div>
                {address && (
                  <p className="text-slate-500 text-[11px] px-1 sm:px-2 line-clamp-2 leading-relaxed">
                    {address}
                  </p>
                )}
                {location.isApproximate && (
                  <span className="inline-block text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 mt-1">
                    Network Location (Browser GPS restricted on HTTP)
                  </span>
                )}
              </div>
            ) : locationError ? (
              <div className="space-y-2">
                <div className="flex items-center justify-center gap-1.5 text-rose-600 text-xs font-medium">
                  <HiOutlineXCircle className="w-4 h-4 shrink-0" />
                  <span className="line-clamp-2">{locationError}</span>
                </div>
                <button
                  type="button"
                  onClick={requestLocation}
                  className="px-3 py-1 bg-white border border-slate-300 rounded-md text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-2xs"
                >
                  Retry Location Permission
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 text-slate-400 text-xs py-1">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <span>Acquiring GPS coordinates...</span>
              </div>
            )}
          </div>

          {/* Today's Shift Status Pill */}
          {!isStatusLoading && hasPunchedIn && !hasPunchedOut && (
            <div className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <HiOutlineClock className="w-4 h-4 text-emerald-600" />
                Active Shift Started
              </span>
              {todayStatus?.punchInTime && (
                <span className="font-mono font-bold">
                  {new Date(todayStatus.punchInTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="w-full space-y-2.5 sm:space-y-3">
            {isStatusLoading ? (
              <div className="w-full py-3.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-semibold flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-slate-300 border-t-indigo-600 rounded-full animate-spin" />
                <span>Checking today&apos;s attendance status...</span>
              </div>
            ) : !hasPunchedIn ? (
              <button
                type="button"
                onClick={() => {
                  if (!capturedPhoto) {
                    toast.error('Please capture verification selfie first.');
                    return;
                  }
                  punchInMutation.mutate();
                }}
                disabled={punchInMutation.isPending || !capturedPhoto}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl font-bold text-xs sm:text-sm shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {punchInMutation.isPending ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing Punch In...</span>
                  </>
                ) : (
                  <>
                    <HiOutlineFingerPrint className="w-5 h-5" />
                    <span>PUNCH IN (WORK SHIFT)</span>
                  </>
                )}
              </button>
            ) : !hasPunchedOut ? (
              <button
                type="button"
                onClick={() => {
                  if (!capturedPhoto) {
                    toast.error('Please capture verification selfie first.');
                    return;
                  }
                  punchOutMutation.mutate();
                }}
                disabled={punchOutMutation.isPending || !capturedPhoto}
                className="w-full py-3.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl font-bold text-xs sm:text-sm shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {punchOutMutation.isPending ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing Punch Out...</span>
                  </>
                ) : (
                  <>
                    <HiOutlineFingerPrint className="w-5 h-5" />
                    <span>PUNCH OUT (END SHIFT)</span>
                  </>
                )}
              </button>
            ) : (
              <div className="w-full p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 text-emerald-700 font-bold text-xs sm:text-sm">
                  <HiOutlineCheckCircle className="w-5 h-5" />
                  <span>Today&apos;s Shift Completed</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600">
                  <div className="bg-white rounded-lg p-2 border border-emerald-100">
                    <span className="block text-[10px] text-slate-400 uppercase font-bold">Punch In</span>
                    <span className="font-mono font-bold text-slate-800">
                      {todayStatus?.punchInTime
                        ? new Date(todayStatus.punchInTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-emerald-100">
                    <span className="block text-[10px] text-slate-400 uppercase font-bold">Punch Out</span>
                    <span className="font-mono font-bold text-slate-800">
                      {todayStatus?.punchOutTime
                        ? new Date(todayStatus.punchOutTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Helper hint */}
          {!isStatusLoading && (!hasPunchedIn || !hasPunchedOut) && (
            !capturedPhoto ? (
              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                Capture a selfie photo using your camera to enable the{' '}
                {!hasPunchedIn ? 'punch in' : 'punch out'} button.
              </p>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                <HiOutlineCheckCircle className="w-4 h-4" />
                <span>
                  Selfie verified! You can now {!hasPunchedIn ? 'punch in' : 'punch out'}.
                </span>
              </div>
            )
          )}
        </div>

        {/* ===================== CAMERA PANEL (Top on Mobile, Right on Desktop) ===================== */}
        <div className="order-1 md:order-2 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-3">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                {isMobileView ? (
                  <HiOutlineDevicePhoneMobile className="w-3.5 h-3.5" />
                ) : (
                  <HiOutlineComputerDesktop className="w-3.5 h-3.5" />
                )}
              </span>
              {isMobileView ? 'Mobile Verification Camera' : 'Desktop Verification Webcam'}
            </h2>

            {capturedPhoto ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Captured
              </span>
            ) : !isMobileView && isLiveCameraActive ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                Live Webcam
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                {isMobileView ? 'Phone Cam' : 'Webcam'}
              </span>
            )}
          </div>

          {isMobileView ? (
            /* ==================== MOBILE VIEW CAMERA UI ==================== */
            <>
              <div className="relative w-full max-w-[280px] aspect-[4/5] bg-slate-100 rounded-2xl overflow-hidden mb-3.5 border border-slate-200 flex items-center justify-center">
                {!photoPreviewUrl ? (
                  <div className="flex flex-col items-center justify-center text-slate-400 px-4 text-center">
                    <div className="w-14 h-14 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-2.5">
                      <HiOutlineDevicePhoneMobile className="w-7 h-7 text-indigo-500" />
                    </div>
                    <p className="text-xs font-bold text-slate-700">Phone Camera Ready</p>
                    <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                      Tap &quot;Open Phone Camera&quot; below to capture your front-camera selfie.
                    </p>
                  </div>
                ) : (
                  <img
                    src={photoPreviewUrl}
                    alt="Mobile verification selfie"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="w-full">
                {!photoPreviewUrl ? (
                  <button
                    type="button"
                    onClick={triggerMobileCamera}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-2xs cursor-pointer"
                  >
                    <HiOutlineDevicePhoneMobile className="w-4 h-4" />
                    <span>Open Phone Camera</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                  >
                    <HiOutlineArrowPath className="w-4 h-4 text-slate-500" />
                    <span>Retake Phone Selfie</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            /* ==================== DESKTOP VIEW WEBCAM UI ==================== */
            <>
              <div className="relative w-full aspect-[4/3] bg-slate-900/5 rounded-xl overflow-hidden mb-3.5 border border-slate-200 flex items-center justify-center">
                {/* 1. Desktop Webcam Inactive / Error State */}
                {!isLiveCameraActive && !photoPreviewUrl && (
                  <div className="flex flex-col items-center justify-center text-slate-400 px-5 text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-200/80 flex items-center justify-center mb-2.5">
                      <HiOutlineVideoCamera className="w-6 h-6 text-slate-500" />
                    </div>
                    <p className="text-xs font-bold text-slate-700">Desktop Webcam Inactive</p>
                    {cameraError ? (
                      <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5 mt-2 leading-relaxed">
                        {cameraError}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Click &quot;Start Desktop Webcam&quot; below to open your live camera.
                      </p>
                    )}
                  </div>
                )}

                {/* 2. Live Mirrored Desktop Webcam Stream */}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover scale-x-[-1] ${
                    isLiveCameraActive && !photoPreviewUrl ? 'block' : 'hidden'
                  }`}
                />

                {/* Subtle face guide overlay while webcam is live */}
                {isLiveCameraActive && !photoPreviewUrl && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-40 h-52 rounded-full border-2 border-dashed border-white/60 shadow-inner" />
                  </div>
                )}

                <canvas ref={canvasRef} className="hidden" />

                {/* 3. Captured Photo Preview */}
                {photoPreviewUrl && (
                  <img
                    src={photoPreviewUrl}
                    alt="Desktop webcam selfie"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              {/* Desktop Webcam Controls Only */}
              <div className="w-full space-y-2">
                {!photoPreviewUrl ? (
                  !isLiveCameraActive ? (
                    <button
                      type="button"
                      onClick={startDesktopWebcam}
                      disabled={isStartingCamera}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-60 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-2xs cursor-pointer"
                    >
                      {isStartingCamera ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Starting Webcam...</span>
                        </>
                      ) : (
                        <>
                          <HiOutlineVideoCamera className="w-4 h-4" />
                          <span>{cameraError ? 'Retry Desktop Webcam' : 'Start Desktop Webcam'}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="flex gap-2 w-full">
                      <button
                        type="button"
                        onClick={captureDesktopSnapshot}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
                      >
                        <HiOutlineCamera className="w-4 h-4" />
                        <span>Capture Selfie</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopCameraStream}
                        className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={retakePhoto}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer"
                  >
                    <HiOutlineArrowPath className="w-4 h-4 text-slate-500" />
                    <span>Retake with Webcam</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PunchInOut;
