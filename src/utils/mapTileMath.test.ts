import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getVisibleTiles,
  latLngToViewportOffset,
  viewportPointToLatLng,
  latLngToWorldPixel,
  worldPixelToLatLng,
} from './mapTileMath';

test('latLngToWorldPixel and worldPixelToLatLng round-trip accurately in Indonesia', () => {
  const origin = { lat: -7.5412, lng: 111.6532 };
  const { px, py } = latLngToWorldPixel(origin.lat, origin.lng, 14);
  const back = worldPixelToLatLng(px, py, 14);
  assert.ok(Math.abs(back.lat - origin.lat) < 0.0001);
  assert.ok(Math.abs(back.lng - origin.lng) < 0.0001);
});

test('viewportPointToLatLng clicking center returns center coordinate', () => {
  const center = { lat: -4.962, lng: 119.992 };
  const picked = viewportPointToLatLng(200, 140, center, 12, 400, 280);
  assert.ok(Math.abs(picked.lat - center.lat) < 0.0001);
  assert.ok(Math.abs(picked.lng - center.lng) < 0.0001);
});

test('latLngToViewportOffset maps east-south offset to right-bottom quadrant', () => {
  const center = { lat: -7.5, lng: 111.5 };
  const offset = latLngToViewportOffset({ lat: -7.6, lng: 111.6 }, center, 10, 400, 300);
  assert.ok(offset.left > 200);
  assert.ok(offset.top > 150);
});

test('getVisibleTiles covers viewport dimensions without empty negative y', () => {
  const tiles = getVisibleTiles({ lat: -7.54, lng: 111.65 }, 10, 600, 300);
  assert.ok(tiles.length >= 4);
  assert.ok(tiles.every((t) => t.y >= 0 && t.x >= 0 && t.z === 10));
});
