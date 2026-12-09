import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import useViewMode from '../../../hooks/useViewMode';
import {
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineXMark,
  HiOutlineFolder,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineEye,
  HiOutlineMap,
  HiOutlineClipboardDocumentList,
  HiOutlineShare,
  HiOutlineDocumentText,
  HiOutlinePaperClip,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineArrowUp,
  HiOutlineArrowDown,
  HiOutlinePhoto,
} from 'react-icons/hi2';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { API_BASE_URL } from '../../../config';
import { resolveMediaUrl } from '../../../utils/mediaUrl';

const getStatusColor = (status) => {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'In Progress':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'On Hold':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
};

const EMPTY_PLANNING = {
  objectives: '',
  architectureNotes: '',
  techStack: '',
  risks: '',
};

const ROADMAP_STATUS_BADGES = {
  Planned: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Delayed: 'bg-rose-50 text-rose-700 border-rose-200',
};

const AdminProjects = () => {
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [viewingProject, setViewingProject] = useState(null);
  const [modalTab, setModalTab] = useState('overview');
  const [planning, setPlanning] = useState(EMPTY_PLANNING);
  const [roadmap, setRoadmap] = useState([]);
  const [flowchartNotes, setFlowchartNotes] = useState('');
  const [flowchartSteps, setFlowchartSteps] = useState([]);
  const [flowchartImageFile, setFlowchartImageFile] = useState(null);
  const [flowchartImagePreview, setFlowchartImagePreview] = useState('');
  const [existingFlowchartUrl, setExistingFlowchartUrl] = useState('');
  const [removeFlowchartImage, setRemoveFlowchartImage] = useState(false);
  const [newDocuments, setNewDocuments] = useState([]);
  const [existingDocuments, setExistingDocuments] = useState([]);
  const [removeDocumentIds, setRemoveDocumentIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileDisplayMode, setMobileDisplayMode] = useViewMode('projects_mobile_view', 'table'); // 'cards' | 'table' (cached in localStorage)
  const itemsPerPage = 5;
  const queryClient = useQueryClient();

  const rawRole = typeof user?.role === 'object' ? user?.role?.name || '' : user?.role || '';
  const userRole = (rawRole || '').toLowerCase();
  const isAdminOrManager =
    userRole === 'admin' ||
    userRole === 'super admin' ||
    userRole === 'cto' ||
    userRole.includes('lead') ||
    userRole.includes('manager') ||
    Boolean(user?.permissions?.projects?.create);

  const canCreate = isAdminOrManager || Boolean(user?.permissions?.projects?.create);
  const canEdit = isAdminOrManager || Boolean(user?.permissions?.projects?.edit);
  const canDelete = isAdminOrManager || Boolean(user?.permissions?.projects?.delete);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      description: '',
      status: 'Planning',
      startDate: '',
      endDate: '',
    },
  });

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data } = await api.get('/projects');
      return data;
    },
  });

  const addMutation = useMutation({
    mutationFn: async (projectData) => {
      const { data } = await api.post('/projects', projectData);
      return data;
    },
    onSuccess: () => {
      toast.success('Project added successfully');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      closeModal();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to add project');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, formData }) => {
      const { data } = await api.put(`/projects/${id}`, formData);
      return data;
    },
    onSuccess: () => {
      toast.success('Project updated successfully');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      closeModal();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update project');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId) => {
      const { data } = await api.delete(`/projects/${projectId}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Project deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete project');
    },
  });

  useEffect(() => {
    return () => {
      if (flowchartImagePreview && flowchartImagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(flowchartImagePreview);
      }
    };
  }, [flowchartImagePreview]);

  const resetExtendedFields = () => {
    setModalTab('overview');
    setPlanning(EMPTY_PLANNING);
    setRoadmap([]);
    setFlowchartNotes('');
    setFlowchartSteps([]);
    setFlowchartImageFile(null);
    setFlowchartImagePreview('');
    setExistingFlowchartUrl('');
    setRemoveFlowchartImage(false);
    setNewDocuments([]);
    setExistingDocuments([]);
    setRemoveDocumentIds([]);
  };

  const onSubmit = (data) => {
    const formData = new FormData();
    formData.append('name', data.name);
    if (data.description) formData.append('description', data.description);
    formData.append('status', data.status);
    if (data.startDate) formData.append('startDate', data.startDate);
    if (data.endDate) formData.append('endDate', data.endDate);
    if (data.logo && data.logo.length > 0) {
      formData.append('logo', data.logo[0]);
    }

    formData.append('planning', JSON.stringify(planning));
    formData.append(
      'roadmap',
      JSON.stringify(
        roadmap
          .filter((r) => r.phaseTitle && r.phaseTitle.trim())
          .map((r, idx) => ({ ...r, order: idx + 1 }))
      )
    );
    formData.append(
      'flowchart',
      JSON.stringify({
        notes: flowchartNotes,
        steps: flowchartSteps
          .filter((s) => s.stepTitle && s.stepTitle.trim())
          .map((s, idx) => ({ ...s, order: idx + 1 })),
      })
    );

    if (flowchartImageFile) {
      formData.append('flowchartImage', flowchartImageFile);
    }
    if (removeFlowchartImage) {
      formData.append('removeFlowchartImage', 'true');
    }
    if (removeDocumentIds.length > 0) {
      formData.append('removeDocumentIds', JSON.stringify(removeDocumentIds));
    }
    newDocuments.forEach((docFile) => {
      formData.append('documents', docFile);
    });

    if (editingProject) {
      updateMutation.mutate({ id: editingProject._id, formData });
    } else {
      addMutation.mutate(formData);
    }
  };

  const handleEdit = (project) => {
    setEditingProject(project);
    setValue('name', project.name);
    setValue('description', project.description || '');
    setValue('status', project.status);
    setValue('startDate', project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '');
    setValue('endDate', project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '');

    setModalTab('overview');
    setPlanning({
      objectives: project.planning?.objectives || '',
      architectureNotes: project.planning?.architectureNotes || '',
      techStack: project.planning?.techStack || '',
      risks: project.planning?.risks || '',
    });
    setRoadmap(
      (project.roadmap || []).map((r) => ({
        phaseTitle: r.phaseTitle || '',
        description: r.description || '',
        targetDate: r.targetDate ? new Date(r.targetDate).toISOString().split('T')[0] : '',
        status: r.status || 'Planned',
      }))
    );
    setFlowchartNotes(project.flowchart?.notes || '');
    setFlowchartSteps(
      (project.flowchart?.steps || []).map((s) => ({
        stepTitle: s.stepTitle || '',
        details: s.details || '',
      }))
    );
    setFlowchartImageFile(null);
    setFlowchartImagePreview('');
    setExistingFlowchartUrl(project.flowchart?.imageUrl || '');
    setRemoveFlowchartImage(false);
    setNewDocuments([]);
    setExistingDocuments(project.documents || []);
    setRemoveDocumentIds([]);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProject(null);
    resetExtendedFields();
    reset({
      name: '',
      description: '',
      status: 'Planning',
      startDate: '',
      endDate: '',
    });
  };

  const handleAddRoadmapPhase = () => {
    setRoadmap((prev) => [
      ...prev,
      { phaseTitle: '', description: '', targetDate: '', status: 'Planned' },
    ]);
  };

  const handleMoveRoadmapPhase = (index, dir) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= roadmap.length) return;
    setRoadmap((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  };

  const handleAddFlowStep = () => {
    setFlowchartSteps((prev) => [...prev, { stepTitle: '', details: '' }]);
  };

  const handleMoveFlowStep = (index, dir) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= flowchartSteps.length) return;
    setFlowchartSteps((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  };

  const handleFlowchartImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFlowchartImageFile(file);
    setFlowchartImagePreview(URL.createObjectURL(file));
    setRemoveFlowchartImage(false);
    e.target.value = '';
  };

  const handleDocumentsPick = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setNewDocuments((prev) => [...prev, ...files]);
    }
    e.target.value = '';
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentProjects = projects?.slice(indexOfFirstItem, indexOfLastItem) || [];
  const totalPages = projects ? Math.ceil(projects.length / itemsPerPage) : 0;

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const isSaving = addMutation.isPending || updateMutation.isPending;

  // Reusable tokens
  const inputBase =
    'w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors';
  const labelBase = 'block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5';

  return (
    <div className="space-y-5 sm:space-y-6">

      {/* ===================== PAGE HEADER ===================== */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Company Projects</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage and track project lifecycles and milestones.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              resetExtendedFields();
              setEditingProject(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer"
          >
            <HiOutlinePlus className="w-4 h-4" />
            <span>Add Project</span>
          </button>
        )}
      </div>

      {/* ===================== TABLE / LIST ===================== */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">

        {/* Mobile controls & View Switcher */}
        <div className="flex items-center justify-between sm:hidden p-2.5 bg-slate-50 border-b border-slate-200">
          <span className="text-xs font-bold text-slate-700">Display View</span>
          <div className="flex items-center bg-white p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setMobileDisplayMode('table')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-bold ${
                mobileDisplayMode === 'table'
                  ? 'bg-indigo-50 text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => setMobileDisplayMode('cards')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer font-bold ${
                mobileDisplayMode === 'cards'
                  ? 'bg-indigo-50 text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              Cards
            </button>
          </div>
        </div>

        {/* ---------- MOBILE CARD VIEW (< md) ---------- */}
        {mobileDisplayMode === 'cards' && (
          <div className="md:hidden divide-y divide-slate-100">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <div className="w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
              </div>
            ) : !projects || projects.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                  <HiOutlineFolder className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-slate-700">No projects yet</p>
                <p className="text-xs text-slate-500 mt-1">Create your first project to get started.</p>
              </div>
            ) : (
              currentProjects.map((project) => (
                <div key={project._id} className="p-4 hover:bg-slate-50/60 transition-colors">
                  <div className="flex items-start gap-3 mb-2">
                    {project.logo ? (
                      <img
                        src={`${API_BASE_URL}${project.logo}`}
                        alt={project.name}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-bold border border-indigo-200 shrink-0">
                        {project.name ? project.name.substring(0, 2).toUpperCase() : 'PR'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 text-xs truncate">{project.name}</p>
                      <span
                        className={`inline-flex mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStatusColor(
                          project.status
                        )}`}
                      >
                        {project.status}
                      </span>
                    </div>
                  </div>

                  {project.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 mb-2">{project.description}</p>
                  )}

                  <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 mb-3">
                    <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5">
                      <span className="font-semibold">Start:</span>{' '}
                      {project.startDate ? new Date(project.startDate).toLocaleDateString('en-IN') : '—'}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5">
                      <span className="font-semibold">End:</span>{' '}
                      {project.endDate ? new Date(project.endDate).toLocaleDateString('en-IN') : '—'}
                    </span>
                    {project.roadmap?.length > 0 && (
                      <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded px-1.5 py-0.5 font-semibold">
                        {project.roadmap.length} Phases
                      </span>
                    )}
                    {project.documents?.length > 0 && (
                      <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded px-1.5 py-0.5 font-semibold">
                        {project.documents.length} Docs
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingProject(project)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                    >
                      <HiOutlineEye className="w-3.5 h-3.5" />
                      Blueprint
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleEdit(project)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                      >
                        <HiOutlinePencilSquare className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Are you sure you want to delete this project?')) {
                            deleteMutation.mutate(project._id);
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                      >
                        <HiOutlineTrash className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ---------- TABLE VIEW (Always on md+, and on mobile when mobileDisplayMode === 'table') ---------- */}
        <div className={`${mobileDisplayMode === 'table' ? 'block' : 'hidden md:block'} overflow-x-auto touch-scroll`}>
          <div className="md:hidden px-3 py-1.5 bg-indigo-50/70 border-b border-indigo-100 text-[11px] text-indigo-700 font-semibold flex items-center justify-between">
            <span>👉 Swipe horizontally for all columns</span>
            <span>{currentProjects.length} projects</span>
          </div>
          <table className="w-full text-left text-sm text-slate-700 min-w-[760px]">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-600 border-b border-slate-200 font-semibold">
              <tr>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Logo</th>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Project Name</th>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Description</th>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">Start Date</th>
                <th className="px-4 lg:px-6 py-3.5 whitespace-nowrap">End Date</th>
                <th className="px-4 lg:px-6 py-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="inline-block w-8 h-8 border-[3px] border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
                  </td>
                </tr>
              ) : !projects || projects.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <HiOutlineFolder className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">No projects yet</p>
                    <p className="text-xs text-slate-500 mt-1">Create your first project to get started.</p>
                  </td>
                </tr>
              ) : (
                currentProjects.map((project) => (
                  <tr key={project._id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 lg:px-6 py-3.5">
                      {project.logo ? (
                        <img
                          src={`${API_BASE_URL}${project.logo}`}
                          alt={project.name}
                          className="w-9 h-9 rounded-lg object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-700 text-[10px] font-bold border border-indigo-200">
                          {project.name ? project.name.substring(0, 2).toUpperCase() : 'PR'}
                        </div>
                      )}
                    </td>
                    <td className="px-4 lg:px-6 py-3.5">
                      <button
                        type="button"
                        onClick={() => setViewingProject(project)}
                        className="font-semibold text-slate-900 hover:text-indigo-600 text-xs truncate max-w-[180px] block text-left cursor-pointer"
                      >
                        {project.name}
                      </button>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {project.roadmap?.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold border border-indigo-100">
                            {project.roadmap.length} Phases
                          </span>
                        )}
                        {(project.flowchart?.imageUrl || project.flowchart?.steps?.length > 0) && (
                          <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 text-[9px] font-bold border border-purple-100">
                            Flowchart
                          </span>
                        )}
                        {project.documents?.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 text-[9px] font-bold border border-emerald-100">
                            {project.documents.length} Docs
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 lg:px-6 py-3.5 text-slate-500 max-w-xs">
                      <span className="text-xs line-clamp-2 block" title={project.description}>
                        {project.description || '—'}
                      </span>
                    </td>
                    <td className="px-4 lg:px-6 py-3.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${getStatusColor(
                          project.status
                        )}`}
                      >
                        {project.status}
                      </span>
                    </td>
                    <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap text-slate-600 text-xs">
                      {project.startDate
                        ? new Date(project.startDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                        : '—'}
                    </td>
                    <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap text-slate-600 text-xs">
                      {project.endDate
                        ? new Date(project.endDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                        : '—'}
                    </td>
                    <td className="px-4 lg:px-6 py-3.5 whitespace-nowrap text-right text-xs">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingProject(project)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                          title="View Planning, Roadmap, Flowchart & Docs"
                          aria-label="View project blueprint"
                        >
                          <HiOutlineEye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleEdit(project)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit"
                            aria-label="Edit project"
                          >
                            <HiOutlinePencilSquare className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Are you sure you want to delete this project?')) {
                                deleteMutation.mutate(project._id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete"
                            aria-label="Delete project"
                          >
                            <HiOutlineTrash className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ---------- PAGINATION ---------- */}
        {!isLoading && projects?.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50">
            <span className="text-[11px] sm:text-xs text-slate-500 text-center sm:text-left">
              Showing <strong className="text-slate-700">{indexOfFirstItem + 1}</strong>–
              <strong className="text-slate-700">{Math.min(indexOfLastItem, projects.length)}</strong> of{' '}
              <strong className="text-slate-700">{projects.length}</strong>
            </span>
            <div className="flex items-center justify-center sm:justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className="inline-flex items-center justify-center p-1.5 sm:px-3 sm:py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                aria-label="Previous page"
              >
                <HiOutlineChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline ml-1 text-xs font-medium">Prev</span>
              </button>
              <div className="flex gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-colors cursor-pointer ${currentPage === page
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="inline-flex items-center justify-center p-1.5 sm:px-3 sm:py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-sm cursor-pointer"
                aria-label="Next page"
              >
                <span className="hidden sm:inline mr-1 text-xs font-medium">Next</span>
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ===================== CREATE / EDIT MODAL ===================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={closeModal}
            aria-hidden="true"
          />
          <div className="relative bg-white sm:rounded-2xl rounded-t-2xl border-0 sm:border border-slate-200 shadow-2xl w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">

            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {editingProject ? 'Edit Project & Blueprint' : 'Create Project & Blueprint'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure overview, planning, roadmap phases, flowchart, and project documents.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 -mr-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer shrink-0"
                aria-label="Close"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Section Tabs */}
            <div className="px-4 sm:px-5 py-2 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {[
                { id: 'overview', label: 'Overview', icon: HiOutlineFolder },
                { id: 'planning', label: 'Planning', icon: HiOutlineClipboardDocumentList },
                { id: 'roadmap', label: `Roadmap (${roadmap.length})`, icon: HiOutlineMap },
                { id: 'flowchart', label: `Flowchart (${flowchartSteps.length})`, icon: HiOutlineShare },
                { id: 'documents', label: `Documents (${existingDocuments.length - removeDocumentIds.length + newDocuments.length})`, icon: HiOutlineDocumentText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setModalTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      modalTab === t.id
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmit(onSubmit)} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              {modalTab === 'overview' && (
                <div className="space-y-4">
                  <div>
                    <label className={labelBase}>Project Logo</label>
                    <input
                      type="file"
                      accept="image/*"
                      className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-colors file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 file:cursor-pointer cursor-pointer"
                      {...register('logo')}
                    />
                  </div>

                  <div>
                    <label className={labelBase}>Project Name *</label>
                    <input
                      type="text"
                      className={inputBase}
                      placeholder="e.g. Website Redesign"
                      {...register('name', { required: 'Name is required' })}
                    />
                    {errors.name && <p className="text-[11px] text-rose-600 mt-1">{errors.name.message}</p>}
                  </div>

                  <div>
                    <label className={labelBase}>Description</label>
                    <textarea
                      rows={3}
                      className={`${inputBase} resize-none`}
                      placeholder="Brief description of the project…"
                      {...register('description')}
                    />
                  </div>

                  <div>
                    <label className={labelBase}>Status</label>
                    <select className={inputBase} {...register('status')}>
                      <option value="Planning">Planning</option>
                      <option value="In Progress">In Progress</option>
                      <option value="On Hold">On Hold</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    <div>
                      <label className={labelBase}>Start Date</label>
                      <input type="date" className={inputBase} {...register('startDate')} />
                    </div>
                    <div>
                      <label className={labelBase}>End Date</label>
                      <input type="date" className={inputBase} {...register('endDate')} />
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'planning' && (
                <div className="space-y-4">
                  <div>
                    <label className={labelBase}>Project Objectives &amp; Scope</label>
                    <textarea
                      rows={3}
                      value={planning.objectives}
                      onChange={(e) => setPlanning((p) => ({ ...p, objectives: e.target.value }))}
                      placeholder="Key business goals, scope boundaries, and success criteria..."
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className={labelBase}>Execution Plan &amp; Architecture Notes</label>
                    <textarea
                      rows={3}
                      value={planning.architectureNotes}
                      onChange={(e) => setPlanning((p) => ({ ...p, architectureNotes: e.target.value }))}
                      placeholder="Sprint strategy, module breakdown, API/database design approach..."
                      className={inputBase}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelBase}>Tech Stack &amp; Tools</label>
                      <input
                        type="text"
                        value={planning.techStack}
                        onChange={(e) => setPlanning((p) => ({ ...p, techStack: e.target.value }))}
                        placeholder="e.g. React, Node.js, MongoDB, AWS"
                        className={inputBase}
                      />
                    </div>
                    <div>
                      <label className={labelBase}>Risks &amp; Dependencies</label>
                      <input
                        type="text"
                        value={planning.risks}
                        onChange={(e) => setPlanning((p) => ({ ...p, risks: e.target.value }))}
                        placeholder="e.g. 3rd-party API approval, client sign-off"
                        className={inputBase}
                      />
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'roadmap' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      Project Roadmap Phases
                    </span>
                    <button
                      type="button"
                      onClick={handleAddRoadmapPhase}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 cursor-pointer"
                    >
                      <HiOutlinePlus className="w-3.5 h-3.5" />
                      <span>Add Phase</span>
                    </button>
                  </div>

                  {roadmap.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                      No roadmap phases added yet. Click &quot;Add Phase&quot; to build your project timeline.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {roadmap.map((phase, idx) => (
                        <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-extrabold text-indigo-700 uppercase">
                              Phase {idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleMoveRoadmapPhase(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 rounded text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                              >
                                <HiOutlineArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveRoadmapPhase(idx, 1)}
                                disabled={idx === roadmap.length - 1}
                                className="p-1 rounded text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                              >
                                <HiOutlineArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRoadmap((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <HiOutlineTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={phase.phaseTitle}
                              onChange={(e) =>
                                setRoadmap((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, phaseTitle: e.target.value } : r))
                                )
                              }
                              placeholder="Phase title (e.g. UI/UX & Database Setup)"
                              className="sm:col-span-6 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                            />
                            <input
                              type="date"
                              value={phase.targetDate}
                              onChange={(e) =>
                                setRoadmap((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, targetDate: e.target.value } : r))
                                )
                              }
                              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                            />
                            <select
                              value={phase.status}
                              onChange={(e) =>
                                setRoadmap((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, status: e.target.value } : r))
                                )
                              }
                              className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                            >
                              <option value="Planned">Planned</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Completed">Completed</option>
                              <option value="Delayed">Delayed</option>
                            </select>
                          </div>

                          <textarea
                            rows={2}
                            value={phase.description}
                            onChange={(e) =>
                              setRoadmap((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r))
                              )
                            }
                            placeholder="Key deliverables or milestone notes..."
                            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {modalTab === 'flowchart' && (
                <div className="space-y-4">
                  {/* Flowchart Diagram Image Upload */}
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <HiOutlinePhoto className="w-4 h-4 text-indigo-600" />
                        <span>Flowchart Diagram Image (Optional)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        {(flowchartImagePreview || (existingFlowchartUrl && !removeFlowchartImage)) && (
                          <button
                            type="button"
                            onClick={() => {
                              setFlowchartImageFile(null);
                              setFlowchartImagePreview('');
                              setRemoveFlowchartImage(true);
                            }}
                            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Remove Image
                          </button>
                        )}
                        <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
                          <HiOutlinePaperClip className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Upload Diagram</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFlowchartImagePick}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {(flowchartImagePreview || (existingFlowchartUrl && !removeFlowchartImage)) && (
                      <img
                        src={flowchartImagePreview || resolveMediaUrl(existingFlowchartUrl)}
                        alt="Flowchart preview"
                        className="w-full max-h-56 object-contain rounded-lg border border-slate-200 bg-white p-1"
                      />
                    )}
                  </div>

                  <div>
                    <label className={labelBase}>Flowchart Summary / Notes</label>
                    <textarea
                      rows={2}
                      value={flowchartNotes}
                      onChange={(e) => setFlowchartNotes(e.target.value)}
                      placeholder="Explain system workflow, user journey, or module interactions..."
                      className={inputBase}
                    />
                  </div>

                  {/* Step-by-Step Flow Builder */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Step-by-Step Workflow Nodes
                      </span>
                      <button
                        type="button"
                        onClick={handleAddFlowStep}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 cursor-pointer"
                      >
                        <HiOutlinePlus className="w-3.5 h-3.5" />
                        <span>Add Flow Step</span>
                      </button>
                    </div>

                    {flowchartSteps.length === 0 ? (
                      <div className="p-5 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                        Add connected workflow steps (e.g. Step 1: Lead Capture → Step 2: Verification → Step 3: Onboarding).
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {flowchartSteps.map((step, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold text-purple-700">
                                Step {idx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleMoveFlowStep(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 rounded text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                                >
                                  <HiOutlineArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveFlowStep(idx, 1)}
                                  disabled={idx === flowchartSteps.length - 1}
                                  className="p-1 rounded text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                                >
                                  <HiOutlineArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFlowchartSteps((prev) => prev.filter((_, i) => i !== idx))}
                                  className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                                >
                                  <HiOutlineTrash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={step.stepTitle}
                              onChange={(e) =>
                                setFlowchartSteps((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, stepTitle: e.target.value } : s))
                                )
                              }
                              placeholder="Step name (e.g. User Authentication)"
                              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                            />
                            <input
                              type="text"
                              value={step.details}
                              onChange={(e) =>
                                setFlowchartSteps((prev) =>
                                  prev.map((s, i) => (i === idx ? { ...s, details: e.target.value } : s))
                                )
                              }
                              placeholder="Step details / condition / output..."
                              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {modalTab === 'documents' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl text-center space-y-2">
                    <HiOutlineDocumentText className="w-8 h-8 text-indigo-500 mx-auto" />
                    <p className="text-xs font-bold text-slate-800">
                      Upload Project Related Documents
                    </p>
                    <p className="text-[11px] text-slate-500">
                      SRS, PRD, Wireframes, Proposals, Architecture PDFs, Spreadsheets, or Images (max 15MB each)
                    </p>
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs">
                      <HiOutlinePaperClip className="w-4 h-4" />
                      <span>Select Documents</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip"
                        onChange={handleDocumentsPick}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {existingDocuments.filter((d) => !removeDocumentIds.includes(d._id)).length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                        Saved Project Documents
                      </span>
                      <div className="space-y-1.5">
                        {existingDocuments
                          .filter((d) => !removeDocumentIds.includes(d._id))
                          .map((doc) => (
                            <div
                              key={doc._id}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-slate-200 text-xs"
                            >
                              <a
                                href={resolveMediaUrl(doc.fileUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 text-indigo-700 font-semibold hover:underline truncate"
                              >
                                <HiOutlineDocumentText className="w-4 h-4 shrink-0" />
                                <span className="truncate">{doc.fileName}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => setRemoveDocumentIds((prev) => [...prev, doc._id])}
                                className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer shrink-0"
                                title="Remove document"
                              >
                                <HiOutlineTrash className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {newDocuments.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">
                        New Documents Queued ({newDocuments.length})
                      </span>
                      <div className="space-y-1.5">
                        {newDocuments.map((file, idx) => (
                          <div
                            key={`${file.name}-${idx}`}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900"
                          >
                            <span className="truncate font-semibold">{file.name}</span>
                            <button
                              type="button"
                              onClick={() => setNewDocuments((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-rose-500 hover:bg-white rounded cursor-pointer shrink-0"
                            >
                              <HiOutlineXMark className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeModal}
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-colors border border-slate-300 shadow-sm cursor-pointer"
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
                  <span>{isSaving ? 'Saving…' : 'Save Project'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== VIEW PROJECT BLUEPRINT MODAL ===================== */}
      {viewingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-sm"
          onClick={() => setViewingProject(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${getStatusColor(viewingProject.status)}`}>
                  {viewingProject.status}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {viewingProject.name} — Project Blueprint
                </h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingProject;
                      setViewingProject(null);
                      handleEdit(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 cursor-pointer"
                  >
                    Edit Project
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingProject(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-6">
              {viewingProject.description && (
                <div>
                  <h4 className={labelBase}>Overview</h4>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{viewingProject.description}</p>
                </div>
              )}

              {/* Planning */}
              {(viewingProject.planning?.objectives ||
                viewingProject.planning?.architectureNotes ||
                viewingProject.planning?.techStack ||
                viewingProject.planning?.risks) && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineClipboardDocumentList className="w-4 h-4 text-indigo-600" />
                    <span>Project Planning</span>
                  </h4>
                  {viewingProject.planning.objectives && (
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">Objectives &amp; Scope</span>
                      <p className="text-xs text-slate-800 whitespace-pre-line mt-0.5">{viewingProject.planning.objectives}</p>
                    </div>
                  )}
                  {viewingProject.planning.architectureNotes && (
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">Execution &amp; Architecture</span>
                      <p className="text-xs text-slate-800 whitespace-pre-line mt-0.5">{viewingProject.planning.architectureNotes}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {viewingProject.planning.techStack && (
                      <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Tech Stack</span>
                        <span className="text-xs font-semibold text-slate-800">{viewingProject.planning.techStack}</span>
                      </div>
                    )}
                    {viewingProject.planning.risks && (
                      <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Risks &amp; Dependencies</span>
                        <span className="text-xs font-semibold text-slate-800">{viewingProject.planning.risks}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Roadmap */}
              {viewingProject.roadmap?.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineMap className="w-4 h-4 text-indigo-600" />
                    <span>Roadmap Phases ({viewingProject.roadmap.length})</span>
                  </h4>
                  <div className="space-y-2">
                    {viewingProject.roadmap.map((phase, idx) => (
                      <div key={phase._id || idx} className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-extrabold text-indigo-600">Phase {idx + 1}</span>
                            <span className="text-xs font-bold text-slate-900">{phase.phaseTitle}</span>
                          </div>
                          {phase.description && (
                            <p className="text-xs text-slate-600 mt-0.5">{phase.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {phase.targetDate && (
                            <span className="text-[11px] font-mono text-slate-500">
                              {new Date(phase.targetDate).toLocaleDateString('en-IN')}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${ROADMAP_STATUS_BADGES[phase.status] || ROADMAP_STATUS_BADGES.Planned}`}>
                            {phase.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Flowchart */}
              {(viewingProject.flowchart?.imageUrl ||
                viewingProject.flowchart?.notes ||
                viewingProject.flowchart?.steps?.length > 0) && (
                <div className="space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineShare className="w-4 h-4 text-purple-600" />
                    <span>Project Flowchart</span>
                  </h4>
                  {viewingProject.flowchart?.imageUrl && (
                    <a
                      href={resolveMediaUrl(viewingProject.flowchart.imageUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-xl border border-slate-200 bg-slate-50 p-2"
                    >
                      <img
                        src={resolveMediaUrl(viewingProject.flowchart.imageUrl)}
                        alt="Project Flowchart"
                        className="w-full max-h-72 object-contain"
                      />
                    </a>
                  )}
                  {viewingProject.flowchart?.notes && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200 whitespace-pre-line">
                      {viewingProject.flowchart.notes}
                    </p>
                  )}
                  {viewingProject.flowchart?.steps?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {viewingProject.flowchart.steps.map((step, idx) => (
                        <div key={step._id || idx} className="flex items-center gap-2">
                          <div className="px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-xs">
                            <span className="font-bold text-purple-900 block">
                              {idx + 1}. {step.stepTitle}
                            </span>
                            {step.details && (
                              <span className="text-[11px] text-purple-700 block">{step.details}</span>
                            )}
                          </div>
                          {idx < viewingProject.flowchart.steps.length - 1 && (
                            <span className="text-slate-400 font-bold">→</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Documents */}
              {viewingProject.documents?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineDocumentText className="w-4 h-4 text-emerald-600" />
                    <span>Project Documents ({viewingProject.documents.length})</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {viewingProject.documents.map((doc) => (
                      <a
                        key={doc._id}
                        href={resolveMediaUrl(doc.fileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 transition text-xs font-semibold text-slate-800"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <HiOutlineDocumentText className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span className="truncate">{doc.fileName}</span>
                        </span>
                        <HiOutlineArrowTopRightOnSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProjects;