import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HiOutlineSquares2X2, HiOutlineArrowRight } from 'react-icons/hi2';
import api from '../../api/axios';
import { resolveIcon } from '../../utils/iconRegistry';

const DynamicModulePage = () => {
  const { moduleKey } = useParams();

  const { data, isLoading } = useQuery({
    queryKey: ['platformModulesPublic'],
    queryFn: async () => {
      const res = await api.get('/modules/public');
      return res.data?.modules || [];
    },
  });

  const mod = (data || []).find((m) => m.key === moduleKey);
  const IconComp = resolveIcon(mod?.icon, HiOutlineSquares2X2);

  if (isLoading) {
    return (
      <div className="p-12 flex justify-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
            <IconComp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
              Custom Enterprise Module
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              {mod?.name || moduleKey}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {mod?.description || 'Configured dynamically by Platform Super Admin.'}
            </p>
          </div>
        </div>
      </div>

      {mod?.menus?.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mod.menus.map((mn) => (
            <div key={mn.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">{mn.name}</h2>
              <div className="space-y-1.5">
                {(mn.submenus || []).map((sub) => (
                  <Link
                    key={sub.id}
                    to={sub.path}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs font-semibold text-slate-700"
                  >
                    <span>{sub.name}</span>
                    <HiOutlineArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DynamicModulePage;
