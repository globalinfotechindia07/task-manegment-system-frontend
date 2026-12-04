import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineKey,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineClock,
  HiOutlineShieldCheck,
  HiOutlineXMark,
  HiOutlineBuildingOffice2,
} from 'react-icons/hi2';
import api from '../../../api/axios';

const SuperAdminPermissionRequests = () => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [reviewingRequest, setReviewingRequest] = useState(null);
  const [selectedApprovedSubmenus, setSelectedApprovedSubmenus] = useState([]);
  const [reviewNote, setReviewNote] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['superAdminPermissionRequests', statusFilter, searchTerm],
    queryFn: async () => {
      const params = { status: statusFilter };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const res = await api.get('/permission-requests', { params });
      return res.data;
    },
    refetchInterval: 15000,
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, approvedSubmenus, reviewNote: note }) => {
      const res = await api.put(`/permission-requests/${id}/review`, {
        status,
        approvedSubmenus,
        reviewNote: note,
      });
      return res.data;
    },
    onSuccess: (resData) => {
      toast.success(resData?.message || 'Permission request updated');
      setReviewingRequest(null);
      setReviewNote('');
      queryClient.invalidateQueries({ queryKey: ['superAdminPermissionRequests'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update permission request');
    },
  });

  const requests = useMemo(() => data?.requests || [], [data]);
  const stats = data?.stats || { total: 0, pending: 0, approved: 0, rejected: 0 };
  const submenusMap = data?.submenusMap || {};

  const handleOpenReview = (reqDoc) => {
    setReviewingRequest(reqDoc);
    setSelectedApprovedSubmenus([...(reqDoc.requestedSubmenus || [])]);
    setReviewNote(reqDoc.reviewNote || '');
  };

  const toggleSubmenuInModal = (id) => {
    setSelectedApprovedSubmenus((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAction = (status) => {
    if (!reviewingRequest) return;
    if (status === 'Approved' && selectedApprovedSubmenus.length === 0) {
      return toast.error('Select at least one module to approve, or Reject the request.');
    }
    reviewMutation.mutate({
      id: reviewingRequest._id,
      status,
      approvedSubmenus: selectedApprovedSubmenus,
      reviewNote,
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <HiOutlineCheckCircle className="w-3.5 h-3.5" />
            Approved
          </span>
        );
      case 'Rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <HiOutlineXCircle className="w-3.5 h-3.5" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <HiOutlineClock className="w-3.5 h-3.5" />
            Pending Review
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineKey className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Ticket Solver Access Permission Requests
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review requests from Ticket Solver users across companies who want permission to access additional tasks or modules.
            </p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <HiOutlineArrowPath className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-slate-500">Total Requests</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-amber-700">Pending Review</span>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{stats.pending}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-emerald-700">Approved</span>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.approved}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs">
          <span className="text-[11px] font-bold uppercase text-rose-700">Rejected</span>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">{stats.rejected}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by user name, email, company, or reason..."
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {['Pending', 'Approved', 'Rejected', 'ALL'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? 'All Requests' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading permission requests...</div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center">
            <HiOutlineShieldCheck className="w-11 h-11 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-800">No permission requests found</h3>
            <p className="text-xs text-slate-500 mt-1">
              When a Ticket Solver user requests access to extra modules/tasks, it will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">User &amp; Company</th>
                  <th className="py-3 px-4">Requested Tasks / Modules</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((req) => (
                  <tr key={req._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">{req.userName}</div>
                      <div className="text-[11px] text-slate-500">{req.userEmail}</div>
                      <div className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        <HiOutlineBuildingOffice2 className="w-3 h-3" />
                        {req.company?.name || req.companyName}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="flex flex-wrap gap-1">
                        {(req.requestedSubmenus || []).map((id) => {
                          const isGranted =
                            req.status === 'Approved' && (req.approvedSubmenus || []).includes(id);
                          return (
                            <span
                              key={id}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                isGranted
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {submenusMap[id]?.name || id}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-sm">
                      <p className="text-slate-700 line-clamp-2">{req.reason}</p>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Requested {new Date(req.createdAt).toLocaleString()}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(req.status)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleOpenReview(req)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          req.status === 'Pending'
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                            : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {req.status === 'Pending' ? 'Review & Decide' : 'View / Update'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {reviewingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setReviewingRequest(null)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Review Access Request
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewingRequest.userName} • {reviewingRequest.company?.name || reviewingRequest.companyName}
                </p>
              </div>
              <button
                onClick={() => setReviewingRequest(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                User&apos;s Reason
              </span>
              <p className="text-slate-800 leading-relaxed">{reviewingRequest.reason}</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Select Modules to Grant on Approval
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {(reviewingRequest.requestedSubmenus || []).map((id) => {
                  const checked = selectedApprovedSubmenus.includes(id);
                  const meta = submenusMap[id];
                  return (
                    <label
                      key={id}
                      className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                        checked
                          ? 'bg-indigo-50 border-indigo-400 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSubmenuInModal(id)}
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <div className="font-bold">{meta?.name || id}</div>
                        <div className="text-[10px] text-slate-500">{meta?.category}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Super Admin Decision Note (Optional)
              </label>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Add approval or rejection feedback for the user..."
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReviewingRequest(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reviewMutation.isPending}
                onClick={() => handleAction('Rejected')}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Reject Request
              </button>
              <button
                type="button"
                disabled={reviewMutation.isPending}
                onClick={() => handleAction('Approved')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {reviewMutation.isPending ? 'Saving...' : 'Approve & Grant Access'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminPermissionRequests;

