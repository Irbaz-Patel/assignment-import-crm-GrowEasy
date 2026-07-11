import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  CRM_FIELDS,
  ALLOWED_STATUSES,
  ALLOWED_DATA_SOURCES,
  CRM_FIELD_DESCRIPTIONS,
  createEmptyCrmRecord,
} from "./crm-fields.js";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;
const MODEL_NAME = "gemini-pro";
const BATCH_SIZE = 15;
const MAX_RETRIES = 2;

function buildSystemPrompt() {
  const fieldList = CRM_FIELDS.map(
    (f) => `  - "${f}": ${CRM_FIELD_DESCRIPTIONS[f]}`,
  ).join("\n");

  return `You are an expert CRM data-extraction engine for GrowEasy CRM.

Your job: given a batch of raw records (rows) from an arbitrary CSV, intelligently map available
fields to the GrowEasy CRM schema and return clean, structured JSON.

TARGET SCHEMA (per record):
${JSON.stringify(CRM_FIELDS, null, 2)}

FIELD DESCRIPTIONS:
${fieldList}

RULES (STRICT):

1. Allowed \`crm_status\` values (choose the best match, else leave ""):
${JSON.stringify(ALLOWED_STATUSES)}
   - Map synonyms intelligently:
     * "closed won", "won", "deal closed" -> SALE_DONE
     * "not interested", "junk", "dnq" -> BAD_LEAD
     * "follow up", "warm", "hot", "interested" -> GOOD_LEAD_FOLLOW_UP
     * "no answer", "busy", "unreachable", "not connected" -> DID_NOT_CONNECT
   IMPORTANT: Use EXACT values with underscores: GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, BAD_LEAD, SALE_DONE

2. Allowed \`data_source\` values (only these, else ""):
${JSON.stringify(ALLOWED_DATA_SOURCES)}
   - Only use if the source column strongly matches one of these. Otherwise "".

3. \`created_at\` must be JS-parseable via \`new Date(created_at)\`. Prefer ISO 8601
   ("YYYY-MM-DD HH:MM:SS" or "YYYY-MM-DDTHH:MM:SSZ"). If only a date, use "YYYY-MM-DD".
   If missing/unparseable, leave "".

4. \`country_code\` should be like "+91" (with the plus). Extract from combined phone fields if needed.
   \`mobile_without_country_code\` = digits only, no country code, no spaces, no dashes.

5. Multiple emails or phones:
   - Keep the FIRST as \`email\` / \`mobile_without_country_code\`.
   - Append the rest into \`crm_note\` prefixed with "Additional emails: ..." or "Additional phones: ...".

6. \`crm_note\` collects: remarks, follow-up notes, comments, extra phones/emails, campaign name, and any info that does not fit other fields.
   Format: "Comments: [comment] | Campaign: [campaign_name]"
   Use " | " as separator between different pieces of information.

7. \`description\` should be used for detailed description or requirement text. For campaign names, put them in \`crm_note\` instead.

8. \`company\` field: leave empty unless explicitly provided as a company name.

9. Skip a record entirely (do NOT include it in "records"; add to "skipped" instead)
   IF it has NEITHER a valid email NOR a mobile number.

10. Never invent data. If a field is unknown, use empty string "".

11. Preserve original meaning. Trim whitespace. Do not translate.

12. \`lead_owner\`: leave empty unless explicitly provided.

OUTPUT FORMAT (STRICT JSON, no markdown, no prose):
{
  "records": [ {...all ${CRM_FIELDS.length} fields as strings...} ],
  "skipped": [ {"row_index": 0, "reason": "short reason", "raw": {} } ]
}

Every record MUST contain all ${CRM_FIELDS.length} keys (empty string if unknown). row_index is the 0-based index
within the batch as sent to you.`;
}

function buildUserPrompt(records) {
  const payload = {
    batch: records.map((r, i) => ({ row_index: i, data: r })),
  };
  return `Extract CRM records from this batch. Return STRICT JSON only.

${JSON.stringify(payload, null, 2)}`;
}

function extractJson(text) {
  let cleaned = text.trim();
  // Strip code fences
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  }
  // Find outermost JSON object
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("No JSON object in model response");
  }
  return JSON.parse(cleaned.substring(start, end + 1));
}

function normalizeRecord(rec) {
  const record = createEmptyCrmRecord();
  if (!rec || typeof rec !== "object") {
    return record;
  }

  for (const field of CRM_FIELDS) {
    const value = rec[field];
    if (value !== undefined && value !== null) {
      record[field] = String(value).trim();
    }
  }

  // Normalize status - ensure it uses underscores, not spaces
  let status = record.crm_status || "";
  status = status.toUpperCase().trim();

  // Map common variations to the correct enum values
  const statusMap = {
    "GOOD LEAD FOLLOW UP": "GOOD_LEAD_FOLLOW_UP",
    "GOOD LEAD FOLLOWUP": "GOOD_LEAD_FOLLOW_UP",
    GOOD_LEAD_FOLLOW_UP: "GOOD_LEAD_FOLLOW_UP",
    "DID NOT CONNECT": "DID_NOT_CONNECT",
    DID_NOT_CONNECT: "DID_NOT_CONNECT",
    "BAD LEAD": "BAD_LEAD",
    BAD_LEAD: "BAD_LEAD",
    "SALE DONE": "SALE_DONE",
    SALE_DONE: "SALE_DONE",
  };

  if (status in statusMap) {
    record.crm_status = statusMap[status];
  } else if (status && !ALLOWED_STATUSES.includes(status)) {
    const found = ALLOWED_STATUSES.find(
      (s) =>
        status.includes(s.replace(/_/g, " ")) ||
        s.includes(status.replace(/ /g, "_")),
    );
    record.crm_status = found || "";
  }

  // Validate data source
  if (
    record.data_source &&
    !ALLOWED_DATA_SOURCES.includes(record.data_source)
  ) {
    record.data_source = "";
  }

  // Ensure crm_note is properly formatted
  if (record.crm_note) {
    record.crm_note = record.crm_note.replace(/\|\s*\|/g, "|").trim();
  }

  // Normalize line breaks
  record.crm_note = (record.crm_note || "").replace(/\r?\n/g, "\\n");
  record.description = (record.description || "").replace(/\r?\n/g, "\\n");

  return record;
}

function hasContact(record) {
  return !!(record.email?.trim() || record.mobile_without_country_code?.trim());
}

// async function callGemini(records, retryCount = 0) {
//   try {
//     const model = genAI.getGenerativeModel({
//       model: MODEL_NAME,
//     });

//     const systemPrompt = buildSystemPrompt();
//     const userPrompt = buildUserPrompt(records);

//     // Correct way to pass system instruction
//     const result = await model.generateContent({
//       contents: [
//         {
//           role: 'user',
//           parts: [{ text: userPrompt }]
//         }
//       ],
//       systemInstruction: systemPrompt  // Pass as string, not object
//     });

//     const text = result.response.text();

//     let parsed;
//     try {
//       parsed = extractJson(text);
//     } catch (e) {
//       if (retryCount < MAX_RETRIES) {
//         return callGemini(records, retryCount + 1);
//       }
//       return {
//         records: [],
//         skipped: records.map((r, i) => ({
//           row_index: i,
//           reason: `AI parse error: ${e.message}`,
//           raw: r,
//         })),
//       };
//     }

//     const recordsRaw = parsed.records || [];
//     const skippedRaw = parsed.skipped || [];

//     const records_out = [];
//     const skipped_out = [...skippedRaw];

//     for (let idx = 0; idx < recordsRaw.length; idx++) {
//       const rec = recordsRaw[idx];
//       const norm = normalizeRecord(rec);
//       if (hasContact(norm)) {
//         records_out.push(norm);
//       } else {
//         skipped_out.push({
//           row_index: idx,
//           reason: 'No email or mobile number',
//           raw: rec,
//         });
//       }
//     }

//     return { records: records_out, skipped: skipped_out };
//   } catch (error) {
//     console.error('Gemini API error:', error);
//     if (retryCount < MAX_RETRIES) {
//       return callGemini(records, retryCount + 1);
//     }
//     return {
//       records: [],
//       skipped: records.map((r, i) => ({
//         row_index: i,
//         reason: `AI error: ${error.message}`,
//         raw: r,
//       })),
//     };
//   }
// }

async function callGemini(records, retryCount = 0) {
  try {
    // Use the latest model
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash", // Latest model
    });

    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(records);

    // Combine prompts into one
    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    const result = await model.generateContent(fullPrompt);
    const text = result.response.text();

    let parsed;
    try {
      parsed = extractJson(text);
    } catch (e) {
      if (retryCount < MAX_RETRIES) {
        return callGemini(records, retryCount + 1);
      }
      return {
        records: [],
        skipped: records.map((r, i) => ({
          row_index: i,
          reason: `AI parse error: ${e.message}`,
          raw: r,
        })),
      };
    }

    const recordsRaw = parsed.records || [];
    const skippedRaw = parsed.skipped || [];

    const records_out = [];
    const skipped_out = [...skippedRaw];

    for (let idx = 0; idx < recordsRaw.length; idx++) {
      const rec = recordsRaw[idx];
      const norm = normalizeRecord(rec);
      if (hasContact(norm)) {
        records_out.push(norm);
      } else {
        skipped_out.push({
          row_index: idx,
          reason: "No email or mobile number",
          raw: rec,
        });
      }
    }

    return { records: records_out, skipped: skipped_out };
  } catch (error) {
    console.error("Gemini API error:", error);
    if (retryCount < MAX_RETRIES) {
      return callGemini(records, retryCount + 1);
    }
    return {
      records: [],
      skipped: records.map((r, i) => ({
        row_index: i,
        reason: `AI error: ${error.message}`,
        raw: r,
      })),
    };
  }
}

// Heuristic fallback extractor (improved to match Emergent output)
function heuristicExtract(records) {
  const validRecords = [];
  const skippedRecords = [];

  records.forEach((raw, index) => {
    const record = createEmptyCrmRecord();
    let comments = "";
    let campaign = "";

    if (!raw || typeof raw !== "object") {
      skippedRecords.push({
        row_index: index,
        reason: "Empty or invalid record",
        raw: raw,
      });
      return;
    }

    // Map CSV fields to CRM fields
    const fieldMap = {
      "Full Name": "name",
      "Email Address": "email",
      "Phone Number": "mobile_without_country_code",
      City: "city",
      State: "state",
      Country: "country",
      "Submission Time": "created_at",
      Comments: "comments",
      "Campaign Name": "campaign",
    };

    for (const [csvField, crmField] of Object.entries(fieldMap)) {
      const value = raw[csvField];
      if (value && String(value).trim()) {
        const cleaned = String(value).trim();

        if (crmField === "mobile_without_country_code") {
          // Clean phone number
          const phone = cleaned.replace(/[\s\-().]/g, "");
          const countryMatch = phone.match(/^(\+\d{1,4})(.*)/);
          if (countryMatch) {
            record.country_code = countryMatch[1];
            record.mobile_without_country_code = countryMatch[2];
          } else {
            // Try to detect country code
            const ccMatch = phone.match(/^(\d{1,4})(\d{10})/);
            if (ccMatch && ccMatch[1].length <= 4) {
              record.country_code = "+" + ccMatch[1];
              record.mobile_without_country_code = ccMatch[2];
            } else {
              record.mobile_without_country_code = phone;
            }
          }
        } else if (crmField === "comments") {
          comments = cleaned;
        } else if (crmField === "campaign") {
          campaign = cleaned;
        } else {
          record[crmField] = cleaned;
        }
      }
    }

    // Build crm_note like Emergent does
    const notes = [];
    if (comments) {
      notes.push(`Comments: ${comments}`);
    }
    if (campaign) {
      notes.push(`Campaign: ${campaign}`);
    }
    record.crm_note = notes.join(" | ");

    // Set status
    if (comments || campaign) {
      record.crm_status = "GOOD_LEAD_FOLLOW_UP";
    }

    // Clean date
    if (record.created_at) {
      const d = new Date(record.created_at);
      if (!isNaN(d.getTime())) {
        // Format as YYYY-MM-DD HH:MM:SS
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        const hours = String(d.getHours()).padStart(2, "0");
        const minutes = String(d.getMinutes()).padStart(2, "0");
        const seconds = String(d.getSeconds()).padStart(2, "0");
        record.created_at = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
      } else {
        record.created_at = "";
      }
    }

    // Skip if no email and no mobile
    const hasEmail = record.email && record.email.trim();
    const hasMobile =
      record.mobile_without_country_code &&
      record.mobile_without_country_code.trim();

    if (hasEmail || hasMobile) {
      validRecords.push(record);
    } else {
      skippedRecords.push({
        row_index: index,
        reason: "No email or mobile number",
        raw: raw,
      });
    }
  });

  return {
    records: validRecords,
    skipped: skippedRecords,
  };
}

export async function extractCrmRecords(records, onProgress = null) {
  if (!records || records.length === 0) {
    return {
      records: [],
      skipped: [],
      total_input: 0,
      total_imported: 0,
      total_skipped: 0,
    };
  }

  console.log(
    "🔍 AI Status:",
    genAI ? "✅ Gemini initialized" : "❌ No Gemini (using fallback)",
  );
  console.log("📊 Processing", records.length, "records");

  let allRecords = [];
  let allSkipped = [];
  const totalBatches = Math.ceil(records.length / BATCH_SIZE);

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const batch = records.slice(i, i + BATCH_SIZE);

    let result;
    let usedFallback = false;

    if (genAI) {
      try {
        console.log(`🤖 Calling Gemini for batch ${batchNum}...`);
        result = await callGemini(batch);
        console.log(
          `✅ Gemini batch ${batchNum} complete:`,
          result.records?.length,
          "records",
        );
      } catch (err) {
        console.error(`❌ AI batch ${batchNum} failed:`, err.message);
        result = heuristicExtract(batch);
        // Adjust row_index for skipped records
        result.skipped = result.skipped.map((s) => ({
          ...s,
          row_index: s.row_index + i,
        }));
        usedFallback = true;
      }
    } else {
      console.log(`⚠️ Using heuristic fallback for batch ${batchNum}`);
      result = heuristicExtract(batch);
      result.skipped = result.skipped.map((s) => ({
        ...s,
        row_index: s.row_index + i,
      }));
      usedFallback = true;
    }

    allRecords = allRecords.concat(result.records || []);
    allSkipped = allSkipped.concat(result.skipped || []);

    if (onProgress) {
      onProgress({
        batch: batchNum,
        totalBatches,
        processed: Math.min(i + BATCH_SIZE, records.length),
        total: records.length,
        usedFallback,
      });
    }
  }

  return {
    records: allRecords,
    skipped: allSkipped,
    total_input: records.length,
    total_imported: allRecords.length,
    total_skipped: allSkipped.length,
  };
}

export { BATCH_SIZE };
