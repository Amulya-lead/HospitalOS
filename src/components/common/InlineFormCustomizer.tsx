import React, { useState } from 'react';
import {
  Sliders,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { FormIdentifier, CustomFieldType, DynamicFormField } from '../../types';
import { SYSTEM_FORMS_REGISTRY } from '../../lib/dynamicForms';

interface InlineFormCustomizerProps {
  formId: FormIdentifier;
  isOpen: boolean;
  onClose: () => void;
  accentTitle?: string;
}

export const InlineFormCustomizer: React.FC<InlineFormCustomizerProps> = ({
  formId,
  isOpen,
  onClose,
  accentTitle
}) => {
  const {
    currentRole,
    dynamicFormFields,
    addCustomFormField,
    deleteCustomFormField,
    toggleDynamicFieldCompulsory,
    toggleDynamicFieldVisibility,
    getFieldsForForm
  } = useHospitalOS();

  const formMeta = SYSTEM_FORMS_REGISTRY.find(f => f.id === formId);
  const currentFields = getFieldsForForm ? getFieldsForForm(formId) : dynamicFormFields.filter(f => f.formId === formId);
  const customFields = currentFields.filter(f => !f.isSystemDefault);

  // New Field State
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<CustomFieldType>('text');
  const [newPlaceholder, setNewPlaceholder] = useState('');
  const [newOptionsStr, setNewOptionsStr] = useState('');
  const [newCompulsory, setNewCompulsory] = useState(false);
  const [isSuccessToast, setIsSuccessToast] = useState(false);

  // Strictly enforce: ONLY Admin role has form format edit access
  if (!isOpen || currentRole !== 'admin') return null;

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;

    const key = newLabel
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    const options = newType === 'select'
      ? newOptionsStr.split(',').map(s => s.trim()).filter(Boolean)
      : undefined;

    addCustomFormField({
      formId,
      fieldName: key || 'field_' + Date.now(),
      label: newLabel.trim(),
      fieldType: newType,
      placeholder: newPlaceholder.trim() || undefined,
      options: options && options.length > 0 ? options : (newType === 'select' ? ['Option 1', 'Option 2'] : undefined),
      isCompulsory: newCompulsory,
      isVisible: true
    });

    setNewLabel('');
    setNewType('text');
    setNewPlaceholder('');
    setNewOptionsStr('');
    setNewCompulsory(false);

    setIsSuccessToast(true);
    setTimeout(() => setIsSuccessToast(false), 2400);
  };

  return (
    <div className="mb-4 rounded-2xl bg-gradient-to-br from-[#F5F8F2] via-white to-[#EEF4E8] border-2 border-[#1D3B23]/25 shadow-lg p-4 text-xs animate-in slide-in-from-top-3 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]/80">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#1D3B23] text-white flex items-center justify-center shadow-xs">
            <Sliders className="w-4 h-4 text-[#34D399]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-extrabold font-display text-sm text-[#062319]">
                {accentTitle || formMeta?.title || 'Form Format Customizer'}
              </h4>
              <span className="text-[10px] font-mono font-bold bg-[#1D3B23]/10 text-[#1D3B23] px-2 py-0.5 rounded-full border border-[#1D3B23]/15">
                Live Form Editor
              </span>
            </div>
            <p className="text-[11px] text-[#062319]/70 font-medium">
              Add new fields or delete custom fields. Changes update this form immediately.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#062319]/70 hover:text-[#062319] hover:bg-[#CBD6BA]/40 transition"
          title="Close Format Editor"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Success Notification */}
      {isSuccessToast && (
        <div className="mt-3 p-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold flex items-center gap-2 text-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>New field added! It is now rendered in the form below.</span>
        </div>
      )}

      {/* Active Custom Fields Roster */}
      <div className="mt-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-black uppercase text-[#1D3B23] tracking-wider">
            Custom Fields in this Form ({customFields.length})
          </span>
          <span className="text-[10px] text-[#062319]/60">
            System default fields are protected; custom fields can be deleted.
          </span>
        </div>

        {customFields.length === 0 ? (
          <div className="p-3 rounded-xl bg-white/70 border border-dashed border-[#CBD6BA] text-center text-[#062319]/60">
            No institutional custom fields added yet. Add one below to customize this form format!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {customFields.map(cf => (
              <div
                key={cf.id}
                className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#CBD6BA] shadow-2xs hover:border-[#1D3B23]/40 transition"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#062319] truncate">{cf.label}</span>
                    {cf.isCompulsory && (
                      <span className="text-[9px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                        Req
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#062319]/60 font-mono">
                    Type: <strong className="text-[#059669]">{cf.fieldType}</strong> • Key: {cf.fieldName}
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleDynamicFieldCompulsory(cf.id)}
                    className="p-1 rounded text-[#062319]/60 hover:text-[#062319] text-[10px] font-bold"
                    title={cf.isCompulsory ? 'Make Optional' : 'Make Required'}
                  >
                    {cf.isCompulsory ? '★ Req' : '☆ Opt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomFormField(cf.id, cf.formId, cf.fieldName)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-800 transition"
                    title="Delete this custom field"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add New Field Inline Form */}
      <form onSubmit={handleAddField} className="mt-3.5 pt-3 border-t border-[#CBD6BA]/60 space-y-2.5">
        <span className="text-[11px] font-black uppercase text-[#1D3B23] tracking-wider block">
          + Add New Field to Format
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {/* Field Label */}
          <div className="sm:col-span-1">
            <label className="text-[10px] font-bold text-[#062319] block mb-0.5">Field Label *</label>
            <input
              type="text"
              required
              placeholder="e.g. Oxygen LPM Rate"
              value={newLabel}
              onChange={e => setNewLabel(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-semibold text-[#062319] focus:outline-none focus:border-[#1D3B23]"
            />
          </div>

          {/* Field Type */}
          <div>
            <label className="text-[10px] font-bold text-[#062319] block mb-0.5">Field Type *</label>
            <select
              value={newType}
              onChange={e => setNewType(e.target.value as CustomFieldType)}
              className="w-full h-8 px-2 rounded-lg bg-white border border-[#CBD6BA] text-xs font-bold text-[#062319] focus:outline-none focus:border-[#1D3B23] cursor-pointer"
            >
              <option value="text">Single Line Text</option>
              <option value="number">Numeric Value</option>
              <option value="date">Date Picker</option>
              <option value="select">Dropdown Selection</option>
              <option value="textarea">Multi-line Textarea</option>
              <option value="checkbox">Checkbox (Yes / No)</option>
            </select>
          </div>

          {/* Placeholder / Hint */}
          <div>
            <label className="text-[10px] font-bold text-[#062319] block mb-0.5">Placeholder</label>
            <input
              type="text"
              placeholder="e.g. Enter details..."
              value={newPlaceholder}
              onChange={e => setNewPlaceholder(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-[#CBD6BA] text-xs font-normal text-[#062319] focus:outline-none focus:border-[#1D3B23]"
            />
          </div>
        </div>

        {/* If Dropdown, Options Input */}
        {newType === 'select' && (
          <div>
            <label className="text-[10px] font-bold text-[#062319] block mb-0.5">
              Dropdown Options (Comma-separated) *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Stable, Guarded, Critical, Deteriorating"
              value={newOptionsStr}
              onChange={e => setNewOptionsStr(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-[#CBD6BA] text-xs text-[#062319] focus:outline-none focus:border-[#1D3B23]"
            />
          </div>
        )}

        {/* Action Row */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={newCompulsory}
              onChange={e => setNewCompulsory(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
            <span className="text-[11px] font-bold text-[#062319]">
              Mandatory / Compulsory Field
            </span>
          </label>

          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-extrabold text-xs shadow-sm transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#34D399]" />
            <span>Add Field to this Form</span>
          </button>
        </div>
      </form>
    </div>
  );
};
