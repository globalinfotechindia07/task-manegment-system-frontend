import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  HiOutlineCalendarDays,
  HiOutlineExclamationTriangle,
  HiOutlineArrowRight,
  HiOutlineShieldCheck,
} from 'react-icons/hi2';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getSubscriptionExpiryMeta } from '../utils/subscriptionExpiry';

export const BlinkingRedDot = ({ className = '' }) => (
  <span className={`relative inline-flex h-2.5 w-2.5 shrink-0 ${className}`} aria-hidden="true">
    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-80" />
    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
  </span>
);

const SubscriptionExpiryBadge = ({
  subscription: propSubscription = null,
  variant = 'light', // 'light' | 'dark' | 'banner'
  showPlanName = true,
  showRenewLink = false,
  onlyWhenExpiringSoon = false,
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'Super Admin';
  const isOfficeAdmin =
    user?.role === 'Admin' ||
    user?.role === 'CTO' ||
    (user?.role || '').toLowerCase() === 'admin';

  // Keep subscription status fresh whenever the company dashboard is opened
  const { data: liveCompany } = useQuery({
    queryKey: ['liveCompanyProfile', user?._id],
    queryFn: async () => {
      const { data } = await api.get('/auth/profile');
      return data?.company || null;
    },
    enabled: Boolean(user?._id && !isSuperAdmin && !propSubscription),
    staleTime: 60 * 1000,
  });

  const resolvedSubscription = propSubscription || liveCompany?.subscription || user?.company?.subscription;
  const meta = getSubscriptionExpiryMeta(resolvedSubscription);

  if (!meta.hasEndDate || (onlyWhenExpiringSoon && !meta.isExpiringSoon)) {
    return null;
  }

  const urgencyLabel = meta.isExpired
    ? `Expired (${Math.abs(meta.daysLeft)}d ago)`
    : meta.daysLeft <= 0
    ? 'Expires Today'
    : meta.daysLeft === 1
    ? '1 day left'
    : `${meta.daysLeft} days left`;

  if (variant === 'banner') {
    return (
      <div
        className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          meta.isExpiringSoon
            ? 'bg-rose-50 border-rose-300 text-rose-900 shadow-xs'
            : 'bg-indigo-50/70 border-indigo-200 text-slate-800'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3">
          {meta.isExpiringSoon ? (
            <div className="flex items-center gap-2 shrink-0 mt-0.5 sm:mt-0">
              <BlinkingRedDot />
              <HiOutlineExclamationTriangle className="w-5 h-5 text-rose-600 animate-pulse" />
            </div>
          ) : (
            <HiOutlineShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
          )}
          <div className="text-xs sm:text-sm">
            <span className="font-bold">
              {meta.isExpired
                ? 'Subscription Expired!'
                : meta.isExpiringSoon
                ? 'Subscription Expiring Soon!'
                : `${meta.planName} Subscription Active`}
            </span>
            <span className="mx-1.5 text-slate-400">•</span>
            <span>
              Expiry Date:{' '}
              <strong className={meta.isExpiringSoon ? 'text-rose-700 font-extrabold' : 'text-slate-900'}>
                {meta.formattedDate}
              </strong>
            </span>
            <span
              className={`ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                meta.isExpiringSoon
                  ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {urgencyLabel}
            </span>
          </div>
        </div>

        {(showRenewLink || isOfficeAdmin) && (
          <Link
            to="/admin/billing"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors self-start sm:self-auto ${
              meta.isExpiringSoon
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            <span>{meta.isExpiringSoon ? 'Renew Now' : 'Manage Plan'}</span>
            <HiOutlineArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    );
  }

  if (variant === 'dark') {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
          meta.isExpiringSoon
            ? 'bg-rose-500/20 text-rose-100 border-rose-400/70 shadow-sm shadow-rose-950/50'
            : 'bg-slate-800/80 text-slate-200 border-slate-700'
        }`}
        title={`Plan: ${meta.planName} • Expires: ${meta.formattedDate}`}
      >
        {meta.isExpiringSoon ? (
          <>
            <BlinkingRedDot />
            <HiOutlineExclamationTriangle className="w-4 h-4 text-rose-400 animate-pulse shrink-0" />
          </>
        ) : (
          <HiOutlineCalendarDays className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        )}
        <span>
          {showPlanName && <span className="opacity-80 mr-1">{meta.planName}:</span>}
          {meta.isExpired ? 'Expired' : 'Expires'} <strong>{meta.formattedDate}</strong>
        </span>
        <span
          className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
            meta.isExpiringSoon
              ? 'bg-rose-600 text-white animate-pulse'
              : 'bg-white/10 text-emerald-300'
          }`}
        >
          {urgencyLabel}
        </span>
        {(showRenewLink || isOfficeAdmin) && meta.isExpiringSoon && (
          <Link
            to="/admin/billing"
            className="underline underline-offset-2 text-rose-200 hover:text-white font-bold ml-0.5"
          >
            Renew
          </Link>
        )}
      </div>
    );
  }

  // Default: 'light' pill/badge
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
        meta.isExpiringSoon
          ? 'bg-rose-50 text-rose-800 border-rose-300 shadow-xs'
          : 'bg-slate-50 text-slate-700 border-slate-200'
      }`}
      title={`Plan: ${meta.planName} • Expires: ${meta.formattedDate}`}
    >
      {meta.isExpiringSoon ? (
        <>
          <BlinkingRedDot />
          <HiOutlineExclamationTriangle className="w-4 h-4 text-rose-600 animate-pulse shrink-0" />
        </>
      ) : (
        <HiOutlineCalendarDays className="w-4 h-4 text-indigo-600 shrink-0" />
      )}
      <span>
        {showPlanName && <span className="text-slate-500 mr-1">{meta.planName} •</span>}
        {meta.isExpired ? 'Expired:' : 'Expires:'}{' '}
        <strong className={meta.isExpiringSoon ? 'text-rose-700 font-extrabold' : 'text-slate-900'}>
          {meta.formattedDate}
        </strong>
      </span>
      <span
        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
          meta.isExpiringSoon
            ? 'bg-rose-600 text-white animate-pulse'
            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        }`}
      >
        {urgencyLabel}
      </span>
      {(showRenewLink || isOfficeAdmin) && meta.isExpiringSoon && (
        <Link
          to="/admin/billing"
          className="text-rose-700 hover:text-rose-900 underline underline-offset-2 font-bold"
        >
          Renew
        </Link>
      )}
    </div>
  );
};

export default SubscriptionExpiryBadge;
