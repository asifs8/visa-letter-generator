export interface Attendant {
  given: string;
  surname: string;
  passport: string;
}

export interface VisaLetterData {
  fileRef: string;
  generatedDate: string; // DD/MM/YYYY
  apptDate: string; // DD/MM/YYYY
  apptTime: string; // e.g. 09:30 A.M.
  patientGiven: string;
  patientSurname: string;
  patientPassport: string;
  doctorName: string;
  department: string;
  attendants: Attendant[]; // up to 3
}
