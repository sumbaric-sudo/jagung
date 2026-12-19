import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPlaceSearchUrl,
  getOverlayTileUrl,
  getTileUrl,
  getVisibleTiles,
  latLngToViewportOffset,
  viewportPointToLatLng,
  latLngToWorldPixel,
  parsePlaceSearchResults,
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

test('getTileUrl and getOverlayTileUrl provide CORS-safe Esri satellite, labels, and street tiles', () => {
  assert.match(getTileUrl(10, 20, 6, 'hybrid'), /World_Imagery\/MapServer\/tile\/6\/20\/10/);
  assert.match(
    getOverlayTileUrl(10, 20, 6, 'hybrid') ?? '',
    /World_Boundaries_and_Places\/MapServer\/tile\/6\/20\/10/
  );
  assert.match(getTileUrl(10, 20, 6, 'roadmap'), /World_Street_Map\/MapServer\/tile\/6\/20\/10/);
  assert.equal(getOverlayTileUrl(10, 20, 6, 'roadmap'), null);
});

test('buildPlaceSearchUrl and parsePlaceSearchResults handle Indonesian Photon GeoJSON safely', () => {
  const url = buildPlaceSearchUrl('Nganjuk Jawa Timur');
  assert.match(url, /photon\.komoot\.io\/api\//);
  assert.match(url, /bbox=95%2C-11%2C141%2C6/);
  assert.match(url, /Nganjuk/);

  const parsed = parsePlaceSearchResults({
    features: [
      {
        properties: {
          osm_type: 'R',
          osm_id: 9676372,
          name: 'Nganjuk',
          county: 'Nganjuk',
          state: 'Jawa Timur',
          country: 'Indonesia',
        },
        geometry: { coordinates: [111.9465075, -7.6150161] },
      },
      {
        properties: { name: '' },
        geometry: { coordinates: [110.0, -7.0] },
      },
      {
        properties: { name: 'Invalid coord' },
        geometry: { coordinates: [110.0, 999] },
      },
    ],
  });
  assert.equal(parsed.length, 1);
  assert.deepEqual(parsed[0], {
    id: 'R-9676372',
    label: 'Nganjuk, Jawa Timur, Indonesia',
    lat: -7.61502,
    lng: 111.94651,
  });
});
