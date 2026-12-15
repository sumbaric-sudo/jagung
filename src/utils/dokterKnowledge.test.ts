import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIVE_STEP_VALIDATION_DATA,
  FOLIAR_NUTRITION_GUIDE,
  HAMA_TREATMENT_DATA,
  HARA_CORRECTION_OPTIONS,
  type HaraNutrientId,
} from '../data/dokterJagungKnowledge';
import {
  evaluateHaraScreening,
  evaluateOptScreening,
} from './diagnosticEngine';

const ALL_NUTRIENTS: HaraNutrientId[] = ['N', 'P', 'K', 'Mg', 'S', 'Zn', 'B'];

test('All 7 nutrients have clean separated correction options with Indonesian alternative brands and practical measures', () => {
  for (const nutrient of ALL_NUTRIENTS) {
    const options = HARA_CORRECTION_OPTIONS[nutrient];
    assert.ok(options && options.length >= 2, `Expected >=2 options for ${nutrient}`);
    for (const opt of options) {
      assert.ok(opt.tradeNames.trim().length > 0, `Missing tradeNames on ${nutrient}`);
      assert.ok(
        Array.isArray(opt.alternativeBrands) && opt.alternativeBrands.length >= 1,
        `Missing alternativeBrands on ${nutrient} / ${opt.tradeNames}`
      );
      assert.ok(opt.practicalMeasure.trim().length > 0, `Missing practicalMeasure on ${opt.tradeNames}`);
      assert.ok(opt.applicationSchedule.trim().length > 0, `Missing applicationSchedule on ${opt.tradeNames}`);
      assert.ok(opt.applicationMethod, `Missing applicationMethod on ${opt.tradeNames}`);
    }
  }
});

test('Sulfur, Zinc, and Boron keep distinct-dosage products cleanly separated', () => {
  // Sulfur should have ZA and NPK Phonska as separate cards, not merged in one long slash title
  assert.ok(HARA_CORRECTION_OPTIONS.S.length >= 3);
  const zaCard = HARA_CORRECTION_OPTIONS.S.find((o) => o.tradeNames.includes('ZA'));
  const phonskaCard = HARA_CORRECTION_OPTIONS.S.find((o) => o.tradeNames.includes('Phonska'));
  assert.ok(zaCard && !zaCard.tradeNames.includes('Phonska'), 'ZA should be separate from Phonska');
  assert.ok(phonskaCard && !phonskaCard.tradeNames.includes('ZA'), 'Phonska should be separate from ZA');

  // MerokeVITAFLEX must be separate from ZnSO4 and specify 2-2.5 g per tank
  const vitaflex = HARA_CORRECTION_OPTIONS.Zn.find((o) => o.tradeNames.includes('MerokeVITAFLEX'));
  assert.ok(vitaflex, 'Expected separate MerokeVITAFLEX card in Zn options');
  assert.match(vitaflex.dosePerTank16L, /2[–-]2,5\s*gram/i);

  // Pure Boron vs Karate Plus Boroni separated with safe dose distinction
  const pureB = HARA_CORRECTION_OPTIONS.B.find((o) => o.tradeNames.includes('Fertibor'));
  const caB = HARA_CORRECTION_OPTIONS.B.find((o) => o.tradeNames.includes('Karate Plus Boroni'));
  assert.ok(pureB && caB, 'Expected separated pure Boron and Karate Plus Boroni cards');
  assert.match(pureB.dosePerLiter, /0,5[–-]1\s*gram/i);
  assert.match(caB.dosePerLiter, /2[–-]4\s*gram/i);
});

test('All 11 OPT treatment cards include alternative Indonesian trade names and practical dosages', () => {
  assert.equal(HAMA_TREATMENT_DATA.length, 11);
  for (const card of HAMA_TREATMENT_DATA) {
    assert.ok(card.chemicalOptions.length >= 1, `Missing chemicalOptions for ${card.optId}`);
    for (const opt of card.chemicalOptions) {
      assert.ok(opt.tradeNames.trim().length > 0);
      assert.ok(
        Array.isArray(opt.alternativeBrands) && opt.alternativeBrands.length >= 1,
        `Missing alternativeBrands on ${card.optId} / ${opt.tradeNames}`
      );
      assert.ok(opt.practicalMeasure.trim().length > 0);
      assert.ok(opt.applicationMethod);
    }
  }
});

test('Foliar nutrition guide and 5-step validation data are populated and concise', () => {
  assert.ok(FOLIAR_NUTRITION_GUIDE.categories.length === 3);
  assert.ok(FOLIAR_NUTRITION_GUIDE.whenRecommended.length >= 3);
  assert.ok(FOLIAR_NUTRITION_GUIDE.whenNotNeeded.length >= 3);
  assert.equal(FIVE_STEP_VALIDATION_DATA.length, 5);
});

test('Simple mode diagnostic status and messages avoid technical BWD/PUTK/PHT/Red Flag jargon', () => {
  const haraEmpty = evaluateHaraScreening('N', [], 'simple');
  assert.doesNotMatch(haraEmpty.message, /BWD|PUTK|red flag|skrining/i);

  const haraStrong = evaluateHaraScreening('N', [0, 1, 2], 'simple');
  assert.doesNotMatch(haraStrong.status + ' ' + haraStrong.message, /BWD|PUTK|red flag|skrining/i);

  const optEmpty = evaluateOptScreening('faw_ulat_grayak', [], 'simple');
  assert.doesNotMatch(optEmpty.message, /\bOPT\b|\bPHT\b|IRAC|FRAC/i);

  const optStrong = evaluateOptScreening('faw_ulat_grayak', [0, 1, 2], 'simple');
  assert.equal(optStrong.chemicalUnlocked, true);
  assert.doesNotMatch(optStrong.status + ' ' + optStrong.message, /\bOPT\b|\bPHT\b|IRAC|FRAC/i);
});
