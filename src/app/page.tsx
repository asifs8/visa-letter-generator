'use client';

import { useState } from 'react';
import { parseAyPdf } from '@/lib/parseAyPdf';
import { downloadPdf, generateMnPdf } from '@/lib/generateMnPdf';
import type { Attendant, VisaLetterData } from '@/lib/types';

export default function HomePage() {
  const [data, setData] = useState<VisaLetterData | null>(null);
  const [sourceFile, setSourceFile] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    setSourceFile(file.name);
    try {
      const parsed = await parseAyPdf(file);
      setData(parsed);
    } catch (err) {
      console.error(err);
      setError('Could not read this PDF. Please upload a valid text-based AY PDF.');
    } finally {
      setBusy(false);
    }
  }

  function updateField<K extends keyof VisaLetterData>(key: K, value: VisaLetterData[K]) {
    if (!data) return;
    setData({ ...data, [key]: value });
  }

  function updateAttendant(index: number, field: keyof Attendant, value: string) {
    if (!data) return;
    const next = data.attendants.map((att, i) =>
      i === index ? { ...att, [field]: value } : att
    );
    setData({ ...data, attendants: next });
  }

  async function handleDownload() {
    if (!data) return;
    setError('');
    setBusy(true);
    try {
      const pdfBytes = await generateMnPdf(data);
      const outName = `${(data.patientPassport || 'OUTPUT').trim()} MN.pdf`;
      downloadPdf(pdfBytes, outName);
    } catch (err) {
      console.error(err);
      setError('Failed to generate MN PDF. Make sure public/template.pdf exists.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Medical Visa Letter Converter
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload an <span className="font-mono">AY.pdf</span> to extract patient details and
          generate <span className="font-mono">&lt;PassportNo&gt; MN.pdf</span> locally in your
          browser—nothing is uploaded to a server.
        </p>
      </div>

      <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition hover:border-teal-500">
        <input
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="text-sm font-medium text-slate-800">
          {sourceFile ? `Loaded: ${sourceFile}` : 'Click to upload <PassportNo> AY.pdf'}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          PDF files only · processed 100% client-side
        </div>
      </label>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Review &amp; Edit Before Download
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">Ref. No.</label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.fileRef}
                onChange={(e) => updateField('fileRef', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Generated on Date (DD/MM/YYYY)
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.generatedDate}
                onChange={(e) => updateField('generatedDate', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Patient Given Name
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.patientGiven}
                onChange={(e) => updateField('patientGiven', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Patient Surname
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.patientSurname}
                onChange={(e) => updateField('patientSurname', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Patient Passport No.
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.patientPassport}
                onChange={(e) => updateField('patientPassport', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Doctor Name (exact)
              </label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.doctorName}
                onChange={(e) => updateField('doctorName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Department</label>
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={data.department}
                onChange={(e) => updateField('department', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Appt. Date
                </label>
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  value={data.apptDate}
                  onChange={(e) => updateField('apptDate', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Appt. Time
                </label>
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  value={data.apptTime}
                  onChange={(e) => updateField('apptTime', e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="mb-2 text-sm font-semibold text-slate-800">
              Patient Attendants (blank rows become N/A)
            </h3>
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    placeholder={`Attendant ${i + 1} Given Name`}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={data.attendants[i]?.given ?? ''}
                    onChange={(e) => updateAttendant(i, 'given', e.target.value)}
                  />
                  <input
                    placeholder={`Attendant ${i + 1} Surname`}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={data.attendants[i]?.surname ?? ''}
                    onChange={(e) => updateAttendant(i, 'surname', e.target.value)}
                  />
                  <input
                    placeholder={`Attendant ${i + 1} Passport No.`}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                    value={data.attendants[i]?.passport ?? ''}
                    onChange={(e) => updateAttendant(i, 'passport', e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleDownload}
              className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              {busy
                ? 'Generating...'
                : `Download ${(data.patientPassport || 'OUTPUT').trim()} MN.pdf`}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
