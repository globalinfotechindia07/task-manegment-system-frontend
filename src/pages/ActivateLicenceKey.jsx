import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth, getRoleDashboard } from '../context/AuthContext';
import {
  HiOutlineKey,
  HiOutlineCheckCircle,
  HiOutlineBuildingOffice2,
  HiOutlineUserGroup,
  HiOutlineArrowLeft,
  HiOutlineSparkles,
  HiOutlineShieldCheck,
  HiOutlineCurrencyRupee,
  HiOutlineChartBarSquare,
} from 'react-icons/hi2';

const ActivateLicenceKey = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginWithToken } = useAuth();

  const initialTab = searchParams.get('tab') === 'partner' ? 'partner' : 'activate';
  const [mode, setMode] = useState(initialTab); // 'activate' | 'partner'

  useEffect(() => {
    setMode(searchParams.get('tab') === 'partner' ? 'partner' : 'activate');
  }, [searchParams]);

  const { data: publicTiers = [] } = useQuery({
    queryKey: ['publicLicenceTiers'],
    queryFn: async () => {
      const { data } = await api.get('/licence-keys/tiers/public');
      return Array.isArray(data) ? data : [];
    },
  });

  // Company Activation State
  const [licenceKey, setLicenceKey] = useState(searchParams.get('key') || '');
  const [verifiedInfo, setVerifiedInfo] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [activating, setActivating] = useState(false);
  const [companyForm, setCompanyForm] = useState({
    companyName: '',
    adminName: '',
    adminEmail: '',
    adminPhone: '',
    password: '',
    confirmPassword: '',
  });

  // Partner Registration State
  const [registeringPartner, setRegisteringPartner] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    name: '',
    agencyName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const handleVerifyKey = async (keyToCheck = licenceKey) => {
    const clean = String(keyToCheck || '').trim().toLowerCase();
    if (!clean) {
      toast.error('Please enter your licence key');
      return;
    }
    setVerifying(true);
    try {
      const { data } = await api.post('/licence-keys/verify', { licenceKey: clean });
      setVerifiedInfo(data);
      toast.success('Licence key verified!');
    } catch (err) {
      setVerifiedInfo(null);
      toast.error(err.response?.data?.message || 'Invalid or expired licence key');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    const qKey = searchParams.get('key');
    if (qKey) {
      setLicenceKey(qKey);
      handleVerifyKey(qKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRedeemSubmit = async (e) => {
    e.preventDefault();
    if (companyForm.password !== companyForm.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setActivating(true);
    try {
      const { data } = await api.post('/licence-keys/redeem', {
        licenceKey: licenceKey.trim().toLowerCase(),
        ...companyForm,
      });
      toast.success(data.message || 'Workspace activated!');
      if (data.token && data.user) {
        const userWithToken = { ...data.user, token: data.token };
        localStorage.setItem('user', JSON.stringify(userWithToken));
        if (typeof loginWithToken === 'function') {
          loginWithToken(userWithToken);
        }
        window.location.href = getRoleDashboard(userWithToken);
      } else {
        navigate('/login');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Activation failed');
    } finally {
      setActivating(false);
    }
  };

  const handlePartnerSignup = async (e) => {
    e.preventDefault();
    if (partnerForm.password !== partnerForm.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setRegisteringPartner(true);
    try {
      const { data } = await api.post('/licence-keys/partner/register', partnerForm);
      toast.success('Marketing Partner account created!');
      localStorage.setItem('user', JSON.stringify(data));
      window.location.href = '/marketing/dashboard';
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setRegisteringPartner(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
              <HiOutlineKey className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base text-slate-900 block leading-tight">
                Nexora Licence &amp; Partner Program
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                Reseller Keys • Single-Use Activation
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1"
            >
              <HiOutlineArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            <Link
              to="/login"
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
            >
              Partner / Admin Login
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: Complete Guide (Benefits, How to Sell, Active Tiers) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Hero Intro */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-lg">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[11px] font-bold uppercase tracking-wider">
                <HiOutlineSparkles className="w-3.5 h-3.5" />
                <span>Nexora Reseller &amp; Activation Guide</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-3">
                Buy Bulk Licence Keys at Discounted Partner Rates &amp; Sell Nexora CRM
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Marketing Partners aur Agencies bulk me single-use <code className="text-emerald-300 font-mono">nexora-...</code> licence keys kharid kar companies ko sell kar sakte hain. Har key me predefined modules, employee limit, aur yearly validity hoti hai.
              </p>
            </div>

            {/* Section 1: Benefits */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Licence Key Lene Se Kya Fayda Hai? (Key Benefits)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Direct subscription se sasta rate, instant company onboarding, aur 100% misuse protection.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <HiOutlineCurrencyRupee className="w-4 h-4 shrink-0" />
                    <span>Heavy Partner &amp; Bulk % Discount</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Super Admin ke configured yearly module rates par special <strong>Partner % Off</strong> aur bulk purchase (5+ keys) par extra <strong>Bulk Discount</strong> milta hai — high profit margin ke sath resell karein.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-indigo-800 font-bold text-xs">
                    <HiOutlineShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Single-Use Key Security</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Har <code className="font-mono text-[11px]">nexora-...</code> key sirf <strong>ek baar</strong> use ho sakti hai. Company ke account &amp; password banate hi key automatically <strong>Used / Expired</strong> ho jati hai.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                    <HiOutlineBuildingOffice2 className="w-4 h-4 shrink-0" />
                    <span>Instant Company Setup</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Client company ko alag se billing setup nahi karna padta. Key daalte hi unke Modules, Employee Limit aur 1-Year Subscription turant activate ho jate hain.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-sky-800 font-bold text-xs">
                    <HiOutlineChartBarSquare className="w-4 h-4 shrink-0" />
                    <span>Live Partner Tracking Portal</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Partner dashboard me aap dekh sakte hain ki aapki konsi key <strong>Available</strong> hai aur konsi key kis Company &amp; Admin ne redeem kar li hai.
                  </p>
                </div>
              </div>
            </div>

            {/* Section 2: How to Sell */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Licence Key Kaise Sell Kar Sakte Hain? (Step-by-Step)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  4 simple steps me apna Nexora CRM reseller business start karein.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    step: '01',
                    title: 'Marketing Partner Account Banayein',
                    desc: 'Right side me "Marketing Partner Signup" tab se apna Partner Profile banayein aur apna unique Partner Code paayein.',
                  },
                  {
                    step: '02',
                    title: 'Bulk me Keys Khareedein',
                    desc: 'Partner Portal me Tier select karein, Employee Limit aur Quantity choose karein, aur Razorpay ya Cashfree se online pay karein.',
                  },
                  {
                    step: '03',
                    title: 'Company ko Key ya Link Share Karein',
                    desc: 'Purchased key (nexora-...) ya 1-click Activation Link apne client company ko dein jahan wo apni details & password set karegi.',
                  },
                  {
                    step: '04',
                    title: 'Activation & Auto-Expiry Track Karein',
                    desc: 'Jaise hi company key activate karegi, key expire ho jayegi aur aapke Partner Dashboard par company ka naam & status show hoga.',
                  },
                ].map((item) => (
                  <div key={item.step} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex gap-3">
                    <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                      <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 3: Active Licence Tiers Preview */}
            {publicTiers.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">
                    Available Reseller Licence Tiers ({publicTiers.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMode('partner')}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Signup to Buy →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {publicTiers.map((t) => (
                    <div key={t._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-slate-900">{t.name}</h3>
                        {t.discountPercent > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            {t.discountPercent}% OFF
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Employees: {t.minEmployeeLimit}–{t.maxEmployeeLimit} • Validity: {t.validityYears} Yr
                        {t.bulkDiscountPercent > 0 ? ` • +${t.bulkDiscountPercent}% Bulk Off (${t.bulkMinQty}+ keys)` : ''}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {(t.modules || []).slice(0, 5).map((m) => (
                          <span key={m} className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-indigo-700">
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Activation & Partner Signup Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-6 py-4 bg-slate-900 text-white">
                <h2 className="text-base font-extrabold tracking-tight">
                  {mode === 'activate' ? 'Activate Company Workspace' : 'Join as Marketing Partner'}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {mode === 'activate'
                    ? 'Apni single-use licence key enter karke company account setup karein.'
                    : 'Partner profile banayein aur discounted bulk licence keys buy karein.'}
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setMode('activate')}
                  className={`py-3 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                    mode === 'activate' ? 'border-indigo-600 text-indigo-700 bg-white' : 'border-transparent text-slate-500'
                  }`}
                >
                  <HiOutlineKey className="w-4 h-4" />
                  <span>Activate Licence Key</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('partner')}
                  className={`py-3 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 cursor-pointer ${
                    mode === 'partner' ? 'border-indigo-600 text-indigo-700 bg-white' : 'border-transparent text-slate-500'
                  }`}
                >
                  <HiOutlineUserGroup className="w-4 h-4" />
                  <span>Marketing Partner Signup</span>
                </button>
              </div>

              <div className="p-6">
          {mode === 'activate' ? (
            <form onSubmit={handleRedeemSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Enter Licence Key *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="nexora-htygdtrtyqdguydgttr55t6e2rhrgyru3njvhfuyh78wrye7"
                    value={licenceKey}
                    onChange={(e) => {
                      setLicenceKey(e.target.value.trim().toLowerCase());
                      setVerifiedInfo(null);
                    }}
                    className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerifyKey()}
                    disabled={verifying}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 cursor-pointer"
                  >
                    {verifying ? 'Checking...' : 'Verify Key'}
                  </button>
                </div>
              </div>

              {verifiedInfo && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs">
                  <p className="font-bold text-emerald-800 flex items-center gap-1.5">
                    <HiOutlineCheckCircle className="w-4 h-4" />
                    <span>Valid Key: {verifiedInfo.tierName}</span>
                  </p>
                  <p className="text-emerald-700">
                    Limit: <strong>{verifiedInfo.employeeLimit} Employees</strong> • Validity:{' '}
                    <strong>{verifiedInfo.validityYears} Year</strong> • Partner: {verifiedInfo.partnerName}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(verifiedInfo.modules || []).map((m) => (
                      <span key={m} className="px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.companyName}
                    onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.adminName}
                    onChange={(e) => setCompanyForm({ ...companyForm, adminName: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Admin Email *</label>
                  <input
                    type="email"
                    required
                    value={companyForm.adminEmail}
                    onChange={(e) => setCompanyForm({ ...companyForm, adminEmail: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={companyForm.adminPhone}
                    onChange={(e) => setCompanyForm({ ...companyForm, adminPhone: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={companyForm.password}
                    onChange={(e) => setCompanyForm({ ...companyForm, password: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={companyForm.confirmPassword}
                    onChange={(e) => setCompanyForm({ ...companyForm, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={activating}
                className="w-full py-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <HiOutlineBuildingOffice2 className="w-4 h-4" />
                <span>{activating ? 'Activating Workspace...' : 'Activate Key & Create Company Account'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handlePartnerSignup} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Your Name *</label>
                  <input
                    type="text"
                    required
                    value={partnerForm.name}
                    onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Agency / Brand Name</label>
                  <input
                    type="text"
                    value={partnerForm.agencyName}
                    onChange={(e) => setPartnerForm({ ...partnerForm, agencyName: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={partnerForm.email}
                    onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={partnerForm.phone}
                    onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={partnerForm.password}
                    onChange={(e) => setPartnerForm({ ...partnerForm, password: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={partnerForm.confirmPassword}
                    onChange={(e) => setPartnerForm({ ...partnerForm, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={registeringPartner}
                className="w-full py-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md cursor-pointer"
              >
                {registeringPartner ? 'Creating Partner Account...' : 'Create Marketing Partner Profile'}
              </button>
            </form>
          )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ActivateLicenceKey;
