import { NextResponse } from "next/server";
import Papa from "papaparse";
import { extractCrmRecords } from "@/lib/ai-extractor.js";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request) {
  try {
    const contentType = request.headers.get("content-type") || "";

    let csvText;
    let fileName = "upload.csv";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!file) {
        return NextResponse.json(
          { error: "No file provided" },
          { status: 400 },
        );
      }
      fileName = file.name || "upload.csv";
      csvText = await file.text();
    } else {
      const body = await request.json();
      csvText = body.csv;
      if (!csvText) {
        return NextResponse.json(
          { error: "No CSV data provided" },
          { status: 400 },
        );
      }
    }

    if (!csvText || csvText.trim().length === 0) {
      return NextResponse.json({ error: "CSV file is empty" }, { status: 400 });
    }

    // Parse CSV
    const parseResult = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: "greedy",
      dynamicTyping: false,
      transformHeader: (header) => header.trim(),
    });

    if (parseResult.errors && parseResult.errors.length > 0) {
      console.warn("CSV parse warnings:", parseResult.errors);
    }

    const records = parseResult.data || [];

    if (records.length === 0) {
      return NextResponse.json(
        { error: "No data rows found in CSV" },
        { status: 400 },
      );
    }

    // Clean records: stringify all values, remove fully empty rows
    const cleanedRecords = records
      .map((row) => {
        const cleanRow = {};
        for (const [key, value] of Object.entries(row)) {
          if (value !== null && value !== undefined) {
            cleanRow[key] = String(value).trim();
          } else {
            cleanRow[key] = "";
          }
        }
        return cleanRow;
      })
      .filter((row) => {
        return Object.values(row).some((v) => v !== "");
      });

    if (cleanedRecords.length === 0) {
      return NextResponse.json(
        { error: "No valid data rows found in CSV after cleaning" },
        { status: 400 },
      );
    }

    // Extract CRM records using AI
    const result = await extractCrmRecords(cleanedRecords);

    // Format response to match what ResultsTable expects
    return NextResponse.json({
      success: true,
      fileName,
      totalRows: cleanedRecords.length,
      stats: {
        total: result.total_input || result.records?.length || 0,
        imported:
          result.total_imported ||
          result.records?.filter((r) => !r._skip)?.length ||
          0,
        skipped:
          result.total_skipped ||
          result.records?.filter((r) => r._skip)?.length ||
          0,
      },
      records: result.records || [],
      skipped: result.skipped || [],
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json(
      {
        error: "Failed to process CSV import",
        details: error.message,
      },
      { status: 500 },
    );
  }
}
