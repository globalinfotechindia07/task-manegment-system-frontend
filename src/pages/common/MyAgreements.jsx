import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HiOutlineDocumentCheck,
  HiOutlinePencilSquare,
  HiOutlineExclamationTriangle,
  HiOutlineLockClosed,
  HiOutlineClock,
  HiOutlineEye,
  HiOutlinePrinter,
  HiOutlineArrowPath,
  HiOutlineShieldCheck,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import AgreementViewerSignModal from '../../components/e-agreements/AgreementViewerSignModal';

const MyAgreements = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [selectedAgreement, setSelectedAgreement] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const {
    data: agreements = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['myAgreements'],
    queryFn: async () => {
      const { data } = await api.get('/agreements/my');
      return data?.data || [];
    },
  });

  const stats = useMemo(
    () => ({
      total: agreements.length,
      pending: agreements.filter((a) => a.status === 'Pending Employee Sign').length,
      objections: agreements.filter((a) => a.status === 'Objection Raised').length,
      signed: agreements.filter((a) => a.status === 'Signed').length,
    }),
    [agreements]
  );

  const handleOpenAgreement = (agr) => {
    setSelectedAgreement(agr);
    setIsModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
            <HiOutlineDocumentCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              My Agreements &amp; One-Time Signing
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Review agreements sent by Admin. You can sign once or send an objection if any correction is needed.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          <HiOutlineArrowPath className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-500">Total Received</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-indigo-200">
          <span className="text-[11px] font-bold uppercase text-indigo-600">Action Required</span>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1">{stats.pending}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200">
          <span className="text-[11px] font-bold uppercase text-amber-600">Objection Sent</span>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{stats.objections}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-emerald-200">
          <span className="text-[11px] font-bold uppercase text-emerald-600">Signed (Locked)</span>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.signed}</div>
        </div>
      </div>

      {/* Strict Notice */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs text-slate-600">
        <HiOutlineShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
        <span>
          Agreements are <strong>read-only</strong>. Once you complete your signature, it is permanently locked and cannot be signed a second time.
        </span>
      </div>

      {/* Agreement Cards */}
      {isLoading ? (
        <div className="py-14 text-center text-slate-400 text-sm">Loading your agreements...</div>
      ) : agreements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <HiOutlineDocumentCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Agreements Received Yet</h3>
          <p className="text-xs text-slate-500">
            When Admin signs and sends an agreement to you, it will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agreements.map((agr) => {
            const isSigned = agr.status === 'Signed' || agr.employeeSignature?.isLocked;
            const latestObj = (agr.objections || [])[agr.objections.length - 1];

            return (
              <div
                key={agr._id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-4 hover:border-indigo-300 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-indigo-600">
                        {agr.agreementCode}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                        {agr.title}
                      </h3>
                    </div>

                    {isSigned ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                        <HiOutlineLockClosed className="w-3.5 h-3.5" />
                        Signed (Locked)
                      </span>
                    ) : agr.status === 'Objection Raised' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shrink-0">
                        <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
                        Objection Sent
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 shrink-0">
                        <HiOutlineClock className="w-3.5 h-3.5" />
                        Pending Sign
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      Sent By Admin:{' '}
                      <strong className="text-slate-900">
                        {agr.adminSignature?.signerName || agr.createdByName || 'Admin'}
                      </strong>{' '}
                      {agr.adminSignature?.signedAt && (
                        <span className="text-emerald-700 font-semibold">
                          (✓ Admin Signed)
                        </span>
                      )}
                    </div>
                    <div>
                      Sent Date:{' '}
                      <strong>
                        {agr.sentAt
                          ? new Date(agr.sentAt).toLocaleDateString('en-IN')
                          : new Date(agr.createdAt).toLocaleDateString('en-IN')}
                      </strong>
                    </div>
                  </div>

                  {latestObj && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                      <div className="font-bold text-amber-900">
                        Your Objection ({latestObj.status}):
                      </div>
                      <p className="text-slate-700">{latestObj.message}</p>
                      {latestObj.adminReply && (
                        <div className="text-indigo-700 font-semibold pt-1 border-t border-amber-200">
                          Admin Reply: {latestObj.adminReply}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => window.open(`/api/agreements/${agr._id}/view?print=true`, '_blank')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <HiOutlinePrinter className="w-4 h-4" />
                    Print / PDF
                  </button>

                  {isSigned ? (
                    <button
                      type="button"
                      onClick={() => handleOpenAgreement(agr)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <HiOutlineEye className="w-4 h-4" />
                      View Signed Agreement
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenAgreement(agr)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      <HiOutlinePencilSquare className="w-4 h-4" />
                      Review, Sign Once / Objection
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AgreementViewerSignModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedAgreement(null);
        }}
        agreement={selectedAgreement}
        currentUser={user}
        onUpdated={() => queryClient.invalidateQueries({ queryKey: ['myAgreements'] })}
      />
    </div>
  );
};

export default MyAgreements;

