import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineSquares2X2,
  HiOutlinePlus,
  HiOutlineArrowUp,
  HiOutlineArrowDown,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineCheck,
  HiOutlineXMark,
  HiOutlineCurrencyRupee,
  HiOutlineArrowPath,
  HiOutlineFolder,
  HiOutlineBars3,
  HiOutlineSparkles,
} from 'react-icons/hi2';
import api from '../../../api/axios';
import { ICON_OPTIONS, resolveIcon } from '../../../utils/iconRegistry';

const ROUTE_PRESETS = [
  { label: 'Projects Workspace (/admin/projects)', path: '/admin/projects', id: 'work_projects' },
  { label: 'Sprints & Roadmap (/admin/sprints)', path: '/admin/sprints', id: 'work_sprints' },
  { label: 'Daily Tasks (/admin/tasks)', path: '/admin/tasks', id: 'work_tasks' },
  { label: 'Task Progress Reports (/admin/reports)', path: '/admin/reports', id: 'work_task_reports' },
  { label: 'Work Timer (/time-tracker)', path: '/time-tracker', id: 'work_time_tracker' },
  { label: 'Daily Punch In/Out (/punch-in)', path: '/punch-in', id: 'self_punch' },
  { label: 'Sticky Notes (/sticky-notes)', path: '/sticky-notes', id: 'self_sticky_notes' },
  { label: 'CRM Overview (/admin/crm)', path: '/admin/crm', id: 'crm_overview' },
  { label: 'Leads & Inquiries (/admin/crm/leads)', path: '/admin/crm/leads', id: 'crm_leads' },
  { label: 'Deals & Pipeline (/admin/crm/deals)', path: '/admin/crm/deals', id: 'crm_deals' },
  { label: 'Customer Accounts (/admin/crm/customers)', path: '/admin/crm/customers', id: 'crm_customers' },
  { label: 'E-Agreements (/admin/e-agreements)', path: '/admin/e-agreements', id: 'e_agreements_dashboard' },
  { label: 'Users Directory (/admin/users)', path: '/admin/users', id: 'hr_users' },
  { label: 'Offer Letters (/admin/offer-letters)', path: '/admin/offer-letters', id: 'hr_offer_letters' },
  { label: 'Employee KYC Docs (/admin/documents)', path: '/admin/documents', id: 'hr_documents' },
  { label: 'Announcements (/admin/announcements)', path: '/admin/announcements', id: 'hr_announcements' },
  { label: 'Daily Attendance (/admin/attendance)', path: '/admin/attendance', id: 'hr_attendance' },
  { label: 'Leaves & Holidays (/admin/leaves)', path: '/admin/leaves', id: 'hr_leaves' },
  { label: 'Shift & Geofence (/admin/attendance-settings)', path: '/admin/attendance-settings', id: 'hr_attendance_settings' },
  { label: 'Client Billing (/accountant/billing)', path: '/accountant/billing', id: 'payroll_billing' },
  { label: 'Client Portal (/admin/client-portal)', path: '/admin/client-portal', id: 'work_client_portal' },
  { label: 'Salary Process (/salary-process)', path: '/salary-process', id: 'payroll_salary_process' },
  { label: 'Salary Management (/admin/salary-management)', path: '/admin/salary-management', id: 'payroll_salary_management' },
  { label: 'Payroll Settings (/admin/payroll-settings)', path: '/admin/payroll-settings', id: 'payroll_settings' },
  { label: 'Reports Center (/admin/reports-center)', path: '/admin/reports-center', id: 'work_reports_center' },
  { label: 'Performance Analytics (/admin/performance)', path: '/admin/performance', id: 'work_performance' },
  { label: 'Team Chat (/admin/chat)', path: '/admin/chat', id: 'collab_chat' },
  { label: 'Video Meeting (/team-meeting)', path: '/team-meeting', id: 'collab_meeting' },
  { label: 'Roles & Permissions (/admin/roles)', path: '/admin/roles', id: 'admin_roles' },
  { label: 'Subscription & Billing (/admin/billing)', path: '/admin/billing', id: 'admin_billing' },
  { label: 'Govt Rules & Compliance (/government-updates)', path: '/government-updates', id: 'gov_updates' },
];

const ModulesBuilderPage = () => {
  const queryClient = useQueryClient();

  const [selectedKey, setSelectedKey] = useState(null);
  const [draftModule, setDraftModule] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Add Menu / Submenu modals inside selected module
  const [newMenuName, setNewMenuName] = useState('');
  const [newMenuIcon, setNewMenuIcon] = useState('HiOutlineFolder');
  const [addingSubToMenuId, setAddingSubToMenuId] = useState(null);
  const [newSubForm, setNewSubForm] = useState({ name: '', path: '', icon: 'HiOutlineDocumentText' });

  // Create new module modal form
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    icon: 'HiOutlineSquares2X2',
    pricePerEmployee: 39,
    discountPercent: 0,
    yearlyDiscountPercent: 20,
    isActive: true,
    isCore: false,
    starterMenuName: '',
    starterSubmenuName: '',
    starterSubmenuPath: '',
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['superAdminPlatformModules'],
    queryFn: async () => {
      const res = await api.get('/modules');
      return res.data;
    },
  });

  const modules = useMemo(() => data?.modules || [], [data]);

  const activeModule = useMemo(() => {
    if (draftModule && draftModule.key === selectedKey) return draftModule;
    if (selectedKey) return modules.find((m) => m.key === selectedKey) || modules[0] || null;
    return modules[0] || null;
  }, [modules, selectedKey, draftModule]);

  const handleSelectModule = (mod) => {
    setSelectedKey(mod.key);
    setDraftModule(JSON.parse(JSON.stringify(mod)));
    setAddingSubToMenuId(null);
  };

  // Ensure draft synchronizes on initial load
  const workingModule = draftModule && activeModule && draftModule.key === activeModule.key
    ? draftModule
    : activeModule
    ? JSON.parse(JSON.stringify(activeModule))
    : null;

  const invalidateAllModuleQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['superAdminPlatformModules'] });
    queryClient.invalidateQueries({ queryKey: ['platformModulesPublic'] });
  };

  const createModuleMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/modules', payload);
      return res.data;
    },
    onSuccess: (resData) => {
      toast.success(resData?.message || 'New module created!');
      setIsCreateModalOpen(false);
      setCreateForm({
        name: '',
        description: '',
        icon: 'HiOutlineSquares2X2',
        pricePerEmployee: 39,
        discountPercent: 0,
        yearlyDiscountPercent: 20,
        isActive: true,
        isCore: false,
        starterMenuName: '',
        starterSubmenuName: '',
        starterSubmenuPath: '',
      });
      if (resData?.module) {
        setSelectedKey(resData.module.key);
        setDraftModule(resData.module);
      }
      invalidateAllModuleQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to create module');
    },
  });

  const saveModuleMutation = useMutation({
    mutationFn: async (mod) => {
      const res = await api.put(`/modules/${mod.key}`, mod);
      return res.data;
    },
    onSuccess: (resData) => {
      toast.success(resData?.message || 'Module structure & pricing saved!');
      if (resData?.module) {
        setDraftModule(JSON.parse(JSON.stringify(resData.module)));
      }
      invalidateAllModuleQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save module');
    },
  });

  const reorderModulesMutation = useMutation({
    mutationFn: async (orderedKeys) => {
      const res = await api.put('/modules/reorder', { orderedKeys });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Module position updated!');
      invalidateAllModuleQueries();
    },
  });

  const deleteModuleMutation = useMutation({
    mutationFn: async (key) => {
      const res = await api.delete(`/modules/${key}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success('Custom module deleted');
      setSelectedKey(null);
      setDraftModule(null);
      invalidateAllModuleQueries();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Cannot delete default module');
    },
  });

  const resetDefaultsMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post('/modules/reset-defaults');
      return res.data;
    },
    onSuccess: () => {
      toast.success('Default ERP modules & sidebar structure restored');
      setDraftModule(null);
      invalidateAllModuleQueries();
    },
  });

  const moveModuleOrder = (index, direction) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= modules.length) return;
    const keys = modules.map((m) => m.key);
    const [moved] = keys.splice(index, 1);
    keys.splice(nextIdx, 0, moved);
    reorderModulesMutation.mutate(keys);
  };

  const updateWorking = (updater) => {
    if (!workingModule) return;
    setSelectedKey(workingModule.key);
    setDraftModule((prev) => {
      const base = prev && prev.key === workingModule.key ? prev : JSON.parse(JSON.stringify(workingModule));
      return updater(base);
    });
  };

  const moveMenuInModule = (mIdx, dir) => {
    updateWorking((mod) => {
      const menus = [...mod.menus];
      const target = mIdx + dir;
      if (target < 0 || target >= menus.length) return mod;
      const [item] = menus.splice(mIdx, 1);
      menus.splice(target, 0, item);
      return {
        ...mod,
        menus: menus.map((m, idx) => ({ ...m, order: idx + 1 })),
      };
    });
  };

  const moveSubmenuInMenu = (mIdx, sIdx, dir) => {
    updateWorking((mod) => {
      const menus = [...mod.menus];
      const subs = [...menus[mIdx].submenus];
      const target = sIdx + dir;
      if (target < 0 || target >= subs.length) return mod;
      const [item] = subs.splice(sIdx, 1);
      subs.splice(target, 0, item);
      menus[mIdx] = {
        ...menus[mIdx],
        submenus: subs.map((s, idx) => ({ ...s, order: idx + 1 })),
      };
      return { ...mod, menus };
    });
  };

  const moveSubmenuToAnotherMenu = (fromMIdx, sIdx, targetMenuId) => {
    updateWorking((mod) => {
      const toMIdx = mod.menus.findIndex((m) => m.id === targetMenuId);
      if (toMIdx === -1 || toMIdx === fromMIdx) return mod;
      const menus = [...mod.menus];
      const fromSubs = [...menus[fromMIdx].submenus];
      const [movedSub] = fromSubs.splice(sIdx, 1);
      const toSubs = [...menus[toMIdx].submenus, movedSub];
      menus[fromMIdx] = {
        ...menus[fromMIdx],
        submenus: fromSubs.map((s, i) => ({ ...s, order: i + 1 })),
      };
      menus[toMIdx] = {
        ...menus[toMIdx],
        submenus: toSubs.map((s, i) => ({ ...s, order: i + 1 })),
      };
      return { ...mod, menus };
    });
  };

  const handleAddMenu = (e) => {
    e.preventDefault();
    if (!newMenuName.trim() || !workingModule) return;
    const id = `${workingModule.key}_menu_${Date.now()}`;
    updateWorking((mod) => ({
      ...mod,
      menus: [
        ...mod.menus,
        {
          id,
          name: newMenuName.trim(),
          icon: newMenuIcon,
          order: mod.menus.length + 1,
          isEnabled: true,
          submenus: [],
        },
      ],
    }));
    setNewMenuName('');
    toast.success('Menu added to draft — click "Save Module Changes" to publish.');
  };

  const handleAddSubmenu = (menuId) => {
    if (!newSubForm.name.trim() || !newSubForm.path.trim()) {
      return toast.error('Submenu name and path are required');
    }
    const cleanPath = newSubForm.path.trim().startsWith('/')
      ? newSubForm.path.trim()
      : `/${newSubForm.path.trim()}`;
    const presetMatch = ROUTE_PRESETS.find((r) => r.path === cleanPath);
    const subId = presetMatch?.id || `${workingModule.key}_sub_${Date.now()}`;

    updateWorking((mod) => ({
      ...mod,
      menus: mod.menus.map((mn) =>
        mn.id !== menuId
          ? mn
          : {
              ...mn,
              submenus: [
                ...mn.submenus,
                {
                  id: subId,
                  name: newSubForm.name.trim(),
                  path: cleanPath,
                  icon: newSubForm.icon || 'HiOutlineDocumentText',
                  order: mn.submenus.length + 1,
                  isEnabled: true,
                  defaultPermissionRule: 'all_staff',
                },
              ],
            }
      ),
    }));
    setAddingSubToMenuId(null);
    setNewSubForm({ name: '', path: '', icon: 'HiOutlineDocumentText' });
  };

  const effectiveMonthlyPerEmp = workingModule
    ? Math.round(
        (Number(workingModule.pricePerEmployee) || 0) *
          (1 - (Number(workingModule.discountPercent) || 0) / 100)
      )
    : 0;
  const effectiveYearlyPerEmp = workingModule
    ? Math.round(
        effectiveMonthlyPerEmp *
          12 *
          (1 - (Number(workingModule.yearlyDiscountPercent) || 0) / 100)
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <HiOutlineSquares2X2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Admin Sidebar Builder, Modules &amp; Per-Employee Pricing
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Create new modules, customize Module / Menu / Submenu names &amp; positions (like CRM &amp; Sales), and set per-employee Monthly / Yearly pricing with discounts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Restore default ERP sidebar modules and menus? Custom modules will be preserved.')) {
                resetDefaultsMutation.mutate();
              }
            }}
            disabled={resetDefaultsMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
          >
            <HiOutlineArrowPath className="w-4 h-4" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4" />
            New Module
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
          Loading modular sidebar configuration...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Module List & Position Ordering */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Modules / Sections ({modules.length})
                </span>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="text-slate-400 hover:text-indigo-600 cursor-pointer"
                  title="Reload"
                >
                  <HiOutlineArrowPath className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {modules.map((mod, idx) => {
                  const IconComp = resolveIcon(mod.icon, HiOutlineSquares2X2);
                  const isSelected = workingModule?.key === mod.key;
                  const netPerEmp = Math.round(
                    (mod.pricePerEmployee || 0) * (1 - (mod.discountPercent || 0) / 100)
                  );
                  return (
                    <div
                      key={mod.key}
                      onClick={() => handleSelectModule(mod)}
                      className={`p-3.5 cursor-pointer transition-all flex items-center justify-between gap-2 border-l-4 ${
                        isSelected
                          ? 'bg-indigo-50/60 border-indigo-600'
                          : 'border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shrink-0">
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {mod.order}. {mod.name}
                            </span>
                            {!mod.isActive && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-200 text-slate-600">
                                Hidden
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                            <span className="font-semibold text-emerald-700">
                              {mod.isCore && netPerEmp === 0 ? 'Core / Free' : `₹${netPerEmp}/emp/mo`}
                            </span>
                            {mod.discountPercent > 0 && (
                              <span className="text-[10px] font-bold text-rose-600">
                                {mod.discountPercent}% OFF
                              </span>
                            )}
                            <span>• {(mod.menus || []).length} menus</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={idx === 0 || reorderModulesMutation.isPending}
                          onClick={() => moveModuleOrder(idx, -1)}
                          className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                          title="Move Module Up"
                        >
                          <HiOutlineArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === modules.length - 1 || reorderModulesMutation.isPending}
                          onClick={() => moveModuleOrder(idx, 1)}
                          className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                          title="Move Module Down"
                        >
                          <HiOutlineArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Selected Module Editor (Name, Per-Employee Pricing, Menus, Submenus & Positions) */}
          <div className="lg:col-span-8">
            {!workingModule ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-400">
                Select a module on the left to customize its pricing, menus, and submenus.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                {/* Top Save Bar */}
                <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        {workingModule.name}
                      </h2>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                        key: {workingModule.key}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure per-employee rate, discounts, menus &amp; submenu placement for Company Admins.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!workingModule.isSystemDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete custom module "${workingModule.name}"?`)) {
                            deleteModuleMutation.mutate(workingModule.key);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                      >
                        <HiOutlineTrash className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => saveModuleMutation.mutate(workingModule)}
                      disabled={saveModuleMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <HiOutlineCheck className="w-4 h-4" />
                      {saveModuleMutation.isPending ? 'Saving...' : 'Save Module Changes'}
                    </button>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-6 text-xs">
                  {/* 1. Module Details & Per-Employee Pricing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Module Name *</label>
                      <input
                        type="text"
                        value={workingModule.name}
                        onChange={(e) =>
                          updateWorking((m) => ({ ...m, name: e.target.value }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Module Icon</label>
                      <select
                        value={workingModule.icon}
                        onChange={(e) =>
                          updateWorking((m) => ({ ...m, icon: e.target.value }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold"
                      >
                        {ICON_OPTIONS.map((ic) => (
                          <option key={ic.key} value={ic.key}>
                            {ic.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-end gap-4 pb-1.5">
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={workingModule.isActive !== false}
                          onChange={(e) =>
                            updateWorking((m) => ({ ...m, isActive: e.target.checked }))
                          }
                        />
                        Active in Sidebar
                      </label>
                      <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(workingModule.isCore)}
                          onChange={(e) =>
                            updateWorking((m) => ({ ...m, isCore: e.target.checked }))
                          }
                        />
                        Always Included
                      </label>
                    </div>
                  </div>

                  {/* Per-Employee Pricing Card */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50/70 to-emerald-50/60 border border-indigo-200 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                        <HiOutlineCurrencyRupee className="w-5 h-5 text-indigo-600" />
                        <span>Per-Employee Module Pricing &amp; Discounts</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        <span className="px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-indigo-700">
                          Monthly Net: ₹{effectiveMonthlyPerEmp}/emp/mo
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white">
                          Yearly Net: ₹{effectiveYearlyPerEmp}/emp/yr
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Price / Employee / Month (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={workingModule.pricePerEmployee ?? 0}
                          onChange={(e) =>
                            updateWorking((m) => ({
                              ...m,
                              pricePerEmployee: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Module Off / Discount (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="95"
                          value={workingModule.discountPercent ?? 0}
                          onChange={(e) =>
                            updateWorking((m) => ({
                              ...m,
                              discountPercent: Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-bold"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Yearly Extra Off (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="95"
                          value={workingModule.yearlyDiscountPercent ?? 20}
                          onChange={(e) =>
                            updateWorking((m) => ({
                              ...m,
                              yearlyDiscountPercent: Math.min(
                                95,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            }))
                          }
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-bold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Menus & Submenus Hierarchy Builder */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <HiOutlineFolder className="w-4 h-4 text-indigo-600" />
                        <span>Menus &amp; Submenus inside &ldquo;{workingModule.name}&rdquo;</span>
                      </h3>

                      <form onSubmit={handleAddMenu} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newMenuName}
                          onChange={(e) => setNewMenuName(e.target.value)}
                          placeholder="New menu name..."
                          className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                        />
                        <select
                          value={newMenuIcon}
                          onChange={(e) => setNewMenuIcon(e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                        >
                          {ICON_OPTIONS.map((ic) => (
                            <option key={ic.key} value={ic.key}>
                              {ic.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                        >
                          <HiOutlinePlus className="w-3.5 h-3.5" />
                          Add Menu
                        </button>
                      </form>
                    </div>

                    {workingModule.menus?.length === 0 ? (
                      <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-slate-400">
                        No menus inside this module yet. Add a menu above.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {workingModule.menus.map((menu, mIdx) => {
                          const MenuIcon = resolveIcon(menu.icon, HiOutlineFolder);
                          return (
                            <div
                              key={menu.id}
                              className={`rounded-xl border p-4 space-y-3 ${
                                menu.isEnabled !== false
                                  ? 'bg-slate-50/70 border-slate-200'
                                  : 'bg-slate-100/70 border-slate-200 opacity-70'
                              }`}
                            >
                              {/* Menu Header Row */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <MenuIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                                  <span className="font-mono text-[10px] text-slate-400">
                                    #{mIdx + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={menu.name}
                                    onChange={(e) =>
                                      updateWorking((mod) => ({
                                        ...mod,
                                        menus: mod.menus.map((mn, idx) =>
                                          idx === mIdx ? { ...mn, name: e.target.value } : mn
                                        ),
                                      }))
                                    }
                                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-900 flex-1 max-w-xs"
                                  />
                                  <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={menu.isEnabled !== false}
                                      onChange={(e) =>
                                        updateWorking((mod) => ({
                                          ...mod,
                                          menus: mod.menus.map((mn, idx) =>
                                            idx === mIdx
                                              ? { ...mn, isEnabled: e.target.checked }
                                              : mn
                                          ),
                                        }))
                                      }
                                    />
                                    Enabled
                                  </label>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={mIdx === 0}
                                    onClick={() => moveMenuInModule(mIdx, -1)}
                                    className="p-1 rounded border border-slate-300 bg-white text-slate-600 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                                    title="Move Menu Up"
                                  >
                                    <HiOutlineArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={mIdx === workingModule.menus.length - 1}
                                    onClick={() => moveMenuInModule(mIdx, 1)}
                                    className="p-1 rounded border border-slate-300 bg-white text-slate-600 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                                    title="Move Menu Down"
                                  >
                                    <HiOutlineArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAddingSubToMenuId(menu.id);
                                      setNewSubForm({
                                        name: '',
                                        path: `/module/${workingModule.key}`,
                                        icon: 'HiOutlineDocumentText',
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer"
                                  >
                                    <HiOutlinePlus className="w-3 h-3" />
                                    Submenu
                                  </button>
                                </div>
                              </div>

                              {/* Add Submenu inline form */}
                              {addingSubToMenuId === menu.id && (
                                <div className="p-3 rounded-lg bg-white border border-indigo-300 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-indigo-700 text-[11px]">
                                      Add Submenu to &ldquo;{menu.name}&rdquo;
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setAddingSubToMenuId(null)}
                                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                      <HiOutlineXMark className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                      type="text"
                                      placeholder="Submenu Name"
                                      value={newSubForm.name}
                                      onChange={(e) =>
                                        setNewSubForm({ ...newSubForm, name: e.target.value })
                                      }
                                      className="border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                                    />
                                    <select
                                      value=""
                                      onChange={(e) => {
                                        const preset = ROUTE_PRESETS.find((r) => r.path === e.target.value);
                                        if (preset) {
                                          setNewSubForm((prev) => ({
                                            ...prev,
                                            path: preset.path,
                                            name: prev.name || preset.label.split(' (')[0],
                                          }));
                                        }
                                      }}
                                      className="border border-slate-300 rounded px-2 py-1.5 text-xs bg-slate-50"
                                    >
                                      <option value="">Pick Preset Route (optional)...</option>
                                      {ROUTE_PRESETS.map((r) => (
                                        <option key={r.path} value={r.path}>
                                          {r.label}
                                        </option>
                                      ))}
                                    </select>
                                    <div className="flex gap-1.5">
                                      <input
                                        type="text"
                                        placeholder="/module/custom"
                                        value={newSubForm.path}
                                        onChange={(e) =>
                                          setNewSubForm({ ...newSubForm, path: e.target.value })
                                        }
                                        className="border border-slate-300 rounded px-2.5 py-1.5 text-xs flex-1 font-mono"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAddSubmenu(menu.id)}
                                        className="px-3 py-1.5 rounded bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                                      >
                                        Add
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Submenus List */}
                              <div className="space-y-1.5">
                                {(menu.submenus || []).map((sub, sIdx) => (
                                  <div
                                    key={sub.id}
                                    className={`flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg border bg-white ${
                                      sub.isEnabled !== false
                                        ? 'border-slate-200'
                                        : 'border-slate-200 opacity-60 bg-slate-50'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                                      <HiOutlineBars3 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                      <span className="font-mono text-[10px] text-slate-400 w-5">
                                        {sIdx + 1}.
                                      </span>
                                      <input
                                        type="text"
                                        value={sub.name}
                                        onChange={(e) =>
                                          updateWorking((mod) => ({
                                            ...mod,
                                            menus: mod.menus.map((mn, idx) =>
                                              idx !== mIdx
                                                ? mn
                                                : {
                                                    ...mn,
                                                    submenus: mn.submenus.map((s, si) =>
                                                      si === sIdx ? { ...s, name: e.target.value } : s
                                                    ),
                                                  }
                                            ),
                                          }))
                                        }
                                        className="border border-slate-200 rounded px-2 py-1 text-xs font-semibold text-slate-800 flex-1 min-w-[130px]"
                                      />
                                      <input
                                        type="text"
                                        value={sub.path}
                                        onChange={(e) =>
                                          updateWorking((mod) => ({
                                            ...mod,
                                            menus: mod.menus.map((mn, idx) =>
                                              idx !== mIdx
                                                ? mn
                                                : {
                                                    ...mn,
                                                    submenus: mn.submenus.map((s, si) =>
                                                      si === sIdx ? { ...s, path: e.target.value } : s
                                                    ),
                                                  }
                                            ),
                                          }))
                                        }
                                        className="border border-slate-200 rounded px-2 py-1 text-[11px] font-mono text-slate-500 w-40 hidden md:block"
                                      />
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {workingModule.menus.length > 1 && (
                                        <select
                                          value={menu.id}
                                          onChange={(e) =>
                                            moveSubmenuToAnotherMenu(mIdx, sIdx, e.target.value)
                                          }
                                          className="border border-slate-200 rounded px-1.5 py-1 text-[10px] text-slate-600 bg-slate-50"
                                          title="Move to another Menu in this module"
                                        >
                                          {workingModule.menus.map((targetMn) => (
                                            <option key={targetMn.id} value={targetMn.id}>
                                              Menu: {targetMn.name}
                                            </option>
                                          ))}
                                        </select>
                                      )}

                                      <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer px-1">
                                        <input
                                          type="checkbox"
                                          checked={sub.isEnabled !== false}
                                          onChange={(e) =>
                                            updateWorking((mod) => ({
                                              ...mod,
                                              menus: mod.menus.map((mn, idx) =>
                                                idx !== mIdx
                                                  ? mn
                                                  : {
                                                      ...mn,
                                                      submenus: mn.submenus.map((s, si) =>
                                                        si === sIdx
                                                          ? { ...s, isEnabled: e.target.checked }
                                                          : s
                                                      ),
                                                    }
                                              ),
                                            }))
                                          }
                                        />
                                        On
                                      </label>

                                      <button
                                        type="button"
                                        disabled={sIdx === 0}
                                        onClick={() => moveSubmenuInMenu(mIdx, sIdx, -1)}
                                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                                        title="Move Up"
                                      >
                                        <HiOutlineArrowUp className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={sIdx === menu.submenus.length - 1}
                                        onClick={() => moveSubmenuInMenu(mIdx, sIdx, 1)}
                                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-indigo-600 disabled:opacity-30 cursor-pointer"
                                        title="Move Down"
                                      >
                                        <HiOutlineArrowDown className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateWorking((mod) => ({
                                            ...mod,
                                            menus: mod.menus.map((mn, idx) =>
                                              idx !== mIdx
                                                ? mn
                                                : {
                                                    ...mn,
                                                    submenus: mn.submenus.filter((_, si) => si !== sIdx),
                                                  }
                                            ),
                                          }))
                                        }
                                        className="p-1 rounded border border-slate-200 text-rose-500 hover:bg-rose-50 cursor-pointer"
                                        title="Remove Submenu"
                                      >
                                        <HiOutlineTrash className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create New Module Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setIsCreateModalOpen(false)}
          />
          <div className="relative bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <HiOutlineSparkles className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Create New ERP Module</h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createModuleMutation.mutate(createForm);
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Module Name *</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="e.g. Inventory & Assets"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Warehouse stock, vendor PO & asset tracking..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">₹ / Emp / Month</label>
                  <input
                    type="number"
                    min="0"
                    value={createForm.pricePerEmployee}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        pricePerEmployee: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Module Off (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={createForm.discountPercent}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        discountPercent: Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Yearly Off (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={createForm.yearlyDiscountPercent}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        yearlyDiscountPercent: Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <span className="font-bold text-slate-700 block">
                  Initial Starter Menu &amp; Submenu (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={createForm.starterMenuName}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, starterMenuName: e.target.value })
                    }
                    placeholder="Menu name (e.g. Stock Management)"
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                  <input
                    type="text"
                    value={createForm.starterSubmenuName}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, starterSubmenuName: e.target.value })
                    }
                    placeholder="Submenu name (e.g. Stock Overview)"
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createModuleMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {createModuleMutation.isPending ? 'Creating...' : 'Create Module'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModulesBuilderPage;
