import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import {
  HiOutlineXMark,
  HiOutlineComputerDesktop,
  HiOutlinePlus,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineTrash,
  HiOutlineDocumentText,
  HiOutlineBanknotes,
  HiOutlineCalendarDays,
  HiOutlineUser,
  HiOutlineNoSymbol,
  HiOutlineArrowPath,
  HiOutlineAcademicCap,
  HiOutlineBriefcase,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { resolveMediaUrl } from '../../utils/mediaUrl';

const ASSET_CATEGORIES = [
  'Laptop',
  'Desktop',
  'Mobile / SIM',
  'Monitor / Peripherals',
  'ID Card / Access Key',
  'Vehicle / Key',
  'Software License',
  'Other',
];

const ASSET_STATUS_STYLES = {
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Returned: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Not Returned / Pending': 'bg-rose-50 text-rose-700 border-rose-200',
  Damaged: 'bg-amber-50 text-amber-800 border-amber-200',
  Lost: 'bg-rose-100 text-rose-800 border-rose-300',
};

const StaffDetailsModal = ({ user, isOpen, onClose, canEdit, onOpenDeactivate }) => {
  const queryClient = useQueryClient();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newAsset, setNewAsset] = useState({
    assetName: '',
    category: '',
    assetTag: '',
    serialNumber: '',
    conditionOnIssue: 'Good',
    assignedDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [updatingAssetId, setUpdatingAssetId] = useState(null);
  const [returnForm, setReturnForm] = useState({
    status: 'Returned',
    conditionOnReturn: 'Good',
    returnRemarks: '',
  });

  const { data: details, isLoading, refetch } = useQuery({
    queryKey: ['staffDetails', user?._id],
    queryFn: async () => {
      const { data } = await api.get(`/users/${user._id}/details`);
      return data;
    },
    enabled: Boolean(isOpen && user?._id),
  });

  const invalidateStaffQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['staffDetails', user?._id] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const assignMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post(`/users/${user._id}/assets`, payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Asset assigned to staff member');
      setShowAddForm(false);
      setNewAsset({
        assetName: '',
        category: '',
        assetTag: '',
        serialNumber: '',
        conditionOnIssue: 'Good',
        assignedDate: new Date().toISOString().split('T')[0],
        notes: '',
      });
      invalidateStaffQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to assign asset');
    },
  });

  const updateAssetMutation = useMutation({
    mutationFn: async ({ assetId, payload }) => {
      const { data } = await api.put(`/users/${user._id}/assets/${assetId}`, payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Asset status updated');
      setUpdatingAssetId(null);
      invalidateStaffQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update asset');
    },
  });

  const deleteAssetMutation = useMutation({
    mutationFn: async (assetId) => {
      const { data } = await api.delete(`/users/${user._id}/assets/${assetId}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Asset entry removed');
      invalidateStaffQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to remove asset');
    },
  });

  if (!isOpen || !user) return null;

  const staff = details?.user || user;
  const assets = details?.assets || [];
  const assetSummary = details?.assetSummary || {
    total: 0,
    assigned: 0,
    returned: 0,
    pendingRecovery: 0,
  };
  const documents = details?.documents || [];
  const salary = details?.salary || null;
  const attendanceSummary = details?.attendanceSummary || {
    present: 0,
    late: 0,
    halfDay: 0,
    absent: 0,
    onLeave: 0,
  };
  const clearance = staff.inactivationClearance;

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!newAsset.assetName.trim()) {
      toast.error('Please enter the asset name');
      return;
    }
    assignMutation.mutate(newAsset);
  };

  const openReceivePanel = (asset) => {
    setUpdatingAssetId(asset._id);
    setReturnForm({
      status: 'Returned',
      conditionOnReturn: asset.conditionOnReturn || 'Good',
      returnRemarks: asset.returnRemarks || '',
    });
  };

  const inputCls =
    'w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative bg-white sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl w-full sm:max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/90 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-sm overflow-hidden border border-indigo-200">
              {staff.profilePicture ? (
                <img
                  src={resolveMediaUrl(staff.profilePicture)}
                  alt={staff.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                staff.name?.charAt(0) || 'U'
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {staff.name}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    staff.status === 'Inactive'
                      ? 'bg-slate-100 text-slate-600 border-slate-300'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {staff.status || 'Active'}
                </span>
                {clearance?.clearanceStatus === 'Pending Recovery' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    Pending Asset Recovery
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {staff.email} • {[staff.designation, staff.department].filter(Boolean).join(' • ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => refetch()}
              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
              title="Refresh details"
            >
              <HiOutlineArrowPath className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition cursor-pointer"
              aria-label="Close"
            >
              <HiOutlineXMark className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
              <p className="text-xs text-slate-400 mt-2">Loading staff details &amp; assets...</p>
            </div>
          ) : (
            <>
              {/* Education, Work Experience & Skills */}
              {(staff.education?.length > 0 || staff.experience?.length > 0 || staff.skills?.length > 0) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  {staff.skills?.length > 0 && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                        Key Skills
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {staff.skills.map((sk, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {staff.education?.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <HiOutlineAcademicCap className="w-4 h-4 text-indigo-600" />
                          <span>Education ({staff.education.length})</span>
                        </div>
                        <div className="space-y-1.5">
                          {staff.education.map((edu, idx) => (
                            <div key={edu._id || idx} className="text-xs border-b last:border-b-0 border-slate-100 pb-1.5 last:pb-0">
                              <div className="font-bold text-slate-900">{edu.degree || 'Qualification'}</div>
                              <div className="text-[11px] text-slate-600">{edu.institution || '—'}</div>
                              {(edu.year || edu.grade) && (
                                <div className="text-[10px] text-slate-400">
                                  {[edu.year, edu.grade].filter(Boolean).join(' • ')}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {staff.experience?.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <HiOutlineBriefcase className="w-4 h-4 text-emerald-600" />
                          <span>Work Experience ({staff.experience.length})</span>
                        </div>
                        <div className="space-y-1.5">
                          {staff.experience.map((exp, idx) => (
                            <div key={exp._id || idx} className="text-xs border-b last:border-b-0 border-slate-100 pb-1.5 last:pb-0">
                              <div className="font-bold text-slate-900">
                                {exp.role || 'Role'} {exp.company ? `@ ${exp.company}` : ''}
                              </div>
                              {exp.duration && (
                                <div className="text-[10px] font-semibold text-emerald-700">{exp.duration}</div>
                              )}
                              {exp.description && (
                                <div className="text-[11px] text-slate-600 mt-0.5">{exp.description}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Inactivation Clearance Banner (Shown when Inactive or previously offboarded) */}
              {staff.status === 'Inactive' && clearance?.deactivatedAt && (
                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    clearance.clearanceStatus === 'Pending Recovery'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      {clearance.clearanceStatus === 'Pending Recovery' ? (
                        <HiOutlineExclamationTriangle className="w-4 h-4 text-rose-600" />
                      ) : (
                        <HiOutlineCheckCircle className="w-4 h-4 text-emerald-600" />
                      )}
                      Deactivation Clearance: {clearance.clearanceStatus || 'Recorded'}
                    </span>
                    <span className="text-[11px] opacity-80">
                      On {new Date(clearance.deactivatedAt).toLocaleDateString('en-IN')}
                      {clearance.deactivatedBy?.name ? ` by ${clearance.deactivatedBy.name}` : ''}
                    </span>
                  </div>
                  {clearance.reason && (
                    <p className="text-[11px]">
                      <strong>Reason:</strong> {clearance.reason}
                    </p>
                  )}
                </div>
              )}

              {/* Quick Particular Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Profile Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <HiOutlineUser className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Staff Profile</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Role:</span>
                      <span className="font-semibold text-slate-800">{staff.roleRef?.displayName || staff.role}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Total Exp:</span>
                      <span className="font-semibold text-slate-800">{staff.totalExperienceYears || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Team Head:</span>
                      <span className="font-semibold text-slate-800">{staff.teamHead?.name || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Phone:</span>
                      <span className="font-semibold text-slate-800">{staff.phone || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Joined:</span>
                      <span className="font-semibold text-slate-800">
                        {staff.createdAt
                          ? new Date(staff.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Attendance & Payroll Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <HiOutlineCalendarDays className="w-3.5 h-3.5 text-indigo-600" />
                    <span>This Month Attendance</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center pt-0.5">
                    <div className="bg-white border border-slate-200 rounded-lg py-1.5">
                      <span className="block text-[10px] text-slate-500">Present</span>
                      <span className="font-bold text-emerald-700 text-xs">{attendanceSummary.present}</span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg py-1.5">
                      <span className="block text-[10px] text-slate-500">Late</span>
                      <span className="font-bold text-amber-700 text-xs">{attendanceSummary.late}</span>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg py-1.5">
                      <span className="block text-[10px] text-slate-500">Leave</span>
                      <span className="font-bold text-purple-700 text-xs">{attendanceSummary.onLeave}</span>
                    </div>
                  </div>
                  {salary && (
                    <div className="pt-1 border-t border-slate-200 flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1">
                        <HiOutlineBanknotes className="w-3.5 h-3.5 text-emerald-600" />
                        Net Pay:
                      </span>
                      <span className="font-bold text-slate-900">
                        ₹{Number(salary.netMonthlyTakeHome || 0).toLocaleString('en-IN')}/mo
                      </span>
                    </div>
                  )}
                </div>

                {/* KYC Documents Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <HiOutlineDocumentText className="w-3.5 h-3.5 text-indigo-600" />
                      <span>KYC Documents</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {documents.length}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1 max-h-16 overflow-y-auto">
                    {documents.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic">No documents uploaded yet</p>
                    ) : (
                      documents.slice(0, 3).map((d) => (
                        <div key={d._id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-medium text-slate-700">
                            {d.customTitle || d.documentType}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">{d.status || 'Uploaded'}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <Link
                    to={`/admin/documents?userId=${staff._id}`}
                    onClick={onClose}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1"
                  >
                    View All KYC &amp; Docs →
                  </Link>
                </div>
              </div>

              {/* Assigned Assets & Company Property Section */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <HiOutlineComputerDesktop className="w-4 h-4 text-indigo-600" />
                      <span>Assigned Company Assets &amp; Handover Items</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Active: <strong className="text-indigo-700">{assetSummary.assigned}</strong> •
                      Returned: <strong className="text-emerald-700">{assetSummary.returned}</strong> •
                      Pending / Lost:{' '}
                      <strong className={assetSummary.pendingRecovery > 0 ? 'text-rose-600' : 'text-slate-700'}>
                        {assetSummary.pendingRecovery}
                      </strong>
                    </p>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setShowAddForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer self-start sm:self-auto"
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" />
                      <span>{showAddForm ? 'Close Form' : 'Assign Asset'}</span>
                    </button>
                  )}
                </div>

                {/* Inline Assign Asset Form */}
                {showAddForm && canEdit && (
                  <form
                    onSubmit={handleAssignSubmit}
                    className="p-4 bg-indigo-50/40 border-b border-indigo-100 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className={labelCls}>Asset / Item Name *</label>
                        <input
                          type="text"
                          value={newAsset.assetName}
                          onChange={(e) => setNewAsset({ ...newAsset, assetName: e.target.value })}
                          placeholder="e.g. MacBook Pro 14, Office ID Card"
                          className={inputCls}
                          required
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Category</label>
                        <input
                          type="text"
                          list="asset-category-suggestions"
                          value={newAsset.category}
                          onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
                          placeholder="e.g. Laptop, ID Card, Charger, Bike Key"
                          className={inputCls}
                        />
                        <datalist id="asset-category-suggestions">
                          {ASSET_CATEGORIES.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className={labelCls}>Asset Tag / ID</label>
                        <input
                          type="text"
                          value={newAsset.assetTag}
                          onChange={(e) => setNewAsset({ ...newAsset, assetTag: e.target.value })}
                          placeholder="e.g. AST-024"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Serial / IMEI Number</label>
                        <input
                          type="text"
                          value={newAsset.serialNumber}
                          onChange={(e) => setNewAsset({ ...newAsset, serialNumber: e.target.value })}
                          placeholder="Optional"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Condition at Issue</label>
                        <select
                          value={newAsset.conditionOnIssue}
                          onChange={(e) => setNewAsset({ ...newAsset, conditionOnIssue: e.target.value })}
                          className={inputCls}
                        >
                          <option value="New">New</option>
                          <option value="Good">Good</option>
                          <option value="Fair">Fair</option>
                          <option value="Damaged">Damaged</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Issued Date</label>
                        <input
                          type="date"
                          value={newAsset.assignedDate}
                          onChange={(e) => setNewAsset({ ...newAsset, assignedDate: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Accessories / Handover Notes</label>
                      <input
                        type="text"
                        value={newAsset.notes}
                        onChange={(e) => setNewAsset({ ...newAsset, notes: e.target.value })}
                        placeholder="e.g. Includes original Type-C charger, laptop sleeve & wireless mouse"
                        className={inputCls}
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={assignMutation.isPending}
                        className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        {assignMutation.isPending ? 'Assigning...' : 'Save Asset Assignment'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Assets List */}
                <div className="divide-y divide-slate-100">
                  {assets.length === 0 ? (
                    <div className="p-8 text-center">
                      <HiOutlineComputerDesktop className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-600">
                        No assets have been assigned to {staff.name} yet.
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Use &quot;Assign Asset&quot; above to record laptops, ID cards, phones, or equipment issued.
                      </p>
                    </div>
                  ) : (
                    assets.map((asset) => {
                      const isUpdating = updatingAssetId === asset._id;
                      return (
                        <div key={asset._id} className="p-3.5 sm:p-4 space-y-2.5 hover:bg-slate-50/50">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center flex-wrap gap-2">
                                <span className="font-bold text-xs sm:text-sm text-slate-900">
                                  {asset.assetName}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold border border-slate-200">
                                  {asset.category}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    ASSET_STATUS_STYLES[asset.status] || ASSET_STATUS_STYLES.Assigned
                                  }`}
                                >
                                  {asset.status}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                                {asset.assetTag && (
                                  <span>
                                    Tag: <strong className="text-slate-700 font-mono">{asset.assetTag}</strong>
                                  </span>
                                )}
                                {asset.serialNumber && (
                                  <span>
                                    Serial: <strong className="text-slate-700 font-mono">{asset.serialNumber}</strong>
                                  </span>
                                )}
                                <span>Condition: {asset.conditionOnIssue || 'Good'}</span>
                                <span>
                                  Issued:{' '}
                                  {asset.assignedDate
                                    ? new Date(asset.assignedDate).toLocaleDateString('en-IN')
                                    : '—'}
                                  {asset.assignedBy?.name ? ` by ${asset.assignedBy.name}` : ''}
                                </span>
                              </div>
                              {asset.notes && (
                                <p className="text-[11px] text-slate-600 italic">Notes: {asset.notes}</p>
                              )}
                              {asset.status === 'Returned' && (
                                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 inline-block">
                                  Received back on{' '}
                                  {asset.returnedDate
                                    ? new Date(asset.returnedDate).toLocaleDateString('en-IN')
                                    : '—'}
                                  {asset.receivedBy?.name ? ` by ${asset.receivedBy.name}` : ''}
                                  {asset.conditionOnReturn ? ` • Condition: ${asset.conditionOnReturn}` : ''}
                                  {asset.returnRemarks ? ` • ${asset.returnRemarks}` : ''}
                                </p>
                              )}
                              {['Not Returned / Pending', 'Damaged', 'Lost'].includes(asset.status) &&
                                asset.returnRemarks && (
                                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 inline-block">
                                    Remarks: {asset.returnRemarks}
                                  </p>
                                )}
                            </div>

                            {canEdit && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isUpdating ? setUpdatingAssetId(null) : openReceivePanel(asset)
                                  }
                                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                                >
                                  {isUpdating
                                    ? 'Cancel'
                                    : asset.status === 'Returned'
                                    ? 'Update Status'
                                    : 'Receive / Update'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    Swal.fire({
                                      title: 'Remove asset record?',
                                      text: `Remove "${asset.assetName}" from ${staff.name}'s asset history?`,
                                      icon: 'warning',
                                      showCancelButton: true,
                                      confirmButtonColor: '#ef4444',
                                      confirmButtonText: 'Remove',
                                    }).then((res) => {
                                      if (res.isConfirmed) deleteAssetMutation.mutate(asset._id);
                                    });
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                  title="Delete asset record"
                                >
                                  <HiOutlineTrash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Quick Return / Status Update Panel */}
                          {isUpdating && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                              <div>
                                <label className={labelCls}>Recovery Status</label>
                                <select
                                  value={returnForm.status}
                                  onChange={(e) => setReturnForm({ ...returnForm, status: e.target.value })}
                                  className={inputCls}
                                >
                                  <option value="Returned">Returned (Received)</option>
                                  <option value="Assigned">Assigned (Still with Staff)</option>
                                  <option value="Not Returned / Pending">Not Returned / Pending</option>
                                  <option value="Damaged">Damaged</option>
                                  <option value="Lost">Lost</option>
                                </select>
                              </div>
                              <div>
                                <label className={labelCls}>Return Condition</label>
                                <select
                                  value={returnForm.conditionOnReturn}
                                  onChange={(e) =>
                                    setReturnForm({ ...returnForm, conditionOnReturn: e.target.value })
                                  }
                                  className={inputCls}
                                >
                                  <option value="Good">Good</option>
                                  <option value="Fair">Fair</option>
                                  <option value="Damaged">Damaged</option>
                                  <option value="Missing Accessories">Missing Accessories</option>
                                </select>
                              </div>
                              <div>
                                <label className={labelCls}>Remarks</label>
                                <input
                                  type="text"
                                  value={returnForm.returnRemarks}
                                  onChange={(e) =>
                                    setReturnForm({ ...returnForm, returnRemarks: e.target.value })
                                  }
                                  placeholder="Handover remarks..."
                                  className={inputCls}
                                />
                              </div>
                              <button
                                type="button"
                                disabled={updateAssetMutation.isPending}
                                onClick={() =>
                                  updateAssetMutation.mutate({
                                    assetId: asset._id,
                                    payload: returnForm,
                                  })
                                }
                                className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {updateAssetMutation.isPending ? 'Saving...' : 'Save Status'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:px-5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {canEdit && staff.status !== 'Inactive' ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDeactivate?.(staff);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <HiOutlineNoSymbol className="w-4 h-4" />
              <span>Deactivate &amp; Check Assets</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default StaffDetailsModal;

