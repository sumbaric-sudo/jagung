import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildValidasiPatchFromAiResult,
  normalizeAiScreeningResponse,
} from './aiPhotoScreening';

test('normalizeAiScreeningResponse accepts valid structured AI output', () => {
  const result = normalizeAiScreeningResponse({
    summary: 'Tampak kerusakan gerekan kasar pada daun pucuk muda disertai butiran menyerupai serbuk gergaji.',
    primaryCategory: 'hama',
    confidence: 'sedang',
    isCornPlant: true,
    suggestedHaraId: null,
    suggestedOptId: 'faw_ulat_grayak',
    suggestedZone: 'whorl_young_leaves',
    suggestedSymptom: 'faw_whorl_damage',
    observedSigns: ['Lubang daun jendela pada pucuk', 'Bekas kotoran larva'],
    differentialCaution: 'Pastikan bukan serangan penggerek batang atau belalang.',
    nextStepChecklist: ['Buka gulungan pucuk untuk mencari larva FAW', 'Cek 20 tanaman acak'],
    photoQualityNote: 'Pencahayaan cukup jelas.',
  });

  assert.ok(result);
  assert.equal(result.primaryCategory, 'hama');
  assert.equal(result.confidence, 'sedang');
  assert.equal(result.suggestedOptId, 'faw_ulat_grayak');
  assert.equal(result.suggestedHaraId, null);
  assert.equal(result.observedSigns.length, 2);
});

test('normalizeAiScreeningResponse sanitizes invalid enum IDs and rejects empty summary', () => {
  assert.equal(normalizeAiScreeningResponse(null), null);
  assert.equal(normalizeAiScreeningResponse({ summary: '   ' }), null);

  const sanitized = normalizeAiScreeningResponse({
    summary: 'Foto agak buram sehingga sulit dibedakan.',
    primaryCategory: 'unknown_cat',
    confidence: 'ultra',
    isCornPlant: false,
    suggestedHaraId: 'INVALID',
    suggestedOptId: 'fake_pest',
    suggestedZone: 'roots_invalid',
    suggestedSymptom: 'bad_symptom',
    observedSigns: ['  ', 'Daun kekuningan'],
    differentialCaution: 'Periksa ulang dengan cahaya pagi.',
    nextStepChecklist: ['Foto ulang lebih dekat'],
    photoQualityNote: 'Terlalu jauh',
  });

  assert.ok(sanitized);
  assert.equal(sanitized.primaryCategory, 'tidak_yakin');
  assert.equal(sanitized.confidence, 'rendah');
  assert.equal(sanitized.isCornPlant, false);
  assert.equal(sanitized.suggestedHaraId, null);
  assert.equal(sanitized.suggestedOptId, null);
  assert.equal(sanitized.suggestedZone, 'whorl_young_leaves');
  assert.equal(sanitized.suggestedSymptom, 'faw_whorl_damage');
  assert.deepEqual(sanitized.observedSigns, ['Daun kekuningan']);
});

test('buildValidasiPatchFromAiResult maps zone, symptom, and concise notes', () => {
  const result = normalizeAiScreeningResponse({
    summary: 'Ujung daun tua menguning membentuk pola huruf V.',
    primaryCategory: 'hara',
    confidence: 'sedang',
    isCornPlant: true,
    suggestedHaraId: 'N',
    suggestedOptId: null,
    suggestedZone: 'lower_old_leaves',
    suggestedSymptom: 'n_deficiency_v_yellow',
    observedSigns: ['Klorosis ujung daun tua'],
    differentialCaution: 'Bandingkan dengan gejala kekeringan atau genangan air.',
    nextStepChecklist: ['Ukur dengan Bagan Warna Daun (BWD)'],
    photoQualityNote: 'Cukup baik.',
  });

  assert.ok(result);
  const patch = buildValidasiPatchFromAiResult(result, 'Petak utara bagian rendah');
  assert.equal(patch.zone, 'lower_old_leaves');
  assert.equal(patch.symptom, 'n_deficiency_v_yellow');
  assert.match(patch.notes, /Petak utara bagian rendah/);
  assert.match(patch.notes, /Skrining Awal AI/);
  assert.match(patch.notes, /genangan air/);
});
