import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { VisaLetterData } from './types';

/**
 * Generates <PassportNo> MN.pdf entirely in the browser using /public/template.pdf.
 * Coordinates are matched to the cleaned A4 template (595.30 x 841.89 pt).
 */
export async function generateMnPdf(data: VisaLetterData): Promise<Uint8Array> {
  const templateBytes = await fetch('/template.pdf').then((r) => {
    if (!r.ok) throw new Error('Could not load /template.pdf');
    return r.arrayBuffer();
  });

  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const black = rgb(0, 0, 0);
  const leftMargin = 84.0;
  const rightMargin = 511.3; // Matches "Mukundapur, Kolkata" right edge

  const drawRight = (text: string, y: number, size = 11.5) => {
    const width = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: rightMargin - width, y, size, font, color: black });
  };

  // Top-right header lines (flush right with "Mukundapur, Kolkata" at y=702.8)
  drawRight(`Ref. No: ${data.fileRef.trim()}`, 717.4, 11.5);
  drawRight(`Date: ${data.generatedDate.trim()}`, 688.1, 11.5);

  // Main body paragraph (between "Dear Sir/ Madam," y=564.4 and "Patient needs..." y=428.4)
  const patientName = `${data.patientGiven.trim()} ${data.patientSurname.trim()}`.trim();
  const bodyText =
    `This is to bring to your kind notice that patient name ${patientName} ` +
    `(Passport No: ${data.patientPassport.trim()}) needs to come for medical treatment ` +
    `under ${data.doctorName.trim()} (${data.department.trim()}) on ` +
    `${data.apptDate.trim()} at ${data.apptTime.trim()}`;

  page.drawText(bodyText, {
    x: leftMargin,
    y: 537.5,
    size: 10.5,
    lineHeight: 14.5,
    maxWidth: rightMargin - leftMargin,
    font,
    color: black,
  });

  // Always show 3 attendant rows; blank entries render as "N/A"
  const attendantYs = [483.7, 470.3, 456.8];
  for (let i = 0; i < 3; i++) {
    const att = data.attendants[i];
    const hasAtt = att && (att.given.trim() || att.surname.trim() || att.passport.trim());
    const value = hasAtt
      ? `${att.given.trim()} ${att.surname.trim()}`.trim() +
        ` (PP No: ${att.passport.trim()})`
      : 'N/A';

    page.drawText(`Patient Attendant ${i + 1}:`, {
      x: leftMargin,
      y: attendantYs[i],
      size: 10.5,
      font,
      color: black,
    });
    page.drawText(value, {
      x: 192.0,
      y: attendantYs[i],
      size: 10.5,
      font,
      color: black,
    });
  }

  return pdfDoc.save();
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
