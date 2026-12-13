// src/utils/geoCode.js
const https = require("https");

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        headers: {
          "User-Agent": "TenaWorkJobBoard/1.0 (contact@tenawork.et)",
          Accept: "application/json",
        },
        timeout: 5000,
      },
      (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            reject(e);
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
  });
}

async function geocodeAddress(address, city) {
  try {
    const params = new URLSearchParams({
      q: `${address ? address + ", " : ""}${city}, Ethiopia`,
      format: "json",
      limit: "1",
    });

    const host = "nominatim.openstreetmap.org";
    const path = `/search?${params.toString()}`;
    const url = `https://${host}${path}`;

    const data = await fetchJson(url);
    if (!Array.isArray(data) || data.length === 0) return null;

    return [parseFloat(data[0].lon), parseFloat(data[0].lat)];
  } catch (err) {
    console.warn("Geocoding skipped:", err.message);
    return null;
  }
}

module.exports = geocodeAddress;
