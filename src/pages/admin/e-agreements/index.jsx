import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  HiOutlineDocumentCheck,
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineEye,
  HiOutlinePrinter,
  HiOutlineExclamationTriangle,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineLockClosed,
  HiOutlineArrowPath,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import AgreementCanvasEditor from '../../../components/e-agreements/AgreementCanvasEditor';
import AgreementViewerSignModal from '../../../components/e-agreements/AgreementViewerSignModal';
import ModuleComplianceAlert from '../../../components/ModuleComplianceAlert';

const getStatusBadge = (status) => {
  switch (status) {
    case 'Signed':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <HiOutlineLockClosed className="w-3 h-3" />
          Signed &amp; Locked
        </span>
      );
    case 'Objection Raised':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
          <HiOutlineExclamationTriangle className="w-3 h-3" />
          Objection Raised
        </span>
      );
    case 'Pending Employee Sign':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
          <HiOutlineClock className="w-3 h-3" />
          Pending Employee Sign
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
          Draft
        </span>
      );
  }
};

const EAgreementsHub = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployeeFilter, setSelectedEmployeeFilter] = useState('all');

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingAgreement, setEditingAgreement] = useState(null);

  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewingAgreement, setViewingAgreement] = useState(null);

  const isSuperAdmin = user?.role === 'Super Admin';
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('all');

  const isCreator = useMemo(() => {
    const r = (user?.role || '').toLowerCase();
    return (
      ['admin', 'super admin', 'cto', 'hr manager', 'hr'].includes(r) ||
      Boolean(user?.permissions?.agreements?.create || user?.permissions?.agreements?.edit)
    );
  }, [user]);

  const { data: employeesResp } = useQuery({
    queryKey: ['agreementEmployees', selectedCompanyFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (isSuperAdmin && selectedCompanyFilter !== 'all') {
        params.append('companyId', selectedCompanyFilter);
      }
      const { data } = await api.get(`/agreements/employees?${params.toString()}`);
      return data;
    },
    enabled: isCreator,
  });

  const employees = employeesResp?.data || [];
  const companiesList = employeesResp?.companies || [];
  const companyLetterhead = employeesResp?.companyLetterhead || '';
  const companyName = employeesResp?.companyName || '';

  const {
    data: agreements = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['agreementsList', statusFilter, selectedEmployeeFilter, selectedCompanyFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (selectedEmployeeFilter !== 'all') params.append('employeeId', selectedEmployeeFilter);
      if (isSuperAdmin && selectedCompanyFilter !== 'all') params.append('companyFilter', selectedCompanyFilter);
      const { data } = await api.get(`/agreements?${params.toString()}`);
      return data?.data || [];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/agreements/${id}`);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Agreement deleted');
      queryClient.invalidateQueries({ queryKey: ['agreementsList'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete agreement');
    },
  });

  const filteredAgreements = useMemo(() => {
    if (!searchQuery.trim()) return agreements;
    const q = searchQuery.toLowerCase().trim();
    return agreements.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.agreementCode?.toLowerCase().includes(q) ||
        a.employeeName?.toLowerCase().includes(q) ||
        a.employeeEmail?.toLowerCase().includes(q)
    );
  }, [agreements, searchQuery]);

  const stats = useMemo(() => {
    return {
      total: agreements.length,
      pending: agreements.filter((a) => a.status === 'Pending Employee Sign').length,
      objections: agreements.filter((a) => a.status === 'Objection Raised').length,
      signed: agreements.filter((a) => a.status === 'Signed').length,
    };
  }, [agreements]);

  const handleOpenNew = () => {
    setEditingAgreement(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (agr) => {
    setEditingAgreement(agr);
    setIsEditorOpen(true);
  };

  const handleOpenView = (agr) => {
    setViewingAgreement(agr);
    setIsViewerOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {!isSuperAdmin && <ModuleComplianceAlert moduleKey="agreements" />}
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineDocumentCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {isCreator ? 'E-Agreement Studio & Employee Signing' : 'My Assigned Agreements'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isCreator
                ? 'Upload company letterhead background, place Admin & Employee signature coordinates, sign & send to employees.'
                : 'Review agreements sent by Admin, sign once or raise an objection.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <HiOutlineArrowPath className="w-4 h-4" />
            Refresh
          </button>

          {isCreator && (
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              <HiOutlinePlus className="w-4 h-4" />
              Create &amp; Send Agreement
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase text-slate-500">Total Agreements</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase text-indigo-600">Pending Employee Sign</span>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1">{stats.pending}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase text-amber-600">Objections Raised</span>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{stats.objections}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-2xs">
          <span className="text-[11px] font-bold uppercase text-emerald-600">Signed &amp; Locked</span>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.signed}</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { key: 'all', label: 'All' },
              ...(isCreator ? [{ key: 'Draft', label: 'Drafts' }] : []),
              { key: 'Pending Employee Sign', label: 'Pending Sign' },
              { key: 'Objection Raised', label: 'Objections' },
              { key: 'Signed', label: 'Signed & Locked' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isSuperAdmin && companiesList.length > 0 && (
              <select
                value={selectedCompanyFilter}
                onChange={(e) => {
                  setSelectedCompanyFilter(e.target.value);
                  setSelectedEmployeeFilter('all');
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="all">All Companies</option>
                {companiesList.map((comp) => (
                  <option key={comp._id} value={comp._id}>
                    {comp.name} ({comp.companyCode})
                  </option>
                ))}
              </select>
            )}
            {isCreator && (
              <select
                value={selectedEmployeeFilter}
                onChange={(e) => setSelectedEmployeeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="all">{isSuperAdmin ? 'All Recipients' : 'All Employees'}</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name}{emp.company?.name ? ` (${emp.company.name})` : ''}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 sm:w-64">
              <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title, code, employee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Agreements Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Code &amp; Title</th>
                <th className="py-3 px-4">Assigned Employee</th>
                <th className="py-3 px-4">Letterhead</th>
                <th className="py-3 px-4">Signatures</th>
                <th className="py-3 px-4">Status / Objections</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading agreements...
                  </td>
                </tr>
              ) : filteredAgreements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    {isCreator
                      ? 'No agreements found. Click "Create & Send Agreement" to begin.'
                      : 'No agreements have been assigned to you yet.'}
                  </td>
                </tr>
              ) : (
                filteredAgreements.map((agr) => {
                  const isLocked = agr.status === 'Signed' || agr.employeeSignature?.isLocked;
                  const openObjs = (agr.objections || []).filter((o) => o.status === 'Open');
                  const isIssuedBySuperAdmin = agr.createdBy?.role === 'Super Admin';
                  const canManageThis = isCreator && (!isIssuedBySuperAdmin || isSuperAdmin);

                  return (
                    <tr key={agr._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-[11px] font-bold text-indigo-700">
                          {agr.agreementCode}
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{agr.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Updated {new Date(agr.updatedAt).toLocaleDateString('en-IN')}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{agr.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{agr.employeeEmail}</div>
                        {agr.company?.name && (
                          <div className="text-[10px] font-semibold text-indigo-600 mt-0.5">
                            {agr.company.name}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {agr.letterheadUrl ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                            ✓ Custom BG Set
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Plain A4</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="text-[11px]">
                          Admin:{' '}
                          {agr.adminSignature?.signatureData ? (
                            <span className="font-bold text-emerald-700">✓ Signed</span>
                          ) : (
                            <span className="text-slate-400">Pending</span>
                          )}
                        </div>
                        <div className="text-[11px]">
                          Employee:{' '}
                          {agr.employeeSignature?.signatureData ? (
                            <span className="font-bold text-emerald-700">✓ Signed (Locked)</span>
                          ) : (
                            <span className="text-amber-600 font-semibold">Waiting</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div>{getStatusBadge(agr.status)}</div>
                        {openObjs.length > 0 && (
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-1.5 max-w-xs">
                            <strong>Objection:</strong> {openObjs[openObjs.length - 1].message}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenView(agr)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer"
                          >
                            <HiOutlineEye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>

                          {canManageThis && !isLocked && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(agr)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                            >
                              <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                              <span>{openObjs.length > 0 ? 'Resolve & Re-Send' : 'Edit / Send'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => window.open(`/api/agreements/${agr._id}/view?print=true`, '_blank')}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                            title="Print / Download PDF"
                          >
                            <HiOutlinePrinter className="w-4 h-4" />
                          </button>

                          {canManageThis && !isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Delete "${agr.title}"?`)) {
                                  deleteMutation.mutate(agr._id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              title="Delete Draft/Pending Agreement"
                            >
                              <HiOutlineTrash className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Editor Modal */}
      {isCreator && (
        <AgreementCanvasEditor
          isOpen={isEditorOpen}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingAgreement(null);
          }}
          agreement={editingAgreement}
          employees={employees}
          companyLetterhead={companyLetterhead}
          companyName={companyName}
          currentUser={user}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ['agreementsList'] })}
        />
      )}

      {/* Viewer & One-Time Sign Modal */}
      <AgreementViewerSignModal
        isOpen={isViewerOpen}
        onClose={() => {
          setIsViewerOpen(false);
          setViewingAgreement(null);
        }}
        agreement={viewingAgreement}
        currentUser={user}
        onUpdated={() => queryClient.invalidateQueries({ queryKey: ['agreementsList'] })}
      />
    </div>
  );
};

export default EAgreementsHub;
