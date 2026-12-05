import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  WhatsAppApiConfig,
  loadWhatsAppApiConfig,
  saveWhatsAppApiConfig
} from '../../lib/pdfGenerator';
import { useHospitalOS } from '../../context/HospitalOSContext';

export const WhatsAppApiSetupModal: React.FC = () => {
  const { currentTenant } = useHospitalOS();
  const tenantId = currentTenant?.id || 'default';

  const [open, setOpen] = useState(false);
  const [cfg, setCfg] = useState<WhatsAppApiConfig>({ provider: 'none' });
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const onOpen = () => {
      setCfg(loadWhatsAppApiConfig(tenantId));
      setSavedNotice(false);
      setOpen(true);
    };
    window.addEventListener('hospitalos:open-whatsapp-api-setup', onOpen);
    return () => window.removeEventListener('hospitalos:open-whatsapp-api-setup', onOpen);
  }, [tenantId]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveWhatsAppApiConfig(tenantId, cfg);
    setSavedNotice(true);
    setTimeout(() => setOpen(false), 900);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}
      onClick={e => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-[#CBD6BA] animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 bg-[#1D3B23] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
            </div>
            <div>
              <h3 className="font-black text-sm">1-Click Direct WhatsApp PDF Sender</h3>
              <p className="text-[10px] text-emerald-200">
                Send real PDF attachments straight to patient WhatsApp (no links)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#111D12] mb-1.5">Delivery Provider</label>
            <select
              value={cfg.provider}
              onChange={e =>
                setCfg(prev => ({ ...prev, provider: e.target.value as WhatsAppApiConfig['provider'] }))
              }
              className="w-full px-3 py-2 rounded-xl bg-[#FAFBF6] border border-[#CBD6BA] font-bold text-[#111D12] focus:outline-none focus:border-[#1D3B23]"
            >
              <option value="none">Desktop Clipboard / Browser Download (Free, No API)</option>
              <option value="meta_cloud">Meta WhatsApp Cloud API (Official 1-Click PDF)</option>
              <option value="ultramsg">UltraMsg WhatsApp Gateway (1-Click PDF)</option>
            </select>
          </div>

          {cfg.provider === 'meta_cloud' && (
            <div className="space-y-3 p-3.5 rounded-2xl bg-[#F4F7EE] border border-[#DCE4D6]">
              <div>
                <label className="block font-bold text-[#111D12] mb-1">Phone Number ID *</label>
                <input
                  type="text"
                  required
                  value={cfg.phoneNumberId || ''}
                  onChange={e => setCfg(prev => ({ ...prev, phoneNumberId: e.target.value.trim() }))}
                  placeholder="e.g. 109876543210123"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">Permanent Access Token *</label>
                <input
                  type="password"
                  required
                  value={cfg.accessToken || ''}
                  onChange={e => setCfg(prev => ({ ...prev, accessToken: e.target.value.trim() }))}
                  placeholder="EAAG..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono text-xs"
                />
              </div>
            </div>
          )}

          {cfg.provider === 'ultramsg' && (
            <div className="space-y-3 p-3.5 rounded-2xl bg-[#F4F7EE] border border-[#DCE4D6]">
              <div>
                <label className="block font-bold text-[#111D12] mb-1">Instance ID *</label>
                <input
                  type="text"
                  required
                  value={cfg.instanceId || ''}
                  onChange={e => setCfg(prev => ({ ...prev, instanceId: e.target.value.trim() }))}
                  placeholder="e.g. instance12345"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-[#111D12] mb-1">UltraMsg Token *</label>
                <input
                  type="password"
                  required
                  value={cfg.ultraToken || ''}
                  onChange={e => setCfg(prev => ({ ...prev, ultraToken: e.target.value.trim() }))}
                  placeholder="Token..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CBD6BA] font-mono text-xs"
                />
              </div>
            </div>
          )}

          {cfg.provider === 'none' && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-[#1D3B23] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <p>
                In the desktop <strong>.exe</strong>, the PDF is saved and copied directly to your Windows Clipboard so pressing <strong>Ctrl + V</strong> in WhatsApp attaches the PDF immediately. Choose Meta Cloud API or UltraMsg above for automatic zero-click sending.
              </p>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Settings saved for {currentTenant?.name || 'HospitalOS'}!</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8DC]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#DCE4D6] text-[#2D4530] font-bold hover:bg-[#FAFBF6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#1D3B23] hover:bg-[#2D5436] text-white font-black cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
