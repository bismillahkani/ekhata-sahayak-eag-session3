# Scripted replay of the demo on the mock portal

- Model: `scripted (no LLM)`
- SCRIPTED replay: the model's replies come from scripts/lib/scripted-model.js, not from an LLM. Tools, page and portal are real.

## 👤 User: Fill my e-Khata application from my saved details.

_Step 1: sent 1 messages (full history) to the model._

🧠 **Model:** First I'll read the form on the portal tab.

🔧 **read_page**
```json
{}
```

✅ **read_page result** (19 ms)
```json
{"url":"http://127.0.0.1:44637/","title":"ಇ-ಖಾತಾ ಅರ್ಜಿ – ನಮ್ಮ ನಗರ ಪಾಲಿಕೆ (ಅಣಕು ಪೋರ್ಟಲ್)","headings":["ನಮ್ಮ ನಗರ ಪಾಲಿಕೆ","ಇ-ಖಾತಾ ಅರ್ಜಿ (ಹೊಸ ಖಾತಾ ನೋಂದಣಿ)","ಅರ್ಜಿದಾರರ ವಿವರಗಳು","ಸ್ವತ್ತಿನ ವಿವರಗಳು","ಮಾಲೀಕತ್ವ ಮತ್ತು ದಾಖಲೆಗಳು","ಘೋಷಣೆ"],"notices_kn":["ಅಗತ್ಯ ದಾಖಲೆಗಳು: ನೋಂದಾಯಿತ ಕ್ರಯಪತ್ರ, ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ (ಫಾರಂ 15/16), ಇತ್ತೀಚಿನ ಆಸ್ತಿ ತೆರಿಗೆ ರಶೀದಿ, ಮಾಲೀಕರ ಭಾವಚಿತ್ರ. ಸ್ಥಳ ಪರಿಶೀಲನೆಯ ಸಮಯದಲ್ಲಿ ಮೂಲ ದಾಖಲೆಗಳನ್ನು ತೋರಿಸಬೇಕು.","* ಗುರುತಿನ ಕ್ಷೇತ್ರಗಳು ಕಡ್ಡಾಯ. ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ ನಂತರ ಬದಲಾವಣೆ ಸಾಧ್ಯವಿಲ್ಲ."],"form_found":true,"fields":[{"field_id":"fld01","label_kn":"ಅರ್ಜಿದಾರರ ಪೂರ್ಣ ಹೆಸರು","section_kn":"ಅರ್ಜಿದಾರರ ವಿವರಗಳು","kind":"text","required":true,"current_value":""},{"field_id":"fld02","label_kn":"ತಂದೆ / ಪತಿಯ ಹೆಸರು","section_kn":"ಅರ್ಜಿದಾರರ ವಿವರಗಳು","kind":"text","required":true,"current_value":""},{"field_id":"fld03","label_kn":"ಮೊಬೈಲ್ ಸಂಖ್ಯೆ","section_kn":"ಅರ್ಜಿದಾರರ ವಿವರಗಳು","kind":"tel","required":true,"format":"[6-9][0-9]{9}","hint_kn":"ಉದಾ: 9876543210","current_value":""},{"field_id":"fld04","label_kn":"ಇಮೇಲ್ ವಿಳಾಸ","section_kn":"ಅರ್ಜಿದಾರರ ವಿವರಗಳು","kind":"email","required":false,"current_value":""},{"field_id":"fld05","label_kn":"ಆಸ್ತಿಯ ವಿಧ","section_kn":"ಸ್ವತ್ತಿನ ವಿವರಗಳು","kind":"select","required":true,"op …
```

_Step 2: sent 3 messages (full history) to the model._

🧠 **Model:** It's a new e-Khata application with 16 fields and a declaration. Let me check the legal terms in the glossary.

🔧 **lookup_terms**
```json
{"terms":["ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ","ಕ್ರಯಪತ್ರ","ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ (ಪಿಐಡಿ)","ಸ್ವಾಧೀನದ ವಿಧಾನ","ಘೋಷಣೆ","ವಲಯ"]}
```

✅ **lookup_terms result** (0 ms)
```json
{"results":[{"term":"ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ","found":true,"match":"exact","glossary_term":"ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ","english":"Encumbrance Certificate (EC)","explanation":"A certificate from the Sub-Registrar listing loans or legal claims registered against the property. Form 15 lists transactions; Form 16 says there are none."},{"term":"ಕ್ರಯಪತ್ರ","found":true,"match":"exact","glossary_term":"ಕ್ರಯಪತ್ರ","english":"Sale deed","explanation":"The registered document that transferred ownership to the buyer."},{"term":"ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ (ಪಿಐಡಿ)","found":true,"match":"partial","glossary_term":"ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ","english":"Property ID (PID)","explanation":"The property's identification number in the corporation's records. It is printed on the property tax receipt."},{"term":"ಸ್ವಾಧೀನದ ವಿಧಾನ","found":true,"match":"partial","glossary_term":"ಸ್ವಾಧೀನ","english":"Acquisition / possession","explanation":"How the owner came to own the property."},{"term":"ಘೋಷಣೆ","found":true,"match":"exact","glossary_term":"ಘೋಷಣೆ","english":"Declaration","explanation":"A statement the applicant makes that the information is true. Only the applicant should tick it."},{"term":"ವಲಯ","found":true,"match":"exact","glossary_t …
```

_Step 3: sent 5 messages (full history) to the model._

🧠 **Model:** Now I'll put English labels next to the Kannada ones.

🔧 **show_english_labels**
```json
{"labels":[{"field_id":"fld01","english":"Applicant's full name"},{"field_id":"fld02","english":"Father's / husband's name"},{"field_id":"fld03","english":"Mobile number"},{"field_id":"fld04","english":"Email address"},{"field_id":"fld05","english":"Property type"},{"field_id":"fld06","english":"Zone"},{"field_id":"fld07","english":"Ward number"},{"field_id":"fld08","english":"Property ID (PID)"},{"field_id":"fld09","english":"Full property address"},{"field_id":"fld10","english":"Site area (sq ft)"},{"field_id":"fld11","english":"Built-up area (sq ft)"},{"field_id":"fld12","english":"How the property was acquired"},{"field_id":"fld13","english":"Registered sale deed number"},{"field_id":"fld14","english":"Sale deed registration date"},{"field_id":"fld15","english":"Latest property tax receipt number"},{"field_id":"fld16","english":"Electricity meter RR number"},{"field_id":"decl01","english":"Declaration (you tick this)"}]}
```

✅ **show_english_labels result** (5 ms)
```json
{"labelled":["fld01","fld02","fld03","fld04","fld05","fld06","fld07","fld08","fld09","fld10","fld11","fld12","fld13","fld14","fld15","fld16","decl01"],"unknown":[]}
```

_Step 4: sent 7 messages (full history) to the model._

🧠 **Model:** Next, your saved property details.

🔧 **get_owner_profile**
```json
{}
```

✅ **get_owner_profile result** (0 ms)
```json
{"profile":{"_note":"Fake demo data. Replace with your own details on the Options page.","owner_name":"Ananya Rao","father_or_husband_name":"Suresh Rao","mobile":"9876543210","email":"ananya.demo@example.com","property_type":"Independent house","zone":"Mahadevapura","ward_number":85,"property_id_pid":"085-12-0345","property_address":"No. 12, 3rd Cross, Demo Layout, Whitefield, Bengaluru 560066","site_area_sqft":1200,"built_up_area_sqft":1800,"how_acquired":"Bought it (registered sale deed)","sale_deed_number":"WFD-1-04567-2024-25","sale_deed_date":"14 August 2024","latest_tax_receipt_number":"PT-2025-778812","electricity_rr_number":"MDP-4421-77"}}
```

_Step 5: sent 9 messages (full history) to the model._

🧠 **Model:** Filling the form. Independent house is P2 (ಸ್ವತಂತ್ರ ಮನೆ) and bought by sale is A1 (ಕ್ರಯ).

🔧 **fill_fields**
```json
{"values":[{"field_id":"fld01","value":"Ananya Rao"},{"field_id":"fld02","value":"Suresh Rao"},{"field_id":"fld03","value":"9876543210"},{"field_id":"fld04","value":"ananya.demo@example.com"},{"field_id":"fld05","value":"P2"},{"field_id":"fld06","value":"Mahadevapura"},{"field_id":"fld07","value":"85"},{"field_id":"fld08","value":"085-12-0345"},{"field_id":"fld09","value":"No. 12, 3rd Cross, Demo Layout, Whitefield, Bengaluru 560066"},{"field_id":"fld10","value":"1200"},{"field_id":"fld11","value":"1800"},{"field_id":"fld12","value":"A1"},{"field_id":"fld13","value":"WFD-1-04567-2024-25"},{"field_id":"fld14","value":"14 August 2024"},{"field_id":"fld15","value":"PT-2025-778812"},{"field_id":"fld16","value":"MDP-4421-77"}]}
```

✅ **fill_fields result** (6 ms)
```json
{"filled":[{"field_id":"fld01","value":"Ananya Rao"},{"field_id":"fld02","value":"Suresh Rao"},{"field_id":"fld03","value":"9876543210"},{"field_id":"fld04","value":"ananya.demo@example.com"},{"field_id":"fld05","value":"P2"},{"field_id":"fld07","value":"85"},{"field_id":"fld08","value":"085-12-0345"},{"field_id":"fld09","value":"No. 12, 3rd Cross, Demo Layout, Whitefield, Bengaluru 560066"},{"field_id":"fld10","value":"1200"},{"field_id":"fld11","value":"1800"},{"field_id":"fld12","value":"A1"},{"field_id":"fld13","value":"WFD-1-04567-2024-25"},{"field_id":"fld15","value":"PT-2025-778812"},{"field_id":"fld16","value":"MDP-4421-77"}],"failed":[{"field_id":"fld06","error":"\"Mahadevapura\" is not an option. Use one of these option values: Z1 (ಪೂರ್ವ), Z2 (ಪಶ್ಚಿಮ), Z3 (ದಕ್ಷಿಣ), Z4 (ಮಹದೇವಪುರ), Z5 (ಯಲಹಂಕ), Z6 (ಬೊಮ್ಮನಹಳ್ಳಿ), Z7 (ರಾಜರಾಜೇಶ್ವರಿ ನಗರ), Z8 (ದಾಸರಹಳ್ಳಿ)."},{"field_id":"fld14","error":"\"14 August 2024\" is not a valid date. Use YYYY-MM-DD, for example 2024-08-14."}],"next_step":"Fix the failed fields using each error and call fill_fields again with only those fields."}
```

_Step 6: sent 11 messages (full history) to the model._

🧠 **Model:** Two fields failed: the zone needs the option value, and the date must be YYYY-MM-DD. Mahadevapura is Z4 (ಮಹದೇವಪುರ).

🔧 **fill_fields**
```json
{"values":[{"field_id":"fld06","value":"Z4"},{"field_id":"fld14","value":"2024-08-14"}]}
```

✅ **fill_fields result** (1 ms)
```json
{"filled":[{"field_id":"fld06","value":"Z4"},{"field_id":"fld14","value":"2024-08-14"}],"failed":[]}
```

_Step 7: sent 13 messages (full history) to the model._

🧠 **Model:** All fields are filled. I'll check whether it's ready to submit.

🔧 **submit_application**
```json
{"summary":"e-Khata application for Ananya Rao (father: Suresh Rao), mobile 9876543210. Independent house in Mahadevapura zone, ward 85, PID 085-12-0345, No. 12, 3rd Cross, Demo Layout, Whitefield. Site 1200 sq ft, built-up 1800 sq ft. Bought by registered sale deed WFD-1-04567-2024-25 dated 14 Aug 2024. Tax receipt PT-2025-778812, RR number MDP-4421-77."}
```

❌ **submit_application error**
```json
{"error":"The declaration (decl01) is not ticked. Only the applicant may tick it. Tell the user in English what it says, ask them to tick it on the page themselves, and call submit_application again when they say it is done. Kannada text: ಮೇಲೆ ನೀಡಿರುವ ಎಲ್ಲಾ ಮಾಹಿತಿ ನನ್ನ ಅರಿವಿನ ಪ್ರಕಾರ ಸತ್ಯವಾಗಿದೆ ಎಂದು ನಾನು ಘೋಷಿಸುತ್ತೇನೆ. ತಪ್ಪು ಮಾಹಿತಿ ನೀಡಿದರೆ ಅರ್ಜಿ ತಿರಸ್ಕೃತವಾಗುತ್ತದೆ."}
```

_Step 8: sent 15 messages (full history) to the model._

💬 **Answer:** I've filled all 16 fields from your saved details and put English labels on the form. Two needed a second try (zone and deed date), and both are fixed now.

One step is yours: the declaration at the bottom (ಘೋಷಣೆ). It says: "I declare that all the information above is true to the best of my knowledge. If false information is given, the application will be rejected." Please read it, tick the box yourself, and tell me when to submit.

🖐️ **User action:** The user read the declaration and ticked it on the page.

## 👤 User: I've read the declaration and ticked it. Please submit.

_Step 1: sent 17 messages (full history) to the model._

🧠 **Model:** You've ticked the declaration, so I'll show you the summary to confirm.

🔧 **submit_application**
```json
{"summary":"e-Khata application for Ananya Rao (father: Suresh Rao), mobile 9876543210. Independent house in Mahadevapura zone, ward 85, PID 085-12-0345, No. 12, 3rd Cross, Demo Layout, Whitefield. Site 1200 sq ft, built-up 1800 sq ft. Bought by registered sale deed WFD-1-04567-2024-25 dated 14 Aug 2024. Tax receipt PT-2025-778812, RR number MDP-4421-77."}
```

🖐️ **User pressed:** submit

✅ **submit_application result** (159 ms)
```json
{"submitted":true,"application_number":"EK-2026-004501"}
```

_Step 2: sent 19 messages (full history) to the model._

🧠 **Model:** Submitted as EK-2026-004501. I'll start watching its status.

🔧 **watch_status**
```json
{"application_number":"EK-2026-004501","every_minutes":0.5}
```

✅ **watch_status result** (3 ms)
```json
{"watching":true,"every_minutes":0.5,"current_stage":"Application received","step":1,"total_steps":5,"next_check_in_minutes":0.5}
```

_Step 3: sent 21 messages (full history) to the model._

💬 **Answer:** Done. Your application number is EK-2026-004501. Keep it safe; it's on the acknowledgement on the page.

It's at step 1 of 5, application received. I'm checking every 30 seconds and you'll get a notification each time the stage changes, until it's approved.

🖐️ **User action:** About a minute later.

## 👤 User: What's the status of my application now?

_Step 1: sent 23 messages (full history) to the model._

🔧 **check_status**
```json
{"application_number":"EK-2026-004501"}
```

✅ **check_status result** (3 ms)
```json
{"application_number":"EK-2026-004501","stage_code":"DOC_VERIFICATION","status_kn":"ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ","remarks_kn":"ಕ್ರಯಪತ್ರ ಮತ್ತು ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ.","step":2,"total_steps":5,"final":false,"updated_at":"2026-12-23T12:00:40.000Z","history":[{"stage_code":"RECEIVED","status_kn":"ಅರ್ಜಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ","at":"2026-12-23T12:00:00.000Z"},{"stage_code":"DOC_VERIFICATION","status_kn":"ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ","at":"2026-12-23T12:00:40.000Z"}],"stage_en":"Documents being verified"}
```

_Step 2: sent 25 messages (full history) to the model._

🧠 **Model:** Let me check the Kannada status words.

🔧 **lookup_terms**
```json
{"terms":["ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ","ಮೂಲ ದಾಖಲೆಗಳು"]}
```

✅ **lookup_terms result** (0 ms)
```json
{"results":[{"term":"ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ","found":true,"match":"partial","glossary_term":"ಪರಿಶೀಲನೆ","english":"Verification","explanation":"Checking documents or details."},{"term":"ಮೂಲ ದಾಖಲೆಗಳು","found":false,"hint":"Not in the glossary. Translate it yourself and tell the user it is your own translation."}]}
```

_Step 3: sent 27 messages (full history) to the model._

💬 **Answer:** EK-2026-004501 is at step 2 of 5: documents being verified (ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ).

The portal's remark says the papers are being checked. Next comes a site visit by the revenue officer, so keep the original sale deed, encumbrance certificate and tax receipt ready.

## Tools used per request

| Request | Tools, in order |
|---|---|
| Fill my e-Khata application from my saved details. | read_page → lookup_terms → show_english_labels → get_owner_profile → fill_fields → fill_fields → submit_application |
| I've read the declaration and ticked it. Please submit. | submit_application → watch_status |
| What's the status of my application now? | check_status → lookup_terms |
