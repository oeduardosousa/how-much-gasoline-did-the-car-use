/**
 * MapLibre GL JS v6 runs map work in a module worker. Bundlers do not serve
 * it on their own, so this copies the published worker into public/ before
 * dev and build; RouteMapView points MapLibre at it with setWorkerUrl().
 */
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/vendor/maplibre-gl-worker.mjs");
console.log("Copied the MapLibre worker to public/vendor/.");
