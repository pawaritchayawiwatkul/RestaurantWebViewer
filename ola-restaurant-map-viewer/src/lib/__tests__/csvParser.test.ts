import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseCsvFile, parseCsvText } from "../csvParser";

const header =
  "place_id,name,formatted_address,latitude,longitude,rating,user_ratings_total,primary_type,types,business_status,national_phone_number,international_phone_number,website_uri,google_maps_uri,price_level,price_range,price_range_start_amount,price_range_end_amount,price_range_currency_code,source_cell_ids,first_seen_at_utc,last_seen_at_utc";

describe("parseCsvText", () => {
  it("parses valid CSV rows and converts numbers", async () => {
    const result = await parseCsvText(`${header}\nabc,Ola Cafe,Bangkok,13.7,100.5,4.8,120,cafe,food,OPERATIONAL,,,,,PRICE_LEVEL_INEXPENSIVE,THB 80-180,80,180,THB,cell-a,2026-01-01T00:00:00Z,2026-01-02T00:00:00Z`);
    expect(result.restaurants[0]).toMatchObject({
      placeId: "abc",
      latitude: 13.7,
      longitude: 100.5,
      rating: 4.8,
      userRatingsTotal: 120,
      priceRangeStartAmount: 80,
    });
  });

  it("handles UTF-8 BOM headers and Thai text", async () => {
    const result = await parseCsvText(`\ufeff${header}\nabc,ร้านอาหารไทย,กรุงเทพ,13.7,100.5,4.4,250,thai_restaurant,thai_restaurant,OPERATIONAL,,,,,,,,,,,`);
    expect(result.restaurants[0]?.name).toBe("ร้านอาหารไทย");
    expect(result.summary.validRestaurants).toBe(1);
  });

  it("rejects invalid coordinates", async () => {
    const result = await parseCsvText(`${header}\nabc,Bad,Bangkok,999,100.5,4.8,120,cafe,food,OPERATIONAL,,,,,,,,,,,`);
    expect(result.restaurants).toHaveLength(0);
    expect(result.summary.invalidCoordinateRows).toBe(1);
  });

  it("normalizes empty values and generates fallback IDs", async () => {
    const result = await parseCsvText(`${header}\n,No ID,Bangkok,13.7,100.5,NULL,N/A,cafe,food,OPERATIONAL,,,,,,,,,,,`);
    expect(result.restaurants[0]?.hasGeneratedPlaceId).toBe(true);
    expect(result.restaurants[0]?.rating).toBeNull();
    expect(result.restaurants[0]?.userRatingsTotal).toBeNull();
  });

  it("parses types and source cells with multiple separators", async () => {
    const result = await parseCsvText(`${header}\nabc,Ola,Bangkok,13.7,100.5,4,10,cafe,"cafe|food;thai_restaurant",OPERATIONAL,,,,,,,,,,"a|b;c",,`);
    expect(result.restaurants[0]?.types).toEqual(["cafe", "food", "thai_restaurant"]);
    expect(result.restaurants[0]?.sourceCellIds).toEqual(["a", "b", "c"]);
  });

  it("merges duplicate place IDs and fills missing fields", async () => {
    const result = await parseCsvText(`${header}\nabc,Ola,,13.7,100.5,4,10,cafe,food,OPERATIONAL,,,,,,,,,,2026-01-01T00:00:00Z,2026-01-02T00:00:00Z\nabc,Ola Cafe,Bangkok,13.7,100.5,,20,cafe,cafe,OPERATIONAL,02 123,,,,,,,,,2026-01-01T00:00:00Z,2026-01-03T00:00:00Z`);
    expect(result.restaurants).toHaveLength(1);
    expect(result.summary.duplicateRowsRemoved).toBe(1);
    expect(result.restaurants[0]?.formattedAddress).toBe("Bangkok");
    expect(result.restaurants[0]?.rating).toBe(4);
  });

  it("supports flexible English and Thai column aliases", async () => {
    const result = await parseCsvText(
      "restaurant_name,address,lat,lng,review_count,category,source,uploaded_date,notes\nOla Alias,Bangkok,13.7,100.5,900,Thai,Google,2026-06-24,Good list\nร้านไทย,กรุงเทพ,13.8,100.6,100,อาหาร,Wongnai,2026-06-24,หมายเหตุ",
    );
    expect(result.restaurants).toHaveLength(2);
    expect(result.restaurants[0]).toMatchObject({
      name: "Ola Alias",
      formattedAddress: "Bangkok",
      userRatingsTotal: 900,
      primaryType: "Thai",
      sourcePlatform: "Google",
      uploadedDate: "2026-06-24",
    });
  });

  it("parses xlsx uploads", async () => {
    const worksheet = XLSX.utils.json_to_sheet([
      { name: "Excel Cafe", latitude: 13.7, longitude: 100.5, source: "Excel" },
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Restaurants");
    const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
    const file = new File([bytes], "restaurants.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const result = await parseCsvFile(file);
    expect(result.restaurants[0]?.name).toBe("Excel Cafe");
    expect(result.restaurants[0]?.sourcePlatform).toBe("Excel");
  });
});
