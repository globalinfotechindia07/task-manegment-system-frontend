import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineXMark,
  HiOutlineAdjustmentsHorizontal,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineArrowUp,
  HiOutlineArrowDown,
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
} from 'react-icons/hi2';
import api from '../../api/axios';

const FIELD_TYPES = [
  { value: 'text', label: 'Text Input' },
  { value: 'number', label: 'Number / Currency' },
  { value: 'email', label: 'Email' },
  { value: 'tel', label: 'Phone' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown (Select)' },
  { value: 'textarea', label: 'Long Text (Notes)' },
];

const WIDTH_OPTIONS = [
  { value: 'half', label: 'Half (1/2)' },
  { value: 'third', label: 'Third (1/3)' },
  { value: 'full', label: 'Full Width' },
];

const LeadFieldBuilderModal = ({ isOpen, onClose, initialFields = [] }) => {
  const queryClient = useQueryClient();
  const [fields, setFields] = useState([]);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newField, setNewField] = useState({
    label: '',
    type: 'text',
    colSpan: 'half',
    placeholder: '',
    optionsText: '',
    required: false,
  });

  useEffect(() => {
    if (isOpen) {
      setFields(
        (initialFields || []).map((f, idx) => ({
          ...f,
          optionsText: Array.isArray(f.options) ? f.options.join(', ') : '',
          order: f.order ?? idx,
        }))
      );
      setShowAddCustom(false);
    }
  }, [isOpen, initialFields]);

  const saveMutation = useMutation({
    mutationFn: async (payloadFields) => {
      const { data } = await api.put('/crm/lead-fields', { fields: payloadFields });
      return data;
    },
    onSuccess: () => {
      toast.success('Lead form fields updated!');
      queryClient.invalidateQueries({ queryKey: ['crmLeadFields'] });
      onClose();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save lead fields');
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/crm/lead-fields/reset');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Restored default Lead Inquiry fields');
      queryClient.invalidateQueries({ queryKey: ['crmLeadFields'] });
      setFields(
        (data.fields || []).map((f, idx) => ({
          ...f,
          optionsText: Array.isArray(f.options) ? f.options.join(', ') : '',
          order: f.order ?? idx,
        }))
      );
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to reset fields');
    },
  });

  if (!isOpen) return null;

  const updateFieldAt = (index, patch) => {
    setFields((prev) => prev.map((f, idx) => (idx === index ? { ...f, ...patch } : f)));
  };

  const moveField = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy.map((f, idx) => ({ ...f, order: idx }));
    });
  };

  const removeCustomField = (index) => {
    setFields((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddCustomField = () => {
    const label = newField.label.trim();
    if (!label) {
      toast.error('Please enter a label for the custom field');
      return;
    }

    const baseKey =
      'custom_' +
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    let key = baseKey || `custom_${Date.now()}`;
    const existing = new Set(fields.map((f) => f.key));
    let suffix = 2;
    while (existing.has(key)) {
      key = `${baseKey}_${suffix++}`;
    }

    const parsedOptions =
      newField.type === 'select'
        ? newField.optionsText
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [];

    if (newField.type === 'select' && parsedOptions.length === 0) {
      toast.error('Please enter comma-separated dropdown options');
      return;
    }

    setFields((prev) => [
      ...prev,
      {
        key,
        label,
        type: newField.type,
        placeholder: newField.placeholder.trim(),
        required: newField.required,
        enabled: true,
        colSpan: newField.colSpan,
        options: parsedOptions,
        optionsText: parsedOptions.join(', '),
        isSystem: false,
        order: prev.length,
      },
    ]);

    setNewField({
      label: '',
      type: 'text',
      colSpan: 'half',
      placeholder: '',
      optionsText: '',
      required: false,
    });
    setShowAddCustom(false);
    toast.success(`Added "${label}" — click Save Changes to apply`);
  };

  const handleSaveAll = () => {
    for (let i = 0; i < fields.length; i++) {
      if (!String(fields[i].label || '').trim()) {
        toast.error(`Field #${i + 1} needs a label`);
        return;
      }
      if (fields[i].type === 'select') {
        const opts = String(fields[i].optionsText || '')
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean);
        if (opts.length === 0) {
          toast.error(`"${fields[i].label}" needs at least 1 dropdown option`);
          return;
        }
      }
    }

    const payload = fields.map((f, idx) => ({
      key: f.key,
      label: f.label.trim(),
      type: f.type,
      placeholder: (f.placeholder || '').trim(),
      required: f.key === 'name' ? true : Boolean(f.required),
      enabled: f.key === 'name' ? true : f.enabled !== false,
      colSpan: f.colSpan || 'half',
      options:
        f.type === 'select'
          ? String(f.optionsText || '')
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : [],
      isSystem: Boolean(f.isSystem),
      order: idx,
    }));

    saveMutation.mutate(payload);
  };

  const inputCls =
    'w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1';

  return (
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative bg-white sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl w-full sm:max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
              <HiOutlineAdjustmentsHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Dynamic Lead Inquiry Form Builder
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Rename fields, edit Channel/Priority options, hide fields, reorder, or add custom fields.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Add Custom Field Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">
              Form Fields ({fields.filter((f) => f.enabled !== false).length} active / {fields.length} total)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => resetMutation.mutate()}
                disabled={resetMutation.isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                <HiOutlineArrowPath className={`w-3.5 h-3.5 ${resetMutation.isPending ? 'animate-spin' : ''}`} />
                <span>Reset Defaults</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddCustom((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold shadow-2xs cursor-pointer"
              >
                <HiOutlinePlus className="w-3.5 h-3.5" />
                <span>{showAddCustom ? 'Close Custom Field' : 'Add Custom Field'}</span>
              </button>
            </div>
          </div>

          {/* Add Custom Field Form */}
          {showAddCustom && (
            <div className="p-3.5 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-3">
              <p className="text-xs font-bold text-indigo-950">New Custom Lead Field</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className={labelCls}>Field Label *</label>
                  <input
                    type="text"
                    value={newField.label}
                    onChange={(e) => setNewField((p) => ({ ...p, label: e.target.value }))}
                    placeholder="e.g. City, Service Type, GSTIN"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Field Type</label>
                  <select
                    value={newField.type}
                    onChange={(e) => setNewField((p) => ({ ...p, type: e.target.value }))}
                    className={inputCls}
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Column Width</label>
                  <select
                    value={newField.colSpan}
                    onChange={(e) => setNewField((p) => ({ ...p, colSpan: e.target.value }))}
                    className={inputCls}
                  >
                    {WIDTH_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={newField.type === 'select' ? 'sm:col-span-1' : 'sm:col-span-2'}>
                  <label className={labelCls}>Placeholder</label>
                  <input
                    type="text"
                    value={newField.placeholder}
                    onChange={(e) => setNewField((p) => ({ ...p, placeholder: e.target.value }))}
                    placeholder="Hint text shown inside input..."
                    className={inputCls}
                  />
                </div>
                {newField.type === 'select' && (
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Dropdown Options (comma separated) *</label>
                    <input
                      type="text"
                      value={newField.optionsText}
                      onChange={(e) => setNewField((p) => ({ ...p, optionsText: e.target.value }))}
                      placeholder="e.g. Web Development, Mobile App, ERP Setup"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newField.required}
                    onChange={(e) => setNewField((p) => ({ ...p, required: e.target.checked }))}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Mark as Required</span>
                </label>

                <button
                  type="button"
                  onClick={handleAddCustomField}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  Add to Form
                </button>
              </div>
            </div>
          )}

          {/* Fields List */}
          <div className="space-y-2.5">
            {fields.map((field, idx) => {
              const isPrimary = field.key === 'name';
              return (
                <div
                  key={field.key}
                  className={`p-3 rounded-xl border transition space-y-2.5 ${
                    field.enabled === false
                      ? 'bg-slate-50/70 border-slate-200 opacity-65'
                      : 'bg-white border-slate-200 shadow-2xs'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {field.key}
                      </span>
                      {field.isSystem ? (
                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                          Standard
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                          Custom
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                          isPrimary ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-700 border-slate-200 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={isPrimary}
                          checked={field.enabled !== false}
                          onChange={(e) => updateFieldAt(idx, { enabled: e.target.checked })}
                          className="rounded border-slate-300 text-indigo-600"
                        />
                        <span>Show</span>
                      </label>

                      <label
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                          isPrimary ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white text-slate-700 border-slate-200 cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={isPrimary}
                          checked={Boolean(field.required)}
                          onChange={(e) => updateFieldAt(idx, { required: e.target.checked })}
                          className="rounded border-slate-300 text-rose-600"
                        />
                        <span>Required</span>
                      </label>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveField(idx, -1)}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Move Up"
                      >
                        <HiOutlineArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === fields.length - 1}
                        onClick={() => moveField(idx, 1)}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                        title="Move Down"
                      >
                        <HiOutlineArrowDown className="w-3.5 h-3.5" />
                      </button>

                      {!field.isSystem && (
                        <button
                          type="button"
                          onClick={() => removeCustomField(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Delete Custom Field"
                        >
                          <HiOutlineTrash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <div>
                      <label className={labelCls}>Field Label</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateFieldAt(idx, { label: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Type</label>
                      <select
                        value={field.type}
                        disabled={field.isSystem}
                        onChange={(e) => updateFieldAt(idx, { type: e.target.value })}
                        className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
                      >
                        {FIELD_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Width</label>
                      <select
                        value={field.colSpan || 'half'}
                        onChange={(e) => updateFieldAt(idx, { colSpan: e.target.value })}
                        className={inputCls}
                      >
                        {WIDTH_OPTIONS.map((w) => (
                          <option key={w.value} value={w.value}>
                            {w.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Placeholder</label>
                      <input
                        type="text"
                        value={field.placeholder || ''}
                        onChange={(e) => updateFieldAt(idx, { placeholder: e.target.value })}
                        placeholder="Placeholder..."
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {field.type === 'select' && (
                    <div>
                      <label className={labelCls}>Dropdown Options (comma separated)</label>
                      <input
                        type="text"
                        value={field.optionsText ?? ''}
                        onChange={(e) => updateFieldAt(idx, { optionsText: e.target.value })}
                        placeholder="Option 1, Option 2, Option 3..."
                        className={inputCls}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <HiOutlineCheckCircle className="w-4 h-4" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Field Changes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LeadFieldBuilderModal;

