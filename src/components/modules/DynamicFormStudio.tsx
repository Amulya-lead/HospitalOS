import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Sliders,
  Plus,
  Trash2,
  CheckCircle2,
  Eye,
  EyeOff,
  Asterisk,
  Sparkles,
  RotateCcw,
  Search,
  Users,
  Pill,
  Stethoscope,
  BedDouble,
  FlaskConical,
  ShieldAlert,
  HelpCircle,
  X,
  Check,
  ChevronRight,
  ShieldCheck,
  FileSpreadsheet,
  AlertCircle,
  Clock,
  Receipt,
  Syringe,
  AlertTriangle
} from 'lucide-react';
import { useHospitalOS } from '../../context/HospitalOSContext';
import { FormIdentifier, DynamicFormField, CustomFieldType } from '../../types';
import { SYSTEM_FORMS_REGISTRY, FormMetadata } from '../../lib/dynamicForms';

const FORM_ICON_MAP: Record<string, React.ElementType> = {
  Users,
  Pill,
  Stethoscope,
  BedDouble,
  FlaskConical,
  ShieldAlert,
  Clock,
  Receipt,
  ShieldCheck,
  Syringe,
  AlertTriangle,
  RotateCcw
};

export const DynamicFormStudio: React.FC = () => {
  const {
    dynamicFormFields,
    addCustomFormField,
    deleteCustomFormField,
    toggleDynamicFieldCompulsory,
    toggleDynamicFieldVisibility,
    resetFormFieldsToDefault
  } = useHospitalOS();

  // Active Selected Form
  const [activeFormId, setActiveFormId] = useState<FormIdentifier>('patient_registration');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Add Custom Field Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomFieldType>('text');
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [newFieldPlaceholder, setNewFieldPlaceholder] = useState('');
  const [newFieldCompulsory, setNewFieldCompulsory] = useState(false);
  const [newFieldHelpText, setNewFieldHelpText] = useState('');

  // Live Preview Form State
  const [previewValues, setPreviewValues] = useState<Record<string, any>>({});
  const [previewSubmitted, setPreviewSubmitted] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const activeFormMeta: FormMetadata = useMemo(() => {
    return SYSTEM_FORMS_REGISTRY.find(f => f.id === activeFormId) || SYSTEM_FORMS_REGISTRY[0];
  }, [activeFormId]);

  // Fields for active form
  const formFields = useMemo(() => {
    return dynamicFormFields.filter(f => f.formId === activeFormId);
  }, [dynamicFormFields, activeFormId]);

  // Filtered fields by search
  const filteredFields = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return formFields;
    return formFields.filter(
      f =>
        f.label.toLowerCase().includes(q) ||
        f.fieldName.toLowerCase().includes(q) ||
        (f.helpText && f.helpText.toLowerCase().includes(q))
    );
  }, [formFields, searchQuery]);

  // Auto-slugify label to fieldName
  const handleLabelChange = (val: string) => {
    setNewFieldLabel(val);
    const slug = val
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 32);
    setNewFieldKey(slug);
  };

  // Add field submission
  const handleCreateFieldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) {
      showToast('Please provide a field label.');
      return;
    }

    const finalKey = newFieldKey.trim() || newFieldLabel.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    const existing = formFields.find(f => f.fieldName.toLowerCase() === finalKey.toLowerCase());
    if (existing) {
      showToast(`A field with identifier "${finalKey}" already exists in this form.`);
      return;
    }

    let parsedOptions: string[] | undefined = undefined;
    if (newFieldType === 'select') {
      parsedOptions = newFieldOptions
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      if (parsedOptions.length === 0) {
        parsedOptions = ['Option 1', 'Option 2', 'Option 3'];
      }
    }

    addCustomFormField({
      formId: activeFormId,
      fieldName: finalKey,
      label: newFieldLabel.trim(),
      fieldType: newFieldType,
      options: parsedOptions,
      placeholder: newFieldPlaceholder.trim() || undefined,
      isCompulsory: newFieldCompulsory,
      isVisible: true,
      isSystemDefault: false,
      helpText: newFieldHelpText.trim() || undefined
    });

    setIsAddModalOpen(false);
    setNewFieldLabel('');
    setNewFieldKey('');
    setNewFieldType('text');
    setNewFieldOptions('');
    setNewFieldPlaceholder('');
    setNewFieldCompulsory(false);
    setNewFieldHelpText('');
    showToast(`Added custom field "${newFieldLabel}" to ${activeFormMeta.title}!`);
  };

  const handleDeleteField = (field: DynamicFormField) => {
    if (field.isSystemDefault) {
      showToast('System core fields cannot be permanently deleted. You can hide it using the visibility toggle.');
      return;
    }
    deleteCustomFormField(field.id, field.formId, field.fieldName);
    showToast(`Deleted custom field "${field.label}".`);
  };

  const handleResetForm = () => {
    if (window.confirm(`Reset "${activeFormMeta.title}" to standard defaults? All custom fields will be removed.`)) {
      resetFormFieldsToDefault(activeFormId);
      showToast(`Reset ${activeFormMeta.title} to standard healthcare defaults.`);
    }
  };

  return (
    <div className="space-y-6 select-none">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#062319] text-white border border-[#34D399]/40 shadow-2xl animate-in slide-in-from-top-4">
          <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#062319] via-[#0D3829] to-[#1D3B23] p-6 sm:p-8 text-white relative overflow-hidden shadow-xl shadow-[#062319]/20 border border-[#34D399]/20">
        <div className="absolute -top-12 -right-12 w-64 h-64 rounded-full bg-[#10B981]/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-xs font-mono font-bold tracking-wider uppercase border border-white/10">
              <Sliders className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Hospital Form Templates &amp; Fields</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Dynamic Forms & Custom Fields Studio
            </h1>
            <p className="text-sm text-[#CBD6BA] max-w-2xl leading-relaxed">
              Add, remove, reconfigure, and mandate fields across Patient Registration, Doctor Digital Prescriptions, OPD Consultations, Ward Triage, and Lab Orders. All changes instantly propagate to clinician workflows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#34D399] text-[#062319] font-bold text-xs shadow-lg shadow-[#34D399]/25 hover:bg-[#6EE7B7] hover:scale-105 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Custom Field</span>
            </button>

            <button
              onClick={handleResetForm}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 text-white font-semibold text-xs hover:bg-white/20 border border-white/15 transition-all"
              title="Reset current form to default healthcare fields"
            >
              <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          FORM SELECTOR GRID (12 CLINICAL, NURSING & FINANCIAL FORMS)
          ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {SYSTEM_FORMS_REGISTRY.map((form) => {
          const Icon = FORM_ICON_MAP[form.iconName] || FileSpreadsheet;
          const isActive = activeFormId === form.id;
          const count = dynamicFormFields.filter(f => f.formId === form.id).length;

          return (
            <button
              key={form.id}
              onClick={() => {
                setActiveFormId(form.id);
                setPreviewValues({});
                setPreviewSubmitted(false);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                isActive
                  ? 'bg-white border-[#062319] shadow-md ring-2 ring-[#062319]/10 -translate-y-0.5'
                  : 'bg-white/70 border-[#CBD6BA]/70 hover:bg-white hover:border-[#1D3B23]/40 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                    isActive ? 'bg-[#062319] text-[#34D399]' : 'bg-[#1D3B23]/10 text-[#1D3B23]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {count} Fields
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#059669] uppercase tracking-wider block mb-0.5">
                  {form.category}
                </span>
                <div className="text-xs font-bold text-[#062319] leading-tight line-clamp-2">
                  {form.title.replace(' Form', '')}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MAIN STUDIO WORKSPACE: 2 COLUMNS (FIELDS MANAGER & LIVE PREVIEW)
          ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Form Fields Configuration Manager (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#CBD6BA]/80 p-6 shadow-sm space-y-5">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#CBD6BA]/50">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#062319] tracking-tight">
                  {activeFormMeta.title}
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-100/60 text-emerald-900 font-bold">
                  {filteredFields.length} configured
                </span>
              </div>
              <p className="text-xs text-[#062319]/60 mt-0.5">{activeFormMeta.description}</p>
            </div>

            {/* Quick Search */}
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#062319]/40" />
              <input
                type="text"
                placeholder="Search fields..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] placeholder-[#062319]/40 focus:outline-none focus:border-[#062319]"
              />
            </div>
          </div>

          {/* Active Fields List */}
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {filteredFields.length === 0 ? (
              <div className="text-center py-12 text-[#062319]/50 text-xs">
                No fields match your search query.
              </div>
            ) : (
              filteredFields.map((field) => {
                return (
                  <div
                    key={field.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      !field.isVisible
                        ? 'bg-stone-50 border-stone-200 opacity-60'
                        : 'bg-white border-[#CBD6BA]/70 hover:border-[#062319]/40 shadow-sm'
                    }`}
                  >
                    {/* Field Info */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-1">
                        {field.isCompulsory ? (
                          <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 flex items-center justify-center text-xs font-black" title="Mandatory Field">
                            *
                          </span>
                        ) : (
                          <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center text-[10px] font-bold" title="Optional Field">
                            opt
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#062319] truncate">{field.label}</span>
                          <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-stone-100 text-stone-600 border border-stone-200">
                            {field.fieldType}
                          </span>
                          {!field.isSystemDefault && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900">
                              Custom
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-[#062319]/55 mt-0.5">
                          <span className="font-mono text-[10px]">key: {field.fieldName}</span>
                          {field.helpText && <span>• {field.helpText}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Controls (Compulsory, Visibility, Delete) */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {/* Compulsory Toggle */}
                      <button
                        onClick={() => {
                          toggleDynamicFieldCompulsory(field.id);
                          showToast(`Toggled required status for "${field.label}"`);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all border ${
                          field.isCompulsory
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                        title="Toggle required vs optional"
                      >
                        {field.isCompulsory ? 'Mandatory *' : 'Optional'}
                      </button>

                      {/* Visibility Toggle */}
                      <button
                        onClick={() => {
                          toggleDynamicFieldVisibility(field.id);
                          showToast(`Toggled visibility for "${field.label}"`);
                        }}
                        className={`p-1.5 rounded-xl border transition-all ${
                          field.isVisible
                            ? 'bg-white text-[#1D3B23] border-[#CBD6BA] hover:bg-[#F3F6F1]'
                            : 'bg-stone-200 text-stone-600 border-stone-300'
                        }`}
                        title={field.isVisible ? 'Hide field from clinicians' : 'Show field'}
                      >
                        {field.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>

                      {/* Delete Custom Field */}
                      {!field.isSystemDefault ? (
                        <button
                          onClick={() => handleDeleteField(field)}
                          className="p-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 transition-all"
                          title="Delete this custom field"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-stone-400 px-1" title="Core field cannot be deleted">
                          core
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Live Interactive Form Preview (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#CBD6BA]/80 p-6 shadow-sm space-y-5 sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-[#CBD6BA]/50">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#059669]" />
              <h3 className="text-sm font-black text-[#062319] tracking-tight">
                Live Working Preview: {activeFormMeta.title}
              </h3>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
              Target: {activeFormMeta.targetRole.split('/')[0]}
            </span>
          </div>

          <p className="text-xs text-[#062319]/60">
            This is an interactive simulation of how receptionists and doctors will experience your custom fields:
          </p>

          {/* Simulated Form Body */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPreviewSubmitted(true);
              showToast('Preview form submitted successfully! All validations passed.');
            }}
            className="space-y-3.5 max-h-[480px] overflow-y-auto pr-1"
          >
            {formFields
              .filter(f => f.isVisible)
              .map((field) => {
                const val = previewValues[field.fieldName] ?? (field.fieldType === 'checkbox' ? false : '');

                return (
                  <div key={field.id} className="space-y-1">
                    <label className="text-xs font-bold text-[#062319] flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        {field.label}
                        {field.isCompulsory && <span className="text-rose-600 font-bold">*</span>}
                      </span>
                      {!field.isSystemDefault && (
                        <span className="text-[9px] font-mono font-bold text-[#059669] bg-emerald-50 px-1.5 rounded">
                          custom
                        </span>
                      )}
                    </label>

                    {/* Field input rendering by type */}
                    {field.fieldType === 'text' && (
                      <input
                        type="text"
                        required={field.isCompulsory}
                        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                        value={val}
                        onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] focus:outline-none focus:border-[#062319]"
                      />
                    )}

                    {field.fieldType === 'number' && (
                      <input
                        type="number"
                        required={field.isCompulsory}
                        placeholder={field.placeholder || '0'}
                        value={val}
                        onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] focus:outline-none focus:border-[#062319]"
                      />
                    )}

                    {field.fieldType === 'date' && (
                      <input
                        type="date"
                        required={field.isCompulsory}
                        value={val}
                        onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] focus:outline-none focus:border-[#062319]"
                      />
                    )}

                    {field.fieldType === 'textarea' && (
                      <textarea
                        required={field.isCompulsory}
                        rows={2}
                        placeholder={field.placeholder || `Write ${field.label.toLowerCase()}...`}
                        value={val}
                        onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] focus:outline-none focus:border-[#062319]"
                      />
                    )}

                    {field.fieldType === 'select' && (
                      <select
                        required={field.isCompulsory}
                        value={val}
                        onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD6BA] text-xs bg-white text-[#062319] focus:outline-none focus:border-[#062319]"
                      >
                        <option value="">Select option...</option>
                        {(field.options || ['Option 1', 'Option 2']).map((opt, i) => (
                          <option key={i} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.fieldType === 'checkbox' && (
                      <label className="flex items-center gap-2 cursor-pointer py-1">
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={e => setPreviewValues({ ...previewValues, [field.fieldName]: e.target.checked })}
                          className="w-4 h-4 rounded text-[#1D3B23] focus:ring-0"
                        />
                        <span className="text-xs text-[#062319]">{field.placeholder || 'Check to confirm'}</span>
                      </label>
                    )}

                    {field.helpText && (
                      <p className="text-[10px] text-[#062319]/50 italic">{field.helpText}</p>
                    )}
                  </div>
                );
              })}

            <button
              type="submit"
              className="w-full mt-4 py-2.5 rounded-xl bg-[#062319] text-white font-bold text-xs hover:bg-[#1D3B23] transition-all shadow-sm"
            >
              Test Form Submission (Preview Only)
            </button>
          </form>

          {previewSubmitted && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 animate-in fade-in">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Validation verified! This form is active for all hospital staff.</span>
            </div>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          ADD NEW CUSTOM FIELD MODAL (CENTERED & PROPORTIONED)
          ───────────────────────────────────────────────────────────── */}
      {isAddModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
        >
          <div
            className="bg-white rounded-3xl border-2 border-[#CBD6BA] shadow-2xl max-w-xl w-full my-auto overflow-hidden animate-in zoom-in-95 flex flex-col"
            style={{ maxHeight: 'min(92vh, 680px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#FAFBF6] via-white to-[#FAFBF6] border-b border-[#CBD6BA] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#1D3B23] text-[#CBD6BA] flex items-center justify-center shadow-md">
                  <Plus className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#111D12] tracking-tight">Add Custom Field</h3>
                  <p className="text-xs text-[#2D4530] font-medium flex items-center gap-1.5 mt-0.5">
                    <span>Target Form:</span>
                    <span className="font-bold text-[#1D3B23] bg-[#E5E8CE] px-2 py-0.5 rounded-md border border-[#CBD6BA]">
                      {activeFormMeta.title}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#111D12] flex items-center justify-center transition cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFieldSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {/* Field Label */}
                <div>
                  <label className="text-xs font-black text-[#111D12] block mb-1.5">
                    Field Label <span className="text-rose-600 font-black">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aadhaar Card Number, Special Precautions, Guardian Phone..."
                    value={newFieldLabel}
                    onChange={e => handleLabelChange(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition"
                  />
                </div>

                {/* Identifier Key & Input Type Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-black text-[#111D12] block mb-1.5">
                      System Identifier Key <span className="text-[10px] text-[#2D4530] font-normal">(Auto-generated)</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. aadhaar_number"
                      value={newFieldKey}
                      onChange={e => setNewFieldKey(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-mono font-bold bg-[#FAFBF6] text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-black text-[#111D12] block mb-1.5">
                      Input Type <span className="text-rose-600 font-black">*</span>
                    </label>
                    <select
                      value={newFieldType}
                      onChange={e => setNewFieldType(e.target.value as CustomFieldType)}
                      className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition cursor-pointer"
                    >
                      <option value="text">Short Text (Single Line)</option>
                      <option value="number">Number (Numeric)</option>
                      <option value="date">Date Picker</option>
                      <option value="select">Dropdown Choices</option>
                      <option value="textarea">Long Text / Textarea</option>
                      <option value="checkbox">Yes/No Checkbox</option>
                    </select>
                  </div>
                </div>

                {/* Dropdown Choices (if select) */}
                {newFieldType === 'select' && (
                  <div>
                    <label className="text-xs font-black text-[#111D12] block mb-1.5">
                      Dropdown Choices <span className="text-[10px] text-[#2D4530] font-normal">(Comma Separated)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Option A, Option B, Option C"
                      value={newFieldOptions}
                      onChange={e => setNewFieldOptions(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition"
                    />
                  </div>
                )}

                {/* Placeholder / Prompt Text */}
                <div>
                  <label className="text-xs font-black text-[#111D12] block mb-1.5">
                    Placeholder / Prompt Hint
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Enter 12-digit national ID..."
                    value={newFieldPlaceholder}
                    onChange={e => setNewFieldPlaceholder(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition"
                  />
                </div>

                {/* Helper Description */}
                <div>
                  <label className="text-xs font-black text-[#111D12] block mb-1.5">
                    Helper Description / Field Subtitle
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mandatory for insurance / PMJAY verification"
                    value={newFieldHelpText}
                    onChange={e => setNewFieldHelpText(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-bold bg-white text-[#111D12] placeholder:text-gray-400 focus:outline-none focus:border-[#1D3B23] focus:ring-2 focus:ring-[#1D3B23]/15 transition"
                  />
                </div>

                {/* Compulsory Toggle Card */}
                <div className="p-3.5 rounded-2xl bg-[#FAFBF6] border-2 border-[#CBD6BA] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-[#111D12]">Compulsory / Mandatory Field</div>
                    <div className="text-[11px] text-[#2D4530] font-medium">Require clinicians to fill this field before saving records</div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={newFieldCompulsory}
                      onChange={e => setNewFieldCompulsory(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#1D3B23]"></div>
                  </label>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 sm:p-5 bg-[#FAFBF6] border-t border-[#CBD6BA] flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border-2 border-[#CBD6BA] text-xs font-black text-[#111D12] hover:bg-gray-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1D3B23] hover:bg-[#122617] text-white font-black text-xs transition shadow-md shadow-[#1D3B23]/25 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#CBD6BA]" />
                  <span>Add Field to Form</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
