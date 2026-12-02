import React, { useRef, useState, useEffect } from 'react';
import {
  HiOutlineTrash,
  HiOutlinePencil,
  HiOutlineArrowUpTray,
  HiOutlineSparkles,
} from 'react-icons/hi2';

const SignaturePad = ({ value = '', onChange, signerName = 'Signer', accent = 'indigo' }) => {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState('draw'); // 'draw' | 'type' | 'upload'
  const [isDrawing, setIsDrawing] = useState(false);
  const [typedText, setTypedText] = useState(signerName || '');

  useEffect(() => {
    if (signerName && !typedText) {
      setTypedText(signerName);
    }
  }, [signerName]);

  const getPointerPos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    const ctx = canvas.getContext('2d');
    const pos = getPointerPos(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
  };

  const handlePointerMove = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pos = getPointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas && onChange) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (onChange) onChange('');
  };

  const handleApplyTyped = (txt) => {
    setTypedText(txt);
    if (!txt.trim()) {
      if (onChange) onChange('');
      return;
    }
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 420;
    offCanvas.height = 140;
    const ctx = offCanvas.getContext('2d');
    ctx.clearRect(0, 0, offCanvas.width, offCanvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 600 44px "Brush Script MT", "Segoe Script", Georgia, cursive';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(txt.trim(), offCanvas.width / 2, offCanvas.height / 2);
    if (onChange) {
      onChange(offCanvas.toDataURL('image/png'));
    }
  };

  const handleUploadImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && onChange) {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const ringColor = accent === 'emerald' ? 'border-emerald-300' : 'border-indigo-300';

  return (
    <div className="space-y-2.5">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
              mode === 'draw' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            <HiOutlinePencil className="w-3.5 h-3.5" />
            Draw Sign
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('type');
              handleApplyTyped(typedText || signerName || '');
            }}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
              mode === 'type' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            <HiOutlineSparkles className="w-3.5 h-3.5" />
            Type Sign
          </button>
          <label
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
              mode === 'upload' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            <HiOutlineArrowUpTray className="w-3.5 h-3.5" />
            Upload PNG
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                setMode('upload');
                handleUploadImage(e);
              }}
            />
          </label>
        </div>

        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <HiOutlineTrash className="w-3.5 h-3.5" />
            Clear Sign
          </button>
        )}
      </div>

      {/* Draw Pad */}
      {mode === 'draw' && (
        <div className={`relative rounded-xl border-2 border-dashed ${ringColor} bg-white overflow-hidden touch-none`}>
          <canvas
            ref={canvasRef}
            width={440}
            height={140}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-full h-32 cursor-crosshair block"
          />
          {!value && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400 font-medium">
              Draw your signature here (Mouse or Touch)
            </div>
          )}
        </div>
      )}

      {/* Type Sign Mode */}
      {mode === 'type' && (
        <div className="space-y-2">
          <input
            type="text"
            value={typedText}
            onChange={(e) => handleApplyTyped(e.target.value)}
            placeholder="Type your full name for signature"
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {value && (
            <div className="p-2 rounded-xl border border-slate-200 bg-white flex justify-center">
              <img src={value} alt="Typed signature preview" className="h-16 object-contain" />
            </div>
          )}
        </div>
      )}

      {/* Upload Preview */}
      {mode === 'upload' && value && (
        <div className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col items-center gap-1">
          <img src={value} alt="Uploaded signature preview" className="h-20 object-contain" />
          <span className="text-[10px] text-emerald-600 font-bold">Signature image loaded</span>
        </div>
      )}
    </div>
  );
};

export default SignaturePad;

