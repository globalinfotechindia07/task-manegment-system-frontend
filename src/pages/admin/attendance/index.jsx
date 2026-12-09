import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../../api/axios';
import { API_BASE_URL } from '../../../config';
import {
  HiOutlineCalendarDays,
  HiOutlinePencilSquare,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineShieldCheck,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineUserGroup,
  HiOutlineEye,
  HiOutlineXMark,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineArrowsRightLeft,
  HiOutlineArrowDownTray,
  HiOutlinePrinter,
  HiOutlineTableCells,
  HiOutlineDocumentText,
} from 'react-icons/hi2';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const escapeHtml = (value) => {
  if (value === null || value === undefined) return '—';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

const downloadExcelCSV = (filename, headers, rows) => {
  const escapeCell = (cell) => {
    if (cell === null || cell === undefined) return '""';
    const str = String(cell).replace(/"/g, '""');
    return `"${str}"`;
  };

  const headerLine = headers.map(escapeCell).join(',');
  const rowLines = rows.map((r) => r.map(escapeCell).join(','));
  const csvContent = '\uFEFF' + [headerLine, ...rowLines].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success(`Excel report downloaded: ${filename}.csv`);
};

const printAttendanceReportPDF = ({
  title,
  subtitle,
  filterSummary = '',
  company,
  kpis = [],
  columns = [],
  rows = [],
}) => {
  const companyName = company?.name || 'Company Management System';
  const companyCode = company?.companyCode ? ` (${company.companyCode})` : '';
  const dateGenerated = new Date().toLocaleString('en-IN');

  const kpiHtml =
    kpis.length > 0
      ? `
      <div style="display: grid; grid-template-columns: repeat(${Math.min(5, kpis.length)}, 1fr); gap: 10px; margin: 14px 0;">
        ${kpis
          .map(
            (k) => `
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px;">
            <div style="font-size: 9px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px;">${escapeHtml(k.label)}</div>
            <div style="font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 3px;">${escapeHtml(k.value)}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `
      : '';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)} - ${escapeHtml(companyName)}</title>
        <style>
          @page { size: A4 landscape; margin: 12mm 10mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 14px; color: #0f172a; font-size: 11px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4f46e5; padding-bottom: 10px; margin-bottom: 10px; }
          .title { font-size: 18px; font-weight: 800; color: #1e1b4b; }
          .subtitle { font-size: 11px; color: #475569; margin-top: 3px; }
          .filters { font-size: 10px; color: #4338ca; background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 6px; padding: 5px 10px; margin-bottom: 10px; display: inline-block; font-weight: 600; }
          .meta { text-align: right; font-size: 10px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: #f1f5f9; border-bottom: 2px solid #cbd5e1; padding: 7px 9px; text-align: left; font-size: 10px; text-transform: uppercase; font-weight: 700; color: #334155; }
          td { padding: 6px 9px; font-size: 10.5px; color: #1e293b; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) td { background: #f8fafc; }
          .signatures { display: flex; justify-content: space-between; margin-top: 32px; padding-top: 14px; }
          .sig-box { width: 180px; border-top: 1px dashed #94a3b8; text-align: center; font-size: 10px; color: #64748b; padding-top: 5px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">${escapeHtml(title)}</div>
            <div class="subtitle">${escapeHtml(subtitle)} • ${escapeHtml(companyName)}${escapeHtml(companyCode)}</div>
          </div>
          <div class="meta">
            <div><strong>Generated:</strong> ${escapeHtml(dateGenerated)}</div>
            <div><strong>Records:</strong> ${rows.length}</div>
          </div>
        </div>
        ${filterSummary ? `<div class="filters">Applied Filters: ${escapeHtml(filterSummary)}</div>` : ''}
        ${kpiHtml}
        <table>
          <thead>
            <tr>${columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) =>
                  `<tr>${r.map((val) => `<td>${escapeHtml(val)}</td>`).join('')}</tr>`
              )
              .join('')}
          </tbody>
        </table>
        <div class="signatures">
          <div class="sig-box">Prepared By</div>
          <div class="sig-box">HR Verification</div>
          <div class="sig-box">Authorized Signatory</div>
        </div>
      </body>
    </html>
  `;

  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    setTimeout(() => {
      printWin.focus();
      printWin.print();
    }, 300);
    return;
  }

  // Fallback hidden iframe if pop-ups are blocked
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 300);
  } else {
    toast.error('Unable to open print preview. Please allow popups for PDF download.');
  }
};

const AdminAttendance = () => {
  const queryClient = useQueryClient();
  const now = new Date();

  // Active view tab: 'daily' | 'monthly' | 'audit'
  const [activeTab, setActiveTab] = useState('daily');

  // Selected Date (YYYY-MM-DD), default to today
  const [selectedDate, setSelectedDate] = useState(now.toISOString().split('T')[0]);

  // Monthly View State
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [monthlySubView, setMonthlySubView] = useState('logs'); // 'logs' | 'summary'
  const [employeeFilter, setEmployeeFilter] = useState('All');

  // Shared Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  // Modal states for Editing Attendance
  const [editingRecord, setEditingRecord] = useState(null);
  const [editTargetDate, setEditTargetDate] = useState(now.toISOString().split('T')[0]);
  const [editForm, setEditForm] = useState({
    status: 'Present',
    punchInTime: '09:30',
    punchOutTime: '18:30',
    reason: '',
  });

  // Modal state for viewing single employee's edit history
  const [viewHistoryRecord, setViewHistoryRecord] = useState(null);
  const [historyTargetDate, setHistoryTargetDate] = useState(now.toISOString().split('T')[0]);

  // Photo preview modal
  const [previewPhoto, setPreviewPhoto] = useState(null);

  // ===================== QUERIES =====================

  // 1. Fetch Daily Overview for the selected date
  const {
    data: dailyData,
    isLoading: loadingDaily,
    refetch: refetchDaily,
  } = useQuery({
    queryKey: ['dailyAttendanceOverview', selectedDate],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/daily-overview?date=${selectedDate}`);
      return data;
    },
    enabled: activeTab === 'daily',
  });

  // 2. Fetch Monthly Overview for the selected month & year
  const {
    data: monthlyData,
    isLoading: loadingMonthly,
    refetch: refetchMonthly,
  } = useQuery({
    queryKey: ['monthlyAttendanceOverview', selectedMonth, selectedYear],
    queryFn: async () => {
      const { data } = await api.get('/attendance/monthly-overview', {
        params: {
          month: selectedMonth,
          year: selectedYear,
        },
      });
      return data;
    },
    enabled: activeTab === 'monthly',
  });

  // 3. Fetch Audit Logs for Attendance
  const {
    data: auditLogs = [],
    isLoading: loadingAudit,
    refetch: refetchAudit,
  } = useQuery({
    queryKey: ['attendanceAuditLogs'],
    queryFn: async () => {
      const { data } = await api.get('/attendance/audit-logs');
      return Array.isArray(data) ? data : [];
    },
    enabled: activeTab === 'audit',
  });

  // ===================== MUTATIONS =====================

  const editMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/attendance/manual-edit', payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Attendance updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['dailyAttendanceOverview'] });
      queryClient.invalidateQueries({ queryKey: ['monthlyAttendanceOverview'] });
      queryClient.invalidateQueries({ queryKey: ['attendanceAuditLogs'] });
      setEditingRecord(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update attendance');
    },
  });

  // ===================== DATE & MONTH NAVIGATION HELPERS =====================
  const changeDateByDays = (days) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const handleSetToday = () => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
  };

  const changeMonthByDelta = (delta) => {
    const d = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    setSelectedMonth(d.getMonth() + 1);
    setSelectedYear(d.getFullYear());
  };

  const handleSetCurrentMonth = () => {
    const cur = new Date();
    setSelectedMonth(cur.getMonth() + 1);
    setSelectedYear(cur.getFullYear());
  };

  const formattedDateLabel = new Date(selectedDate).toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const formattedMonthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

  // ===================== MODAL HANDLERS =====================
  const handleOpenEditModal = (rec, overrideDate) => {
    const targetDate = overrideDate || rec.date || selectedDate;
    setEditTargetDate(targetDate);
    setEditingRecord(rec);

    let defaultIn = '09:30';
    let defaultOut = '18:30';

    if (rec.punchIn) {
      const d = new Date(rec.punchIn);
      defaultIn = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (rec.punchOut) {
      const d = new Date(rec.punchOut);
      defaultOut = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    const normalizedStatus = ['Present', 'Late', 'Half Day', 'Absent', 'On Leave'].includes(rec.status)
      ? rec.status
      : 'Present';

    setEditForm({
      status: normalizedStatus,
      punchInTime: defaultIn,
      punchOutTime: rec.punchOut ? defaultOut : '',
      reason: '',
    });
  };

  const handleSaveEditSubmit = (e) => {
    e.preventDefault();
    if (!editingRecord) return;

    if (!editForm.reason.trim()) {
      toast.error('Please provide a mandatory reason for this attendance change');
      return;
    }

    let pInIso = undefined;
    let pOutIso = undefined;

    if (editForm.status !== 'Absent' && editForm.status !== 'On Leave') {
      if (editForm.punchInTime) {
        pInIso = new Date(`${editTargetDate}T${editForm.punchInTime}:00`).toISOString();
      }
      if (editForm.punchOutTime) {
        pOutIso = new Date(`${editTargetDate}T${editForm.punchOutTime}:00`).toISOString();
      }
    }

    editMutation.mutate({
      userId: editingRecord.user._id,
      date: editTargetDate,
      status: editForm.status,
      punchIn: pInIso,
      punchOut: pOutIso,
      reason: editForm.reason.trim(),
    });
  };

  // Format Time helper
  const formatTime = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  // Calculate Duration
  const calculateDuration = (inStr, outStr) => {
    if (!inStr || !outStr) return '—';
    const diff = new Date(outStr).getTime() - new Date(inStr).getTime();
    if (diff <= 0) return '—';
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hrs}h ${mins}m`;
  };

  // ===================== DAILY FILTERED DATA =====================
  const records = useMemo(() => dailyData?.records || [], [dailyData]);
  const summary = dailyData?.summary || {
    totalStaff: 0,
    presentCount: 0,
    lateCount: 0,
    halfDayCount: 0,
    absentCount: 0,
    onLeaveCount: 0,
    editedCount: 0,
  };

  const dailyDepartments = Array.from(
    new Set(records.map((r) => r.user?.department).filter(Boolean))
  );

  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.user?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.user?.designation?.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (employeeFilter !== 'All' && r.user?._id !== employeeFilter) {
      return false;
    }

    if (statusFilter !== 'All') {
      if (statusFilter === 'Edited') {
        if (!r.isManuallyEdited) return false;
      } else if (r.status !== statusFilter) {
        return false;
      }
    }

    if (departmentFilter !== 'All' && r.user?.department !== departmentFilter) {
      return false;
    }

    return true;
  });

  // ===================== MONTHLY FILTERED DATA & EXPORTS =====================
  const monthlyEmployeesList = useMemo(() => monthlyData?.allEmployees || [], [monthlyData]);
  const monthlyDepartments = useMemo(() => monthlyData?.departments || [], [monthlyData]);
  const rawMonthlySummaries = useMemo(() => monthlyData?.employeeSummaries || [], [monthlyData]);
  const rawMonthlyLogs = useMemo(() => monthlyData?.dailyRecords || [], [monthlyData]);

  const availableDepartments = activeTab === 'monthly' ? monthlyDepartments : dailyDepartments;
  const availableEmployees = useMemo(() => {
    if (activeTab === 'monthly' && monthlyEmployeesList.length > 0) {
      return monthlyEmployeesList;
    }
    return records.map((r) => r.user).filter(Boolean);
  }, [activeTab, monthlyEmployeesList, records]);

  const selectedEmployeeObj = useMemo(
    () => availableEmployees.find((e) => e._id === employeeFilter) || null,
    [availableEmployees, employeeFilter]
  );

  // Filter Monthly Staff Summary Rows
  const filteredMonthlySummaries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rawMonthlySummaries.filter((s) => {
      if (employeeFilter !== 'All' && s.user?._id !== employeeFilter) return false;
      if (departmentFilter !== 'All' && s.user?.department !== departmentFilter) return false;
      if (q) {
        const hit =
          s.user?.name?.toLowerCase().includes(q) ||
          s.user?.email?.toLowerCase().includes(q) ||
          s.user?.designation?.toLowerCase().includes(q) ||
          s.user?.department?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (statusFilter !== 'All') {
        if (statusFilter === 'Present' && s.presentDays <= 0) return false;
        if (statusFilter === 'Late' && s.lateDays <= 0) return false;
        if (statusFilter === 'Half Day' && s.halfDays <= 0) return false;
        if (statusFilter === 'Absent' && s.absentDays <= 0) return false;
        if (statusFilter === 'On Leave' && s.leaveDays <= 0) return false;
        if (statusFilter === 'Edited' && s.editedDays <= 0) return false;
      }
      return true;
    });
  }, [rawMonthlySummaries, employeeFilter, departmentFilter, searchTerm, statusFilter]);

  // Filter Monthly Day-wise Logs
  const filteredMonthlyLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const isSingleEmp = employeeFilter !== 'All';
    return rawMonthlyLogs.filter((rec) => {
      if (!isSingleEmp && (rec.status === 'Weekend' || rec.status === 'Upcoming')) {
        return false;
      }
      if (employeeFilter !== 'All' && rec.user?._id !== employeeFilter) return false;
      if (departmentFilter !== 'All' && rec.user?.department !== departmentFilter) return false;
      if (q) {
        const hit =
          rec.user?.name?.toLowerCase().includes(q) ||
          rec.user?.email?.toLowerCase().includes(q) ||
          rec.user?.designation?.toLowerCase().includes(q) ||
          rec.date?.toLowerCase().includes(q) ||
          rec.day?.toLowerCase().includes(q) ||
          rec.editRemarks?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (statusFilter !== 'All') {
        if (statusFilter === 'Edited') {
          if (!rec.isManuallyEdited) return false;
        } else if (rec.status !== statusFilter) {
          return false;
        }
      }
      return true;
    });
  }, [rawMonthlyLogs, employeeFilter, departmentFilter, searchTerm, statusFilter]);

  // Group Monthly Day-wise Logs by Date for Day-by-Day Cards
  const groupedMonthlyDays = useMemo(() => {
    const map = new Map();
    filteredMonthlyLogs.forEach((rec) => {
      const key = rec.date;
      if (!map.has(key)) {
        map.set(key, {
          date: rec.date,
          day: rec.day || '',
          records: [],
          counts: { total: 0, present: 0, late: 0, halfDay: 0, absent: 0, leave: 0 },
        });
      }
      const group = map.get(key);
      group.records.push(rec);
      group.counts.total += 1;
      if (rec.status === 'Present') group.counts.present += 1;
      else if (rec.status === 'Late') group.counts.late += 1;
      else if (rec.status === 'Half Day') group.counts.halfDay += 1;
      else if (rec.status === 'Absent') group.counts.absent += 1;
      else if (rec.status === 'On Leave') group.counts.leave += 1;
    });
    return Array.from(map.values());
  }, [filteredMonthlyLogs]);

  // Compute Filtered Monthly KPIs dynamically
  const monthlyKpis = useMemo(() => {
    const totals = filteredMonthlySummaries.reduce(
      (acc, s) => {
        acc.present += s.presentDays || 0;
        acc.late += s.lateDays || 0;
        acc.lateMinutes += s.totalLateMinutes || 0;
        acc.halfDay += s.halfDays || 0;
        acc.absent += s.absentDays || 0;
        acc.leave += s.leaveDays || 0;
        acc.edited += s.editedDays || 0;
        acc.seconds += s.totalWorkingSeconds || 0;
        acc.rateSum += s.attendanceRate || 0;
        return acc;
      },
      {
        present: 0,
        late: 0,
        lateMinutes: 0,
        halfDay: 0,
        absent: 0,
        leave: 0,
        edited: 0,
        seconds: 0,
        rateSum: 0,
      }
    );

    const hrs = Math.floor(totals.seconds / 3600);
    const mins = Math.floor((totals.seconds % 3600) / 60);
    const avgRate =
      filteredMonthlySummaries.length > 0
        ? Math.round(totals.rateSum / filteredMonthlySummaries.length)
        : 0;

    return {
      staffCount: filteredMonthlySummaries.length,
      workingDays: monthlyData?.summary?.expectedWorkingDays || 0,
      present: totals.present,
      late: totals.late,
      lateMinutes: totals.lateMinutes,
      halfDay: totals.halfDay,
      absent: totals.absent,
      leave: totals.leave,
      edited: totals.edited,
      hoursFormatted: hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`,
      avgRate,
    };
  }, [filteredMonthlySummaries, monthlyData]);

  // Force day-wise detail logs when a single employee is picked
  const effectiveMonthlyView = employeeFilter !== 'All' ? 'logs' : monthlySubView;

  const buildFilterLabel = () => {
    const parts = [
      `Employee: ${selectedEmployeeObj ? selectedEmployeeObj.name : 'All Employees'}`,
      `Status: ${statusFilter === 'All' ? 'All Statuses' : statusFilter}`,
      `Department: ${departmentFilter}`,
    ];
    if (searchTerm.trim()) parts.push(`Search: "${searchTerm.trim()}"`);
    return parts.join(' | ');
  };

  const handleExportMonthlyExcel = () => {
    const periodSlug = `${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}`;
    const empSlug = selectedEmployeeObj
      ? selectedEmployeeObj.name.replace(/\s+/g, '_')
      : 'All_Staff';
    const statusSlug = statusFilter !== 'All' ? `_${statusFilter.replace(/\s+/g, '_')}` : '';

    if (effectiveMonthlyView === 'summary') {
      if (filteredMonthlySummaries.length === 0) {
        toast.error('No matching attendance summary records to export');
        return;
      }
      const headers = [
        'Employee Name',
        'Email',
        'Designation',
        'Department',
        'Working Days',
        'Present Days',
        'Late Marks',
        'Total Late (Mins)',
        'Half Days',
        'Absent Days',
        'On Leave',
        'Manual Edits',
        'Total Work Hours',
        'Attendance Rate (%)',
      ];
      const rows = filteredMonthlySummaries.map((s) => [
        s.user?.name || 'Staff',
        s.user?.email || '',
        s.user?.designation || 'Staff',
        s.user?.department || 'General',
        s.expectedWorkingDays,
        s.presentDays,
        s.lateDays,
        s.totalLateMinutes,
        s.halfDays,
        s.absentDays,
        s.leaveDays,
        s.editedDays,
        s.totalHoursFormatted,
        `${s.attendanceRate}%`,
      ]);
      downloadExcelCSV(
        `Monthly_Attendance_Summary_${empSlug}_${periodSlug}${statusSlug}`,
        headers,
        rows
      );
    } else {
      if (filteredMonthlyLogs.length === 0) {
        toast.error('No matching attendance day-wise logs to export');
        return;
      }
      const headers = [
        'Date',
        'Day',
        'Employee Name',
        'Department',
        'Status',
        'Punch In',
        'Punch Out',
        'Work Duration',
        'Late By (Mins)',
        'Source / Edited By',
        'Remarks',
      ];
      const rows = filteredMonthlyLogs.map((r) => [
        r.date,
        r.day,
        r.user?.name || 'Staff',
        r.user?.department || 'General',
        r.status,
        formatTime(r.punchIn),
        formatTime(r.punchOut),
        r.workDuration || calculateDuration(r.punchIn, r.punchOut),
        r.lateByMinutes || 0,
        r.isManuallyEdited ? `Edited (${r.lastEditedBy?.name || 'Admin'})` : 'Biometric / Web',
        r.editRemarks || (r.leaveDetails?.type ? `Leave: ${r.leaveDetails.type}` : ''),
      ]);
      downloadExcelCSV(
        `Monthly_Attendance_Logs_${empSlug}_${periodSlug}${statusSlug}`,
        headers,
        rows
      );
    }
  };

  const handleExportMonthlyPDF = () => {
    const company = monthlyData?.company;
    const empTitle = selectedEmployeeObj ? ` - ${selectedEmployeeObj.name}` : ' (Company Register)';
    const filterSummary = buildFilterLabel();

    if (effectiveMonthlyView === 'summary') {
      if (filteredMonthlySummaries.length === 0) {
        toast.error('No matching attendance summary records to export');
        return;
      }
      const columns = [
        'Employee',
        'Department',
        'Work Days',
        'Present',
        'Late (Mins)',
        'Half Day',
        'Absent',
        'Leave',
        'Hours',
        'Rate',
      ];
      const rows = filteredMonthlySummaries.map((s) => [
        `${s.user?.name || 'Staff'} (${s.user?.designation || 'Staff'})`,
        s.user?.department || 'General',
        s.expectedWorkingDays,
        s.presentDays,
        `${s.lateDays} (${s.totalLateMinutes}m)`,
        s.halfDays,
        s.absentDays,
        s.leaveDays,
        s.totalHoursFormatted,
        `${s.attendanceRate}%`,
      ]);
      printAttendanceReportPDF({
        title: `Monthly Attendance Summary${empTitle}`,
        subtitle: `Period: ${formattedMonthLabel}`,
        filterSummary,
        company,
        kpis: [
          { label: 'Staff Shown', value: monthlyKpis.staffCount },
          { label: 'Present Marks', value: monthlyKpis.present },
          { label: 'Late Marks', value: `${monthlyKpis.late} (${monthlyKpis.lateMinutes}m)` },
          { label: 'Absent Days', value: monthlyKpis.absent },
          { label: 'Avg Attendance', value: `${monthlyKpis.avgRate}%` },
        ],
        columns,
        rows,
      });
    } else {
      if (filteredMonthlyLogs.length === 0) {
        toast.error('No matching attendance logs to export');
        return;
      }
      const columns = [
        'Date',
        'Day',
        'Employee',
        'Department',
        'Status',
        'Punch In',
        'Punch Out',
        'Duration',
        'Late (m)',
        'Remarks',
      ];
      const rows = filteredMonthlyLogs.map((r) => [
        r.date,
        r.day,
        r.user?.name || 'Staff',
        r.user?.department || 'General',
        r.status,
        formatTime(r.punchIn),
        formatTime(r.punchOut),
        r.workDuration || calculateDuration(r.punchIn, r.punchOut),
        r.lateByMinutes > 0 ? `${r.lateByMinutes}m` : '—',
        r.editRemarks || (r.leaveDetails?.type ? `Leave: ${r.leaveDetails.type}` : r.isManuallyEdited ? 'Edited by Admin' : '—'),
      ]);
      printAttendanceReportPDF({
        title: `Monthly Attendance Detailed Report${empTitle}`,
        subtitle: `Period: ${formattedMonthLabel}`,
        filterSummary,
        company,
        kpis: [
          { label: 'Staff Shown', value: monthlyKpis.staffCount },
          { label: 'Present', value: monthlyKpis.present },
          { label: 'Late Marks', value: `${monthlyKpis.late} (${monthlyKpis.lateMinutes}m)` },
          { label: 'Absent', value: monthlyKpis.absent },
          { label: 'Total Hours', value: monthlyKpis.hoursFormatted },
        ],
        columns,
        rows,
      });
    }
  };

  const handleExportDailyExcel = () => {
    if (filteredRecords.length === 0) {
      toast.error('No matching daily records to export');
      return;
    }
    const statusSlug = statusFilter !== 'All' ? `_${statusFilter.replace(/\s+/g, '_')}` : '';
    const headers = [
      'Date',
      'Employee Name',
      'Email',
      'Department',
      'Status',
      'Punch In',
      'Punch Out',
      'Work Duration',
      'Late By (Mins)',
      'Audit Status',
      'Remarks',
    ];
    const rows = filteredRecords.map((r) => [
      selectedDate,
      r.user?.name || 'Staff',
      r.user?.email || '',
      r.user?.department || 'General',
      r.status,
      formatTime(r.punchIn),
      formatTime(r.punchOut),
      calculateDuration(r.punchIn, r.punchOut),
      r.lateByMinutes || 0,
      r.isManuallyEdited ? `Edited (${r.lastEditedBy?.name || 'Admin'})` : 'Biometric / Web',
      r.editRemarks || '',
    ]);
    downloadExcelCSV(`Daily_Attendance_${selectedDate}${statusSlug}`, headers, rows);
  };

  const handleExportDailyPDF = () => {
    if (filteredRecords.length === 0) {
      toast.error('No matching daily records to export');
      return;
    }
    printAttendanceReportPDF({
      title: 'Daily Attendance Register',
      subtitle: `Date: ${selectedDate} (${formattedDateLabel})`,
      filterSummary: buildFilterLabel(),
      kpis: [
        { label: 'Filtered Records', value: filteredRecords.length },
        { label: 'Present', value: filteredRecords.filter((r) => r.status === 'Present').length },
        { label: 'Late', value: filteredRecords.filter((r) => r.status === 'Late').length },
        { label: 'Half Day', value: filteredRecords.filter((r) => r.status === 'Half Day').length },
        { label: 'Absent', value: filteredRecords.filter((r) => r.status === 'Absent').length },
      ],
      columns: ['Employee', 'Department', 'Status', 'Punch In', 'Punch Out', 'Duration', 'Late (m)', 'Remarks'],
      rows: filteredRecords.map((r) => [
        r.user?.name || 'Staff',
        r.user?.department || 'General',
        r.status,
        formatTime(r.punchIn),
        formatTime(r.punchOut),
        calculateDuration(r.punchIn, r.punchOut),
        r.lateByMinutes > 0 ? `${r.lateByMinutes}m` : '—',
        r.editRemarks || (r.isManuallyEdited ? 'Edited' : '—'),
      ]),
    });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* ===================== PAGE HEADER ===================== */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
            <HiOutlineCalendarDays className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Daily Attendance & Punch Corrections
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Review company-wide daily punches, correct missed clock-ins/outs, adjust statuses, and inspect audit logs.
            </p>
          </div>
        </div>

        {/* Shortcuts */}
        <div className="flex items-center gap-2">
          <Link
            to="/admin/attendance-settings"
            className="inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer shrink-0"
          >
            <HiOutlineClock className="w-4 h-4 text-indigo-600" />
            <span>Attendance Policy</span>
            <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* ===================== TABS NAVIGATION ===================== */}
      <div className="flex border-b border-slate-200 gap-2 sm:gap-6 overflow-x-auto no-scrollbar touch-scroll flex-nowrap">
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'daily'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <HiOutlineCalendarDays className="w-4 h-4" />
          Daily Attendance Records
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('monthly')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'monthly'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <HiOutlineTableCells className="w-4 h-4" />
          Monthly Attendance &amp; Reports
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`pb-3 text-sm font-bold border-b-2 flex items-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap ${
            activeTab === 'audit'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <HiOutlineShieldCheck className="w-4 h-4" />
          Attendance Edit Audit Logs
          <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
            {summary.editedCount || auditLogs.length}
          </span>
        </button>
      </div>

      {/* ===================== TAB 1: DAILY ATTENDANCE & EDIT ===================== */}
      {activeTab === 'daily' && (
        <div className="space-y-5 sm:space-y-6">
          {/* DATE SELECTOR BAR */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Quick Day Stepper */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => changeDateByDays(-1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shadow-2xs"
                title="Previous Day"
              >
                <HiOutlineChevronLeft className="w-4 h-4" />
              </button>

              <div className="relative">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => changeDateByDays(1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shadow-2xs"
                title="Next Day"
              >
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleSetToday}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                  selectedDate === new Date().toISOString().split('T')[0]
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Today
              </button>
            </div>

            {/* Date Headline & Export Actions */}
            <div className="flex items-center flex-wrap gap-2 justify-between md:justify-end">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-2 mr-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                <span>{formattedDateLabel}</span>
              </div>

              <button
                type="button"
                onClick={handleExportDailyExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                title="Download filtered daily attendance in Excel (.csv)"
              >
                <HiOutlineArrowDownTray className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportDailyPDF}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                title="Download / Print filtered daily attendance as PDF"
              >
                <HiOutlinePrinter className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={() => refetchDaily()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer ml-1"
              >
                <HiOutlineArrowPath className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* KPI SUMMARY COUNTERS */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-slate-500">Total Staff</p>
              <p className="text-lg font-black text-slate-900 font-mono">{summary.totalStaff}</p>
            </div>
            <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Present</p>
              <p className="text-lg font-black text-emerald-800 font-mono">{summary.presentCount}</p>
            </div>
            <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-amber-700">Late Mark</p>
              <p className="text-lg font-black text-amber-800 font-mono">{summary.lateCount}</p>
            </div>
            <div className="bg-orange-50/60 p-3 rounded-xl border border-orange-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-orange-700">Half Day</p>
              <p className="text-lg font-black text-orange-800 font-mono">{summary.halfDayCount}</p>
            </div>
            <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-rose-700">Absent</p>
              <p className="text-lg font-black text-rose-800 font-mono">{summary.absentCount}</p>
            </div>
            <div className="bg-purple-50/60 p-3 rounded-xl border border-purple-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-purple-700">On Leave</p>
              <p className="text-lg font-black text-purple-800 font-mono">{summary.onLeaveCount}</p>
            </div>
            <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-200/80 shadow-2xs col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold uppercase text-indigo-700">Manual Edits</p>
              <p className="text-lg font-black text-indigo-800 font-mono">{summary.editedCount}</p>
            </div>
          </div>

          {/* SEARCH & FILTER TOOLBAR */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search staff by name, email, designation..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer max-w-[190px]"
              >
                <option value="All">All Employees</option>
                {availableEmployees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
                <option value="On Leave">On Leave</option>
                <option value="Edited">Edited by Admin</option>
              </select>

              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="All">All Departments</option>
                {availableDepartments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ATTENDANCE RECORDS TABLE */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 border-b border-slate-200">
              <span className="flex items-center gap-1 font-medium">
                <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-500" />
                Swipe horizontally to view punches, duration & audit
              </span>
            </div>
            <div className="overflow-x-auto touch-scroll">
              <table className="w-full text-left text-xs text-slate-700 min-w-[820px]">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold tracking-wider">
                    <th className="px-4 py-3.5">Employee</th>
                    <th className="px-3 py-3.5 text-center">Status</th>
                    <th className="px-3 py-3.5">Punch In</th>
                    <th className="px-3 py-3.5">Punch Out</th>
                    <th className="px-3 py-3.5 text-center">Work Duration</th>
                    <th className="px-3 py-3.5">Audit / Modification</th>
                    <th className="px-4 py-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingDaily ? (
                    <tr>
                      <td colSpan="7" className="p-12 text-center">
                        <div className="inline-block w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                        <p className="text-xs text-slate-400 mt-2 font-medium">Loading attendance records...</p>
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-10 text-center">
                        <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                          <HiOutlineUserGroup className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">No attendance entries match your filter</p>
                        <p className="text-xs text-slate-400 mt-0.5">Try searching or changing the date.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const u = rec.user;
                      const isEdited = rec.isManuallyEdited;

                      return (
                        <tr key={u._id} className="hover:bg-slate-50/80 transition-colors">
                          {/* Employee Info */}
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                {u.profilePicture ? (
                                  <img
                                    src={`${API_BASE_URL}${u.profilePicture}`}
                                    className="w-full h-full object-cover"
                                    alt={u.name}
                                  />
                                ) : (
                                  u.name?.charAt(0) || 'U'
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate max-w-[160px]">{u.name}</p>
                                <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                                  {[u.designation, u.department].filter(Boolean).join(' • ') || 'Staff'}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Status Badge */}
                          <td className="px-3 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border ${
                                rec.status === 'Present'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : rec.status === 'Late'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : rec.status === 'Half Day'
                                  ? 'bg-orange-50 text-orange-800 border-orange-200'
                                  : rec.status === 'On Leave'
                                  ? 'bg-purple-50 text-purple-800 border-purple-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {rec.status}
                              {rec.status === 'Late' && rec.lateByMinutes > 0 && (
                                <span className="font-mono lowercase text-[9px] font-normal">
                                  ({rec.lateByMinutes}m)
                                </span>
                              )}
                            </span>
                          </td>

                          {/* Punch In */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800">
                              <span>{formatTime(rec.punchIn)}</span>
                              {rec.punchInPhoto && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewPhoto(`${API_BASE_URL}${rec.punchInPhoto}`)}
                                  className="text-indigo-600 hover:text-indigo-800 text-[10px] underline cursor-pointer"
                                  title="View Punch-In Selfie"
                                >
                                  [Photo]
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Punch Out */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800">
                              <span>{formatTime(rec.punchOut)}</span>
                              {rec.punchOutPhoto && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewPhoto(`${API_BASE_URL}${rec.punchOutPhoto}`)}
                                  className="text-indigo-600 hover:text-indigo-800 text-[10px] underline cursor-pointer"
                                  title="View Punch-Out Selfie"
                                >
                                  [Photo]
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Work Duration */}
                          <td className="px-3 py-3.5 text-center font-mono font-bold text-slate-700 whitespace-nowrap">
                            {calculateDuration(rec.punchIn, rec.punchOut)}
                          </td>

                          {/* Audit / Edited Badge */}
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            {isEdited ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  title={rec.editRemarks || 'Manually modified by admin'}
                                >
                                  <HiOutlinePencilSquare className="w-3 h-3 text-indigo-600" />
                                  <span>{rec.lastEditedBy?.name || 'Admin'}</span>
                                </span>
                                {(rec.editHistory || []).length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHistoryTargetDate(selectedDate);
                                      setViewHistoryRecord(rec);
                                    }}
                                    className="text-[10px] text-indigo-600 hover:text-indigo-800 underline font-semibold cursor-pointer"
                                  >
                                    Log ({rec.editHistory.length})
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-medium italic">Biometric / Web</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(rec, selectedDate)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                            >
                              <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                              <span>{rec.hasPunched ? 'Edit' : 'Mark'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: MONTHLY ATTENDANCE & REPORTS ===================== */}
      {activeTab === 'monthly' && (
        <div className="space-y-5 sm:space-y-6">
          {/* MONTH SELECTOR & EXPORT BAR */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Month / Year Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => changeMonthByDelta(-1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shadow-2xs"
                title="Previous Month"
              >
                <HiOutlineChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                {Array.from({ length: 6 }, (_, i) => now.getFullYear() - 3 + i).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => changeMonthByDelta(1)}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition cursor-pointer shadow-2xs"
                title="Next Month"
              >
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleSetCurrentMonth}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer ${
                  selectedMonth === now.getMonth() + 1 && selectedYear === now.getFullYear()
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                This Month
              </button>
            </div>

            {/* Period Label & PDF/Excel Download Controls */}
            <div className="flex items-center flex-wrap gap-2 justify-between lg:justify-end">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-2 mr-1">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                <span>{formattedMonthLabel}</span>
              </div>

              <button
                type="button"
                onClick={handleExportMonthlyExcel}
                disabled={loadingMonthly}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                title="Download filtered monthly attendance in Excel (.csv)"
              >
                <HiOutlineArrowDownTray className="w-4 h-4" />
                <span>Download Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportMonthlyPDF}
                disabled={loadingMonthly}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                title="Download / Print filtered monthly attendance as PDF"
              >
                <HiOutlinePrinter className="w-4 h-4" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={() => refetchMonthly()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer ml-1"
              >
                <HiOutlineArrowPath className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* MONTHLY KPI SUMMARY CARDS (Dynamic to active filters) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-slate-500">
                {employeeFilter !== 'All' ? 'Work Days' : 'Staff Matched'}
              </p>
              <p className="text-lg font-black text-slate-900 font-mono">
                {employeeFilter !== 'All' ? monthlyKpis.workingDays : monthlyKpis.staffCount}
              </p>
            </div>
            <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Present Days</p>
              <p className="text-lg font-black text-emerald-800 font-mono">{monthlyKpis.present}</p>
            </div>
            <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-amber-700">Late Marks</p>
              <p className="text-lg font-black text-amber-800 font-mono">
                {monthlyKpis.late}
                <span className="text-[10px] font-semibold ml-1 text-amber-700">
                  ({monthlyKpis.lateMinutes}m)
                </span>
              </p>
            </div>
            <div className="bg-orange-50/60 p-3 rounded-xl border border-orange-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-orange-700">Half Days</p>
              <p className="text-lg font-black text-orange-800 font-mono">{monthlyKpis.halfDay}</p>
            </div>
            <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-rose-700">Absent Days</p>
              <p className="text-lg font-black text-rose-800 font-mono">{monthlyKpis.absent}</p>
            </div>
            <div className="bg-purple-50/60 p-3 rounded-xl border border-purple-200/80 shadow-2xs">
              <p className="text-[10px] font-bold uppercase text-purple-700">On Leave</p>
              <p className="text-lg font-black text-purple-800 font-mono">{monthlyKpis.leave}</p>
            </div>
            <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-200/80 shadow-2xs col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold uppercase text-indigo-700">Avg Rate / Hrs</p>
              <p className="text-base font-black text-indigo-800 font-mono">
                {monthlyKpis.avgRate}%
                <span className="block text-[10px] font-semibold text-indigo-600">
                  {monthlyKpis.hoursFormatted}
                </span>
              </p>
            </div>
          </div>

          {/* MONTHLY FILTERS & SUB-VIEW TOOLBAR */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
              <div className="relative flex-1">
                <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search employee, date (YYYY-MM-DD), day, designation..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 flex-wrap sm:flex-nowrap">
                <select
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer max-w-[200px]"
                >
                  <option value="All">All Employees (Everyone)</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="All">All Statuses</option>
                  <option value="Present">Present Only</option>
                  <option value="Late">Late Only</option>
                  <option value="Half Day">Half Day Only</option>
                  <option value="Absent">Absent Only</option>
                  <option value="On Leave">On Leave Only</option>
                  <option value="Edited">Edited by Admin</option>
                </select>

                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  disabled={employeeFilter !== 'All'}
                  className="bg-slate-50 border border-slate-300 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer disabled:opacity-50"
                >
                  <option value="All">All Departments</option>
                  {availableDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>

                {(employeeFilter !== 'All' || statusFilter !== 'All' || departmentFilter !== 'All' || searchTerm) && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmployeeFilter('All');
                      setStatusFilter('All');
                      setDepartmentFilter('All');
                      setSearchTerm('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {/* Sub-View Switcher (Day-by-Day Cards vs Staff Monthly Summary) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setMonthlySubView('logs')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    effectiveMonthlyView === 'logs'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HiOutlineDocumentText className="w-3.5 h-3.5" />
                  <span>Day-by-Day Cards ({groupedMonthlyDays.length} Days)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (employeeFilter !== 'All') setEmployeeFilter('All');
                    setMonthlySubView('summary');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    effectiveMonthlyView === 'summary'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <HiOutlineUserGroup className="w-3.5 h-3.5" />
                  <span>Staff Monthly Summary ({filteredMonthlySummaries.length})</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                Active Filter: <strong className="text-slate-700">{buildFilterLabel()}</strong>
              </p>
            </div>
          </div>

          {/* MONTHLY VIEW: DAY-BY-DAY CARDS OR STAFF SUMMARY TABLE */}
          {effectiveMonthlyView === 'summary' ? (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 border-b border-slate-200">
              <span className="flex items-center gap-1 font-medium">
                <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-500" />
                Swipe horizontally to view complete monthly details
              </span>
            </div>

            <div className="overflow-x-auto touch-scroll">
                <table className="w-full text-left text-xs text-slate-700 min-w-[900px]">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold tracking-wider">
                      <th className="px-4 py-3.5">Employee</th>
                      <th className="px-3 py-3.5 text-center">Work Days</th>
                      <th className="px-3 py-3.5 text-center">Present</th>
                      <th className="px-3 py-3.5 text-center">Late (Mins)</th>
                      <th className="px-3 py-3.5 text-center">Half Day</th>
                      <th className="px-3 py-3.5 text-center">Absent</th>
                      <th className="px-3 py-3.5 text-center">Leave</th>
                      <th className="px-3 py-3.5 text-center">Total Hours</th>
                      <th className="px-3 py-3.5 text-center">Attendance %</th>
                      <th className="px-4 py-3.5 text-center">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingMonthly ? (
                      <tr>
                        <td colSpan="10" className="p-12 text-center">
                          <div className="inline-block w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                          <p className="text-xs text-slate-400 mt-2 font-medium">Loading {formattedMonthLabel} summary...</p>
                        </td>
                      </tr>
                    ) : filteredMonthlySummaries.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="p-10 text-center">
                          <p className="text-sm font-bold text-slate-700">No employees match your filters for {formattedMonthLabel}</p>
                          <p className="text-xs text-slate-400 mt-0.5">Try clearing or adjusting your Status, Department, or Search filter.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredMonthlySummaries.map((item) => {
                        const u = item.user;
                        return (
                          <tr key={u._id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
                                  {u.profilePicture ? (
                                    <img
                                      src={`${API_BASE_URL}${u.profilePicture}`}
                                      className="w-full h-full object-cover"
                                      alt={u.name}
                                    />
                                  ) : (
                                    u.name?.charAt(0) || 'U'
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-900 truncate max-w-[160px]">{u.name}</p>
                                  <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                                    {[u.designation, u.department].filter(Boolean).join(' • ') || 'Staff'}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center font-mono font-semibold text-slate-700">
                              {item.expectedWorkingDays}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                                {item.presentDays}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono border ${
                                  item.lateDays > 0
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-slate-50 text-slate-500 border-slate-200'
                                }`}
                              >
                                {item.lateDays}
                                {item.totalLateMinutes > 0 && ` (${item.totalLateMinutes}m)`}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center font-mono font-semibold text-orange-700">
                              {item.halfDays}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono border ${
                                  item.absentDays > 0
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-50 text-slate-500 border-slate-200'
                                }`}
                              >
                                {item.absentDays}
                              </span>
                            </td>
                            <td className="px-3 py-3 text-center font-mono font-semibold text-purple-700">
                              {item.leaveDays}
                            </td>
                            <td className="px-3 py-3 text-center font-mono font-bold text-slate-800 whitespace-nowrap">
                              {item.totalHoursFormatted}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold font-mono ${
                                  item.attendanceRate >= 85
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.attendanceRate >= 65
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {item.attendanceRate}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setEmployeeFilter(u._id);
                                  setMonthlySubView('logs');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[11px] font-bold transition cursor-pointer"
                              >
                                <HiOutlineEye className="w-3.5 h-3.5" />
                                <span>View Days</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
            </div>
          </div>
              ) : (
                <div className="space-y-4">
                  {loadingMonthly ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                      <div className="inline-block w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                      <p className="text-xs text-slate-400 mt-2 font-medium">Loading {formattedMonthLabel} day-wise cards...</p>
                    </div>
                  ) : groupedMonthlyDays.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
                      <p className="text-sm font-bold text-slate-700">No attendance logs match your filter for {formattedMonthLabel}</p>
                      <p className="text-xs text-slate-400 mt-0.5">Try selecting another employee, status, or month.</p>
                    </div>
                  ) : (
                    groupedMonthlyDays.map((dayGroup) => (
                      <div
                        key={dayGroup.date}
                        className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
                      >
                        {/* Day Info Header */}
                        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-mono font-bold text-xs shadow-2xs">
                              {dayGroup.date}
                            </span>
                            <div>
                              <h4 className="text-xs sm:text-sm font-bold text-slate-900">{dayGroup.day || 'Working Day'}</h4>
                              <p className="text-[11px] text-slate-500">
                                {dayGroup.counts.total} {dayGroup.counts.total === 1 ? 'Employee' : 'Employees'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                            {dayGroup.counts.present > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Present: {dayGroup.counts.present}
                              </span>
                            )}
                            {dayGroup.counts.late > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                Late: {dayGroup.counts.late}
                              </span>
                            )}
                            {dayGroup.counts.halfDay > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                                Half Day: {dayGroup.counts.halfDay}
                              </span>
                            )}
                            {dayGroup.counts.absent > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                Absent: {dayGroup.counts.absent}
                              </span>
                            )}
                            {dayGroup.counts.leave > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                                Leave: {dayGroup.counts.leave}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Users Attendance Cards Grid for this Day */}
                        <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                          {dayGroup.records.map((rec) => {
                            const u = rec.user || {};
                            const isEdited = rec.isManuallyEdited;
                            const canEdit = rec.status !== 'Weekend' && rec.status !== 'Upcoming';
                            const statusBadgeClass =
                              rec.status === 'Present'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : rec.status === 'Late'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : rec.status === 'Half Day'
                                ? 'bg-orange-50 text-orange-800 border-orange-200'
                                : rec.status === 'On Leave'
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : rec.status === 'Weekend'
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : rec.status === 'Upcoming'
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200';

                            return (
                              <div
                                key={`${u._id}_${rec.date}`}
                                className="rounded-xl border border-slate-200 bg-white hover:border-indigo-200 p-3 flex flex-col justify-between gap-2.5 shadow-2xs transition"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
                                      {u.profilePicture ? (
                                        <img
                                          src={`${API_BASE_URL}${u.profilePicture}`}
                                          className="w-full h-full object-cover"
                                          alt={u.name}
                                        />
                                      ) : (
                                        u.name?.charAt(0) || 'U'
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-slate-900 truncate">{u.name || 'Employee'}</p>
                                      <p className="text-[11px] text-slate-500 truncate">
                                        {u.department || u.designation || 'Staff'}
                                      </p>
                                    </div>
                                  </div>

                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shrink-0 ${statusBadgeClass}`}
                                  >
                                    {rec.status}
                                    {rec.status === 'Late' && rec.lateByMinutes > 0 && (
                                      <span className="font-mono lowercase text-[9px] font-normal">
                                        ({rec.lateByMinutes}m)
                                      </span>
                                    )}
                                  </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-lg p-2 border border-slate-100 text-[11px]">
                                  <div>
                                    <p className="text-[9px] uppercase font-bold text-slate-400">Punch In</p>
                                    <p className="font-mono font-semibold text-slate-800">{formatTime(rec.punchIn)}</p>
                                    {rec.punchInPhoto && (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewPhoto(`${API_BASE_URL}${rec.punchInPhoto}`)}
                                        className="text-[10px] text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                                      >
                                        Photo
                                      </button>
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-[9px] uppercase font-bold text-slate-400">Punch Out</p>
                                    <p className="font-mono font-semibold text-slate-800">{formatTime(rec.punchOut)}</p>
                                    {rec.punchOutPhoto && (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewPhoto(`${API_BASE_URL}${rec.punchOutPhoto}`)}
                                        className="text-[10px] text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                                      >
                                        Photo
                                      </button>
                                    )}
                                  </div>
                                  <div className="text-right">
                                    <p className="text-[9px] uppercase font-bold text-slate-400">Duration</p>
                                    <p className="font-mono font-bold text-slate-800">
                                      {rec.workDuration || calculateDuration(rec.punchIn, rec.punchOut)}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                                  <div className="min-w-0 truncate">
                                    {isEdited ? (
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold"
                                          title={rec.editRemarks || 'Manually modified by admin'}
                                        >
                                          <HiOutlinePencilSquare className="w-3 h-3" />
                                          <span>{rec.lastEditedBy?.name || 'Admin'}</span>
                                        </span>
                                        {(rec.editHistory || []).length > 0 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setHistoryTargetDate(rec.date);
                                              setViewHistoryRecord(rec);
                                            }}
                                            className="text-indigo-600 hover:text-indigo-800 underline font-semibold cursor-pointer"
                                          >
                                            Log ({rec.editHistory.length})
                                          </button>
                                        )}
                                      </div>
                                    ) : rec.leaveDetails?.type ? (
                                      <span className="text-purple-700 font-semibold">{rec.leaveDetails.type}</span>
                                    ) : (
                                      <span className="text-slate-400 italic">
                                        {rec.hasPunched ? 'Biometric / Web' : 'No punch record'}
                                      </span>
                                    )}
                                  </div>

                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditModal(rec, rec.date)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0"
                                    >
                                      <HiOutlinePencilSquare className="w-3 h-3" />
                                      <span>{rec.hasPunched ? 'Edit' : 'Mark'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
        </div>
      )}

      {/* ===================== TAB 3: AUDIT LOGS & CHANGE HISTORY ===================== */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HiOutlineShieldCheck className="w-5 h-5 text-indigo-600" />
                <span>Attendance Modification Audit Trail</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every manual change, retroactive punch, and status correction is logged with who changed it, when, and the reason.
              </p>
            </div>

            <button
              type="button"
              onClick={() => refetchAudit()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <HiOutlineArrowPath className="w-3.5 h-3.5" />
              <span>Refresh Log</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 border-b border-slate-200">
              <span className="flex items-center gap-1 font-medium">
                <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-500" />
                Swipe horizontally to view audit trail details
              </span>
            </div>
            <div className="overflow-x-auto touch-scroll">
              <table className="w-full text-left text-xs text-slate-700 min-w-[780px]">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold tracking-wider">
                    <th className="px-4 py-3">Attendance Date</th>
                    <th className="px-3 py-3">Employee</th>
                    <th className="px-3 py-3">Modified By</th>
                    <th className="px-3 py-3">Status Change</th>
                    <th className="px-4 py-3">Reason / Remarks</th>
                    <th className="px-3 py-3 text-right">Modified Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingAudit ? (
                    <tr>
                      <td colSpan="6" className="p-12 text-center">
                        <div className="inline-block w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                      </td>
                    </tr>
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-12 text-center text-slate-400 italic">
                        No manual attendance modifications recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <p className="font-bold text-slate-900">{log.user?.name || 'Staff'}</p>
                          <p className="text-[10px] text-slate-400">{log.user?.email}</p>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {log.editedBy?.name || 'Admin'}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                            <span className="text-slate-400">{log.previousState?.status || 'Unset'}</span>
                            <span className="text-slate-400">→</span>
                            <span className="font-bold text-indigo-600">{log.newState?.status || 'Present'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 max-w-xs truncate" title={log.reason}>
                          {log.reason || '—'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-[10px] text-slate-400 whitespace-nowrap">
                          {new Date(log.editedAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL 1: EDIT / MARK ATTENDANCE ===================== */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 shadow-2xl animate-in fade-in zoom-in-95 my-auto">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center">
                  <HiOutlinePencilSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-slate-900">
                    {editingRecord.hasPunched ? 'Modify Attendance Record' : 'Mark Manual Attendance'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Date: <strong className="text-slate-800">{editTargetDate}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEditSubmit} className="p-4 sm:p-5 space-y-4">
              {/* Employee Summary Chip */}
              <div className="flex items-center gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                  {editingRecord.user.name?.charAt(0) || 'U'}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-xs text-slate-900 truncate">{editingRecord.user.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {[editingRecord.user.designation, editingRecord.user.department].filter(Boolean).join(' • ')}
                  </p>
                </div>
              </div>

              {/* Status Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Attendance Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Present', 'Late', 'Half Day', 'Absent', 'On Leave'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, status: st })}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition border cursor-pointer text-center ${
                        editForm.status === st
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Punch Timings (Shown when Present, Late, or Half Day) */}
              {editForm.status !== 'Absent' && editForm.status !== 'On Leave' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Punch In Time</label>
                    <input
                      type="time"
                      value={editForm.punchInTime}
                      onChange={(e) => setEditForm({ ...editForm, punchInTime: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Punch Out Time</label>
                    <input
                      type="time"
                      value={editForm.punchOutTime}
                      onChange={(e) => setEditForm({ ...editForm, punchOutTime: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              {/* Mandatory Reason for Change */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Reason / Remarks for Modification <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                  placeholder="e.g. Employee forgot to punch out; Biometric device offline; Approved on-duty site visit"
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  This reason will be permanently recorded in the audit log along with your name.
                </p>
              </div>

              {/* Modal Actions */}
              <div className="pt-2 border-t border-slate-200 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="flex-1 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editMutation.isPending}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {editMutation.isPending ? (
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <HiOutlineCheckCircle className="w-4 h-4" />
                  )}
                  <span>{editMutation.isPending ? 'Saving...' : 'Save & Record Audit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL 2: VIEW RECORD EDIT HISTORY ===================== */}
      {viewHistoryRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 shadow-2xl animate-in fade-in zoom-in-95 my-auto">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-1.5">
                  <HiOutlineShieldCheck className="w-4 h-4 text-indigo-600" />
                  Edit History: {viewHistoryRecord.user.name}
                </h3>
                <p className="text-xs text-slate-500">Attendance Date: {historyTargetDate}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewHistoryRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 max-h-96 overflow-y-auto space-y-3">
              {(viewHistoryRecord.editHistory || []).length === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-6">No edit logs found for this entry.</p>
              ) : (
                viewHistoryRecord.editHistory.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 text-[10px]">
                        Changed by {item.editedBy?.name || 'Admin'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(item.editedAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-medium pt-1 text-[11px]">
                      <span className="text-slate-500">Status:</span>
                      <span className="text-rose-700">{item.previousState?.status || '—'}</span>
                      <span>→</span>
                      <span className="text-emerald-700 font-bold">{item.newState?.status || '—'}</span>
                    </div>

                    <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200">
                      <strong>Reason:</strong> {item.reason || 'No remarks provided'}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 text-right">
              <button
                type="button"
                onClick={() => setViewHistoryRecord(null)}
                className="px-4 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL 3: PHOTO PREVIEW ===================== */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm cursor-pointer"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="bg-white p-3 rounded-2xl max-w-sm w-full text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <img src={previewPhoto} alt="Punch Selfie" className="w-full h-80 object-cover rounded-xl" />
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="mt-3 px-4 py-1.5 bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAttendance;
