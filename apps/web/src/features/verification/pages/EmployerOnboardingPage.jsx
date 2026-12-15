import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import {
  DEFAULT_CITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import { getErrorMessage } from "@/services/apiClient.js";
import { updateEmployerProfile } from "@/services/employerService.js";
import { submitVerificationDocuments } from "@/services/verificationService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import { useEmployerProfileStore } from "@/store/useEmployerProfileStore.js";
import DocumentDropzone from "../components/DocumentDropzone.jsx";

const STEP_LABELS = [
  "Hospital / Clinic Profile",
  "Facility Operating License Upload",
];

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#E7EFF7] bg-white px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15";

export default function EmployerOnboardingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Step 1
  const [companyName, setCompanyName] = useState(
    user?.company_name || user?.full_name || "",
  );
  const [location, setLocation] = useState("Addis Ababa");
  const [institutionType, setInstitutionType] = useState("Hospital");

  // Step 2
  const [facilityLicenseNumber, setFacilityLicenseNumber] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [licenseFile, setLicenseFile] = useState(null);

  async function handleStep1Next(e) {
    e.preventDefault();
    if (saving) return;
    if (!companyName.trim()) {
      setError("Facility or organization name is required.");
      return;
    }
    if (!location.trim()) {
      setError("Facility city/location is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await updateEmployerProfile({
        companyName: companyName.trim(),
        location: location.trim(),
        institutionType,
      });
      useEmployerProfileStore
        .getState()
        .setProfile(saved, user?.id ? String(user.id) : null);
      updateUser({ company_name: companyName.trim() });
      setStep(2);
    } catch (err) {
      setError(getErrorMessage(err) || "Could not save facility profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStep2Submit(e) {
    e.preventDefault();
    if (saving) return;

    if (!facilityLicenseNumber.trim()) {
      setError("Facility operating license number is required.");
      return;
    }
    if (!tinNumber.trim()) {
      setError("TIN number is required.");
      return;
    }
    if (!licenseFile) {
      setError("Please attach your facility operating license document.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append(
        "facility_license_number",
        facilityLicenseNumber.trim(),
      );
      formData.append("tin_number", tinNumber.trim());
      formData.append("license_document", licenseFile);

      await submitVerificationDocuments(formData);
      navigate("/employer/dashboard", { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err) || "Could not upload verification documents.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] px-4 py-6 text-[#142D4E] sm:px-6 lg:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/" aria-label="TenaWork home">
            <TenaWorkLogo className="h-8" />
          </Link>
          <button
            type="button"
            onClick={() => navigate("/employer/dashboard", { replace: true })}
            className="text-xs font-bold text-[#0F766E] hover:underline sm:text-sm"
          >
            Skip for now →
          </button>
        </div>

        <header className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5F0] px-2.5 py-1 text-xs font-extrabold text-[#0F6E64]">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Organization Onboarding
          </div>
          <h1 className="mt-2.5 text-xl font-extrabold text-[#142D4E] sm:text-2xl">
            Complete your healthcare facility profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify your institution details and facility license so candidates trust every open role you publish.
          </p>

          <ol className="mt-5 grid gap-2 sm:grid-cols-2">
            {STEP_LABELS.map((label, idx) => {
              const num = idx + 1;
              const active = step === num;
              const done = step > num;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    active
                      ? "border-[#18A999] bg-[#DDF5F0]/50 text-[#142D4E]"
                      : done
                        ? "border-[#E7EFF7] bg-[#F5F8FC] text-[#0F766E]"
                        : "border-[#E7EFF7] bg-white text-slate-400"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      done
                        ? "bg-[#18A999] text-white"
                        : active
                          ? "bg-[#142D4E] text-white"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : num}
                  </span>
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <form
            onSubmit={handleStep1Next}
            className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              1. Hospital / Clinic Profile
            </h2>

            <div>
              <label
                htmlFor="emp-onb-name"
                className="mb-1.5 block text-sm font-bold text-[#142D4E]"
              >
                Facility / Organization Name *
              </label>
              <input
                id="emp-onb-name"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Birhan Medical Center"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emp-onb-loc"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Primary City *
                </label>
                <select
                  id="emp-onb-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {DEFAULT_CITY_OPTIONS.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="emp-onb-type"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Institution Type *
                </label>
                <select
                  id="emp-onb-type"
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => navigate("/employer/dashboard", { replace: true })}
                className="text-sm font-bold text-slate-500 hover:text-[#142D4E]"
              >
                Skip for now
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save &amp; Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form
            onSubmit={handleStep2Submit}
            className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#18A999]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-[#142D4E]">
                2. Facility Operating License Upload
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              Upload your EFDA or Regional Health Bureau operating license to earn the Verified Facility badge across TenaWork.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="emp-onb-lic"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Facility License Number *
                </label>
                <input
                  id="emp-onb-lic"
                  type="text"
                  value={facilityLicenseNumber}
                  onChange={(e) => setFacilityLicenseNumber(e.target.value)}
                  placeholder="e.g. AAHB-FAC-2026-0412"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="emp-onb-tin"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  TIN Number *
                </label>
                <input
                  id="emp-onb-tin"
                  type="text"
                  value={tinNumber}
                  onChange={(e) => setTinNumber(e.target.value)}
                  placeholder="e.g. 0012345678"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <DocumentDropzone
              label="Facility Operating License"
              required
              file={licenseFile}
              onFileChange={setLicenseFile}
              onError={setError}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/employer/dashboard", { replace: true })}
                  className="inline-flex h-11 items-center rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-slate-600 hover:text-[#142D4E]"
                >
                  Skip for now
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit for Verification
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
