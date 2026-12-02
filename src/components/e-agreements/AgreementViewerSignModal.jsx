import React, { useState, useRef, useEffect } from 'react';
import {
  HiOutlineXMark,
  HiOutlinePrinter,
  HiOutlineShieldCheck,
  HiOutlineLockClosed,
  HiOutlineExclamationTriangle,
  HiOutlinePencilSquare,
  HiOutlinePaperAirplane,
  HiOutlineCheckCircle,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import SignaturePad from './SignaturePad';

const AgreementViewerSignModal = ({
  isOpen,
  onClose,
  agreement,
  currentUser,
  onUpdated,
}) => {
  const [actionMode, setActionMode] = useState(null); // null | 'sign' | 'objection'
  const [employeeSignatureData, setEmployeeSignatureData] = useState('');
  const [confirmOneTime, setConfirmOneTime] = useState(false);
  const [objectionMessage, setObjectionMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sheetWrapperRef = useRef(null);
  const [a4Scale, setA4Scale] = useState(0.7);
  const [viewerZoom, setViewerZoom] = useState('fit'); // 'fit' | '100'

  useEffect(() => {
    if (!isOpen) return;
    const el = sheetWrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      const availW = el.clientWidth;
      const availH = Math.max(380, window.innerHeight - 220);
      if (availW > 0) {
        if (viewerZoom === 'fit') {
          setA4Scale(Math.max(0.3, Math.min(1, availW / 794, availH / 1123)));
        } else {
          setA4Scale(Math.min(1, availW / 794));
        }
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [isOpen, agreement, viewerZoom]);

  if (!isOpen || !agreement) return null;

  const isTargetEmployee =
    String(agreement.employee?._id || agreement.employee) === String(currentUser?._id);
  const isSignedLocked =
    agreement.status === 'Signed' ||
    Boolean(agreement.employeeSignature?.isLocked) ||
    Boolean(agreement.employeeSignature?.signedAt);

  const canEmployeeAct =
    isTargetEmployee && !isSignedLocked && agreement.status !== 'Draft';

  const adminCoord = agreement.adminSignatureCoord || {
    x: 8,
    y: 78,
    width: 34,
    height: 13,
    label: 'Admin / Authorized Signatory',
  };
  const empCoord = agreement.employeeSignatureCoord || {
    x: 58,
    y: 78,
    width: 34,
    height: 13,
    label: 'Employee Signature',
  };

  const handlePrint = () => {
    window.open(`/api/agreements/${agreement._id}/view?print=true`, '_blank');
  };

  const handleEmployeeSignOnce = async () => {
    if (!employeeSignatureData) {
      return toast.error('Please draw, type, or upload your signature first');
    }
    if (!confirmOneTime) {
      return toast.error('Please confirm the one-time permanent signature checkbox');
    }

    setIsSubmitting(true);
    try {
      const { data } = await api.post(`/agreements/${agreement._id}/sign`, {
        signatureData: employeeSignatureData,
      });
      toast.success(data.message || 'Agreement signed and permanently locked!');
      setActionMode(null);
      setEmployeeSignatureData('');
      setConfirmOneTime(false);
      if (onUpdated) onUpdated(data.data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to sign agreement');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendObjection = async (e) => {
    e.preventDefault();
    if (!objectionMessage.trim()) {
      return toast.error('Please enter your objection details');
    }

    setIsSubmitting(true);
    try {
      const { data } = await api.post(`/agreements/${agreement._id}/objection`, {
        message: objectionMessage.trim(),
      });
      toast.success(data.message || 'Objection sent to Admin!');
      setActionMode(null);
      setObjectionMessage('');
      if (onUpdated) onUpdated(data.data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send objection');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-slate-100 rounded-2xl shadow-2xl border border-slate-300 max-w-5xl w-full max-h-[95vh] flex flex-col overflow-hidden my-auto">
        {/* Top Toolbar */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-extrabold truncate">{agreement.title}</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                  isSignedLocked
                    ? 'bg-emerald-500 text-slate-950'
                    : agreement.status === 'Objection Raised'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-indigo-500 text-white'
                }`}
              >
                {agreement.status}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400 mt-0.5">
              Code: {agreement.agreementCode} • Employee: {agreement.employeeName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
            >
              <HiOutlinePrinter className="w-4 h-4" />
              <span className="hidden sm:inline">Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <HiOutlineXMark className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Scroll Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5">
          {/* Status / Lock Banner */}
          {isSignedLocked && (
            <div className="max-w-3xl mx-auto p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center gap-3 text-xs text-emerald-950">
              <HiOutlineLockClosed className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <div className="font-extrabold">
                  Signed &amp; Permanently Locked (One-Time Signature Completed)
                </div>
                <div className="text-emerald-800 mt-0.5">
                  Signed by {agreement.employeeSignature?.signerName || agreement.employeeName} on{' '}
                  {agreement.employeeSignature?.signedAt
                    ? new Date(agreement.employeeSignature.signedAt).toLocaleString('en-IN')
                    : '-'}
                  . No further edits or re-signing allowed.
                </div>
              </div>
            </div>
          )}

          {/* Read-only Notice for Employees */}
          {canEmployeeAct && (
            <div className="max-w-3xl mx-auto p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="text-indigo-950">
                <div className="font-extrabold flex items-center gap-1.5">
                  <HiOutlineShieldCheck className="w-4 h-4 text-indigo-600" />
                  Read-Only Agreement Review
                </div>
                <p className="text-indigo-800 mt-0.5">
                  You cannot edit this agreement. You can either <strong>Sign Once</strong> at Coordinate 2 or{' '}
                  <strong>Send an Objection</strong> to Admin if any correction is needed.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActionMode(actionMode === 'objection' ? null : 'objection')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer shadow-xs"
                >
                  <HiOutlineExclamationTriangle className="w-4 h-4" />
                  Raise Objection
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode(actionMode === 'sign' ? null : 'sign')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer shadow-xs"
                >
                  <HiOutlinePencilSquare className="w-4 h-4" />
                  Sign Agreement (Once)
                </button>
              </div>
            </div>
          )}

          {/* Action Panel 1: Employee One-Time Sign Pad */}
          {canEmployeeAct && actionMode === 'sign' && (
            <div className="max-w-3xl mx-auto p-4 sm:p-5 rounded-2xl bg-white border-2 border-emerald-500 shadow-lg space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    One-Time Employee Signature (Coordinate 2)
                  </h4>
                  <p className="text-slate-500">
                    Warning: You can sign this agreement only ONCE. After submitting, it is locked forever.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>

              <SignaturePad
                value={employeeSignatureData}
                onChange={setEmployeeSignatureData}
                signerName={currentUser?.name || agreement.employeeName}
                accent="emerald"
              />

              <label className="flex items-start gap-2 cursor-pointer p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-semibold text-emerald-950">
                <input
                  type="checkbox"
                  checked={confirmOneTime}
                  onChange={(e) => setConfirmOneTime(e.target.checked)}
                  className="mt-0.5 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  I have read the entire agreement and confirm my final one-time signature. I understand I cannot edit or re-sign this agreement afterward.
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting || !employeeSignatureData || !confirmOneTime}
                  onClick={handleEmployeeSignOnce}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <HiOutlineCheckCircle className="w-4 h-4" />
                  {isSubmitting ? 'Submitting Signature...' : 'Confirm & Sign Permanently'}
                </button>
              </div>
            </div>
          )}

          {/* Action Panel 2: Raise Objection Form */}
          {canEmployeeAct && actionMode === 'objection' && (
            <form
              onSubmit={handleSendObjection}
              className="max-w-3xl mx-auto p-4 sm:p-5 rounded-2xl bg-white border-2 border-amber-400 shadow-lg space-y-3 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    Send Objection / Correction Request to Admin
                  </h4>
                  <p className="text-slate-500">
                    Describe what clause or detail needs correction before you sign.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>

              <textarea
                rows={4}
                required
                value={objectionMessage}
                onChange={(e) => setObjectionMessage(e.target.value)}
                placeholder="Write your objection clearly for Admin..."
                className="w-full p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <HiOutlinePaperAirplane className="w-4 h-4" />
                  {isSubmitting ? 'Sending...' : 'Send Objection to Admin'}
                </button>
              </div>
            </form>
          )}

          {/* Objections Log */}
          {Array.isArray(agreement.objections) && agreement.objections.length > 0 && (
            <div className="max-w-3xl mx-auto p-4 rounded-xl bg-white border border-amber-200 space-y-2 text-xs">
              <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <HiOutlineExclamationTriangle className="w-4 h-4 text-amber-500" />
                Objection History ({agreement.objections.length})
              </h4>
              <div className="space-y-2">
                {agreement.objections.map((obj, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{obj.raisedByName}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          obj.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {obj.status}
                      </span>
                    </div>
                    <p className="text-slate-700">{obj.message}</p>
                    {obj.adminReply && (
                      <div className="mt-1 pt-1 border-t border-slate-200 text-indigo-700 font-semibold">
                        Admin Reply: {obj.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live A4 Letterhead Document Sheet (Exact 794x1123 scaled cleanly for desktop & mobile) */}
          <div ref={sheetWrapperRef} className="w-full max-w-[794px] mx-auto space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
              <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-mono text-[10px]">
                A4 • 210 × 297 mm ({Math.round(a4Scale * 100)}%)
              </span>
              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-300 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setViewerZoom('fit')}
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    viewerZoom === 'fit' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Fit Full A4
                </button>
                <button
                  type="button"
                  onClick={() => setViewerZoom('100')}
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    viewerZoom === '100' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Full Width (100%)
                </button>
              </div>
            </div>

            <div className="flex justify-center">
              <div
                style={{
                  width: `${Math.round(794 * a4Scale)}px`,
                  height: `${Math.round(1123 * a4Scale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  className="relative w-[794px] h-[1123px] bg-white shadow-xl border border-slate-300 overflow-hidden origin-top-left"
                style={{
                  transform: `scale(${a4Scale})`,
                  ...(agreement.letterheadUrl
                    ? {
                        backgroundImage: `url('${agreement.letterheadUrl}')`,
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'center',
                      }
                    : {}),
                }}
              >
                <div
                  className="relative z-10 text-slate-900 font-serif"
                  style={{
                    paddingTop: `${agreement.contentPaddingTop || 130}px`,
                    paddingBottom: `${agreement.contentPaddingBottom || 80}px`,
                    paddingLeft: `${agreement.contentPaddingX || 48}px`,
                    paddingRight: `${agreement.contentPaddingX || 48}px`,
                  }}
                >
                  <h1 className="text-xl font-extrabold text-center uppercase tracking-wide mb-1">
                    {agreement.title}
                  </h1>
                  <div className="text-xs font-sans text-center text-slate-500 pb-2 mb-4 border-b border-slate-300/70">
                    Agreement Code: <strong>{agreement.agreementCode}</strong> • Employee:{' '}
                    <strong>{agreement.employeeName}</strong>
                  </div>
                  <div
                    className="text-sm leading-relaxed text-justify space-y-2"
                    dangerouslySetInnerHTML={{ __html: agreement.content || '' }}
                  />
                </div>

                {/* Coordinate 1: Admin Signature */}
                <div
                  style={{
                    left: `${adminCoord.x}%`,
                    top: `${adminCoord.y}%`,
                    width: `${adminCoord.width}%`,
                    height: `${adminCoord.height}%`,
                  }}
                  className="absolute z-20 flex flex-col justify-end p-2"
                >
                  {agreement.adminSignature?.signatureData ? (
                    <img
                      src={agreement.adminSignature.signatureData}
                      alt="Admin Signature"
                      className="max-h-16 w-full object-contain object-left mb-1"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400 italic mb-1">
                      Pending Admin Sign
                    </span>
                  )}
                  <div className="border-t border-slate-700 pt-1 text-[10px] font-sans font-bold text-slate-900 truncate">
                    {adminCoord.label || 'Admin Signatory'}
                  </div>
                  <div className="text-[9px] font-sans text-slate-500 truncate">
                    {agreement.adminSignature?.signerName || agreement.createdByName}
                    {agreement.adminSignature?.signedAt &&
                      ` • ${new Date(agreement.adminSignature.signedAt).toLocaleDateString('en-IN')}`}
                  </div>
                </div>

                {/* Coordinate 2: Employee Signature */}
                <div
                  style={{
                    left: `${empCoord.x}%`,
                    top: `${empCoord.y}%`,
                    width: `${empCoord.width}%`,
                    height: `${empCoord.height}%`,
                  }}
                  className={`absolute z-20 flex flex-col justify-end p-2 ${
                    canEmployeeAct && !agreement.employeeSignature?.signatureData
                      ? 'border-2 border-dashed border-emerald-500 bg-emerald-50/60 rounded-lg cursor-pointer hover:bg-emerald-100/70'
                      : ''
                  }`}
                  onClick={() => {
                    if (canEmployeeAct && !agreement.employeeSignature?.signatureData) {
                      setActionMode('sign');
                    }
                  }}
                >
                  {agreement.employeeSignature?.signatureData ? (
                    <img
                      src={agreement.employeeSignature.signatureData}
                      alt="Employee Signature"
                      className="max-h-16 w-full object-contain object-left mb-1"
                    />
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-sans font-bold italic mb-1">
                      {canEmployeeAct ? 'Click here to Sign Once' : 'Pending Employee Signature'}
                    </span>
                  )}
                  <div className="border-t border-slate-700 pt-1 text-[10px] font-sans font-bold text-slate-900 truncate">
                    {empCoord.label || 'Employee Signature'}
                  </div>
                  <div className="text-[9px] font-sans text-slate-500 truncate">
                    {agreement.employeeSignature?.signerName || agreement.employeeName}
                    {agreement.employeeSignature?.signedAt &&
                      ` • ${new Date(agreement.employeeSignature.signedAt).toLocaleDateString('en-IN')}`}
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgreementViewerSignModal;
