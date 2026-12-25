import { describe, expect, it } from "vitest";
import { checkDish, normalizeAllergen } from "@/domain/rules";
import { suggestionContext } from "@/domain/suggestions";
import {
  buildFallbackSpeechSummary,
  extractRupeeAmounts,
  formatTextForSpeech,
  normalizeAudioMime,
  verifySpeechAmounts,
} from "@/domain/voice";

describe("Phase 9 domain helpers (Hinglish, suggestions, voice safety)", () => {
  it("normalizes Hinglish and Devanagari allergen words and blocks matching dishes", () => {
    expect(normalizeAllergen("moongfali")).toEqual({ kind: "allergen", value: "peanut" });
    expect(normalizeAllergen("मूंगफली")).toEqual({ kind: "allergen", value: "peanut" });
    expect(normalizeAllergen("anda")).toEqual({ kind: "allergen", value: "egg" });
    expect(normalizeAllergen("अंडा")).toEqual({ kind: "allergen", value: "egg" });
    expect(normalizeAllergen("काजू")).toEqual({ kind: "allergen", value: "tree_nut" });
    expect(normalizeAllergen("दूध")).toEqual({ kind: "allergen", value: "dairy" });
    expect(normalizeAllergen("झींगा")).toEqual({ kind: "allergen", value: "shellfish" });

    const peanutNorm = normalizeAllergen("moongfali");
    expect(peanutNorm).toEqual({ kind: "allergen", value: "peanut" });
    const res = checkDish(
      {
        name: "Peanut Chikki",
        vegType: "veg",
        jainFriendly: true,
        allergens: ["peanut"],
      },
      {
        diet: "veg",
        allergens: peanutNorm.kind === "allergen" ? [peanutNorm.value] : [],
        avoidTerms: [],
      },
    );
    expect(res.ok).toBe(false);
    expect(res.violations.some((v) => v.kind === "allergen")).toBe(true);
  });

  it("changes food suggestions cleanly with IST time and weather", () => {
    const rainyEvening = new Date("2026-12-25T12:00:00Z"); // 17:30 IST
    const rainy = suggestionContext(rainyEvening, {
      temperatureC: 24,
      precipitationMm: 2.5,
      weatherCode: 61,
    });
    expect(rainy.tags).toContain("rainy");
    expect(rainy.tags).toContain("evening_snack");
    expect(rainy.headline).toContain("Rainy");
    expect(rainy.dishNames).toContain("Pav Bhaji");

    const hotLunch = new Date("2026-12-25T07:30:00Z"); // 13:00 IST
    const hot = suggestionContext(hotLunch, {
      temperatureC: 36,
      precipitationMm: 0,
      weatherCode: 0,
    });
    expect(hot.tags).toContain("hot");
    expect(hot.tags).toContain("lunch");
    expect(hot.dishNames).toContain("Fruit Custard");

    const noWeather = suggestionContext(new Date("2026-12-25T03:00:00Z"), null); // 08:30 IST
    expect(noWeather.tags).toEqual(["breakfast"]);
    expect(noWeather.dishNames).toContain("Idli Sambar");
  });

  it("blocks unverified rupee amounts in TTS summaries and falls back cleanly", () => {
    expect(extractRupeeAmounts("Total is ₹293 including Rs. 30 delivery.")).toEqual([293, 30]);
    expect(verifySpeechAmounts("Total is ₹293.", [293, 30]).ok).toBe(true);

    const hallucinated = verifySpeechAmounts("Only ₹199 for both!", [293, 30]);
    expect(hallucinated.ok).toBe(false);
    expect(hallucinated.unverified).toEqual([199]);

    const fb = buildFallbackSpeechSummary({ itemCount: 2, totalRupees: 293 });
    expect(fb).toContain("₹293");
    expect(fb).toContain("2 items");
  });

  it("strips codec parameters from browser audio MIME types for Sarvam STT", () => {
    expect(normalizeAudioMime("audio/webm;codecs=opus")).toEqual({
      mimeType: "audio/webm",
      filename: "voice.webm",
    });
    expect(normalizeAudioMime("audio/mp4;codecs=mp4a.40.2")).toEqual({
      mimeType: "audio/mp4",
      filename: "voice.mp4",
    });
    expect(normalizeAudioMime("audio/ogg;codecs=opus")).toEqual({
      mimeType: "audio/ogg",
      filename: "voice.ogg",
    });
    expect(normalizeAudioMime("")).toEqual({
      mimeType: "audio/webm",
      filename: "voice.webm",
    });
  });

  it("separates restaurant trailing numbers from rupee prices for clear TTS reading", () => {
    const out = formatTextForSpeech("Masala Dosa (Large) from Sweet Corner 85 (₹272)");
    expect(out).toBe("Masala Dosa (Large) from Sweet Corner 85, for 272 rupees.");
    expect(formatTextForSpeech("Final bill is ₹343.")).toBe("Final bill is 343 rupees.");
  });
});
