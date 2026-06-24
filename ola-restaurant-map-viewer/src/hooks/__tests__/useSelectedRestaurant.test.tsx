import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Restaurant } from "../../types/restaurant";
import { useSelectedRestaurant } from "../useSelectedRestaurant";

const restaurant = {
  placeId: "abc",
  name: "Ola",
} as Restaurant;

describe("useSelectedRestaurant", () => {
  it("syncs selected place ID to URL query string", () => {
    window.history.replaceState({}, "", "/");
    const { result } = renderHook(() => useSelectedRestaurant([restaurant]));
    act(() => result.current.selectRestaurant("abc"));
    expect(new URLSearchParams(window.location.search).get("place_id")).toBe("abc");
    expect(result.current.selectedRestaurant?.placeId).toBe("abc");
    act(() => result.current.selectRestaurant(null));
    expect(new URLSearchParams(window.location.search).get("place_id")).toBeNull();
  });
});
