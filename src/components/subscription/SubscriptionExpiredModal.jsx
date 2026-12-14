import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  HiOutlineExclamationTriangle,
  HiOutlineCreditCard,
  HiOutlineCheckCircle,
  HiOutlineSparkles,
  HiOutlineArrowRight,
  HiOutlineXMark,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { getSubscriptionExpiryMeta } from '../../utils/subscriptionExpiry';

const SubscriptionExpiredModal = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [dismissedForPath, setDismissedForPath] = useState(null);

  const roleLower = (user?.role || '').toLowerCase();
  const isAdminUser =
    roleLower === 'admin' ||
    roleLower === 'cto' ||
    roleLower === 'company admin';
  const isExemptRole = roleLower === 'super admin' || roleLower === 'marketing partner';
  const isBillingPage = location.pathname.startsWith('/admin/billing');

  const { data: liveCompany } = useQuery({
    queryKey: ['liveCompanyProfile', user?._id],
    queryFn: async () => {
      const { data } = await api.get('/auth/profile');
      return data?.company || null;
    },
    enabled: Boolean(user?._id && !isExemptRole),
    staleTime: 60 * 1000,
  });

  const subscription = liveCompany?.subscription || user?.company?.subscription;
  const meta = getSubscriptionExpiryMeta(subscription);
  const subStatus = (subscription?.status || '').toLowerCase();
  const isSubscriptionOver =
    Boolean(user?._id) &&
    isAdminUser &&
    !isExemptRole &&
    (subStatus === 'expired' || subStatus === 'suspended' || meta.isExpired);

  const { data: plans = [] } = useQuery({
    queryKey: ['subscriptionPlansForExpiredModal'],
    queryFn: async () => {
      const { data } = await api.get('/plans');
      return Array.isArray(data) ? data : data?.plans || [];
    },
    enabled: isSubscriptionOver && !isBillingPage,
    staleTime: 5 * 60 * 1000,
  });

  // Re-open the subscribe popup every time the admin clicks/navigates to any tab
  useEffect(() => {
    setDismissedForPath(null);
  }, [location.pathname, location.search]);

  if (!isSubscriptionOver || isBillingPage || dismissedForPath === location.pathname) {
    return null;
  }

  const activePlans = plans.filter((p) => p.isActive !== false);

  const handleGoToBilling = (planId = '') => {
    setDismissedForPath(location.pathname);
    navigate(planId ? `/admin/billing?plan=${encodeURIComponent(planId)}` : '/admin/billing');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-900/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl border border-rose-200 shadow-2xl max-w-3xl w-full my-auto overflow-hidden flex flex-col max-h-[92dvh] animate-in fade-in zoom-in-95 duration-200">
        {/* Urgent Header */}
        <div className="px-5 sm:px-7 py-5 bg-gradient-to-r from-rose-600 via-rose-700 to-indigo-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <HiOutlineExclamationTriangle className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                Subscription Expired
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight mt-1">
                Your Company Subscription Has Ended
              </h2>
              <p className="text-xs sm:text-sm text-rose-100 mt-0.5">
                {meta.planName} expired {meta.hasEndDate ? `on ${meta.formattedDate}` : 'recently'}. Please subscribe or renew a plan to continue uninterrupted access.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDismissedForPath(location.pathname)}
            title="Close temporarily"
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* Plans List */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-5">
          {activePlans.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <HiOutlineSparkles className="w-4 h-4 text-indigo-600" />
                  <span>Choose a Subscription Plan to Renew</span>
                </h3>
                <span className="text-[11px] text-slate-500 font-semibold">Instant Activation</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {activePlans.slice(0, 6).map((plan) => (
                  <div
                    key={plan._id}
                    className="rounded-2xl border border-slate-200 hover:border-indigo-400 bg-slate-50/70 hover:bg-white p-4 flex flex-col justify-between gap-3 transition shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-extrabold text-slate-900 truncate">{plan.name}</h4>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold shrink-0">
                          {plan.billingCycle || 'Monthly'}
                        </span>
                      </div>
                      <p className="text-2xl font-black text-indigo-700 font-mono">
                        ₹{(plan.price || 0).toLocaleString('en-IN')}
                        <span className="text-xs font-medium text-slate-500">
                          /{plan.billingCycle === 'Yearly' ? 'yr' : 'mo'}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Up to <strong>{plan.maxEmployees || 25}</strong> Employees
                      </p>
                      {Array.isArray(plan.features) && plan.features.length > 0 && (
                        <ul className="space-y-1 pt-1">
                          {plan.features.slice(0, 3).map((feat, idx) => (
                            <li key={idx} className="flex items-start gap-1.5 text-[11px] text-slate-600">
                              <HiOutlineCheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="line-clamp-1">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleGoToBilling(plan._id)}
                      className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <span>Subscribe Plan</span>
                      <HiOutlineArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800">Renew Your Company Plan</p>
              <p className="text-xs text-slate-500">
                Open the Billing &amp; Subscription page to select a plan and complete payment.
              </p>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Sign Out
            </button>

            <button
              type="button"
              onClick={() => handleGoToBilling()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-md cursor-pointer"
            >
              <HiOutlineCreditCard className="w-4 h-4" />
              <span>Go to Billing &amp; Subscribe Plan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionExpiredModal;
