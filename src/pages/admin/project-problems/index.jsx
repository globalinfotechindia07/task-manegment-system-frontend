import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineBugAnt,
  HiOutlineSparkles,
  HiOutlinePlus,
  HiOutlineMagnifyingGlass,
  HiOutlineFolder,
  HiOutlineUsers,
  HiOutlinePaperClip,
  HiOutlineLink,
  HiOutlineChatBubbleLeftRight,
  HiOutlineXMark,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlinePhoto,
  HiOutlineDocumentText,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineCheck,
  HiOutlineCalendarDays,
  HiOutlineFunnel,
} from 'react-icons/hi2';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { resolveMediaUrl } from '../../../utils/mediaUrl';

const DEFAULT_TYPE_OPTIONS = [
  { value: 'Bug', label: 'Bug / Problem', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'New Functionality', label: 'New Functionality', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'Improvement', label: 'Improvement', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
];

const getTypeBadge = (typeValue) => {
  const found = DEFAULT_TYPE_OPTIONS.find((t) => t.value === typeValue);
  return found ? found.badge : 'bg-purple-50 text-purple-700 border-purple-200';
};

const PRIORITY_OPTIONS = [
  { value: 'Low', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'Medium', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'High', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'Critical', badge: 'bg-rose-100 text-rose-800 border-rose-300' },
];

const STATUS_OPTIONS = [
  { value: 'Open', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'In Progress', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'In Review', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'Resolved', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'Closed', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
];

const INITIAL_FORM = {
  project: '',
  title: '',
  description: '',
  type: 'Bug',
  priority: 'Medium',
  status: 'Open',
  dueDate: '',
  assignedTo: [],
  links: [{ label: '', url: '' }],
};

const ProjectProblemsPage = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Filters
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [assignedToMe, setAssignedToMe] = useState(false);

  // Create / Edit Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [customTypeText, setCustomTypeText] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [newFiles, setNewFiles] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [removeAttachmentIds, setRemoveAttachmentIds] = useState([]);

  // Detail Modal
  const [detailItem, setDetailItem] = useState(null);
  const [commentText, setCommentText] = useState('');

  // Fetch Projects
  const { data: projects = [] } = useQuery({
    queryKey: ['projectsForProblems'],
    queryFn: async () => {
      const { data } = await api.get('/projects');
      return Array.isArray(data) ? data : [];
    },
  });

  // Fetch Users (for multi-select assignment)
  const { data: users = [] } = useQuery({
    queryKey: ['usersForProblems'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return Array.isArray(data) ? data : [];
    },
  });

  // Fetch Project Problems
  const { data: problemsData, isLoading } = useQuery({
    queryKey: ['projectProblems', projectFilter, typeFilter, statusFilter, assignedToMe, search],
    queryFn: async () => {
      const params = {
        projectId: projectFilter,
        type: typeFilter,
        status: statusFilter,
        assignedToMe: assignedToMe ? 'true' : 'false',
        search: search.trim() || undefined,
      };
      const { data } = await api.get('/project-problems', { params });
      return data;
    },
  });

  const items = problemsData?.items || [];
  const availableTypeOptions = useMemo(() => {
    const serverTypes = Array.isArray(problemsData?.availableTypes) ? problemsData.availableTypes : [];
    const merged = Array.from(
      new Set([...DEFAULT_TYPE_OPTIONS.map((t) => t.value), ...serverTypes])
    );
    return merged.map((val) => {
      const def = DEFAULT_TYPE_OPTIONS.find((t) => t.value === val);
      return def || { value: val, label: val, badge: 'bg-purple-50 text-purple-700 border-purple-200' };
    });
  }, [problemsData?.availableTypes]);
  const summary = problemsData?.summary || {
    total: 0,
    bugs: 0,
    features: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
  };

  // Previews for newly selected image files
  const filePreviews = useMemo(
    () =>
      newFiles.map((file) => ({
        file,
        isImage: file.type?.startsWith('image/'),
        previewUrl: file.type?.startsWith('image/') ? URL.createObjectURL(file) : '',
      })),
    [newFiles]
  );

  useEffect(() => {
    return () => {
      filePreviews.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
    };
  }, [filePreviews]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q) ||
        (u.designation || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  // Save (Create / Update) Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      const resolvedType =
        form.type === '__other__' ? customTypeText.trim() : form.type;
      const fd = new FormData();
      fd.append('project', form.project);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('type', resolvedType || 'Bug');
      fd.append('priority', form.priority);
      fd.append('status', form.status);
      if (form.dueDate) fd.append('dueDate', form.dueDate);
      fd.append('assignedTo', JSON.stringify(form.assignedTo));

      const cleanLinks = (form.links || [])
        .filter((l) => l.url && l.url.trim())
        .map((l) => ({
          label: l.label?.trim() || l.url.trim(),
          url: l.url.trim(),
        }));
      fd.append('links', JSON.stringify(cleanLinks));

      if (removeAttachmentIds.length > 0) {
        fd.append('removeAttachmentIds', JSON.stringify(removeAttachmentIds));
      }
      newFiles.forEach((file) => fd.append('attachments', file));

      if (editingItem) {
        const { data } = await api.put(`/project-problems/${editingItem._id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data;
      }
      const { data } = await api.post('/project-problems', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: (saved) => {
      toast.success(editingItem ? 'Updated successfully!' : 'Problem / functionality assigned!');
      queryClient.invalidateQueries({ queryKey: ['projectProblems'] });
      setIsFormOpen(false);
      setEditingItem(null);
      if (detailItem && saved?._id === detailItem._id) {
        setDetailItem(saved);
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to save item');
    },
  });

  // Status Mutation
  const statusMutation = useMutation({
    mutationFn: async ({ id, status }) => {
      const { data } = await api.patch(`/project-problems/${id}/status`, { status });
      return data;
    },
    onSuccess: (updated) => {
      toast.success(`Status updated to ${updated.status}`);
      queryClient.invalidateQueries({ queryKey: ['projectProblems'] });
      if (detailItem && detailItem._id === updated._id) {
        setDetailItem(updated);
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to update status');
    },
  });

  // Comment Mutation
  const commentMutation = useMutation({
    mutationFn: async ({ id, text }) => {
      const { data } = await api.post(`/project-problems/${id}/comments`, { text });
      return data;
    },
    onSuccess: (updated) => {
      setCommentText('');
      setDetailItem(updated);
      queryClient.invalidateQueries({ queryKey: ['projectProblems'] });
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to post comment');
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { data } = await api.delete(`/project-problems/${id}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['projectProblems'] });
      setDetailItem(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to delete');
    },
  });

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...INITIAL_FORM,
      project: projectFilter !== 'all' ? projectFilter : projects[0]?._id || '',
    });
    setCustomTypeText('');
    setUserSearch('');
    setNewFiles([]);
    setExistingAttachments([]);
    setRemoveAttachmentIds([]);
    setIsFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    const itemType = item.type || 'Bug';
    const isKnownType = availableTypeOptions.some((t) => t.value === itemType);
    setForm({
      project: item.project?._id || item.project || '',
      title: item.title || '',
      description: item.description || '',
      type: isKnownType ? itemType : '__other__',
      priority: item.priority || 'Medium',
      status: item.status || 'Open',
      dueDate: item.dueDate ? new Date(item.dueDate).toISOString().slice(0, 10) : '',
      assignedTo: (item.assignedTo || []).map((u) => u._id || u),
      links:
        item.links && item.links.length > 0
          ? item.links.map((l) => ({ label: l.label || '', url: l.url || '' }))
          : [{ label: '', url: '' }],
    });
    setCustomTypeText(isKnownType ? '' : itemType);
    setUserSearch('');
    setNewFiles([]);
    setExistingAttachments(item.attachments || []);
    setRemoveAttachmentIds([]);
    setIsFormOpen(true);
  };

  const toggleUserSelection = (uid) => {
    setForm((prev) => ({
      ...prev,
      assignedTo: prev.assignedTo.includes(uid)
        ? prev.assignedTo.filter((id) => id !== uid)
        : [...prev.assignedTo, uid],
    }));
  };

  const handleLinkChange = (index, field, value) => {
    setForm((prev) => {
      const updated = [...prev.links];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, links: updated };
    });
  };

  const handleAddLinkRow = () => {
    setForm((prev) => ({ ...prev, links: [...prev.links, { label: '', url: '' }] }));
  };

  const handleRemoveLinkRow = (index) => {
    setForm((prev) => {
      const updated = prev.links.filter((_, i) => i !== index);
      return { ...prev, links: updated.length ? updated : [{ label: '', url: '' }] };
    });
  };

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length > 0) {
      setNewFiles((prev) => [...prev, ...picked]);
    }
    e.target.value = '';
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    if (!form.project) {
      toast.error('Please select a project');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Please enter a title');
      return;
    }
    if (form.type === '__other__' && !customTypeText.trim()) {
      toast.error('Please type a custom problem type');
      return;
    }
    saveMutation.mutate();
  };

  const formatUrlForHref = (rawUrl) => {
    if (!rawUrl) return '#';
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return `https://${rawUrl}`;
  };

  const canDelete = (item) => {
    const privileged = ['Super Admin', 'Admin', 'CTO', 'Team Lead', 'Team Head'];
    const creatorId = item?.reportedBy?._id || item?.reportedBy;
    return privileged.includes(user?.role) || String(creatorId) === String(user?._id);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
            <HiOutlineBugAnt className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Project Problems, Bugs &amp; New Functionalities
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Report project issues, assign new functionalities to single or multiple team members, and share screenshots, docs &amp; links.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer shrink-0"
        >
          <HiOutlinePlus className="w-4 h-4" />
          <span>Add Problem / Functionality</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Tracked', value: summary.total, cls: 'bg-white border-slate-200 text-slate-900' },
          { label: 'Bugs / Problems', value: summary.bugs, cls: 'bg-rose-50/70 border-rose-200 text-rose-800' },
          { label: 'New Functionalities', value: summary.features, cls: 'bg-indigo-50/70 border-indigo-200 text-indigo-800' },
          { label: 'Open / In Progress', value: summary.open + summary.inProgress, cls: 'bg-amber-50/70 border-amber-200 text-amber-800' },
          { label: 'Resolved', value: summary.resolved, cls: 'bg-emerald-50/70 border-emerald-200 text-emerald-800' },
        ].map((card) => (
          <div key={card.label} className={`p-4 rounded-xl border ${card.cls} shadow-2xs`}>
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">{card.label}</div>
            <div className="text-2xl font-extrabold mt-1">{card.value}</div>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bugs, features, descriptions..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All Projects</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All Types</option>
          {availableTypeOptions.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.value}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setAssignedToMe((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
            assignedToMe
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <HiOutlineFunnel className="w-3.5 h-3.5" />
          <span>Assigned to Me</span>
        </button>
      </div>

      {/* Items List */}
      {isLoading ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 flex justify-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
          <HiOutlineBugAnt className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No problems or feature requests found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &quot;Add Problem / Functionality&quot; to log a project bug or assign new feature work to team members.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const typeBadge = getTypeBadge(item.type);
            const priorityBadge = PRIORITY_OPTIONS.find((p) => p.value === item.priority)?.badge || 'bg-slate-100 text-slate-700';
            const statusBadge = STATUS_OPTIONS.find((s) => s.value === item.status)?.badge || 'bg-slate-100 text-slate-700';

            return (
              <div
                key={item._id}
                onClick={() => setDetailItem(item)}
                className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-2xs hover:shadow-md transition cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-bold border border-slate-200">
                        <HiOutlineFolder className="w-3.5 h-3.5 text-indigo-600" />
                        {item.project?.name || 'Project'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeBadge}`}>
                        {item.type}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityBadge}`}>
                        {item.priority}
                      </span>
                    </div>

                    <select
                      value={item.status}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        statusMutation.mutate({ id: item._id, status: e.target.value })
                      }
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer focus:outline-none ${statusBadge}`}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.value}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-1">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Quick Attachment Thumbnails */}
                  {item.attachments?.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {item.attachments.slice(0, 4).map((att) =>
                        att.fileType === 'image' ? (
                          <img
                            key={att._id}
                            src={resolveMediaUrl(att.fileUrl)}
                            alt={att.fileName}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                          />
                        ) : (
                          <span
                            key={att._id}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700 max-w-[140px] truncate"
                          >
                            <HiOutlineDocumentText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span className="truncate">{att.fileName}</span>
                          </span>
                        )
                      )}
                      {item.attachments.length > 4 && (
                        <span className="text-[11px] font-bold text-slate-500">
                          +{item.attachments.length - 4} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.assignedTo?.length > 0 ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="flex -space-x-1.5">
                          {item.assignedTo.slice(0, 3).map((u) => (
                            <div
                              key={u._id}
                              title={u.name}
                              className="w-6 h-6 rounded-full bg-indigo-100 border border-white text-indigo-700 font-bold text-[10px] flex items-center justify-center overflow-hidden"
                            >
                              {u.profilePicture ? (
                                <img
                                  src={resolveMediaUrl(u.profilePicture)}
                                  alt={u.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (u.name || '?').charAt(0).toUpperCase()
                              )}
                            </div>
                          ))}
                        </div>
                        <span className="font-semibold text-slate-700 truncate max-w-[160px]">
                          {item.assignedTo.map((u) => u.name).join(', ')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">Unassigned</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {item.links?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 font-semibold">
                        <HiOutlineLink className="w-3.5 h-3.5" />
                        {item.links.length}
                      </span>
                    )}
                    {item.attachments?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                        <HiOutlinePaperClip className="w-3.5 h-3.5" />
                        {item.attachments.length}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                      <HiOutlineChatBubbleLeftRight className="w-3.5 h-3.5" />
                      {item.comments?.length || 0}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(item);
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      title="Edit"
                    >
                      <HiOutlinePencilSquare className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================== CREATE / EDIT MODAL ===================== */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setIsFormOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  {form.type === 'Bug' ? (
                    <HiOutlineBugAnt className="w-5 h-5" />
                  ) : (
                    <HiOutlineSparkles className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    {editingItem ? 'Edit Problem / Functionality' : 'Report Project Problem or New Functionality'}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Select project, assign one or multiple team members, upload screenshots/docs, and share links.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 overflow-y-auto space-y-4">
              {/* Project & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Select Project *
                  </label>
                  <select
                    required
                    value={form.project}
                    onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">-- Choose Project --</option>
                    {projects.map((proj) => (
                      <option key={proj._id} value={proj._id}>
                        {proj.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Type *
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((p) => ({ ...p, type: val }));
                      if (val !== '__other__') setCustomTypeText('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  >
                    {availableTypeOptions.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                    <option value="__other__">Other (Enter Custom Type)</option>
                  </select>
                  {form.type === '__other__' && (
                    <input
                      type="text"
                      required
                      value={customTypeText}
                      onChange={(e) => setCustomTypeText(e.target.value)}
                      placeholder="Type custom category (e.g., UI Issue, Security, API)"
                      className="mt-2 w-full px-3 py-2 text-sm bg-white border border-indigo-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  )}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Title / Summary *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Fix checkout GST calculation bug OR Add multi-branch filter"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Detailed Description / Steps / Requirements
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the bug reproduction steps or expected functionality details..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Priority, Status, Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Multi-User Assignment */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineUsers className="w-4 h-4 text-indigo-600" />
                    <span>Assign Users ({form.assignedTo.length} selected)</span>
                  </label>
                  {form.assignedTo.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, assignedTo: [] }))}
                      className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear Selection
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search team members by name, role, email..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />

                <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                  {filteredUsers.map((u) => {
                    const selected = form.assignedTo.includes(u._id);
                    return (
                      <button
                        key={u._id}
                        type="button"
                        onClick={() => toggleUserSelection(u._id)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
                          selected
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-950'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{u.name}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {u.designation || u.role}
                          </div>
                        </div>
                        {selected && <HiOutlineCheck className="w-4 h-4 text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Photos & Documentation Uploads */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlinePhoto className="w-4 h-4 text-indigo-600" />
                    <span>Photos, Screenshots &amp; Documentation Files</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer">
                    <HiOutlinePaperClip className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Attach Files</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Existing attachments (when editing) */}
                {existingAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {existingAttachments
                      .filter((att) => !removeAttachmentIds.includes(att._id))
                      .map((att) => (
                        <div
                          key={att._id}
                          className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        >
                          {att.fileType === 'image' ? (
                            <img
                              src={resolveMediaUrl(att.fileUrl)}
                              alt={att.fileName}
                              className="w-7 h-7 rounded object-cover"
                            />
                          ) : (
                            <HiOutlineDocumentText className="w-4 h-4 text-indigo-600 shrink-0" />
                          )}
                          <span className="truncate max-w-[140px]">{att.fileName}</span>
                          <button
                            type="button"
                            onClick={() => setRemoveAttachmentIds((prev) => [...prev, att._id])}
                            className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Remove file"
                          >
                            <HiOutlineXMark className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}

                {/* Newly picked files */}
                {filePreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {filePreviews.map((item, idx) => (
                      <div
                        key={`${item.file.name}-${idx}`}
                        className="flex items-center gap-2 bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-200 text-xs text-indigo-900"
                      >
                        {item.isImage ? (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="w-7 h-7 rounded object-cover"
                          />
                        ) : (
                          <HiOutlineDocumentText className="w-4 h-4 text-indigo-600 shrink-0" />
                        )}
                        <span className="truncate max-w-[140px]">{item.file.name}</span>
                        <button
                          type="button"
                          onClick={() => setNewFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <HiOutlineXMark className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Shared Links */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <HiOutlineLink className="w-4 h-4 text-indigo-600" />
                    <span>Reference Links (Docs, Figma, GitHub, Staging URL)</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddLinkRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <HiOutlinePlus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {form.links.map((link, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={link.label}
                        onChange={(e) => handleLinkChange(idx, 'label', e.target.value)}
                        placeholder="Label (e.g., Figma / API Doc)"
                        className="sm:col-span-4 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                      <input
                        type="text"
                        value={link.url}
                        onChange={(e) => handleLinkChange(idx, 'url', e.target.value)}
                        placeholder="https://..."
                        className="sm:col-span-7 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveLinkRow(idx)}
                        className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-600 justify-self-end cursor-pointer"
                        title="Remove link"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingItem
                      ? 'Save Changes'
                      : 'Create & Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== DETAIL MODAL ===================== */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-800 text-[10px] font-bold">
                    {detailItem.project?.name || 'Project'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                    {detailItem.type}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                    {detailItem.priority} Priority
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">{detailItem.title}</h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(detailItem)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                  title="Edit"
                >
                  <HiOutlinePencilSquare className="w-5 h-5" />
                </button>
                {canDelete(detailItem) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Delete this project problem / feature?')) {
                        deleteMutation.mutate(detailItem._id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete"
                  >
                    <HiOutlineTrash className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <HiOutlineXMark className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Meta & Status */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div className="space-y-1">
                  <div className="text-slate-500">
                    Reported by <strong className="text-slate-900">{detailItem.reportedBy?.name || 'User'}</strong> on{' '}
                    {new Date(detailItem.createdAt).toLocaleDateString('en-IN')}
                  </div>
                  {detailItem.dueDate && (
                    <div className="flex items-center gap-1 text-slate-600 font-medium">
                      <HiOutlineCalendarDays className="w-4 h-4 text-indigo-600" />
                      <span>Target: {new Date(detailItem.dueDate).toLocaleDateString('en-IN')}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-600">Status:</span>
                  <select
                    value={detailItem.status}
                    onChange={(e) =>
                      statusMutation.mutate({ id: detailItem._id, status: e.target.value })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              {detailItem.description && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Description
                  </h4>
                  <p className="text-sm text-slate-700 whitespace-pre-line bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
                    {detailItem.description}
                  </p>
                </div>
              )}

              {/* Assigned Team Members */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Assigned Team Members ({detailItem.assignedTo?.length || 0})
                </h4>
                {detailItem.assignedTo?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {detailItem.assignedTo.map((u) => (
                      <div
                        key={u._id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-900"
                      >
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {(u.name || '?').charAt(0).toUpperCase()}
                        </span>
                        <span>{u.name}</span>
                        <span className="text-[10px] text-indigo-600">({u.designation || u.role})</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No team members assigned yet.</p>
                )}
              </div>

              {/* Photos & Documentation */}
              {detailItem.attachments?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Photos &amp; Documentation ({detailItem.attachments.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detailItem.attachments.map((att) =>
                      att.fileType === 'image' ? (
                        <a
                          key={att._id}
                          href={resolveMediaUrl(att.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 block"
                        >
                          <img
                            src={resolveMediaUrl(att.fileUrl)}
                            alt={att.fileName}
                            className="w-full h-44 object-cover group-hover:scale-[1.02] transition-transform"
                          />
                          <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-700 truncate flex items-center justify-between">
                            <span className="truncate">{att.fileName}</span>
                            <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          </div>
                        </a>
                      ) : (
                        <a
                          key={att._id}
                          href={resolveMediaUrl(att.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <HiOutlineDocumentText className="w-5 h-5 text-indigo-600 shrink-0" />
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {att.fileName}
                            </span>
                          </div>
                          <HiOutlineArrowTopRightOnSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                        </a>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Shared Links */}
              {detailItem.links?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Shared Links ({detailItem.links.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {detailItem.links.map((l, idx) => (
                      <a
                        key={l._id || idx}
                        href={formatUrlForHref(l.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-semibold text-indigo-700"
                      >
                        <HiOutlineLink className="w-3.5 h-3.5" />
                        <span>{l.label || l.url}</span>
                        <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Comments / Updates */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Discussion &amp; Updates ({detailItem.comments?.length || 0})
                </h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {detailItem.comments?.length > 0 ? (
                    detailItem.comments.map((c) => (
                      <div key={c._id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-slate-900">{c.user?.name || 'Member'}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(c.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-slate-700 whitespace-pre-line">{c.text}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No comments yet.</p>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!commentText.trim()) return;
                    commentMutation.mutate({ id: detailItem._id, text: commentText.trim() });
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add progress update or note..."
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim() || commentMutation.isPending}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-50"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectProblemsPage;
