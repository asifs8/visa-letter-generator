import type { Attendant, VisaLetterData } from './types';

function addDaysDDMMYYYY(ddmmyyyy: string, days: number): string {
  const m = ddmmyyyy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return ddmmyyyy;
  const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  dt.setDate(dt.getDate() + days);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function extractFieldsFromAyText(raw: string): VisaLetterData {
  const text = raw.replace(/\r/g, ' ').replace(/\s+/g, ' ').trim();

  const fileRef =
    text.match(/File Reference No\.?:\s*([A-Z0-9]+)/i)?.[1]?.trim() ?? '';

  const generatedDate =
    text.match(/Generated on:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]?.trim() ?? '';

  // Patient block: between "Surname" (before "Address in Native Country")
  const patientSection =
    text.match(/Surname\s+(.+?)\s+Gender\s+\w+\s+Date of Birth\s+\d{2}\/\d{2}\/\d{4}\s+Nationality\s+[A-Z ]+\s+Passport No\.\s*([A-Z0-9]+)/i);

  let patientSurname = '';
  let patientGiven = '';
  let patientPassport = '';
  if (patientSection) {
    const namePart = patientSection[1].trim();
    const splitName = namePart.match(/^(.+?)\s+Given name\s+(.+)$/i);
    if (splitName) {
      patientSurname = splitName[1].trim();
      patientGiven = splitName[2].trim();
    }
    patientPassport = patientSection[2].trim();
  }

  // Doctor & Department (exact text from AY.pdf)
  const docMatch = text.match(
    /Name of Doctor\s+(.+?)\s+Department\s+(.+?)\s+Cost of Treatment/i
  );
  const doctorName = docMatch?.[1]?.trim() ?? '';
  const department = docMatch?.[2]?.trim() ?? '';

  // Attendants (Sr No. 1, 2, 3...)
  const attendants: Attendant[] = [];
  const attStartIdx = text.search(/Sr No\.\s*1/i);
  if (attStartIdx !== -1) {
    const attText = text.slice(attStartIdx);
    const blocks = attText.split(/Sr No\.\s*\d+/i).slice(1);
    for (const block of blocks) {
      if (attendants.length >= 3) break;
      const sMatch = block.match(/Surname\s+(.+?)\s+Given Name\s+(.+?)\s+Gender/i);
      const pMatch = block.match(/Passport No\.\s*([A-Z0-9]+)/i);
      if (sMatch && pMatch) {
        attendants.push({
          surname: sMatch[1].trim(),
          given: sMatch[2].trim(),
          passport: pMatch[1].trim(),
        });
      }
    }
  }

  while (attendants.length < 3) {
    attendants.push({ given: '', surname: '', passport: '' });
  }

  return {
    fileRef,
    generatedDate,
    apptDate: generatedDate ? addDaysDDMMYYYY(generatedDate, 30) : '',
    apptTime: '09:30 A.M.',
    patientGiven,
    patientSurname,
    patientPassport,
    doctorName,
    department,
    attendants,
  };
}

export async function parseAyPdf(file: File): Promise<VisaLetterData> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageStr = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    fullText += ' ' + pageStr;
  }

  return extractFieldsFromAyText(fullText);
}
