import React from 'react';
import { Check, Info } from 'lucide-react';

export interface ProctorModalState {
  isOpen: boolean;
  type?: 'success' | 'warning' | 'info';
  title?: string;
  message: string;
  highlightCode?: string;
}

interface ProctorFeedbackModalProps {
  modal: ProctorModalState | null;
  onClose: () => void;
}

export const ProctorFeedbackModal: React.FC<ProctorFeedbackModalProps> = ({
  modal,
  onClose,
}) => {
  if (!modal || !modal.isOpen) return null;

  const variant = modal.type || 'success';
  const defaultTitle =
    variant === 'success' ? 'Success' : variant === 'warning' ? '' : 'Informasi';
  const resolvedTitle = modal.title !== undefined ? modal.title : defaultTitle;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4 print:hidden"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-100 max-w-md w-full px-8 py-8 text-center space-y-5">
        <div className="flex justify-center">
          {variant === 'success' ? (
            <div className="w-20 h-20 rounded-full border-4 border-emerald-100 bg-emerald-50/40 flex items-center justify-center">
              <Check className="w-10 h-10 text-[#198754] stroke-[2.75]" />
            </div>
          ) : variant === 'warning' ? (
            <div
              className="w-20 h-20 rounded-full border-4 border-[#fcd34d] bg-white flex items-center justify-center"
              aria-hidden="true"
            >
              <span className="text-4xl font-bold text-[#f5c542] leading-none select-none">
                !
              </span>
            </div>
          ) : (
            <div className="w-20 h-20 rounded-full border-4 border-blue-100 bg-blue-50/60 flex items-center justify-center">
              <Info className="w-10 h-10 text-[#0095ff] stroke-[2.25]" />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          {resolvedTitle && (
            <h3
              className={`text-lg font-bold ${
                variant === 'success'
                  ? 'text-[#198754]'
                  : variant === 'warning'
                  ? 'text-amber-700'
                  : 'text-slate-900'
              }`}
            >
              {resolvedTitle}
            </h3>
          )}
          <p className="text-sm text-slate-600 leading-relaxed">{modal.message}</p>
        </div>

        {modal.highlightCode && (
          <div className="bg-slate-900 text-yellow-300 font-mono text-2xl font-black tracking-widest py-2.5 px-4 rounded-lg select-all">
            {modal.highlightCode}
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-7 py-2.5 bg-[#0095ff] hover:bg-[#0080e0] text-white text-sm font-semibold rounded-md shadow-xs transition cursor-pointer"
          >
            Ok, got it!
          </button>
        </div>
      </div>
    </div>
  );
};
