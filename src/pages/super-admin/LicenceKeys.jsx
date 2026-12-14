import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import {
  HiOutlineKey,
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineUserGroup,
  HiOutlineCheckCircle,
  HiOutlineXMark,
  HiOutlineNoSymbol,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
} from 'react-icons/hi2';

const emptyTierForm = {
  name: '',
  description: '',
  modules: [],
  baseYearlyPrice: 0,
  perEmployeeYearlyPrice: 499,
  defaultEmployeeLimit: 25,
  minEmployeeLimit: 5,
  maxEmployeeLimit: 500,
  validityYears: 1,
  discountPercent: 15,
  bulkMinQty: 5,
  bulkDiscountPercent: 10,
  isActive: true,
};

const SuperAdminLicenceKeys = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('tiers'); // 'tiers' | 'keys' | 'partners'
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState(null);
  const [tierForm, setTierForm] = useState(emptyTierForm);

  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    name: '',
    email: '',
    phone: '',
    agencyName: '',
    password: '',
  });
  const [keySearch, setKeySearch] = useState('');
  const [keyStatusFilter, setKeyStatusFilter] = useState('All');

  // Queries
  const { data: tiers = [], isLoading: loadingTiers } = useQuery({
    queryKey: ['superAdminLicenceTiers'],
    queryFn: async () => {
      const { data } = await api.get('/licence-keys/tiers');
      return Array.isArray(data) ? data : [];
    },
  });

  const { data: platformModules = [] } = useQuery({
    queryKey: ['platformModulesForLicence'],
    queryFn: async () => {
      const { data } = await api.get('/modules');
      return Array.isArray(data) ? data : data?.modules || [];
    },
  });

  const { data: allKeysData, isLoading: loadingKeys } = useQuery({
    queryKey: ['superAdminAllLicenceKeys'],
    queryFn: async () => {
      const { data } = await api.get('/licence-keys/all');
      return data;
    },
  });

  const { data: partners = [], isLoading: loadingPartners } = useQuery({
    queryKey: ['superAdminMarketingPartners'],
    queryFn: async () => {
      const { data } = await api.get('/licence-keys/partners');
      return Array.isArray(data) ? data : [];
    },
  });

  // Mutations
  const saveTierMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingTier) {
        const { data } = await api.put(`/licence-keys/tiers/${editingTier._id}`, payload);
        return data;
      }
      const { data } = await api.post('/licence-keys/tiers', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superAdminLicenceTiers'] });
      toast.success(editingTier ? 'Licence tier updated' : 'Licence tier created');
      setTierModalOpen(false);
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save tier'),
  });

  const deleteTierMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/licence-keys/tiers/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superAdminLicenceTiers'] });
      toast.success('Licence tier deleted');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to delete tier'),
  });

  const revokeKeyMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.patch(`/licence-keys/${id}/revoke`);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['superAdminAllLicenceKeys'] });
      toast.success(data.message || 'Key status updated');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update key'),
  });

  const createPartnerMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/licence-keys/partners', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['superAdminMarketingPartners'] });
      toast.success('Marketing partner profile created');
      setPartnerModalOpen(false);
      setPartnerForm({ name: '', email: '', phone: '', agencyName: '', password: '' });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to create partner'),
  });

  const openNewTier = () => {
    setEditingTier(null);
    setTierForm(emptyTierForm);
    setTierModalOpen(true);
  };

  const openEditTier = (t) => {
    setEditingTier(t);
    setTierForm({
      name: t.name || '',
      description: t.description || '',
      modules: Array.isArray(t.modules) ? t.modules : [],
      baseYearlyPrice: t.baseYearlyPrice ?? 0,
      perEmployeeYearlyPrice: t.perEmployeeYearlyPrice ?? 499,
      defaultEmployeeLimit: t.defaultEmployeeLimit ?? 25,
      minEmployeeLimit: t.minEmployeeLimit ?? 5,
      maxEmployeeLimit: t.maxEmployeeLimit ?? 500,
      validityYears: t.validityYears ?? 1,
      discountPercent: t.discountPercent ?? 0,
      bulkMinQty: t.bulkMinQty ?? 5,
      bulkDiscountPercent: t.bulkDiscountPercent ?? 0,
      isActive: t.isActive !== false,
    });
    setTierModalOpen(true);
  };

  const toggleModule = (modKey) => {
    setTierForm((prev) => ({
      ...prev,
      modules: prev.modules.includes(modKey)
        ? prev.modules.filter((m) => m !== modKey)
        : [...prev.modules, modKey],
    }));
  };

  const allKeys = allKeysData?.keys || [];
  const stats = allKeysData?.stats || { total: 0, available: 0, used: 0, revoked: 0, revenue: 0 };

  const filteredKeys = allKeys.filter((k) => {
    if (keyStatusFilter !== 'All' && k.status !== keyStatusFilter) return false;
    if (keySearch.trim()) {
      const q = keySearch.trim().toLowerCase();
      return (
        k.key?.toLowerCase().includes(q) ||
        k.tierName?.toLowerCase().includes(q) ||
        k.purchasedBy?.name?.toLowerCase().includes(q) ||
        k.purchasedBy?.email?.toLowerCase().includes(q) ||
        k.redeemedByCompany?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
            <HiOutlineKey className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Licence Keys &amp; Marketing Partner Tiers
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Configure reseller tiers with modules, per-year pricing, employee limits &amp; % discounts, and track single-use key redemptions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPartnerModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
          >
            <HiOutlineUserGroup className="w-4 h-4 text-indigo-600" />
            <span>+ Add Partner</span>
          </button>
          <button
            type="button"
            onClick={openNewTier}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4" />
            <span>Create Licence Tier</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-[11px] font-bold uppercase text-slate-500">Licence Tiers</p>
          <p className="text-2xl font-extrabold text-slate-900 font-mono mt-1">{tiers.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total Keys Issued</p>
          <p className="text-2xl font-extrabold text-indigo-600 font-mono mt-1">{stats.total}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-[11px] font-bold uppercase text-emerald-600">Available</p>
          <p className="text-2xl font-extrabold text-emerald-600 font-mono mt-1">{stats.available}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-[11px] font-bold uppercase text-amber-600">Used / Expired</p>
          <p className="text-2xl font-extrabold text-amber-600 font-mono mt-1">{stats.used}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-[11px] font-bold uppercase text-slate-500">Partner Revenue</p>
          <p className="text-2xl font-extrabold text-slate-900 font-mono mt-1">
            ₹{(stats.revenue || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {[
          { id: 'tiers', label: `Licence Tiers (${tiers.length})` },
          { id: 'keys', label: `All Issued Keys (${allKeys.length})` },
          { id: 'partners', label: `Marketing Partners (${partners.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === tab.id
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LICENCE TIERS */}
      {activeTab === 'tiers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingTiers ? (
            <div className="col-span-full p-10 text-center text-sm text-slate-400">Loading licence tiers...</div>
          ) : tiers.length === 0 ? (
            <div className="col-span-full bg-white p-10 rounded-2xl border border-dashed border-slate-300 text-center">
              <p className="text-sm font-bold text-slate-700">No licence tiers configured yet</p>
              <p className="text-xs text-slate-500 mt-1">Create your first reseller tier with modules, per-year pricing &amp; % discount.</p>
            </div>
          ) : (
            tiers.map((tier) => (
              <div key={tier._id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{tier.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{tier.description || 'Enterprise Reseller Licence'}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        tier.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {tier.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Base Yearly Price:</span>
                      <span className="font-mono font-bold text-slate-900">₹{(tier.baseYearlyPrice || 0).toLocaleString('en-IN')}/yr</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Per Employee / Year:</span>
                      <span className="font-mono font-bold text-slate-900">₹{(tier.perEmployeeYearlyPrice || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Employee Limit Range:</span>
                      <span className="font-semibold text-slate-800">
                        {tier.minEmployeeLimit} – {tier.maxEmployeeLimit} (Default {tier.defaultEmployeeLimit})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Partner Discount:</span>
                      <span className="font-bold text-emerald-700">{tier.discountPercent || 0}% OFF</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bulk Bonus ({tier.bulkMinQty || 5}+ keys):</span>
                      <span className="font-bold text-indigo-700">+{tier.bulkDiscountPercent || 0}% OFF</span>
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                      Included Modules ({(tier.modules || []).length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {(tier.modules || []).length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">All Standard Modules</span>
                      ) : (
                        tier.modules.map((m) => (
                          <span key={m} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                            {m}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditTier(tier)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete licence tier "${tier.name}"?`)) {
                        deleteTierMutation.mutate(tier._id);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                  >
                    <HiOutlineTrash className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: ALL ISSUED KEYS */}
      {activeTab === 'keys' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Search key, tier, partner, or redeemed company..."
              value={keySearch}
              onChange={(e) => setKeySearch(e.target.value)}
              className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 w-full sm:w-80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex gap-1.5">
              {['All', 'Available', 'Used', 'Revoked'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setKeyStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    keyStatusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200 font-bold">
                <tr>
                  <th className="py-3 px-4">Licence Key</th>
                  <th className="py-3 px-4">Tier &amp; Quota</th>
                  <th className="py-3 px-4">Marketing Partner</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Redeemed By (Company / User)</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingKeys ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">Loading keys...</td>
                  </tr>
                ) : filteredKeys.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">No licence keys found.</td>
                  </tr>
                ) : (
                  filteredKeys.map((k) => (
                    <tr key={k._id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{k.key}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-800">{k.tierName}</p>
                        <p className="text-[11px] text-slate-500">
                          {k.employeeLimit} Employees • {k.validityYears} Yr
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800">{k.purchasedBy?.name || 'Partner'}</p>
                        <p className="text-[11px] text-slate-500">{k.purchasedBy?.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                        ₹{(k.unitPricePaid || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            k.status === 'Available'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : k.status === 'Used'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {k.status === 'Used' ? 'Used (Expired)' : k.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {k.redeemedByCompany ? (
                          <div>
                            <p className="font-bold text-slate-900">{k.redeemedByCompany.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {k.redeemedByUser?.name} ({k.redeemedByUser?.email})
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Not redeemed yet</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {k.status !== 'Used' && (
                          <button
                            type="button"
                            onClick={() => revokeKeyMutation.mutate(k._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          >
                            {k.status === 'Revoked' ? (
                              <>
                                <HiOutlineArrowPath className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </>
                            ) : (
                              <>
                                <HiOutlineNoSymbol className="w-3.5 h-3.5 text-rose-600" />
                                <span>Revoke</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MARKETING PARTNERS */}
      {activeTab === 'partners' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingPartners ? (
            <div className="col-span-full p-10 text-center text-sm text-slate-400">Loading partners...</div>
          ) : partners.length === 0 ? (
            <div className="col-span-full bg-white p-10 rounded-2xl border border-dashed border-slate-300 text-center">
              <p className="text-sm font-bold text-slate-700">No marketing partners registered yet</p>
            </div>
          ) : (
            partners.map((p) => (
              <div key={p._id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                    <p className="text-xs text-slate-500">{p.agencyName || 'Independent Marketing Partner'}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                    {p.partnerCode || 'PARTNER'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-0.5">
                  <p>{p.email}</p>
                  {p.phone && <p>{p.phone}</p>}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-[10px] text-slate-500 font-bold">Total</p>
                    <p className="text-sm font-extrabold text-slate-900 font-mono">{p.stats?.totalKeys || 0}</p>
                  </div>
                  <div className="bg-emerald-50 rounded-lg p-2">
                    <p className="text-[10px] text-emerald-700 font-bold">Available</p>
                    <p className="text-sm font-extrabold text-emerald-700 font-mono">{p.stats?.availableKeys || 0}</p>
                  </div>
                  <div className="bg-amber-50 rounded-lg p-2">
                    <p className="text-[10px] text-amber-700 font-bold">Redeemed</p>
                    <p className="text-sm font-extrabold text-amber-700 font-mono">{p.stats?.usedKeys || 0}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL: CREATE / EDIT LICENCE TIER */}
      {tierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full my-auto overflow-hidden flex flex-col max-h-[90dvh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <HiOutlineShieldCheck className="w-5 h-5 text-indigo-600" />
                {editingTier ? 'Edit Licence Tier' : 'Create Licence Key Tier'}
              </h3>
              <button type="button" onClick={() => setTierModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveTierMutation.mutate(tierForm);
              }}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tier Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Growth Reseller Pack"
                    value={tierForm.name}
                    onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Validity (Years)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={tierForm.validityYears}
                    onChange={(e) => setTierForm({ ...tierForm, validityYears: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Best for mid-size companies needing HRMS + CRM + Projects"
                  value={tierForm.description}
                  onChange={(e) => setTierForm({ ...tierForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Base Price/Yr (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tierForm.baseYearlyPrice}
                    onChange={(e) => setTierForm({ ...tierForm, baseYearlyPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Per Emp/Yr (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tierForm.perEmployeeYearlyPrice}
                    onChange={(e) => setTierForm({ ...tierForm, perEmployeeYearlyPrice: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Partner Off (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={tierForm.discountPercent}
                    onChange={(e) => setTierForm({ ...tierForm, discountPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Bulk Extra Off (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={tierForm.bulkDiscountPercent}
                    onChange={(e) => setTierForm({ ...tierForm, bulkDiscountPercent: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Min Employees</label>
                  <input
                    type="number"
                    min={1}
                    value={tierForm.minEmployeeLimit}
                    onChange={(e) => setTierForm({ ...tierForm, minEmployeeLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Default Emp Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={tierForm.defaultEmployeeLimit}
                    onChange={(e) => setTierForm({ ...tierForm, defaultEmployeeLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Max Employees</label>
                  <input
                    type="number"
                    min={1}
                    value={tierForm.maxEmployeeLimit}
                    onChange={(e) => setTierForm({ ...tierForm, maxEmployeeLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Bulk Min Qty</label>
                  <input
                    type="number"
                    min={2}
                    value={tierForm.bulkMinQty}
                    onChange={(e) => setTierForm({ ...tierForm, bulkMinQty: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Included Modules ({tierForm.modules.length} selected)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 rounded-xl border border-slate-200 bg-slate-50">
                  {platformModules.map((mod) => {
                    const key = mod.key || mod.id || mod.name;
                    const checked = tierForm.modules.includes(key);
                    const yearlyModRate = (Number(mod.pricePerEmployee) || 0) * 12;
                    return (
                      <label key={key} className="flex items-center justify-between gap-2 text-xs cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModule(key)}
                            className="rounded accent-indigo-600"
                          />
                          <span className="truncate font-semibold text-slate-800">{mod.name || key}</span>
                        </span>
                        <span className="font-mono text-[10px] text-indigo-700 font-bold shrink-0">
                          ₹{yearlyModRate.toLocaleString('en-IN')}/emp/yr
                        </span>
                      </label>
                    );
                  })}
                </div>
                {(() => {
                  const selectedModYearly = platformModules
                    .filter((m) => tierForm.modules.includes(m.key || m.id || m.name))
                    .reduce((sum, m) => sum + (Number(m.pricePerEmployee) || 0) * 12, 0);
                  const effectiveRate = selectedModYearly > 0 ? selectedModYearly : Number(tierForm.perEmployeeYearlyPrice) || 0;
                  const afterOff = Math.round(effectiveRate * (1 - (Number(tierForm.discountPercent) || 0) / 100));
                  return (
                    <div className="mt-2 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-indigo-900 font-semibold">
                        Selected Module Rate: <strong className="font-mono">₹{effectiveRate.toLocaleString('en-IN')}/emp/yr</strong>
                      </span>
                      <span className="text-emerald-800 font-bold">
                        After {tierForm.discountPercent || 0}% Less: <span className="font-mono">₹{afterOff.toLocaleString('en-IN')}/emp/yr</span>
                      </span>
                    </div>
                  );
                })()}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tierForm.isActive}
                  onChange={(e) => setTierForm({ ...tierForm, isActive: e.target.checked })}
                  className="rounded accent-indigo-600"
                />
                <span>Tier Active &amp; Available for Marketing Partners</span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTierModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveTierMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  <HiOutlineCheckCircle className="w-4 h-4" />
                  <span>{saveTierMutation.isPending ? 'Saving...' : 'Save Licence Tier'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE MARKETING PARTNER */}
      {partnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Create Marketing Partner Profile</h3>
              <button type="button" onClick={() => setPartnerModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createPartnerMutation.mutate(partnerForm);
              }}
              className="p-6 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Initial Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={partnerForm.password}
                  onChange={(e) => setPartnerForm({ ...partnerForm, password: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setPartnerModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPartnerMutation.isPending}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                >
                  {createPartnerMutation.isPending ? 'Creating...' : 'Create Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminLicenceKeys;
