import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGeolocationFailure,
  coordsSignificantlyChanged,
  extractLatLngFromPaste,
  parseCoordinatePair,
} from './locationCoordHelper';

test('parseCoordinatePair validates Indonesian maize belt coordinates and decimal commas', () => {
  const validDot = parseCoordinatePair('-7.541234', '111.653219');
  assert.equal(validDot.valid, true);
  assert.deepEqual(validDot.coords, { lat: -7.54123, lng: 111.65322 });
  assert.equal(validDot.error, '');

  const validComma = parseCoordinatePair('0,46342', '100,81574');
  assert.equal(validComma.valid, true);
  assert.deepEqual(validComma.coords, { lat: 0.46342, lng: 100.81574 });

  const outOfRange = parseCoordinatePair('-95', '111.65');
  assert.equal(outOfRange.valid, false);
  assert.equal(outOfRange.error.includes('-90 sampai 90'), true);
});

test('extractLatLngFromPaste extracts pairs from comma strings and Google Maps share URLs', () => {
  assert.deepEqual(extractLatLngFromPaste('-7.5412, 111.6532'), {
    latStr: '-7.5412',
    lngStr: '111.6532',
  });
  assert.deepEqual(
    extractLatLngFromPaste('https://www.google.com/maps/@-7.5412,111.6532,16z'),
    { latStr: '-7.5412', lngStr: '111.6532' }
  );
  assert.deepEqual(
    extractLatLngFromPaste('https://maps.google.com/?q=0.46342,100.81574'),
    { latStr: '0.46342', lngStr: '100.81574' }
  );
  assert.equal(extractLatLngFromPaste('-7.54'), null);
});

test('coordsSignificantlyChanged triggers Weather Gatekeeper sync only on real coordinate updates', () => {
  assert.equal(coordsSignificantlyChanged(null, null, -7.54, 111.65), true);
  assert.equal(coordsSignificantlyChanged(-7.54, 111.65, -7.54002, 111.65001), false);
  assert.equal(coordsSignificantlyChanged(-7.54, 111.65, -7.55, 111.65), true);
  assert.equal(coordsSignificantlyChanged(-7.54, 111.65, null, null), false);
});

test('classifyGeolocationFailure guides users to Google Maps picker & coordinate input instead of dead-end manual-only error', () => {
  const denied = classifyGeolocationFailure(1, 'User denied Geolocation');
  assert.equal(denied.includes('peta Google Maps'), true);
  assert.equal(denied.includes('koordinat lahan'), true);

  const policyBlocked = classifyGeolocationFailure(
    1,
    'Geolocation has been disabled in this document by permissions policy.'
  );
  assert.equal(policyBlocked.includes('peta Google Maps'), true);

  const timeout = classifyGeolocationFailure(3, 'Timeout expired');
  assert.equal(timeout.includes('terlalu lama'), true);
});
