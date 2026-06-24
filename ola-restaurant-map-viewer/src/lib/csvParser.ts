import Papa from "papaparse";
import type { CsvParseResult, CsvValidationIssue, DataSummary, Restaurant } from "../types/restaurant";
import {
  hasRequiredHeaders,
  mergeDuplicateRestaurants,
  normalizeRestaurant,
} from "./restaurantNormalizer";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = new Set([".csv", ".xlsx", ".xls"]);
const ACCEPTED_MIME_TYPES = new Set([
  "",
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

type RawCsvRow = Record<string, unknown>;
type CsvParseConfig = Omit<Papa.ParseConfig<RawCsvRow>, "complete"> & {
  worker?: true;
  complete: (result: Papa.ParseResult<RawCsvRow>) => void;
  error?: (error: Error) => void;
};
type ParseCsvString = (csvText: string, config: CsvParseConfig) => void;

function createSummary(
  totalRows: number,
  restaurants: Restaurant[],
  duplicateRowsRemoved: number,
  validationIssues: CsvValidationIssue[],
): DataSummary {
  return {
    totalRows,
    validRestaurants: restaurants.length,
    visibleRestaurants: restaurants.length,
    invalidRows: validationIssues.length,
    invalidCoordinateRows: validationIssues.filter((issue) => issue.type === "invalid_coordinate").length,
    missingCoordinateRows: validationIssues.filter((issue) => issue.type === "missing_coordinate").length,
    duplicateRowsRemoved,
    missingPlaceIds: restaurants.filter((restaurant) => restaurant.hasGeneratedPlaceId).length,
    operationalRestaurants: restaurants.filter((restaurant) => restaurant.businessStatus === "OPERATIONAL")
      .length,
    temporarilyClosedRestaurants: restaurants.filter(
      (restaurant) => restaurant.businessStatus === "CLOSED_TEMPORARILY",
    ).length,
    permanentlyClosedRestaurants: restaurants.filter(
      (restaurant) => restaurant.businessStatus === "CLOSED_PERMANENTLY",
    ).length,
    validationIssues,
  };
}

function normalizeRows(
  rows: RawCsvRow[],
  headers: string[],
  issues: CsvValidationIssue[],
  filename: string,
): CsvParseResult {
  if (!hasRequiredHeaders(headers)) {
    issues.push({
      rowNumber: 1,
      type: "missing_header",
      message: "File must include latitude/longitude columns. Accepted aliases include lat/lng, latitude/longitude, ละติจูด/ลองจิจูด.",
    });
  }

  const normalized = rows
    .map((row, index) => normalizeRestaurant(row, index + 2))
    .reduce<Restaurant[]>((restaurants, item) => {
      if (item.issue) {
        issues.push(item.issue);
      }
      if (item.restaurant) {
        restaurants.push(item.restaurant);
      }
      return restaurants;
    }, []);

  const deduped = mergeDuplicateRestaurants(normalized);
  return {
    restaurants: deduped.restaurants,
    summary: createSummary(rows.length, deduped.restaurants, deduped.duplicatesRemoved, issues),
    filename,
  };
}

export function parseCsvText(csvText: string, filename = "restaurants.csv"): Promise<CsvParseResult> {
  return new Promise((resolve, reject) => {
    const config: CsvParseConfig = {
      header: true,
      skipEmptyLines: "greedy",
      worker: csvText.length > 500_000 ? true : undefined,
      complete: (result: Papa.ParseResult<RawCsvRow>) => {
        const issues: CsvValidationIssue[] = result.errors.map((error) => ({
          rowNumber: error.row ?? 0,
          type: "parse_error",
          message: error.message,
        }));
        resolve(normalizeRows(result.data, result.meta.fields ?? [], issues, filename));
      },
      error: (error: Error) => reject(error),
    };
    const parseCsvString = Papa.parse as ParseCsvString;
    parseCsvString(csvText, config);
  });
}

function fileExtension(filename: string): string {
  const match = filename.toLowerCase().match(/\.[^.]+$/);
  return match?.[0] ?? "";
}

function validateUploadFile(file: File) {
  const extension = fileExtension(file.name);
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    throw new Error("Please upload a .csv, .xlsx, or .xls file.");
  }
  if (!ACCEPTED_MIME_TYPES.has(file.type)) {
    throw new Error("Unsupported file type. Please upload a CSV or Excel file.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File is larger than the 50 MB upload limit.");
  }
}

async function parseExcelFile(file: File): Promise<CsvParseResult> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await readFileAsArrayBuffer(file), { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("Excel file does not contain any sheets.");
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<RawCsvRow>(sheet, { defval: "", raw: false });
  const headerRows = XLSX.utils.sheet_to_json<Array<string>>(sheet, {
    header: 1,
    raw: false,
    blankrows: false,
  });
  const headers = (headerRows[0] ?? []).map((header) => String(header));
  return normalizeRows(rows, headers, [], file.name);
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("Unable to read Excel file as binary data."));
      }
    };
    reader.onerror = () => reject(new Error("Unable to read Excel file."));
    reader.readAsArrayBuffer(file);
  });
}

export async function parseCsvFile(file: File): Promise<CsvParseResult> {
  validateUploadFile(file);
  if (fileExtension(file.name) === ".xlsx" || fileExtension(file.name) === ".xls") {
    return parseExcelFile(file);
  }
  return parseCsvText(await file.text(), file.name);
}
