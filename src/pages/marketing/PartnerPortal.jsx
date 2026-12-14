import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { loadRazorpaySDK, openCashfreeCheckout } from '../../utils/paymentSdks';
import {
  HiOutlineKey,
  HiOutlineClipboardDocument,
  HiOutlineShoppingCart,
  HiOutlineCheckCircle,
  HiOutlineBuildingOffice2,
  HiOutlineSparkles,
  HiOutlineLink,
} from 'react-icons/hi2';

const PartnerPortal = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('keys'); // 'keys' | 'buy'
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Bulk Buy State
  const [selectedTierId, setSelectedTierId] = useState('');
  const [employeeLimit, setEmployeeLimit] = useState(25);
  const [quantity, setQuantity] = useState(5);
  const [preferredGateway, setPreferredGateway] = useState('');
  const [isPaying, setIsPaying] = useState(false);

  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['marketingPartnerDashboard'],
    queryFn: async () => {
      const { data } = await api.get('/licence-keys/my-dashboard');
      return data;
    },
  });

  const partner = dashboardData?.partner || {};
  const keys = useMemo(() => dashboardData?.keys || [], [dashboardData]);
  const tiers = useMemo(() => dashboardData?.tiers || [], [dashboardData]);
  const activeGateway = dashboardData?.activeGateway || {};
  const stats = dashboardData?.stats || {
    totalKeys: 0,
    availableKeys: 0,
    usedKeys: 0,
    revokedKeys: 0,
    totalSpent: 0,
  };

  const selectedTier = useMemo(() => {
    if (selectedTierId) {
      return tiers.find((t) => t._id === selectedTierId) || tiers[0] || null;
    }
    return tiers[0] || null;
  }, [tiers, selectedTierId]);

  const quote = useMemo(() => {
    if (!selectedTier) return null;
    const minEmp = Math.max(1, Number(selectedTier.minEmployeeLimit) || 1);
    const maxEmp = Math.max(minEmp, Number(selectedTier.maxEmployeeLimit) || 500);
    const clampedEmp = Math.min(maxEmp, Math.max(minEmp, Number(employeeLimit) || selectedTier.defaultEmployeeLimit || 25));
    const qty = Math.min(100, Math.max(1, Number(quantity) || 1));
    const years = Math.max(1, Number(selectedTier.validityYears) || 1);

    const perEmpYearly = Number(selectedTier.computedPerEmpYearly ?? selectedTier.perEmployeeYearlyPrice) || 0;
    const grossUnit = Math.round(
      ((Number(selectedTier.baseYearlyPrice) || 0) + clampedEmp * perEmpYearly) * years
    );
    const tierDisc = Math.min(90, Math.max(0, Number(selectedTier.discountPercent) || 0));
    const afterTier = grossUnit * (1 - tierDisc / 100);
    const bulkMin = Math.max(2, Number(selectedTier.bulkMinQty) || 5);
    const bulkDisc = qty >= bulkMin ? Math.min(50, Math.max(0, Number(selectedTier.bulkDiscountPercent) || 0)) : 0;
    const finalUnit = Math.max(1, Math.round(afterTier * (1 - bulkDisc / 100)));
    const total = finalUnit * qty;

    return {
      employeeLimit: clampedEmp,
      minEmp,
      maxEmp,
      quantity: qty,
      years,
      grossUnit,
      tierDisc,
      bulkDisc,
      bulkMin,
      finalUnit,
      total,
      savings: Math.max(0, grossUnit * qty - total),
    };
  }, [selectedTier, employeeLimit, quantity]);

  const handleSelectTier = (tier) => {
    setSelectedTierId(tier._id);
    setEmployeeLimit(tier.defaultEmployeeLimit || 25);
  };

  const handleBuyBulkKeys = async () => {
    if (!selectedTier || !quote) return;
    setIsPaying(true);
    try {
      const { data: orderData } = await api.post('/licence-keys/create-order', {
        tierId: selectedTier._id,
        employeeLimit: quote.employeeLimit,
        quantity: quote.quantity,
        preferredGateway: preferredGateway || activeGateway.activeProvider || undefined,
      });

      if (orderData.gateway === 'razorpay') {
        const sdkLoaded = await loadRazorpaySDK();
        if (!sdkLoaded || !window.Razorpay) {
          toast.error('Failed to load Razorpay checkout SDK');
          setIsPaying(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency || 'INR',
          name: 'Nexora Partner Store',
          description: `${quote.quantity}x ${selectedTier.name} (${quote.employeeLimit} Emp/Key)`,
          order_id: orderData.orderId,
          prefill: {
            name: partner.name || '',
            email: partner.email || '',
            contact: partner.phone || '',
          },
          handler: async (response) => {
            try {
              const { data: verifyRes } = await api.post('/licence-keys/verify-order', {
                gateway: 'razorpay',
                tierId: selectedTier._id,
                employeeLimit: quote.employeeLimit,
                quantity: quote.quantity,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              toast.success(verifyRes.message || 'Licence keys generated!');
              queryClient.invalidateQueries({ queryKey: ['marketingPartnerDashboard'] });
              setActiveTab('keys');
            } catch (err) {
              toast.error(err.response?.data?.message || 'Payment verification failed');
            } finally {
              setIsPaying(false);
            }
          },
          modal: {
            ondismiss: () => setIsPaying(false),
          },
        });
        rzp.open();
      } else if (orderData.gateway === 'cashfree') {
        await openCashfreeCheckout({
          paymentSessionId: orderData.paymentSessionId,
          environment: orderData.environment,
        });
        const { data: verifyRes } = await api.post('/licence-keys/verify-order', {
          gateway: 'cashfree',
          tierId: selectedTier._id,
          employeeLimit: quote.employeeLimit,
          quantity: quote.quantity,
          orderId: orderData.orderId,
        });
        toast.success(verifyRes.message || 'Licence keys generated!');
        queryClient.invalidateQueries({ queryKey: ['marketingPartnerDashboard'] });
        setActiveTab('keys');
        setIsPaying(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initiate payment');
      setIsPaying(false);
    }
  };

  const copyText = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const filteredKeys = keys.filter((k) => {
    if (statusFilter !== 'All' && k.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      return (
        k.key?.toLowerCase().includes(q) ||
        k.tierName?.toLowerCase().includes(q) ||
        k.redeemedByCompany?.name?.toLowerCase().includes(q) ||
        k.redeemedByUser?.email?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (isLoading) {
    return (
      <div className="p-12 text-center text-sm text-slate-400">Loading Marketing Partner Portal...</div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Partner Profile & Stats Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[11px] font-bold uppercase">
              Marketing Partner Profile
            </span>
            {partner.partnerCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-mono text-[11px] font-bold">
                {partner.partnerCode}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{partner.name}</h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {partner.agencyName ? `${partner.agencyName} • ` : ''}
            {partner.email}
            {partner.phone ? ` • ${partner.phone}` : ''}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white/10 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-slate-300">Total Keys</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{stats.totalKeys}</p>
          </div>
          <div className="bg-emerald-500/15 border border-emerald-400/20 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-emerald-200">Available</p>
            <p className="text-xl font-extrabold font-mono text-emerald-300 mt-0.5">{stats.availableKeys}</p>
          </div>
          <div className="bg-amber-500/15 border border-amber-400/20 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-amber-200">Used / Sold</p>
            <p className="text-xl font-extrabold font-mono text-amber-300 mt-0.5">{stats.usedKeys}</p>
          </div>
          <div className="bg-white/10 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] uppercase font-bold text-slate-300">Total Invested</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">
              ₹{(stats.totalSpent || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('keys')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === 'keys' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          <HiOutlineKey className="w-4 h-4" />
          <span>My Licence Keys ({keys.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('buy')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
            activeTab === 'buy' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
          }`}
        >
          <HiOutlineShoppingCart className="w-4 h-4" />
          <span>Buy Bulk Licence Keys</span>
        </button>
      </div>

      {/* TAB 1: MY LICENCE KEYS */}
      {activeTab === 'keys' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Search key code, tier, or company using it..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex gap-1.5">
              {['All', 'Available', 'Used', 'Revoked'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    statusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredKeys.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-dashed border-slate-300 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700">No licence keys found</p>
              <button
                type="button"
                onClick={() => setActiveTab('buy')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer"
              >
                <HiOutlineShoppingCart className="w-4 h-4" />
                <span>Buy Bulk Licence Keys</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredKeys.map((k) => {
                const activateLink = `${window.location.origin}/activate-key?key=${encodeURIComponent(k.key)}`;
                return (
                  <div
                    key={k._id}
                    className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                      k.status === 'Available' ? 'border-emerald-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-extrabold text-sm text-slate-900">{k.key}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            k.status === 'Available'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : k.status === 'Used'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {k.status === 'Used' ? 'Used / Expired' : k.status}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600">
                        <p className="font-bold text-slate-800">{k.tierName}</p>
                        <p className="text-[11px] text-slate-500">
                          {k.employeeLimit} Employees • {k.validityYears} Year • Paid ₹{(k.unitPricePaid || 0).toLocaleString('en-IN')}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {(k.modules || []).map((m) => (
                          <span key={m} className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                            {m}
                          </span>
                        ))}
                      </div>

                      {k.status === 'Used' && k.redeemedByCompany && (
                        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-0.5">
                          <p className="text-[10px] font-bold uppercase text-amber-800 flex items-center gap-1">
                            <HiOutlineBuildingOffice2 className="w-3.5 h-3.5" />
                            <span>Active Company Using This Key</span>
                          </p>
                          <p className="font-bold text-slate-900">
                            {k.redeemedByCompany.name} ({k.redeemedByCompany.companyCode})
                          </p>
                          {k.redeemedByUser && (
                            <p className="text-[11px] text-slate-600">
                              Admin: {k.redeemedByUser.name} ({k.redeemedByUser.email})
                            </p>
                          )}
                          <p className="text-[10px] text-slate-500">
                            Redeemed: {new Date(k.redeemedAt).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                      )}
                    </div>

                    {k.status === 'Available' && (
                      <div className="pt-2 border-t border-slate-100 flex gap-2">
                        <button
                          type="button"
                          onClick={() => copyText(k.key, 'Licence key')}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                        >
                          <HiOutlineClipboardDocument className="w-3.5 h-3.5" />
                          <span>Copy Key</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(activateLink, 'Activation link')}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                        >
                          <HiOutlineLink className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BUY BULK LICENCE KEYS */}
      {activeTab === 'buy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Tier Cards */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">1. Choose a Licence Key Tier</h3>
            {tiers.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                No active licence tiers configured by Super Admin yet.
              </div>
            ) : (
              tiers.map((t) => {
                const isSelected = selectedTier?._id === t._id;
                return (
                  <div
                    key={t._id}
                    onClick={() => handleSelectTier(t)}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition bg-white ${
                      isSelected ? 'border-indigo-600 ring-2 ring-indigo-500/10' : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <span>{t.name}</span>
                          {t.discountPercent > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {t.discountPercent}% Partner Off
                            </span>
                          )}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>
                      </div>
                      <span className="text-xs font-mono font-bold text-indigo-700 shrink-0">
                        ₹{(t.computedPerEmpYearly ?? t.perEmployeeYearlyPrice ?? 0).toLocaleString('en-IN')}/emp/yr
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-3">
                      {(t.modules || []).map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bulk Order Calculator & Checkout */}
          <div className="lg:col-span-5">
            {selectedTier && quote && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 sticky top-20">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <HiOutlineSparkles className="w-4 h-4 text-indigo-600" />
                  <span>2. Customize Quota &amp; Bulk Quantity</span>
                </h3>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Employees per Key ({quote.employeeLimit} users • Range {quote.minEmp}–{quote.maxEmp})
                  </label>
                  <input
                    type="range"
                    min={quote.minEmp}
                    max={quote.maxEmp}
                    value={quote.employeeLimit}
                    onChange={(e) => setEmployeeLimit(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Number of Keys to Buy (Bulk {quote.bulkMin}+ gets +{selectedTier.bulkDiscountPercent || 0}% Extra Off)
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {[1, 5, 10, 25, 50].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuantity(q)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          quantity === q ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {q} {q === 1 ? 'Key' : 'Keys'}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 font-mono"
                  />
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gross Price / Key ({quote.years} Yr):</span>
                    <span className="font-mono line-through text-slate-400">₹{quote.grossUnit.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Partner Discount:</span>
                    <span className="font-bold text-emerald-700">-{quote.tierDisc}%</span>
                  </div>
                  {quote.bulkDisc > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bulk Bonus Discount:</span>
                      <span className="font-bold text-indigo-700">-{quote.bulkDisc}%</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1.5 border-t border-slate-200">
                    <span className="font-bold text-slate-800">Net Price / Key:</span>
                    <span className="font-mono font-bold text-slate-900">₹{quote.finalUnit.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-indigo-700 pt-1">
                    <span>Total Payable ({quote.quantity} Keys):</span>
                    <span className="font-mono">₹{quote.total.toLocaleString('en-IN')}</span>
                  </div>
                  {quote.savings > 0 && (
                    <p className="text-[11px] font-bold text-emerald-700 text-right">
                      You save ₹{quote.savings.toLocaleString('en-IN')}!
                    </p>
                  )}
                </div>

                {/* Active Payment Gateway Selector */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-[11px] font-bold uppercase text-slate-600">Payment Method</p>
                  {activeGateway?.razorpayEnabled || activeGateway?.cashfreeEnabled ? (
                    <div className="flex flex-wrap gap-2">
                      {activeGateway?.razorpayEnabled && (
                        <button
                          type="button"
                          onClick={() => setPreferredGateway('razorpay')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            (preferredGateway || activeGateway.activeProvider) === 'razorpay'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          Razorpay
                        </button>
                      )}
                      {activeGateway?.cashfreeEnabled && (
                        <button
                          type="button"
                          onClick={() => setPreferredGateway('cashfree')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                            (preferredGateway || activeGateway.activeProvider) === 'cashfree'
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          Cashfree
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-rose-600 font-semibold">
                      No payment gateway active. Super Admin must enable Razorpay or Cashfree.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleBuyBulkKeys}
                  disabled={isPaying}
                  className="w-full py-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <HiOutlineCheckCircle className="w-4 h-4" />
                  <span>{isPaying ? 'Processing Payment...' : `Pay ₹${quote.total.toLocaleString('en-IN')} & Generate Keys`}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PartnerPortal;
