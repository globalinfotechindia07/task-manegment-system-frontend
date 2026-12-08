import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { 
  HiOutlinePlus, 
  HiOutlineCheck, 
  HiOutlinePencilSquare, 
  HiOutlineTrash, 
  HiOutlineXMark 
} from 'react-icons/hi2';
import api from '../../../api/axios';

const PlansManager = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    price: 999,
    billingCycle: 'Monthly',
    maxEmployees: 15,
    durationDays: 30,
    discountPercent: 0,
    originalPrice: 0,
    perEmployeePricing: false,
    includedModules: [],
    features: '',
    description: '',
    isActive: true
  });

  const { data: platformModulesData } = useQuery({
    queryKey: ['platformModulesPublic'],
    queryFn: async () => {
      const { data } = await api.get('/modules/public');
      return data?.modules || [];
    },
  });
  const platformModules = platformModulesData || [];

  const { data: plans, isLoading } = useQuery({
    queryKey: ['plansList'],
    queryFn: async () => {
      const { data } = await api.get('/plans');
      return data;
    }
  });

  // Create Mutation
  const createMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/plans', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Subscription plan created successfully!');
      queryClient.invalidateQueries({ queryKey: ['plansList'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create plan');
    }
  });

  // Update Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      const { data } = await api.put(`/plans/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Subscription plan updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['plansList'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update plan');
    }
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/plans/${id}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Plan deleted successfully!');
      queryClient.invalidateQueries({ queryKey: ['plansList'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete plan');
    }
  });

  const resetForm = () => {
    setEditingPlan(null);
    setFormData({
      name: '',
      price: 999,
      billingCycle: 'Monthly',
      maxEmployees: 15,
      durationDays: 30,
      discountPercent: 0,
      originalPrice: 0,
      perEmployeePricing: false,
      includedModules: platformModules.map((m) => m.key),
      features: '',
      description: '',
      isActive: true
    });
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (plan) => {
    setEditingPlan(plan);
    setFormData({
      name: plan.name,
      price: plan.price,
      billingCycle: plan.billingCycle || 'Monthly',
      maxEmployees: plan.maxEmployees,
      durationDays: plan.durationDays || 30,
      discountPercent: plan.discountPercent || 0,
      originalPrice: plan.originalPrice || 0,
      perEmployeePricing: Boolean(plan.perEmployeePricing),
      includedModules:
        Array.isArray(plan.includedModules) && plan.includedModules.length > 0
          ? plan.includedModules
          : platformModules.map((m) => m.key),
      features: Array.isArray(plan.features) ? plan.features.join('\n') : '',
      description: plan.description || '',
      isActive: plan.isActive !== false
    });
    setIsModalOpen(true);
  };

  const handleAutoCalculatePlanPrice = async () => {
    try {
      const { data } = await api.post('/modules/quote', {
        selectedModuleKeys: formData.includedModules,
        seatsCount: formData.maxEmployees,
        billingCycle: formData.billingCycle,
        extraDiscountPercent: formData.discountPercent || 0,
      });
      if (data?.quote) {
        setFormData((prev) => ({
          ...prev,
          price: data.quote.basePrice,
          originalPrice: data.quote.grossSubtotal,
          durationDays: data.quote.durationDays,
          perEmployeePricing: true,
        }));
        toast.success(`Calculated ₹${data.quote.basePrice.toLocaleString('en-IN')} (${data.quote.billingCycle}) from selected modules!`);
      }
    } catch {
      toast.error('Failed to compute price from modules');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      features: formData.features
        .split('\n')
        .map(f => f.trim())
        .filter(f => f.length > 0)
    };

    if (editingPlan) {
      updateMutation.mutate({ id: editingPlan._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (plan) => {
    if (window.confirm(`Are you sure you want to delete the plan "${plan.name}"?`)) {
      deleteMutation.mutate(plan._id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Subscription Plans & Tiers</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Configure software packages, pricing models, employee quota caps, and included platform features.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-colors shadow-xs cursor-pointer"
        >
          <HiOutlinePlus className="w-5 h-5" />
          Create New Plan
        </button>
      </div>

      {/* Plans Grid */}
      {isLoading ? (
        <div className="p-12 flex justify-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : plans?.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 shadow-xs">
          <p className="text-slate-500 text-sm">No subscription plans found. Create one to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans?.map((plan) => (
            <div
              key={plan._id}
              className={`bg-white rounded-xl p-6 border shadow-xs transition-all flex flex-col justify-between relative overflow-hidden ${
                plan.isActive
                  ? 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                  : 'border-slate-200 opacity-60 bg-slate-50/50'
              }`}
            >
              {plan.name.includes('Pro') && (
                <div className="absolute top-0 right-0 bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wider">
                  Popular
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                      plan.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {plan.isActive ? 'Active' : 'Archived'}
                  </span>
                </div>

                <p className="text-xs text-slate-500 min-h-[32px]">{plan.description || 'Full-featured enterprise plan.'}</p>

                {/* Price Display */}
                <div className="mt-4 mb-4 pb-4 border-b border-slate-100 flex items-baseline gap-2 flex-wrap">
                  <span className="text-3xl font-extrabold text-slate-900">₹{plan.price?.toLocaleString('en-IN')}</span>
                  {plan.originalPrice > plan.price && (
                    <span className="text-sm text-slate-400 line-through">
                      ₹{plan.originalPrice?.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="text-xs text-slate-500 font-medium">/ {plan.billingCycle?.toLowerCase() || 'month'}</span>
                  {plan.discountPercent > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      {plan.discountPercent}% OFF
                    </span>
                  )}
                </div>

                {/* Quota Highlights */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 text-slate-700 border border-slate-200">
                    <span className="text-slate-500 font-medium">Employee Limit</span>
                    <span className="font-semibold text-slate-900">{plan.maxEmployees} Employees</span>
                  </div>
                  <div className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 text-slate-700 border border-slate-200">
                    <span className="text-slate-500 font-medium">Duration Validity</span>
                    <span className="font-semibold text-slate-900">{plan.durationDays || 30} Days</span>
                  </div>
                </div>

                {/* Features List */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-slate-500 tracking-wider">Features Included</p>
                  <ul className="space-y-1.5">
                    {plan.features?.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        <HiOutlineCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  onClick={() => handleOpenEdit(plan)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors border border-slate-200 cursor-pointer"
                >
                  Edit Plan
                </button>
                <button
                  onClick={() => handleDelete(plan)}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium transition-colors border border-rose-200 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setIsModalOpen(false)}></div>
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">
                {editingPlan ? 'Edit Subscription Plan' : 'Create New Subscription Plan'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Scale Tier"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Price (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Billing Cycle</label>
                  <select
                    value={formData.billingCycle}
                    onChange={(e) => {
                      const nextCycle = e.target.value;
                      setFormData({
                        ...formData,
                        billingCycle: nextCycle,
                        durationDays: nextCycle === 'Yearly' ? 365 : nextCycle === 'Quarterly' ? 90 : 30,
                      });
                    }}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Off (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={formData.discountPercent}
                    onChange={(e) =>
                      setFormData({ ...formData, discountPercent: Math.min(95, Math.max(0, Number(e.target.value) || 0)) })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {platformModules.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Included Modules (Per-Employee Pricing)
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoCalculatePlanPrice}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Auto-Calculate from Modules
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                    {platformModules.map((mod) => {
                      const checked = formData.includedModules.includes(mod.key);
                      return (
                        <label
                          key={mod.key}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                            checked
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setFormData((prev) => ({
                                  ...prev,
                                  includedModules: checked
                                    ? prev.includedModules.filter((k) => k !== mod.key)
                                    : [...prev.includedModules, mod.key],
                                }));
                              }}
                            />
                            <span className="truncate">{mod.name}</span>
                          </span>
                          <span className="text-[10px] font-mono text-emerald-700 shrink-0">
                            ₹{mod.pricePerEmployee}/emp
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Employee Quota *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.maxEmployees}
                    onChange={(e) => setFormData({ ...formData, maxEmployees: parseInt(e.target.value) || 1 })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Validity (Days) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.durationDays}
                    onChange={(e) => setFormData({ ...formData, durationDays: parseInt(e.target.value) || 30 })}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Brief Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="e.g. Best suited for high-growth mid-sized tech companies."
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Features (One feature per line)
                </label>
                <textarea
                  rows={4}
                  value={formData.features}
                  onChange={(e) => setFormData({ ...formData, features: e.target.value })}
                  placeholder="Task & Project Tracking&#10;Geofenced Mobile Attendance&#10;Payroll & Salary Slips&#10;Unlimited Video Meetings"
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono text-xs"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="isActive" className="text-xs font-medium text-slate-700 cursor-pointer">
                  Plan is Active and available for new subscriptions
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlansManager;