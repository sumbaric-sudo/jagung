import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSimulatedForecast,
  classifyWeatherCondition,
  evaluateForecastAdvisory,
  isWeatherGateActive,
  mergeNewerWeatherSnapshot,
  parseOpenMeteoWeatherResponse,
} from './weatherService';
import type { WeatherForecastDay } from '../types/agronomy';

describe('weatherService — 5-day forecast & weather gatekeeper', () => {
  it('parses an 11-day Open-Meteo payload into 7-day past metrics and 5-day forecast', () => {
    const payload = {
      daily: {
        time: [
          '2026-06-01',
          '2026-06-02',
          '2026-06-03',
          '2026-06-04',
          '2026-06-05',
          '2026-06-06',
          '2026-06-07',
          '2026-06-08',
          '2026-06-09',
          '2026-06-10',
          '2026-06-11',
        ],
        precipitation_sum: [10, 5, 12, 8, 0, 0, 0, 1.0, 0.5, 0.2, 18.0],
        precipitation_probability_max: [40, 30, 50, 40, 10, 10, 15, 20, 15, 25, 70],
        temperature_2m_max: [31, 32, 30, 31, 32, 33, 33, 33, 32, 32, 29],
        temperature_2m_min: [23, 23, 22, 23, 23, 24, 24, 24, 23, 23, 22],
      },
    };

    const snap = parseOpenMeteoWeatherResponse(payload, '2026-06-07T08:00:00.000Z');
    assert.equal(snap.status, 'OPTIMAL');
    assert.equal(snap.rainfall_7d_mm, 35);
    assert.equal(snap.dry_days_consecutive, 3);
    assert.equal(snap.forecast_days?.length, 5);
    assert.equal(snap.forecast_days?.[0].date, '2026-06-07');
    assert.equal(snap.forecast_days?.[4].date, '2026-06-11');
    assert.equal(snap.forecast_48h_mm, 1);
    assert.match(snap.drying_window_label ?? '', /Jendela Jemur Ideal/);
  });

  it('triggers 48h heavy rain gatekeeper when 2-day cumulative >= 35 mm or single day >= 25 mm', () => {
    const heavySingleDay: WeatherForecastDay[] = [
      { date: '2026-06-07', precip_mm: 2, precip_prob_pct: 30, temp_max_c: 31, temp_min_c: 23 },
      { date: '2026-06-08', precip_mm: 26, precip_prob_pct: 85, temp_max_c: 28, temp_min_c: 22 },
      { date: '2026-06-09', precip_mm: 0, precip_prob_pct: 10, temp_max_c: 32, temp_min_c: 23 },
      { date: '2026-06-10', precip_mm: 0, precip_prob_pct: 10, temp_max_c: 32, temp_min_c: 23 },
      { date: '2026-06-11', precip_mm: 0, precip_prob_pct: 15, temp_max_c: 32, temp_min_c: 23 },
    ];
    const advisory = evaluateForecastAdvisory(heavySingleDay);
    assert.equal(advisory.forecast48hMm, 28);
    assert.equal(advisory.hasHeavyRain48h, true);
    assert.ok(advisory.fertilizer48hWarning);

    // Even if past-7d status is OPTIMAL, the 48h gate must be active
    assert.equal(
      isWeatherGateActive({
        status: 'OPTIMAL',
        rainfall_7d_mm: 40,
        dry_days_consecutive: 1,
        forecast_days: heavySingleDay,
        forecast_48h_mm: advisory.forecast48hMm,
      }),
      true
    );
  });

  it('classifies drought and heavy rain accurately and generates simulated forecasts', () => {
    assert.equal(classifyWeatherCondition(145, 0), 'HEAVY_RAIN');
    assert.equal(classifyWeatherCondition(4, 7), 'DROUGHT');
    assert.equal(classifyWeatherCondition(45, 2), 'OPTIMAL');

    const simRain = buildSimulatedForecast('HEAVY_RAIN', new Date('2026-06-07T00:00:00Z'));
    assert.equal(simRain.forecast_days?.length, 5);
    assert.ok((simRain.forecast_48h_mm ?? 0) >= 35);
    assert.match(simRain.drying_window_label ?? '', /Rawan Hujan/);

    const simOpt = buildSimulatedForecast('OPTIMAL', new Date('2026-06-07T00:00:00Z'));
    assert.equal(simOpt.forecast_days?.length, 5);
    assert.ok((simOpt.forecast_48h_mm ?? 0) < 35);
  });

  it('keeps the freshest weather snapshot when merging cloud and local cache', () => {
    const older = {
      status: 'OPTIMAL' as const,
      rainfall_7d_mm: 20,
      dry_days_consecutive: 2,
      updated_at: '2026-06-07T08:00:00.000Z',
    };
    const newer = {
      status: 'HEAVY_RAIN' as const,
      rainfall_7d_mm: 145,
      dry_days_consecutive: 0,
      updated_at: '2026-06-07T09:30:00.000Z',
    };
    assert.equal(mergeNewerWeatherSnapshot(older, newer)?.status, 'HEAVY_RAIN');
    assert.equal(mergeNewerWeatherSnapshot(newer, older)?.status, 'HEAVY_RAIN');
    assert.equal(mergeNewerWeatherSnapshot(undefined, newer)?.status, 'HEAVY_RAIN');
    assert.equal(mergeNewerWeatherSnapshot(older, null)?.status, 'OPTIMAL');
    assert.equal(mergeNewerWeatherSnapshot(undefined, null), undefined);
  });
});
