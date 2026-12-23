// A small offline glossary of Kannada civic and property terms that show up
// on e-Khata forms. The agent looks terms up here before explaining them, so
// the legal words come from a fixed list and not from the model's guess.

export const GLOSSARY = [
  { kn: "ಖಾತಾ", en: "Khata", explain: "The property's account in the city corporation's records. It names the owner for property tax and is needed to sell, mortgage or get building approval." },
  { kn: "ಇ-ಖಾತಾ", en: "e-Khata", explain: "The digital Khata certificate issued online." },
  { kn: "ಅರ್ಜಿ", en: "Application", explain: "The request being filed." },
  { kn: "ಅರ್ಜಿದಾರ", en: "Applicant", explain: "The person filing the application, usually the owner." },
  { kn: "ಆಸ್ತಿ", en: "Property", explain: "Land or building." },
  { kn: "ಸ್ವತ್ತು", en: "Property (asset)", explain: "Another word for the property being registered." },
  { kn: "ನಿವೇಶನ", en: "Site / plot", explain: "A plot of land. ಖಾಲಿ ನಿವೇಶನ is a vacant plot with no building." },
  { kn: "ಸ್ವತಂತ್ರ ಮನೆ", en: "Independent house", explain: "A standalone house on its own plot." },
  { kn: "ವಿಸ್ತೀರ್ಣ", en: "Area", explain: "Size of the plot or building." },
  { kn: "ಚದರ ಅಡಿ", en: "Square feet", explain: "Unit of area." },
  { kn: "ನಿರ್ಮಿತ ವಿಸ್ತೀರ್ಣ", en: "Built-up area", explain: "Total floor area of the building, across all floors." },
  { kn: "ವಲಯ", en: "Zone", explain: "The city corporation's administrative zone the property falls in." },
  { kn: "ವಾರ್ಡ್", en: "Ward", explain: "The smaller administrative area inside a zone, identified by a number." },
  { kn: "ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ", en: "Property ID (PID)", explain: "The property's identification number in the corporation's records. It is printed on the property tax receipt." },
  { kn: "ಪಿಐಡಿ", en: "PID", explain: "Property Identification number." },
  { kn: "ಸ್ವಾಧೀನ", en: "Acquisition / possession", explain: "How the owner came to own the property." },
  { kn: "ಕ್ರಯ", en: "Purchase (sale)", explain: "The owner bought the property." },
  { kn: "ಕ್ರಯಪತ್ರ", en: "Sale deed", explain: "The registered document that transferred ownership to the buyer." },
  { kn: "ದಾನ", en: "Gift", explain: "The property was received as a gift, through a registered gift deed." },
  { kn: "ಪಿತ್ರಾರ್ಜಿತ", en: "Inherited", explain: "The property came from parents or ancestors." },
  { kn: "ವಿಭಾಗ", en: "Partition", explain: "A family property was divided among members by a partition deed." },
  { kn: "ನೋಂದಣಿ", en: "Registration", explain: "Recording a document at the Sub-Registrar's office." },
  { kn: "ನೋಂದಾಯಿತ", en: "Registered", explain: "Recorded with the Sub-Registrar." },
  { kn: "ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ", en: "Encumbrance Certificate (EC)", explain: "A certificate from the Sub-Registrar listing loans or legal claims registered against the property. Form 15 lists transactions; Form 16 says there are none." },
  { kn: "ಆಸ್ತಿ ತೆರಿಗೆ", en: "Property tax", explain: "Annual tax paid to the city corporation." },
  { kn: "ರಶೀದಿ", en: "Receipt", explain: "Proof of payment." },
  { kn: "ಆರ್.ಆರ್. ಸಂಖ್ಯೆ", en: "RR number", explain: "The electricity meter's revenue register number, printed on the power bill." },
  { kn: "ಭಾವಚಿತ್ರ", en: "Photograph", explain: "A photo of the owner." },
  { kn: "ಘೋಷಣೆ", en: "Declaration", explain: "A statement the applicant makes that the information is true. Only the applicant should tick it." },
  { kn: "ಕಡ್ಡಾಯ", en: "Mandatory", explain: "Must be filled in." },
  { kn: "ಸಲ್ಲಿಸಿ", en: "Submit", explain: "Send the application." },
  { kn: "ಕಂದಾಯ", en: "Revenue", explain: "The department that handles property records and tax." },
  { kn: "ಕಂದಾಯ ಅಧಿಕಾರಿ", en: "Revenue Officer", explain: "The official who verifies the property, often by visiting it." },
  { kn: "ಸಹಾಯಕ ಕಂದಾಯ ಅಧಿಕಾರಿ", en: "Assistant Revenue Officer (ARO)", explain: "The official who gives final approval for the Khata." },
  { kn: "ಸ್ಥಳ ಪರಿಶೀಲನೆ", en: "Site inspection", explain: "An official visits the property to check it matches the application." },
  { kn: "ಪರಿಶೀಲನೆ", en: "Verification", explain: "Checking documents or details." },
  { kn: "ಅನುಮೋದನೆ", en: "Approval", explain: "Final sign-off." },
  { kn: "ಬಾಕಿ", en: "Pending", explain: "Still waiting." },
  { kn: "ತಿರಸ್ಕೃತ", en: "Rejected", explain: "The application was turned down." },
  { kn: "ಮಾಲೀಕ", en: "Owner", explain: "The person who owns the property." },
];

const norm = (s) => String(s).normalize("NFC").replace(/[\s.()*:,-]+/g, "").trim();
const INDEX = new Map(GLOSSARY.map((g) => [norm(g.kn), g]));

/** Exact match first, then the longest glossary entry contained in the term. */
export function lookupTerm(term) {
  const key = norm(term);
  if (!key) return null;
  const exact = INDEX.get(key);
  if (exact) return { match: "exact", ...exact };
  let best = null;
  for (const g of GLOSSARY) {
    const k = norm(g.kn);
    if (key.includes(k) && (!best || k.length > norm(best.kn).length)) best = g;
  }
  return best ? { match: "partial", ...best } : null;
}
