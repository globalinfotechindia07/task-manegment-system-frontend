import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineScale,
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineInformationCircle,
  HiOutlineBellAlert,
  HiOutlineBuildingOffice2,
  HiOutlineXMark,
  HiOutlineLink,
  HiOutlineEye,
} from 'react-icons/hi2';
import api from '../../../api/axios';

const PRIORITIES = ['Mandatory / Urgent', 'Important', 'Advisory'];

const getPriorityBadge = (priority) => {
  switch (priority) {
    case 'Mandatory / Urgent':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
          Mandatory / Urgent
        </span>
      );
    case 'Important':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          Important
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
          <HiOutlineInformationCircle className="w-3.5 h-3.5" />
          Advisory
        </span>
      );
  }
};

const EMPTY_FORM = {
  title: '',
  moduleKey: 'payroll',
  ruleNumber: '',
  authority: '',
  priority: 'Mandatory / Urgent',
  summary: '',
  actionRequired: '',
  effectiveDate: '',
  complianceDeadline: '',
  referenceUrl: '',
  targetScope: 'all',
  targetCompanies: [],
  notifyCompanies: true,
};

const SuperAdminGovernmentUpdates = () => {
  const queryClient = useQueryClient();

  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUpdate, setEditingUpdate] = useState(null);
  const [ackModalUpdate, setAckModalUpdate] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['superAdminGovUpdates', moduleFilter, priorityFilter, statusFilter, searchTerm],
    queryFn: async () => {
      const params = {
        moduleKey: moduleFilter,
        priority: priorityFilter,
        status: statusFilter,
      };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const res = await api.get('/government-updates/admin', { params });
      return res.data;
    },
  });

  const updates = useMemo(() => data?.updates || [], [data]);
  const stats = data?.stats || { total: 0, active: 0, mandatory: 0, totalAcknowledgements: 0 };
  const modules = useMemo(() => data?.modules || [], [data]);
  const companies = useMemo(() => data?.companies || [], [data]);

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingUpdate) {
        const res = await api.put(`/government-updates/${editingUpdate._id}`, payload);
        return res.data;
      }
      const res = await api.post('/government-updates', payload);
      return res.data;
    },
    onSuccess: (resData) => {
      toast.success(resData?.message || 'Government rule update saved!');
      setIsModalOpen(false);
      setEditingUpdate(null);
      setForm(EMPTY_FORM);
      queryClient.invalidateQueries({ queryKey: ['superAdminGovUpdates'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save government update');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }) => {
      const res = await api.put(`/government-updates/${id}`, { isActive });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Visibility status updated');
      queryClient.invalidateQueries({ queryKey: ['superAdminGovUpdates'] });
    },
  });

  const resendMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.put(`/government-updates/${id}`, { resendNotification: true });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Notification alert re-sent to targeted companies!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.delete(`/government-updates/${id}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Government update deleted');
      queryClient.invalidateQueries({ queryKey: ['superAdminGovUpdates'] });
    },
  });

  const handleOpenCreate = () => {
    setEditingUpdate(null);
    setForm(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingUpdate(item);
    setForm({
      title: item.title || '',
      moduleKey: item.moduleKey || 'payroll',
      ruleNumber: item.ruleNumber || '',
      authority: item.authority || '',
      priority: item.priority || 'Important',
      summary: item.summary || '',
      actionRequired: item.actionRequired || '',
      effectiveDate: item.effectiveDate ? item.effectiveDate.slice(0, 10) : '',
      complianceDeadline: item.complianceDeadline ? item.complianceDeadline.slice(0, 10) : '',
      referenceUrl: item.referenceUrl || '',
      targetScope: item.targetScope || 'all',
      targetCompanies: (item.targetCompanies || []).map((c) => c._id || c),
      notifyCompanies: false,
    });
    setIsModalOpen(true);
  };

  const handleToggleCompany = (companyId) => {
    setForm((prev) => {
      const exists = prev.targetCompanies.includes(companyId);
      return {
        ...prev,
        targetCompanies: exists
          ? prev.targetCompanies.filter((id) => id !== companyId)
          : [...prev.targetCompanies, companyId],
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Please enter a rule / update title');
    if (!form.summary.trim()) return toast.error('Please enter the rule summary');
    if (form.targetScope === 'specific' && form.targetCompanies.length === 0) {
      return toast.error('Select at least one company or choose All Companies');
    }

    const payload = {
      ...form,
      effectiveDate: form.effectiveDate || null,
      complianceDeadline: form.complianceDeadline || null,
      ...(editingUpdate ? { resendNotification: form.notifyCompanies } : {}),
    };
    saveMutation.mutate(payload);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineScale className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Government Rules &amp; Compliance Broadcasts
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Inform corporate offices about new government, statutory, PF/ESIC, GST, labour, or compliance rules linked to specific ERP modules.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <HiOutlineArrowPath className="w-4 h-4 text-slate-500" />
            Refresh
          </button>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4" />
            Publish New Govt Rule
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-500">Total Published</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-emerald-700">Active Advisories</span>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.active}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-rose-700">Mandatory / Urgent</span>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{stats.mandatory}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-indigo-700">Office Acknowledgements</span>
          <div className="text-2xl font-extrabold text-indigo-600 mt-1">{stats.totalAcknowledgements}</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, circular number, authority, module..."
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Modules</option>
            {modules.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Status</option>
            <option value="active">Active Only</option>
            <option value="archived">Archived / Inactive</option>
          </select>
        </div>
      </div>

      {/* Updates List */}
      {isLoading ? (
        <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
          Loading government rule updates...
        </div>
      ) : updates.length === 0 ? (
        <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
          <HiOutlineScale className="w-11 h-11 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No government updates published yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Publish New Govt Rule&rdquo; to inform corporate offices about any new rule or circular for a specific module.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {updates.map((item) => {
            const ackCount = item.acknowledgedBy?.length || 0;
            return (
              <div
                key={item._id}
                className={`bg-white rounded-xl border p-4 sm:p-5 shadow-xs transition-all ${
                  item.isActive ? 'border-slate-200' : 'border-slate-200 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Module: {item.moduleLabel}
                      </span>
                      {getPriorityBadge(item.priority)}
                      {item.ruleNumber && (
                        <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                          Ref: {item.ruleNumber}
                        </span>
                      )}
                      {!item.isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                          Archived
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>
                        Authority: <strong className="text-slate-700">{item.authority}</strong>
                      </span>
                      {item.effectiveDate && (
                        <span>
                          Effective:{' '}
                          <strong className="text-slate-700">
                            {new Date(item.effectiveDate).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </strong>
                        </span>
                      )}
                      {item.complianceDeadline && (
                        <span className="text-rose-700 font-semibold">
                          Deadline:{' '}
                          {new Date(item.complianceDeadline).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <HiOutlineBuildingOffice2 className="w-3.5 h-3.5 text-slate-400" />
                        {item.targetScope === 'all'
                          ? 'All Corporate Offices'
                          : `${item.targetCompanies?.length || 0} Specific Company(ies)`}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {item.summary}
                    </p>

                    {item.actionRequired && (
                      <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
                        <strong className="block text-[10px] uppercase tracking-wider text-amber-800 mb-0.5">
                          Action Required for Offices
                        </strong>
                        {item.actionRequired}
                      </div>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0">
                    <button
                      onClick={() => setAckModalUpdate(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      <HiOutlineEye className="w-3.5 h-3.5" />
                      <span>{ackCount} Acknowledged</span>
                    </button>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        onClick={() => resendMutation.mutate(item._id)}
                        disabled={!item.isActive || resendMutation.isPending}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer disabled:opacity-40"
                        title="Send Notification Reminder Again"
                      >
                        <HiOutlineBellAlert className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          toggleActiveMutation.mutate({ id: item._id, isActive: !item.isActive })
                        }
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                      >
                        {item.isActive ? 'Archive' : 'Activate'}
                      </button>
                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                        title="Edit Update"
                      >
                        <HiOutlinePencilSquare className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete government rule "${item.title}"?`)) {
                            deleteMutation.mutate(item._id);
                          }
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setIsModalOpen(false)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingUpdate ? 'Edit Government Rule Update' : 'Publish New Government Rule Update'}
                </h3>
                <p className="text-xs text-slate-500">
                  Select the affected module and inform corporate offices with clear instructions.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Affected ERP Module *
                  </label>
                  <select
                    value={form.moduleKey}
                    onChange={(e) => setForm({ ...form, moduleKey: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    {modules.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority / Severity *</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-indigo-500"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Government Rule / Update Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Revised PF Wage Limit & Monthly Challan Deadline"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Issuing Ministry / Authority
                  </label>
                  <input
                    type="text"
                    value={form.authority}
                    onChange={(e) => setForm({ ...form, authority: e.target.value })}
                    placeholder="e.g. EPFO / Ministry of Labour / GST Council"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Circular / Gazette Reference No.
                  </label>
                  <input
                    type="text"
                    value={form.ruleNumber}
                    onChange={(e) => setForm({ ...form, ruleNumber: e.target.value })}
                    placeholder="e.g. NOTIF-2026-04-EPF"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Compliance Action Deadline
                  </label>
                  <input
                    type="date"
                    value={form.complianceDeadline}
                    onChange={(e) => setForm({ ...form, complianceDeadline: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  New Government Rule Summary *
                </label>
                <textarea
                  rows={3}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Explain the new government rule or statutory amendment clearly..."
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Action Required by Corporate Offices (in this Module)
                </label>
                <textarea
                  rows={2}
                  value={form.actionRequired}
                  onChange={(e) => setForm({ ...form, actionRequired: e.target.value })}
                  placeholder="e.g. Open Payroll Settings -> update EPF rate / slab before generating next month salary..."
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Official Gazette / Portal URL (Optional)
                </label>
                <div className="relative">
                  <HiOutlineLink className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="url"
                    value={form.referenceUrl}
                    onChange={(e) => setForm({ ...form, referenceUrl: e.target.value })}
                    placeholder="https://www.epfindia.gov.in/..."
                    className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Target Offices */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block font-bold text-slate-800">Target Corporate Offices</label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      checked={form.targetScope === 'all'}
                      onChange={() => setForm({ ...form, targetScope: 'all' })}
                    />
                    All Registered Offices
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="radio"
                      checked={form.targetScope === 'specific'}
                      onChange={() => setForm({ ...form, targetScope: 'specific' })}
                    />
                    Select Specific Offices
                  </label>
                </div>

                {form.targetScope === 'specific' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pt-1">
                    {companies.map((c) => {
                      const checked = form.targetCompanies.includes(c._id);
                      return (
                        <label
                          key={c._id}
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer ${
                            checked
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleCompany(c._id)}
                          />
                          <span className="truncate">
                            {c.name} ({c.companyCode})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
                <input
                  type="checkbox"
                  checked={form.notifyCompanies}
                  onChange={(e) => setForm({ ...form, notifyCompanies: e.target.checked })}
                />
                {editingUpdate
                  ? 'Re-send real-time alert notification to Company Admins/HR/Accountants'
                  : 'Send immediate real-time notification to Company Admins, HR & Accountants'}
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingUpdate
                    ? 'Update Rule'
                    : 'Publish & Notify Companies'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Acknowledgements Viewer Modal */}
      {ackModalUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setAckModalUpdate(null)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Office Acknowledgements</h3>
                <p className="text-xs text-slate-500">{ackModalUpdate.title}</p>
              </div>
              <button
                onClick={() => setAckModalUpdate(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {!ackModalUpdate.acknowledgedBy || ackModalUpdate.acknowledgedBy.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No corporate office has acknowledged this rule yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {ackModalUpdate.acknowledgedBy.map((ack, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {ack.companyName || 'Corporate Office'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Acknowledged by {ack.userName}
                      </div>
                    </div>
                    <div className="text-[10px] text-emerald-700 font-semibold inline-flex items-center gap-1">
                      <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                      {new Date(ack.acknowledgedAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminGovernmentUpdates;

