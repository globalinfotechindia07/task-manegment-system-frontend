import React, { useState, useEffect, useRef } from 'react';
import {
  HiOutlineXMark,
  HiOutlinePhoto,
  HiOutlineArrowUpTray,
  HiOutlinePaperAirplane,
  HiOutlineBookmark,
  HiOutlineTrash,
  HiOutlineExclamationTriangle,
  HiOutlineArrowsPointingOut,
  HiOutlineCheckCircle,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import SignaturePad from './SignaturePad';

const DEFAULT_CONTENT = `<h2 style="text-align:center;">EMPLOYMENT / SERVICE AGREEMENT</h2>
<p>This Agreement is entered into on <strong>{{date}}</strong> between <strong>{{company_name}}</strong> ("Employer / Company") and <strong>{{employee_name}}</strong> (Email: {{employee_email}}, Designation: {{designation}}) ("Employee").</p>
<p><strong>1. Role &amp; Responsibilities:</strong> The Employee agrees to perform the duties assigned by the Company diligently, ethically, and in accordance with all Company policies.</p>
<p><strong>2. Confidentiality &amp; Non-Disclosure:</strong> The Employee shall maintain strict confidentiality regarding all proprietary software, client data, business records, and internal operations during and after association with the Company.</p>
<p><strong>3. Acceptance:</strong> By signing below at the designated signature coordinate, the Employee confirms having read, understood, and accepted all terms of this Agreement.</p>`;

const AgreementCanvasEditor = ({
  isOpen,
  onClose,
  agreement,
  employees = [],
  companyLetterhead = '',
  companyName = '',
  currentUser,
  onSaved,
}) => {
  const editorRef = useRef(null);
  const canvasBoxRef = useRef(null);
  const previewStageRef = useRef(null);

  const [zoomMode, setZoomMode] = useState('fit'); // 'fit' | '75' | '100'
  const [fitScale, setFitScale] = useState(0.58);

  const [title, setTitle] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [letterheadUrl, setLetterheadUrl] = useState('');
  const [contentPaddingTop, setContentPaddingTop] = useState(130);
  const [contentPaddingBottom, setContentPaddingBottom] = useState(80);
  const [contentPaddingX, setContentPaddingX] = useState(48);

  const [adminCoord, setAdminCoord] = useState({
    x: 8,
    y: 78,
    width: 34,
    height: 13,
    label: 'Admin / Authorized Signatory',
  });
  const [employeeCoord, setEmployeeCoord] = useState({
    x: 58,
    y: 78,
    width: 34,
    height: 13,
    label: 'Employee Signature',
  });

  const [adminSignatureData, setAdminSignatureData] = useState('');
  const [adminReply, setAdminReply] = useState('');
  const [isUploadingLh, setIsUploadingLh] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dragging state for coordinates
  const [draggingTarget, setDraggingTarget] = useState(null); // 'admin' | 'employee' | null
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });

  useEffect(() => {
    if (!isOpen) return;
    if (agreement) {
      setTitle(agreement.title || '');
      setEmployeeId(agreement.employee?._id || agreement.employee || '');
      setContent(agreement.content || DEFAULT_CONTENT);
      setLetterheadUrl(agreement.letterheadUrl || '');
      setContentPaddingTop(agreement.contentPaddingTop ?? 130);
      setContentPaddingBottom(agreement.contentPaddingBottom ?? 80);
      setContentPaddingX(agreement.contentPaddingX ?? 48);
      setAdminCoord(
        agreement.adminSignatureCoord || {
          x: 8,
          y: 78,
          width: 34,
          height: 13,
          label: 'Admin / Authorized Signatory',
        }
      );
      setEmployeeCoord(
        agreement.employeeSignatureCoord || {
          x: 58,
          y: 78,
          width: 34,
          height: 13,
          label: 'Employee Signature',
        }
      );
      setAdminSignatureData(agreement.adminSignature?.signatureData || '');
      setAdminReply('');
    } else {
      setTitle('Employee Non-Disclosure & Service Agreement');
      setEmployeeId(employees[0]?._id || '');
      setContent(DEFAULT_CONTENT);
      setLetterheadUrl(companyLetterhead || '');
      setContentPaddingTop(130);
      setContentPaddingBottom(80);
      setContentPaddingX(48);
      setAdminCoord({
        x: 8,
        y: 78,
        width: 34,
        height: 13,
        label: 'Admin / Authorized Signatory',
      });
      setEmployeeCoord({
        x: 58,
        y: 78,
        width: 34,
        height: 13,
        label: 'Employee Signature',
      });
      setAdminSignatureData('');
      setAdminReply('');
    }
  }, [agreement, isOpen, companyLetterhead]);

  useEffect(() => {
    if (isOpen && editorRef.current && editorRef.current.innerHTML !== content) {
      editorRef.current.innerHTML = content;
    }
  }, [isOpen, agreement]);

  // Pointer drag handling for placing the 2 coordinates on the A4 preview
  useEffect(() => {
    if (!draggingTarget) return;

    const handleMove = (e) => {
      const box = canvasBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const rawX = ((e.clientX - rect.left) / rect.width) * 100 - dragOffsetRef.current.dx;
      const rawY = ((e.clientY - rect.top) / rect.height) * 100 - dragOffsetRef.current.dy;

      if (draggingTarget === 'admin') {
        setAdminCoord((prev) => ({
          ...prev,
          x: Math.round(Math.max(0, Math.min(100 - prev.width, rawX)) * 10) / 10,
          y: Math.round(Math.max(0, Math.min(100 - prev.height, rawY)) * 10) / 10,
        }));
      } else {
        setEmployeeCoord((prev) => ({
          ...prev,
          x: Math.round(Math.max(0, Math.min(100 - prev.width, rawX)) * 10) / 10,
          y: Math.round(Math.max(0, Math.min(100 - prev.height, rawY)) * 10) / 10,
        }));
      }
    };

    const handleUp = () => setDraggingTarget(null);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingTarget]);

  // Auto-calculate scale so full A4 (794x1123) fits cleanly inside preview stage
  useEffect(() => {
    if (!isOpen) return;
    const stage = previewStageRef.current;
    if (!stage) return;

    const recalcScale = () => {
      const w = Math.max(240, stage.clientWidth - 16);
      const h = Math.max(320, stage.clientHeight - 16);
      const scaleW = w / 794;
      const scaleH = h / 1123;
      const best = Math.min(scaleW, scaleH, 1);
      setFitScale(Math.max(0.28, Math.round(best * 1000) / 1000));
    };

    recalcScale();
    const ro = new ResizeObserver(recalcScale);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [isOpen, zoomMode]);

  if (!isOpen) return null;

  const startDrag = (target, e) => {
    e.preventDefault();
    e.stopPropagation();
    const box = canvasBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;
    const coord = target === 'admin' ? adminCoord : employeeCoord;
    dragOffsetRef.current = { dx: clickX - coord.x, dy: clickY - coord.y };
    setDraggingTarget(target);
  };

  const execCmd = (command, val = null) => {
    document.execCommand(command, false, val);
    if (editorRef.current) {
      setContent(editorRef.current.innerHTML);
    }
  };

  const insertPlaceholder = (tag) => {
    if (editorRef.current) {
      editorRef.current.focus();
      document.execCommand('insertText', false, ` ${tag} `);
      setContent(editorRef.current.innerHTML);
    }
  };

  const handleUploadLetterhead = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLh(true);
    try {
      const formData = new FormData();
      formData.append('letterhead', file);
      const { data } = await api.post('/agreements/upload-letterhead', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data?.url) {
        setLetterheadUrl(data.url);
        toast.success('Company letterhead background uploaded!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload letterhead');
    } finally {
      setIsUploadingLh(false);
    }
  };

  const selectedEmp = employees.find((u) => String(u._id) === String(employeeId));

  // Live preview substitution
  const previewRenderedHtml = (() => {
    let html = content || '';
    const map = {
      employee_name: selectedEmp?.name || '{{employee_name}}',
      employee_email: selectedEmp?.email || '{{employee_email}}',
      employee_id: selectedEmp?.employeeId || '{{employee_id}}',
      designation: selectedEmp?.designation || selectedEmp?.role || '{{designation}}',
      department: selectedEmp?.department || '{{department}}',
      company_name: companyName || 'Company',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
    Object.entries(map).forEach(([k, v]) => {
      html = html.replace(new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`, 'gi'), v);
    });
    return html;
  })();

  const handleSaveOrSend = async (actionType) => {
    if (!title.trim()) return toast.error('Agreement title is required');
    if (!employeeId) return toast.error('Please select an employee');
    if (actionType === 'send' && !adminSignatureData) {
      return toast.error('Admin signature is required before sending to employee!');
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        content,
        employeeId,
        letterheadUrl,
        contentPaddingTop: Number(contentPaddingTop),
        contentPaddingBottom: Number(contentPaddingBottom),
        contentPaddingX: Number(contentPaddingX),
        adminSignatureCoord: adminCoord,
        employeeSignatureCoord: employeeCoord,
        adminSignatureData,
        adminReply,
        action: actionType,
      };

      const res = agreement?._id
        ? await api.put(`/agreements/${agreement._id}`, payload)
        : await api.post('/agreements', payload);

      toast.success(res.data?.message || 'Saved successfully!');
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save agreement');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openObjections = (agreement?.objections || []).filter((o) => o.status === 'Open');

  const activeScale =
    zoomMode === 'fit' ? fitScale : zoomMode === '75' ? 0.75 : 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-7xl w-full h-[94vh] max-h-[94vh] flex flex-col overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {agreement ? 'Edit Agreement & Signature Coordinates' : 'Create Agreement with Company Letterhead'}
            </h2>
            <p className="text-xs text-slate-500">
              Upload company letterhead background, drag the 2 signature coordinates, sign as Admin &amp; send to employee.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <HiOutlineXMark className="w-6 h-6" />
          </button>
        </div>

        {/* Main 2-Column Studio */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT PANEL: Editor, Letterhead, Coordinates & Admin Sign */}
          <div className="lg:col-span-6 p-4 sm:p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-slate-200 lg:h-full lg:overflow-y-auto">
            {/* Employee Objection Alert Banner if any */}
            {openObjections.length > 0 && (
              <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs">
                  <HiOutlineExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Employee Raised Objection ({openObjections.length})</span>
                </div>
                {openObjections.map((obj, idx) => (
                  <div key={idx} className="text-xs bg-white p-2.5 rounded-lg border border-amber-200 text-slate-800">
                    <div className="font-bold text-amber-900">{obj.raisedByName}:</div>
                    <p className="mt-0.5">{obj.message}</p>
                  </div>
                ))}
                <div>
                  <label className="block text-[11px] font-bold text-amber-900 mb-1">
                    Admin Resolution Note (sent to employee when re-sending)
                  </label>
                  <input
                    type="text"
                    value={adminReply}
                    onChange={(e) => setAdminReply(e.target.value)}
                    placeholder="e.g. Updated clause 2 as requested. Please review & sign."
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-amber-300 bg-white"
                  />
                </div>
              </div>
            )}

            {/* Title & Target Employee */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">Agreement Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Employment & NDA Agreement"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">Send To Employee *</label>
                <select
                  value={employeeId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setEmployeeId(id);
                    const emp = employees.find((u) => String(u._id) === String(id));
                    if (emp) {
                      setEmployeeCoord((prev) => ({
                        ...prev,
                        label: `${emp.name} (Employee Sign)`,
                      }));
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">-- Select Recipient --</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.company?.name ? `${emp.company.name} • ` : ''}{emp.role || 'Staff'} • {emp.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Background Letterhead Upload & Margins */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-slate-800">
                  <HiOutlinePhoto className="w-4 h-4 text-indigo-600" />
                  <span>Company Letterhead Background</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                    <HiOutlineArrowUpTray className="w-3.5 h-3.5" />
                    <span>{isUploadingLh ? 'Uploading...' : 'Upload Letterhead'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadLetterhead}
                      disabled={isUploadingLh}
                    />
                  </label>
                  {companyLetterhead && letterheadUrl !== companyLetterhead && (
                    <button
                      type="button"
                      onClick={() => setLetterheadUrl(companyLetterhead)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
                    >
                      Use Default Letterhead
                    </button>
                  )}
                  {letterheadUrl && (
                    <button
                      type="button"
                      onClick={() => setLetterheadUrl('')}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Remove Background Letterhead"
                    >
                      <HiOutlineTrash className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Padding adjustments so text aligns cleanly inside letterhead header/footer */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">
                    Top Margin ({contentPaddingTop}px)
                  </label>
                  <input
                    type="range"
                    min="30"
                    max="300"
                    value={contentPaddingTop}
                    onChange={(e) => setContentPaddingTop(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">
                    Bottom Margin ({contentPaddingBottom}px)
                  </label>
                  <input
                    type="range"
                    min="20"
                    max="250"
                    value={contentPaddingBottom}
                    onChange={(e) => setContentPaddingBottom(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase">
                    Side Margin ({contentPaddingX}px)
                  </label>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    value={contentPaddingX}
                    onChange={(e) => setContentPaddingX(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            </div>

            {/* Rich Text Agreement Editor */}
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold text-slate-800">Agreement Body Content</label>
                <div className="flex flex-wrap items-center gap-1">
                  {['{{employee_name}}', '{{designation}}', '{{company_name}}', '{{date}}'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertPlaceholder(tag)}
                      className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-mono text-[10px] font-bold border border-indigo-200 cursor-pointer"
                    >
                      +{tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 bg-slate-50 border-b border-slate-200">
                  <button type="button" onClick={() => execCmd('bold')} className="px-2 py-1 rounded hover:bg-slate-200 font-bold cursor-pointer">B</button>
                  <button type="button" onClick={() => execCmd('italic')} className="px-2 py-1 rounded hover:bg-slate-200 italic cursor-pointer">I</button>
                  <button type="button" onClick={() => execCmd('underline')} className="px-2 py-1 rounded hover:bg-slate-200 underline cursor-pointer">U</button>
                  <span className="text-slate-300">|</span>
                  <button type="button" onClick={() => execCmd('formatBlock', 'H2')} className="px-2 py-1 rounded hover:bg-slate-200 font-bold cursor-pointer">H2</button>
                  <button type="button" onClick={() => execCmd('formatBlock', 'P')} className="px-2 py-1 rounded hover:bg-slate-200 cursor-pointer">P</button>
                  <span className="text-slate-300">|</span>
                  <button type="button" onClick={() => execCmd('insertUnorderedList')} className="px-2 py-1 rounded hover:bg-slate-200 cursor-pointer">• List</button>
                  <button type="button" onClick={() => execCmd('insertOrderedList')} className="px-2 py-1 rounded hover:bg-slate-200 cursor-pointer">1. List</button>
                  <span className="text-slate-300">|</span>
                  <button type="button" onClick={() => execCmd('justifyLeft')} className="px-2 py-1 rounded hover:bg-slate-200 cursor-pointer">Left</button>
                  <button type="button" onClick={() => execCmd('justifyCenter')} className="px-2 py-1 rounded hover:bg-slate-200 cursor-pointer">Center</button>
                </div>
                <div
                  ref={editorRef}
                  contentEditable
                  onInput={(e) => setContent(e.currentTarget.innerHTML)}
                  className="min-h-[170px] max-h-[260px] overflow-y-auto p-3 text-xs leading-relaxed focus:outline-none prose prose-sm max-w-none"
                />
              </div>
            </div>

            {/* 2 Signature Coordinates Fine-Tuning */}
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                  <HiOutlineArrowsPointingOut className="w-4 h-4 text-indigo-600" />
                  2 Signature Coordinates (Drag boxes on A4 Preview →)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Coordinate 1: Admin */}
                <div className="p-2.5 rounded-lg bg-white border border-indigo-200 space-y-1.5">
                  <div className="font-bold text-indigo-700 text-[11px]">
                    Coordinate 1: Admin Sign ({Math.round(adminCoord.x)}%, {Math.round(adminCoord.y)}%)
                  </div>
                  <input
                    type="text"
                    value={adminCoord.label}
                    onChange={(e) => setAdminCoord({ ...adminCoord, label: e.target.value })}
                    placeholder="Admin Signatory Label"
                    className="w-full px-2 py-1 rounded border border-slate-200 text-[11px]"
                  />
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <label>
                      X: {Math.round(adminCoord.x)}%
                      <input
                        type="range"
                        min="0"
                        max={100 - adminCoord.width}
                        value={adminCoord.x}
                        onChange={(e) => setAdminCoord({ ...adminCoord, x: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </label>
                    <label>
                      Y: {Math.round(adminCoord.y)}%
                      <input
                        type="range"
                        min="0"
                        max={100 - adminCoord.height}
                        value={adminCoord.y}
                        onChange={(e) => setAdminCoord({ ...adminCoord, y: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </label>
                  </div>
                </div>

                {/* Coordinate 2: Employee */}
                <div className="p-2.5 rounded-lg bg-white border border-emerald-200 space-y-1.5">
                  <div className="font-bold text-emerald-700 text-[11px]">
                    Coordinate 2: Employee Sign ({Math.round(employeeCoord.x)}%, {Math.round(employeeCoord.y)}%)
                  </div>
                  <input
                    type="text"
                    value={employeeCoord.label}
                    onChange={(e) => setEmployeeCoord({ ...employeeCoord, label: e.target.value })}
                    placeholder="Employee Signatory Label"
                    className="w-full px-2 py-1 rounded border border-slate-200 text-[11px]"
                  />
                  <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                    <label>
                      X: {Math.round(employeeCoord.x)}%
                      <input
                        type="range"
                        min="0"
                        max={100 - employeeCoord.width}
                        value={employeeCoord.x}
                        onChange={(e) => setEmployeeCoord({ ...employeeCoord, x: Number(e.target.value) })}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                    <label>
                      Y: {Math.round(employeeCoord.y)}%
                      <input
                        type="range"
                        min="0"
                        max={100 - employeeCoord.height}
                        value={employeeCoord.y}
                        onChange={(e) => setEmployeeCoord({ ...employeeCoord, y: Number(e.target.value) })}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Admin Signature Pad */}
            <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-indigo-950">
                  Admin Signature (Sign before sending to Employee) *
                </span>
                {adminSignatureData && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                    <HiOutlineCheckCircle className="w-3.5 h-3.5" /> Signed Ready
                  </span>
                )}
              </div>
              <SignaturePad
                value={adminSignatureData}
                onChange={setAdminSignatureData}
                signerName={currentUser?.name || 'Admin'}
                accent="indigo"
              />
            </div>
          </div>

          {/* RIGHT PANEL: Interactive A4 Letterhead & Draggable Signature Coordinates Canvas */}
          <div className="lg:col-span-6 bg-slate-200/85 p-3 sm:p-4 flex flex-col lg:h-full min-h-[520px] overflow-hidden">
            {/* A4 Size & Zoom Controls Bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-700 shrink-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-white font-mono text-[10px]">
                  A4 • 210 × 297 mm
                </span>
                <span className="text-slate-600 hidden sm:inline">
                  Drag the 2 signature boxes directly on page
                </span>
              </div>

              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-300 shadow-2xs">
                {[
                  { id: 'fit', label: `Fit A4 (${Math.round(fitScale * 100)}%)` },
                  { id: '75', label: '75%' },
                  { id: '100', label: '100%' },
                ].map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoomMode(z.id)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer transition-colors ${
                      zoomMode === z.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Fitted A4 Viewport Stage */}
            <div
              ref={previewStageRef}
              className={`flex-1 min-h-0 w-full flex justify-center ${
                zoomMode === 'fit' ? 'items-center overflow-hidden' : 'items-start overflow-auto'
              }`}
            >
              <div
                style={{
                  width: `${Math.round(794 * activeScale)}px`,
                  height: `${Math.round(1123 * activeScale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  ref={canvasBoxRef}
                  className="relative w-[794px] h-[1123px] bg-white shadow-2xl border border-slate-400/70 overflow-hidden select-none origin-top-left"
                  style={{
                    transform: `scale(${activeScale})`,
                    ...(letterheadUrl
                      ? {
                          backgroundImage: `url('${letterheadUrl}')`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'center',
                        }
                      : {}),
                  }}
                >
                  {/* Exact 794x1123 A4 Content Layer */}
                  <div
                    className="relative z-10 text-slate-900 font-serif"
                    style={{
                      paddingTop: `${contentPaddingTop}px`,
                      paddingBottom: `${contentPaddingBottom}px`,
                      paddingLeft: `${contentPaddingX}px`,
                      paddingRight: `${contentPaddingX}px`,
                    }}
                  >
                    <h3 className="text-xl font-extrabold text-center uppercase tracking-wide mb-1">
                      {title || 'Agreement Title'}
                    </h3>
                    <div className="text-xs font-sans text-center text-slate-500 pb-2 mb-4 border-b border-slate-300/60">
                      Prepared for: <strong>{selectedEmp?.name || 'Select Employee'}</strong>
                    </div>
                    <div
                      className="text-sm leading-relaxed text-justify space-y-2.5"
                      dangerouslySetInnerHTML={{ __html: previewRenderedHtml }}
                    />
                  </div>

                  {/* Draggable Coordinate 1: Admin Signature */}
                  <div
                    onPointerDown={(e) => startDrag('admin', e)}
                    style={{
                      left: `${adminCoord.x}%`,
                      top: `${adminCoord.y}%`,
                      width: `${adminCoord.width}%`,
                      height: `${adminCoord.height}%`,
                    }}
                    className="absolute z-20 border-2 border-dashed border-indigo-600 bg-indigo-50/80 rounded-lg p-2.5 flex flex-col justify-end cursor-move shadow-sm hover:bg-indigo-100/85 transition-colors touch-none"
                  >
                    <span className="absolute -top-3 left-2 px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                      1. Admin Sign (Drag)
                    </span>
                    {adminSignatureData ? (
                      <img
                        src={adminSignatureData}
                        alt="Admin Signature"
                        className="max-h-16 w-full object-contain object-left pointer-events-none"
                      />
                    ) : (
                      <span className="text-xs text-indigo-700 italic pointer-events-none">
                        Admin signs here...
                      </span>
                    )}
                    <div className="border-t border-indigo-400 pt-1 text-[11px] font-sans font-bold text-indigo-950 truncate pointer-events-none">
                      {adminCoord.label || 'Admin Signatory'}
                    </div>
                  </div>

                  {/* Draggable Coordinate 2: Employee Signature */}
                  <div
                    onPointerDown={(e) => startDrag('employee', e)}
                    style={{
                      left: `${employeeCoord.x}%`,
                      top: `${employeeCoord.y}%`,
                      width: `${employeeCoord.width}%`,
                      height: `${employeeCoord.height}%`,
                    }}
                    className="absolute z-20 border-2 border-dashed border-emerald-600 bg-emerald-50/80 rounded-lg p-2.5 flex flex-col justify-end cursor-move shadow-sm hover:bg-emerald-100/85 transition-colors touch-none"
                  >
                    <span className="absolute -top-3 left-2 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                      2. Employee Sign (Drag)
                    </span>
                    <span className="text-xs text-emerald-700 italic pointer-events-none">
                      Employee 1-time sign box
                    </span>
                    <div className="border-t border-emerald-400 pt-1 text-[11px] font-sans font-bold text-emerald-950 truncate pointer-events-none">
                      {employeeCoord.label || 'Employee Signature'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500">
            Note: Once employee signs once, agreement becomes permanently locked.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSaveOrSend(agreement ? 'save' : 'draft')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer disabled:opacity-50"
            >
              <HiOutlineBookmark className="w-4 h-4" />
              Save Draft
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSaveOrSend('send')}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer disabled:opacity-50"
            >
              <HiOutlinePaperAirplane className="w-4 h-4" />
              {isSubmitting ? 'Sending...' : 'Sign & Send to Employee'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgreementCanvasEditor;

