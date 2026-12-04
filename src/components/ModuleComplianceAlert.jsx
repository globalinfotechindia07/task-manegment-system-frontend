import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineScale,
  HiOutlineCheckCircle,
  HiOutlineArrowRight,
  HiOutlineExclamationTriangle,
  HiOutlineArrowTopRightOnSquare,
} from 'react-icons/hi2';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const ModuleComplianceAlert = ({ moduleKey = 'ALL', maxItems = 2 }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['moduleGovtUpdates', moduleKey],
    queryFn: async () => {
      const params = moduleKey && moduleKey !== 'ALL' ? `?moduleKey=${moduleKey}` : '';
      const res = await api.get(`/government-updates${params}`);
      return res.data;
    },
    enabled: Boolean(user && user.role !== 'Super Admin'),
    staleTime: 60 * 1000,
  });

  const ackMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.post(`/government-updates/${id}/acknowledge`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Rule update acknowledged for your office.');
      queryClient.invalidateQueries({ queryKey: ['moduleGovtUpdates'] });
      queryClient.invalidateQueries({ queryKey: ['companyGovernmentUpdates'] });
    },
  });

  const allUpdates = data?.updates || [];
  // Prioritize unacknowledged alerts inside module banners; if all acknowledged, hide banner in specific module view so UI stays clean
  const pendingUpdates =
    moduleKey === 'ALL'
      ? allUpdates.filter((u) => !u.isCompanyAcknowledged).slice(0, maxItems)
      : allUpdates.filter((u) => !u.isCompanyAcknowledged).slice(0, maxItems);

  if (pendingUpdates.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {pendingUpdates.map((u) => {
        const isUrgent = u.priority === 'Mandatory / Urgent';
        return (
          <div
            key={u._id}
            className={`rounded-xl border p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs ${
              isUrgent
                ? 'bg-rose-50/90 border-rose-300 text-rose-950'
                : 'bg-amber-50/80 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isUrgent
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-amber-600 text-white border-amber-700'
                }`}
              >
                {isUrgent ? (
                  <HiOutlineExclamationTriangle className="w-5 h-5 animate-pulse" />
                ) : (
                  <HiOutlineScale className="w-5 h-5" />
                )}
              </div>

              <div className="space-y-1 min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                      isUrgent ? 'bg-rose-600 text-white' : 'bg-amber-700 text-white'
                    }`}
                  >
                    Govt Rule Update
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-slate-800 border border-slate-200">
                    {u.moduleLabel}
                  </span>
                  {u.ruleNumber && (
                    <span className="font-mono text-[10px] font-bold text-slate-600 bg-white/70 px-1.5 py-0.5 rounded">
                      {u.ruleNumber}
                    </span>
                  )}
                  {u.complianceDeadline && (
                    <span className="text-[10px] font-bold text-rose-700">
                      Deadline:{' '}
                      {new Date(u.complianceDeadline).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  )}
                </div>

                <h4 className="font-bold text-sm text-slate-900">{u.title}</h4>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {u.actionRequired ? (
                    <>
                      <strong>Action Required:</strong> {u.actionRequired}
                    </>
                  ) : (
                    u.summary
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
              {u.referenceUrl && (
                <a
                  href={u.referenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
                >
                  <span>Circular</span>
                  <HiOutlineArrowTopRightOnSquare className="w-3 h-3" />
                </a>
              )}
              <Link
                to={`/government-updates?module=${u.moduleKey}`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-indigo-700 hover:bg-indigo-50 text-[11px] font-bold"
              >
                <span>Details</span>
                <HiOutlineArrowRight className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={() => ackMutation.mutate(u._id)}
                disabled={ackMutation.isPending}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shadow-xs disabled:opacity-50"
              >
                <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                <span>Acknowledge</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ModuleComplianceAlert;

