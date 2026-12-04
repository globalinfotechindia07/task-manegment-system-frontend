import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineTicket,
  HiOutlineBuildingOffice2,
  HiOutlineComputerDesktop,
  HiOutlineShieldCheck,
  HiOutlineLockClosed,
  HiOutlinePaperAirplane,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineArrowPath,
  HiOutlineArrowRight,
  HiOutlinePlusCircle,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import SubscriptionExpiryBadge from '../../components/SubscriptionExpiryBadge';

const TicketSolverDashboard = () => {
  const { user, setAuthSession } = useAuth();
  const queryClient = useQueryClient();

  const [selectedSubmenus, setSelectedSubmenus] = useState([]);
  const [reason, setReason] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const { data: companyStats } = useQuery({
    queryKey: ['companyTicketStats'],
    queryFn: async () => {
      const { data } = await api.get('/company-tickets/stats');
      return data?.stats || {};
    },
  });

  const { data: softwareStats } = useQuery({
    queryKey: ['softwareSupportStats'],
    queryFn: async () => {
      const { data } = await api.get('/software-support/stats');
      return data?.stats || {};
    },
  });

  const { data: catalogData } = useQuery({
    queryKey: ['permissionAccessCatalog'],
    queryFn: async () => {
      const { data } = await api.get('/permission-requests/catalog');
      return data || { catalog: [], submenusMap: {} };
    },
  });

  const { data: myRequestsData, refetch: refetchMyRequests, isLoading: loadingRequests } = useQuery({
    queryKey: ['myPermissionRequests'],
    queryFn: async () => {
      const { data } = await api.get('/permission-requests/my');
      return data || { requests: [], effectivePermissions: {} };
    },
    refetchInterval: 20000,
  });

  const submitMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/permission-requests', payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Permission request sent to Super Admin!');
      setSelectedSubmenus([]);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['myPermissionRequests'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to submit access request');
    },
  });

  const catalog = useMemo(() => catalogData?.catalog || [], [catalogData]);
  const submenusMap = useMemo(() => catalogData?.submenusMap || {}, [catalogData]);
  const myRequests = useMemo(() => myRequestsData?.requests || [], [myRequestsData]);
  const effectiveSubmenus = useMemo(
    () => myRequestsData?.effectivePermissions?.submenus || user?.permissions?.submenus || {},
    [myRequestsData, user]
  );

  const groupedCatalog = useMemo(() => {
    const groups = {};
    catalog.forEach((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return;
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    });
    return groups;
  }, [catalog, categoryFilter]);

  const categories = useMemo(
    () => ['ALL', ...new Set(catalog.map((c) => c.category))],
    [catalog]
  );

  const unlockedExtras = useMemo(
    () => catalog.filter((c) => effectiveSubmenus[c.id]),
    [catalog, effectiveSubmenus]
  );

  const handleToggleItem = (id) => {
    if (effectiveSubmenus[id]) return;
    setSelectedSubmenus((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSyncPermissions = async () => {
    try {
      const { data } = await api.get('/auth/profile');
      if (data && data._id) {
        setAuthSession({ ...user, ...data });
      }
      await refetchMyRequests();
      toast.success('Permissions synced with your current account status.');
    } catch {
      toast.error('Could not refresh permissions');
    }
  };

  const handleSubmitRequest = (e) => {
    e.preventDefault();
    if (selectedSubmenus.length === 0) {
      return toast.error('Select at least one task or module you want to request.');
    }
    if (!reason.trim()) {
      return toast.error('Please enter a brief reason for Super Admin.');
    }
    submitMutation.mutate({ requestedSubmenus: selectedSubmenus, reason: reason.trim() });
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
            Pending Super Admin
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineTicket className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Ticket Solver Workspace
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                Restricted Ticket Mode
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Welcome, <strong className="text-slate-800">{user?.name}</strong>. You have direct access to solve and chat on{' '}
              <strong>assigned tickets only</strong>. For additional tasks or modules, request Super Admin permission below.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <SubscriptionExpiryBadge variant="light" />
          <button
            type="button"
            onClick={handleSyncPermissions}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs cursor-pointer"
          >
            <HiOutlineArrowPath className="w-4 h-4 text-slate-500" />
            Sync Approved Access
          </button>
        </div>
      </div>

      {/* Quick Launch Ticket Desks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/company-support"
          className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all flex items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
              <HiOutlineBuildingOffice2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Company Support Desk
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                View &amp; solve internal company tickets assigned to you and reply in live chat.
              </p>
              <div className="flex items-center gap-3 mt-2.5 text-xs">
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-bold border border-amber-200">
                  {companyStats?.assignedToMe || 0} Active Assigned
                </span>
                <span className="text-slate-500 font-medium">
                  {companyStats?.total || 0} Total Assigned
                </span>
              </div>
            </div>
          </div>
          <HiOutlineArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/software-support"
          className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all flex items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 shrink-0">
              <HiOutlineComputerDesktop className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Software Tech Support
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Solve client-reported software bugs assigned to you and chat with clients.
              </p>
              <div className="flex items-center gap-3 mt-2.5 text-xs">
                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 font-bold border border-sky-200">
                  {softwareStats?.activeTickets || 0} Active Assigned
                </span>
                <span className="text-slate-500 font-medium">
                  {softwareStats?.totalTickets || 0} Total Assigned
                </span>
              </div>
            </div>
          </div>
          <HiOutlineArrowRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </div>

      {/* Currently Unlocked Extra Modules */}
      {unlockedExtras.length > 0 && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm mb-2">
            <HiOutlineShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Additional Modules Approved by Super Admin ({unlockedExtras.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unlockedExtras.map((item) => (
              <Link
                key={item.id}
                to={item.path}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/60 transition-colors"
              >
                <HiOutlineCheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                {item.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Request Extra Tasks / Module Access from Super Admin */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HiOutlineLockClosed className="w-5 h-5 text-indigo-600" />
                Request Other Tasks &amp; Module Access
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Need access to Daily Tasks, Projects, Attendance, Chat, etc.? Request approval directly from Super Admin.
              </p>
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white text-slate-700"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSubmitRequest} className="space-y-4">
            <div className="max-h-80 overflow-y-auto pr-1 space-y-4">
              {Object.entries(groupedCatalog).map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {category}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {items.map((item) => {
                      const alreadyGranted = Boolean(effectiveSubmenus[item.id]);
                      const isChecked = alreadyGranted || selectedSubmenus.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs transition-all ${
                            alreadyGranted
                              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900 cursor-default'
                              : isChecked
                              ? 'bg-indigo-50 border-indigo-400 text-slate-900 cursor-pointer'
                              : 'bg-slate-50/60 border-slate-200 hover:border-slate-300 text-slate-700 cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={alreadyGranted}
                            onChange={() => handleToggleItem(item.id)}
                            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="min-w-0">
                            <div className="font-bold flex items-center gap-1.5 flex-wrap">
                              <span>{item.name}</span>
                              {alreadyGranted && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700">
                                  Unlocked
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Reason for Request (Sent to Super Admin) *
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain which additional tasks/modules you need and why..."
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-500">
                {selectedSubmenus.length} new task/module(s) selected
              </span>
              <button
                type="submit"
                disabled={submitMutation.isPending || selectedSubmenus.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <HiOutlinePaperAirplane className="w-4 h-4" />
                {submitMutation.isPending ? 'Submitting...' : 'Request Super Admin Permission'}
              </button>
            </div>
          </form>
        </div>

        {/* My Requests Status History */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HiOutlinePlusCircle className="w-5 h-5 text-indigo-600" />
                My Super Admin Requests
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Track approval status for your requested tasks &amp; modules.
              </p>
            </div>
          </div>

          {loadingRequests ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading request history...</div>
          ) : myRequests.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No permission requests submitted yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">
              {myRequests.map((req) => {
                const modList =
                  req.status === 'Approved' && req.approvedSubmenus?.length > 0
                    ? req.approvedSubmenus
                    : req.requestedSubmenus || [];
                return (
                  <div
                    key={req._id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {getStatusBadge(req.status)}
                      <span className="text-[10px] text-slate-400">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {modList.map((id) => (
                        <span
                          key={id}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-semibold text-[10px]"
                        >
                          {submenusMap[id]?.name || id}
                        </span>
                      ))}
                    </div>

                    <p className="text-slate-700 leading-relaxed">{req.reason}</p>

                    {req.reviewNote && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600">
                        <strong className="text-slate-800">Super Admin Note:</strong> {req.reviewNote}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketSolverDashboard;

