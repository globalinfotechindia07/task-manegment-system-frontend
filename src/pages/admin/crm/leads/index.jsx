import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import useViewMode from '../../../../hooks/useViewMode';
import {
  HiOutlineUserGroup,
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlineFunnel,
  HiOutlinePhone,
  HiOutlineEnvelope,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineXMark,
  HiOutlineCheckCircle,
  HiOutlineArrowRightCircle,
  HiOutlineCurrencyRupee,
  HiOutlineBuildingOffice2,
  HiOutlineArrowPath,
  HiOutlineTableCells,
  HiOutlineSquares2X2,
  HiOutlineArrowsRightLeft,
  HiOutlineAdjustmentsHorizontal,
} from 'react-icons/hi2';
import api from '../../../../api/axios';
import LeadFieldBuilderModal from '../../../../components/crm/LeadFieldBuilderModal';

const FALLBACK_LEAD_FIELDS = [
  { key: 'name', label: 'Contact Person Name', type: 'text', placeholder: 'e.g. Rahul Sharma', required: true, enabled: true, colSpan: 'half', options: [], isSystem: true, order: 0 },
  { key: 'companyName', label: 'Organization / Company', type: 'text', placeholder: 'e.g. Apex Tech Solutions', required: false, enabled: true, colSpan: 'half', options: [], isSystem: true, order: 1 },
  { key: 'email', label: 'Email Address', type: 'email', placeholder: 'client@company.com', required: false, enabled: true, colSpan: 'half', options: [], isSystem: true, order: 2 },
  { key: 'phone', label: 'Phone Number', type: 'tel', placeholder: '+91 98765 43210', required: false, enabled: true, colSpan: 'half', options: [], isSystem: true, order: 3 },
  { key: 'title', label: 'Inquiry Title / Requirement', type: 'text', placeholder: 'e.g. Enterprise Cloud ERP Setup for 50 Users', required: false, enabled: true, colSpan: 'full', options: [], isSystem: true, order: 4 },
  { key: 'value', label: 'Estimated Value (₹)', type: 'number', placeholder: '0', required: false, enabled: true, colSpan: 'third', options: [], isSystem: true, order: 5 },
  { key: 'source', label: 'Lead Channel', type: 'select', placeholder: 'Select channel', required: false, enabled: true, colSpan: 'third', options: ['Website', 'LinkedIn', 'Referral', 'Cold Call', 'Google Ads', 'Social Media', 'Email Campaign', 'Walk-In', 'Other'], isSystem: true, order: 6 },
  { key: 'priority', label: 'Priority', type: 'select', placeholder: 'Select priority', required: false, enabled: true, colSpan: 'third', options: ['Low', 'Medium', 'High', 'Urgent'], isSystem: true, order: 7 },
  { key: 'notes', label: 'Internal Notes', type: 'textarea', placeholder: 'Additional context about client requirement, timeline, or decision maker...', required: false, enabled: true, colSpan: 'full', options: [], isSystem: true, order: 8 },
];

const LeadsManager = () => {
  const queryClient = useQueryClient();

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [viewMode, setViewMode] = useViewMode('crm_leads_view', 'table'); // 'table' | 'cards' (cached in localStorage)

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isFieldBuilderOpen, setIsFieldBuilderOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [convertingLead, setConvertingLead] = useState(null);

  // Form State for Create / Edit
  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    email: '',
    phone: '',
    title: '',
    value: 0,
    status: 'New',
    source: 'Website',
    priority: 'Medium',
    notes: '',
    customFields: {},
  });

  // Form State for Convert
  const [convertData, setConvertData] = useState({
    dealTitle: '',
    dealAmount: 0,
    dealStage: 'Proposal',
    createCustomer: true,
  });

  // Fetch Dynamic Lead Fields Config
  const { data: leadFieldConfigData } = useQuery({
    queryKey: ['crmLeadFields'],
    queryFn: async () => {
      const { data } = await api.get('/crm/lead-fields');
      return data;
    },
  });

  const leadFields = useMemo(() => {
    const raw = leadFieldConfigData?.fields;
    if (Array.isArray(raw) && raw.length > 0) {
      return [...raw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    return FALLBACK_LEAD_FIELDS;
  }, [leadFieldConfigData]);

  const activeLeadFields = useMemo(
    () => leadFields.filter((f) => f.enabled !== false),
    [leadFields]
  );

  const customFieldMeta = useMemo(
    () => leadFields.filter((f) => !f.isSystem && f.enabled !== false),
    [leadFields]
  );

  const sourceOptions = useMemo(() => {
    const srcField = leadFields.find((f) => f.key === 'source');
    return srcField?.options?.length ? srcField.options : FALLBACK_LEAD_FIELDS[6].options;
  }, [leadFields]);

  const priorityOptions = useMemo(() => {
    const prioField = leadFields.find((f) => f.key === 'priority');
    return prioField?.options?.length ? prioField.options : FALLBACK_LEAD_FIELDS[7].options;
  }, [leadFields]);

  // Fetch leads
  const { data: leads = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['crmLeads', statusFilter, sourceFilter, priorityFilter],
    queryFn: async () => {
      const params = {};
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (sourceFilter !== 'ALL') params.source = sourceFilter;
      if (priorityFilter !== 'ALL') params.priority = priorityFilter;
      const { data } = await api.get('/crm/leads', { params });
      return data;
    },
  });

  // Client-side search filtering
  const filteredLeads = useMemo(() => {
    if (!searchTerm.trim()) return leads;
    const term = searchTerm.trim().toLowerCase();
    return leads.filter(
      (l) =>
        l.name?.toLowerCase().includes(term) ||
        l.companyName?.toLowerCase().includes(term) ||
        l.email?.toLowerCase().includes(term) ||
        l.phone?.toLowerCase().includes(term) ||
        l.title?.toLowerCase().includes(term) ||
        Object.values(l.customFields || {}).some((val) =>
          String(val || '').toLowerCase().includes(term)
        )
    );
  }, [leads, searchTerm]);

  // Lead metrics
  const stats = useMemo(() => {
    return {
      total: leads.length,
      newCount: leads.filter((l) => l.status === 'New').length,
      contacted: leads.filter((l) => l.status === 'Contacted').length,
      qualified: leads.filter((l) => l.status === 'Qualified').length,
      won: leads.filter((l) => l.status === 'Won').length,
      totalValue: leads.reduce((sum, l) => sum + (Number(l.value) || 0), 0),
    };
  }, [leads]);

  // Create or Update Mutation
  const saveLeadMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingLead) {
        const { data } = await api.put(`/crm/leads/${editingLead._id}`, payload);
        return data;
      } else {
        const { data } = await api.post('/crm/leads', payload);
        return data;
      }
    },
    onSuccess: () => {
      toast.success(editingLead ? 'Lead updated successfully!' : 'Lead created successfully!');
      setIsCreateModalOpen(false);
      setEditingLead(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['crmLeads'] });
      queryClient.invalidateQueries({ queryKey: ['crmStats'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save lead');
    },
  });

  // Delete Mutation
  const deleteLeadMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/crm/leads/${id}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Lead deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['crmLeads'] });
      queryClient.invalidateQueries({ queryKey: ['crmStats'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete lead');
    },
  });

  // Convert Mutation
  const convertMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      const { data } = await api.post(`/crm/leads/${id}/convert`, payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'Lead converted to deal & customer account!');
      setConvertingLead(null);
      queryClient.invalidateQueries({ queryKey: ['crmLeads'] });
      queryClient.invalidateQueries({ queryKey: ['recentLeads'] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['recentDeals'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['crmStats'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to convert lead');
    },
  });

  // Quick inline status change
  const handleStatusChange = async (leadId, newStatus) => {
    try {
      await api.put(`/crm/leads/${leadId}`, { status: newStatus });
      toast.success(`Status updated to ${newStatus}`);
      queryClient.invalidateQueries({ queryKey: ['crmLeads'] });
      queryClient.invalidateQueries({ queryKey: ['crmStats'] });
    } catch {
      toast.error('Failed to update status');
    }
  };

  const resetForm = () => {
    const defaultCustom = {};
    leadFields
      .filter((f) => !f.isSystem)
      .forEach((f) => {
        defaultCustom[f.key] = f.type === 'select' && f.options?.length ? f.options[0] : '';
      });
    setFormData({
      name: '',
      companyName: '',
      email: '',
      phone: '',
      title: '',
      value: 0,
      status: 'New',
      source: sourceOptions[0] || 'Website',
      priority: priorityOptions.includes('Medium') ? 'Medium' : priorityOptions[0] || 'Medium',
      notes: '',
      customFields: defaultCustom,
    });
  };

  const openCreateModal = () => {
    resetForm();
    setEditingLead(null);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (lead) => {
    setEditingLead(lead);
    setFormData({
      name: lead.name || '',
      companyName: lead.companyName || '',
      email: lead.email || '',
      phone: lead.phone || '',
      title: lead.title || '',
      value: lead.value || 0,
      status: lead.status || 'New',
      source: lead.source || sourceOptions[0] || 'Website',
      priority: lead.priority || 'Medium',
      notes: lead.notes || '',
      customFields: { ...(lead.customFields || {}) },
    });
    setIsCreateModalOpen(true);
  };

  const openConvertModal = (lead) => {
    setConvertingLead(lead);
    setConvertData({
      dealTitle: lead.title || `${lead.companyName || lead.name} Cloud Contract`,
      dealAmount: lead.value || 0,
      dealStage: 'Proposal',
      createCustomer: true,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    for (const field of activeLeadFields) {
      if (field.required) {
        const val = field.isSystem ? formData[field.key] : formData.customFields?.[field.key];
        if (val === undefined || val === null || String(val).trim() === '') {
          toast.error(`${field.label} is required`);
          return;
        }
      }
    }
    saveLeadMutation.mutate(formData);
  };

  const handleConvertSubmit = (e) => {
    e.preventDefault();
    if (!convertingLead) return;
    convertMutation.mutate({ id: convertingLead._id, payload: convertData });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* ===================== PAGE HEADER ===================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Leads & Inquiries Management
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {stats.total} Total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Capture, qualify, and convert prospective business inquiries into active deals and customer accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <HiOutlineTableCells className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <HiOutlineSquares2X2 className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
          </div>

          <button
            onClick={() => refetch()}
            disabled={isRefetching}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-xs"
            title="Refresh Leads"
          >
            <HiOutlineArrowPath className={`w-4 h-4 ${isRefetching ? 'animate-spin text-indigo-600' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setIsFieldBuilderOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            title="Configure Dynamic Lead Form Fields"
          >
            <HiOutlineAdjustmentsHorizontal className="w-4 h-4 text-indigo-600" />
            <span>Configure Fields</span>
          </button>

          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-xs cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4" />
            <span>Create New Lead</span>
          </button>
        </div>
      </div>

      {/* ===================== METRIC CARDS STRIP ===================== */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Leads</span>
          <span className="text-base sm:text-lg font-black text-slate-900 font-mono mt-0.5 block">{stats.total}</span>
        </div>
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">New Inquiries</span>
          <span className="text-base sm:text-lg font-black text-blue-700 font-mono mt-0.5 block">{stats.newCount}</span>
        </div>
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Contacted</span>
          <span className="text-base sm:text-lg font-black text-amber-700 font-mono mt-0.5 block">{stats.contacted}</span>
        </div>
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Qualified</span>
          <span className="text-base sm:text-lg font-black text-purple-700 font-mono mt-0.5 block">{stats.qualified}</span>
        </div>
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Won / Converted</span>
          <span className="text-base sm:text-lg font-black text-emerald-700 font-mono mt-0.5 block">{stats.won}</span>
        </div>
        <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Est. Pipeline</span>
          <span className="text-base sm:text-lg font-black text-slate-900 font-mono mt-0.5 block truncate">₹{stats.totalValue.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* ===================== SEARCH & FILTER BAR ===================== */}
      <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search lead person, company, email, inquiry requirement..."
            className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <HiOutlineXMark className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Dropdowns */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar touch-scroll pb-1 sm:pb-0">
          {/* Status */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 shrink-0">
            <HiOutlineFunnel className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-slate-700 text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Qualified">Qualified</option>
              <option value="Proposal">Proposal</option>
              <option value="Negotiation">Negotiation</option>
              <option value="Won">Won</option>
              <option value="Lost">Lost</option>
            </select>
          </div>

          {/* Source */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 shrink-0">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-transparent text-slate-700 text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Sources</option>
              {sourceOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 shrink-0">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-transparent text-slate-700 text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              {priorityOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {(searchTerm || statusFilter !== 'ALL' || sourceFilter !== 'ALL' || priorityFilter !== 'ALL') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('ALL');
                setSourceFilter('ALL');
                setPriorityFilter('ALL');
              }}
              className="px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-800 font-semibold cursor-pointer shrink-0"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ===================== LEADS CONTENT (TABLE / CARDS) ===================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <HiOutlineUserGroup className="w-12 h-12 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">No leads found</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {searchTerm || statusFilter !== 'ALL'
                ? 'Try clearing your filters to see all prospective customer inquiries.'
                : 'Get started by creating your first sales lead inquiry.'}
            </p>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
            >
              <HiOutlinePlus className="w-4 h-4" />
              Add Lead Inquiry
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          /* Cards View (Mobile-Friendly Stack) */
          <div className="p-3 sm:p-4 bg-slate-50/50">
            <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 mb-3 px-1">
              <span>Showing {filteredLeads.length} leads in card view</span>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className="text-indigo-600 font-bold hover:underline"
              >
                Switch to Table
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filteredLeads.map((lead) => {
                const priorityColors = {
                  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
                  High: 'bg-amber-50 text-amber-700 border-amber-200',
                  Medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                  Low: 'bg-slate-100 text-slate-600 border-slate-200',
                };

                return (
                  <div
                    key={lead._id}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between gap-3"
                  >
                    <div>
                      {/* Card Top: Name & Value */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <span className="truncate">{lead.name}</span>
                            {lead.isConverted && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                                Converted
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 truncate">
                            {lead.companyName || 'Individual Contact'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-slate-900 text-sm">
                            ₹{Number(lead.value || 0).toLocaleString('en-IN')}
                          </div>
                          <span className="text-[10px] text-slate-400">Budget</span>
                        </div>
                      </div>

                      {/* Requirement & Notes */}
                      <div className="mt-2.5 p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="font-semibold text-slate-800 text-xs truncate">
                          {lead.title || 'General Inbound Inquiry'}
                        </div>
                        {lead.notes && (
                          <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                            {lead.notes}
                          </p>
                        )}
                        {lead.customFields && Object.keys(lead.customFields).some((k) => lead.customFields[k]) && (
                          <div className="flex flex-wrap gap-1 mt-1.5 pt-1.5 border-t border-slate-200/70">
                            {customFieldMeta
                              .filter((meta) => lead.customFields[meta.key])
                              .map((meta) => (
                                <span
                                  key={meta.key}
                                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700"
                                >
                                  <strong className="text-slate-500">{meta.label}:</strong>{' '}
                                  {String(lead.customFields[meta.key])}
                                </span>
                              ))}
                          </div>
                        )}
                      </div>

                      {/* Contact Quick Buttons */}
                      <div className="grid grid-cols-2 gap-2 mt-2.5">
                        {lead.phone ? (
                          <a
                            href={`tel:${lead.phone}`}
                            className="py-1.5 px-2 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 rounded-lg text-center text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <HiOutlinePhone className="w-3.5 h-3.5 text-slate-500" />
                            <span className="truncate">{lead.phone}</span>
                          </a>
                        ) : (
                          <span className="py-1.5 px-2 bg-slate-50/50 border border-slate-100 text-slate-400 rounded-lg text-center text-[11px] flex items-center justify-center gap-1">
                            No Phone
                          </span>
                        )}

                        {lead.email ? (
                          <a
                            href={`mailto:${lead.email}`}
                            className="py-1.5 px-2 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 rounded-lg text-center text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <HiOutlineEnvelope className="w-3.5 h-3.5 text-slate-500" />
                            <span className="truncate">Email</span>
                          </a>
                        ) : (
                          <span className="py-1.5 px-2 bg-slate-50/50 border border-slate-100 text-slate-400 rounded-lg text-center text-[11px] flex items-center justify-center gap-1">
                            No Email
                          </span>
                        )}
                      </div>

                      {/* Channel, Priority & Status Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 font-medium">{lead.source}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              priorityColors[lead.priority] || priorityColors.Medium
                            }`}
                          >
                            {lead.priority}
                          </span>
                        </div>

                        <div>
                          <select
                            value={lead.status}
                            onChange={(e) => handleStatusChange(lead._id, e.target.value)}
                            className="py-1 px-2 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
                          >
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Qualified">Qualified</option>
                            <option value="Proposal">Proposal</option>
                            <option value="Negotiation">Negotiation</option>
                            <option value="Won">Won</option>
                            <option value="Lost">Lost</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                      {!lead.isConverted && (
                        <button
                          onClick={() => openConvertModal(lead)}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 mr-auto"
                          title="Convert to Deal / Customer"
                        >
                          <HiOutlineArrowRightCircle className="w-4 h-4" />
                          <span>Convert</span>
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(lead)}
                        className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1"
                      >
                        <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete lead "${lead.name}"?`)) {
                            deleteLeadMutation.mutate(lead._id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                        title="Delete Lead"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Table View with Mobile Swipe Banner & min-w-[880px] */
          <>
            <div className="sm:hidden flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 border-b border-slate-200">
              <span className="flex items-center gap-1.5 font-medium">
                <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-500" />
                Swipe horizontally to view full table
              </span>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className="text-indigo-600 font-bold hover:underline"
              >
                Switch to Cards
              </button>
            </div>
            <div className="overflow-x-auto touch-scroll">
              <table className="w-full min-w-[880px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Lead Contact & Company</th>
                    <th className="py-3 px-4">Inquiry Requirement</th>
                    <th className="py-3 px-4 text-right">Est. Value</th>
                    <th className="py-3 px-4">Channel & Priority</th>
                    <th className="py-3 px-4">Pipeline Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredLeads.map((lead) => {
                    const priorityColors = {
                      Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
                      High: 'bg-amber-50 text-amber-700 border-amber-200',
                      Medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      Low: 'bg-slate-100 text-slate-600 border-slate-200',
                    };

                    return (
                      <tr key={lead._id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Name & Company */}
                        <td className="py-3.5 px-4 min-w-[200px]">
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <span>{lead.name}</span>
                            {lead.isConverted && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                                Converted
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {lead.companyName || 'Individual Contact'}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-400">
                            {lead.phone && (
                              <a
                                href={`tel:${lead.phone}`}
                                className="hover:text-indigo-600 flex items-center gap-1"
                                title="Call Lead"
                              >
                                <HiOutlinePhone className="w-3 h-3" />
                                {lead.phone}
                              </a>
                            )}
                            {lead.email && (
                              <a
                                href={`mailto:${lead.email}`}
                                className="hover:text-indigo-600 flex items-center gap-1 truncate max-w-[140px]"
                                title="Email Lead"
                              >
                                <HiOutlineEnvelope className="w-3 h-3" />
                                {lead.email}
                              </a>
                            )}
                          </div>
                        </td>

                        {/* Requirement */}
                        <td className="py-3.5 px-4 min-w-[180px]">
                          <div className="font-semibold text-slate-900 truncate">
                            {lead.title || 'General Inbound Inquiry'}
                          </div>
                          {lead.notes && (
                            <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                              {lead.notes}
                            </div>
                          )}
                          {lead.customFields && Object.keys(lead.customFields).some((k) => lead.customFields[k]) && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {customFieldMeta
                                .filter((meta) => lead.customFields[meta.key])
                                .map((meta) => (
                                  <span
                                    key={meta.key}
                                    className="px-1.5 py-0.5 rounded bg-indigo-50/70 border border-indigo-100 text-[10px] text-indigo-800"
                                  >
                                    {meta.label}: <strong>{String(lead.customFields[meta.key])}</strong>
                                  </span>
                                ))}
                            </div>
                          )}
                        </td>

                        {/* Estimated Value */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 text-xs">
                            ₹{Number(lead.value || 0).toLocaleString('en-IN')}
                          </div>
                          <span className="text-[10px] text-slate-400">Budget</span>
                        </td>

                        {/* Channel & Priority */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 text-xs">{lead.source}</div>
                          <span
                            className={`inline-block px-1.5 py-0.2 rounded text-[10px] font-bold border mt-0.5 ${
                              priorityColors[lead.priority] || priorityColors.Medium
                            }`}
                          >
                            {lead.priority} Priority
                          </span>
                        </td>

                        {/* Status Dropdown */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            value={lead.status}
                            onChange={(e) => handleStatusChange(lead._id, e.target.value)}
                            className="py-1 px-2 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
                          >
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Qualified">Qualified</option>
                            <option value="Proposal">Proposal</option>
                            <option value="Negotiation">Negotiation</option>
                            <option value="Won">Won</option>
                            <option value="Lost">Lost</option>
                          </select>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {!lead.isConverted && (
                              <button
                                onClick={() => openConvertModal(lead)}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1"
                                title="Convert to Deal / Customer"
                              >
                                <HiOutlineArrowRightCircle className="w-3.5 h-3.5" />
                                Convert
                              </button>
                            )}
                            <button
                              onClick={() => openEditModal(lead)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                              title="Edit Lead"
                            >
                              <HiOutlinePencilSquare className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete lead "${lead.name}"?`)) {
                                  deleteLeadMutation.mutate(lead._id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                              title="Delete Lead"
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
          </>
        )}
      </div>

      {/* ===================== CREATE / EDIT LEAD MODAL (DYNAMIC FIELDS) ===================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-lg max-h-[90dvh] overflow-y-auto my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <HiOutlineUserGroup className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm truncate">
                    {editingLead ? 'Edit Lead Inquiry' : 'Add New Lead Inquiry'}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">Record sales prospect and inquiry details</p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFieldBuilderOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                  title="Customize Dynamic Form Fields"
                >
                  <HiOutlineAdjustmentsHorizontal className="w-3.5 h-3.5" />
                  <span>Customize Fields</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                {activeLeadFields.map((field) => {
                  const spanCls =
                    field.colSpan === 'full'
                      ? 'sm:col-span-6'
                      : field.colSpan === 'third'
                      ? 'sm:col-span-2'
                      : 'sm:col-span-3';

                  const fieldValue = field.isSystem
                    ? formData[field.key] ?? ''
                    : formData.customFields?.[field.key] ?? '';

                  const setFieldValue = (val) => {
                    if (field.isSystem) {
                      setFormData((prev) => ({
                        ...prev,
                        [field.key]: field.type === 'number' ? Number(val) : val,
                      }));
                    } else {
                      setFormData((prev) => ({
                        ...prev,
                        customFields: {
                          ...(prev.customFields || {}),
                          [field.key]: val,
                        },
                      }));
                    }
                  };

                  const commonInputCls =
                    'w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white';

                  return (
                    <div key={field.key} className={spanCls}>
                      <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                        {field.label} {field.required && <span className="text-rose-500">*</span>}
                      </label>

                      {field.type === 'textarea' ? (
                        <textarea
                          rows="2"
                          required={Boolean(field.required)}
                          value={fieldValue}
                          onChange={(e) => setFieldValue(e.target.value)}
                          placeholder={field.placeholder || ''}
                          className={commonInputCls}
                        />
                      ) : field.type === 'select' ? (
                        <select
                          required={Boolean(field.required)}
                          value={fieldValue}
                          onChange={(e) => setFieldValue(e.target.value)}
                          className={`${commonInputCls} cursor-pointer`}
                        >
                          {!field.required && <option value="">Select {field.label}</option>}
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type || 'text'}
                          required={Boolean(field.required)}
                          value={fieldValue}
                          onChange={(e) => setFieldValue(e.target.value)}
                          placeholder={field.placeholder || ''}
                          min={field.type === 'number' ? '0' : undefined}
                          className={`${commonInputCls} ${field.type === 'number' ? 'font-mono' : ''}`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveLeadMutation.isPending}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {saveLeadMutation.isPending ? 'Saving...' : editingLead ? 'Update Lead' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== CONVERT LEAD MODAL ===================== */}
      {convertingLead && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 bg-emerald-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <HiOutlineArrowRightCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Convert Lead to Pipeline Deal</h3>
                  <p className="text-xs text-slate-600">Advance {convertingLead.name} into an active deal</p>
                </div>
              </div>
              <button
                onClick={() => setConvertingLead(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConvertSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">Deal Title</label>
                <input
                  type="text"
                  required
                  value={convertData.dealTitle}
                  onChange={(e) => setConvertData((prev) => ({ ...prev, dealTitle: e.target.value }))}
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">Deal Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={convertData.dealAmount}
                  onChange={(e) => setConvertData((prev) => ({ ...prev, dealAmount: Number(e.target.value) }))}
                  className="w-full py-2 px-3 font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">Target Pipeline Stage</label>
                <select
                  value={convertData.dealStage}
                  onChange={(e) => setConvertData((prev) => ({ ...prev, dealStage: e.target.value }))}
                  className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-500 focus:bg-white cursor-pointer"
                >
                  <option value="Proposal">Proposal Sent</option>
                  <option value="Negotiation">In Negotiation</option>
                  <option value="Closed Won">Closed Won (Immediate)</option>
                </select>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 text-slate-800 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={convertData.createCustomer}
                    onChange={(e) => setConvertData((prev) => ({ ...prev, createCustomer: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Create Account in Customer Directory automatically</span>
                </label>
                <p className="text-[10px] text-slate-400 mt-0.5 ml-6">
                  Saves contact details to customer directory for invoicing and account tracking.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setConvertingLead(null)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={convertMutation.isPending}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {convertMutation.isPending ? 'Converting...' : 'Confirm Conversion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ===================== DYNAMIC LEAD FORM FIELD BUILDER ===================== */}
      <LeadFieldBuilderModal
        isOpen={isFieldBuilderOpen}
        onClose={() => setIsFieldBuilderOpen(false)}
        initialFields={leadFields}
      />
    </div>
  );
};

export default LeadsManager;

