'use client';

import { useState, type DragEvent, type ChangeEvent } from 'react';
import { parseAyPdf } from '@/lib/parseAyPdf';
import { downloadPdf, generateMnPdf } from '@/lib/generateMnPdf';
import {
  generateIlPdf,
  type IlAttendant,
  type ImmigrationLetterData,
} from '@/lib/generateIlPdf';
import type { Attendant, VisaLetterData } from '@/lib/types';

function getTodayDDMMYYYY(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function emptyIlData(): ImmigrationLetterData {
  return {
    letterDate: getTodayDDMMYYYY(),
    patientName: '',
    passportNo: '',
    doctorName: '',
    department: '',
    apptDate: '',
    apptTime: '09:30 A.M.',
    attendants: [
      { name: '', passport: '' },
      { name: '', passport: '' },
      { name: '', passport: '' },
    ],
  };
}

function parseIlRawLine(raw: string): Partial<ImmigrationLetterData> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Prefer tab-separated columns (copied directly from Excel / Google Sheets)
  const parts = trimmed.includes('\t')
    ? trimmed.split('\t').map((p) => p.trim()).filter(Boolean)
    : trimmed.split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);

  if (parts.length < 5) return null;
  return {
    patientName: parts[0] ?? '',
    passportNo: parts[1] ?? '',
    doctorName: parts[2] ?? '',
    department: parts[3] ?? '',
    apptDate: parts[4] ?? '',
  };
}

export default function HomePage() {
  const [mode, setMode] = useState<'visa' | 'immigration'>('visa');

  // Visa Invitation Letter (AY -> MN) state
  const [data, setData] = useState<VisaLetterData | null>(null);
  const [sourceFile, setSourceFile] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Immigration Letter (IL) state
  const [ilRawInput, setIlRawInput] = useState<string>('');
  const [ilData, setIlData] = useState<ImmigrationLetterData>(emptyIlData);

  // Shared UI feedback state
  const [error, setError] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  function switchMode(nextMode: 'visa' | 'immigration') {
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
  }

  // --- Visa Invitation Letter handlers ---
  async function processFile(file: File | undefined) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file (<PassportNo> AY.pdf).');
      return;
    }
    setError('');
    setSuccessMsg('');
    setBusy(true);
    setSourceFile(file.name);
    try {
      const parsed = await parseAyPdf(file);
      setData(parsed);
    } catch (err) {
      console.error(err);
      setError('Could not read this PDF. Please make sure it is a text-based AY.pdf file.');
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    processFile(e.target.files?.[0]);
  }

  function handleDragOver(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    processFile(e.dataTransfer.files?.[0]);
  }

  function handleReset() {
    setData(null);
    setSourceFile('');
    setError('');
    setSuccessMsg('');
  }

  function updateField<K extends keyof VisaLetterData>(key: K, value: VisaLetterData[K]) {
    if (!data) return;
    setSuccessMsg('');
    setData({ ...data, [key]: value });
  }

  function updateAttendant(index: number, field: keyof Attendant, value: string) {
    if (!data) return;
    setSuccessMsg('');
    const next = data.attendants.map((att, i) =>
      i === index ? { ...att, [field]: value } : att
    );
    setData({ ...data, attendants: next });
  }

  async function handleDownload() {
    if (!data) return;
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const pdfBytes = await generateMnPdf(data);
      const outName = `${(data.patientPassport || 'OUTPUT').trim()} MN.pdf`;
      downloadPdf(pdfBytes, outName);
      setSuccessMsg(`Downloaded ${outName} successfully.`);
    } catch (err) {
      console.error(err);
      setError('Failed to generate MN PDF. Make sure public/template.pdf exists.');
    } finally {
      setBusy(false);
    }
  }

  // --- Immigration Letter handlers ---
  function handleIlRawChange(value: string) {
    setIlRawInput(value);
    setError('');
    setSuccessMsg('');
    const parsed = parseIlRawLine(value);
    if (parsed) {
      setIlData((prev) => ({
        ...prev,
        ...parsed,
      }));
    }
  }

  function updateIlField<K extends keyof ImmigrationLetterData>(
    key: K,
    value: ImmigrationLetterData[K]
  ) {
    setSuccessMsg('');
    setIlData((prev) => ({ ...prev, [key]: value }));
  }

  function updateIlAttendant(index: number, field: keyof IlAttendant, value: string) {
    setSuccessMsg('');
    setIlData((prev) => ({
      ...prev,
      attendants: prev.attendants.map((att, i) =>
        i === index ? { ...att, [field]: value } : att
      ),
    }));
  }

  function handleIlReset() {
    setIlRawInput('');
    setIlData(emptyIlData());
    setError('');
    setSuccessMsg('');
  }

  async function handleIlDownload() {
    if (!ilData.patientName.trim() || !ilData.passportNo.trim()) {
      setError('Please enter at least the Patient Name and Passport No.');
      return;
    }
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const pdfBytes = await generateIlPdf(ilData);
      const outName = `${ilData.patientName.trim()} ${ilData.passportNo.trim()} IL.pdf`;
      downloadPdf(pdfBytes, outName);
      setSuccessMsg(`Downloaded ${outName} successfully.`);
    } catch (err) {
      console.error(err);
      setError('Failed to generate Immigration Letter PDF. Make sure public/template.pdf exists.');
    } finally {
      setBusy(false);
    }
  }

  const outputFilename = `${(data?.patientPassport || 'OUTPUT').trim()} MN.pdf`;
  const ilOutputFilename =
    ilData.patientName.trim() && ilData.passportNo.trim()
      ? `${ilData.patientName.trim()} ${ilData.passportNo.trim()} IL.pdf`
      : '<Patient Name> <PassportNo> IL.pdf';
  const step = !data ? 1 : successMsg ? 3 : 2;

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-white to-slate-100 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-sm">
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                Medical Visa Letter Converter
              </h1>
              <p className="text-xs text-slate-500">
                Visa Invitation &amp; Immigration Letter Generator
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            100% Client-Side
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Mode Switcher Buttons */}
        <div className="mb-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => switchMode('visa')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              mode === 'visa'
                ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                : 'border-slate-300 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50/40'
            }`}
          >
            Visa Invitation Letter (AY to MN)
          </button>

          <button
            type="button"
            onClick={() => switchMode('immigration')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
              mode === 'immigration'
                ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                : 'border-slate-300 bg-white text-slate-700 hover:border-teal-400 hover:bg-teal-50/40'
            }`}
          >
            Immigration Letter
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                clipRule="evenodd"
              />
            </svg>
            <span>{successMsg}</span>
          </div>
        )}

        {/* VISA INVITATION LETTER MODE */}
        {mode === 'visa' && (
          <>
            <ol className="mb-8 grid grid-cols-3 gap-2 sm:gap-4">
              {[
                { num: 1, label: 'Upload AY.pdf' },
                { num: 2, label: 'Review & Edit' },
                { num: 3, label: 'Download MN.pdf' },
              ].map((item) => {
                const active = step >= item.num;
                return (
                  <li
                    key={item.num}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition sm:px-4 sm:text-sm ${
                      active
                        ? 'border-teal-200 bg-teal-50/70 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {item.num}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </li>
                );
              })}
            </ol>

            <label
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`group relative block cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-10 ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/70 ring-4 ring-teal-500/10'
                  : sourceFile
                  ? 'border-emerald-300 bg-emerald-50/40 hover:border-teal-400'
                  : 'border-slate-300 bg-white shadow-sm hover:border-teal-400 hover:bg-slate-50/60'
              }`}
            >
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 transition group-hover:bg-teal-100 group-hover:text-teal-700">
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z"
                  />
                </svg>
              </div>
              {sourceFile ? (
                <>
                  <p className="text-sm font-semibold text-slate-900">
                    Loaded: <span className="font-mono text-teal-700">{sourceFile}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click or drag another <span className="font-mono">AY.pdf</span> here to replace it
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-900 sm:text-base">
                    Drop your <span className="font-mono text-teal-700">{'<PassportNo> AY.pdf'}</span> here
                  </p>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    or click to browse from your device · files never leave your browser
                  </p>
                </>
              )}
            </label>

            {data && (
              <section className="mt-8 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Patient &amp; Appointment Details
                      </h2>
                      <p className="text-xs text-slate-500">
                        Review auto-extracted fields or adjust any value before downloading.
                      </p>
                    </div>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700">
                      Output: {outputFilename}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">File Reference No.</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.fileRef}
                        onChange={(e) => updateField('fileRef', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">
                        Generated on Date (DD/MM/YYYY)
                      </span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.generatedDate}
                        onChange={(e) => updateField('generatedDate', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">Patient Given Name</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.patientGiven}
                        onChange={(e) => updateField('patientGiven', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">Patient Surname</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.patientSurname}
                        onChange={(e) => updateField('patientSurname', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">Patient Passport No.</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 font-mono text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.patientPassport}
                        onChange={(e) => updateField('patientPassport', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">Doctor Name (exact)</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.doctorName}
                        onChange={(e) => updateField('doctorName', e.target.value)}
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-slate-600">Department</span>
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        value={data.department}
                        onChange={(e) => updateField('department', e.target.value)}
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Appointment Date</span>
                        <input
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          value={data.apptDate}
                          onChange={(e) => updateField('apptDate', e.target.value)}
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600">Appointment Time</span>
                        <input
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          value={data.apptTime}
                          onChange={(e) => updateField('apptTime', e.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 border-b border-slate-100 pb-3">
                    <h2 className="text-base font-semibold text-slate-900">Patient Attendants</h2>
                    <p className="text-xs text-slate-500">
                      All 3 rows appear on the letter. Empty rows automatically print as{' '}
                      <span className="font-mono font-semibold text-slate-700">N/A</span>.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {[0, 1, 2].map((i) => {
                      const att = data.attendants[i];
                      const isEmpty =
                        !att?.given.trim() && !att?.surname.trim() && !att?.passport.trim();
                      return (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">
                              Patient Attendant {i + 1}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                isEmpty
                                  ? 'bg-slate-200/70 text-slate-600'
                                  : 'bg-teal-100 text-teal-800'
                              }`}
                            >
                              {isEmpty ? 'Will print N/A' : 'Included'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                            <input
                              placeholder="Given Name"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                              value={att?.given ?? ''}
                              onChange={(e) => updateAttendant(i, 'given', e.target.value)}
                            />
                            <input
                              placeholder="Surname"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                              value={att?.surname ?? ''}
                              onChange={(e) => updateAttendant(i, 'surname', e.target.value)}
                            />
                            <input
                              placeholder="Passport No."
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                              value={att?.passport ?? ''}
                              onChange={(e) => updateAttendant(i, 'passport', e.target.value)}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Start Over
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDownload}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-teal-700 hover:to-emerald-700 focus:outline-none focus:ring-4 focus:ring-teal-500/25 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? 'Generating PDF...' : `Download ${outputFilename}`}
                  </button>
                </div>
              </section>
            )}
          </>
        )}

        {/* IMMIGRATION LETTER MODE */}
        {mode === 'immigration' && (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Quick Paste Immigration Letter Data
                </h2>
                <p className="text-xs text-slate-500">
                  Paste a row separated by tabs (from Excel/Sheets) to auto-fill the fields below.
                </p>
              </div>
              <textarea
                rows={2}
                placeholder={'SUBODH KUMAR DAS\tA03907475\tDR MRINMOY MITRA\tPULMONOLOGY\t23/12/2026'}
                value={ilRawInput}
                onChange={(e) => handleIlRawChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3.5 py-2.5 font-mono text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Immigration Letter Details
                  </h2>
                  <p className="text-xs text-slate-500">
                    Letter date defaults to today and can be edited before downloading.
                  </p>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700">
                  Output: {ilOutputFilename}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    Letter Date (DD/MM/YYYY)
                  </span>
                  <input
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    value={ilData.letterDate}
                    onChange={(e) => updateIlField('letterDate', e.target.value)}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Patient Name</span>
                  <input
                    placeholder="SUBODH KUMAR DAS"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    value={ilData.patientName}
                    onChange={(e) => updateIlField('patientName', e.target.value)}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Passport No.</span>
                  <input
                    placeholder="A03907475"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 font-mono text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    value={ilData.passportNo}
                    onChange={(e) => updateIlField('passportNo', e.target.value)}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Doctor Name (exact)</span>
                  <input
                    placeholder="DR MRINMOY MITRA"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    value={ilData.doctorName}
                    onChange={(e) => updateIlField('doctorName', e.target.value)}
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Department</span>
                  <input
                    placeholder="PULMONOLOGY"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    value={ilData.department}
                    onChange={(e) => updateIlField('department', e.target.value)}
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Appointment Date</span>
                    <input
                      placeholder="23/12/2026"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      value={ilData.apptDate}
                      onChange={(e) => updateIlField('apptDate', e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-600">Appointment Time</span>
                    <input
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      value={ilData.apptTime}
                      onChange={(e) => updateIlField('apptTime', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 border-b border-slate-100 pb-3">
                <h2 className="text-base font-semibold text-slate-900">
                  Patient Attendants (Optional)
                </h2>
                <p className="text-xs text-slate-500">
                  Leave blank to print{' '}
                  <span className="font-mono font-semibold text-slate-700">N/A</span>.
                </p>
              </div>

              <div className="space-y-3">
                {[0, 1, 2].map((i) => {
                  const att = ilData.attendants[i];
                  const isEmpty = !att?.name.trim() && !att?.passport.trim();
                  return (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700">
                          Patient Attendant {i + 1}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isEmpty
                              ? 'bg-slate-200/70 text-slate-600'
                              : 'bg-teal-100 text-teal-800'
                          }`}
                        >
                          {isEmpty ? 'Will print N/A' : 'Included'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <input
                          placeholder="Attendant Full Name (e.g., SOWROV DAS)"
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          value={att?.name ?? ''}
                          onChange={(e) => updateIlAttendant(i, 'name', e.target.value)}
                        />
                        <input
                          placeholder="Passport No. (e.g., A03879573)"
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm transition focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                          value={att?.passport ?? ''}
                          onChange={(e) => updateIlAttendant(i, 'passport', e.target.value)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handleIlReset}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Clear Form
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleIlDownload}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-teal-700 hover:to-emerald-700 focus:outline-none focus:ring-4 focus:ring-teal-500/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Generating PDF...' : `Download ${ilOutputFilename}`}
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200/80 bg-white/70">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>
            Built by{' '}
            <a
              href="https://github.com/asifs8"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-800 underline decoration-teal-500/50 underline-offset-2 transition hover:text-teal-700"
            >
              asifs8
            </a>{' '}
            · Medical Visa Letter Converter
          </p>
          <a
            href="https://github.com/asifs8"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2Z"
              />
            </svg>
            github.com/asifs8
          </a>
        </div>
      </footer>
    </div>
  );
}
