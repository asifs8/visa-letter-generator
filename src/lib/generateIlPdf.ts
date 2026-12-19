import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface IlAttendant {
  name: string;
  passport: string;
}

export interface ImmigrationLetterData {
  letterDate: string; // DD/MM/YYYY
  patientName: string;
  passportNo: string;
  doctorName: string;
  department: string;
  apptDate: string; // DD/MM/YYYY
  apptTime: string; // e.g. 09:30 A.M.
  attendants: IlAttendant[]; // up to 3
}

/**
 * Generates "<Patient Name> <PassportNo> IL.pdf" in the browser
 * by reusing /public/template.pdf and replacing only the letter body.
 */
export async function generateIlPdf(data: ImmigrationLetterData): Promise<Uint8Array> {
  const templateBytes = await fetch('/template.pdf').then((r) => {
    if (!r.ok) throw new Error('Could not load /template.pdf');
    return r.arrayBuffer();
  });

  const pdfDoc = await PDFDocument.load(templateBytes);
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const black = rgb(0, 0, 0);
  const white = rgb(1, 1, 1);
  const pageWidth = page.getWidth();
  const leftMargin = 84.0;
  const rightMargin = 511.3;
  const maxWidth = rightMargin - leftMargin;

  // Mask middle body area ("To," at y=661.9 down to "NOTE:" at y=336.1)
  // Keeps logo, "Mukundapur, Kolkata", "Thank You", signature, stamp, NABH & footer intact.
  page.drawRectangle({
    x: 68,
    y: 328,
    width: 465,
    height: 365,
    color: white,
  });

  // Top-right Date (flush right beneath "Mukundapur, Kolkata" at y=702.8)
  const dateText = `Date: ${data.letterDate.trim()}`;
  const dateWidth = font.widthOfTextAtSize(dateText, 11.5);
  page.drawText(dateText, {
    x: rightMargin - dateWidth,
    y: 686.5,
    size: 11.5,
    font,
    color: black,
  });

  // Centered bold underlined heading: TO WHOM IT MAY CONCERN
  const heading = 'TO WHOM IT MAY CONCERN';
  const headingSize = 12;
  const headingWidth = fontBold.widthOfTextAtSize(heading, headingSize);
  const headingX = (pageWidth - headingWidth) / 2;
  const headingY = 644;
  page.drawText(heading, {
    x: headingX,
    y: headingY,
    size: headingSize,
    font: fontBold,
    color: black,
  });
  page.drawLine({
    start: { x: headingX, y: headingY - 2 },
    end: { x: headingX + headingWidth, y: headingY - 2 },
    thickness: 0.9,
    color: black,
  });

  // Salutation
  page.drawText('Dear Sir/ Madam,', {
    x: leftMargin,
    y: 610,
    size: 10.5,
    font,
    color: black,
  });

  // Body paragraph 1
  const p1 =
    `This is to bring to your kind notice that patient name ${data.patientName.trim()} ` +
    `(Passport No: ${data.passportNo.trim()}) would like to come for treatment at ` +
    `Manipal Hospitals, Kolkata. The appointment has been fixed under ` +
    `${data.doctorName.trim()} (${data.department.trim()}) on ` +
    `${data.apptDate.trim()} at ${data.apptTime.trim()}.`;

  page.drawText(p1, {
    x: leftMargin,
    y: 580,
    size: 10.5,
    lineHeight: 14.5,
    maxWidth,
    font,
    color: black,
  });

  // Patient Attendants 1-3 (empty entries render as N/A)
  const attYs = [526, 511.5, 497];
  for (let i = 0; i < 3; i++) {
    const att = data.attendants[i];
    const hasAtt = att && (att.name.trim() || att.passport.trim());
    const value = hasAtt
      ? `${att.name.trim()} (PP No: ${att.passport.trim()})`
      : 'N/A';

    page.drawText(`Patient Attendant ${i + 1}:`, {
      x: leftMargin,
      y: attYs[i],
      size: 10.5,
      font,
      color: black,
    });
    page.drawText(value, {
      x: 192.0,
      y: attYs[i],
      size: 10.5,
      font,
      color: black,
    });
  }

  // Body paragraph 2
  const p2 =
    'Patient needs to stay here for a minimum period of 4 weeks and may have to extend ' +
    'their Visa based on the post treatment recovery status.';
  page.drawText(p2, {
    x: leftMargin,
    y: 468,
    size: 10.5,
    lineHeight: 14.5,
    maxWidth,
    font,
    color: black,
  });

  // Body paragraph 3
  const p3 =
    'We therefore, kindly request you to carry out all necessary verification, checks, ' +
    'and formalities and do the needful to facilitate their visit to India at the earliest. ' +
    'We will follow all the necessary Covid 19 quarantine protocol set by the Government of India.';
  page.drawText(p3, {
    x: leftMargin,
    y: 428,
    size: 10.5,
    lineHeight: 14.5,
    maxWidth,
    font,
    color: black,
  });

  // NOTE line (NOTE: bold)
  const noteLabel = 'NOTE: ';
  const noteLabelWidth = fontBold.widthOfTextAtSize(noteLabel, 10.5);
  page.drawText(noteLabel, {
    x: leftMargin,
    y: 368,
    size: 10.5,
    font: fontBold,
    color: black,
  });
  page.drawText('Manipal Hospital appointment letters are non-chargeable.', {
    x: leftMargin + noteLabelWidth,
    y: 368,
    size: 10.5,
    font,
    color: black,
  });

  return pdfDoc.save();
}
