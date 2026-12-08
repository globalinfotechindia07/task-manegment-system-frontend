import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineArrowUpTray,
  HiOutlineBuildingOffice2,
  HiOutlineCheck,
  HiOutlinePhoto,
  HiOutlineTrash,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { resolveMediaUrl } from '../../utils/mediaUrl';

const CompanyLogoUploader = () => {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const currentLogo = user?.company?.logo || '';

  const uploadMutation = useMutation({
    mutationFn: async (fileToUpload) => {
      const formData = new FormData();
      formData.append('companyLogo', fileToUpload);
      const { data } = await api.post('/companies/logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: (data) => {
      const updatedLogo = data.logo || '';
      if (user?.company) {
        updateUser({
          company: {
            ...user.company,
            logo: updatedLogo,
          },
        });
      }
      setSelectedFile(null);
      setPreviewUrl('');
      queryClient.invalidateQueries({ queryKey: ['companyLetterhead'] });
      queryClient.invalidateQueries({ queryKey: ['companyBillingTransactions'] });
      toast.success(data.message || 'Company logo updated successfully!');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to upload company logo');
    },
  });

  const removeMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.delete('/companies/logo');
      return data;
    },
    onSuccess: (data) => {
      if (user?.company) {
        updateUser({
          company: {
            ...user.company,
            logo: '',
          },
        });
      }
      setSelectedFile(null);
      setPreviewUrl('');
      queryClient.invalidateQueries({ queryKey: ['companyLetterhead'] });
      queryClient.invalidateQueries({ queryKey: ['companyBillingTransactions'] });
      toast.success(data.message || 'Company logo removed.');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to remove company logo');
    },
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const displaySrc = previewUrl || (currentLogo ? resolveMediaUrl(currentLogo) : '');

  return (
    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs p-1.5">
          {displaySrc ? (
            <img
              src={displaySrc}
              alt={user?.company?.name || 'Company Logo'}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <HiOutlineBuildingOffice2 className="w-6 h-6" />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5 truncate">
              <HiOutlinePhoto className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>Company Logo Branding</span>
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
              {user?.company?.companyCode || 'CORP'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {selectedFile
              ? `Ready to upload: ${selectedFile.name}`
              : currentLogo
              ? `Displayed across ${user?.company?.name || 'your workspace'} sidebar and invoices.`
              : 'Upload a custom company logo (PNG, JPG, WebP, or GIF, max 5MB) to brand your sidebar and invoices.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer">
          <HiOutlineArrowUpTray className="w-4 h-4 text-indigo-600" />
          <span>{currentLogo || selectedFile ? 'Choose New Logo' : 'Upload Company Logo'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {selectedFile && (
          <button
            type="button"
            onClick={() => uploadMutation.mutate(selectedFile)}
            disabled={uploadMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <HiOutlineCheck className="w-4 h-4" />
            <span>{uploadMutation.isPending ? 'Uploading...' : 'Save Company Logo'}</span>
          </button>
        )}

        {currentLogo && !selectedFile && (
          <button
            type="button"
            onClick={() => removeMutation.mutate()}
            disabled={removeMutation.isPending}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer disabled:opacity-50"
          >
            <HiOutlineTrash className="w-3.5 h-3.5" />
            <span>Remove</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default CompanyLogoUploader;
