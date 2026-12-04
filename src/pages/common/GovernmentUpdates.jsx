import { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineScale,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineExclamationTriangle,
  HiOutlineInformationCircle,
  HiOutlineCheckCircle,
  HiOutlineArrowRight,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineShieldCheck,
} from 'react-icons/hi2';
import api from '../../api/axios';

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

const GovernmentUpdates = () => {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialModule = searchParams.get('module') || 'ALL';

  const [moduleFilter, setModuleFilter] = useState(initialModule);
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [ackFilter, setAckFilter] = useState('ALL'); // 'ALL' | 'pending' | 'acknowledged'
  const [searchTerm, setSearchTerm] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['companyGovernmentUpdates', moduleFilter, priorityFilter, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (moduleFilter !== 'ALL') params.append('moduleKey', moduleFilter);
      if (priorityFilter !== 'ALL') params.append('priority', priorityFilter);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      const res = await api.get(`/government-updates?${params.toString()}`);
      return res.data;
    },
  });

  const ackMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.post(`/government-updates/${id}/acknowledge`);
      return res.data;
    },
    onSuccess: (resData) => {
      toast.success(resData?.message || 'Government rule acknowledged!');
      queryClient.invalidateQueries({ queryKey: ['companyGovernmentUpdates'] });
      queryClient.invalidateQueries({ queryKey: ['moduleGovtUpdates'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Could not acknowledge update');
    },
  });

  const updates = useMemo(() => {
    const raw = data?.updates || [];
    if (ackFilter === 'pending') return raw.filter((u) => !u.isCompanyAcknowledged);
    if (ackFilter === 'acknowledged') return raw.filter((u) => u.isCompanyAcknowledged);
    return raw;
  }, [data, ackFilter]);

  const modules = useMemo(() => data?.modules || [], [data]);
  const totalCount = data?.updates?.length || 0;
  const unacknowledgedCount = data?.unacknowledgedCount || 0;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineScale className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Government Rules &amp; Compliance Updates
              </h1>
              {unacknowledgedCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-600 text-white animate-pulse">
                  {unacknowledgedCount} Action Pending
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Official statutory, EPF/ESIC, GST, labour law, and corporate governance circulars issued by Super Admin for specific ERP modules.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs cursor-pointer self-start sm:self-auto"
        >
          <HiOutlineArrowPath className="w-4 h-4 text-slate-500" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <HiOutlineMagnifyingGlass className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search rules by title, authority, circular no., or summary..."
              className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Modules ({totalCount})</option>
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
              <option value="Mandatory / Urgent">Mandatory / Urgent</option>
              <option value="Important">Important</option>
              <option value="Advisory">Advisory</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'ALL', label: `All Updates (${totalCount})` },
            { id: 'pending', label: `Pending Review (${unacknowledgedCount})` },
            { id: 'acknowledged', label: `Acknowledged (${Math.max(0, totalCount - unacknowledgedCount)})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setAckFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                ackFilter === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Updates Cards */}
      {isLoading ? (
        <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
          Loading government rule updates...
        </div>
      ) : updates.length === 0 ? (
        <div className="bg-white p-12 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
          <HiOutlineShieldCheck className="w-11 h-11 text-emerald-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No government updates match your filter</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your corporate office is currently up to date on compliance circulars for this selection.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {updates.map((u) => (
            <div
              key={u._id}
              className={`bg-white rounded-2xl border p-5 shadow-xs space-y-3 ${
                !u.isCompanyAcknowledged && u.priority === 'Mandatory / Urgent'
                  ? 'border-rose-300 ring-1 ring-rose-500/15'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Module: {u.moduleLabel}
                    </span>
                    {getPriorityBadge(u.priority)}
                    {u.ruleNumber && (
                      <span className="font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                        Circular: {u.ruleNumber}
                      </span>
                    )}
                    {u.isCompanyAcknowledged ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                        Acknowledged by Office
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        New Update
                      </span>
                    )}
                  </div>

                  <h2 className="text-base sm:text-lg font-bold text-slate-900">{u.title}</h2>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      Authority: <strong className="text-slate-800">{u.authority}</strong>
                    </span>
                    {u.effectiveDate && (
                      <span>
                        Effective Date:{' '}
                        <strong className="text-slate-800">
                          {new Date(u.effectiveDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                      </span>
                    )}
                    {u.complianceDeadline && (
                      <span className="text-rose-700 font-bold">
                        Compliance Deadline:{' '}
                        {new Date(u.complianceDeadline).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {u.referenceUrl && (
                    <a
                      href={u.referenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      <span>Official Notice</span>
                      <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {u.modulePath && u.modulePath !== '/government-updates' && (
                    <Link
                      to={u.modulePath}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold"
                    >
                      <span>Open Module</span>
                      <HiOutlineArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}

                  {!u.isCompanyAcknowledged && (
                    <button
                      onClick={() => ackMutation.mutate(u._id)}
                      disabled={ackMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <HiOutlineCheckCircle className="w-4 h-4" />
                      <span>Acknowledge Rule</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {u.summary}
              </p>

              {u.actionRequired && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
                  <strong className="block text-[10px] uppercase tracking-wider text-amber-800 mb-0.5">
                    Required Compliance Action in {u.moduleLabel}
                  </strong>
                  {u.actionRequired}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GovernmentUpdates;

