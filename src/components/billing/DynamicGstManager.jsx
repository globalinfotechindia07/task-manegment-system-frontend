import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineSparkles,
  HiOutlineCheckCircle,
  HiOutlineStar,
  HiOutlineXMark,
  HiOutlineAdjustmentsHorizontal,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import api from '../../api/axios';

const emptySlabForm = {
  _id: null,
  name: '',
  code: '',
  sacHsnCode: '998314',
  description: '',
  isDefault: false,
  isActive: true,
  intraStateComponents: [
    { name: 'CGST', rate: 9 },
    { name: 'SGST', rate: 9 },
  ],
  interStateComponents: [{ name: 'IGST', rate: 18 }],
};

const sumRates = (list = []) =>
  Math.round(list.reduce((acc, item) => acc + (Number(item?.rate) || 0), 0) * 100) / 100;

const DynamicGstManager = ({ gstConfig, onConfigUpdated }) => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [slabForm, setSlabForm] = useState(emptySlabForm);

  const taxSlabs = gstConfig?.taxSlabs || [];

  const invalidateGstQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['accountantGstConfig'] });
    queryClient.invalidateQueries({ queryKey: ['accountantGstReport'] });
    queryClient.invalidateQueries({ queryKey: ['accountantSummary'] });
    if (onConfigUpdated) onConfigUpdated();
  };

  const saveSlabMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post('/accountant/gst-config/slabs', payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'GST rule saved successfully!');
      invalidateGstQueries();
      setIsModalOpen(false);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save GST rule');
    },
  });

  const deleteSlabMutation = useMutation({
    mutationFn: async (slabId) => {
      const { data } = await api.delete(`/accountant/gst-config/slabs/${slabId}`);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || 'GST rule deleted!');
      invalidateGstQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete GST rule');
    },
  });

  const handleOpenCreate = () => {
    setSlabForm({
      ...emptySlabForm,
      intraStateComponents: [
        { name: 'CGST', rate: 9 },
        { name: 'SGST', rate: 9 },
      ],
      interStateComponents: [{ name: 'IGST', rate: 18 }],
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (slab) => {
    setSlabForm({
      _id: slab._id,
      name: slab.name || '',
      code: slab.code || '',
      sacHsnCode: slab.sacHsnCode || '998314',
      description: slab.description || '',
      isDefault: Boolean(slab.isDefault),
      isActive: slab.isActive !== false,
      intraStateComponents:
        Array.isArray(slab.intraStateComponents) && slab.intraStateComponents.length > 0
          ? slab.intraStateComponents.map((c) => ({ name: c.name, rate: c.rate }))
          : [{ name: 'CGST', rate: 0 }],
      interStateComponents:
        Array.isArray(slab.interStateComponents) && slab.interStateComponents.length > 0
          ? slab.interStateComponents.map((c) => ({ name: c.name, rate: c.rate }))
          : [{ name: 'IGST', rate: 0 }],
    });
    setIsModalOpen(true);
  };

  const handleComponentChange = (modeKey, idx, field, val) => {
    setSlabForm((prev) => {
      const nextList = [...prev[modeKey]];
      nextList[idx] = { ...nextList[idx], [field]: val };
      return { ...prev, [modeKey]: nextList };
    });
  };

  const handleAddComponent = (modeKey) => {
    setSlabForm((prev) => ({
      ...prev,
      [modeKey]: [...prev[modeKey], { name: '', rate: 0 }],
    }));
  };

  const handleRemoveComponent = (modeKey, idx) => {
    setSlabForm((prev) => {
      if (prev[modeKey].length <= 1) {
        toast.error('At least one tax component is needed');
        return prev;
      }
      return {
        ...prev,
        [modeKey]: prev[modeKey].filter((_, i) => i !== idx),
      };
    });
  };

  const handleSetAsDefault = (slab) => {
    saveSlabMutation.mutate({
      _id: slab._id,
      name: slab.name,
      code: slab.code,
      sacHsnCode: slab.sacHsnCode,
      description: slab.description,
      isDefault: true,
      isActive: true,
      intraStateComponents: slab.intraStateComponents,
      interStateComponents: slab.interStateComponents,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!slabForm.name.trim()) {
      return toast.error('GST Rule / Slab Name is required');
    }

    const validIntra = slabForm.intraStateComponents
      .filter((c) => c.name && c.name.trim())
      .map((c) => ({ name: c.name.trim(), rate: Math.max(0, Number(c.rate) || 0) }));

    const validInter = slabForm.interStateComponents
      .filter((c) => c.name && c.name.trim())
      .map((c) => ({ name: c.name.trim(), rate: Math.max(0, Number(c.rate) || 0) }));

    if (validIntra.length === 0 && validInter.length === 0) {
      return toast.error('Please add at least one tax component name and percentage');
    }

    saveSlabMutation.mutate({
      ...slabForm,
      intraStateComponents: validIntra,
      interStateComponents: validInter,
    });
  };

  const intraTotal = sumRates(slabForm.intraStateComponents);
  const interTotal = sumRates(slabForm.interStateComponents);

  return (
    <div className="bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 rounded-2xl border border-indigo-100 p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <HiOutlineAdjustmentsHorizontal className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Dynamic GST &amp; Tax Rules Configuration
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 border border-indigo-200">
                {taxSlabs.length} Rules Configured
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize tax names (e.g. CGST, SGST, IGST, UTGST, Cess, VAT) &amp; set exact % rates for invoices.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <HiOutlinePlus className="w-4 h-4" />
          Add Custom GST / Tax Rule
        </button>
      </div>

      {/* Configured GST Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {taxSlabs.map((slab) => {
          const intraSum = sumRates(slab.intraStateComponents);
          const interSum = sumRates(slab.interStateComponents);

          return (
            <div
              key={slab._id || slab.code}
              className={`rounded-xl border p-4 bg-white flex flex-col justify-between gap-3 transition-all shadow-2xs ${
                slab.isDefault
                  ? 'border-indigo-400 ring-1 ring-indigo-200'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="text-xs font-extrabold text-slate-900 truncate">
                        {slab.name}
                      </h4>
                      {slab.isDefault && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <HiOutlineStar className="w-2.5 h-2.5" />
                          DEFAULT
                        </span>
                      )}
                      {slab.isActive === false && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-500">
                          INACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      Code: {slab.code} • SAC/HSN: {slab.sacHsnCode || '998314'}
                    </div>
                  </div>
                </div>

                {/* Intra-State Breakdown */}
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
                    <span>Local / Intra-State</span>
                    <span className="text-indigo-700 font-extrabold">{intraSum}% Total</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(slab.intraStateComponents || []).map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800"
                      >
                        {c.name}: <span className="text-indigo-600">{c.rate}%</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Inter-State Breakdown */}
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase">
                    <span>Inter-State</span>
                    <span className="text-sky-700 font-extrabold">{interSum}% Total</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(slab.interStateComponents || []).map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-800"
                      >
                        {c.name}: <span className="text-sky-600">{c.rate}%</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                {!slab.isDefault ? (
                  <button
                    type="button"
                    onClick={() => handleSetAsDefault(slab)}
                    disabled={saveSlabMutation.isPending}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                  >
                    Set Default
                  </button>
                ) : (
                  <span className="text-[11px] font-bold text-emerald-600 inline-flex items-center gap-1">
                    <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                    Active Default
                  </span>
                )}

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(slab)}
                    className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                    title="Edit Tax Names & %"
                  >
                    <HiOutlinePencilSquare className="w-4 h-4" />
                  </button>
                  {taxSlabs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteSlabMutation.mutate(slab._id)}
                      disabled={deleteSlabMutation.isPending}
                      className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete Rule"
                    >
                      <HiOutlineTrash className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Dynamic GST Rule Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <HiOutlineSparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {slabForm._id ? 'Edit GST / Tax Rule' : 'Create Dynamic GST / Tax Rule'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Enter custom tax names (CGST, SGST, IGST, Cess, VAT, etc.) &amp; percentage rates
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Rule Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-800 mb-1">
                    GST / Tax Rule Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Standard GST (18%) or Luxury + Cess (29%)"
                    value={slabForm.name}
                    onChange={(e) => setSlabForm({ ...slabForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Default SAC / HSN Code
                  </label>
                  <input
                    type="text"
                    placeholder="998314"
                    value={slabForm.sacHsnCode}
                    onChange={(e) => setSlabForm({ ...slabForm, sacHsnCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Rule Code</label>
                  <input
                    type="text"
                    placeholder="GST_18"
                    value={slabForm.code}
                    onChange={(e) => setSlabForm({ ...slabForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-800 mb-1">Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="Applicable for software & consulting services"
                    value={slabForm.description}
                    onChange={(e) => setSlabForm({ ...slabForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Intra-State Dynamic Components */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-extrabold text-slate-900">
                      1. Intra-State / Local Tax Components
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Applied when Inter-State checkbox is OFF (e.g., CGST + SGST + Cess)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-indigo-600 text-white font-extrabold text-[11px]">
                      Total: {intraTotal}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddComponent('intraStateComponents')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-700 font-bold hover:bg-indigo-50 cursor-pointer"
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" /> Add Tax
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {slabForm.intraStateComponents.map((comp, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                      <div className="col-span-7">
                        <label className="block text-[10px] text-slate-400 font-bold uppercase mb-0.5">
                          Tax Name (e.g. CGST, SGST, Cess)
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="CGST"
                          value={comp.name}
                          onChange={(e) =>
                            handleComponentChange('intraStateComponents', idx, 'name', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="block text-[10px] text-slate-400 font-bold uppercase mb-0.5">
                          Percentage (%)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          required
                          value={comp.rate}
                          onChange={(e) =>
                            handleComponentChange('intraStateComponents', idx, 'rate', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-indigo-700"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end pt-4">
                        <button
                          type="button"
                          onClick={() => handleRemoveComponent('intraStateComponents', idx)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Remove component"
                        >
                          <HiOutlineTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Inter-State Dynamic Components */}
              <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-extrabold text-slate-900">
                      2. Inter-State Tax Components
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Applied when Inter-State checkbox is ON (e.g., IGST {intraTotal}%)
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        setSlabForm((prev) => ({
                          ...prev,
                          interStateComponents: [{ name: 'IGST', rate: intraTotal }],
                        }))
                      }
                      className="px-2 py-1 rounded-lg bg-white border border-sky-300 text-sky-700 text-[11px] font-bold hover:bg-sky-50 cursor-pointer"
                    >
                      Match {intraTotal}% as IGST
                    </button>
                    <span className="px-2.5 py-1 rounded-full bg-sky-600 text-white font-extrabold text-[11px]">
                      Total: {interTotal}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddComponent('interStateComponents')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-sky-700 font-bold hover:bg-sky-50 cursor-pointer"
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" /> Add Tax
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {slabForm.interStateComponents.map((comp, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                      <div className="col-span-7">
                        <label className="block text-[10px] text-slate-400 font-bold uppercase mb-0.5">
                          Tax Name (e.g. IGST, Cess)
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="IGST"
                          value={comp.name}
                          onChange={(e) =>
                            handleComponentChange('interStateComponents', idx, 'name', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="block text-[10px] text-slate-400 font-bold uppercase mb-0.5">
                          Percentage (%)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          required
                          value={comp.rate}
                          onChange={(e) =>
                            handleComponentChange('interStateComponents', idx, 'rate', e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-sky-700"
                        />
                      </div>
                      <div className="col-span-1 flex justify-end pt-4">
                        <button
                          type="button"
                          onClick={() => handleRemoveComponent('interStateComponents', idx)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Remove component"
                        >
                          <HiOutlineTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={slabForm.isDefault}
                    onChange={(e) => setSlabForm({ ...slabForm, isDefault: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Set as Default Rule for Invoices
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={slabForm.isActive}
                    onChange={(e) => setSlabForm({ ...slabForm, isActive: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Active
                </label>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveSlabMutation.isPending}
                  className="px-5 py-2 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {saveSlabMutation.isPending ? 'Saving...' : slabForm._id ? 'Update GST Rule' : 'Save GST Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DynamicGstManager;

