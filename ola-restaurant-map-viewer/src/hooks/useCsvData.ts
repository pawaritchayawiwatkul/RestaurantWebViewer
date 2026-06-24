import { useCallback, useState } from "react";
import type { CsvParseResult } from "../types/restaurant";
import { parseCsvFile } from "../lib/csvParser";

type CsvState =
  | { status: "loading"; data: CsvParseResult | null; error: "" }
  | { status: "ready"; data: CsvParseResult; error: "" }
  | { status: "error"; data: CsvParseResult | null; error: string };

export function useCsvData() {
  const [state, setState] = useState<CsvState>({
    status: "ready",
    data: {
      restaurants: [],
      filename: "",
      summary: {
        totalRows: 0,
        validRestaurants: 0,
        visibleRestaurants: 0,
        invalidRows: 0,
        invalidCoordinateRows: 0,
        missingCoordinateRows: 0,
        duplicateRowsRemoved: 0,
        missingPlaceIds: 0,
        operationalRestaurants: 0,
        temporarilyClosedRestaurants: 0,
        permanentlyClosedRestaurants: 0,
        validationIssues: [],
      },
    },
    error: "",
  });

  const uploadFile = useCallback(async (file: File) => {
    setState((current) => ({ status: "loading", data: current.data, error: "" }));
    try {
      const parsed = await parseCsvFile(file);
      setState({ status: "ready", data: parsed, error: "" });
    } catch (error) {
      setState((current) => ({
        status: "error",
        data: current.data,
        error: error instanceof Error ? error.message : "Unable to parse uploaded CSV.",
      }));
    }
  }, []);

  return { ...state, uploadFile };
}
