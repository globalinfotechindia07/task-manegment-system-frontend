import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  HiOutlineXMark,
  HiOutlineNoSymbol,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineComputerDesktop,
} from 'react-icons/hi2';
import api from '../../api/axios';

const DeactivateStaffModal = ({ user, isOpen, onClose, onCompleted }) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [decisions, setDecisions] = useState({});

  const { data: details, isLoading } = useQuery({
    queryKey: ['staffDetails', user?._id],
    queryFn: async () => {
      const { data } = await api.get(`/users/${user._id}/details`);
      return data;
    },
    enabled: Boolean(isOpen && user?._id),
  });

  const openAssets = useMemo(
    () =>
      (details?.assets || []).filter((a) =>
        ['Assigned', 'Not Returned / Pending'].includes(a.status)
      ),
    [details]
  );

  // Initialize checklist state cleanly whenever modal opens or assets load
  useEffect(() => {
    if (!isOpen) {
      setReason('');
      setDecisions({});
      return;
    }
    if (openAssets.length > 0) {
      setDecisions((prev) => {
        const next = { ...prev };
        openAssets.forEach((a) => {
          if (!next[a._id]) {
            next[a._id] = {
              received: null, // null forces Admin to explicitly pick Received vs Not Received
              conditionOnReturn: 'Good',
              outcome: 'Not Returned / Pending',
              remarks: '',
            };
          }
        });
        return next;
      });
    }
  }, [isOpen, openAssets]);

  const deactivateMutation = useMutation({
    mutationFn: async (payload) => {
      const { data } = await api.post(`/users/${user._id}/deactivate`, payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.message || `${user.name} marked Inactive`);
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['staffDetails', user?._id] });
      onCompleted?.(data);
      onClose();
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to deactivate staff member');
    },
  });

  if (!isOpen || !user) return null;

  const updateDecision = (assetId, patch) => {
    setDecisions((prev) => ({
      ...prev,
      [assetId]: {
        ...(prev[assetId] || {
          received: null,
          conditionOnReturn: 'Good',
          outcome: 'Not Returned / Pending',
          remarks: '',
        }),
        ...patch,
      },
    }));
  };

  const handleMarkAllReceived = () => {
    const next = {};
    openAssets.forEach((a) => {
      next[a._id] = {
        received: true,
        conditionOnReturn: 'Good',
        outcome: 'Returned',
        remarks: decisions[a._id]?.remarks || 'Received in good condition',
      };
    });
    setDecisions(next);
  };

  const allConfirmed =
    openAssets.length === 0 ||
    openAssets.every((a) => typeof decisions[a._id]?.received === 'boolean');

  const unreturnedCount = openAssets.filter((a) => decisions[a._id]?.received === false).length;

  const handleConfirmDeactivate = (e) => {
    e.preventDefault();

    if (!allConfirmed) {
      toast.error('Please verify Received / Not Received for every assigned asset before deactivating.');
      return;
    }

    const assetDecisions = openAssets.map((a) => {
      const dec = decisions[a._id];
      return {
        assetId: a._id,
        received: Boolean(dec.received),
        outcome: dec.received ? 'Returned' : dec.outcome || 'Not Returned / Pending',
        conditionOnReturn: dec.received ? dec.conditionOnReturn || 'Good' : '',
        remarks: dec.remarks || '',
      };
    });

    deactivateMutation.mutate({
      reason: reason.trim(),
      assetDecisions,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative bg-white sm:rounded-2xl rounded-t-2xl border border-slate-200 shadow-2xl w-full sm:max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-amber-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <HiOutlineNoSymbol className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Deactivate Staff &amp; Verify Asset Handover
              </h3>
              <p className="text-xs text-slate-600">
                Staff: <strong className="text-slate-900">{user.name}</strong> ({user.designation || user.role})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition cursor-pointer"
          >
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirmDeactivate} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-[3px] border-amber-100 border-t-amber-600 rounded-full animate-spin" />
              <p className="text-xs text-slate-500 mt-2">Checking assigned company assets...</p>
            </div>
          ) : openAssets.length === 0 ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900">
              <HiOutlineCheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">No Pending Assets Found</p>
                <p className="text-[11px] text-emerald-800 mt-0.5">
                  {user.name} has no active company equipment or items pending return. You can safely mark them Inactive.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <HiOutlineComputerDesktop className="w-4 h-4 text-indigo-600" />
                    <span>Assigned Assets Verification ({openAssets.length})</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Confirm whether each company item below has been received back before deactivating.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleMarkAllReceived}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold transition cursor-pointer"
                >
                  Mark All Received
                </button>
              </div>

              <div className="space-y-2.5">
                {openAssets.map((asset) => {
                  const dec = decisions[asset._id] || {};
                  const isYes = dec.received === true;
                  const isNo = dec.received === false;

                  return (
                    <div
                      key={asset._id}
                      className={`p-3.5 rounded-xl border transition space-y-2.5 ${
                        isYes
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : isNo
                          ? 'bg-rose-50/50 border-rose-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-xs text-slate-900">{asset.assetName}</span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                              {asset.category}
                            </span>
                            {asset.assetTag && (
                              <span className="text-[10px] font-mono text-slate-500">
                                Tag: {asset.assetTag}
                              </span>
                            )}
                          </div>
                          {asset.notes && (
                            <p className="text-[11px] text-slate-500 mt-0.5">{asset.notes}</p>
                          )}
                        </div>

                        {/* Yes / No Segmented Selection */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateDecision(asset._id, { received: true, outcome: 'Returned' })}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              isYes
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                            }`}
                          >
                            Yes, Received
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateDecision(asset._id, {
                                received: false,
                                outcome: dec.outcome === 'Lost' ? 'Lost' : 'Not Returned / Pending',
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              isNo
                                ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50'
                            }`}
                          >
                            Not Received
                          </button>
                        </div>
                      </div>

                      {/* Additional Condition / Remarks inputs */}
                      {(isYes || isNo) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {isYes ? (
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                Return Condition
                              </label>
                              <select
                                value={dec.conditionOnReturn || 'Good'}
                                onChange={(e) =>
                                  updateDecision(asset._id, { conditionOnReturn: e.target.value })
                                }
                                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                              >
                                <option value="Good">Good Condition</option>
                                <option value="Fair">Fair / Minor Wear</option>
                                <option value="Damaged">Damaged</option>
                              </select>
                            </div>
                          ) : (
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-rose-700 mb-1">
                                Pending Status
                              </label>
                              <select
                                value={dec.outcome || 'Not Returned / Pending'}
                                onChange={(e) => updateDecision(asset._id, { outcome: e.target.value })}
                                className="w-full bg-white border border-rose-300 rounded-lg px-2.5 py-1.5 text-xs text-rose-800 font-semibold"
                              >
                                <option value="Not Returned / Pending">Not Returned / Pending</option>
                                <option value="Lost">Lost / Missing</option>
                              </select>
                            </div>
                          )}

                          <div>
                            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                              Handover Remarks
                            </label>
                            <input
                              type="text"
                              value={dec.remarks || ''}
                              onChange={(e) => updateDecision(asset._id, { remarks: e.target.value })}
                              placeholder={
                                isYes
                                  ? 'e.g. Verified charger & screen OK'
                                  : 'e.g. Employee will courier next week'
                              }
                              className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {allConfirmed && unreturnedCount > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-xs text-rose-800">
                  <HiOutlineExclamationTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <p>
                    <strong>{unreturnedCount} item(s)</strong> marked as not received. The staff profile will be marked{' '}
                    <strong>Inactive</strong> with a <strong>Pending Recovery</strong> flag for follow-up.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Deactivation Reason */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Deactivation Reason / Exit Notes
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Resignation accepted, contract ended, role inactive..."
              className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || deactivateMutation.isPending || !allConfirmed}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {deactivateMutation.isPending ? (
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <HiOutlineNoSymbol className="w-4 h-4" />
              )}
              <span>
                {deactivateMutation.isPending
                  ? 'Deactivating...'
                  : unreturnedCount > 0
                  ? 'Confirm Inactive (Pending Recovery)'
                  : 'Confirm Deactivation'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DeactivateStaffModal;
