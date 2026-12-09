import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../../../context/AuthContext';
import useViewMode from '../../../hooks/useViewMode';
import Swal from 'sweetalert2';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineXMark,
  HiOutlineCheckCircle,
  HiOutlineNoSymbol,
  HiOutlineUsers,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineInformationCircle,
  HiOutlineFolderArrowDown,
  HiOutlineKey,
  HiOutlineTableCells,
  HiOutlineSquares2X2,
  HiOutlineArrowsRightLeft,
  HiOutlineEye,
  HiOutlineEyeSlash,
  HiOutlineComputerDesktop,
  HiOutlineCamera,
  HiOutlineAcademicCap,
  HiOutlineBriefcase,
} from 'react-icons/hi2';
import api from '../../../api/axios';
import UserPermissionsModal from '../../../components/permissions/UserPermissionsModal';
import StaffDetailsModal from '../../../components/users/StaffDetailsModal';
import DeactivateStaffModal from '../../../components/users/DeactivateStaffModal';
import ModuleComplianceAlert from '../../../components/ModuleComplianceAlert';
import { resolveMediaUrl } from '../../../utils/mediaUrl';

const fallbackRoleTypes = {
  User: [
    'Full Stack Developer',
    'Frontend Developer',
    'Backend Developer',
    'App Developer',
    'Marketing Executive',
    'UI/UX Designer',
    'QA Engineer',
  ],
  'Team Head': ['Project Manager', 'Marketing Manager', 'Technical Lead'],
  'HR Manager': ['HR Manager', 'Talent Acquisition'],
  'Ticket Solver': ['Ticket Solver', 'Support Executive', 'Technical Support', 'Client Support Agent'],
};

const getRoleStyle = (role) => {
  switch (role) {
    case 'Admin':
      return 'bg-rose-50 text-rose-700 border border-rose-200';
    case 'Team Head':
      return 'bg-purple-50 text-purple-700 border border-purple-200';
    case 'HR Manager':
      return 'bg-pink-50 text-pink-700 border border-pink-200';
    case 'Ticket Solver':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'User':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    default:
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
  }
};

const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [permissionsModalUser, setPermissionsModalUser] = useState(null);
  const [detailsModalUser, setDetailsModalUser] = useState(null);
  const [deactivateModalUser, setDeactivateModalUser] = useState(null);
  const [seatLimitWarning, setSeatLimitWarning] = useState(null);
  const [modalTab, setModalTab] = useState('basic');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profilePhotoFile, setProfilePhotoFile] = useState(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('');
  const [removeProfilePhoto, setRemoveProfilePhoto] = useState(false);
  const [educationList, setEducationList] = useState([]);
  const [experienceList, setExperienceList] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileView, setMobileView] = useViewMode('users_mobile_view', 'cards'); // 'cards' | 'table' (cached in localStorage)
  const itemsPerPage = 5;
  const queryClient = useQueryClient();

  const canCreateUser =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Super Admin' ||
    !!currentUser?.permissions?.users?.create;
  const canEditUser =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Super Admin' ||
    !!currentUser?.permissions?.users?.edit;
  const canDeleteUser =
    currentUser?.role === 'Admin' ||
    currentUser?.role === 'Super Admin' ||
    !!currentUser?.permissions?.users?.delete;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'User',
      designation: 'Full Stack Developer',
      department: 'IT',
      teamHead: '',
      status: 'Active',
      totalExperienceYears: '',
      skills: '',
    },
  });

  const selectedRole = watch('role');
  const watchedPassword = watch('password');

  useEffect(() => {
    return () => {
      if (profilePhotoPreview && profilePhotoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(profilePhotoPreview);
      }
    };
  }, [profilePhotoPreview]);

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return data;
    },
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const { data } = await api.get('/roles');
      return data;
    },
  });

  const availableRoles = (() => {
    const baseList =
      rolesData && Array.isArray(rolesData) && rolesData.length > 0
        ? rolesData.filter((r) => r.name !== 'Super Admin' && r.name !== 'Admin')
        : [
            { name: 'User', displayName: 'User' },
            { name: 'Team Head', displayName: 'Team Head' },
            { name: 'HR Manager', displayName: 'HR Manager' },
          ];
    if (!baseList.some((r) => r.name === 'Ticket Solver')) {
      return [...baseList, { name: 'Ticket Solver', displayName: 'Ticket Solver (Support Only)' }];
    }
    return baseList;
  })();

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const { data } = await api.get('/settings');
      return data;
    },
  });

  const addMutation = useMutation({
    mutationFn: async (formData) => {
      const { data } = await api.post('/users', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: () => {
      toast.success('Staff member added successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      closeModal();
    },
    onError: (error) => {
      const msg = error.response?.data?.message || 'Failed to add user';
      toast.error(msg, { duration: 6000 });
      if (error.response?.data?.limitReached) {
        setSeatLimitWarning(error.response.data);
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      const config =
        payload instanceof FormData
          ? { headers: { 'Content-Type': 'multipart/form-data' } }
          : undefined;
      const { data } = await api.put(`/users/${id}`, payload, config);
      return data;
    },
    onSuccess: () => {
      toast.success('Staff member updated successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      closeModal();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update user');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (userId) => {
      const { data } = await api.delete(`/users/${userId}`);
      return data;
    },
    onSuccess: () => {
      toast.success('User deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    },
  });

  const buildUserFormData = (data, overrideStatus) => {
    const fd = new FormData();
    fd.append('name', data.name || '');
    fd.append('email', data.email || '');
    if (data.phone !== undefined) fd.append('phone', data.phone || '');
    if (data.password) {
      fd.append('password', data.password);
      fd.append('confirmPassword', data.confirmPassword || '');
    }
    fd.append('role', data.role || 'User');
    fd.append('designation', data.designation || 'Staff');
    fd.append('department', data.department || 'IT');
    fd.append('teamHead', data.teamHead || '');
    fd.append('status', overrideStatus || data.status || 'Active');
    fd.append('totalExperienceYears', data.totalExperienceYears || '');
    fd.append('skills', data.skills || '');
    fd.append(
      'education',
      JSON.stringify(
        educationList.filter((e) => (e.degree || '').trim() || (e.institution || '').trim())
      )
    );
    fd.append(
      'experience',
      JSON.stringify(
        experienceList.filter((ex) => (ex.company || '').trim() || (ex.role || '').trim())
      )
    );
    if (profilePhotoFile) {
      fd.append('profilePicture', profilePhotoFile);
    } else if (removeProfilePhoto) {
      fd.append('removeProfilePicture', 'true');
    }
    return fd;
  };

  const onSubmit = (data) => {
    if (editingUser) {
      if (editingUser.status !== 'Inactive' && data.status === 'Inactive') {
        const target = editingUser;
        const fd = buildUserFormData(data, target.status || 'Active');
        updateMutation.mutate(
          { id: target._id, payload: fd },
          {
            onSuccess: () => {
              setDeactivateModalUser(target);
            },
          }
        );
        return;
      }
      const fd = buildUserFormData(data);
      updateMutation.mutate({ id: editingUser._id, payload: fd });
    } else {
      const fd = buildUserFormData(data);
      addMutation.mutate(fd);
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setModalTab('basic');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setValue('name', user.name || '');
    setValue('email', user.email || '');
    setValue('phone', user.phone || '');
    setValue('role', user.role || 'User');
    setValue('designation', user.designation || 'Staff');
    setValue('department', user.department || 'IT');
    setValue('teamHead', user.teamHead?._id || user.teamHead || '');
    setValue('status', user.status || 'Active');
    setValue('password', '');
    setValue('confirmPassword', '');
    setValue('totalExperienceYears', user.totalExperienceYears || '');
    setValue('skills', Array.isArray(user.skills) ? user.skills.join(', ') : user.skills || '');
    setProfilePhotoFile(null);
    setProfilePhotoPreview(user.profilePicture ? resolveMediaUrl(user.profilePicture) : '');
    setRemoveProfilePhoto(false);
    setEducationList(
      Array.isArray(user.education)
        ? user.education.map((e) => ({
            degree: e.degree || '',
            institution: e.institution || '',
            year: e.year || '',
            grade: e.grade || '',
          }))
        : []
    );
    setExperienceList(
      Array.isArray(user.experience)
        ? user.experience.map((ex) => ({
            company: ex.company || '',
            role: ex.role || '',
            duration: ex.duration || '',
            description: ex.description || '',
          }))
        : []
    );
    setIsModalOpen(true);
  };

  const handleToggleStatus = (user) => {
    if (user.status === 'Inactive') {
      updateMutation.mutate({ id: user._id, payload: { status: 'Active' } });
    } else {
      // Open Asset Clearance checklist modal before marking staff Inactive
      setDeactivateModalUser(user);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setSeatLimitWarning(null);
    setModalTab('basic');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setProfilePhotoFile(null);
    setProfilePhotoPreview('');
    setRemoveProfilePhoto(false);
    setEducationList([]);
    setExperienceList([]);
    reset({
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'User',
      designation: 'Full Stack Developer',
      department: 'IT',
      teamHead: '',
      status: 'Active',
      totalExperienceYears: '',
      skills: '',
    });
  };

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePhotoFile(file);
    setProfilePhotoPreview(URL.createObjectURL(file));
    setRemoveProfilePhoto(false);
    e.target.value = '';
  };

  const usersList = Array.isArray(users) ? users : [];
  const paginatedUsers = usersList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const totalPages = Math.ceil(usersList.length / itemsPerPage);

  const teamHeads = users?.filter((u) => u.role === 'Team Head' && u.status !== 'Inactive') || [];

  const isSaving = addMutation.isPending || updateMutation.isPending;

  // Reusable tokens
  const inputBase =
    'w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors';
  const labelBase = 'block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5';
  const iconBtnBase = 'p-1.5 rounded-lg transition-colors cursor-pointer';

  return (
    <div className="space-y-5 sm:space-y-6">
      <ModuleComplianceAlert moduleKey="users" />

      {/* ===================== PAGE HEADER ===================== */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            User & Staff Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage system roles, department assignments, and access levels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile View Switcher */}
          <div className="inline-flex md:hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setMobileView('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                mobileView === 'cards'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <HiOutlineSquares2X2 className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                mobileView === 'table'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <HiOutlineTableCells className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {canCreateUser && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm whitespace-nowrap cursor-pointer"
            >
              <HiOutlinePlus className="w-4 h-4" />
              Add Staff Member
            </button>
          )}
        </div>
      </div>

      {/* ===================== TABLE / LIST ===================== */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <div className="w-9 h-9 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : usersList.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
              <HiOutlineUsers className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-slate-900 mb-1">No staff members yet</p>
            <p className="text-xs text-slate-500">Add your first staff member to get started.</p>
          </div>
        ) : (
          <>
            {/* ---------- MOBILE CARD VIEW (< md) ---------- */}
            <div className={`${mobileView === 'cards' ? 'block md:hidden' : 'hidden'} divide-y divide-slate-100`}>
              <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50/80 px-4 py-2 border-b border-slate-200">
                <span>Showing staff members in Card View</span>
                <button
                  type="button"
                  onClick={() => setMobileView('table')}
                  className="text-indigo-600 font-bold hover:underline"
                >
                  Table View
                </button>
              </div>
              {paginatedUsers.map((user) => (
                <div
                  key={user._id}
                  className={`p-4 hover:bg-slate-50/60 transition-colors ${user.status === 'Inactive' ? 'opacity-60' : ''
                    }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center overflow-hidden shrink-0 border border-indigo-200">
                        {user.profilePicture ? (
                          <img
                            src={resolveMediaUrl(user.profilePicture)}
                            alt={user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (user.name || '?').charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setDetailsModalUser(user)}
                          className="font-semibold text-indigo-700 hover:underline text-xs truncate text-left block cursor-pointer"
                        >
                          {user.name}
                        </button>
                        <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${getRoleStyle(
                        user.role
                      )}`}
                    >
                      {user.roleRef?.displayName || user.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] mb-2.5">
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Designation</span>
                      <span className="text-slate-800 font-medium truncate block">
                        {user.designation || '—'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Department</span>
                      <span className="text-slate-800 font-medium truncate block">
                        {user.department || 'Administration'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Team Head</span>
                      <span className="text-slate-800 font-medium truncate block">
                        {user.teamHead?.name || 'Head'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-slate-500 block">Status &amp; Assets</span>
                      <div className="flex items-center gap-1 flex-wrap">
                        <span
                          className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${user.status === 'Inactive'
                            ? 'bg-slate-100 text-slate-600 border border-slate-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                        >
                          {user.status || 'Active'}
                        </span>
                        {(user.pendingRecoveryCount > 0 || user.activeAssetsCount > 0) && (
                          <button
                            type="button"
                            onClick={() => setDetailsModalUser(user)}
                            className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                              user.pendingRecoveryCount > 0
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            }`}
                          >
                            {user.pendingRecoveryCount > 0
                              ? `${user.pendingRecoveryCount} Pending`
                              : `${user.activeAssetsCount} Asset`}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailsModalUser(user)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                    >
                      <HiOutlineEye className="w-3.5 h-3.5" />
                      <span>Info &amp; Assets</span>
                    </button>
                    <Link
                      to={`/admin/documents?userId=${user._id}`}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
                      title={`View ${user.name}'s Documents & KYC`}
                    >
                      <HiOutlineFolderArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                      <span>KYC Docs</span>
                    </Link>
                    {canEditUser && (
                      <button
                        type="button"
                        onClick={() => handleEdit(user)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                      >
                        <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}
                    {canEditUser && (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(user)}
                        className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${user.status === 'Inactive'
                          ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                          : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200'
                          }`}
                      >
                        {user.status === 'Inactive' ? (
                          <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                        ) : (
                          <HiOutlineNoSymbol className="w-3.5 h-3.5" />
                        )}
                        <span>{user.status === 'Inactive' ? 'Activate' : 'Deactivate'}</span>
                      </button>
                    )}
                    {canEditUser && (
                      <button
                        type="button"
                        onClick={() => setPermissionsModalUser(user)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                        title="Configure Sub-Menu Access Permissions"
                      >
                        <HiOutlineKey className="w-3.5 h-3.5" />
                        <span>Permissions</span>
                      </button>
                    )}
                    {canDeleteUser && (
                      <button
                        type="button"
                        onClick={() => {
                          Swal.fire({
                            title: 'Are you sure?',
                            text: `You are about to permanently delete user ${user.name}. This action cannot be undone.`,
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonColor: '#ef4444',
                            cancelButtonColor: '#64748b',
                            confirmButtonText: 'Yes, delete it!',
                          }).then((result) => {
                            if (result.isConfirmed) {
                              deleteMutation.mutate(user._id);
                            }
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                        aria-label="Delete user"
                      >
                        <HiOutlineTrash className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* ---------- TABLE VIEW (Visible on desktop OR if user selected table view on mobile) ---------- */}
            <div className={`${mobileView === 'table' ? 'block' : 'hidden md:block'} overflow-x-auto touch-scroll`}>
              <div className="md:hidden flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 border-b border-slate-200">
                <span className="flex items-center gap-1 font-medium">
                  <HiOutlineArrowsRightLeft className="w-3.5 h-3.5 text-indigo-500" />
                  Swipe horizontally to view staff details
                </span>
                <button
                  type="button"
                  onClick={() => setMobileView('cards')}
                  className="text-indigo-600 font-bold hover:underline"
                >
                  Cards View
                </button>
              </div>
              <table className="w-full text-left text-sm text-slate-700 min-w-[1000px]">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Name</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Email</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Role</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Department</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Team Head</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Designation</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Assets</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Status</th>
                    <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Joined</th>
                    <th className="px-4 lg:px-6 py-3.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedUsers.map((user) => (
                    <tr
                      key={user._id}
                      className={`hover:bg-slate-50 transition-colors ${user.status === 'Inactive' ? 'opacity-70' : ''
                        }`}
                    >
                      <td className="px-4 lg:px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center overflow-hidden shrink-0 border border-indigo-200">
                            {user.profilePicture ? (
                              <img
                                src={resolveMediaUrl(user.profilePicture)}
                                alt={user.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (user.name || '?').charAt(0).toUpperCase()
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setDetailsModalUser(user)}
                            className="font-semibold text-indigo-700 hover:underline text-xs truncate max-w-[140px] block text-left cursor-pointer"
                            title="Click to inspect particular info, education, experience & assigned assets"
                          >
                            {user.name}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5">
                        <span className="text-slate-600 text-xs truncate max-w-[180px] block">
                          {user.email}
                        </span>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${getRoleStyle(
                            user.role
                          )}`}
                        >
                          {user.roleRef?.displayName || user.role}
                        </span>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-slate-600 text-xs truncate max-w-[120px]">
                        {user.department || 'Administration'}
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-slate-600 text-xs truncate max-w-[120px]">
                        {user.teamHead?.name || 'Head'}
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-slate-600 text-xs truncate max-w-[140px]">
                        {user.designation || '—'}
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailsModalUser(user)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                            user.pendingRecoveryCount > 0
                              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              : user.activeAssetsCount > 0
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                              : user.totalAssetsCount > 0
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                          }`}
                          title="View & manage staff company assets"
                        >
                          <HiOutlineComputerDesktop className="w-3 h-3" />
                          <span>
                            {user.pendingRecoveryCount > 0
                              ? `${user.pendingRecoveryCount} Unreturned`
                              : user.activeAssetsCount > 0
                              ? `${user.activeAssetsCount} Active`
                              : user.totalAssetsCount > 0
                              ? `${user.totalAssetsCount} Cleared`
                              : '0 Assets'}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5">
                        <div className="flex flex-col gap-0.5 items-start">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${user.status === 'Inactive'
                              ? 'bg-slate-100 text-slate-600 border border-slate-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                          >
                            {user.status || 'Active'}
                          </span>
                          {user.status === 'Inactive' &&
                            user.inactivationClearance?.clearanceStatus === 'Pending Recovery' && (
                              <span className="text-[9px] font-bold text-rose-600">
                                Recovery Pending
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                        {new Date(user.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 lg:px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailsModalUser(user)}
                            title="View Staff Details & Assigned Assets"
                            aria-label="View staff details and assigned assets"
                            className={`${iconBtnBase} text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200`}
                          >
                            <HiOutlineEye className="w-4 h-4" />
                          </button>
                          {canEditUser && (
                            <button
                              type="button"
                              onClick={() => handleEdit(user)}
                              title="Edit User"
                              aria-label="Edit user"
                              className={`${iconBtnBase} text-slate-500 hover:text-indigo-600 hover:bg-indigo-50`}
                            >
                              <HiOutlinePencilSquare className="w-4 h-4" />
                            </button>
                          )}
                          {canEditUser && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(user)}
                              title={user.status === 'Inactive' ? 'Activate User' : 'Deactivate & Check Assets'}
                              aria-label={user.status === 'Inactive' ? 'Activate user' : 'Deactivate user'}
                              className={`${iconBtnBase} ${user.status === 'Inactive'
                                ? 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                                : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                                }`}
                            >
                              {user.status === 'Inactive' ? (
                                <HiOutlineCheckCircle className="w-4 h-4" />
                              ) : (
                                <HiOutlineNoSymbol className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <Link
                            to={`/admin/documents?userId=${user._id}`}
                            className={`${iconBtnBase} text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200`}
                            title={`View ${user.name}'s Documents & KYC`}
                          >
                            <HiOutlineFolderArrowDown className="w-4 h-4" />
                          </Link>
                          {canEditUser && (
                            <button
                              type="button"
                              onClick={() => setPermissionsModalUser(user)}
                              title="Configure Sub-Menu Access Permissions"
                              aria-label="Configure sub-menu access permissions"
                              className={`${iconBtnBase} text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200`}
                            >
                              <HiOutlineKey className="w-4 h-4" />
                            </button>
                          )}
                          {canDeleteUser && (
                            <button
                              type="button"
                              onClick={() => {
                                Swal.fire({
                                  title: 'Are you sure?',
                                  text: `You are about to permanently delete user ${user.name}. This action cannot be undone.`,
                                  icon: 'warning',
                                  showCancelButton: true,
                                  confirmButtonColor: '#ef4444',
                                  cancelButtonColor: '#64748b',
                                  confirmButtonText: 'Yes, delete it!',
                                }).then((result) => {
                                  if (result.isConfirmed) {
                                    deleteMutation.mutate(user._id);
                                  }
                                });
                              }}
                              title="Delete User"
                              aria-label="Delete user"
                              className={`${iconBtnBase} text-slate-500 hover:text-rose-600 hover:bg-rose-50`}
                            >
                              <HiOutlineTrash className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ---------- PAGINATION ---------- */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50 text-[11px] sm:text-xs">
                <div className="text-slate-500 text-center sm:text-left">
                  Showing <strong className="text-slate-700">{(currentPage - 1) * itemsPerPage + 1}</strong>–
                  <strong className="text-slate-700">
                    {Math.min(currentPage * itemsPerPage, usersList.length)}
                  </strong>{' '}
                  of <strong className="text-slate-700">{usersList.length}</strong>
                </div>
                <div className="flex items-center justify-center sm:justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1 bg-white border border-slate-300 rounded-lg text-slate-700 disabled:opacity-40 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Previous page"
                  >
                    <HiOutlineChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline ml-0.5 font-medium">Prev</span>
                  </button>
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      type="button"
                      onClick={() => setCurrentPage(i + 1)}
                      className={`w-7 h-7 sm:w-8 sm:h-8 text-[11px] sm:text-xs rounded-lg border font-semibold transition-colors cursor-pointer ${currentPage === i + 1
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1 bg-white border border-slate-300 rounded-lg text-slate-700 disabled:opacity-40 hover:bg-slate-100 transition-colors cursor-pointer"
                    aria-label="Next page"
                  >
                    <span className="hidden sm:inline mr-0.5 font-medium">Next</span>
                    <HiOutlineChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ===================== ADD/EDIT MODAL ===================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={closeModal}
            aria-hidden="true"
          />
          <div className="relative bg-white sm:rounded-2xl rounded-t-2xl border-0 sm:border border-slate-200 shadow-2xl w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                {editingUser ? 'Edit Staff Member Profile' : 'Add New Staff Member'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 -mr-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer shrink-0"
                aria-label="Close"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-4 sm:px-5 py-2 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {[
                { id: 'basic', label: 'Profile & Credentials' },
                { id: 'qualifications', label: `Education & Experience (${educationList.length + experienceList.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setModalTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    modalTab === t.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">

              {/* Seat Limit Exceeded Helper Banner */}
              {seatLimitWarning && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <HiOutlineInformationCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-950">{seatLimitWarning.message}</p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        Base Plan: {seatLimitWarning.baseLimit} seats • Add-ons: +{seatLimitWarning.extraSeats} / 5 active
                      </p>
                    </div>
                  </div>
                  <div className="pt-1 flex items-center gap-2">
                    <a
                      href="/admin/billing"
                      className="inline-flex items-center gap-1 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md text-xs font-semibold shadow-xs"
                    >
                      Go to Billing &amp; Manage Seats
                    </a>
                    <button
                      type="button"
                      onClick={() => setSeatLimitWarning(null)}
                      className="px-2 py-1 text-amber-800 hover:text-amber-950 text-xs"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {modalTab === 'basic' && (
                <div className="space-y-4">
                  {/* Profile Photo Picker */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-indigo-100 border-2 border-indigo-200 flex items-center justify-center overflow-hidden shrink-0 text-indigo-700 font-bold text-lg">
                        {profilePhotoPreview ? (
                          <img
                            src={profilePhotoPreview}
                            alt="Profile Preview"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <HiOutlineCamera className="w-6 h-6 text-indigo-500" />
                        )}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-800 block">Staff Profile Photo</span>
                        <span className="text-[11px] text-slate-500">
                          PNG, JPG, or WebP (shown in directory, chat &amp; attendance)
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer">
                        <HiOutlineCamera className="w-4 h-4 text-indigo-600" />
                        <span>{profilePhotoPreview ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleProfilePhotoChange}
                          className="hidden"
                        />
                      </label>
                      {profilePhotoPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setProfilePhotoFile(null);
                            setProfilePhotoPreview('');
                            setRemoveProfilePhoto(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelBase}>Full Name *</label>
                      <input
                        type="text"
                        className={inputBase}
                        placeholder="John Doe"
                        {...register('name', { required: 'Name is required' })}
                      />
                      {errors.name && <p className="text-[11px] text-rose-600 mt-1">{errors.name.message}</p>}
                    </div>

                    <div>
                      <label className={labelBase}>Phone Number</label>
                      <input
                        type="text"
                        className={inputBase}
                        placeholder="+91 98765 43210"
                        {...register('phone')}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelBase}>Email Address *</label>
                    <input
                      type="email"
                      className={inputBase}
                      placeholder="john@globalinfotech.com"
                      {...register('email', { required: 'Email is required' })}
                    />
                    {errors.email && <p className="text-[11px] text-rose-600 mt-1">{errors.email.message}</p>}
                  </div>

                  {/* Password & Confirm Password */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelBase}>
                        Password {editingUser ? <span className="text-slate-400 text-[10px] font-normal normal-case">(optional)</span> : '*'}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          className={`${inputBase} pr-9`}
                          placeholder="••••••••"
                          {...register('password', {
                            required: editingUser ? false : 'Password is required',
                            minLength: { value: 6, message: 'Minimum 6 characters' },
                          })}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showPassword ? <HiOutlineEyeSlash className="w-4 h-4" /> : <HiOutlineEye className="w-4 h-4" />}
                        </button>
                      </div>
                      {errors.password && <p className="text-[11px] text-rose-600 mt-1">{errors.password.message}</p>}
                    </div>

                    <div>
                      <label className={labelBase}>
                        Confirm Password {(!editingUser || watchedPassword) ? '*' : ''}
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          className={`${inputBase} pr-9`}
                          placeholder="••••••••"
                          {...register('confirmPassword', {
                            validate: (val) => {
                              const pw = watchedPassword || '';
                              if (!editingUser && !val) return 'Please confirm password';
                              if (pw && val !== pw) return 'Passwords do not match';
                              return true;
                            },
                          })}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showConfirmPassword ? <HiOutlineEyeSlash className="w-4 h-4" /> : <HiOutlineEye className="w-4 h-4" />}
                        </button>
                      </div>
                      {errors.confirmPassword && (
                        <p className="text-[11px] text-rose-600 mt-1">{errors.confirmPassword.message}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'qualifications' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelBase}>Total Experience (Years)</label>
                      <input
                        type="text"
                        className={inputBase}
                        placeholder="e.g. 3.5 Years / Fresher"
                        {...register('totalExperienceYears')}
                      />
                    </div>
                    <div>
                      <label className={labelBase}>Key Skills (Comma Separated)</label>
                      <input
                        type="text"
                        className={inputBase}
                        placeholder="e.g. React, Node.js, Project Management"
                        {...register('skills')}
                      />
                    </div>
                  </div>

                  {/* Education Entries */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <HiOutlineAcademicCap className="w-4 h-4 text-indigo-600" />
                        <span>Education Details</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEducationList((prev) => [
                            ...prev,
                            { degree: '', institution: '', year: '', grade: '' },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-bold cursor-pointer"
                      >
                        <HiOutlinePlus className="w-3.5 h-3.5" />
                        <span>Add Education</span>
                      </button>
                    </div>

                    {educationList.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No education added yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {educationList.map((edu, idx) => (
                          <div key={idx} className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-indigo-600">
                                Education #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => setEducationList((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <HiOutlineTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={edu.degree}
                                onChange={(e) =>
                                  setEducationList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, degree: e.target.value } : item))
                                  )
                                }
                                placeholder="Degree / Qualification (e.g. B.Tech CS)"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="text"
                                value={edu.institution}
                                onChange={(e) =>
                                  setEducationList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, institution: e.target.value } : item))
                                  )
                                }
                                placeholder="College / University"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="text"
                                value={edu.year}
                                onChange={(e) =>
                                  setEducationList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, year: e.target.value } : item))
                                  )
                                }
                                placeholder="Passing Year (e.g. 2022)"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="text"
                                value={edu.grade}
                                onChange={(e) =>
                                  setEducationList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, grade: e.target.value } : item))
                                  )
                                }
                                placeholder="CGPA / Percentage"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Work Experience Entries */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <HiOutlineBriefcase className="w-4 h-4 text-emerald-600" />
                        <span>Previous Work Experience</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExperienceList((prev) => [
                            ...prev,
                            { company: '', role: '', duration: '', description: '' },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-bold cursor-pointer"
                      >
                        <HiOutlinePlus className="w-3.5 h-3.5" />
                        <span>Add Experience</span>
                      </button>
                    </div>

                    {experienceList.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No previous experience added yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {experienceList.map((exp, idx) => (
                          <div key={idx} className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-emerald-700">
                                Experience #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => setExperienceList((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <HiOutlineTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={exp.company}
                                onChange={(e) =>
                                  setExperienceList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, company: e.target.value } : item))
                                  )
                                }
                                placeholder="Company Name"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="text"
                                value={exp.role}
                                onChange={(e) =>
                                  setExperienceList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                                  )
                                }
                                placeholder="Job Role / Title"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                              <input
                                type="text"
                                value={exp.duration}
                                onChange={(e) =>
                                  setExperienceList((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, duration: e.target.value } : item))
                                  )
                                }
                                placeholder="Duration (e.g. 2021 - 2024)"
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                            </div>
                            <input
                              type="text"
                              value={exp.description}
                              onChange={(e) =>
                                setExperienceList((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                                )
                              }
                              placeholder="Key responsibilities / summary..."
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {modalTab === 'basic' && (
                <>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelBase}>Role</label>
                  <select className={inputBase} {...register('role')}>
                    {availableRoles.map((role) => (
                      <option key={role._id || role.name} value={role.name}>
                        {role.displayName || role.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelBase}>Designation</label>
                  <select className={inputBase} {...register('designation')}>
                    {settings?.designations
                      ? settings.designations.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))
                      : fallbackRoleTypes[selectedRole]?.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      )) || (
                        <>
                          <option value="Staff">Staff</option>
                          <option value="Lead">Lead</option>
                          <option value="Executive">Executive</option>
                          <option value="Manager">Manager</option>
                        </>
                      )}
                  </select>
                </div>
              </div>

              {selectedRole !== 'Admin' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelBase}>Department</label>
                    <select className={inputBase} {...register('department')}>
                      {settings?.departments
                        ? settings.departments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))
                        : (
                          <>
                            <option value="IT">IT</option>
                            <option value="Marketing">Marketing</option>
                            <option value="Operations">Operations</option>
                            <option value="Support">Support</option>
                          </>
                        )}
                    </select>
                  </div>
                  <div>
                    <label className={labelBase}>Team Head</label>
                    <select
                      className={inputBase}
                      {...register('teamHead', {
                        required: selectedRole === 'User' ? 'Team Head is required' : false,
                      })}
                    >
                      <option value="">Select Team Head</option>
                      {teamHeads.map((th) => (
                        <option key={th._id} value={th._id}>
                          {th.name}
                        </option>
                      ))}
                    </select>
                    {errors.teamHead && (
                      <p className="text-[11px] text-rose-600 mt-1">{errors.teamHead.message}</p>
                    )}
                  </div>
                </div>
              )}

              {editingUser && (
                <div>
                  <label className={labelBase}>Status</label>
                  <select className={inputBase} {...register('status')}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              )}
                </>
              )}

              <div className="pt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 rounded-lg border border-slate-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSaving && (
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  )}
                  <span>{isSaving ? 'Saving…' : editingUser ? 'Update Staff' : 'Add Staff'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* User Sub-Menu Access Permissions Modal */}
      {permissionsModalUser && (
        <UserPermissionsModal
          user={permissionsModalUser}
          isOpen={!!permissionsModalUser}
          onClose={() => setPermissionsModalUser(null)}
        />
      )}

      {/* Staff Particular Info & Assigned Assets Modal */}
      {detailsModalUser && (
        <StaffDetailsModal
          user={detailsModalUser}
          isOpen={!!detailsModalUser}
          onClose={() => setDetailsModalUser(null)}
          canEdit={canEditUser}
          onOpenDeactivate={(targetUser) => setDeactivateModalUser(targetUser)}
        />
      )}

      {/* Staff Deactivation & Asset Recovery Verification Modal */}
      {deactivateModalUser && (
        <DeactivateStaffModal
          user={deactivateModalUser}
          isOpen={!!deactivateModalUser}
          onClose={() => setDeactivateModalUser(null)}
        />
      )}
    </div>
  );
};

export default UsersPage;