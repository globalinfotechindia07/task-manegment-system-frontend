import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../../api/axios';
import { API_BASE_URL } from '../../../config';
import QuillEditor from '../../../components/common/QuillEditor';
import {
  HiOutlineDocumentText,
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlinePaperAirplane,
  HiOutlinePrinter,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineClock,
  HiOutlineCurrencyRupee,
  HiOutlineBuildingOffice2,
  HiOutlineUser,
  HiOutlineCalendarDays,
  HiOutlineBriefcase,
  HiOutlineCog6Tooth,
  HiOutlineXMark,
  HiOutlineSparkles,
  HiOutlineArrowsRightLeft,
  HiOutlinePhoto,
  HiOutlineArrowDownTray,
} from 'react-icons/hi2';

const STEPPER_STEPS = [
  { id: 'candidate', number: 1, title: 'Employee Details', subtitle: 'User & role' },
  { id: 'salary', number: 2, title: 'Salary Details', subtitle: 'CTC & breakup' },
  { id: 'terms', number: 3, title: 'Letterhead & Content', subtitle: 'Quill multi-page' },
  { id: 'review', number: 4, title: 'Preview & Send', subtitle: 'A4 PDF & email' },
];

const PAGE_BREAK_MARKER = '<hr data-page-break="true" />';

const splitContentPages = (html) => {
  if (!html || !String(html).trim()) return [''];
  const parts = String(html).split(/<hr[^>]*>/gi);
  return parts.length > 0 ? parts : [''];
};

const isPdfLetterhead = (url, file) => {
  if (file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name))) {
    return true;
  }
  return Boolean(url && /\.pdf(\?.*)?$/i.test(url));
};

const A4PageSheet = ({
  sheetRef = null,
  useLetterhead,
  letterheadUrl,
  isPdf,
  headerHeight = 130,
  footerHeight = 80,
  companyName,
  companyAddress,
  companyGst,
  companyCin,
  compact = false,
  pageNumber = 1,
  totalPages = 1,
  children,
}) => {
  const hasBackdrop = Boolean(useLetterhead && letterheadUrl);
  const scale = compact ? 0.68 : 1;
  const topPad = hasBackdrop ? `${Math.round((headerHeight || 130) * scale)}px` : compact ? '18px' : '28px';
  const bottomPad = hasBackdrop ? `${Math.round((footerHeight || 80) * scale)}px` : compact ? '18px' : '28px';
  const isLastPage = pageNumber >= totalPages;

  return (
    <div
      ref={sheetRef}
      className={`bg-white w-full shadow-md relative overflow-hidden flex flex-col justify-between text-slate-800 border border-slate-200 ${compact
        ? 'max-w-[540px] min-h-[760px] text-[11px] leading-relaxed'
        : 'max-w-[794px] min-h-[1123px] rounded-sm text-[13px] leading-relaxed print:border-none print:shadow-none print:m-0 print:w-full print:min-h-[297mm] print:rounded-none'
        } ${!isLastPage ? 'print:break-after-page' : ''}`}
      style={{
        backgroundImage: hasBackdrop && !isPdf ? `url("${letterheadUrl}")` : 'none',
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
      }}
    >
      {hasBackdrop && isPdf && (
        <iframe
          title={`A4 PDF Letterhead Page ${pageNumber}`}
          src={`${letterheadUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
          className="absolute inset-0 w-full h-full border-0 pointer-events-none z-0"
        />
      )}

      {!hasBackdrop && (
        <div
          className={`relative z-10 border-b-2 border-indigo-600 flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50/20 ${compact ? 'p-4' : 'p-8'
            }`}
        >
          <div>
            <h2 className={`${compact ? 'text-sm' : 'text-2xl'} font-black text-slate-900 tracking-tight`}>
              {companyName || 'GLOBAL INFOTECH INDIA'}
            </h2>
            <p className={`${compact ? 'text-[10px]' : 'text-xs'} text-slate-500 mt-0.5 max-w-md`}>
              {companyAddress || 'Corporate Headquarters, IT Park'}
            </p>
            {!compact && (
              <p className="text-[11px] text-slate-400 mt-0.5">
                GSTIN: {companyGst || '27AABCU9603R1ZM'} | CIN: {companyCin || 'U72900MH2026PTC123456'}
              </p>
            )}
          </div>
          <div
            className={`${compact ? 'w-9 h-9 text-xs' : 'w-14 h-14 text-xl'
              } rounded-xl bg-indigo-600 text-white flex items-center justify-center font-extrabold shadow-sm shrink-0`}
          >
            {(companyName || 'GI').slice(0, 2).toUpperCase()}
          </div>
        </div>
      )}

      <div
        className={`relative z-10 flex-1 flex flex-col justify-between ${compact ? 'px-6' : 'px-8 sm:px-12'}`}
        style={{ paddingTop: topPad, paddingBottom: bottomPad }}
      >
        <div className="flex-1 flex flex-col justify-between">{children}</div>
        {totalPages > 1 && (
          <div className="pt-2 text-right text-[10px] text-slate-400 font-mono">
            Page {pageNumber} of {totalPages}
          </div>
        )}
      </div>

      {!hasBackdrop && isLastPage && (
        <div className="relative z-10 p-3 border-t border-slate-200 text-center text-[10px] text-slate-400 bg-slate-50">
          This document is digitally verified and issued on behalf of {companyName || 'Company Management'}.
        </div>
      )}
    </div>
  );
};

const OfferLettersPage = () => {
  const queryClient = useQueryClient();
  const printRef = useRef(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null); // null = new, object = edit
  const [previewOffer, setPreviewOffer] = useState(null); // offer object to preview on letterhead

  // Form State
  const [editorTab, setEditorTab] = useState('candidate'); // 'candidate' | 'salary' | 'terms' | 'review'
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [letterheadFile, setLetterheadFile] = useState(null);
  const [letterheadPreview, setLetterheadPreview] = useState('');
  const [removeLetterheadImage, setRemoveLetterheadImage] = useState(false);
  const [saveAsCompanyLetterhead, setSaveAsCompanyLetterhead] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [formData, setFormData] = useState({
    userId: '',
    candidateName: '',
    candidateEmail: '',
    candidatePhone: '',
    candidateAddress: '',
    designation: '',
    department: 'Engineering',
    employmentType: 'Full-Time',
    workLocation: 'Office - Headquarters',
    joiningDate: '',
    expiryDate: '',
    probationPeriodMonths: 3,
    salaryStructureId: '',
    annualCTC: 600000,
    monthlyGross: 50000,
    netMonthlyTakeHome: 45000,
    salaryBreakup: [],
    termsAndConditions: '',
    customNotes: '',
    customContent: '',
    letterheadHeaderHeight: 130,
    letterheadFooterHeight: 80,
    useLetterhead: true,
    includeSignAndSeal: true,
    status: 'Draft',
  });

  // ===================== QUERIES =====================

  // 1. Fetch Company Letterhead & Profile
  const { data: companyLetterheadData } = useQuery({
    queryKey: ['companyLetterhead'],
    queryFn: async () => {
      const { data } = await api.get('/companies/letterhead');
      return data;
    },
  });

  // 2. Fetch Available Salary Structure Packages
  const { data: salaryStructures = [] } = useQuery({
    queryKey: ['salaryStructures'],
    queryFn: async () => {
      const { data } = await api.get('/payroll/structures');
      return Array.isArray(data) ? data : [];
    },
  });

  // 2b. Fetch Company Users / Staff for Particular User selection
  const { data: companyUsers = [] } = useQuery({
    queryKey: ['offerLetterUsers'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return Array.isArray(data) ? data : (data?.users || []);
    },
  });

  // 3. Fetch Offer Letters
  const {
    data: offerData,
    isLoading: loadingOffers,
    refetch: refetchOffers,
  } = useQuery({
    queryKey: ['offerLetters', statusFilter, searchTerm],
    queryFn: async () => {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const { data } = await api.get('/offer-letters', { params });
      return data;
    },
  });

  const offers = offerData?.offers || [];
  const stats = offerData?.stats || { total: 0, draft: 0, sent: 0, accepted: 0, rejected: 0, totalCTC: 0 };

  // ===================== SALARY CALCULATION HELPER =====================
  const calculateBreakup = (plan, ctcVal) => {
    const annualVal = parseFloat(ctcVal) || 0;
    const monthlyVal = annualVal > 0 ? annualVal / 12 : 0;

    if (!plan || !Array.isArray(plan.components) || plan.components.length === 0) {
      // Basic 50-40-10 fallback
      const basicM = monthlyVal * 0.5;
      const hraM = basicM * 0.4;
      const splM = Math.max(0, monthlyVal - basicM - hraM);
      const pfM = Math.round(basicM * 0.12);
      const ptM = 200;
      const netM = Math.round(monthlyVal - pfM - ptM);

      return {
        monthlyGross: Math.round(monthlyVal),
        netMonthlyTakeHome: Math.max(0, netM),
        breakup: [
          { name: 'Basic Salary', type: 'Earning', calculationType: 'PercentageOfCTC', value: 50, monthlyAmount: Math.round(basicM), annualAmount: Math.round(basicM * 12) },
          { name: 'House Rent Allowance (HRA)', type: 'Earning', calculationType: 'PercentageOfBasic', value: 40, monthlyAmount: Math.round(hraM), annualAmount: Math.round(hraM * 12) },
          { name: 'Special Allowance', type: 'Earning', calculationType: 'Fixed', value: splM, monthlyAmount: Math.round(splM), annualAmount: Math.round(splM * 12) },
          { name: 'Employee PF (12%)', type: 'Deduction', calculationType: 'PercentageOfBasic', value: 12, monthlyAmount: Math.round(pfM), annualAmount: Math.round(pfM * 12) },
          { name: 'Professional Tax (PT)', type: 'Deduction', calculationType: 'Fixed', value: 200, monthlyAmount: ptM, annualAmount: ptM * 12 },
        ],
      };
    }

    // Dynamic from plan
    let basicMonthly = 0;
    const basicComp = plan.components.find(
      (c) => c.type === 'Earning' && (c.name.toLowerCase().includes('basic') || c.key === 'basic')
    );
    if (basicComp) {
      if (basicComp.calculationType === 'PercentageOfCTC') {
        basicMonthly = (monthlyVal * (basicComp.value || 0)) / 100;
      } else {
        basicMonthly = basicComp.value || 0;
      }
    } else {
      basicMonthly = monthlyVal * 0.5;
    }

    let totalEarningsMonthly = 0;
    let totalDeductionsMonthly = 0;

    const breakup = plan.components.map((c) => {
      let mAmount = 0;
      if (c.calculationType === 'PercentageOfCTC') {
        mAmount = (monthlyVal * (c.value || 0)) / 100;
      } else if (c.calculationType === 'PercentageOfBasic') {
        mAmount = (basicMonthly * (c.value || 0)) / 100;
      } else {
        mAmount = c.value || 0;
      }

      mAmount = Math.round(mAmount);
      const aAmount = Math.round(mAmount * 12);

      if (c.type === 'Earning') totalEarningsMonthly += mAmount;
      if (c.type === 'Deduction') totalDeductionsMonthly += mAmount;

      return {
        name: c.name,
        type: c.type,
        calculationType: c.calculationType,
        value: c.value,
        monthlyAmount: mAmount,
        annualAmount: aAmount,
      };
    });

    if (totalEarningsMonthly === 0) totalEarningsMonthly = monthlyVal;
    const netM = Math.max(0, Math.round(totalEarningsMonthly - totalDeductionsMonthly));

    return {
      monthlyGross: Math.round(totalEarningsMonthly),
      netMonthlyTakeHome: netM,
      breakup,
    };
  };

  // When Salary Plan or Annual CTC changes in form
  const handleSalaryOrPlanChange = (planId, ctcVal) => {
    const targetPlan = salaryStructures.find((p) => p._id === planId) || null;
    const calc = calculateBreakup(targetPlan, ctcVal);
    setFormData((prev) => ({
      ...prev,
      salaryStructureId: planId,
      annualCTC: Number(ctcVal) || 0,
      monthlyGross: calc.monthlyGross,
      netMonthlyTakeHome: calc.netMonthlyTakeHome,
      salaryBreakup: calc.breakup,
    }));
  };

  // Build Default Rich-Text Offer Letter HTML for Quill
  const buildDefaultOfferHtml = (data, compName) => {
    const companyTitle = compName || companyLetterheadData?.name || 'the Company';
    const candidate = data?.candidateName || '[Candidate Name]';
    const role = data?.designation || '[Designation]';
    const dept = data?.department || 'General';
    const loc = data?.workLocation || 'Office - Headquarters';
    const empType = data?.employmentType || 'Full-Time';
    const probation = data?.probationPeriodMonths || 3;
    const joinStr = data?.joiningDate
      ? new Date(data.joiningDate).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
      : '[Joining Date]';

    return `<p>Dear <strong>${candidate}</strong>,</p><p>We are delighted to offer you employment with <strong>${companyTitle}</strong> as <strong>${role}</strong> in the <strong>${dept}</strong> department. We believe that your skills and background make you a valuable addition to our team.</p><p>Your scheduled date of joining will be <strong>${joinStr}</strong>, and your working location will be <strong>${loc}</strong> on a <strong>${empType}</strong> basis. You will undergo a probationary period of <strong>${probation} months</strong>.</p><p>Please sign and return a duplicate copy of this letter as a token of your acceptance.</p>`;
  };

  // Auto-fill Candidate Details when a Particular User is selected
  const handleSelectParticularUser = (selectedUserId) => {
    if (!selectedUserId) {
      setFormData((prev) => ({ ...prev, userId: '' }));
      return;
    }
    const matched = companyUsers.find((u) => u._id === selectedUserId);
    if (!matched) return;

    setFormData((prev) => {
      const updated = {
        ...prev,
        userId: matched._id,
        candidateName: matched.name || prev.candidateName,
        candidateEmail: matched.email || prev.candidateEmail,
        candidatePhone: matched.phone || prev.candidatePhone || '',
        designation: matched.designation || matched.role || prev.designation,
        department: matched.department || prev.department,
      };
      if (!prev.customContent || !prev.customContent.replace(/<[^>]*>/g, '').trim()) {
        updated.customContent = buildDefaultOfferHtml(updated, companyLetterheadData?.name);
      }
      return updated;
    });
  };

  // Multi-Page Quill Helpers
  const contentPages = splitContentPages(formData.customContent);
  const safeActivePageIndex = Math.min(activePageIndex, Math.max(contentPages.length - 1, 0));

  const handlePageContentChange = (pageIdx, pageHtml) => {
    const updated = [...contentPages];
    updated[pageIdx] = pageHtml;
    setFormData((prev) => ({
      ...prev,
      customContent: updated.join(PAGE_BREAK_MARKER),
    }));
  };

  const handleAddPage = () => {
    const nextPages = [...contentPages, '<p>Additional terms, roles, or schedule details...</p>'];
    setFormData((prev) => ({
      ...prev,
      customContent: nextPages.join(PAGE_BREAK_MARKER),
    }));
    setActivePageIndex(nextPages.length - 1);
  };

  const handleRemovePage = (pageIdx) => {
    if (contentPages.length <= 1) return;
    const nextPages = contentPages.filter((_, idx) => idx !== pageIdx);
    setFormData((prev) => ({
      ...prev,
      customContent: nextPages.join(PAGE_BREAK_MARKER),
    }));
    setActivePageIndex((prevIdx) => Math.max(0, Math.min(prevIdx, nextPages.length - 1)));
  };

  // Handle A4 Letterhead Image or PDF Selection
  const handleLetterheadFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isImage && !isPdf) {
      toast.error('Please upload an Image (PNG, JPG, WEBP) or PDF file for the A4 letterhead');
      return;
    }
    setLetterheadFile(file);
    setLetterheadPreview(URL.createObjectURL(file));
    setRemoveLetterheadImage(false);
    setFormData((prev) => ({ ...prev, useLetterhead: true }));
  };

  // Open Form for New Offer
  const handleOpenNew = () => {
    setEditingOffer(null);
    setLetterheadFile(null);
    setLetterheadPreview('');
    setRemoveLetterheadImage(false);
    setSaveAsCompanyLetterhead(false);

    const defaultPlan = salaryStructures.find((p) => p.isDefault) || salaryStructures[0] || null;
    const initialCTC = 600000;
    const calc = calculateBreakup(defaultPlan, initialCTC);
    const defaultJoining = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const initialData = {
      userId: '',
      candidateName: '',
      candidateEmail: '',
      candidatePhone: '',
      candidateAddress: '',
      designation: '',
      department: 'Engineering',
      employmentType: 'Full-Time',
      workLocation: 'Office - Headquarters',
      joiningDate: defaultJoining,
      expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      probationPeriodMonths: 3,
      salaryStructureId: defaultPlan?._id || '',
      annualCTC: initialCTC,
      monthlyGross: calc.monthlyGross,
      netMonthlyTakeHome: calc.netMonthlyTakeHome,
      salaryBreakup: calc.breakup,
      termsAndConditions: companyLetterheadData?.letterhead?.defaultOfferTerms || '',
      customNotes: '',
      customContent: '',
      letterheadHeaderHeight: companyLetterheadData?.letterhead?.headerHeight || 130,
      letterheadFooterHeight: companyLetterheadData?.letterhead?.footerHeight || 80,
      useLetterhead: true,
      includeSignAndSeal: true,
      status: 'Draft',
    };
    initialData.customContent = buildDefaultOfferHtml(initialData, companyLetterheadData?.name);

    setFormData(initialData);
    setActivePageIndex(0);
    setEditorTab('candidate');
    setIsEditorOpen(true);
  };

  // Open Form for Editing Existing Offer
  const handleOpenEdit = (offer) => {
    setEditingOffer(offer);
    setLetterheadFile(null);
    setLetterheadPreview(offer.letterheadUrl ? getFullImgUrl(offer.letterheadUrl) : '');
    setRemoveLetterheadImage(false);
    setSaveAsCompanyLetterhead(false);

    const editData = {
      userId: offer.user?._id || offer.user || '',
      candidateName: offer.candidateName || '',
      candidateEmail: offer.candidateEmail || '',
      candidatePhone: offer.candidatePhone || '',
      candidateAddress: offer.candidateAddress || '',
      designation: offer.designation || '',
      department: offer.department || 'General',
      employmentType: offer.employmentType || 'Full-Time',
      workLocation: offer.workLocation || 'Office - Headquarters',
      joiningDate: offer.joiningDate ? offer.joiningDate.split('T')[0] : '',
      expiryDate: offer.expiryDate ? offer.expiryDate.split('T')[0] : '',
      probationPeriodMonths: offer.probationPeriodMonths || 3,
      salaryStructureId: offer.salaryStructure?._id || offer.salaryStructure || '',
      annualCTC: offer.annualCTC || 0,
      monthlyGross: offer.monthlyGross || 0,
      netMonthlyTakeHome: offer.netMonthlyTakeHome || 0,
      salaryBreakup: offer.salaryBreakup || [],
      termsAndConditions: offer.termsAndConditions || '',
      customNotes: offer.customNotes || '',
      customContent: offer.customContent || buildDefaultOfferHtml(offer, offer.company?.name || companyLetterheadData?.name),
      letterheadHeaderHeight: offer.letterheadHeaderHeight || letterheadSettings.headerHeight || 130,
      letterheadFooterHeight: offer.letterheadFooterHeight || letterheadSettings.footerHeight || 80,
      useLetterhead: offer.useLetterhead !== undefined ? offer.useLetterhead : true,
      includeSignAndSeal: offer.includeSignAndSeal !== undefined ? offer.includeSignAndSeal : true,
      status: offer.status || 'Draft',
    };
    setFormData(editData);
    setActivePageIndex(0);
    setEditorTab('candidate');
    setIsEditorOpen(true);
  };

  // Download Offer Letter PDF from backend (matches A4 preview + letterhead)
  const [downloadingPdfId, setDownloadingPdfId] = useState(null);
  const handleDownloadPdf = async (offerId, offerNumber = 'OfferLetter') => {
    if (!offerId) return;
    setDownloadingPdfId(offerId);
    try {
      const response = await api.get(`/offer-letters/${offerId}/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `OfferLetter-${String(offerNumber).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success('Offer letter PDF downloaded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to download PDF');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  // Save Mutation (Create or Update, optionally Send Email or Download PDF right after)
  const saveMutation = useMutation({
    mutationFn: async ({ fd, action = 'save' }) => {
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      const { data } = editingOffer
        ? await api.put(`/offer-letters/${editingOffer._id}`, fd, config)
        : await api.post('/offer-letters', fd, config);

      if (action === 'send' && data?.offer?._id) {
        const emailRes = await api.post(`/offer-letters/${data.offer._id}/send-email`);
        return {
          ...data,
          action,
          offer: { ...data.offer, status: 'Sent', sentAt: emailRes.data?.sentAt || new Date().toISOString() },
        };
      }
      return { ...data, action };
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries(['offerLetters']);
      if (saveAsCompanyLetterhead) {
        queryClient.invalidateQueries(['companyLetterhead']);
      }
      if (data.action === 'send') {
        toast.success(editingOffer ? 'Offer letter updated & PDF sent to candidate!' : 'Offer letter created & PDF sent to candidate!');
        setIsEditorOpen(false);
      } else if (data.action === 'download' && data.offer?._id) {
        toast.success(editingOffer ? 'Offer updated — downloading PDF...' : 'Offer created — downloading PDF...');
        setEditingOffer(data.offer);
        await handleDownloadPdf(data.offer._id, data.offer.offerNumber);
      } else {
        toast.success(editingOffer ? 'Offer letter updated successfully' : 'Offer letter saved as draft');
        setIsEditorOpen(false);
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save offer letter');
    },
  });

  const validateStep = (stepId) => {
    if (stepId === 'candidate') {
      if (!formData.candidateName.trim() || !formData.candidateEmail.trim() || !formData.designation.trim() || !formData.joiningDate) {
        toast.error('Please fill in candidate name, email, designation, and joining date');
        return false;
      }
    }
    if (stepId === 'salary') {
      if (!formData.annualCTC || Number(formData.annualCTC) <= 0) {
        toast.error('Please enter a valid Annual CTC amount');
        return false;
      }
    }
    return true;
  };

  const currentStepIndex = STEPPER_STEPS.findIndex((s) => s.id === editorTab);

  const goToStep = (targetStepId) => {
    const targetIdx = STEPPER_STEPS.findIndex((s) => s.id === targetStepId);
    if (targetIdx > currentStepIndex) {
      for (let i = currentStepIndex; i < targetIdx; i += 1) {
        if (!validateStep(STEPPER_STEPS[i].id)) return;
      }
    }
    setEditorTab(targetStepId);
  };

  const handleNextStep = () => {
    if (!validateStep(editorTab)) return;
    if (currentStepIndex < STEPPER_STEPS.length - 1) {
      setEditorTab(STEPPER_STEPS[currentStepIndex + 1].id);
    }
  };

  const handleBackStep = () => {
    if (currentStepIndex > 0) {
      setEditorTab(STEPPER_STEPS[currentStepIndex - 1].id);
    }
  };

  const buildOfferFormData = () => {
    const fd = new FormData();
    if (formData.userId) fd.append('userId', formData.userId);
    fd.append('candidateName', formData.candidateName);
    fd.append('candidateEmail', formData.candidateEmail);
    fd.append('candidatePhone', formData.candidatePhone || '');
    fd.append('candidateAddress', formData.candidateAddress || '');
    fd.append('designation', formData.designation);
    fd.append('department', formData.department || 'General');
    fd.append('employmentType', formData.employmentType || 'Full-Time');
    fd.append('workLocation', formData.workLocation || 'Office - Headquarters');
    fd.append('joiningDate', formData.joiningDate);
    if (formData.expiryDate) fd.append('expiryDate', formData.expiryDate);
    fd.append('probationPeriodMonths', String(formData.probationPeriodMonths || 3));
    if (formData.salaryStructureId) fd.append('salaryStructure', formData.salaryStructureId);
    fd.append('annualCTC', String(formData.annualCTC || 0));
    fd.append('monthlyGross', String(formData.monthlyGross || 0));
    fd.append('netMonthlyTakeHome', String(formData.netMonthlyTakeHome || 0));
    fd.append('salaryBreakup', JSON.stringify(formData.salaryBreakup || []));
    fd.append('termsAndConditions', formData.termsAndConditions || '');
    fd.append('customNotes', formData.customNotes || '');
    fd.append('customContent', formData.customContent || '');
    fd.append('letterheadHeaderHeight', String(formData.letterheadHeaderHeight || 130));
    fd.append('letterheadFooterHeight', String(formData.letterheadFooterHeight || 80));
    fd.append('useLetterhead', String(Boolean(formData.useLetterhead)));
    fd.append('includeSignAndSeal', String(Boolean(formData.includeSignAndSeal)));
    fd.append('status', formData.status || 'Draft');
    fd.append('saveAsCompanyLetterhead', String(Boolean(saveAsCompanyLetterhead)));
    if (removeLetterheadImage) fd.append('removeLetterheadImage', 'true');
    if (letterheadFile) fd.append('letterheadImage', letterheadFile);
    return fd;
  };

  const handleSaveOffer = (action = 'save') => {
    if (!validateStep('candidate') || !validateStep('salary')) return;
    saveMutation.mutate({ fd: buildOfferFormData(), action });
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (editorTab !== 'review') {
      handleNextStep();
      return;
    }
    handleSaveOffer('save');
  };

  // Status Change Mutation
  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) => {
      const { data } = await api.patch(`/offer-letters/${id}/status`, { status });
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['offerLetters']);
      toast.success(data.message || 'Status updated');
      if (previewOffer && previewOffer._id === data.offer?._id) {
        setPreviewOffer((prev) => ({ ...prev, status: data.offer.status }));
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Error updating status');
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/offer-letters/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['offerLetters']);
      toast.success('Offer letter deleted');
      if (previewOffer) setPreviewOffer(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete offer');
    },
  });

  // Send Email Mutation
  const sendEmailMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.post(`/offer-letters/${id}/send-email`);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(['offerLetters']);
      toast.success(data.message || 'Offer letter email sent successfully!');
      if (previewOffer) {
        setPreviewOffer((prev) => ({ ...prev, status: 'Sent', sentAt: data.sentAt }));
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to send offer letter email');
    },
  });

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  const getFullImgUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('blob:') || path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
      return path;
    }
    return `${API_BASE_URL.replace(/\/api\/?$/, '')}${path}`;
  };

  const letterheadSettings = companyLetterheadData?.letterhead || {};
  const activeLetterheadUrl = letterheadSettings.url ? getFullImgUrl(letterheadSettings.url) : '';
  const activeSignatureUrl = letterheadSettings.signatureUrl ? getFullImgUrl(letterheadSettings.signatureUrl) : '';
  const activeSealUrl = letterheadSettings.sealUrl ? getFullImgUrl(letterheadSettings.sealUrl) : '';

  return (
    <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-6 mx-auto">
      {/* ===================== PAGE HEADER ===================== */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
            <HiOutlineDocumentText className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Offer Letter Generator & Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Create, customize, and issue professional appointment letters rendered on your uploaded company blank letterhead.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <Link
            to="/admin/settings?tab=letterhead"
            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
          >
            <HiOutlineCog6Tooth className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <span>Letterhead Settings</span>
          </Link>
          <button
            type="button"
            onClick={handleOpenNew}
            className="flex-1 sm:flex-none justify-center inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200 transition cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4 flex-shrink-0" />
            <span>Create Offer</span>
          </button>
        </div>
      </div>

      {/* ===================== KPI STATS CARDS ===================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4">
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Issued</p>
          <p className="text-lg sm:text-2xl font-extrabold text-slate-900 font-mono mt-0.5 sm:mt-1">{stats.total || 0}</p>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Drafts</p>
          <p className="text-lg sm:text-2xl font-extrabold text-slate-600 font-mono mt-0.5 sm:mt-1">{stats.draft || 0}</p>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Sent</p>
          <p className="text-lg sm:text-2xl font-extrabold text-indigo-600 font-mono mt-0.5 sm:mt-1">{stats.sent || 0}</p>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Accepted</p>
          <p className="text-lg sm:text-2xl font-extrabold text-emerald-600 font-mono mt-0.5 sm:mt-1">{stats.accepted || 0}</p>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-rose-600 uppercase tracking-wider">Declined</p>
          <p className="text-lg sm:text-2xl font-extrabold text-rose-600 font-mono mt-0.5 sm:mt-1">{stats.rejected || 0}</p>
        </div>
        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">CTC Committed</p>
          <p className="text-sm sm:text-lg font-bold text-slate-900 font-mono mt-0.5 sm:mt-1 truncate">
            ₹{(stats.totalCTC || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* ===================== SEARCH & FILTER BAR ===================== */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search candidate name, email, designation, or offer reference #..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar touch-scroll pb-1 md:pb-0 flex-nowrap">
          {['All', 'Draft', 'Sent', 'Accepted', 'Rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex-shrink-0 cursor-pointer ${statusFilter === st
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={() => refetchOffers()}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition flex-shrink-0 cursor-pointer"
            title="Refresh"
          >
            <HiOutlineArrowPath className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ===================== OFFERS TABLE ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loadingOffers ? (
          <div className="p-16 flex justify-center">
            <div className="w-9 h-9 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : offers.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <HiOutlineDocumentText className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No Offer Letters Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Get started by creating a customized offer letter. You can preview it directly on your uploaded company blank letterhead.
            </p>
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <HiOutlinePlus className="w-4 h-4" />
              Create First Offer Letter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto touch-scroll">
            <div className="sm:hidden px-3 py-1.5 bg-indigo-50/70 border-b border-indigo-100/60 flex items-center justify-between text-[11px] text-indigo-700 font-medium">
              <span className="flex items-center gap-1.5">
                <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                Swipe horizontally to view candidate details & actions
              </span>
              <span className="text-[10px] text-indigo-500 font-mono">Scroll &rarr;</span>
            </div>
            <table className="w-full text-left text-xs min-w-[860px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Ref Number</th>
                  <th className="py-3 px-4">Candidate Details</th>
                  <th className="py-3 px-4">Position & Dept</th>
                  <th className="py-3 px-4">Compensation (CTC)</th>
                  <th className="py-3 px-4">Joining Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {offers.map((offer) => {
                  const statusColors = {
                    Draft: 'bg-slate-100 text-slate-700 border-slate-200',
                    Sent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                    Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
                    Revoked: 'bg-amber-50 text-amber-700 border-amber-200',
                  };

                  return (
                    <tr key={offer._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-700 whitespace-nowrap">
                        {offer.offerNumber}
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="font-bold text-slate-900 text-sm">{offer.candidateName}</p>
                        <p className="text-slate-500 text-[11px]">{offer.candidateEmail}</p>
                        {offer.candidatePhone && (
                          <p className="text-slate-400 text-[10px]">{offer.candidatePhone}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">{offer.designation}</p>
                        <p className="text-slate-500 text-[11px]">
                          {offer.department} • <span className="text-slate-400">{offer.employmentType}</span>
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono font-bold text-emerald-700 text-sm">
                          ₹{(offer.annualCTC || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          ₹{(offer.monthlyGross || 0).toLocaleString('en-IN')}/mo Gross
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-800">
                          {new Date(offer.joiningDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Probation: {offer.probationPeriodMonths || 3} mo
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusColors[offer.status] || statusColors.Draft
                            }`}
                        >
                          {offer.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {/* Download PDF */}
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(offer._id, offer.offerNumber)}
                            disabled={downloadingPdfId === offer._id}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition cursor-pointer disabled:opacity-50"
                            title="Download Offer Letter PDF"
                          >
                            <HiOutlineArrowDownTray className="w-4 h-4" />
                          </button>

                          {/* Preview on Letterhead */}
                          <button
                            type="button"
                            onClick={() => setPreviewOffer(offer)}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                            title="View Letterhead Document"
                          >
                            <HiOutlineEye className="w-4 h-4" />
                          </button>

                          {/* Send Email */}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Send official offer letter to ${offer.candidateEmail}?`)) {
                                sendEmailMutation.mutate(offer._id);
                              }
                            }}
                            disabled={sendEmailMutation.isPending}
                            className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50 transition cursor-pointer"
                            title="Send via Company SMTP Email"
                          >
                            <HiOutlinePaperAirplane className="w-4 h-4" />
                          </button>

                          {/* Edit */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(offer)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            title="Edit Details"
                          >
                            <HiOutlinePencilSquare className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete offer letter ${offer.offerNumber}?`)) {
                                deleteMutation.mutate(offer._id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete Offer"
                          >
                            <HiOutlineTrash className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ===================== MODAL: CREATE / EDIT OFFER LETTER ===================== */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className={`bg-white rounded-2xl border border-slate-200 shadow-2xl w-full my-auto overflow-hidden flex flex-col max-h-[92dvh] transition-all ${(editorTab === 'terms' && showLivePreview) || editorTab === 'review' ? 'max-w-6xl' : 'max-w-3xl'}`}>
            {/* Header */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <HiOutlineDocumentText className="w-5 h-5 text-indigo-600" />
                  {editingOffer ? `Edit Offer (${editingOffer.offerNumber})` : 'Create New Offer Letter'}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500">
                  Fill in candidate details, customize CTC compensation breakup, and review corporate clauses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {/* Visual 4-Step Stepper Navigation */}
            <div className="border-b border-slate-200 px-4 sm:px-6 py-3 bg-white shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center justify-between min-w-[540px] gap-2">
                {STEPPER_STEPS.map((step, idx) => {
                  const isActive = editorTab === step.id;
                  const isCompleted = idx < currentStepIndex;
                  return (
                    <React.Fragment key={step.id}>
                      <button
                        type="button"
                        onClick={() => goToStep(step.id)}
                        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl transition cursor-pointer text-left ${isActive
                          ? 'bg-indigo-50 border border-indigo-200'
                          : isCompleted
                            ? 'hover:bg-slate-50'
                            : 'opacity-70 hover:opacity-100 hover:bg-slate-50'
                          }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : isCompleted
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-slate-600'
                            }`}
                        >
                          {isCompleted ? '✓' : step.number}
                        </span>
                        <div className="leading-tight">
                          <p
                            className={`text-xs font-bold ${isActive ? 'text-indigo-700' : isCompleted ? 'text-emerald-700' : 'text-slate-700'
                              }`}
                          >
                            {step.title}
                          </p>
                          <p className="text-[10px] text-slate-500">{step.subtitle}</p>
                        </div>
                      </button>
                      {idx < STEPPER_STEPS.length - 1 && (
                        <div
                          className={`flex-1 h-0.5 min-w-[20px] rounded-full ${idx < currentStepIndex ? 'bg-emerald-500' : 'bg-slate-200'
                            }`}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Form Body (Scrollable) */}
            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* TAB 1: CANDIDATE & POSITION */}
              {editorTab === 'candidate' && (
                <div className="space-y-4">
                  {/* Particular User Selector */}
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                    <label className="block text-xs font-bold uppercase tracking-wider text-indigo-900 mb-1.5">
                      Select Particular User / Staff Member (Auto-fill Details)
                    </label>
                    <select
                      value={formData.userId}
                      onChange={(e) => handleSelectParticularUser(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-indigo-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 font-medium"
                    >
                      <option value="">-- Optional: Pick a Staff User or enter manually below --</option>
                      {companyUsers.map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name} ({u.email}){u.designation ? ` - ${u.designation}` : u.role ? ` - ${u.role}` : ''}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-indigo-700 mt-1">
                      Selecting a user links this offer letter directly to that employee&apos;s profile and pre-fills their details.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Candidate Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Amit Kumar Sharma"
                        value={formData.candidateName}
                        onChange={(e) => setFormData({ ...formData, candidateName: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Candidate Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="e.g. amit.sharma@example.com"
                        value={formData.candidateEmail}
                        onChange={(e) => setFormData({ ...formData, candidateEmail: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        placeholder="e.g. +91 9876543210"
                        value={formData.candidatePhone}
                        onChange={(e) => setFormData({ ...formData, candidatePhone: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Current Residential Address
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Flat 402, Shivajinagar, Pune, MH"
                        value={formData.candidateAddress}
                        onChange={(e) => setFormData({ ...formData, candidateAddress: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Designation / Job Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Senior Full Stack Engineer"
                        value={formData.designation}
                        onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Engineering, Sales, HR"
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Employment Type
                      </label>
                      <select
                        value={formData.employmentType}
                        onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-800"
                      >
                        <option value="Full-Time">Full-Time</option>
                        <option value="Part-Time">Part-Time</option>
                        <option value="Intern">Intern</option>
                        <option value="Contract">Contract</option>
                        <option value="Consultant">Consultant</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Work Location
                      </label>
                      <input
                        type="text"
                        placeholder="Office - HQ / Remote / Hybrid"
                        value={formData.workLocation}
                        onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Probation Period (Months)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="12"
                        value={formData.probationPeriodMonths}
                        onChange={(e) => setFormData({ ...formData, probationPeriodMonths: Number(e.target.value) })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Official Joining Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.joiningDate}
                        onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Offer Validity / Expiry Date
                      </label>
                      <input
                        type="date"
                        value={formData.expiryDate}
                        onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: SALARY & CTC */}
              {editorTab === 'salary' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Select Salary Package Plan
                      </label>
                      <select
                        value={formData.salaryStructureId}
                        onChange={(e) => handleSalaryOrPlanChange(e.target.value, formData.annualCTC)}
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-800 font-semibold"
                      >
                        <option value="">Standard Core Plan (Default)</option>
                        {salaryStructures.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} ({p.employmentType}) {p.isDefault ? '★ Default' : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Select from your configured plans in Payroll Settings.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Annual CTC (Cost to Company in ₹) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={formData.annualCTC}
                          onChange={(e) => handleSalaryOrPlanChange(formData.salaryStructureId, e.target.value)}
                          className="w-full pl-8 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 font-mono font-bold"
                        />
                      </div>
                      <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                        Monthly Gross: ₹{(formData.monthlyGross || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {/* Calculated Annexure A Table */}
                  <div>
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      Annexure A: Computed Salary Breakup Table
                    </h5>
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] font-bold">
                          <tr>
                            <th className="py-2.5 px-3">Component Name</th>
                            <th className="py-2.5 px-3">Type</th>
                            <th className="py-2.5 px-3 text-right">Monthly (₹)</th>
                            <th className="py-2.5 px-3 text-right">Annual (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {formData.salaryBreakup.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50">
                              <td className="py-2 px-3 font-medium text-slate-800">{item.name}</td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.type === 'Earning'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : item.type === 'Deduction'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-amber-50 text-amber-700'
                                    }`}
                                >
                                  {item.type}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-medium text-slate-900">
                                ₹{(item.monthlyAmount || 0).toLocaleString('en-IN')}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-medium text-slate-600">
                                ₹{(item.annualAmount || 0).toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-indigo-50/80 font-bold text-indigo-900">
                            <td colSpan={2} className="py-2 px-3">
                              Estimated Net Monthly Take Home
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-sm">
                              ₹{(formData.netMonthlyTakeHome || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-sm text-slate-700">
                              ₹{((formData.netMonthlyTakeHome || 0) * 12).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: LETTERHEAD UPLOAD, QUILL MULTI-PAGE EDITOR & LIVE A4 FIT CHECK */}
              {editorTab === 'terms' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={formData.useLetterhead}
                          onChange={(e) => setFormData({ ...formData, useLetterhead: e.target.checked })}
                          className="rounded accent-indigo-600"
                        />
                        <span>Render on A4 Letterhead</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={formData.includeSignAndSeal}
                          onChange={(e) => setFormData({ ...formData, includeSignAndSeal: e.target.checked })}
                          className="rounded accent-indigo-600"
                        />
                        <span>Include Signature & Company Seal</span>
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLivePreview((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                    >
                      <HiOutlineEye className="w-4 h-4" />
                      <span>{showLivePreview ? 'Hide Live A4 Preview' : 'Show Live A4 Preview'}</span>
                    </button>
                  </div>

                  <div className={`grid gap-5 ${showLivePreview ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                    <div className={`space-y-4 ${showLivePreview ? 'lg:col-span-6' : ''}`}>
                      {/* Direct A4 Company Letterhead Upload */}
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                              <HiOutlinePhoto className="w-4 h-4 text-indigo-600" />
                              A4 Company Letterhead (Image or PDF)
                            </h4>
                            <p className="text-[11px] text-slate-500">
                              Upload an A4 letterhead background as PNG, JPG, WEBP, or PDF for this offer letter.
                            </p>
                          </div>
                          {(letterheadPreview || (!removeLetterheadImage && activeLetterheadUrl)) && (
                            <button
                              type="button"
                              onClick={() => {
                                setLetterheadFile(null);
                                setLetterheadPreview('');
                                setRemoveLetterheadImage(true);
                              }}
                              className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer shrink-0"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 hover:border-indigo-400 text-slate-700 cursor-pointer shadow-2xs">
                            <HiOutlinePhoto className="w-4 h-4 text-indigo-600" />
                            <span>{letterheadFile ? letterheadFile.name : 'Upload A4 Letterhead'}</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf,.pdf"
                              onChange={handleLetterheadFileChange}
                              className="hidden"
                            />
                          </label>

                          <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={saveAsCompanyLetterhead}
                              onChange={(e) => setSaveAsCompanyLetterhead(e.target.checked)}
                              className="rounded accent-indigo-600"
                            />
                            <span>Also save as Company default letterhead</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                              Top Header Margin ({formData.letterheadHeaderHeight}px)
                            </label>
                            <input
                              type="range"
                              min={40}
                              max={260}
                              value={formData.letterheadHeaderHeight}
                              onChange={(e) =>
                                setFormData({ ...formData, letterheadHeaderHeight: Number(e.target.value) })
                              }
                              className="w-full accent-indigo-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                              Bottom Footer Margin ({formData.letterheadFooterHeight}px)
                            </label>
                            <input
                              type="range"
                              min={30}
                              max={220}
                              value={formData.letterheadFooterHeight}
                              onChange={(e) =>
                                setFormData({ ...formData, letterheadFooterHeight: Number(e.target.value) })
                              }
                              className="w-full accent-indigo-600"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Multi-Page Quill Rich Text Editor */}
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                            Offer Letter Pages ({contentPages.length}{' '}
                            {contentPages.length === 1 ? 'Page' : 'Pages'}) — Quill Editor
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleAddPage}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                            >
                              <HiOutlinePlus className="w-3.5 h-3.5" />
                              <span>Add Page</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePageContentChange(
                                  safeActivePageIndex,
                                  safeActivePageIndex === 0
                                    ? buildDefaultOfferHtml(formData, companyLetterheadData?.name)
                                    : '<p></p>'
                                )
                              }
                              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                            >
                              Reset Page
                            </button>
                          </div>
                        </div>

                        {/* Page Switcher Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          {contentPages.map((_, idx) => (
                            <div key={idx} className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={() => setActivePageIndex(idx)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${safeActivePageIndex === idx
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                                  }`}
                              >
                                Page {idx + 1}
                              </button>
                              {contentPages.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePage(idx)}
                                  title={`Delete Page ${idx + 1}`}
                                  className="ml-0.5 p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                                >
                                  <HiOutlineXMark className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        <QuillEditor
                          key={`quill-page-${safeActivePageIndex}`}
                          value={contentPages[safeActivePageIndex] ?? ''}
                          onChange={(html) => handlePageContentChange(safeActivePageIndex, html)}
                          placeholder={`Compose Page ${safeActivePageIndex + 1} offer letter content...`}
                          minHeight="210px"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Terms & Conditions / Appointment Clauses
                        </label>
                        <textarea
                          rows={5}
                          value={formData.termsAndConditions}
                          onChange={(e) => setFormData({ ...formData, termsAndConditions: e.target.value })}
                          placeholder="Enter company appointment clauses..."
                          className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-slate-800"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Custom Notes / Special Instructions
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Please bring original degree certificates & relieving letter on Day 1"
                          value={formData.customNotes}
                          onChange={(e) => setFormData({ ...formData, customNotes: e.target.value })}
                          className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                        />
                      </div>
                    </div>

                    {/* Right Column: Live Multi-Page A4 Preview inside Step 3 so user can check text bounds & manage pages */}
                    {showLivePreview && (() => {
                      const effectiveBg = removeLetterheadImage
                        ? ''
                        : letterheadPreview || activeLetterheadUrl;
                      const effectiveIsPdf = isPdfLetterhead(
                        effectiveBg,
                        letterheadPreview ? letterheadFile : null
                      );
                      return (
                        <div className="lg:col-span-6 bg-slate-100 rounded-xl border border-slate-200 p-3 flex flex-col">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                              Live A4 Layout & Overflow Check ({contentPages.length}{' '}
                              {contentPages.length === 1 ? 'Page' : 'Pages'})
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">210mm × 297mm (A4)</span>
                          </div>
                          <div className="flex-1 overflow-y-auto max-h-[620px] space-y-4 flex flex-col items-center pb-2">
                            {contentPages.map((pageHtml, pageIdx) => {
                              const isFirst = pageIdx === 0;
                              const isLast = pageIdx === contentPages.length - 1;
                              return (
                                <A4PageSheet
                                  key={pageIdx}
                                  compact
                                  useLetterhead={formData.useLetterhead}
                                  letterheadUrl={effectiveBg}
                                  isPdf={effectiveIsPdf}
                                  headerHeight={formData.letterheadHeaderHeight}
                                  footerHeight={formData.letterheadFooterHeight}
                                  companyName={companyLetterheadData?.name}
                                  companyAddress={companyLetterheadData?.address}
                                  pageNumber={pageIdx + 1}
                                  totalPages={contentPages.length}
                                >
                                  <div className="space-y-2.5 border border-dashed border-indigo-300/60 rounded p-2">
                                    <div className="flex justify-between text-[10px] text-slate-500 border-b border-slate-200 pb-1">
                                      <span>Ref: {editingOffer?.offerNumber || 'DRAFT-PREVIEW'}</span>
                                      <span>
                                        {new Date().toLocaleDateString('en-IN', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                        })}
                                      </span>
                                    </div>

                                    {isFirst && (
                                      <>
                                        <div className="text-[11px]">
                                          <p className="font-bold text-slate-900">
                                            {formData.candidateName || 'Candidate Name'}
                                          </p>
                                          {formData.candidateEmail && (
                                            <p className="text-slate-500">{formData.candidateEmail}</p>
                                          )}
                                        </div>

                                        <p className="text-xs font-bold text-indigo-950 uppercase border-b border-indigo-200 pb-1">
                                          Subject: Offer of Employment – {formData.designation || 'Designation'}
                                        </p>
                                      </>
                                    )}

                                    <div
                                      className="text-[11px] leading-relaxed text-slate-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_h1]:text-sm [&_h1]:font-bold [&_h2]:text-xs [&_h2]:font-bold break-words"
                                      dangerouslySetInnerHTML={{
                                        __html:
                                          pageHtml ||
                                          (isFirst
                                            ? buildDefaultOfferHtml(formData, companyLetterheadData?.name)
                                            : '<p></p>'),
                                      }}
                                    />

                                    {isLast && (
                                      <>
                                        <div className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[10px] flex justify-between font-bold text-indigo-900">
                                          <span>Annual CTC Package:</span>
                                          <span>₹{(Number(formData.annualCTC) || 0).toLocaleString('en-IN')}</span>
                                        </div>
                                        {formData.termsAndConditions && (
                                          <div className="p-2 rounded bg-slate-50 border border-slate-200 text-[9px] text-slate-600 whitespace-pre-line">
                                            {formData.termsAndConditions}
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>

                                  {isLast && formData.includeSignAndSeal && (
                                    <div className="pt-3 mt-3 border-t border-slate-200 flex items-end justify-between text-[10px]">
                                      <div>
                                        {activeSignatureUrl && (
                                          <img src={activeSignatureUrl} alt="Sign" className="h-8 object-contain mb-1" />
                                        )}
                                        <p className="font-bold text-slate-800">Authorized Signatory</p>
                                      </div>
                                      {activeSealUrl && (
                                        <img src={activeSealUrl} alt="Seal" className="h-10 w-10 object-contain" />
                                      )}
                                    </div>
                                  )}
                                </A4PageSheet>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* STEP 4: FULL A4 LETTERHEAD PREVIEW, DOWNLOAD PDF & SEND */}
              {editorTab === 'review' && (() => {
                const effectiveBg = removeLetterheadImage
                  ? ''
                  : letterheadPreview || activeLetterheadUrl;
                const effectiveIsPdf = isPdfLetterhead(
                  effectiveBg,
                  letterheadPreview ? letterheadFile : null
                );
                return (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-indigo-950">
                          Final A4 Letterhead Preview • {formData.candidateName}
                        </h4>
                        <p className="text-xs text-indigo-700 mt-0.5">
                          Same yehi {contentPages.length} {contentPages.length === 1 ? 'page' : 'pages'} ka A4 PDF download hoga aur candidate ({formData.candidateEmail}) ko email par attach hoke jayega.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditorTab('candidate')}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:border-indigo-300 cursor-pointer"
                        >
                          Edit Employee
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorTab('salary')}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:border-indigo-300 cursor-pointer"
                        >
                          Edit Salary
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorTab('terms')}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:border-indigo-300 cursor-pointer"
                        >
                          Edit Pages ({contentPages.length})
                        </button>
                      </div>
                    </div>

                    {/* Full A4 Preview Container (Exact same A4PageSheet used for PDF & Print) */}
                    <div className="bg-slate-100 rounded-xl border border-slate-200 p-4 sm:p-6 max-h-[58dvh] overflow-y-auto flex flex-col items-center gap-6">
                      {contentPages.map((pageHtml, pageIdx) => {
                        const isFirst = pageIdx === 0;
                        const isLast = pageIdx === contentPages.length - 1;
                        return (
                          <A4PageSheet
                            key={pageIdx}
                            useLetterhead={formData.useLetterhead}
                            letterheadUrl={effectiveBg}
                            isPdf={effectiveIsPdf}
                            headerHeight={formData.letterheadHeaderHeight}
                            footerHeight={formData.letterheadFooterHeight}
                            companyName={companyLetterheadData?.name}
                            companyAddress={companyLetterheadData?.address}
                            companyGst={companyLetterheadData?.gstNumber}
                            companyCin={companyLetterheadData?.registrationNumber}
                            pageNumber={pageIdx + 1}
                            totalPages={contentPages.length}
                          >
                            <div className="space-y-4">
                              <div className="flex justify-between items-center text-xs text-slate-600 border-b border-slate-200 pb-2">
                                <p>
                                  <strong>Ref No:</strong> <span className="font-mono">{editingOffer?.offerNumber || 'DRAFT-PREVIEW'}</span>
                                </p>
                                <p>
                                  <strong>Date:</strong>{' '}
                                  {new Date().toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'long',
                                    year: 'numeric',
                                  })}
                                </p>
                              </div>

                              {isFirst && (
                                <>
                                  <div className="text-xs space-y-0.5 pt-1">
                                    <p className="font-bold text-slate-900 text-sm">{formData.candidateName}</p>
                                    {formData.candidateAddress && <p className="text-slate-600">{formData.candidateAddress}</p>}
                                    <p className="text-slate-500">{formData.candidateEmail}</p>
                                    {formData.candidatePhone && <p className="text-slate-500">{formData.candidatePhone}</p>}
                                  </div>

                                  <div className="py-1">
                                    <p className="text-sm font-bold text-indigo-950 uppercase tracking-tight border-b border-indigo-200 pb-1">
                                      Subject: Formal Offer of Employment – {formData.designation}
                                    </p>
                                  </div>
                                </>
                              )}

                              <div
                                className="space-y-2.5 text-xs leading-relaxed text-slate-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-bold"
                                dangerouslySetInnerHTML={{
                                  __html:
                                    pageHtml ||
                                    (isFirst
                                      ? buildDefaultOfferHtml(formData, companyLetterheadData?.name)
                                      : '<p></p>'),
                                }}
                              />

                              {isLast && (
                                <>
                                  <div className="pt-2 space-y-2">
                                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                                      Annexure A: Compensation & Benefits Structure
                                    </h4>
                                    <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
                                      <table className="w-full text-left">
                                        <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-300 text-[11px]">
                                          <tr>
                                            <th className="py-2 px-3">Salary Component</th>
                                            <th className="py-2 px-3 text-right">Monthly (₹)</th>
                                            <th className="py-2 px-3 text-right">Annual (₹)</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                          {(formData.salaryBreakup || []).map((b, i) => (
                                            <tr key={i}>
                                              <td className="py-1.5 px-3 text-slate-800">
                                                {b.name}{' '}
                                                {b.type === 'Deduction' && (
                                                  <span className="text-[10px] text-rose-600 font-semibold">(Deduction)</span>
                                                )}
                                              </td>
                                              <td className="py-1.5 px-3 text-right font-mono font-medium text-slate-900">
                                                ₹{(b.monthlyAmount || 0).toLocaleString('en-IN')}
                                              </td>
                                              <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                                                ₹{(b.annualAmount || 0).toLocaleString('en-IN')}
                                              </td>
                                            </tr>
                                          ))}
                                          <tr className="bg-emerald-50/70 font-bold text-emerald-900 border-t-2 border-emerald-300">
                                            <td className="py-2 px-3">Gross Total CTC (Cost to Company)</td>
                                            <td className="py-2 px-3 text-right font-mono">
                                              ₹{(Number(formData.monthlyGross) || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-2 px-3 text-right font-mono text-sm">
                                              ₹{(Number(formData.annualCTC) || 0).toLocaleString('en-IN')}
                                            </td>
                                          </tr>
                                          <tr className="bg-indigo-50/60 font-semibold text-indigo-900">
                                            <td className="py-1.5 px-3">Estimated Net Monthly Payout</td>
                                            <td className="py-1.5 px-3 text-right font-mono font-bold">
                                              ₹{(Number(formData.netMonthlyTakeHome) || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono">
                                              ₹{((Number(formData.netMonthlyTakeHome) || 0) * 12).toLocaleString('en-IN')}
                                            </td>
                                          </tr>
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>

                                  {formData.termsAndConditions && (
                                    <div className="pt-2 space-y-1.5">
                                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                        Key Terms & Employment Conditions
                                      </h4>
                                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] leading-relaxed text-slate-600 font-mono whitespace-pre-line">
                                        {formData.termsAndConditions}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>

                            {isLast && (
                              <div className="pt-6 border-t border-slate-200 flex items-end justify-between">
                                <div className="space-y-1 text-xs">
                                  <p className="font-bold text-slate-900">Candidate Acceptance:</p>
                                  <p className="text-[11px] text-slate-500">I accept the terms and conditions outlined above.</p>
                                  <div className="w-44 border-b border-slate-400 h-8 mt-2" />
                                  <p className="text-[10px] text-slate-500 mt-1">Signature & Date: _________________</p>
                                </div>
                                <div className="text-right flex flex-col items-end text-xs">
                                  <p className="text-[11px] text-slate-500 mb-1">
                                    For <strong>{companyLetterheadData?.name || 'the Company'}</strong>
                                  </p>
                                  <div className="flex items-center gap-2 mb-1">
                                    {formData.includeSignAndSeal && activeSealUrl && (
                                      <img src={activeSealUrl} alt="Company Seal" className="w-16 h-16 object-contain opacity-90" />
                                    )}
                                    {formData.includeSignAndSeal && activeSignatureUrl && (
                                      <img src={activeSignatureUrl} alt="Signature" className="h-10 object-contain" />
                                    )}
                                  </div>
                                  <p className="font-bold text-slate-900 text-sm">
                                    {letterheadSettings.authorizedSignatoryName || 'Authorized Signatory'}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {letterheadSettings.authorizedSignatoryDesignation || 'Human Resources Department'}
                                  </p>
                                </div>
                              </div>
                            )}
                          </A4PageSheet>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Modal Footer Controls */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  {currentStepIndex > 0 && (
                    <button
                      type="button"
                      onClick={handleBackStep}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      ← Back
                    </button>
                  )}
                  {currentStepIndex < STEPPER_STEPS.length - 1 && (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                    >
                      Next Step →
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditorOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  {editorTab === 'review' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveOffer('save')}
                        disabled={saveMutation.isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white disabled:opacity-50 cursor-pointer"
                      >
                        <HiOutlineCheckCircle className="w-4 h-4" />
                        <span>
                          {saveMutation.isPending ? 'Saving...' : editingOffer ? 'Update Offer' : 'Save Draft'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveOffer('download')}
                        disabled={saveMutation.isPending || Boolean(downloadingPdfId)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                      >
                        <HiOutlineArrowDownTray className="w-4 h-4" />
                        <span>{downloadingPdfId ? 'Generating PDF...' : 'Download PDF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveOffer('send')}
                        disabled={saveMutation.isPending}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200 disabled:opacity-50 cursor-pointer"
                      >
                        <HiOutlinePaperAirplane className="w-4 h-4" />
                        <span>
                          {saveMutation.isPending
                            ? 'Sending PDF...'
                            : editingOffer
                              ? 'Update & Send PDF'
                              : 'Create & Send PDF'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL: INTERACTIVE A4 LETTERHEAD PREVIEW & PRINT ===================== */}
      {previewOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white print:static">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl  w-full my-auto flex flex-col overflow-hidden max-h-[95dvh] print:max-h-none print:shadow-none print:border-none print:m-0 print:w-full">
            {/* Modal Action Header (Hidden during print) */}
            <div className="px-4 sm:px-6 py-3 bg-slate-900 text-white flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0 print:hidden">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <h4 className="text-sm font-bold text-white">
                  Official Letterhead Preview • {previewOffer.offerNumber}
                </h4>
                <span className="text-xs text-slate-400">({previewOffer.candidateName})</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Download Exact PDF Button */}
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(previewOffer._id, previewOffer.offerNumber)}
                  disabled={downloadingPdfId === previewOffer._id}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-50 cursor-pointer"
                >
                  <HiOutlineArrowDownTray className="w-4 h-4" />
                  <span>{downloadingPdfId === previewOffer._id ? 'Generating PDF...' : 'Download PDF'}</span>
                </button>

                {/* Print Button */}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  <HiOutlinePrinter className="w-4 h-4 text-indigo-600" />
                  <span>Print</span>
                </button>

                {/* Send Email */}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Send official offer letter email to ${previewOffer.candidateEmail}?`)) {
                      sendEmailMutation.mutate(previewOffer._id);
                    }
                  }}
                  disabled={sendEmailMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50 cursor-pointer"
                >
                  <HiOutlinePaperAirplane className="w-4 h-4" />
                  <span>{sendEmailMutation.isPending ? 'Sending...' : 'Send to Candidate Email'}</span>
                </button>

                {/* Close */}
                <button
                  type="button"
                  onClick={() => setPreviewOffer(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Body (Printable Multi-Page Area) */}
            {(() => {
              const previewLetterheadUrl = previewOffer.letterheadUrl
                ? getFullImgUrl(previewOffer.letterheadUrl)
                : activeLetterheadUrl;
              const previewIsPdf = isPdfLetterhead(previewLetterheadUrl, null);
              const previewHeaderH = previewOffer.letterheadHeaderHeight ?? letterheadSettings.headerHeight ?? 130;
              const previewFooterH = previewOffer.letterheadFooterHeight ?? letterheadSettings.footerHeight ?? 80;
              const previewPages = splitContentPages(previewOffer.customContent);
              return (
                <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 flex flex-col items-center gap-6 print:p-0 print:bg-white print:gap-0 print:overflow-visible">
                  <div ref={printRef} className="w-full flex flex-col items-center gap-6 print:gap-0">
                    {previewPages.map((pageHtml, pageIdx) => {
                      const isFirst = pageIdx === 0;
                      const isLast = pageIdx === previewPages.length - 1;
                      return (
                        <A4PageSheet
                          key={pageIdx}
                          useLetterhead={previewOffer.useLetterhead}
                          letterheadUrl={previewLetterheadUrl}
                          isPdf={previewIsPdf}
                          headerHeight={previewHeaderH}
                          footerHeight={previewFooterH}
                          companyName={previewOffer.company?.name || companyLetterheadData?.name}
                          companyAddress={previewOffer.company?.address || companyLetterheadData?.address}
                          companyGst={previewOffer.company?.gstNumber || companyLetterheadData?.gstNumber}
                          companyCin={previewOffer.company?.registrationNumber || companyLetterheadData?.registrationNumber}
                          pageNumber={pageIdx + 1}
                          totalPages={previewPages.length}
                        >
                          <div className="space-y-4">
                            {/* Reference & Date */}
                            <div className="flex justify-between items-center text-xs text-slate-600 border-b border-slate-200 pb-2">
                              <p>
                                <strong>Ref No:</strong> <span className="font-mono">{previewOffer.offerNumber}</span>
                              </p>
                              <p>
                                <strong>Date:</strong>{' '}
                                {new Date(previewOffer.createdAt || Date.now()).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'long',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>

                            {isFirst && (
                              <>
                                {/* Addressed to */}
                                <div className="text-xs space-y-0.5 pt-1">
                                  <p className="font-bold text-slate-900 text-sm">{previewOffer.candidateName}</p>
                                  {previewOffer.candidateAddress && <p className="text-slate-600">{previewOffer.candidateAddress}</p>}
                                  <p className="text-slate-500">{previewOffer.candidateEmail}</p>
                                  {previewOffer.candidatePhone && <p className="text-slate-500">{previewOffer.candidatePhone}</p>}
                                </div>

                                {/* Subject Line */}
                                <div className="py-1">
                                  <p className="text-sm font-bold text-indigo-950 uppercase tracking-tight border-b border-indigo-200 pb-1">
                                    Subject: Formal Offer of Employment – {previewOffer.designation}
                                  </p>
                                </div>
                              </>
                            )}

                            {/* Salutation & Body */}
                            {pageHtml && pageHtml.replace(/<[^>]*>/g, '').trim() ? (
                              <div
                                className="space-y-2.5 text-xs leading-relaxed text-slate-700 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h1]:text-base [&_h1]:font-bold [&_h2]:text-sm [&_h2]:font-bold"
                                dangerouslySetInnerHTML={{ __html: pageHtml }}
                              />
                            ) : isFirst ? (
                              <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                                <p>
                                  Dear <strong>{previewOffer.candidateName}</strong>,
                                </p>
                                <p>
                                  We are delighted to offer you employment with{' '}
                                  <strong>
                                    {previewOffer.company?.name || companyLetterheadData?.name || 'the Company'}
                                  </strong>{' '}
                                  as <strong>{previewOffer.designation}</strong> in the <strong>{previewOffer.department}</strong>{' '}
                                  department. We believe that your skills and background make you a valuable addition to our team.
                                </p>
                                <p>
                                  Your scheduled date of joining will be{' '}
                                  <strong>
                                    {new Date(previewOffer.joiningDate).toLocaleDateString('en-IN', {
                                      day: '2-digit',
                                      month: 'long',
                                      year: 'numeric',
                                    })}
                                  </strong>
                                  , and your working location will be <strong>{previewOffer.workLocation}</strong> on a{' '}
                                  <strong>{previewOffer.employmentType}</strong> basis. You will undergo a probationary period of{' '}
                                  <strong>{previewOffer.probationPeriodMonths || 3} months</strong>.
                                </p>
                              </div>
                            ) : null}

                            {isLast && (
                              <>
                                {/* Annexure A: Salary Breakup Table */}
                                <div className="pt-2 space-y-2">
                                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                                    Annexure A: Compensation & Benefits Structure
                                  </h4>

                                  <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
                                    <table className="w-full text-left">
                                      <thead className="bg-slate-100 font-bold text-slate-700 border-b border-slate-300 text-[11px]">
                                        <tr>
                                          <th className="py-2 px-3">Salary Component</th>
                                          <th className="py-2 px-3 text-right">Monthly (₹)</th>
                                          <th className="py-2 px-3 text-right">Annual (₹)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-200">
                                        {(previewOffer.salaryBreakup || []).map((b, i) => (
                                          <tr key={i} className="hover:bg-slate-50">
                                            <td className="py-1.5 px-3 text-slate-800">
                                              {b.name}{' '}
                                              {b.type === 'Deduction' && (
                                                <span className="text-[10px] text-rose-600 font-semibold">(Deduction)</span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono font-medium text-slate-900">
                                              ₹{(b.monthlyAmount || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                                              ₹{(b.annualAmount || 0).toLocaleString('en-IN')}
                                            </td>
                                          </tr>
                                        ))}
                                        <tr className="bg-emerald-50/70 font-bold text-emerald-900 border-t-2 border-emerald-300">
                                          <td className="py-2 px-3">Gross Total CTC (Cost to Company)</td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            ₹{(previewOffer.monthlyGross || 0).toLocaleString('en-IN')}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-sm">
                                            ₹{(previewOffer.annualCTC || 0).toLocaleString('en-IN')}
                                          </td>
                                        </tr>
                                        <tr className="bg-indigo-50/60 font-semibold text-indigo-900">
                                          <td className="py-1.5 px-3">Estimated Net Monthly Payout</td>
                                          <td className="py-1.5 px-3 text-right font-mono font-bold">
                                            ₹{(previewOffer.netMonthlyTakeHome || 0).toLocaleString('en-IN')}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-mono">
                                            ₹{((previewOffer.netMonthlyTakeHome || 0) * 12).toLocaleString('en-IN')}
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </div>
                                </div>

                                {/* Terms & Clauses */}
                                {previewOffer.termsAndConditions && (
                                  <div className="pt-2 space-y-1.5">
                                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                      Key Terms & Employment Conditions
                                    </h4>
                                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] leading-relaxed text-slate-600 font-mono whitespace-pre-line max-h-48 overflow-y-auto print:max-h-none print:overflow-visible">
                                      {previewOffer.termsAndConditions}
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          {/* Sign-off & Signatory Section on Final Page */}
                          {isLast && (
                            <div className="pt-6 border-t border-slate-200 flex items-end justify-between">
                              {/* Candidate Acceptance */}
                              <div className="space-y-1 text-xs">
                                <p className="font-bold text-slate-900">Candidate Acceptance:</p>
                                <p className="text-[11px] text-slate-500">I accept the terms and conditions outlined above.</p>
                                <div className="w-44 border-b border-slate-400 h-8 mt-2" />
                                <p className="text-[10px] text-slate-500 mt-1">Signature & Date: _________________</p>
                              </div>

                              {/* Company Signatory & Seal */}
                              <div className="text-right flex flex-col items-end text-xs">
                                <p className="text-[11px] text-slate-500 mb-1">
                                  For <strong>{previewOffer.company?.name || companyLetterheadData?.name || 'the Company'}</strong>
                                </p>

                                <div className="flex items-center gap-2 mb-1">
                                  {previewOffer.includeSignAndSeal && activeSealUrl && (
                                    <img
                                      src={activeSealUrl}
                                      alt="Company Seal"
                                      className="w-16 h-16 object-contain opacity-90"
                                    />
                                  )}
                                  {previewOffer.includeSignAndSeal && activeSignatureUrl && (
                                    <img
                                      src={activeSignatureUrl}
                                      alt="Signature"
                                      className="h-10 object-contain"
                                    />
                                  )}
                                </div>

                                <p className="font-bold text-slate-900 text-sm">
                                  {letterheadSettings.authorizedSignatoryName || 'Authorized Signatory'}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {letterheadSettings.authorizedSignatoryDesignation || 'Human Resources Department'}
                                </p>
                              </div>
                            </div>
                          )}
                        </A4PageSheet>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default OfferLettersPage;
