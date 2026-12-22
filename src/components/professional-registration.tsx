'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  getCategoryDef,
  getDocumentRequirements,
  MATERIAL_CATEGORY_FIELDS,
  PROFESSIONAL_CATEGORIES,
  TELANGANA_DISTRICTS,
  TELANGANA_SERVICE_LOCATIONS,
  type MaterialProductItem,
  type ProfessionalCategoryId,
  type RegistrationType,
} from '@/lib/professional-catalog';

const STEPS = [
  { id: 1, label: 'Category & Specialization' },
  { id: 2, label: 'Personal & Account Info' },
  { id: 3, label: 'Professional / Business' },
  { id: 4, label: 'Location & Coverage' },
  { id: 5, label: 'Pricing & Availability' },
  { id: 6, label: 'Portfolio / Products' },
  { id: 7, label: 'Document Upload' },
  { id: 8, label: 'Review & Submit' },
] as const;

const DRAFT_KEY = 'realhouz-pro-registration-draft-v1';
const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const MAX_BYTES = 10 * 1024 * 1024;

function splitCommaList(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProfessionalRegistrationFlow({
  onBack,
  onSignIn,
  tell,
}: {
  onBack: () => void;
  onSignIn: () => void;
  tell: (msg: string) => void;
}) {
  const [mode, setMode] = useState<'register' | 'resubmit'>('register');
  const [step, setStep] = useState<number>(1);

  // Category & Subcategory state (dropdown-driven)
  const [category, setCategory] = useState<ProfessionalCategoryId>('builders');
  const currentCat = getCategoryDef(category);
  const [primarySubcategory, setPrimarySubcategory] = useState<string>(
    PROFESSIONAL_CATEGORIES[0].subcategories[0]
  );
  const [subcategories, setSubcategories] = useState<string[]>([
    PROFESSIONAL_CATEGORIES[0].subcategories[0],
  ]);

  // Common Personal & Account Information
  const [registrationType, setRegistrationType] = useState<RegistrationType>('Individual');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Common Professional Information
  const [companyName, setCompanyName] = useState('');
  const [designation, setDesignation] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [servicesText, setServicesText] = useState('');
  const [description, setDescription] = useState('');
  const [languagesText, setLanguagesText] = useState('English, Telugu, Hindi');
  const [availabilityStatus, setAvailabilityStatus] = useState('Available');

  // Location & Coverage
  const [stateName, setStateName] = useState('Telangana');
  const [district, setDistrict] = useState('Hyderabad');
  const [city, setCity] = useState('Hyderabad');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [serviceLocations, setServiceLocations] = useState<string[]>(['Hyderabad']);
  const [customServiceLocation, setCustomServiceLocation] = useState('');
  const [maxCoverageDistanceKm, setMaxCoverageDistanceKm] = useState('50');

  // Category-specific fields stored in a flexible map
  const [details, setDetails] = useState<Record<string, string>>({});

  // Portfolio items (Builders, Architects, Interiors)
  const [portfolioItems, setPortfolioItems] = useState<
    Array<{ id: string; title: string; location: string; year: string; description: string }>
  >([]);
  const [pfTitle, setPfTitle] = useState('');
  const [pfLocation, setPfLocation] = useState('');
  const [pfYear, setPfYear] = useState('');
  const [pfDesc, setPfDesc] = useState('');

  // Dynamic Products (Material Suppliers)
  const [products, setProducts] = useState<MaterialProductItem[]>([]);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState<Omit<MaterialProductItem, 'id'>>({
    productName: '',
    materialCategory: 'Cement Suppliers',
    brandName: '',
    qualityGrade: '',
    measurementUnit: 'Bag',
    unitPrice: '',
    availableQuantity: '',
    minOrderQuantity: '',
    description: '',
    imageName: '',
    categorySpecificFields: {},
  });

  // Documents
  const [docs, setDocs] = useState<Record<string, File>>({});
  const [previewDoc, setPreviewDoc] = useState<{ label: string; url: string; type: string } | null>(
    null
  );

  // Terms & Submission
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    message: string;
    registrationId: string;
  } | null>(null);

  // Resubmission state
  const [resubmitEmail, setResubmitEmail] = useState('');
  const [resubmitRegId, setResubmitRegId] = useState('');
  const [resubmitNotes, setResubmitNotes] = useState('');
  const [resubmitFiles, setResubmitFiles] = useState<Record<string, File>>({});
  const [resubmitSuccess, setResubmitSuccess] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, any>;
      if (d.category) setCategory(d.category);
      if (d.primarySubcategory) setPrimarySubcategory(d.primarySubcategory);
      if (Array.isArray(d.subcategories) && d.subcategories.length) setSubcategories(d.subcategories);
      if (d.registrationType) setRegistrationType(d.registrationType);
      if (d.fullName) setFullName(d.fullName);
      if (d.username) setUsername(d.username);
      if (d.phone) setPhone(d.phone);
      if (d.altPhone) setAltPhone(d.altPhone);
      if (d.email) setEmail(d.email);
      if (d.companyName) setCompanyName(d.companyName);
      if (d.designation) setDesignation(d.designation);
      if (d.yearsOfExperience) setYearsOfExperience(d.yearsOfExperience);
      if (d.servicesText) setServicesText(d.servicesText);
      if (d.description) setDescription(d.description);
      if (d.languagesText) setLanguagesText(d.languagesText);
      if (d.availabilityStatus) setAvailabilityStatus(d.availabilityStatus);
      if (d.stateName) setStateName(d.stateName);
      if (d.district) setDistrict(d.district);
      if (d.city) setCity(d.city);
      if (d.locality) setLocality(d.locality);
      if (d.address) setAddress(d.address);
      if (d.pinCode) setPinCode(d.pinCode);
      if (Array.isArray(d.serviceLocations)) setServiceLocations(d.serviceLocations);
      if (d.maxCoverageDistanceKm) setMaxCoverageDistanceKm(d.maxCoverageDistanceKm);
      if (d.details && typeof d.details === 'object') setDetails(d.details);
      if (Array.isArray(d.portfolioItems)) setPortfolioItems(d.portfolioItems);
      if (Array.isArray(d.products)) setProducts(d.products);
    } catch {
      // ignore invalid draft
    }
  }, []);

  const docRequirements = useMemo(
    () => getDocumentRequirements(category, primarySubcategory, registrationType),
    [category, primarySubcategory, registrationType]
  );

  function setDetail(key: string, value: string) {
    setDetails((prev) => ({ ...prev, [key]: value }));
  }

  function handleCategoryChange(nextId: string) {
    const def = getCategoryDef(nextId as ProfessionalCategoryId);
    setCategory(def.id);
    setPrimarySubcategory(def.subcategories[0]);
    setSubcategories([def.subcategories[0]]);
    setProdForm((prev) => ({ ...prev, materialCategory: def.subcategories[0] }));
    setError('');
  }

  function handleSelectSubcategory(sub: string) {
    setPrimarySubcategory(sub);
    setSubcategories((prev) => (prev.includes(sub) ? prev : [...prev, sub]));
    if (category === 'materials') {
      setProdForm((prev) => ({ ...prev, materialCategory: sub }));
    }
    setError('');
  }

  function toggleSpecialization(sub: string) {
    setSubcategories((prev) => {
      if (prev.includes(sub)) {
        if (prev.length === 1) return prev;
        const next = prev.filter((s) => s !== sub);
        if (primarySubcategory === sub) {
          setPrimarySubcategory(next[0]);
        }
        return next;
      }
      return [...prev, sub];
    });
  }

  function toggleServiceLocation(loc: string) {
    setServiceLocations((prev) =>
      prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc]
    );
  }

  function handleSaveDraft() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          category,
          primarySubcategory,
          subcategories,
          registrationType,
          fullName,
          username,
          phone,
          altPhone,
          email,
          companyName,
          designation,
          yearsOfExperience,
          servicesText,
          description,
          languagesText,
          availabilityStatus,
          stateName,
          district,
          city,
          locality,
          address,
          pinCode,
          serviceLocations,
          maxCoverageDistanceKm,
          details,
          portfolioItems,
          products,
        })
      );
      tell('Registration draft saved locally.');
    } catch {
      tell('Unable to save draft in browser storage.');
    }
  }

  function handleDocChange(key: string, file: File | undefined) {
    setError('');
    if (!file) {
      setDocs((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    if (!ALLOWED_MIME.has(file.type) || file.size > MAX_BYTES) {
      setError('Documents must be PDF, JPG, JPEG, or PNG files under 10 MB.');
      return;
    }
    setDocs((prev) => ({ ...prev, [key]: file }));
  }

  function openFilePreview(label: string, file: File) {
    const url = URL.createObjectURL(file);
    setPreviewDoc({ label, url, type: file.type });
  }

  function handleAddOrUpdateProduct() {
    if (!prodForm.productName.trim() || !prodForm.unitPrice.trim()) {
      setError('Enter Product Name and Unit Price before adding a product.');
      return;
    }
    setError('');
    if (editingProductId) {
      setProducts((prev) =>
        prev.map((p) => (p.id === editingProductId ? { ...prodForm, id: editingProductId } : p))
      );
      setEditingProductId(null);
    } else {
      setProducts((prev) => [
        ...prev,
        {
          ...prodForm,
          id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        },
      ]);
    }
    setProdForm({
      productName: '',
      materialCategory: primarySubcategory,
      brandName: '',
      qualityGrade: '',
      measurementUnit: 'Unit',
      unitPrice: '',
      availableQuantity: '',
      minOrderQuantity: '',
      description: '',
      imageName: '',
      categorySpecificFields: {},
    });
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      if (!primarySubcategory || subcategories.length === 0) {
        return 'Select at least one professional specialization.';
      }
    }
    if (currentStep === 2) {
      if (!fullName.trim()) return 'Enter your full name as mentioned on your identity document.';
      if (!username.trim() || username.trim().length < 3) {
        return 'Enter a valid username (at least 3 characters).';
      }
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return 'Enter a valid phone number (10–15 digits).';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Enter a valid email address.';
      }
      if (
        password.length < 8 ||
        !/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password)
      ) {
        return 'Password must be at least 8 characters with uppercase, lowercase, and a number.';
      }
      if (password !== confirmPassword) {
        return 'Password and Re-enter password do not match.';
      }
    }
    if (currentStep === 3) {
      if (registrationType === 'Company' && !companyName.trim()) {
        return 'Enter your company or business name.';
      }
      if (!designation.trim()) return 'Enter your professional designation.';
      if (yearsOfExperience === '' || Number(yearsOfExperience) < 0) {
        return 'Enter valid years of experience.';
      }
      if (splitCommaList(servicesText).length === 0) {
        return 'Enter at least one service provided (comma-separated).';
      }
      if (description.trim().length < 20) {
        return 'Enter a short professional description (at least 20 characters).';
      }
    }
    if (currentStep === 4) {
      if (
        !stateName.trim() ||
        !district.trim() ||
        !city.trim() ||
        !locality.trim() ||
        !address.trim()
      ) {
        return 'Complete all mandatory address and location fields.';
      }
      if (!/^\d{6}$/.test(pinCode.trim())) {
        return 'Enter a valid 6-digit PIN code.';
      }
      if (serviceLocations.length === 0) {
        return 'Select at least one preferred service location.';
      }
    }
    if (currentStep === 7) {
      for (const reqDoc of docRequirements) {
        if (reqDoc.required && !docs[reqDoc.key]) {
          return `Please upload ${reqDoc.label}.`;
        }
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setStep((s) => Math.min(8, s + 1));
  }

  async function handleSubmitRegistration(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    for (let s = 1; s <= 7; s++) {
      const err = validateStep(s);
      if (err) {
        setError(err);
        setStep(s);
        return;
      }
    }

    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions and Privacy Policy to register.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        category,
        primarySubcategory,
        subcategories,
        registrationType,
        fullName: fullName.trim(),
        username: username.trim(),
        phone: phone.trim(),
        altPhone: altPhone.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
        companyName: companyName.trim(),
        designation: designation.trim(),
        yearsOfExperience: Number(yearsOfExperience || 0),
        servicesProvided: splitCommaList(servicesText),
        description: description.trim(),
        languagesKnown: splitCommaList(languagesText),
        availabilityStatus,
        state: stateName.trim(),
        district: district.trim(),
        city: city.trim(),
        locality: locality.trim(),
        address: address.trim(),
        pinCode: pinCode.trim(),
        serviceLocations,
        maxCoverageDistanceKm: Number(maxCoverageDistanceKm || 50),
        categoryDetails: details,
        products,
        portfolioItems,
        acceptedTerms: true,
      };

      const formData = new FormData();
      formData.append('payload', JSON.stringify(payload));
      for (const [key, file] of Object.entries(docs)) {
        formData.append(`doc_${key}`, file);
      }

      const res = await fetch('/api/professionals/register', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Registration failed.');
      }

      localStorage.removeItem(DRAFT_KEY);
      setSubmittedResult({
        registrationId: json.registrationId,
        message:
          json.message ||
          'Your professional registration request has been submitted successfully. Our team will review your details and documents. You will receive an email once your registration has been approved.',
      });
      tell('Professional registration submitted for admin verification.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit registration.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResubmitSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setResubmitSuccess('');
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('email', resubmitEmail.trim().toLowerCase());
      formData.append('registrationId', resubmitRegId.trim());
      formData.append('notes', resubmitNotes.trim());
      for (const [k, f] of Object.entries(resubmitFiles)) {
        formData.append(`doc_${k}`, f);
      }
      const res = await fetch('/api/professionals/resubmit', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Resubmission failed.');
      setResubmitSuccess(json.message);
      tell('Updated documents submitted for admin review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resubmission failed.');
    } finally {
      setBusy(false);
    }
  }

  const materialFieldsForSelected =
    MATERIAL_CATEGORY_FIELDS[primarySubcategory] ||
    MATERIAL_CATEGORY_FIELDS['Cement Suppliers'];

  const isArchitectOrLandscape =
    primarySubcategory === 'Architects' || primarySubcategory === 'Landscape Architects';
  const isKitchenSpecialist = primarySubcategory === 'Modular Kitchen Designers';
  const isLightingSpecialist = primarySubcategory === 'Lighting Designers';
  const isCeilingSpecialist = primarySubcategory === 'False Ceiling Specialists';

  if (submittedResult) {
    return (
      <div className="application-card">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 size={26} />
          </div>
          <div>
            <span className="inline-flex rounded-full bg-[#F5EFE0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#926C15]">
              Registration ID: {submittedResult.registrationId}
            </span>
            <h2 className="mt-2 text-2xl font-bold text-[#1C1710]">
              Registration Submitted for Verification
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4F4535]">
              {submittedResult.message}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onBack}
                className="rounded-xl border border-[#E6DEC8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                Back to Selection
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#76550F]"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="application-card space-y-5">
      {/* Header matching Seller Registration Form */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6DEC8] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
            BuildConnect Professional Onboarding
          </span>
          <h2 className="mt-1 !mb-0 text-2xl font-semibold text-[#1C1710]">
            Register as a Professional
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'register' ? 'resubmit' : 'register');
              setError('');
            }}
            className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs font-semibold text-[#5C4A26] hover:border-[#926C15]"
          >
            {mode === 'register' ? 'Resubmit Docs' : 'New Registration'}
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#926C15] hover:border-[#DBB42C] hover:text-[#1C1710]"
          >
            <UserCheck size={14} /> Approved? Sign In
          </button>
        </div>
      </div>

      {mode === 'resubmit' ? (
        <form onSubmit={handleResubmitSubmit} className="space-y-4">
          <h3 className="text-base font-bold text-[#1C1710]">
            Resubmit Additional Verification Documents
          </h3>
          <p className="text-xs text-[#6B5E48]">
            Enter your registered email and Registration ID to upload updated documents requested by an administrator.
          </p>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#1C1710]">
              Registered Email *
              <input
                type="email"
                required
                value={resubmitEmail}
                onChange={(e) => setResubmitEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                placeholder="you@example.com"
              />
            </label>
            <label className="block text-xs font-semibold text-[#1C1710]">
              Professional Registration ID *
              <input
                type="text"
                required
                value={resubmitRegId}
                onChange={(e) => setResubmitRegId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                placeholder="PRO-RHZ-123456"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-[#1C1710]">
            Correction Notes / Clarifications
            <textarea
              rows={3}
              value={resubmitNotes}
              onChange={(e) => setResubmitNotes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
              placeholder="Explain any updates or corrections made..."
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            {['identityProof', 'panCard', 'addressProof', 'companyRegistration', 'supportingDoc'].map(
              (k) => (
                <label
                  key={k}
                  className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[#E6DEC8] bg-[#FBF8F1] p-3 text-xs font-medium text-[#4F4535] hover:border-[#926C15]"
                >
                  <span className="font-semibold text-[#1C1710]">Upload {k}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setResubmitFiles((prev) => ({ ...prev, [k]: f }));
                    }}
                  />
                  {resubmitFiles[k] && (
                    <span className="text-[11px] text-emerald-700">{resubmitFiles[k].name}</span>
                  )}
                </label>
              )
            )}
          </div>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</p>}
          {resubmitSuccess && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {resubmitSuccess}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#76550F]"
          >
            {busy && <Loader2 size={15} className="animate-spin" />} Submit Updated Documents
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmitRegistration} className="space-y-5" noValidate>
          {/* Always-visible Category & Subcategory Dropdown Bar */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 space-y-3">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#1C1710]">
                Professional Category <span className="text-[#DBB42C]">*</span>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1710] focus:border-[#926C15] focus:outline-none"
                >
                  {PROFESSIONAL_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Subcategory / Specialization <span className="text-[#DBB42C]">*</span>
                <select
                  value={primarySubcategory}
                  onChange={(e) => handleSelectSubcategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1710] focus:border-[#926C15] focus:outline-none"
                >
                  {currentCat.subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="text-[11px] text-[#6B5E48]">
              Fields and required documents below update automatically for{' '}
              <strong className="text-[#1C1710]">{currentCat.label}</strong> →{' '}
              <strong className="text-[#926C15]">{primarySubcategory}</strong>.
            </p>
          </div>

          {/* Step Progress Bar */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                Step {step} of {STEPS.length}: {STEPS[step - 1].label}
              </span>
              <span className="text-[11px] text-[#6B5E48]">
                Click any bar segment to jump
              </span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-8">
              {STEPS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`h-2 rounded-full transition ${
                    s.id === step
                      ? 'bg-[#926C15]'
                      : s.id < step
                        ? 'bg-[#DBB42C]'
                        : 'bg-[#E6DEC8]'
                  }`}
                  title={s.label}
                  aria-label={`Step ${s.id}: ${s.label}`}
                />
              ))}
            </div>
          </div>

          {/* STEP 1: Category & Specialization */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Registration Type <span className="text-[#DBB42C]">*</span>
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  {(['Individual', 'Company'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setRegistrationType(t)}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                        registrationType === t
                          ? 'border-[#926C15] bg-[#F5EFE0] text-[#926C15]'
                          : 'border-[#E6DEC8] bg-white text-[#4F4535]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1C1710]">
                  Additional Specializations ({subcategories.length} selected){' '}
                  <span className="text-[#DBB42C]">*</span>
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {currentCat.subcategories.map((sub) => {
                    const active = subcategories.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => toggleSpecialization(sub)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-[#926C15] bg-[#926C15] text-white'
                            : 'border-[#E6DEC8] bg-white text-[#4F4535] hover:border-[#926C15]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Personal & Account Information (includes Username) */}
          {step === 2 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#1C1710]">
                Full Name (as on Identity Document) <span className="text-[#DBB42C]">*</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="e.g., Ramesh Kumar Reddy"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Username <span className="text-[#DBB42C]">*</span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="Choose a unique username"
                  maxLength={60}
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Phone Number <span className="text-[#DBB42C]">*</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="+91 98765 43210"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Alternative Phone Number (Optional)
                <input
                  type="tel"
                  value={altPhone}
                  onChange={(e) => setAltPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="Optional secondary contact"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710] sm:col-span-2">
                Email Address <span className="text-[#DBB42C]">*</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="name@company.com"
                />
              </label>

              <div>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Password <span className="text-[#DBB42C]">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 pr-10 text-sm font-normal text-[#1C1710]"
                    placeholder="Min 8 chars, upper, lower & number"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5E48]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Re-enter Password <span className="text-[#DBB42C]">*</span>
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal text-[#1C1710]"
                  placeholder="Re-enter your password"
                />
              </div>
            </div>
          )}

          {/* STEP 3: Professional / Business Information */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#1C1710]">
                  {category === 'materials'
                    ? 'Shop or Company Name'
                    : category === 'builders'
                      ? 'Builder or Construction Company Name'
                      : category === 'interiors'
                        ? 'Designer or Studio Name'
                        : 'Firm / Company Name'}
                  {registrationType === 'Company' ? ' *' : ' (If Applicable)'}
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="e.g., Sri Lakshmi Constructions"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Professional Designation <span className="text-[#DBB42C]">*</span>
                  <input
                    type="text"
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder={`e.g., Principal ${primarySubcategory.replace(/s$/, '')}`}
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  {category === 'materials' ? 'Years in Business *' : 'Years of Experience *'}
                  <input
                    type="number"
                    min={0}
                    max={70}
                    required
                    value={yearsOfExperience}
                    onChange={(e) => setYearsOfExperience(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="e.g., 8"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Languages Known <span className="text-[#DBB42C]">*</span>
                  <input
                    type="text"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="English, Telugu, Hindi"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Services Provided (comma-separated) <span className="text-[#DBB42C]">*</span>
                <input
                  type="text"
                  required
                  value={servicesText}
                  onChange={(e) => setServicesText(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  placeholder="e.g., Turnkey Villa Construction, Structural Supervision, Renovation"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Short Professional Description <span className="text-[#DBB42C]">*</span>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  placeholder="Describe your expertise, quality standards, and typical projects..."
                />
              </label>

              {category === 'builders' && (
                <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-3">
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Completed Projects
                    <input
                      type="number"
                      min={0}
                      value={details.completedProjects || ''}
                      onChange={(e) => setDetail('completedProjects', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Ongoing Projects
                    <input
                      type="number"
                      min={0}
                      value={details.ongoingProjects || ''}
                      onChange={(e) => setDetail('ongoingProjects', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Construction Team Size
                    <input
                      type="number"
                      min={0}
                      value={details.teamSize || ''}
                      onChange={(e) => setDetail('teamSize', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Number of Engineers
                    <input
                      type="number"
                      min={0}
                      value={details.engineersCount || ''}
                      onChange={(e) => setDetail('engineersCount', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Skilled Workers Available
                    <input
                      type="number"
                      min={0}
                      value={details.skilledWorkersCount || ''}
                      onChange={(e) => setDetail('skilledWorkersCount', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Equipment Availability
                    <input
                      type="text"
                      value={details.equipmentAvailability || ''}
                      onChange={(e) => setDetail('equipmentAvailability', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="Mixers, Scaffolding"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535] sm:col-span-2">
                    Types of Buildings Handled
                    <input
                      type="text"
                      value={details.buildingTypesHandled || ''}
                      onChange={(e) => setDetail('buildingTypesHandled', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="Villas, G+3 Apartments, Commercial"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Company Website (Optional)
                    <input
                      type="url"
                      value={details.website || ''}
                      onChange={(e) => setDetail('website', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="https://..."
                    />
                  </label>
                </div>
              )}

              {category === 'architects' && (
                <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Educational Qualification *
                    <input
                      type="text"
                      value={details.educationalQualification || ''}
                      onChange={(e) => setDetail('educationalQualification', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., B.Arch / M.Tech Structural"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    University / Institution Name *
                    <input
                      type="text"
                      value={details.universityName || ''}
                      onChange={(e) => setDetail('universityName', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., JNAFAU / IIT / NIT"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    {isArchitectOrLandscape
                      ? 'COA / Professional Registration Number'
                      : 'Professional Registration Number (If Applicable)'}
                    <input
                      type="text"
                      value={details.registrationNumber || ''}
                      onChange={(e) => setDetail('registrationNumber', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder={isArchitectOrLandscape ? 'CA/20XX/XXXXX' : 'Registration ID'}
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Software Expertise
                    <input
                      type="text"
                      value={details.softwareExpertise || ''}
                      onChange={(e) => setDetail('softwareExpertise', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="AutoCAD, Revit, STAAD.Pro"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Completed Projects
                    <input
                      type="number"
                      min={0}
                      value={details.completedProjects || ''}
                      onChange={(e) => setDetail('completedProjects', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Architectural Styles Supported
                    <input
                      type="text"
                      value={details.architecturalStyles || ''}
                      onChange={(e) => setDetail('architecturalStyles', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="Contemporary, Minimalist, Traditional"
                    />
                  </label>
                </div>
              )}

              {category === 'interiors' && (
                <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Educational Qualification (If Applicable)
                    <input
                      type="text"
                      value={details.educationalQualification || ''}
                      onChange={(e) => setDetail('educationalQualification', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="B.Des / Diploma in Interior Design"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Supported Interior Design Styles
                    <input
                      type="text"
                      value={details.interiorStyles || ''}
                      onChange={(e) => setDetail('interiorStyles', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="Modern, Luxury, Scandinavian"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Design Software Expertise
                    <input
                      type="text"
                      value={details.softwareExpertise || ''}
                      onChange={(e) => setDetail('softwareExpertise', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="3ds Max, V-Ray, SketchUp"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Estimated Project Duration
                    <input
                      type="text"
                      value={details.estimatedDuration || ''}
                      onChange={(e) => setDetail('estimatedDuration', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., 45–60 days"
                    />
                  </label>
                  {isKitchenSpecialist && (
                    <label className="block text-xs font-semibold text-[#4F4535] sm:col-span-2">
                      Modular Kitchen Materials &amp; Finishes
                      <input
                        type="text"
                        value={details.kitchenSpecialties || ''}
                        onChange={(e) => setDetail('kitchenSpecialties', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        placeholder="BWP Marine Ply, HDHMR, Acrylic, PU"
                      />
                    </label>
                  )}
                  {isLightingSpecialist && (
                    <label className="block text-xs font-semibold text-[#4F4535] sm:col-span-2">
                      Lighting Systems &amp; Automation Expertise
                      <input
                        type="text"
                        value={details.lightingSpecialties || ''}
                        onChange={(e) => setDetail('lightingSpecialties', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        placeholder="Architectural LED, Cove, Smart Dimming"
                      />
                    </label>
                  )}
                  {isCeilingSpecialist && (
                    <label className="block text-xs font-semibold text-[#4F4535] sm:col-span-2">
                      False Ceiling Systems Supported
                      <input
                        type="text"
                        value={details.ceilingSpecialties || ''}
                        onChange={(e) => setDetail('ceilingSpecialties', e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        placeholder="Gypsum Board, POP, Wooden Baffle"
                      />
                    </label>
                  )}
                </div>
              )}

              {category === 'materials' && (
                <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Business Type *
                    <select
                      value={details.businessType || 'Wholesaler'}
                      onChange={(e) => setDetail('businessType', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                    >
                      <option value="Manufacturer">Manufacturer</option>
                      <option value="Wholesaler">Wholesaler</option>
                      <option value="Distributor">Distributor</option>
                      <option value="Retailer">Retailer</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Available Brands
                    <input
                      type="text"
                      value={details.availableBrands || ''}
                      onChange={(e) => setDetail('availableBrands', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., UltraTech, Tata Tiscon, Kajaria"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Warehouse Location
                    <input
                      type="text"
                      value={details.warehouseLocation || ''}
                      onChange={(e) => setDetail('warehouseLocation', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., Patancheru / Nacharam"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Return &amp; Warranty Policy
                    <input
                      type="text"
                      value={details.returnPolicy || ''}
                      onChange={(e) => setDetail('returnPolicy', e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                      placeholder="e.g., 7-day replacement"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Location & Service Coverage */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#1C1710]">
                  State *
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  District *
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  >
                    {TELANGANA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  City *
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Locality *
                  <input
                    type="text"
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="e.g., Jubilee Hills / Kondapur"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710] sm:col-span-2">
                  Complete Business or Professional Address *
                  <textarea
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="Door No, Street, Landmark..."
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  PIN Code *
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    placeholder="500033"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#1C1710]">
                  Maximum Service Coverage Distance (km) *
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={maxCoverageDistanceKm}
                    onChange={(e) => setMaxCoverageDistanceKm(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                  />
                </label>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#1C1710]">
                  Preferred Service Locations (Select multiple) *
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TELANGANA_SERVICE_LOCATIONS.map((loc) => {
                    const active = serviceLocations.includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => toggleServiceLocation(loc)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-[#926C15] bg-[#926C15] text-white'
                            : 'border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535]'
                        }`}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customServiceLocation}
                    onChange={(e) => setCustomServiceLocation(e.target.value)}
                    placeholder="Add custom city or area..."
                    className="flex-1 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customServiceLocation.trim()) {
                        toggleServiceLocation(customServiceLocation.trim());
                        setCustomServiceLocation('');
                      }
                    }}
                    className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs font-semibold text-[#926C15]"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Pricing & Availability */}
          {step === 5 && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#1C1710]">
                Availability Status *
                <select
                  value={availabilityStatus}
                  onChange={(e) => setAvailabilityStatus(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                >
                  <option value="Available">Available Immediately</option>
                  <option value="Limited Slots">Limited Slots Available</option>
                  <option value="Booked Until Next Month">Booked Until Next Month</option>
                </select>
              </label>

              {category === 'builders' && (
                <>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Estimated Construction Charges (per sq. ft. INR)
                    <input
                      type="text"
                      value={details.chargesPerSqFt || ''}
                      onChange={(e) => setDetail('chargesPerSqFt', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹1,850 – ₹2,400 / sq.ft"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Minimum Project Budget (INR)
                    <input
                      type="text"
                      value={details.minBudget || ''}
                      onChange={(e) => setDetail('minBudget', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹25,00,000"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Maximum Project Budget (INR)
                    <input
                      type="text"
                      value={details.maxBudget || ''}
                      onChange={(e) => setDetail('maxBudget', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹10,00,00,000"
                    />
                  </label>
                </>
              )}

              {category === 'architects' && (
                <>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Consultation Charges (INR)
                    <input
                      type="text"
                      value={details.consultationCharges || ''}
                      onChange={(e) => setDetail('consultationCharges', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹2,500 / session"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Design Charges per Sq. Ft. (INR)
                    <input
                      type="text"
                      value={details.chargesPerSqFt || ''}
                      onChange={(e) => setDetail('chargesPerSqFt', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹75 – ₹150 / sq.ft"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Design Charges per Project (INR)
                    <input
                      type="text"
                      value={details.chargesPerProject || ''}
                      onChange={(e) => setDetail('chargesPerProject', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹50,000 onwards"
                    />
                  </label>
                </>
              )}

              {category === 'interiors' && (
                <>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Design Consultation Charges (INR)
                    <input
                      type="text"
                      value={details.consultationCharges || ''}
                      onChange={(e) => setDetail('consultationCharges', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹1,500 (adjustable)"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Estimated Interior Charges per Sq. Ft.
                    <input
                      type="text"
                      value={details.chargesPerSqFt || ''}
                      onChange={(e) => setDetail('chargesPerSqFt', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹1,400 – ₹2,200 / sq.ft"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Minimum Project Budget
                    <input
                      type="text"
                      value={details.minBudget || ''}
                      onChange={(e) => setDetail('minBudget', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., ₹3,50,000"
                    />
                  </label>
                </>
              )}

              {category === 'materials' && (
                <>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Delivery Availability &amp; Estimated Time
                    <input
                      type="text"
                      value={details.deliveryTime || ''}
                      onChange={(e) => setDetail('deliveryTime', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., Same-day / 24–48 hours"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Delivery Charges (INR)
                    <input
                      type="text"
                      value={details.deliveryCharges || ''}
                      onChange={(e) => setDetail('deliveryCharges', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="e.g., Free above ₹25,000"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Bulk Order &amp; Wholesale Pricing
                    <select
                      value={details.wholesaleAvailable || 'Yes'}
                      onChange={(e) => setDetail('wholesaleAvailable', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                    >
                      <option value="Yes">Bulk &amp; Wholesale Pricing Available</option>
                      <option value="Retail Only">Retail Pricing Only</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          )}

          {/* STEP 6: Portfolio or Dynamic Product Information */}
          {step === 6 && (
            <div className="space-y-4">
              {category === 'materials' ? (
                <>
                  <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-[#1C1710]">
                        {editingProductId ? 'Edit Product Entry' : 'Add Material Product'}
                      </h4>
                      <span className="text-[11px] font-semibold text-[#926C15]">
                        {primarySubcategory}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-semibold text-[#4F4535]">
                        Product Name *
                        <input
                          type="text"
                          value={prodForm.productName}
                          onChange={(e) =>
                            setProdForm((p) => ({ ...p, productName: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-[#4F4535]">
                        Brand Name
                        <input
                          type="text"
                          value={prodForm.brandName}
                          onChange={(e) =>
                            setProdForm((p) => ({ ...p, brandName: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-[#4F4535]">
                        Measurement Unit
                        <input
                          type="text"
                          value={prodForm.measurementUnit}
                          onChange={(e) =>
                            setProdForm((p) => ({ ...p, measurementUnit: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-[#4F4535]">
                        Unit Price (INR) *
                        <input
                          type="text"
                          value={prodForm.unitPrice}
                          onChange={(e) =>
                            setProdForm((p) => ({ ...p, unitPrice: e.target.value }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        />
                      </label>
                    </div>
                    <div className="grid gap-3 border-t border-[#E6DEC8] pt-3 sm:grid-cols-2">
                      {materialFieldsForSelected.map((mf) => (
                        <label key={mf.key} className="block text-xs font-semibold text-[#4F4535]">
                          {mf.label}
                          <input
                            type="text"
                            value={prodForm.categorySpecificFields?.[mf.key] || ''}
                            onChange={(e) =>
                              setProdForm((p) => ({
                                ...p,
                                categorySpecificFields: {
                                  ...(p.categorySpecificFields || {}),
                                  [mf.key]: e.target.value,
                                },
                              }))
                            }
                            placeholder={mf.placeholder}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                          />
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleAddOrUpdateProduct}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
                    >
                      <Plus size={14} /> {editingProductId ? 'Update Product' : 'Add Product'}
                    </button>
                  </div>

                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs"
                    >
                      <div>
                        <strong className="text-sm text-[#1C1710]">{prod.productName}</strong>
                        <p className="text-[#6B5E48]">
                          {prod.brandName || 'Standard'} · ₹{prod.unitPrice} / {prod.measurementUnit}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(prod.id);
                            setProdForm(prod);
                          }}
                          className="rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold text-[#926C15]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setProducts((prev) => prev.filter((p) => p.id !== prod.id))
                          }
                          className="rounded-lg border border-red-200 px-2 py-1 text-red-700"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <div className="space-y-4">
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    External Portfolio Link (Optional)
                    <input
                      type="url"
                      value={details.portfolioLink || ''}
                      onChange={(e) => setDetail('portfolioLink', e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm font-normal"
                      placeholder="https://yourwebsite.com/projects"
                    />
                  </label>
                  <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 space-y-3">
                    <h4 className="text-sm font-bold text-[#1C1710]">
                      Add Previous Project to Portfolio
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={pfTitle}
                        onChange={(e) => setPfTitle(e.target.value)}
                        placeholder="Project Title"
                        className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={pfLocation}
                        onChange={(e) => setPfLocation(e.target.value)}
                        placeholder="Location"
                        className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={pfYear}
                        onChange={(e) => setPfYear(e.target.value)}
                        placeholder="Year"
                        className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={pfDesc}
                      onChange={(e) => setPfDesc(e.target.value)}
                      placeholder="Brief project scope & highlights..."
                      className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!pfTitle.trim()) return;
                        setPortfolioItems((prev) => [
                          ...prev,
                          {
                            id: `pf-${Date.now()}`,
                            title: pfTitle.trim(),
                            location: pfLocation.trim(),
                            year: pfYear.trim(),
                            description: pfDesc.trim(),
                          },
                        ]);
                        setPfTitle('');
                        setPfLocation('');
                        setPfYear('');
                        setPfDesc('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
                    >
                      <Plus size={14} /> Add Project Entry
                    </button>
                  </div>
                  {portfolioItems.map((pf) => (
                    <div
                      key={pf.id}
                      className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs"
                    >
                      <div>
                        <strong className="text-sm text-[#1C1710]">{pf.title}</strong>
                        <p className="text-[#6B5E48]">
                          {pf.location} {pf.year ? `· ${pf.year}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPortfolioItems((prev) => prev.filter((x) => x.id !== pf.id))
                        }
                        className="text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 7: Document Upload */}
          {step === 7 && (
            <div className="space-y-3">
              <p className="text-xs text-[#6B5E48]">
                Upload clear PDF, JPG, JPEG, or PNG files (max 10 MB each).
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {docRequirements.map((reqDoc) => {
                  const file = docs[reqDoc.key];
                  return (
                    <div
                      key={reqDoc.key}
                      className={`rounded-xl border p-3.5 transition ${
                        file
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-[#E6DEC8] bg-[#FBF8F1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#1C1710]">
                            {reqDoc.label}{' '}
                            {reqDoc.required && <span className="text-[#DBB42C]">*</span>}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#6B5E48]">{reqDoc.description}</p>
                        </div>
                        {file && <FileCheck2 size={16} className="shrink-0 text-emerald-700" />}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#926C15] hover:border-[#926C15]">
                          <Upload size={13} /> {file ? 'Replace' : 'Choose File'}
                          <input
                            type="file"
                            className="sr-only"
                            accept="application/pdf,image/png,image/jpeg"
                            onChange={(e) => handleDocChange(reqDoc.key, e.target.files?.[0])}
                          />
                        </label>
                        {file && (
                          <button
                            type="button"
                            onClick={() => openFilePreview(reqDoc.label, file)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1710]"
                          >
                            <Eye size={13} /> Preview
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 8: Review & Submit */}
          {step === 8 && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#6B5E48]">Category &amp; Subcategory</span>
                  <p className="font-bold text-[#1C1710]">
                    {currentCat.label} · {primarySubcategory}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Applicant &amp; Username</span>
                  <p className="font-bold text-[#1C1710]">
                    {fullName} (@{username}) · {registrationType}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Contact</span>
                  <p className="font-bold text-[#1C1710]">
                    {email} · {phone}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Location &amp; Documents</span>
                  <p className="font-bold text-[#1C1710]">
                    {locality}, {city} ({pinCode}) · {Object.keys(docs).length} file(s)
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#E6DEC8] bg-white p-3.5 text-xs text-[#4F4535]">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm that all submitted details and documents are authentic, and I agree to the{' '}
                  <strong className="text-[#1C1710]">RealHouz Terms and Conditions</strong> and{' '}
                  <strong className="text-[#1C1710]">Privacy Policy</strong>.
                </span>
              </label>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Form Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DEC8] pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15] disabled:opacity-40"
              >
                <ArrowLeft size={14} /> Previous
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#5C4A26] hover:border-[#926C15]"
              >
                <Save size={14} /> Save Draft
              </button>
            </div>

            {step < 8 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F]"
              >
                Next <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F] disabled:opacity-50"
              >
                {busy && <Loader2 size={14} className="animate-spin" />}
                {busy ? 'Submitting…' : 'Register'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] px-5 py-3">
              <strong className="text-sm text-[#1C1710]">{previewDoc.label}</strong>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewDoc.url);
                  setPreviewDoc(null);
                }}
                className="rounded-lg p-1 text-[#6B5E48] hover:bg-[#FBF8F1]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center overflow-auto bg-[#FBF8F1] p-4">
              {previewDoc.type === 'application/pdf' ? (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.label}
                  className="h-[65vh] w-full rounded-lg border border-[#E6DEC8]"
                />
              ) : (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.label}
                  className="max-h-[65vh] rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
